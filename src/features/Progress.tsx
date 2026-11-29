import { useEffect, useState } from 'react'
import { missionFor, streak, trackPosition, weekDays, type DayLog, type DayStatus } from '../core/goals'
import type { PlacementResult } from '../core/placement'
import type { Prefs } from '../core/prefs'
import { dayKey } from '../core/srs'
import { computeToday, getLessons, getLogs, getMeta, setMeta, type LessonRecord } from '../data/db'

interface State { goals: Prefs['goals']; logs: Record<string, DayLog>; placements: PlacementResult[]; missionDone: boolean; lessons: LessonRecord[] }
const LETTERS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D']

export function Progress({ onPlacement }: { onPlacement: () => void }) {
  const [s, setS] = useState<State | null>(null)
  const now = new Date()
  const mission = missionFor(now)

  useEffect(() => {
    ;(async () => {
      const { prefs } = await computeToday() // saves today's status first, in case Progress opens before Today
      setS({ goals: prefs.goals, logs: await getLogs(), placements: await getMeta<PlacementResult[]>('placements', []), missionDone: await getMeta(`mission:${mission.key}`, false), lessons: await getLessons() })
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
  const doneDays = Object.values(days).filter(Boolean).length
  const track = trackPosition(doneDays - (days[today] ? 1 : 0)) // today, once done, is still "today's" day
  const last = s.placements[s.placements.length - 1]
  const prev = s.placements[s.placements.length - 2]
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

      <section className="panel">
        <div className="panel-head"><h2>Metas da semana</h2></div>
        <Goal label="Dias estudados" value={weekDone} goal={s.goals.days} />
        <Goal label="Frases mineradas" value={sum('mined')} goal={s.goals.mined} />
        <Goal label="Minutos falando" value={speakMin} goal={s.goals.speakMin} />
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
