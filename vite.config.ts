import { defineConfig } from 'vite';
export default defineConfig({ base: './', server: { port: 3050, host: true }, build: { target: 'esnext', chunkSizeWarningLimit: 1200 } });
