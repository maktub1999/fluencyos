import { dayKey } from './srs'
import speak from '../content/speak.json'

export interface Prompt { id: string; level: string; q: string; pt: string; chunks: string[] }
export const PROMPTS: Prompt[] = speak.prompts
export const MISSIONS: { title: string; detail: string }[] = speak.missions

const dayNumber = (d: Date) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5)
/** n prompts for the day, rotating through the whole list. */
export const promptsFor = (d: Date, n: number) => Array.from({ length: n }, (_, i) => PROMPTS[(dayNumber(d) * 3 + i) % PROMPTS.length])
/** One mission per week (weeks start Monday). */
export const missionFor = (d: Date) => {
  const index = Math.floor((dayNumber(d) + 3) / 7) // day 0 (1 Jan 1970) was a Thursday
  return { key: weekDays(d)[0], ...MISSIONS[index % MISSIONS.length] }
}

export type DayStatus = 'quick' | 'full'
export interface DayLog { mined: number; speakSec: number; prompts: number; listenSec?: number; xp?: number; status?: DayStatus }
export type Mode = 'full' | 'quick'

/** Daily review limit per mode, so a pile of overdue cards can't eat the whole day. */
export const REVIEW_CAP: Record<Mode, number> = { full: 80, quick: 30 }
export const FULL_SPEAK_SEC = 180

/** A course lesson alone keeps the streak (quick day), like one lesson a day in a course app. */
export function dayStatus(x: { reviews: number; pending: number; episode: boolean; prompts: number; speakSec: number; course?: boolean }): DayStatus | null {
  const srs = (cap: number) => x.pending === 0 || x.reviews >= cap
  if (srs(REVIEW_CAP.full) && x.episode && x.speakSec >= FULL_SPEAK_SEC) return 'full'
  if ((srs(REVIEW_CAP.quick) && x.prompts >= 1) || x.course) return 'quick'
  return null
}

/** The 7 day keys of d's week, Monday first. */
export function weekDays(d: Date): string[] {
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7))
  return Array.from({ length: 7 }, (_, i) => dayKey(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i)))
}

/** Consecutive done days back from today (or yesterday, if today isn't done yet). One missed day per week is frozen. */
export function streak(days: Record<string, DayStatus | undefined>, today: Date): { current: number; frozen: string[] } {
  const first = Object.keys(days).filter((k) => days[k]).sort()[0]
  let current = 0
  const frozen: string[] = []
  if (!first) return { current, frozen }
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  if (!days[dayKey(d)]) d.setDate(d.getDate() - 1)
  const usedWeeks = new Set<string>()
  let pending: string[] = [] // a freeze only counts once a done day lies behind it
  for (let k = dayKey(d); k >= first; d.setDate(d.getDate() - 1), k = dayKey(d)) {
    if (days[k]) {
      current++
      frozen.push(...pending)
      pending = []
      continue
    }
    const week = weekDays(d)[0]
    if (usedWeeks.has(week)) break
    usedWeeks.add(week)
    pending.push(k)
  }
  return { current, frozen }
}

const PHASES = [
  { phase: 'Decodificar', focus: 'Treinar o ouvido: ditado e fala conectada todo dia.' },
  { phase: 'Automatizar', focus: 'Chunks no automático: shadowing e respostas curtas sem travar.' },
  { phase: 'Conversar', focus: 'Fala longa: 4/3/2 e conversas sobre o seu dia a dia.' },
]

/** Position in the 90-day track. Counts done days, not calendar days, so a missed day never pushes you behind. */
export function trackPosition(doneDays: number) {
  const day = Math.min(doneDays + 1, 90)
  return { day, ...PHASES[Math.floor((day - 1) / 30)] }
}
