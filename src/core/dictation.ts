const NUMBERS = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ')

const IS_CONTRACTIONS = /\b(it|that|what|there|here|he|she|who|where|how)'s\b/g

/** Lowercase word list with contractions, reduced forms and small numbers expanded, so typing either form counts. */
export function normalize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[‘’`´]/g, "'")
    .replace(/\bcan't\b/g, 'can not')
    .replace(/\bcannot\b/g, 'can not')
    .replace(/\bwon't\b/g, 'will not')
    .replace(/n't\b/g, ' not')
    .replace(/\bi'm\b/g, 'i am')
    .replace(/\blet's\b/g, 'let us')
    .replace(IS_CONTRACTIONS, '$1 is')
    .replace(/'re\b/g, ' are')
    .replace(/'ll\b/g, ' will')
    .replace(/'ve\b/g, ' have')
    .replace(/'d\b/g, ' would') // ambiguous (had/would) but applied to both sides, so it still matches
    .replace(/\bgonna\b/g, 'going to')
    .replace(/\bwanna\b/g, 'want to')
    .replace(/\bgotta\b/g, 'got to')
    .replace(/\bkinda\b/g, 'kind of')
    .replace(/([a-z])'s\b/g, "$1 's") // "internet's" is either "internet is" or a possessive; see same()
    .replace(/[^a-z0-9'\s-]/g, ' ')
    .replace(/-/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => (/^\d+$/.test(w) && Number(w) <= 20 ? NUMBERS[Number(w)] : w))
}

export interface Comparison { tokens: { word: string; ok: boolean }[]; score: number }

const same = (x: string, y: string) => x === y || (x === "'s" && y === 'is') || (x === 'is' && y === "'s")

/** Marks each expected word as heard (in the longest common subsequence with what was typed) or missed. */
export function compareWords(expected: string, typed: string): Comparison {
  const a = normalize(expected)
  const b = normalize(typed)
  const dp = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0))
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      dp[i][j] = same(a[i], b[j]) ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
  const tokens = a.map((word) => ({ word, ok: false }))
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    if (same(a[i], b[j])) {
      tokens[i].ok = true
      i++
      j++
    } else if (dp[i + 1][j] >= dp[i][j + 1]) i++
    else j++
  }
  return { tokens, score: a.length ? tokens.filter((t) => t.ok).length / a.length : 0 }
}
