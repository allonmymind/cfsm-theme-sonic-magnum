// fetch wrapper: JWT + Turnstile headers, 401/403 handling per spec.
let turnstileToken = ''
export const setTurnstileToken = (t) => { turnstileToken = t || '' }
export const getTurnstileToken = () => turnstileToken

export function authHeaders(extra = {}) {
  const h = { ...extra }
  const jwt = localStorage.getItem('jwt_token')
  if (jwt) h['Authorization'] = `Bearer ${jwt}`
  const verified = localStorage.getItem('turnstile_verified')
  if (verified) h['X-Turnstile-Verified'] = verified
  else if (turnstileToken) h['X-Turnstile-Token'] = turnstileToken
  return h
}

let redirected401 = false
export async function apiFetch(base, path, options = {}) {
  const res = await fetch(base + path, { ...options, headers: authHeaders(options.headers || {}) })
  // Cache verified credential whenever a response carries it.
  try {
    const clone = res.clone()
    const data = await clone.json().catch(() => null)
    if (data && data.turnstile_verified) localStorage.setItem('turnstile_verified', data.turnstile_verified)
    if (res.ok) return data
    const err = new Error(data?.error || `HTTP ${res.status}`)
    err.status = res.status
    throw err
  } catch (e) {
    if (e.status === 401) {
      localStorage.removeItem('jwt_token')
      if (!redirected401) {
        redirected401 = true
        // Login is handled by the built-in theme; do not reload-loop.
        window.location.href = '/admin#/admin'
      }
    }
    if (e.status === 403) {
      localStorage.removeItem('turnstile_verified')
      turnstileToken = ''
      window.dispatchEvent(new CustomEvent('cfsm-turnstile-reverify'))
    }
    throw e
  }
}
