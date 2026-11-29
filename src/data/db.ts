import Dexie, { type Table } from 'dexie'
import { newStudyCard, type CardSeed, type Rating, type StudyCard } from '../core/srs'
import type { EpisodeResult } from '../core/episodes'
import seeds from '../content/cards.json'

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

// Runs in a rw transaction so concurrent calls (React StrictMode) serialize and seed once.
export const ensureSeeded = () =>
  db.transaction('rw', db.cards, async () => {
    if ((await db.cards.count()) > 0) return
    const now = new Date()
    await db.cards.bulkAdd((seeds as CardSeed[]).map((s) => newStudyCard(s, now)))
  })

export async function getMeta<T>(key: string, fallback: T): Promise<T> {
  return ((await db.meta.get(key))?.value as T) ?? fallback
}
export const setMeta = (key: string, value: unknown) => db.meta.put({ key, value })

export async function getEpisodeResults(): Promise<Record<string, EpisodeResult>> {
  const rows = await db.meta.where('key').startsWith('episode:').toArray()
  return Object.fromEntries(rows.map((r) => [r.key.slice('episode:'.length), r.value as EpisodeResult]))
}
