import { describe, expect, it } from 'vitest'
import { ACCENTS, DEFAULT_PREFS, greet, withDefaults, type Prefs } from './prefs'

describe('greet', () => {
  it('greets by time of day with the name before anything is done', () => {
    expect(greet(8, ['a revisão', 'o Speak Out'], 2, 'Ana')).toEqual({ title: 'Bom dia, Ana.', sub: 'Bora começar o dia.' })
  })
  it('says what is left', () => {
    expect(greet(15, ['o Speak Out'], 3, '')).toEqual({ title: 'Boa tarde.', sub: 'Falta só o Speak Out.' })
    expect(greet(20, ['o episódio', 'o Speak Out'], 3, '').sub).toBe('1 de 3 feito. Continue assim.')
  })
  it('celebrates a closed day', () => {
    expect(greet(21, [], 3, 'Ana')).toEqual({ title: 'Dia fechado, Ana!', sub: 'Até amanhã. Seu streak está garantido.' })
  })
  it('handles late night and a blank name', () => {
    expect(greet(2, ['a revisão'], 2, '  ').title).toBe('Madrugada de estudo.')
  })
})

describe('prefs', () => {
  it('fills defaults for old installs and partial goals', () => {
    expect(withDefaults(null)).toEqual(DEFAULT_PREFS)
    expect(withDefaults({ goals: { days: 7 } } as unknown as Partial<Prefs>).goals).toEqual({ days: 7, mined: 30, speakMin: 30 })
  })
  it('has valid accent colors', () => {
    for (const a of Object.values(ACCENTS)) expect(a.accent).toMatch(/^#[0-9a-f]{6}$/)
  })
})
