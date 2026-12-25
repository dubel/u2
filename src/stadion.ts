import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { bandaTreningowa, bandy, baner, flagaHerb, historia, napisStadion, numeryRzedow, numeryWejsc, szyld, szyldAtlas, szyldyBram, szyldyKas, tablica1988, tablica2015, tablice, telebim, szyldyDworca } from './napisy';

export interface Trasa { brama: string; p: [number, number, number][]; rzad?: number }
export interface Opisy { lampy: [number, number][]; sektory: string[]; tablice: string[]; siatka: [number, number]; rzedy: string[]; siatkaRzedow: [number, number]; trasy: Record<string, Trasa> }

/** wspólne uniformy materiałów: kierunek słońca (prześwit membrany), noc, pokaz świateł, wysokość budowy (etap 2022) */
/** tSwiatla: światło latarni na gruncie (tools/ulice.py, 1 px = 1 m), uTeren: jego prostokąt (x0, y0, szer., wys.) */
export const U = { uRace: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, uRaceKol: { value: new THREE.Color() }, uRaceI: { value: 0 }, tSwiatla: { value: null as THREE.Texture | null }, uTeren: { value: new THREE.Vector4(0, 0, 1, 1) }, uSun: { value: new THREE.Vector3() }, uSunColor: { value: new THREE.Color() }, uNoc: { value: 0 }, uCzas: { value: 0 }, uPokaz: { value: 0 }, uBudowa: { value: 100 }, tBeton: { value: null as THREE.Texture | null }, tTrawa: { value: null as THREE.Texture | null }, };

type Opis = THREE.MeshStandardMaterialParameters & { wzor?: string; po?: string };
/** materiały, których wzór czyta współrzędne UV (uvM, przeważnie w metrach) */
const UV_METRY = /Membrana|Blacha|Flaga|^Reflektor$|^Ok_(Tor|Witryna|Pociag)$/;
const FARBA = { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 };
/** bok wagonu (uvM: metry od czoła, wysokość): czerwony, pas okien, jasne drzwi co trzecią część */
const POCIAG = 'float x = uvM.x, y = 1. - uvM.y, dz = min(abs(x - 5.2), abs(x - 13.4)), dr = smoothstep(.72, .70, dz), f = fract((x - .9) / 1.62), okno = step(1.02, y) * step(y, 1.92) * mix(step(.09, f) * step(f, .91), step(.12, dz) * step(dz, .58), dr) * step(.6, x) * step(x, 18.); vec3 kol = mix(vec3(.60, .055, .015), vec3(.62, .63, .62), max(dr, step(y, .16))); kol = mix(kol, vec3(.78, .78, .76), step(2.22, y)); kol *= 1. - .5 * smoothstep(.03, .0, abs(dz - .0)) * dr; kol = mix(kol, vec3(.022, .028, .032), okno);';
const SZKLO = { metalness: 0.0, roughness: 0.08, envMapIntensity: 1.5 };
/** wnętrze hali za szkłem: promień wzroku przecina płaszczyznę 3,5 m w głębi; `wn` to jasność słupów, stropów i biegów schodów w tym miejscu */
const HALA_WNETRZE = /* glsl */`bool bk = abs(n.x) > .5; float q = bk ? w.z : w.x; vec3 V = normalize(w - cameraPosition); float t = 3.5 / max(abs(dot(V, n)), .12); vec3 g = w + V * t; vec2 c = vec2(bk ? g.z : g.x, g.y);
  float sl = 1. - smoothstep(.055, .07, abs(fract(c.x / 7. + .5) - .5)), st = 1. - smoothstep(.09, .11, abs(fract((c.y - .3) / 4.6) - .02)), bieg = step(.5, hash(vec2(floor(c.x / 14.), 5.))) * (1. - smoothstep(.35, .45, abs(c.y - .3 - mod(c.x, 14.) * .5)));
  float gl = .30 + .70 * smoothstep(-1., 5., c.y); vec3 wn = vec3(.045, .055, .055) + vec3(.25, .30, .28) * gl * max(sl, max(st * .9, bieg * .7)) + vec3(.10, .12, .11) * step(.62, hash(floor(c / vec2(3.5, 4.6)))) * .6; wn *= step(-.2, c.y);`;
