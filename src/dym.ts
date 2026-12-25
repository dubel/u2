import * as THREE from 'three';
import { TELEFON } from './tekstury';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
/**
 * Dym z rac i świec: symulacja płynu na GPU (siatka 96 x 40 x 52 komórki po 1,25 m nad trybuną południową) i marsz promieni
 * w połowie rozdzielczości. Siatka leży w atlasie 2D: warstwy poziome (y) jako kafle 8 x 5. Trybuna i dach są przeszkodami,
 * więc dym idzie po stopniach w górę, zbiera się pod membraną i wylewa na boisko. Drobne kłęby daje szum 3D niesiony polem prędkości.
 * Światło: słońce lub jupitery osłabione gęstością i dachem, a blask rac rozchodzi się po siatce dyfuzją (wielokrotne rozpraszanie).
 */
const NX = 96, NY = 40, NZ = 52, KX = 8, KY = 5, H = 1.25, O = [-60, 0, 35] as const, AW = NX * KX, AH = NZ * KY;
export const MAKS = 96;
/** źródło: położenie dłoni, chwila zapłonu, czas palenia, dym na sekundę, ciepło, barwnik (0 szary, 1 czerwony), blask (0 sama świeca dymna) */
export interface Zrodlo { p: THREE.Vector3; start: number; czas: number; dym: number; cieplo: number; barwnik: number; blask: number }
const SIATKA = /* glsl */`
  const vec3 N = vec3(${NX}., ${NY}., ${NZ}.), O = vec3(${O.map((v) => v.toFixed(1))}); const float H = ${H}; const vec2 A = vec2(${AW}., ${AH}.);
  vec2 kafel(float s) { return vec2(mod(s, ${KX}.), floor(s / ${KX}.)); }
  vec4 pr(sampler2D t, vec3 c) { vec2 u = clamp(c.xz, vec2(.5), N.xz - .5); float y = clamp(c.y - .5, 0., N.y - 1.001), s = floor(y); return mix(textureLod(t, (kafel(s) * N.xz + u) / A, 0.), textureLod(t, (kafel(s + 1.) * N.xz + u) / A, 0.), y - s); }
  vec4 at(sampler2D t, vec3 c) { c = clamp(c, vec3(0.), N - 1.); return texelFetch(t, ivec2(kafel(c.y) * N.xz + c.xz), 0); }
  // przekrój trybuny i dachu w funkcji odległości od krawędzi niecki (wymiary z modelu: posadzka, taras, membrana)
  float odl(vec3 w) { vec2 q = abs(w.xz) - vec2(32., 52.2); return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - 10.; }
  float dachY(float d) { return 25.9 - .12 * d; }
  bool pelne(vec3 w) { float d = odl(w); return w.y < 0. || d > 0. && d < 24.6 && w.y < 1.2 + .39 * d + .218 * max(d - 8.7, 0.) || d >= 24.6 && d < 28.5 && w.y < 16.4 || d > 1. && d < 37.3 && abs(w.y - dachY(d)) < .8; }`;
const PASS = /* glsl */`precision highp float; ${SIATKA} uniform float dt, czas; uniform sampler2D tV, tD, tP, tW, tL;
  vec3 kom() { vec2 f = floor(gl_FragCoord.xy), k = floor(f / N.xz); return vec3(f.x - k.x * N.x, k.y * ${KX}. + k.x, f.y - k.y * N.z); } vec3 swiat(vec3 c) { return O + (c + .5) * H; }`;
const X = 'vec3(1.,0.,0.)', Y = 'vec3(0.,1.,0.)', Z = 'vec3(0.,0.,1.)';
const cel = (w: number, h: number, dane = false) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: dane ? THREE.NearestFilter : THREE.LinearFilter, magFilter: dane ? THREE.NearestFilter : THREE.LinearFilter, generateMipmaps: false });

