import * as THREE from 'three';
/** telefon albo tablet: mniejsze tekstury i mniejszy obraz dymu, bo Safari na iOS zabija kartę po przekroczeniu limitu pamięci */
export const TELEFON = matchMedia('(pointer: coarse)').matches;
/** Wczytuje teksturę; na telefonie najdłuższy bok zmniejsza do `bok` pikseli, a płótno zwalnia po wysłaniu do GPU. */
export async function wczytaj(url: string, bok = 4096, srgb = true, aniso = 8) {
  let t: THREE.Texture = await new THREE.TextureLoader().loadAsync(url); const o = t.image as HTMLImageElement, s = bok / Math.max(o.width, o.height);
  if (TELEFON && s < 1) { const c = document.createElement('canvas'); c.width = Math.round(o.width * s); c.height = Math.round(o.height * s); const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(o, 0, 0, c.width, c.height); t.dispose(); t = new THREE.CanvasTexture(c); t.onUpdate = () => { c.width = c.height = 0; t.onUpdate = null; }; }
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t;
}
