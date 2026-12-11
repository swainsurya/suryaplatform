import path from 'path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss()
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('firebase')) return 'vendor-firebase';
            if (id.includes('@tensorflow')) return 'vendor-tfjs';
            if (id.includes('pdfjs-dist')) return 'vendor-pdfjs';
            if (id.includes('radix-ui') || id.includes('lucide-react')) return 'vendor-ui';
            if (id.includes('react') || id.includes('zustand')) return 'vendor-react';
          }
        },
      },
    },
  },
})
