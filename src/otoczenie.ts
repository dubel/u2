import * as THREE from 'three';
import { TELEFON, wczytaj } from './tekstury';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { latka, TRENING, U } from './stadion';
import { wczytajAuta, type Os } from './auta';
import { wczytajMiasto } from './miasto';
interface Dane { budynki: { p: [number, number][]; h: number; z: number; o: number }[]; drzewa: [number, number, number, number, number, number?][]; lampy: [number, number, number][]; auta: [number, number, number][]; ruch: Os[] }

function wytlocz(p: [number, number][], y0: number, y1: number, dach: number[], sciany: number[]) {
  const n = p.length; for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; sciany.push(a[0], y0, -a[1], b[0], y0, -b[1], b[0], y1, -b[1], a[0], y0, -a[1], b[0], y1, -b[1], a[0], y1, -a[1]); }
  const v = p.map((q) => new THREE.Vector2(...q)); for (const t of THREE.ShapeUtils.triangulateShape(v, [])) for (const i of t) dach.push(p[i][0], y1, -p[i][1]);
}
const geo = (a: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); g.computeVertexNormals(); return g; };
/** rzeźba terenu z tools/teren.py: siatka co 5 m; trójkąty dzielone po przekątnej (i, j)–(i+1, j+1), tak samo jak w teren.z() */
class Teren {
  readonly x0: number; readonly y0: number; readonly k: number; readonly nx: number; readonly ny: number; readonly z: Int16Array;
  constructor(b: ArrayBuffer) { [this.x0, this.y0, this.k, this.nx, this.ny] = new Int16Array(b, 0, 5); this.z = new Int16Array(b, 12); }
  /** wysokość w punkcie sceny three.js (z rośnie na południe) */
  wys(x: number, zs: number) { let u = (x - this.x0) / this.k, v = (-zs - this.y0) / this.k; if (!(u >= 0 && v >= 0 && u < this.nx - 1 && v < this.ny - 1)) return 0; const i = Math.floor(u), j = Math.floor(v), q = j * this.nx + i; u -= i; v -= j;
    const a = this.z[q], b = this.z[q + 1], c = this.z[q + this.nx + 1], d = this.z[q + this.nx]; return (u >= v ? a + u * (b - a) + v * (c - b) : a + v * (d - a) + u * (c - d)) / 100; }
  /** siatka z otworem 2X x 2Y pod murawą (wielokrotności kroku) */
  siatka(X: number, Y: number) {
    const { x0, y0, k, nx, ny, z } = this, p = new Float32Array(nx * ny * 3), ix: number[] = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) p.set([x0 + i * k, z[j * nx + i] / 100, -(y0 + j * k)], (j * nx + i) * 3);
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const x = x0 + (i + .5) * k, y = y0 + (j + .5) * k, a = j * nx + i; if (Math.abs(x) < X && Math.abs(y) < Y) continue; ix.push(a, a + 1, a + nx + 1, a, a + nx + 1, a + nx); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
  }
}
const siatka = (g: THREE.BufferGeometry, m: THREE.Material, cien = true) => { const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.castShadow = cien; return o; };

