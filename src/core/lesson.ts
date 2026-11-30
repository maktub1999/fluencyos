export type LessonType = 'conversation' | 'roleplay' | 'writing' | 'class'

export const LESSON_TYPES: { id: LessonType; label: string; desc: string }[] = [
  { id: 'conversation', label: 'Conversação', desc: 'Papo por voz (Gemini Live), com correções no fim.' },
  { id: 'roleplay', label: 'Role-play', desc: 'Uma situação real: o Gemini faz um personagem.' },
  { id: 'writing', label: 'Escrita', desc: 'Você escreve, ele corrige e reescreve com você.' },
  { id: 'class', label: 'Aula', desc: 'Explica um ponto e passa exercícios.' },
]

/** Ready-made role-play situations: Portuguese label, English topic for the prompt. */
export const SCENARIOS: [string, string][] = [
  ['Pedir num restaurante', 'ordering food at a restaurant and asking about the menu'],
  ['Cafeteria', 'ordering coffee with special requests at a busy coffee shop'],
  ['Check-in no hotel', 'checking in at a hotel, with a problem with the reservation'],
  ['Imigração no aeroporto', 'answering questions at airport immigration'],
  ['Voo atrasado', 'rebooking a cancelled flight at the airline desk'],
  ['Pedir informação na rua', 'asking a stranger for directions in a city'],
  ['Médico', 'describing symptoms to a doctor'],
  ['Farmácia', 'buying medicine and asking the pharmacist for advice'],
  ['Entrevista de emprego', 'a job interview for a position in my field'],
  ['Reunião de trabalho', 'giving a status update and disagreeing politely in a team meeting'],
  ['Small talk com colega', 'small talk with a coworker on Monday morning'],
  ['Conhecer alguém numa festa', 'meeting someone new at a party'],
  ['Alugar apartamento', 'asking a landlord about renting an apartment'],
  ['Reclamar de um produto', 'returning a broken product and asking for a refund'],
  ['Atendimento por telefone', 'calling customer service about a wrong charge on my bill'],
  ['Loja de roupas', 'shopping for clothes and asking for another size'],
  ['Supermercado', 'asking a supermarket employee where to find things'],
  ['Táxi ou Uber', 'chatting with a taxi driver and giving directions'],
  ['Alugar um carro', 'renting a car and understanding the insurance options'],
  ['Banco', 'opening a bank account'],
  ['Academia', 'signing up at a gym and asking about classes'],
  ['Marcar um encontro', 'making plans with a friend and changing the time'],
  ['Pedir um favor ao vizinho', 'asking a neighbor for a favor'],
  ['Conversa sobre séries', 'talking about favorite TV shows and movies with a friend'],
  ['Opinar num debate', 'a friendly debate: remote work vs. office work'],
  ['Contar uma história engraçada', 'telling a friend about something funny that happened to me'],
  ['Apresentação pessoal', 'introducing myself and my background in a new class'],
  ['Pedir aumento', 'asking my manager for a raise'],
  ['Barbeiro ou salão', 'explaining the haircut I want'],
  ['Emergência', 'reporting a lost passport at the police station'],
]

export interface Lesson {
  type: LessonType
  minutes: number
  speakingMinutes: number
  phrases: { en: string; pt: string }[]
  levels: { speaking?: string; writing?: string }
  mistakes: { wrong: string; right: string }[]
  summary: string
}

export interface PromptContext { level?: string; phase: string; mission: string; phrases: string[]; topic?: string }

export const MARKER = 'FLUENCYOS-LESSON'
const CEFR = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']

