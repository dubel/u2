import * as THREE from 'three';
const plotno = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!] as const; };
/** Płótno jest zwalniane po wysłaniu do GPU: Safari na iOS ma wspólny limit pamięci płócien. */
function tex(c: HTMLCanvasElement) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.flipY = false; t.onUpdate = () => { c.width = c.height = 0; t.onUpdate = null; }; return t; }
/** UV z Blendera (glTF: v odwrócone) — rysujemy normalnie, bez flipY */
const BIEL = '#f4f4f2', CZERW = '#d5152c', FONT = '"Montserrat","Futura","Century Gothic","Liberation Sans",Arial,sans-serif';

/** herb ŁKS: ścieżki odrysowane z wzoru klubowego, pole 1000 x 1000; te same w tools/kit.py (herb jako siatka), zmieniaj razem */
const HERB = ['M461 86H543V187H461Z', 'M322 196H660C658 232 648 256 628 276H345C318 276 306 284 306 302C306 316 309 328 315 340V436L271 404C240 370 226 340 226 302C226 240 268 198 322 196Z',
  'M669 196H751C748 280 716 336 657 372C748 402 806 520 811 611H728C716 500 652 436 543 421V611H461V285H543V326C626 310 664 268 669 196Z', 'M323 339H405V564L323 504Z', 'M412 413L451 441V540L412 511Z',
  'M244 457L448 608V707L244 557Z', 'M323 628L405 688V717H323Z', 'M551 517L640 582C672 616 685 648 685 690C685 750 640 802 592 808H183L215 726H581C598 716 605 704 605 688V672C605 658 600 648 586 639L551 614Z', 'M323 817H403V834H691V916H323Z'];