export async function wczytajOtoczenie(maxAniso: number) {
  const t = (u: string) => wczytaj(u, 2048, true, maxAniso);
  const [maska, maskaD, tSwiatla] = await Promise.all([wczytaj('assets/nawierzchnie.webp', 2048, false, maxAniso), wczytaj('assets/nawierzchnie_daleko.webp', 1250, false, maxAniso), wczytaj('assets/swiatla.webp', 4096, false, 1)]); const teren = new Teren(await (await fetch('assets/teren.bin')).arrayBuffer()); U.tSwiatla.value = tSwiatla; U.uTeren.value.set(teren.x0, teren.y0, (teren.nx - 1) * teren.k, (teren.ny - 1) * teren.k);
  const [d, daleko, blisko, atlas] = await Promise.all([fetch('assets/otoczenie.json').then((r) => r.json() as Promise<Dane>), t('assets/grunt_daleko_maly.webp'), t('assets/grunt_blisko.webp'), t('assets/drzewa.webp')]);
  const G = new THREE.Group(), tDaleko = { value: daleko };
  // grunt: ortofotomapa (1,4 km; bliżej 240 m ostrzejsza), pod stadionem kostka, dalej kolor lasu/miasta
  const gm = latka(new THREE.MeshStandardMaterial({ roughness: .95 }), { klucz: 'grunt', lampy: true, ulica: true, cien: true, wzor: /* glsl */`
    // fosa Atlas Areny i zjazd do niej (geometria w tools/hale.py)
    { vec2 q = w.xz - vec2(-193.5, 95.); float r = length(q); vec2 z = vec2(w.x + 122., -w.z + 49.), u = vec2(.93335, .35898); float zu = dot(z, u), zn = abs(dot(z, vec2(-u.y, u.x))); if (r > 66.2 && r < 84. || r > 80. && zu > -8. && zu < 27.85 && zn < 4.) discard; }
    if (trWew(trUV(w)) < -.12) discard;                                                                              // murawa boiska treningowego (tools/trening.py)
    vec2 p = vec2(w.x, -w.z), a = abs(p); vec3 d = texture2D(tDaleko, clamp(p / 1400. + .5, 0., 1.)).rgb; float kr = smoothstep(590., 700., max(a.x, a.y)); d = mix(d, mix(mix(vec3(.050, .072, .030), vec3(.082, .100, .045), szum(p * .06)), mix(vec3(.20, .19, .18), vec3(.21, .13, .10), step(.6, hash(floor(p / 26.)))), step(.62, hash(floor(p / 26.) + 7.)) * smoothstep(.30, .52, szum(p * .0045 + 3.)) * smoothstep(24., 6., fwidth(p.x)) * .7), kr);
    vec3 b = texture2D(tBlisko, clamp(p / 240. + .5, 0., 1.)).rgb; alb = mix(b, d, smoothstep(108., 119., max(a.x, a.y))) * .72;
    alb.b = min(alb.b, .5 * (alb.r + alb.g) * 1.04); alb = mix(vec3(dot(alb, vec3(.33))), alb, .62);
    // nawierzchnie z maski (R kostka, G asfalt, B trawa); poza maską zostaje ortofotomapa
    vec2 ud = (p - uTeren.xy) / uTeren.zw; bool wT = all(greaterThan(ud, vec2(.001))) && all(lessThan(ud, vec2(.999))); vec3 mr = max(a.x, a.y) < 299. ? texture2D(tMaska, p / 600. + .5).rgb : wT ? texture2D(tMaskaD, ud).rgb : vec3(0.), mk = smoothstep(.3, .7, mr);
    // pary kanałów to osobne nawierzchnie: R+G droga rowerowa, R+B tłuczeń, G+B płyty betonowe (KIND w tools/ulice.py)
    vec3 pary = smoothstep(.55, .75, vec3(min(mr.r, mr.g), min(mr.r, mr.b), min(mr.g, mr.b))); float obrz = smoothstep(.30, .42, mr.b) * smoothstep(.30, .42, max(mr.r, mr.g)) * (1. - smoothstep(.55, .7, max(min(mr.r, mr.b), min(mr.g, mr.b)))) * smoothstep(.9, .3, fwidth(p.x) * 3.); float plamy = szum(p * .23), drob = szum(p * 3.);
    vec2 k = p / vec2(.2, .1); k.x += .5 * step(1., mod(k.y, 2.)); float kos = max(fuga(k.x, .05), fuga(k.y, .08)); vec3 pl = vec3(.255, .245, .228) * (.86 + .28 * plamy) * (.93 + .14 * hash(floor(k))) * (1. - .25 * kos) * (.9 + .2 * drob); pl *= 1. - .1 * smoothstep(.55, .9, szum(p * .07));
    { vec2 pd = vec2(dot(p - vec2(66., -232.), vec2(.956, -.293)), dot(p - vec2(66., -232.), vec2(.293, .956))); pl = mix(pl, pl * vec3(1.12, .66, .56), step(abs(pd.x), 26.) * step(abs(pd.y), 56.) * step(unii(p), 0.)); }
    vec3 asf = vec3(.128, .128, .13) * (.82 + .3 * szum(p * .4)) * (.8 + .4 * hash(mod(floor(p * 45.), 509.)) * clamp(1. - 70. * fwidth(p.x), 0., 1.) + .2 * clamp(70. * fwidth(p.x), 0., 1.)); asf *= 1. + .16 * smoothstep(.5, .75, szum(p * vec2(.9, .12)));
    vec3 tr = mix(vec3(.075, .115, .032), vec3(.15, .15, .06), szum(p * .35)) * (.6 + .8 * mix(szum(mod(p * 5., 509.)), .5, clamp(fwidth(p.x) * 7., 0., 1.))) * (.75 + .5 * mix(szum(mod(p * 21., 509.)), .5, clamp(fwidth(p.x) * 28., 0., 1.)));
    alb = mix(alb, pl, mk.r); alb = mix(alb, tr, mk.b); alb = mix(alb, asf, mk.g);
    { vec2 kp = p / .5; vec3 ply = vec3(.30, .29, .27) * (.85 + .22 * hash(floor(kp))) * (.8 + .35 * plamy) * (1. - .45 * max(fuga(kp.x + .5, .02), fuga(kp.y + .5, .02))) * (.9 + .2 * drob);
      vec3 row = vec3(.235, .118, .092) * (.86 + .28 * szum(p * .5)) * (.88 + .24 * hash(floor(p * 40.)) * clamp(1. - 30. * fwidth(p.x), 0., 1.)); float zi = hash(floor(p * 16.)); vec3 tl = mix(vec3(.155, .143, .13), vec3(.215, .20, .185), mix(zi, .5, clamp(fwidth(p.x) * 16., 0., 1.))) * (.72 + .5 * szum(p * .18)); tl = mix(tl, vec3(.15, .10, .07), .35 * szum(p * .06));
      alb = mix(alb, ply, pary.z); alb = mix(alb, tl, pary.y); alb = mix(alb, row, pary.x); alb = mix(alb, vec3(.34, .33, .31), obrz * .75); }`,
    po: 'e += sodowo(alb) * ulica(w, vec3(0., 1., 0.));' });
  const o0 = gm.onBeforeCompile; gm.onBeforeCompile = (s, r) => { o0.call(gm, s, r); s.uniforms.tDaleko = tDaleko; s.uniforms.tBlisko = { value: blisko }; s.uniforms.tMaska = { value: maska }; s.uniforms.tMaskaD = { value: maskaD }; s.fragmentShader = s.fragmentShader.replace('varying vec3 vSwiat;', `uniform sampler2D tDaleko, tBlisko, tMaska, tMaskaD; ${TRENING} float unii(vec2 p) { return dot(p - vec2(56., -200.), vec2(-.956, .293)); } varying vec3 vSwiat;`); };
  // otwór dokładnie pod murawą (88 x 128 m), osobno pas bliski i daleki: 2 cm różnicy pod płytą i trójkąty 8 km dawały z lotu pojedyncze klatki z kostką zamiast trawy
  const rama = (X: number, Y: number, x: number, y: number) => { const p = (a: number, b: number) => [[-a, -b], [a, -b], [a, b], [-a, b]].map((q) => new THREE.Vector2(...q)), s = new THREE.Shape(p(X, Y)); s.holes.push(new THREE.Path(p(x, y))); return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2); };
  const daleki = (() => { const { x0, y0, k, nx, ny } = teren, x1 = x0 + (nx - 1) * k, y1 = y0 + (ny - 1) * k, p = (a: number, b: number, c: number, d: number) => [[a, b], [c, b], [c, d], [a, d]].map((q) => new THREE.Vector2(...(q as [number, number]))), s = new THREE.Shape(p(-4000, -4000, 4000, 4000)); s.holes.push(new THREE.Path(p(x0 + 4, y0 + 4, x1 - 4, y1 - 4))); return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).translate(0, -.12, 0); })();   // zakład 4 m pod siatką terenu
  const grunt = siatka(mergeGeometries([rama(45, 65, 44, 64), teren.siatka(45, 65), daleki].map((g) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); return q; }))!, gm, false); grunt.position.y = -.02; grunt.renderOrder = 5; G.add(grunt);   // drogi shader: po bryłach, przed niebem
  // budynki
  const da: number[] = [], sc: number[] = []; const sh: number[] = []; for (const b of d.budynki) wytlocz(b.p, b.z, b.h, da, b.o ? sc : sh);
  G.add(siatka(geo(da), latka(new THREE.MeshStandardMaterial({ color: 0x6b6a68, roughness: .95 }), { klucz: 'dachy', ulica: true, wzor: 'alb *= .75 + .5 * szum(w.xz * .03);' }), false));
  G.add(siatka(geo(sc), latka(new THREE.MeshStandardMaterial({ color: 0xc9c2b4, roughness: .9 }), { klucz: 'bloki', ulica: true, wzor: /* glsl */`
    float s = dot(w.xz, normalize(vec2(-n.z, n.x))); vec2 q = vec2(s / 3.2, w.y / 2.95), c = fract(q); float ok = step(.24, c.x) * step(c.x, .76) * step(.3, c.y) * step(c.y, .8); float b = hash(floor(w.xz / 60.)); alb = mix(alb, mix(vec3(.55, .42, .33), vec3(.6, .62, .6), b), .5); ok *= 1. - smoothstep(.35, .9, max(fwidth(q.x), fwidth(q.y))); alb = mix(alb, vec3(.05, .065, .08), ok * .85);`,
    po: 'float s = dot(w.xz, normalize(vec2(-n.z, n.x))); vec2 q = vec2(s / 3.2, w.y / 2.95), c = fract(q); float h = hash(floor(q) + floor(w.xz / 40.)); e += vec3(1., .72, .4) * uNoc * step(.80, h) * step(.24, c.x) * step(c.x, .76) * step(.3, c.y) * step(c.y, .8) * .9;' }), false));
  G.add(siatka(geo(sh), latka(new THREE.MeshStandardMaterial({ color: 0x9d9c96, roughness: .85 }), { klucz: 'hale', ulica: true, wzor: 'float s = dot(w.xz, normalize(vec2(-n.z, n.x))), b = hash(floor(w.xz / 55.)); alb *= mix(vec3(.95, .93, .86), vec3(.72, .77, .82), b) * (.86 + .2 * szum(vec2(s * .4, w.y * .3))) * (1. - .18 * fuga(s / 1.1, .03));' }), false));
  // drzewa: sprite'y zwrócone do kamery, jedno rysowanie; latem korony, oświetlenie od słońca po wysokości i stronie
  const n = d.drzewa.length, pos = new Float32Array(n * 4), rod = new Float32Array(n * 3), g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
  const WYS = [18, 21, 22, 19]; d.drzewa.forEach(([x, y, s, r, z, l], i) => { pos.set([x, -y, s * WYS[r], z], i * 4); rod.set([r, ((i * 7919) % 101) / 101, l ?? 0], i * 3); }); g.setAttribute('aP', new THREE.InstancedBufferAttribute(pos, 4)); g.setAttribute('aR', new THREE.InstancedBufferAttribute(rod, 3)); g.instanceCount = n;
  const dm = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { tA: { value: null }, uAmb: { value: new THREE.Color() } }]), fog: true, alphaToCoverage: true,
    vertexShader: /* glsl */`attribute vec4 aP; attribute vec3 aR; varying vec2 vU; varying float vH, vR, vL; varying vec3 vN; uniform float uCzas;
      #include <fog_pars_vertex>
      void main(){ vec3 b = vec3(aP.x, aP.w, aP.y), oko = cameraPosition - b; vec3 f = normalize(vec3(oko.x, 0., oko.z) + 1e-4); vec3 r = vec3(f.z, 0., -f.x); float góra = 0.;
        float kat = clamp(oko.y / length(oko), 0., .95); vec3 up = normalize(mix(vec3(0., 1., 0.), vec3(-f.x, .35, -f.z), kat * kat * .8));
        float s = aP.z, m = aR.y > .5 ? 1. : -1.; vec3 p = b + r * position.x * m * s + up * (position.y - .5) * s + vec3(0., .5 * s, 0.); p.x += sin(uCzas * .9 + aP.x) * .12 * position.y;
        vU = vec2((uv.x + aR.x) / 4., uv.y); vH = position.y; vR = aR.y; vL = aR.z * exp(-pow(position.y * s / 9.5, 2.) * .55); vec2 c = uv * 2. - 1.; vN = normalize(r * c.x * m + vec3(0., 1., 0.) * (c.y * .8 + .35) + f * .6); vec4 mvPosition = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`.replace('float góra = 0.;', ''),
    fragmentShader: /* glsl */`uniform sampler2D tA; varying vec2 vU; varying float vH, vR, vL; varying vec3 vN; uniform vec3 uSun, uSunColor, uAmb; uniform float uNoc;
      #include <fog_pars_fragment>
      void main(){ vec4 t = texture2D(tA, vU); if (t.a < .35) discard; vec3 c = pow(t.rgb, vec3(.72)) * mix(vec3(.62, .82, .42), vec3(.85, .88, .5), vR) * .62;
        float l = max(dot(vN, uSun) * .75 + .25, 0.); float ao = .28 + .72 * smoothstep(.15, .85, vH); vec3 k = c * (uAmb * ao + uSunColor * l * ao * .34 * (1. - uNoc) + vec3(1., .50, .15) * uNoc * vL * (.45 + .55 * vN.y) * .9); gl_FragColor = vec4(k, smoothstep(.35, .6, t.a));
        #include <fog_fragment>
      }` });
  dm.uniforms.tA.value = atlas; for (const k of ['uSun', 'uSunColor', 'uNoc', 'uCzas'] as const) dm.uniforms[k] = U[k]; const drz = new THREE.Mesh(g, dm); drz.frustumCulled = false; G.add(drz);
  const auta = await wczytajAuta(d.auta, d.ruch, maxAniso); G.add(auta.grupa);
  const miasto = await wczytajMiasto(); G.add(miasto.grupa);
  // nocne światła ulic: poświaty na oprawach latarni
  const lp = d.lampy.flatMap(([x, y, z]) => [x, z, -y]);

  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!, gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); for (const [q, a] of [[0, 1], [.07, .62], [.16, .26], [.32, .09], [.6, .02]]) gr.addColorStop(q, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  const latarnie = new THREE.Points(lg, new THREE.PointsMaterial({ color: new THREE.Color(1.5, .78, .24), size: 5, map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); latarnie.visible = false; G.add(latarnie);
  /** pełna ortofotomapa (4096 px) po starcie: dekodowanie poza głównym wątkiem, potem podmiana wersji 1024 px */
  const doostrz = async (r: THREE.WebGLRenderer) => {
    if (TELEFON) { const x = await t('assets/grunt_daleko.webp'); r.initTexture(x); tDaleko.value = x; daleko.dispose(); return; }
    const b = await createImageBitmap(await (await fetch('assets/grunt_daleko.webp')).blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), x = new THREE.Texture(b); x.flipY = false; x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = maxAniso; x.needsUpdate = true;
    r.initTexture(x); tDaleko.value = x; daleko.dispose(); b.close();
  };
  return { grupa: G, teren, latarnie, doostrz, auta, px: miasto.px, ustaw(noc: boolean, amb: THREE.Color) { auta.ustaw(noc); miasto.ustaw(noc, amb); latarnie.visible = noc; dm.uniforms.uAmb.value.copy(amb); } };
}
