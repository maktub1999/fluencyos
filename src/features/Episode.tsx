import { useEffect, useRef, useState, type ReactNode } from 'react'
import { compareWords, type Comparison } from '../core/dictation'
import { EPISODES, minedCard, type Episode } from '../core/episodes'
import { newStudyCard } from '../core/srs'
import { bumpLog, db, getMeta, setMeta } from '../data/db'
import { recordingAvailable, startRecording } from '../speech/recorder'
import { recognize, sttAvailable } from '../speech/stt'
import { ttsAvailable } from '../speech/tts'
import { useHotkeys } from '../ui/useHotkeys'
import { usePlayer } from './usePlayer'
import { Explain } from './Explain'
import { Tokens } from '../ui/Tokens'
import { Turn } from './SpeakOut'
import { advanceCycle, cycleDone, hardLines, startCycle, type Cycle } from '../core/cycle'
import { retellMessage } from '../core/lesson'
import { copyText } from '../ui/copy'
import { formatWhen } from './format'
import { senseGroups } from '../core/chunks'

type Step = 'listen' | 'quiz' | 'dictation' | 'transcript' | 'shadow' | 'retell' | 'done'
const STEPS: [Step, string][] = [
  ['listen', 'Ouvir'],
  ['quiz', 'Perguntas'],
  ['dictation', 'Ditado'],
  ['transcript', 'Transcript'],
  ['shadow', 'Shadowing'],
  ['retell', 'Reconto'],
]
// A spaced review drills only the hard lines, then retells.
const REVIEW_STEPS: [Step, string][] = [
  ['listen', 'Ouvir'],
  ['shadow', 'Frases difíceis'],
  ['retell', 'Reconto'],
]
const SPEEDS = [0.8, 1, 1.25, 1.5]
// Shadowing speed ladder: a line climbs a step each time you get 80% or more.
const LADDER = [0.75, 1, 1.15]
const pct = (x: number) => `${Math.round(x * 100)}%`
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0)

interface Resume { step: Step; comp: number; dict: number[]; shadow: number[] }

