import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // The backend (backend/): /api is its own API and /engine its Engine proxy.
  // Same origin for the page, so the session cookie just works.
  const backendTarget = env.VITE_BACKEND_PROXY_TARGET || 'http://localhost:3000'
  const toBackend = {
    target: backendTarget,
    // Keep the browser's Host: the Engine proxy compares it with the request's
    // origin, and the session cookie stays on the page's own origin.
    changeOrigin: false,
    // Engine's SSE (/engine/stream/*) and /analyze can stay open for minutes.
    timeout: 0,
    proxyTimeout: 0,
  }

  return {
    plugins: [react()],
    json: { stringify: false },
    server: {
      proxy: {
        '/api': toBackend,
        '/engine': toBackend,
      },
    },
  }
})
