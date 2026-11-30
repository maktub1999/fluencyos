import fala from '../content/theory/fala.json'
import tempos from '../content/theory/tempos.json'
import phrasal from '../content/theory/phrasal.json'
import chunks from '../content/theory/chunks.json'
import palavras from '../content/theory/palavras.json'

/** A mind-map branch: the English form, what it means, an optional example and deeper branches. */
export interface MapNode { en: string; pt: string; ex?: string; kids?: MapNode[] }
export interface TheoryLesson { id: string; title: string; rule: string; map: MapNode; ex: { en: string; pt: string }[]; err?: string }
export interface Track { id: string; title: string; about: string; lessons: TheoryLesson[] }

export const TRACKS: Track[] = [
  { id: 'fala', title: 'Fala rápida', about: 'Por que o inglês falado parece outra língua.', lessons: fala },
  { id: 'tempos', title: 'Tempos verbais', about: 'A mesma ideia em cada tempo, com quando usar.', lessons: tempos },
  { id: 'phrasal', title: 'Phrasal verbs', about: 'O que cada partícula (up, out, off…) costuma somar ao verbo.', lessons: phrasal },
  { id: 'chunks', title: 'Chunks', about: 'Blocos prontos para falar sem montar palavra por palavra.', lessons: chunks },
  { id: 'palavras', title: 'Formação de palavras', about: 'Uma raiz, várias palavras: prefixos e sufixos.', lessons: palavras },
]
