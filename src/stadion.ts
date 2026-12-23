import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { bandy, herb, napisLodz, napisStadion, telebim } from './napisy';

/** wspólne uniformy materiałów: kierunek słońca (prześwit membrany), noc, pokaz świateł, wysokość budowy (etap 2022) */
export const U = { uSun: { value: new THREE.Vector3() }, uSunColor: { value: new THREE.Color() }, uNoc: { value: 0 }, uCzas: { value: 0 }, uPokaz: { value: 0 }, uBudowa: { value: 100 }, tBeton: { value: null as THREE.Texture | null }, tTrawa: { value: null as THREE.Texture | null }, uLampy: { value: [] as THREE.Vector2[] } };

type Opis = THREE.MeshStandardMaterialParameters & { wzor?: string; po?: string };
const SZKLO = { metalness: 0.0, roughness: 0.08, envMapIntensity: 1.5 };
/** wzór: GLSL na `alb` (kolor) i `r` (szorstkość); w = pozycja świata, n = normalna świata, uvM = UV w metrach */
const MATY: Record<string, Opis> = {
  Beton: { color: 0xa9a7a2, roughness: 0.88, wzor: 'float b = beton(w, n); alb *= .72 + .42 * b;' },
  Beton_Schody: { color: 0x9c9a95, roughness: 0.9, wzor: 'float b = beton(w, n); alb *= .72 + .42 * b;' },
  Beton_Spod: { color: 0x9a9894, roughness: 0.9, wzor: 'float b = beton(w, n); alb *= .7 + .42 * b;' },
  Beton_Plyta: { color: 0x9b9992, roughness: 0.85, wzor: 'float b = beton(w, n); alb *= .76 + .36 * b; vec2 q = vec2(abs(n.x) > .5 ? w.z : w.x, w.y); alb *= 1. - .35 * (fuga(q.x / 3.1, .012 / 3.1 * 2.) + fuga(q.y / 2.6, .02));' },
  Posadzka: { color: 0xa5a39d, roughness: 0.9, wzor: 'float b = beton(w, n); alb *= .74 + .4 * b;' },
  Zolty: { color: 0xd8a92c, roughness: 0.8 }, Ciemny: { color: 0x15171a, roughness: 0.9 },
  Sciana_Promenady: { color: 0x4c5055, roughness: 0.8, wzor: 'alb *= 1. - .3 * fuga(w.y / 1.3, .012);', po: 'e += vec3(1., .82, .58) * uNoc * .22 * smoothstep(9.5, 5., w.y);' },
  Elewacja: { color: 0x8d8b86, roughness: 0.85, wzor: 'alb *= .74 + .4 * beton(w, n);', po: 'e += vec3(1., .82, .58) * uNoc * .1;' },
  Brama: { color: 0x3c4146, roughness: 0.6, wzor: 'alb *= .85 + .15 * step(.12, fract(w.y * 4.));' },
  Panel: { color: 0x54585c, roughness: 0.48, metalness: 0.25, wzor: 'vec2 q = vec2(abs(n.x) > abs(n.z) ? w.z : w.x, w.y); alb *= .94 + .1 * hash(floor(vec2(q.x / 2.5, q.y / .85))); alb *= 1. - .5 * max(fuga(q.x / 2.5, .008), fuga(q.y / .85, .02)) * step(abs(n.y), .5);' },
  Panel_Jasny: { color: 0x8e9195, roughness: 0.5, metalness: 0.2 }, Profil: { color: 0x3a3e43, roughness: 0.4, metalness: 0.5 },
  Zaluzja: { color: 0x6d7074, roughness: 0.5, metalness: 0.4, wzor: 'alb *= .45 + .55 * smoothstep(.0, .6, fract(w.y * 6.));' },
  Dach_Plaski: { color: 0x55585b, roughness: 0.95 },
  Szklo: { color: 0x1b242b, ...SZKLO, po: 'e += vec3(1., .85, .62) * uNoc * (.25 + .5 * hash(floor(w.xz / 2.6)));' },
  Szklo_Ciemne: { color: 0x0e1317, ...SZKLO, po: 'e += vec3(.7, .85, 1.) * uNoc * .12;' },
  Fasada_Szklo: { color: 0x141c24, ...SZKLO, po: 'float q = abs(n.x) > .5 ? w.z : w.x; float p = hash(floor(vec2(q / 2.55, w.y / 1.585)) + 3.); e += mix(vec3(1., .8, .55), vec3(.85, .93, 1.), step(.7, p)) * uNoc * step(.52, p) * (.25 + .7 * fract(p * 7.3));' },
  Szklo_Balustrada: { color: 0xa9c4c8, ...SZKLO, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide },
  Szklo_Dach: { color: 0xb8cbd6, metalness: 0, roughness: 0.12, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.2 },
  Stal: { color: 0xe4e6e4, roughness: 0.42, metalness: 0.1 }, Stal_Ciemna: { color: 0x4a4f54, roughness: 0.5, metalness: 0.5 }, Stal_Zielona: { color: 0x1f6b3c, roughness: 0.6 },
  Porecz: { color: 0x9aa0a4, roughness: 0.35, metalness: 0.8 }, Porecz_Ciemna: { color: 0x3b3f44, roughness: 0.5, metalness: 0.6 }, Bramka: { color: 0xf4f4f4, roughness: 0.35 },
  Lej: { color: 0xd4d2ca, roughness: 0.7, side: THREE.DoubleSide },
  Membrana: { color: 0xf3f4f3, roughness: 0.62, side: THREE.DoubleSide, wzor: 'float szew = fuga(uvM.x / 6.2832 * 12., .016) * smoothstep(1., 3., uvM.y); alb *= 1. - .10 * szew; alb *= mix(vec3(.80, .79, .76), vec3(1.), smoothstep(.6, 5.5, uvM.y + 1.4 * szum(w.xz * .8)));', po: MEM() },
  Blacha: { color: 0xe7ebee, roughness: 0.38, metalness: 0.15, wzor: 'alb *= .9 + .1 * smoothstep(-.6, .7, sin(uvM.y * 21.)) * clamp(1.4 - fwidth(uvM.y) * 7., 0., 1.);', po: 'e += vec3(1., .12, .16) * uPokaz * fala(w) * .5;' },
  Lawka: { color: 0xc9d23a, roughness: 0.35, side: THREE.DoubleSide, transparent: true, opacity: 0.9 },
  Reflektor: { color: 0x2a2d30, roughness: 0.5, po: 'e += vec3(.93, .97, 1.) * uNoc * 14. * step(.5, abs(n.x)) * step(n.x * w.x, 0.) * smoothstep(.12, .3, abs(fract(w.z * 1.) - .5) + .12);' },
  Lampa: { color: 0xd9d9d4, roughness: 0.5, po: 'e += vec3(1., .78, .45) * uNoc * 6.;' },
  Flaga: { color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide, wzor: 'alb = uvM.y < .34 || uvM.y > .67 ? vec3(.9) : vec3(.66, .015, .035);' }
};
function MEM() {   // prześwit słońca, poświata wnętrza nocą, pokaz świateł
  return /* glsl */`float spod = gl_FrontFacing ? 0. : 1.; float up = max(uSun.y, 0.) * .75 + .15;
    e += alb * uSunColor * up * mix(0., .30, spod) * vec3(1.06, 1., .88) * (1. - uNoc);
    e += alb * uNoc * mix(vec3(.010, .012, .016), vec3(.22, .235, .255), spod) * (.7 + .6 * smoothstep(1., 9., uvM.y));
    e += vec3(1., .06, .10) * uPokaz * fala(w) * mix(1.1, .7, spod);`;
}
const WSPOLNE = /* glsl */`
  varying vec3 vSwiat; varying vec3 vNorm; varying vec2 vUvM; varying float vAo;
  uniform vec3 uSun, uSunColor; uniform float uNoc, uCzas, uPokaz, uBudowa; uniform sampler2D tBeton;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float szum(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
  float fuga(float x, float s) { float a = abs(fract(x) - .5), f = fwidth(x) * .75; return smoothstep(.5 - s - f, .5 - s + f, a) * clamp(1. - fwidth(x) * 1.4, 0., 1.); }
  float beton(vec3 w, vec3 n) { vec2 p = abs(n.y) > .5 ? w.xz : (abs(n.x) > abs(n.z) ? w.zy : w.xy); float d = dot(texture2D(tBeton, p / 2.4).rgb, vec3(.333)); return mix(d * 1.35, .62, .25) + .22 * (szum(p * .35) - .5) - (abs(n.y) < .5 ? .10 * szum(vec2(p.x * 3., p.y * .25)) : 0.); }
  float fala(vec3 w) { float a = atan(w.z, w.x); return pow(.5 + .5 * sin(a * 3. - uCzas * 3.2 + length(w.xz) * .05), 3.) + .35 * step(.82, hash(vec2(floor(a * 7.32), floor(uCzas * 5.)))); }`;

