import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db, ensureSeeded } from './db'
import { exportBackup } from './backup'
import { pullGist, pushGist } from './gist'

const store = new Map<string, string>()

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
const gist = (updated_at: string, file: object) => ({ id: 'g1', description: 'FluencyOS backup', updated_at, files: { 'fluencyos-backup.json': file } })

beforeEach(async () => {
  store.clear()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  })
  await db.delete()
  await db.open()
  await ensureSeeded()
})
afterEach(() => vi.unstubAllGlobals())

describe('pushGist', () => {
  it('refuses to overwrite a gist that changed after this device last synced', async () => {
    store.set('fluency:gist-id', 'g1')
    store.set('fluency:gist-sync', String(Date.parse('2026-11-01T00:00:00Z')))
    const fetch = vi.fn(async () => json(gist('2026-11-20T00:00:00Z', { content: '{}' })))
    vi.stubGlobal('fetch', fetch)
    await expect(pushGist('tok')).rejects.toThrow('mais novo')
    expect(fetch).toHaveBeenCalledTimes(1) // only the status check, no PATCH
  })

  it('creates a secret gist on first push and remembers it', async () => {
    const fetch = vi.fn(async (_url: string, init?: RequestInit) =>
      init?.method === 'POST' ? json(gist('2026-11-29T10:00:00Z', {}), 201) : json([]),
    )
    vi.stubGlobal('fetch', fetch)
    await pushGist('tok')
    const post = fetch.mock.calls.find(([, i]) => i?.method === 'POST')!
    expect(JSON.parse(post[1]!.body as string).public).toBe(false)
    expect(store.get('fluency:gist-id')).toBe('g1')
  })
})

describe('pullGist', () => {
  it('reads raw_url when the file is truncated', async () => {
    const raw = JSON.stringify(await exportBackup())
    vi.stubGlobal('fetch', vi.fn(async (url: string) =>
      url === 'https://raw.example/f' ? new Response(raw) : json(gist('2026-11-29T10:00:00Z', { truncated: true, content: raw.slice(0, 10), raw_url: 'https://raw.example/f' })),
    ))
    store.set('fluency:gist-id', 'g1')
    const { backup, at } = await pullGist('tok')
    expect(backup.cards.length).toBeGreaterThan(0)
    expect(at).toBe('2026-11-29T10:00:00Z')
  })

  it('explains an invalid token in Portuguese', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ message: 'Bad credentials' }, 401)))
    await expect(pullGist('bad')).rejects.toThrow('Token')
  })
})
