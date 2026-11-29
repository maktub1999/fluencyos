import { useEffect, useRef, useState } from 'react'
import { compareWords } from '../core/dictation'
import { LEVEL_RATE, PLACEMENT, lexLevel, lexScore, listeningLevel, nextBlock, speakingLevel, wpm, type Level, type PlacementResult } from '../core/placement'
import { getMeta, setMeta } from '../data/db'
import { recognize, sttAvailable } from '../speech/stt'
import { speakAsync, stopSpeaking, ttsAvailable } from '../speech/tts'
import { useHotkeys } from '../ui/useHotkeys'

type Stage = 'intro' | 'vocab' | 'listening' | 'speaking' | 'result'
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0)
const STAGES: [Stage, string][] = [['vocab', 'Vocabulário'], ['listening', 'Listening'], ['speaking', 'Fala']]

export function Placement({ onExit }: { onExit: () => void }) {
  const [stage, setStage] = useState<Stage>('intro')
  const [vocab, setVocab] = useState<{ score: number; level: string } | null>(null)
  const [listening, setListening] = useState('—')
  const [result, setResult] = useState<PlacementResult | null>(null)

  // Stages without audio support are skipped; values are passed in because fresh state isn't visible yet.
  const save = async (v: PlacementResult['vocab'], l: string, speaking: PlacementResult['speaking']) => {
    const r: PlacementResult = { at: Date.now(), vocab: v, listening: l, speaking }
    await setMeta('placements', [...(await getMeta<PlacementResult[]>('placements', [])), r])
    setResult(r)
    setStage('result')
  }

  useEffect(() => () => void stopSpeaking(), [])
  useHotkeys({ Escape: onExit, Enter: () => (stage === 'intro' ? setStage('vocab') : stage === 'result' && onExit()) })
  const idx = STAGES.findIndex(([s]) => s === stage)

  return (
    <div className="focus">
      <header className="focus-bar">
        <button className="icon-btn" onClick={onExit} aria-label="Sair do teste (Esc)">
          <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
        <ol className="steps" aria-label="Etapas">
          {STAGES.map(([s, label], i) => (
            <li key={s} className={stage === 'result' || i < idx ? 'is-done' : i === idx ? 'is-now' : ''}><span>{label}</span></li>
          ))}
        </ol>
      </header>

      {stage === 'intro' && (
        <section className="ep-body center">
          <h1>Teste de nível</h1>
          <p className="muted">~15 minutos, em três partes: vocabulário, listening e fala. O resultado define o ponto de partida da sua trilha de 90 dias. Dá para refazer todo mês e ver a evolução.</p>
          <footer className="answer-bar">
            <button className="btn btn-primary btn-lg btn-block" onClick={() => setStage('vocab')}>Começar <kbd>Enter</kbd></button>
          </footer>
        </section>
      )}
      {stage === 'vocab' && (
        <Vocab onDone={(v) => { setVocab(v); if (ttsAvailable()) setStage('listening'); else if (sttAvailable()) setStage('speaking'); else void save(v, '—', null) }} />
      )}
      {stage === 'listening' && <Listening onDone={(l) => { setListening(l); if (sttAvailable()) setStage('speaking'); else void save(vocab!, l, null) }} />}
      {stage === 'speaking' && <Speaking onDone={(s) => save(vocab!, listening, s)} />}
      {stage === 'result' && result && <Result r={result} onExit={onExit} />}
    </div>
  )
}

function Vocab({ onDone }: { onDone: (v: { score: number; level: string }) => void }) {
  const [answers, setAnswers] = useState<boolean[]>([])
  const item = PLACEMENT.lex[answers.length]
  const pick = (yes: boolean) => {
    const next = [...answers, yes]
    if (next.length < PLACEMENT.lex.length) return setAnswers(next)
    const score = lexScore(PLACEMENT.lex.map((x, i) => ({ real: x.real, yes: next[i] })))
    onDone({ score, level: lexLevel(score) })
  }
  useHotkeys({ '1': () => pick(true), '2': () => pick(false) })
  return (
    <section className="ep-body center">
      <p className="muted">Você conhece esta palavra? Algumas são inventadas: marque só as que você conhece. <span className="tnum">{answers.length + 1}/{PLACEMENT.lex.length}</span></p>
      <p key={item.w} className="card-en lex-word" lang="en">{item.w}</p>
      <footer className="answer-bar">
        <div className="ratings two">
          <button className="rate rate-ok" onClick={() => pick(true)}><span className="rate-label">Conheço</span><kbd>1</kbd></button>
          <button className="rate rate-bad" onClick={() => pick(false)}><span className="rate-label">Não conheço</span><kbd>2</kbd></button>
        </div>
      </footer>
    </section>
  )
}

