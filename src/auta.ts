import * as THREE from 'three';
import { wczytaj } from './tekstury';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { latka } from './stadion';

/** udział modeli na parkingu i na ulicy; kolejność i nazwy jak w tools/build_auta.py */
const UDZIAL: Record<string, number> = { octavia: 20, passat: 14, logan: 9, duster: 11, a4: 13, astra: 17, e46: 9, golf: 5 };
/** lakiery według popularności w Polsce: szary, biały, czarny, srebrny, niebieski, czerwony, reszta */
const LAKIER: [number, number][] = [[0x5c6166, 24], [0xe4e5e4, 20], [0x0d0e10, 19], [0xa3a8ac, 14], [0x173a63, 10], [0x7d1014, 7], [0x23405a, 3], [0x4a3b2c, 2], [0x2f4a35, 1]];
const LOD0 = 30, LOD1 = 120;                                // m, przy kącie widzenia 60 stopni
interface Model { nazwa: string; id: number[]; osie: [number, number]; rk: number; dl: number }
/** oś ruchu z tools/ulice.py: punkty (x, y, z), pasy [kierunek, przesunięcie w prawo], prędkość, średni odstęp */
export interface Os { p: [number, number, number][]; pasy: [number, number][]; v: number; co: number }
interface Pojazd { m: number; s: number; v: number; v0: number; kat: number; ham: number }
const los = (z: number) => () => (z = (z * 16807) % 2147483647) / 2147483647;
const wybierz = <T>(t: [T, number][], x: number) => { let r = x * t.reduce((a, b) => a + b[1], 0); for (const [k, w] of t) if ((r -= w) < 0) return k; return t[0][0]; };

/** oś ulicy równomiernie po długości (co 2 m), wygładzona krzywą */
class Trasa {
  readonly L: number; private p: THREE.Vector3[];
  constructor(os: [number, number, number][]) { const k = new THREE.CatmullRomCurve3(os.map((q) => new THREE.Vector3(...q)), false, 'centripetal'); k.arcLengthDivisions = 1500; this.L = k.getLength(); this.p = k.getSpacedPoints(Math.round(this.L / 2)); }
  /** punkt pasa: `bok` w metrach na prawo od kierunku jazdy, `w` = 1 na północ, -1 na południe */
  punkt(s: number, w: number, bok: number, cel: THREE.Vector3) {
    const n = this.p.length - 1, t = THREE.MathUtils.clamp((w > 0 ? s : this.L - s) / this.L, 0, 1) * n, i = Math.min(n - 1, Math.floor(t)), a = this.p[i], b = this.p[i + 1], dx = (b.x - a.x) * w, dy = (b.y - a.y) * w, l = Math.hypot(dx, dy);
    return cel.lerpVectors(a, b, t - i).add(TMP.set(dy / l * bok, -dx / l * bok, 0));
  }
}
const TMP = new THREE.Vector3();

