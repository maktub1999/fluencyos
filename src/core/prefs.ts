export type AccentId = 'blue' | 'green' | 'amber' | 'pink' | 'violet'

export type ThemeId = 'dark' | 'light' | 'auto'

export interface Prefs {
  name: string
  accent: AccentId
  theme: ThemeId
  newPerDay: 10 | 20 | 30
  goals: { days: number; mined: number; speakMin: number }
}

export const DEFAULT_PREFS: Prefs = { name: '', accent: 'green', theme: 'light', newPerDay: 20, goals: { days: 5, mined: 30, speakMin: 30 } }

// Preset colors only: each pair keeps contrast on the graphite background; `deep` replaces accent2 as text color in light mode.
export const ACCENTS: Record<AccentId, { label: string; accent: string; accent2: string; deep: string }> = {
  blue: { label: 'Azul', accent: '#7c8cff', accent2: '#b7c0ff', deep: '#4453c9' },
  green: { label: 'Verde', accent: '#58c322', accent2: '#a3e07d', deep: '#3e8f12' },
  amber: { label: 'Âmbar', accent: '#f2b85b', accent2: '#f8d9a3', deep: '#94590b' },
  pink: { label: 'Rosa', accent: '#ff7eb6', accent2: '#ffc2dc', deep: '#b02a6a' },
  violet: { label: 'Violeta', accent: '#a78bfa', accent2: '#d4c6fd', deep: '#6441c9' },
}

export const withDefaults = (p: Partial<Prefs> | null): Prefs => ({ ...DEFAULT_PREFS, ...p, goals: { ...DEFAULT_PREFS.goals, ...p?.goals } })

/** Greeting that follows the hour and what is still left in today's loop. */
export function greet(hour: number, left: string[], total: number, name: string): { title: string; sub: string } {
  const n = name.trim()
  if (!left.length) return { title: `Dia fechado${n ? `, ${n}` : ''}!`, sub: 'Até amanhã. Seu streak está garantido.' }
  const hello = hour < 5 ? 'Madrugada de estudo' : hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite'
  const done = total - left.length
  const sub = done === 0 ? 'Bora começar o dia.' : left.length === 1 ? `Falta só ${left[0]}.` : `${done} de ${total} ${done === 1 ? 'feito' : 'feitos'}. Continue assim.`
  return { title: `${hello}${n ? `, ${n}` : ''}.`, sub }
}
