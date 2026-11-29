import { useState } from 'react'
import { PATTERNS } from '../core/episodes'
import { speak, ttsAvailable } from '../speech/tts'
import { useHotkeys } from '../ui/useHotkeys'

export function Lab({ onExit }: { onExit: () => void }) {
  const [shown, setShown] = useState<Set<string>>(new Set())
  useHotkeys({ Escape: onExit })
  const reveal = (k: string) => setShown((s) => new Set(s).add(k))

  return (
    <div className="focus wide">
      <header className="focus-bar">
        <button className="icon-btn" onClick={onExit} aria-label="Sair do lab (Esc)">
          <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
        <span className="muted">Connected Speech Lab</span>
      </header>
      <div className="ep-head">
        <h1>Como o inglês soa de verdade</h1>
        <p className="muted">Ouça cada frase em velocidade natural antes de ler. Depois compare com a versão lenta e toque no texto borrado para conferir.</p>
      </div>
      {!ttsAvailable() && <p className="notice">Áudio indisponível neste navegador.</p>}
      <div className="lab">
        {PATTERNS.map((p) => (
          <section key={p.id} className="panel lab-item">
            <div>
              <h2>{p.label}</h2>
              <p className="muted small">{p.tip}</p>
            </div>
            <ul className="lab-ex">
              {p.examples.map((ex, i) => {
                const k = `${p.id}-${i}`
                return (
                  <li key={k}>
                    <button className="chip chip-btn" onClick={() => speak(ex, 1.1)}>Natural</button>
                    <button className="chip chip-btn" onClick={() => speak(ex, 0.65)}>Lento</button>
                    <button className={`lab-text ${shown.has(k) ? '' : 'is-hidden'}`} onClick={() => reveal(k)} aria-label={shown.has(k) ? ex : 'Mostrar o texto'}>
                      {ex}
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}
