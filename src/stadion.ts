import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { bandy, baner, herb, historia, napisStadion, numeryRzedow, szyld, tablica1988, tablica2015, tablice, telebim } from './napisy';

export interface Trasa { brama: string; p: [number, number, number][]; rzad?: number }
export interface Opisy { lampy: [number, number][]; sektory: string[]; tablice: string[]; siatka: [number, number]; rzedy: string[]; siatkaRzedow: [number, number]; trasy: Record<string, Trasa> }

/** wspólne uniformy materiałów: kierunek słońca (prześwit membrany), noc, pokaz świateł, wysokość budowy (etap 2022) */
export const U = { uSun: { value: new THREE.Vector3() }, uSunColor: { value: new THREE.Color() }, uNoc: { value: 0 }, uCzas: { value: 0 }, uPokaz: { value: 0 }, uBudowa: { value: 100 }, tBeton: { value: null as THREE.Texture | null }, tTrawa: { value: null as THREE.Texture | null }, uLampy: { value: [] as THREE.Vector2[] } };

type Opis = THREE.MeshStandardMaterialParameters & { wzor?: string; po?: string };
const SZKLO = { metalness: 0.0, roughness: 0.08, envMapIntensity: 1.5 };
/** wzór: GLSL na `alb` (kolor) i `r` (szorstkość); w = pozycja świata, n = normalna świata, uvM = UV w metrach */
const MATY: Record<string, Opis> = {
  Beton: { color: 0xa9a7a2, roughness: 0.88, wzor: 'float b = beton(w, n); alb *= .72 + .42 * b;' },
  Beton_Schody: { color: 0x9c9a95, roughness: 0.9, wzor: 'float b = beton(w, n); alb *= .72 + .42 * b;' },
  Beton_Spod: { color: 0x9a9894, roughness: 0.9, wzor: 'float b = beton(w, n); alb *= .7 + .42 * b;', po: 'e += alb * vec3(1., .98, .94) * .11 * (1. - uNoc);' },
  Beton_Plyta: { color: 0x9b9992, roughness: 0.85, wzor: 'float b = beton(w, n); alb *= .76 + .36 * b; vec2 q = vec2(abs(n.x) > .5 ? w.z : w.x, w.y); alb *= 1. - .35 * (fuga(q.x / 3.1, .012 / 3.1 * 2.) + fuga(q.y / 2.6, .02));' },
  Posadzka: { color: 0xa5a39d, roughness: 0.9, wzor: 'float b = beton(w, n); alb *= .74 + .4 * b;' },
  Zolty: { color: 0xd8a92c, roughness: 0.8 }, Ciemny: { color: 0x15171a, roughness: 0.9 },
  Sciana_Promenady: { color: 0x6b6e72, roughness: 0.8, wzor: 'alb *= 1. - .3 * fuga(w.y / 1.3, .012);' },
  Elewacja: { color: 0x8d8b86, roughness: 0.85, wzor: 'alb *= .74 + .4 * beton(w, n);', po: 'e += vec3(1., .82, .58) * uNoc * .1;' },
  Brama: { color: 0x3c4146, roughness: 0.6, wzor: 'alb *= .85 + .15 * step(.12, fract(w.y * 4.));' },
  Panel: { color: 0x54585c, roughness: 0.48, metalness: 0.25, wzor: 'vec2 q = vec2(abs(n.x) > abs(n.z) ? w.z : w.x, w.y); alb *= .94 + .1 * hash(floor(vec2(q.x / 2.5, q.y / .85))); alb *= 1. - .5 * max(fuga(q.x / 2.5, .008), fuga(q.y / .85, .02)) * step(abs(n.y), .5);' },
  Panel_Jasny: { color: 0x8e9195, roughness: 0.5, metalness: 0.2 }, Profil: { color: 0x3a3e43, roughness: 0.4, metalness: 0.5 }, Ramka: { color: 0x74787c, roughness: 0.45, metalness: 0.2 },
  Zaluzja: { color: 0x6d7074, roughness: 0.5, metalness: 0.4, wzor: 'alb *= .45 + .55 * smoothstep(.0, .6, fract(w.y * 6.));' },
  Dach_Plaski: { color: 0x55585b, roughness: 0.95 },
  Szklo: { color: 0x1b242b, ...SZKLO, po: 'e += vec3(1., .90, .76) * uNoc * (.05 + .05 * smoothstep(0., 4., w.y));' },
  Szklo_Ciemne: { color: 0x0e1317, ...SZKLO, po: 'e += vec3(.7, .85, 1.) * uNoc * .12;' },
  // przydymione szkło: w nocy tylko łagodna poświata od sufitów kondygnacji, płynnie zmienna wzdłuż elewacji, żeby napis ŁÓDŹ został czytelny
  Fasada_Szklo: { color: 0x141c24, ...SZKLO, po: 'float q = abs(n.x) > .5 ? w.z : w.x; float g = .6 + .25 * sin(q * .23 + 1.) + .15 * sin(q * .61 + floor((w.y - 4.5) / 3.7) * 2.1); e += vec3(1., .92, .80) * uNoc * g * (.012 + .045 * pow(fract((w.y - 4.5) / 3.7), 2.));' },
  Szklo_Balustrada: { color: 0xa9c4c8, ...SZKLO, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide },
  Szklo_Dach: { color: 0xb8cbd6, metalness: 0, roughness: 0.12, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.2 },
  Stal: { color: 0xe4e6e4, roughness: 0.42, metalness: 0.1 }, Stal_Ciemna: { color: 0x4a4f54, roughness: 0.5, metalness: 0.5 }, Stal_Zielona: { color: 0x1f6b3c, roughness: 0.6 },
  Porecz: { color: 0xd3d8da, roughness: 0.45, metalness: 0.08 }, Palak: { color: 0xd3d8da, roughness: 0.45, metalness: 0.08 }, Palak_Blacha: { color: 0xc3c9cc, roughness: 0.55, metalness: 0.08, side: THREE.DoubleSide }, Porecz_Ciemna: { color: 0x3b3f44, roughness: 0.5, metalness: 0.6 }, Bramka: { color: 0xf4f4f4, roughness: 0.35 },
  Lej: { color: 0xd4d2ca, roughness: 0.7, side: THREE.DoubleSide },
  Membrana: { color: 0xf3f4f3, roughness: 0.62, side: THREE.DoubleSide, wzor: 'float szew = fuga(uvM.x / 6.2832 * 12., .016) * smoothstep(1., 3., uvM.y); alb *= 1. - .10 * szew; alb *= mix(vec3(.80, .79, .76), vec3(1.), smoothstep(.6, 5.5, uvM.y + 1.4 * szum(w.xz * .8)));', po: MEM() },
  Blacha: { color: 0xe6e5df, roughness: 0.5, metalness: 0, wzor: 'alb *= .87 + .13 * mix(.5, smoothstep(-.6, .7, sin(uvM.y * 21.)) * 2. - 1., clamp(1.4 - fwidth(uvM.y) * 7., 0., 1.));', po: 'e += vec3(1., .12, .16) * uPokaz * fala(w) * .5;' },
  Lawka: { color: 0xc9d23a, roughness: 0.35, side: THREE.DoubleSide, transparent: true, opacity: 0.9 },
  Reflektor_Obudowa: { color: 0x3b4043, roughness: 0.5, metalness: 0.35 },
  // listwa: szyba nad rzędami soczewek co 7 cm; z daleka wzór zlewa się w jednolitą taflę
  Reflektor: { color: 0xa7b0ae, roughness: 0.18, envMapIntensity: 1.1, wzor: 'vec2 q = uvM / .072; float o = smoothstep(.40, .30, length(fract(q) - .5)), k = clamp(1.3 - 2.2 * max(fwidth(q.x), fwidth(q.y)), 0., 1.); alb *= mix(.92, .62 + .55 * o, k);', po: 'vec2 q = uvM / .072; float o = smoothstep(.46, .2, length(fract(q) - .5)), k = clamp(1.3 - 2.2 * max(fwidth(q.x), fwidth(q.y)), 0., 1.); e += vec3(.93, .97, 1.) * uNoc * 15. * mix(1., .35 + 1.5 * o, k);' },
  Lampa_Biala: { color: 0xd9dcdf, roughness: 0.4, po: 'e += vec3(.95, .98, 1.) * uNoc * 11.;' },
  Lampa: { color: 0xd9d9d4, roughness: 0.5, po: 'e += vec3(1., .78, .45) * uNoc * 6.;' },
  // wnętrza: światło opraw jako emisja ściany, żeby nie mnożyć lamp; kształt daje przesłonięcie z Blendera
  ...Object.fromEntries(Object.entries({ Biala: [0xe9e7e2], Szara: [0x85878a], Ciemna: [0x24262a], Czarny: [0x141517], Czerwona: [0xb3101f], Pomarancz: [0xe08a1c], Skora: [0xb9b2a8],
    Posadzka: [0x8b8d8f, 'alb *= .9 + .12 * szum(w.xz * 1.7); alb *= 1. - .25 * max(fuga(w.x / .6, .006), fuga(w.z / .6, .006));'],
    Drewno: [0x8f6a48, 'vec2 q = vec2(w.z / 1.4, w.x / .16); q.x += hash(vec2(floor(q.y), 1.)); alb *= .74 + .4 * hash(floor(q)) + .12 * szum(vec2(w.z * 3., w.x * 40.)); alb *= 1. - .4 * fuga(q.y, .03);'],
    Beton: [0x8f8d88, 'alb *= .7 + .45 * beton(w, n);'], Trawa: [0x3f7a22, 'alb *= .55 + .6 * szum(w.xz * 34.);'], Limonka: [0x86d422], Drewno_Sciana: [0x9a6a3e, 'alb *= .35 + .65 * step(.3, fract(w.x / .07));'], Stol: [0x9c7146, 'alb *= .85 + .25 * szum(vec2(w.x * 3., w.z * 30.));'],
    Plytka: [0xb4b5b4, 'vec2 q = vec2(abs(n.x) > abs(n.z) ? w.z : w.x, w.y - 4.755) / vec2(.6, .6); alb *= (.94 + .08 * hash(floor(q))) * (1. - .3 * max(fuga(q.x, .008), fuga(q.y, .008)));'],
    Arlekin: [0xffffff, 'vec2 q = vec2((abs(n.x) > abs(n.z) ? w.z : w.x) / .8, (w.y - 4.755) / 1.25); float k = mod(floor(q.x + q.y) + 2. * floor(q.x - q.y) + 300., 3.); alb = k < .5 ? vec3(.66, .02, .04) : k < 1.5 ? vec3(.86, .85, .82) : vec3(.62, .52, .38);'], Lustro: [0x76838a],
    Sufit: [0x2a2c2f, 'vec2 q = fract(w.xz / .3); alb *= .25 + .9 * (1. - step(.16, q.x) * step(.16, q.y));'], Kuchnia: [0xd8c9a8, 'vec2 q = vec2(abs(n.x) > abs(n.z) ? w.z : w.x, w.y); alb *= .45 + .55 * hash(floor(q / vec2(.5, .42)));']
  } as Record<string, [number, string?]>).map(([k, [color, wzor]]) => ['Wn_' + k, { color, roughness: k === 'Posadzka' || k === 'Drewno' ? 0.35 : 0.75, envMapIntensity: 0.12, wzor, po: 'e += alb * (.16 + .92 * clamp(vAo / .24, 0., 1.)) * (n.y < -.5 ? .8 : abs(n.x) > .5 ? .9 : 1.);' }])),
  Wn_Neon: { color: 0xff2030, po: 'e += vec3(1.9, .06, .10);' },
  Trawa_Szt: { color: 0x3f7a22, roughness: 1, wzor: 'alb *= .7 + .5 * szum(w.xz * 30.);' }, Kratka: { color: 0x3a3d40, roughness: .6, metalness: .5, wzor: 'alb *= .35 + .65 * step(.4, fract((w.x + w.z) * 18.));' },
  Oznak_Biale: { color: 0xd9d8d2, roughness: .85, wzor: 'alb *= .72 + .34 * szum(w.xz * 6.);', polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }, Oznak_Niebieskie: { color: 0x35557d, roughness: .85, wzor: 'alb *= .78 + .3 * szum(w.xz * 3.);', polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 },
  Krawez: { color: 0xa19e96, roughness: .92, wzor: 'alb *= .8 + .25 * szum(w.xz * 4.);' }, Zywoplot: { color: 0x2d4a1c, roughness: 1, wzor: 'float q = szum(w.xz * 7. + w.y * 5.) * szum(w.zx * 19. - w.y * 11.); alb *= .35 + 1.9 * q;' },
  Mur: { color: 0x9d9c97, roughness: .92, wzor: 'float s = abs(n.x) > abs(n.z) ? w.z : w.x; alb *= (.74 + .4 * beton(w, n)) * (1. - .4 * fuga(w.y / .5, .03)) * (.92 + .12 * hash(floor(vec2(s / 2.4, w.y / .5))));' },
  Blacha_Perf: { color: 0x9da1a4, roughness: .5, metalness: .35, side: THREE.DoubleSide, wzor: 'float s = dot(w.xz, normalize(vec2(-n.z, n.x))); vec2 q = vec2(s, w.y) / .09; q.x += .5 * mod(floor(q.y), 2.); float o = length(fract(q) - .5), k = clamp(1. - 2. * max(fwidth(q.x), fwidth(q.y)), 0., 1.); alb *= mix(.74, .4 + .6 * smoothstep(.26, .32, o), k); alb *= 1. - .45 * max(fuga(s / 1.5, .008), fuga((w.y - 4.6) / 1.65, .01));' },
  Wn_Swiatlo: { color: 0xffffff, po: 'e += vec3(1., .96, .88) * 2.2;' },
  Szklo_Okno: { color: 0x1c2830, metalness: 0, roughness: 0.06, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.1 },
  Flaga: { color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide, wzor: 'alb = uvM.y < .34 || uvM.y > .67 ? vec3(.9) : vec3(.66, .015, .035);' }
};
function MEM() {   // prześwit słońca, poświata wnętrza nocą, pokaz świateł
  return /* glsl */`float spod = gl_FrontFacing ? 0. : 1.; float up = max(uSun.y, 0.) * .75 + .15;
    e += alb * uSunColor * up * mix(0., .30, spod) * vec3(1.06, 1., .88) * (1. - uNoc);
    e += alb * uNoc * mix(vec3(.010, .012, .016), vec3(.20, .20, .195), spod) * (.8 + .4 * smoothstep(1., 9., uvM.y));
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

/** Oprawy nocne bez lamp three.js: naświetlacze na głowicach słupów (widownia, leje, spód membrany), oprawy liniowe na ścianie promenady, lampy pod promenadą.
 *  Każdy ciąg opraw to linia równoległa do obrysu niecki; odległość od obrysu liczona analitycznie (prostokąt 32 x 52,2 m z łukiem 10 m). */
const LAMPY = /* glsl */`
  vec3 lampy(vec3 w, vec3 n) {
    vec2 a = abs(w.xz), q = a - vec2(32., 52.2), m = max(q, 0.); float L = length(m), d = L + min(max(q.x, q.y), 0.) - 10.; if (d > 38. || d < -30.) return vec3(0.);
    vec2 g = (L > 0. ? m / L : q.x > q.y ? vec2(1., 0.) : vec2(0., 1.)) * vec2(w.x < 0. ? -1. : 1., w.z < 0. ? -1. : 1.); vec3 s = vec3(0.);
    { vec3 l = vec3(g.x * (25.6 - d), 18.7 - w.y, g.y * (25.6 - d)); float r = length(l), nad = smoothstep(-2.6, -.4, w.y - 1.35 - .39 * max(d, 0.) - .218 * max(d - 8.7, 0.)) * max(smoothstep(26.3, 25.95, d), smoothstep(15., 16.9, w.y));
      s += vec3(.97, .98, 1.) * 4.6 * nad * (max(dot(n, l) / r, 0.) + .18) / (r + 4.);
      s += vec3(1., .96, .88) * .34 * (1. - nad) * (.7 + .5 * max(n.y, 0.)) * step(9.4, d) * step(d, 20.25) * smoothstep(4.6, 4.7, w.y) * step(w.y, 11.6); }   // oprawy na ścianach wejść

    if (d > 20. && d < 29. && !(w.x < 0. && a.y < 50.4)) {
      float t = q.x > 0. && q.y > 0. ? 0. : cos((q.x > q.y ? w.z : w.x) * .99733); vec3 l = vec3(g.x * (20.55 - d), 8.4 - w.y, g.y * (20.55 - d)); float r = length(l);
      s += vec3(1., .90, .74) * (4.4 + 1.3 * t) * smoothstep(4.5, 4.66, w.y) * smoothstep(15.6, 12., w.y) * (w.y < 11.6 || n.y < -.5 || abs(n.y) < .2 && d < 26.93 ? 1. : 0.) * (max(dot(n, l) / r, 0.) + .3) / (r + 1.1);
      l = vec3(g.x * (25.2 - d), 4.1 - w.y, g.y * (25.2 - d)); r = length(l); s += vec3(1., .86, .66) * 2.4 * step(22.9, d) * smoothstep(4.5, 4.35, w.y) * (max(dot(n, l) / r, 0.) + .3) / (r + 1.2); }
    return s; }`;
export function latka(m: THREE.MeshStandardMaterial, o: { wzor?: string; po?: string; budowa?: boolean; aoWierzch?: boolean; wnetrze?: boolean; lampy?: boolean; klucz: string }) {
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
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${WSPOLNE}${o.lampy ? LAMPY : ''}`)
      .replace('#include <color_fragment>', `
        ${o.budowa ? 'if (vSwiat.y > uBudowa + 1.2 * szum(vSwiat.xz * .6)) discard;' : ''}
        { vec3 alb = diffuseColor.rgb; vec3 w = vSwiat; vec3 n = normalize(vNorm); vec2 uvM = vUvM; ${o.wzor ?? ''} diffuseColor.rgb = alb; }`)
      .replace('#include <emissivemap_fragment>', `
        { vec3 e = vec3(0.); vec3 alb = diffuseColor.rgb; vec3 w = vSwiat; vec3 n = normalize(vNorm); vec2 uvM = vUvM; ${o.po ?? ''}
          ${o.lampy ? 'if (uNoc > 0.) e += alb * lampy(w, gl_FrontFacing ? n : -n) * uNoc * clamp(.35 + vAo * 1.6, 0., 1.);' : ''}
          ${o.budowa ? 'e += vec3(1., .10, .08) * 3. * smoothstep(1.1, 0., abs(uBudowa - w.y)) * step(uBudowa, 40.);' : ''} totalEmissiveRadiance += e; }`)
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= vAo; reflectedLight.indirectSpecular *= mix(vAo * vAo, vAo, .3);${o.wnetrze ? ' reflectedLight.directDiffuse *= 0.; reflectedLight.directSpecular *= 0.;' : ''}`);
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
    g *= mix(vec3(1.10, 1.17, .86), vec3(1.42, 1.52, .80), uNoc);     // soczysta zieleń; nocą jaskrawsza, jak pod jupiterami
    alb = g * mix(mix(1., lum, .35), lum, gra_); alb = mix(alb, vec3(.80), linie(p) * .93);` });
  const o = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { o.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('varying vec3 vSwiat;', `uniform sampler2D tTrawa; varying vec3 vSwiat;`).replace('void main() {', `${LINIE}\nvoid main() {`); };
  return m;
}

