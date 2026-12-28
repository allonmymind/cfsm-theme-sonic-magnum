<template>
  <router-link to="/" class="back glass">← 返回列表</router-link>
  <div v-if="error" class="glass notice">加载失败：{{ error }}</div>
  <template v-else-if="server">
    <section class="glass panel">
      <h2>
        <span class="dot" :class="online ? 'on' : 'off'"></span>
        {{ server.name || server.id }}
        <small>{{ server.region || '' }} {{ server.server_group || '' }}</small>
      </h2>
      <div class="info">
        <span v-if="server.os">系统 {{ server.os }}</span>
        <span v-if="server.arch">架构 {{ server.arch }}</span>
        <span v-if="server.kernel_version">内核 {{ server.kernel_version }}</span>
        <span v-if="server.cpu_info">CPU {{ server.cpu_info }} × {{ server.cpu_cores || '-' }}</span>
        <span>负载 {{ server.load_avg || '-' }}</span>
        <span>进程 {{ server.processes ?? '-' }} · TCP {{ server.tcp_conn ?? '-' }} · UDP {{ server.udp_conn ?? '-' }}</span>
        <span>在线时长 {{ fmtUptime(server.boot_time) }}</span>
        <span v-if="price">{{ price }}</span>
        <span v-if="server.expire_date">到期 {{ server.expire_date }}</span>
        <span v-if="server.tags">标签 {{ server.tags }}</span>
      </div>
      <div class="row"><span>CPU</span><div class="bar grow"><div :style="{ width: cpu + '%', background: '#4dd0a6' }"></div></div><b>{{ cpu.toFixed(1) }}%</b></div>
      <div class="row"><span>内存</span><div class="bar grow"><div :style="{ width: ramPct + '%', background: '#7cc4ff' }"></div></div><b>{{ fmtMB(server.ram_used) }} / {{ fmtMB(server.ram_total) }}</b></div>
      <div v-if="server.swap_total" class="row"><span>Swap</span><div class="bar grow"><div :style="{ width: pct(server.swap_used, server.swap_total) + '%', background: '#c792ff' }"></div></div><b>{{ fmtMB(server.swap_used) }} / {{ fmtMB(server.swap_total) }}</b></div>
      <div class="row"><span>磁盘</span><div class="bar grow"><div :style="{ width: diskPct + '%', background: '#ffb84d' }"></div></div><b>{{ fmtMB(server.disk_used) }} / {{ fmtMB(server.disk_total) }}</b></div>
      <div class="info">
        <span>↓ {{ fmtSpeed(server.net_in_speed) }} ↑ {{ fmtSpeed(server.net_out_speed) }}</span>
        <span>本月 ↓ {{ fmtBytes(server.net_rx_monthly) }} ↑ {{ fmtBytes(server.net_tx_monthly) }}</span>
        <span v-if="server.disk">磁盘IO 读 {{ fmtSpeed(server.disk.read_bps) }} 写 {{ fmtSpeed(server.disk.write_bps) }} · util {{ server.disk.util }}%</span>
        <span v-for="g in gpus" :key="g.id">GPU {{ g.name }} {{ g.info ?? '-' }}%</span>
      </div>
      <div v-if="pingRows.length" class="pings">
        <span v-for="p in pingRows" :key="p.label">{{ p.label }} {{ p.text }}<template v-if="p.loss"> / 丢包 {{ p.loss }}</template></span>
      </div>
    </section>

    <section class="glass panel">
      <div class="chart-head">
        <h3>历史曲线</h3>
        <select v-model.number="hours" @change="loadHistory">
          <option v-for="h in hourOptions" :key="h.v" :value="h.v">{{ h.label }}</option>
        </select>
      </div>
      <svg v-if="cpuLine" class="chart" viewBox="0 0 100 36" preserveAspectRatio="none">
        <polyline :points="cpuLine" fill="none" stroke="#4dd0a6" stroke-width="0.7" />
        <polyline v-if="ramLine" :points="ramLine" fill="none" stroke="#7cc4ff" stroke-width="0.7" />
        <polyline v-if="pingLine" :points="pingLine" fill="none" stroke="#ffb84d" stroke-width="0.7" />
      </svg>
      <div class="legend"><span class="lg cpu">CPU %</span><span class="lg ram">内存 %</span><span v-if="pingLine" class="lg ping">{{ pingLabel }} 延时</span></div>
      <div v-if="!history.length" class="muted">暂无历史数据</div>
    </section>
  </template>
  <div v-else class="glass notice">加载中…</div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRoute } from 'vue-router'
import { store } from '../store.js'
import { getServer, getHistory } from '../utils/api.js'
import { createWsManager } from '../composables/useWs.js'
import { isOnline, fmtBytes, fmtSpeed, fmtMB, pct, fmtUptime, pingText, parseGpu, priceText } from '../utils/format.js'

const route = useRoute()
const id = route.params.id
const baseIdx = Math.min(Number(route.query.b) || 0, store.bases.length - 1)
const base = store.bases[baseIdx]
const server = ref(null)
const history = ref([])
const error = ref('')
const hours = ref(0.167)
const hourOptions = [
  { v: 0.167, label: '10分钟' }, { v: 0.5, label: '30分钟' }, { v: 1, label: '1小时' },
  { v: 6, label: '6小时' }, { v: 12, label: '12小时' }, { v: 24, label: '24小时' },
  { v: 48, label: '48小时' }, { v: 96, label: '96小时' }, { v: 168, label: '7天' }
]
let manager = null

