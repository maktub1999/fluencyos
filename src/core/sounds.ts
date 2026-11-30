import sets from '../content/sounds.json'

export interface SoundSet { id: string; title: string; tip: string; pairs: [string, string][] }
export interface SoundRound { pair: [string, string]; said: 0 | 1 }

export const SOUND_SETS = sets as SoundSet[]

/** n rounds cycling through the pairs in random order; each round says one side of the pair at random. */
export function soundRounds(set: SoundSet, n = 10, rand = Math.random): SoundRound[] {
  const order = set.pairs.map((p) => [rand(), p] as const).sort((a, b) => a[0] - b[0]).map(([, p]) => p)
  return Array.from({ length: n }, (_, i) => ({ pair: order[i % order.length], said: (rand() < 0.5 ? 0 : 1) as 0 | 1 }))
}
