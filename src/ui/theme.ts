import { ACCENTS, type AccentId } from '../core/prefs'

/** Repaints the whole app by swapping the accent variables from tokens.css. */
export function applyAccent(id: AccentId) {
  const a = ACCENTS[id] ?? ACCENTS.blue
  const s = document.documentElement.style
  s.setProperty('--accent', a.accent)
  s.setProperty('--accent-2', a.accent2)
  s.setProperty('--accent-soft', `${a.accent}24`) // ~14% alpha, same as the default
}
