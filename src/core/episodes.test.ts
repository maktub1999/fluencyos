import { describe, expect, it } from 'vitest'
import { EPISODES, PATTERNS, minedCard, pickEpisode, textToEpisode, type EpisodeResult } from './episodes'

const done = (at: number): EpisodeResult => ({ at, comp: 1, dict: 1, shadow: null })

describe('pickEpisode', () => {
  it('starts with the first episode', () => {
    expect(pickEpisode(EPISODES, {}).id).toBe(EPISODES[0].id)
  })
  it('moves to the next unfinished episode', () => {
    expect(pickEpisode(EPISODES, { [EPISODES[0].id]: done(1) }).id).toBe(EPISODES[1].id)
  })
  it('revisits the least recent episode when all are done', () => {
    const all = Object.fromEntries(EPISODES.map((e, i) => [e.id, done(100 - i)]))
    expect(pickEpisode(EPISODES, all).id).toBe(EPISODES[EPISODES.length - 1].id)
  })
})

describe('minedCard', () => {
  it('builds a stable listen card from a line', () => {
    const ep = EPISODES[0]
    const c = minedCard(ep, 2)
    expect(c).toMatchObject({ id: `m-${ep.id}-2`, en: ep.lines[2].en, pt: ep.lines[2].pt, kind: 'listen', level: ep.level })
    expect(c.tags).toContain('mined')
  })
})

describe('content', () => {
  it('has 16 well-formed episodes', () => {
    expect(EPISODES).toHaveLength(16)
    expect(new Set(EPISODES.map((e) => e.id)).size).toBe(16)
    for (const e of EPISODES) {
      expect(e.questions).toHaveLength(3)
      for (const q of e.questions) expect(q.answer).toBeLessThan(q.options.length)
      for (const i of [...e.dictation, ...e.shadow]) expect(e.lines[i]).toBeDefined()
      expect(e.dictation).toHaveLength(4)
      expect(e.shadow).toHaveLength(3)
    }
  })
  it('has 20 connected-speech patterns with 3 examples each', () => {
    expect(PATTERNS).toHaveLength(20)
    for (const p of PATTERNS) expect(p.examples).toHaveLength(3)
  })
})

describe('textToEpisode', () => {
  it('splits sentences and picks dictation and shadowing lines among the longer ones', () => {
    const ep = textToEpisode('my-1', '', 'Hi. I went to the store yesterday. It was closed, so I came back home! Why? Nobody told me about the holiday.')
    expect(ep.lines.map((l) => l.en)).toEqual(['Hi.', 'I went to the store yesterday.', 'It was closed, so I came back home!', 'Why?', 'Nobody told me about the holiday.'])
    expect(ep.title).toBe('Hi.')
    expect(ep.questions).toEqual([])
    expect(ep.dictation).toEqual([1, 2, 4])
    expect(ep.shadow).toEqual([1, 2, 4])
  })

  it('caps long texts at 40 lines and spreads 5 dictation lines', () => {
    const ep = textToEpisode('my-2', 'Long', Array.from({ length: 60 }, (_, i) => `This is sentence number ${i}.`).join(' '))
    expect(ep.lines).toHaveLength(40)
    expect(ep.dictation).toEqual([0, 8, 16, 24, 32])
    expect(ep.shadow).toHaveLength(3)
  })
})
