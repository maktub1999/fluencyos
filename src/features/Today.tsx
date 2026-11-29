import { useEffect, useState } from 'react'
import { FULL_SPEAK_SEC, REVIEW_CAP, streak, type DayStatus, type Mode } from '../core/goals'
import { nextDue } from '../core/srs'
import type { Episode } from '../core/episodes'
import { computeToday, getLogs, getMeta, setMeta } from '../data/db'
import { formatWhen } from './format'
import { useHotkeys } from '../ui/useHotkeys'

type State = Awaited<ReturnType<typeof computeToday>> & { streak: number; placed: boolean }
interface Item { key: 'review' | 'episode' | 'speak'; name: string; sub: string; meta: string; done: boolean; go: () => void }

const greeting = (h: number) => (h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite')

export function Today({ onReview, onEpisode, onSpeak, onPlacement }: {
  onReview: (limit: number | undefined) => void
  onEpisode: (id: string) => void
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
      setS({ ...t, streak: streak(days, new Date()).current, placed: (await getMeta<unknown[]>('placements', [])).length > 0 })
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

  return (
    <div className="page">
      <header className="page-head">
        <div className="row between">
          <p className="eyebrow">{now.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          {s && <span className={`chip tnum ${s.streak ? '' : 'chip-dim'}`} title="Dias seguidos (1 freeze por semana)">{s.streak} {s.streak === 1 ? 'dia seguido' : 'dias seguidos'}</span>}
        </div>
        <h1>{greeting(now.getHours())}.</h1>
      </header>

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
          </div>
          {next && <span className="muted small tnum">{next.meta}</span>}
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
          <div className="stat"><b>{s.reviews}</b><span>revisados hoje</span></div>
          <div className="stat"><b>{Math.round(s.log.speakSec / 60)} min</b><span>falando hoje</span></div>
        </section>
      )}
    </div>
  )
}
