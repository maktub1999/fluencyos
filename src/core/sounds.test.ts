import { describe, expect, it } from 'vitest'
import { SOUND_SETS, soundRounds } from './sounds'

describe('sound pairs', () => {
  it('every set has a tip and at least 6 distinct pairs', () => {
    expect(SOUND_SETS.length).toBeGreaterThanOrEqual(8)
    expect(new Set(SOUND_SETS.map((s) => s.id)).size).toBe(SOUND_SETS.length)
    for (const s of SOUND_SETS) {
      expect(s.tip, s.id).toBeTruthy()
      expect(s.pairs.length, s.id).toBeGreaterThanOrEqual(6)
      for (const [a, b] of s.pairs) expect(a && b && a !== b, `${s.id}: ${a}/${b}`).toBeTruthy()
    }
  })

  it('makes n rounds that use every pair before repeating', () => {
    const set = SOUND_SETS[0]
    const rounds = soundRounds(set, 10)
    expect(rounds).toHaveLength(10)
    expect(new Set(rounds.slice(0, set.pairs.length).map((r) => r.pair)).size).toBe(set.pairs.length)
    for (const r of rounds) expect([0, 1]).toContain(r.said)
  })
})
