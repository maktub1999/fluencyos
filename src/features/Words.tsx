import { useCallback, useEffect, useState } from 'react'
import { dayKey, rate } from '../core/srs'
import { WORDS, exampleFor, wordQueue, type WordCard } from '../core/words'
import { SEEDS, getWordCards, saveWordCard } from '../data/db'
import { speak } from '../speech/tts'
import { useHotkeys } from '../ui/useHotkeys'

const SENTENCES = SEEDS.map((s) => s.en)
const RELEARN_WINDOW = 20 * 60000 // a word you missed comes back before the session ends

/** The tab: what's waiting today, and the words you picked from sentences. */
export function Words({ onStart }: { onStart: () => void }) {
  const [stored, setStored] = useState<WordCard[] | null>(null)
  useEffect(() => {
    getWordCards().then(setStored)
  }, [])
  if (!stored) return null
  const now = new Date()
  const queue = wordQueue(stored, now, dayKey(now))
  const learning = stored.filter((c) => c.srs.reps > 0).length
  const mine = stored.filter((c) => c.tags.includes('mined')).sort((a, b) => b.srs.due.getTime() - a.srs.due.getTime())

  return (
    <div className="page">
      <header className="page-head"><h1>Palavras</h1></header>
      <section className="panel">
        <p className="muted small">Cards rápidos de uma palavra: ouça, entenda, vire. Só dois botões, para passar muitas em poucos minutos.</p>
        <p className="tnum">{queue.length} para hoje · {learning} aprendendo · {WORDS.length} no dicionário</p>
        <button className="btn btn-primary btn-lg" onClick={onStart} disabled={!queue.length}>{queue.length ? `Começar (${queue.length})` : 'Tudo em dia'}</button>
      </section>
      <section className="panel">
        <h2>Suas palavras</h2>
        <p className="small muted">Em qualquer frase, toque em 💡 Explicar, toque numa palavra e depois em "+ flashcard". Ela entra aqui com a frase de exemplo.</p>
        {mine.length ? (
          <ul className="theory-ex">
            {mine.map((c) => (
              <li key={c.id}>
                <button className="link-btn" onClick={() => speak(c.en)} aria-label={`Ouvir: ${c.en}`}>🔊</button>
                <span><b lang="en">{c.en}</b> <span className="muted">{c.pt}</span></span>
              </li>
            ))}
          </ul>
        ) : <p className="small muted">Nenhuma ainda.</p>}
      </section>
    </div>
  )
}

/** The quick session: the word plays on arrival, flip to see the meaning and an example, then Errei or Sabia. */
export function WordSession({ onExit }: { onExit: () => void }) {
  const [queue, setQueue] = useState<WordCard[] | null>(null)
  const [flipped, setFlipped] = useState(false)
  const [done, setDone] = useState(0)
  useEffect(() => {
    getWordCards().then((s) => setQueue(wordQueue(s, new Date(), dayKey(new Date()))))
  }, [])
  const card = queue?.[0]
  const ex = card && (card.ex ?? exampleFor(card.en, SENTENCES))
  const play = useCallback(() => card && speak(card.en), [card])
  useEffect(() => {
    if (card && !flipped) play()
  }, [card?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const answer = async (knew: boolean) => {
    if (!card || !flipped || !queue) return
    const now = new Date()
    const updated = rate(card, knew ? 3 : 1, now) as WordCard
    await saveWordCard(updated)
    const rest = queue.slice(1)
    setQueue(updated.srs.due.getTime() - now.getTime() < RELEARN_WINDOW ? [...rest, updated] : rest)
    setDone((d) => d + 1)
    setFlipped(false)
  }

  useHotkeys({
    Space: () => (flipped ? play() : setFlipped(true)),
    Enter: () => !flipped && setFlipped(true),
    '1': () => answer(false),
    '2': () => answer(true),
    r: play,
    Escape: onExit,
  })

  if (!queue) return <div className="focus" />
  const total = done + queue.length

  return (
    <div className="focus">
      <header className="focus-bar">
        <button className="icon-btn" onClick={onExit} aria-label="Sair (Esc)">
          <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
        <div className="progress" role="progressbar" aria-valuenow={done} aria-valuemax={total}>
          <span style={{ width: `${total ? (done / total) * 100 : 100}%` }} />
        </div>
        <span className="tnum muted counter">{done}/{total}</span>
      </header>
      {!card ? (
        <div className="finish">
          <h1>Palavras do dia feitas</h1>
          <p className="muted tnum">{done} {done === 1 ? 'resposta' : 'respostas'}</p>
          <button className="btn btn-primary btn-lg" onClick={onExit}>Voltar</button>
        </div>
      ) : (
        <>
          <article key={card.id + String(flipped)} className="card-stage">
            <p className="eyebrow">Ouça e entenda{card.tags.includes('mined') ? ' · sua palavra' : ''}</p>
            <p className="card-en word-big" lang="en">{card.en}</p>
            <button className="link-btn" onClick={play}>🔊 Ouvir <kbd>R</kbd></button>
            {flipped && <p className="card-pt card-pt-sub">{card.pt}</p>}
            {flipped && ex && (
              <p className="mind-ex" lang="en"><button className="link-btn" onClick={() => speak(ex)} aria-label={`Ouvir: ${ex}`}>🔊</button> {ex}</p>
            )}
          </article>
          <footer className="answer-bar">
            {!flipped ? (
              <button className="btn btn-primary btn-lg btn-block" onClick={() => setFlipped(true)}>Virar <kbd>Espaço</kbd></button>
            ) : (
              <div className="ratings ratings-2">
                <button className="rate rate-bad" onClick={() => answer(false)}><span className="rate-label">Errei</span><kbd>1</kbd></button>
                <button className="rate rate-ok" onClick={() => answer(true)}><span className="rate-label">Sabia</span><kbd>2</kbd></button>
              </div>
            )}
          </footer>
        </>
      )}
    </div>
  )
}
