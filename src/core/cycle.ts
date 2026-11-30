import type { Episode } from './episodes'

/** Hours between episode reviews (after the first pass): 6 h, 1, 2, 3, 7 and 14 days. */
export const GAPS_H = [6, 24, 48, 72, 168, 336]
const H = 3600_000
const NEVER = Number.MAX_SAFE_INTEGER

/** stage = reviews already done; hard = line indexes to drill. */
export interface Cycle { stage: number; due: number; hard: number[] }

export const startCycle = (now: number, hard: number[]): Cycle => ({ stage: 0, due: now + GAPS_H[0] * H, hard })

export const advanceCycle = (c: Cycle, now: number): Cycle => {
  const stage = c.stage + 1
  return { ...c, stage, due: stage < GAPS_H.length ? now + GAPS_H[stage] * H : NEVER }
}

export const cycleDone = (c: Cycle) => c.stage >= GAPS_H.length

/** Lines missed in dictation or shadowing (under 80%); the shadowing lines when nothing was missed. */
export function hardLines(ep: Episode, dict: number[], shadow: number[]): number[] {
  const hard = new Set([...ep.dictation.filter((_, k) => (dict[k] ?? 0) < 0.8), ...ep.shadow.filter((_, k) => (shadow[k] ?? 1) < 0.8)])
  return hard.size ? [...hard].sort((a, b) => a - b) : ep.shadow
}

export const dueCycles = (cycles: Record<string, Cycle>, now: number) =>
  Object.entries(cycles).filter(([, c]) => c.due <= now).map(([id]) => id)
