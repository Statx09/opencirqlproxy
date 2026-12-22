import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const isVercelDev = process.env.VERCEL === '1';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    ...(isVercelDev ? {} : {
      proxy: {
        '/api': {
          target: 'http://localhost:3001',
          changeOrigin: true,
          secure: false,
        },
      },
    }),
  },
});
