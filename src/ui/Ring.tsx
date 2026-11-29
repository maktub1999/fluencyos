/** Progress ring for today's loop: fills on mount and when a step is done. */
export function Ring({ value, total }: { value: number; total: number }) {
  const r = 26
  const c = 2 * Math.PI * r
  const full = value >= total
  return (
    <svg className={`ring ${full ? 'is-full' : ''}`} viewBox="0 0 64 64" width={64} height={64} role="img" aria-label={`${value} de ${total} etapas feitas`}>
      <circle cx={32} cy={32} r={r} className="ring-track" />
      <circle cx={32} cy={32} r={r} className="ring-fill" transform="rotate(-90 32 32)"
        style={{ strokeDasharray: c, strokeDashoffset: c * (1 - value / total), ['--c' as string]: c }} />
      <text x={32} y={37} textAnchor="middle" className="ring-text tnum">{full ? '✓' : `${value}/${total}`}</text>
    </svg>
  )
}
