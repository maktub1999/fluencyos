import Dexie, { type Table } from 'dexie'
import { withDefaults, type Prefs } from '../core/prefs'
import { buildQueue, dayKey, newStudyCard, type CardSeed, type Rating, type StudyCard } from '../core/srs'
import { EPISODES, pickEpisode, type EpisodeResult } from '../core/episodes'
import { dayStatus, type DayLog, type Mode } from '../core/goals'
import { hash, lessonId, type Lesson } from '../core/lesson'
import { normalize } from '../core/dictation'
import { newWordCard, reviveWord, type WordCard } from '../core/words'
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
export const bumpLog = (add: Partial<Record<'mined' | 'speakSec' | 'prompts' | 'listenSec' | 'xp', number>>, now = new Date()) =>
  db.transaction('rw', db.meta, async () => {
    const key = `log:${dayKey(now)}`
    const log = { ...EMPTY_LOG, ...((await db.meta.get(key))?.value as DayLog | undefined) }
    for (const [k, n] of Object.entries(add)) log[k as keyof typeof add] = (log[k as keyof typeof add] ?? 0) + n
    await db.meta.put({ key, value: log })
  })

export interface LessonRecord extends Omit<Lesson, 'phrases'> { id: string; at: number; added: number }
export const getLessons = () => getMeta<LessonRecord[]>('lessons', [])

/** Applies a pasted Gemini lesson: speaking time, new review cards, history. The same lesson counts once. */
export const importLesson = (l: Lesson, now = new Date()) =>
  db.transaction('rw', db.cards, db.meta, async () => {
    const id = lessonId(l)
    const lessons = await getLessons()
    if (lessons.some((x) => x.id === id)) return { added: 0, duplicate: true }
    const level = l.levels.speaking ?? l.levels.writing ?? 'B1'
    const added =
      (await addPhrases(l.phrases, [l.type], now, level)) +
      (await addPhrases(l.mistakes.map((m) => ({ en: m.right, pt: `Corrija: "${m.wrong}"` })), ['erro'], now, level))
    await bumpLog({ speakSec: l.speakingMinutes * 60, prompts: l.speakingMinutes > 0 ? 1 : 0 }, now)
    const { phrases: _, ...rest } = l
    await setMeta('lessons', [...lessons, { ...rest, id, at: now.getTime(), added }])
    return { added, duplicate: false }
  })

/** Adds Gemini phrases as 'produce' cards, skipping any English already in the deck (ignoring case and punctuation). Returns how many were added. */
export const addPhrases = (phrases: { en: string; pt: string }[], tags: string[], now = new Date(), level = 'B1') =>
  db.transaction('rw', db.cards, db.meta, async () => {
    const key = (en: string) => normalize(en).join(' ')
    const have = new Set((await db.cards.toArray()).map((c) => key(c.en)))
    const fresh = phrases.filter((p) => key(p.en) && !have.has(key(p.en)) && have.add(key(p.en))) // add() also dedupes within the batch
    await db.cards.bulkAdd(fresh.map((p) => newStudyCard({ id: `g-${hash(key(p.en))}`, en: p.en, pt: p.pt, kind: 'produce', level, tags: ['gemini', ...tags] }, now)))
    if (fresh.length) await bumpLog({ mined: fresh.length }, now)
    return fresh.length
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
  const status = dayStatus({ reviews, pending: queue.length, episode: Boolean(doneEp), prompts: log.prompts, speakSec: log.speakSec, course: (log.xp ?? 0) > 0 })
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

// Word flashcards live in meta as `word:<key>` so the phrase deck, its queue and its stats stay as they are.
export const getWordCards = async () => Object.values(await getPrefixed<WordCard>('word:')).map(reviveWord)
export const saveWordCard = (c: WordCard) => setMeta(`word:${c.en}`, c)

/** Adds a word from a sentence. A dictionary word not seen yet just jumps the line. Returns false if you already have it. */
export async function addWordCard(en: string, pt: string, ex?: string) {
  const c = newWordCard(en, pt, ex)
  if (await db.meta.get(`word:${c.en}`)) return false
  await saveWordCard({ ...c, tags: ['word', 'mined'] })
  return true
}

/** Lessons finished per course unit (0-5). */
export const getCourseDone = () => getPrefixed<number>('course:')
export const getXp = () => getMeta<number>('xp', 0)

/** Saves a finished lesson: moves the unit forward (replaying an old lesson doesn't), adds XP, and on a unit's first lesson its words join the word deck. */
export async function finishLesson(unitId: string, lesson: number, xp: number, words: { en: string; pt: string }[], now = new Date()) {
  const done = await getMeta<number>(`course:${unitId}`, 0)
  if (lesson === done) await setMeta(`course:${unitId}`, done + 1)
  await setMeta('xp', (await getXp()) + xp)
  await bumpLog({ xp }, now)
  await computeToday(now) // saves today's status, so the streak counts right away
  if (lesson === 0 && done === 0) for (const w of words) await addWordCard(w.en, w.pt)
}

/** Passing a section's test marks all its units done. */
export const skipUnits = (ids: string[], steps: number) => db.meta.bulkPut(ids.map((id) => ({ key: `course:${id}`, value: steps })))
