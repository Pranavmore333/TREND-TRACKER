import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const proxy = {
    '/api': {
      target: env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:3001',
      changeOrigin: true,
    },
  }

  return {
    plugins: [react()],
    base: command === 'build' ? (env.VITE_BASE_PATH || '/') : '/',
    server: { proxy },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return
            if (/node_modules\/three\//.test(id)) return 'three'
            if (/node_modules\/(react-globe\.gl|globe\.gl|three-globe)\//.test(id)) return 'globe'
            if (/node_modules\/(react-force-graph-3d|3d-force-graph|three-forcegraph)\//.test(id)) return 'force-graph'
            if (/node_modules\/(chart\.js|react-chartjs-2)\//.test(id)) return 'chartjs'
            if (/node_modules\/recharts\//.test(id)) return 'recharts'
            if (/node_modules\/(firebase|@firebase)\//.test(id)) return 'firebase'
            if (/node_modules\/framer-motion\//.test(id)) return 'motion'
          },
        },
      },
    },
  }
})
