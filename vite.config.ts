import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

/** Dopisuje do ścieżek 'assets/…' w kodzie i w index.html skrót treści pliku z public/ (?v=…): po zmianie pliku przeglądarka
 *  nie weźmie starej kopii z cache, a pliki bez zmian zostają w cache. Ścieżka musi być zwykłym napisem; brak pliku przerywa budowanie. */
function wersjeAssetow(): Plugin {
  const dopisz = (t: string) => t.replace(/(["'`])(assets\/[^"'`?]+)\1/g, (_, c: string, p: string) => `${c}${p}?v=${createHash('sha256').update(readFileSync(new URL(`public/${p}`, import.meta.url))).digest('hex').slice(0, 10)}${c}`);
  return {
    name: 'wersje-assetow', enforce: 'pre',
    transform(kod, id) { if (/\/src\/[^?]+\.ts$/.test(id) && kod.includes('assets/')) return { code: dopisz(kod), map: null }; },
    transformIndexHtml: { order: 'pre', handler: dopisz }
  };
}
export default defineConfig({ base: './', plugins: [wersjeAssetow()], server: { port: 3050, host: true }, build: { target: 'esnext', chunkSizeWarningLimit: 1200 } });
