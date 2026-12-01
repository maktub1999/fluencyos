import { useEffect, useRef, useState } from 'react'
import { SKIP_PASS, STEPS, accepts, lessonExercises, lessonXp, skipTest, spokenScore, unitWords, type Exercise } from '../core/course'
import { compareWords } from '../core/dictation'
import { finishLesson, skipUnits } from '../data/db'
import { recognize, sttAvailable } from '../speech/stt'
import { speak, ttsAvailable } from '../speech/tts'
import { Tokens } from '../ui/Tokens'
import type { CourseStart } from './Course'

type Verdict = { ok: boolean; answer?: string; said?: string } | null

/** Plays one lesson (or a section test): exercise, check, feedback, next. A missed exercise comes back once at the end. */
export function CourseLesson({ start, onExit }: { start: CourseStart; onExit: () => void }) {
  const isSkip = 'skip' in start
  const [queue, setQueue] = useState<Exercise[]>(() => (isSkip ? skipTest(start.skip) : lessonExercises(start.unit, start.lesson)))
  const [total] = useState(queue.length)
  const [i, setI] = useState(0)
  const [verdict, setVerdict] = useState<Verdict>(null)
  const [mistakes, setMistakes] = useState(0)
  const [ready, setReady] = useState(false) // the exercise has an answer to check
  const answer = useRef<() => Verdict>(() => null)
  const [result, setResult] = useState<{ xp: number; passed?: boolean } | null>(null)

  const ex = queue[i]

  const check = () => {
    const v = answer.current()
    if (!v) return
    setVerdict(v)
    navigator.vibrate?.(v.ok ? 8 : [20, 40, 20])
    if (!v.ok) {
      setMistakes((m) => m + 1)
      if (!isSkip) setQueue((q) => [...q, ex]) // try it again before the end
    }
  }

  const next = async () => {
    setVerdict(null)
    setReady(false)
    if (i + 1 < queue.length) return setI(i + 1)
    if (isSkip) {
      const passed = (total - mistakes) / total >= SKIP_PASS
      if (passed) await skipUnits(start.skip.units.map((u) => u.id), STEPS)
      return setResult({ xp: 0, passed })
    }
    const xp = lessonXp(mistakes)
    await finishLesson(start.unit.id, start.lesson, xp, unitWords(start.unit))
    setResult({ xp })
  }

  const doneCount = Math.min(i + (verdict ? 1 : 0), total)

  if (result)
    return (
      <div className="focus">
        <div className="finish">
          <div className="finish-mark" aria-hidden>{result.passed === false ? '↺' : '✓'}</div>
          {isSkip ? (
            <>
              <h1>{result.passed ? 'Seção liberada' : 'Ainda não'}</h1>
              <p className="muted tnum">{total - mistakes} de {total} certas. {result.passed ? 'Você pode seguir para a próxima seção.' : `Precisa de ${Math.ceil(total * SKIP_PASS)} para pular. Faça as unidades: elas vão rápido para quem já sabe.`}</p>
            </>
          ) : (
            <>
              <h1>Lição concluída</h1>
              <p className="muted tnum">+{result.xp} XP · {mistakes === 0 ? 'sem erros' : `${mistakes} ${mistakes === 1 ? 'erro corrigido' : 'erros corrigidos'}`}</p>
            </>
          )}
          <button className="btn btn-primary btn-lg" onClick={onExit}>Continuar</button>
        </div>
      </div>
    )

  return (
    <div className="focus">
      <header className="focus-bar">
        <button className="icon-btn" onClick={onExit} aria-label="Sair da lição">
          <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
        <div className="progress" role="progressbar" aria-valuenow={doneCount} aria-valuemax={total}>
          <span style={{ width: `${(Math.min(i, total) / total) * 100}%` }} />
        </div>
        <span className="tnum muted counter">{isSkip ? 'Teste' : `${mistakes ? `${mistakes} ✗` : ''}`}</span>
      </header>

      <article key={i} className="card-stage lesson-stage">
        <Step ex={ex} locked={!!verdict} bind={(f, can) => { answer.current = f; setReady(can) }} onAuto={(v) => { setVerdict(v); if (!v.ok) setMistakes((m) => m + 1) }} />
      </article>

      <footer className={`answer-bar lesson-bar ${verdict ? (verdict.ok ? 'is-ok' : 'is-bad') : ''}`}>
        {verdict && (
          <div className="lesson-feedback" role="status">
            <b>{verdict.ok ? 'Isso!' : 'Resposta certa:'}</b>
            {!verdict.ok && verdict.answer && <span lang="en"> {verdict.answer}</span>}
            {verdict.said && <Tokens c={compareWords(verdict.answer ?? '', verdict.said)} />}
          </div>
        )}
        {verdict ? (
          <button className="btn btn-primary btn-lg btn-block" onClick={next}>Continuar</button>
        ) : (
          <button className="btn btn-primary btn-lg btn-block" onClick={check} disabled={!ready}>Verificar</button>
        )}
      </footer>
    </div>
  )
}