/** wzór: GLSL na `alb` (kolor) i `r` (szorstkość); w = pozycja świata, n = normalna świata, uvM = UV w metrach */
const MATY: Record<string, Opis> = {
  // ---- Atlas Arena, Sport Arena im. Żylińskiego i kasy przy al. Unii (tools/hale.py) ----
  // dach czterospadowy na planie koła: grzbiet 22 m w osi OS, blacha trapezowa ze spadkiem, jasne obróbki nad kratownicami co 20,5 m po skosie
  At_Dach: { color: 0x7b7c80, roughness: .5, metalness: .25, wzor: `vec2 p = vec2(w.x + 193.5, -w.z + 95.), a = vec2(.88295, .46947); float u = dot(p, a), v = dot(p, vec2(-a.y, a.x)); bool bok = abs(v) > abs(u) - 11.; vec2 d = bok ? vec2(-a.y, a.x) * sign(v) : a * sign(u); float s = bok ? u : v;
    float q = s / .62, wid = clamp(1.5 - fwidth(q) * 3., 0., 1.), t = abs(fract(q) - .5) * 2.; alb *= mix(.86, .58 + .5 * smoothstep(.25, .55, t), wid); vec3 sl = uSun; vec2 pop = bok ? a : vec2(-a.y, a.x); alb *= 1. + .16 * dot(d, vec2(sl.x, -sl.z)) + .10 * wid * sign(fract(q) - .5) * dot(pop, vec2(sl.x, -sl.z)) * step(.25, t) * step(t, .55);
    vec2 k = vec2(u + v, u - v) * .70711; float g = min(abs(abs(v) - max(abs(u) - 11., 0.)) * .7071, abs(v) + 60. * step(11., abs(u))); vec2 kr = abs(fract(k / 20.5 + .5) - .5) * 20.5; float ob = min(g, min(kr.x, kr.y) + step(62., length(p)) * 9.), fw = max(fwidth(k.x), .02); alb = mix(alb, vec3(.42, .43, .44), (1. - smoothstep(.10, .10 + fw, ob)) * clamp(.22 / fw, .18, .85)); alb *= .93 + .12 * szum(p * .11);` },
  At_Okap: { color: 0xb9b6ad, roughness: .85, wzor: 'float a = atan(-w.z + 95., w.x + 193.5) / 6.28318 * 128., i = floor(a); alb *= (.72 + .44 * beton(w, n)) * (.86 + .22 * hash(vec2(i, 3.))); alb *= 1. - .16 * smoothstep(.35, .8, szum(vec2(a * 9., w.y * .7 + i))) * smoothstep(11.6, 14.4, w.y); alb *= 1. - .55 * fuga(a + .5, .006);' },
  At_Beton: { color: 0xaeaba2, roughness: .88, wzor: 'float b = beton(w, n); alb *= .70 + .45 * b; alb *= 1. - .12 * szum(vec2((w.x + w.z) * 1.3, w.y * .25));' },
  At_Kostka: { color: 0x8a857b, roughness: .92, wzor: 'vec2 p = w.xz - vec2(-193.5, 95.); float r = length(p), a = atan(p.y, p.x) * 70.; vec2 k = vec2(a, r) / vec2(.4, .4); alb *= (.86 + .2 * hash(floor(k))) * (1. - .3 * max(fuga(k.x, .03), fuga(k.y, .03))) * (.85 + .3 * szum(w.xz * .3));' },
  At_Dno: { color: 0x77736b, roughness: .95, wzor: 'vec2 k = w.xz / vec2(.2, .1); alb *= (.8 + .35 * szum(w.xz * .25)) * (.9 + .16 * hash(floor(k)) * clamp(1. - 3. * fwidth(k.x), 0., 1.));' },
  At_Podsufitka: { color: 0x9a9b9b, roughness: .8, wzor: 'float a = atan(-w.z + 95., w.x + 193.5) / 6.28318 * 128., r = length(w.xz - vec2(-193.5, 95.)); alb *= 1. - .35 * max(fuga(a, .006), fuga(r / 1.2, .008));', po: 'e += vec3(1., .9, .74) * uNoc * .05;' },
  At_Zaluzja: { color: 0x9c9990, roughness: .6, metalness: .1, wzor: 'float q = (w.y - 4.75) / .285, f = fract(q), k = clamp(1.3 - fwidth(q) * 2., 0., 1.); alb *= mix(.60, .16 + .95 * smoothstep(.22, .42, f) * (1. - .35 * f), k); float a = atan(-w.z + 95., w.x + 193.5) / 6.28318 * 140.; alb *= 1. - .5 * fuga(a, .012); alb *= .9 + .16 * hash(floor(vec2(a, q)));' },
  At_Szklo: { color: 0x1c2a29, ...SZKLO, wzor: 'float a = atan(-w.z + 95., w.x + 193.5) / 6.28318 * 280., i = floor(a), dr = step(.42, fract(i / 14.)) * step(fract(i / 14.), .72); vec3 v = mix(vec3(.075, .10, .092), vec3(.27, .33, .30), step(.72, hash(vec2(i, 7.)))); alb = mix(v, vec3(.018, .02, .022), dr); alb = mix(alb, vec3(.09, .095, .1), max(fuga(a, .03), max(fuga(w.y / 2.9 - .1, .015), dr * fuga(a * 2., .02))));', po: 'float a = atan(-w.z + 95., w.x + 193.5) / 6.28318 * 280.; e += vec3(1., .86, .62) * uNoc * (.10 + .22 * hash(floor(vec2(a / 3., 2.)))) * (1. - .7 * fuga(a, .03));' },
  At_Obrobka: { color: 0x45484c, roughness: .5, metalness: .4 }, At_Ciemny: { color: 0x2a2b2c, roughness: .95, wzor: 'alb *= .6 + .7 * beton(w, n);' }, At_Swietlik: { color: 0xb9bcbd, roughness: .5 }, At_Stal: { color: 0x9ea6a9, roughness: .45, metalness: .35 }, At_Biala: { color: 0xdcdddb, roughness: .5 }, At_Slup: { color: 0x8f979c, roughness: .45, metalness: .3 }, At_Nieb: { color: 0x17399a, roughness: .45 },
  // czerwone płyty 2,6 x 1,55 m; szkło z podziałem 2,33 x 1,17 m i wnętrzem liczonym w głębi (słupy, stropy, schody)
  Ha_Czerwien: { color: 0xa8161b, roughness: .5, wzor: 'vec2 q = vec2(abs(n.x) > abs(n.z) ? w.z : w.x, w.y - 13.8) / vec2(2.6, 1.733); alb *= .95 + .09 * hash(floor(q)); alb *= 1. - .42 * max(fuga(q.x + .5, .006), fuga(q.y + .5, .009)) * step(abs(n.y), .5);' },
  Ha_Szklo: { color: 0x0f1719, ...SZKLO, wzor: HALA_WNETRZE + 'alb = wn * .62; alb = mix(alb, vec3(.10, .115, .12), max(fuga(q / 2.333 + .5, .016), fuga(w.y / 1.17 + .5, .035)));', po: HALA_WNETRZE + 'e += vec3(dot(wn, vec3(.36))) * vec3(1., .88, .68) * uNoc * (.30 + .5 * exp(-pow((fract((c.y - .3) / 4.6) - .9) * 5., 2.)));' },
  Ha_Okna: { color: 0x12181c, ...SZKLO, wzor: 'alb = mix(alb, vec3(.12), fuga(w.z / 1.6, .03));', po: 'e += vec3(1., .88, .66) * uNoc * .12 * step(.5, hash(vec2(floor(w.z / 1.6), 1.)));' },
  Ha_Spod: { color: 0x3d4043, roughness: .7 }, Ha_Profil: { color: 0x59605f, roughness: .45, metalness: .4 }, Ha_Drzwi: { color: 0x14181a, ...SZKLO, po: 'e += vec3(1., .9, .72) * uNoc * .35;' }, Ha_Obrobka: { color: 0x7e1518, roughness: .5 },
  Ha_Dach: { color: 0xcfccc4, roughness: .85, wzor: 'alb *= (.9 + .14 * szum(w.xz * .12)) * (1. - .08 * fuga(w.x / 2., .02));' }, Ha_Niecka: { color: 0xa9a7a1, roughness: .95, wzor: 'alb *= .8 + .3 * szum(w.xz * .3);' }, Ha_Stal: { color: 0x83888b, roughness: .5, metalness: .4 }, Ha_Centrala: { color: 0x9da2a4, roughness: .5, metalness: .35, wzor: 'alb *= 1. - .3 * fuga((w.x + w.z) / 1.1, .02);' },
  Ha_Tuja: { color: 0x2c4a22, roughness: 1, wzor: 'float q = szum(vec2(w.x * 5. + w.z * 4., w.y * 3.)) * szum(vec2(w.z * 13. - w.x * 11., w.y * 9.)); alb *= .4 + 1.9 * q;' },
  // kasy: płyty kompozytowe z fugami w poziomach odczytanych ze zdjęcia, w pionie co 1,85 m
  Ks_Panel: { color: 0x9b9b98, roughness: .6, metalness: 0, wzor: 'float s = dot(w.xz, normalize(vec2(-n.z, n.x))), f = max(fwidth(w.y), .003), l = 1.; const float H[5] = float[5](.52, .98, 1.62, 2.27, 2.78); for (int i = 0; i < 5; i++) l = min(l, abs(w.y - H[i])); float i = 0.; for (int k = 0; k < 5; k++) i += step(H[k], w.y); vec2 q = vec2(s / 1.85, i); alb *= .95 + .1 * hash(floor(q)); alb *= 1. - .6 * max(1. - smoothstep(.007, .007 + f, l), fuga(q.x, .006)) * clamp(.03 / f, .2, 1.); alb *= .96 + .08 * szum(vec2(s * 2., w.y * .6)); alb *= 1. - .18 * (1. - smoothstep(.1, .5, w.y));', po: 'e += alb * vec3(1., .72, .45) * uNoc * .10;' },
  Ks_Czerwien: { color: 0xc01a26, roughness: .42, wzor: 'float s = dot(w.xz, normalize(vec2(-n.z, n.x))); alb *= (.96 + .07 * hash(vec2(floor(s / 1.06), 1.))) * (1. - .4 * fuga(s / 1.06, .008) * step(abs(n.y), .5));' },
  Ks_Okno: { color: 0x11171a, ...SZKLO, wzor: 'alb = mix(alb, vec3(.10, .12, .115), .7 * szum(w.xz * 3. + w.y * 2.));', po: 'e += vec3(1., .92, .76) * uNoc * .10;' }, Ks_Rama: { color: 0x2b2e32, roughness: .45, metalness: .3 }, Ks_Cokol: { color: 0x26282a, roughness: .9 }, Ks_Spod: { color: 0xb5b3ae, roughness: .8, po: 'e += vec3(1., .92, .78) * uNoc * .30;' }, Ks_Dach: { color: 0x55575a, roughness: .95 }, Ks_Drzwi: { color: 0x54575a, roughness: .5 },
  Pl_Slup: { color: 0xb6babb, roughness: .72, metalness: .15, wzor: 'alb *= .92 + .14 * szum(vec2((w.x + w.z) * 14., w.y * 9.));' }, Pl_Brama: { color: 0xb9bdbf, roughness: .75, metalness: .1, wzor: 'alb *= .9 + .16 * szum(vec2((w.x + w.z) * 22., w.y * 22.));' },      // matowe, piaskowane ogrodzenie (tools/plot.py)
  Ks_Ocynk: { color: 0xa3a9ac, roughness: .45, metalness: .3 }, Ks_Kartka: { color: 0xe9ebec, roughness: .7, wzor: 'alb *= 1. - .55 * step(.55, szum(vec2((w.x + w.z) * 60., w.y * 90.)));' }, Ks_Beton: { color: 0x9a968c, roughness: .95, wzor: 'alb *= .6 + .7 * szum((w.xz + w.y) * 60.);' }, Ks_Kontener: { color: 0x5d6164, roughness: .6, wzor: 'float s = dot(w.xz, normalize(vec2(-n.z, n.x))); alb *= .88 + .12 * smoothstep(.3, .6, abs(fract(s / .22) - .5) * 2.);' }, Ks_Biala: { color: 0xdfe2e2, roughness: .6 }, Ks_Granat: { color: 0x24507a, roughness: .5 },
  // ---- boisko treningowe (tools/trening.py): bandy z siatki reklamowej, zielone ogrodzenie, bramki, ławki, maszty ----
  Tr_Banda_Tyl: { color: 0xb4b6b7, roughness: .8, wzor: 'float s = dot(w.xz, normalize(vec2(-n.z, n.x))); alb *= .88 + .16 * szum(vec2(s * .7, w.y * .5)); alb *= 1. - .2 * smoothstep(1., .35, w.y) * szum(vec2(s * 3., w.y * 4.));' },
  Tr_Zielony: { color: 0x1f5a41, roughness: .55 }, Tr_Bramka: { color: 0xf1f2f1, roughness: .35 }, Tr_Biala: { color: 0xe4e6e5, roughness: .45 }, Tr_Stal: { color: 0x9aa1a5, roughness: .45, metalness: .3 }, Tr_Maszt: { color: 0xa9afb2, roughness: .5, metalness: .25 }, Tr_Ciemny: { color: 0x33373a, roughness: .7 }, Tr_Czerwony: { color: 0xc4232b, roughness: .5 },
  Tr_Pilka: { color: 0xe9e9e6, roughness: .4, wzor: 'alb = mix(alb, vec3(.62, .05, .06), step(.62, szum(vec2(atan(n.z, n.x) * 2.2, w.y * 26.))));' },
  Tr_Pleksi: { color: 0xc6d2d4, metalness: 0, roughness: .12, transparent: true, opacity: .24, depthWrite: false, side: THREE.DoubleSide },
  Tr_Lampa: { color: 0xd9dcdf, roughness: .3, po: 'e += vec3(.95, .98, 1.) * uNoc * 9.;' },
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
  // okolica (tools/build_okolica.py): dworzec, tory, wiadukty, ulice
  Ok_Tor: { color: 0x6f675e, roughness: .9, wzor: 'float x = uvM.x - 1.3, k = fract(uvM.y / .6), fy = fwidth(uvM.y / .6), pk = mix(step(.29, k) * step(k, .71), .42, smoothstep(.25, .7, fy)); float s = szum(w.xz * 9.); vec3 tl = vec3(.17, .155, .14) * (.7 + .6 * mix(hash(floor(w.xz * 16.)), .5, clamp(fwidth(w.x) * 16., 0., 1.))); alb = mix(tl, vec3(.40, .385, .36) * (.8 + .3 * s), pk * step(abs(x), 1.25)); float d = abs(abs(x) - .7525), f = fwidth(x), sz = smoothstep(.045 + f, .03, d) * min(1., .07 / max(f, 1e-3) + .15); alb = mix(alb, mix(vec3(.16, .10, .07), vec3(.46, .46, .47), step(d, .022 + f * .3)), sz);' },
  Ok_Peron: { color: 0x9a968e, roughness: .9, wzor: 'vec2 q = w.xz / .4; alb *= (.86 + .2 * hash(floor(q))) * (.85 + .25 * szum(w.xz * .3)) * (1. - .3 * max(fuga(q.x, .02), fuga(q.y, .02)));', po: 'e += alb * vec3(1., .93, .8) * uNoc * .16;' },
  Ok_Zolta: { color: 0xd8a615, roughness: .8, po: 'e += alb * uNoc * .12;', ...FARBA }, Ok_Linie: { color: 0xd4d3cd, roughness: .85, wzor: 'alb *= .74 + .32 * szum(w.xz * 6.);', ...FARBA },
  Ok_Kraweznik: { color: 0x9d9a92, roughness: .92, wzor: 'alb *= .8 + .25 * szum(w.xz * 4.);' }, Ok_Beton: { color: 0xa5a39d, roughness: .9, wzor: 'alb *= .68 + .45 * beton(w, n);' },
  Ok_Most: { color: 0x9b9993, roughness: .9, wzor: 'alb *= .62 + .45 * beton(w, n);', po: 'e += alb * uSunColor * .10 * max(-n.y, 0.) * (1. - uNoc);' }, Ok_Asfalt: { color: 0x646465, roughness: .95, wzor: 'alb *= (.8 + .35 * szum(w.xz * .4)) * (.85 + .3 * hash(floor(w.xz * 45.)) * clamp(1. - 30. * fwidth(w.x), 0., 1.));' },
  Ok_Tluczen: { color: 0x6b645b, roughness: 1, wzor: 'alb *= (.7 + .5 * szum(w.xz * .2)) * (.75 + .5 * mix(hash(floor(w.xz * 16.)), .5, clamp(fwidth(w.x) * 16., 0., 1.)));' },
  Ok_Mur: { color: 0xa9a69e, roughness: .92, wzor: 'float s = dot(w.xz, normalize(vec2(-n.z, n.x) + 1e-5)); alb *= (.68 + .46 * beton(w, n)) * (1. - .35 * fuga(s / 6., .004)) * (1. - .28 * smoothstep(.35, .9, szum(vec2(s * 1.7, w.y * .25))) * smoothstep(0., 2.5, w.y));' },
  Ok_Wiata: { color: 0x8f9496, roughness: .6, metalness: .2 }, Ok_Wiata_Spod: { color: 0xb9bbb8, roughness: .7, wzor: 'alb *= 1. - .22 * fuga(dot(w.xz, vec2(.92, -.39)) / .3, .06);', po: 'e += alb * vec3(1., .95, .86) * uNoc * .42;' }, Ok_Slup: { color: 0xd6d7d4, roughness: .5, po: 'e += alb * uNoc * .1;' }, Ok_Swietlowka: { color: 0xe8e9e6, roughness: .4, po: 'e += vec3(1., .96, .88) * uNoc * 2.6;' },
  Ok_Trakcja: { color: 0x8c9294, roughness: .55, metalness: .4 }, Ok_Latarnia: { color: 0x8a8f90, roughness: .5, metalness: .4 }, Ok_Oprawa: { color: 0x55595b, roughness: .5, po: 'if (n.y < -.5) e += vec3(1., .60, .26) * uNoc * 9.;' }, Ok_Stal: { color: 0x5d5a55, roughness: .6, metalness: .35 },
  Ok_Tynk: { color: 0xd9c9a0, roughness: .9, wzor: 'alb *= (.86 + .2 * szum(w.xz * .7 + w.y)) * (1. - .22 * smoothstep(1.3, .4, w.y) * szum(vec2(w.x + w.z, w.y) * 2.));' }, Ok_Cokol: { color: 0x5a2320, roughness: .85 }, Ok_Roleta: { color: 0x4a2d1e, roughness: .6, wzor: 'alb *= 1. - .35 * fuga(w.y / .06, .12);' },
  Ok_Okno: { color: 0x161c1f, ...SZKLO, po: 'e += vec3(1., .82, .55) * uNoc * .55;' }, Ok_Dach: { color: 0x4c4b4a, roughness: .95, wzor: 'alb *= .8 + .35 * szum(w.xz * .25);' }, Ok_Okap: { color: 0xb4b3ae, roughness: .7 }, Ok_Granat: { color: 0x14285c, roughness: .5, po: 'e += alb * uNoc * .8;' }, Ok_Czarny: { color: 0x17181a, roughness: .8 },
  Ok_Blacha_Spod: { color: 0x6a5846, roughness: .75, wzor: 'float q = fract(uvM.y / .28), g = clamp(1. - fwidth(uvM.y / .28) * 1.5, 0., 1.); alb *= mix(.75, .5 + .6 * smoothstep(.1, .35, q) * smoothstep(.95, .7, q), g);', po: 'e += alb * vec3(1., .80, .55) * uNoc * 1.6; vec2 q = fract(uvM / vec2(5.2, 4.6)) - .5; e += vec3(1., .88, .68) * uNoc * 7. * smoothstep(.030, .018, length(q));' },
  Ok_Miedz: { color: 0x3f2e27, roughness: .42, metalness: .55, wzor: 'float s = dot(w.xz, normalize(vec2(-n.z, n.x) + 1e-5)) / .52, i = floor(s), j = floor(w.y / 3.1 + hash(vec2(i, 2.)) * 3.); float h = hash(vec2(i, j)); alb *= .7 + .75 * h * h; alb = mix(alb, vec3(.12, .10, .11), .35 * szum(vec2(s * .7, w.y * .5))); alb *= 1. - .55 * fuga(s + .5, .025);' },
  Ok_Witryna: { color: 0x10191b, ...SZKLO, wzor: 'alb = mix(alb, vec3(.05, .045, .04), max(fuga(uvM.x / 1.6 + .5, .025), fuga(uvM.y / 2.8 + .5, .012)));', po: 'float ra = max(fuga(uvM.x / 1.6 + .5, .025), fuga(uvM.y / 2.8 + .5, .012)); e += vec3(1., .85, .62) * uNoc * (.55 + .5 * szum(uvM * vec2(.5, .8))) * (1. - .85 * ra);' },
  Ok_Pociag: { color: 0xc93a16, roughness: .32, wzor: POCIAG + 'alb = kol;', po: POCIAG + 'e += vec3(1., .93, .78) * okno * uNoc * .9 + kol * uNoc * .05;' }, Ok_Pociag_Dach: { color: 0x8d9092, roughness: .6 }, Ok_Pociag_Czolo: { color: 0xc93a16, roughness: .35 }, Ok_Szyba: { color: 0x0c1012, ...SZKLO },
  Oznak_Biale: { color: 0xd9d8d2, roughness: .85, wzor: 'alb *= .72 + .34 * szum(w.xz * 6.);', polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }, Oznak_Wozek: { color: 0xd9d8d2, roughness: .85, wzor: 'alb *= .72 + .34 * szum(w.xz * 6.);', polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }, Oznak_Niebieskie: { color: 0x35557d, roughness: .85, wzor: 'alb *= .78 + .3 * szum(w.xz * 3.);', polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 },
  Krawez: { color: 0xa19e96, roughness: .92, wzor: 'alb *= .8 + .25 * szum(w.xz * 4.);' }, Zywoplot: { color: 0x2d4a1c, roughness: 1, wzor: 'float q = szum(w.xz * 7. + w.y * 5.) * szum(w.zx * 19. - w.y * 11.); alb *= .35 + 1.9 * q;' },
  Mur: { color: 0x9d9c97, roughness: .92, wzor: 'float s = abs(n.x) > abs(n.z) ? w.z : w.x; alb *= (.74 + .4 * beton(w, n)) * (1. - .4 * fuga(w.y / .5, .03)) * (.92 + .12 * hash(floor(vec2(s / 2.4, w.y / .5))));' },
  Blacha_Perf: { color: 0x9da1a4, roughness: .5, metalness: .35, side: THREE.DoubleSide, wzor: 'float s = dot(w.xz, normalize(vec2(-n.z, n.x))); vec2 q = vec2(s, w.y) / .09; q.x += .5 * mod(floor(q.y), 2.); float o = length(fract(q) - .5), k = clamp(1. - 2. * max(fwidth(q.x), fwidth(q.y)), 0., 1.); alb *= mix(.74, .4 + .6 * smoothstep(.26, .32, o), k); alb *= 1. - .45 * max(fuga(s / 1.5, .008), fuga((w.y - 4.6) / 1.65, .01));' },
  Wn_Swiatlo: { color: 0xffffff, po: 'e += vec3(1., .96, .88) * 2.2;' },
  Szklo_Okno: { color: 0x1c2830, metalness: 0, roughness: 0.06, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.1 },
  Flaga: { color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide, wzor: 'float kf = fwidth(uvM.y) * .7; alb = mix(vec3(.9), vec3(.66, .015, .035), smoothstep(.34 - kf, .34 + kf, uvM.y) * (1. - smoothstep(.67 - kf, .67 + kf, uvM.y)));' }
};
function MEM() {   // prześwit słońca, poświata wnętrza nocą, pokaz świateł
  return /* glsl */`float spod = gl_FrontFacing ? 0. : 1.; float up = max(uSun.y, 0.) * .75 + .15;
    e += alb * uSunColor * up * mix(0., .30, spod) * vec3(1.06, 1., .88) * (1. - uNoc);
    e += alb * uNoc * mix(vec3(.052, .049, .040), vec3(.20, .20, .195), gl_FrontFacing == (n.y > 0.) ? 0. : 1.) * (.8 + .4 * smoothstep(1., 9., uvM.y));
    e += vec3(1., .06, .10) * uPokaz * fala(w) * mix(1.1, .7, spod);`;
}
/** blask rac na otoczeniu: sześć zbiorczych świateł (src/oprawa.ts), natężenie w składowej w */
export const RACE = /* glsl */`uniform vec4 uRace[6]; uniform vec3 uRaceKol; uniform float uRaceI;
  vec3 race(vec3 w, vec3 n) { if (uRaceI < .5) return vec3(0.); float s = 0.; for (int i = 0; i < 6; i++) { vec3 l = uRace[i].xyz - w; float r2 = dot(l, l); s += uRace[i].w * (max(dot(n, l) / sqrt(r2 + .01), 0.) * .8 + .2) / (r2 + 9.); } return uRaceKol * s * 4.2; }`;
