import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { buildQueue, dayKey, nextDue, previewIntervals, rate, type Rating, type StudyCard } from '../core/srs'
import { db, getMeta } from '../data/db'
import { speak, ttsAvailable } from '../speech/tts'
import { useHotkeys } from '../ui/useHotkeys'
import { formatInterval, formatWhen } from './format'
import { Explain } from './Explain'
import { compareWords } from '../core/dictation'
import { Tokens } from '../ui/Tokens'

const RATINGS: { r: Rating; label: string; tone: string }[] = [
  { r: 1, label: 'Errei', tone: 'bad' },
  { r: 2, label: 'Difícil', tone: 'warn' },
  { r: 3, label: 'Bom', tone: 'accent' },
  { r: 4, label: 'Fácil', tone: 'ok' },
]
const RELEARN_WINDOW = 20 * 60000 // cards due again within 20 min come back in this session

export function Review({ onExit, limit }: { onExit: () => void; limit?: number }) {
  const [queue, setQueue] = useState<StudyCard[] | null>(null)
  const [flipped, setFlipped] = useState(false)
  const [explain, setExplain] = useState(false)
  const [typed, setTyped] = useState('')
  const [slow, setSlow] = useState(false)
  const [done, setDone] = useState(0)
  const [next, setNext] = useState<Date | null>(null)
  const hasTts = ttsAvailable()
  const busy = useRef(false)

  useEffect(() => {
    ;(async () => {
      const now = new Date()
      const cards = await db.cards.toArray()
      const introduced = cards.filter((c) => c.introducedOn === dayKey(now)).length
      setSlow((await getMeta('rate', 1)) < 1)
      setQueue(buildQueue(cards, now, 20, introduced).slice(0, limit))
    })()
  }, [])

  const card = queue?.[0]
  const speed = slow ? 0.8 : 1
  const play = useCallback(() => card && speak(card.en, speed), [card, speed])

  // Listen cards speak on arrival; produce cards speak once revealed.
  useEffect(() => {
    if (card && (card.kind === 'listen' ? !flipped : flipped)) play()
  }, [card?.id, flipped]) // eslint-disable-line react-hooks/exhaustive-deps

  const intervals = useMemo(() => (card && flipped ? previewIntervals(card, new Date()) : null), [card, flipped])

  const answer = async (r: Rating) => {
    if (!card || !flipped || !queue || busy.current) return
    busy.current = true // a fast double key press must not rate the same card twice
    const now = new Date()
    const updated = rate(card, r, now)
    navigator.vibrate?.(8)
    try {
      await db.transaction('rw', db.cards, db.reviews, async () => {
        await db.cards.put(updated)
        await db.reviews.add({ cardId: card.id, rating: r, at: now.getTime() })
      })
    } finally {
      busy.current = false
    }
    const rest = queue.slice(1)
    const again = updated.srs.due.getTime() - now.getTime() < RELEARN_WINDOW
    setQueue(again ? [...rest, updated] : rest)
    setDone((d) => d + 1)
    setFlipped(false)
    setExplain(false)
    setTyped('')
    if (rest.length === 0 && !again) setNext(nextDue(await db.cards.toArray()))
  }

  useHotkeys({
    Space: () => (flipped ? play() : setFlipped(true)),
    Enter: () => !flipped && setFlipped(true),
    '1': () => answer(1),
    '2': () => answer(2),
    '3': () => answer(3),
    '4': () => answer(4),
    r: play,
    s: () => setSlow((v) => !v),
    Escape: onExit,
  })

  if (!queue) return <div className="focus" />

  const total = done + queue.length
  const showText = flipped || card?.kind === 'produce' || !hasTts

  return (
    <div className="focus">
      <header className="focus-bar">
        <button className="icon-btn" onClick={onExit} aria-label="Sair da revisão (Esc)">
          <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
        <div className="progress" role="progressbar" aria-valuenow={done} aria-valuemax={total}>
          <span style={{ width: `${total ? (done / total) * 100 : 100}%` }} />
        </div>
        <span className="tnum muted counter">{done}/{total}</span>
        <button className={`chip chip-btn ${slow ? 'is-on' : ''}`} onClick={() => setSlow((v) => !v)} title="Velocidade (S)">
          {speed.toFixed(1)}x
        </button>
      </header>

      {!card ? (
        <div className="finish">
          <div className="finish-mark" aria-hidden>
            <svg viewBox="0 0 24 24" width={28} height={28} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
          </div>
          <h1>Sessão concluída</h1>
          <p className="muted tnum">{done} {done === 1 ? 'card revisado' : 'cards revisados'}{next ? ` · próxima revisão ${formatWhen(next)}` : ''}</p>
          <button className="btn btn-primary btn-lg" onClick={onExit}>Voltar para Hoje</button>
        </div>
      ) : (
        <>
          {!hasTts && <p className="notice">Áudio indisponível neste navegador — mostrando o texto.</p>}
          <article key={card.id + String(flipped)} className="card-stage">
            <p className="eyebrow">{card.kind === 'listen' ? 'Ouça e entenda' : 'Diga em inglês, em voz alta'} · {card.level}</p>

            {card.kind === 'produce' && <p className="card-pt">{card.pt}</p>}
            {card.kind === 'produce' && !flipped && (
              <form onSubmit={(e) => { e.preventDefault(); setFlipped(true) }}>
                <input className="dict-input" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Diga em voz alta ou digite (opcional)" lang="en" autoComplete="off" autoCapitalize="off" spellCheck={false} aria-label="Digite a frase em inglês" />
              </form>
            )}
            {card.kind === 'produce' && flipped && typed.trim() && <Tokens c={compareWords(card.en, typed)} />}

            {card.kind === 'listen' && !flipped && hasTts && (
              <button className="listen-btn" onClick={play} aria-label="Ouvir de novo (R)">
                <svg viewBox="0 0 24 24" width={36} height={36} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round"><path d="M4 9v6h4l5 4V5L8 9H4ZM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /></svg>
              </button>
            )}

            {showText && (card.kind === 'listen' || flipped) && <p className="card-en">{card.en}</p>}
            {flipped && card.kind === 'listen' && <p className="card-pt card-pt-sub">{card.pt}</p>}

            {flipped && (
              <div className="card-tools">
                <button className="link-btn" onClick={play}>Ouvir de novo <kbd>R</kbd></button>
                <button className="link-btn" onClick={() => setExplain(true)}>💡 Explicar</button>
                <a className="link-btn" href={`https://youglish.com/pronounce/${encodeURIComponent(card.en.replace(/[.?!…]+$/, ''))}/english/us`} target="_blank" rel="noreferrer">
                  Ouvir no mundo real ↗
                </a>
              </div>
            )}
          </article>
          {explain && <Explain en={card.en} pt={card.pt} onClose={() => setExplain(false)} />}

          <footer className="answer-bar">
            {!flipped ? (
              <button className="btn btn-primary btn-lg btn-block" onClick={() => setFlipped(true)}>
                Mostrar resposta <kbd>Espaço</kbd>
              </button>
            ) : (
              <div className="ratings">
                {RATINGS.map(({ r, label, tone }) => (
                  <button key={r} className={`rate rate-${tone}`} onClick={() => answer(r)}>
                    <span className="rate-label">{label}</span>
                    <span className="rate-when tnum">{intervals ? formatInterval(intervals[r].getTime() - Date.now()) : ''}</span>
                    <kbd>{r}</kbd>
                  </button>
                ))}
              </div>
            )}
          </footer>
        </>
      )}
    </div>
  )
}
