import { useEffect, useRef, useState } from 'react'
import { promptsFor, type Mode } from '../core/goals'
import type { Episode } from '../core/episodes'
import { addPhrases, bumpLog, getMeta, setMeta } from '../data/db'
import { coach, geminiKey, type Coaching } from '../data/gemini'
import { recognize, sttAvailable } from '../speech/stt'
import { speak, stopSpeaking } from '../speech/tts'
import { useHotkeys } from '../ui/useHotkeys'
import { copyText } from '../ui/copy'
import { gemMessage } from '../core/lesson'

const clock = (s: number) => {
  const t = Math.max(0, Math.ceil(s))
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`
}
const ROUNDS = [240, 180, 120] // 4/3/2 (Nation & Maurice)

/** A timed speaking turn. M starts/stops; calls onDone once with the seconds spoken (and the transcript when listening). */
export function Turn({ limit, listen, onDone, autoStartIn }: { limit: number; listen: boolean; onDone: (sec: number, said: string) => void; autoStartIn?: number }) {
  const [start, setStart] = useState<number | null>(null)
  const [now, setNow] = useState(0)
  const [wait, setWait] = useState(autoStartIn ?? 0)
  const done = useRef(false)
  const rec = useRef<ReturnType<typeof recognize> | null>(null)
  const elapsed = start === null ? 0 : (now - start) / 1000

  useEffect(() => () => rec.current?.stop(), [])

  const finish = async () => {
    if (done.current || start === null) return
    done.current = true
    const sec = Math.round(Math.min((Date.now() - start) / 1000, limit))
    rec.current?.stop()
    const said = rec.current ? await rec.current.result.catch(() => '') : ''
    onDone(sec, said)
  }

  useEffect(() => {
    if (start === null) return
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [start])
  useEffect(() => {
    if (elapsed >= limit) finish()
  }) // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = () => {
    if (start === null) {
      stopSpeaking()
      if (listen) rec.current = recognize(true)
      setStart(Date.now())
      setNow(Date.now())
    } else finish()
  }
  useHotkeys({ m: toggle })

  // 5-second challenge: no time to translate in your head, the turn starts by itself.
  useEffect(() => {
    if (!autoStartIn || start !== null) return
    if (wait <= 0) {
      toggle()
      return
    }
    const t = setTimeout(() => setWait((w) => w - 1), 1000)
    return () => clearTimeout(t)
  }, [wait, start]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      {autoStartIn && start === null && <p className="countdown tnum" aria-live="polite">Comece em {wait}…</p>}
      <p className={`timer tnum ${start !== null ? 'is-on' : ''}`} aria-live="off">{clock(limit - elapsed)}</p>
      <div className="progress timer-bar"><span style={{ width: `${(elapsed / limit) * 100}%` }} /></div>
      <footer className="answer-bar">
        <button className={`btn btn-lg btn-block ${start === null ? 'btn-primary' : 'rec-btn is-rec'}`} onClick={toggle}>
          {start === null ? 'Começar a falar' : <><span className="rec-dot" /> Terminei</>} <kbd>M</kbd>
        </button>
      </footer>
    </>
  )
}

type SpeakTab = 'prompts' | '432' | 'diary'
const DIARY_Q = 'Tell me about your day: what you did, how it went, and what comes next.'

export function SpeakOut({ mode, episode, onExit, startTab = 'prompts' }: { mode: Mode; episode: Episode; onExit: () => void; startTab?: SpeakTab }) {
  const [tab, setTab] = useState<SpeakTab>(startTab)
  const [k, setK] = useState(0)
  const [spoken, setSpoken] = useState(0)
  const [showPt, setShowPt] = useState(false)
  const [fast, setFast] = useState(false)
  const [review, setReview] = useState<{ said: string; sec: number; fb?: Coaching; loading?: boolean; error?: string; added?: number; copied?: boolean; manual?: string } | null>(null)
  const key = geminiKey()
  const listen = sttAvailable() // without a key the transcript still goes to the Gem by copy and paste
  const prompts = promptsFor(new Date(), mode === 'quick' ? 1 : 3)
  const steps = tab === 'prompts' ? prompts.length : tab === '432' ? ROUNDS.length : 1
  const finished = k >= steps
  const p = prompts[k]

  useEffect(() => {
    getMeta('fast5', false).then(setFast)
  }, [])
  const toggleFast = () => {
    setFast(!fast)
    setMeta('fast5', !fast)
  }
  const toDeck = async () => {
    if (!review?.fb) return
    setReview({ ...review, added: await addPhrases(review.fb.phrases, [tab === 'diary' ? 'diario' : 'speak']) })
  }

  const question = tab === 'prompts' ? p?.q : tab === 'diary' ? DIARY_Q : `Retell the story "${episode.title}".`
  const next = () => {
    setReview(null)
    setShowPt(false)
    setK((x) => x + 1)
  }
  const turnDone = async (sec: number, said: string) => {
    // A turn under 10 s doesn't count as a prompt answered, but its time still counts.
    await bumpLog({ speakSec: sec, prompts: sec >= 10 ? 1 : 0 })
    setSpoken((s) => s + sec)
    navigator.vibrate?.(8)
    if (said.trim()) setReview({ said, sec })
    else next()
  }
  const askCoach = async () => {
    if (!review) return
    setReview({ ...review, loading: true, error: undefined })
    try {
      setReview({ ...review, loading: false, fb: await coach(key, question!, review.said) })
    } catch (e) {
      setReview({ ...review, loading: false, error: (e as Error).message })
    }
  }
  const toGem = async () => {
    if (!review) return
    const text = gemMessage(question!, review.said, review.sec)
    setReview({ ...review, ...((await copyText(text)) ? { copied: true, manual: undefined } : { copied: false, manual: text }) })
  }
  const switchTab = (t: typeof tab) => {
    setTab(t)
    setK(0)
    setReview(null)
  }

  useEffect(() => () => void stopSpeaking(), [])
  useHotkeys({
    Escape: onExit,
    r: () => tab === 'prompts' && p && speak(p.q),
    Enter: () => (finished ? onExit() : review && !review.loading && next()),
  })

  return (
    <div className="focus">
      <header className="focus-bar">
        <button className="icon-btn" onClick={onExit} aria-label="Sair (Esc)">
          <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
        <div className="seg" role="tablist">
          <button role="tab" aria-selected={tab === 'prompts'} onClick={() => switchTab('prompts')}>Prompts</button>
          <button role="tab" aria-selected={tab === '432'} onClick={() => switchTab('432')}>4/3/2</button>
          <button role="tab" aria-selected={tab === 'diary'} onClick={() => switchTab('diary')}>Diário</button>
        </div>
        <span className="tnum muted counter">{Math.min(k + 1, steps)}/{steps}</span>
      </header>

      {finished ? (
        <div className="finish">
          <div className="finish-mark" aria-hidden>
            <svg viewBox="0 0 24 24" width={28} height={28} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
          </div>
          <h1>Speak Out concluído</h1>
          <p className="muted tnum">{clock(spoken)} falando em inglês</p>
          <button className="btn btn-primary btn-lg" onClick={onExit}>Voltar <kbd>Enter</kbd></button>
        </div>
      ) : review ? (
        <section className="ep-body center">
          <p className="eyebrow">O que eu entendi</p>
          <p className="muted" lang="en">“{review.said}”</p>
          {review.fb && (
            <div className="dict-result">
              {review.fb.better ? <p lang="en"><b>Mais natural:</b> {review.fb.better}</p> : <p className="notice-ok">Ficou natural. Nada a corrigir.</p>}
              {review.fb.tip && <p className="small">{review.fb.tip}</p>}
              {review.fb.phrases.length > 0 && (
                <>
                  <ul className="small lesson-phrases">{review.fb.phrases.map((x) => <li key={x.en} lang="en">{x.en} <span className="muted">— {x.pt}</span></li>)}</ul>
                  {review.added === undefined ? (
                    <button className="btn" onClick={toDeck}>Mandar para o deck</button>
                  ) : (
                    <p className="small notice-ok">{review.added ? `${review.added} ${review.added === 1 ? 'frase nova' : 'frases novas'} no deck.` : 'Essas frases já estavam no deck.'}</p>
                  )}
                </>
              )}
            </div>
          )}
          {review.error && <p className="notice notice-bad">{review.error}</p>}
          {review.copied && <p className="notice notice-ok" role="status">Copiado. Cole na sua Gem do Gemini. O bloco que ela devolver no fim você cola em Treino › Aulas com Gemini › Colar resultado.</p>}
          {review.manual && (
            <>
              <p className="notice" role="status">Não consegui copiar sozinho. Selecione o texto abaixo e copie.</p>
              <textarea className="text-input lesson-text" readOnly value={review.manual} rows={4} onFocus={(e) => e.target.select()} aria-label="Texto para a Gem" />
            </>
          )}
          <footer className="answer-bar">
            <button className="btn btn-lg btn-block" onClick={toGem}>Copiar para a Gem</button>
            {key && !review.fb && (
              <button className="btn btn-lg btn-block" onClick={askCoach} disabled={review.loading}>{review.loading ? 'Corrigindo…' : 'Corrigir com Gemini'}</button>
            )}
            <button className="btn btn-primary btn-lg btn-block" onClick={next}>Próximo <kbd>Enter</kbd></button>
          </footer>
        </section>
      ) : tab === 'prompts' ? (
        <section key={`p${k}`} className="ep-body center">
          <p className="eyebrow">Responda em voz alta · {p.level} · até 1 min</p>
          <p className="card-en">{p.q}</p>
          <button className="link-btn" onClick={() => setShowPt((v) => !v)}>{showPt ? p.pt : 'Ver em português'}</button>
          <div className="chunks">
            <span className="small">Tente usar:</span>
            {p.chunks.map((c) => <span key={c} className="chip">{c}</span>)}
          </div>
          <button className="link-btn" onClick={() => speak(p.q)}>Ouvir a pergunta <kbd>R</kbd></button>
          <button className={`chip chip-btn ${fast ? 'is-on' : ''}`} onClick={toggleFast} aria-pressed={fast} title="A fala começa sozinha depois de 5 segundos">⚡ Desafio 5 s</button>
          <Turn key={String(fast)} limit={60} listen={listen} onDone={turnDone} autoStartIn={fast ? 5 : undefined} />
        </section>
      ) : tab === 'diary' ? (
        <section key="diary" className="ep-body center">
          <p className="eyebrow">Diário falado · até 1 min 30</p>
          <p className="card-en">{DIARY_Q}</p>
          <p className="muted">Fale sobre o seu dia sem parar para pensar em português. Depois o Gemini mostra a versão natural e as frases que valem guardar.</p>
          {!listen && <p className="notice">Este navegador não reconhece voz, então não há transcrição para corrigir. Use o Chrome. O tempo de fala conta mesmo assim.</p>}
          <Turn limit={90} listen={listen} onDone={turnDone} />
        </section>
      ) : (
        <section key={`r${k}`} className="ep-body center">
          <p className="eyebrow">Rodada {k + 1} de 3 · {ROUNDS[k] / 60} min</p>
          <p className="card-en">Retell “{episode.title}”</p>
          <p className="muted">
            {k === 0 ? 'Conte a história do episódio de hoje: quem, o quê, como terminou.' : 'A mesma história, com menos tempo. Fale mais rápido, sem pausas longas.'}
          </p>
          <Turn limit={ROUNDS[k]} listen={listen} onDone={turnDone} />
        </section>
      )}
    </div>
  )
}
