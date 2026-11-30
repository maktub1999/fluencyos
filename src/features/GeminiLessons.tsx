import { useState } from 'react'
import { copyText } from '../ui/copy'
import { GEM_INSTRUCTIONS, LESSON_TYPES, SCENARIOS, buildPrompt, parseLesson, type Lesson, type LessonType } from '../core/lesson'
import { missionFor, trackPosition } from '../core/goals'
import type { PlacementResult } from '../core/placement'
import { db, getLogs, getMeta, importLesson } from '../data/db'

async function promptFor(type: LessonType, topic: string) {
  const last = (await getMeta<PlacementResult[]>('placements', [])).at(-1)
  const doneDays = Object.values(await getLogs()).filter((l) => l.status).length
  const phrases = (await db.cards.toArray()).filter((c) => c.tags.includes('mined') || c.tags.includes('gemini')).slice(-10).map((c) => c.en)
  return buildPrompt(type, {
    level: last && (last.speaking?.level ? `speaking ${last.speaking.level}, vocabulary ${last.vocab.level}, listening ${last.listening}` : `vocabulary ${last.vocab.level}, listening ${last.listening}`),
    phase: `${trackPosition(doneDays).phase} — ${trackPosition(doneDays).focus.replace(/\.$/, '')}`,
    mission: missionFor(new Date()).title,
    phrases,
    topic: topic.trim() || undefined,
  })
}

const TYPE_LABEL = Object.fromEntries(LESSON_TYPES.map((t) => [t.id, t.label]))

export function GeminiLessons() {
  const [type, setType] = useState<LessonType>('conversation')
  const [topic, setTopic] = useState('')
  const [status, setStatus] = useState('')
  const [manual, setManual] = useState('') // shown when the clipboard is blocked
  const [pasting, setPasting] = useState(false)
  const [text, setText] = useState('')
  const [preview, setPreview] = useState<Lesson | null>(null)
  const [error, setError] = useState('')

  const copy = async (p: string, ok: string) => {
    const done = await copyText(p)
    setManual(done ? '' : p)
    setStatus(done ? ok : 'Não consegui copiar sozinho. Selecione o texto abaixo e copie.')
  }

  const check = () => {
    try {
      setPreview(parseLesson(text))
      setError('')
    } catch (e) {
      setPreview(null)
      setError((e as Error).message)
    }
  }

  const confirm = async () => {
    if (!preview) return
    const r = await importLesson(preview)
    setStatus(r.duplicate ? 'Essa aula já tinha sido registrada. Nada foi somado de novo.' : `Aula registrada: ${preview.speakingMinutes} min de fala e ${r.added} ${r.added === 1 ? 'card novo' : 'cards novos'} no deck.`)
    setPreview(null)
    setText('')
    setPasting(false)
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>Aulas com Gemini</h2>
          <p className="muted small">Um professor no seu Gemini Pro. Copie o prompt, faça a aula lá e cole o resultado aqui.</p>
        </div>
      </div>
      <div className="seg seg-wrap" role="radiogroup" aria-label="Tipo de aula">
        {LESSON_TYPES.map((t) => (
          <button key={t.id} role="radio" aria-checked={type === t.id} onClick={() => setType(t.id)}>{t.label}</button>
        ))}
      </div>
      <p className="small">{LESSON_TYPES.find((t) => t.id === type)!.desc}</p>
      {type === 'roleplay' && (
        <label className="field">
          <span className="small">Cenário</span>
          <select className="text-input" value={topic} onChange={(e) => setTopic(e.target.value)}>
            <option value="">O Gemini escolhe</option>
            {SCENARIOS.map(([pt, en]) => <option key={en} value={en}>{pt}</option>)}
          </select>
        </label>
      )}
      <label className="field">
        <span className="small">Tema (opcional)</span>
        <input className="text-input" value={topic} maxLength={80} placeholder="ex.: entrevista de emprego, viagem" onChange={(e) => setTopic(e.target.value)} />
      </label>
      <div className="row">
        <button className="btn btn-primary" onClick={async () => copy(await promptFor(type, topic), 'Prompt copiado. Cole no Gemini Pro e faça a aula. No fim, cole aqui o bloco que ele devolver.')}>Copiar prompt</button>
        <button className="btn" onClick={() => { setPasting(!pasting); setError(''); setPreview(null) }} aria-expanded={pasting}>Colar resultado da aula</button>
      </div>
      <details className="small">
        <summary>Gem para corrigir o Speak Out (criar uma vez)</summary>
        <p>No Gemini, vá em Gems › Nova Gem, dê o nome "FluencyOS Speak" e cole estas instruções. Depois, no Speak Out, toque em "Copiar para a Gem" e cole a transcrição lá.</p>
        <button className="btn" onClick={() => copy(GEM_INSTRUCTIONS, 'Instruções copiadas. Cole no campo de instruções da nova Gem e salve.')}>Copiar instruções da Gem</button>
      </details>
      {status && <p className="notice notice-ok" role="status">{status}</p>}
      {manual && <textarea className="text-input lesson-text" readOnly value={manual} rows={8} onFocus={(e) => e.target.select()} aria-label="Prompt para copiar" />}

      {pasting && (
        <div className="lesson-paste">
          <textarea className="text-input lesson-text" rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder="FLUENCYOS-LESSON {…}" aria-label="Resultado da aula" />
          <button className="btn" onClick={check} disabled={!text.trim()}>Ver o que entra</button>
          {error && <p className="notice notice-bad" role="alert">{error}</p>}
          {preview && (
            <div className="lesson-preview">
              <p><b>{TYPE_LABEL[preview.type]}</b> · {preview.minutes} min · {preview.speakingMinutes} min de fala</p>
              {preview.summary && <p className="muted small">{preview.summary}</p>}
              {(preview.levels.speaking || preview.levels.writing) && (
                <p className="small">Nível estimado: {[preview.levels.speaking && `fala ${preview.levels.speaking}`, preview.levels.writing && `escrita ${preview.levels.writing}`].filter(Boolean).join(' · ')}</p>
              )}
              {preview.phrases.length > 0 && (
                <ul className="small lesson-phrases">{preview.phrases.map((p) => <li key={p.en}>{p.en} <span className="muted">— {p.pt}</span></li>)}</ul>
              )}
              {preview.mistakes.length > 0 && (
                <>
                  <p className="small">Erros que viram cards de correção:</p>
                  <ul className="small lesson-phrases">{preview.mistakes.map((m) => <li key={m.wrong}><s className="muted">{m.wrong}</s> → {m.right}</li>)}</ul>
                </>
              )}
              <button className="btn btn-primary" onClick={confirm}>Registrar aula</button>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
