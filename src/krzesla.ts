import * as THREE from 'three';
import { numeryMiejsc, TABLICZKI } from './napisy';
import { latka } from './stadion';

export interface Miejsca { n: number; poz: Float32Array; dane: Uint8Array; bilet: Uint8Array }   // x,y,z(sceny),yaw | barwa, strona, rząd modelu, barwa 2015 | sektor (255: ławka), rząd i miejsce z biletu, 0
export async function wczytajMiejsca(): Promise<Miejsca> {
  const b = await (await fetch('assets/krzeselka.bin')).arrayBuffer(), n = new Uint32Array(b, 0, 1)[0];
  return { n, poz: new Float32Array(b, 4, n * 4), dane: new Uint8Array(b, 4 + n * 16, n * 4), bilet: new Uint8Array(b, 4 + n * 20, n * 4) };
}
const zachod = (s: number) => s === 3 || s === 4 || s === 5 || s === 8 || s === 9;

/** Bryła krzesełka zbierana trójkątami; na wierzchołek: udział metalu (0 tworzywo, 1 ocynk) i przesłonięcie światła. */
class Bryla {
  p: number[] = []; n: number[] = []; s: number[] = []; ix: number[] = [];
  siatka(nu: number, nv: number, f: (u: number, v: number) => [number, number, number], ao: (u: number, v: number) => number, odwr = false) {
    const b = this.p.length / 3, P = (u: number, v: number) => new THREE.Vector3(...f(u, v)), e = .02;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu * 2 - 1, v = j / nv * 2 - 1, du = P(Math.min(1, u + e), v).sub(P(Math.max(-1, u - e), v)), dv = P(u, Math.min(1, v + e)).sub(P(u, Math.max(-1, v - e))), n = du.cross(dv).normalize().multiplyScalar(odwr ? -1 : 1); this.p.push(...f(u, v)); this.n.push(n.x, n.y, n.z); this.s.push(0, ao(u, v)); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i, c = a + nu + 1; odwr ? this.ix.push(a, c, a + 1, a + 1, c, c + 1) : this.ix.push(a, a + 1, c, a + 1, c + 1, c); }
  }
  /** płat o zaokrąglonym obrysie: lico, wywinięty brzeg i tył; f(u, v) to powierzchnia lica, gr grubość ku tyłowi */
  plat(nu: number, nv: number, f: (u: number, v: number) => [number, number, number], gr: [number, number, number], ao: (u: number, v: number) => number) {
    this.siatka(nu, nv, f, ao); const t = (u: number, v: number): [number, number, number] => { const q = f(u * .97, v * .97); return [q[0] + gr[0], q[1] + gr[1], q[2] + gr[2]]; }; this.siatka(Math.max(2, nu >> 1), Math.max(1, nv >> 1), t, (u, v) => ao(u, v) * .72, true);
    const ob: [number, number][] = []; for (let i = 0; i < nu; i++) ob.push([i / nu * 2 - 1, -1]); for (let j = 0; j < nv; j++) ob.push([1, j / nv * 2 - 1]); for (let i = nu; i > 0; i--) ob.push([i / nu * 2 - 1, 1]); for (let j = nv; j > 0; j--) ob.push([-1, j / nv * 2 - 1]);
    const b = this.p.length / 3, c = new THREE.Vector3(...f(0, 0)); ob.forEach(([u, v]) => { const a = f(u, v), d = t(u, v), n = new THREE.Vector3(...a).sub(c).normalize(); this.p.push(...a, ...d); this.n.push(n.x, n.y, n.z, n.x, n.y, n.z); this.s.push(0, ao(u, v), 0, ao(u, v) * .8); });
    for (let i = 0; i < ob.length; i++) { const k = b + i * 2, m = b + (i + 1) % ob.length * 2; this.ix.push(k, k + 1, m, m, k + 1, m + 1); }
  }
  rura(pts: [number, number, number][], r: number, k: number) {
    const b = this.p.length / 3; pts.forEach((q, i) => { const d = new THREE.Vector3(...pts[Math.min(i + 1, pts.length - 1)]).sub(new THREE.Vector3(...pts[Math.max(i - 1, 0)])).normalize(), s = new THREE.Vector3(1, 0, 0), t = d.clone().cross(s).normalize(); for (let a = 0; a < k; a++) { const w = a / k * Math.PI * 2, n = s.clone().multiplyScalar(Math.cos(w)).addScaledVector(t, Math.sin(w)); this.p.push(q[0] + n.x * r, q[1] + n.y * r, q[2] + n.z * r); this.n.push(n.x, n.y, n.z); this.s.push(1, .55 + .45 * Math.min(1, Math.max(0, (q[1] - .1) * 2))); } });
    for (let i = 0; i < pts.length - 1; i++) for (let a = 0; a < k; a++) { const c = (a + 1) % k, x = b + i * k, y = x + k; this.ix.push(x + a, y + a, x + c, x + c, y + a, y + c); }
  }
  pudlo(x: number, y: number, z: number, a: number, h: number, g: number, metal = 1) { const q = new THREE.BoxGeometry(a, h, g).translate(x, y, z), b = this.p.length / 3; this.p.push(...q.attributes.position.array); this.n.push(...q.attributes.normal.array); for (let i = 0; i < 24; i++) this.s.push(metal, .7); this.ix.push(...Array.from(q.index!.array, (i) => i + b)); }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(this.s, 2)); g.setIndex(this.ix); return g; }
}
/** zaokrąglenie narożników: połowa szerokości płata na wysokości v (-1 dół, 1 góra), promień r jako część połowy wysokości */
const rog = (v: number, r: number) => { const t = Math.max(0, (Math.abs(v) - 1 + r) / r); return 1 - .30 * (1 - Math.sqrt(Math.max(0, 1 - t * t))); };
/**
 * Krzesełko Sigma Sport (Nowy Styl) ze zdjęć producenta i z trybuny (06.2022): osobne oparcie i siedzisko, stelaż z ocynkowanych rur przykręcony do podstopnicy.
 * Puste siedzisko składa się samo do góry; `zajete` = rozłożone (widok z kibicami). szcz: 2 z bliska, 1 do 22 m, 0 daleko.
 */