export function EpisodeView({ id, onExit, review, custom }: { id: string; onExit: () => void; review?: boolean; custom?: Episode }) {
  const ep = custom ?? EPISODES.find((e) => e.id === id) ?? EPISODES[0]
  const [step, setStep] = useState<Step>('listen')
  const [rate, setRate] = useState(1)
  const [comp, setComp] = useState(0)
  const [dict, setDict] = useState<number[]>([])
  const [shadow, setShadow] = useState<number[]>([])
  const [loop, setLoop] = useState<Cycle | null>(null)
  const [ready, setReady] = useState(Boolean(review)) // false until a saved position is restored
  const [resumed, setResumed] = useState(false)
  const steps = review ? REVIEW_STEPS : ep.questions.length ? STEPS : STEPS.filter(([s]) => s !== 'quiz')
  const player = usePlayer(rate)
  const cycle = () => setRate((r) => SPEEDS[(SPEEDS.indexOf(r) + 1) % SPEEDS.length])

  useEffect(() => {
    getMeta('rate', 1).then((r) => setRate(SPEEDS.includes(r) ? r : 1))
    getMeta<Cycle | null>(`cycle:${ep.id}`, null).then(setLoop)
    if (!review)
      getMeta<Resume | null>(`resume:${ep.id}`, null).then((r) => {
        if (r && r.step !== 'listen' && r.step !== 'done') {
          setComp(r.comp)
          setDict(r.dict)
          setShadow(r.shadow)
          setStep(r.step)
          setResumed(true)
        }
        setReady(true)
      })
  }, [])

  // Remember where you stopped, so a 5-minute gap in the day can pick it up.
  useEffect(() => {
    if (!ready || review) return
    setMeta(`resume:${ep.id}`, step === 'listen' || step === 'done' ? null : { step, comp, dict, shadow })
  }, [step, ready]) // eslint-disable-line react-hooks/exhaustive-deps

  const go = (s: Step) => {
    player.stop()
    setStep(s)
  }

  useHotkeys({ Escape: onExit, s: cycle })

  const stepIdx = steps.findIndex(([s]) => s === step)
  if ((review && !loop) || !ready) return <div className="focus" />
  const restart = () => {
    setComp(0)
    setDict([])
    setShadow([])
    setResumed(false)
    go('listen')
  }

  return (
    <div className="focus">
      <header className="focus-bar">
        <button className="icon-btn" onClick={onExit} aria-label="Sair do episódio (Esc)">
          <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
        <ol className="steps" aria-label="Etapas">
          {steps.map(([s, label], i) => (
            <li key={s} className={i < stepIdx || step === 'done' ? 'is-done' : i === stepIdx ? 'is-now' : ''}>
              <span>{label}</span>
            </li>
          ))}
        </ol>
        <button className={`chip chip-btn tnum ${rate !== 1 ? 'is-on' : ''}`} onClick={cycle} title="Velocidade (S): 0.8× · 1× · 1.25× · 1.5×">
          {rate}×
        </button>
      </header>

      <div className="ep-head">
        <p className="eyebrow">{review && loop ? `Revisão ${loop.stage + 1} de 6 · ` : ''}{ep.level} · {ep.topic}</p>
        <h1>{ep.title}</h1>
        {resumed && step !== 'done' && <p className="small muted">Continuando de onde você parou. <button className="link-btn" onClick={restart}>Recomeçar</button></p>}
      </div>

      {!ttsAvailable() && <p className="notice">Áudio indisponível neste navegador. Use Chrome, Edge ou Safari para os episódios.</p>}

      {step === 'listen' && <Listen ep={ep} player={player} next={review ? 'Já ouvi — frases difíceis' : 'Já ouvi — responder perguntas'} onNext={() => go(review ? 'shadow' : ep.questions.length ? 'quiz' : 'dictation')} />}
      {step === 'quiz' && <Quiz ep={ep} onNext={(score) => { setComp(score); go('dictation') }} />}
      {step === 'dictation' && <Dictation ep={ep} rate={rate} player={player} onNext={(scores) => { setDict(scores); go('transcript') }} />}
      {step === 'transcript' && <Transcript ep={ep} player={player} onNext={() => go('shadow')} />}
      {step === 'shadow' && <Shadow ep={ep} idx={review ? loop!.hard : ep.shadow} player={player} onNext={(scores) => { setShadow(scores); go('retell') }} />}
      {step === 'retell' && <Retell ep={ep} player={player} onNext={() => go('done')} />}
      {step === 'done' && (review ? <ReviewDone ep={ep} cycle={loop!} shadow={shadow} onExit={onExit} /> : <Done ep={ep} comp={comp} dict={dict} shadow={shadow} custom={Boolean(custom)} onExit={onExit} />)}
    </div>
  )
}

type Player = ReturnType<typeof usePlayer>
const all = (ep: Episode) => ep.lines.map((_, i) => i)

function Listen({ ep, player, next, onNext }: { ep: Episode; player: Player; next: string; onNext: () => void }) {
  const toggle = () => (player.playing !== null ? player.stop() : player.play(ep.lines, all(ep)))
  useHotkeys({ Space: toggle, Enter: onNext, r: () => player.play(ep.lines, all(ep)) })
  const line = player.playing !== null ? ep.lines[player.playing] : null
  return (
    <section className="ep-body center">
      <p className="muted">Ouça o diálogo inteiro sem ler. Repita quantas vezes quiser.</p>
      <button className={`listen-btn ${player.playing !== null ? 'is-playing' : ''}`} onClick={toggle} aria-label={player.playing !== null ? 'Pausar (Espaço)' : 'Ouvir o diálogo (Espaço)'}>
        {player.playing !== null ? (
          <svg viewBox="0 0 24 24" width={34} height={34} fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
        ) : (
          <svg viewBox="0 0 24 24" width={34} height={34} fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" /></svg>
        )}
      </button>
      <p className="tnum muted small speaking">{line ? `${line.name} · fala ${player.playing! + 1} de ${ep.lines.length}` : `${ep.lines.length} falas`}</p>
      <footer className="answer-bar">
        <button className="btn btn-primary btn-lg btn-block" onClick={onNext}>{next} <kbd>Enter</kbd></button>
      </footer>
    </section>
  )
}

