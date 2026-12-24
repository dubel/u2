import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { numeryMiejsc, TABLICZKI } from './napisy';
import { latka } from './stadion';

export interface Miejsca { n: number; poz: Float32Array; dane: Uint8Array; bilet: Uint8Array }   // x,y,z(sceny),yaw | barwa, strona, rząd modelu, barwa 2015 | sektor (255: ławka), rząd i miejsce z biletu, 0
export async function wczytajMiejsca(): Promise<Miejsca> {
  const b = await (await fetch('assets/krzeselka.bin')).arrayBuffer(), n = new Uint32Array(b, 0, 1)[0];
  return { n, poz: new Float32Array(b, 4, n * 4), dane: new Uint8Array(b, 4 + n * 16, n * 4), bilet: new Uint8Array(b, 4 + n * 20, n * 4) };
}
const zachod = (s: number) => s === 3 || s === 4 || s === 5 || s === 8 || s === 9;

/** profil krzesełka: skorupa z podniesionym siedziskiem jak na zdjęciach */
function bliskie() {
  const prof: [number, number][] = [[0.17, 0.42], [0.05, 0.405], [-0.1, 0.41], [-0.17, 0.47], [-0.2, 0.62], [-0.235, 0.8], [-0.25, 0.83]], W = [0.19, 0.215, 0.22, 0.22, 0.215, 0.2, 0.16];
  const pos: number[] = [], idx: number[] = [], M = 4;
  prof.forEach(([z, y], i) => { for (let k = 0; k <= M; k++) { const u = k / M * 2 - 1; pos.push(u * W[i], y + 0.02 * u * u * (i < 3 ? 1 : 0), z + 0.045 * u * u * (i > 2 ? 1 : 0)); } });
  for (let i = 0; i < prof.length - 1; i++) for (let k = 0; k < M; k++) { const a = i * (M + 1) + k, b = a + 1, c = a + M + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const spod = g.clone(); const p = spod.attributes.position as THREE.BufferAttribute, q = spod.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) { p.setXYZ(i, p.getX(i) - q.getX(i) * .022, p.getY(i) - q.getY(i) * .022, p.getZ(i) - q.getZ(i) * .022); q.setXYZ(i, -q.getX(i), -q.getY(i), -q.getZ(i)); }
  const id = spod.index!; for (let i = 0; i < id.count; i += 3) { const t = id.getX(i); id.setX(i, id.getX(i + 1)); id.setX(i + 1, t); }
  return mergeGeometries([g, spod])!;
}
function dalekie() {
  const pos: number[] = [], f = (a: number[][]) => { const [p, q, r, s] = a; pos.push(...p, ...q, ...r, ...p, ...r, ...s); };
  const w = .21; f([[-w, .42, .16], [w, .42, .16], [w, .42, -.15], [-w, .42, -.15]]); f([[-w, .42, -.15], [w, .42, -.15], [w, .82, -.24], [-w, .82, -.24]]); f([[w, .36, -.17], [-w, .36, -.17], [-w, .82, -.26], [w, .82, -.26]]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
/** tabliczka z numerem u góry oparcia, od strony siedzącego (zdjęcia: owal ok. 7 x 5 cm) */
function tabliczki(ile: number) {
  const g = new THREE.PlaneGeometry(.08, .053).rotateX(-.2).translate(0, .745, -.217), nr = new THREE.InstancedBufferAttribute(new Float32Array(ile), 1); g.setAttribute('aNr', nr);
  const map = numeryMiejsc(); map.flipY = true; const m = latka(new THREE.MeshStandardMaterial({ map, roughness: .45, alphaTest: .4, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), { klucz: 'tabliczki', budowa: true, lampy: true }), o = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => { o.call(m, s, r); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aNr;').replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = vec2(mod(aNr, ${TABLICZKI[0]}.) + uv.x, ${TABLICZKI[1] - 1}. - floor(aNr / ${TABLICZKI[0]}.) + uv.y) / vec2(${TABLICZKI[0]}., ${TABLICZKI[1]}.);`); };
  const im = new THREE.InstancedMesh(g, m, ile); im.count = 0; im.frustumCulled = false; im.receiveShadow = true; return { im, nr };
}
export class Krzesla {
  readonly grupa = new THREE.Group(); private daleko: THREE.InstancedMesh[] = []; private blisko: THREE.InstancedMesh; private nogi: THREE.InstancedMesh; private tab = tabliczki(2600); private ostatnio = new THREE.Vector3(1e9, 0, 0); private kol: Float32Array; private kol15: Float32Array;
  constructor(readonly m: Miejsca) {
    const mat = (b: boolean) => latka(new THREE.MeshStandardMaterial({ roughness: 0.38 }), { klucz: 'krzeslo' + b, budowa: b, lampy: true, wzor: 'alb *= vColor.rgb;' });
    const M = new THREE.Matrix4(), Y = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1), P = new THREE.Vector3(), c = new THREE.Color(); const gd = dalekie(), gb = bliskie();
    this.kol = new Float32Array(m.n * 3); this.kol15 = new Float32Array(m.n * 3);
    for (let i = 0; i < m.n; i++) { const v = 0.93 + ((i * 7919) % 97) / 97 * 0.1; for (const [t, b] of [[this.kol, 0], [this.kol15, 3]] as const) { c.set([0xe6e7e4, 0xb8101f, 0x17191c][m.dane[i * 4 + b]]).multiplyScalar(v); t.set([c.r, c.g, c.b], i * 3); } }
    for (const w of [true, false]) for (let kw = 0; kw < 4; kw++) {              // osobno etapy i ćwiartki (odrzucanie poza kadrem)
      const id: number[] = []; for (let i = 0; i < m.n; i++) if (zachod(m.dane[i * 4 + 1]) === w && ((m.poz[i * 4] > 0 ? 1 : 0) + (m.poz[i * 4 + 1] > 0 ? 2 : 0)) === kw) id.push(i);
      if (!id.length) continue; const im = new THREE.InstancedMesh(gd, mat(!w), id.length);
      id.forEach((s, k) => { this.macierz(s, M, q, P, S, Y); im.setMatrixAt(k, M); im.setColorAt(k, c.fromArray(this.kol, s * 3)); }); im.userData.id = id; im.userData.w = w; im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); this.daleko.push(im); this.grupa.add(im);
    }
    this.blisko = new THREE.InstancedMesh(gb, mat(true), 2600); this.blisko.setColorAt(0, c); this.blisko.count = 0; this.blisko.frustumCulled = false; this.blisko.receiveShadow = true;
    const n = mergeGeometries([new THREE.BoxGeometry(.05, .3, .05).translate(-.13, .27, -.14), new THREE.BoxGeometry(.05, .3, .05).translate(.13, .27, -.14), new THREE.BoxGeometry(.34, .04, .05).translate(0, .38, -.12)])!;
    this.nogi = new THREE.InstancedMesh(n, latka(new THREE.MeshStandardMaterial({ color: 0x8b9094, roughness: .5, metalness: .6 }), { klucz: 'nogi', budowa: true, lampy: true }), 2600); this.nogi.count = 0; this.nogi.frustumCulled = false; this.grupa.add(this.blisko, this.nogi, this.tab.im);
  }
  private macierz(i: number, M: THREE.Matrix4, q: THREE.Quaternion, P: THREE.Vector3, S: THREE.Vector3, Y: THREE.Vector3) { const p = this.m.poz, k = i * 4; q.setFromAxisAngle(Y, p[k + 3]); M.compose(P.set(p[k], p[k + 2], -p[k + 1]), q, S); }
  /** krzesełka do 26 m od kamery: pełna skorupa i stelaż */
  update(oko: THREE.Vector3) {
    if (oko.distanceToSquared(this.ostatnio) < 9) return; this.ostatnio.copy(oko); const p = this.m.poz, M = new THREE.Matrix4(), q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(1.03, 1.03, 1.03), Y = new THREE.Vector3(0, 1, 0), c = new THREE.Color(); let n = 0;
    for (let i = 0; i < this.m.n && n < 2600; i++) { const k = i * 4, dx = p[k] - oko.x, dz = -p[k + 1] - oko.z, dy = p[k + 2] - oko.y; if (dx * dx + dy * dy + dz * dz > 676) continue; if (!this.etapN && !zachod(this.m.dane[k + 1])) continue; this.macierz(i, M, q, P, S, Y); this.blisko.setMatrixAt(n, M); this.nogi.setMatrixAt(n, M); this.tab.im.setMatrixAt(n, M); this.tab.nr.setX(n, this.m.bilet[k + 2]); this.blisko.setColorAt(n, c.fromArray(this.etapN ? this.kol : this.kol15, i * 3)); n++; }
    this.blisko.count = this.nogi.count = this.tab.im.count = n; this.tab.im.instanceMatrix.needsUpdate = this.tab.nr.needsUpdate = true; this.blisko.instanceMatrix.needsUpdate = this.nogi.instanceMatrix.needsUpdate = true; if (this.blisko.instanceColor) this.blisko.instanceColor.needsUpdate = true;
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
