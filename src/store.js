import { reactive } from 'vue'
import { getApiBases, metaBackground } from './utils/config.js'
import { getConfig } from './utils/api.js'
import defaultBg from './assets/bg.webp'

export const store = reactive({
  bases: getApiBases(),
  config: null,          // first base config (site-level)
  configs: [],           // per-base config
  themeOptions: {},
  loaded: false,
  error: '',
  turnstileNeeded: false
})

let configPromise = null
// /api/config exactly once per base for the whole page lifecycle.
export function loadConfig() {
  if (configPromise) return configPromise
  configPromise = (async () => {
    const results = await Promise.all(store.bases.map(b => getConfig(b)))
    store.configs = results
    store.config = results[0] || {}
    store.themeOptions = (store.config && typeof store.config.theme_options === 'object' && store.config.theme_options) || {}
    document.title = store.config.site_title || document.title
    store.loaded = true
    return store.config
  })().catch(e => { store.error = e.message || String(e); throw e })
  return configPromise
}

// Background priority: backend appearance setting (if returned) >
// theme_options.background_url > build-time BACKGROUND_IMAGE meta > bundled default.
export function backgroundUrl() {
  const c = store.config || {}
  return c.background_image || c.backgroundImage || c.site_background ||
    store.themeOptions.background_url || metaBackground() || defaultBg
}
export function cardOpacity() {
  const v = Number(store.themeOptions.card_opacity)
  return v >= 0.2 && v <= 0.9 ? v : 0.5
}
