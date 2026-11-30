import { useEffect, useState } from 'react'
import { EPISODES, PATTERNS, pickEpisode, type Episode, type EpisodeResult } from '../core/episodes'
import { getEpisodeResults } from '../data/db'
import { GeminiLessons } from './GeminiLessons'
import { MyTexts } from './MyTexts'

export function Train({ onEpisode, onLab, onTalk, onDiary, onSounds, onText }: { onEpisode: (id: string) => void; onLab: () => void; onTalk: () => void; onDiary: (episode: Episode) => void; onSounds: () => void; onText: (ep: Episode) => void }) {
  const [results, setResults] = useState<Record<string, EpisodeResult> | null>(null)
  useEffect(() => {
    getEpisodeResults().then(setResults)
  }, [])
  if (!results) return null
  const today = pickEpisode(EPISODES, results)

  return (
    <div className="page">
      <header className="page-head"><h1>Treinar</h1></header>

      <section className="hero">
        <div>
          <p className="eyebrow">Episódio do dia</p>
          <p className="hero-title">{today.title}</p>
          <p className="muted small">{today.level} · {today.topic} · Ouvir, perguntas, ditado, transcript e shadowing · ~20 min</p>
        </div>
        <button className="btn btn-primary btn-lg cta" onClick={() => onEpisode(today.id)}>
          {results[today.id] ? 'Refazer episódio' : 'Começar episódio'}
        </button>
      </section>

      <section className="panel">
        <div className="panel-head"><h2>Episódios</h2><span className="chip tnum">{Object.keys(results).length}/{EPISODES.length}</span></div>
        <ul className="list">
          {EPISODES.map((e) => {
            const r = results[e.id]
            return (
              <li key={e.id}>
                <button className="list-row" onClick={() => onEpisode(e.id)}>
                  <span className={`list-dot ${r ? 'is-done' : ''}`}>{r ? '✓' : ''}</span>
                  <span className="list-main">
                    <span>{e.title}</span>
                    <span className="small">{e.level} · {e.topic}</span>
                  </span>
                  <span className="list-meta tnum">{r ? `ditado ${Math.round(r.dict * 100)}%` : 'novo'}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Connected Speech Lab</h2>
            <p className="muted small">{PATTERNS.length} padrões da fala rápida: wanna, gonna, didja, T americano…</p>
          </div>
          <button className="btn" onClick={onLab}>Abrir</button>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Pares de sons</h2>
            <p className="muted small">Ouça e diga qual foi: ship/sheep, think/sink, can/can't, -ed… os sons que o brasileiro confunde.</p>
          </div>
          <button className="btn" onClick={onSounds}>Abrir</button>
        </div>
      </section>

      <MyTexts onOpen={onText} />

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Free Talk</h2>
            <p className="muted small">Conversa livre por voz com o Gemini, com a versão mais natural do que você disse.</p>
          </div>
          <button className="btn" onClick={onTalk}>Abrir</button>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Diário falado</h2>
            <p className="muted small">1 minuto sobre o seu dia, em voz alta. O Gemini devolve a versão natural e as frases que valem guardar.</p>
          </div>
          <button className="btn" onClick={() => onDiary(today)}>Abrir</button>
        </div>
      </section>

      <GeminiLessons />
    </div>
  )
}
