import { compareWords, normalize } from './dictation'

/** A course sentence. `alt` lists other answers that also count (LibreLingo's "alternative versions"). */
export interface Phrase { en: string; pt: string; alt?: string[] }
export interface Unit {
  id: string
  title: string
  goal: string
  tip: { rule: string; err?: string; ref?: string } // ref: a Teoria lesson id with the full mind map
  words: string[] // "en|pt"
  phrases: Phrase[]
}
export interface Section { id: string; title: string; about: string; units: Unit[] }

export type Exercise =
  | { type: 'choose'; phrase: Phrase; options: string[]; answer: number } // hear and read English, pick the meaning
  | { type: 'build'; phrase: Phrase; bank: string[]; listen: boolean } // Portuguese (or audio only) → tap the English words
  | { type: 'type'; phrase: Phrase } // audio only → type it
  | { type: 'gap'; phrase: Phrase; before: string; after: string; options: string[]; answer: number }
  | { type: 'pairs'; pairs: { en: string; pt: string }[] }
  | { type: 'speak'; phrase: Phrase }

export const LESSONS = 4 // per unit; lesson index 4 is the unit review
export const STEPS = LESSONS + 1

type Rand = () => number
const shuffle = <T,>(xs: T[], rand: Rand) => xs.map((x) => [rand(), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x)
const pick = <T,>(xs: T[], rand: Rand) => xs[Math.floor(rand() * xs.length)]
const key = (s: string) => normalize(s).join(' ')

export const unitWords = (u: Unit) => u.words.map((w) => { const [en, pt] = w.split('|'); return { en, pt } })

/** Same sentence, ignoring case, punctuation and contractions; any alternative version counts. */
export const accepts = (p: Phrase, given: string) => [p.en, ...(p.alt ?? [])].some((a) => key(a) === key(given))

/** Best word-match score against the phrase or its alternatives (for spoken answers). */
export const spokenScore = (p: Phrase, said: string) => Math.max(...[p.en, ...(p.alt ?? [])].map((a) => compareWords(a, said).score))

const clean = (t: string) => t.replace(/^[^\w']+|[^\w']+$/g, '')
const tiles = (en: string) => en.split(/\s+/).map(clean).filter(Boolean)

function choose(p: Phrase, pool: Phrase[], rand: Rand): Exercise {
  const others = shuffle(pool.filter((x) => x.pt !== p.pt), rand).slice(0, 2).map((x) => x.pt)
  const options = shuffle([p.pt, ...others], rand)
  return { type: 'choose', phrase: p, options, answer: options.indexOf(p.pt) }
}

function build(p: Phrase, pool: Phrase[], rand: Rand, listen: boolean): Exercise {
  const own = tiles(p.en)
  const lower = new Set(own.map((w) => w.toLowerCase()))
  const extra = shuffle([...new Set(pool.flatMap((x) => tiles(x.en)))].filter((w) => !lower.has(w.toLowerCase())), rand).slice(0, 3)
  return { type: 'build', phrase: p, bank: shuffle([...own, ...extra], rand), listen }
}

function gap(p: Phrase, pool: Phrase[], words: string[], rand: Rand): Exercise {
  const toks = p.en.split(/\s+/)
  const cores = toks.map(clean)
  const unitSet = new Set(words.map((w) => w.toLowerCase()))
  // Blank a unit word when the sentence has one, else its longest word.
  let i = cores.findIndex((c) => unitSet.has(c.toLowerCase()))
  if (i < 0) i = cores.reduce((best, c, j) => (c.length > cores[best].length ? j : best), 0)
  const word = cores[i]
  const at = toks[i].indexOf(word)
  const before = toks.slice(0, i).join(' ') + (i > 0 ? ' ' : '') + toks[i].slice(0, at)
  const after = toks[i].slice(at + word.length) + (i < toks.length - 1 ? ' ' + toks.slice(i + 1).join(' ') : '')
  const others = shuffle([...new Set(pool.flatMap((x) => tiles(x.en)))].filter((w) => w.toLowerCase() !== word.toLowerCase() && w.length > 1), rand).slice(0, 2)
  const options = shuffle([word, ...others], rand)
  return { type: 'gap', phrase: p, before, after, options, answer: options.indexOf(word) }
}

const MAKERS: Record<string, (p: Phrase, pool: Phrase[], words: string[], rand: Rand) => Exercise> = {
  choose: (p, pool, _w, r) => choose(p, pool, r),
  build: (p, pool, _w, r) => build(p, pool, r, false),
  listen: (p, pool, _w, r) => build(p, pool, r, true),
  type: (p) => ({ type: 'type', phrase: p }),
  gap: (p, pool, w, r) => gap(p, pool, w, r),
  speak: (p) => ({ type: 'speak', phrase: p }),
}

// Recognition first, then production; listening and speaking grow lesson by lesson.
const PLAN: string[][] = [
  ['choose', 'build', 'gap'],
  ['build', 'listen', 'gap'],
  ['listen', 'type', 'speak'],
  ['build', 'type', 'speak'],
]
const MIXED = ['build', 'listen', 'type', 'gap', 'speak']

/** About 10 exercises for lesson n (0-3) of a unit, or its review (n = 4). */
export function lessonExercises(u: Unit, n: number, rand: Rand = Math.random): Exercise[] {
  const ps = u.phrases
  const size = Math.ceil(ps.length / LESSONS)
  const words = unitWords(u)
  const out: Exercise[] = []
  if (n < 2 && words.length >= 4) out.push({ type: 'pairs', pairs: shuffle(words, rand).slice(0, 5) })
  if (n >= LESSONS) {
    for (const p of shuffle(ps, rand).slice(0, 10)) out.push(MAKERS[pick(MIXED, rand)](p, ps, words.map((w) => w.en), rand))
    return out
  }
  const group = ps.slice(n * size, (n + 1) * size)
  const earlier = ps.slice(0, n * size)
  for (const p of group) for (const t of PLAN[n]) out.push(MAKERS[t](p, ps, words.map((w) => w.en), rand))
  if (earlier.length) out.push(MAKERS[pick(['build', 'listen', 'gap'], rand)](pick(earlier, rand), ps, words.map((w) => w.en), rand)) // spacing inside the unit
  // Keep a phrase's exercises apart, but the pairs warm-up stays first.
  const [head, ...rest] = out[0]?.type === 'pairs' ? [out[0], ...out.slice(1)] : [null, ...out]
  return [...(head ? [head] : []), ...shuffle(rest, rand)]
}

/** 15 harder exercises from the whole section: pass to skip it. */
export function skipTest(s: Section, rand: Rand = Math.random): Exercise[] {
  const all = s.units.flatMap((u) => u.phrases)
  return shuffle(all, rand).slice(0, 15).map((p) => MAKERS[pick(['build', 'listen', 'type', 'gap'], rand)](p, all, [], rand))
}
export const SKIP_PASS = 0.8

/** Where the learner is: the first unit not finished, and its next lesson. Null when everything is done. */
export function position(sections: Section[], done: Record<string, number>): { section: Section; unit: Unit; lesson: number } | null {
  for (const section of sections) for (const unit of section.units) if ((done[unit.id] ?? 0) < STEPS) return { section, unit, lesson: done[unit.id] ?? 0 }
  return null
}

/** XP for a finished lesson: 10, plus 5 when nothing was missed. */
export const lessonXp = (mistakes: number) => 10 + (mistakes === 0 ? 5 : 0)
