"""Tło miasta -> public/assets/miasto.bin: budynki od 0,7 do 6 km jako prostopadłościany, światła arterii, gwiazdy.
Dane: data/miasto.json (OpenStreetMap, ODbL), data/gwiazdy.csv (ESA Hipparcos). Układ sceny; czyta src/miasto.ts.
Układ pliku: 3 x uint32 (liczby), budynki 6 x int16 (x, y [0,25 m], szer., dł. [0,1 m], wys. [0,1 m], rodzaj), światła 3 x int16 (x, y, barwa), gwiazdy 5 x int16 (kierunek three.js x 32767, wielkość x 100, B-V x 100)."""
import csv, json, math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import geo
D = json.load(open(geo.ROOT + "/data/miasto.json")); BLISKO = 700      # bliżej stoją dokładne bryły z otoczenie.json
RODZAJ = {"industrial": 1, "warehouse": 1, "retail": 1, "commercial": 2, "office": 2, "church": 3, "cathedral": 3, "chimney": 4, "tower": 4, "water_tower": 4, "mast": 5, "gasometer": 4}
WYS = {"industrial": 9, "warehouse": 8, "retail": 7, "commercial": 10, "office": 16, "church": 22, "cathedral": 40, "school": 11, "hospital": 16, "university": 14, "chimney": 60, "tower": 30, "water_tower": 25, "mast": 40}
bud, swi = [], []
for a, b, c, d, h, k in D["budynki"].values():
    x, y = geo.to_scene((a + c) / 2, (b + d) / 2); r = math.hypot(x, y); w, l = (d - b) * geo.MLON, (c - a) * geo.MLAT; h = h or WYS.get(k, 8); t = RODZAJ.get(k, 0)
    if max(abs(x), abs(y)) < BLISKO or r > 6500 or t == 5 and h < 60: continue
    if t in (4, 5): w = l = max(3.0, min(w, 12)) if t == 4 else 1.5
    elif h < 6 and w * l < 900: continue
    if t == 0 and min(w, l) > 28:                               # obrys zbiorczy długich bloków ustawionych skosem i kamienic z podwórzem: węższa bryła
        if w > l: l = max(13, l * .55)
        else: w = max(13, w * .55)
    bud.append((round(x * 4), round(y * 4), round(min(w, 300) * 10), round(min(l, 300) * 10), round(h * 10), t))
    if t in (0, 2, 3): swi.append((round(x * 4 + w * 2.6), round(y * 4 - l * 2.2), 3))      # latarnia osiedlowa przy budynku (położenie umowne)
    if h > 62: swi.append((round(x * 4), round(y * 4), 1000 + round(h)))      # czerwone światło przeszkodowe na wysokości h
kr = {"motorway": 45, "trunk": 45, "primary": 38, "secondary": 40, "tertiary": 48}
for k, g in D["arterie"]:
    p = [geo.to_scene(*q) for q in g]; s = 0.0
    for a, b in zip(p[:-1], p[1:]):
        L = math.dist(a, b)
        while s < L:
            x, y = a[0] + (b[0] - a[0]) * s / L, a[1] + (b[1] - a[1]) * s / L
            if max(abs(x), abs(y)) > BLISKO and math.hypot(x, y) < 6000: swi.append((round(x * 4), round(y * 4), 1 if k in ("primary", "trunk") else 0))
            s += kr[k]
        s -= L
# gwiazdy nad Łodzią 22 kwietnia 2022 r. o 21:30 (dzień otwarcia stadionu): czas gwiazdowy, wysokość, azymut, osie sceny jak w kierunek() w src/swiatlo.ts
JD = 2459692.3125; LST = math.radians((280.46061837 + 360.98564736629 * (JD - 2451545.0) + geo.LON0) % 360); fi = math.radians(geo.LAT0); gw = []
for ra, de, m, bv in list(csv.reader(open(geo.ROOT + "/data/gwiazdy.csv")))[1:]:
    H, d = LST - math.radians(float(ra)), math.radians(float(de)); s = math.sin(fi) * math.sin(d) + math.cos(fi) * math.cos(d) * math.cos(H)
    if s < .03 or float(m) > 5.6: continue
    az = math.atan2(-math.cos(d) * math.sin(H), math.sin(d) * math.cos(fi) - math.cos(d) * math.cos(H) * math.sin(fi)); c = math.sqrt(1 - s * s); q = math.radians(49.1); r = math.radians(40.9)
    gw.append((round(c * math.cos(az - q) * 32767), round(s * 32767), round(-c * math.cos(az + r) * 32767), round(float(m) * 100), round(float(bv) * 100)))
open(geo.ROOT + "/public/assets/miasto.bin", "wb").write(np.array([len(bud), len(swi), len(gw)], "<u4").tobytes() + b"".join(np.array(t, "<i2").tobytes() for t in (bud, swi, gw)))
print("budynki", len(bud), "światła", len(swi), "gwiazdy", len(gw), os.path.getsize(geo.ROOT + "/public/assets/miasto.bin") // 1024, "KB")
