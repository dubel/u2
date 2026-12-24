import * as THREE from 'three';
const plotno = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!] as const; };
function tex(c: HTMLCanvasElement) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.flipY = false; return t; }
/** UV z Blendera (glTF: v odwrócone) — rysujemy normalnie, bez flipY */
const BIEL = '#f4f4f2', CZERW = '#d5152c', FONT = '"Montserrat","Futura","Century Gothic","Liberation Sans",Arial,sans-serif';

/** herb ŁKS: ścieżki odrysowane z wzoru klubowego, pole 1000 x 1000 */
const HERB = ['M461 86H543V187H461Z', 'M322 196H660C658 232 648 256 628 276H345C318 276 306 284 306 302C306 316 309 328 315 340V436L271 404C240 370 226 340 226 302C226 240 268 198 322 196Z',
  'M669 196H751C748 280 716 336 657 372C748 402 806 520 811 611H728C716 500 652 436 543 421V611H461V285H543V326C626 310 664 268 669 196Z', 'M323 339H405V564L323 504Z', 'M412 413L451 441V540L412 511Z',
  'M244 457L448 608V707L244 557Z', 'M323 628L405 688V717H323Z', 'M551 517L640 582C672 616 685 648 685 690C685 750 640 802 592 808H183L215 726H581C598 716 605 704 605 688V672C605 658 600 648 586 639L551 614Z', 'M323 817H403V834H691V916H323Z'];