export function latka(m: THREE.MeshStandardMaterial, o: { wzor?: string; po?: string; budowa?: boolean; aoWierzch?: boolean; klucz: string }) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    const inst = '\n#ifdef USE_INSTANCING\n wp = instanceMatrix * wp;\n #endif\n';
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vSwiat; varying vec3 vNorm; varying vec2 vUvM; varying float vAo; ${o.aoWierzch ? 'attribute vec2 uv1x;' : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 wp = vec4(transformed, 1.); ${inst} vSwiat = (modelMatrix * wp).xyz; vNorm = normalize(mat3(modelMatrix) * objectNormal); vUvM = ${o.aoWierzch ? 'uv1x' : 'vec2(0.)'};
      #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
        vAo = color.r;
      #else
        vAo = 1.;
      #endif
      }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${WSPOLNE}`)
      .replace('#include <color_fragment>', `
        ${o.budowa ? 'if (vSwiat.y > uBudowa + 1.2 * szum(vSwiat.xz * .6)) discard;' : ''}
        { vec3 alb = diffuseColor.rgb; vec3 w = vSwiat; vec3 n = normalize(vNorm); vec2 uvM = vUvM; ${o.wzor ?? ''} diffuseColor.rgb = alb; }`)
      .replace('#include <emissivemap_fragment>', `
        { vec3 e = vec3(0.); vec3 alb = diffuseColor.rgb; vec3 w = vSwiat; vec3 n = normalize(vNorm); vec2 uvM = vUvM; ${o.po ?? ''}
          ${o.budowa ? 'e += vec3(1., .10, .08) * 3. * smoothstep(1.1, 0., abs(uBudowa - w.y)) * step(uBudowa, 40.);' : ''} totalEmissiveRadiance += e; }`)
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= vAo; reflectedLight.indirectSpecular *= mix(vAo * vAo, vAo, .3);`);
  };
  m.customProgramCacheKey = () => `sk-${o.klucz}-${o.budowa ? 1 : 0}`;
  return m;
}

