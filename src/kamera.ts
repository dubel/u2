import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { MeshBVH } from 'three-mesh-bvh';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BTN, Pad } from './gamepad';
export type Tryb = 'film' | 'orbita' | 'spacer' | 'miejsce' | 'trasa';
type V = [number, number, number]; interface Ujecie { a: V; b: V; la: V; lb: V; t: number; f?: [number, number] }
/** ujęcia filmu: x wschód, y wysokość, z = -północ (oś boiska) */
export const FILM: Ujecie[] = [
  { a: [70, 26, 235], b: [-46, 62, 172], la: [0, 9, 40], lb: [0, 6, 0], t: 9, f: [42, 46] },
  { a: [-9, 2.4, 132], b: [-4, 8, 108], la: [0, 9, 92], lb: [0, 15, 90], t: 6, f: [50, 56] },
  { a: [0, 2.0, 57], b: [0, 21, 47], la: [0, 7, 0], lb: [2, 7, -30], t: 7, f: [62, 60] },
  { a: [-34, 1.7, 44], b: [-30, 1.9, 8], la: [38, 11, -10], lb: [42, 9, -4], t: 7, f: [55, 50] },
  { a: [55, 11.6, -46], b: [57, 13, 12], la: [-40, 7, 10], lb: [-42, 8, 0], t: 7, f: [60, 60] },
  { a: [-118, 14, 66], b: [-126, 8, 22], la: [-79, 9, 20], lb: [-79, 9, -4], t: 7, f: [46, 48] },
  { a: [92, 5, 108], b: [104, 11, 30], la: [72, 12, 60], lb: [72, 12, -20], t: 6, f: [52, 52] },
  { a: [20, 118, 40], b: [-10, 74, 16], la: [0, 0, -4], lb: [0, 0, 0], t: 7, f: [58, 58] }
];
export class Kamera {
  /** wysokość gruntu poza bryłami kolizji */
  teren: (x: number, z: number) => number = () => 0;
  tryb: Tryb = 'film'; readonly orbita: OrbitControls; readonly pad = new Pad(); private uj = 0; private t = 0; private yaw = 0; private pitch = 0; private klaw = new Set<string>(); private vy = 0; private bvh: MeshBVH; private lot: { p0: THREE.Vector3; p1: THREE.Vector3; q0: THREE.Quaternion; q1: THREE.Quaternion; t: number; koniec: () => void } | null = null;
  sciemnij: (v: number) => void = () => {}; zmiana: (t: Tryb) => void = () => {};
  constructor(readonly cam: THREE.PerspectiveCamera, el: HTMLElement, kolizje: THREE.Mesh[]) {
    this.orbita = new OrbitControls(cam, el); Object.assign(this.orbita, { enableDamping: true, dampingFactor: .06, minDistance: 6, maxDistance: 520, maxPolarAngle: 1.53, enabled: false }); this.orbita.target.set(0, 6, 0);
    const v = new THREE.Vector3(); this.bvh = new MeshBVH(mergeGeometries(kolizje.map((m) => { const s = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, a = s.attributes.position, p = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld).toArray(p, i * 3); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); return g; }))!);
    addEventListener('keydown', (e) => { if (e.target instanceof HTMLInputElement) return; this.klaw.add(e.code); if ((this.tryb === 'miejsce' || this.tryb === 'trasa') && /^(Key[WASD]|Arrow)/.test(e.code)) this.ustaw('spacer'); }); addEventListener('keyup', (e) => this.klaw.delete(e.code)); addEventListener('blur', () => this.klaw.clear());
    let ciag = false; el.addEventListener('pointerdown', () => { ciag = true; if (this.tryb === 'film') this.ustaw('orbita'); }); addEventListener('pointerup', () => { ciag = false; }); el.addEventListener('wheel', () => { if (this.tryb === 'film') this.ustaw('orbita'); }, { passive: true });
    addEventListener('pointermove', (e) => { if (ciag && this.tryb === 'trasa') { this.ody = THREE.MathUtils.clamp(this.ody + e.movementX * .0032, -2.6, 2.6); this.odp = THREE.MathUtils.clamp(this.odp + e.movementY * .0032, -1, 1); } else if (ciag && (this.tryb === 'spacer' || this.tryb === 'miejsce')) { this.yaw += e.movementX * .0032; this.pitch = THREE.MathUtils.clamp(this.pitch + e.movementY * .0032, -1.4, 1.4); } });
  }
  private zKamery() { const e = new THREE.Euler().setFromQuaternion(this.cam.quaternion, 'YXZ'); this.yaw = e.y; this.pitch = e.x; }
  ustaw(t: Tryb) {
    this.lot = null; this.sciemnij(0); this.orbita.enabled = t === 'orbita';
    if (t === 'orbita') { const d = this.cam.getWorldDirection(new THREE.Vector3()), k = Math.max(20, d.y < -.05 ? Math.min(160, -(this.cam.position.y - 4) / d.y) : 60); this.orbita.target.copy(this.cam.position).addScaledVector(d, k); this.fov(50); }
    if (t === 'spacer') { this.zKamery(); this.fov(68); this.vy = 0; } if (t === 'film') { this.t = 0; } this.tryb = t; this.zmiana(t);
  }
  private fov(f: number) { if (this.cam.fov !== f) { this.cam.fov = f; this.cam.updateProjectionMatrix(); } }
  doPunktu(p: THREE.Vector3, cel: THREE.Vector3, t: Tryb) { this.orbita.enabled = false; const q1 = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(p, cel, new THREE.Vector3(0, 1, 0))); this.sciemnij(0); this.tryb = t; this.zmiana(t); this.lot = { p0: this.cam.position.clone(), p1: p, q0: this.cam.quaternion.clone(), q1, t: 0, koniec: () => { this.zKamery(); if (t === 'orbita') { this.orbita.target.copy(cel); this.orbita.enabled = true; } } }; }
  private ody = 0; private odp = 0; private droga: { p: THREE.Vector3[]; s: number[]; t: number; pauza: number; koniec: () => void } | null = null;
  /** spacer z przewodnikiem: stały krok po łamanej (narożniki ścięte), wzrok kilka metrów naprzód, przeciąganie odchyla głowę */
  prowadz(punkty: THREE.Vector3[], koniec: () => void) {
    const p = [punkty[0].clone()]; for (let i = 1; i < punkty.length - 1; i++) { const a = punkty[i - 1], b = punkty[i], c = punkty[i + 1], r = Math.min(.9, a.distanceTo(b) * .45, b.distanceTo(c) * .45), u = b.clone().lerp(a, r / Math.max(.01, a.distanceTo(b))), w = b.clone().lerp(c, r / Math.max(.01, b.distanceTo(c))); for (let k = 0; k <= 4; k++) { const t = k / 4; p.push(u.clone().multiplyScalar((1 - t) ** 2).addScaledVector(b, 2 * t * (1 - t)).addScaledVector(w, t * t)); } } p.push(punkty[punkty.length - 1].clone());
    const s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.max(.001, p[i].distanceTo(p[i - 1]))); this.ustaw('trasa'); this.fov(70); this.ody = this.odp = 0; this.droga = { p, s, t: 0, pauza: .8, koniec }; const q = this.naDrodze(0), d = this.naDrodze(3); this.cam.position.set(q.x, q.y + 1.68, q.z); this.yaw = Math.atan2(q.x - d.x, q.z - d.z); this.pitch = 0;
  }
  naDrodze(t: number) { const { p, s } = this.droga!, i = Math.max(1, Math.min(p.length - 1, s.findIndex((v) => v >= t) < 0 ? p.length - 1 : s.findIndex((v) => v >= t))); return p[i - 1].clone().lerp(p[i], THREE.MathUtils.clamp((t - s[i - 1]) / (s[i] - s[i - 1]), 0, 1)); }
  get postep() { return this.droga ? this.droga.t / this.droga.s[this.droga.s.length - 1] : 1; }
  private idz(dt: number) {
    const D = this.droga!, L = D.s[D.s.length - 1], c = this.cam.position; if (D.pauza > 0) D.pauza -= dt; const schody = Math.abs(this.naDrodze(D.t + 1.5).y - this.naDrodze(D.t).y) > .2, r = Math.hypot(c.x, c.z), v = schody ? 1.9 : r > 78 && Math.abs(c.y) < 9 ? 4.6 : c.y > 5 && c.y < 6.6 ? 4.2 : 2.6;
    this.krok += (v - this.krok) * Math.min(1, dt * 2.5); if (D.pauza <= 0) D.t = Math.min(L, D.t + this.krok * dt * (this.klaw.has('ShiftLeft') ? 2.5 : 1)); const q = this.naDrodze(D.t), w = this.promien(new THREE.Vector3(q.x, Math.max(q.y, c.y - 1.68) + .8, q.z), new THREE.Vector3(0, -1, 0), 3), y = (w === null ? q.y : Math.max(q.y, c.y - 1.68) + .8 - w);
    c.x = q.x; c.z = q.z; c.y += ((Math.abs(y - q.y) < .9 ? y : q.y) + 1.68 - c.y) * Math.min(1, dt * 9);
    const a = this.naDrodze(Math.min(L, D.t + 2.6)), dx = q.x - a.x, dz = q.z - a.z; if (dx * dx + dz * dz > .3) { let dy = Math.atan2(dx, dz) - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw += dy * Math.min(1, dt * 2.6); } this.pitch += (THREE.MathUtils.clamp((a.y - q.y) * .18, -.3, .3) - this.pitch) * Math.min(1, dt * 2);
    this.cam.quaternion.setFromEuler(new THREE.Euler(this.pitch + this.odp, this.yaw + this.ody, 0, 'YXZ')); if (D.t >= L) { const k = D.koniec; this.droga = null; this.zKamery(); k(); }
  }
  private krok = 0;
  /** najkrótsza droga promienia: używane przez test tras */
  przeszkoda(a: THREE.Vector3, b: THREE.Vector3) { const d = b.clone().sub(a), l = d.length(); return this.promien(a, d.normalize(), l); }
  podloze(p: THREE.Vector3) { const dol = new THREE.Vector3(0, -1, 0); let w = this.promien(p, dol, 60);
    if (w === null || w > 1.3) { const v = this.promien(p.clone().add(new THREE.Vector3(.03, 0, .02)), dol, 60); if (v !== null && (w === null || v < w)) w = v; }   // promień w szczelinie między płytami
    return w === null ? 0 : Math.max(0, p.y - w); }
  /** bliska płaszczyzna: przy pieszym 15 cm, w filmie i orbicie dalej, z lotu 1,5 m (rozdzielczość głębi przy 200 m: ok. 2 mm zamiast 2 cm) */
  glebia() { const n = this.cam.position.y > 30 ? 1.5 : this.tryb === 'film' || this.tryb === 'orbita' ? .5 : .15; if (this.cam.near !== n) { this.cam.near = n; this.cam.updateProjectionMatrix(); } }
  /** widok do odtworzenia po ponownym wczytaniu strony (utrata kontekstu WebGL) */
  stan() { return { tryb: this.tryb === 'trasa' ? 'spacer' as Tryb : this.tryb, p: this.cam.position.toArray(), q: this.cam.quaternion.toArray(), cel: this.orbita.target.toArray(), fov: this.cam.fov }; }
  przywroc(s: ReturnType<Kamera['stan']>) { if (s.tryb === 'film') return; this.cam.position.fromArray(s.p); this.cam.quaternion.fromArray(s.q as [number, number, number, number]); this.ustaw(s.tryb); this.zKamery(); this.orbita.target.fromArray(s.cel); this.fov(s.fov); }
  /** ujęcie o numerze (zrzuty testowe) */
  kadr(i: number, u = .5) { const s = FILM[i]; this.uj = i; this.t = s.t * u; this.film(0); }
  private film(dt: number) {
    const s = FILM[this.uj]; this.t += dt; const u = Math.min(1, this.t / s.t), e = u * u * (3 - 2 * u) * .5 + u * .5, L = (a: V, b: V) => new THREE.Vector3(...a).lerp(new THREE.Vector3(...b), e); this.cam.position.copy(L(s.a, s.b)); this.cam.lookAt(L(s.la, s.lb)); if (s.f) this.fov(s.f[0] + (s.f[1] - s.f[0]) * e);
    this.sciemnij(Math.max(1 - this.t / .5, 1 - (s.t - this.t) / .5, 0)); if (this.t >= s.t) { this.t = 0; this.uj = (this.uj + 1) % FILM.length; }
  }
  private promien(o: THREE.Vector3, d: THREE.Vector3, max: number) { const h = this.bvh.raycastFirst(new THREE.Ray(o, d), THREE.DoubleSide); return h && h.distance < max ? h.distance : null; }
  update(dt: number) {
    this.pad.poll(); const P = this.pad; if (P.connected && this.tryb !== 'spacer' && (P.move.x || P.move.y || P.look.x || P.look.y)) this.ustaw('spacer');
    if (this.lot) { const l = this.lot; l.t = Math.min(1, l.t + dt / 1.9); const u = l.t * l.t * l.t * (l.t * (6 * l.t - 15) + 10); this.cam.position.lerpVectors(l.p0, l.p1, u); this.cam.position.y += Math.sin(u * Math.PI) * Math.min(14, l.p0.distanceTo(l.p1) * .12); this.cam.quaternion.slerpQuaternions(l.q0, l.q1, u); if (l.t >= 1) { l.koniec(); this.lot = null; } return; }
    if (this.tryb === 'trasa' && this.droga) return this.idz(dt); if (this.tryb === 'film') return this.film(dt); if (this.tryb === 'orbita') { this.orbita.update(); if (this.cam.position.y < .8) this.cam.position.y = .8; return; }
    if (P.look.x || P.look.y) { this.yaw -= P.look.x * 2.4 * dt; this.pitch = THREE.MathUtils.clamp(this.pitch - P.look.y * 1.7 * dt, -1.4, 1.4); }
    this.cam.quaternion.setFromEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ')); if (this.tryb !== 'spacer') return;
    const k = (a: string, b: string) => (this.klaw.has(a) || this.klaw.has(b) ? 1 : 0), f = THREE.MathUtils.clamp(k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown') + P.move.y, -1, 1), r = THREE.MathUtils.clamp(k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + P.move.x, -1, 1), v = this.klaw.has('ShiftLeft') || P.sprint > .3 ? 11 : 4.2;
    const p = this.cam.position, d = new THREE.Vector3(-Math.sin(this.yaw) * f + Math.cos(this.yaw) * r, 0, -Math.cos(this.yaw) * f - Math.sin(this.yaw) * r); if (d.lengthSq() > 1) d.normalize(); const EYE = 1.68;
    for (const os of ['x', 'z'] as const) { const s = d[os] * v * dt; if (!s) continue; const kier = new THREE.Vector3(); kier[os] = Math.sign(s); if ([.62, 1.35].every((h) => this.promien(new THREE.Vector3(p.x, p.y - EYE + h, p.z), kier, Math.abs(s) + .32) === null)) p[os] += s; }
    const w = this.promien(new THREE.Vector3(p.x, p.y - EYE + .75, p.z), new THREE.Vector3(0, -1, 0), 60), grunt = Math.max(this.teren(p.x, p.z), w === null ? -99 : p.y - EYE + .75 - w) + EYE;   // stopień do 0,75 m
    if (p.y > grunt + .02) { this.vy -= 14 * dt; p.y = Math.max(grunt, p.y + this.vy * dt); if (p.y === grunt) this.vy = 0; } else { p.y += (grunt - p.y) * Math.min(1, dt * 14); this.vy = 0; if ((this.klaw.has('Space') || P.pressed(BTN.A))) { this.vy = 4.4; p.y += .05; } }
  }
}