const WSPOLNE = /* glsl */`
  varying vec3 vSwiat; varying vec3 vNorm; varying vec2 vUvM; varying float vAo;
  uniform vec3 uSun, uSunColor; uniform float uNoc, uCzas, uPokaz, uBudowa; uniform sampler2D tBeton;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float szum(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
  float fuga(float x, float s) { float a = abs(fract(x) - .5), f = fwidth(x) * .75; return smoothstep(.5 - s - f, .5 - s + f, a) * clamp(1. - fwidth(x) * 1.4, 0., 1.); }
  float beton(vec3 w, vec3 n) { vec2 p = abs(n.y) > .5 ? w.xz : (abs(n.x) > abs(n.z) ? w.zy : w.xy); float d = dot(texture2D(tBeton, p / 2.4).rgb, vec3(.333)); return mix(d * 1.35, .62, .25) + .22 * (szum(p * .35) - .5) - (abs(n.y) < .5 ? .10 * szum(vec2(p.x * 3., p.y * .25)) : 0.); }
  // światło odbite w niecce stadionu nie dochodzi nocą na dach ani na okolicę (zdjęcie z drona: dach z góry prawie czarny)
  float odNiecki(vec3 w) { vec2 q = abs(w.xz) - vec2(32., 52.2); return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - 10.; }
  float niecka(vec3 w, vec3 n) { float d = odNiecki(w); return mix(1., .05, max(smoothstep(31., 52., d), smoothstep(4., 5.5, w.y - min(1.35 + .39 * max(d, 0.) + .218 * max(d - 8.7, 0.), 12.5)) * smoothstep(-.05, .3, n.y))); }
  // cień obu hal na otoczeniu bez mapy cieni: bęben z czaszą Atlas Areny i prostopadłościan Sport Areny; 1 = słońce
  float cienHal(vec3 w) { vec3 S = uSun; if (S.y < .02) return 1.; vec2 q = w.xz - vec2(-193.5, 95.); float A = dot(S.xz, S.xz), B = dot(q, S.xz), C = dot(q, q) - 5329., D = B * B - A * C;
    if (D > 0.) { float r = sqrt(D), t0 = max((-B - r) / A, 0.), t1 = (-B + r) / A, y0 = w.y + S.y * t0, y1 = w.y + S.y * t1; if (t1 > 0. && y1 > 11.6 && y0 < 14.4) return 0.; float k = 19. / 5329., b = S.y + 2. * k * B, c = w.y - 33.3 + k * dot(q, q), E = b * b - 4. * k * A * c; if (E > 0. && w.y < 14.) { float t = (-b + sqrt(E)) / (2. * k * A), y = w.y + S.y * t; if (t > 0. && y > 14.4 && t < t1 + 1. && t > t0) return 0.; } }
    vec3 i = 1. / (S + vec3(1e-5)), a = (vec3(-163.2, 0., -109.) - w) * i, b = (vec3(-92.2, 19., -26.9) - w) * i, lo = min(a, b), hi = max(a, b); return min(hi.x, min(hi.y, hi.z)) > max(max(lo.x, max(lo.y, lo.z)), .05) ? 0. : 1.; }
  float fala(vec3 w) { float a = atan(w.z, w.x); return pow(.5 + .5 * sin(a * 3. - uCzas * 3.2 + length(w.xz) * .05), 3.) + .35 * step(.82, hash(vec2(floor(a * 7.32), floor(uCzas * 5.)))); }`;

