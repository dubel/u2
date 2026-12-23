// Zrzuty: node tools/shots.mjs KATALOG nazwa:pora[+kibice+oprawa+pokaz+2015]:px,py,pz:cx,cy,cz[:fov] ...   (układ three: x wschód, y w górę, -z północ)
import puppeteer from 'puppeteer-core'; import { createServer } from 'vite'; import fs from 'node:fs';
const [dir, ...spec] = process.argv.slice(2); fs.mkdirSync(dir, { recursive: true });
const exe = ['/usr/bin/google-chrome-stable', '/usr/bin/chromium'].find((p) => fs.existsSync(p)), srv = await createServer({ server: { port: 0 }, logLevel: 'error' }); await srv.listen(); const url = srv.resolvedUrls.local[0];
const b = await puppeteer.launch({ executablePath: exe, headless: true, protocolTimeout: 60000, args: ['--no-sandbox', '--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist'] });
try {
  const p = await b.newPage(); await p.setViewport({ width: +(process.env.W || 1280), height: +(process.env.H || 720) }); const zle = new Set(); p.on('pageerror', (e) => zle.add('PAGEERROR ' + e.message)); p.on('console', (m) => { if (m.type() !== 'log' && m.type() !== 'debug') !/KHR_parallel|404/.test(m.text()) && zle.add(m.type() + ' ' + m.text().slice(0, 900)); });
  const t0 = Date.now(); await p.goto(url + '?czysto&stop&skala=1', { waitUntil: 'load' }); await p.waitForFunction(() => window.SK?.gotowe, { timeout: 50000, polling: 200 }).catch(() => zle.add('BRAK STARTU')); console.log('start', Date.now() - t0, 'ms'); let stan = '';
  for (const s of spec) { const [n, st, a, c, f] = s.split(':'), v = (x) => x.split(',').map(Number); if (st !== stan) { const [pora, ...o] = st.split('+'); await p.evaluate(async (pora, o) => { SK.pora(pora); await SK.tlum(o.includes('kibice')); SK.etap(!o.includes('2015'), false); SK.U.uPokaz.value = 0; await SK.zOprawy(o.includes('oprawa')); SK.oprawa.natychmiast(); if (o.includes('pokaz') !== (document.querySelector('[data-prz=pokaz]').getAttribute('aria-pressed') === 'true')) document.querySelector('[data-prz=pokaz]').click(); }, pora, o); stan = st; }
    await p.evaluate(async (a, c, f) => { SK.widok(a, c, f); await new Promise((r) => { let i = 0; const k = () => (++i > 6 ? r() : requestAnimationFrame(k)); k(); }); }, v(a), v(c), +(f || 50)); await p.screenshot({ path: `${dir}/${n}.jpg`, type: 'jpeg', quality: 88 });
    if (process.env.GPU) console.log(n, await p.evaluate(async () => { const s = await SK.gpu.measure(40); s?.sort((x, y) => x - y); return { gpuMs: s && +s[s.length >> 1].toFixed(1), ...SK.info() }; })); }
  for (const z of [...zle].slice(0, 6)) console.log(z.slice(0, 700));
} finally { await b.close(); await srv.close(); }
