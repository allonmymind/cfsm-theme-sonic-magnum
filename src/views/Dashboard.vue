<template>
  <section class="stats glass" v-if="stats">
    <span>总计 <b>{{ stats.total }}</b></span>
    <span>在线 <b class="on">{{ stats.online }}</b></span>
    <span>离线 <b class="off">{{ stats.offline }}</b></span>
    <span>↓ {{ fmtSpeed(stats.globalSpeedIn) }}</span>
    <span>↑ {{ fmtSpeed(stats.globalSpeedOut) }}</span>
    <span>总流量 {{ fmtBytes((stats.globalNetRx || 0) + (stats.globalNetTx || 0)) }}</span>
  </section>
  <div v-if="error" class="glass notice">列表加载失败：{{ error }}</div>
  <div v-else-if="!loaded" class="glass notice">加载中…</div>
  <div v-else-if="!servers.length" class="glass notice">暂无服务器</div>
  <main class="grid">
    <ServerCard v-for="s in servers" :key="s._base + ':' + s.id" :server="s"
      :sys-config="sysConfigs[s._base]" :config="store.configs[s._base] || store.config" />
  </main>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import ServerCard from '../components/ServerCard.vue'
import { store } from '../store.js'
import { getServers } from '../utils/api.js'
import { createWsManager } from '../composables/useWs.js'
import { fmtBytes, fmtSpeed } from '../utils/format.js'

const servers = ref([])
const stats = ref(null)
const sysConfigs = ref([])
const loaded = ref(false)
const error = ref('')
let managers = []

function applyBatch(batch) {
  for (const s of servers.value) {
    const patch = batch.get(s.id)
    if (patch) Object.assign(s, patch)
  }
}

async function loadAndConnect() {
  // /api/servers once per base; afterwards WS only. No polling.
  const results = await Promise.all(store.bases.map(b => getServers(b)))
  const all = []
  const agg = { total: 0, online: 0, offline: 0, globalSpeedIn: 0, globalSpeedOut: 0, globalNetRx: 0, globalNetTx: 0 }
  results.forEach((r, i) => {
    sysConfigs.value[i] = r.sysConfig || {}
    for (const s of r.servers || []) all.push({ ...s, _base: i })
    const st = r.stats || {}
    for (const k of Object.keys(agg)) agg[k] += Number(st[k]) || 0
  })
  servers.value = all
  stats.value = agg
  loaded.value = true
  connectWs(results)
}

function connectWs(results) {
  stopWs()
  managers = store.bases.map((base, i) => {
    const ids = (results[i].servers || []).map(s => s.id)
    const m = createWsManager({
      base, subscribe: 'all', ids,
      timeoutMinutes: Number(store.configs[i]?.frontend_ws_timeout_minutes) || 0,
      onBatch: applyBatch,
      onTimeoutAsk: (resume) => window.dispatchEvent(new CustomEvent('cfsm-ws-timeout', { detail: resume }))
    })
    m.connect()
    return m
  })
}
function stopWs() { managers.forEach(m => m.stop()); managers = [] }

let lastResults = null
async function onVisibility() {
  if (document.hidden) { stopWs(); return }
  // Visible again: one REST refresh, then reconnect WS.
  try {
    const results = await Promise.all(store.bases.map(b => getServers(b)))
    lastResults = results
    const byId = new Map()
    results.forEach((r, i) => (r.servers || []).forEach(s => byId.set(i + ':' + s.id, s)))
    for (const s of servers.value) {
      const fresh = byId.get(s._base + ':' + s.id)
      if (fresh) Object.assign(s, fresh)
    }
    connectWs(results)
  } catch { /* keep static data */ }
}

onMounted(async () => {
  try { await loadAndConnect() } catch (e) { error.value = e.message }
  document.addEventListener('visibilitychange', onVisibility)
})
onUnmounted(() => {
  stopWs()
  document.removeEventListener('visibilitychange', onVisibility)
})
</script>

<style scoped>
.stats { display: flex; gap: 22px; flex-wrap: wrap; padding: 14px 18px; margin-bottom: 16px; font-size: 14px; }
.stats .on { color: #4dd0a6; } .stats .off { color: #ff5a5a; }
.notice { padding: 18px; margin-bottom: 16px; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(360px, 1fr)); gap: 16px; }
@media (max-width: 480px) { .grid { grid-template-columns: 1fr; } }
</style>
