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
  plugins: [react(), mode !== 'native' && contentSecurityPolicy],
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