function znakHerbu(g: CanvasRenderingContext2D, x: number, y: number, bok: number, kolor: string) { g.save(); g.translate(x - bok / 2, y - bok / 2); g.scale(bok / 1000, bok / 1000); g.fillStyle = kolor; for (const d of HERB) g.fill(new Path2D(d)); g.restore(); }
export function baner() { const [c, g] = plotno(512, 704); g.fillStyle = '#b3101f'; g.fillRect(0, 0, 512, 704); g.fillStyle = '#8d0b17'; g.fillRect(0, 0, 512, 26); g.fillRect(0, 678, 512, 26); znakHerbu(g, 256, 350, 520, '#d9b566'); return tex(c); }
/** biała flaga klubowa z czerwoną przeplatanką, proporcje płata 1,62 x 2,6 m */
export function flagaHerb() { const [c, g] = plotno(512, 822); g.fillStyle = '#f1f1ef'; g.fillRect(0, 0, 512, 822); znakHerbu(g, 256, 411, 470, '#c4121f'); return tex(c); }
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
  const znaki = lista.filter((t) => /^[#<=!△○]|^EWAKUACJA$|^(MENU|KASA|SEKTOR RODZINNY)$/.test(t));
  for (const t of znaki) {
    const i = lista.indexOf(t), x = (i % kol) * 256, y = Math.floor(i / kol) * 128, S = t.slice(1); g.save(); g.beginPath(); g.rect(x, y, 256, 128); g.clip(); g.translate(x + 128, y + 64);
    const tlo = (k: string) => { g.fillStyle = k; g.fillRect(-128, -64, 256, 128); };
    if (t[0] === '#') { g.fillStyle = '#17181a'; g.font = `800 112px ${FONT}`; g.fillText(S, 0, 6); }
    else if (t[0] === '<') { tlo('#f4f3f0'); g.scale(.5, 1); g.fillStyle = CZERW; g.font = `800 92px ${FONT}`; g.fillText(S, 0, 5); for (const d of [-1, 1]) { g.beginPath(); g.moveTo(d * 128, -30); g.lineTo(d * 170, 0); g.lineTo(d * 128, 30); g.fill(); g.fillRect(d > 0 ? 92 : -132, -9, 40, 18); g.fillRect(d * 214 - 2, -64, 4, 128); } }
    else if (t[0] === '=') { tlo('#f4f3f0'); g.fillStyle = CZERW; g.font = `800 92px ${FONT}`; g.fillText(S, 0, 5); }
    else if (t[0] === '!') { tlo('#0c7a3d'); g.fillStyle = '#fff'; g.font = `800 ${S.length > 2 ? 84 : 98}px ${FONT}`; g.fillText(S, 0, 6); }
    else if (t === 'EWAKUACJA') {      // biała tabliczka z napisem, obok zielone pole ze znakiem biegnącego i strzałką
      tlo('#f4f5f2'); g.fillStyle = '#0c7a3d'; g.fillRect(38, -64, 90, 128); g.font = `800 28px ${FONT}`; g.fillText('WYJŚCIE', -45, -18, 150); g.fillText('EWAKUACYJNE', -45, 20, 150);
      g.strokeStyle = g.fillStyle = '#fff'; g.lineCap = g.lineJoin = 'round'; g.lineWidth = 8; g.beginPath(); g.arc(88, -46, 8, 0, 7); g.fill();
      for (const l of [[82, -30, 76, -4], [82, -28, 100, -18, 110, -26], [80, -28, 62, -22, 58, -8], [76, -4, 92, 8, 88, 28], [76, -4, 68, 14, 50, 18]]) { g.beginPath(); g.moveTo(l[0], l[1]); for (let k = 2; k < l.length; k += 2) g.lineTo(l[k], l[k + 1]); g.stroke(); }
      g.lineWidth = 6; g.beginPath(); g.moveTo(58, 46); g.lineTo(106, 46); g.moveTo(94, 37); g.lineTo(106, 46); g.lineTo(94, 55); g.stroke();
    }
    else if (t === '△' || t === '○') { tlo('#23262a'); g.fillStyle = '#fff'; g.beginPath(); if (t === '○') g.arc(0, 0, 42, 0, 7); else { g.moveTo(-46, -36); g.lineTo(46, -36); g.lineTo(0, 44); } g.fill(); }
    else if (t === 'MENU') { tlo('#f6f5f1'); g.fillStyle = CZERW; g.fillRect(-128, -64, 256, 26); g.fillStyle = '#fff'; g.font = `800 20px ${FONT}`; g.fillText('MENU', 0, -50); g.fillStyle = '#4a4c4f'; for (let k = 0; k < 9; k++) { g.fillRect(-108, -28 + k * 10, 90 + (k * 37) % 50, 4); g.fillRect(84, -28 + k * 10, 24, 4); } }
    else { tlo('#f4f3f0'); g.fillStyle = CZERW; g.font = `800 ${t === 'KASA' ? 66 : 32}px ${FONT}`; g.fillText(t, 0, 4, 240); }
    g.restore();
  }
  lista.forEach((t, i) => { if (znaki.includes(t)) return; const x = (i % kol) * 256, y = Math.floor(i / kol) * 128, brama = /^W\d$/.test(t), park = /^P\d$/.test(t), ciemna = /^(1908|WOMAN)$/.test(t), sektor = /^[A-H]\d$/.test(t), vip = /VIP|SKYBOX|LOŻA/.test(t); g.fillStyle = park ? '#0b3fa8' : ciemna ? '#141517' : t === 'GOŚCIE' ? '#2f5f94' : t === 'WYJŚCIE' ? '#0c7a3d' : brama ? '#f07f1a' : sektor ? CZERW : vip ? '#17181b' : /^\d+$/.test(t) ? '#2a2d31' : '#f3f2ee'; g.fillRect(x, y, 256, 128);
    g.fillStyle = park || ciemna || t === 'GOŚCIE' || t === 'WYJŚCIE' ? '#fff' : brama ? '#15171b' : sektor || /^\d+$/.test(t) ? '#fff' : vip ? '#d9b566' : '#15171b'; g.font = `800 ${t.length < 3 ? 92 : t.length < 6 ? 66 : 34}px ${FONT}`; g.fillText(t, x + 128, y + 67, 236);
    if (t === 'MEDIA') { g.fillStyle = '#5fae3a'; g.beginPath(); g.moveTo(x, y + 100); g.quadraticCurveTo(x + 128, y + 134, x + 256, y + 100); g.lineTo(x + 256, y + 128); g.lineTo(x, y + 128); g.fill(); } });
  return tex(c);
}
export function napisStadion() {
  const [c, g] = plotno(2048, 406); g.fillStyle = '#e9edf0'; g.textAlign = 'center'; g.textBaseline = 'middle';
  // litery przestrzenne: ciemny bok i cień na betonie, potem jasne lico
  g.font = `700 150px ${FONT}`; const pisz = (d: number) => { g.fillText('STADION MIEJSKI W ŁODZI', 1024 + d, 106 + d, 1980); g.fillText('IM. WŁADYSŁAWA KRÓLA', 1024 + d, 300 + d, 1980); };
  for (let d = 10; d > 0; d--) { g.fillStyle = d > 6 ? '#3a3b3c' : '#7d8286'; pisz(d); } g.fillStyle = '#e9edf0'; pisz(0); return tex(c);
}
/** tablice pamiątkowe przy wejściu MEDIA: przerysowane ze zdjęć (Wikimedia Commons), pole 1024 x 752 bez ramki */
const ZLOTO = '#dcb765', SZERYF = '"Century Schoolbook","Georgia","Times New Roman","Liberation Serif",serif';
function granit(tlo: [number, number, number], ziarno: number, iskry: number) {
  const [c, g] = plotno(1024, 752), d = g.createImageData(1024, 752); let r = 7; const los = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < d.data.length; i += 4) { const x = (los() - .5) * ziarno + (los() < iskry ? 70 : 0); for (let k = 0; k < 3; k++) d.data[i + k] = tlo[k] + x; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0); return [c, g] as const;
}
/** wiersz rozciągnięty dokładnie od x0 do x1; h: wysokość wersalika */
function wiersz(g: CanvasRenderingContext2D, t: string, x0: number, x1: number, y: number, h: number) {
  g.save(); g.font = `700 ${h / .68}px ${SZERYF}`; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.translate(x0, y); g.scale((x1 - x0) / g.measureText(t).width, 1);
  g.fillStyle = 'rgba(0,0,0,.55)'; g.fillText(t, 2, 2); g.fillStyle = ZLOTO; g.fillText(t, 0, 0); g.restore();
}
function sruby(g: CanvasRenderingContext2D, kolor: string) {
  for (const x of [41, 983]) for (const y of [41, 711]) { const s = g.createRadialGradient(x - 6, y - 6, 2, x, y, 20); s.addColorStop(0, '#fff0c8'); s.addColorStop(.35, kolor); s.addColorStop(1, '#3a2a14'); g.fillStyle = s; g.beginPath(); g.arc(x, y, 20, 0, 7); g.fill(); }
}
function wielokat(g: CanvasRenderingContext2D, p: number[], kolor: string) { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fillStyle = kolor; g.fill(); }
export function tablica2015() {
  const [c, g] = granit([74, 84, 96], 46, 0); g.lineJoin = 'round';
  // skrzyżowane flagi: biało-czerwona i biało-czerwono-biała
  wielokat(g, [449, 74, 424, 88, 410, 124, 392, 132, 388, 160, 402, 186, 424, 152, 452, 128, 474, 122], '#eef0f2'); wielokat(g, [474, 122, 452, 128, 424, 152, 402, 186, 402, 232, 424, 200, 440, 194, 452, 162, 490, 156], '#c3202c');
  wielokat(g, [581, 74, 610, 90, 624, 126, 642, 136, 645, 162, 632, 194, 634, 234, 610, 200, 594, 192, 580, 164, 541, 156, 557, 120], '#eef0f2'); wielokat(g, [566, 100, 588, 106, 606, 142, 638, 178, 633, 208, 612, 186, 596, 160, 582, 132, 559, 118], '#c3202c');
  for (const [a, b] of [[451, 541], [580, 492]]) { g.strokeStyle = ZLOTO; g.lineWidth = 8; g.beginPath(); g.moveTo(a, 58); g.lineTo(b, 208); g.stroke(); g.fillStyle = ZLOTO; g.beginPath(); g.arc(a, 53, 8, 0, 7); g.fill(); }
  wiersz(g, 'ŁÓDŹ - 2015', 645, 920, 112, 35); wiersz(g, 'W hołdzie wszystkim zmarłym kibicom', 45, 987, 304, 38); wiersz(g, 'Łódzkiego Klubu Sportowego.', 152, 883, 362, 38);
  wiersz(g, 'Kto żyje w sercach tych, którzy pozostają,', 143, 892, 491, 28); wiersz(g, 'nie umiera.', 419, 622, 535, 28);
  // rytowane zarysy: herb Łodzi z łodzią i wiosłem, obok herb klubu w kole
  g.strokeStyle = g.fillStyle = '#a9b0b8'; g.lineWidth = 4; g.stroke(new Path2D('M232 588L226 550L108 575L134 688Q138 700 152 698Q188 688 201 702Q212 686 243 680'));
  for (let k = 0; k < 4; k++) g.stroke(new Path2D(`M${124 + k * 7} ${602 + k * 9}L${150 + k * 4} ${630 + k * 7}L${212 + k * 2} ${617 + k * 7}L${223 + k * 2} ${590 + k * 9}`));
  g.lineWidth = 7; g.stroke(new Path2D('M194 590L158 668')); g.lineWidth = 4; g.beginPath(); g.arc(299, 625, 75, 0, 7); g.stroke(); g.save(); g.translate(299, 625); g.rotate(.2); znakHerbu(g, 0, 0, 122, '#a9b0b8'); g.restore();
  sruby(g, '#a98538'); return tex(c);
}
export function tablica1988() {
  const [c, g] = granit([31, 36, 44], 30, .012);
  wiersz(g, 'DZIAŁACZOM ı ZAWODNIKOM', 36, 982, 130, 51); wiersz(g, 'ŁÓDZKIEGO KLUBU SPORTOWEGO', 36, 982, 194, 43); wiersz(g, 'KTÓRZY ODESZLI OD NAS NA ZAWSZE', 36, 982, 246, 35);
  wiersz(g, 'W HISTORII KLUBU ı NASZEJ PAMIĘCI', 36, 971, 298, 33); wiersz(g, 'ŻYĆ BĘDĄ WIECZNIE', 398, 975, 350, 33); wiersz(g, 'CZEŚĆ ICH PAMIĘCI', 457, 972, 477, 33); wiersz(g, 'SENIORZY', 645, 915, 583, 33); wiersz(g, 'ŁÓDŹ-1988', 104, 368, 672, 33);
  // dawny znak klubu: litery i flaga w kole, dookoła wieniec z iksami u góry i u dołu
  g.save(); g.translate(206, 482); g.fillStyle = '#15181d'; g.beginPath(); g.arc(0, 0, 109, 0, 7); g.fill(); g.strokeStyle = ZLOTO; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 79, 0, 7); g.stroke();
  for (let i = 0; i < 14; i++) { if (i % 7 === 0) continue; g.save(); g.rotate(i * Math.PI / 7); g.translate(0, -94); g.rotate(i < 7 ? .25 : -.25); g.fillStyle = ZLOTO; g.beginPath(); g.ellipse(0, 0, 19, 9, 0, 0, 7); g.fill(); g.fillStyle = '#15181d'; g.fillRect(-11, -1, 22, 2); g.restore(); }
  for (const s of [-1, 1]) { g.lineWidth = 7; g.beginPath(); g.moveTo(-13, s * 105); g.lineTo(13, s * 84); g.moveTo(13, s * 105); g.lineTo(-13, s * 84); g.stroke(); }
  wiersz(g, 'ŁKS', -56, 62, 2, 48); g.strokeStyle = ZLOTO; g.lineWidth = 6; g.beginPath(); g.moveTo(-64, -12); g.lineTo(-18, 74); g.stroke();
  wielokat(g, [-60, -6, -28, 6, 6, 0, 36, 6, 50, 54, 18, 58, -8, 50, -30, 56], ZLOTO); wielokat(g, [-54, -2, -28, 10, 6, 4, 33, 9, 45, 51, 18, 54, -8, 46, -29, 51], '#eceae4'); wielokat(g, [-46, 14, -24, 24, 8, 18, 37, 23, 41, 37, 12, 40, -10, 32, -35, 39], '#c8696a');
  g.restore(); sruby(g, '#a8693f'); return tex(c);
}
/** szyld nad schodami Atlas Areny: niebieska belka, białe litery przestrzenne, romb z czerwonym grotem (odrysowane ze zdjęcia) */
export function szyldAtlas() {
  const [c, g] = plotno(1480, 248); g.fillStyle = '#17399a'; g.fillRect(0, 0, 1480, 248); g.textAlign = 'center'; g.textBaseline = 'middle';
  const slowo = (t: string, x: number, y: number, h: number, szer: number) => { g.save(); g.translate(x, y); g.font = `italic 900 ${h}px "Arial Narrow","Liberation Sans Narrow",Impact,Arial,sans-serif`; g.scale(szer / g.measureText(t).width, 1); for (let d = 7; d >= 0; d--) { g.fillStyle = d ? '#8f98ad' : '#f7f8f8'; g.fillText(t, d, d * .7); } g.restore(); };
  slowo('ATLAS', 298, 134, 262, 520); slowo('ARENA', 1182, 134, 262, 520);
  const romb = (r: number, k: string) => wielokat(g, [740, 124 - r, 740 + r * 1.12, 124, 740, 124 + r, 740 - r * 1.12, 124], k); romb(122, '#f7f8f8'); romb(108, '#17399a'); wielokat(g, [740, 22, 806, 82, 740, 66, 674, 82], '#d8202c'); slowo('ATLAS', 740, 132, 84, 168); return tex(c);
}
/** numery wejść Atlas Areny, 26 pól obok siebie */
export function numeryWejsc() {
  const [c, g] = plotno(26 * 78, 94); g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i < 26; i++) { g.fillStyle = '#e06a1e'; g.fillRect(i * 78, 0, 78, 94); g.fillStyle = '#16181b'; g.font = `800 14px ${FONT}`; g.fillText('WEJŚCIE', i * 78 + 39, 14, 70); g.font = `800 58px ${FONT}`; g.fillText(`${i + 1}`, i * 78 + 39, 58, 70); } return tex(c);
}
/** podświetlane tabliczki nad okienkami kas */
export function szyldyKas() {
  const [c, g] = plotno(512, 9 * 168); g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i < 9; i++) { g.fillStyle = '#a9c9ac'; g.fillRect(0, i * 168, 512, 168); g.fillStyle = '#1b2a22'; g.font = `600 112px ${FONT}`; g.fillText(`KASA ${i + 1}`, 256, i * 168 + 90, 470); } return tex(c);
}
/** szyldy wjazdów 3 i 4: w wierszu biała tablica „BRAMA GATE” (3/4 szerokości) i niebieska tabliczka „WJAZD” */
export function szyldyBram() {
  const [c, g] = plotno(1024, 512); g.textBaseline = 'middle';
  [3, 4].forEach((n, i) => { const y = i * 256; g.fillStyle = '#eef0f1'; g.fillRect(0, y, 768, 256);
    const s = g.createLinearGradient(470, 0, 768, 0); s.addColorStop(0, '#cfe3ec'); s.addColorStop(.35, '#8fc6dd'); s.addColorStop(1, '#5fa9cb'); wielokat(g, [560, y, 768, y, 768, y + 256, 480, y + 256], '#8fc6dd'); g.fillStyle = s; g.globalCompositeOperation = 'source-atop'; g.beginPath(); g.moveTo(560, y); g.lineTo(768, y); g.lineTo(768, y + 256); g.lineTo(480, y + 256); g.fill(); g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#4f9fd0'; g.fillRect(24, y + 34, 100, 52); g.fillStyle = '#8bbf4a'; g.fillRect(24, y + 102, 100, 52); g.fillStyle = '#c94a55'; g.fillRect(24, y + 170, 100, 52);
    g.textAlign = 'center'; g.fillStyle = '#26313c'; g.font = `800 104px ${FONT}`; g.fillText('BRAMA', 318, y + 78, 350); g.fillText('GATE', 318, y + 182, 260); g.fillStyle = '#fff'; g.font = `800 220px ${FONT}`; g.fillText(`${n}`, 650, y + 138);
    g.fillStyle = '#1d3f9b'; g.fillRect(768, y, 256, 256); g.fillStyle = '#fff'; g.font = `800 66px ${FONT}`; g.fillText('WJAZD', 896, y + 66, 220); g.font = `800 130px ${FONT}`; g.fillText(`${n}`, 896, y + 168); });
  return tex(c);
}
/** napisy dworca: górna połowa niebieski „Łódź Kaliska” ze znakiem PKP na elewacji z miedzi, dolna biały napis na granatowej tablicy pawilonu */
export function szyldyDworca() {
  const [c, g] = plotno(1024, 256); g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#2f5fd0'; g.beginPath(); g.moveTo(34, 18); g.lineTo(216, 18); g.lineTo(244, 64); g.lineTo(216, 110); g.lineTo(34, 110); g.lineTo(6, 64); g.fill();
  g.font = `800 82px ${FONT}`; g.fillText('Łódź Kaliska', 280, 66, 730); g.fillStyle = '#fff'; g.font = `800 70px ${FONT}`; g.fillText('PKP', 44, 67, 160); g.textAlign = 'center'; g.font = `800 92px ${FONT}`; g.fillText('ŁÓDŹ KALISKA', 512, 196, 960); return tex(c);
}
/** znak na bandach boiska treningowego: gwiazdka, herb w kole i „ŁKS Łódź” (kształty liter odrysowane ze zdjęcia, bez czcionki); liczy się tylko alfa.
 *  Jednostka: 1/100 wysokości wersalika; pole 6,2 x 1,55 m, znak 836 jednostek = 6 m */