function Listening({ onDone }: { onDone: (level: string) => void }) {
  const [results, setResults] = useState<Partial<Record<Level, number>>>({})
  const [level, setLevel] = useState<Level>('B1')
  const [k, setK] = useState(0)
  const [scores, setScores] = useState<number[]>([])
  const [text, setText] = useState('')
  const [plays, setPlays] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const sentence = PLACEMENT.listening[level][k]
  const play = () => {
    if (plays >= 2) return
    setPlays((n) => n + 1)
    speakAsync(sentence, LEVEL_RATE[level])
  }

  useEffect(() => {
    setPlays(1)
    speakAsync(sentence, LEVEL_RATE[level])
    input.current?.focus()
  }, [sentence, level])

  const submit = () => {
    const s = [...scores, compareWords(sentence, text).score]
    setText('')
    if (k + 1 < 3) {
      setScores(s)
      return setK(k + 1)
    }
    const r = { ...results, [level]: avg(s) }
    const next = nextBlock(r)
    if (!next) return onDone(listeningLevel(r))
    setResults(r)
    setLevel(next)
    setK(0)
    setScores([])
  }

  return (
    <section className="ep-body">
      <p className="muted">Ouça e digite a frase. Você pode ouvir no máximo 2 vezes. A velocidade e a dificuldade mudam conforme você acerta.</p>
      <form className="dict" onSubmit={(e) => { e.preventDefault(); submit() }}>
        <button type="button" className="icon-btn big" onClick={play} disabled={plays >= 2} aria-label="Ouvir de novo (Ctrl+Espaço)">
          <svg viewBox="0 0 24 24" width={22} height={22} fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round"><path d="M4 9v6h4l5 4V5L8 9H4ZM16.5 8.5a5 5 0 0 1 0 7" /></svg>
        </button>
        <input
          ref={input}
          className="dict-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.ctrlKey && e.key === ' ') {
              e.preventDefault()
              play()
            }
          }}
          placeholder="Digite o que ouviu…"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          lang="en"
        />
      </form>
      <p className="small tnum">Frase {k + 1} de 3 · {plays}/2 reproduções</p>
      <footer className="answer-bar">
        <button className="btn btn-primary btn-lg btn-block" onClick={submit}>{text ? 'Próxima' : 'Não entendi — pular'} <kbd>Enter</kbd></button>
      </footer>
    </section>
  )
}

function Speaking({ onDone }: { onDone: (s: PlacementResult['speaking']) => void }) {
  const total = PLACEMENT.read.length + PLACEMENT.questions.length
  const [k, setK] = useState(0)
  const [acc, setAcc] = useState<number[]>([])
  const [rates, setRates] = useState<number[]>([])
  const [rec, setRec] = useState<{ stop(): void; started: number } | null>(null)
  const [error, setError] = useState('')
  const reading = k < PLACEMENT.read.length
  const q = PLACEMENT.questions[k - PLACEMENT.read.length]

  const done = (a: number[], r: number[]) => {
    if (!a.length && !r.length) return onDone(null)
    const w = Math.round(avg(r))
    onDone({ level: speakingLevel(w, a.length ? avg(a) : 1), wpm: w, acc: avg(a) })
  }
  const advance = (a: number[], r: number[]) => (k + 1 < total ? setK(k + 1) : done(a, r))

  const toggle = async () => {
    if (rec) return rec.stop()
    setError('')
    const r = recognize(!reading)
    const started = Date.now()
    setRec({ stop: r.stop, started })
    // Free answers stop by themselves after 45 s.
    const timer = reading ? 0 : window.setTimeout(r.stop, 45000)
    try {
      const said = await r.result
      const a = reading ? [...acc, compareWords(PLACEMENT.read[k], said).score] : acc
      const rr = reading ? rates : [...rates, wpm(said, (Date.now() - started) / 1000)]
      setAcc(a)
      setRates(rr)
      advance(a, rr)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      clearTimeout(timer)
      setRec(null)
    }
  }
  useHotkeys({ m: toggle })

  return (
    <section key={k} className="ep-body center">
      <p className="eyebrow tnum">{reading ? 'Leia em voz alta' : 'Responda livremente (até 45 s)'} · {k + 1}/{total}</p>
      {reading ? <p className="card-en">{PLACEMENT.read[k]}</p> : <><p className="card-en">{q.q}</p><p className="muted">{q.pt}</p></>}
      {error && <p className="notice notice-bad">{error}</p>}
      <footer className="answer-bar">
        <button className={`btn btn-lg btn-block ${rec ? 'rec-btn is-rec' : 'btn-primary'}`} onClick={toggle}>
          {rec ? <><span className="rec-dot" /> Terminei</> : 'Gravar'} <kbd>M</kbd>
        </button>
        <button className="link-btn" onClick={() => done(acc, rates)}>Pular o resto da fala</button>
      </footer>
    </section>
  )
}

function Result({ r, onExit }: { r: PlacementResult; onExit: () => void }) {
  return (
    <div className="finish">
      <h1>Seu perfil</h1>
      <div className="stat-row three tnum">
        <div className="stat"><b>{r.vocab.level}</b><span>vocabulário · {r.vocab.score}%</span></div>
        <div className="stat"><b>{r.listening}</b><span>listening</span></div>
        <div className="stat"><b>{r.speaking?.level ?? '—'}</b><span>{r.speaking ? `fala · ${r.speaking.wpm} ppm` : 'fala (não feita)'}</span></div>
      </div>
      <p className="muted">Refaça o teste daqui a um mês para medir o ganho. Ele fica em Progresso.</p>
      <button className="btn btn-primary btn-lg" onClick={onExit}>Concluir <kbd>Enter</kbd></button>
    </div>
  )
}
