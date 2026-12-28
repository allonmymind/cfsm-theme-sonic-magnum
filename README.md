# CFSM Theme · Sonic & Magnum（四驱兄弟）

CF-Server-Monitor 第三方主题：四驱兄弟壁纸全屏背景 + 玻璃拟态深色卡片
（rgba(30,30,35,0.5) + backdrop blur 14px saturate 1.4、圆角 12px、白字）。

## 背景图优先级（重要）

规范要求站点背景由后台外观设置控制、主题不得写死。本主题按以下顺序取背景：

1. `/api/config` 返回的后台背景字段（`background_image` 等，如有）
2. `theme_options.background_url`（主题设置里可改，保存需登录）
3. 构建时 Secrets 注入的 `BACKGROUND_IMAGE`
4. 打包在 assets 里的默认四驱兄弟壁纸

也就是说壁纸只是默认值；你在后台外观里设了背景，或在主题设置里填了 URL，就会覆盖它。

## 数据规则

严格按 theme-ai-prompt.md：只用 `/api/config`（一次）、`/api/servers`（首页一次）、
`/api/server`、`/api/history/all`、`/api/ws`、`/api/theme_options`；
无轮询，实时走 WS batchUpdate 增量合并 + 1 秒节流渲染；
页面隐藏关 WS，可见补一次 REST 再重连；断线指数退避（最多 5 次）；
`frontend_ws_timeout_minutes` 到时询问是否继续。

## 构建

```bash
npm install
npm run build            # 同源部署，产物 dist/index.html + dist/assets/
API_BASE=https://your-worker.example.com npm run build:github-page   # 纯静态跨域
```

跨域部署时每个 Worker 需设环境变量 `CORS_ALLOWED_ORIGINS`（纯 origin、逗号分隔）。

## GitHub Actions

`.github/workflows/build.yml`：push main/master 或手动触发时构建，
产物以追加提交方式推到 `dist` 分支（保留历史、不 force push），
提交信息沿用源码 commit 说明。运行时配置全部走仓库 Secrets：
`API_BASE`、`TITLE`、`BACKGROUND_IMAGE`、`CSP_API`、`CSP_STATIC`。
使用前在仓库 Settings → Pages 选 `dist` 分支为托管源，并开启 Actions 写权限。

## 未实测项

公开/私有 × Turnstile 开/关四种组合未经真实实例验证（开发时无可用实例），
部署后请按 theme-ai-prompt.md 第五节逐项验证。

## 本地预览

仓库附带 `preview-mock.mjs`：零依赖 Node mock 后端，同源 serve `dist/`
并模拟 `/api/config`、`/api/servers`、`/api/server`、`/api/history/all`、
WS `/api/ws`、`/api/theme_options`，方便本地看效果：

```bash
npm install && npm run build
node preview-mock.mjs
# 打开 http://127.0.0.1:4173/
```

封面图：`docs/cover.png`。
