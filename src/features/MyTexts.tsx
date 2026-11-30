import { useEffect, useState } from 'react'
import { textToEpisode, type Episode } from '../core/episodes'
import { db, getPrefixed, setMeta } from '../data/db'

/** Paste any English text (an article, a video transcript) and practice it like an episode, with the app's voice. */
export function MyTexts({ onOpen }: { onOpen: (ep: Episode) => void }) {
  const [texts, setTexts] = useState<Record<string, Episode>>({})
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [text, setText] = useState('')
  useEffect(() => {
    getPrefixed<Episode>('mytext:').then(setTexts)
  }, [])

  const draft = text.trim() ? textToEpisode('', title, text) : null
  const save = async () => {
    if (!draft || draft.lines.length < 2) return
    const ep = { ...draft, id: `my-${Date.now()}` }
    await setMeta(`mytext:${ep.id}`, ep)
    onOpen(ep)
  }
  const remove = async (id: string) => {
    if (!confirm('Apagar este texto?')) return
    await db.meta.bulkDelete([`mytext:${id}`, `resume:${id}`])
    const { [id]: _, ...rest } = texts
    setTexts(rest)
  }

  const list = Object.values(texts).sort((a, b) => b.id.localeCompare(a.id))
  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>Seu próprio texto</h2>
          <p className="muted small">Cole um texto em inglês (artigo, transcrição de vídeo, letra) e treine com ouvir, ditado, shadowing e reconto.</p>
        </div>
        <button className="btn" onClick={() => setOpen(!open)} aria-expanded={open}>{open ? 'Fechar' : 'Novo'}</button>
      </div>
      {open && (
        <>
          <label className="field">
            <span className="small">Título (opcional)</span>
            <input className="text-input" value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label className="field">
            <span className="small">Texto em inglês</span>
            <textarea className="text-input lesson-text" rows={6} lang="en" value={text} maxLength={6000} onChange={(e) => setText(e.target.value)} placeholder="Cole aqui…" />
          </label>
          <div className="row">
            <button className="btn btn-primary" disabled={!draft || draft.lines.length < 2} onClick={save}>Praticar</button>
            {draft && <span className="small muted tnum">{draft.lines.length} frases{draft.lines.length >= 40 ? ' (máximo)' : ''}</span>}
          </div>
        </>
      )}
      {list.length > 0 && (
        <ul className="list">
          {list.map((e) => (
            <li key={e.id} className="row between">
              <button className="list-row" onClick={() => onOpen(e)}>
                <span className="list-main"><span>{e.title}</span><span className="small tnum">{e.lines.length} frases</span></span>
              </button>
              <button className="link-btn" onClick={() => remove(e.id)} aria-label={`Apagar ${e.title}`}>Apagar</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