function krzeselko(zajete: boolean, szcz: 0 | 1 | 2) {
  const g = new Bryla(), k = [2, 3, 6][szcz], m = [2, 3, 5][szcz];
  const oparcie = (u: number, v: number): [number, number, number] => { const y = .675 + v * .165, w = (.232 - .012 * v) * rog(v, .55); return [u * w, y + (v < 0 ? .035 * (1 - u * u) * -v : 0), -.205 - .20 * (y - .5) + .045 * u * u - .012 * (1 - v * v)]; };
  const kat = zajete ? .06 : 1.12, c = Math.cos(kat), s = Math.sin(kat);              // siedzisko obraca się na zawiasach przy rurach
  const siedzisko = (u: number, v: number): [number, number, number] => { const d = .19 + v * .185, h = .028 * u * u - .016 * (1 - v * v) - .02 * Math.max(0, v) ** 3; return [-u * .222 * rog(v, .5), .415 + d * s + h * c, -.135 + d * c - h * s]; };
  if (szcz) {
    g.plat(k, m, oparcie, [0, 0, -.024], (_, v) => .72 + .28 * Math.min(1, v + 1)); g.plat(k, m, (u, v) => siedzisko(-u, -v), [0, -.024 * c, .024 * s], (_, v) => zajete ? 1 : .62 + .38 * Math.min(1, 1 - v));
    for (const x of [-.205, .205]) { g.rura([[x, .06, -.285], [x, .42, -.235], [x * .97, .60, -.255], [x * .9, .80, -.295]], .0155, szcz === 2 ? 6 : 3); if (szcz === 2) { g.pudlo(x, .40, -.175, .022, .075, .13); g.pudlo(x, .10, -.30, .05, .11, .035); } }
    if (szcz === 2) g.pudlo(0, .085, -.30, .40, .02, .012);
  } else {                                                             // z daleka: ścięte narożniki oparcia i siedzisko z ciemną szczeliną między nimi
    const wiel = (p: [number, number, number][], n: [number, number, number], ao: number[], metal = 0) => { const b = g.p.length / 3; p.forEach((q, i) => { g.p.push(...q); g.n.push(...n); g.s.push(metal, ao[i]); }); for (let i = 1; i < p.length - 1; i++) g.ix.push(b, b + i, b + i + 1); };
    const w = .23, o: [number, number, number][] = [[-w, .52, -.19], [w, .52, -.19], [w, .77, -.235], [w * .72, .84, -.26], [-w * .72, .84, -.26], [-w, .77, -.235]]; wiel(o, [0, .19, .98], [.62, .62, .95, 1, 1, .95]); wiel(o.map(([x, y, z]) => [x, y, z - .025] as [number, number, number]).reverse(), [0, -.19, -.98], [.7, .75, .75, .7, .45, .45]);
    const q = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([u, v]) => { const a = siedzisko(u, v); a[0] = u * (v > 0 ? .19 : .215); return a; }); if (zajete) wiel(q, [0, 1, .06], [.8, .8, 1, 1]); else { wiel(q, [0, -.43, .90], [.42, .42, .9, .9]); wiel([...q].reverse(), [0, .43, -.90], [.8, .8, .4, .4]); }
    for (const x of [-.205, .205]) { const l: [number, number, number][] = [[x - .017, .06, -.285], [x + .017, .06, -.285], [x + .017, .56, -.25], [x - .017, .56, -.25]]; wiel(l, [0, 0, 1], [.55, .55, .9, .9], 1); wiel([...l].reverse(), [0, 0, -1], [.9, .9, .55, .55], 1); }      // nogi: bez nich dalekie rzędy wiszą w powietrzu
  }
  return g.geo();
}
/** materiał krzesełek; `daleko`: egzemplarze w promieniu R od punktu uOko chowają się, bo stoją tam dokładne */
const R = 22, PAS = 6, RH = 7, OKO = { value: new THREE.Vector3(1e9, 0, 0) };
/** granica dokładnej bryły, inna dla każdego egzemplarza, żeby przejście nie rysowało łuku; ten sam wzór w shaderze (fala trójkątna, więc bez skoków przy różnej dokładności) */
const promien = (x: number, z: number) => { const f = x * 1.37 + z * 2.11; return R - PAS * Math.abs((f - Math.floor(f)) * 2 - 1); };
function tworzywo(budowa: boolean, daleko: boolean) {
  const m = latka(new THREE.MeshStandardMaterial({ roughness: daleko ? .42 : .33 }), { klucz: `krzeslo${budowa}${daleko}`, budowa, lampy: true, wzor: 'alb = mix(alb * vColor.rgb, vec3(.42, .44, .45), vS.x) * vS.y;' }), o = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => { o.call(m, s, r); s.uniforms.uOko = OKO; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aS; varying vec2 vS; uniform vec3 uOko;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvS = aS;${daleko ? ` { vec3 d = instanceMatrix[3].xyz - uOko; float r = ${R}. - ${PAS}. * abs(fract(instanceMatrix[3].x * 1.37 + instanceMatrix[3].z * 2.11) * 2. - 1.); if (dot(d, d) <= r * r) transformed = vec3(0.); }` : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vS;'); };
  return m;
}
/** tabliczka z numerem u góry oparcia, od strony siedzącego (zdjęcia: owal ok. 7 x 5 cm) */
function tabliczki(ile: number) {
  const g = new THREE.PlaneGeometry(.08, .053).rotateX(-.2).translate(0, .787, -.2475), nr = new THREE.InstancedBufferAttribute(new Float32Array(ile), 1); g.setAttribute('aNr', nr);
  const map = numeryMiejsc(); map.flipY = true; const m = latka(new THREE.MeshStandardMaterial({ map, roughness: .45, alphaTest: .4, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), { klucz: 'tabliczki', budowa: true, lampy: true }), o = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => { o.call(m, s, r); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aNr;').replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = vec2(mod(aNr, ${TABLICZKI[0]}.) + uv.x, ${TABLICZKI[1] - 1}. - floor(aNr / ${TABLICZKI[0]}.) + uv.y) / vec2(${TABLICZKI[0]}., ${TABLICZKI[1]}.);`); };
  const im = new THREE.InstancedMesh(g, m, ile); im.count = 0; im.frustumCulled = false; im.receiveShadow = true; return { im, nr };
}
export class Krzesla {
  readonly grupa = new THREE.Group(); private daleko: THREE.InstancedMesh[] = []; private blisko: THREE.InstancedMesh[]; private ksztalt: Record<string, THREE.BufferGeometry> = {}; private rozlozone = false; private tab = tabliczki(2600); private ostatnio = new THREE.Vector3(1e9, 0, 0); private kol: Float32Array; private kol15: Float32Array;
  constructor(readonly m: Miejsca) {
    for (const z of [false, true]) for (const s of [0, 1, 2] as const) this.ksztalt[`${z}${s}`] = krzeselko(z, s);
    const mD = [tworzywo(false, true), tworzywo(true, true)];
    const M = new THREE.Matrix4(), Y = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1), P = new THREE.Vector3(), c = new THREE.Color(); const gd = this.ksztalt.false0;
    this.kol = new Float32Array(m.n * 3); this.kol15 = new Float32Array(m.n * 3);
    for (let i = 0; i < m.n; i++) { const v = 0.93 + ((i * 7919) % 97) / 97 * 0.1; for (const [t, b] of [[this.kol, 0], [this.kol15, 3]] as const) { c.set([0xe7e3d6, 0xa4121f, 0x17191c][m.dane[i * 4 + b]]).multiplyScalar(v); t.set([c.r, c.g, c.b], i * 3); } }
    for (const w of [true, false]) for (let kw = 0; kw < 4; kw++) {              // osobno etapy i ćwiartki (odrzucanie poza kadrem)
      const id: number[] = []; for (let i = 0; i < m.n; i++) if (zachod(m.dane[i * 4 + 1]) === w && ((m.poz[i * 4] > 0 ? 1 : 0) + (m.poz[i * 4 + 1] > 0 ? 2 : 0)) === kw) id.push(i);
      if (!id.length) continue; const im = new THREE.InstancedMesh(gd, mD[+!w], id.length);
      id.forEach((s, k) => { this.macierz(s, M, q, P, S, Y); im.setMatrixAt(k, M); im.setColorAt(k, c.fromArray(this.kol, s * 3)); }); im.userData.id = id; im.userData.w = w; im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); this.daleko.push(im); this.grupa.add(im);
    }
    this.blisko = [2300, 400].map((ile, s) => { const im = new THREE.InstancedMesh(this.ksztalt[`false${s + 1}`], tworzywo(true, false), ile); im.setColorAt(0, c); im.count = 0; im.frustumCulled = false; im.receiveShadow = true; this.grupa.add(im); return im; }); this.grupa.add(this.tab.im);
  }
  /** siedziska rozłożone (kibice na trybunach) albo złożone */
  zajete(on: boolean) { if (on === this.rozlozone) return; this.rozlozone = on; for (const im of this.daleko) im.geometry = this.ksztalt[`${on}0`]; this.blisko.forEach((im, s) => { im.geometry = this.ksztalt[`${on}${s + 1}`]; }); }
  private macierz(i: number, M: THREE.Matrix4, q: THREE.Quaternion, P: THREE.Vector3, S: THREE.Vector3, Y: THREE.Vector3) { const p = this.m.poz, k = i * 4; q.setFromAxisAngle(Y, p[k + 3]); M.compose(P.set(p[k], p[k + 2], -p[k + 1]), q, S); }
  /** krzesełka do 22 m od kamery: pełna bryła ze stelażem, w tym do 7 m gęstsza siatka */
  update(oko: THREE.Vector3) {
    if (oko.distanceToSquared(this.ostatnio) < 4) return; this.ostatnio.copy(oko); OKO.value.copy(oko); const p = this.m.poz, M = new THREE.Matrix4(), q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), Y = new THREE.Vector3(0, 1, 0), c = new THREE.Color(), n = [0, 0]; let t = 0;
    for (let i = 0; i < this.m.n; i++) { const k = i * 4, dx = p[k] - oko.x, dz = -p[k + 1] - oko.z, dy = p[k + 2] - oko.y, d = dx * dx + dy * dy + dz * dz; if (d > R * R || d > promien(p[k], -p[k + 1]) ** 2) continue; if (!this.etapN && !zachod(this.m.dane[k + 1])) continue; const s = d < RH * RH && n[1] < 400 ? 1 : 0, im = this.blisko[s]; if (n[s] >= im.instanceMatrix.count) continue;
      this.macierz(i, M, q, P, S, Y); im.setMatrixAt(n[s], M); im.setColorAt(n[s]++, c.fromArray(this.etapN ? this.kol : this.kol15, i * 3)); if (t < 2600) { this.tab.im.setMatrixAt(t, M); this.tab.nr.setX(t++, this.m.bilet[k + 2]); } }
    this.blisko.forEach((im, s) => { im.count = n[s]; im.instanceMatrix.needsUpdate = true; im.instanceColor!.needsUpdate = true; }); this.tab.im.count = t; this.tab.im.instanceMatrix.needsUpdate = this.tab.nr.needsUpdate = true;
  }
  etapN = true;
  najblizsze(x: number, z: number) { let d2 = 1e9, id = 0; for (let i = 0; i < this.m.n; i++) { const d = (this.m.poz[i * 4] - x) ** 2 + (this.m.poz[i * 4 + 1] + z) ** 2; if (d < d2) { d2 = d; id = i; } } return id; }
  pokazEtap(pelny: boolean) { this.etapN = pelny; const c = new THREE.Color(); for (const im of this.daleko) { if (!im.userData.w) { im.visible = pelny; continue; } (im.userData.id as number[]).forEach((s, k) => im.setColorAt(k, c.fromArray(pelny ? this.kol : this.kol15, s * 3))); im.instanceColor!.needsUpdate = true; } this.odswiez(); }
  odswiez() { this.ostatnio.set(1e9, 0, 0); }
  /** krzesełko pod kursorem: trafione wprost albo najbliższe punktu na betonie (do 1,4 m); dach i ściany zasłaniają */
  traf(r: THREE.Raycaster, bryly: THREE.Object3D[]): number {
    const tlo = r.intersectObjects(bryly, true).find((h) => !/Szklo_|Siatka|Pilkochwyt|Porecz|Palak/.test(h.object.name)); let best = tlo?.distance ?? Infinity, id = -1;
    for (const im of this.daleko) { if (!im.visible) continue; const h = r.intersectObject(im)[0]; if (h && h.distance < best) { best = h.distance; id = im.userData.id[h.instanceId!]; } }
    if (id >= 0 || !tlo) return id; let d2 = 1.96; const q = tlo.point, p = this.m.poz;
    for (let i = 0; i < this.m.n; i++) { if (!this.etapN && !zachod(this.m.dane[i * 4 + 1])) continue; const k = i * 4, d = (p[k] - q.x) ** 2 + (p[k + 2] + .4 - q.y) ** 2 + (p[k + 1] + q.z) ** 2; if (d < d2) { d2 = d; id = i; } }
    return id;
  }
}
