import { useEffect, useRef, useState } from 'react'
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

type Step = 'listen' | 'quiz' | 'dictation' | 'transcript' | 'shadow' | 'done'
const STEPS: [Step, string][] = [
  ['listen', 'Ouvir'],
  ['quiz', 'Perguntas'],
  ['dictation', 'Ditado'],
  ['transcript', 'Transcript'],
  ['shadow', 'Shadowing'],
]
const SPEEDS = [0.8, 1, 1.25, 1.5]
const pct = (x: number) => `${Math.round(x * 100)}%`
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0)

export function EpisodeView({ id, onExit }: { id: string; onExit: () => void }) {
  const ep = EPISODES.find((e) => e.id === id) ?? EPISODES[0]
  const [step, setStep] = useState<Step>('listen')
  const [rate, setRate] = useState(1)
  const [comp, setComp] = useState(0)
  const [dict, setDict] = useState<number[]>([])
  const [shadow, setShadow] = useState<number[]>([])
  const player = usePlayer(rate)
  const cycle = () => setRate((r) => SPEEDS[(SPEEDS.indexOf(r) + 1) % SPEEDS.length])

  useEffect(() => {
    getMeta('rate', 1).then((r) => setRate(SPEEDS.includes(r) ? r : 1))
  }, [])

  const go = (s: Step) => {
    player.stop()
    setStep(s)
  }

  useHotkeys({ Escape: onExit, s: cycle })

  const stepIdx = STEPS.findIndex(([s]) => s === step)

  return (
    <div className="focus">
      <header className="focus-bar">
        <button className="icon-btn" onClick={onExit} aria-label="Sair do episódio (Esc)">
          <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
        <ol className="steps" aria-label="Etapas">
          {STEPS.map(([s, label], i) => (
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
        <p className="eyebrow">{ep.level} · {ep.topic}</p>
        <h1>{ep.title}</h1>
      </div>

      {!ttsAvailable() && <p className="notice">Áudio indisponível neste navegador. Use Chrome, Edge ou Safari para os episódios.</p>}

      {step === 'listen' && <Listen ep={ep} player={player} onNext={() => go('quiz')} />}
      {step === 'quiz' && <Quiz ep={ep} onNext={(score) => { setComp(score); go('dictation') }} />}
      {step === 'dictation' && <Dictation ep={ep} rate={rate} player={player} onNext={(scores) => { setDict(scores); go('transcript') }} />}
      {step === 'transcript' && <Transcript ep={ep} player={player} onNext={() => go('shadow')} />}
      {step === 'shadow' && <Shadow ep={ep} player={player} onNext={(scores) => { setShadow(scores); go('done') }} />}
      {step === 'done' && <Done ep={ep} comp={comp} dict={avg(dict)} shadow={shadow.length ? avg(shadow) : null} onExit={onExit} />}
    </div>
  )
}

type Player = ReturnType<typeof usePlayer>
const all = (ep: Episode) => ep.lines.map((_, i) => i)

function Listen({ ep, player, onNext }: { ep: Episode; player: Player; onNext: () => void }) {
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
        <button className="btn btn-primary btn-lg btn-block" onClick={onNext}>Já ouvi — responder perguntas <kbd>Enter</kbd></button>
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

function Tokens({ c }: { c: Comparison }) {
  return (
    <p className="tokens">
      {c.tokens.map((t, i) => (
        <span key={i} className={t.ok ? 'tok-ok' : 'tok-miss'}>{t.word}</span>
      ))}
    </p>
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
              <button className={`mine ${isMined ? 'is-mined' : ''}`} onClick={() => mine(i)} aria-label={isMined ? 'Já está no deck' : 'Adicionar ao deck'} disabled={isMined}>
                {isMined ? '✓' : '+'}
              </button>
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

function Shadow({ ep, player, onNext }: { ep: Episode; player: Player; onNext: (scores: number[]) => void }) {
  const [k, setK] = useState(0)
  const [take, setTake] = useState<Take>({ state: 'idle' })
  const [scores, setScores] = useState<number[]>([])
  const stopRef = useRef<(() => void) | null>(null)
  const i = ep.shadow[k]
  const line = ep.lines[i]
  const canStt = sttAvailable()
  const canRec = recordingAvailable()

  useEffect(() => {
    player.play(ep.lines, [i])
  }, [k]) // eslint-disable-line react-hooks/exhaustive-deps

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

  const accept = (score: number) => {
    const next = [...scores, score]
    setScores(next)
    if (take.url) URL.revokeObjectURL(take.url)
    if (k + 1 < ep.shadow.length) {
      setK(k + 1)
      setTake({ state: 'idle' })
    } else onNext(next)
  }

  useHotkeys({
    m: record,
    r: () => player.play(ep.lines, [i]),
    Enter: () => take.state === 'result' && take.heard && accept(take.heard.score),
  })

  const selfAssess = take.state === 'result' && !take.heard

  return (
    <section className="ep-body center">
      <p className="muted">Ouça, depois repita junto, copiando ritmo e entonação. <span className="tnum">{k + 1}/{ep.shadow.length}</span></p>
      <p className="card-en shadow-line">{line.en}</p>
      {!canStt && <p className="notice">Este navegador não reconhece voz. Grave, compare com o original e avalie você mesmo.</p>}
      {take.error && <p className="notice notice-bad">{take.error}</p>}

      <div className="shadow-ctrls">
        <button className="btn" onClick={() => player.play(ep.lines, [i])}>Ouvir original <kbd>R</kbd></button>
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
            {take.state === 'result' ? (k + 1 < ep.shadow.length ? 'Próxima frase' : 'Concluir episódio') : 'Grave para continuar'} {take.state === 'result' && <kbd>Enter</kbd>}
          </button>
        )}
      </footer>
    </section>
  )
}

function Done({ ep, comp, dict, shadow, onExit }: { ep: Episode; comp: number; dict: number; shadow: number | null; onExit: () => void }) {
  useEffect(() => {
    setMeta(`episode:${ep.id}`, { at: Date.now(), comp, dict, shadow })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useHotkeys({ Enter: onExit })
  return (
    <div className="finish">
      <div className="finish-mark" aria-hidden>
        <svg viewBox="0 0 24 24" width={28} height={28} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
      </div>
      <h1>Episódio concluído</h1>
      <div className="stat-row three tnum">
        <div className="stat"><b>{pct(comp)}</b><span>compreensão</span></div>
        <div className="stat"><b>{pct(dict)}</b><span>ditado</span></div>
        <div className="stat"><b>{shadow === null ? '—' : pct(shadow)}</b><span>shadowing</span></div>
      </div>
      <button className="btn btn-primary btn-lg" onClick={onExit}>Voltar <kbd>Enter</kbd></button>
    </div>
  )
}