const LINIE = /* glsl */`
  float seg(float v, float a, float b) { return step(a, v) * step(v, b); }
  float kr(float d, float f) { return 1. - smoothstep(.06 - f, .06 + f, abs(d)); }
  float linie(vec2 p) { vec2 a = abs(p); float f = max(length(fwidth(p)) * .5, .004), l = 0.;
    l = max(l, kr(a.x - 34., f) * seg(a.y, 0., 52.56)); l = max(l, kr(a.y - 52.5, f) * seg(a.x, 0., 34.06)); l = max(l, kr(p.y, f) * seg(a.x, 0., 34.));
    l = max(l, kr(length(p) - 9.15, f)); l = max(l, 1. - smoothstep(.1, .1 + f, length(p)));
    l = max(l, kr(a.x - 20.16, f) * seg(a.y, 36., 52.5)); l = max(l, kr(a.y - 36., f) * seg(a.x, 0., 20.22)); l = max(l, kr(a.x - 9.16, f) * seg(a.y, 47., 52.5)); l = max(l, kr(a.y - 47., f) * seg(a.x, 0., 9.22));
    vec2 q = a - vec2(0., 41.5); l = max(l, 1. - smoothstep(.1, .1 + f, length(q))); l = max(l, kr(length(q) - 9.15, f) * step(a.y, 36.)); l = max(l, kr(length(a - vec2(34., 52.5)) - 1., f) * step(a.x, 34.) * step(a.y, 52.5)); return l; }`;
