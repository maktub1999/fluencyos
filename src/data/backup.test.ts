import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db, ensureSeeded } from './db'
import { exportBackup, importBackup, parseBackup } from './backup'
import { rate } from '../core/srs'
import seeds from '../content/cards.json'

beforeEach(async () => {
  await db.delete()
  await db.open()
})

describe('seed', () => {
  it('seeds once, even when called concurrently', async () => {
    await Promise.all([ensureSeeded(), ensureSeeded()])
    await ensureSeeded()
    expect(await db.cards.count()).toBe(seeds.length)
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
    expect(await db.cards.count()).toBe(seeds.length)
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
    expect(await db.cards.count()).toBe(seeds.length)
  })
})
