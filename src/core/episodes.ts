import type { CardSeed } from './srs'
import episodes from '../content/episodes.json'
import episodes2 from '../content/episodes2.json'
import patterns from '../content/connected.json'

export interface Line { s: 0 | 1; name: string; en: string; pt: string }
export interface Question { q: string; options: string[]; answer: number }
export interface Episode {
  id: string
  title: string
  level: string
  topic: string
  lines: Line[]
  questions: Question[]
  dictation: number[]
  shadow: number[]
}
export interface EpisodeResult { at: number; comp: number; dict: number; shadow: number | null }
export interface Pattern { id: string; label: string; tip: string; examples: string[] }

export const EPISODES = [...episodes, ...episodes2] as Episode[]
export const PATTERNS = patterns as Pattern[]

/** First unfinished episode in file order; once all are done, the least recently finished. */
export function pickEpisode(eps: Episode[], results: Record<string, EpisodeResult>): Episode {
  return eps.find((e) => !results[e.id]) ?? [...eps].sort((a, b) => results[a.id].at - results[b.id].at)[0]
}

export const minedCard = (ep: Episode, i: number): CardSeed => ({
  id: `m-${ep.id}-${i}`,
  en: ep.lines[i].en,
  pt: ep.lines[i].pt,
  kind: 'listen',
  level: ep.level,
  tags: ['mined', ep.topic],
})
