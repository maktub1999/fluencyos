import { useEffect, useRef, useState } from 'react'
import type { Line } from '../core/episodes'
import { speakAsync, stopSpeaking } from '../speech/tts'

/** Plays dialogue lines in sequence with each speaker's voice; a new play or stop cancels the previous one. */
export function usePlayer(rate: number) {
  const [playing, setPlaying] = useState<number | null>(null)
  const token = useRef(0)

  const play = async (lines: Line[], idxs: number[], at = rate) => {
    const t = ++token.current
    stopSpeaking()
    for (const i of idxs) {
      if (token.current !== t) return
      setPlaying(i)
      await speakAsync(lines[i].en, at, lines[i].s)
    }
    if (token.current === t) setPlaying(null)
  }

  const stop = () => {
    token.current++
    stopSpeaking()
    setPlaying(null)
  }

  useEffect(
    () => () => {
      token.current++
      stopSpeaking()
    },
    [],
  )

  return { playing, play, stop }
}
