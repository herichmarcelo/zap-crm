import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

let backendDownWarned = false

/** Aviso único quando o Nest não está em pé (evita spam no terminal). */
function warnBackendDown(proxy: { on(event: 'error', fn: (err: NodeJS.ErrnoException) => void): void }, proxyTarget: string) {
  proxy.on('error', (err: NodeJS.ErrnoException) => {
    if (backendDownWarned || err.code !== 'ECONNREFUSED') return
    backendDownWarned = true
    console.warn(
      `\n[vite proxy] Sem conexão com ${proxyTarget} (${err.code}). ` +
        `Suba o API:  cd backend  &&  npm run start:dev\n` +
        `Ou use na raiz:  npm run dev  (sobe backend e frontend na ordem certa).\n`,
    )
  })
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const proxyTarget = env.VITE_PROXY_TARGET || 'http://127.0.0.1:3000'

  return {
    plugins: [
      react(),
      tailwindcss(),
    ],
    server: {
      host: true,
      proxy: {
        '/uploads': {
          target: proxyTarget,
          changeOrigin: true,
          configure: (proxy) => warnBackendDown(proxy, proxyTarget),
        },
        '/api': {
          target: proxyTarget,
          changeOrigin: true,
          rewrite: (path) => {
            const stripped = path.replace(/^\/api/, '')
            return stripped.length ? stripped : '/'
          },
          configure: (proxy) => warnBackendDown(proxy, proxyTarget),
        },
        '/socket.io': {
          target: proxyTarget,
          ws: true,
          configure: (proxy) => warnBackendDown(proxy, proxyTarget),
        },
      },
    },
  }
})
