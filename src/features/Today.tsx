import { useEffect, useState } from 'react'
import { buildQueue, dayKey, nextDue } from '../core/srs'
import { db } from '../data/db'
import { formatWhen } from './format'
import { useHotkeys } from '../ui/useHotkeys'

interface Stats { due: number; fresh: number; total: number; doneToday: number; next: Date | null }

const greeting = (h: number) => (h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite')

const LOOP = [
  ['Revisão espaçada', '10 min', true],
  ['Listening do dia', '8 min', false],
  ['Ditado', '7 min', false],
  ['Shadowing', '5 min', false],
  ['Speak Out', '8 min', false],
] as const

export function Today({ onStart }: { onStart: () => void }) {
  const [s, setS] = useState<Stats | null>(null)

  useEffect(() => {
    ;(async () => {
      const now = new Date()
      const cards = await db.cards.toArray()
      const today = dayKey(now)
      const introduced = cards.filter((c) => c.introducedOn === today).length
      const q = buildQueue(cards, now, 20, introduced)
      const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
      setS({
        due: q.filter((c) => c.srs.reps > 0).length,
        fresh: q.filter((c) => c.srs.reps === 0).length,
        total: cards.length,
        doneToday: await db.reviews.where('at').aboveOrEqual(startOfDay).count(),
        next: nextDue(cards),
      })
    })()
  }, [])

  const now = new Date()
  const pending = s ? s.due + s.fresh : 0
  useHotkeys({ Enter: () => pending > 0 && onStart() })

  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">{now.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <h1>{greeting(now.getHours())}.</h1>
      </header>

      <section className="hero">
        <div className="hero-top">
          <div>
            <p className="eyebrow">Revisão de hoje</p>
            <p className="hero-title">{!s ? '…' : pending ? `${pending} cards esperando` : 'Tudo em dia'}</p>
          </div>
          {s && (
            <div className="hero-stats tnum">
              <span><b>{s.due}</b> revisões</span>
              <span><b>{s.fresh}</b> novos</span>
            </div>
          )}
        </div>
        {s && !pending && s.next && <p className="muted">Próxima revisão {formatWhen(s.next)}.</p>}
        <button className="btn btn-primary btn-lg cta" onClick={onStart} disabled={!pending}>
          {pending ? 'Começar revisão' : 'Nada para revisar agora'}
          {pending > 0 && <kbd>Enter</kbd>}
        </button>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>Daily Loop</h2>
          <span className="chip">~40 min</span>
        </div>
        <ol className="loop">
          {LOOP.map(([name, min, live]) => (
            <li key={name} className={live ? '' : 'is-soon'}>
              <span className="loop-dot" />
              <span className="loop-name">{name}</span>
              <span className="loop-meta tnum">{live ? min : 'em breve'}</span>
            </li>
          ))}
        </ol>
      </section>

      {s && (
        <section className="stat-row tnum">
          <div className="stat"><b>{s.doneToday}</b><span>revisados hoje</span></div>
          <div className="stat"><b>{s.total}</b><span>cards no deck</span></div>
        </section>
      )}
    </div>
  )
}