/** „ŁÓDŹ” z folii na szkle fasady zachodniej (logotyp miasta), liczone w metrach elewacji ze zdjęcia wyprostowanego do jej płaszczyzny.
 *  Bez płótna 2D: na iPhonie napis z tekstury nie był widoczny (podejrzenie: paski wycinane przez destination-out; w Chromium i WebKitGTK nie do odtworzenia). */
const LODZ = /* glsl */`
  vec2 p = vec2(w.z, (w.y - 10.73) / 1.09); float k = .33, d;                                                      // na zdjęciu okręgi są o 9% wyższe niż szersze
  #define PROST(x0, x1, y0, y1) max(max(x0 - p.x, p.x - x1), max((y0 - 10.73) / 1.09 - p.y, p.y - (y1 - 10.73) / 1.09))
  d = min(min(PROST(22.70, 23.36, 7.70, 11.90), PROST(22.70, 25.07, 7.70, 8.43)), PROST(22.70, 24.50, 10.06, 10.80));   // Ł
  d = min(d, max(max(abs(length(p - vec2(24.0, 3.26)) - 3.54) - k, 24.4 - p.x), p.y - 3.04));                         // ukośna Ł
  float o = abs(length(p - vec2(31.35, 0.)) - 2.72) - k; d = min(d, max(o, -max(max(30.63 - p.x, p.x - 31.33), -p.y)));       // Ó, przerwa u góry
  d = min(d, max(abs(length(p - vec2(35.30, 0.)) - 2.72) - k, 35.47 - p.x));                                          // D
  d = min(d, min(PROST(43.15, 43.96, 11.58, 14.04), PROST(38.28, 43.96, 5.24, 6.10)));                                // Ź
  d = min(d, max(max(abs(length(p - vec2(43.9, -4.2)) - 5.25) - .36, p.x - 43.6), -4.3 - p.y));
  d = min(d, min(PROST(30.67, 31.26, 14.56, 15.36), PROST(41.35, 42.00, 14.84, 15.55)));                              // kreski nad Ó i Ź
  float f = max(length(fwidth(p)) * .7, 1e-4), t = w.y / .06, ft = fwidth(t);                                       // paski folii co 6 cm; z daleka średnia krycia
  float pas = mix(1. - smoothstep(.30 - ft, .30 + ft + 1e-4, abs(fract(t) - .5)), .6, smoothstep(.25, .6, ft));
  alb = vec3(.90, .91, .90); diffuseColor.a *= (1. - smoothstep(-f, f, d)) * pas;`;