type Bind = (check: () => Verdict, ready: boolean) => void

function Step({ ex, locked, bind, onAuto }: { ex: Exercise; locked: boolean; bind: Bind; onAuto: (v: NonNullable<Verdict>) => void }) {
  switch (ex.type) {
    case 'choose': return <Choose ex={ex} locked={locked} bind={bind} />
    case 'build': return <Build ex={ex} locked={locked} bind={bind} />
    case 'type': return <TypeIt ex={ex} locked={locked} bind={bind} />
    case 'gap': return <Gap ex={ex} locked={locked} bind={bind} />
    case 'pairs': return <Pairs ex={ex} onDone={onAuto} />
    case 'speak': return <Speak ex={ex} locked={locked} bind={bind} onAuto={onAuto} />
  }
}

const Listen = ({ text, auto = true }: { text: string; auto?: boolean }) => {
  useEffect(() => {
    if (auto) speak(text)
  }, [text, auto])
  if (!ttsAvailable()) return <p className="card-en" lang="en">{text}</p>
  return (
    <div className="row lesson-listen">
      <button className="icon-btn big" onClick={() => speak(text)} aria-label="Ouvir">🔊</button>
      <button className="icon-btn" onClick={() => speak(text, 0.7)} aria-label="Ouvir devagar">🐢</button>
    </div>
  )
}

function Choose({ ex, locked, bind }: { ex: Extract<Exercise, { type: 'choose' }>; locked: boolean; bind: Bind }) {
  const [pick, setPick] = useState<number | null>(null)
  useEffect(() => bind(() => ({ ok: pick === ex.answer, answer: ex.options[ex.answer] }), pick !== null), [pick]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <p className="eyebrow">O que significa?</p>
      <Listen text={ex.phrase.en} />
      <p className="card-en" lang="en">{ex.phrase.en}</p>
      <div className="quiz-opts lesson-opts">
        {ex.options.map((o, k) => {
          const cls = !locked ? (pick === k ? 'is-picked' : '') : k === ex.answer ? 'is-right' : k === pick ? 'is-wrong' : 'is-dim'
          return <button key={o} className={`opt ${cls}`} disabled={locked} onClick={() => setPick(k)}>{o}</button>
        })}
      </div>
    </>
  )
}

function Build({ ex, locked, bind }: { ex: Extract<Exercise, { type: 'build' }>; locked: boolean; bind: Bind }) {
  const [chosen, setChosen] = useState<number[]>([]) // indexes into the bank
  const text = chosen.map((k) => ex.bank[k]).join(' ')
  useEffect(() => bind(() => ({ ok: accepts(ex.phrase, text), answer: ex.phrase.en }), chosen.length > 0), [chosen]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <p className="eyebrow">{ex.listen ? 'Ouça e monte a frase' : 'Monte em inglês'}</p>
      {ex.listen ? <Listen text={ex.phrase.en} /> : <p className="card-pt">{ex.phrase.pt}</p>}
      <div className="tile-line" aria-label="Sua resposta" lang="en">
        {chosen.map((k) => <button key={k} className="tile" disabled={locked} onClick={() => setChosen(chosen.filter((x) => x !== k))}>{ex.bank[k]}</button>)}
      </div>
      <div className="tile-bank" lang="en">
        {ex.bank.map((w, k) => <button key={k} className="tile" disabled={locked || chosen.includes(k)} onClick={() => setChosen([...chosen, k])}>{w}</button>)}
      </div>
    </>
  )
}

function TypeIt({ ex, locked, bind }: { ex: Extract<Exercise, { type: 'type' }>; locked: boolean; bind: Bind }) {
  const [text, setText] = useState('')
  useEffect(() => bind(() => {
    const ok = accepts(ex.phrase, text)
    return { ok, answer: ex.phrase.en, said: ok ? undefined : text }
  }, text.trim().length > 0), [text]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <p className="eyebrow">Ouça e escreva</p>
      <Listen text={ex.phrase.en} />
      {!ttsAvailable() && <p className="small muted">Sem áudio neste navegador: copie a frase acima.</p>}
      <textarea className="dict-input" rows={2} value={text} disabled={locked} onChange={(e) => setText(e.target.value)} placeholder="Digite o que ouviu" lang="en" autoComplete="off" autoCapitalize="off" spellCheck={false} aria-label="Digite a frase em inglês" />
    </>
  )
}

