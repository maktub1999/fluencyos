import { useEffect, useState } from 'react'
import { SOUND_SETS, soundRounds, type SoundRound, type SoundSet } from '../core/sounds'
import { getPrefixed, setMeta } from '../data/db'
import { speak, ttsAvailable } from '../speech/tts'
import { useHotkeys } from '../ui/useHotkeys'

function Game({ set, onEnd }: { set: SoundSet; onEnd: (score: number) => void }) {
  const [rounds] = useState(() => soundRounds(set))
  const [k, setK] = useState(0)
  const [pick, setPick] = useState<0 | 1 | null>(null)
  const [right, setRight] = useState(0)
  const r: SoundRound | undefined = rounds[k]
  const say = () => r && speak(r.pair[r.said], 0.9)

  useEffect(() => {
    say()
  }, [k]) // eslint-disable-line react-hooks/exhaustive-deps

  const choose = (c: 0 | 1) => {
    if (pick !== null || !r) return
    setPick(c)
    if (c === r.said) setRight((n) => n + 1)
    navigator.vibrate?.(c === r.said ? 8 : [20, 40, 20])
  }
  const next = () => (k + 1 < rounds.length ? (setK(k + 1), setPick(null)) : onEnd((right) / rounds.length))
  useHotkeys({ r: say, '1': () => choose(0), '2': () => choose(1), Enter: () => pick !== null && next() })

  return (
    <section className="ep-body center">
      <p className="muted small">{set.tip}</p>
      <p className="tnum muted">{k + 1}/{rounds.length} · {right} certas</p>
      <button className="listen-btn" onClick={say} aria-label="Ouvir de novo (R)">
        <svg viewBox="0 0 24 24" width={36} height={36} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round"><path d="M4 9v6h4l5 4V5L8 9H4ZM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /></svg>
      </button>
      <p className="muted">Qual você ouviu?</p>
      <div className="quiz-opts">
        {r.pair.map((w, c) => {
          const cls = pick === null ? '' : c === r.said ? 'is-right' : c === pick ? 'is-wrong' : 'is-dim'
          return <button key={w} lang="en" className={`opt ${cls}`} disabled={pick !== null} onClick={() => choose(c as 0 | 1)}>{w}</button>
        })}
      </div>
      {pick !== null && (
        <div className="row">
          {r.pair.map((w) => <button key={w} className="chip chip-btn" lang="en" onClick={() => speak(w, 0.9)}>🔊 {w}</button>)}
        </div>
      )}
      <footer className="answer-bar">
        <button className="btn btn-primary btn-lg btn-block" disabled={pick === null} onClick={next}>
          {k + 1 < rounds.length ? 'Próxima' : 'Ver resultado'} <kbd>Enter</kbd>
        </button>
      </footer>
    </section>
  )
}

/** Minimal-pair listening game for the sounds Brazilians mix up. */
export function Sounds({ onExit }: { onExit: () => void }) {
  const [best, setBest] = useState<Record<string, number>>({})
  const [set, setSet] = useState<SoundSet | null>(null)
  const [last, setLast] = useState<number | null>(null)
  useEffect(() => {
    getPrefixed<number>('sound:').then(setBest)
  }, [])
  useHotkeys({ Escape: () => (set ? setSet(null) : onExit()) })

  const end = (score: number) => {
    if (!set) return
    if (score > (best[set.id] ?? -1)) {
      setMeta(`sound:${set.id}`, score)
      setBest({ ...best, [set.id]: score })
    }
    setLast(score)
    setSet(null)
  }

  return (
    <div className="focus wide">
      <header className="focus-bar">
        <button className="icon-btn" onClick={() => (set ? setSet(null) : onExit())} aria-label="Voltar (Esc)">
          <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
        <span className="muted">{set ? set.title : 'Pares de sons'}</span>
      </header>
      {!ttsAvailable() && <p className="notice">Áudio indisponível neste navegador.</p>}
      {set ? (
        <Game key={set.id} set={set} onEnd={end} />
      ) : (
        <>
          <div className="ep-head">
            <h1>Treine o ouvido</h1>
            <p className="muted">Os sons que o brasileiro mais confunde. Ouça e escolha qual palavra foi dita: 10 rodadas por grupo.</p>
          </div>
          {last !== null && <p className="notice notice-ok" role="status">Resultado: {Math.round(last * 100)}%.</p>}
          <ul className="list">
            {SOUND_SETS.map((s) => (
              <li key={s.id}>
                <button className="list-row" onClick={() => { setLast(null); setSet(s) }}>
                  <span className={`list-dot ${(best[s.id] ?? 0) >= 0.9 ? 'is-done' : ''}`}>{(best[s.id] ?? 0) >= 0.9 ? '✓' : ''}</span>
                  <span className="list-main"><span>{s.title}</span><span className="small" lang="en">{s.pairs.slice(0, 3).map((p) => p.join(' / ')).join(' · ')}</span></span>
                  <span className="list-meta tnum">{best[s.id] !== undefined ? `${Math.round(best[s.id] * 100)}%` : 'novo'}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