/** boisko treningowe (tools/trening.py): układ u w poprzek, v wzdłuż; ogrodzenie jako cztery półpłaszczyzny; te same stałe w obu plikach */
export const TRENING = /* glsl */`
  const vec3 TR_PLOT[4] = vec3[4](vec3(-0.01351, -0.99991, 55.103), vec3(-0.99955, 0.02999, 35.946), vec3(-0.00000, 1.00000, 55.400), vec3(0.99996, -0.00901, 36.899)); const vec2 TR_MASZT[4] = vec2[4](vec2(-35.6, 33.3), vec2(-37.6, -32.3), vec2(37.9, 33.4), vec2(37.3, -31.5));
  vec2 trUV(vec3 w) { vec2 q = vec2(w.x + 215.78, -w.z - 73.87); return vec2(dot(q, vec2(.9523, -.3051)), dot(q, vec2(.3051, .9523))); }
  float trWew(vec2 p) { float d = -1e4; for (int i = 0; i < 4; i++) d = max(d, dot(TR_PLOT[i].xy, p) - TR_PLOT[i].z); return d; }`;
/** cień band na murawie: promień do słońca wychodzi z wypukłego obrysu na wysokości h (bandy .35-2.6 m) */
const TRENING_CIEN = /* glsl */`
  float cienBand(vec3 w) { vec2 p = trUV(w), s = vec2(uSun.x * .9523 + uSun.z * .3051, uSun.x * .3051 - uSun.z * .9523); float t = 1e4; for (int i = 0; i < 4; i++) { float k = dot(TR_PLOT[i].xy, s); if (k > 1e-4) t = min(t, (TR_PLOT[i].z - dot(TR_PLOT[i].xy, p)) / k); }
    float h = w.y + uSun.y * t, f = .04 + .006 * t; return 1. - smoothstep(.35 - f, .35 + f, h) * (1. - smoothstep(2.6 - f, 2.6 + f, h)); }
  vec3 trLampy(vec3 w, vec3 n) { vec2 p = trUV(w); vec3 m = vec3(dot(n.xz, vec2(.9523, .3051)), n.y, dot(n.xz, vec2(.3051, -.9523))), s = vec3(0.); for (int i = 0; i < 4; i++) { vec3 l = vec3(TR_MASZT[i].x - p.x, 15.6 - w.y, TR_MASZT[i].y - p.y); float r = length(l); s += (max(dot(m, l) / r, 0.) + .06) / (1. + r * r * .0011); } return vec3(.93, .97, 1.) * s; }`;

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
/** flaga na wietrze: fale biegną od masztu, amplituda rośnie ku wolnej krawędzi, płat skraca się i lekko opada; normalna z pochodnych. Przesunięcia w metrach,
 *  przeliczone na układ siatki (GLB jest skwantowany). Płat leży w płaszczyźnie x-y, normalna wzdłuż z. */