export function bandaTreningowa() {
  const [c, g] = plotno(2048, 512), J = 6 / 836, S = 2048 / 6.2 * J; g.setTransform(S, 0, 0, S, 0, 0); g.fillStyle = g.strokeStyle = '#fff'; const cy = 118;
  g.beginPath(); g.arc(75, cy, 75, 0, 7); g.fill(); g.globalCompositeOperation = 'destination-out'; znakHerbu(g, 75, cy, 134, '#000'); g.globalCompositeOperation = 'source-over';
  g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 5.6 : 14; g.lineTo(75 + r * Math.cos(a), cy - 98 + r * Math.sin(a)); } g.fill();
  const L = (x: number, d: (p: Path2D) => void) => { const p = new Path2D(); d(p); g.save(); g.translate(x, cy + 50); g.scale(1, -1); g.fill(p); g.restore(); };                    // y w górę od linii pisma
  const w = (p: Path2D, ...q: number[]) => { p.moveTo(q[0], q[1]); for (let i = 2; i < q.length; i += 2) p.lineTo(q[i], q[i + 1]); p.closePath(); };
  const l = (p: Path2D) => { w(p, 12, 0, 70, 0, 70, 21, 35, 21, 35, 100, 12, 100); }, kreska = (p: Path2D) => w(p, 0, 30, 0, 50, 56, 74, 56, 54), akut = (p: Path2D, x: number) => w(p, x - 12, 85, x + 9, 85, x + 27, 106, x + 2, 106);
  const linia = (x: number, d: string, gr: number) => { g.save(); g.translate(x, cy + 50); g.scale(1, -1); g.lineWidth = gr; g.stroke(new Path2D(d)); g.restore(); };
  for (const x of [196, 492]) { L(x, l); L(x, kreska); }
  L(280, (p) => w(p, 0, 0, 23, 0, 23, 27, 33, 38, 57, 0, 84, 0, 48, 55, 82, 100, 55, 100, 23, 58, 23, 100, 0, 100));
  linia(372, 'M67 75C61 86 51 90.500 40 90.500C24 90.500 15 82 15 72C15 58 29 55 41 52C56 48.500 67 43 67 29C67 16 55 9.500 40 9.500C25 9.500 14 17 8 29', 22);
  linia(590, 'M50 38A28.500 28.500 0 1 0 -7 38A28.500 28.500 0 1 0 50 38', 22); L(590, (p) => akut(p, 20));
  linia(680, 'M50 38A28.500 28.500 0 1 0 -7 38A28.500 28.500 0 1 0 50 38', 22); L(680, (p) => w(p, 41, 0, 63, 0, 63, 106, 41, 106));
  L(754, (p) => { w(p, 0, 0, 62, 0, 62, 20, 30, 20, 62, 60, 62, 76, 2, 76, 2, 56, 32, 56, 0, 16); }); L(754, (p) => akut(p, 30));
  return tex(c);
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
