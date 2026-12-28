// apiBase: HTML meta (comma separated, multi-site) or same origin.
export function getApiBases() {
  const meta = document.querySelector('meta[name="apiBase"]')
  const raw = meta?.getAttribute('content')?.trim()
  if (raw) return raw.split(',').map(s => s.trim().replace(/\/$/, '')).filter(Boolean)
  return [window.location.origin]
}
export function metaBackground() {
  return document.querySelector('meta[name="backgroundImage"]')?.getAttribute('content')?.trim() || ''
}
