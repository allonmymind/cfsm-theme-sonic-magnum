export const isOnline = (s) => s && (Date.now() - Number(s.last_updated || 0)) < 5 * 60 * 1000
export function fmtBytes(n) {
  n = Number(n) || 0
  const u = ['B', 'KB', 'MB', 'GB', 'TB', 'PB']
  let i = 0
  while (n >= 1024 && i < u.length - 1) { n /= 1024; i++ }
  return `${n.toFixed(n >= 100 ? 0 : 1)} ${u[i]}`
}
export const fmtSpeed = (n) => fmtBytes(n) + '/s'
export const fmtMB = (mb) => fmtBytes((Number(mb) || 0) * 1024 * 1024)
export const pct = (used, total) => total > 0 ? Math.min(100, (used / total) * 100) : 0
export function fmtUptime(boot) {
  const t = Number(boot)
  if (!t) return '-'
  let s = Math.floor((Date.now() - t) / 1000)
  if (s < 0) return '-'
  const d = Math.floor(s / 86400); s %= 86400
  const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60)
  return d > 0 ? `${d}天 ${h}时` : `${h}时 ${m}分`
}
// ping/loss tri-state: false/undefined = not configured (hide), null = timeout, 0 = valid.
export function pingText(v, unit = 'ms') {
  if (v === false || v === undefined) return null
  if (v === null) return '超时'
  return `${Number(v).toFixed(unit === '%' ? 1 : 0)}${unit}`
}
export function parseGpu(g) {
  if (!g) return []
  if (Array.isArray(g)) return g
  try { const p = JSON.parse(g); return Array.isArray(p) ? p : [] } catch { return [] }
}
export function priceText(s, sysConfig) {
  if (sysConfig && sysConfig.show_price === false) return ''
  const p = String(s.price ?? '').trim()
  if (!p) return ''
  if (p === '0' || p === '-1') return '免费'
  const cycle = { month: '/月', year: '/年', quarter: '/季', half_year: '/半年' }[s.billing_cycle] || ''
  return `${s.currency || ''}${p}${cycle}`
}