const online = computed(() => isOnline(server.value))
const cpu = computed(() => Math.min(100, Number(server.value?.cpu) || 0))
const ramPct = computed(() => pct(server.value?.ram_used, server.value?.ram_total))
const diskPct = computed(() => pct(server.value?.disk_used, server.value?.disk_total))
const gpus = computed(() => parseGpu(server.value?.gpu_info))
const price = computed(() => server.value ? priceText(server.value, server.value.sysConfig) : '')

const pingRows = computed(() => {
  const s = server.value || {}, c = store.configs[baseIdx] || store.config || {}
  const defs = [
    [c.custom_ct_name || '电信', s.ping_ct, s.loss_ct],
    [c.custom_cu_name || '联通', s.ping_cu, s.loss_cu],
    [c.custom_cm_name || '移动', s.ping_cm, s.loss_cm],
    [c.custom_bd_name || 'BGP', s.ping_bd, s.loss_bd],
    [c.node_1_name || 'Node 1', s.ping_node_1, s.loss_node_1],
    [c.node_2_name || 'Node 2', s.ping_node_2, s.loss_node_2],
    [c.node_3_name || 'Node 3', s.ping_node_3, s.loss_node_3],
    [c.node_4_name || 'Node 4', s.ping_node_4, s.loss_node_4]
  ]
  return defs.map(([label, p, l]) => ({ label, text: pingText(p), loss: pingText(l, '%') }))
    .filter(r => r.text !== null)
})

function line(values, max) {
  const pts = values.map((v, i) => [i, v]).filter(([, v]) => typeof v === 'number')
  if (pts.length < 2) return ''
  const n = values.length - 1 || 1
  return pts.map(([i, v]) => `${(i / n) * 100},${35 - Math.min(1, v / max) * 33}`).join(' ')
}
const cpuLine = computed(() => line(history.value.map(r => Number(r.cpu)), 100))
const ramLine = computed(() => line(history.value.map(r => r.ram_total ? (r.ram_used / r.ram_total) * 100 : null), 100))
const pingKey = computed(() => {
  for (const k of ['ping_ct', 'ping_cu', 'ping_cm', 'ping_bd']) {
    if (history.value.some(r => typeof r[k] === 'number')) return k
  }
  return ''
})
const pingLabel = computed(() => ({ ping_ct: '电信', ping_cu: '联通', ping_cm: '移动', ping_bd: 'BGP' }[pingKey.value] || ''))
const pingLine = computed(() => {
  if (!pingKey.value) return ''
  const vals = history.value.map(r => typeof r[pingKey.value] === 'number' ? r[pingKey.value] : null)
  return line(vals, Math.max(...vals.filter(v => v !== null), 1))
})

async function loadHistory() {
  try { history.value = await getHistory(base, id, hours.value) || [] }
  catch (e) { error.value = e.message }
}
function connectWs() {
  stopWs()
  manager = createWsManager({
    base, subscribe: id,
    timeoutMinutes: Number(store.configs[baseIdx]?.frontend_ws_timeout_minutes) || 0,
    onBatch: (batch) => { const p = batch.get(id); if (p && server.value) Object.assign(server.value, p) },
    onTimeoutAsk: (resume) => window.dispatchEvent(new CustomEvent('cfsm-ws-timeout', { detail: resume }))
  })
  manager.connect()
}
function stopWs() { manager?.stop(); manager = null }
async function onVisibility() {
  if (document.hidden) { stopWs(); return }
  try { const fresh = await getServer(base, id); if (fresh) server.value = { ...server.value, ...fresh } } catch {}
  connectWs()
}

onMounted(async () => {
  try {
    server.value = await getServer(base, id)
    await loadHistory()
    connectWs()
  } catch (e) { error.value = e.message }
  document.addEventListener('visibilitychange', onVisibility)
})
onUnmounted(() => { stopWs(); document.removeEventListener('visibilitychange', onVisibility) })
</script>

<style scoped>
.back { display: inline-block; color: #fff; padding: 8px 16px; margin-bottom: 16px; }
.notice { padding: 18px; }
.panel { padding: 18px; margin-bottom: 16px; }
h2 { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; }
h2 small { font-size: 13px; opacity: .8; font-weight: 400; }
.dot { width: 11px; height: 11px; border-radius: 50%; }
.dot.on { background: #4dd0a6; box-shadow: 0 0 8px #4dd0a6; }
.dot.off { background: #ff5a5a; }
.info { display: flex; gap: 8px 20px; flex-wrap: wrap; font-size: 13px; opacity: .92; margin: 10px 0; }
.row { display: flex; align-items: center; gap: 10px; font-size: 13px; margin: 8px 0; }
.row span { width: 40px; flex: none; opacity: .85; }
.row b { font-weight: 500; min-width: 150px; text-align: right; }
.grow { flex: 1; }
.pings { display: flex; gap: 14px; flex-wrap: wrap; font-size: 13px; margin-top: 10px; }
.chart-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
.chart { width: 100%; height: 180px; }
.legend { display: flex; gap: 18px; font-size: 12.5px; margin-top: 8px; }
.lg.cpu { color: #4dd0a6; } .lg.ram { color: #7cc4ff; } .lg.ping { color: #ffb84d; }
.muted { opacity: .75; font-size: 13px; }
</style>
