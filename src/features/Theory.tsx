import { useEffect, useState } from 'react'
import { TRACKS, quizFrom, type MapNode, type TheoryLesson } from '../core/theory'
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

/** Active recall: say the rule in your own words, then pick the English form for each meaning. */
function QuickQuiz({ l }: { l: TheoryLesson }) {
  const [qs, setQs] = useState(() => quizFrom(l.map))
  const [picks, setPicks] = useState<(number | null)[]>(() => qs.map(() => null))
  const [recall, setRecall] = useState(false)
  if (!qs.length) return null
  const done = picks.every((p) => p !== null)
  const right = picks.filter((p, i) => p === qs[i].answer).length
  const again = () => {
    const n = quizFrom(l.map)
    setQs(n)
    setPicks(n.map(() => null))
  }
  return (
    <section className="panel">
      <h2>Teste rápido</h2>
      <p className="small muted">Antes de olhar de novo: explique a regra em voz alta, com as suas palavras, em 2 frases.</p>
      {!recall ? (
        <button className="btn" onClick={() => setRecall(true)}>Já expliquei — conferir</button>
      ) : (
        <p className="word-note">{l.rule}</p>
      )}
      {qs.map((q, qi) => (
        <div key={qi} className="quiz">
          <p className="quiz-q">{qi + 1}. Como se diz “{q.q}”?</p>
          <div className="quiz-opts">
            {q.options.map((o, oi) => {
              const picked = picks[qi] !== null
              const cls = !picked ? '' : oi === q.answer ? 'is-right' : oi === picks[qi] ? 'is-wrong' : 'is-dim'
              return <button key={o} lang="en" className={`opt ${cls}`} disabled={picked} onClick={() => setPicks((p) => p.map((x, i) => (i === qi ? oi : x)))}>{o}</button>
            })}
          </div>
        </div>
      ))}
      {done && <p className="tnum">{right}/{qs.length} certas. <button className="link-btn" onClick={again}>Outro teste</button></p>}
    </section>
  )
}

function Lesson({ l, read, onRead, onBack, onNext }: { l: TheoryLesson; read: boolean; onRead: () => void; onBack: () => void; onNext?: () => void }) {
  return (
    <div className="page theory">
      <button className="link-btn" onClick={onBack}>← Voltar</button>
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
      <QuickQuiz l={l} />
      <div className="row">
        {read ? <span className="chip">✓ Lida</span> : <button className="btn btn-primary" onClick={onRead}>✓ Marcar como lida</button>}
        {onNext && <button className="btn" onClick={onNext}>Próxima lição →</button>}
      </div>
    </div>
  )
}

/** The theory library. `start` opens one lesson directly; `onBack` returns to the course. */
export function Theory({ start, onBack }: { start?: string; onBack?: () => void }) {
  const [read, setRead] = useState<Record<string, boolean> | null>(null)
  const [open, setOpen] = useState<number | null>(() => (start ? Math.max(0, LESSONS.findIndex((l) => l.id === start)) : null)) // index into LESSONS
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
        onBack={() => (start && onBack ? onBack() : setOpen(null))}
        onNext={open + 1 < LESSONS.length ? () => setOpen(open + 1) : undefined}
      />
    )
  }

  return (
    <div className="page">
      {onBack && <button className="link-btn" onClick={onBack}>← Curso</button>}
      <header className="page-head"><h1>Biblioteca de teoria</h1></header>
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
