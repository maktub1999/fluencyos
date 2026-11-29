// Web Speech recognition: Chrome/Edge (webkit prefix), Safari 14.5+. Firefox has none.
const Recognition: any = typeof window !== 'undefined' && ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition)

export const sttAvailable = () => Boolean(Recognition)

const MESSAGES: Record<string, string> = {
  'not-allowed': 'Microfone bloqueado. Libere o acesso nas permissões do navegador.',
  'service-not-allowed': 'O navegador não permitiu o reconhecimento de voz.',
  'no-speech': 'Não ouvi nada. Tente de novo, mais perto do microfone.',
  'audio-capture': 'Nenhum microfone encontrado.',
  network: 'O reconhecimento de voz deste navegador precisa de internet.',
}

/** English speech → transcript: one utterance, or until stop() when continuous. Rejects with a Portuguese message. */
export function recognize(continuous = false): { result: Promise<string>; stop(): void } {
  if (!Recognition) return { result: Promise.reject(new Error('Reconhecimento de voz indisponível neste navegador.')), stop() {} }
  const r = new Recognition()
  r.lang = 'en-US'
  r.interimResults = false
  r.maxAlternatives = 1
  r.continuous = continuous
  const result = new Promise<string>((resolve, reject) => {
    let text = ''
    r.onresult = (e: any) => (text = Array.from(e.results as ArrayLike<any>).map((x) => x[0].transcript).join(' '))
    r.onerror = (e: any) => e.error !== 'aborted' && reject(new Error(MESSAGES[e.error] ?? 'Não foi possível reconhecer a fala.'))
    r.onend = () => resolve(text)
  })
  r.start()
  return { result, stop: () => r.stop() }
}
