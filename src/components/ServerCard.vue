<template>
  <router-link :to="{ path: `/server/${server.id}`, query: { b: server._base } }" class="card glass">
    <div class="head">
      <span class="dot" :class="online ? 'on' : 'off'"></span>
      <span class="name">{{ server.name || server.id }}</span>
      <img v-if="server.region" class="flag" :src="`/flags/${String(server.region).toLowerCase()}.svg`" alt="" @error="e => e.target.style.display = 'none'">
      <span class="region">{{ server.region || '' }}</span>
      <span class="spacer"></span>
      <span v-if="price" class="price">{{ price }}</span>
    </div>
    <div class="meta">
      <span v-if="server.os">{{ server.os }}</span>
      <span v-if="server.server_group">{{ server.server_group }}</span>
      <span v-if="server.ip_v4 === '1'">IPv4</span>
      <span v-if="server.ip_v6 === '1'">IPv6</span>
      <span v-if="expire">到期 {{ expire }}</span>
    </div>

    <div class="row"><span>CPU</span><div class="bar grow"><div :style="{ width: cpu + '%', background: barColor(cpu) }"></div></div><b>{{ cpu.toFixed(1) }}%</b></div>
    <div class="row"><span>内存</span><div class="bar grow"><div :style="{ width: ramPct + '%', background: barColor(ramPct) }"></div></div><b>{{ fmtMB(server.ram_used) }} / {{ fmtMB(server.ram_total) }}</b></div>
    <div class="row"><span>磁盘</span><div class="bar grow"><div :style="{ width: diskPct + '%', background: barColor(diskPct) }"></div></div><b>{{ fmtMB(server.disk_used) }} / {{ fmtMB(server.disk_total) }}</b></div>

    <div class="grid">
      <span>↓ {{ fmtSpeed(server.net_in_speed) }}</span>
      <span>↑ {{ fmtSpeed(server.net_out_speed) }}</span>
      <span>流量 {{ fmtBytes((server.net_rx_monthly || 0) + (server.net_tx_monthly || 0)) }}</span>
      <span>负载 {{ server.load_avg || '-' }}</span>
      <span>进程 {{ server.processes ?? '-' }}</span>
      <span>在线 {{ fmtUptime(server.boot_time) }}</span>
    </div>

    <div v-if="pingRows.length" class="pings">
      <span v-for="p in pingRows" :key="p.label">{{ p.label }} {{ p.text }}<template v-if="p.loss"> / {{ p.loss }}</template></span>
    </div>
    <svg v-if="spark" class="spark" viewBox="0 0 100 24" preserveAspectRatio="none">
      <polyline :points="spark" fill="none" stroke="#7cc4ff" stroke-width="1.5" />
    </svg>
  </router-link>
</template>

<script setup>
import { computed } from 'vue'
import { isOnline, fmtBytes, fmtSpeed, fmtMB, pct, fmtUptime, pingText, priceText } from '../utils/format.js'

const props = defineProps({ server: Object, sysConfig: Object, config: Object })
const online = computed(() => isOnline(props.server))
const cpu = computed(() => Math.min(100, Number(props.server.cpu) || 0))
const ramPct = computed(() => pct(props.server.ram_used, props.server.ram_total))
const diskPct = computed(() => pct(props.server.disk_used, props.server.disk_total))
const price = computed(() => priceText(props.server, props.sysConfig))
const expire = computed(() => props.sysConfig?.show_expire === false ? '' : (props.server.expire_date || ''))
const barColor = (v) => v > 85 ? '#ff5a5a' : v > 65 ? '#ffb84d' : '#4dd0a6'

const pingRows = computed(() => {
  const s = props.server, c = props.config || {}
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
  return defs
    .map(([label, p, l]) => ({ label, text: pingText(p), loss: pingText(l, '%') }))
    .filter(r => r.text !== null)
})

// Sparkline only from list window arrays; never fetch history per card.
const spark = computed(() => {
  if (props.sysConfig?.show_three_net_details !== true) return ''
  const pts = (props.server.ping || []).map(p => p.ct).filter(v => typeof v === 'number')
  if (pts.length < 2) return ''
  const max = Math.max(...pts, 1)
  return pts.map((v, i) => `${(i / (pts.length - 1)) * 100},${23 - (v / max) * 21}`).join(' ')
})
</script>

<style scoped>
.card { display: block; color: #fff; padding: 16px 18px; }
.head { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; }
.dot { width: 10px; height: 10px; border-radius: 50%; flex: none; }
.dot.on { background: #4dd0a6; box-shadow: 0 0 8px #4dd0a6; }
.dot.off { background: #ff5a5a; }
.name { font-weight: 700; font-size: 17px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.flag { width: 20px; height: 14px; object-fit: cover; border-radius: 2px; }
.region { opacity: .8; font-size: 13px; }
.spacer { flex: 1; }
.price { font-size: 13px; opacity: .9; }
.meta { display: flex; gap: 10px; flex-wrap: wrap; font-size: 12px; opacity: .8; margin-bottom: 12px; }
.row { display: flex; align-items: center; gap: 10px; font-size: 13px; margin: 7px 0; }
.row span { width: 32px; flex: none; opacity: .85; }
.row b { font-weight: 500; min-width: 118px; text-align: right; }
.grow { flex: 1; }
.grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px 10px; font-size: 12.5px; opacity: .92; margin-top: 12px; }
.pings { display: flex; gap: 12px; flex-wrap: wrap; font-size: 12.5px; margin-top: 10px; opacity: .92; }
.spark { width: 100%; height: 24px; margin-top: 10px; }
</style>
