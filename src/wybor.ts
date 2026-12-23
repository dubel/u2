import type { Miejsca } from './krzesla';
/** Panel „Wybierz miejsce”: plan stadionu z prawdziwych pozycji krzesełek; sektor, potem krzesełko, potem widok z niego.
 *  Plan ma wschód na górze i północ po lewej, jak plan w sprzedaży biletów. */
interface Ramka { x: number; y: number; w: number; h: number }
const KOL = ['#e6e7e4', '#d5152c', '#5b626c'], $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
export class Wybor {
  private okno = $<HTMLDialogElement>('#wybor'); private cv = $<HTMLCanvasElement>('#plan'); private c = this.cv.getContext('2d')!; private opis = $('#wopis'); private sel = ['#wsektor', '#wrzad', '#wmiejsce'].map((s) => $<HTMLSelectElement>(s)); private idz = $<HTMLButtonElement>('#widz');
  private px: Float32Array; private py: Float32Array; private wsek: number[][]; private ramki: Ramka[]; private calosc: Ramka; private kadr: Ramka; private z: Ramka; private do_: Ramka; private t = 1; private sektor = -1; private nad = -1; private nadSek = -1; private wybrane = -1; private klatka = 0; private bylo = 0;
  constructor(private m: Miejsca, private nazwy: string[], private dostepne: (i: number) => boolean, private siadaj: (i: number) => void) {
    this.px = new Float32Array(m.n); this.py = new Float32Array(m.n); this.wsek = nazwy.map(() => []);
    for (let i = 0; i < m.n; i++) { this.px[i] = -m.poz[i * 4 + 1]; this.py[i] = -m.poz[i * 4]; const s = m.bilet[i * 4]; if (s < 255) this.wsek[s].push(i); }
    this.ramki = this.wsek.map((l) => this.ramka(l, 1.2)); this.calosc = this.ramka(this.wsek.flat(), 5); this.kadr = this.z = this.do_ = this.calosc;
    const [s, r, k] = this.sel; s.append(new Option('Sektor', '')); nazwy.map((n, i) => [n, i] as const).sort((a, b) => a[0].localeCompare(b[0], 'pl', { numeric: true })).forEach(([n, i]) => s.append(new Option(n, String(i))));
    s.addEventListener('change', () => this.ustawSektor(s.value === '' ? -1 : +s.value)); r.addEventListener('change', () => { this.wypelnijMiejsca(); this.wybierz(-1); }); k.addEventListener('change', () => this.wybierz(k.value === '' ? -1 : +k.value));
    this.idz.addEventListener('click', () => this.wybrane >= 0 && this.zatwierdz(this.wybrane)); $('#wcaly').addEventListener('click', () => this.ustawSektor(-1)); $('#wzamknij').addEventListener('click', () => this.okno.close());
    this.okno.addEventListener('click', (e) => { if (e.target === this.okno) this.okno.close(); });
    this.cv.addEventListener('pointermove', (e) => { const h = this.pod(e); if (h.i !== this.nad || h.s !== this.nadSek) { this.nad = h.i; this.nadSek = h.s; this.napis(); this.rysuj(); } this.cv.style.cursor = h.i >= 0 || h.s >= 0 ? 'pointer' : 'default'; });
    this.cv.addEventListener('pointerleave', () => { this.nad = this.nadSek = -1; this.napis(); this.rysuj(); });
    this.cv.addEventListener('click', (e) => { const h = this.pod(e); if (this.sektor < 0) { if (h.s >= 0) this.ustawSektor(h.s); } else if (h.i >= 0) this.wybierz(h.i, true); else if (h.s >= 0) this.ustawSektor(h.s); });
    new ResizeObserver(() => { if (this.okno.open) this.rysuj(); }).observe(this.cv);
  }
  otworz() { this.wybrane = this.nad = this.nadSek = -1; for (const o of this.sel[0].options) if (o.value !== '') o.disabled = !this.wsek[+o.value].some(this.dostepne); this.okno.showModal(); this.ustawSektor(-1, false); }
  get otwarty() { return this.okno.open; }
  nazwa(i: number) { const b = this.m.bilet, k = i * 4; return b[k] === 255 ? 'ławka rezerwowych' : `${this.pelna(b[k])}, rząd ${b[k + 1]}, miejsce ${b[k + 2]}`; }
  private pelna(s: number) { const n = this.nazwy[s]; return /^[A-H]\d$|^VIP$/.test(n) ? `Sektor ${n}` : n === 'Prezydencka' ? 'Loża prezydencka' : n; }
  private ramka(l: number[], m: number): Ramka { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const i of l) { a = Math.min(a, this.px[i]); c = Math.max(c, this.px[i]); b = Math.min(b, this.py[i]); d = Math.max(d, this.py[i]); } return { x: a - m, y: b - m, w: c - a + 2 * m, h: d - b + 2 * m }; }
  private ustawSektor(s: number, ruch = true) {
    this.sektor = s; this.wybrane = this.nad = this.nadSek = -1; this.sel[0].value = s < 0 ? '' : String(s); const r = this.sel[1]; r.length = 0; r.append(new Option('Rząd', '')); r.disabled = s < 0;
    if (s >= 0) for (const v of [...new Set(this.wsek[s].filter(this.dostepne).map((i) => this.m.bilet[i * 4 + 1]))].sort((a, b) => a - b)) r.append(new Option(`Rząd ${v}`, String(v)));
    this.wypelnijMiejsca(); $<HTMLButtonElement>('#wcaly').disabled = s < 0; this.z = { ...this.kadr }; this.do_ = s < 0 ? this.calosc : this.ramki[s]; this.t = ruch && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1; if (this.t === 1) this.kadr = this.do_; this.bylo = performance.now(); this.napis(); this.rysuj();
  }
  private wypelnijMiejsca() { const [, r, k] = this.sel; k.length = 0; k.append(new Option('Miejsce', '')); k.disabled = r.value === ''; if (!k.disabled) for (const i of this.wsek[this.sektor].filter((i) => this.m.bilet[i * 4 + 1] === +r.value).sort((a, b) => this.m.bilet[a * 4 + 2] - this.m.bilet[b * 4 + 2])) k.append(new Option(`Miejsce ${this.m.bilet[i * 4 + 2]}`, String(i))); }
  private wybierz(i: number, zPlanu = false) {
    if (zPlanu && i === this.wybrane) return this.zatwierdz(i); this.wybrane = i; if (i >= 0 && zPlanu) { const s = this.m.bilet[i * 4]; if (s !== this.sektor) this.ustawSektor(s); this.wybrane = i; this.sel[1].value = String(this.m.bilet[i * 4 + 1]); this.wypelnijMiejsca(); this.sel[2].value = String(i); } this.napis(); this.rysuj();
  }
  private zatwierdz(i: number) { this.okno.close(); this.siadaj(i); }
  private napis() { const i = this.nad >= 0 ? this.nad : this.wybrane; this.idz.disabled = this.wybrane < 0; this.opis.textContent = i >= 0 ? this.nazwa(i) : this.nadSek >= 0 && this.nadSek !== this.sektor ? `${this.pelna(this.nadSek)}: ${this.wsek[this.nadSek].length} miejsc` : this.sektor < 0 ? 'Wybierz sektor na planie albo z listy.' : `${this.pelna(this.sektor)}: ${this.wsek[this.sektor].length} miejsc. Wskaż krzesełko.`; }
  private skala() { const w = this.cv.clientWidth, h = this.cv.clientHeight, k = Math.min(w / this.kadr.w, h / this.kadr.h); return { k, x: w / 2 - (this.kadr.x + this.kadr.w / 2) * k, y: h / 2 - (this.kadr.y + this.kadr.h / 2) * k, w, h }; }
  /** krzesełko pod wskaźnikiem (w przybliżeniu na sektor) i jego sektor */
  private pod(e: PointerEvent | MouseEvent) {
    const q = this.cv.getBoundingClientRect(), s = this.skala(), x = (e.clientX - q.left - s.x) / s.k, y = (e.clientY - q.top - s.y) / s.k; let id = -1, wl = -1, d2 = Math.max(this.sektor < 0 ? 1.6 : .5, 9 / s.k) ** 2, w2 = Math.max(.5, 12 / s.k) ** 2;
    for (let i = 0; i < this.m.n; i++) { const b = this.m.bilet[i * 4]; if (b === 255 || !this.dostepne(i)) continue; const d = (this.px[i] - x) ** 2 + (this.py[i] - y) ** 2; if (d < d2) { d2 = d; id = i; } if (b === this.sektor && d < w2) { w2 = d; wl = i; } }
    if (wl >= 0) id = wl;      // wybrany sektor ma pierwszeństwo: prasa siedzi nad lożami
    const sek = id < 0 ? -1 : this.m.bilet[id * 4]; return { i: this.sektor >= 0 && sek === this.sektor ? id : -1, s: sek };
  }
  private rysuj() { if (!this.klatka) this.klatka = requestAnimationFrame((t) => { this.klatka = 0; this.maluj(t); }); }
  private maluj(t: number) {
    if (this.t < 1) { this.t = Math.min(1, this.t + Math.max(0, t - this.bylo) / 420); this.bylo = t; const u = 1 - (1 - this.t) ** 3, a = this.z, b = this.do_, l = (p: number, q: number) => p + (q - p) * u; this.kadr = { x: l(a.x, b.x), y: l(a.y, b.y), w: l(a.w, b.w), h: l(a.h, b.h) }; this.rysuj(); }
    const d = Math.min(2, devicePixelRatio), s = this.skala(), c = this.c; if (this.cv.width !== Math.round(s.w * d) || this.cv.height !== Math.round(s.h * d)) { this.cv.width = Math.round(s.w * d); this.cv.height = Math.round(s.h * d); }
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.cv.width, this.cv.height); c.setTransform(d * s.k, 0, 0, d * s.k, d * s.x, d * s.y);
    c.fillStyle = '#3d7a26'; c.fillRect(-56, -37, 112, 74); c.strokeStyle = '#ffffffb0'; c.lineWidth = .3; c.strokeRect(-52.5, -34, 105, 68); c.beginPath(); c.moveTo(0, -34); c.lineTo(0, 34); c.moveTo(9.15, 0); c.arc(0, 0, 9.15, 0, 7); c.stroke(); for (const k of [-1, 1]) c.strokeRect(k < 0 ? -52.5 : 36, -20.16, 16.5, 40.32);
    const blisko = s.k > 14, m = this.m;
    for (let g = 0; g < this.nazwy.length; g++) {
      const wyb = g === this.sektor, r = this.ramki[g]; if ((r.x + r.w) * s.k + s.x < 0 || r.x * s.k + s.x > s.w || (r.y + r.h) * s.k + s.y < 0 || r.y * s.k + s.y > s.h) continue;
      const jest = this.wsek[g].some(this.dostepne); c.globalAlpha = !jest ? .16 : this.sektor >= 0 && !wyb ? .32 : this.nadSek >= 0 && this.nadSek !== g && this.sektor < 0 ? .6 : 1;
      for (const i of this.wsek[g]) { const x = this.px[i], y = this.py[i], a = m.poz[i * 4 + 3], cel = i === this.nad || i === this.wybrane; if (cel) continue; c.fillStyle = KOL[m.dane[i * 4]]; if (blisko && wyb) { c.save(); c.translate(x, y); c.rotate(-a - Math.PI / 2); c.beginPath(); c.roundRect(-.22, -.2, .44, .4, .09); c.fill(); c.restore(); } else c.fillRect(x - .21, y - .21, .42, .42); }
    }
    c.globalAlpha = 1; c.textAlign = 'center'; c.textBaseline = 'middle';
    if (this.sektor < 0) for (let g = 0; g < this.nazwy.length; g++) { const n = this.nazwy[g]; if (!/^[A-H]\d$|^VIP$/.test(n) || n === 'D5') continue; const l = this.wsek[g]; let x = 0, y = 0; for (const i of l) { x += this.px[i]; y += this.py[i]; } x /= l.length; y /= l.length; c.font = `700 ${Math.max(3.6, 12 / s.k)}px "Liberation Sans", Arial, sans-serif`; const w = c.measureText(n).width + 2; c.fillStyle = g === this.nadSek ? '#d5152c' : '#12161ce6'; c.beginPath(); c.roundRect(x - w / 2, y - 2.6, w, 5.2, 1.2); c.fill(); c.fillStyle = '#f4f3ef'; c.fillText(n, x, y + .2); }
    for (const i of [this.wybrane, this.nad]) if (i >= 0) { c.fillStyle = i === this.wybrane ? '#ffd21f' : '#7fd0ff'; c.strokeStyle = '#12161c'; c.lineWidth = .06; c.save(); c.translate(this.px[i], this.py[i]); c.rotate(-m.poz[i * 4 + 3] - Math.PI / 2); c.beginPath(); c.roundRect(-.27, -.26, .54, .52, .1); c.fill(); c.stroke(); c.restore(); }
    if (this.sektor >= 0 && s.k > 20) {                       // numery: rzędy z boku, miejsca na krzesełkach
      c.fillStyle = '#12161c'; c.font = '700 .23px "Liberation Sans", Arial, sans-serif'; for (const i of this.wsek[this.sektor]) { if (m.dane[i * 4]) c.fillStyle = '#fff'; else c.fillStyle = '#12161c'; if (i === this.nad || i === this.wybrane) c.fillStyle = '#12161c'; c.fillText(String(m.bilet[i * 4 + 2]), this.px[i], this.py[i] + .01); }
    }
  }
}
