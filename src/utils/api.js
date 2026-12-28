import { apiFetch } from './http.js'
// Only the six public endpoints allowed by the theme spec.
export const getConfig = (base) => apiFetch(base, '/api/config')
export const getServers = (base) => apiFetch(base, '/api/servers')
export const getServer = (base, id) => apiFetch(base, `/api/server?id=${encodeURIComponent(id)}`)
export const getHistory = (base, id, hours) =>
  apiFetch(base, `/api/history/all?id=${encodeURIComponent(id)}&hours=${hours}`)
export const saveThemeOptions = (base, themeOptions) =>
  apiFetch(base, '/api/theme_options', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ theme_options: themeOptions })
  })
