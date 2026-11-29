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

/** Voice 0 is the main one; voice 1 is a different English voice for the second speaker, when one exists. */
function voiceFor(index: 0 | 1) {
  const list = englishVoices()
  const main = pickVoice(list)
  if (index === 0 || !main) return main
  const others = list.filter((v) => v.name !== main.name)
  return pickVoice(others.filter((v) => v.lang === main.lang).length ? others.filter((v) => v.lang === main.lang) : others, null) ?? main
}

function utter(text: string, rate: number, index: 0 | 1) {
  const u = new SpeechSynthesisUtterance(text)
  const v = voiceFor(index)
  if (v) u.voice = v
  u.lang = v?.lang ?? 'en-US'
  u.rate = rate
  return u
}

export function speak(text: string, rate = 1) {
  if (!ttsAvailable()) return
  speechSynthesis.cancel()
  speechSynthesis.speak(utter(text, rate, 0))
}

/** Resolves when the line finishes or is cancelled; never rejects. */
export function speakAsync(text: string, rate = 1, voiceIndex: 0 | 1 = 0): Promise<void> {
  if (!ttsAvailable()) return Promise.resolve()
  return new Promise((resolve) => {
    const u = utter(text, rate, voiceIndex)
    u.onend = () => resolve()
    u.onerror = () => resolve()
    speechSynthesis.speak(u)
  })
}

export const stopSpeaking = () => ttsAvailable() && speechSynthesis.cancel()