/** szum Perlina zmieszany z Worleyem, powtarzalny, 64³: r duże kłęby, g drobne */
function szum3d() {
  const n = 64, out = new Uint8Array(n * n * n * 2), w = (cel: number, ziarno: number) => { const p = new Float32Array(cel ** 3 * 3); let s = ziarno; for (let i = 0; i < p.length; i++) { s = (s * 16807) % 2147483647; p[i] = s / 2147483647; }
    return (x: number, y: number, z: number) => { const X = x * cel, Y = y * cel, Z = z * cel, ix = Math.floor(X), iy = Math.floor(Y), iz = Math.floor(Z); let m = 9; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const k = (((ix + a + cel) % cel) + ((iy + b + cel) % cel) * cel + ((iz + c + cel) % cel) * cel * cel) * 3, dx = ix + a + p[k] - X, dy = iy + b + p[k + 1] - Y, dz = iz + c + p[k + 2] - Z; m = Math.min(m, dx * dx + dy * dy + dz * dz); } return 1 - Math.min(1, Math.sqrt(m)); }; };
  const a = w(4, 11), b = w(8, 23), c = w(16, 37), d = w(12, 51), e = w(22, 77); let k = 0;
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = x / n, Y = y / n, Z = z / n; out[k++] = 255 * (a(X, Y, Z) * .55 + b(X, Y, Z) * .3 + c(X, Y, Z) * .15); out[k++] = 255 * (d(X, Y, Z) * .6 + e(X, Y, Z) * .4); }
  const t = new THREE.Data3DTexture(out, n, n, n); t.format = THREE.RGFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

