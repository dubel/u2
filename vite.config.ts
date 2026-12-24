import { createHash } from 'node:crypto';
import { readFileSync, renameSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

/** Wstawia do ścieżek 'assets/…' w kodzie i w index.html skrót treści pliku z public/: po zmianie pliku przeglądarka
 *  nie weźmie starej kopii z cache, a pliki bez zmian zostają w cache. Ścieżka musi być zwykłym napisem; brak pliku przerywa budowanie.
 *  W buildzie skrót jest częścią nazwy (stadion.<skrót>.glb), a nie zapytaniem: GitHub Pages ignoruje ?v=, więc strona ze starym kodem z cache
 *  dostawała nowy model i rysowała nieznane materiały na różowo. Teraz dostaje 404 i wczytuje się od nowa (src/main.ts). Serwer deweloperski: ?v=. */
function wersjeAssetow(): Plugin {
  let build = false; const nazwy = new Map<string, string>();
  const dopisz = (t: string) => t.replace(/(["'`])(assets\/[^"'`?]+)\1/g, (_, c: string, p: string) => {
    const h = createHash('sha256').update(readFileSync(new URL(`public/${p}`, import.meta.url))).digest('hex').slice(0, 10), n = build ? p.replace(/(\.[^.]+)$/, `.${h}$1`) : `${p}?v=${h}`; if (build) nazwy.set(p, n); return c + n + c;
  });
  return {
    name: 'wersje-assetow', enforce: 'pre', configResolved(k) { build = k.command === 'build'; },
    closeBundle() { for (const [p, n] of nazwy) renameSync(new URL(`dist/${p}`, import.meta.url), new URL(`dist/${n}`, import.meta.url)); },
    transform(kod, id) { if (/\/src\/[^?]+\.ts$/.test(id) && kod.includes('assets/')) return { code: dopisz(kod), map: null }; },
    transformIndexHtml: { order: 'pre', handler: dopisz }
  };
}
export default defineConfig({ base: './', plugins: [wersjeAssetow()], server: { port: 3050, host: true }, build: { target: 'esnext', chunkSizeWarningLimit: 1200 } });
