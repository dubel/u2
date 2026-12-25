"""Rzeźba terenu na wschód i południe od stadionu: siatka 5 m z numerycznego modelu terenu GUGiK (data/wysokosci.npz, cm względem 197,6 m n.p.m.).
Stadion, Atlas Arena, boisko treningowe, al. Unii i park zostają na poziomie 0, na którym je zbudowano. z() liczy wysokość na tych samych trójkątach, które rysuje src/otoczenie.ts."""
import json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import geo, strefa
_d = np.load(geo.ROOT + "/data/wysokosci.npz"); X0, Y0, KROK = int(_d["x0"]), int(_d["y0"]), int(_d["krok"]); _H = _d["H"].astype("f8") / 100; NY, NX = _H.shape; X1, Y1 = X0 + (NX - 1) * KROK, Y0 + (NY - 1) * KROK
O = json.load(open(geo.ROOT + "/data/okolica.json")); ULICE = [(i, t, [tuple(p) for p in g]) for i, t, g in O["ulice"]]; WG = {i: g for i, _, g in ULICE}
SZYNY = [g for _, t, g in ULICE if t.get("railway") == "rail"]
M_UNII, M_TORY = WG[1082823877], [WG[1082823878], WG[405815501]]                      # obrysy wiaduktów z OSM: al. Unii i tory nad al. Bandurskiego
_yy = list(range(-150, 461, 10))
PLASKO = [(X0 - 50, Y1 + 50)] + [(strefa.unii_x(y) + 11, y) for y in _yy[::-1]] + [(92, -100), (97, -172), (95, -190), (81, -240), (52, -262), (34, -290), (26, -304), (4, -316), (-52, -316), (-120, -300), (-160, -285), (-250, -180), (-330, -128), (X0 - 50, -90)]
def _maska(rys, s=4):
    im = Image.new("L", (NX * s, NY * s), 0); d = ImageDraw.Draw(im); px = lambda p: ((p[0] - X0) / KROK * s + s / 2, (p[1] - Y0) / KROK * s + s / 2); rys(d, px, s / KROK); return np.asarray(im)[s // 2::s, s // 2::s] > 0
def _odl(m, n):                                                     # przybliżona odległość od maski w krokach siatki, do n
    r = np.where(m, 0., n)
    for _ in range(int(n) + 1):
        q = np.pad(r, 1, mode="edge"); r = np.minimum.reduce([r, q[:-2, 1:-1] + 1, q[2:, 1:-1] + 1, q[1:-1, :-2] + 1, q[1:-1, 2:] + 1, q[:-2, :-2] + 1.414, q[2:, 2:] + 1.414, q[:-2, 2:] + 1.414, q[2:, :-2] + 1.414])
    return r
def przesun(g, o):                                                   # łamana odsunięta w lewo o `o` metrów
    out = []
    for i, p in enumerate(g): a, b = g[max(0, i - 1)], g[min(len(g) - 1, i + 1)]; L = math.dist(a, b) or 1; out.append((p[0] - (b[1] - a[1]) / L * o, p[1] + (b[0] - a[0]) / L * o))
    return out
def _skraj(p, u): return max([1.7] + [d for q in _SZ if 0 < (d := -(q[0] - p[0]) * u[1] + (q[1] - p[1]) * u[0]) < 9 and abs((q[0] - p[0]) * u[0] + (q[1] - p[1]) * u[1]) < 2])      # najdalszy tor na zachód od krawędzi peronu
_SZ = [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for g in SZYNY for a, b in zip(g[:-1], g[1:]) for n in [max(1, round(math.dist(a, b) / 2))] for k in range(n)]
_kr1 = [tuple(p) for p in WG[1210722851] if p[1] < -88]; _o = sorted(_skraj(a, ((b[0] - a[0]) / math.dist(a, b), (b[1] - a[1]) / math.dist(a, b))) for a, b in zip(_kr1[:-1], _kr1[1:])); SKRAJ = _o[len(_o) // 2]
MUR = [p for p in przesun(_kr1, SKRAJ + 5.4) if p[1] > -425]; _przed = przesun(_kr1, SKRAJ + 3.4)      # mur 5,4 m od osi skrajnego toru; teren spada przed nim, więc skarpa nie wychodzi przed lico
_most = _maska(lambda d, px, s: [d.polygon([px(p) for p in m], fill=255) for m in [M_UNII, *M_TORY]])
_tory = _maska(lambda d, px, s: [d.line([px(p) for p in g], fill=255, width=round(13 * s)) for g in SZYNY]) & ~_maska(lambda d, px, s: d.polygon([px(p) for p in PLASKO], fill=255))
def _dyfuzja(znane, w, n):
    v = np.where(znane, w, w[znane].mean()); 
    for _ in range(n): q = np.pad(v, 1, mode="edge"); s = (q[:-2, 1:-1] + q[2:, 1:-1] + q[1:-1, :-2] + q[1:-1, 2:]) / 4; v = np.where(znane, w, s)
    return v
_pewne = _odl(_most, 5) > 3.5      # model terenu nie ma pomostów: węzły przy przyczółkach mają już wysokość dołu, więc nie mówią nic o torach
_g = _H.copy(); _m = (_tory & _pewne).astype("f8"); _a, _b = _g * _m, _m.copy()
for _ in range(10): _a, _b = ((lambda q: (q[:-2, 1:-1] + q[2:, 1:-1] + q[1:-1, :-2] + q[1:-1, 2:] + 2 * q[1:-1, 1:-1]) / 6)(np.pad(a, 1, mode="edge")) for a in (_a, _b))
_gl = np.where(_b > 1e-3, _a / np.maximum(_b, 1e-3), 0)
_zach = _maska(lambda d, px, s: d.polygon([px(p) for p in _przed + przesun(_kr1, 40)[::-1]], fill=255)); _tory &= ~_zach
_brzeg = np.minimum.reduce([np.arange(NX)[None, :] * np.ones((NY, 1)), (NX - 1 - np.arange(NX))[None, :] * np.ones((NY, 1)), np.arange(NY)[:, None] * np.ones((1, NX)), (NY - 1 - np.arange(NY))[:, None] * np.ones((1, NX))]); _kr = np.clip(_brzeg / 12, 0, 1); _kr = _kr * _kr * (3 - 2 * _kr)
TOR = _dyfuzja(_tory & _pewne, _gl, 4000) * _kr                      # niweleta torów, ciągła także nad wiaduktami
_w = np.clip(_odl(_maska(lambda d, px, s: d.polygon([px(p) for p in PLASKO], fill=255)), 4) / 3, 0, 1)
_dol = _maska(lambda d, px, s: [d.line([px(p) for p in g], fill=255, width=round((48 if "Bandurskiego" in t.get("name", "") else 15) * s)) for _, t, g in ULICE if "Bandurskiego" in t.get("name", "") or t.get("highway") in ("cycleway", "footway", "path")]) & ~_pewne & (_H < TOR - 1.2)      # jezdnia, chodniki i droga rowerowa pod wiaduktami: nasyp torów ich nie zasypuje
Z = np.where(_tory & ~_most & ~_dol, TOR, _H * _w * _kr); Z[np.abs(Z) < .005] = 0
def _probka(S, x, y):
    u, v = (x - X0) / KROK, (y - Y0) / KROK
    if not (0 <= u < NX - 1 and 0 <= v < NY - 1): return 0.
    i, j = int(u), int(v); u -= i; v -= j; a, b, c, d = S[j, i], S[j, i + 1], S[j + 1, i + 1], S[j + 1, i]
    return float(a + u * (b - a) + v * (c - b) if u >= v else a + v * (d - a) + u * (c - d))
def z(x, y): return _probka(Z, x, y)
def ztor(x, y): return _probka(TOR, x, y)
_zn, _zs = z(20, -331), z(-57, -514)
def zmost(y): return _zn + (_zs - _zn) * min(1, max(0, (-337 - y) / 169))       # niweleta wiaduktu al. Unii
def w_wielokacie(p, w):
    s = False
    for (x0, y0), (x1, y1) in zip(w, w[1:] + w[:1]):
        if (y0 > p[1]) != (y1 > p[1]) and p[0] < (x1 - x0) * (p[1] - y0) / (y1 - y0) + x0: s = not s
    return s
# najazdy: przy przyczółkach wiaduktu al. Unii teren dochodzi do niwelety pomostu, dalej (do 25 m) wraca do pomiaru
for _a, _b in (((21.4, -342.9), (3.8, -337.4)), ((-41.7, -346.4), (-45.1, -357.7)), ((-36.9, -506.3), (-53.9, -495.8))):
    for _j in range(NY):
        for _i in range(NX):
            _x, _y = X0 + _i * KROK, Y0 + _j * KROK; _t = min(1, max(0, ((_x - _a[0]) * (_b[0] - _a[0]) + (_y - _a[1]) * (_b[1] - _a[1])) / math.dist(_a, _b) ** 2)); _r = math.dist((_x, _y), (_a[0] + (_b[0] - _a[0]) * _t, _a[1] + (_b[1] - _a[1]) * _t))
            if _r > 25 or _tory[_j, _i]: continue
            if w_wielokacie((_x, _y), M_UNII): Z[_j, _i] = zmost(_y) - .2 if _r < 5.5 else Z[_j, _i]
            else: _k = min(1, max(0, (_r - 7) / 18)); _k = _k * _k * (3 - 2 * _k); Z[_j, _i] = zmost(_y) * (1 - _k) + Z[_j, _i] * _k
def zunii(x, y): return zmost(y) if w_wielokacie((x, y), M_UNII) else z(x, y)
def zapisz(plik): open(plik, "wb").write(np.array([X0, Y0, KROK, NX, NY, 0], "<i2").tobytes() + np.round(Z * 100).astype("<i2").tobytes())
