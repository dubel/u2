import * as THREE from 'three';
import { PostFX } from './postfx';
import { AdaptiveScale } from './quality';
import { GpuTimer } from './gpuTimer';
import { Swiatlo, type Pora } from './swiatlo';
import { U, wczytajStadion, type Opisy } from './stadion';
import { Krzesla, wczytajMiejsca } from './krzesla';
import { Kibice } from './kibice';
import { TELEFON } from './tekstury';
import { diag, diagUtrata } from './diag';
import { Oprawa, WARIANTY, type Wariant } from './oprawa';
import { wczytajOtoczenie } from './otoczenie';
import { Kamera, type Tryb } from './kamera';
import { BTN } from './gamepad';
import { Wybor } from './wybor';

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!, $$ = <T extends HTMLElement>(s: string) => [...document.querySelectorAll<T>(s)];
const Q = new URLSearchParams(location.search), canvas = $<HTMLCanvasElement>('#scena');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.NeutralToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.info.autoReset = false;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, .15, 9000), postfx = new PostFX(renderer, scene, camera), jakosc = new AdaptiveScale(), gpu = new GpuTimer(renderer.getContext() as WebGL2RenderingContext);
postfx.grain = .012; const stalaSkala = Number(Q.get('skala')) || 0;
function rozmiar() {
  const w = innerWidth, h = innerHeight, s = (stalaSkala || jakosc.scale) * Math.min(devicePixelRatio, Math.sqrt((TELEFON ? 1.6e6 : 3.0e6) / (w * h)));
  renderer.setPixelRatio(1); renderer.setSize(Math.round(w * s), Math.round(h * s), false); postfx.setSize(renderer.domElement.width, renderer.domElement.height); camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', rozmiar);
const postep = (f: number, t: string) => { $('#pasek i').style.width = `${Math.round(f * 100)}%`; $('#etapw').textContent = t; };
let podpT = 0; function podpowiedz(t: string, ms = 4500) { const e = $('#podp'); e.textContent = t; e.classList.add('jest'); clearTimeout(podpT); podpT = window.setTimeout(() => e.classList.remove('jest'), ms); }

// Utrata kontekstu WebGL (na iPhonie przy braku pamięci albo po powrocie z tła): three wznawia rysowanie, ale bez światła otoczenia i bez tekstur
// ze zwolnionych bitmap. Dlatego strona wczytuje się od nowa w tym samym widoku. Druga utrata w ciągu minuty: komunikat zamiast pętli.
let zapisz: (() => object) | null = null;
canvas.addEventListener('webglcontextlost', () => {
  if (Q.has('diag')) { diagUtrata(); return; }
  if (zapisz) sessionStorage.setItem('sk-stan', JSON.stringify(zapisz())); const teraz = Date.now(), pierwsza = teraz - Number(sessionStorage.getItem('sk-utrata') ?? 0) > 60000; sessionStorage.setItem('sk-utrata', String(teraz));
  if (!pierwsza) { const s = $('#start'); s.classList.remove('gotowe'); $('#etapw').textContent = 'Przeglądarce zabrakło pamięci graficznej. Zamknij inne karty i dotknij ekranu, żeby wczytać ponownie.'; s.addEventListener('click', () => location.reload()); return; }
  if (!document.hidden) location.reload(); else document.addEventListener('visibilitychange', () => location.reload(), { once: true });
});

async function start() {
  postep(.05, 'Wczytuję model');
  const opisy = (await (await fetch('assets/stadion.json')).json()) as Opisy;
  const [stadion, miejsca, otoczenie] = await Promise.all([wczytajStadion(opisy, (f) => postep(.05 + f * .4, 'Wczytuję model')), wczytajMiejsca(), wczytajOtoczenie(renderer.capabilities.getMaxAnisotropy())]);
  postep(.6, 'Ustawiam 18 tysięcy krzesełek'); await new Promise((r) => setTimeout(r));
  const krzesla = new Krzesla(miejsca), kibice = new Kibice(), oprawa = new Oprawa(), swiatlo = new Swiatlo(scene, renderer); scene.add(stadion.root, krzesla.grupa, otoczenie.grupa, kibice.mesh, oprawa.grupa); kibice.mesh.visible = false; scene.updateMatrixWorld(true);
  const kam = new Kamera(camera, canvas, stadion.kolizje); kam.teren = (x, z) => otoczenie.teren.wys(x, z); kam.sciemnij = (v) => { $('#kurtyna').style.opacity = String(v); };
  const wOprawa = $<HTMLSelectElement>('#oprawa'); for (const [k, o] of Object.entries(WARIANTY)) wOprawa.append(new Option(o.nazwa, k));
  let pokaz = false, zOprawa = false, pelny = true, budowa: number | null = null;
  const przyciski = () => { $$('[data-tryb]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tryb === kam.tryb && kam.tryb !== 'miejsce'))); $$('[data-pora]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.pora === swiatlo.pora))); $('[data-prz=kibice]').setAttribute('aria-pressed', String(kibice.mesh.visible)); $('[data-prz=pokaz]').setAttribute('aria-pressed', String(pokaz)); $('[data-prz=oprawa]').setAttribute('aria-pressed', String(zOprawa)); $('[data-etap]').textContent = pelny ? 'Etap 2015' : 'Zbuduj resztę'; };
  function pora(p: Pora) {
    // Noc ma inne lampy, więc każdy materiał dostaje drugi program. Na telefonie programy poprzedniej pory są zwalniane, bo razem było ich ponad 460.
    if (TELEFON && swiatlo.noc !== (p === 'noc')) scene.traverse((o) => { for (const m of [(o as THREE.Mesh).material ?? []].flat()) if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) m.dispose(); });
    swiatlo.ustaw(p); const noc = p === 'noc'; U.uNoc.value = noc ? 1 : 0; U.uSun.value.copy(swiatlo.slonce.position).normalize(); U.uSunColor.value.copy(swiatlo.slonce.color).multiplyScalar(swiatlo.slonce.intensity);
    otoczenie.ustaw(noc, new THREE.Color(noc ? 0x10110f : p === 'zachod' ? 0x8a7d8c : 0x9fb6cc).multiplyScalar(noc ? 1.2 : 1.15)); postfx.setBeams(swiatlo.beams()); postfx.haze = noc ? .00026 : 0; postfx.bloom = noc ? .55 : p === 'zachod' ? .22 : .08;
    const kl = noc ? new THREE.Color(1.2, 1.22, 1.27) : p === 'zachod' ? new THREE.Color(.62, .5, .46) : new THREE.Color(.82, .84, .88); kibice.swiatlo(kl); oprawa.swiatlo(kl); swiatloDymu(); przyciski();
  }
  /** dym dostaje słońce tej pory, a nocą jupitery znad boiska (przy racowisku słabsze: aparat przymyka się do blasku rac) */
  function swiatloDymu() {
    const d = oprawa.dym; if (!d) return; const noc = swiatlo.noc, z = swiatlo.pora === 'zachod', race = oprawa.wariant === 'race'; d.otoczenie(noc ? new THREE.Vector3(0, .55, -.83) : U.uSun.value, noc ? new THREE.Color(.95, .98, 1.05).multiplyScalar(race ? .45 : 1) : new THREE.Color().copy(U.uSunColor.value).multiplyScalar(.36), noc ? new THREE.Color(.20, .21, .23).multiplyScalar(race ? .38 : 1) : z ? new THREE.Color(.34, .33, .42) : new THREE.Color(.78, .80, .83), noc ? 1 : .22);
    postfx.bloom = (noc ? .55 : z ? .22 : .08) + (zOprawa && WARIANTY[oprawa.wariant].zrodla ? .22 : 0);
  }
  async function tlum(on: boolean) { if (on && !kibice.gotowe) { const b = $<HTMLButtonElement>('[data-prz=kibice]'); b.disabled = true; try { await kibice.wczytaj(miejsca); } catch { podpowiedz('Nie udało się wczytać kibiców. Sprawdź połączenie i spróbuj ponownie.'); on = false; } b.disabled = false; } kibice.mesh.visible = on; krzesla.zajete(on); kibice.etap(pelny); kibice.klip(pokaz ? 'Jump' : swiatlo.noc ? 'Scarf' : 'Clap'); przyciski(); }
  /** kartoniada i sektorówka: tylko z kibicami i pełnym stadionem */
  async function zOprawy(on: boolean, w = oprawa.wariant) {
    if (on) { if (!pelny) etap(true, false); await tlum(true); if (!kibice.mesh.visible) return; try { await oprawa.wczytaj(miejsca); await oprawa.wybierz(w, renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float')); } catch { podpowiedz('Nie udało się wczytać oprawy. Sprawdź połączenie i spróbuj ponownie.'); return; } }
    zOprawa = on; oprawa.pokaz(on); postfx.dym = oprawa.dym; const k = WARIANTY[w].karton; kibice.oprawa(on ? (m, i) => k(m, i) >= 0 || !!WARIANTY[w].plachta && m.dane[i * 4 + 1] === 6 : null); wOprawa.value = w; swiatloDymu(); przyciski();
  }
  function etap(p: boolean, animuj = true) {
    if (!p && zOprawa) { void zOprawy(false); oprawa.natychmiast(); } pelny = p; krzesla.pokazEtap(p); if (p) stadion.etapN.visible = true;
    if (p && animuj) { budowa = -1; U.uBudowa.value = -1; podpowiedz('2019–2022: trybuny północna, wschodnia i południowa'); } else { budowa = null; U.uBudowa.value = 100; stadion.etapN.visible = p; if (!p) podpowiedz('2015: trybuna zachodnia z łukami, 5700 miejsc'); }
    if (kibice.gotowe) kibice.etap(p); swiatlo.odswiezCienie(); przyciski();
  }
  const bezLudzi = (on: boolean) => { if (!on && zOprawa) { void zOprawy(false); oprawa.natychmiast(); } void tlum(on); };
  function usiadz(i: number) { const d = miejsca.poz, k = i * 4, y = d[k + 2] + 1.22, a = d[k + 3], p = new THREE.Vector3(d[k] + Math.sin(a) * .1, y, -d[k + 1] + Math.cos(a) * .1); camera.fov = 66; camera.updateProjectionMatrix(); kam.doPunktu(p, new THREE.Vector3(p.x * .12, 1, p.z * .25), 'miejsce'); podpowiedz(`${wybor3d.nazwa(i)}. Przeciągnij, żeby się rozejrzeć.`, 6000); }
  const dostepne = (i: number) => miejsca.dane[i * 4 + 1] !== 9 && (pelny || /^([AC]1|B\d|VIP|Lo|Pr)/.test(opisy.sektory[miejsca.bilet[i * 4]])), wybor3d = new Wybor(miejsca, opisy.sektory, dostepne, usiadz);
  $('#wybierz').addEventListener('click', () => wybor3d.otworz());
  const losowe = () => { let i = 0; do i = Math.floor(Math.random() * miejsca.n); while (!dostepne(i)); usiadz(i); };
  // trasy: od kołowrotu na krzesełko, strefa VIP, tunel
  const wybor = $<HTMLSelectElement>('#trasa'), V = (q: [number, number, number]) => new THREE.Vector3(q[0], q[2], -q[1]);
  for (const g of ['W1', 'W2', 'W3', 'W4', 'W5']) { const o = document.createElement('optgroup'); o.label = `Wejście ${g}`; for (const [k, t] of Object.entries(opisy.trasy)) if (t.brama === g) o.append(new Option(`Sektor ${k}`, k)); wybor.append(o); }
  { const o = document.createElement('optgroup'); o.label = 'Trybuna zachodnia'; { const q = document.createElement('optgroup'); q.label = 'Parter'; q.append(new Option('Sklep U2 ŁKS Store', 'SKLEP'), new Option('Wjazd narożny na murawę', 'WJAZD')); wybor.append(q); const r = document.createElement('optgroup'); r.label = 'Promenada'; r.append(new Option('Gastronomia, toalety, strefa rodzinna', 'PROMENADA'), new Option('Obwód: południe, wschód, północ', 'OBWÓD')); wybor.append(r); } o.append(new Option('Klub VIP i taras', 'VIP'), new Option('Loże Skybox', 'SKYBOX'), new Option('Tunel piłkarzy i szatnia', 'TUNEL')); wybor.append(o); }
  function trasa(k: string) {
    const t = opisy.trasy[k]; if (!t) return; if (!pelny && t.brama !== 'VIP' && t.brama !== 'SKYBOX' && k !== 'TUNEL') etap(true, false); const p = t.p.map(V), sektor = t.rzad !== undefined;
    podpowiedz(sektor ? `Wejście ${t.brama}, sektor ${k}, rząd ${t.rzad}. Przeciągnij: rozglądanie. Shift: szybciej. WASD: idziesz samodzielnie.` : `${wybor.selectedOptions[0]?.text ?? k}. Przeciągnij: rozglądanie. Shift: szybciej.`, 7000);
    kam.prowadz(p, () => { const e = p[p.length - 1]; if (sektor || k === 'SKYBOX') usiadz(krzesla.najblizsze(e.x, e.z)); else kam.ustaw('spacer'); });
  }
  wybor.addEventListener('change', () => { trasa(wybor.value); wybor.blur(); });
  function tryb(t: Tryb) {
    if (t === 'miejsce') return losowe(); if (t === 'orbita') return kam.doPunktu(new THREE.Vector3(-118, 92, 168), new THREE.Vector3(0, 4, 6), 'orbita');
    if (t === 'spacer') { const c = camera.position; if (c.y > 16 || Math.abs(c.x) > 130 || Math.abs(c.z) > 150) { kam.doPunktu(new THREE.Vector3(3, 1.68, 128), new THREE.Vector3(0, 9, 90), 'spacer'); } else kam.ustaw('spacer'); podpowiedz('WASD i Shift albo pad. Przeciągnij, żeby się rozejrzeć. Spacja: skok.', 6000); return; }
    kam.ustaw(t);
  }
  $$('[data-tryb]').forEach((b) => b.addEventListener('click', () => { tryb(b.dataset.tryb as Tryb); b.blur(); })); $$('[data-pora]').forEach((b) => b.addEventListener('click', () => { pora(b.dataset.pora as Pora); if (kibice.mesh.visible) void tlum(true); b.blur(); }));
  $('[data-prz=kibice]').addEventListener('click', () => bezLudzi(!kibice.mesh.visible)); $('[data-prz=oprawa]').addEventListener('click', () => { const p = WARIANTY[oprawa.wariant].pora; if (!zOprawa && swiatlo.pora !== p) pora(p); void zOprawy(!zOprawa); });
  wOprawa.addEventListener('change', () => { const w = wOprawa.value as Wariant; pora(WARIANTY[w].pora); void zOprawy(true, w); wOprawa.blur(); }); $('[data-prz=pokaz]').addEventListener('click', () => { pokaz = !pokaz; if (pokaz && !swiatlo.noc) pora('noc'); if (kibice.mesh.visible) void tlum(true); przyciski(); }); $('[data-etap]').addEventListener('click', () => etap(!pelny));
  kam.zmiana = (t) => { if (t !== 'trasa') wybor.value = ''; przyciski(); };
  // klik (bez przeciągnięcia) w krzesełko: widok z tego miejsca
  const ray = new THREE.Raycaster(); let dol = [0, 0, 0]; canvas.addEventListener('pointerdown', (e) => { dol = [e.clientX, e.clientY, performance.now()]; });
  canvas.addEventListener('pointerup', (e) => { if (Math.hypot(e.clientX - dol[0], e.clientY - dol[1]) > 5 || performance.now() - dol[2] > 350) return; ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), camera); const i = krzesla.traf(ray, pelny ? [stadion.etapW, stadion.etapN] : [stadion.etapW]); if (i >= 0) usiadz(i); });

  rozmiar(); postep(.75, 'Zapalam światła'); await new Promise((r) => setTimeout(r)); const s0 = JSON.parse(sessionStorage.getItem('sk-stan') ?? 'null') as { pora: Pora; kibice: boolean; oprawa: boolean; pelny: boolean; kam: ReturnType<Kamera['stan']> } | null, p0 = s0?.pora || (Q.get('pora') as Pora) || 'dzien'; pora(p0);
  // shadery pod ten sam cel co w klatce: inny cel to inny program i druga, blokująca kompilacja
  renderer.setRenderTarget(postfx.sceneTarget); const shadery = renderer.compileAsync(scene, camera); renderer.setRenderTarget(null); await shadery; postep(1, 'Gotowe'); przyciski(); $('#panel').hidden = false; if (Q.has('czysto')) document.body.classList.add('czysto');
  if (s0?.kibice ?? Q.has('kibice')) await tlum(true); { const w = Q.get('oprawa'); if (!s0 && w !== null) await zOprawy(true, w in WARIANTY ? (w as Wariant) : 'otwarcie'); } if (s0 ? !s0.pelny : Q.get('etap') === '2015') etap(false); if (s0) kam.przywroc(s0.kam);
  if (s0?.oprawa) podpowiedz('Przeglądarce zabrakło pamięci graficznej, oprawa została wyłączona.', 7000);   // przywrócona oprawa mogłaby od razu zabić kontekst drugi raz
  sessionStorage.removeItem('sk-stan'); zapisz = () => ({ pora: swiatlo.pora, kibice: kibice.mesh.visible, oprawa: zOprawa, pelny, kam: kam.stan() });
  let t0 = performance.now(), zegar = 0; const stop = Q.has('stop');
  function klatka(t: number) {
    requestAnimationFrame(klatka); const raw = t - t0; t0 = t; const dt = Math.min(raw, 100) / 1000; zegar += dt; if (!stalaSkala && !stop && jakosc.frame(raw)) rozmiar();
    if (!stop) kam.update(dt); const P = kam.pad; if (P.pressed(BTN.VIEW)) tryb('orbita'); if (P.pressed(BTN.Y)) losowe(); if (P.pressed(BTN.X)) bezLudzi(!kibice.mesh.visible); if (P.pressed(BTN.MENU)) tryb('film'); if (P.pressed(BTN.UP)) { const l: Pora[] = ['dzien', 'zachod', 'noc']; pora(l[(l.indexOf(swiatlo.pora) + 1) % 3]); }
    if (budowa !== null) { budowa += dt * 4.6; U.uBudowa.value = budowa; if (budowa > 30) { budowa = null; U.uBudowa.value = 100; swiatlo.odswiezCienie(); } }
    U.uPokaz.value += ((pokaz ? 1 : 0) - U.uPokaz.value) * Math.min(1, dt * 3);
    swiatlo.niebo.material.uniforms.czas.value = zegar; stadion.tik(zegar, dt); krzesla.update(camera.position); otoczenie.auta.tik(dt, camera); otoczenie.px.value = renderer.domElement.height / 900; oprawa.px = renderer.domElement.height; if (kibice.mesh.visible) kibice.update(dt); if (oprawa.grupa.visible) oprawa.update(dt); kam.glebia(); camera.updateMatrixWorld(); renderer.info.reset(); gpu.begin(); postfx.render(dt); gpu.end();
  }
  if (Q.has('diag')) void diag({ noc: () => pora('noc'), kibice: () => tlum(true), oprawa: () => zOprawy(true), oprawaObiekt: oprawa, renderer });
  requestAnimationFrame(klatka); $('#start').classList.add('gotowe'); otoczenie.doostrz(renderer).catch(() => {});   // bez sieci zostaje wersja 1024 px
  if (import.meta.env.DEV || Q.has('debug')) Object.assign(window, { SK: { wybor3d, oprawa, otoczenie, zOprawy, THREE, scene, camera, kam, krzesla, kibice, swiatlo, stadion, U, pora, tlum, etap, usiadz, trasa, opisy, gpu, renderer, info: () => ({ calls: renderer.info.render.calls, tri: renderer.info.render.triangles }), widok: (p: number[], c: number[], f = 50) => { kam.ustaw('orbita'); kam.orbita.enabled = false; camera.fov = f; camera.updateProjectionMatrix(); camera.position.set(p[0], p[1], p[2]); kam.orbita.target.set(c[0], c[1], c[2]); camera.lookAt(c[0], c[1], c[2]); }, gotowe: true } });
}
start().catch(async (e) => {
  console.error(e);
  // Po publikacji stara strona z cache prosi o pliki, których już nie ma (skrót treści w nazwie): pobierz świeży index.html i zacznij od nowa, najwyżej raz na minutę.
  const teraz = Date.now(); if (teraz - Number(sessionStorage.getItem('sk-swieza') ?? 0) > 60000) { sessionStorage.setItem('sk-swieza', String(teraz)); await fetch(location.href, { cache: 'reload' }).catch(() => {}); location.reload(); return; }
  $('#etapw').textContent = 'Nie udało się uruchomić sceny 3D. Potrzebna jest przeglądarka z WebGL 2.'; });
