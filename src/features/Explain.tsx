import { Fragment, useEffect, useState } from 'react'
import { findExplanation, gemExplainPrompt, notesFor, type Explanation } from '../core/explain'
import { speak } from '../speech/tts'
import { copyText } from '../ui/copy'

/** Bottom sheet that explains a phrase: concept, fast speech, alternatives, examples, mistake, word notes. */
export function Explain({ en, pt, onClose }: { en: string; pt: string; onClose: () => void }) {
  const [e, setE] = useState<Explanation | null | undefined>(undefined) // undefined = loading, null = none written
  const [word, setWord] = useState('')
  const [gem, setGem] = useState<'' | 'ok' | 'manual'>('')

  useEffect(() => {
    findExplanation(en).then((x) => setE(x ?? null))
  }, [en])
  // Capture keys first, so the screen behind (rating 1-4, Space, Esc to exit) doesn't react while the sheet is open.
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      ev.stopImmediatePropagation() // capture listeners run first, so this also beats the screen's own window listener
      if (ev.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])

  const lit = notesFor(e ?? { en, idea: '', alt: [], ex: [] }, word)
  const tokens = en.split(/\s+/)

  return (
    <div className="sheet-back" onClick={onClose}>
      <section className="sheet" role="dialog" aria-modal="true" aria-label="Explicação da frase" onClick={(ev) => ev.stopPropagation()}>
        <div className="sheet-head">
          <p className="sheet-phrase" lang="en">
            {tokens.map((t, i) => (
              <Fragment key={i}>
                <button className={`word ${word === t ? 'is-on' : ''}`} onClick={() => setWord(word === t ? '' : t)}>{t}</button>{' '}
              </Fragment>
            ))}
          </p>
          <button className="icon-btn" onClick={() => speak(en)} aria-label="Ouvir a frase">🔊</button>
          <button className="icon-btn" onClick={onClose} aria-label="Fechar (Esc)">✕</button>
        </div>
        {(pt || e?.lit) && <p>{pt && <><b>Natural:</b> {pt}</>}{e?.lit && <><br /><span className="muted">Literal: {e.lit}</span></>}</p>}

        {e === undefined && <p className="muted">Carregando…</p>}
        {e === null && (
          <>
            <p className="muted">Sem explicação escrita para esta frase.</p>
            <button className="btn" onClick={async () => setGem((await copyText(gemExplainPrompt(en))) ? 'ok' : 'manual')}>Perguntar à Gem</button>
            {gem === 'ok' && <p className="notice notice-ok" role="status">Pedido copiado. Cole no Gemini.</p>}
            {gem === 'manual' && <textarea className="text-input lesson-text" readOnly rows={5} value={gemExplainPrompt(en)} onFocus={(ev) => ev.target.select()} aria-label="Pedido para copiar" />}
          </>
        )}
        {e && (
          <>
            {word && (lit.length ? lit.map((k) => <p key={k} className="word-note"><b lang="en">{k}</b>: {e.words![k]}</p>) : <p className="small muted">Sem nota para “{word}”.</p>)}
            <h3>Conceito</h3>
            <p>{e.idea}</p>
            {e.fast && (<><h3>Como soa rápido</h3><p lang="en" className="fast">{e.fast}</p></>)}
            <h3>Outras formas</h3>
            <ul>{e.alt.map((a) => <li key={a} lang="en">{a}</li>)}</ul>
            <h3>Na vida real</h3>
            <ul>{e.ex.map((x) => <li key={x} lang="en"><button className="link-btn" onClick={() => speak(x)} aria-label={`Ouvir: ${x}`}>🔊</button> {x}</li>)}</ul>
            {e.err && (<><h3>Erro comum</h3><p>{e.err}</p></>)}
            {e.words && !word && (
              <>
                <h3>Palavras</h3>
                {Object.entries(e.words).map(([k, v]) => <p key={k} className="word-note"><b lang="en">{k}</b>: {v}</p>)}
              </>
            )}
          </>
        )}
      </section>
    </div>
  )
}
