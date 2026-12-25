import * as THREE from 'three';
import type { Beam } from './postfx';
import { TELEFON } from './tekstury';

export type Pora = 'dzien' | 'zachod' | 'noc';
/** azymut geograficzny i wysokość słońca -> układ sceny (oś boiska +Y sceny = azymut -40,9°; three: z = -y) */
function kierunek(az: number, el: number) {
  const r = Math.PI / 180, c = Math.cos(el * r);
  return new THREE.Vector3(c * Math.cos((az - 49.1) * r), Math.sin(el * r), -c * Math.cos((az + 40.9) * r));
}
interface Ustaw {
  slonce: THREE.Vector3; barwa: number; moc: number; env: number; ekspozycja: number; mgla: number; gestosc: number;
  zenit: number; horyzont: number; przySloncu: number; chmury: number; chmuraJasna: number; chmuraCien: number; gwiazdy: number; niebo: number;
}
const PORY: Record<Pora, Ustaw> = {
  dzien: { slonce: kierunek(188, 52), barwa: 0xfff7ee, moc: 3.3, env: 1.45, ekspozycja: 0.72, mgla: 0xc3d6e8, gestosc: 0.00055,
    zenit: 0x2f6fbd, horyzont: 0xc6dcf0, przySloncu: 0xffffff, chmury: 0.52, chmuraJasna: 0xffffff, chmuraCien: 0x9db2c6, gwiazdy: 0, niebo: 1.0 },
  zachod: { slonce: kierunek(292, 7.5), barwa: 0xffb074, moc: 4.2, env: 1.5, ekspozycja: 1.05, mgla: 0xcfae9f, gestosc: 0.0008,
    zenit: 0x35507f, horyzont: 0xe9b79c, przySloncu: 0xffc37a, chmury: 0.6, chmuraJasna: 0xffb48a, chmuraCien: 0x6d5b78, gwiazdy: 0, niebo: 0.8 },
  noc: { slonce: kierunek(160, 38), barwa: 0x9fb8ff, moc: 0.14, env: 0.55, ekspozycja: 0.84, mgla: 0x0a0f1a, gestosc: 0.0011,
    zenit: 0x03040a, horyzont: 0x11131b, przySloncu: 0x141a28, chmury: 0.35, chmuraJasna: 0x18181c, chmuraCien: 0x08090d, gwiazdy: 1, niebo: 1 }
};

