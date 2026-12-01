/// <reference types="vitest/config" />
import { copyFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Hospedagens estáticas sem reescrita de rotas (GitHub Pages) respondem 404 para
 * endereços como /jogar/... ao recarregar. Uma cópia do index.html como 404.html
 * faz a aplicação abrir e o roteador resolver a rota.
 */
function spaFallback(): Plugin {
  return {
    name: 'spa-404-fallback',
    apply: 'build',
    closeBundle() {
      const dist = resolve(__dirname, 'dist');
      copyFileSync(resolve(dist, 'index.html'), resolve(dist, '404.html'));
    },
  };
}

// VITE_BASE define a subpasta de publicação. Ex.: "/prototipo-flamma/" no GitHub Pages.
// Na Vercel ou em domínio próprio, fica "/" (padrão).
export default defineConfig({
  base: process.env.VITE_BASE || '/',
  plugins: [react(), spaFallback()],
  build: {
    chunkSizeWarningLimit: 700,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
