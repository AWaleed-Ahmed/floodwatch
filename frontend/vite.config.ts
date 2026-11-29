import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

const localApi = 'http://127.0.0.1:8090'

// envDir '..' makes Vite read the shared floodwatch/.env (only VITE_* variables reach the browser)
export default defineConfig({
  plugins: [react(), tailwindcss()],
  envDir: '..',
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
})
