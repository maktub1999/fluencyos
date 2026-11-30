import { describe, expect, it } from 'vitest'
import { explainKey, findExplanation, notesFor, type Explanation } from './explain'
import { EPISODES } from './episodes'
import cards1 from '../content/cards.json'
import cards2 from '../content/cards2.json'
import cards3 from '../content/cards3.json'

const written = Object.values(import.meta.glob<Explanation[]>('../content/explain/*.json', { import: 'default', eager: true })).flat()
const phrases = [...cards1, ...cards2, ...cards3].map((c) => c.en).concat(EPISODES.flatMap((e) => e.lines.map((l) => l.en)))

describe('written explanations', () => {
  it('cover every card and every episode line', () => {
    const have = new Set(written.map((e) => explainKey(e.en)))
    expect(phrases.filter((p) => !have.has(explainKey(p)))).toEqual([])
  })

  it('are complete', () => {
    // Word-note keys use the phrase's own words, or tapping the word would not find them.
    const bad = written.filter((e) => !e.idea?.trim() || !e.alt?.length || !e.ex?.length || Object.keys(e.words ?? {}).some((k) => explainKey(k).split(' ').some((t) => !explainKey(e.en).split(' ').includes(t))))
    expect(bad.map((e) => e.en)).toEqual([])
  })

  it('are found by the phrase, ignoring case and punctuation', async () => {
    const e = written[0]
    expect((await findExplanation(e.en.toUpperCase() + '!'))?.idea).toBe(e.idea)
    expect(await findExplanation('a phrase nobody wrote')).toBeUndefined()
  })
})

describe('notesFor', () => {
  it('finds the notes that contain the tapped word', () => {
    const e = { en: "I'm not holding my breath.", idea: 'x', alt: ['x'], ex: ['x'], words: { 'hold my breath': 'a', not: 'b' } }
    expect(notesFor(e, 'breath.')).toEqual(['hold my breath'])
    expect(notesFor(e, 'Not')).toEqual(['not'])
    expect(notesFor(e, 'I')).toEqual([])
    expect(notesFor({ ...e, words: { gonna: 'c' } }, 'gonna')).toEqual(['gonna'])
  })
})
