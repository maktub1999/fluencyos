import { useEffect, useState } from 'react'
import { buildQueue, dayKey, nextDue } from '../core/srs'
import { db, getEpisodeResults } from '../data/db'
import { EPISODES, pickEpisode, type Episode } from '../core/episodes'
import { formatWhen } from './format'
import { useHotkeys } from '../ui/useHotkeys'

interface Stats { due: number; fresh: number; total: number; doneToday: number; next: Date | null; episode: Episode; episodeDone: boolean }

const greeting = (h: number) => (h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite')

export function Today({ onStart, onEpisode }: { onStart: () => void; onEpisode: (id: string) => void }) {
  const [s, setS] = useState<Stats | null>(null)

  useEffect(() => {
    ;(async () => {
      const now = new Date()
      const cards = await db.cards.toArray()
      const today = dayKey(now)
      const introduced = cards.filter((c) => c.introducedOn === today).length
      const q = buildQueue(cards, now, 20, introduced)
      const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
      const results = await getEpisodeResults()
      const doneToday = Object.entries(results).find(([, r]) => r.at >= startOfDay)
      setS({
        due: q.filter((c) => c.srs.reps > 0).length,
        fresh: q.filter((c) => c.srs.reps === 0).length,
        total: cards.length,
        doneToday: await db.reviews.where('at').aboveOrEqual(startOfDay).count(),
        next: nextDue(cards),
        // Once an episode is finished today, keep showing it as done instead of jumping to the next one.
        episode: doneToday ? EPISODES.find((e) => e.id === doneToday[0])! : pickEpisode(EPISODES, results),
        episodeDone: Boolean(doneToday),
      })
    })()
  }, [])

  const now = new Date()
  const pending = s ? s.due + s.fresh : 0
  // The hero always shows the single next thing to do: review first, then the episode.
  const next: 'review' | 'episode' | 'done' = !s ? 'review' : pending ? 'review' : s.episodeDone ? 'done' : 'episode'
  const goNext = () => (next === 'review' && pending ? onStart() : next === 'episode' && s ? onEpisode(s.episode.id) : undefined)
  useHotkeys({ Enter: goNext })

  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">{now.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <h1>{greeting(now.getHours())}.</h1>
      </header>

      <section className="hero">
        <div className="hero-top">
          <div>
            <p className="eyebrow">{next === 'review' ? 'Agora: revisão' : next === 'episode' ? 'Agora: episódio do dia' : 'Hoje'}</p>
            <p className="hero-title">
              {!s ? '…' : next === 'review' ? `${pending} cards esperando` : next === 'episode' ? s.episode.title : 'Dia completo. Bom trabalho!'}
            </p>
          </div>
          {s && next === 'review' && (
            <div className="hero-stats tnum">
              <span><b>{s.due}</b> revisões</span>
              <span><b>{s.fresh}</b> novos</span>
            </div>
          )}
          {s && next === 'episode' && <span className="muted small">{s.episode.level} · ~20 min</span>}
        </div>
        {s && next === 'done' && s.next && <p className="muted">Próxima revisão {formatWhen(s.next)}.</p>}
        {next !== 'done' && (
          <button className="btn btn-primary btn-lg cta" onClick={goNext} disabled={!s}>
            {next === 'review' ? 'Começar revisão' : 'Começar episódio'} <kbd>Enter</kbd>
          </button>
        )}
      </section>

      {s && (
        <section className="panel">
          <div className="panel-head">
            <h2>Daily Loop</h2>
            <span className="chip">~40 min</span>
          </div>
          <ol className="loop">
            <li className={pending ? '' : 'is-done'}>
              <button className="loop-btn" onClick={onStart} disabled={!pending}>
                <span className="loop-dot" />
                <span className="loop-name">Revisão espaçada</span>
                <span className="loop-meta tnum">{pending ? `${pending} cards` : 'feito'}</span>
              </button>
            </li>
            <li className={s.episodeDone ? 'is-done' : ''}>
              <button className="loop-btn" onClick={() => onEpisode(s.episode.id)}>
                <span className="loop-dot" />
                <span className="loop-name">
                  Episódio: {s.episode.title}
                  <span className="small"> · ouvir, ditado, shadowing</span>
                </span>
                <span className="loop-meta tnum">{s.episodeDone ? 'feito' : '20 min'}</span>
              </button>
            </li>
            <li className="is-soon">
              <span className="loop-btn">
                <span className="loop-dot" />
                <span className="loop-name">Speak Out</span>
                <span className="loop-meta">em breve</span>
              </span>
            </li>
          </ol>
        </section>
      )}

      {s && (
        <section className="stat-row tnum">
          <div className="stat"><b>{s.doneToday}</b><span>revisados hoje</span></div>
          <div className="stat"><b>{s.total}</b><span>cards no deck</span></div>
        </section>
      )}
    </div>
  )
}