export async function wczytajAuta(stoja: [number, number, number][], osie: Os[], maxAniso: number) {
  const tl = new THREE.TextureLoader(), [gltf, kolor, maska] = await Promise.all([new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('assets/auta.glb'), wczytaj('assets/auta.webp', 2048), tl.loadAsync('assets/auta_maska.webp')]);
  kolor.colorSpace = THREE.SRGBColorSpace; for (const t of [kolor, maska]) { t.flipY = false; t.anisotropy = Math.min(8, maxAniso); }
  const G = new THREE.Group(), geo = new Map<string, { g: THREE.BufferGeometry; u: { osie: [number, number]; rk: number; dl: number } }>(); gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const u = (m.userData.osie ? m.userData : m.parent!.userData) as { osie: [number, number]; rk: number; dl: number }, nazwa = m.userData.osie ? m.name : m.parent!.name;
    const zr = m.geometry, n = zr.attributes.position.count, g = new THREE.BufferGeometry(), kop = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, k: number) => { const f = new Float32Array(n * k); for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) f[i * k + j] = a.getComponent(i, j); return new THREE.BufferAttribute(f, k); };
    g.setAttribute('position', kop(zr.attributes.position as THREE.BufferAttribute, 3)); g.setAttribute('normal', kop(zr.attributes.normal as THREE.BufferAttribute, 3)); g.setAttribute('uv', kop(zr.attributes.uv as THREE.BufferAttribute, 2)); g.applyMatrix4(m.matrixWorld);
    // aA: klasa, przesłonięcie nieba, oś najbliższego koła, promień koła
    const c = zr.attributes.color, a = new Float32Array(n * 4), p = g.attributes.position; for (let i = 0; i < n; i++) { const x = p.getX(i); a.set([Math.round(c.getX(i) * 7), c.getY(i), Math.abs(x - u.osie[0]) < Math.abs(x - u.osie[1]) ? u.osie[0] : u.osie[1], u.rk], i * 4); }
    g.setAttribute('aA', new THREE.BufferAttribute(a, 4)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(zr.index!.array), 1)); geo.set(nazwa, { g, u }); });
  const nazwy = Object.keys(UDZIAL), suma = [...geo.values()].reduce((s, q) => [s[0] + q.g.attributes.position.count, s[1] + q.g.index!.count], [0, 0]);

  // lakier z koloru egzemplarza tam, gdzie wskazuje maska; czwarta składowa koloru: kąt obrotu kół + 100 * hamowanie, -1 = auto stoi z wyłączonymi światłami
  const mat = latka(new THREE.MeshStandardMaterial({ map: kolor, roughness: .3, metalness: 0, side: THREE.DoubleSide }), { klucz: 'auta', cien: true, ulica: true,
    wzor: 'float mk = texture2D(tMaska, vMapUv).r * (vA.x < .5 || abs(vA.x - 3.) < .5 ? 1. : 0.); alb = mix(alb, clamp(vColor.rgb * alb.r * 2., 0., 1.), mk); if (abs(vA.x - 1.) < .5) alb = min(alb, vec3(.05, .06, .062)); if (vA.x > 3.5 && vA.x < 4.5) alb *= .85; alb *= mix(.82 + .18 * szum(w.xz * 9.), 1., smoothstep(.2, .7, w.y));',
    po: 'if (vStan > -.5) { float j = dot(alb, vec3(.33)); if (abs(vA.x - 2.) < .5) e += vec3(1., .93, .80) * (uNoc * 5. + .5) * smoothstep(.04, .5, j + .1); if (abs(vA.x - 3.) < .5) e += vec3(1., .035, .02) * (uNoc * .9 + step(50., vStan) * 1.6); }' });
  const stare = mat.onBeforeCompile; mat.onBeforeCompile = (s, r) => {
    stare.call(mat, s, r); s.uniforms.tMaska = { value: maska };
    s.vertexShader = s.vertexShader.replace('varying vec3 vSwiat;', 'attribute vec4 aA; varying vec4 vA; varying float vStan; varying vec3 vSwiat;')
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        { int k = int(getIndirectIndex(gl_DrawID)), sz = textureSize(batchingColorTexture, 0).x; vStan = texelFetch(batchingColorTexture, ivec2(k % sz, k / sz), 0).a; vA = aA; }
        float kk = abs(aA.x - 4.) < .5 && vStan >= 0. ? mod(vStan, 100.) : 0.; mat2 ob = mat2(cos(kk), -sin(kk), sin(kk), cos(kk)); objectNormal.xy = ob * objectNormal.xy;`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n{ vec2 o = vec2(aA.z, aA.w); transformed.xy = ob * (transformed.xy - o) + o; }')
      .replace('wp = instanceMatrix * wp;\n #endif', 'wp = instanceMatrix * wp;\n #endif\n wp = batchingMatrix * wp;').replace('vAo = 1.;', 'vAo = mix(.25, 1., aA.y);').replace('vNorm = normalize(mat3(modelMatrix) * objectNormal);', 'vNorm = normalize(mat3(batchingMatrix) * objectNormal);');
    s.fragmentShader = s.fragmentShader.replace('varying vec3 vSwiat;', 'uniform sampler2D tMaska; varying vec4 vA; varying float vStan; varying vec3 vSwiat;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n { float mk = texture2D(tMaska, vMapUv).r; roughnessFactor = abs(vA.x - 1.) < .5 ? .07 : vA.x > 3.5 && vA.x < 4.5 ? .7 : vA.x > 1.5 ? .25 : mix(.6, .24, mk); }');
  };
  const paczka = (ile: number) => { const b = new THREE.BatchedMesh(ile, suma[0], suma[1], mat), modele: Model[] = nazwy.map((nazwa) => { const q = [0, 1, 2].map((k) => geo.get(`${nazwa}_${k}`)!); return { nazwa, id: q.map((x) => b.addGeometry(x.g)), ...q[0].u }; }); b.receiveShadow = true; b.frustumCulled = false; G.add(b); return { b, modele }; };
  const kol = new THREE.Vector4(), k3 = new THREE.Color(), M = new THREE.Matrix4(), KW = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), J = new THREE.Vector3(1, 1, 1), P = new THREE.Vector3(), l = los(1908);
  const losuj = () => ({ m: nazwy.indexOf(wybierz(Object.entries(UDZIAL), l())), c: wybierz(LAKIER, l()) });
  const barwa = (b: THREE.BatchedMesh, i: number, c: number, stan: number) => { k3.setHex(c); b.setColorAt(i, kol.set(k3.r, k3.g, k3.b, stan) as unknown as THREE.Color); };

  // auta zaparkowane
  const st = paczka(stoja.length); st.b.castShadow = true; const stM = stoja.map(([x, y, a], i) => { const { m, c } = losuj(), id = st.b.addInstance(st.modele[m].id[1]); st.b.setMatrixAt(id, M.makeRotationY(a).setPosition(x, 0, -y)); barwa(st.b, id, c, -1); return { id, m, x, z: -y, a, lod: 1, i }; });
  // ruch w al. Unii i al. Bandurskiego: każdy pas w pętli po całej osi; końce leżą daleko poza stadionem
  const pasy = osie.flatMap((o) => { const tr = new Trasa(o.p); return o.pasy.map(([w, bok]) => ({ tr, w, bok, o })); }).map(({ tr, w, bok, o }) => { const n = Math.round(tr.L / o.co); let s = 0; return { tr, w, bok, auta: Array.from({ length: n }, () => { s += tr.L / n * (.45 + l() * 1.1); const v0 = o.v - 1 + l() * 3; return { m: 0, s: s % tr.L, v: v0, v0, kat: 0, ham: 0 } as Pojazd; }).sort((a, b) => a.s - b.s) }; });
  const ruch = paczka(pasy.reduce((s, p) => s + p.auta.length, 0)), jada = pasy.flatMap((p) => p.auta.map((a) => { const { m, c } = losuj(); a.m = m; return { p, a, c, id: ruch.b.addInstance(ruch.modele[m].id[1]), lod: 1 }; }));

  // miękki cień pod każdym autem i plama świateł przed jadącymi (nocą)
  const plama = (rysuj: (x: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = 128; c.height = 64; rysuj(c.getContext('2d')!); return new THREE.CanvasTexture(c); }, pl = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const tCien = plama((x) => { x.filter = 'blur(6px)'; x.fillStyle = '#000'; x.fillRect(12, 12, 104, 40); x.filter = 'none'; });
  const tSw = plama((x) => { for (const y of [22, 42]) { const g = x.createRadialGradient(14, y, 0, 40, y, 62); g.addColorStop(0, 'rgba(255,240,210,.85)'); g.addColorStop(.35, 'rgba(255,236,200,.34)'); g.addColorStop(1, 'rgba(255,230,190,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 64); } const m = x.createLinearGradient(0, 0, 0, 64); m.addColorStop(0, '#000'); m.addColorStop(.3, 'rgba(0,0,0,0)'); m.addColorStop(.7, 'rgba(0,0,0,0)'); m.addColorStop(1, '#000'); x.fillStyle = m; x.fillRect(0, 0, 128, 64); const n = x.createLinearGradient(0, 0, 60, 0); n.addColorStop(0, '#000'); n.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = n; x.fillRect(0, 0, 60, 64); });
  const cienie = new THREE.InstancedMesh(pl, new THREE.MeshBasicMaterial({ map: tCien, transparent: true, opacity: .72, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), stM.length + jada.length);
  const swiatla = new THREE.InstancedMesh(pl, new THREE.MeshBasicMaterial({ map: tSw, color: new THREE.Color(.5, .46, .38), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), jada.length); swiatla.visible = false;
  for (const m of [cienie, swiatla]) { m.frustumCulled = false; m.renderOrder = 1; G.add(m); }
  const poloz = (im: THREE.InstancedMesh, i: number, x: number, z: number, a: number, dl: number, sz: number, y: number) => im.setMatrixAt(i, M.compose(P.set(x, y, z), KW.setFromAxisAngle(Y, a), J.set(dl, 1, sz)));
  for (const q of stM) poloz(cienie, q.i, q.x, q.z, q.a, st.modele[q.m].dl * 1.16, 2.5, .014);

  const poziom = (d: number, teraz: number) => { const a = LOD0 * (teraz === 0 ? 1.1 : 1), b = LOD1 * (teraz <= 1 ? 1.08 : 1); return d < a ? 0 : d < b ? 1 : 2; }, ost = new THREE.Vector4(1e9, 0, 0, 0), A = new THREE.Vector3(), B = new THREE.Vector3(), PO = new THREE.Matrix4();
  function tik(dt: number, kam: THREE.PerspectiveCamera) {
    const zoom = Math.tan(kam.fov * Math.PI / 360) / .57735, k = kam.position;
    if (Math.abs(ost.x - k.x) + Math.abs(ost.y - k.y) + Math.abs(ost.z - k.z) > 2 || Math.abs(ost.w - zoom) > .03) { ost.set(k.x, k.y, k.z, zoom); for (const q of stM) { const n = poziom(Math.hypot(q.x - k.x, k.y, q.z - k.z) * zoom, q.lod); if (n !== q.lod) st.b.setGeometryIdAt(q.id, st.modele[q.m].id[q.lod = n]); } }
    // jazda za poprzednikiem (model IDM): odstęp 2 m + 1,5 s
    for (const p of pasy) for (let i = 0; i < p.auta.length; i++) { const a = p.auta[i], b = p.auta[(i + 1) % p.auta.length], odst = Math.max(.5, (b.s - a.s + p.tr.L) % p.tr.L - (ruch.modele[a.m].dl + ruch.modele[b.m].dl) / 2), z = 2 + Math.max(0, a.v * 1.5 + a.v * (a.v - b.v) / 3.5), f = 1.4 * (1 - (a.v / a.v0) ** 4 - (z / odst) ** 2); a.v = Math.max(0, a.v + Math.max(-6, f) * dt); a.ham += ((f < -.9 ? 1 : 0) - a.ham) * Math.min(1, dt * 6); }
    jada.forEach((q, i) => {
      const { a, p } = q, { tr } = p, md = ruch.modele[a.m]; a.s = (a.s + a.v * dt) % tr.L; a.kat = (a.kat + a.v * dt / md.rk) % (Math.PI * 2);
      tr.punkt(a.s + md.osie[0], p.w, p.bok, A); tr.punkt(a.s + md.osie[1], p.w, p.bok, B); const kier = Math.atan2(A.y - B.y, A.x - B.x), t = -md.osie[1] / (md.osie[0] - md.osie[1]), x = B.x + (A.x - B.x) * t, z = -(B.y + (A.y - B.y) * t), h = B.z + (A.z - B.z) * t, poch = Math.atan2(A.z - B.z, md.osie[0] - md.osie[1]);
      ruch.b.setMatrixAt(q.id, M.makeRotationY(kier).multiply(PO.makeRotationZ(poch)).setPosition(x, h, z)); barwa(ruch.b, q.id, q.c, a.kat + (a.ham > .5 ? 100 : 0)); const n = poziom(Math.hypot(x - k.x, k.y - h, z - k.z) * zoom, q.lod); if (n !== q.lod) ruch.b.setGeometryIdAt(q.id, md.id[q.lod = n]);
      poloz(cienie, stM.length + i, x, z, kier, md.dl * 1.16, 2.5, h + .014 + Math.abs(poch) * 2); if (swiatla.visible) poloz(swiatla, i, x + Math.cos(kier) * (md.dl / 2 + 6.6), z - Math.sin(kier) * (md.dl / 2 + 6.6), kier, 14, 5.2, h + .02 + Math.abs(poch) * 7);
    });
    cienie.instanceMatrix.needsUpdate = true; swiatla.instanceMatrix.needsUpdate = swiatla.visible;
  }
  return { grupa: G, tik, ustaw(noc: boolean) { swiatla.visible = noc; }, stan: () => jada.map((q) => ({ s: q.a.s, v: q.a.v, w: q.p.w, pas: pasy.indexOf(q.p), dl: ruch.modele[q.a.m].dl })), dlugosci: pasy.map((p) => p.tr.L) };
}