function znakHerbu(g: CanvasRenderingContext2D, x: number, y: number, bok: number, kolor: string) { g.save(); g.translate(x - bok / 2, y - bok / 2); g.scale(bok / 1000, bok / 1000); g.fillStyle = kolor; for (const d of HERB) g.fill(new Path2D(d)); g.restore(); }
export function herb() { const [c, g] = plotno(1024, 1024); znakHerbu(g, 512, 512, 900, '#d5152c'); return tex(c); }
export function baner() { const [c, g] = plotno(512, 704); g.fillStyle = '#b3101f'; g.fillRect(0, 0, 512, 704); g.fillStyle = '#8d0b17'; g.fillRect(0, 0, 512, 26); g.fillRect(0, 678, 512, 26); znakHerbu(g, 256, 350, 520, '#d9b566'); return tex(c); }
/** oś czasu w korytarzu: czerwony pas i daty jak na filmie klubowym (układ własny) */
export function historia() {
  const [c, g] = plotno(2048, 500); g.fillStyle = '#f1efea'; g.fillRect(0, 0, 2048, 500); g.fillStyle = CZERW; g.fillRect(0, 440, 2048, 60);
  const D: [string, string, string][] = [['1908', 'Powstaje', 'Łódzki Klub Sportowy'], ['1957', 'Puchar', 'Polski'], ['1958', 'Pierwsze mistrzostwo', 'Polski'], ['1998', 'Drugie mistrzostwo', 'Polski'], ['2015', 'Nowa trybuna', 'zachodnia'], ['2022', 'Cały stadion', 'otwarty']];
  g.textBaseline = 'alphabetic'; D.forEach(([r, a, b], i) => { const x = 40 + i * 336; g.fillStyle = i % 2 ? '#15171b' : CZERW; g.font = `800 96px ${FONT}`; g.fillText(r, x, 120); g.fillStyle = '#22252a'; g.font = `600 27px ${FONT}`; g.fillText(a, x, 172, 300); g.fillText(b, x, 206, 300);
    const s = g.createLinearGradient(x, 230, x + 290, 420); s.addColorStop(0, i % 2 ? '#54575c' : '#8c8f94'); s.addColorStop(1, '#23262b'); g.fillStyle = s; g.fillRect(x, 232, 290, 184); znakHerbu(g, x + 145, 324, 150, i % 3 === 1 ? '#d9b566' : '#e9e7e2'); });
  return tex(c);
}
/** kaseton sklepu: biel, czerwony pas, nazwa i herby */
export function szyld() {
  const [c, g] = plotno(2048, 272); g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, 2048, 272); g.fillStyle = '#d5152c'; g.fillRect(0, 88, 2048, 100); g.fillStyle = '#fff'; g.font = `800 78px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('U2 ŁKS STORE', 1024, 141);
  for (const x of [470, 1578]) { g.fillStyle = '#fff'; g.beginPath(); g.arc(x, 138, 43, 0, 7); g.fill(); znakHerbu(g, x, 138, 74, '#d5152c'); } return tex(c);
}
/** atlas tablic: sektory, bramy, pomieszczenia (kolejność z buildera) */
export function tablice(lista: string[], [kol, wie]: [number, number]) {
  const [c, g] = plotno(kol * 256, wie * 128); g.textAlign = 'center'; g.textBaseline = 'middle';
  // znak przed nazwą sektora: # czarna farba na betonie (bez tła), < biały pas ze strzałkami, = biała płytka z czerwonym napisem
  const znaki = lista.filter((t) => /^[#<=△○]|^(MENU|KASA|SEKTOR RODZINNY)$/.test(t));
  for (const t of znaki) {
    const i = lista.indexOf(t), x = (i % kol) * 256, y = Math.floor(i / kol) * 128, S = t.slice(1); g.save(); g.beginPath(); g.rect(x, y, 256, 128); g.clip(); g.translate(x + 128, y + 64);
    const tlo = (k: string) => { g.fillStyle = k; g.fillRect(-128, -64, 256, 128); };
    if (t[0] === '#') { g.fillStyle = '#17181a'; g.font = `800 112px ${FONT}`; g.fillText(S, 0, 6); }
    else if (t[0] === '<') { tlo('#f4f3f0'); g.scale(.5, 1); g.fillStyle = CZERW; g.font = `800 92px ${FONT}`; g.fillText(S, 0, 5); for (const d of [-1, 1]) { g.beginPath(); g.moveTo(d * 128, -30); g.lineTo(d * 170, 0); g.lineTo(d * 128, 30); g.fill(); g.fillRect(d > 0 ? 92 : -132, -9, 40, 18); g.fillRect(d * 214 - 2, -64, 4, 128); } }
    else if (t[0] === '=') { tlo('#f4f3f0'); g.fillStyle = CZERW; g.font = `800 92px ${FONT}`; g.fillText(S, 0, 5); }
    else if (t === '△' || t === '○') { tlo('#23262a'); g.fillStyle = '#fff'; g.beginPath(); if (t === '○') g.arc(0, 0, 42, 0, 7); else { g.moveTo(-46, -36); g.lineTo(46, -36); g.lineTo(0, 44); } g.fill(); }
    else if (t === 'MENU') { tlo('#f6f5f1'); g.fillStyle = CZERW; g.fillRect(-128, -64, 256, 26); g.fillStyle = '#fff'; g.font = `800 20px ${FONT}`; g.fillText('MENU', 0, -50); g.fillStyle = '#4a4c4f'; for (let k = 0; k < 9; k++) { g.fillRect(-108, -28 + k * 10, 90 + (k * 37) % 50, 4); g.fillRect(84, -28 + k * 10, 24, 4); } }
    else { tlo('#f4f3f0'); g.fillStyle = CZERW; g.font = `800 ${t === 'KASA' ? 66 : 32}px ${FONT}`; g.fillText(t, 0, 4, 240); }
    g.restore();
  }
  lista.forEach((t, i) => { if (znaki.includes(t)) return; const x = (i % kol) * 256, y = Math.floor(i / kol) * 128, brama = /^W\d$/.test(t), park = /^P\d$/.test(t), ciemna = /^(1908|WOMAN)$/.test(t), sektor = /^[A-H]\d$/.test(t), vip = /VIP|SKYBOX|LOŻA/.test(t); g.fillStyle = park ? '#0b3fa8' : ciemna ? '#141517' : t === 'GOŚCIE' ? '#2f5f94' : t === 'WYJŚCIE' ? '#0c7a3d' : brama ? '#f07f1a' : sektor ? CZERW : vip ? '#17181b' : /^\d+$/.test(t) ? '#2a2d31' : '#f3f2ee'; g.fillRect(x, y, 256, 128);
    g.fillStyle = park || ciemna || t === 'GOŚCIE' || t === 'WYJŚCIE' ? '#fff' : brama ? '#15171b' : sektor || /^\d+$/.test(t) ? '#fff' : vip ? '#d9b566' : '#15171b'; g.font = `800 ${t.length < 3 ? 92 : t.length < 6 ? 66 : 34}px ${FONT}`; g.fillText(t, x + 128, y + 67, 236); });
  return tex(c);
}
export function napisStadion() {
  const [c, g] = plotno(2048, 406); g.fillStyle = '#e9edf0'; g.textAlign = 'center'; g.textBaseline = 'middle';
  // litery przestrzenne: ciemny bok i cień na betonie, potem jasne lico
  g.font = `700 150px ${FONT}`; const pisz = (d: number) => { g.fillText('STADION MIEJSKI W ŁODZI', 1024 + d, 106 + d, 1980); g.fillText('IM. WŁADYSŁAWA KRÓLA', 1024 + d, 300 + d, 1980); };
  for (let d = 10; d > 0; d--) { g.fillStyle = d > 6 ? '#3a3b3c' : '#7d8286'; pisz(d); } g.fillStyle = '#e9edf0'; pisz(0); return tex(c);
}
/** „ŁÓDŹ” na szkle fasady zachodniej: logotyp miasta w paskach folii */
export function napisLodz() {
  const [c, g] = plotno(2048, 830); g.strokeStyle = '#fff'; g.lineWidth = 78; g.lineCap = 'butt'; const p = (d: string) => g.stroke(new Path2D(d));
  p('M95 340 L95 745 L290 745'); p('M95 480 C300 480 430 330 470 90'); p('M770 415 m-255 0 a255 255 0 1 0 510 0 a255 255 0 1 0 -510 0'); g.fillStyle = '#fff'; g.fillRect(735, 18, 78, 78);
  p('M1080 160 A255 255 0 0 1 1080 670'); p('M1920 120 L1920 330 C1600 330 1450 560 1450 790 L1960 790'); g.fillRect(1640, 18, 78, 78);
  g.globalCompositeOperation = 'destination-out'; for (let y = 0; y < 830; y += 14) g.fillRect(0, y, 2048, 4); return tex(c);
}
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

/** numery rzędów i zakresy miejsc na stopniach: czarna farba z szablonu (mostki w cyfrach), lista z buildera */
export function numeryRzedow(lista: string[], [kol, wie]: [number, number]) {
  const [c, g] = plotno(kol * 224, wie * 64); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 60px "Liberation Sans Narrow","Arial Narrow","Liberation Sans",Arial,sans-serif'; g.fillStyle = '#17181a';
  lista.forEach((t, i) => { const x = (i % kol) * 224 + 112, y = Math.floor(i / kol) * 64 + 35, k = 40, x0 = x - (t.length - 1) * k / 2; [...t].forEach((z, j) => { g.fillText(z, x0 + j * k, y); if (/[0235689]/.test(z)) g.clearRect(x0 + j * k - 2, y - 32, 4, 62); }); });
  return tex(c);
}
/** tabliczki na oparciach: biały owal, czarny numer; pole = numer, zerowe puste */
export const TABLICZKI = [10, 10] as const;
export function numeryMiejsc() {
  const [kol, wie] = TABLICZKI, [c, g] = plotno(kol * 96, wie * 64); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 38px "Liberation Sans",Arial,sans-serif';
  for (let i = 1; i < kol * wie; i++) { const x = (i % kol) * 96, y = Math.floor(i / kol) * 64; g.fillStyle = '#f7f7f4'; g.beginPath(); g.roundRect(x + 6, y + 6, 84, 52, 25); g.fill(); g.fillStyle = '#15171a'; g.fillText(String(i), x + 48, y + 34); }
  return tex(c);
}
