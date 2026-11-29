import type { StudyCard } from '../core/srs'
import { db, type MetaRow, type ReviewRow } from './db'

export interface Backup {
  app: 'FluencyOS'
  version: 1
  exportedAt: string
  cards: StudyCard[]
  reviews: ReviewRow[]
  meta: MetaRow[]
}

export async function exportBackup(): Promise<Backup> {
  const [cards, reviews, meta] = await Promise.all([db.cards.toArray(), db.reviews.toArray(), db.meta.toArray()])
  return { app: 'FluencyOS', version: 1, exportedAt: new Date().toISOString(), cards, reviews, meta }
}

const toDate = (v: unknown) => {
  const d = new Date(v as string)
  if (Number.isNaN(d.getTime())) throw new Error('Backup corrompido: data inválida em um card.')
  return d
}

/** Validates untrusted file content and revives Date fields. Throws with a PT message. */
export function parseBackup(raw: string): Backup {
  let b: any
  try {
    b = JSON.parse(raw)
  } catch {
    throw new Error('Arquivo inválido: não é um JSON.')
  }
  if (!b || b.app !== 'FluencyOS') throw new Error('Este arquivo não é um backup do FluencyOS.')
  if (b.version !== 1) throw new Error('Versão de backup não suportada.')
  if (!Array.isArray(b.cards) || !Array.isArray(b.reviews ?? []) || !Array.isArray(b.meta ?? []))
    throw new Error('Backup corrompido: estrutura inesperada.')
  const cards: StudyCard[] = b.cards.map((c: any) => {
    if (typeof c?.id !== 'string' || typeof c?.en !== 'string' || !c.srs) throw new Error('Backup corrompido: card incompleto.')
    return { ...c, srs: { ...c.srs, due: toDate(c.srs.due), last_review: c.srs.last_review ? toDate(c.srs.last_review) : undefined } }
  })
  return { ...b, cards, reviews: b.reviews ?? [], meta: b.meta ?? [] }
}

/** Replaces all local data atomically: on any failure the transaction aborts and nothing changes. */
export const importBackup = (b: Backup) =>
  db.transaction('rw', db.cards, db.reviews, db.meta, async () => {
    await Promise.all([db.cards.clear(), db.reviews.clear(), db.meta.clear()])
    await db.cards.bulkAdd(b.cards)
    await db.reviews.bulkAdd(b.reviews)
    await db.meta.bulkAdd(b.meta)
  })

export function downloadBackup(b: Backup) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(b)], { type: 'application/json' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: `fluencyos-backup-${b.exportedAt.slice(0, 10)}.json` })
  a.click()
  URL.revokeObjectURL(url)
}
