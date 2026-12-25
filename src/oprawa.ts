import * as THREE from 'three';
import type { Miejsca } from './krzesla';
import { los, zajete } from './kibice';
import { TELEFON, wczytaj } from './tekstury';
import { RACE, U } from './stadion';
import { Dym, MAKS, type Zrodlo } from './dym';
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
export type Wariant = 'otwarcie' | 'meczy' | 'dym' | 'race' | 'barwy';
interface Opis { nazwa: string; pora: 'dzien' | 'noc'; karton: (m: Miejsca, i: number) => number; plachta?: 'assets/sektorowka.webp' | 'assets/oprawa_pilka.webp'; transparent?: 'assets/transparent_meczy.webp' | 'assets/transparent_tylko.webp'; zrodla?: (m: Miejsca) => Zrodlo[] }
/** kibice na południu z odpaloną racą albo świecą: losowe krzesełka co najmniej `co` metrów od siebie */
function rece(m: Miejsca, ile: number, co: number, r0: number, r1: number, f: (n: number, x: number, r: number) => Omit<Zrodlo, 'p'>) {
  const w: THREE.Vector3[] = [], z: Zrodlo[] = [], id: number[] = []; for (let i = 0; i < m.n; i++) { const r = m.dane[i * 4 + 2]; if (m.dane[i * 4 + 1] === 6 && r >= r0 && r <= r1 && zajete(m, i)) id.push(i); } id.sort((a, b) => los(a * 7 + 3) - los(b * 7 + 3));
  for (const i of id) { if (z.length >= Math.min(ile, MAKS)) break; const p = new THREE.Vector3(m.poz[i * 4] + .25, m.poz[i * 4 + 2] + 2.05, -m.poz[i * 4 + 1] - .3); if (w.some((q) => q.distanceToSquared(p) < co * co)) continue; w.push(p); z.push({ p, ...f(z.length, p.x, m.dane[i * 4 + 2]) }); }
  return z;
}
const bialy = (m: Miejsca, i: number) => (m.dane[i * 4 + 1] === 6 && m.dane[i * 4 + 2] >= 5 && los(i * 29 + 5) < .9 ? 0 : -1), brak = () => -1;
const WSZYSTKIE: Record<Wariant, Opis> = {
  otwarcie: { nazwa: 'Otwarcie 2022: kartoniada', pora: 'noc', karton, plachta: 'assets/sektorowka.webp' },
  // dwie odsłony jednej oprawy ze zdjęć: najpierw sektorówka i biel, potem dym
  meczy: { nazwa: '„Męczy nas piłka”', pora: 'dzien', karton: bialy, plachta: 'assets/oprawa_pilka.webp', transparent: 'assets/transparent_meczy.webp' },
  dym: { nazwa: '„…ale nie tylko dla piłki”: dym', pora: 'dzien', karton: brak, transparent: 'assets/transparent_tylko.webp', zrodla: (m) => rece(m, 58, 1.7, 2, 15, (n) => ({ start: los(n * 3) * 5, czas: 55 + los(n * 5) * 25, dym: 34 + los(n * 9) * 18, cieplo: 14, barwnik: 0, blask: n % 5 < 2 ? 3 : 0 })) },
  race: { nazwa: 'Racowisko nocą', pora: 'noc', karton: brak, zrodla: (m) => rece(m, 80, 1.9, 3, 20, (n) => ({ start: los(n * 3) * 4, czas: 60 + los(n * 5) * 20, dym: 12 + los(n * 9) * 7, cieplo: 11, barwnik: 0, blask: 5 })) },
  barwy: { nazwa: 'Dymy w barwach i stroboskopy', pora: 'noc', karton: brak, zrodla: (m) => rece(m, 64, 1.9, 2, 18, (n, x) => { const s = n % 5 === 0; return { start: los(n * 3) * 6, czas: 45 + los(n * 5) * 20, dym: s ? 2 : 22, cieplo: s ? 4 : 8, barwnik: s ? 0 : Math.abs(((x + 64) % 21.4) - 10.7) < 5.35 ? 1 : 0, blask: s ? -5 : 0 }; }) }
};
/** Na telefonie tylko oprawy bez dymu i rac: symulacja dymu przekracza na iPhonie pamięć karty i Safari w kółko wczytuje stronę od nowa. */
export const WARIANTY = (TELEFON ? Object.fromEntries(Object.entries(WSZYSTKIE).filter(([, o]) => !o.zrodla)) : WSZYSTKIE) as Record<Wariant, Opis>;
export class Oprawa {
  readonly grupa = new THREE.Group(); gotowe = false; private cel = 0; wariant: Wariant = 'otwarcie'; dym: Dym | null = null; private zrodla: Zrodlo[] = []; private m!: Miejsca; private tekstury = new Map<string, THREE.Texture>();
  kart!: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>; pl!: THREE.Mesh; private tr!: THREE.Mesh; private ogien!: THREE.Points;
  private u = { uTime: { value: 0 }, uJest: { value: 0 }, uSwiatlo: { value: new THREE.Color(1, 1, 1) }, tP: { value: null as THREE.Texture | null }, tT: { value: null as THREE.Texture | null }, uPx: { value: 900 }, uRace: U.uRace, uRaceKol: U.uRaceKol, uRaceI: U.uRaceI };
  constructor() { this.grupa.visible = false; }
  async wczytaj(m: Miejsca) {
    if (this.gotowe) return; this.m = m;
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(.56, .39); g.index = q.index; g.setAttribute('position', q.attributes.position);
    const kart = this.kart = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: this.u,
      vertexShader: /* glsl */`${RACE} attribute vec4 aP; attribute vec2 aD; uniform float uTime, uJest; varying vec3 vK, vR; varying float vS;
        void main() { float w = clamp(uJest * 3.2 - .9 * aD.y - 1.2 * smoothstep(-52., 90., -aP.z), 0., 1.); w = w * w * (3. - 2. * w);   // fala: karty idą w górę kolejno, od południa na północ
          float p = -.38 + (aD.y - .5) * .9 + .07 * sin(uTime * (1.3 + aD.y) + aD.y * 40.), r = (fract(aD.y * 17.) - .5) * .55, cy = cos(aP.w), sy = sin(aP.w);
          vec2 q = mat2(cos(r), sin(r), -sin(r), cos(r)) * position.xy; vec3 l = vec3(q.x, q.y * cos(p), q.y * sin(p)); vec3 s = vec3(l.x * cy + l.z * sy, l.y, -l.x * sy + l.z * cy) * step(.001, w);
          s += aP.xyz + vec3(0., (w - 1.) * .9 + .03 * sin(uTime * 2. + aD.y * 60.), 0.); vK = aD.x > .5 ? vec3(.36, .010, .020) : vec3(.54, .54, .535); vS = .62 + .5 * fract(aD.y * 31.); vR = race(aP.xyz, vec3(0., .3, -.9)); gl_Position = projectionMatrix * viewMatrix * vec4(s, 1.); }`,
      fragmentShader: 'uniform vec3 uSwiatlo; varying vec3 vK, vR; varying float vS; void main() { gl_FragColor = vec4(vK * vS * (uSwiatlo + vR) * (gl_FrontFacing ? 1. : .55), 1.); }' }));
    // płachta: siatka po rzędach, fałdy i falowanie w shaderze; rozwija się od górnego rzędu w dół
    const NX = 96, NY = 44, v: number[] = [], uv: number[] = [], id: number[] = [];
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const a = i / NX, b = j / NY, r = PLACHTA.r0 + (PLACHTA.r1 - PLACHTA.r0) * b; v.push((1 - 2 * a) * (PLACHTA.x - .5 * b), zr(r) + PLACHTA.nad, KRAW + r * KROK); uv.push(a, b); if (i < NX && j < NY) { const k = j * (NX + 1) + i; id.push(k, k + 1, k + NX + 2, k, k + NX + 2, k + NX + 1); } }
    const p = new THREE.BufferGeometry(); p.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); p.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); p.setIndex(id);
    const pl = this.pl = new THREE.Mesh(p, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: this.u,
      vertexShader: /* glsl */`uniform float uTime; varying vec2 vU; varying float vF;
        float f(vec2 p) { return .09 * sin(p.x * .9 + 1.7 * sin(p.y * .5) + uTime * .9) + .07 * sin(p.y * 1.9 - uTime * 1.3 + p.x * .35) + .035 * sin(p.x * 2.7 + p.y * 1.1 + uTime * 2.1); }
        void main() { vec3 p = position; vec2 q = p.xz; float h = f(q); vF = (f(q + vec2(.25, 0.)) - h) * 1.5 + (f(q + vec2(0., .25)) - h) * 2.; p.y += h; vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
      fragmentShader: 'uniform sampler2D tP; uniform vec3 uSwiatlo; uniform float uJest; varying vec2 vU; varying float vF; void main() { if (1. - vU.y > uJest * 1.6 - .4) discard; vec4 t = texture2D(tP, vU); if (t.a < .5) discard; vec3 c = t.rgb * .66; gl_FragColor = vec4(c * uSwiatlo * (gl_FrontFacing ? 1. + clamp(vF * 1.6, -.3, .22) : .3), 1.); }' }));
    // transparent na płocie przed trybuną: płótno zwisa między punktami mocowania
    const tr = this.tr = new THREE.Mesh(new THREE.PlaneGeometry(60, 2.5, 180, 8).rotateY(Math.PI).translate(0, 0, 0), new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: this.u,
      vertexShader: /* glsl */`${RACE} uniform float uTime, uJest; varying vec2 vU; varying float vF; varying vec3 vR; float f(vec2 p) { float s = p.x / 2.5, d = 1. - p.y / 2.5 - .5; return d * (.10 * sin(s * 6.2832) + .05 * sin(p.x * 5.3 + p.y * 1.7) + .03 * sin(p.x * 9.1 - uTime * 1.4)) + .02 * sin(p.x * 3.1 + p.y * 4. + uTime); }
        void main() { vec3 p = position; float z = f(p.xy); vF = (f(p.xy + vec2(.12, 0.)) - z) * 5.; p.y -= .07 * abs(sin(p.x / 2.5 * 3.1416)) * uv.y; p.y = mix(1.25, p.y, smoothstep(0., .6, uJest)); p.z -= z; vU = uv; vec4 w = modelMatrix * vec4(p, 1.); vR = race(w.xyz, vec3(0., 0., -1.)) * .4; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: 'uniform sampler2D tT; uniform vec3 uSwiatlo; uniform float uJest; varying vec2 vU; varying float vF; varying vec3 vR; void main() { if (uJest < .02) discard; vec3 c = texture2D(tT, vU).rgb * .8; gl_FragColor = vec4(c * (uSwiatlo * (.92 + clamp(vF, -.3, .25)) + vR), 1.); }' })); tr.position.set(0, 1.45, 61.55);
    // płomień racy: rozgrzany rdzeń i krótki język ognia; blask i dym dokładają dym.ts oraz race() w materiałach
    const og = new THREE.BufferGeometry(); og.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAKS * 3), 3)); og.setAttribute('aM', new THREE.BufferAttribute(new Float32Array(MAKS * 2), 2));
    const ogien = this.ogien = new THREE.Points(og, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute vec2 aM; uniform float uTime, uPx; varying vec2 vM; void main() { vM = aM; vec4 p = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = max(2.5, .95 * projectionMatrix[1][1] * uPx * .5 / -p.z); if (abs(aM.x) < .01) gl_Position = vec4(2., 2., 2., 1.); }',
      fragmentShader: /* glsl */`uniform float uTime; varying vec2 vM; void main() { vec2 q = gl_PointCoord * 2. - 1.; q.y = -q.y; float s = vM.y * 31.; q.x += .10 * sin(uTime * 31. + s + q.y * 6.) * max(q.y, 0.); float r = length(q * vec2(1., q.y > 0. ? .62 : 1.25)); float rd = exp(-r * r * 46.), og = exp(-r * r * 13.) * (.75 + .25 * sin(uTime * 47. + s)), an = atan(q.y, q.x), isk = pow(max(0., sin(an * 7. + s + uTime * 13.)), 18.) * exp(-r * 4.2) * step(.08, r);
        vec3 c = vM.x > 0. ? vec3(1., .55, .36) * rd * 420. + vec3(1., .05, .04) * og * 60. + vec3(1., .5, .2) * isk * 3. : vec3(.9, .95, 1.) * (rd * 90. + og * 12.); c *= abs(vM.x) * smoothstep(1., .75, length(gl_PointCoord * 2. - 1.)); gl_FragColor = vec4(c, 1.); }` })); ogien.frustumCulled = false;
    kart.frustumCulled = false; this.grupa.add(kart, pl, tr, ogien); this.gotowe = true;
  }
  private async tekstura(u: string) { let t = this.tekstury.get(u); if (!t) { t = await wczytaj(u, 2048); this.tekstury.set(u, t); } return t; }
  private kartony(f: (m: Miejsca, i: number) => number) {
    const m = this.m, g = this.kart.geometry; const poz: number[] = [], dane: number[] = [];
    for (let i = 0; i < m.n; i++) { if (!zajete(m, i)) continue; const k = f(m, i); if (k < 0) continue; const a = m.poz[i * 4 + 3]; poz.push(m.poz[i * 4] + Math.sin(a) * .42, m.poz[i * 4 + 2] + 1.42 + los(i * 3 + 1) * .34, -m.poz[i * 4 + 1] + Math.cos(a) * .42, a + (los(i * 5 + 2) - .5) * .9); dane.push(k, los(i * 11 + 7)); }
    g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(poz), 4)); g.setAttribute('aD', new THREE.InstancedBufferAttribute(new Float32Array(dane), 2)); g.instanceCount = dane.length / 2;
  }
  /** przygotowuje wariant: kartony, płachtę, transparent i źródła dymu */
  async wybierz(w: Wariant, dymMozliwy = true) {
    const o = WARIANTY[w], [p, t] = await Promise.all([o.plachta ? this.tekstura(o.plachta) : null, o.transparent ? this.tekstura(o.transparent) : null]); this.wariant = w; if (p) this.u.tP.value = p; if (t) this.u.tT.value = t; this.pl.visible = !!p; this.tr.visible = !!t;
    this.kartony(o.karton); this.kart.visible = this.kart.geometry.instanceCount > 0; this.zrodla = o.zrodla?.(this.m) ?? []; this.u.uJest.value = 0; if (!dymMozliwy) this.zrodla = []; this.ogien.visible = this.zrodla.length > 0; if (this.zrodla.length) this.dym ??= new Dym(); this.dym?.ustaw([]);
  }

  pokaz(on: boolean) { this.cel = on ? 1 : 0; if (on) this.grupa.visible = true; if (this.zrodla.length) this.dym?.ustaw(on ? this.zrodla : []); }
  /** od razu w stanie końcowym (zrzuty) */
  natychmiast(sekundy = 38) { this.u.uJest.value = this.cel; this.grupa.visible = this.cel > 0; if (!this.cel) { this.dym?.gas(); this.swiatla(false); } else if (this.zrodla.length) this.dym!.przewin(sekundy); else this.dym?.gas(); }
  set px(v: number) { this.u.uPx.value = v; }
  swiatlo(c: THREE.Color) { this.u.uSwiatlo.value.copy(c); }
  /** płomienie i sześć zbiorczych świateł na trybunie, dachu i ludziach */
  private swiatla(on: boolean) {
    if (!this.gotowe) return;
    const L = U.uRace.value, S = L.map(() => [0, 0, 0, 0]), pz = this.ogien.geometry.attributes.position as THREE.BufferAttribute, pm = this.ogien.geometry.attributes.aM as THREE.BufferAttribute, t = this.u.uTime.value; let str = 0, sum = 0;
    if (on) this.zrodla.forEach((z, i) => { const m = this.dym!.moc(z) * (z.blask ? 1 : 0), bl = z.blask < 0 ? (Math.sin(t * 38 + i * 9) > .55 ? -1 : 0) : 1, q = z.p; pz.setXYZ(i, q.x + .10 * Math.sin(t * 2.3 + i * 4), q.y + .06 * Math.sin(t * 3.1 + i * 7), q.z - .5 + .08 * Math.cos(t * 1.9 + i)); pm.setXY(i, m * bl * (.85 + .15 * Math.sin(t * 29 + i * 3)), (i * .618) % 1);
      const w = m * Math.abs(z.blask) * (bl < 0 || z.blask > 0 ? 1 : 0) * (.86 + .14 * Math.sin(t * 17 + i * 5)); if (w <= 0) return; if (z.blask < 0) str += w; sum += w; const s = S[Math.min(5, Math.max(0, Math.floor((q.x + 32) / 64 * 6)))]; s[0] += q.x * w; s[1] += (q.y + 1) * w; s[2] += q.z * w; s[3] += w; });
    this.ogien.geometry.setDrawRange(0, on ? this.zrodla.length : 0); pz.needsUpdate = pm.needsUpdate = true; S.forEach((s, i) => { if (s[3] > 0) L[i].set(s[0] / s[3], s[1] / s[3], s[2] / s[3], s[3]); else L[i].w = 0; }); U.uRaceI.value = sum > 0 ? 1 : 0; U.uRaceKol.value.setRGB(1, .014, .024).lerp(new THREE.Color(.85, .93, 1), sum ? str / sum : 0);
  }
  update(dt: number) { this.u.uTime.value += dt; if (this.zrodla.length) this.swiatla(this.cel > 0); const j = this.u.uJest, d = this.cel - j.value; j.value += Math.sign(d) * Math.min(Math.abs(d), dt / 4.5); if (!j.value && !this.cel) this.grupa.visible = false; }
}
