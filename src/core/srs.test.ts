import { describe, expect, it } from 'vitest'
import { buildQueue, newStudyCard, nextDue, rate, type StudyCard } from './srs'

const now = new Date('2026-12-01T12:00:00Z')
const mk = (id: string, due?: Date): StudyCard => {
  const c = newStudyCard({ id, en: 'x', pt: 'y', kind: 'listen', level: 'B1', tags: [] }, now)
  if (due) c.srs = { ...c.srs, due, reps: 1, state: 2 } // already-reviewed card
  return c
}

describe('rate', () => {
  it('schedules a new card in the future after Good', () => {
    expect(rate(mk('a'), 3, now).srs.due.getTime()).toBeGreaterThan(now.getTime())
  })
  it('Again comes back sooner than Easy', () => {
    expect(rate(mk('a'), 1, now).srs.due.getTime()).toBeLessThan(rate(mk('a'), 4, now).srs.due.getTime())
  })
  it('stamps introducedOn the first time a new card is rated', () => {
    expect(rate(mk('a'), 3, now).introducedOn).toBe('2026-12-01')
  })
})

describe('buildQueue', () => {
  const news = Array.from({ length: 50 }, (_, i) => mk('n' + i))
  it('caps new cards at 20 per day', () => {
    expect(buildQueue(news, now)).toHaveLength(20)
  })
  it('subtracts cards already introduced today', () => {
    expect(buildQueue(news, now, 20, 15)).toHaveLength(5)
  })
  it('puts due cards first, most overdue first, and skips future cards', () => {
    const late = mk('late', new Date('2026-11-20T00:00:00Z'))
    const lateish = mk('lateish', new Date('2026-11-30T00:00:00Z'))
    const future = mk('future', new Date('2026-12-05T00:00:00Z'))
    const q = buildQueue([mk('n'), future, lateish, late], now)
    expect(q.map((c) => c.id)).toEqual(['late', 'lateish', 'n'])
  })
})

describe('nextDue', () => {
  it('is null for an empty deck', () => {
    expect(nextDue([])).toBeNull()
  })
  it('returns the earliest due date', () => {
    const d = new Date('2026-12-03T00:00:00Z')
    expect(nextDue([mk('a', new Date('2026-12-09T00:00:00Z')), mk('b', d)])).toEqual(d)
  })
})
