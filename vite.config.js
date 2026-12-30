import { defineConfig } from 'vite';

// Rutas relativas, para que el juego abra igual en GitHub Pages o en cualquier carpeta
export default defineConfig({ base: './', build: { target: 'esnext', chunkSizeWarningLimit: 1200 } });