function Gap({ ex, locked, bind }: { ex: Extract<Exercise, { type: 'gap' }>; locked: boolean; bind: Bind }) {
  const [pick, setPick] = useState<number | null>(null)
  useEffect(() => bind(() => ({ ok: pick === ex.answer, answer: ex.phrase.en }), pick !== null), [pick]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <p className="eyebrow">Complete a frase</p>
      <p className="card-en" lang="en">{ex.before}<span className="gap-slot">{pick === null ? '     ' : ex.options[pick]}</span>{ex.after}</p>
      <p className="card-pt card-pt-sub">{ex.phrase.pt}</p>
      <div className="tile-bank" lang="en">
        {ex.options.map((o, k) => {
          const cls = locked && k === ex.answer ? 'is-right' : locked && k === pick ? 'is-wrong' : pick === k ? 'is-picked' : ''
          return <button key={o} className={`tile ${cls}`} disabled={locked} onClick={() => setPick(k)}>{o}</button>
        })}
      </div>
    </>
  )
}

function Pairs({ ex, onDone }: { ex: Extract<Exercise, { type: 'pairs' }>; onDone: (v: NonNullable<Verdict>) => void }) {
  const [right] = useState(() => [...ex.pairs].sort(() => Math.random() - 0.5))
  const [en, setEn] = useState<string | null>(null)
  const [matched, setMatched] = useState<string[]>([])
  const [flash, setFlash] = useState('')
  const tryPt = (pt: string) => {
    if (!en) return
    if (ex.pairs.find((p) => p.en === en)?.pt === pt) {
      const m = [...matched, en]
      setMatched(m)
      if (m.length === ex.pairs.length) onDone({ ok: true }) // a warm-up: misses are fixed on the spot
    } else {
      setFlash(pt)
      setTimeout(() => setFlash(''), 400)
    }
    setEn(null)
  }
  return (
    <>
      <p className="eyebrow">Ligue os pares</p>
      <div className="pairs">
        <div className="pairs-col" lang="en">
          {ex.pairs.map((p) => (
            <button key={p.en} className={`opt ${en === p.en ? 'is-picked' : ''} ${matched.includes(p.en) ? 'is-dim' : ''}`} disabled={matched.includes(p.en)} onClick={() => { setEn(p.en); speak(p.en) }}>{p.en}</button>
          ))}
        </div>
        <div className="pairs-col">
          {right.map((p) => (
            <button key={p.pt} className={`opt ${flash === p.pt ? 'is-wrong' : ''} ${matched.includes(p.en) ? 'is-dim' : ''}`} disabled={matched.includes(p.en)} onClick={() => tryPt(p.pt)}>{p.pt}</button>
          ))}
        </div>
      </div>
    </>
  )
}

function Speak({ ex, locked, bind, onAuto }: { ex: Extract<Exercise, { type: 'speak' }>; locked: boolean; bind: Bind; onAuto: (v: NonNullable<Verdict>) => void }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => bind(() => null, false), []) // eslint-disable-line react-hooks/exhaustive-deps
  const talk = async () => {
    setBusy(true)
    setErr('')
    try {
      const said = await recognize().result
      if (!said.trim()) return setErr('Não ouvi nada. Tente de novo.')
      onAuto({ ok: spokenScore(ex.phrase, said) >= 0.7, answer: ex.phrase.en, said })
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <p className="eyebrow">Fale em voz alta</p>
      <p className="card-en" lang="en">{ex.phrase.en}</p>
      <p className="card-pt card-pt-sub">{ex.phrase.pt}</p>
      <Listen text={ex.phrase.en} auto={false} />
      {!locked && (
        <div className="row lesson-speak">
          {sttAvailable() && <button className={`btn btn-primary btn-lg ${busy ? 'is-rec' : ''}`} onClick={talk} disabled={busy}>{busy ? 'Ouvindo…' : '🎤 Toque e fale'}</button>}
          <button className="link-btn" onClick={() => onAuto({ ok: true })}>Não posso falar agora</button>
        </div>
      )}
      {err && <p className="notice" role="alert">{err}</p>}
    </>
  )
}
