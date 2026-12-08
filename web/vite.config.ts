import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig, type Plugin } from 'vite'

const localApi = 'http://127.0.0.1:8090'

/**
 * Writes dist/sw.js: the service worker in sw/sw.js, told which files make up the first screen
 * (index.html and every script and stylesheet it links), plus the alert notification click
 * handler from public/alerts-worker.js so one worker does both jobs.
 */
function serviceWorker(): Plugin {
  return {
    name: 'floodwatch-service-worker',
    apply: 'build',
    writeBundle(options, bundle) {
      const dir = options.dir ?? 'dist'
      const alerts = readFileSync(join(import.meta.dirname, 'public/alerts-worker.js'), 'utf8')
      // The class gate must handle every navigation; keep only notification clicks.
      if (process.env.VITE_CLASS_DEMO === 'true') {
        writeFileSync(join(dir, 'sw.js'), alerts)
        return
      }
      const html = bundle['index.html']
      const source = html && html.type === 'asset' ? String(html.source) : ''
      const linked = [...source.matchAll(/(?:src|href)="\/(assets\/[^"]+)"/g)].map((match) => '/' + match[1])
      const precache = ['/', ...new Set(linked)]
      const version = createHash('sha256').update(Object.keys(bundle).sort().join('\n')).digest('hex').slice(0, 12)
      const worker = readFileSync(join(import.meta.dirname, 'sw/sw.js'), 'utf8')
      writeFileSync(
        join(dir, 'sw.js'),
        `const VERSION = ${JSON.stringify(version)}\nconst PRECACHE = ${JSON.stringify(precache)}\n\n${worker}\n${alerts}`,
      )
    },
  }
}

/**
 * The app's stylesheet must not hold up the loading screen in index.html (it has its own inline
 * styles), so it is loaded as a non-blocking stylesheet; main.tsx waits for it before React draws.
 */
function nonBlockingCss(): Plugin {
  return {
    name: 'floodwatch-non-blocking-css',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: (html) =>
        html.replace(
          /<link rel="stylesheet" crossorigin href="(\/assets\/[^"]+\.css)">/g,
          `<link rel="stylesheet" crossorigin href="$1" media="print" onload="this.media='all'">`,
        ),
    },
  }
}

// envDir '..' makes Vite read the shared floodwatch/.env (only VITE_* variables reach the browser)
export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), nonBlockingCss(), serviceWorker()],
    envDir: '..',
    build: {
      /* Every browser that runs the app supports ES2022 modules; skipping older syntax keeps files smaller. */
      target: 'es2022',
      modulePreload: { polyfill: false },
    },
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: localApi,
          changeOrigin: true,
          configure(proxy) {
            proxy.on('proxyReq', (upstream, request) => {
              // Only translate requests that were same-origin at the dev server.
              if (request.headers.host && request.headers.origin === 'http://' + request.headers.host) {
                upstream.setHeader('origin', localApi)
              }
            })
          },
        },
      },
    },
  }
})