function Quiz({ ep, onNext }: { ep: Episode; onNext: (score: number) => void }) {
  const [picks, setPicks] = useState<(number | null)[]>(ep.questions.map(() => null))
  const finished = picks.every((p) => p !== null)
  const score = picks.filter((p, i) => p === ep.questions[i].answer).length / ep.questions.length
  useHotkeys({ Enter: () => finished && onNext(score) })
  return (
    <section className="ep-body">
      {ep.questions.map((q, qi) => (
        <div key={qi} className="quiz">
          <p className="quiz-q">{qi + 1}. {q.q}</p>
          <div className="quiz-opts">
            {q.options.map((o, oi) => {
              const picked = picks[qi] !== null
              const cls = !picked ? '' : oi === q.answer ? 'is-right' : oi === picks[qi] ? 'is-wrong' : 'is-dim'
              return (
                <button key={oi} className={`opt ${cls}`} disabled={picked} onClick={() => setPicks((p) => p.map((x, i) => (i === qi ? oi : x)))}>
                  {o}
                </button>
              )
            })}
          </div>
        </div>
      ))}
      <footer className="answer-bar">
        <button className="btn btn-primary btn-lg btn-block" disabled={!finished} onClick={() => onNext(score)}>
          {finished ? `${Math.round(score * 3)}/3 certas — ir para o ditado` : 'Responda as 3 perguntas'} {finished && <kbd>Enter</kbd>}
        </button>
      </footer>
    </section>
  )
}

function Dictation({ ep, rate, player, onNext }: { ep: Episode; rate: number; player: Player; onNext: (scores: number[]) => void }) {
  const [k, setK] = useState(0)
  const [text, setText] = useState('')
  const [res, setRes] = useState<Comparison | null>(null)
  const [explain, setExplain] = useState(false)
  const [scores, setScores] = useState<number[]>([])
  const input = useRef<HTMLInputElement>(null)
  const i = ep.dictation[k]
  const playLine = () => player.play(ep.lines, [i])

  useEffect(() => {
    playLine()
    input.current?.focus()
  }, [k, rate]) // eslint-disable-line react-hooks/exhaustive-deps

  const submit = () => {
    if (!res) {
      const r = compareWords(ep.lines[i].en, text)
      setRes(r)
      setScores((s) => [...s, r.score])
      return
    }
    if (k + 1 < ep.dictation.length) {
      setK(k + 1)
      setText('')
      setRes(null)
    } else onNext(scores)
  }

  return (
    <section className="ep-body">
      <p className="muted">Ouça e digite exatamente o que ouviu. <span className="tnum">{k + 1}/{ep.dictation.length}</span></p>
      <form className="dict" onSubmit={(e) => { e.preventDefault(); submit() }}>
        <button type="button" className="icon-btn big" onClick={playLine} aria-label="Ouvir de novo (Ctrl+Espaço)">
          <svg viewBox="0 0 24 24" width={22} height={22} fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round"><path d="M4 9v6h4l5 4V5L8 9H4ZM16.5 8.5a5 5 0 0 1 0 7" /></svg>
        </button>
        <input
          ref={input}
          className="dict-input"
          value={text}
          readOnly={Boolean(res)}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.ctrlKey && e.key === ' ') {
              e.preventDefault()
              playLine()
            }
          }}
          placeholder="Digite o que ouviu…"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          lang="en"
        />
      </form>
      <div className="speeds" role="group" aria-label="Ouvir a frase em outra velocidade">
        <span className="small">Ouvir em</span>
        {[1, 1.25, 1.5].map((r) => (
          <button key={r} type="button" className="chip chip-btn tnum" onClick={() => player.play(ep.lines, [i], r)}>{r}×</button>
        ))}
        <button type="button" className="chip chip-btn" onClick={() => player.chunks(ep.lines[i], senseGroups(ep.lines[i].en), 0.9)}>Em blocos</button>
      </div>
      <p className="small hide-touch">Ctrl+Espaço ouve de novo · S alterna a velocidade fora do campo</p>
      {res && (
        <div className="dict-result">
          <p className="eyebrow">Você pegou {pct(res.score)}</p>
          <Tokens c={res} />
          <p className="muted">{ep.lines[i].en}</p>
          <p className="small">{ep.lines[i].pt}</p>
          <button type="button" className="link-btn" onClick={() => setExplain(true)}>💡 Explicar</button>
        </div>
      )}
      {explain && <Explain en={ep.lines[i].en} pt={ep.lines[i].pt} onClose={() => setExplain(false)} />}
      <footer className="answer-bar">
        <button className="btn btn-primary btn-lg btn-block" onClick={submit}>
          {!res ? (text ? 'Conferir' : 'Não sei — mostrar') : k + 1 < ep.dictation.length ? 'Próxima' : 'Ver o transcript'} <kbd>Enter</kbd>
        </button>
      </footer>
    </section>
  )
}