const ROLES: Record<LessonType, string> = {
  conversation: `You are my English conversation partner for a spoken lesson (I will use voice mode).
- Talk like a friendly native speaker at natural speed, with contractions and connected speech.
- Ask one open question at a time and keep my speaking time above 70%. Follow up on what I say.
- Do NOT correct me mid-conversation unless I ask. Note my mistakes silently.
- After about 20 minutes, or when I say "finish", give me: my 5 most important mistakes with the natural version, and 5-10 useful phrases I needed.`,
  roleplay: `You are running a role-play lesson to prepare me for a real situation.
- First, propose a concrete scenario (place, who you are, what I must achieve) and wait for my OK.
- Stay in character, speak naturally, and add small realistic complications.
- If I get stuck for long, give me a short hint in [brackets], then continue in character.
- When the goal is reached or I say "finish", step out of character and give me: what went well, my 5 most important mistakes with the natural version, and 5-10 phrases a native would use in this situation.`,
  writing: `You are my English writing coach.
- First, give me one short, realistic writing task (an email, a message, a short opinion) and wait for my text.
- Then: list my mistakes (grammar, word choice, unnatural phrasing) with explanations in Portuguese, and show a natural native rewrite.
- Ask me to rewrite it using your feedback, and review it again. Do 2-3 rounds.
- When I say "finish", list 5-10 phrases from your rewrites that I should reuse.`,
  class: `You are my English teacher for a focused mini-class.
- Pick one point that fits my level (grammar, phrasal verbs, collocations or connected speech of fast speech), or use my topic.
- Explain it briefly, in English with short notes in Portuguese where it helps, with real examples.
- Then give me exercises one at a time, wait for my answer, correct it and explain.
- When I say "finish", summarize the point and list 5-10 phrases to practice.`,
}

