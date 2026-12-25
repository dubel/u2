import * as THREE from 'three';
import { U } from './stadion';

const MGLA = 'uniform vec3 fogColor; uniform float fogDensity;';
/**
 * Tło miasta z tools/build_miasto.py: prawdziwe budynki Łodzi (0,7–6 km) jako prostopadłościany, nocne światła arterii i gwiazdy z katalogu Hipparcos.
 * Trzy rysowania, bez tekstur i bez cieni; noc widać dzięki oknom, które z odległości łączą się w coraz większe pola zamiast migotać.
 */
export async function wczytajMiasto() {
  const b = await (await fetch('assets/miasto.bin')).arrayBuffer(), [nB, nS, nG] = new Uint32Array(b, 0, 3), G = new THREE.Group(), px = { value: 1 };
  const i16 = (o: number, n: number) => new Int16Array(b, o, n), B = i16(12, nB * 6), S = i16(12 + nB * 12, nS * 3), W = i16(12 + nB * 12 + nS * 6, nG * 5);
  const wsp = { uSun: U.uSun, uSunColor: U.uSunColor, uNoc: U.uNoc, uCzas: U.uCzas, uPx: px };
  // budynki
  const pud = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), g = new THREE.InstancedBufferGeometry(), pB = new Float32Array(nB * 4), sB = new Float32Array(nB * 2); g.index = pud.index; g.setAttribute('position', pud.attributes.position); g.setAttribute('normal', pud.attributes.normal);
  for (let i = 0; i < nB; i++) { pB.set([B[i * 6] / 4, -B[i * 6 + 1] / 4, B[i * 6 + 4] / 10, B[i * 6 + 5]], i * 4); sB.set([B[i * 6 + 2] / 10, B[i * 6 + 3] / 10], i * 2); }
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(pB, 4)); g.setAttribute('aS', new THREE.InstancedBufferAttribute(sB, 2)); g.instanceCount = nB;
  const bm = new THREE.ShaderMaterial({ fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...wsp, uAmb: { value: new THREE.Color() } },
    // zabudowa stoi wzdłuż południka, a układ sceny jest obrócony o 40,9 stopnia (oś boiska)
    vertexShader: /* glsl */`attribute vec4 aP; attribute vec2 aS; varying vec3 vW, vN, vL; varying vec2 vK; varying float vD;
      void main(){ vec3 q = position * vec3(aS.x, aP.z, aS.y); mat2 o = mat2(.7559, .6547, -.6547, .7559); vec3 w = vec3(o * q.xz + aP.xy, q.y).xzy; vL = q; vW = w; vN = vec3(o * normal.xz, normal.y).xzy; vK = vec2(aP.w, fract(sin(dot(aP.xy, vec2(12.9898, 78.233))) * 43758.5453)); vec4 v = viewMatrix * vec4(w, 1.); vD = -v.z; gl_Position = projectionMatrix * v; }`,
    fragmentShader: /* glsl */`varying vec3 vW, vN, vL; varying vec2 vK; varying float vD; uniform vec3 uSun, uSunColor, uAmb; uniform float uNoc; ${MGLA}
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){ vec3 n = normalize(vN); float dach = step(.5, n.y), s = abs(dot(n.xz, vec2(.7559, .6547))) > .7 ? vL.z : vL.x;
        vec3 c = vK.x < .5 ? mix(mix(vec3(.62, .57, .48), vec3(.66, .66, .63), step(.4, vK.y)), vec3(.50, .33, .25), step(.8, vK.y)) : vK.x < 1.5 ? mix(vec3(.45, .47, .49), vec3(.44, .27, .21), step(.6, vK.y)) : vK.x < 2.5 ? vec3(.40, .45, .50) : vec3(.48, .30, .24);
        c = mix(c, vec3(.30, .295, .29), dach);
        vec2 q = vec2(s / 3.2, vW.y / 3.); float f = max(fwidth(q.x), fwidth(q.y)); vec2 e = fract(q); float okno = step(.22, e.x) * step(e.x, .78) * step(.28, e.y) * step(e.y, .8); okno = mix(okno, .29, smoothstep(.3, .8, f)) * (1. - dach) * step(vK.x, 2.6); 
        vec3 k = mix(c, vec3(.07, .09, .11), okno * .8) * (uAmb * (.62 + .38 * n.y) + uSunColor * max(dot(n, uSun), 0.) * .30 * (1. - uNoc));
        // zapalone okna: pole rośnie dwukrotnie, gdy okno robi się mniejsze od piksela, a jego jasność słabnie z powierzchnią
        float p = max(0., ceil(log2(max(f * 1.6, 1e-4)))), z = exp2(p); vec2 u = q / z, i = floor(u); float r = h(i + vK.y * 917. + p * 13.), prog = (vK.x < .5 ? .90 : vK.x < 1.5 ? .97 : .92) + .045 * min(p, 2.), on = smoothstep(prog, prog + .02, r) * (1. - dach) * step(vK.x, 2.6);
        vec2 eu = fract(u); on *= p < .5 ? step(.22, eu.x) * step(eu.x, .78) * step(.28, eu.y) * step(eu.y, .8) : .62; float t = h(i * 1.7 + 3. + vK.y); vec3 sw = t < .72 ? vec3(1., .62, .28) : t < .94 ? vec3(1., .82, .58) : vec3(.72, .86, 1.);
        vec3 poswiata = vec3(1., .48, .14) * .060 * exp(-vW.y * .10) * (1. - dach * .5);                      // światło ulic na dolnych piętrach
        k = mix(k, fogColor, 1. - exp(-fogDensity * fogDensity * vD * vD)); k += uNoc * (sw * on * (.35 + .9 * h(i + 7.)) * (p < .5 ? .8 : .42) + poswiata) * exp(-vD * .00022); gl_FragColor = vec4(k, 1.); }` });
  const bud = new THREE.Mesh(g, bm); bud.frustumCulled = false; G.add(bud);
  // światła: latarnie arterii (sód i LED) oraz czerwone światła przeszkodowe na wysokich obiektach
  const lp = new Float32Array(nS * 3), lk = new Float32Array(nS); for (let i = 0; i < nS; i++) { const k = S[i * 3 + 2]; lp.set([S[i * 3] / 4, k >= 1000 ? k - 1000 + 1.5 : 9, -S[i * 3 + 1] / 4], i * 3); lk[i] = k >= 1000 ? 2 : (i * 7919 % 97) / 97 < (k === 1 ? .3 : .1) ? 1 : 0; if (k === 3) lk[i] = .25; else if (k === 1 && !lk[i]) lk[i] = .1; }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(lp, 3)); lg.setAttribute('aK', new THREE.BufferAttribute(lk, 1));
  const punkt = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } as const;
  const swiatla = new THREE.Points(lg, new THREE.ShaderMaterial({ ...punkt, uniforms: wsp,
    vertexShader: /* glsl */`attribute float aK; varying vec3 vC; uniform float uPx, uCzas; void main(){ vec4 v = viewMatrix * vec4(position, 1.); float d = -v.z; gl_Position = projectionMatrix * v; float s = 3400. / max(d, 1.); gl_PointSize = clamp(s * (aK > .05 && aK < .15 ? 1.5 : 1.), 1.7, 7.) * uPx; float r = fract(sin(dot(position.xz, vec2(12.9898, 78.233))) * 43758.5453);
      vC = aK > 1.5 ? vec3(1., .05, .03) * 1.6 * (.35 + .65 * smoothstep(-.2, .5, sin(uCzas * 2.4 + r * 6.28))) : (aK > .5 ? vec3(.95, .92, .84) : vec3(1., .46, .11)) * (.55 + .7 * r) * (aK > .2 && aK < .3 ? .45 : aK > .05 && aK < .15 ? 2.6 : 1.5); vC *= min(1., s / 1.7 + .25) * exp(-d * .00020); }`,
    fragmentShader: 'varying vec3 vC; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * (exp(-r * r * 5.) * 1.25) * step(r, 1.), 1.); }' })); swiatla.frustumCulled = false; swiatla.renderOrder = 12; swiatla.visible = false; G.add(swiatla);
  // gwiazdy: rozkład, jasności i barwy z katalogu; słabną przy horyzoncie i za chmurami (ten sam szum co w niebie, src/swiatlo.ts)
  const gp = new Float32Array(nG * 3), gm = new Float32Array(nG * 2); for (let i = 0; i < nG; i++) { gp.set([W[i * 5] / 32767, W[i * 5 + 1] / 32767, W[i * 5 + 2] / 32767], i * 3); gm.set([W[i * 5 + 3] / 100, W[i * 5 + 4] / 100], i * 2); }
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(gp, 3)); gg.setAttribute('aM', new THREE.BufferAttribute(gm, 2));
  const gwiazdy = new THREE.Points(gg, new THREE.ShaderMaterial({ ...punkt, uniforms: wsp,
    vertexShader: /* glsl */`attribute vec2 aM; varying vec3 vC; uniform float uPx, uCzas;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float a = .5, s = 0.; for(int i=0;i<6;i++){ s += a*n(p); p = mat2(1.6,1.2,-1.2,1.6)*p; a *= .5; } return s; }
      void main(){ vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; gl_Position.z *= .999999; float y = position.y, j = pow(2.512, 1.6 - aM.x);
        float s = 1.15 + 1.25 * clamp(pow(j, .42), 0., 2.2); gl_PointSize = s * 1.9 * uPx; float t = clamp((aM.y + .1) / 1.5, 0., 1.); vec3 b = mix(vec3(.70, .82, 1.), mix(vec3(1., .97, .90), vec3(1., .74, .48), smoothstep(.45, 1., t)), smoothstep(0., .45, t));
        float mig = 1. + .22 * (1. - y) * sin(uCzas * (5. + 4. * fract(aM.x * 37.)) + aM.y * 91.); vC = b * clamp(.75 * pow(j, .62), .035, 2.4) * smoothstep(.05, .55, y) * mig; vC *= 1. - .95 * smoothstep(.65, .9175, fbm(position.xz / (y + .12) * 1.15 + vec2(uCzas * .004, 3.)) + .12); }`,
    fragmentShader: 'varying vec3 vC; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * exp(-r * r * 6.) * step(r, 1.), 1.); }' })); gwiazdy.frustumCulled = false; gwiazdy.renderOrder = 11; gwiazdy.visible = false; G.add(gwiazdy);
  return { grupa: G, px, ustaw(noc: boolean, amb: THREE.Color) { swiatla.visible = gwiazdy.visible = noc; bm.uniforms.uAmb.value.copy(amb); } };
}