function Transcript({ ep, player, onNext }: { ep: Episode; player: Player; onNext: () => void }) {
  const [showPt, setShowPt] = useState(false)
  const [mined, setMined] = useState<Set<string>>(new Set())
  const [explain, setExplain] = useState<number | null>(null)

  useEffect(() => {
    const ids = ep.lines.map((_, i) => minedCard(ep, i).id)
    db.cards.where('id').anyOf(ids).primaryKeys().then((keys) => setMined(new Set(keys as string[])))
  }, [ep])

  const mine = async (i: number) => {
    const seed = minedCard(ep, i)
    if (mined.has(seed.id)) return
    if (!(await db.cards.get(seed.id))) {
      await db.cards.add(newStudyCard(seed))
      await bumpLog({ mined: 1 })
    }
    setMined((m) => new Set(m).add(seed.id))
    navigator.vibrate?.(8)
  }

  useHotkeys({ Enter: onNext, Space: () => (player.playing !== null ? player.stop() : player.play(ep.lines, all(ep))) })

  return (
    <section className="ep-body">
      <div className="row between">
        <p className="muted">Toque numa fala para ouvir. <b>💡</b> explica a frase e <b>+</b> manda para o seu deck.</p>
        <button className="link-btn" onClick={() => setShowPt((v) => !v)}>{showPt ? 'Ocultar tradução' : 'Mostrar tradução'}</button>
      </div>
      <ol className="script">
        {ep.lines.map((l, i) => {
          const isMined = mined.has(minedCard(ep, i).id)
          return (
            <li key={i} className={`${player.playing === i ? 'is-playing' : ''} spk-${l.s}`}>
              <button className="script-line" onClick={() => player.play(ep.lines, [i])}>
                <span className="script-name">{l.name}</span>
                <span className="script-en">{l.en}</span>
                {showPt && <span className="script-pt">{l.pt}</span>}
              </button>
              <button className="mine" onClick={() => setExplain(i)} aria-label="Explicar a frase">💡</button>
              {l.pt && (
                <button className={`mine ${isMined ? 'is-mined' : ''}`} onClick={() => mine(i)} aria-label={isMined ? 'Já está no deck' : 'Adicionar ao deck'} disabled={isMined}>
                  {isMined ? '✓' : '+'}
                </button>
              )}
            </li>
          )
        })}
      </ol>
      {explain !== null && <Explain en={ep.lines[explain].en} pt={ep.lines[explain].pt} onClose={() => setExplain(null)} />}
      <footer className="answer-bar">
        <button className="btn btn-primary btn-lg btn-block" onClick={onNext}>Ir para o shadowing <kbd>Enter</kbd></button>
      </footer>
    </section>
  )
}

type Take = { state: 'idle' | 'recording' | 'result'; heard?: Comparison; url?: string; error?: string }

