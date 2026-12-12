import http from 'node:http';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const proxyTarget = process.env.VITE_PROXY_TARGET || 'http://localhost:5000';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: proxyTarget,
        changeOrigin: true,
        timeout: 30000,
        proxyTimeout: 30000,
        // Avoid reusing idle Keep-Alive sockets across Express restarts or 5s server socket closes on Windows
        agent: new http.Agent({ keepAlive: false }),
        configure(proxy) {
          proxy.on('error', (err, _req, res) => {
            if (!res || res.headersSent || res.writableEnded) {
              return;
            }
            res.writeHead(502, { 'Content-Type': 'application/json' });
            res.end(
              JSON.stringify({
                success: false,
                message:
                  'Backend API connection was reset or unavailable. Check that `npm run dev:server` is running and connected to MongoDB.',
                detail: err.code || err.message,
              })
            );
          });
        },
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('recharts') || id.includes('d3-')) {
              return 'vendor-charts';
            }
            if (id.includes('react-router-dom') || id.includes('react-dom') || id.includes('/react/')) {
              return 'vendor-react';
            }
            if (id.includes('axios')) {
              return 'vendor-http';
            }
          }
          return undefined;
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setupTests.js',
    globals: true,
    css: false,
  },
});
