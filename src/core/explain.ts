import { normalize } from './dictation'

/** A written explanation of one phrase. The natural translation is the card's own pt. */
export interface Explanation {
  en: string
  lit?: string // literal translation, when it differs from the natural one
  idea: string // the concept / rule behind it, in Portuguese
  fast?: string // how it sounds in fast speech
  alt: string[] // other ways to say it
  ex: string[] // real-life examples, in English
  err?: string // the typical mistake of a Portuguese speaker
  words?: Record<string, string> // notes on the words that matter
}

export const explainKey = (en: string) => normalize(en).join(' ')

// One chunk per file, loaded on the first tap so the app starts fast.
const files = import.meta.glob<Explanation[]>('../content/explain/*.json', { import: 'default' })
let all: Promise<Map<string, Explanation>> | null = null

export function findExplanation(en: string): Promise<Explanation | undefined> {
  all ??= Promise.all(Object.values(files).map((f) => f())).then((lists) => new Map(lists.flat().map((e) => [explainKey(e.en), e])))
  return all.then((m) => m.get(explainKey(en)))
}

/** Notes whose key contains the tapped word ("breath" finds "hold my breath"). */
export const notesFor = (e: Explanation, word: string) => {
  const w = explainKey(word)
  // A tap on "gonna" or "I'm" is several tokens once expanded ("going to", "i am").
  return w ? Object.keys(e.words ?? {}).filter((k) => w.split(' ').every((t) => explainKey(k).split(' ').includes(t))) : []
}

export const gemExplainPrompt = (en: string) =>
  `Explain this English phrase to me, a Brazilian learner. Explanations in Portuguese, examples in English.
Phrase: "${en}"
Give me: the natural and the literal translation; the concept or rule behind it; how it sounds in fast speech (reductions, linking); 2-3 other ways to say it; 2 real-life examples; the typical mistake Portuguese speakers make with it; short notes on the words that matter.`
