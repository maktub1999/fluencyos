const COLORS = ['var(--accent)', 'var(--accent-2)', 'var(--ok)', 'var(--warn)', '#ff7eb6']

/** One-shot CSS confetti for closing the day. Hidden with reduced motion; never blocks taps. */
export function Confetti() {
  return (
    <div className="confetti" aria-hidden>
      {Array.from({ length: 28 }, (_, i) => (
        <i key={i} style={{
          ['--l' as string]: `${(i * 37) % 100}%`,
          ['--x' as string]: `${((i * 53) % 120) - 60}px`,
          ['--r' as string]: `${(i * 97) % 720 - 360}deg`,
          ['--d' as string]: `${(i % 7) * 60}ms`,
          ['--c' as string]: COLORS[i % COLORS.length],
        }} />
      ))}
    </div>
  )
}
