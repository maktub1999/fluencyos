import { describe, expect, it } from 'vitest'
import { senseGroups } from './chunks'

describe('senseGroups', () => {
  it('keeps short sentences whole', () => {
    expect(senseGroups('See you later!')).toEqual(['See you later!'])
    expect(senseGroups('  ')).toEqual([])
  })

  it('splits at punctuation and before linking words', () => {
    expect(senseGroups("I was gonna tell you, but I forgot because I was busy.")).toEqual(['I was gonna tell you,', 'but I forgot', 'because I was busy.'])
  })

  it('never leaves a one-word group', () => {
    for (const g of senseGroups('Yeah, I usually work from home, but my internet is down today, so.')) expect(g.split(' ').length).toBeGreaterThanOrEqual(2)
  })

  it('keeps every word in order', () => {
    const s = 'Do you know when it is going to be fixed, or should we wait until tomorrow?'
    expect(senseGroups(s).join(' ')).toBe(s)
  })
})