const NIE_RZUCA = /Kolizja|Oznak|Krawez|Kratka|Trawa_Szt|Ogrodzenie|Tablice|Wn_|Szklo|Siatka|Pilkochwyt|Herb|Napis|Tablica_|Telebim|Banda|Murawa|Zolty|Flaga|Lampa/;
export async function wczytajStadion(opisy: Opisy, onProgress: (f: number) => void) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), tl = new THREE.TextureLoader();
  const t = async (u: string, srgb = true) => { const x = await tl.loadAsync(u); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 8; if (srgb) x.colorSpace = THREE.SRGBColorSpace; return x; };
  const [gltf, b, g] = await Promise.all([loader.loadAsync('assets/stadion.glb', (e) => onProgress(e.total ? e.loaded / e.total : 0.5)), t('assets/tex/beton.webp'), t('assets/tex/trawa.webp')]);
  U.tBeton.value = b; U.tTrawa.value = g;
  const etapN = new THREE.Group(), etapW = new THREE.Group(), kolizje: THREE.Mesh[] = [], pasy: THREE.Texture[] = []; const root = new THREE.Group(); root.add(etapW, etapN);
  const cache = new Map<string, THREE.Material>();
  const siatka = (oczko: number, kolor: number, mocne: number, ukos: boolean, prety = false) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, uniforms: { kolor: { value: new THREE.Color(kolor) }, uNoc: U.uNoc },
    vertexShader: 'varying vec3 w; varying vec3 v; void main(){ vec4 p = modelMatrix * vec4(position,1.); w = p.xyz; vec4 m = viewMatrix * p; v = m.xyz; gl_Position = projectionMatrix * m; }',
    fragmentShader: `varying vec3 w; varying vec3 v; uniform vec3 kolor; uniform float uNoc; void main(){ vec3 n = normalize(cross(dFdx(w), dFdy(w))); vec2 p = abs(n.y) > .7 ? w.xz : vec2(abs(n.x) > abs(n.z) ? w.z : w.x, w.y); ${ukos ? 'p = vec2(p.x + p.y * .58, p.x - p.y * .58);' : ''}
      p /= ${oczko.toFixed(3)}; vec2 f = fwidth(p), a = abs(fract(p) - .5); vec2 l = smoothstep(.5 - ${mocne.toFixed(3)} - f, vec2(.5 - ${mocne.toFixed(3)}), a); float x = ${prety ? 'l.x' : 'max(l.x, l.y)'}; float sr = ${(mocne * 4).toFixed(3)}; float g = clamp(max(f.x, f.y) * 1.6, 0., 1.);
      gl_FragColor = vec4(kolor * mix(1., .35, uNoc), mix(x * .85, sr, g)); }` });
  const mat = (nazwa: string, budowa: boolean): THREE.Material => {
    const k = nazwa + budowa; if (cache.has(k)) return cache.get(k)!; let m: THREE.Material;
    const znak = (map: THREE.Texture, noc: number, extra: THREE.MeshStandardMaterialParameters = {}) => latka(new THREE.MeshStandardMaterial({ map, roughness: 0.6, transparent: true, alphaTest: 0.02, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0, ...extra }), { klucz: nazwa, budowa, po: `totalEmissiveRadiance *= 0.; e += diffuseColor.rgb * diffuseColor.a * (uNoc * ${noc.toFixed(2)});` });
    const wewn = (map: THREE.Texture, moc = .85) => latka(new THREE.MeshStandardMaterial({ map, roughness: 0.6, transparent: true, alphaTest: 0.05, polygonOffset: true, polygonOffsetFactor: -2 }), { klucz: 'wnobraz' + moc, budowa, po: `e += diffuseColor.rgb * ${moc.toFixed(2)};` });
    if (nazwa === 'Murawa') m = murawa();
    else if (nazwa === 'Siatka') m = siatka(0.16, 0x7d8285, 0.045, true);
    else if (nazwa === 'Siatka_Drobna') m = siatka(0.06, 0x7d8387, 0.06, false);
    else if (nazwa === 'Ogrodzenie') m = siatka(0.115, 0x6d7276, 0.11, false, true);
    else if (nazwa === 'Tablice') m = wewn(tablice(opisy.tablice, opisy.siatka), .45); else if (nazwa === 'Wn_TV') m = wewn(telebim()); else if (nazwa === 'Wn_Szyld') m = wewn(szyld(), .95); else if (nazwa === 'Wn_Historia' || nazwa === 'Wn_Baner' || nazwa === 'Wn_Herb') m = wewn(nazwa === 'Wn_Herb' ? herb() : nazwa === 'Wn_Baner' ? baner() : historia());
    else if (nazwa === 'Siatka_Bramki') m = siatka(0.12, 0xf0f0f0, 0.06, false);
    else if (nazwa === 'Pilkochwyt') m = siatka(0.14, 0x2c7a46, 0.022, false);
    else if (nazwa === 'Herb') m = znak(herb(), 1.1); else if (nazwa === 'Napis_Stadion') m = znak(napisStadion(), 1.6);
    else if (nazwa === 'Napis_Rzedy') m = latka(new THREE.MeshStandardMaterial({ map: numeryRzedow(opisy.rzedy, opisy.siatkaRzedow), roughness: .9, transparent: true, alphaTest: .05, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), { klucz: nazwa, budowa, lampy: true });
    else if (nazwa === 'Napis_Lodz') m = latka(new THREE.MeshStandardMaterial({ roughness: 0.6, transparent: true, opacity: .9, alphaTest: 0.02 }), { klucz: nazwa, budowa, wzor: LODZ, po: 'e += alb * diffuseColor.a * uNoc * .5;' });
    else if (nazwa === 'Tablica_2015' || nazwa === 'Tablica_1988') m = latka(new THREE.MeshStandardMaterial({ map: nazwa === 'Tablica_2015' ? tablica2015() : tablica1988(), roughness: .35 }), { klucz: 'pamiatkowa', budowa, po: 'e += alb * uNoc * .6;' });
    else if (nazwa === 'Herb_Tlo') m = latka(new THREE.MeshStandardMaterial({ color: 0xf0f1ef, roughness: 0.5 }), { klucz: nazwa, budowa, po: 'e += vec3(.95, .97, 1.) * uNoc * .75;' });
    else if (nazwa === 'Banda' || nazwa === 'Telebim') {
      const x = nazwa === 'Banda' ? bandy() : telebim(); if (nazwa === 'Banda') { x.repeat.set(1 / 33, 1 / 0.95); pasy.push(x); }
      m = new THREE.MeshBasicMaterial({ map: x, color: new THREE.Color(0.75, 0.75, 0.75) });
    } else { const { wzor, po, ...p } = MATY[nazwa] ?? { color: 0xff00ff }; if (!MATY[nazwa] && nazwa !== 'Kolizja') console.warn('brak materiału', nazwa); m = latka(new THREE.MeshStandardMaterial(p), { wzor, po, budowa, wnetrze: nazwa.startsWith('Wn_'), lampy: !/^(Wn_|Szklo|Fasada|Lampa|Reflektor|Flaga)/.test(nazwa), aoWierzch: /Membrana|Blacha|Flaga|^Reflektor$/.test(nazwa), klucz: nazwa }); }
    m.name = nazwa; cache.set(k, m); return m;
  };
  gltf.scene.updateMatrixWorld(true); const siatki: THREE.Mesh[] = []; gltf.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) siatki.push(o as THREE.Mesh); });
  for (const o of siatki) {
    const nazwa = (o.material as THREE.Material).name, N = (o.name || o.parent!.name).startsWith('N_'), stale = /Murawa|Banda|Bramk|Pilkochwyt|Stal_Zielona/.test(nazwa);
    const s = new THREE.Mesh(o.geometry, mat(nazwa, N && !stale)); s.name = o.name; s.applyMatrix4(o.matrixWorld);
    if (nazwa === 'Kolizja') { s.updateMatrixWorld(); kolizje.push(s); continue; }
    if (/Membrana|Blacha|Flaga|^Reflektor$/.test(nazwa) && o.geometry.attributes.uv) o.geometry.setAttribute('uv1x', o.geometry.attributes.uv);
    const c = o.geometry.attributes.color; if (c && (s.material as THREE.MeshStandardMaterial).isMeshStandardMaterial) (s.material as THREE.MeshStandardMaterial).vertexColors = true;
    s.castShadow = !NIE_RZUCA.test(nazwa); s.receiveShadow = !/Wn_|Ogrodzenie|Siatka|Pilkochwyt|Telebim|Banda/.test(nazwa); s.renderOrder = /Szklo_|Siatka|Ogrodzenie|Pilkochwyt|Napis|Tablice|Herb$/.test(nazwa) ? 2 : 0;
    if (nazwa === 'Herb') s.renderOrder = 3; (N && !stale ? etapN : etapW).add(s);
    if (/^(Beton|Beton_.*|Posadzka|Panel|Panel_Jasny|Szklo|Fasada_Szklo|Elewacja|Sciana_Promenady|Szklo_Balustrada|Dach_Plaski|Ogrodzenie|Brama|Szklo_Okno|Mur|Zywoplot|Siatka_Drobna|Blacha_Perf|Wn_(Beton|Biala|Szara|Ciemna|Czarny|Czerwona|Posadzka|Drewno|Skora|Stol))$/.test(nazwa)) kolizje.push(s);
  }
  return { root, etapN, etapW, kolizje, tik(t: number, dt: number) { U.uCzas.value = t; for (const p of pasy) p.offset.x -= dt * 0.035; } };
}
