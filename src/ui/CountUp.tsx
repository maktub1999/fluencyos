import { useEffect, useState } from 'react'

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Counts from 0 to `to` with an ease-out, so numbers feel earned. */
export function CountUp({ to, suffix = '' }: { to: number; suffix?: string }) {
  const [n, setN] = useState(() => (still() ? to : 0))
  useEffect(() => {
    if (still()) {
      setN(to)
      return
    }
    let raf = 0
    const t0 = performance.now()
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / 600)
      setN(Math.round(to * (1 - (1 - k) ** 3)))
      if (k < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [to])
  return <>{n}{suffix}</>
}
