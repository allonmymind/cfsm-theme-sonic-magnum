import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// Runtime config injected at build time from env (GitHub Secrets in CI).
// Never hardcode a Worker address in the repo.
function runtimeMeta() {
  const esc = (s) => String(s || '').replace(/"/g, '&quot;')
  const tags = []
  if (process.env.API_BASE) tags.push(`<meta name="apiBase" content="${esc(process.env.API_BASE)}">`)
  if (process.env.BACKGROUND_IMAGE) tags.push(`<meta name="backgroundImage" content="${esc(process.env.BACKGROUND_IMAGE)}">`)
  const csp = []
  if (process.env.CSP_API) csp.push(`connect-src 'self' ${process.env.CSP_API}`)
  if (process.env.CSP_STATIC) csp.push(`img-src 'self' data: ${process.env.CSP_STATIC}`)
  if (csp.length) tags.push(`<meta http-equiv="Content-Security-Policy" content="${esc(csp.join('; '))}">`)
  return {
    name: 'runtime-meta',
    transformIndexHtml(html) {
      let out = html
      if (process.env.TITLE) out = out.replace(/<title>.*?<\/title>/, `<title>${esc(process.env.TITLE)}</title>`)
      if (tags.length) out = out.replace('</head>', tags.join('\n') + '\n</head>')
      return out
    }
  }
}

export default defineConfig({
  base: './',
  plugins: [vue(), runtimeMeta()],
  build: { assetsDir: 'assets', sourcemap: false }
})
