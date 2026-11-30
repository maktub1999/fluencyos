import { describe, expect, it } from 'vitest'
import { TRACKS, quizFrom, type MapNode } from './theory'

describe('quizFrom', () => {
  const map: MapNode = { en: 'up', pt: 'p', kids: [{ en: 'a', pt: 'A', kids: [{ en: 'a1', pt: 'A1' }, { en: 'a2', pt: 'A2' }] }, { en: 'b', pt: 'B' }, { en: 'c', pt: 'C' }] }

  it('asks about leaves only, with the right answer among 3 distinct options', () => {
    const qs = quizFrom(map, 4)
    expect(qs).toHaveLength(4)
    for (const q of qs) {
      expect(['A1', 'A2', 'B', 'C']).toContain(q.q)
      expect(new Set(q.options).size).toBe(3)
      expect(q.options[q.answer].toUpperCase()).toBe(q.q)
    }
  })

  it('gives no quiz when the map has fewer than 3 leaves', () => {
    expect(quizFrom({ en: 'x', pt: 'x', kids: [{ en: 'y', pt: 'y' }, { en: 'z', pt: 'z' }] })).toEqual([])
  })

  it('works for every lesson', () => {
    for (const l of TRACKS.flatMap((t) => t.lessons)) expect(quizFrom(l.map).length, l.id).toBeGreaterThanOrEqual(3)
  })
})

const nodes = (n: MapNode): MapNode[] => [n, ...(n.kids ?? []).flatMap(nodes)]

describe('theory content', () => {
  const lessons = TRACKS.flatMap((t) => t.lessons)

  it('has five tracks and about forty lessons with unique ids', () => {
    expect(TRACKS.map((t) => t.id)).toEqual(['fala', 'tempos', 'phrasal', 'chunks', 'palavras'])
    expect(lessons.length).toBeGreaterThanOrEqual(38)
    expect(new Set(lessons.map((l) => l.id)).size).toBe(lessons.length)
  })

  it('every lesson is complete', () => {
    for (const l of lessons) {
      expect(l.title && l.rule, l.id).toBeTruthy()
      expect(l.ex.length, l.id).toBeGreaterThanOrEqual(3)
      for (const x of l.ex) expect(x.en && x.pt, l.id).toBeTruthy()
      expect(l.map.kids?.length ?? 0, l.id).toBeGreaterThanOrEqual(2)
      for (const n of nodes(l.map)) expect(n.en && n.pt, `${l.id}: ${n.en}`).toBeTruthy()
    }
  })
})
