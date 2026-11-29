import { useEffect, useRef, useState } from 'react'
import { promptsFor } from '../core/goals'
import { bumpLog } from '../data/db'
import { chat, geminiKey, type ChatTurn } from '../data/gemini'
import { recognize, sttAvailable } from '../speech/stt'
import { speak, stopSpeaking } from '../speech/tts'
import { useHotkeys } from '../ui/useHotkeys'

interface Msg extends ChatTurn { better?: string; tip?: string }

export function FreeTalk({ onExit }: { onExit: () => void }) {
  const key = geminiKey()
  const [msgs, setMsgs] = useState<Msg[]>(() => [{ role: 'model', text: `Hi! ${promptsFor(new Date(), 1)[0].q}` }])
  const [text, setText] = useState('')
  const [rec, setRec] = useState<{ stop(): void } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const end = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (key) speak(msgs[0].text)
    return () => void stopSpeaking()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) // newer browsers return a Promise here: keep braces
  }, [msgs, busy])

  const send = async (said: string) => {
    if (!said.trim() || busy) return
    const history: Msg[] = [...msgs, { role: 'user', text: said.trim() }]
    setMsgs(history)
    setText('')
    setBusy(true)
    setError('')
    try {
      // shortcut: sends the whole conversation each turn; fine for practice-length chats, trim history if they get very long.
      const r = await chat(key, [{ role: 'user', text: "Let's talk." }, ...history.map(({ role, text }) => ({ role, text }))])
      setMsgs([...history.slice(0, -1), { ...history[history.length - 1], better: r.better, tip: r.tip }, { role: 'model', text: r.reply }])
      speak(r.reply)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const mic = async () => {
    if (rec) return rec.stop()
    stopSpeaking()
    setError('')
    const r = recognize(true)
    const started = Date.now()
    setRec(r)
    try {
      const said = await r.result
      await bumpLog({ speakSec: Math.round((Date.now() - started) / 1000) })
      if (said.trim()) await send(said)
      else setError('Não ouvi nada. Tente de novo, mais perto do microfone.')
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setRec(null)
    }
  }

  useHotkeys({ Escape: onExit, m: () => key && sttAvailable() && mic(), r: () => speak([...msgs].reverse().find((m) => m.role === 'model')!.text) })

  return (
    <div className="focus">
      <header className="focus-bar">
        <button className="icon-btn" onClick={onExit} aria-label="Sair (Esc)">
          <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
        <span className="focus-title">Free Talk</span>
        <span className="counter" />
      </header>

      {!key ? (
        <div className="finish">
          <h1>Free Talk precisa do Gemini</h1>
          <p className="muted">Cole uma chave gratuita do Google AI Studio em Ajustes → Gemini. Depois é só voltar aqui e conversar por voz.</p>
          <button className="btn btn-primary btn-lg" onClick={onExit}>Voltar</button>
        </div>
      ) : (
        <>
          <div className="chat" aria-live="polite">
            {msgs.map((m, i) => (
              <div key={i} className={`msg msg-${m.role}`}>
                <p lang="en">{m.text}</p>
                {m.better && <p className="msg-better" lang="en">Mais natural: {m.better}</p>}
                {m.tip && <p className="msg-tip">{m.tip}</p>}
              </div>
            ))}
            {busy && <div className="msg msg-model msg-typing"><p>…</p></div>}
            {error && <p className="notice notice-bad">{error}</p>}
            <div ref={end} />
          </div>
          <footer className="answer-bar chat-bar">
            <form className="dict" onSubmit={(e) => { e.preventDefault(); send(text) }}>
              {sttAvailable() && (
                <button type="button" className={`icon-btn big ${rec ? 'is-rec' : ''}`} onClick={mic} disabled={busy} aria-label={rec ? 'Parar (M)' : 'Falar (M)'}>
                  {rec ? <span className="rec-dot" /> : (
                    <svg viewBox="0 0 24 24" width={22} height={22} fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
                  )}
                </button>
              )}
              <input className="dict-input" value={text} onChange={(e) => setText(e.target.value)} placeholder={sttAvailable() ? 'Fale (M) ou digite…' : 'Digite em inglês…'} lang="en" autoComplete="off" disabled={busy} />
            </form>
          </footer>
        </>
      )}
    </div>
  )
}
