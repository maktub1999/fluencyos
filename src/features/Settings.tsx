import { useEffect, useRef, useState } from 'react'
import { downloadBackup, exportBackup, importBackup, parseBackup } from '../data/backup'
import { getMeta, getPrefs, setMeta, setPrefs } from '../data/db'
import { ACCENTS, type AccentId, type Prefs } from '../core/prefs'
import { applyLook } from '../ui/theme'
import { gistToken, markSynced, pullGist, pushGist, setGistToken } from '../data/gist'
import { geminiKey, setGeminiKey } from '../data/gemini'
import { englishVoices, setPreferredVoice, speak, ttsAvailable } from '../speech/tts'

type Msg = { tone: 'ok' | 'bad'; text: string } | null

export function Settings({ onDataChanged }: { onDataChanged: () => void }) {
  const [msg, setMsg] = useState<Msg>(null)
  const [rate, setRate] = useState(1)
  const [voice, setVoice] = useState<string>('')
  const [voices, setVoices] = useState(englishVoices())
  const fileRef = useRef<HTMLInputElement>(null)
  const [token, setToken] = useState(gistToken())
  const [saved, setSaved] = useState(gistToken())
  const [sync, setSync] = useState<Msg>(null)
  const [busy, setBusy] = useState(false)
  const [gKey, setGKey] = useState(geminiKey())
  const [gMsg, setGMsg] = useState('')
  const [p, setP] = useState<Prefs | null>(null)
  const save = (next: Prefs) => {
    setP(next)
    setPrefs(next)
    applyLook(next)
  }

  const runSync = async (job: () => Promise<string | null>) => {
    setBusy(true)
    try {
      const text = await job()
      if (text) setSync({ tone: 'ok', text })
    } catch (e) {
      setSync({ tone: 'bad', text: (e as Error).message })
    } finally {
      setBusy(false)
    }
  }
  const onPull = async () => {
    const { backup, at } = await pullGist(saved)
    if (!confirm(`Substituir o progresso deste aparelho pelo do Gist (${new Date(at).toLocaleString('pt-BR')})?`)) return null
    await importBackup(backup)
    markSynced(at)
    onDataChanged()
    return `Progresso baixado: ${backup.cards.length} cards.`
  }

  useEffect(() => {
    getPrefs().then(setP)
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

      {p && (
        <section className="panel">
          <div className="panel-head"><h2>Seu app</h2></div>
          <label className="field">
            <span>Seu nome</span>
            <input className="text-input" value={p.name} maxLength={24} placeholder="Para a saudação" onChange={(e) => save({ ...p, name: e.target.value })} />
          </label>
          <div className="field">
            <span>Aparência</span>
            <div className="seg" role="radiogroup" aria-label="Aparência">
              {([['dark', 'Escuro'], ['light', 'Claro'], ['auto', 'Automático']] as const).map(([id, label]) => (
                <button key={id} role="radio" aria-checked={p.theme === id} onClick={() => save({ ...p, theme: id })}>{label}</button>
              ))}
            </div>
          </div>
          <div className="field">
            <span>Cor de destaque</span>
            <div className="swatches" role="radiogroup" aria-label="Cor de destaque">
              {(Object.keys(ACCENTS) as AccentId[]).map((id) => (
                <button key={id} role="radio" aria-checked={p.accent === id} aria-label={ACCENTS[id].label} title={ACCENTS[id].label}
                  className="swatch" style={{ background: ACCENTS[id].accent }} onClick={() => save({ ...p, accent: id })} />
              ))}
            </div>
          </div>
          <label className="field">
            <span>Cards novos por dia</span>
            <select value={p.newPerDay} onChange={(e) => save({ ...p, newPerDay: Number(e.target.value) as Prefs['newPerDay'] })}>
              <option value={10}>10 · leve</option>
              <option value={20}>20 · padrão</option>
              <option value={30}>30 · intenso</option>
            </select>
          </label>
          <div className="field">
            <span>Metas da semana</span>
            <div className="goal-inputs">
              {([['days', 'dias estudados', 7], ['mined', 'frases mineradas', 200], ['speakMin', 'minutos falando', 300]] as const).map(([k, label, max]) => (
                <label key={k}>
                  <input className="text-input tnum" type="number" min={1} max={max} value={p.goals[k]}
                    onChange={(e) => save({ ...p, goals: { ...p.goals, [k]: Math.min(max, Math.max(1, Math.round(Number(e.target.value)) || 1)) } })} />
                  <span className="small">{label}</span>
                </label>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="panel">
        <div className="panel-head"><h2>Backup e sincronização</h2></div>
        <p className="muted">Seu progresso fica salvo neste aparelho. Exporte para levar a outro aparelho ou guardar uma cópia.</p>
        <div className="row">
          <button className="btn btn-primary" onClick={onExport}>Exportar backup</button>
          <button className="btn" onClick={() => fileRef.current?.click()}>Importar backup</button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files?.[0] && onImport(e.target.files[0])} />
        </div>
        {msg && <p className={`notice notice-${msg.tone}`} role="status">{msg.text}</p>}
      </section>

      <section className="panel">
        <div className="panel-head"><h2>Sincronizar entre aparelhos</h2></div>
        <p className="muted">
          Use um gist secreto do GitHub. Crie um token em github.com → Settings → Developer settings → Personal access tokens, com o escopo <b>gist</b>, e cole o mesmo token em cada aparelho. Depois de cada sessão, o progresso é enviado sozinho.
        </p>
        <form className="row" onSubmit={(e) => { e.preventDefault(); setGistToken(token.trim()); setSaved(token.trim()); setSync({ tone: 'ok', text: token.trim() ? 'Token salvo neste aparelho.' : 'Token removido.' }) }}>
          <input className="text-input" type="password" autoComplete="off" placeholder="ghp_… ou github_pat_…" value={token} onChange={(e) => setToken(e.target.value)} aria-label="Token do GitHub" />
          <button className="btn">Salvar</button>
        </form>
        {saved && (
          <div className="row">
            <button className="btn btn-primary" disabled={busy} onClick={() => runSync(async () => { await pushGist(saved); return 'Progresso enviado para o Gist.' })}>Enviar agora</button>
            <button className="btn" disabled={busy} onClick={() => runSync(onPull)}>Baixar do Gist</button>
          </div>
        )}
        {sync && <p className={`notice notice-${sync.tone}`} role="status">{sync.text}</p>}
        {sync?.text.includes('mais novo') && (
          <button className="link-btn" onClick={() => confirm('Substituir o Gist pelo progresso DESTE aparelho? O que estiver só no outro aparelho será perdido.') && runSync(async () => { await pushGist(saved, true); return 'Gist substituído pelo progresso deste aparelho.' })}>
            Enviar mesmo assim (substituir o Gist)
          </button>
        )}
        <p className="small">O token fica só neste aparelho e não entra no backup exportado.</p>
      </section>

      <section className="panel">
        <div className="panel-head"><h2>Gemini (opcional)</h2></div>
        <p className="muted">Com uma chave gratuita do Google AI Studio (aistudio.google.com → Get API key), você ganha o Free Talk e correções no Speak Out. Sem chave, todo o resto funciona igual.</p>
        <form className="row" onSubmit={(e) => { e.preventDefault(); setGeminiKey(gKey.trim()); setGMsg(gKey.trim() ? 'Chave salva neste aparelho.' : 'Chave removida.') }}>
          <input className="text-input" type="password" autoComplete="off" placeholder="AIza…" value={gKey} onChange={(e) => setGKey(e.target.value)} aria-label="Chave do Gemini" />
          <button className="btn">Salvar</button>
        </form>
        {gMsg && <p className="notice notice-ok" role="status">{gMsg}</p>}
        <p className="small">O que você fala no Free Talk e no Speak Out vai para o Google quando você usa o Gemini.</p>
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
                <option value={1.25}>Rápida (1.25x)</option>
                <option value={1.5}>Muito rápida (1.5x)</option>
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
          <div><dt><kbd>M</kbd></dt><dd>Gravar / falar (shadowing, Speak Out, Free Talk)</dd></div>
          <div><dt><kbd>S</kbd></dt><dd>Alternar velocidade 1.0x / 0.8x</dd></div>
          <div><dt><kbd>Enter</kbd></dt><dd>Começar revisão</dd></div>
          <div><dt><kbd>Esc</kbd></dt><dd>Sair da revisão</dd></div>
        </dl>
      </section>
    </div>
  )
}
