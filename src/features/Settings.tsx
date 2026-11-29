import { useEffect, useRef, useState } from 'react'
import { downloadBackup, exportBackup, importBackup, parseBackup } from '../data/backup'
import { getMeta, setMeta } from '../data/db'
import { englishVoices, setPreferredVoice, speak, ttsAvailable } from '../speech/tts'

type Msg = { tone: 'ok' | 'bad'; text: string } | null

export function Settings({ onDataChanged }: { onDataChanged: () => void }) {
  const [msg, setMsg] = useState<Msg>(null)
  const [rate, setRate] = useState(1)
  const [voice, setVoice] = useState<string>('')
  const [voices, setVoices] = useState(englishVoices())
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    getMeta('rate', 1).then(setRate)
    getMeta<string>('voice', '').then(setVoice)
    if (!ttsAvailable()) return
    const load = () => setVoices(englishVoices())
    load()
    speechSynthesis.addEventListener('voiceschanged', load)
    return () => speechSynthesis.removeEventListener('voiceschanged', load)
  }, [])

  const onExport = async () => {
    downloadBackup(await exportBackup())
    setMsg({ tone: 'ok', text: 'Backup exportado. Guarde o arquivo ou abra-o no outro aparelho.' })
  }

  const onImport = async (file: File) => {
    try {
      const backup = parseBackup(await file.text())
      if (!confirm(`Substituir todo o progresso deste aparelho pelo backup de ${new Date(backup.exportedAt).toLocaleString('pt-BR')}?`)) return
      await importBackup(backup)
      setMsg({ tone: 'ok', text: `Backup importado: ${backup.cards.length} cards.` })
      onDataChanged()
    } catch (e) {
      setMsg({ tone: 'bad', text: e instanceof Error ? e.message : 'Não foi possível importar.' })
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  return (
    <div className="page">
      <header className="page-head">
        <h1>Ajustes</h1>
      </header>

      <section className="panel">
        <div className="panel-head"><h2>Backup e sincronização</h2></div>
        <p className="muted">Seu progresso fica salvo neste aparelho. Exporte para levar a outro aparelho ou guardar uma cópia.</p>
        <div className="row">
          <button className="btn btn-primary" onClick={onExport}>Exportar backup</button>
          <button className="btn" onClick={() => fileRef.current?.click()}>Importar backup</button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files?.[0] && onImport(e.target.files[0])} />
        </div>
        {msg && <p className={`notice notice-${msg.tone}`} role="status">{msg.text}</p>}
        <p className="muted small">Sincronização automática via GitHub Gist chega na Fase 4.</p>
      </section>

      <section className="panel">
        <div className="panel-head"><h2>Áudio</h2></div>
        {!ttsAvailable() ? (
          <p className="notice">Este navegador não oferece voz sintetizada. Use Chrome, Edge ou Safari atualizados.</p>
        ) : (
          <>
            <label className="field">
              <span>Voz</span>
              <select
                value={voice}
                onChange={(e) => {
                  setVoice(e.target.value)
                  setPreferredVoice(e.target.value || null)
                  setMeta('voice', e.target.value)
                  speak("Hi! This is how I sound.", rate)
                }}
              >
                <option value="">Automática (mais natural disponível)</option>
                {voices.map((v) => (
                  <option key={v.name} value={v.name}>{v.name} · {v.lang}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Velocidade padrão</span>
              <select
                value={rate}
                onChange={(e) => {
                  const r = Number(e.target.value)
                  setRate(r)
                  setMeta('rate', r)
                }}
              >
                <option value={1}>Natural (1.0x)</option>
                <option value={0.8}>Mais lenta (0.8x)</option>
              </select>
            </label>
          </>
        )}
      </section>

      <section className="panel keys-panel">
        <div className="panel-head"><h2>Atalhos de teclado</h2></div>
        <dl className="keys">
          <div><dt><kbd>Espaço</kbd></dt><dd>Virar card / ouvir de novo</dd></div>
          <div><dt><kbd>1</kbd>–<kbd>4</kbd></dt><dd>Errei · Difícil · Bom · Fácil</dd></div>
          <div><dt><kbd>R</kbd></dt><dd>Repetir áudio</dd></div>
          <div><dt><kbd>S</kbd></dt><dd>Alternar velocidade 1.0x / 0.8x</dd></div>
          <div><dt><kbd>Enter</kbd></dt><dd>Começar revisão</dd></div>
          <div><dt><kbd>Esc</kbd></dt><dd>Sair da revisão</dd></div>
        </dl>
      </section>
    </div>
  )
}
