import * as THREE from 'three';
import type { Miejsca } from './krzesla';
import { TELEFON, wczytaj } from './tekstury';
import { RACE, U } from './stadion';
/** Kibice: sprite'y z atlasu (postacie Mixamo z estadiodagruz) na krzesełkach, jedno rysowanie. */
type Klip = 'Idle' | 'Clap' | 'Cheer' | 'Excited' | 'Jump' | 'Scarf'; const KLIPY: Klip[] = ['Idle', 'Clap', 'Cheer', 'Excited', 'Jump', 'Scarf'];
interface Meta { chars: { tag: string }[]; clips: Record<Klip, [number, number, number]>; frames: number; ortho: [number, number] }
export const los = (s: number) => { const x = Math.sin(s * 12.9898) * 43758.5453; return x - Math.floor(x); };
/** czy na krzesełku siedzi kibic (młyn pełniejszy, ławki puste) */
export const zajete = (m: Miejsca, i: number) => { const s = m.dane[i * 4 + 1]; return s < 9 && los(i + 1) < (s === 8 ? .7 : s === 6 ? .97 : .9); };
export class Kibice {
  mesh = new THREE.Mesh(new THREE.InstancedBufferGeometry(), new THREE.MeshBasicMaterial()); gotowe = false; liczba = 0; private wN = 0; private id: number[] = []; private m!: Miejsca;
  private u = { uTime: { value: 0 }, uStan: { value: 0 }, uPop: { value: 0 }, uZm: { value: -100 }, uOprawa: { value: 0 }, uKlipy: { value: [] as THREE.Vector3[] }, uSwiatlo: { value: new THREE.Color(1, 1, 1) }, uRace: U.uRace, uRaceKol: U.uRaceKol, uRaceI: U.uRaceI };
  async wczytaj(m: Miejsca) {
    if (this.gotowe) return;
    // telefon dostaje gotowe atlasy w połowie rozmiaru: zmniejszanie dużych na płótnie wymagało chwilowo ponad 150 MB
    const [meta, cialo, szalik] = await Promise.all([fetch('assets/kibice.json').then((r) => r.json() as Promise<Meta>), wczytaj(TELEFON ? 'assets/kibice_telefon.webp' : 'assets/kibice.webp', 4096, true, 4), wczytaj(TELEFON ? 'assets/kibice_szaliki_telefon.webp' : 'assets/kibice_szaliki.webp', 4096, true, 4)]);
    const tag = (t: string) => meta.chars.flatMap((c, i) => ((c.tag ?? '') === t ? [i] : [])), biali = tag('white'), zwykli = tag(''), czarni = tag('black'); const id: number[] = [];
    for (let i = 0; i < m.n; i++) if (zajete(m, i)) id.push(i);
    const z = (i: number) => { const s = m.dane[i * 4 + 1]; return s === 3 || s === 4 || s === 5 || s === 8; }; id.sort((a, b) => Number(z(b)) - Number(z(a))); this.wN = id.filter(z).length;   // najpierw etap 2015
    this.id = id; this.m = m; const n = (this.liczba = id.length), poz = new Float32Array(n * 3), kier = new Float32Array(n), stoi = new Float32Array(n), dane = new Float32Array(n * 4);
    id.forEach((i, k) => { const x = m.poz[i * 4], y = m.poz[i * 4 + 2], zz = -m.poz[i * 4 + 1], a = m.poz[i * 4 + 3], mlyn = m.dane[i * 4 + 1] === 6; poz.set([x + Math.sin(a) * .16, y, zz + Math.cos(a) * .16], k * 3); kier[k] = a + (los(k * 5 + 1) - .5) * .5;
      const r = los(k * 3 + 2), pula = r < (mlyn ? .72 : .42) ? biali : r < .9 ? zwykli : czarni; dane.set([pula[Math.floor(los(k * 19 + 4) * pula.length)], los(k * 11 + 5), los(k * 13 + 7) < (mlyn ? .8 : .45) ? 1 : 0, .82 + los(k * 17 + 9) * .3], k * 4); });
    const g = this.mesh.geometry as THREE.InstancedBufferGeometry, q = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
    g.setAttribute('aPos', new THREE.InstancedBufferAttribute(poz, 3)); g.setAttribute('aKier', new THREE.InstancedBufferAttribute(kier, 1)); g.setAttribute('aStoi', new THREE.InstancedBufferAttribute(stoi, 1)); g.setAttribute('aDane', new THREE.InstancedBufferAttribute(dane, 4)); g.instanceCount = n; this.u.uKlipy.value = KLIPY.map((c) => new THREE.Vector3(...meta.clips[c]));
    const mat = new THREE.MeshBasicMaterial({ map: cialo, alphaTest: .5 }); mat.alphaToCoverage = true; const kol = (meta.frames * 2).toFixed(1), rz = meta.chars.length.toFixed(1);
    mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, this.u, { uSzalik: { value: szalik } });
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        ${RACE} varying vec3 vR; attribute float aStoi; uniform float uOprawa; attribute vec3 aPos; attribute float aKier; attribute vec4 aDane; uniform float uTime, uZm; uniform int uStan, uPop; uniform vec3 uKlipy[6]; varying vec2 vC; varying float vS, vT, vY;`)
        .replace('#include <uv_vertex>', `#include <uv_vertex>
        int k = uTime - uZm > aDane.y * .9 + .012 * length(aPos.xz) ? uStan : uPop; if (k == 5 && aDane.z < .5) k = 1; if (aStoi * uOprawa > .5) k = 0;   // trzyma karton albo płachtę
        vec3 c = uKlipy[k]; float f = floor(mod((uTime * (1. + (aDane.y - .5) * .3) / max(c.z, .2) + aDane.y * 7.) * c.y, c.y));
        vec3 doK = cameraPosition - aPos; float tyl = dot(normalize(doK.xz), vec2(sin(aKier), cos(aKier))) < 0. ? 1. : 0.; vC = vec2(tyl * ${meta.frames.toFixed(1)} + c.x + f, aDane.x); vS = aDane.z; vT = aDane.w; vY = position.y;`)
        .replace('#include <begin_vertex>', `vec2 d = normalize(doK.xz + 1e-4); vec3 transformed = aPos; vR = race(aPos + vec3(0., 1.3, 0.), vec3(0., 0., -1.)) * .8; transformed += vec3(d.y, 0., -d.x) * position.x * ${meta.ortho[0].toFixed(3)} + vec3(0., position.y * ${meta.ortho[1].toFixed(3)}, 0.);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uSzalik; uniform vec3 uSwiatlo; varying vec3 vR; varying vec2 vC; varying float vS, vT, vY;')
        .replace('#include <map_fragment>', `vec2 q = vec2((vC.x + vMapUv.x) / ${kol}, 1. - (vC.y + 1. - vMapUv.y) / ${rz}); vec4 t = texture2D(map, q), z = texture2D(uSzalik, q) * vS; t.rgb = mix(t.rgb * vT, z.rgb, z.a); t.a = max(t.a, z.a); diffuseColor *= t; diffuseColor.rgb *= (uSwiatlo + vR) * (.55 + .55 * vY);`); };
    mat.customProgramCacheKey = () => 'kibice'; this.mesh.material = mat; this.mesh.frustumCulled = false; this.gotowe = true;
  }
  etap(pelny: boolean) { (this.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = pelny ? this.liczba : this.wN; }
  klip(k: Klip) { const i = KLIPY.indexOf(k); if (this.u.uStan.value === i) return; this.u.uPop.value = this.u.uStan.value; this.u.uStan.value = i; this.u.uZm.value = this.u.uTime.value; }
  /** kto trzyma karton, płachtę albo racę, stoi spokojnie; `f` mówi to o krzesełku */
  oprawa(f: ((m: Miejsca, i: number) => boolean) | null) { this.u.uOprawa.value = f ? 1 : 0; if (!f) return; const a = this.mesh.geometry.getAttribute('aStoi') as THREE.InstancedBufferAttribute; this.id.forEach((i, k) => a.setX(k, f(this.m, i) ? 1 : 0)); a.needsUpdate = true; }
  swiatlo(c: THREE.Color) { this.u.uSwiatlo.value.copy(c); }
  update(dt: number) { this.u.uTime.value += dt; }
}
