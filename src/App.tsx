import { useEffect, useState } from 'react'
import { ensureSeeded, getMeta, getPrefs } from './data/db'
import { applyAccent } from './ui/theme'
import { setPreferredVoice } from './speech/tts'
import { Shell, type Tab } from './ui/Shell'
import { Today } from './features/Today'
import { Review } from './features/Review'
import { Settings } from './features/Settings'
import { Train } from './features/Train'
import { EpisodeView } from './features/Episode'
import { Lab } from './features/Lab'
import { SpeakOut } from './features/SpeakOut'
import { Placement } from './features/Placement'
import { Progress } from './features/Progress'
import type { Mode } from './core/goals'
import type { Episode } from './core/episodes'
import { FreeTalk } from './features/FreeTalk'
import { gistToken, pushGist, remoteNewer } from './data/gist'

type Focus =
  | null
  | { kind: 'review'; limit?: number }
  | { kind: 'episode'; id: string }
  | { kind: 'lab' }
  | { kind: 'speak'; mode: Mode; episode: Episode; diary?: boolean }
  | { kind: 'placement' }
  | { kind: 'talk' }

export default function App() {
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [tab, setTab] = useState<Tab>('today')
  const [focus, setFocus] = useState<Focus>(null)
  const [version, setVersion] = useState(0) // bump to remount screens after data changes
  const [syncNote, setSyncNote] = useState('')

  useEffect(() => {
    Promise.all([ensureSeeded(), getMeta<string>('voice', '').then((v) => setPreferredVoice(v || null)), getPrefs().then((p) => applyAccent(p.accent))])
      .then(() => setReady(true))
      .catch(() => setError('Não foi possível abrir o banco local. Verifique se o navegador não está em modo privado.'))
    const token = gistToken()
    if (token) remoteNewer(token).then((n) => n && setSyncNote('Há progresso mais novo de outro aparelho no Gist.')).catch(() => {})
  }, [])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [focus, tab])

  if (error) return <p className="notice notice-bad boot">{error}</p>
  if (!ready) return null

  const exit = () => {
    setFocus(null)
    setVersion((v) => v + 1)
    const token = gistToken()
    // Offline is normal on a phone: stay quiet then, the next session will push.
    if (token) pushGist(token).catch((e: Error) => !e.message.startsWith('Sem conexão') && setSyncNote(e.message))
  }
  const openEpisode = (id: string) => setFocus({ kind: 'episode', id })

  const openPlacement = () => setFocus({ kind: 'placement' })

  if (focus?.kind === 'review') return <Review onExit={exit} limit={focus.limit} />
  if (focus?.kind === 'episode') return <EpisodeView key={focus.id} id={focus.id} onExit={exit} />
  if (focus?.kind === 'lab') return <Lab onExit={exit} />
  if (focus?.kind === 'speak') return <SpeakOut mode={focus.mode} episode={focus.episode} onExit={exit} startTab={focus.diary ? 'diary' : 'prompts'} />
  if (focus?.kind === 'placement') return <Placement onExit={exit} />
  if (focus?.kind === 'talk') return <FreeTalk onExit={exit} />

  return (
    <Shell tab={tab} onTab={setTab}>
      {syncNote && (
        <p className="notice sync-note" role="status">
          {syncNote}{' '}
          <button className="link-btn" onClick={() => { setTab('settings'); setSyncNote('') }}>Abrir sincronização</button>
        </p>
      )}
      <div key={`${tab}-${version}`} className="view">
        {tab === 'today' && (
          <Today
            onReview={(limit) => setFocus({ kind: 'review', limit })}
            onEpisode={openEpisode}
            onSpeak={(mode, episode) => setFocus({ kind: 'speak', mode, episode })}
            onPlacement={openPlacement}
          />
        )}
        {tab === 'train' && <Train onEpisode={openEpisode} onLab={() => setFocus({ kind: 'lab' })} onTalk={() => setFocus({ kind: 'talk' })} onDiary={(episode) => setFocus({ kind: 'speak', mode: 'full', episode, diary: true })} />}
        {tab === 'progress' && <Progress onPlacement={openPlacement} />}
        {tab === 'settings' && <Settings onDataChanged={() => setVersion((v) => v + 1)} />}
      </div>
    </Shell>
  )
}
