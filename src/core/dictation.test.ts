import { describe, expect, it } from 'vitest'
import { compareWords, normalize } from './dictation'

describe('normalize', () => {
  it('expands contractions and reduced forms', () => {
    expect(normalize("I'm gonna call, don't worry!")).toEqual(['i', 'am', 'going', 'to', 'call', 'do', 'not', 'worry'])
  })
  it('handles curly apostrophes, can’t and won’t', () => {
    expect(normalize('I can’t, he won’t')).toEqual(['i', 'can', 'not', 'he', 'will', 'not'])
  })
  it('spells out small numbers', () => {
    expect(normalize('3 kids')).toEqual(['three', 'kids'])
  })
})

describe('compareWords', () => {
  it('scores an exact match as 1', () => {
    expect(compareWords('How are you?', 'how are you').score).toBe(1)
  })
  it('accepts expanded contractions', () => {
    expect(compareWords("I'm gonna call you", 'i am going to call you').score).toBe(1)
  })
  it('accepts numbers typed as digits', () => {
    expect(compareWords('I have three kids.', 'I have 3 kids').score).toBe(1)
  })
  it('marks only the missed word', () => {
    const r = compareWords('We should have left earlier', 'we should left earlier')
    expect(r.tokens.filter((t) => !t.ok).map((t) => t.word)).toEqual(['have'])
    expect(r.score).toBeCloseTo(4 / 5)
  })
  it("treats a noun's contraction and 'is' as the same", () => {
    expect(compareWords("My internet's down today.", 'my internet is down today').score).toBe(1)
    expect(compareWords("The password's on the card.", "the password's on the card").score).toBe(1)
  })
  it('still matches possessives typed the same way', () => {
    expect(compareWords("Carla's suitcase", "carla's suitcase").score).toBe(1)
  })
  it('does not reduce the score for extra typed words', () => {
    expect(compareWords('see you', 'see you later').score).toBe(1)
  })
  it('scores empty input as 0', () => {
    expect(compareWords('see you', '').score).toBe(0)
  })
})
