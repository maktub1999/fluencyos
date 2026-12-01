import { useEffect, useState } from 'react'
import { missionFor, streak, trackPosition, weekDays, type DayLog, type DayStatus } from '../core/goals'
import type { PlacementResult } from '../core/placement'
import type { Prefs } from '../core/prefs'
import { dayKey } from '../core/srs'
import { STEPS } from '../core/course'
import { computeToday, getCourseDone, getXp, db, getEpisodeResults, getLessons, getLogs, getMeta, setMeta, type LessonRecord } from '../data/db'
import { BADGES, levelFor, newBadges, xpFor, type Stats } from '../core/xp'
import { Confetti } from '../ui/Confetti'
import { CountUp } from '../ui/CountUp'

interface State { goals: Prefs['goals']; logs: Record<string, DayLog>; placements: PlacementResult[]; missionDone: boolean; lessons: LessonRecord[]; xp: number; badges: Record<string, number>; fresh: string[] }
const LETTERS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D']

export function Progress({ onPlacement }: { onPlacement: () => void }) {
  const [s, setS] = useState<State | null>(null)
  const now = new Date()
  const mission = missionFor(now)

  useEffect(() => {
    ;(async () => {
      const { prefs } = await computeToday() // saves today's status first, in case Progress opens before Today
      const logs = await getLogs()
      const lessons = await getLessons()
      const days = Object.fromEntries(Object.entries(logs).map(([k, l]) => [k, l.status])) as Record<string, DayStatus | undefined>
      const total = (f: 'mined' | 'speakSec') => Object.values(logs).reduce((a, l) => a + (l[f] ?? 0), 0)
      const stats: Stats = {
        reviews: await db.reviews.count(),
        mined: total('mined'),
        speakMin: Math.round(total('speakSec') / 60),
        episodes: Object.keys(await getEpisodeResults()).length,
        lessons: lessons.length,
        streak: streak(days, new Date()).current,
        doneDays: Object.values(days).filter(Boolean).length,
        courseXp: await getXp(),
        units: Object.values(await getCourseDone()).filter((n) => n >= STEPS).length,
      }
      const badges = await getMeta<Record<string, number>>('badges', {})
      const fresh = newBadges(stats, badges)
      if (fresh.length) {
        for (const id of fresh) badges[id] = Date.now()
        await setMeta('badges', badges)
      }
      setS({ goals: prefs.goals, logs, placements: await getMeta<PlacementResult[]>('placements', []), missionDone: await getMeta(`mission:${mission.key}`, false), lessons, xp: xpFor(stats), badges, fresh })
    })()
  }, [mission.key])

  if (!s) return null

  const days = Object.fromEntries(Object.entries(s.logs).map(([k, l]) => [k, l.status])) as Record<string, DayStatus | undefined>
  const st = streak(days, now)
  const today = dayKey(now)
  const week = weekDays(now)
  const sum = (f: keyof Omit<DayLog, 'status'>) => week.reduce((a, k) => a + (s.logs[k]?.[f] ?? 0), 0)
  const weekDone = week.filter((k) => days[k]).length
  const speakMin = Math.round(sum('speakSec') / 60)
  const listenMin = Math.round(sum('listenSec') / 60)
  const doneDays = Object.values(days).filter(Boolean).length
  const track = trackPosition(doneDays - (days[today] ? 1 : 0)) // today, once done, is still "today's" day
  const last = s.placements[s.placements.length - 1]
  const prev = s.placements[s.placements.length - 2]
  const lv = levelFor(s.xp)
  const gem = s.lessons.findLast((l) => l.levels.speaking || l.levels.writing)
  const daysSinceTest =last ? Math.floor((Date.now() - last.at) / 864e5) : 0

  const toggleMission = async () => {
    await setMeta(`mission:${mission.key}`, !s.missionDone)
    setS({ ...s, missionDone: !s.missionDone })
  }

  // 12 weeks, Monday-first columns, ending with this week.
  const heat = Array.from({ length: 12 }, (_, w) => weekDays(new Date(now.getFullYear(), now.getMonth(), now.getDate() - (11 - w) * 7)))

  return (
    <div className="page">
      <header className="page-head"><h1>Progresso</h1></header>

      <section className="hero">
        <div className="hero-top">
          <div>
            <p className="eyebrow">Streak</p>
            <p className="hero-title tnum">{st.current} {st.current === 1 ? 'dia seguido' : 'dias seguidos'}</p>
            <p className="muted small">
              {week.some((k) => st.frozen.includes(k)) ? 'O freeze desta semana já foi usado.' : '1 freeze por semana: um dia perdido não zera a sequência.'}
            </p>
          </div>
          <ol className="week" aria-label="Esta semana">
            {week.map((k, i) => {
              const cls = days[k] === 'full' ? 'is-full' : days[k] ? 'is-quick' : st.frozen.includes(k) ? 'is-frozen' : k > today ? 'is-future' : k === today ? 'is-today' : ''
              return <li key={k} className={cls} title={k}><span>{LETTERS[i]}</span></li>
            })}
          </ol>
        </div>
      </section>

      {s.fresh.length > 0 && <Confetti />}
      {s.fresh.length > 0 && (
        <p className="notice notice-ok celebrate">
          {s.fresh.length === 1 ? 'Conquista nova' : 'Conquistas novas'}: {s.fresh.map((id) => BADGES.find((b) => b.id === id)!.title).join(', ')}!
        </p>
      )}

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Nível {lv.level}</h2>
            <p className="muted small tnum"><CountUp to={s.xp} /> XP no total · faltam {lv.need - lv.into} para o nível {lv.level + 1}</p>
          </div>
          <span className="chip tnum">{Object.keys(s.badges).length}/{BADGES.length} conquistas</span>
        </div>
        <div className="progress xp-bar"><span style={{ width: `${(lv.into / lv.need) * 100}%` }} /></div>
        <ul className="badges">
          {BADGES.map((b) => (
            <li key={b.id} className={s.badges[b.id] ? 'is-on' : ''} title={s.badges[b.id] ? `Conquistada em ${new Date(s.badges[b.id]).toLocaleDateString('pt-BR')}` : 'Ainda não'}>
              <span aria-hidden>{b.icon}</span>
              <span className="small">{b.title}</span>
            </li>
          ))}
        </ul>
        <p className="small">XP vem de tudo o que você faz: falar e fazer aulas valem mais que revisar.</p>
      </section>

      <section className="panel">
        <div className="panel-head"><h2>Metas da semana</h2></div>
        <Goal label="Dias estudados" value={weekDone} goal={s.goals.days} />
        <Goal label="Frases mineradas" value={sum('mined')} goal={s.goals.mined} />
        <Goal label="Minutos falando" value={speakMin} goal={s.goals.speakMin} />
        <p className="small muted tnum">Esta semana: {listenMin} min ouvindo · {speakMin} min falando{listenMin > 0 && speakMin > 0 ? ` (1 min de fala a cada ${Math.max(1, Math.round(listenMin / speakMin))} de escuta)` : ''}. Quem só ouve trava na hora de falar: mantenha a fala perto de 1 para 2.</p>
        <div className={`mission ${s.missionDone ? 'is-done' : ''}`}>
          <div>
            <p className="eyebrow">Missão da semana</p>
            <p className="mission-title">{mission.title}</p>
            <p className="small">{mission.detail}</p>
          </div>
          <button className="btn" onClick={toggleMission} aria-pressed={s.missionDone}>{s.missionDone ? '✓ Feita' : 'Marcar feita'}</button>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>Trilha de 90 dias</h2>
          <span className="chip tnum">Dia {track.day}/90</span>
        </div>
        <div className="track" aria-hidden>
          {['Decodificar', 'Automatizar', 'Conversar'].map((p, i) => (
            <div key={p} className={`track-seg ${track.phase === p ? 'is-now' : ''}`}>
              <span style={{ width: `${Math.min(100, Math.max(0, (track.day - i * 30) / 30) * 100)}%` }} />
              <p className="small">{p}</p>
            </div>
          ))}
        </div>
        <p className="muted">Fase <b>{track.phase}</b>: {track.focus}</p>
        <p className="small">A trilha conta dias estudados, não dias do calendário. Perder um dia não atrasa você.</p>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Nível</h2>
            {last && <p className="muted small">Último teste {daysSinceTest === 0 ? 'hoje' : `há ${daysSinceTest} ${daysSinceTest === 1 ? 'dia' : 'dias'}`}{daysSinceTest >= 30 ? ' · hora do reteste mensal' : ''}</p>}
          </div>
          <button className={`btn ${!last || daysSinceTest >= 30 ? 'btn-primary' : ''}`} onClick={onPlacement}>{last ? 'Refazer teste' : 'Fazer teste'}</button>
        </div>
        {last ? (
          <div className="stat-row three tnum">
            <Level label="Vocabulário" now={last.vocab.level} before={prev?.vocab.level} />
            <Level label="Listening" now={last.listening} before={prev?.listening} />
            <Level label="Fala" now={last.speaking?.level ?? '—'} before={prev?.speaking?.level} extra={last.speaking ? `${last.speaking.wpm} ppm` : undefined} />
          </div>
        ) : (
          <p className="muted">Faça o teste (~15 min) para ver seu perfil por habilidade. Refazendo todo mês, a meta mensal é subir um degrau.</p>
        )}
        {gem && (
          <p className="small gemini-est">
            Estimativa do Gemini ({new Date(gem.at).toLocaleDateString('pt-BR')}): {[gem.levels.speaking && `fala ${gem.levels.speaking}`, gem.levels.writing && `escrita ${gem.levels.writing}`].filter(Boolean).join(' · ')}
            {' · '}{s.lessons.length} {s.lessons.length === 1 ? 'aula registrada' : 'aulas registradas'}
          </p>
        )}
      </section>

      <section className="panel">
        <div className="panel-head"><h2>Últimas 12 semanas</h2><span className="chip tnum">{doneDays} {doneDays === 1 ? 'dia' : 'dias'} no total</span></div>
        <div className="heat" role="img" aria-label={`${doneDays} dias estudados`}>
          {heat.map((w) => (
            <div key={w[0]} className="heat-col">
              {w.map((k) => <span key={k} className={days[k] === 'full' ? 'is-full' : days[k] ? 'is-quick' : k > today ? 'is-future' : ''} title={k} />)}
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

function Goal({ label, value, goal }: { label: string; value: number; goal: number }) {
  return (
    <div className="goal">
      <div className="row between"><span>{label}</span><span className="tnum muted">{value}/{goal}</span></div>
      <div className={`progress ${value >= goal ? 'is-done' : ''}`}><span style={{ width: `${Math.min(100, (value / goal) * 100)}%` }} /></div>
    </div>
  )
}

function Level({ label, now, before, extra }: { label: string; now: string; before?: string; extra?: string }) {
  return (
    <div className="stat">
      <b>{now}</b>
      <span>{label}{extra ? ` · ${extra}` : ''}{before && before !== now ? ` · antes ${before}` : ''}</span>
    </div>
  )
}
