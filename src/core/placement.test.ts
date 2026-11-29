import { describe, expect, it } from 'vitest'
import { LEVELS, PLACEMENT, lexLevel, lexScore, listeningLevel, nextBlock, speakingLevel, wpm } from './placement'

describe('lexScore', () => {
  it('is 100 when every answer is right', () => {
    expect(lexScore([{ real: true, yes: true }, { real: false, yes: false }])).toBe(100)
  })
  it('is 50 when the user says yes to everything', () => {
    expect(lexScore([{ real: true, yes: true }, { real: false, yes: true }])).toBe(50)
  })
  it('maps to levels', () => {
    expect([lexLevel(55), lexLevel(70), lexLevel(90)]).toEqual(['B1', 'B2', 'C1'])
  })
})

describe('adaptive listening', () => {
  it('starts at B1, climbs on a pass and stops at the first fail', () => {
    expect(nextBlock({})).toBe('B1')
    expect(nextBlock({ B1: 0.8 })).toBe('B2')
    expect(nextBlock({ B1: 0.8, B2: 0.5 })).toBeNull()
    expect(listeningLevel({ B1: 0.8, B2: 0.5 })).toBe('B1')
  })
  it('goes down when nothing was passed', () => {
    expect(nextBlock({ B1: 0.3 })).toBe('A2')
    expect(nextBlock({ A2: 0.2, B1: 0.3 })).toBeNull()
    expect(listeningLevel({ A2: 0.2, B1: 0.3 })).toBe('A1')
  })
  it('stops after passing the top level', () => {
    expect(nextBlock({ B1: 1, B2: 1, C1: 0.9 })).toBeNull()
    expect(listeningLevel({ B1: 1, B2: 1, C1: 0.9 })).toBe('C1')
  })
})

describe('speaking', () => {
  it('words per minute', () => {
    expect(wpm('one two three four', 6)).toBe(40)
  })
  it('maps speed, dropping one level for low accuracy', () => {
    expect(speakingLevel(100, 0.9)).toBe('B2')
    expect(speakingLevel(100, 0.4)).toBe('B1')
    expect(speakingLevel(30, 0.4)).toBe('A1')
  })
})

describe('placement content', () => {
  it('has 40 lexical items with real words and pseudowords, and 3 items per level', () => {
    expect(PLACEMENT.lex).toHaveLength(40)
    expect(PLACEMENT.lex.filter((x) => !x.real).length).toBeGreaterThanOrEqual(13)
    for (const l of LEVELS) expect(PLACEMENT.listening[l]).toHaveLength(3)
    expect(PLACEMENT.read).toHaveLength(3)
    expect(PLACEMENT.questions).toHaveLength(3)
  })
})
