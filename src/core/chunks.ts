// Words that usually open a new sense group in speech.
const OPENERS = new Set(['and', 'but', 'because', 'so', 'or', 'when', 'if', 'that', 'which', 'who', 'where', 'before', 'after', 'while', 'until', 'since', 'unless', 'to'])

/** Splits a sentence into short sense groups ("I was gonna / tell you / but I forgot"), each at least 2 words. */
export function senseGroups(text: string): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean)
  if (words.length <= 4) return words.length ? [words.join(' ')] : []
  const groups: string[][] = [[]]
  for (const w of words) {
    const cur = groups[groups.length - 1]
    const open = OPENERS.has(w.toLowerCase().replace(/[^a-z']/g, ''))
    if (open && cur.length >= 2) groups.push([w])
    else cur.push(w)
    if (/[,;:.?!]$/.test(w) && groups[groups.length - 1].length >= 2) groups.push([])
  }
  const out = groups.filter((g) => g.length)
  // A trailing one-word group joins the one before it.
  if (out.length > 1 && out[out.length - 1].length < 2) out[out.length - 2].push(...out.pop()!)
  return out.map((g) => g.join(' '))
}