export class Dym {
  /** dym jest widoczny (także gdy źródła już zgasły, a chmura się rozwiewa) */
  widoczny = false; /** ile razy mniejszy obraz dymu niż scena; wśród dymu o jeden więcej, bo tam i tak wszystko jest miękkie */ podzial = TELEFON ? 3 : 2; readonly tekstura = { value: null as THREE.Texture | null };
  private v = [cel(AW, AH), cel(AW, AH)]; private d = [cel(AW, AH), cel(AW, AH)]; private p = [cel(AW, AH, true), cel(AW, AH, true)]; private w = cel(AW, AH, true); private l = [cel(AW, AH), cel(AW, AH)];
  private obraz = [cel(1, 1), cel(1, 1)]; private quad = new FullScreenQuad(); private zegar = 0; private klatka = 0; private zalegle = 0; private zrodla: Zrodlo[] = []; private pusto = 0; private pierwszy = true;
  private u = { dt: { value: 1 / 60 }, czas: { value: 0 }, tV: { value: null as THREE.Texture | null }, tD: { value: null as THREE.Texture | null }, tP: { value: null as THREE.Texture | null }, tW: { value: null as THREE.Texture | null }, tL: { value: null as THREE.Texture | null },
    wiatr: { value: new THREE.Vector3(.7, 0, -.5) }, slonce: { value: new THREE.Vector3(0, 1, 0) }, uSl: { value: new THREE.Color() }, uOt: { value: new THREE.Color() }, uRc: { value: new THREE.Color(1, .012, .022).multiplyScalar(.62) }, uStr: { value: 0 }, dach: { value: .3 },
    tSz: { value: szum3d() }, tG: { value: null as THREE.Texture | null }, tH: { value: null as THREE.Texture | null }, invP: { value: new THREE.Matrix4() }, kam: { value: new THREE.Matrix4() }, stara: { value: new THREE.Matrix4() }, oko: { value: new THREE.Vector3() }, nr: { value: 0 }, his: { value: 0 }, tryb: { value: 0 } };
  private mat: Record<string, THREE.ShaderMaterial>; private punkty: THREE.Points; private scena = new THREE.Scene(); private kamera = new THREE.Camera(); private gz = new THREE.BufferGeometry();
  constructor() {
    const m = (kod: string, extra = '') => new THREE.ShaderMaterial({ uniforms: this.u, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `${PASS} ${extra} void main() { vec3 c = kom(); ${kod} }` });
    this.mat = {
      wir: m(`vec3 a = at(tV, c + ${X}).xyz - at(tV, c - ${X}).xyz, b = at(tV, c + ${Y}).xyz - at(tV, c - ${Y}).xyz, d = at(tV, c + ${Z}).xyz - at(tV, c - ${Z}).xyz; vec3 k = vec3(b.z - d.y, d.x - a.z, a.y - b.x) * .5; gl_FragColor = vec4(k, length(k));`),
      ruch: m(`vec3 w = swiat(c); if (pelne(w)) { gl_FragColor = vec4(0.); return; } vec3 v = at(tV, c).xyz; v = pr(tV, c + .5 - v * dt / H).xyz; vec4 q = at(tD, c); v.y += dt * (q.g * 5.2 - q.r * .35);
        vec3 g = vec3(at(tW, c + ${X}).w - at(tW, c - ${X}).w, at(tW, c + ${Y}).w - at(tW, c - ${Y}).w, at(tW, c + ${Z}).w - at(tW, c - ${Z}).w); vec4 k = at(tW, c); v += dt * 3.4 * cross(g / (length(g) + 1e-3), k.xyz);
        float gora = smoothstep(4., 30., w.y); v += dt * (wiatr * (.35 + 1.6 * gora) - vec3(v.x, 0., v.z)) * .22; v += dt * .9 * min(q.r * 3., 1.) * vec3(sin(w.y * .31 + czas * .7 + w.z * .2), 0., cos(w.x * .27 - czas * .6 + w.y * .23)); gl_FragColor = vec4(clamp(v * (1. - .05 * dt), vec3(-14.), vec3(14.)), 0.);`, 'uniform vec3 wiatr;'),
      roz: m(`float r = at(tV, c + ${X}).x - at(tV, c - ${X}).x + at(tV, c + ${Y}).y - at(tV, c - ${Y}).y + at(tV, c + ${Z}).z - at(tV, c - ${Z}).z; gl_FragColor = vec4(at(tP, c).r * .85, r * .5, pelne(swiat(c)) ? 1. : 0., 0.);`),
      cis: m(`vec4 s = at(tP, c); float q = 0.; vec4 n; ${[X, Y, Z].flatMap((a) => ['+', '-'].map((z) => `n = at(tP, c ${z} ${a}); q += n.b > .5 ? s.r : n.r;`)).join(' ')} vec3 k = min(c, N - 1. - c); if (min(min(k.x, k.z), N.y - 1. - c.y) < .5) q = 0.; gl_FragColor = vec4((q - s.g) / 6., s.gb, 0.);`),
      rzut: m(`vec4 s = at(tP, c); if (s.b > .5) { gl_FragColor = vec4(0.); return; } vec3 g; vec4 a, b; ${([[X, 'x'], [Y, 'y'], [Z, 'z']] as const).map(([o, s]) => `a = at(tP, c + ${o}); b = at(tP, c - ${o}); g.${s} = (a.b > .5 ? s.r : a.r) - (b.b > .5 ? s.r : b.r);`).join(' ')} gl_FragColor = vec4(at(tV, c).xyz - .5 * g, 0.);`),
      niesie: m(`vec3 w = swiat(c); if (pelne(w)) { gl_FragColor = vec4(0.); return; } vec3 v = at(tV, c).xyz; vec4 q = pr(tD, c + .5 - v * dt / H); vec3 k = min(c, N - 1. - c); float br = min(min(k.x, k.z), N.y - 1. - c.y); q *= mix(exp(-dt * 2.2), 1., smoothstep(0., 7., br)); gl_FragColor = q * vec4(exp(-dt * .045), exp(-dt * .42), exp(-dt * .045), 0.);`),
      // r blask rac, g słońce albo jupitery, b niebo, a stroboskopy
      swiatlo: m(`vec3 w = swiat(c); vec4 s = at(tL, c); if (pelne(w)) { gl_FragColor = vec4(s.r * .5, 0., 0., s.a * .5); return; } vec2 r = vec2(0.); ${[X, Y, Z].flatMap((a) => ['+', '-'].map((z) => `r += at(tL, c ${z} ${a}).ra;`)).join(' ')} float ge = at(tD, c).r; r *= (1. - .006 - .006 * min(ge, 1.)) / 6.;
        float tau = 0., pd = 1.; vec3 q = w; float st = 1.5; for (int i = 0; i < 11; i++) { vec3 z = q; q += slonce * st; if (pd > .99) { float d = odl(q); if (d > 1. && d < 37.3 && z.y < dachY(d) && q.y >= dachY(d)) pd = dach; } vec3 k = (q - O) / H; if (all(greaterThan(k, vec3(0.))) && all(lessThan(k, N))) tau += pr(tD, k).r * st; st *= 1.18; }
        float tn = 0.; q = w; float dn = 1., dw = odl(w); if (dw > 1. && dw < 37.3 && w.y < dachY(dw)) dn = mix(.85, .40, smoothstep(2., 22., dw)); for (int i = 0; i < 5; i++) { q += vec3(0., 2.4, -.7); tn += pr(tD, (q - O) / H).r * 2.4; }
        gl_FragColor = vec4(r.x, mix(s.g, exp(-tau * .30) * pd, .35), mix(s.b, (exp(-tn * .16) * .8 + .2) * dn, .35), r.y);`, 'uniform vec3 slonce; uniform float dach;'),
    };
    this.mat.marsz = new THREE.ShaderMaterial({ uniforms: this.u, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: /* glsl */`precision highp float; precision highp sampler3D; ${SIATKA}
      varying vec2 vUv; uniform sampler2D tV, tD, tL, tG, tH; uniform sampler3D tSz; uniform mat4 invP, kam, stara; uniform vec3 oko, slonce, uSl, uOt, uRc; uniform float czas, nr, his, uStr;
      float faza(float c, float g) { return (1. - g * g) / pow(1. + g * g - 2. * g * c, 1.5) * .25; }
      void main() {
        float gl = textureLod(tG, vUv, 0.).r; vec4 q = invP * vec4(vUv * 2. - 1., gl * 2. - 1., 1.); vec3 r = (kam * vec4(q.xyz / q.w, 1.)).xyz - oko; float T = gl >= 1. ? 1e4 : length(r); r = normalize(r);
        vec3 ir = 1. / (r + step(abs(r), vec3(1e-5)) * 1e-5), a = (O - oko) * ir, b = (O + N * H - oko) * ir, lo = min(a, b), hi = max(a, b); float t0 = max(max(max(lo.x, lo.y), lo.z), 0.), t1 = min(min(min(hi.x, hi.y), hi.z), T);
        vec4 wy = vec4(0., 0., 0., 1.); float sr = 0., wg = 0.;
        if (t1 > t0) {
          float drg = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy) + 5.588238 * mod(nr, 32.), vec2(.06711056, .00583715)))), krok = clamp(t0 * .024, .7, 1.7), t = t0 + krok * drg, c = dot(r, slonce), fs = mix(faza(c, .55), faza(c, -.15), .55) * 3.2; float f1 = fract(czas * .45), f2 = fract(f1 + .5), mf = abs(1. - 2. * f1);
          for (int i = 0; i < 90; i++) { if (t > t1 || wy.a < .012) break; vec3 p = oko + r * t, k = (p - O) / H; vec4 d = pr(tD, k); krok = clamp(t * .024, .7, 1.7); if (d.r < .006) { t += krok * 1.25; continue; }
            vec3 v = pr(tV, k).xyz * 1.3, s1 = p - v * (f1 - .5), s2 = p - v * (f2 - .5) + 7.3; vec2 n = mix(texture(tSz, s1 / 17.).rg, texture(tSz, s2 / 17.).rg, mf), m = mix(texture(tSz, s1 / 5.3).rg, texture(tSz, s2 / 5.3).rg, mf); float sz = n.r * .56 + n.g * .16 + m.r * .28;
            float ge = d.r * clamp((sz - .60 - .05 * min(d.g, 1.) + .36 * min(d.r, .9)) * 7., 0., 1.8); if (ge > .003) {
              vec4 l = pr(tL, k); vec3 o = p + slonce * .9 - v * (f1 - .5); float cz = clamp(1. + (sz - (texture(tSz, o / 17.).r * .56 + n.g * .16 + texture(tSz, o / 5.3).r * .28)) * 5., .38, 1.6), zag = mix(1., .72, clamp(ge * 1.4, 0., 1.));
              vec3 bar = mix(vec3(.82, .81, .79), vec3(.80, .03, .035), clamp(d.b / max(d.r, 1e-3), 0., 1.)); vec3 S = uSl * l.g * fs * cz + uOt * l.b * mix(1., cz, .7) + uRc * l.r * mix(1., cz, .45) + vec3(.86, .93, 1.) * l.a * uStr;
              float tr = exp(-ge * krok * .62), w = wy.a * (1. - tr); wy.rgb += bar * zag * S * w; wy.a *= tr; sr += t * w; wg += w; }
            t += krok; }
          if (wy.a < .012) wy.a = 0.;
        }
        // poprzednia klatka przeniesiona po średniej odległości dymu wygładza ziarno kroków
        if (his > 0.) { vec3 p = oko + r * (wg > 0. ? sr / wg : min(t1, 90.)); vec4 h = stara * vec4(p, 1.); vec2 u = h.xy / h.w * .5 + .5; if (h.w > 0. && all(greaterThan(u, vec2(0.))) && all(lessThan(u, vec2(1.)))) { vec4 z = textureLod(tH, u, 0.); wy = mix(wy, z, his * smoothstep(.5, .1, abs(z.a - wy.a))); } }
        gl_FragColor = any(isnan(wy)) || any(isinf(wy)) ? vec4(0., 0., 0., 1.) : wy;
      }` });
    // źródła: punkty dodawane do gęstości i światła, każde w dwóch sąsiednich warstwach
    const pm = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: `precision highp float; ${SIATKA} attribute vec4 aI; attribute vec2 aB; uniform float dt, czas, tryb; varying vec4 vW; varying vec2 vS; flat varying vec2 vK;
        void main() { vec3 c = (position - O) / H; float y = floor(c.y - .5) + aB.y, wa = aB.y > .5 ? fract(c.y - .5) : 1. - fract(c.y - .5); vK = kafel(y); vS = vK * N.xz + c.xz; float pyk = .55 + .9 * pow(.5 + .5 * sin(czas * (2.1 + aB.x) + aB.x * 50.), 2.);
          vW = (tryb < .5 ? vec4(aI.x * pyk, aI.y, aI.x * aI.z * pyk, 0.) * dt : vec4(aI.w > 0. ? aI.w : 0., 0., 0., max(-aI.w, 0.))) * wa; gl_PointSize = 5.; gl_Position = vec4(vS / A * 2. - 1., 0., aI.x + abs(aI.w) > 0. ? 1. : -1.); }`,
      fragmentShader: `precision highp float; ${SIATKA} varying vec4 vW; varying vec2 vS; flat varying vec2 vK; void main() { vec2 f = floor(gl_FragCoord.xy); if (floor(f / N.xz) != vK) discard; vec2 o = f + .5 - vS; gl_FragColor = vW * exp(-dot(o, o) * 1.1) * .35; }` });
    this.gz.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAKS * 6), 3)); this.gz.setAttribute('aI', new THREE.BufferAttribute(new Float32Array(MAKS * 8), 4)); this.gz.setAttribute('aB', new THREE.BufferAttribute(new Float32Array(MAKS * 4), 2));
    this.punkty = new THREE.Points(this.gz, pm); this.punkty.frustumCulled = false; this.scena.add(this.punkty);
  }
  /** nowy zestaw źródeł; pusty = dym się rozwiewa */
  ustaw(z: Zrodlo[]) { this.zrodla = z.slice(0, MAKS); if (z.length) { this.zegar = 0; this.pusto = 0; if (!this.widoczny) this.pierwszy = true; this.widoczny = true; } }
  /** przewija symulację o tyle sekund przy najbliższej klatce (zrzuty) */
  przewin(s: number) { this.zalegle = s; }
  gas() { this.widoczny = false; this.zrodla = []; this.pierwszy = true; }
  /** noc: jupitery z boiska; dzień: słońce */
  otoczenie(kier: THREE.Vector3, sl: THREE.Color, ot: THREE.Color, dach: number) { const u = this.u; u.slonce.value.copy(kier).normalize(); u.uSl.value.copy(sl); u.uOt.value.copy(ot); u.dach.value = dach; }
  /** moc 0–1 każdego źródła w tej chwili; ta sama dla symulacji, płomieni i światła na trybunie */
  moc(z: Zrodlo, t = this.zegar) { const cykl = z.czas * 1.22, f = t - z.start; if (f < 0) return 0; const q = f % cykl; return q > z.czas ? 0 : Math.min(1, q / .8) * Math.min(1, (z.czas - q) / 2.5); }
  private pass(r: THREE.WebGLRenderer, m: string, do_: THREE.WebGLRenderTarget) { this.quad.material = this.mat[m]; r.setRenderTarget(do_); this.quad.render(r); }
  private krok(r: THREE.WebGLRenderer, dt: number) {
    const u = this.u, [v, d, p, l] = [this.v, this.d, this.p, this.l]; this.zegar += dt; u.dt.value = dt; u.czas.value = this.zegar;
    const pz = this.gz.attributes.position as THREE.BufferAttribute, pi = this.gz.attributes.aI as THREE.BufferAttribute, pb = this.gz.attributes.aB as THREE.BufferAttribute; this.zrodla.forEach((z, i) => { const m = this.moc(z), mig = z.blask < 0 ? (Math.sin(this.zegar * 38 + i * 9) > .55 ? 1 : 0) : .8 + .2 * Math.sin(this.zegar * 23 + i * 5); for (const k of [0, 1]) { pz.setXYZ(i * 2 + k, z.p.x, z.p.y, z.p.z); pi.setXYZW(i * 2 + k, z.dym * m, z.cieplo * m, z.barwnik, z.blask * m * mig); pb.setXY(i * 2 + k, (i * .61803) % 1, k); } }); this.gz.setDrawRange(0, this.zrodla.length * 2); pz.needsUpdate = pi.needsUpdate = pb.needsUpdate = true;
    u.tV.value = v[0].texture; u.tD.value = d[0].texture; this.pass(r, 'wir', this.w); u.tW.value = this.w.texture; this.pass(r, 'ruch', v[1]); v.reverse(); u.tV.value = v[0].texture;
    u.tP.value = p[0].texture; this.pass(r, 'roz', p[1]); p.reverse(); for (let i = 0; i < 10; i++) { u.tP.value = p[0].texture; this.pass(r, 'cis', p[1]); p.reverse(); } u.tP.value = p[0].texture; this.pass(r, 'rzut', v[1]); v.reverse(); u.tV.value = v[0].texture;
    this.pass(r, 'niesie', d[1]); d.reverse(); const ac = r.autoClear; r.autoClear = false; u.tryb.value = 0; r.setRenderTarget(d[0]); r.render(this.scena, this.kamera); r.autoClear = ac; u.tD.value = d[0].texture;
    u.tL.value = l[0].texture; this.pass(r, 'swiatlo', l[1]); l.reverse(); r.autoClear = false; u.tryb.value = 1; r.setRenderTarget(l[0]); r.render(this.scena, this.kamera); r.autoClear = ac; u.tL.value = l[0].texture;
  }
  /** symulacja i obraz dymu na tle głębi sceny; wynik w `tekstura`: rgb rozproszenie, a przezroczystość */
  rysuj(r: THREE.WebGLRenderer, kam: THREE.PerspectiveCamera, glebia: THREE.Texture, w: number, h: number, dt: number) {
    const u = this.u, ob = this.obraz, e = kam.matrixWorld.elements, wsrod = Math.abs(e[12] - O[0] - NX * H / 2) < NX * H / 2 - 12 && e[13] < 34 && e[14] > O[2] + 12 && e[14] < O[2] + NZ * H, dz = this.podzial + (wsrod ? 1 : 0), W = Math.max(1, Math.floor(w / dz)), Hh = Math.max(1, Math.floor(h / dz)); if (ob[0].width !== W || ob[0].height !== Hh) { ob.forEach((o) => o.setSize(W, Hh)); u.his.value = 0; }
    if (this.pierwszy) { const c = r.getClearColor(new THREE.Color()), a = r.getClearAlpha(); r.setClearColor(0, 0); for (const t of [...this.v, ...this.d, ...this.p, ...this.l]) { r.setRenderTarget(t); r.clear(); } r.setClearColor(c, a); this.pierwszy = false; u.his.value = 0; }
    if (this.zalegle > 0) { for (let s = this.zalegle; s > 0; s -= 1 / 30) this.krok(r, 1 / 30); this.zalegle = 0; u.his.value = 0; } this.krok(r, Math.min(Math.max(dt, 1e-3), 1 / 30));
    if (!this.zrodla.length && (this.pusto += dt) > 45) { this.gas(); return; }
    u.tG.value = glebia; u.tH.value = ob[0].texture; u.invP.value.copy(kam.projectionMatrixInverse); u.kam.value.copy(kam.matrixWorld); u.oko.value.setFromMatrixPosition(kam.matrixWorld); u.nr.value = this.klatka++; this.pass(r, 'marsz', ob[1]); ob.reverse(); this.tekstura.value = ob[0].texture;
    u.stara.value.multiplyMatrices(kam.projectionMatrix, kam.matrixWorldInverse); u.his.value = .86;
  }
}
