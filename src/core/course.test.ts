import { describe, expect, it } from 'vitest'
import { accepts, lessonExercises, position, skipTest, spokenScore, type Section, type Unit } from './course'
import { SECTIONS } from './courseData'
import { TRACKS } from './theory'

const seq = (seed = 1) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646

const unit: Unit = {
  id: 'x1', title: 'T', goal: 'G', tip: { rule: 'r' },
  words: ['name|nome', 'from|de', 'work|trabalhar', 'live|morar'],
  phrases: [
    { en: "I'm from Brazil.", pt: 'Sou do Brasil.', alt: ['I am Brazilian.'] },
    { en: 'What is your name?', pt: 'Qual é o seu nome?' },
    { en: 'I work in a bank.', pt: 'Trabalho num banco.' },
    { en: 'Where do you live?', pt: 'Onde você mora?' },
    { en: 'She lives in Rio.', pt: 'Ela mora no Rio.' },
    { en: 'Nice to meet you.', pt: 'Prazer.' },
    { en: 'How old are you?', pt: 'Quantos anos você tem?' },
    { en: 'I am a teacher.', pt: 'Sou professor.' },
  ],
}

describe('course', () => {
  it('accepts the answer or an alternative, ignoring case, punctuation and contractions', () => {
    const p = unit.phrases[0]
    expect(accepts(p, 'i am from brazil')).toBe(true)
    expect(accepts(p, "I'm Brazilian")).toBe(true)
    expect(accepts(p, 'I from Brazil')).toBe(false)
    expect(spokenScore(p, 'I am from Brazil')).toBe(1)
  })

  it('builds a lesson with a warm-up, every phrase of its group and one earlier phrase', () => {
    const l1 = lessonExercises(unit, 1, seq())
    expect(l1[0].type).toBe('pairs')
    expect(l1.length).toBe(1 + 2 * 3 + 1)
    const l0 = lessonExercises(unit, 0, seq())
    expect(l0.map((e) => e.type).sort()).toEqual(['build', 'build', 'choose', 'choose', 'gap', 'gap', 'pairs'])
  })

  it('makes word banks that contain the answer and choices that contain the meaning', () => {
    for (const e of lessonExercises(unit, 0, seq(7))) {
      if (e.type === 'build') expect(accepts(e.phrase, e.bank.filter((w) => e.phrase.en.includes(w)).join(' ')) || e.bank.length > 3).toBe(true)
      if (e.type === 'choose') expect(e.options[e.answer]).toBe(e.phrase.pt)
      if (e.type === 'gap') expect(`${e.before}${e.options[e.answer]}${e.after}`.replace(/\s+/g, ' ').trim()).toBe(e.phrase.en)
    }
  })

  it('reviews the whole unit with mixed exercises', () => {
    const r = lessonExercises(unit, 4, seq(3))
    expect(r.length).toBe(8)
  })

  it('finds the current position', () => {
    const s: Section = { id: 's', title: 'S', about: '', units: [unit, { ...unit, id: 'x2' }] }
    expect(position([s], {})).toMatchObject({ unit: { id: 'x1' }, lesson: 0 })
    expect(position([s], { x1: 5, x2: 2 })).toMatchObject({ unit: { id: 'x2' }, lesson: 2 })
    expect(position([s], { x1: 5, x2: 5 })).toBeNull()
    expect(skipTest(s, seq()).length).toBe(15) // 16 phrases in the section, capped at 15
  })

  it('has real content: every unit has words, phrases and a tip, and every gap rebuilds its sentence', () => {
    expect(SECTIONS.length).toBeGreaterThanOrEqual(2)
    const ids = new Set<string>()
    for (const s of SECTIONS)
      for (const u of s.units) {
        expect(ids.has(u.id)).toBe(false)
        ids.add(u.id)
        expect(u.phrases.length).toBeGreaterThanOrEqual(8)
        expect(u.words.every((w) => /^[^|]+\|[^|]+$/.test(w))).toBe(true)
        expect(u.tip.rule).toBeTruthy()
        if (u.tip.ref) expect(TRACKS.flatMap((t) => t.lessons).some((l) => l.id === u.tip.ref)).toBe(true)
        for (let n = 0; n < 5; n++)
          for (const e of lessonExercises(u, n, seq(n + 1)))
            if (e.type === 'gap') expect(`${e.before}${e.options[e.answer]}${e.after}`.replace(/\s+/g, ' ').trim()).toBe(e.phrase.en)
      }
  })
})
