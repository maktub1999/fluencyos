import { describe, expect, it } from 'vitest'
import { TRACKS, type MapNode } from './theory'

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
