import { describe, expect, it } from 'vitest'
import { GEM_INSTRUCTIONS, LESSON_TYPES, buildPrompt, gemMessage, retellMessage, lessonId, parseLesson } from './lesson'

const block = (o: object) => `FLUENCYOS-LESSON ${JSON.stringify(o)}`
const base = { type: 'conversation', minutes: 25, speakingMinutes: 18, phrases: [{ en: 'I was wondering if', pt: 'eu estava pensando se' }], levels: { speaking: 'B1' }, mistakes: ['said "I am agree"'], summary: 'Talked about work.' }

describe('parseLesson', () => {
  it('reads the block inside fences with chatter around it', () => {
    const l = parseLesson(`Great job today!\n\`\`\`json\n${block(base)}\n\`\`\`\nSee you next time.`)
    expect(l).toMatchObject({ type: 'conversation', minutes: 25, speakingMinutes: 18, levels: { speaking: 'B1' }, summary: 'Talked about work.' })
    expect(l.phrases).toEqual([{ en: 'I was wondering if', pt: 'eu estava pensando se' }])
  })
  it('accepts plain JSON without the marker', () => {
    expect(parseLesson(JSON.stringify(base)).type).toBe('conversation')
  })
  it('rejects text with no block and unknown lesson types', () => {
    expect(() => parseLesson('hello')).toThrow('Não achei')
    expect(() => parseLesson(block({ ...base, type: 'dance' }))).toThrow('tipo')
    expect(() => parseLesson('FLUENCYOS-LESSON {broken')).toThrow('Não achei')
  })
  it('cleans fields: clamps minutes, drops bad phrases and levels, caps 20 phrases', () => {
    const phrases = [{ en: '', pt: 'x' }, { en: 'ok', pt: 5 }, ...Array.from({ length: 25 }, (_, i) => ({ en: `phrase ${i}`, pt: `frase ${i}` }))]
    const l = parseLesson(block({ type: 'writing', minutes: 999, speakingMinutes: -3, phrases, levels: { speaking: 'Z9', writing: 'b2' } }))
    expect(l.minutes).toBe(240)
    expect(l.speakingMinutes).toBe(0)
    expect(l.phrases).toHaveLength(20)
    expect(l.phrases[0].en).toBe('phrase 0')
    expect(l.levels).toEqual({ writing: 'B2' })
    expect(l.mistakes).toEqual([])
  })
  it('reads mistakes as {wrong, right} objects or "wrong → right" strings, dropping the rest', () => {
    const l = parseLesson(block({ ...base, mistakes: [{ wrong: 'I am agree', right: 'I agree' }, 'He go -> He goes', 'just a note', { wrong: 'x' }] }))
    expect(l.mistakes).toEqual([{ wrong: 'I am agree', right: 'I agree' }, { wrong: 'He go', right: 'He goes' }])
  })
  it('gives the same id to the same lesson', () => {
    expect(lessonId(parseLesson(block(base)))).toBe(lessonId(parseLesson(`x ${block(base)} y`)))
    expect(lessonId(parseLesson(block(base)))).not.toBe(lessonId(parseLesson(block({ ...base, minutes: 26 }))))
  })
})

describe('buildPrompt', () => {
  it('builds a different prompt per type, with context and the output format', () => {
    const ctx = { level: 'B1', phase: 'Automatizar', mission: 'Order coffee', phrases: ['I was wondering if'], topic: 'travel' }
    const prompts = LESSON_TYPES.map((t) => buildPrompt(t.id, ctx))
    expect(new Set(prompts).size).toBe(LESSON_TYPES.length)
    for (const p of prompts) {
      expect(p).toContain('FLUENCYOS-LESSON')
      expect(p).toContain('B1')
      expect(p).toContain('I was wondering if')
      expect(p).toContain('travel')
      expect(p).toContain('"wrong"')
    }
  })
})

describe('Gem for Speak Out', () => {
  it('asks for a block the app can import, without counting speaking time twice', () => {
    expect(GEM_INSTRUCTIONS).toContain('FLUENCYOS-LESSON {"type":"conversation","minutes":0,"speakingMinutes":0')
    const reply = `Versão natural: ...\n${block({ type: 'conversation', minutes: 0, speakingMinutes: 0, phrases: [{ en: 'to be honest', pt: 'para ser sincero' }], levels: { speaking: 'B1' }, mistakes: [{ wrong: 'I have 30 years', right: "I'm 30" }], summary: 'Falou do trabalho.' })}`
    expect(parseLesson(reply)).toMatchObject({ type: 'conversation', speakingMinutes: 0, mistakes: [{ wrong: 'I have 30 years', right: "I'm 30" }] })
  })

  it('packs the question and the transcript', () => {
    expect(gemMessage('What did you do today?', '  i went to work  ', 42)).toBe('Question: What did you do today?\nMy answer (42 s, automatic transcript): i went to work')
  })

  it('packs the original dialogue with the retelling', () => {
    const m = retellMessage('At the cafe', [{ name: 'Ana', en: 'Hi there.' }, { name: 'Ben', en: 'Hey!' }], ' she said hi ', 30)
    expect(m).toContain('"At the cafe"')
    expect(m).toContain('Ana: Hi there.\nBen: Hey!')
    expect(m).toContain('My retelling (30 s, automatic transcript): she said hi\n')
    expect(m).toContain('Ideias que faltaram')
  })
})
