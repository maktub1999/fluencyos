import data from '../content/placement.json'

export const LEVELS = ['A2', 'B1', 'B2', 'C1'] as const
export type Level = (typeof LEVELS)[number]
const SCALE = ['A1', ...LEVELS]
const PASS = 0.7

export const PLACEMENT = data as {
  lex: { w: string; real: boolean }[]
  listening: Record<Level, string[]>
  read: string[]
  questions: { q: string; pt: string }[]
}
/** Speech rate per listening level ("velocidades crescentes"). */
export const LEVEL_RATE: Record<Level, number> = { A2: 0.9, B1: 1, B2: 1.1, C1: 1.2 }

export interface PlacementResult { at: number; vocab: { score: number; level: string }; listening: string; speaking: { level: string; wpm: number; acc: number } | null }

/** LexTALE-style score: mean of % correct on real words and on pseudowords, so saying "yes" to everything gives 50. */
export function lexScore(items: { real: boolean; yes: boolean }[]): number {
  const pct = (xs: typeof items) => (xs.length ? (xs.filter((x) => x.yes === x.real).length / xs.length) * 100 : 0)
  return Math.round((pct(items.filter((x) => x.real)) + pct(items.filter((x) => !x.real))) / 2)
}
export const lexLevel = (score: number) => (score < 60 ? 'B1' : score < 80 ? 'B2' : 'C1')

/** Next listening block to run, or null when done. Starts at B1, climbs on a pass, goes down only while nothing is passed. */
export function nextBlock(r: Partial<Record<Level, number>>): Level | null {
  const tested = LEVELS.filter((l) => r[l] !== undefined)
  if (!tested.length) return 'B1'
  const passed = tested.filter((l) => r[l]! >= PASS)
  if (passed.length) {
    const up = LEVELS[LEVELS.indexOf(passed[passed.length - 1]) + 1]
    return up && r[up] === undefined ? up : null
  }
  return LEVELS[LEVELS.indexOf(tested[0]) - 1] ?? null
}

export const listeningLevel = (r: Partial<Record<Level, number>>) => [...LEVELS].reverse().find((l) => (r[l] ?? 0) >= PASS) ?? 'A1'

export const wpm = (text: string, sec: number) => (sec > 0 ? Math.round((text.split(/\s+/).filter(Boolean).length / sec) * 60) : 0)

// shortcut: speed + recognition accuracy only (no pause or grammar analysis), upgrade with Gemini in Phase 4.
export function speakingLevel(wpmValue: number, acc: number): string {
  const i = wpmValue < 60 ? 1 : wpmValue < 90 ? 2 : wpmValue < 120 ? 3 : 4
  return SCALE[Math.max(0, acc < 0.6 ? i - 1 : i)]
}
