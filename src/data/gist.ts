import { exportBackup, parseBackup, type Backup } from './backup'

// Sync = one secret gist holding the same JSON as the manual backup. Secrets live in localStorage so they never enter a backup.
const API = 'https://api.github.com/gists'
const FILE = 'fluencyos-backup.json'
const DESC = 'FluencyOS backup'
const K = { token: 'fluency:gist-token', id: 'fluency:gist-id', sync: 'fluency:gist-sync' }

interface Gist { id: string; description: string; updated_at: string; files: Record<string, { content?: string; truncated?: boolean; raw_url?: string }> }

export const gistToken = () => localStorage.getItem(K.token) ?? ''
export function setGistToken(token: string) {
  // A different token may belong to another account: forget the gist and sync point.
  for (const k of Object.values(K)) localStorage.removeItem(k)
  if (token) localStorage.setItem(K.token, token)
}
/** Records the gist version this device now matches (after a push, or after importing a pull). */
export const markSynced = (iso: string) => localStorage.setItem(K.sync, String(Date.parse(iso)))
const lastSync = () => Number(localStorage.getItem(K.sync) ?? 0)

async function call<T>(token: string, url: string, init?: RequestInit): Promise<T> {
  let r: Response
  try {
    r = await fetch(url, { ...init, headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' } })
  } catch {
    throw new Error('Sem conexão com o GitHub. Tente de novo quando estiver online.')
  }
  if (r.status === 401) throw new Error('Token do GitHub inválido ou expirado.')
  if (r.status === 403) throw new Error('O token não tem permissão para Gists (marque o escopo "gist").')
  if (r.status === 404) {
    localStorage.removeItem(K.id)
    throw new Error('Gist não encontrado. Ele pode ter sido apagado; tente de novo para criar outro.')
  }
  if (!r.ok) throw new Error(`O GitHub respondeu com erro ${r.status}. Tente de novo em instantes.`)
  return r.json() as Promise<T>
}

async function findGist(token: string): Promise<Gist | null> {
  let id = localStorage.getItem(K.id)
  if (!id) {
    // shortcut: looks at the 100 most recent gists only, enough unless the user has hundreds of newer gists.
    id = (await call<Gist[]>(token, `${API}?per_page=100`)).find((g) => g.description === DESC)?.id ?? null
    if (!id) return null
    localStorage.setItem(K.id, id)
  }
  return call<Gist>(token, `${API}/${id}`)
}

/** True when another device pushed after this one last synced. */
export async function remoteNewer(token: string) {
  const g = await findGist(token)
  return Boolean(g && Date.parse(g.updated_at) > lastSync())
}

/** Uploads this device's data. Refuses (unless forced) when the gist has newer progress from another device. */
export async function pushGist(token: string, force = false) {
  const g = await findGist(token)
  if (g && !force && Date.parse(g.updated_at) > lastSync())
    throw new Error('O Gist tem progresso mais novo de outro aparelho. Baixe antes de enviar.')
  const files = { [FILE]: { content: JSON.stringify(await exportBackup()) } }
  const r = await call<Gist>(token, g ? `${API}/${g.id}` : API, {
    method: g ? 'PATCH' : 'POST',
    body: JSON.stringify(g ? { files } : { description: DESC, public: false, files }),
  })
  localStorage.setItem(K.id, r.id)
  markSynced(r.updated_at)
}

/** Downloads and validates the gist backup. The caller imports it and then calls markSynced(at). */
export async function pullGist(token: string): Promise<{ backup: Backup; at: string }> {
  const g = await findGist(token)
  const f = g?.files[FILE]
  if (!g || !f) throw new Error('Ainda não há backup do FluencyOS no seu Gist. Envie de um aparelho primeiro.')
  let raw = f.content ?? ''
  if (f.truncated && f.raw_url) {
    try {
      raw = await (await fetch(f.raw_url)).text() // the API cuts files over ~1 MB
    } catch {
      throw new Error('Sem conexão com o GitHub. Tente de novo quando estiver online.')
    }
  }
  return { backup: parseBackup(raw), at: g.updated_at }
}