/** The master prompt for one lesson type, personalized with the app's context. */
export function buildPrompt(type: LessonType, ctx: PromptContext): string {
  return `${ROLES[type]}

About me: I'm a Brazilian learner. I read English well but struggle with understanding fast speech and speaking spontaneously.
- My level: ${ctx.level ?? 'around B1 (no placement test yet)'}.
- Current focus of my 90-day plan: ${ctx.phase}.
- This week's mission: ${ctx.mission}.${ctx.topic ? `\n- Topic for today: ${ctx.topic}.` : ''}${ctx.phrases.length ? `\n- Phrases I'm learning (use some of them naturally so I hear them again): ${ctx.phrases.join(' | ')}.` : ''}

Start now: greet me in one line and begin the lesson.

When the lesson ends, finish your last message with exactly one line in this format, so I can paste it into my study app (valid JSON on one line, no code block):
${MARKER} {"type":"${type}","minutes":<total lesson minutes>,"speakingMinutes":<minutes I spoke English out loud, 0 if none>,"phrases":[{"en":"<phrase>","pt":"<Portuguese translation>"}],"levels":{"speaking":"<CEFR A1-C2 or omit>","writing":"<CEFR A1-C2 or omit>"},"mistakes":[{"wrong":"<what I actually said or wrote>","right":"<the natural correction>"}],"summary":"<one sentence in Portuguese>"}
Include up to 10 phrases, only ones that are useful for me to review, and up to 10 of my most important mistakes.`
}

/** Custom instructions for a Gemini Gem that corrects the transcripts Speak Out records. Pasted once when creating the Gem. */
export const GEM_INSTRUCTIONS = `You are my English speaking coach. I'm a Brazilian learner: I read English well, but I struggle with fast speech and speaking spontaneously.

I will paste the transcript of an answer I spoke out loud in my study app, with the question I was answering. The transcript comes from automatic speech recognition, so:
- Ignore missing punctuation and capital letters.
- If a word looks like a recognition error (a similar-sounding word that makes no sense), say what I probably said and don't count it as my mistake. If it could be a pronunciation problem, say so in one line.

Reply in this order, explanations in Portuguese, English examples in English:
1. **Versão natural**: my whole answer rewritten the way a native speaker would say it, keeping my ideas and my level (don't make it much more advanced).
2. **Correções**: each real mistake as "eu disse → o natural", with one short line explaining the rule. Most important first, at most 8. Point out "Portuguese-isms" (literal translations from Portuguese).
3. **Como soaria rápido**: 2-3 phrases from the natural version written the way they sound in fast speech (gonna, wanna, linking, reductions), so I train my ear.
4. **Para usar de novo**: 3-5 useful chunks from the natural version, with the Portuguese translation and one real-life example each.
5. **Próximo passo**: one follow-up question about what I said, so I can answer out loud again. If I answer (another transcript), correct it the same way.

Be encouraging but honest. Don't praise mistakes.

Always finish your reply with exactly one line in this format, so I can paste it into my study app (valid JSON on one line, no code block). Set minutes and speakingMinutes to 0, because the app already counted my speaking time:
${MARKER} {"type":"conversation","minutes":0,"speakingMinutes":0,"phrases":[{"en":"<chunk>","pt":"<Portuguese translation>"}],"levels":{"speaking":"<your CEFR estimate A1-C2 from this answer, or omit>"},"mistakes":[{"wrong":"<what I actually said>","right":"<the natural correction>"}],"summary":"<one sentence in Portuguese>"}
Don't put recognition errors in "mistakes".`

/** One spoken answer, ready to paste into the Gem. */
export const gemMessage = (question: string, said: string, sec: number) =>
  `Question: ${question}\nMy answer (${sec} s, automatic transcript): ${said.trim()}`

/** A retelling of an episode, with the original dialogue so the Gem can compare. */
export const retellMessage = (title: string, lines: { name: string; en: string }[], said: string, sec: number) =>
  `Retelling exercise. I listened to the dialogue "${title}" and retold it in my own words.\n\nOriginal dialogue:\n${lines.map((l) => `${l.name}: ${l.en}`).join('\n')}\n\nMy retelling (${sec} s, automatic transcript): ${said.trim()}\n\nAlso add a section "Ideias que faltaram" (main points of the dialogue I left out), and take the "Para usar de novo" chunks from the original dialogue.`

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const mins = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(240, Math.max(0, Math.round(v))) : 0)
const level = (v: unknown) => {
  const l = str(v, 2).toUpperCase()
  return CEFR.includes(l) ? l : undefined
}

/** Reads the block the teacher returns. Trust boundary: everything is checked and capped. */
export function parseLesson(text: string): Lesson {
  const at = text.lastIndexOf(MARKER) // last one, in case the prompt itself was pasted along
  const rest = at >= 0 ? text.slice(at + MARKER.length) : text
  const start = rest.indexOf('{')
  const end = rest.lastIndexOf('}')
  let raw: Record<string, unknown>
  try {
    raw = JSON.parse(rest.slice(start, end + 1))
    if (start < 0 || typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw 0
  } catch {
    throw new Error(`Não achei o bloco da aula. Cole a linha que começa com ${MARKER}.`)
  }
  if (!LESSON_TYPES.some((t) => t.id === raw.type)) throw new Error('O bloco tem um tipo de aula que não conheço.')
  const lv = (raw.levels ?? {}) as Record<string, unknown>
  const levels: Lesson['levels'] = {}
  if (level(lv.speaking)) levels.speaking = level(lv.speaking)
  if (level(lv.writing)) levels.writing = level(lv.writing)
  return {
    type: raw.type as LessonType,
    minutes: mins(raw.minutes),
    speakingMinutes: mins(raw.speakingMinutes),
    phrases: (Array.isArray(raw.phrases) ? raw.phrases : [])
      .map((p) => ({ en: str(p?.en, 200), pt: str(p?.pt, 200) }))
      .filter((p) => p.en && p.pt)
      .slice(0, 20),
    levels,
    mistakes: (Array.isArray(raw.mistakes) ? raw.mistakes : [])
      .map((m) => {
        const [w, r] = typeof m === 'string' ? m.split(/\s*(?:→|->)\s*/) : [m?.wrong, m?.right]
        return { wrong: str(w, 200), right: str(r, 200) }
      })
      .filter((m) => m.wrong && m.right)
      .slice(0, 10),
    summary: str(raw.summary, 500),
  }
}

/** Small stable hash (djb2) as base36. */
export const hash = (s: string) => {
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0
  return h.toString(36)
}

export const lessonId = (l: Lesson) => hash(JSON.stringify(l))