const FALA = /* glsl */`
  float fs = uv1x.x, fv = uv1x.y, fp = floor((modelMatrix * vec4(position, 1.)).x / 4.8 + 2.) * 1.7, ft = uCzas * 5.2 + fp, fg = .75 + .25 * sin(uCzas * .7 + fp);
  float f1 = fs * 8.5 - ft + fv * 1.3, f2 = fs * 15. - ft * 1.7 - fv * 2.1, fa = .2 * fg * pow(fs, .8), fb = .045 * fs, fk = .22 * sin(uCzas * .45 + fp) * fs;
  vec3 falaW = vec3(-.13 * fs * fs, -.16 * fs * fs * (1.15 - fg) - .02 * fs * sin(f1), fa * sin(f1) + fb * sin(f2) + fk);
  float fdx = (fa * 8.5 * cos(f1) + fb * 15. * cos(f2) + .2 * fg * .8 * pow(max(fs, .02), -.2) * sin(f1) + fk / max(fs, .02)) / 1.62, fdy = (fa * 1.3 * cos(f1) - fb * 2.1 * cos(f2)) / 2.6;
  mat3 fm = mat3(modelMatrix); vec3 falaD = vec3(falaW.x / length(fm[0]), falaW.y / length(fm[1]), falaW.z / length(fm[2])); objectNormal = normalize(vec3(-fdx, -fdy, 1.)) * (objectNormal.z < 0. ? -1. : 1.);`;
/** sodowe światło latarni z mapy: na gruncie pełne, wyżej słabnie; n w stronę widza */
export const ULICA = /* glsl */`
  uniform sampler2D tSwiatla; uniform vec4 uTeren;
  vec3 sodowo(vec3 a) { return mix(a, vec3(dot(a, vec3(.45, .45, .1))), .55); }   // w świetle sodowym barwy prawie znikają
  vec3 ulica(vec3 w, vec3 n) { vec3 luna = vec3(.030, .024, .018) * (.6 + .4 * n.y); vec2 u = (vec2(w.x, -w.z) - uTeren.xy) / uTeren.zw; if (uNoc < .5) return vec3(0.); if (any(lessThan(u, vec2(0.))) || any(greaterThan(u, vec2(1.)))) return luna; vec2 s = texture2D(tSwiatla, u).rg; return luna + (vec3(1., .53, .19) * s.x * s.x * 3.8 + vec3(.92, .95, 1.) * s.y * s.y * 2.3) * (.55 + .45 * n.y) * exp(-max(w.y - 2.5, 0.) * .16); }`;
