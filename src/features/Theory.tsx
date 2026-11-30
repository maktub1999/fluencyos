import { useEffect, useState } from 'react'
import { TRACKS, type MapNode, type TheoryLesson } from '../core/theory'
import { getPrefixed, setMeta } from '../data/db'
import { speak } from '../speech/tts'

const LESSONS = TRACKS.flatMap((t) => t.lessons)

/** One mind-map branch: groups always show their branches; tapping a leaf reveals its example with audio. */
function Branch({ n }: { n: MapNode }) {
  const [open, setOpen] = useState(false)
  return (
    <li>
      {n.kids ? (
        <p className="mind-node is-group"><b lang="en">{n.en}</b> <span className="muted">{n.pt}</span></p>
      ) : (
        <button className={`mind-node ${open ? 'is-on' : ''}`} onClick={() => setOpen(!open)} aria-expanded={open}>
          <b lang="en">{n.en}</b> <span className="muted">{n.pt}</span>
        </button>
      )}
      {open && n.ex && (
        <p className="mind-ex" lang="en">
          <button className="link-btn" onClick={() => speak(n.ex!)} aria-label={`Ouvir: ${n.ex}`}>🔊</button> {n.ex}
        </p>
      )}
      {n.kids && <ul className="mind">{n.kids.map((k) => <Branch key={k.en} n={k} />)}</ul>}
    </li>
  )
}

function Lesson({ l, read, onRead, onBack, onNext }: { l: TheoryLesson; read: boolean; onRead: () => void; onBack: () => void; onNext?: () => void }) {
  return (
    <div className="page theory">
      <button className="link-btn" onClick={onBack}>← Teoria</button>
      <header className="page-head"><h1>{l.title}</h1></header>
      <p>{l.rule}</p>
      <section className="panel">
        <h2>Mapa</h2>
        <p className="small muted">Toque num galho para ver o exemplo e ouvir.</p>
        <div className="mind-root"><b lang="en">{l.map.en}</b> <span className="muted">{l.map.pt}</span></div>
        <ul className="mind">{l.map.kids!.map((k) => <Branch key={k.en} n={k} />)}</ul>
      </section>
      <section className="panel">
        <h2>Exemplos</h2>
        <ul className="theory-ex">
          {l.ex.map((x) => (
            <li key={x.en}>
              <button className="link-btn" onClick={() => speak(x.en)} aria-label={`Ouvir: ${x.en}`}>🔊</button>
              <span><span lang="en">{x.en}</span><br /><span className="small muted">{x.pt}</span></span>
            </li>
          ))}
        </ul>
      </section>
      {l.err && <section className="panel"><h2>Erro comum</h2><p>{l.err}</p></section>}
      <div className="row">
        {read ? <span className="chip">✓ Lida</span> : <button className="btn btn-primary" onClick={onRead}>✓ Marcar como lida</button>}
        {onNext && <button className="btn" onClick={onNext}>Próxima lição →</button>}
      </div>
    </div>
  )
}

export function Theory() {
  const [read, setRead] = useState<Record<string, boolean> | null>(null)
  const [open, setOpen] = useState<number | null>(null) // index into LESSONS
  useEffect(() => {
    getPrefixed<boolean>('theory:').then(setRead)
  }, [])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [open])
  if (!read) return null

  if (open !== null) {
    const l = LESSONS[open]
    return (
      <Lesson
        key={l.id}
        l={l}
        read={!!read[l.id]}
        onRead={() => setMeta(`theory:${l.id}`, true).then(() => setRead({ ...read, [l.id]: true }))}
        onBack={() => setOpen(null)}
        onNext={open + 1 < LESSONS.length ? () => setOpen(open + 1) : undefined}
      />
    )
  }

  return (
    <div className="page">
      <header className="page-head"><h1>Teoria</h1></header>
      {TRACKS.map((t, ti) => (
        <section key={t.id} className="panel">
          <div className="panel-head">
            <div>
              <h2>{ti + 1}. {t.title}</h2>
              <p className="muted small">{t.about}</p>
            </div>
            <span className="chip tnum">{t.lessons.filter((l) => read[l.id]).length}/{t.lessons.length}</span>
          </div>
          <ul className="list">
            {t.lessons.map((l) => (
              <li key={l.id}>
                <button className="list-row" onClick={() => setOpen(LESSONS.indexOf(l))}>
                  <span className={`list-dot ${read[l.id] ? 'is-done' : ''}`}>{read[l.id] ? '✓' : ''}</span>
                  <span className="list-main"><span>{l.title}</span></span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
