// Test tras na zbudowanej wersji: każda łamana od wejścia do celu musi być drożna (kolizje, stopnie do 0,75 m, prześwit nad głową), a koniec leżeć przy krzesełku właściwej strony.
import puppeteer from 'puppeteer-core'; import { preview } from 'vite'; import fs from 'node:fs';
const exe = ['/usr/bin/google-chrome-stable', '/usr/bin/chromium'].find((p) => fs.existsSync(p)), srv = await preview({ preview: { port: 0 }, logLevel: 'error' }), url = srv.resolvedUrls.local[0]; let zle = 0;
const b = await puppeteer.launch({ executablePath: exe, headless: true, args: ['--no-sandbox', '--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist'] });
try {
  const p = await b.newPage(); await p.setViewport({ width: 640, height: 360 }); await p.goto(url + '?debug&skala=1&stop'); await p.waitForFunction(() => window.SK?.gotowe, { timeout: 30000 });
  const w = await p.evaluate(() => {
    const out = {}, kam = SK.kam, V = SK.camera.position.constructor, f = (v) => v.toArray().map((x) => +x.toFixed(2)).join(' '); SK.etap(true, false);
    for (const [k, t] of Object.entries(SK.opisy.trasy)) {
      const bl = [], add = (o, q, x = '') => { if (!bl.some((z) => z.o === o && z.q.distanceTo(q) < 1.5)) bl.push({ o, q: q.clone(), x }); };
      kam.prowadz(t.p.map((q) => new V(q[0], q[2], -q[1])), () => {}); const L = kam.droga.s.at(-1); let y = t.p[0][2], pop = null;
      for (let s = 0; s <= L; s += .15) {
        const q = kam.naDrodze(s), g = new V(q.x, y + .75, q.z), pod = kam.podloze(g); if (Math.abs(pod - y) > .76) add('uskok ' + (pod - y).toFixed(2), q); y = pod; if (Math.abs(y - q.y) > .7) add('poza trasą', q, 'podłoże ' + y.toFixed(2));
        const n = new V(q.x, y, q.z); if (pop) for (const h of [.8, 1.35, 1.7]) { const r = kam.przeszkoda(pop.clone().setY(y + h), n.clone().setY(y + h)); if (r !== null) add('ściana h' + h, q); }
        if (kam.przeszkoda(n.clone().setY(y + 1), n.clone().setY(y + 1.95)) !== null) add('niski strop', q); pop = n;
      }
      const e = t.p.at(-1), id = SK.krzesla.najblizsze(e[0], -e[1]), m = SK.krzesla.m.poz; out[k] = { L: Math.round(L), doKrzesla: +Math.hypot(m[id * 4] - e[0], m[id * 4 + 1] - e[1]).toFixed(2), bl: bl.map((z) => `${z.o} @ ${f(z.q)} ${z.x}`) };
    }
    kam.ustaw('orbita'); return out;
  });
  for (const [k, r] of Object.entries(w)) { const fail = r.bl.length || ((/^[A-H]\d$|SKYBOX/.test(k)) && r.doKrzesla > 1.6); if (fail) zle++; console.log(fail ? 'FAIL' : 'OK  ', k, r.L + ' m', 'krzesełko', r.doKrzesla, r.bl.slice(0, 7).join(' | ')); }
} finally { await b.close(); srv.httpServer.close(); } process.exit(zle ? 1 : 0);
