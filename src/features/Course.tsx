import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { STEPS, position, type Section, type Unit } from '../core/course'
import { SECTIONS } from '../core/courseData'
import { dayKey } from '../core/srs'
import { streak, type DayLog, type DayStatus } from '../core/goals'
import { getCourseDone, getLogs, getXp } from '../data/db'
import { speak } from '../speech/tts'
import { Theory } from './Theory'

export type CourseStart = { unit: Unit; lesson: number } | { skip: Section }

const STEP_LABEL = ['Lição 1', 'Lição 2', 'Lição 3', 'Lição 4', 'Revisão']
const STEP_ICON = ['★', '★', '🎧', '🎤', '🏆']
const ZIGZAG = [0, 48, 72, 48, 0] // px to the side, per node; flips every other unit

/** The path: sections A1 → C1, unit banners and round lesson nodes that unlock one by one. */
export function Course({ onStart }: { onStart: (s: CourseStart) => void }) {
  const [done, setDone] = useState<Record<string, number> | null>(null)
  const [top, setTop] = useState({ xp: 0, today: 0, streak: 0 })
  const [tip, setTip] = useState<string | null>(null)
  const [library, setLibrary] = useState<string | true | null>(null) // true = the list, a string = one lesson
  const here = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    getCourseDone().then(setDone)
    Promise.all([getXp(), getLogs()]).then(([xp, logs]) => {
      const days = Object.fromEntries(Object.entries(logs).map(([k, l]) => [k, l.status])) as Record<string, DayStatus | undefined>
      setTop({ xp, today: (logs[dayKey(new Date())] as DayLog | undefined)?.xp ?? 0, streak: streak(days, new Date()).current })
    })
  }, [])
  useEffect(() => {
    if (done && !library) here.current?.scrollIntoView({ block: 'center' })
  }, [done, library])

  if (!done) return null
  if (library) return <Theory start={library === true ? undefined : library} onBack={() => setLibrary(null)} />

  const pos = position(SECTIONS, done)
  const units = SECTIONS.flatMap((s) => s.units)
  const at = pos ? units.indexOf(pos.unit) : units.length

  return (
    <div className="page">
      <header className="page-head">
        <h1>Curso</h1>
        <div className="course-top">
          <span className="chip chip-fire tnum" title="Dias seguidos">🔥 {top.streak}</span>
          <span className="chip chip-xp tnum" title="XP do curso">⚡ {top.xp} XP</span>
          <span className="chip tnum" title="XP hoje">Hoje: {top.today} XP</span>
        </div>
      </header>
      {!pos && <p className="notice notice-ok">Você concluiu o curso inteiro, do A1 ao C1. Toque em qualquer lição para praticar de novo.</p>}

      {SECTIONS.map((s) => {
        const finished = s.units.filter((u) => (done[u.id] ?? 0) >= STEPS).length
        return (
          <section key={s.id} className="panel">
            <div className="panel-head">
              <div>
                <h2>{s.title}</h2>
                <p className="muted small">{s.about}</p>
              </div>
              <span className="chip tnum">{finished}/{s.units.length}</span>
            </div>
            {finished < s.units.length && (
              <button className="btn" onClick={() => onStart({ skip: s })}>Já sei isso: teste para pular</button>
            )}
            <ol className="path">
              {s.units.map((u) => {
                const i = units.indexOf(u)
                const n = done[u.id] ?? 0
                const state = n >= STEPS ? 'is-done' : i === at ? 'is-here' : i > at ? 'is-locked' : ''
                const side = i % 2 ? -1 : 1
                return (
                  <li key={u.id} className={`path-unit ${state}`}>
                    <div className="unit-banner">
                      <div>
                        <span className="eyebrow">Unidade {i + 1}</span>
                        <b>{u.title}</b>
                        <span className="small">{u.goal}</span>
                      </div>
                      <button className="tip-btn" onClick={() => setTip(tip === u.id ? null : u.id)} aria-expanded={tip === u.id} aria-label={`Dica: ${u.title}`}>💡</button>
                    </div>
                    {tip === u.id && <Tip u={u} onLibrary={(id) => setLibrary(id)} />}
                    <div className="path-nodes">
                      {STEP_LABEL.map((label, k) => {
                        const nodeDone = k < n
                        const current = state === 'is-here' && k === n
                        const open = nodeDone || current
                        return (
                          <button
                            key={label}
                            ref={current ? here : undefined}
                            className={`node ${nodeDone ? 'is-done' : current ? 'is-here' : 'is-locked'}`}
                            style={{ '--x': `${side * ZIGZAG[k]}px` } as CSSProperties}
                            disabled={!open}
                            onClick={() => onStart({ unit: u, lesson: k })}
                            aria-label={`${u.title}: ${label}${nodeDone ? ' (feita, praticar de novo)' : current ? ' (começar)' : ' (bloqueada)'}`}
                          >
                            {current && <span className="node-bubble">{n === 0 && k === 0 ? 'Começar' : label}</span>}
                            {nodeDone && k < STEPS - 1 ? '✓' : STEP_ICON[k]}
                          </button>
                        )
                      })}
                    </div>
                  </li>
                )
              })}
            </ol>
          </section>
        )
      })}

      <section className="panel">
        <h2>Biblioteca de teoria</h2>
        <p className="small muted">As lições com mapa mental (fala rápida, tempos, phrasal verbs, chunks, formação de palavras) para consultar quando quiser.</p>
        <button className="btn" onClick={() => setLibrary(true)}>Abrir a biblioteca</button>
      </section>
    </div>
  )
}

function Tip({ u, onLibrary }: { u: Unit; onLibrary: (id: string) => void }) {
  return (
    <div className="course-tip">
      <p>{u.tip.rule}</p>
      {u.tip.err && <p className="word-note"><b>Erro comum:</b> {u.tip.err}</p>}
      <ul className="theory-ex">
        {u.phrases.slice(0, 3).map((p) => (
          <li key={p.en}>
            <button className="link-btn" onClick={() => speak(p.en)} aria-label={`Ouvir: ${p.en}`}>🔊</button>
            <span><span lang="en">{p.en}</span><br /><span className="small muted">{p.pt}</span></span>
          </li>
        ))}
      </ul>
      {u.tip.ref && <button className="link-btn" onClick={() => onLibrary(u.tip.ref!)}>Ver o mapa completo na biblioteca →</button>}
    </div>
  )
}
