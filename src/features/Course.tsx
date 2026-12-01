import { useEffect, useState } from 'react'
import { STEPS, position, type Section, type Unit } from '../core/course'
import { SECTIONS } from '../core/courseData'
import { dayKey } from '../core/srs'
import { getCourseDone, getMeta, getXp } from '../data/db'
import type { DayLog } from '../core/goals'
import { speak } from '../speech/tts'
import { Theory } from './Theory'

export type CourseStart = { unit: Unit; lesson: number } | { skip: Section }

const STEP_LABEL = ['Lição 1', 'Lição 2', 'Lição 3', 'Lição 4', 'Revisão']

/** The path: sections A1 → C1, units in order, each with 4 lessons and a review that unlock one by one. */
export function Course({ onStart }: { onStart: (s: CourseStart) => void }) {
  const [done, setDone] = useState<Record<string, number> | null>(null)
  const [xp, setXp] = useState({ total: 0, today: 0 })
  const [tip, setTip] = useState<string | null>(null)
  const [library, setLibrary] = useState<string | true | null>(null) // true = the list, a string = one lesson

  useEffect(() => {
    getCourseDone().then(setDone)
    Promise.all([getXp(), getMeta<DayLog | null>(`log:${dayKey(new Date())}`, null)]).then(([total, log]) => setXp({ total, today: log?.xp ?? 0 }))
  }, [])

  if (!done) return null
  if (library) return <Theory start={library === true ? undefined : library} onBack={() => setLibrary(null)} />

  const here = position(SECTIONS, done)
  const units = SECTIONS.flatMap((s) => s.units)
  const at = here ? units.indexOf(here.unit) : units.length

  return (
    <div className="page">
      <header className="page-head">
        <h1>Curso</h1>
        <p className="muted small tnum">{xp.total} XP no total · {xp.today} XP hoje</p>
      </header>

      {here && (
        <section className="panel course-next">
          <p className="eyebrow">{here.section.title}</p>
          <h2>{here.unit.title}</h2>
          <p className="small muted">{here.unit.goal}</p>
          <button className="btn btn-primary btn-lg" onClick={() => onStart({ unit: here.unit, lesson: here.lesson })}>
            {here.lesson === 0 ? 'Começar' : 'Continuar'}: {STEP_LABEL[here.lesson]}
          </button>
        </section>
      )}
      {!here && <p className="notice notice-ok">Você concluiu todas as seções disponíveis. Novas seções chegam nas próximas versões.</p>}

      {SECTIONS.map((s) => {
        const sectionDone = s.units.every((u) => (done[u.id] ?? 0) >= STEPS)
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
            {!sectionDone && (
              <button className="link-btn small" onClick={() => onStart({ skip: s })}>Já sei isso: fazer o teste para pular a seção</button>
            )}
            <ol className="path">
              {s.units.map((u) => {
                const i = units.indexOf(u)
                const n = done[u.id] ?? 0
                const state = n >= STEPS ? 'is-done' : i === at ? 'is-here' : i > at ? 'is-locked' : ''
                return (
                  <li key={u.id} className={`path-unit ${state}`}>
                    <div className="path-head">
                      <span className="path-dot" aria-hidden>{n >= STEPS ? '✓' : i + 1}</span>
                      <div className="path-main">
                        <b>{u.title}</b>
                        <span className="small muted">{u.goal}</span>
                        <span className="path-steps" aria-label={`${Math.min(n, STEPS)} de ${STEPS} etapas`}>
                          {STEP_LABEL.map((l, k) => <span key={l} className={k < n ? 'is-on' : ''} title={l} />)}
                        </span>
                      </div>
                    </div>
                    {state !== 'is-locked' && (
                      <div className="row path-actions">
                        <button className="link-btn" onClick={() => setTip(tip === u.id ? null : u.id)} aria-expanded={tip === u.id}>💡 Dica</button>
                        {n >= STEPS && <button className="link-btn" onClick={() => onStart({ unit: u, lesson: STEPS - 1 })}>Praticar de novo</button>}
                        {n > 0 && n < STEPS && <button className="link-btn" onClick={() => onStart({ unit: u, lesson: n - 1 })}>Refazer {STEP_LABEL[n - 1].toLowerCase()}</button>}
                      </div>
                    )}
                    {tip === u.id && <Tip u={u} onLibrary={(id) => setLibrary(id)} />}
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