/** Niebo, słońce ze statycznym cieniem, cztery grupy naświetlaczy z cieniem, IBL z własnego nieba. */
export class Swiatlo {
  pora: Pora = 'dzien';
  readonly slonce = new THREE.DirectionalLight(0xffffff, 1);
  readonly reflektory: THREE.SpotLight[] = [];
  readonly odbicie = new THREE.HemisphereLight(0xe8efff, 0x4f7a35, 0);
  readonly niebo: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private pmrem: THREE.PMREMGenerator;
  private env: Partial<Record<Pora, THREE.Texture>> = {};
  constructor(private scene: THREE.Scene, private renderer: THREE.WebGLRenderer) {
    this.pmrem = new THREE.PMREMGenerator(renderer);
    const c = () => ({ value: new THREE.Color() });
    this.niebo = new THREE.Mesh(new THREE.SphereGeometry(4000, 48, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
      uniforms: { sun: { value: new THREE.Vector3() }, zenit: c(), horyzont: c(), przy: c(), jasna: c(), cien: c(), chmury: { value: 0 }, gwiazdy: { value: 0 }, moc: { value: 1 }, czas: { value: 0 }, dol: { value: 0 } },
      vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
      fragmentShader: /* glsl */ `
        varying vec3 d; uniform vec3 sun, zenit, horyzont, przy, jasna, cien; uniform float chmury, gwiazdy, moc, czas, dol;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
        float fbm(vec2 p){ float a = .5, s = 0.; for(int i=0;i<6;i++){ s += a*n(p); p = mat2(1.6,1.2,-1.2,1.6)*p; a *= .5; } return s; }
        void main(){
          vec3 v = normalize(d); float y = max(v.y, 0.0), c = max(dot(v, sun), 0.0);
          vec3 k = mix(horyzont, zenit, pow(1.0 - exp(-3.2*y), 1.15));
          k = mix(k, przy, .55 * pow(c, 6.0) * (1.0 - y)); k += przy * (.35 * pow(c, 90.0));
          // łuna nad miastem: najmocniejsza na wschodzie, nad centrum; gwiazdy rysuje src/miasto.ts z katalogu
          if (gwiazdy > 0.0) { float m = .5 + .5 * dot(normalize(v.xz + 1e-4), vec2(.961, -.278)); k += gwiazdy * vec3(.052, .032, .015) * (.16 + .84 * m * m) * (exp(-y * 11.) + .13 * exp(-y * 3.)); }
          if (v.y > 0.015) {
            vec2 p = v.xz / (v.y + .12) * 1.15 + vec2(czas*.004, 3.0);
            float m = fbm(p), m2 = fbm(p + sun.xz * .16);
            float a = smoothstep(1.0 - chmury, 1.18 - chmury*.75, m + .12) * smoothstep(.015, .2, v.y);
            k = mix(k, mix(jasna, cien, clamp((m2 - m) * 3.2 + (m - .5) * 1.6 + .25, 0., 1.)) + przy * pow(c, 12.0) * .25, a * .92);
          }
          k = mix(k, vec3(dot(k, vec3(.3))) * vec3(1.05, 1., .9) * .5, dol * smoothstep(0.0, -.12, v.y));
          k += (1.0 - gwiazdy) * przy * smoothstep(.99985, .99993, dot(v, sun)) * 8.0;
          gl_FragColor = vec4(k * moc, 1.0);
        }` }));
    this.niebo.frustumCulled = false; this.niebo.renderOrder = 10; scene.add(this.niebo);   // po nieprzezroczystych (głębia 1): chmury liczone tylko tam, gdzie widać niebo
    const s = this.slonce; s.castShadow = true; s.shadow.mapSize.setScalar(TELEFON ? 3072 : 4096); s.shadow.bias = -0.0004; s.shadow.normalBias = 0.12; s.shadow.autoUpdate = false;
    Object.assign(s.shadow.camera, { left: -135, right: 135, top: 135, bottom: -135, near: 10, far: 620 }); scene.add(s, s.target);
    for (const [x, z] of [[43, -34], [43, 34], [-38.5, -34], [-38.5, 34]]) {
      const l = new THREE.SpotLight(0xf2f6ff, 0, 0, 1.13, 0.75, 2); l.position.set(x, 26.6, z); l.target.position.set(-x * 0.42, 0, z * 0.62);
      l.castShadow = true; l.shadow.mapSize.setScalar(TELEFON ? 1536 : 2048); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.08; l.shadow.camera.near = 1.5; l.shadow.camera.far = 170; l.shadow.autoUpdate = false; l.visible = false;
      this.reflektory.push(l); scene.add(l, l.target);
    }
    scene.add(this.odbicie); scene.fog = new THREE.FogExp2(0xffffff, 0.001);
  }
  get noc() { return this.pora === 'noc'; }
  ustaw(p: Pora) {
    this.pora = p; const u = PORY[p], q = this.niebo.material.uniforms, noc = p === 'noc';
    q.sun.value.copy(u.slonce); for (const [k, v] of [['zenit', u.zenit], ['horyzont', u.horyzont], ['przy', u.przySloncu], ['jasna', u.chmuraJasna], ['cien', u.chmuraCien]] as const) q[k].value.setHex(v);
    q.chmury.value = u.chmury; q.gwiazdy.value = u.gwiazdy; q.moc.value = u.niebo;
    this.slonce.color.setHex(u.barwa); this.slonce.intensity = u.moc; this.slonce.position.copy(u.slonce).multiplyScalar(300); this.slonce.castShadow = !noc;
    this.reflektory.forEach((l) => { l.visible = noc; l.intensity = noc ? 5600 : 0; });
    // mapy cieni nieużywanej pory (ok. 128 MB) zwolnione; odswiezCienie() na końcu tworzy potrzebne od nowa
    for (const l of noc ? [this.slonce] : this.reflektory) { l.shadow.map?.dispose(); l.shadow.map = null; }
    this.odbicie.intensity = noc ? 1.15 : p === 'dzien' ? 1.7 : 1.3; this.odbicie.groundColor.setHex(noc ? 0x7d8a68 : 0xb5ab96);   // odbite od płyty, zeszklone przez membranę
    const f = this.scene.fog as THREE.FogExp2; f.color.setHex(u.mgla); f.density = u.gestosc;
    if (!this.env[p]) { q.dol.value = 1; const s = new THREE.Scene(); s.add(new THREE.Mesh(this.niebo.geometry, this.niebo.material)); this.env[p] = this.pmrem.fromScene(s, 0.02, 1, 5000).texture; q.dol.value = 0; }
    this.scene.environment = this.env[p]!; this.scene.environmentIntensity = u.env; this.renderer.toneMappingExposure = u.ekspozycja;
    this.odswiezCienie();
  }
  odswiezCienie() { this.slonce.shadow.needsUpdate = true; this.reflektory.forEach((l) => { l.shadow.needsUpdate = true; }); }
  beams(): Beam[] {
    if (!this.noc) return [];
    return this.reflektory.map((l) => ({ position: l.position, direction: l.target.position.clone().sub(l.position).normalize(), color: l.color.clone().multiplyScalar(l.intensity * 2.2), cosOuter: Math.cos(l.angle), cosInner: Math.cos(l.angle * (1 - l.penumbra)) }));
  }
}
