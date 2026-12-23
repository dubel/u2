"""Ortofotomapa GUGiK (dane otwarte) przepróbkowana do układu sceny: python tools/fetch_ortho.py plik.jpg półbok_m m_na_px [czas] [usługa]"""
import sys, os, io, urllib.request, concurrent.futures as cf, numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__)); import geo
def main(out, half, res, time="", svc="HighResolution"):
    half, res = float(half), float(res)
    e0, n0 = geo.to_1992(geo.LAT0, geo.LON0); R = half * 1.42 + 5; N = int(2 * R / res); T = 1500; k = -(-N // T); w = 2 * R / k; px = round(w / res)
    big = np.zeros((k * px, k * px, 3), "u1")
    def tile(ij):
        i, j = ij; b = (n0 - R + j * w, e0 - R + i * w, n0 - R + (j + 1) * w, e0 - R + (i + 1) * w)
        u = f"https://mapy.geoportal.gov.pl/wss/service/PZGIK/ORTO/WMS/{svc}{'Time' if time else ''}?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=Raster&STYLES=&CRS=EPSG:2180&BBOX={','.join(map(str, b))}&WIDTH={px}&HEIGHT={px}&FORMAT=image/jpeg" + (f"&TIME={time}" if time else "")
        for a in range(3):
            try:
                im = np.array(Image.open(io.BytesIO(urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "stadion-krola/1.0"}), timeout=25).read())).convert("RGB"))
                if im.min() < 250: break
            except Exception as ex: err = ex; im = None
        if im is None: print("brak", ij, err); return
        big[(k - 1 - j) * px:(k - j) * px, i * px:(i + 1) * px] = im
    with cf.ThreadPoolExecutor(4) as ex: list(ex.map(tile, [(i, j) for i in range(k) for j in range(k)]))
    n = int(2 * half / res); v = (np.arange(n) + .5) * res - half; X, Y = np.meshgrid(v, v[::-1])
    p0 = np.array(geo.to_1992(*geo.to_latlon(0, 0))); ux = (np.array(geo.to_1992(*geo.to_latlon(100, 0))) - p0) / 100; uy = (np.array(geo.to_1992(*geo.to_latlon(0, 100))) - p0) / 100
    E, Nn = p0[0] + X * ux[0] + Y * uy[0], p0[1] + X * ux[1] + Y * uy[1]
    c = (E - e0 + R) / (2 * R) * big.shape[1] - .5; r = (R - (Nn - n0)) / (2 * R) * big.shape[0] - .5
    c0, r0 = np.clip(c.astype(int), 0, big.shape[1] - 2), np.clip(r.astype(int), 0, big.shape[0] - 2); fc, fr = (c - c0)[..., None], (r - r0)[..., None]
    o = (big[r0, c0] * (1 - fc) + big[r0, c0 + 1] * fc) * (1 - fr) + (big[r0 + 1, c0] * (1 - fc) + big[r0 + 1, c0 + 1] * fc) * fr
    Image.fromarray(o.clip(0, 255).astype("u1")).save(out, quality=93)
if __name__ == "__main__": main(*sys.argv[1:])
