import Dexie, { type Table } from 'dexie'
import { withDefaults, type Prefs } from '../core/prefs'
import { buildQueue, dayKey, newStudyCard, type CardSeed, type Rating, type StudyCard } from '../core/srs'
import { EPISODES, pickEpisode, type EpisodeResult } from '../core/episodes'
import { dayStatus, type DayLog, type Mode } from '../core/goals'
import seeds from '../content/cards.json'
import seeds2 from '../content/cards2.json'
import seeds3 from '../content/cards3.json'

export interface ReviewRow { id?: number; cardId: string; rating: Rating; at: number }
export interface MetaRow { key: string; value: unknown }

class FluencyDB extends Dexie {
  cards!: Table<StudyCard, string>
  reviews!: Table<ReviewRow, number>
  meta!: Table<MetaRow, string>
  constructor() {
    super('fluencyos')
    this.version(1).stores({ cards: 'id', reviews: '++id, cardId, at', meta: 'key' })
  }
}

export const db = new FluencyDB()

export const SEEDS = [...seeds, ...seeds2, ...seeds3] as CardSeed[]

// Adds seed cards the deck doesn't have yet (first run, or new content after an update); existing cards keep their progress.
// Runs in a rw transaction so concurrent calls (React StrictMode) serialize.
export const ensureSeeded = () =>
  db.transaction('rw', db.cards, async () => {
    const have = new Set(await db.cards.toCollection().primaryKeys())
    const now = new Date()
    const missing = SEEDS.filter((s) => !have.has(s.id))
    if (missing.length) await db.cards.bulkAdd(missing.map((s) => newStudyCard(s, now)))
  })

export async function getMeta<T>(key: string, fallback: T): Promise<T> {
  return ((await db.meta.get(key))?.value as T) ?? fallback
}
export const setMeta = (key: string, value: unknown) => db.meta.put({ key, value })

export async function getPrefixed<T>(prefix: string): Promise<Record<string, T>> {
  const rows = await db.meta.where('key').startsWith(prefix).toArray()
  return Object.fromEntries(rows.map((r) => [r.key.slice(prefix.length), r.value as T]))
}
export const getPrefs = async () => withDefaults(await getMeta<Partial<Prefs> | null>('prefs', null))
export const setPrefs = (p: Prefs) => setMeta('prefs', p)

export const getEpisodeResults = () => getPrefixed<EpisodeResult>('episode:')
export const getLogs = () => getPrefixed<DayLog>('log:')

const EMPTY_LOG: DayLog = { mined: 0, speakSec: 0, prompts: 0 }

/** Adds to today's activity log in one transaction. */
export const bumpLog = (add: Partial<Record<'mined' | 'speakSec' | 'prompts', number>>, now = new Date()) =>
  db.transaction('rw', db.meta, async () => {
    const key = `log:${dayKey(now)}`
    const log = { ...EMPTY_LOG, ...((await db.meta.get(key))?.value as DayLog | undefined) }
    for (const [k, n] of Object.entries(add)) log[k as keyof typeof add] += n
    await db.meta.put({ key, value: log })
  })

/** Single source of today's state for Today and Progress. Saves the day's status when it improves. */
export async function computeToday(now = new Date()) {
  const today = dayKey(now)
  const mode = await getMeta<Mode>('mode', 'full')
  const prefs = await getPrefs()
  const cards = await db.cards.toArray()
  const queue = buildQueue(cards, now, prefs.newPerDay, cards.filter((c) => c.introducedOn === today).length)
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const reviews = await db.reviews.where('at').aboveOrEqual(startOfDay).count()
  const results = await getEpisodeResults()
  const doneEp = Object.entries(results).find(([, r]) => r.at >= startOfDay)?.[0]
  const log = { ...EMPTY_LOG, ...(await getMeta<DayLog | null>(`log:${today}`, null)) }
  const status = dayStatus({ reviews, pending: queue.length, episode: Boolean(doneEp), prompts: log.prompts, speakSec: log.speakSec })
  const upgraded = status !== null && status !== log.status && log.status !== 'full'
  if (upgraded) await setMeta(`log:${today}`, { ...log, status })
  return {
    mode, prefs, cards, queue, reviews, results, log: { ...log, status: upgraded ? status : log.status },
    episodeDone: Boolean(doneEp),
    // Once an episode is finished today, keep showing it instead of jumping to the next one.
    episode: doneEp ? EPISODES.find((e) => e.id === doneEp)! : pickEpisode(EPISODES, results),
    upgraded,
  }
}
