import { useEffect, useState } from 'react'
import { FULL_SPEAK_SEC, REVIEW_CAP, streak, trackPosition, type DayStatus, type Mode } from '../core/goals'
import { greet } from '../core/prefs'
import { Ring } from '../ui/Ring'
import { CountUp } from '../ui/CountUp'
import { Confetti } from '../ui/Confetti'
import { nextDue } from '../core/srs'
import { EPISODES, type Episode } from '../core/episodes'
import { dueCycles, type Cycle } from '../core/cycle'
import { computeToday, getLogs, getMeta, getPrefixed, setMeta } from '../data/db'
import { formatWhen } from './format'
import { useHotkeys } from '../ui/useHotkeys'

type State = Awaited<ReturnType<typeof computeToday>> & { streak: number; placed: boolean; doneDays: number; cycles: Record<string, Cycle> }
interface Item { key: 'review' | 'episode' | 'speak'; name: string; sub: string; meta: string; done: boolean; go: () => void }

const LEFT = { review: 'a revisão', episode: 'o episódio', speak: 'o Speak Out' }

export function Today({ onReview, onEpisode, onEpisodeReview, onSpeak, onPlacement }: {
  onReview: (limit: number | undefined) => void
  onEpisode: (id: string) => void
  onEpisodeReview: (id: string) => void
  onSpeak: (mode: Mode, episode: Episode) => void
  onPlacement: () => void
}) {
  const [s, setS] = useState<State | null>(null)
  const [reload, setReload] = useState(0)

  useEffect(() => {
    ;(async () => {
      const t = await computeToday()
      const logs = await getLogs()
      const days = Object.fromEntries(Object.entries(logs).map(([k, l]) => [k, l.status])) as Record<string, DayStatus | undefined>
      if (t.upgraded) navigator.vibrate?.([10, 60, 10])
      setS({
        ...t,
        streak: streak(days, new Date()).current,
        placed: (await getMeta<unknown[]>('placements', [])).length > 0,
        doneDays: Object.values(days).filter(Boolean).length,
        cycles: await getPrefixed<Cycle>('cycle:'),
      })
    })()
  }, [reload])

  const setMode = async (m: Mode) => {
    await setMeta('mode', m)
    setReload((r) => r + 1)
  }

  const items: Item[] = []
  if (s) {
    const cap = REVIEW_CAP[s.mode]
    const left = Math.max(0, Math.min(s.queue.length, cap - s.reviews))
    const reviewDone = s.queue.length === 0 || s.reviews >= cap
    items.push({ key: 'review', name: 'Revisão espaçada', sub: s.mode === 'quick' ? 'até 30 cards' : 'até 80 cards', meta: reviewDone ? 'feito' : `${left} cards`, done: reviewDone, go: () => onReview(reviewDone ? undefined : left) })
    if (s.mode === 'full') items.push({ key: 'episode', name: `Episódio: ${s.episode.title}`, sub: 'ouvir, ditado, shadowing', meta: s.episodeDone ? 'feito' : '20 min', done: s.episodeDone, go: () => onEpisode(s.episode.id) })
    const speakDone = s.mode === 'quick' ? s.log.prompts >= 1 : s.log.speakSec >= FULL_SPEAK_SEC
    items.push({ key: 'speak', name: 'Speak Out', sub: s.mode === 'quick' ? '1 prompt falado' : '3 prompts ou 4/3/2', meta: speakDone ? 'feito' : s.mode === 'quick' ? '2 min' : '8 min', done: speakDone, go: () => onSpeak(s.mode, s.episode) })
  }
  const next = items.find((i) => !i.done)
  useHotkeys({ Enter: () => next?.go() })

  const now = new Date()
  const titles = { review: 'Agora: revisão', episode: 'Agora: episódio do dia', speak: 'Agora: falar' }
  const left = items.filter((i) => !i.done)
  const g = s && greet(now.getHours(), left.map((i) => LEFT[i.key]), items.length, s.prefs.name)
  const lit = Boolean(s?.log.status)
  const track = s && trackPosition(s.doneDays - (lit ? 1 : 0)) // same count as Progress

  return (
    <div className="page">
      <header className="page-head">
        <div className="row between">
          <p className="eyebrow">{now.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          {s && (
            <span className={`chip tnum streak ${s.streak ? '' : 'chip-dim'} ${lit ? 'is-lit' : ''}`} title="Dias seguidos (1 freeze por semana)">
              <span className="flame" aria-hidden>🔥</span> {s.streak} {s.streak === 1 ? 'dia seguido' : 'dias seguidos'}
            </span>
          )}
        </div>
        <h1>{g?.title ?? ' '}</h1>
        {g && <p className="greet-sub">{g.sub}</p>}
        {track && (
          <div className="trackline" title={track.focus}>
            <span className="small tnum">Dia {track.day} de 90 · {track.phase}</span>
            <div className="progress"><span style={{ width: `${(track.day / 90) * 100}%` }} /></div>
          </div>
        )}
      </header>

      {s?.upgraded && <Confetti />}
      {s?.upgraded && (
        <p className="notice notice-ok celebrate">
          {s.log.status === 'full' ? 'Daily Loop completo. Meta do dia fechada!' : 'Modo 15 min feito. Seu streak está garantido hoje.'}
        </p>
      )}

      <section className="hero">
        <div className="hero-top">
          <div>
            <p className="eyebrow">{next ? titles[next.key] : 'Hoje'}</p>
            <p className="hero-title">{!s ? '…' : next ? next.name.replace('Episódio: ', '') : 'Dia completo. Bom trabalho!'}</p>
            {next && <p className="muted small tnum">{next.meta}</p>}
          </div>
          {s && <Ring value={items.length - left.length} total={items.length} />}
        </div>
        {s && !next && (s.queue.length ? (
          <p className="muted tnum">Ainda há {s.queue.length} cards na fila, se quiser ir além.</p>
        ) : nextDue(s.cards) && <p className="muted">Próxima revisão {formatWhen(nextDue(s.cards)!)}.</p>)}
        {next && (
          <button className="btn btn-primary btn-lg cta" onClick={next.go}>
            {next.key === 'review' ? 'Começar revisão' : next.key === 'episode' ? 'Começar episódio' : 'Começar a falar'} <kbd>Enter</kbd>
          </button>
        )}
      </section>

      {s && (
        <section className="panel">
          <div className="panel-head">
            <h2>Daily Loop</h2>
            <div className="seg" role="tablist" aria-label="Duração">
              <button role="tab" aria-selected={s.mode === 'full'} onClick={() => setMode('full')}>40 min</button>
              <button role="tab" aria-selected={s.mode === 'quick'} onClick={() => setMode('quick')}>15 min</button>
            </div>
          </div>
          <ol className="loop">
            {items.map((i) => (
              <li key={i.key} className={i.done ? 'is-done' : ''}>
                <button className="loop-btn" onClick={i.go}>
                  <span className="loop-dot" />
                  <span className="loop-name">{i.name}<span className="small"> · {i.sub}</span></span>
                  <span className="loop-meta tnum">{i.meta}</span>
                </button>
              </li>
            ))}
          </ol>
          {s.mode === 'quick' && <p className="small">O modo 15 min mantém o seu streak. O episódio fica para amanhã.</p>}
        </section>
      )}

      {s && dueCycles(s.cycles, now.getTime()).length > 0 && (
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Revisar episódios</h2>
              <p className="muted small">Ouvir sem ler, repetir as frases que você errou e recontar. ~5 min cada.</p>
            </div>
          </div>
          <ul className="list">
            {dueCycles(s.cycles, now.getTime()).map((id) => {
              const e = EPISODES.find((x) => x.id === id)
              return e && (
                <li key={id}>
                  <button className="list-row" onClick={() => onEpisodeReview(id)}>
                    <span className="list-dot" />
                    <span className="list-main"><span>{e.title}</span><span className="small">{s.cycles[id].hard.length} frases difíceis</span></span>
                    <span className="list-meta tnum">{s.cycles[id].stage + 1}/6</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {s && !s.placed && (
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Teste de nível</h2>
              <p className="muted small">~15 min. Mede vocabulário, listening e fala, e define o ponto de partida da trilha.</p>
            </div>
            <button className="btn" onClick={onPlacement}>Fazer</button>
          </div>
        </section>
      )}

      {s && (
        <section className="stat-row tnum">
          <div className="stat"><b><CountUp to={s.reviews} /></b><span>revisados hoje</span></div>
          <div className="stat"><b><CountUp to={Math.round(s.log.speakSec / 60)} suffix=" min" /></b><span>falando hoje</span></div>
        </section>
      )}
    </div>
  )
}
