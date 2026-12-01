import { describe, expect, it } from 'vitest'
import { WORDS, exampleFor, lookup, newWordCard, reviveWord, wordKey, wordQueue } from './words'
import { rate } from './srs'

describe('words', () => {
  it('has a clean dictionary with no repeats', () => {
    expect(WORDS.length).toBeGreaterThan(1000)
    expect(new Set(WORDS.map((w) => wordKey(w.en))).size).toBe(WORDS.length)
    for (const w of WORDS) expect(w.en && w.pt).toBeTruthy()
  })

  it('cleans a word taken from a sentence', () => {
    expect(wordKey('Going?')).toBe('going')
    expect(wordKey('“Don’t,')).toBe("don't")
  })

  it('finds a translation through common endings', () => {
    expect(lookup('Wondering')?.en).toBe('wonder')
    expect(lookup('realized')?.en).toBe('realize')
    expect(lookup('stuck')?.en).toBe('stuck')
    expect(lookup('stopped')?.en).toBe('stop')
    expect(lookup('xyzzy')).toBeNull()
  })

  it('picks an example where the word stands alone', () => {
    expect(exampleFor('though', ['I thought so', 'Nice, though.'])).toBe('Nice, though.')
  })

  it('queues due words, then added ones, then the dictionary, within the daily limit', () => {
    const now = new Date('2026-12-01T12:00:00')
    const mine = newWordCard('serendipity', 'acaso feliz', 'What serendipity!', now)
    const q = wordQueue([mine], now, '2026-12-01', 3)
    expect(q.map((c) => c.en)).toEqual(['serendipity', WORDS[0].en, WORDS[1].en])

    const seen = rate(newWordCard(WORDS[0].en, WORDS[0].pt, undefined, now), 1, now)
    const later = new Date(now.getTime() + 86400000)
    const q2 = wordQueue([seen], later, '2026-12-02', 1)
    expect(q2[0].en).toBe(WORDS[0].en) // due first
    expect(q2).toHaveLength(2) // + one new
  })

  it('revives dates from a restored backup', () => {
    const c = JSON.parse(JSON.stringify(newWordCard('though', 'embora')))
    expect(reviveWord(c).srs.due).toBeInstanceOf(Date)
  })
})
