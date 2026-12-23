import * as THREE from 'three';
const plotno = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!] as const; };
function tex(c: HTMLCanvasElement) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.flipY = false; return t; }
/** UV z Blendera (glTF: v odwrócone) — rysujemy normalnie, bez flipY */
const FONT = '"Montserrat","Futura","Century Gothic","Liberation Sans",Arial,sans-serif';

/** herb ŁKS narysowany kreskami na wzór tablicy na trybunie południowej */
export function herb() {
  const [c, g] = plotno(1024, 1024); const k = 512 / 170; g.translate(512, 512); g.scale(k, k); g.translate(-323, -306);
  g.strokeStyle = '#d5152c'; g.fillStyle = '#d5152c'; g.lineWidth = 27; g.lineJoin = 'miter';
  const p = (d: string) => g.stroke(new Path2D(d));
  g.fillRect(327, 160, 27, 34); p('M264 252 C252 218 262 199 288 200 L390 219'); p('M343 222 L343 338'); p('M402 208 C404 250 378 262 356 268'); p('M366 262 C396 280 414 306 421 352');
  p('M298 232 L298 342'); p('M258 282 L326 352'); p('M344 312 C394 320 398 380 352 383 L240 379'); g.fillRect(285, 404, 118, 34);
  return tex(c);
}
export function napisStadion() {
  const [c, g] = plotno(2048, 182); g.fillStyle = '#e9edf0'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `700 74px ${FONT}`; g.fillText('STADION MIEJSKI W ŁODZI', 1024, 46, 1960); g.fillText('IM. WŁADYSŁAWA KRÓLA', 1024, 136, 1960); return tex(c);
}
/** „ŁÓDŹ” na szkle fasady zachodniej: logotyp miasta w paskach folii */
export function napisLodz() {
  const [c, g] = plotno(2048, 830); g.strokeStyle = '#fff'; g.lineWidth = 78; g.lineCap = 'butt'; const p = (d: string) => g.stroke(new Path2D(d));
  p('M95 340 L95 745 L290 745'); p('M95 480 C300 480 430 330 470 90'); p('M770 415 m-255 0 a255 255 0 1 0 510 0 a255 255 0 1 0 -510 0'); g.fillStyle = '#fff'; g.fillRect(735, 18, 78, 78);
  p('M1080 160 A255 255 0 0 1 1080 670'); p('M1920 120 L1920 330 C1600 330 1450 560 1450 790 L1960 790'); g.fillRect(1640, 18, 78, 78);
  g.globalCompositeOperation = 'destination-out'; for (let y = 0; y < 830; y += 14) g.fillRect(0, y, 2048, 4); return tex(c);
}
const BIEL = '#f4f4f2', CZERW = '#d5152c';
/** bandy LED: przewijany pas w barwach klubu (bez reklam) */
export function bandy() {
  const [c, g] = plotno(2048, 64); const t = ['ŁKS ŁÓDŹ', 'STADION KRÓLA', 'RODOWICI ŁODZIANIE', 'OD 1908']; const w = 2048 / 4;
  t.forEach((s, i) => { g.fillStyle = i % 2 ? BIEL : CZERW; g.fillRect(i * w, 0, w, 64); g.fillStyle = i % 2 ? CZERW : BIEL; g.font = `800 40px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, (i + .5) * w, 34, w - 30); });
  const x = tex(c); x.wrapS = x.wrapT = THREE.RepeatWrapping; return x;
}
export function telebim() {
  const [c, g] = plotno(1024, 524); g.fillStyle = '#0b0d12'; g.fillRect(0, 0, 1024, 524); g.fillStyle = CZERW; g.fillRect(0, 0, 1024, 96); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `800 58px ${FONT}`; g.fillText('STADION KRÓLA', 512, 50); g.font = `800 210px ${FONT}`; g.fillText('ŁKS', 512, 262); g.font = `600 54px ${FONT}`; g.fillStyle = '#ffd9dc'; g.fillText('ŁÓDŹ 1908', 512, 440); return tex(c);
}
