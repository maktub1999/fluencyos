/** Short interval label for rating buttons: "<1 min", "10 min", "3 h", "4 d", "2 mês". */
export function formatInterval(ms: number): string {
  const min = ms / 60000
  if (min < 1) return '<1 min'
  if (min < 60) return `${Math.round(min)} min`
  const h = min / 60
  if (h < 24) return `${Math.round(h)} h`
  const d = h / 24
  if (d < 30) return `${Math.round(d)} d`
  return `${Math.round(d / 30)} mês`
}

export function formatWhen(d: Date, now = new Date()): string {
  const ms = d.getTime() - now.getTime()
  if (ms <= 0) return 'agora'
  return `em ${formatInterval(ms)}`
}