function Shadow({ ep, idx, player, onNext }: { ep: Episode; idx: number[]; player: Player; onNext: (scores: number[]) => void }) {
  const [k, setK] = useState(0)
  const [take, setTake] = useState<Take>({ state: 'idle' })
  const [scores, setScores] = useState<number[]>([])
  const [rung, setRung] = useState(0)
  const stopRef = useRef<(() => void) | null>(null)
  const i = idx[k]
  const speed = LADDER[rung]
  const line = ep.lines[i]
  const canStt = sttAvailable()
  const canRec = recordingAvailable()

  useEffect(() => {
    player.play(ep.lines, [i], speed)
  }, [k, rung]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => stopRef.current?.(), [])

  const record = async () => {
    if (take.state === 'recording') return stopRef.current?.()
    player.stop()
    setTake({ state: 'recording' })
    let rec: { stop(): Promise<string> } | null = null
    let error: string | undefined
    try {
      if (canRec) rec = await startRecording()
    } catch (e) {
      error = (e as Error).message
    }
    let heard: Comparison | undefined
    if (canStt && !error) {
      const r = recognize()
      stopRef.current = r.stop
      try {
        heard = compareWords(line.en, await r.result)
      } catch (e) {
        error = (e as Error).message
      }
    } else if (rec) {
      // No recognition: record until the user stops.
      await new Promise<void>((resolve) => (stopRef.current = resolve))
    }
    stopRef.current = null
    const url = rec ? await rec.stop() : undefined
    setTake({ state: 'result', heard, url, error })
  }

  // A good take climbs the ladder on the same line; otherwise (or at the top) the line is scored and we move on.
  const accept = (score: number, skip = false) => {
    if (take.url) URL.revokeObjectURL(take.url)
    if (!skip && score >= 0.8 && rung < LADDER.length - 1) {
      setRung(rung + 1)
      setTake({ state: 'idle' })
      return
    }
    const next = [...scores, score]
    setScores(next)
    setRung(0)
    if (k + 1 < idx.length) {
      setK(k + 1)
      setTake({ state: 'idle' })
    } else onNext(next)
  }

  useHotkeys({
    m: record,
    r: () => player.play(ep.lines, [i], speed),
    Enter: () => take.state === 'result' && take.heard && accept(take.heard.score),
  })

  const selfAssess = take.state === 'result' && !take.heard

  return (
    <section className="ep-body center">
      <p className="muted">Ouça, depois repita junto, copiando ritmo e entonação. <span className="tnum">{k + 1}/{idx.length}</span></p>
      <div className="speeds" aria-label="Escada de velocidade: acerte 80% para subir">
        {LADDER.map((r, n) => <span key={r} className={`chip tnum ${n === rung ? 'is-on' : n < rung ? '' : 'chip-dim'}`}>{n < rung ? '✓ ' : ''}{r}×</span>)}
      </div>
      {rung > 0 && take.state === 'idle' && <p className="notice notice-ok" role="status">Boa! Agora a mesma frase em {speed}×.</p>}
      <p className="card-en shadow-line">{line.en}</p>
      {!canStt && <p className="notice">Este navegador não reconhece voz. Grave, compare com o original e avalie você mesmo.</p>}
      {take.error && <p className="notice notice-bad">{take.error}</p>}

      <div className="shadow-ctrls">
        <button className="btn" onClick={() => player.play(ep.lines, [i], speed)}>Ouvir original <kbd>R</kbd></button>
        <button className="btn" onClick={() => player.chunks(line, senseGroups(line.en), speed)}>Em blocos</button>
        {(canRec || canStt) && (
          <button className={`btn rec-btn ${take.state === 'recording' ? 'is-rec' : ''}`} onClick={record}>
            <span className="rec-dot" /> {take.state === 'recording' ? 'Parar' : take.state === 'result' ? 'Gravar de novo' : 'Gravar'} <kbd>M</kbd>
          </button>
        )}
        {take.url && <button className="btn" onClick={() => new Audio(take.url).play()}>Ouvir minha voz</button>}
      </div>

      {take.heard && (
        <div className="dict-result">
          <p className="eyebrow">Reconhecido: {pct(take.heard.score)}</p>
          <Tokens c={take.heard} />
        </div>
      )}

      <footer className="answer-bar">
        {selfAssess || (!canRec && !canStt) ? (
          <div className="ratings three">
            <button className="rate rate-bad" onClick={() => accept(0.3)}><span className="rate-label">Difícil</span></button>
            <button className="rate rate-warn" onClick={() => accept(0.6)}><span className="rate-label">Quase</span></button>
            <button className="rate rate-ok" onClick={() => accept(1)}><span className="rate-label">Saiu bem</span></button>
          </div>
        ) : (
          <button className="btn btn-primary btn-lg btn-block" disabled={take.state !== 'result'} onClick={() => take.heard && accept(take.heard.score)}>
            {take.state !== 'result' ? 'Grave para continuar' : take.heard && take.heard.score >= 0.8 && rung < LADDER.length - 1 ? `Subir para ${LADDER[rung + 1]}×` : k + 1 < idx.length ? 'Próxima frase' : 'Ir para o reconto'} {take.state === 'result' && <kbd>Enter</kbd>}
          </button>
        )}
        {rung > 0 && <button className="link-btn" onClick={() => accept(take.heard?.score ?? 0.8, true)}>Pular para a próxima frase</button>}
      </footer>
    </section>
  )
}

