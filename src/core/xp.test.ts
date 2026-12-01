import { describe, expect, it } from 'vitest'
import { BADGES, levelFor, newBadges, xpFor, type Stats } from './xp'

const zero: Stats = { reviews: 0, mined: 0, speakMin: 0, episodes: 0, lessons: 0, streak: 0, doneDays: 0 }

describe('xp', () => {
  it('weights speaking and lessons above passive work', () => {
    expect(xpFor(zero)).toBe(0)
    expect(xpFor({ ...zero, courseXp: 70 })).toBe(70)
    expect(xpFor({ ...zero, reviews: 10, mined: 2, speakMin: 4, episodes: 1, lessons: 1, doneDays: 1 })).toBe(20 + 20 + 20 + 30 + 40 + 20)
  })
  it('levels need 100 × level XP each', () => {
    expect(levelFor(0)).toEqual({ level: 1, into: 0, need: 100 })
    expect(levelFor(99)).toEqual({ level: 1, into: 99, need: 100 })
    expect(levelFor(100)).toEqual({ level: 2, into: 0, need: 200 })
    expect(levelFor(350)).toEqual({ level: 3, into: 50, need: 300 })
  })
})

describe('badges', () => {
  it('unlocks only badges not earned before, and keeps earned ones even if the streak breaks', () => {
    const s = { ...zero, doneDays: 1, streak: 7, lessons: 1 }
    expect(newBadges(s, {}).sort()).toEqual(['first-day', 'lesson-1', 'streak-7'])
    expect(newBadges(s, { 'first-day': 1, 'lesson-1': 1, 'streak-7': 1 })).toEqual([])
    expect(newBadges({ ...s, streak: 0 }, { 'streak-7': 1 })).toEqual(['first-day', 'lesson-1'])
  })
  it('has unique ids', () => {
    expect(new Set(BADGES.map((b) => b.id)).size).toBe(BADGES.length)
  })
})
