import { describe, expect, it } from 'vitest'
import { PROMPTS, dayStatus, missionFor, promptsFor, streak, trackPosition, weekDays, type DayStatus } from './goals'

const base = { reviews: 0, pending: 0, episode: false, prompts: 0, speakSec: 0 }

describe('dayStatus', () => {
  it('counts an empty SRS queue as done', () => {
    expect(dayStatus({ ...base, prompts: 1 })).toBe('quick')
  })
  it('needs the review cap when cards are still pending', () => {
    expect(dayStatus({ ...base, reviews: 10, pending: 40, prompts: 1 })).toBeNull()
    expect(dayStatus({ ...base, reviews: 30, pending: 40, prompts: 1 })).toBe('quick')
  })
  it('full needs review, episode and 3 minutes of speaking', () => {
    expect(dayStatus({ ...base, reviews: 80, pending: 5, episode: true, prompts: 3, speakSec: 180 })).toBe('full')
    expect(dayStatus({ ...base, reviews: 50, pending: 5, episode: true, prompts: 3, speakSec: 180 })).toBe('quick')
  })
  it('one course lesson keeps the streak', () => {
    expect(dayStatus({ ...base, pending: 40, course: true })).toBe('quick')
  })
  it('nothing spoken means not done', () => {
    expect(dayStatus({ ...base, episode: true })).toBeNull()
  })
})

describe('weekDays', () => {
  it('runs Monday to Sunday', () => {
    const w = weekDays(new Date(2026, 11, 2)) // Wed 2 Dec 2026
    expect(w[0]).toBe('2026-11-30')
    expect(w[6]).toBe('2026-12-06')
  })
})

describe('streak', () => {
  const days = (keys: string[]): Record<string, DayStatus> => Object.fromEntries(keys.map((k) => [k, 'quick']))
  const wed = new Date(2026, 11, 2, 20)

  it('counts consecutive days including today', () => {
    expect(streak(days(['2026-11-30', '2026-12-01', '2026-12-02']), wed).current).toBe(3)
  })
  it('keeps yesterday’s streak when today is not done yet', () => {
    expect(streak(days(['2026-11-30', '2026-12-01']), wed).current).toBe(2)
  })
  it('freezes one missed day per week', () => {
    const r = streak(days(['2026-11-29', '2026-11-30', '2026-12-02']), wed)
    expect(r.current).toBe(3)
    expect(r.frozen).toEqual(['2026-12-01'])
  })
  it('a second miss in the same week breaks it, and an unused freeze is not shown', () => {
    const r = streak(days(['2026-11-30', '2026-12-03']), new Date(2026, 11, 3))
    expect(r).toEqual({ current: 1, frozen: [] })
  })
  it('is zero with no history and never freezes before the first day', () => {
    expect(streak({}, wed)).toEqual({ current: 0, frozen: [] })
    expect(streak(days(['2026-12-01']), wed).frozen).toEqual([])
  })
})

describe('prompts and missions', () => {
  it('gives different prompts on consecutive days and one mission for the whole week', () => {
    const a = promptsFor(new Date(2026, 11, 1), 3).map((p) => p.id)
    const b = promptsFor(new Date(2026, 11, 2), 3).map((p) => p.id)
    expect(new Set(a).size).toBe(3)
    expect(a).not.toEqual(b)
    expect(missionFor(new Date(2026, 10, 30)).title).toBe(missionFor(new Date(2026, 11, 6)).title)
    expect(missionFor(new Date(2026, 11, 6)).title).not.toBe(missionFor(new Date(2026, 11, 7)).title)
  })
  it('has 40 prompts with 3 chunks each', () => {
    expect(PROMPTS).toHaveLength(40)
    for (const p of PROMPTS) expect(p.chunks).toHaveLength(3)
  })
})

describe('trackPosition', () => {
  it('moves through the three phases and stops at 90', () => {
    expect(trackPosition(0)).toMatchObject({ day: 1, phase: 'Decodificar' })
    expect(trackPosition(30)).toMatchObject({ day: 31, phase: 'Automatizar' })
    expect(trackPosition(200)).toMatchObject({ day: 90, phase: 'Conversar' })
  })
})
