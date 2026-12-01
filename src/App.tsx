import { Suspense, lazy, useEffect, useState } from 'react'
import { ensureSeeded, getMeta, getPrefs, setMeta, setPrefs } from './data/db'
import { applyLook } from './ui/theme'
import { setPreferredVoice } from './speech/tts'
import { Shell, type Tab } from './ui/Shell'
import { Today } from './features/Today'
import { Settings } from './features/Settings'
import { Train } from './features/Train'
import { Progress } from './features/Progress'
import type { Mode } from './core/goals'
import type { Episode } from './core/episodes'
import type { CourseStart } from './features/Course'

// Full-screen activities load on first open, so the home screen starts faster. The service worker precaches them for offline.
const Review = lazy(() => import('./features/Review').then((m) => ({ default: m.Review })))
const EpisodeView = lazy(() => import('./features/Episode').then((m) => ({ default: m.EpisodeView })))
const Lab = lazy(() => import('./features/Lab').then((m) => ({ default: m.Lab })))
const SpeakOut = lazy(() => import('./features/SpeakOut').then((m) => ({ default: m.SpeakOut })))
const Placement = lazy(() => import('./features/Placement').then((m) => ({ default: m.Placement })))
const Course = lazy(() => import('./features/Course').then((m) => ({ default: m.Course })))
const CourseLesson = lazy(() => import('./features/CourseLesson').then((m) => ({ default: m.CourseLesson })))
const Sounds = lazy(() => import('./features/Sounds').then((m) => ({ default: m.Sounds })))
const WordSession = lazy(() => import('./features/Words').then((m) => ({ default: m.WordSession })))
const Words = lazy(() => import('./features/Words').then((m) => ({ default: m.Words })))
const FreeTalk = lazy(() => import('./features/FreeTalk').then((m) => ({ default: m.FreeTalk })))
import { gistToken, pushGist, remoteNewer } from './data/gist'

type Focus =
  | null
  | { kind: 'review'; limit?: number }
  | { kind: 'episode'; id: string; review?: boolean; custom?: Episode }
  | { kind: 'sounds' }
  | { kind: 'lab' }
  | { kind: 'speak'; mode: Mode; episode: Episode; diary?: boolean }
  | { kind: 'placement' }
  | { kind: 'talk' }
  | { kind: 'words' }
  | { kind: 'course'; start: CourseStart }

export default function App() {
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [tab, setTab] = useState<Tab>('today')
  const [focus, setFocus] = useState<Focus>(null)
  const [version, setVersion] = useState(0) // bump to remount screens after data changes
  const [syncNote, setSyncNote] = useState('')

  useEffect(() => {
    Promise.all([ensureSeeded(), getMeta<string>('voice', '').then((v) => setPreferredVoice(v || null)), getPrefs().then(async (p) => {
      if (!(await getMeta('look-v2', false))) {
        p = { ...p, theme: 'light', accent: 'green' }
        await Promise.all([setPrefs(p), setMeta('look-v2', true)])
      }
      applyLook(p)
    })])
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

  if (focus)
    return (
      <Suspense fallback={null}>
        {focus.kind === 'review' && <Review onExit={exit} limit={focus.limit} />}
        {focus.kind === 'episode' && <EpisodeView key={focus.id} id={focus.id} review={focus.review} custom={focus.custom} onExit={exit} />}
        {focus.kind === 'lab' && <Lab onExit={exit} />}
        {focus.kind === 'speak' && <SpeakOut mode={focus.mode} episode={focus.episode} onExit={exit} startTab={focus.diary ? 'diary' : 'prompts'} />}
        {focus.kind === 'placement' && <Placement onExit={exit} />}
        {focus.kind === 'talk' && <FreeTalk onExit={exit} />}
        {focus.kind === 'sounds' && <Sounds onExit={exit} />}
        {focus.kind === 'words' && <WordSession onExit={exit} />}
        {focus.kind === 'course' && <CourseLesson start={focus.start} onExit={exit} />}
      </Suspense>
    )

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
            onEpisodeReview={(id) => setFocus({ kind: 'episode', id, review: true })}
            onSpeak={(mode, episode) => setFocus({ kind: 'speak', mode, episode })}
            onPlacement={openPlacement}
          />
        )}
        {tab === 'train' && <Train onEpisode={openEpisode} onLab={() => setFocus({ kind: 'lab' })} onTalk={() => setFocus({ kind: 'talk' })} onSounds={() => setFocus({ kind: 'sounds' })} onText={(ep) => setFocus({ kind: 'episode', id: ep.id, custom: ep })} onDiary={(episode) => setFocus({ kind: 'speak', mode: 'full', episode, diary: true })} />}
        {tab === 'words' && <Suspense fallback={null}><Words onStart={() => setFocus({ kind: 'words' })} /></Suspense>}
        {tab === 'theory' && <Suspense fallback={null}><Course onStart={(start) => setFocus({ kind: 'course', start })} /></Suspense>}
        {tab === 'progress' && <Progress onPlacement={openPlacement} />}
        {tab === 'settings' && <Settings onDataChanged={() => setVersion((v) => v + 1)} />}
      </div>
    </Shell>
  )
}
