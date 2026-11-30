import { useEffect, useRef, useState } from 'react'
import type { Line } from '../core/episodes'
import { bumpLog } from '../data/db'
import { speakAsync, stopSpeaking } from '../speech/tts'

/** Plays dialogue lines in sequence with each speaker's voice; a new play or stop cancels the previous one. Logs listening time. */
export function usePlayer(rate: number) {
  const [playing, setPlaying] = useState<number | null>(null)
  const token = useRef(0)

  // Runs a sequence of utterances; stops early when a newer play or stop takes over.
  const run = async (parts: { text: string; voice: 0 | 1; idx?: number }[], at: number, gapMs = 0) => {
    const t = ++token.current
    stopSpeaking()
    const t0 = Date.now()
    try {
      for (const p of parts) {
        if (token.current !== t) return
        if (p.idx !== undefined) setPlaying(p.idx)
        await speakAsync(p.text, at, p.voice)
        if (gapMs) await new Promise((r) => setTimeout(r, gapMs))
      }
      if (token.current === t) setPlaying(null)
    } finally {
      const sec = Math.round((Date.now() - t0) / 1000)
      if (sec > 0) bumpLog({ listenSec: sec })
    }
  }

  const play = (lines: Line[], idxs: number[], at = rate) => run(idxs.map((i) => ({ text: lines[i].en, voice: lines[i].s, idx: i })), at)

  /** One line in sense groups with short pauses, then the whole line. */
  const chunks = (line: Line, groups: string[], at = rate) =>
    run([...groups.map((text) => ({ text, voice: line.s })), { text: line.en, voice: line.s }], at, 450)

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

  return { playing, play, chunks, stop }
}
