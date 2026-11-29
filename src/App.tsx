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

type Focus = null | { kind: 'review' } | { kind: 'episode'; id: string } | { kind: 'lab' }

function Soon({ title, phase, text }: { title: string; phase: string; text: string }) {
  return (
    <div className="page">
      <header className="page-head"><h1>{title}</h1></header>
      <section className="panel empty">
        <span className="chip">{phase}</span>
        <p className="muted">{text}</p>
      </section>
    </div>
  )
}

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

  if (focus?.kind === 'review') return <Review onExit={exit} />
  if (focus?.kind === 'episode') return <EpisodeView key={focus.id} id={focus.id} onExit={exit} />
  if (focus?.kind === 'lab') return <Lab onExit={exit} />

  return (
    <Shell tab={tab} onTab={setTab}>
      <div key={`${tab}-${version}`} className="view">
        {tab === 'today' && <Today onStart={() => setFocus({ kind: 'review' })} onEpisode={openEpisode} />}
        {tab === 'train' && <Train onEpisode={openEpisode} onLab={() => setFocus({ kind: 'lab' })} />}
        {tab === 'progress' && <Soon title="Progresso" phase="Fase 3" text="Metas diárias, semanais e mensais, streak e a trilha de 90 dias." />}
        {tab === 'settings' && <Settings onDataChanged={() => setVersion((v) => v + 1)} />}
      </div>
    </Shell>
  )
}