function murawa() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.92 });
  latka(m, { klucz: 'murawa', wzor: /* glsl */`
    vec2 p = w.xz; float d1 = dot(texture2D(tTrawa, p / 2.3).rgb, vec3(.3, .59, .11)), d2 = dot(texture2D(tTrawa, mat2(.8, -.6, .6, .8) * p / 8.7).rgb, vec3(.3, .59, .11));
    float lum = pow(clamp(mix(d1, d2, .45) / .075, .35, 2.1), .85);
    float gra_ = smoothstep(1.2, -.6, max(abs(p.x) - 37.2, abs(p.y) - 56.) + 1.4 * szum(p * .9)); bool gra = abs(p.x) < 35.5 && abs(p.y) < 54.2;
    float pas = smoothstep(-.03, .03, sin((p.y + 52.5) / 105. * 3.14159 * 16.)) * 2. - 1.;          // 16 pasów w poprzek, jak na zdjęciach z 2022
    vec3 oko = normalize(cameraPosition - w); float kier = dot(normalize(oko.xz + 1e-4), vec2(1., 0.)) * .5 + .75;
    vec3 g = mix(vec3(.052, .128, .020), vec3(.082, .150, .026), szum(p / 7.)); g *= .86 + .28 * szum(p / 19. + 4.);
    if (gra) g *= 1. + .20 * pas * kier; g = mix(mix(vec3(.045, .125, .038), vec3(.056, .142, .042), szum(p * 2.)), g, gra_);
    alb = g * mix(mix(1., lum, .35), lum, gra_); alb = mix(alb, vec3(.80), linie(p) * .93);` });
  const o = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { o.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('varying vec3 vSwiat;', `uniform sampler2D tTrawa; varying vec3 vSwiat;`).replace('void main() {', `${LINIE}\nvoid main() {`); };
  return m;
}

