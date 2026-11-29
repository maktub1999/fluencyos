import { useEffect, useState } from 'react'
import { ensureSeeded, getMeta } from './data/db'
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

type Focus =
  | null
  | { kind: 'review'; limit?: number }
  | { kind: 'episode'; id: string }
  | { kind: 'lab' }
  | { kind: 'speak'; mode: Mode; episode: Episode }
  | { kind: 'placement' }

export default function App() {
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [tab, setTab] = useState<Tab>('today')
  const [focus, setFocus] = useState<Focus>(null)
  const [version, setVersion] = useState(0) // bump to remount screens after data changes

  useEffect(() => {
    Promise.all([ensureSeeded(), getMeta<string>('voice', '').then((v) => setPreferredVoice(v || null))])
      .then(() => setReady(true))
      .catch(() => setError('Não foi possível abrir o banco local. Verifique se o navegador não está em modo privado.'))
  }, [])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [focus, tab])

  if (error) return <p className="notice notice-bad boot">{error}</p>
  if (!ready) return null

  const exit = () => {
    setFocus(null)
    setVersion((v) => v + 1)
  }
  const openEpisode = (id: string) => setFocus({ kind: 'episode', id })

  const openPlacement = () => setFocus({ kind: 'placement' })

  if (focus?.kind === 'review') return <Review onExit={exit} limit={focus.limit} />
  if (focus?.kind === 'episode') return <EpisodeView key={focus.id} id={focus.id} onExit={exit} />
  if (focus?.kind === 'lab') return <Lab onExit={exit} />
  if (focus?.kind === 'speak') return <SpeakOut mode={focus.mode} episode={focus.episode} onExit={exit} />
  if (focus?.kind === 'placement') return <Placement onExit={exit} />

  return (
    <Shell tab={tab} onTab={setTab}>
      <div key={`${tab}-${version}`} className="view">
        {tab === 'today' && (
          <Today
            onReview={(limit) => setFocus({ kind: 'review', limit })}
            onEpisode={openEpisode}
            onSpeak={(mode, episode) => setFocus({ kind: 'speak', mode, episode })}
            onPlacement={openPlacement}
          />
        )}
        {tab === 'train' && <Train onEpisode={openEpisode} onLab={() => setFocus({ kind: 'lab' })} />}
        {tab === 'progress' && <Progress onPlacement={openPlacement} />}
        {tab === 'settings' && <Settings onDataChanged={() => setVersion((v) => v + 1)} />}
      </div>
    </Shell>
  )
}
