/** Lifetime totals the XP and badges are derived from. Nothing new is stored except when each badge was earned. */
export interface Stats { reviews: number; mined: number; speakMin: number; episodes: number; lessons: number; streak: number; doneDays: number; courseXp?: number; units?: number }

// Speaking and lessons are worth more: they are the hard part.
export const xpFor = (s: Stats) => s.reviews * 2 + s.mined * 10 + s.speakMin * 5 + s.episodes * 30 + s.lessons * 40 + s.doneDays * 20 + (s.courseXp ?? 0)

/** Level L needs 100 × L XP to reach L + 1. */
export function levelFor(xp: number) {
  let level = 1
  let left = xp
  while (left >= level * 100) left -= level++ * 100
  return { level, into: left, need: level * 100 }
}

export const BADGES: { id: string; icon: string; title: string; test: (s: Stats) => boolean }[] = [
  { id: 'first-day', icon: '🌱', title: 'Primeiro dia completo', test: (s) => s.doneDays >= 1 },
  { id: 'streak-7', icon: '🔥', title: '7 dias seguidos', test: (s) => s.streak >= 7 },
  { id: 'streak-30', icon: '🏔️', title: '30 dias seguidos', test: (s) => s.streak >= 30 },
  { id: 'speak-60', icon: '🎙️', title: '1 hora falando', test: (s) => s.speakMin >= 60 },
  { id: 'speak-600', icon: '🗣️', title: '10 horas falando', test: (s) => s.speakMin >= 600 },
  { id: 'mined-100', icon: '🧺', title: '100 frases no deck', test: (s) => s.mined >= 100 },
  { id: 'reviews-1000', icon: '🧠', title: '1000 revisões', test: (s) => s.reviews >= 1000 },
  { id: 'episodes-10', icon: '🎧', title: '10 episódios', test: (s) => s.episodes >= 10 },
  { id: 'lesson-1', icon: '🎓', title: 'Primeira aula com o Gemini', test: (s) => s.lessons >= 1 },
  { id: 'lesson-10', icon: '📚', title: '10 aulas com o Gemini', test: (s) => s.lessons >= 10 },
  { id: 'unit-1', icon: '🎯', title: 'Primeira unidade do curso', test: (s) => (s.units ?? 0) >= 1 },
  { id: 'units-12', icon: '📘', title: '12 unidades do curso', test: (s) => (s.units ?? 0) >= 12 },
  { id: 'course-all', icon: '🏅', title: 'Curso completo, do A1 ao C1', test: (s) => (s.units ?? 0) >= 30 },
  { id: 'track-30', icon: '🧩', title: 'Fase Decodificar completa', test: (s) => s.doneDays >= 30 },
  { id: 'track-90', icon: '🏆', title: 'Trilha de 90 dias completa', test: (s) => s.doneDays >= 90 },
]

/** Badge ids earned now that weren't earned before. Earned badges are kept for good (a broken streak doesn't take them back). */
export const newBadges = (s: Stats, have: Record<string, number>) => BADGES.filter((b) => !have[b.id] && b.test(s)).map((b) => b.id)
