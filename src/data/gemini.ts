// Optional Gemini integration. The key lives in localStorage (never in backups) and travels in a header, not the URL.
// Google often answers 503 when Flash is overloaded; the Lite model usually has room.
const MODELS = ['gemini-flash-latest', 'gemini-flash-lite-latest']
const url = (model: string) => `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`
const KEY = 'fluency:gemini'

export const geminiKey = () => localStorage.getItem(KEY) ?? ''
export const setGeminiKey = (k: string) => (k ? localStorage.setItem(KEY, k) : localStorage.removeItem(KEY))

export interface ChatTurn { role: 'user' | 'model'; text: string }
export interface Feedback { better: string; tip: string }

const S = { type: 'STRING' }
const PHRASES = { type: 'ARRAY', items: { type: 'OBJECT', properties: { en: S, pt: S }, required: ['en', 'pt'] } }
const FEEDBACK = { type: 'OBJECT', properties: { better: S, tip: S, phrases: PHRASES }, required: ['better', 'tip', 'phrases'] }
export interface Coaching extends Feedback { phrases: { en: string; pt: string }[] }
const CHAT = { type: 'OBJECT', properties: { reply: S, better: S, tip: S }, required: ['reply', 'better', 'tip'] }

const RULES =
  "The user's text comes from speech recognition: ignore punctuation and capitalization. " +
  "'better' is how a native speaker would naturally say the user's last message, keeping their ideas (empty string if it was already natural). " +
  "'tip' is the single most useful correction, explained in Brazilian Portuguese in one short sentence (empty string if none)."

const CHAT_SYSTEM =
  'You are a friendly American conversation partner helping a Brazilian professional practice spoken English. ' +
  'Reply in 1-3 short, natural, casual sentences at B2 level and end with a question that keeps the conversation going. ' + RULES

const COACH_SYSTEM =
  'You are an English speaking coach for a Brazilian professional who just answered a prompt out loud. ' + RULES +
  " 'phrases' are up to 3 short, reusable chunks from your natural version that the user should learn, each with a Brazilian Portuguese translation (empty list if none)."

async function askJson<T>(key: string, system: string, turns: ChatTurn[], schema: object): Promise<T> {
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: system }] },
    contents: turns.map((t) => ({ role: t.role, parts: [{ text: t.text }] })),
    generationConfig: { responseMimeType: 'application/json', responseSchema: schema },
  })
  let r!: Response
  for (const model of MODELS) {
    try {
      r = await fetch(url(model), { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body })
    } catch {
      throw new Error('Sem conexão com o Gemini. Tente de novo quando estiver online.')
    }
    if (r.status !== 503 && r.status !== 500) break
  }
  if (r.status === 503 || r.status === 500) throw new Error('O Gemini está sobrecarregado agora. Espere um pouco e tente de novo.')
  if (r.status === 429) throw new Error('Limite gratuito do Gemini atingido. Espere um minuto e tente de novo.')
  if (r.status === 400 && (await r.clone().text()).includes('API_KEY_INVALID')) throw new Error('Chave do Gemini inválida. Confira em Ajustes.')
  if (r.status === 403) throw new Error('Esta chave não tem acesso ao Gemini. Gere outra no Google AI Studio.')
  if (!r.ok) throw new Error(`O Gemini respondeu com erro ${r.status}. Tente de novo.`)
  const data = await r.json()
  const text: string | undefined = data?.candidates?.[0]?.content?.parts?.[0]?.text
  try {
    return JSON.parse(text ?? '') as T
  } catch {
    throw new Error('O Gemini não respondeu direito. Tente de novo.')
  }
}

/** One Free Talk turn: history must start with a user turn and alternate. */
export const chat = (key: string, history: ChatTurn[]) => askJson<Feedback & { reply: string }>(key, CHAT_SYSTEM, history, CHAT)

/** Correction for a spoken answer to a prompt. */
export async function coach(key: string, question: string, said: string): Promise<Coaching> {
  const r = await askJson<Partial<Coaching>>(key, COACH_SYSTEM, [{ role: 'user', text: `Prompt: ${question}\nMy spoken answer: ${said}` }], FEEDBACK)
  const phrases = (Array.isArray(r.phrases) ? r.phrases : [])
    .filter((p) => typeof p?.en === 'string' && typeof p?.pt === 'string' && p.en.trim() && p.pt.trim())
    .slice(0, 3)
    .map((p) => ({ en: p.en.trim().slice(0, 200), pt: p.pt.trim().slice(0, 200) }))
  return { better: r.better ?? '', tip: r.tip ?? '', phrases }
}
