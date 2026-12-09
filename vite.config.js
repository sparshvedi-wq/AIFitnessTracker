import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Published web pages may only run Tally's own code and talk to Tally's own
// server. The one inline script (the theme) is allowed by its exact contents.
const contentSecurityPolicy = {
  name: 'tally-content-security-policy',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler(html) {
      const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
        ([, code]) => `'sha256-${createHash('sha256').update(code.replace(/\r\n/g, '\n')).digest('base64')}'`,
      )
      const policy = [
        "default-src 'self'",
        `script-src 'self' ${hashes.join(' ')}`,
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob:",
        "font-src 'self' data:",
        "connect-src 'self'",
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'self'",
      ].join('; ')
      return html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`)
    },
  },
}

// The browser only finds the fonts once the app has drawn its first words, so
// ask for the two everyone needs (English letters) alongside the code instead.
const preloadFonts = () => {
  let base = '/'
  return {
    name: 'tally-preload-fonts',
    apply: 'build',
    configResolved(config) {
      base = config.base
    },
    transformIndexHtml: {
      order: 'post',
      handler(html, { bundle }) {
        const fonts = Object.keys(bundle || {}).filter((file) =>
          /\/(fraunces-latin-full|hanken-grotesk-latin-wght)-normal-[\w-]+\.woff2$/.test(file),
        )
        const tags = fonts.map((file) => ({
          tag: 'link',
          attrs: { rel: 'preload', href: base + file, as: 'font', type: 'font/woff2', crossorigin: '' },
          injectTo: 'head',
        }))
        return { html, tags }
      },
    },
  }
}

// Testing tools exist only in development. A release build that still holds
// one of their labels fails, so none can reach the store or the website.
const TESTING_LABELS = [
  'Exit setup for testing',
  'Testing tools',
  'Sample history',
  'Reset test run',
  'test photos',
  'nothing is charged',
  'No trial starts',
]
const noTestingTools = {
  name: 'tally-no-testing-tools',
  apply: 'build',
  generateBundle(_options, bundle) {
    for (const file of Object.values(bundle)) {
      const text = file.type === 'chunk' ? file.code : null
      const found = text && TESTING_LABELS.find((label) => text.includes(label))
      if (found) this.error(`A testing tool reached the release build: "${found}" in ${file.fileName}`)
    }
  },
}

// https://vitejs.dev/config/
export default defineConfig(({ command, mode }) => ({
  ...(mode === 'native' ? {
    base: './',
    build: {
      modulePreload: false,
      cssCodeSplit: false,
      assetsInlineLimit: Number.MAX_SAFE_INTEGER,
      rollupOptions: { output: { format: 'iife', inlineDynamicImports: true } },
    },
  } : {}),
  // The packaged phone app runs from a file address, where 'self' has no meaning.
  plugins: [react(), noTestingTools, mode !== 'native' && contentSecurityPolicy, mode !== 'native' && preloadFonts()],
  resolve: {
    // Development test photos stay out of production builds entirely.
    alias:
      command === 'build'
        ? [
            {
              find: /^.*\/photo-demo\.js$/,
              replacement: fileURLToPath(new URL('./src/lib/photo-demo.stub.js', import.meta.url)),
            },
          ]
        : [],
  },
  // strictPort so we fail loudly instead of silently picking another port.
  server: {
    port: 5182,
    strictPort: true,
    proxy: {
      '/api': { target: 'http://127.0.0.1:3010', changeOrigin: false, timeout: 120000, proxyTimeout: 120000 },
    },
  },
}))
