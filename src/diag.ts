import type * as THREE from 'three';
import type { Oprawa } from './oprawa';
/** Autotest na urządzeniu (`?diag`): każdy krok w świeżo wczytanej stronie, wynik po utracie kontekstu zostaje w sessionStorage. Na końcu tabela do zrzutu ekranu. */
interface Scena { noc: () => void; kibice: () => Promise<void>; oprawa: () => Promise<void>; oprawaObiekt: Oprawa; renderer: THREE.WebGLRenderer }
const KROKI: [string, (s: Scena) => unknown][] = [
  ['dzień', () => 0], ['noc', (s) => s.noc()], ['dzień, kibice', (s) => s.kibice()], ['noc, kibice', async (s) => { s.noc(); await s.kibice(); }],
  ['dzień, oprawa', (s) => s.oprawa()], ['noc, oprawa bez kartonów', async (s) => { s.noc(); await s.oprawa(); s.oprawaObiekt.kart.visible = false; }],
  ['noc, oprawa bez płachty', async (s) => { s.noc(); await s.oprawa(); s.oprawaObiekt.pl.visible = false; }], ['noc, oprawa', async (s) => { s.noc(); await s.oprawa(); }]
];
interface Stan { wyniki: string[]; trwa: number }   // trwa: chwila startu bieżącego kroku, 0 poza krokiem
const KLUCZ = 'sk-diag', SEKUNDY = 8;
const czytaj = (): Stan => JSON.parse(sessionStorage.getItem(KLUCZ) ?? '{"wyniki":[],"trwa":0}') as Stan, pisz = (s: Stan) => sessionStorage.setItem(KLUCZ, JSON.stringify(s));
function koniec(wynik: string) { const s = czytaj(); if (!s.trwa) return; s.wyniki.push(wynik); s.trwa = 0; pisz(s); location.reload(); }
const sekundy = (s: Stan) => ((Date.now() - s.trwa) / 1000).toFixed(1);
/** zdarzenie webglcontextlost w trybie autotestu */
export function diagUtrata() { const s = czytaj(); if (s.trwa) koniec(`UTRATA KONTEKSTU po ${sekundy(s)} s`); else { s.wyniki.push('UTRATA KONTEKSTU przy wczytywaniu'); pisz(s); location.reload(); } }
export async function diag(sc: Scena) {
  const s = czytaj(); if (s.trwa) { s.wyniki.push('STRONA ZABITA przez przeglądarkę'); s.trwa = 0; pisz(s); }
  const pole = document.createElement('pre'); pole.id = 'diag'; pole.style.cssText = 'position:fixed;inset:0 0 auto 0;z-index:99;margin:0;padding:60px 16px 16px;background:#0b0e13e6;color:#fff;font:13px/1.6 monospace;white-space:pre-wrap;pointer-events:none'; document.body.append(pole);
  const i = s.wyniki.length, c = sc.renderer.domElement, tabela = () => KROKI.map(([n], k) => `${k + 1}. ${n}: ${s.wyniki[k] ?? (k === i ? 'trwa…' : '-')}`).join('\n');
  if (i >= KROKI.length) { pole.textContent = `AUTOTEST ZAKOŃCZONY, zrób zrzut ekranu\n${tabela()}\n${c.width}×${c.height}\n${navigator.userAgent}`; sessionStorage.removeItem(KLUCZ); return; }
  pole.textContent = `AUTOTEST ${i + 1}/${KROKI.length}, nie dotykaj ekranu\n${tabela()}`; await new Promise((r) => setTimeout(r, 1500));
  s.trwa = Date.now(); pisz(s);
  try { await KROKI[i][1](sc); } catch (e) { koniec(`BŁĄD ${String(e)}`); return; }
  let klatki = 0; const t0 = performance.now(), licz = () => { klatki++; if (performance.now() - t0 < SEKUNDY * 1000) requestAnimationFrame(licz); else koniec(`ok, ${(klatki / SEKUNDY).toFixed(0)} kl./s`); }; requestAnimationFrame(licz);
}
