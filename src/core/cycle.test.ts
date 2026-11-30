import { describe, expect, it } from 'vitest'
import { GAPS_H, advanceCycle, cycleDone, dueCycles, hardLines, startCycle } from './cycle'
import type { Episode } from './episodes'

const H = 3600_000
const ep = { dictation: [1, 3, 5], shadow: [2, 4] } as Episode

describe('episode review cycle', () => {
  it('first review is due 6 h after the episode', () => {
    expect(startCycle(0, [1]).due).toBe(6 * H)
  })

  it('walks 6 reviews, then is never due again', () => {
    let c = startCycle(0, [1])
    for (let i = 1; i < GAPS_H.length; i++) {
      c = advanceCycle(c, 1000)
      expect(c.due).toBe(1000 + GAPS_H[i] * H)
      expect(cycleDone(c)).toBe(false)
    }
    c = advanceCycle(c, 1000)
    expect(cycleDone(c)).toBe(true)
    expect(dueCycles({ e01: c }, Date.now() + 1e12)).toEqual([])
  })

  it('lists only due cycles', () => {
    expect(dueCycles({ a: startCycle(0, []), b: startCycle(10 * H, []) }, 7 * H)).toEqual(['a'])
  })

  it('hard lines come from low dictation and shadowing scores, sorted, without repeats', () => {
    expect(hardLines(ep, [1, 0.5, 0.9], [0.4, 1])).toEqual([2, 3])
    expect(hardLines({ dictation: [2], shadow: [2] } as Episode, [0], [0])).toEqual([2])
  })

  it('falls back to the shadowing lines when nothing was missed', () => {
    expect(hardLines(ep, [1, 1, 1], [1, 1])).toEqual([2, 4])
  })
})
