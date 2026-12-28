// WebSocket manager: exponential backoff (max 5), visibility stop,
// frontend_ws_timeout_minutes, 1s render throttle with incremental merge.
export function createWsManager({ base, subscribe, ids, timeoutMinutes, onBatch, onTimeoutAsk }) {
  let ws = null, closed = false, retries = 0, timer = null, timeoutTimer = null
  let pending = new Map() // serverId -> merged partial
  let flushTimer = null

  function flush() {
    flushTimer = null
    if (!pending.size) return
    const batch = pending
    pending = new Map()
    onBatch(batch)
  }
  function queue(updates) {
    for (const u of updates || []) {
      const cur = pending.get(u.serverId) || {}
      for (const sample of u.samples || []) {
        const data = sample.data || sample.payload || sample.metrics || {}
        // Incremental merge: overwrite known fields, keep missing ones.
        for (const [k, v] of Object.entries(data)) if (v !== undefined) cur[k] = v
        if (sample.ts) cur.last_updated = sample.ts
      }
      pending.set(u.serverId, cur)
    }
    if (!flushTimer) flushTimer = setTimeout(flush, 1000) // at most 1 render/sec
  }

  function connect() {
    if (closed || document.hidden) return
    const url = new URL(base + '/api/ws')
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
    url.searchParams.set('subscribe', subscribe)
    if (url.host !== location.host) {
      const jwt = localStorage.getItem('jwt_token')
      if (jwt) url.searchParams.set('token', jwt)
    }
    ws = new WebSocket(url.toString())
    ws.onopen = () => {
      retries = 0
      if (subscribe === 'all') ws.send(JSON.stringify({ type: 'subscribe', scope: 'all', ids: ids || [] }))
      if (timeoutMinutes > 0) {
        clearTimeout(timeoutTimer)
        timeoutTimer = setTimeout(() => {
          stop()
          onTimeoutAsk && onTimeoutAsk(() => { closed = false; connect() })
        }, timeoutMinutes * 60 * 1000)
      }
    }
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data)
        if (msg.type === 'batchUpdate') queue(msg.updates)
      } catch { /* ignore non-JSON */ }
    }
    ws.onclose = () => {
      clearTimeout(timeoutTimer)
      if (closed || document.hidden) return
      if (retries >= 5) return
      const delay = Math.min(30000, 1000 * 2 ** retries++)
      timer = setTimeout(connect, delay)
    }
    ws.onerror = () => { try { ws.close() } catch {} }
  }
  function stop() {
    closed = true
    clearTimeout(timer); clearTimeout(timeoutTimer); clearTimeout(flushTimer)
    if (ws) { ws.onclose = null; try { ws.close() } catch {} ws = null }
  }
  return { connect, stop }
}
