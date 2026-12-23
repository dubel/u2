// Szuka mrugnięć w filmie: node tools/mruga.mjs KATALOG pora[+kibice] [ujęcia] — klatka po klatce, siatka 64x36, odchyłka od średniej sąsiadów
import puppeteer from 'puppeteer-core'; import { createServer } from 'vite'; import fs from 'node:fs';
const [dir, st = 'dzien', uj = '0,1,2,3,4,5,6,7'] = process.argv.slice(2), [pora, ...o] = st.split('+'); fs.mkdirSync(dir, { recursive: true });
const exe = ['/usr/bin/google-chrome-stable', '/usr/bin/chromium'].find((p) => fs.existsSync(p)), srv = await createServer({ server: { port: 0 }, logLevel: 'error' }); await srv.listen();
const b = await puppeteer.launch({ executablePath: exe, headless: true, protocolTimeout: 100000, args: ['--no-sandbox', '--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist'] });
try {
  const p = await b.newPage(); await p.setViewport({ width: 1280, height: 720 }); await p.goto(srv.resolvedUrls.local[0] + '?czysto&stop&skala=1'); await p.waitForFunction(() => window.SK?.gotowe, { timeout: 50000, polling: 200 });
  const w = await p.evaluate(async (pora, kib, uj) => {
    SK.pora(pora); await SK.tlum(kib); const c = document.createElement('canvas'); c.width = 640; c.height = 360; const x = c.getContext('2d', { willReadFrequently: true }), src = document.querySelector('#scena'), out = [], T = [9, 6, 7, 7, 7, 7, 6, 7];
    const kl = () => new Promise((r) => requestAnimationFrame(() => { x.drawImage(src, 0, 0, 640, 360); const z = x.getImageData(0, 0, 640, 360).data, s = new Float32Array(64 * 36 * 4); for (let j = 0; j < 360; j++) for (let i = 0; i < 640; i++) { const a = (j * 640 + i) * 4, b = (((j / 10) | 0) * 64 + ((i / 10) | 0)) * 4; s[b] += z[a] / 100; s[b + 1] += z[a + 1] / 100; s[b + 2] += z[a + 2] / 100; } r(s); }));
    for (const i of uj) { const N = T[i] * 30; let a = null, b = null; for (let k = 0; k <= N; k++) { SK.kam.kadr(i, k / N); const d = await kl();
      if (a && b) { let m = 0, g = 0, ile = 0; for (let q = 0; q < d.length; q += 4) { const v = (b[q] + b[q + 1] + b[q + 2]) / 3 - (a[q] + a[q + 1] + a[q + 2] + d[q] + d[q + 1] + d[q + 2]) / 6; if (Math.abs(v) > m) { m = Math.abs(v); g = q / 4; } if (Math.abs(v) > 6) ile++; } out.push({ i, k: k - 1, u: +((k - 1) / N).toFixed(4), max: +m.toFixed(1), x: g % 64, y: Math.floor(g / 64), ile }); } a = b; b = d; } }
    return out; }, pora, o.includes('kibice'), uj.split(',').map(Number));
  for (const i of uj.split(',').map(Number)) { const q = w.filter((z) => z.i === i).sort((a, b) => b.max - a.max); console.log('ujęcie', i, 'mediana', q[q.length >> 1].max, 'top', q.slice(0, 4).map((z) => `${z.k}: ${z.max} @${z.x},${z.y} pól ${z.ile}`).join(' | ')); }
  for (const z of w.sort((a, b) => b.max - a.max).slice(0, 3)) for (const d of [-1, 0, 1]) { await p.evaluate(async (i, u) => { SK.kam.kadr(i, u); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); }, z.i, z.u + d * (z.u / z.k)); await p.screenshot({ path: `${dir}/${pora}_${z.i}_${z.k}_${d + 1}.jpg`, type: 'jpeg', quality: 85 }); }
} finally { await b.close(); await srv.close(); }
