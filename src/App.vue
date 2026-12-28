<template>
  <div class="bg" :style="{ backgroundImage: `url(${bg})` }"></div>
  <div class="wrap" :style="{ '--card-opacity': opacity }">
    <header class="top glass">
      <router-link to="/" class="title">{{ store.config?.site_title || 'Server Monitor' }}</router-link>
      <span class="spacer"></span>
      <button @click="showSettings = !showSettings">主题设置</button>
      <a class="admin" href="/admin#/admin">管理</a>
    </header>

    <section v-if="showSettings" class="glass settings">
      <label>背景图 URL（留空用默认四驱兄弟壁纸；后台外观背景优先）
        <input v-model="bgInput" placeholder="https://...">
      </label>
      <label>卡片不透明度 {{ opacityInput }}
        <input type="range" min="0.2" max="0.9" step="0.05" v-model.number="opacityInput">
      </label>
      <button @click="saveSettings" :disabled="saving">{{ saving ? '保存中…' : '保存到服务端' }}</button>
      <span v-if="saveMsg" class="muted">{{ saveMsg }}</span>
      <span class="muted">保存需已登录（JWT），配置存 theme_options。</span>
    </section>

    <div v-if="store.error" class="glass notice">加载失败：{{ store.error }}</div>
    <div v-if="turnstileShow" class="glass notice">
      <div>请完成人机验证</div>
      <div ref="tsEl"></div>
    </div>
    <div v-if="wsAsk" class="glass notice">
      实时连接已达到时长上限。
      <button @click="continueWs">继续连接</button>
      <button @click="wsAsk = null">不再连接</button>
    </div>

    <router-view v-if="store.loaded && !turnstileShow" />
    <div v-else-if="!store.error && !turnstileShow" class="glass notice">加载中…</div>

    <footer class="foot">
      <a href="https://github.com/huilang-me/CF-Server-Monitor/" target="_blank" rel="noopener"
         :title="store.config?.version || ''">Powered by CF Server Monitor</a>
    </footer>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, nextTick } from 'vue'
import { store, loadConfig, backgroundUrl, cardOpacity } from './store.js'
import { saveThemeOptions } from './utils/api.js'
import { setTurnstileToken } from './utils/http.js'

const bg = computed(() => backgroundUrl())
const opacity = computed(() => cardOpacity())
const showSettings = ref(false)
const bgInput = ref('')
const opacityInput = ref(0.5)
const saving = ref(false)
const saveMsg = ref('')
const turnstileShow = ref(false)
const tsEl = ref(null)
const wsAsk = ref(null)

window.addEventListener('cfsm-ws-timeout', (e) => { wsAsk.value = e.detail })
function continueWs() { const f = wsAsk.value; wsAsk.value = null; f && f() }

async function renderTurnstile() {
  const key = store.config?.turnstile_site_key
  if (!key) return
  turnstileShow.value = true
  await nextTick()
  const render = () => {
    window.turnstile.render(tsEl.value, {
      sitekey: key,
      callback: (token) => { setTurnstileToken(token); turnstileShow.value = false }
    })
  }
  if (window.turnstile) return render()
  const s = document.createElement('script')
  s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
  s.onload = render
  document.head.appendChild(s)
}

onMounted(async () => {
  try {
    await loadConfig()
    bgInput.value = store.themeOptions.background_url || ''
    opacityInput.value = cardOpacity()
    const c = store.config
    // Only when enabled and no cached verified credential.
    if (c.turnstile_enabled === true && !localStorage.getItem('turnstile_verified') && !c.verified) {
      await renderTurnstile()
    }
  } catch { /* error shown via store.error */ }
})
window.addEventListener('cfsm-turnstile-reverify', () => {
  if (store.config?.turnstile_enabled === true) renderTurnstile()
})

async function saveSettings() {
  saving.value = true; saveMsg.value = ''
  const next = { ...store.themeOptions, background_url: bgInput.value.trim(), card_opacity: opacityInput.value }
  try {
    const saved = await saveThemeOptions(store.bases[0], next)
    store.themeOptions = saved?.theme_options || next
    saveMsg.value = '已保存'
  } catch (e) {
    saveMsg.value = '保存失败：' + e.message + '（需先在后台登录）'
  } finally { saving.value = false }
}
</script>

<style scoped>
.wrap { max-width: 1280px; margin: 0 auto; padding: 16px; min-height: 100vh; display: flex; flex-direction: column; }
.top { display: flex; align-items: center; gap: 12px; padding: 12px 18px; margin-bottom: 16px; }
.title { color: #fff; font-size: 20px; font-weight: 700; }
.spacer { flex: 1; }
.admin { color: #fff; }
.settings { padding: 16px 18px; margin-bottom: 16px; display: flex; flex-direction: column; gap: 12px; }
.settings label { display: flex; flex-direction: column; gap: 6px; font-size: 14px; }
.notice { padding: 18px; margin-bottom: 16px; display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
.muted { opacity: .75; font-size: 13px; }
.foot { margin-top: auto; text-align: center; padding: 20px 0 6px; font-size: 13px; }
.foot a { color: rgba(255,255,255,.85); text-shadow: 0 1px 4px rgba(0,0,0,.6); }
</style>
