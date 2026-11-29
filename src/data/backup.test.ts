import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { SEEDS, computeToday, db, ensureSeeded, getPrefs, setPrefs } from './db'
import { DEFAULT_PREFS } from '../core/prefs'
import { exportBackup, importBackup, parseBackup } from './backup'
import { rate } from '../core/srs'

beforeEach(async () => {
  await db.delete()
  await db.open()
})

describe('seed', () => {
  it('has 360 well-formed cards with unique ids and sentences', () => {
    expect(SEEDS).toHaveLength(360)
    expect(new Set(SEEDS.map((s) => s.id)).size).toBe(360)
    expect(new Set(SEEDS.map((s) => s.en.toLowerCase())).size).toBe(360)
    for (const s of SEEDS) {
      expect(['listen', 'produce']).toContain(s.kind)
      expect(['A2', 'B1', 'B2', 'C1']).toContain(s.level)
      expect(s.pt.length).toBeGreaterThan(0)
    }
  })
  it('seeds once, even when called concurrently', async () => {
    await Promise.all([ensureSeeded(), ensureSeeded()])
    await ensureSeeded()
    expect(await db.cards.count()).toBe(SEEDS.length)
  })
  it('adds seed cards missing from an existing deck and keeps progress on the others', async () => {
    await ensureSeeded()
    const [first, second] = await db.cards.toArray()
    await db.cards.put(rate(second, 3, new Date()))
    await db.cards.delete(first.id)
    await ensureSeeded()
    expect(await db.cards.count()).toBe(SEEDS.length)
    expect((await db.cards.get(second.id))!.srs.reps).toBe(1)
  })
  it('introduces as many new cards per day as the preference says (20 by default)', async () => {
    await ensureSeeded()
    expect((await computeToday()).queue).toHaveLength(20)
    await setPrefs({ ...DEFAULT_PREFS, newPerDay: 10 })
    expect((await computeToday()).queue).toHaveLength(10)
    expect((await getPrefs()).newPerDay).toBe(10)
  })
})

describe('backup', () => {
  it('round-trips cards with Date fields revived', async () => {
    await ensureSeeded()
    const c = (await db.cards.toArray())[0]
    await db.cards.put(rate(c, 3, new Date()))
    const raw = JSON.stringify(await exportBackup())
    await db.cards.clear()
    await importBackup(parseBackup(raw))
    const back = await db.cards.get(c.id)
    expect(back!.srs.due).toBeInstanceOf(Date)
    expect(back!.srs.reps).toBe(1)
    expect(await db.cards.count()).toBe(SEEDS.length)
  })

  it('rejects non-JSON', () => {
    expect(() => parseBackup('{')).toThrow('Arquivo inválido')
  })

  it('rejects files from another app or version', () => {
    expect(() => parseBackup(JSON.stringify({ app: 'Other', version: 1, cards: [] }))).toThrow('não é um backup')
    expect(() => parseBackup(JSON.stringify({ app: 'FluencyOS', version: 2, cards: [] }))).toThrow('Versão')
  })

  it('rejects cards with a broken due date', async () => {
    await ensureSeeded()
    const b = await exportBackup()
    const bad = JSON.parse(JSON.stringify(b))
    bad.cards[0].srs.due = 'nope'
    expect(() => parseBackup(JSON.stringify(bad))).toThrow('corrompido')
  })

  it('keeps current data when an import fails midway', async () => {
    await ensureSeeded()
    const b = await exportBackup()
    b.cards = [b.cards[0], b.cards[0]] // duplicate id makes the write fail
    await expect(importBackup(b)).rejects.toThrow()
    expect(await db.cards.count()).toBe(SEEDS.length)
  })
})
