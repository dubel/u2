import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { latka, U } from './stadion';
interface Dane { budynki: { p: [number, number][]; h: number }[]; atlas: [number, number, number]; hala: [number, number][]; drzewa: [number, number, number, number][]; drogi: { p: [number, number][]; k: string }[]; auta: [number, number, number][] }

function wytlocz(p: [number, number][], y0: number, y1: number, dach: number[], sciany: number[]) {
  const n = p.length; for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; sciany.push(a[0], y0, -a[1], b[0], y0, -b[1], b[0], y1, -b[1], a[0], y0, -a[1], b[0], y1, -b[1], a[0], y1, -a[1]); }
  const v = p.map((q) => new THREE.Vector2(...q)); for (const t of THREE.ShapeUtils.triangulateShape(v, [])) for (const i of t) dach.push(p[i][0], y1, -p[i][1]);
}
const geo = (a: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); g.computeVertexNormals(); return g; };
const siatka = (g: THREE.BufferGeometry, m: THREE.Material, cien = true) => { const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.castShadow = cien; return o; };

export async function wczytajOtoczenie(maxAniso: number) {
  const tl = new THREE.TextureLoader(); const t = async (u: string) => { const x = await tl.loadAsync(u); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = maxAniso; return x; };
  const maska = await tl.loadAsync('assets/nawierzchnie.webp'); maska.anisotropy = maxAniso;
  const [d, daleko, blisko, atlas] = await Promise.all([fetch('assets/otoczenie.json').then((r) => r.json() as Promise<Dane>), t('assets/grunt_daleko_maly.webp'), t('assets/grunt_blisko.webp'), t('assets/drzewa.webp')]);
  const G = new THREE.Group(), tDaleko = { value: daleko };
  // grunt: ortofotomapa (1,4 km; bliżej 240 m ostrzejsza), pod stadionem kostka, dalej kolor lasu/miasta
  const gm = latka(new THREE.MeshStandardMaterial({ roughness: .95 }), { klucz: 'grunt', lampy: true, wzor: /* glsl */`
    vec2 p = vec2(w.x, -w.z), a = abs(p); vec3 d = texture2D(tDaleko, clamp(p / 1400. + .5, 0., 1.)).rgb; float kr = smoothstep(590., 700., max(a.x, a.y)); d = mix(d, vec3(.075, .082, .058) * (.8 + .4 * szum(p * .01)), kr);
    vec3 b = texture2D(tBlisko, clamp(p / 240. + .5, 0., 1.)).rgb; alb = mix(b, d, smoothstep(108., 119., max(a.x, a.y))) * .72;
    alb.b = min(alb.b, .5 * (alb.r + alb.g) * 1.04); alb = mix(vec3(dot(alb, vec3(.33))), alb, .62);
    // nawierzchnie z maski (R kostka, G asfalt, B trawa); poza maską zostaje ortofotomapa
    vec3 mk = max(a.x, a.y) < 299. ? smoothstep(.3, .7, texture2D(tMaska, p / 600. + .5).rgb) : vec3(0.); float plamy = szum(p * .23), drob = szum(p * 3.);
    vec2 k = p / vec2(.2, .1); k.x += .5 * step(1., mod(k.y, 2.)); float kos = max(fuga(k.x, .05), fuga(k.y, .08)); vec3 pl = vec3(.255, .245, .228) * (.86 + .28 * plamy) * (.93 + .14 * hash(floor(k))) * (1. - .25 * kos) * (.9 + .2 * drob); pl *= 1. - .1 * smoothstep(.55, .9, szum(p * .07));
    vec3 asf = vec3(.128, .128, .13) * (.82 + .3 * szum(p * .4)) * (.8 + .4 * hash(floor(p * 45.)) * clamp(1. - 30. * fwidth(p.x), 0., 1.) + .2 * clamp(30. * fwidth(p.x), 0., 1.)); asf *= 1. + .16 * smoothstep(.5, .75, szum(p * vec2(.9, .12)));
    vec3 tr = mix(vec3(.075, .115, .032), vec3(.15, .15, .06), szum(p * .35)) * (.6 + .8 * szum(p * 5.)) * (.75 + .5 * szum(p * 21.));
    alb = mix(alb, pl, mk.r); alb = mix(alb, tr, mk.b); alb = mix(alb, asf, mk.g);`,
    po: 'float sod = 0.; for (int i = 0; i < 17; i++) { vec2 v = w.xz - uLampy[i]; sod += 1. / (1. + dot(v, v) * .012 + pow(dot(v, v), 2.) * .00001); } e += alb * vec3(1., .52, .16) * uNoc * sod * 1.5;' });
  const o0 = gm.onBeforeCompile; gm.onBeforeCompile = (s, r) => { o0.call(gm, s, r); s.uniforms.tDaleko = tDaleko; s.uniforms.tBlisko = { value: blisko }; s.uniforms.tMaska = { value: maska }; s.fragmentShader = s.fragmentShader.replace('varying vec3 vSwiat;', 'uniform vec2 uLampy[17]; uniform sampler2D tDaleko, tBlisko, tMaska; varying vec3 vSwiat;'); };
  // otwór dokładnie pod murawą (88 x 128 m), osobno pas bliski i daleki: 2 cm różnicy pod płytą i trójkąty 8 km dawały z lotu pojedyncze klatki z kostką zamiast trawy
  const rama = (X: number, Y: number, x: number, y: number) => { const p = (a: number, b: number) => [[-a, -b], [a, -b], [a, b], [-a, b]].map((q) => new THREE.Vector2(...q)), s = new THREE.Shape(p(X, Y)); s.holes.push(new THREE.Path(p(x, y))); return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2); };
  const grunt = siatka(mergeGeometries([rama(300, 300, 44, 64), rama(4000, 4000, 300, 300)])!, gm, false); grunt.position.y = -.02; G.add(grunt);
  // budynki
  const da: number[] = [], sc: number[] = []; for (const b of d.budynki) wytlocz(b.p, 0, b.h, da, sc);
  G.add(siatka(geo(da), latka(new THREE.MeshStandardMaterial({ color: 0x6b6a68, roughness: .95 }), { klucz: 'dachy', wzor: 'alb *= .75 + .5 * szum(w.xz * .03);' }), false));
  G.add(siatka(geo(sc), latka(new THREE.MeshStandardMaterial({ color: 0xc9c2b4, roughness: .9 }), { klucz: 'bloki', wzor: /* glsl */`
    float s = dot(w.xz, normalize(vec2(-n.z, n.x))); vec2 q = vec2(s / 3.2, w.y / 2.95), c = fract(q); float ok = step(.24, c.x) * step(c.x, .76) * step(.3, c.y) * step(c.y, .8); float b = hash(floor(w.xz / 60.)); alb = mix(alb, mix(vec3(.55, .42, .33), vec3(.6, .62, .6), b), .5); ok *= 1. - smoothstep(.35, .9, max(fwidth(q.x), fwidth(q.y))); alb = mix(alb, vec3(.05, .065, .08), ok * .85);`,
    po: 'float s = dot(w.xz, normalize(vec2(-n.z, n.x))); vec2 q = vec2(s / 3.2, w.y / 2.95), c = fract(q); float h = hash(floor(q) + floor(w.xz / 40.)); e += vec3(1., .72, .4) * uNoc * step(.66, h) * step(.24, c.x) * step(c.x, .76) * step(.3, c.y) * step(c.y, .8) * .9;' }), false));
  // Atlas Arena: soczewkowy dach na cofniętym, przeszklonym bębnie
  { const [x, y, r] = d.atlas, L = (p: [number, number][]) => new THREE.LatheGeometry(p.map((q) => new THREE.Vector2(...q)), 96); const k = new THREE.Group(); k.position.set(x, 0, -y);
    k.add(siatka(L(Array.from({ length: 15 }, (_, i) => { const u = 1 - i / 14; return [r * .97 * u, 13.5 + 15.5 * (1 - Math.pow(u, 2.1))] as [number, number]; })), latka(new THREE.MeshStandardMaterial({ color: 0x8b9095, roughness: .5, metalness: .35, side: THREE.DoubleSide }), { klucz: 'atlasdach', wzor: `vec2 p = w.xz - vec2(${x.toFixed(1)}, ${(-y).toFixed(1)}); float a = atan(p.y, p.x); alb *= .9 + .12 * step(0., sin(a * 6.)) ; alb *= 1. - .12 * fuga(a / 6.2832 * 96., .03);` })));
    k.add(siatka(L([[r * .8, 11.2], [r * .97, 13.5]]), new THREE.MeshStandardMaterial({ color: 0x6b6f73, roughness: .7, side: THREE.DoubleSide })), siatka(L([[r * .8, 4.4], [r * .8, 11.4]]), latka(new THREE.MeshStandardMaterial({ color: 0x20282e, roughness: .12 }), { klucz: 'atlasszklo', po: 'e += vec3(1., .85, .6) * uNoc * .25;' })), siatka(L([[r * .93, 0], [r * .93, 4.4], [r * .8, 4.4]]), new THREE.MeshStandardMaterial({ color: 0x8f8d88, roughness: .9 })));
    for (let i = 0; i < 32; i++) { const a = i / 32 * Math.PI * 2, m = siatka(new THREE.BoxGeometry(1.1, 9.5, .6), new THREE.MeshStandardMaterial({ color: 0x9a9892, roughness: .9 })); m.position.set(Math.cos(a) * r * .87, 8.6, Math.sin(a) * r * .87); m.rotation.y = -a; k.add(m); } G.add(k); }
  // Hala im. Żylińskiego (Sport Arena): czerwona skorupa, jasny dach, szklany front ku stadionowi
  { const x0 = -162.7, x1 = -92.7, y0 = 28, y1 = 109, H = 16.5, cz = latka(new THREE.MeshStandardMaterial({ color: 0x9c1523, roughness: .55 }), { klucz: 'hala', wzor: 'vec2 q = vec2(abs(n.x) > abs(n.z) ? w.z : w.x, w.y); alb *= .92 + .14 * hash(floor(q / vec2(1.4, 1.1))); alb *= 1. - .3 * max(fuga(q.x / 1.4, .01), fuga(q.y / 1.1, .015));' });
    const s1: number[] = [], s2: number[] = []; const D = (a: number, b: number, c: number, e: number): [number, number][] => [[a, c], [b, c], [b, e], [a, e]]; wytlocz(D(x0, x1, y0, y1), 11, H, s1, s1); wytlocz(D(x0, x1 - 8, y0 + 7, y1), 0, 11, [], s1); wytlocz(D(x1 - 9, x1, y1 - 3, y1), 0, 11, [], s1); G.add(siatka(geo(s1), cz));
    wytlocz(D(x0 + 9, x1 - 10, y0 + 8, y1 - 6), H, H + 4, [], s2); G.add(siatka(geo(s2), cz)); const dd: number[] = []; wytlocz(D(x0 + 9.4, x1 - 10.4, y0 + 8.4, y1 - 6.4), H + 3.2, H + 3.7, dd, dd); wytlocz(D(x0 + .6, x1 - .6, y0 + .6, y1 - .6), H - .3, H + .03, dd, []); G.add(siatka(geo(dd), new THREE.MeshStandardMaterial({ color: 0xb9b6ae, roughness: .9 })));
    const sz: number[] = []; wytlocz(D(x1 - 8.2, x1 - 3, y0 + 4, y1 - 3), 0, 11, [], sz); wytlocz(D(x0 + 6, x1 - 5, y0 + 4, y0 + 8), 0, 11, [], sz); G.add(siatka(geo(sz), latka(new THREE.MeshStandardMaterial({ color: 0x141b21, roughness: .1 }), { klucz: 'halaszklo', wzor: 'float q = abs(n.x) > .5 ? w.z : w.x; alb = mix(alb, vec3(.2), max(fuga(q / 2., .02), fuga(w.y / 1.8, .02)));', po: 'e += vec3(1., .90, .76) * uNoc * (.04 + .06 * smoothstep(2., 11., w.y));' }))); }
  // drzewa: sprite'y zwrócone do kamery, jedno rysowanie; latem korony, oświetlenie od słońca po wysokości i stronie
  const n = d.drzewa.length, pos = new Float32Array(n * 4), rod = new Float32Array(n * 2), g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
  const WYS = [18, 21, 22, 19]; d.drzewa.forEach(([x, y, s, r], i) => { pos.set([x, -y, s * WYS[r], 0], i * 4); rod.set([r, ((i * 7919) % 101) / 101], i * 2); }); g.setAttribute('aP', new THREE.InstancedBufferAttribute(pos, 4)); g.setAttribute('aR', new THREE.InstancedBufferAttribute(rod, 2)); g.instanceCount = n;
  const dm = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { tA: { value: null }, uAmb: { value: new THREE.Color() } }]), fog: true, alphaToCoverage: true,
    vertexShader: /* glsl */`attribute vec4 aP; attribute vec2 aR; varying vec2 vU; varying float vH, vR; varying vec3 vN; uniform float uCzas;
      #include <fog_pars_vertex>
      void main(){ vec3 b = vec3(aP.x, 0., aP.y), oko = cameraPosition - b; vec3 f = normalize(vec3(oko.x, 0., oko.z) + 1e-4); vec3 r = vec3(f.z, 0., -f.x); float góra = 0.;
        float kat = clamp(oko.y / length(oko), 0., .95); vec3 up = normalize(mix(vec3(0., 1., 0.), vec3(-f.x, .35, -f.z), kat * kat * .8));
        float s = aP.z, m = aR.y > .5 ? 1. : -1.; vec3 p = b + r * position.x * m * s + up * (position.y - .5) * s + vec3(0., .5 * s, 0.); p.x += sin(uCzas * .9 + aP.x) * .12 * position.y;
        vU = vec2((uv.x + aR.x) / 4., uv.y); vH = position.y; vR = aR.y; vec2 c = uv * 2. - 1.; vN = normalize(r * c.x * m + vec3(0., 1., 0.) * (c.y * .8 + .35) + f * .6); vec4 mvPosition = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`.replace('float góra = 0.;', ''),
    fragmentShader: /* glsl */`uniform sampler2D tA; varying vec2 vU; varying float vH, vR; varying vec3 vN; uniform vec3 uSun, uSunColor, uAmb; uniform float uNoc;
      #include <fog_pars_fragment>
      void main(){ vec4 t = texture2D(tA, vU); if (t.a < .35) discard; vec3 c = pow(t.rgb, vec3(.72)) * mix(vec3(.62, .82, .42), vec3(.85, .88, .5), vR) * .62;
        float l = max(dot(vN, uSun) * .75 + .25, 0.); float ao = .28 + .72 * smoothstep(.15, .85, vH); vec3 k = c * (uAmb * ao + uSunColor * l * ao * .34 * (1. - uNoc)); gl_FragColor = vec4(k, smoothstep(.35, .6, t.a));
        #include <fog_fragment>
      }` });
  dm.uniforms.tA.value = atlas; for (const k of ['uSun', 'uSunColor', 'uNoc', 'uCzas'] as const) dm.uniforms[k] = U[k]; const drz = new THREE.Mesh(g, dm); drz.frustumCulled = false; G.add(drz);
  // auta: bryła z profilu bocznego, szyby węższe u góry, koła; stoją na miejscach z buildera
  { const bryla = (p: [number, number][], w: number, zw = 0) => { const s = new THREE.Shape(p.map((q) => new THREE.Vector2(...q))), g = new THREE.ExtrudeGeometry(s, { depth: w - .16, bevelEnabled: true, bevelSize: .06, bevelThickness: .08, bevelSegments: 1, curveSegments: 1 }).translate(0, 0, -(w - .16) / 2), a = g.attributes.position; if (zw) for (let i = 0; i < a.count; i++) if (a.getY(i) > 1.1) a.setZ(i, a.getZ(i) * zw); g.computeVertexNormals(); return g.toNonIndexed ? (g.index ? g.toNonIndexed() : g) : g; };
    const kad = bryla([[-2.1, .28], [2.05, .28], [2.14, .55], [2.05, .74], [1.0, .92], [-1.55, .95], [-2.08, .9], [-2.16, .6]], 1.78), kab = bryla([[-1.62, .93], [1.0, .9], [.28, 1.38], [-.95, 1.42], [-1.4, 1.2]], 1.64, .84);
    const kola = [-1, 1].flatMap((z) => [-1.3, 1.32].map((x) => new THREE.CylinderGeometry(.32, .32, .2, 12).rotateX(Math.PI / 2).translate(x, .32, z * .82).toNonIndexed())), lampy = [-1, 1].flatMap((x) => [-.62, .62].map((z) => new THREE.BoxGeometry(.12, .13, .4).translate(x * 2.12, .68, z).toNonIndexed())), g = mergeGeometries([kad, kab, ...kola, ...lampy].map((q) => { q.deleteAttribute('uv'); return q; }))!; const nl = g.attributes.position.count - lampy.length * 36; let z = 7; const l = () => (z = (z * 16807) % 2147483647) / 2147483647;
    const lok = new Float32Array(g.attributes.position.count); for (let i = 0; i < lok.length; i++) lok[i] = g.attributes.position.getX(i); const nk = kad.attributes.position.count, nb = nk + kab.attributes.position.count, cz = new Float32Array(lok.length * 3), pp = g.attributes.position, nn = g.attributes.normal;
    // kolor wierzchołka: 1 lakier (mnożony kolorem auta), ciemne szyby i opony, jasne lampy
    for (let i = 0; i < lok.length; i++) { const t = i - (i % 3), sy = (pp.getY(t) + pp.getY(t + 1) + pp.getY(t + 2)) / 3, sx = (pp.getX(t) + pp.getX(t + 1) + pp.getX(t + 2)) / 3; let v = [1, 1, 1]; if (i >= nl) v = sx > 0 ? [1.5, 1.5, 1.45] : [.6, .04, .04]; else if (i >= nb) v = [.03, .03, .03]; else if (i >= nk) { if (nn.getY(i) < .85 || sy < 1.3) v = [.035, .045, .055]; } else if (sy < .36 && nn.getY(i) < -.3) v = [.08, .08, .08]; cz.set(v, i * 3); }
    g.setAttribute('aCz', new THREE.BufferAttribute(cz, 3)); const mat = latka(new THREE.MeshStandardMaterial({ roughness: .26, metalness: .2 }), { klucz: 'auto', wzor: 'alb = vCz.r > .99 && vCz.r < 1.01 ? vColor.rgb : vCz * .75;' }), o = mat.onBeforeCompile;
    mat.onBeforeCompile = (s, r) => { o.call(mat, s, r); s.vertexShader = s.vertexShader.replace('varying vec3 vSwiat;', 'attribute vec3 aCz; varying vec3 vCz; varying vec3 vSwiat;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCz = aCz;'); s.fragmentShader = s.fragmentShader.replace('varying vec3 vSwiat;', 'varying vec3 vCz; varying vec3 vSwiat;'); };
    const m = new THREE.InstancedMesh(g, mat, d.auta.length), M = new THREE.Matrix4(), c = new THREE.Color(), B = [0xe9eaea, 0x15171a, 0x8c9196, 0x3b4148, 0x7a1118, 0x1d3557, 0xc4c7c8, 0x2a2d31]; d.auta.forEach(([x, y, a], i) => { const sk = .94 + l() * .12, wys = .96 + l() * .22; m.setMatrixAt(i, M.makeRotationY(a).scale(new THREE.Vector3(sk, wys, 1)).setPosition(x, 0, -y)); m.setColorAt(i, c.setHex(B[Math.floor(l() * B.length)])); }); m.castShadow = m.receiveShadow = true; G.add(m); }
  // nocne światła ulic: poświaty wzdłuż dróg
  const lp: number[] = []; for (const r of d.drogi) for (let i = 0; i + 1 < r.p.length; i++) { const a = r.p[i], b = r.p[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let s = 14; s < L; s += 32) lp.push(a[0] + (b[0] - a[0]) * s / L, 8.5, -(a[1] + (b[1] - a[1]) * s / L)); }

  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!, gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, '#fff'); gr.addColorStop(.12, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  const latarnie = new THREE.Points(lg, new THREE.PointsMaterial({ color: new THREE.Color(3.2, 1.9, .8), size: 8, map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); latarnie.visible = false; G.add(latarnie);
  /** pełna ortofotomapa (4096 px) po starcie: dekodowanie poza głównym wątkiem, potem podmiana wersji 1024 px */
  const doostrz = async (r: THREE.WebGLRenderer) => {
    const b = await createImageBitmap(await (await fetch('assets/grunt_daleko.webp')).blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), x = new THREE.Texture(b); x.flipY = false; x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = maxAniso; x.needsUpdate = true;
    r.initTexture(x); tDaleko.value = x; daleko.dispose(); b.close();
  };
  return { grupa: G, latarnie, doostrz, ustaw(noc: boolean, amb: THREE.Color) { latarnie.visible = noc; dm.uniforms.uAmb.value.copy(amb); } };
}
