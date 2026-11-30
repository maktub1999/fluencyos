import type { Comparison } from '../core/dictation'

/** Expected words, green when heard or typed, red when missed. */
export function Tokens({ c }: { c: Comparison }) {
  return (
    <p className="tokens">
      {c.tokens.map((t, i) => (
        <span key={i} className={t.ok ? 'tok-ok' : 'tok-miss'}>{t.word}</span>
      ))}
    </p>
  )
}
