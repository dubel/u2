import * as THREE from 'three';
import type { Miejsca } from './krzesla';
import { los, zajete } from './kibice';
/** Oprawa z meczu otwarcia (22.04.2022, wzór: zdjęcie z trybuny północnej): kartoniada biel-czerwień-biel na wschodzie, południu
 *  i obu łukach południowych (zachodni do ok. 3/4), na południu sektorówka „ŁKS” trzymana nad głowami. */
const KROK = .87, KRAW = 62.4, zr = (r: number) => 1.35 + .34 * r + .19 * Math.max(0, r - 10);            // jak w builderze: posadzka rzędu
const PLACHTA = { x: 29.6, r0: 2.2, r1: 27.4, nad: 2.02 };
/** barwa kartonu: 0 biały, 1 czerwony, -1 brak */
export function karton(m: Miejsca, i: number) {
  const s = m.dane[i * 4 + 1], r = m.dane[i * 4 + 2], x = m.poz[i * 4], y = m.poz[i * 4 + 1]; if (s !== 0 && s !== 5 && s !== 6 && s !== 7) return -1;
  if (s === 6 && Math.abs(x) < PLACHTA.x + .3 && r >= 2 && r <= 27) return -1;
  const fala = .9 * Math.sin(y * .33) * (s === 0 ? 1 : 0), czerw = r >= 11 + fala && r <= 19 + fala * .5;
  if (s === 5) { const f = Math.atan2(-x - 32, -y - 52.2) / (Math.PI / 2) + (los(i * 7 + 3) - .5) * .12; if (f > (czerw ? .7 : .86)) return -1; }
  return los(i * 29 + 5) < .88 ? (czerw ? 1 : 0) : -1;
}
export class Oprawa {
  readonly grupa = new THREE.Group(); gotowe = false; private cel = 0;
  private u = { uTime: { value: 0 }, uJest: { value: 0 }, uSwiatlo: { value: new THREE.Color(1, 1, 1) }, tP: { value: null as THREE.Texture | null } };
  constructor() { this.grupa.visible = false; }
  async wczytaj(m: Miejsca) {
    if (this.gotowe) return; const t = await new THREE.TextureLoader().loadAsync('assets/sektorowka.webp'); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; this.u.tP.value = t;
    const poz: number[] = [], dane: number[] = [];
    for (let i = 0; i < m.n; i++) { if (!zajete(m, i)) continue; const k = karton(m, i); if (k < 0) continue; const a = m.poz[i * 4 + 3]; poz.push(m.poz[i * 4] + Math.sin(a) * .42, m.poz[i * 4 + 2] + 1.42 + los(i * 3 + 1) * .34, -m.poz[i * 4 + 1] + Math.cos(a) * .42, a + (los(i * 5 + 2) - .5) * .9); dane.push(k, los(i * 11 + 7)); }
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(.56, .39); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(poz), 4)); g.setAttribute('aD', new THREE.InstancedBufferAttribute(new Float32Array(dane), 2)); g.instanceCount = dane.length / 2;
    const kart = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: this.u,
      vertexShader: /* glsl */`attribute vec4 aP; attribute vec2 aD; uniform float uTime, uJest; varying vec3 vK; varying float vS;
        void main() { float w = clamp(uJest * 3.2 - .9 * aD.y - 1.2 * smoothstep(-52., 90., -aP.z), 0., 1.); w = w * w * (3. - 2. * w);   // fala: karty idą w górę kolejno, od południa na północ
          float p = -.38 + (aD.y - .5) * .9 + .07 * sin(uTime * (1.3 + aD.y) + aD.y * 40.), r = (fract(aD.y * 17.) - .5) * .55, cy = cos(aP.w), sy = sin(aP.w);
          vec2 q = mat2(cos(r), sin(r), -sin(r), cos(r)) * position.xy; vec3 l = vec3(q.x, q.y * cos(p), q.y * sin(p)); vec3 s = vec3(l.x * cy + l.z * sy, l.y, -l.x * sy + l.z * cy) * step(.001, w);
          s += aP.xyz + vec3(0., (w - 1.) * .9 + .03 * sin(uTime * 2. + aD.y * 60.), 0.); vK = aD.x > .5 ? vec3(.36, .010, .020) : vec3(.54, .54, .535); vS = .62 + .5 * fract(aD.y * 31.); gl_Position = projectionMatrix * viewMatrix * vec4(s, 1.); }`,
      fragmentShader: 'uniform vec3 uSwiatlo; varying vec3 vK; varying float vS; void main() { gl_FragColor = vec4(vK * vS * uSwiatlo * (gl_FrontFacing ? 1. : .55), 1.); }' }));
    // płachta: siatka po rzędach, fałdy i falowanie w shaderze; rozwija się od górnego rzędu w dół
    const NX = 96, NY = 44, v: number[] = [], uv: number[] = [], id: number[] = [];
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const a = i / NX, b = j / NY, r = PLACHTA.r0 + (PLACHTA.r1 - PLACHTA.r0) * b; v.push((1 - 2 * a) * (PLACHTA.x - .5 * b), zr(r) + PLACHTA.nad, KRAW + r * KROK); uv.push(a, b); if (i < NX && j < NY) { const k = j * (NX + 1) + i; id.push(k, k + 1, k + NX + 2, k, k + NX + 2, k + NX + 1); } }
    const p = new THREE.BufferGeometry(); p.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); p.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); p.setIndex(id);
    const pl = new THREE.Mesh(p, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: this.u,
      vertexShader: /* glsl */`uniform float uTime; varying vec2 vU; varying float vF;
        float f(vec2 p) { return .09 * sin(p.x * .9 + 1.7 * sin(p.y * .5) + uTime * .9) + .07 * sin(p.y * 1.9 - uTime * 1.3 + p.x * .35) + .035 * sin(p.x * 2.7 + p.y * 1.1 + uTime * 2.1); }
        void main() { vec3 p = position; vec2 q = p.xz; float h = f(q); vF = (f(q + vec2(.25, 0.)) - h) * 1.5 + (f(q + vec2(0., .25)) - h) * 2.; p.y += h; vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
      fragmentShader: 'uniform sampler2D tP; uniform vec3 uSwiatlo; uniform float uJest; varying vec2 vU; varying float vF; void main() { if (1. - vU.y > uJest * 1.6 - .4) discard; vec3 c = texture2D(tP, vU).rgb * .66; gl_FragColor = vec4(c * uSwiatlo * (gl_FrontFacing ? 1. + clamp(vF * 1.6, -.3, .22) : .3), 1.); }' }));
    kart.frustumCulled = false; this.grupa.add(kart, pl); this.gotowe = true;
  }
  pokaz(on: boolean) { this.cel = on ? 1 : 0; if (on) this.grupa.visible = true; }
  /** od razu w stanie końcowym (zrzuty) */
  natychmiast() { this.u.uJest.value = this.cel; this.grupa.visible = this.cel > 0; }
  swiatlo(c: THREE.Color) { this.u.uSwiatlo.value.copy(c); }
  update(dt: number) { this.u.uTime.value += dt; const j = this.u.uJest, d = this.cel - j.value; j.value += Math.sign(d) * Math.min(Math.abs(d), dt / 4.5); if (!j.value && !this.cel) this.grupa.visible = false; }
}
