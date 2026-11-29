export const ttsAvailable = () => typeof window !== 'undefined' && 'speechSynthesis' in window

let voices: SpeechSynthesisVoice[] = []
let preferred: string | null = null

if (ttsAvailable()) {
  const load = () => (voices = speechSynthesis.getVoices())
  load()
  speechSynthesis.addEventListener('voiceschanged', load)
}

type VoiceLike = Pick<SpeechSynthesisVoice, 'name' | 'lang'>

export const englishVoices = () => voices.filter((v) => v.lang.toLowerCase().startsWith('en'))
export const setPreferredVoice = (name: string | null) => (preferred = name)

const score = (v: VoiceLike) =>
  (v.lang.replace('_', '-').toLowerCase() === 'en-us' ? 2 : 0) +
  (/natural|neural|online/i.test(v.name) ? 3 : 0) +
  (/google/i.test(v.name) ? 2 : 0)

/** User's chosen voice if present, else the most natural-sounding en-US voice. */
export function pickVoice<V extends VoiceLike>(list: V[], name: string | null = preferred): V | undefined {
  return list.find((v) => v.name === name) ?? [...list].sort((a, b) => score(b) - score(a))[0]
}

export function speak(text: string, rate = 1) {
  if (!ttsAvailable()) return
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  const v = pickVoice(englishVoices())
  if (v) u.voice = v
  u.lang = v?.lang ?? 'en-US'
  u.rate = rate
  speechSynthesis.speak(u)
}
