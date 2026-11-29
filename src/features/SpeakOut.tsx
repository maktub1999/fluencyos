import { useEffect, useRef, useState } from 'react'
import { promptsFor, type Mode } from '../core/goals'
import type { Episode } from '../core/episodes'
import { bumpLog } from '../data/db'
import { speak, stopSpeaking } from '../speech/tts'
import { useHotkeys } from '../ui/useHotkeys'

const clock = (s: number) => {
  const t = Math.max(0, Math.ceil(s))
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`
}
const ROUNDS = [240, 180, 120] // 4/3/2 (Nation & Maurice)

/** A timed speaking turn. M starts/stops; calls onDone once with the seconds spoken. */
function Turn({ limit, onDone }: { limit: number; onDone: (sec: number) => void }) {
  const [start, setStart] = useState<number | null>(null)
  const [now, setNow] = useState(0)
  const done = useRef(false)
  const elapsed = start === null ? 0 : (now - start) / 1000

  const finish = () => {
    if (done.current || start === null) return
    done.current = true
    onDone(Math.round(Math.min((Date.now() - start) / 1000, limit)))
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
      setStart(Date.now())
      setNow(Date.now())
    } else finish()
  }
  useHotkeys({ m: toggle })

  return (
    <>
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

export function SpeakOut({ mode, episode, onExit }: { mode: Mode; episode: Episode; onExit: () => void }) {
  const [tab, setTab] = useState<'prompts' | '432'>('prompts')
  const [k, setK] = useState(0)
  const [spoken, setSpoken] = useState(0)
  const [showPt, setShowPt] = useState(false)
  const prompts = promptsFor(new Date(), mode === 'quick' ? 1 : 3)
  const steps = tab === 'prompts' ? prompts.length : ROUNDS.length
  const finished = k >= steps
  const p = prompts[k]

  const turnDone = async (sec: number) => {
    // A turn under 10 s doesn't count as a prompt answered, but its time still counts.
    await bumpLog({ speakSec: sec, prompts: sec >= 10 ? 1 : 0 })
    setSpoken((s) => s + sec)
    setShowPt(false)
    setK((x) => x + 1)
    navigator.vibrate?.(8)
  }
  const switchTab = (t: typeof tab) => {
    setTab(t)
    setK(0)
  }

  useEffect(() => () => void stopSpeaking(), [])
  useHotkeys({
    Escape: onExit,
    r: () => tab === 'prompts' && p && speak(p.q),
    Enter: () => finished && onExit(),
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
          <Turn limit={60} onDone={turnDone} />
        </section>
      ) : (
        <section key={`r${k}`} className="ep-body center">
          <p className="eyebrow">Rodada {k + 1} de 3 · {ROUNDS[k] / 60} min</p>
          <p className="card-en">Retell “{episode.title}”</p>
          <p className="muted">
            {k === 0 ? 'Conte a história do episódio de hoje: quem, o quê, como terminou.' : 'A mesma história, com menos tempo. Fale mais rápido, sem pausas longas.'}
          </p>
          <Turn limit={ROUNDS[k]} onDone={turnDone} />
        </section>
      )}
    </div>
  )
}
