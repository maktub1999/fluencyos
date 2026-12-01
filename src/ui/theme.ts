import { ACCENTS, type AccentId, type ThemeId } from '../core/prefs'

const lightQuery = matchMedia('(prefers-color-scheme: light)')
let last: { accent: AccentId; theme: ThemeId } = { accent: 'blue', theme: 'dark' }
lightQuery.addEventListener?.('change', () => last.theme === 'auto' && applyLook(last))

/** Repaints the whole app: light/dark tokens from tokens.css plus the accent variables. */
export function applyLook(p: { accent: AccentId; theme: ThemeId }) {
  last = p
  const light = p.theme === 'light' || (p.theme === 'auto' && lightQuery.matches)
  const a = ACCENTS[p.accent] ?? ACCENTS.blue
  const root = document.documentElement
  root.dataset.theme = light ? 'light' : 'dark'
  root.style.setProperty('--accent', a.accent)
  root.style.setProperty('--accent-2', light ? a.deep : a.accent2)
  root.style.setProperty('--accent-deep', a.deep)
  root.style.setProperty('--accent-soft', `${a.accent}${light ? '33' : '24'}`) // ~20% / ~14% alpha
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#ffffff' : '#131f24')
}
