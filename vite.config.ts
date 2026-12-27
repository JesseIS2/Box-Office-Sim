import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Electron loads the built files via file://, so base must be relative.
export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    port: 5174,
    strictPort: true
  },
  build: {
    outDir: 'dist'
  }
});
