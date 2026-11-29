import { createEmptyCard, fsrs, generatorParameters, type Card, type Grade } from 'ts-fsrs'

export type Rating = 1 | 2 | 3 | 4 // Errei, Difícil, Bom, Fácil

export interface StudyCard {
  id: string
  en: string
  pt: string
  kind: 'listen' | 'produce'
  level: string
  tags: string[]
  srs: Card
  introducedOn?: string // local YYYY-MM-DD of first review, for the daily new-card cap
}

export type CardSeed = Omit<StudyCard, 'srs' | 'introducedOn'>

const scheduler = fsrs(generatorParameters({ enable_fuzz: true, request_retention: 0.9 }))

export const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export const newStudyCard = (seed: CardSeed, now = new Date()): StudyCard => ({ ...seed, srs: createEmptyCard(now) })

const isNew = (c: StudyCard) => c.srs.reps === 0

export function rate(card: StudyCard, rating: Rating, now: Date): StudyCard {
  const { card: srs } = scheduler.next(card.srs, now, rating as Grade)
  return { ...card, srs, introducedOn: card.introducedOn ?? dayKey(now) }
}

/** Preview of the next interval per rating, for the button labels. */
export function previewIntervals(card: StudyCard, now: Date): Record<Rating, Date> {
  const out = {} as Record<Rating, Date>
  for (const r of [1, 2, 3, 4] as Rating[]) out[r] = scheduler.next(card.srs, now, r as Grade).card.due
  return out
}

export function buildQueue(cards: StudyCard[], now: Date, newPerDay = 20, introducedToday = 0): StudyCard[] {
  const due = cards
    .filter((c) => !isNew(c) && c.srs.due.getTime() <= now.getTime())
    .sort((a, b) => a.srs.due.getTime() - b.srs.due.getTime())
  const fresh = cards.filter(isNew).slice(0, Math.max(0, newPerDay - introducedToday))
  return [...due, ...fresh]
}

export function nextDue(cards: StudyCard[]): Date | null {
  let min: Date | null = null
  for (const c of cards) if (!isNew(c) && (!min || c.srs.due < min)) min = c.srs.due
  return min
}