function Retell({ ep, player, onNext }: { ep: Episode; player: Player; onNext: () => void }) {
  const [res, setRes] = useState<{ said: string; sec: number; copied?: boolean; manual?: string } | null>(null)
  const done = async (sec: number, said: string) => {
    await bumpLog({ speakSec: sec, prompts: sec >= 10 ? 1 : 0 })
    navigator.vibrate?.(8)
    if (said.trim()) setRes({ said, sec })
    else onNext()
  }
  const toGem = async () => {
    if (!res) return
    const text = retellMessage(ep.title, ep.lines, res.said, res.sec)
    setRes({ ...res, ...((await copyText(text)) ? { copied: true, manual: undefined } : { copied: false, manual: text }) })
  }
  useHotkeys({ Enter: () => res && onNext() })

  if (!res)
    return (
      <section className="ep-body center">
        <p className="muted">Conte a história com as suas palavras, em até 1 minuto. Se quiser, ouça de novo sem ler antes.</p>
        <button className="btn" onClick={() => (player.playing !== null ? player.stop() : player.play(ep.lines, all(ep)))}>
          {player.playing !== null ? 'Parar o áudio' : 'Ouvir de novo sem ler'}
        </button>
        {!sttAvailable() && <p className="notice">Este navegador não transcreve a fala. O tempo falado conta mesmo assim.</p>}
        <Turn limit={60} listen={sttAvailable()} onDone={done} />
      </section>
    )
  return (
    <section className="ep-body">
      <div className="dict-result">
        <p className="eyebrow tnum">Seu reconto · {res.sec} s</p>
        <p lang="en">{res.said}</p>
      </div>
      <p className="small muted">A Gem compara com o diálogo original: o que ficou natural, as ideias que faltaram e os blocos para usar de novo.</p>
      <button className="btn" onClick={toGem}>Copiar para a Gem</button>
      {res.copied && <p className="notice notice-ok" role="status">Copiado. Cole na sua Gem do Gemini.</p>}
      {res.manual && <textarea className="text-input lesson-text" readOnly value={res.manual} rows={4} onFocus={(e) => e.target.select()} aria-label="Texto para a Gem" />}
      <footer className="answer-bar">
        <button className="btn btn-primary btn-lg btn-block" onClick={onNext}>Concluir <kbd>Enter</kbd></button>
      </footer>
    </section>
  )
}

function Finish({ title, children, onExit }: { title: string; children: ReactNode; onExit: () => void }) {
  useHotkeys({ Enter: onExit })
  return (
    <div className="finish">
      <div className="finish-mark" aria-hidden>
        <svg viewBox="0 0 24 24" width={28} height={28} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
      </div>
      <h1>{title}</h1>
      {children}
      <button className="btn btn-primary btn-lg" onClick={onExit}>Voltar <kbd>Enter</kbd></button>
    </div>
  )
}

function Done({ ep, comp, dict, shadow, custom, onExit }: { ep: Episode; comp: number; dict: number[]; shadow: number[]; custom: boolean; onExit: () => void }) {
  const sh = shadow.length ? avg(shadow) : null
  useEffect(() => {
    const now = Date.now()
    if (custom) return // own texts don't count as the day's episode and have no review cycle
    setMeta(`episode:${ep.id}`, { at: now, comp, dict: avg(dict), shadow: sh })
    setMeta(`cycle:${ep.id}`, startCycle(now, hardLines(ep, dict, shadow)))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Finish title="Episódio concluído" onExit={onExit}>
      <div className="stat-row three tnum">
        <div className="stat"><b>{ep.questions.length ? pct(comp) : '—'}</b><span>compreensão</span></div>
        <div className="stat"><b>{pct(avg(dict))}</b><span>ditado</span></div>
        <div className="stat"><b>{sh === null ? '—' : pct(sh)}</b><span>shadowing</span></div>
      </div>
      {!custom && <p className="muted">Primeira revisão em 6 horas, com as frases que você errou. Ela aparece em Hoje.</p>}
    </Finish>
  )
}

function ReviewDone({ ep, cycle, shadow, onExit }: { ep: Episode; cycle: Cycle; shadow: number[]; onExit: () => void }) {
  const [next] = useState(() => advanceCycle(cycle, Date.now()))
  useEffect(() => {
    setMeta(`cycle:${ep.id}`, next)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Finish title={cycleDone(next) ? 'Ciclo completo!' : `Revisão ${next.stage} de 6 feita`} onExit={onExit}>
      {shadow.length > 0 && <p className="tnum muted">Frases difíceis: {pct(avg(shadow))}</p>}
      <p className="muted">{cycleDone(next) ? 'Você revisou este episódio 6 vezes em 28 dias.' : `Próxima revisão ${formatWhen(new Date(next.due))}.`}</p>
    </Finish>
  )
}
