import 'fake-indexeddb/auto'
import { beforeEach, expect, it } from 'vitest'
import { SEEDS, addPhrases, db, ensureSeeded, getLessons, getMeta, importLesson } from './db'
import { dayKey } from '../core/srs'
import type { Lesson } from '../core/lesson'

beforeEach(async () => {
  await db.delete()
  await db.open()
  await ensureSeeded()
})

const lesson: Lesson = {
  type: 'conversation', minutes: 25, speakingMinutes: 18, summary: 'ok', mistakes: [], levels: { speaking: 'B1' },
  phrases: [{ en: 'I was wondering if', pt: 'eu estava pensando se' }, { en: `${SEEDS[0].en.toUpperCase()}!`, pt: 'já existe' }],
}

it('adds minutes, new phrases and the lesson once', async () => {
  const now = new Date()
  expect(await importLesson(lesson, now)).toEqual({ added: 1, duplicate: false })
  expect(await db.cards.count()).toBe(SEEDS.length + 1)
  const card = (await db.cards.toArray()).find((c) => c.en === 'I was wondering if')!
  expect(card).toMatchObject({ kind: 'produce', tags: ['gemini', 'conversation'] })
  expect(await getMeta(`log:${dayKey(now)}`, null)).toMatchObject({ speakSec: 18 * 60, prompts: 1, mined: 1 })
  expect((await getLessons())[0]).toMatchObject({ type: 'conversation', added: 1, levels: { speaking: 'B1' } })

  expect(await importLesson(lesson, now)).toEqual({ added: 0, duplicate: true })
  expect(await getMeta(`log:${dayKey(now)}`, null)).toMatchObject({ speakSec: 18 * 60, prompts: 1, mined: 1 })
  expect(await getLessons()).toHaveLength(1)
})

it('turns each mistake into a correction card', async () => {
  await importLesson({ ...lesson, phrases: [], mistakes: [{ wrong: 'I am agree', right: 'I agree' }] })
  const card = (await db.cards.toArray()).find((c) => c.en === 'I agree')!
  expect(card).toMatchObject({ kind: 'produce', pt: 'Corrija: "I am agree"', tags: ['gemini', 'erro'] })
})

it('does not count a writing lesson as speaking', async () => {
  const now = new Date()
  await importLesson({ ...lesson, type: 'writing', speakingMinutes: 0, phrases: [] }, now)
  expect(await getMeta(`log:${dayKey(now)}`, null)).toMatchObject({ speakSec: 0, prompts: 0, mined: 0 })
})

it('addPhrases skips phrases already in the deck and counts the rest as mined', async () => {
  const now = new Date()
  expect(await addPhrases([{ en: 'Long story short', pt: 'Resumindo' }, { en: SEEDS[1].en, pt: 'x' }], ['diario'], now)).toBe(1)
  expect(await addPhrases([{ en: 'long story short.', pt: 'Resumindo' }], ['diario'], now)).toBe(0)
  expect(await getMeta(`log:${dayKey(now)}`, null)).toMatchObject({ mined: 1 })
})
