import raw from '../content/words.json'
import { buildQueue, newStudyCard, type StudyCard } from './srs'

/** A one-word (or short chunk) flashcard. `ex` is the sentence it was taken from, when there is one. */
export type WordCard = StudyCard & { ex?: string }

/** Lowercase, no punctuation around it: "Going?" → "going", "don't" stays. */
export const wordKey = (w: string) => w.toLowerCase().replace(/[’]/g, "'").replace(/[^a-z' -]/g, '').replace(/^[' -]+|[' -]+$/g, '').replace(/\s+/g, ' ')

/** The dictionary, most useful first. */
export const WORDS: { en: string; pt: string }[] = (raw as string[]).map((s) => {
  const [en, pt] = s.split('|')
  return { en, pt }
})
const BY_KEY = new Map(WORDS.map((w) => [wordKey(w.en), w.pt]))

/** Translation for a word as it appears in a sentence, trying simple English endings (s, es, ed, ing, 's). */
export function lookup(word: string): { en: string; pt: string } | null {
  const k = wordKey(word)
  const tries = [k, k.replace(/'s$/, ''), k.replace(/s$/, ''), k.replace(/es$/, ''), k.replace(/ies$/, 'y'), k.replace(/ed$/, ''), k.replace(/d$/, ''), k.replace(/ing$/, ''), k.replace(/ing$/, 'e'), k.replace(/(.)\1(ed|ing)$/, '$1')]
  for (const t of tries) if (t && BY_KEY.has(t)) return { en: t, pt: BY_KEY.get(t)! }
  return null
}

export const wordId = (en: string) => `w-${wordKey(en)}`

export const newWordCard = (en: string, pt: string, ex?: string, now = new Date()): WordCard => ({
  ...newStudyCard({ id: wordId(en), en: wordKey(en), pt, kind: 'listen', level: '', tags: ['word'] }, now),
  ...(ex ? { ex } : {}),
})

/** First sentence that has the word on its own (not inside another word). */
export function exampleFor(word: string, sentences: string[]): string | undefined {
  const re = new RegExp(`(^|[^a-z'])${wordKey(word).replace(/[-]/g, '\\-')}($|[^a-z'])`, 'i')
  return sentences.find((s) => re.test(s))
}

/** Dates come back as strings after a backup restore. */
export const reviveWord = (c: WordCard): WordCard => ({
  ...c,
  srs: { ...c.srs, due: new Date(c.srs.due), last_review: c.srs.last_review ? new Date(c.srs.last_review) : undefined },
})

/** Today's queue: due words first, then new ones — words you added yourself before the dictionary order. */
export function wordQueue(stored: WordCard[], now: Date, today: string, newPerDay = 15): WordCard[] {
  const have = new Set(stored.map((c) => c.id))
  const fresh = WORDS.filter((w) => !have.has(wordId(w.en))).slice(0, newPerDay).map((w) => newWordCard(w.en, w.pt, undefined, now))
  const introduced = stored.filter((c) => c.introducedOn === today).length
  return buildQueue([...stored, ...fresh], now, newPerDay, introduced) as WordCard[]
}