/** lampy three.js z pominięciem jupiterów poza stadionem: cztery odczyty map cieni na piksel, a światło tam nie dochodzi */
const SWIATLA = THREE.ShaderChunk.lights_fragment_begin.replace(/#pragma unroll_loop_start(\s*for \( int i = 0; i < NUM_SPOT_LIGHTS;[\s\S]*?)#pragma unroll_loop_end/, 'if (odNiecki(vSwiat) < 60.) {\n#pragma unroll_loop_start$1#pragma unroll_loop_end\n}');
export function latka(m: THREE.MeshStandardMaterial, o: { wzor?: string; po?: string; budowa?: boolean; aoWierzch?: boolean; wnetrze?: boolean; cien?: boolean; lampy?: boolean; trening?: boolean; fala?: boolean; ulica?: boolean; klucz: string }) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    const inst = '\n#ifdef USE_INSTANCING\n wp = instanceMatrix * wp;\n #endif\n';
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vSwiat; varying vec3 vNorm; varying vec2 vUvM; varying float vAo; ${o.aoWierzch ? 'attribute vec2 uv1x;' : ''}${o.fala ? 'uniform float uCzas;' : ''}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${o.fala ? FALA : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.fala ? 'transformed += falaD;' : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 wp = vec4(transformed, 1.); ${inst} vSwiat = (modelMatrix * wp).xyz; vNorm = normalize(mat3(modelMatrix) * objectNormal); vUvM = ${o.aoWierzch ? 'uv1x' : 'vec2(0.)'};
      #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
        vAo = color.r;
      #else
        vAo = 1.;
      #endif
      }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${WSPOLNE}${o.lampy ? LAMPY + RACE : ''}${o.ulica ? ULICA : ''}${o.trening ? TRENING + TRENING_CIEN : ''}`)
      .replace('#include <color_fragment>', `
        ${o.budowa ? 'if (vSwiat.y > uBudowa + 1.2 * szum(vSwiat.xz * .6)) discard;' : ''}
        { vec3 alb = diffuseColor.rgb; vec3 w = vSwiat; vec3 n = normalize(vNorm); vec2 uvM = vUvM; ${o.wzor ?? ''} diffuseColor.rgb = alb; }`)
      .replace('#include <emissivemap_fragment>', `
        { vec3 e = vec3(0.); vec3 alb = diffuseColor.rgb; vec3 w = vSwiat; vec3 n = normalize(vNorm); vec2 uvM = vUvM; ${o.po ?? ''}
          ${o.lampy ? 'if (uNoc > 0.) e += alb * lampy(w, gl_FrontFacing ? n : -n) * niecka(w, gl_FrontFacing ? n : -n) * uNoc * clamp(.35 + vAo * 1.6, 0., 1.);' : ''}
          ${o.lampy ? 'if (uRaceI > .5 && w.z > 0.) e += alb * race(w, gl_FrontFacing ? n : -n) * max(niecka(w, gl_FrontFacing ? n : -n), .1) * clamp(.35 + vAo, 0., 1.);' : ''}
          ${o.ulica ? 'e += sodowo(alb) * ulica(w, gl_FrontFacing ? n : -n) * clamp(.3 + vAo, 0., 1.);' : ''}
          ${o.trening ? 'if (uNoc > 0.) e += alb * trLampy(w, gl_FrontFacing ? n : -n) * uNoc * clamp(.35 + vAo, 0., 1.) * 1.0;' : ''}
          ${o.budowa ? 'e += vec3(1., .10, .08) * 3. * smoothstep(1.1, 0., abs(uBudowa - w.y)) * step(uBudowa, 40.);' : ''} totalEmissiveRadiance += e; }`)
      .replace('#include <lights_fragment_begin>', SWIATLA).replace('#include <aomap_fragment>', `{ float nk = mix(1., niecka(vSwiat, normalize(vNorm) * (gl_FrontFacing ? 1. : -1.)), uNoc); reflectedLight.indirectDiffuse *= vAo * nk; nk *= mix(1., nk * smoothstep(60., 46., odNiecki(vSwiat)), uNoc); reflectedLight.directDiffuse *= nk; reflectedLight.directSpecular *= nk; reflectedLight.indirectSpecular *= mix(1., nk, .6); } reflectedLight.indirectSpecular *= mix(vAo * vAo, vAo, .3);${o.cien ? ' { float ch = mix(cienHal(vSwiat)' + (o.trening ? ' * (vNorm.y > .9 && vSwiat.y < .3 ? cienBand(vSwiat) : 1.)' : '') + ', 1., uNoc); reflectedLight.directDiffuse *= ch; reflectedLight.directSpecular *= ch; }' : ''}${o.wnetrze ? ' reflectedLight.directDiffuse *= 0.; reflectedLight.directSpecular *= 0.;' : ''}`);
  };
  // klucz z treści dopisków, nie z nazwy materiału: materiały o tym samym kodzie dzielą jeden program (`klucz` rozróżnia te, którym ktoś dokleja kod po latka())
  const klucz = 'sk-' + JSON.stringify(o); m.customProgramCacheKey = () => klucz;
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
/** linie boiska treningowego: pole 65,7 x 105 m, przerywane linie boisk pomocniczych (układ z ortofotomapy) */
const LINIE_TRENING = /* glsl */`
  float linieTr(vec2 p) { vec2 a = abs(p); float f = max(length(fwidth(p)) * .5, .004), l = 0., W = 32.85;
    l = max(l, kr(a.x - W, f) * seg(a.y, 0., 52.56)); l = max(l, kr(a.y - 52.5, f) * seg(a.x, 0., W + .06)); l = max(l, kr(p.y, f) * seg(a.x, 0., W)); l = max(l, kr(length(p) - 9.15, f)); l = max(l, 1. - smoothstep(.1, .1 + f, length(p)));
    l = max(l, kr(a.x - 20.16, f) * seg(a.y, 36., 52.5)); l = max(l, kr(a.y - 36., f) * seg(a.x, 0., 20.22)); l = max(l, kr(a.x - 9.16, f) * seg(a.y, 47., 52.5)); l = max(l, kr(a.y - 47., f) * seg(a.x, 0., 9.22));
    vec2 q = a - vec2(0., 41.5); l = max(l, 1. - smoothstep(.1, .1 + f, length(q))); l = max(l, kr(length(q) - 9.15, f) * step(a.y, 36.)); l = max(l, kr(length(a - vec2(W, 52.5)) - 1., f) * step(a.x, W) * step(a.y, 52.5));
    vec2 k = abs(fract(p / 3.) - .5) * 3.; vec2 g = smoothstep(.55 + f, .55 - f, k) * .9;                      // kreska 1,1 m co 3 m
    l = max(l, max(kr(a.y - 18., f) * step(a.x, W), kr(a.y - 36., f) * seg(a.x, 20.22, W)) * g.x); l = max(l, max(kr(a.x - 20.16, f), kr(a.x - 9.16, f)) * step(a.y, 36.) * g.y); return l; }`;
function murawaTreningowa() {
  const m = new THREE.MeshStandardMaterial({ roughness: .92 });
  latka(m, { klucz: 'murawaTr', cien: true, trening: true, wzor: /* glsl */`
    vec2 p = trUV(w); float d1 = dot(texture2D(tTrawa, p / 2.3).rgb, vec3(.3, .59, .11)), d2 = dot(texture2D(tTrawa, mat2(.8, -.6, .6, .8) * p / 8.7).rgb, vec3(.3, .59, .11));
    float lum = pow(clamp(mix(d1, d2, .45) / .075, .35, 2.1), .85), brzeg = smoothstep(-1.1, -.1, trWew(p) + .7 * szum(p * 1.3));
    vec3 g = mix(vec3(.058, .128, .020), vec3(.092, .152, .026), szum(p / 7.)); g *= .86 + .28 * szum(p / 19. + 4.);
    g *= 1. + .07 * (smoothstep(-.05, .05, sin((p.y + 52.5) / 105. * 3.14159 * 20.)) * 2. - 1.) * step(max(abs(p.x) - 32.85, abs(p.y) - 52.5), 0.);      // 20 pasów koszenia w poprzek, słabo widoczne
    g = mix(g, vec3(.11, .115, .045), .45 * smoothstep(3.2, .6, length((abs(p) - vec2(0., 51.)) * vec2(.8, 1.))) * szum(p * 1.7));                     // wydeptane przed bramkami
    g *= mix(vec3(1.10, 1.17, .86), vec3(1.1, 1.17, .84), uNoc); alb = g * lum; alb = mix(alb, vec3(.045, .075, .022) * (.5 + szum(p * 9.)), brzeg * .8); alb = mix(alb, vec3(.70), linieTr(p) * .82);` });
  const o = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { o.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('varying vec3 vSwiat;', 'uniform sampler2D tTrawa; varying vec3 vSwiat;').replace('void main() {', `${LINIE}${LINIE_TRENING}\nvoid main() {`); };
  return m;
}
/** bandy boiska treningowego: szara siatka reklamowa w panelach 13,85 m, na początku każdego herb i napis (6 m), oczka co 0,5 m */
function bandaTr() {
  const m = new THREE.MeshStandardMaterial({ color: 0xc6c9cc, roughness: .75 }), znak = { value: bandaTreningowa() };
  latka(m, { klucz: 'bandaTr', cien: true, trening: true, aoWierzch: true, wzor: /* glsl */`
    float s = mod(uvM.x, 13.85), y = 1. - uvM.y, fs = fwidth(uvM.x); vec2 dx = dFdx(uvM), dy = dFdy(uvM), sk = vec2(1. / 6.2, 1. / 1.55), z = vec2(s - .45, 1.80 - y) / vec2(6.2, 1.55);
    alb *= .95 + .06 * szum(vec2(uvM.x * .55 + y * .3, y * .25)) + .04 * szum(vec2(uvM.x * 1.9 + y * .8, y * .3)); alb *= 1. - .16 * smoothstep(.35, 0., y) * szum(vec2(uvM.x * 3., y * 5.));
    if (z.x > 0. && z.x < 1. && z.y > 0. && z.y < 1.) { float k = textureGrad(tZnak, z, dx * sk, dy * sk).a; alb = mix(alb, vec3(.60, .055, .045) * (.94 + .1 * szum(uvM * 3.)), k * .94); }
    float bl = clamp(1. - fs * 25., 0., 1.); vec2 o = vec2(abs(fract(uvM.x / .5) - .5) * .5, min(y, 2.25 - y) - .035); alb *= 1. - .75 * bl * (1. - smoothstep(.010, .016, length(o))); alb *= 1. - .10 * bl * (1. - smoothstep(.06, .07, min(y, 2.25 - y)));
    alb *= 1. - .55 * (1. - smoothstep(.012, .012 + fs, min(s, 13.85 - s))) * clamp(.03 / max(fs, .001), .15, 1.);` });
  const o = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { o.call(m, s, r); s.uniforms.tZnak = znak; s.fragmentShader = s.fragmentShader.replace('varying vec3 vSwiat;', 'uniform sampler2D tZnak; varying vec3 vSwiat;'); };
  return m;
}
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
    g *= mix(vec3(1.36, 1.17, 1.35), vec3(2.20, 1.74, 1.95), uNoc);     // soczysta zieleń; nocą jaskrawsza, jak pod jupiterami; proporcje barw zmierzone na zdjęciach z trybun (R/G 0,8, B/G 0,5)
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
const NIE_RZUCA = /Kolizja|Tr_|At_(?!Beton|Okap|Dach|Nieb)|Ha_(?!Czerwien|Dach|Tuja)|Ks_(?!Panel|Czerwien|Kontener|Biala)|Pl_Szyld|Oznak|Krawez|Kratka|Trawa_Szt|Ogrodzenie|Tablice|Wn_|Szklo|Siatka|Pilkochwyt|Herb|Napis|Tablica_|Telebim|Banda|Murawa|Zolty|Flaga|Lampa|Barierka_|Furtka_/;
/** przęsła ogrodzenia (tools/plot.py): UV w metrach (glTF odwraca v), pręty co 12,5 cm i dwie poprzeczki; z daleka średnie krycie zamiast mory */
function pretyPlotu(kolor = 'vec3(.46, .485, .50)', noc = .22, poprzeczki = 1, h = .13) {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, uniforms: { uSun: U.uSun, uSunColor: U.uSunColor, uNoc: U.uNoc },
    vertexShader: 'varying vec2 q; varying vec3 w; void main(){ q = vec2(uv.x, 1. - uv.y); vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `varying vec2 q; varying vec3 w; uniform vec3 uSun, uSunColor; uniform float uNoc; void main(){
      float u = q.x / .125, f = fwidth(u), t = fract(u) - .5, h = ${h.toFixed(3)}, pret = smoothstep(h + f * .5, h - f * .5, abs(t)); pret = mix(pret, h * 2., smoothstep(.45, 1.1, f));
      float fv = fwidth(q.y), pp = max(smoothstep(.022 + fv, .022, abs(q.y - .1)), smoothstep(.022 + fv, .022, abs(q.y - 2.0))) * mix(1., .75, smoothstep(.02, .09, fv)) * ${poprzeczki.toFixed(1)};
      vec3 n = normalize(cross(dFdx(w), dFdy(w))); vec3 s = normalize(cross(vec3(0., 1., 0.), n)); float bok = clamp(t / h, -1., 1.) * smoothstep(1., .3, f) * (1. - pp); vec3 nn = normalize(n * sqrt(1. - bok * bok * .8) + s * bok * .9);
      vec3 c = ${kolor} * (vec3(.52, .56, .62) + uSunColor * .16 * max(dot(nn, uSun), 0.)) * mix(1., ${noc.toFixed(2)}, uNoc) * (.75 + .25 * smoothstep(0., .5, w.y)); gl_FragColor = vec4(c, max(pret, pp)); }` });
  // cień: rzadsze pasy o tym samym kryciu, bo pręt jest cieńszy od piksela mapy cieni; three.js przepisuje map i alphaTest do materiału głębi
  const d = new Uint8Array(4 * 16).map((_, i) => i % 4 < 3 || i < 4 * 5 ? 255 : 0), x = new THREE.DataTexture(d, 16, 1); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.repeat.set(3, 1); x.needsUpdate = true;
  return Object.assign(m, { map: x, alphaTest: .5 });
}
export async function wczytajStadion(opisy: Opisy, onProgress: (f: number) => void) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), tl = new THREE.TextureLoader();
  const t = async (u: string, srgb = true) => { const x = await tl.loadAsync(u); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 8; if (srgb) x.colorSpace = THREE.SRGBColorSpace; return x; };
  const [gltf, okolica, b, g] = await Promise.all([loader.loadAsync('assets/stadion.glb', (e) => onProgress(e.total ? e.loaded / e.total : 0.5)), loader.loadAsync('assets/okolica.glb'), t('assets/tex/beton.webp'), t('assets/tex/trawa.webp')]);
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
    else if (nazwa === 'Tr_Murawa') m = murawaTreningowa(); else if (nazwa === 'Tr_Banda') m = bandaTr();
    else if (nazwa === 'Tr_Plot') m = siatka(0.06, 0x1f4a38, 0.05, true); else if (nazwa === 'Tr_Siatka') m = siatka(0.12, 0x24463a, 0.018, false);
    else if (nazwa === 'Tr_Siatka_Bramki') m = siatka(0.12, 0xf0f0f0, 0.05, false); else if (nazwa === 'Tr_Siatka_Mala') m = siatka(0.1, 0x1b4fb0, 0.06, false);
    else if (nazwa === 'Siatka') m = siatka(0.16, 0x7d8285, 0.045, true);
    else if (nazwa === 'Siatka_Drobna') m = siatka(0.06, 0x7d8387, 0.06, false);
    else if (nazwa === 'Pl_Prety') m = pretyPlotu(); else if (nazwa === 'Barierka_Prety') m = pretyPlotu('vec3(.62, .65, .66)', .8, 0, .06); else if (nazwa === 'Furtka_Prety') m = pretyPlotu('vec3(.80, .52, .05)', .8, 0, .1);
    else if (nazwa === 'Ok_Balustrada') m = pretyPlotu('vec3(.27, .29, .30)', .35, 0, .10);
    else if (nazwa === 'Ok_Szyld') m = latka(new THREE.MeshStandardMaterial({ map: szyldyDworca(), roughness: .5, transparent: true, alphaTest: .3, side: THREE.DoubleSide }), { klucz: nazwa, budowa, po: 'e += alb * uNoc * 1.2;' });
    else if (nazwa === 'Pl_Szyld') m = latka(new THREE.MeshStandardMaterial({ map: szyldyBram(), roughness: .5 }), { klucz: nazwa, budowa, po: 'e += alb * uNoc * .3;' });
    else if (nazwa === 'At_Szyld' || nazwa === 'At_Numery' || nazwa === 'Ks_Szyld') m = latka(new THREE.MeshStandardMaterial({ map: nazwa === 'At_Szyld' ? szyldAtlas() : nazwa === 'At_Numery' ? numeryWejsc() : szyldyKas(), roughness: .5 }), { klucz: nazwa, budowa, cien: nazwa !== 'Ks_Szyld', po: `e += alb * uNoc * ${nazwa === 'At_Szyld' ? '1.1' : '.35'};` });
    else if (nazwa === 'Ogrodzenie') m = siatka(0.115, 0x6d7276, 0.11, false, true);
    else if (nazwa === 'Tablice') m = wewn(tablice(opisy.tablice, opisy.siatka), .45); else if (nazwa === 'Wn_TV') m = wewn(telebim()); else if (nazwa === 'Wn_Szyld') m = wewn(szyld(), .95); else if (nazwa === 'Wn_Historia' || nazwa === 'Wn_Baner') m = wewn(nazwa === 'Wn_Baner' ? baner() : historia());
    else if (nazwa === 'Flaga_Herb') m = latka(new THREE.MeshStandardMaterial({ map: flagaHerb(), roughness: .9, side: THREE.DoubleSide }), { klucz: nazwa, budowa, aoWierzch: true, fala: true, lampy: true });
    else if (nazwa === 'Wn_Herb') m = latka(new THREE.MeshStandardMaterial({ color: 0xd5152c, roughness: .6, polygonOffset: true, polygonOffsetFactor: -2 }), { klucz: nazwa, budowa, po: 'e += alb * .85;' });
    else if (nazwa === 'Siatka_Bramki') m = siatka(0.12, 0xf0f0f0, 0.06, false);
    else if (nazwa === 'Pilkochwyt') m = siatka(0.14, 0x2c7a46, 0.022, false);
    else if (nazwa === 'Herb' || nazwa === 'Herb_Maly') m = latka(new THREE.MeshStandardMaterial({ color: 0xd5152c, roughness: .6 }), { klucz: nazwa, budowa, po: 'e += alb * uNoc * 1.1;' }); else if (nazwa === 'Napis_Stadion') m = znak(napisStadion(), 1.6);
    else if (nazwa === 'Napis_Rzedy') m = latka(new THREE.MeshStandardMaterial({ map: numeryRzedow(opisy.rzedy, opisy.siatkaRzedow), roughness: .9, transparent: true, alphaTest: .05, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), { klucz: nazwa, budowa, lampy: true });
    else if (nazwa === 'Napis_Lodz') m = latka(new THREE.MeshStandardMaterial({ roughness: 0.6, transparent: true, opacity: .9, alphaTest: 0.02 }), { klucz: nazwa, budowa, wzor: LODZ, po: 'e += alb * diffuseColor.a * uNoc * .5;' });
    else if (nazwa === 'Tablica_2015' || nazwa === 'Tablica_1988') m = latka(new THREE.MeshStandardMaterial({ map: nazwa === 'Tablica_2015' ? tablica2015() : tablica1988(), roughness: .35 }), { klucz: 'pamiatkowa', budowa, po: 'e += alb * uNoc * .6;' });
    else if (nazwa === 'Herb_Tlo') m = latka(new THREE.MeshStandardMaterial({ color: 0xf0f1ef, roughness: 0.5 }), { klucz: nazwa, budowa, po: 'e += vec3(.95, .97, 1.) * uNoc * .75;' });
    else if (nazwa === 'Banda' || nazwa === 'Telebim') {
      const x = nazwa === 'Banda' ? bandy() : telebim(); if (nazwa === 'Banda') { x.repeat.set(1 / 33, 1 / 0.95); pasy.push(x); }
      m = new THREE.MeshBasicMaterial({ map: x, color: new THREE.Color(0.75, 0.75, 0.75) });
    } else { const { wzor, po, ...p } = MATY[nazwa] ?? { color: 0xff00ff }; if (!MATY[nazwa] && !nazwa.startsWith('Kolizja')) console.warn('brak materiału', nazwa); m = latka(new THREE.MeshStandardMaterial(p), { wzor, po, budowa, wnetrze: nazwa.startsWith('Wn_'), cien: /^(At_(?!Dach|Swietlik|Obrobka)|Tr_)/.test(nazwa), trening: /^Tr_/.test(nazwa), lampy: !/^(Wn_|Ok_|At_|Ha_|Ks_|Tr_|Pl_|Szklo|Fasada|Lampa|Reflektor|Flaga)/.test(nazwa), aoWierzch: UV_METRY.test(nazwa), fala: nazwa === 'Flaga', ulica: /^(Stal$|Ok_(?!Swietlowka|Okno|Witryna|Wiata_Spod|Blacha_Spod)|Oznak|Krawez|Zywoplot|Mur$|Pl_|Ks_|Ha_Czerwien|At_(Zaluzja|Okap|Beton))/.test(nazwa), klucz: '' }); }
    m.name = nazwa; cache.set(k, m); return m;
  };
  gltf.scene.add(okolica.scene); gltf.scene.updateMatrixWorld(true); const siatki: THREE.Mesh[] = []; gltf.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) siatki.push(o as THREE.Mesh); });
  for (const o of siatki) {
    const nazwa = (o.material as THREE.Material).name, N = (o.name || o.parent!.name).startsWith('N_'), stale = /Murawa|Banda|Bramk|Pilkochwyt|Stal_Zielona/.test(nazwa);
    const s = new THREE.Mesh(o.geometry, mat(nazwa, N && !stale)); s.name = o.name; s.applyMatrix4(o.matrixWorld);
    if (nazwa.startsWith('Kolizja')) { s.updateMatrixWorld(); kolizje.push(s); continue; }
    if ((UV_METRY.test(nazwa) || nazwa === 'Tr_Banda') && o.geometry.attributes.uv) o.geometry.setAttribute('uv1x', o.geometry.attributes.uv);
    const c = o.geometry.attributes.color; if (c && (s.material as THREE.MeshStandardMaterial).isMeshStandardMaterial) (s.material as THREE.MeshStandardMaterial).vertexColors = true;
    // obłe płaszcze Atlas Areny z płaskich czworokątów: normalne z równania bryły, bez widocznych krawędzi
    if (/^At_(Dach|Okap|Zaluzja|Szklo)$/.test(nazwa)) { const p = o.geometry.attributes.position, nn = new Float32Array(p.count * 3), v = new THREE.Vector3(), k = nazwa === 'At_Dach'; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); v.set((v.x + 193.5) * (k ? .00725 : 1), k ? 1 : 0, (v.z - 95) * (k ? .00725 : 1)).normalize().toArray(nn, i * 3); } o.geometry.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); }
    s.castShadow = !NIE_RZUCA.test(nazwa) && !nazwa.startsWith('Ok_'); s.receiveShadow = !/Wn_|Tr_|Ogrodzenie|Siatka|Pilkochwyt|Telebim|Banda/.test(nazwa); s.renderOrder = /Tr_Plot|Tr_Pleksi|_Prety|Szklo_|Siatka|Ogrodzenie|Pilkochwyt|Napis|Tablice/.test(nazwa) ? 2 : 0;
    (N && !stale ? etapN : etapW).add(s);
    if (/^(Beton|Beton_.*|Posadzka|Panel|Panel_Jasny|Szklo|Fasada_Szklo|Elewacja|Sciana_Promenady|Szklo_Balustrada|Dach_Plaski|Ogrodzenie|Brama|Szklo_Okno|Mur|Zywoplot|Siatka_Drobna|Blacha_Perf|At_(Beton|Kostka|Zaluzja|Szklo)|Ha_(Czerwien|Szklo)|Ks_(Panel|Okno|Kontener|Biala)|Pl_Prety|Ok_(Tynk|Miedz|Mur|Asfalt|Peron|Beton|Witryna|Balustrada)|Wn_(Beton|Biala|Szara|Ciemna|Czarny|Czerwona|Posadzka|Drewno|Skora|Stol))$/.test(nazwa)) kolizje.push(s);
  }
  return { root, etapN, etapW, kolizje, tik(t: number, dt: number) { U.uCzas.value = t; for (const p of pasy) p.offset.x -= dt * 0.035; } };
}