const NIE_RZUCA = /Szklo|Siatka|Pilkochwyt|Herb|Napis|Telebim|Banda|Murawa|Zolty|Flaga|Lampa/;
export async function wczytajStadion(onProgress: (f: number) => void) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), tl = new THREE.TextureLoader();
  const t = async (u: string, srgb = true) => { const x = await tl.loadAsync(u); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 8; if (srgb) x.colorSpace = THREE.SRGBColorSpace; return x; };
  const [gltf, b, g] = await Promise.all([loader.loadAsync('assets/stadion.glb', (e) => onProgress(e.total ? e.loaded / e.total : 0.5)), t('assets/tex/beton.webp'), t('assets/tex/trawa.webp')]);
  U.tBeton.value = b; U.tTrawa.value = g;
  const etapN = new THREE.Group(), etapW = new THREE.Group(), kolizje: THREE.Mesh[] = [], pasy: THREE.Texture[] = []; const root = new THREE.Group(); root.add(etapW, etapN);
  const cache = new Map<string, THREE.Material>();
  const siatka = (oczko: number, kolor: number, mocne: number, ukos: boolean) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, uniforms: { kolor: { value: new THREE.Color(kolor) }, uNoc: U.uNoc },
    vertexShader: 'varying vec3 w; varying vec3 v; void main(){ vec4 p = modelMatrix * vec4(position,1.); w = p.xyz; vec4 m = viewMatrix * p; v = m.xyz; gl_Position = projectionMatrix * m; }',
    fragmentShader: `varying vec3 w; varying vec3 v; uniform vec3 kolor; uniform float uNoc; void main(){ vec3 n = normalize(cross(dFdx(w), dFdy(w))); vec2 p = abs(n.y) > .7 ? w.xz : vec2(abs(n.x) > abs(n.z) ? w.z : w.x, w.y); ${ukos ? 'p = vec2(p.x + p.y * .58, p.x - p.y * .58);' : ''}
      p /= ${oczko.toFixed(3)}; vec2 f = fwidth(p), a = abs(fract(p) - .5); vec2 l = smoothstep(.5 - ${mocne.toFixed(3)} - f, vec2(.5 - ${mocne.toFixed(3)}), a); float x = max(l.x, l.y); float sr = ${(mocne * 4).toFixed(3)}; float g = clamp(max(f.x, f.y) * 1.6, 0., 1.);
      gl_FragColor = vec4(kolor * mix(1., .35, uNoc), mix(x * .85, sr, g)); }` });
  const mat = (nazwa: string, budowa: boolean): THREE.Material => {
    const k = nazwa + budowa; if (cache.has(k)) return cache.get(k)!; let m: THREE.Material;
    const znak = (map: THREE.Texture, noc: number, extra: THREE.MeshStandardMaterialParameters = {}) => latka(new THREE.MeshStandardMaterial({ map, roughness: 0.6, transparent: true, alphaTest: 0.02, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0, ...extra }), { klucz: nazwa, budowa, po: `totalEmissiveRadiance *= 0.; e += diffuseColor.rgb * diffuseColor.a * (uNoc * ${noc.toFixed(2)});` });
    if (nazwa === 'Murawa') m = murawa();
    else if (nazwa === 'Siatka') m = siatka(0.16, 0x7d8285, 0.045, true);
    else if (nazwa === 'Siatka_Bramki') m = siatka(0.12, 0xf0f0f0, 0.06, false);
    else if (nazwa === 'Pilkochwyt') m = siatka(0.14, 0x2c7a46, 0.022, false);
    else if (nazwa === 'Herb') m = znak(herb(), 1.1); else if (nazwa === 'Napis_Stadion') m = znak(napisStadion(), 1.6);
    else if (nazwa === 'Napis_Lodz') m = znak(napisLodz(), 0.5, { opacity: 0.62 });
    else if (nazwa === 'Herb_Tlo') m = latka(new THREE.MeshStandardMaterial({ color: 0xf0f1ef, roughness: 0.5 }), { klucz: nazwa, budowa, po: 'e += vec3(.95, .97, 1.) * uNoc * .75;' });
    else if (nazwa === 'Banda' || nazwa === 'Telebim') {
      const x = nazwa === 'Banda' ? bandy() : telebim(); if (nazwa === 'Banda') { x.repeat.set(1 / 33, 1 / 0.95); pasy.push(x); }
      m = new THREE.MeshBasicMaterial({ map: x, color: new THREE.Color(0.75, 0.75, 0.75) });
    } else { const { wzor, po, ...p } = MATY[nazwa] ?? { color: 0xff00ff }; if (!MATY[nazwa]) console.warn('brak materiału', nazwa); m = latka(new THREE.MeshStandardMaterial(p), { wzor, po, budowa, aoWierzch: /Membrana|Blacha|Flaga/.test(nazwa), klucz: nazwa }); }
    m.name = nazwa; cache.set(k, m); return m;
  };
  gltf.scene.updateMatrixWorld(true); const siatki: THREE.Mesh[] = []; gltf.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) siatki.push(o as THREE.Mesh); });
  for (const o of siatki) {
    const nazwa = (o.material as THREE.Material).name, N = (o.name || o.parent!.name).startsWith('N_'), stale = /Murawa|Banda|Bramk|Pilkochwyt|Stal_Zielona/.test(nazwa);
    const s = new THREE.Mesh(o.geometry, mat(nazwa, N && !stale)); s.name = o.name; s.applyMatrix4(o.matrixWorld);
    if (/Membrana|Blacha|Flaga/.test(nazwa) && o.geometry.attributes.uv) o.geometry.setAttribute('uv1x', o.geometry.attributes.uv);
    const c = o.geometry.attributes.color; if (c && (s.material as THREE.MeshStandardMaterial).isMeshStandardMaterial) (s.material as THREE.MeshStandardMaterial).vertexColors = true;
    s.castShadow = !NIE_RZUCA.test(nazwa); s.receiveShadow = !/Siatka|Pilkochwyt|Telebim|Banda/.test(nazwa); s.renderOrder = /Szklo_|Siatka|Pilkochwyt|Napis|Herb$/.test(nazwa) ? 2 : 0;
    if (nazwa === 'Herb') s.renderOrder = 3; (N && !stale ? etapN : etapW).add(s);
    if (/^(Beton|Beton_.*|Posadzka|Panel|Panel_Jasny|Szklo|Fasada_Szklo|Elewacja|Sciana_Promenady|Szklo_Balustrada|Dach_Plaski)$/.test(nazwa)) kolizje.push(s);
  }
  return { root, etapN, etapW, kolizje, tik(t: number, dt: number) { U.uCzas.value = t; for (const p of pasy) p.offset.x -= dt * 0.035; } };
}
