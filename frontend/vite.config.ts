import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Keep the dev origin deterministic: a silent port change would put the app on
// an origin that is not in the backend CORS allowlist. The /api proxy also
// keeps browser calls same-origin during local development and preview.
const apiProxyTarget =
  process.env.VITE_API_PROXY_TARGET ?? 'http://127.0.0.1:8000'

const proxy = {
  '/api': {
    target: apiProxyTarget,
    changeOrigin: false,
  },
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
    strictPort: true,
    proxy,
  },
})
