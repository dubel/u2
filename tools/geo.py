"""Układ sceny: początek w środku boiska, +Y wzdłuż osi boiska na północ, +X na wschód (al. Unii), metry.
Przeliczniki lat/lon <-> scena i PL-1992 (EPSG:2180, dla rastrów GUGiK) bez pyproj."""
import json, math, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OSM = json.load(open(os.path.join(ROOT, "data", "stadion_osm.json")))["elements"]
def way(i): return [(g["lat"], g["lon"]) for g in next(e for e in OSM if e["id"] == i)["geometry"]]
_p = way(456381385)[:4]
LAT0 = sum(a for a, _ in _p) / 4; LON0 = sum(b for _, b in _p) / 4
A, F = 6378137.0, 1 / 298.257222101; E2 = F * (2 - F)
_s = math.sin(math.radians(LAT0)); _w = math.sqrt(1 - E2 * _s * _s)
MLAT = math.radians(1) * A * (1 - E2) / _w ** 3
MLON = math.radians(1) * A / _w * math.cos(math.radians(LAT0))
def en(lat, lon): return ((lon - LON0) * MLON, (lat - LAT0) * MLAT)
_q = [en(*p) for p in _p]
_ed = max(((_q[i], _q[(i + 1) % 4]) for i in range(4)), key=lambda e: math.dist(*e))
ANG = math.atan2(_ed[1][1] - _ed[0][1], _ed[1][0] - _ed[0][0]) % math.pi   # kierunek osi boiska od wschodu
C, S = math.cos(ANG - math.pi / 2), math.sin(ANG - math.pi / 2)
def to_scene(lat, lon):
    e, n = en(lat, lon); return (e * C + n * S, -e * S + n * C)
def to_latlon(x, y):
    e, n = x * C - y * S, x * S + y * C; return (LAT0 + n / MLAT, LON0 + e / MLON)
def to_1992(lat, lon):
    n = F / (2 - F); a = A / (1 + n) * (1 + n * n / 4 + n ** 4 / 64); al = [n / 2 - 2 * n * n / 3 + 5 * n ** 3 / 16, 13 * n * n / 48 - 3 * n ** 3 / 5, 61 * n ** 3 / 240]
    ph, dl = math.radians(lat), math.radians(lon - 19); k = 2 * math.sqrt(n) / (1 + n)
    t = math.sinh(math.atanh(math.sin(ph)) - k * math.atanh(k * math.sin(ph)))
    xi, eta = math.atan2(t, math.cos(dl)), math.atanh(math.sin(dl) / math.sqrt(1 + t * t))
    N = xi + sum(c * math.sin(2 * (j + 1) * xi) * math.cosh(2 * (j + 1) * eta) for j, c in enumerate(al))
    E = eta + sum(c * math.cos(2 * (j + 1) * xi) * math.sinh(2 * (j + 1) * eta) for j, c in enumerate(al))
    return 500000 + 0.9993 * a * E, -5300000 + 0.9993 * a * N      # (wschód, północ)
