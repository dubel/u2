"""Otoczenie -> public/assets/otoczenie.json (budynki, drzewa) i tekstury gruntu z ortofotomapy. Układ sceny (x, y); wymaga zdjecia/orto_700.jpg i orto_hr.jpg (tools/fetch_ortho.py)."""
import json, os, sys, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
sys.path.insert(0, os.path.dirname(__file__)); import geo
R = geo.ROOT; A = R + "/public/assets/"; rnd = random.Random(7); H = 700
S = lambda g: [tuple(round(c, 2) for c in geo.to_scene(p["lat"], p["lon"])) for p in g]
wide = Image.open(R + "/zdjecia/orto_700.jpg").convert("RGB").resize((4096, 4096), Image.LANCZOS); hr = Image.open(R + "/zdjecia/orto_hr.jpg").convert("RGB")
# cień stadionu i hali wypalony w zdjęciu: rozjaśnienie ciemnych pikseli na placu (poza stadionem), miękka maska
def deshadow(im, half):
    a = np.asarray(im).astype("f4"); n = im.size[0]; v = (np.arange(n) + .5) / n * 2 * half - half; X, Y = np.meshgrid(v, v[::-1])
    L = np.asarray(im.convert("L").filter(ImageFilter.GaussianBlur(n / (2 * half) * .7))).astype("f4"); near = (np.abs(X) < 104) & (np.abs(Y) < 118)
    m = np.clip((104 - L) / 34, 0, 1) * near; m = np.asarray(Image.fromarray((m * 255).astype("u1")).filter(ImageFilter.GaussianBlur(n / (2 * half) * .35))).astype("f4")[..., None] / 255
    lit = np.clip(a * np.array([3.0, 2.45, 1.95]) + 8, 0, 190); return Image.fromarray((a * (1 - m) + lit * m).clip(0, 255).astype("u1"))
def grade(im):                                     # ortofotomapa jest zamglona: poziomy, gamma, nasycenie
    a = np.asarray(im).astype("f4"); a = np.clip((a - 22) / 215, 0, 1) ** 1.18; g = a.mean(2, keepdims=True); return Image.fromarray(((g + (a - g) * 1.12).clip(0, 1) * 255).astype("u1"))
grade(deshadow(wide, H)).save(A + "grunt_daleko.webp", quality=80); grade(deshadow(wide, H)).resize((1024, 1024), Image.LANCZOS).save(A + "grunt_daleko_maly.webp", quality=66); grade(deshadow(hr, 120)).resize((2048, 2048), Image.LANCZOS).save(A + "grunt_blisko.webp", quality=84)
W = json.load(open(R + "/data/osm/budynki.json"))["ways"]; Z = json.load(open(R + "/data/zielen.json"))["elements"]; D = json.load(open(R + "/data/osm/drogi.json"))["ways"]
import strefa, hale, trening, plot, teren, ulice
LV = {"apartments": 15, "residential": 12, "retail": 5, "commercial": 9, "garage": 2.8, "garages": 2.8, "shed": 2.6, "house": 7, "industrial": 7, "train_station": 9, "school": 10, "roof": 4.5}
blds = []; spec = {}
for w in W:
    g = S([{"lat": a, "lon": b} for a, b in w["geometry"]])[:-1]; t = w["tags"]
    if len(g) < 3: continue
    ar = sum(g[i][0] * g[(i + 1) % len(g)][1] - g[(i + 1) % len(g)][0] * g[i][1] for i in range(len(g))) / 2; g = g if ar > 0 else g[::-1]
    cx, cy = np.mean(g, 0)
    if abs(cx) < 85 and abs(cy) < 108: continue
    if w["id"] == 173343604: spec["atlas"] = [round(float(cx), 1), round(float(cy), 1), round(float(max(math.dist(p, (cx, cy)) for p in g)), 1)]; continue
    if w["id"] == 456383096: spec["hala"] = g; continue
    if w["id"] == 866245770: continue                              # kasy przy al. Unii: geometria w tools/hale.py
    f = lambda k: float(str(t[k]).replace("m", "").replace(",", ".").split(";")[0]) if k in t else None
    h = f("height") or (f("building:levels") * 2.95 + 1.2 if f("building:levels") else LV.get(t.get("building"), 8 if abs(ar) > 150 else 3.2)); 
    if 52 < cx < 235 and -440 < cy < -150: continue                # dworzec, perony i pawilon: tools/build_okolica.py
    mieszk = t.get("building") in ("apartments", "residential", "house", "dormitory", "school", "office", "hotel") or h > 8.5
    zz = [teren.z(*p) for p in g]; blds.append({"p": g, "h": round(h + max(zz), 1), "z": round(min(zz) - .3, 1), "o": int(mieszk and h > 5)})
# maska zakazu dla drzew
N = 1400; M = Image.new("L", (N, N), 0); d = ImageDraw.Draw(M); px = lambda p: ((p[0] + H), (H - p[1]))
ok = 0
for e in Z:
    t = e.get("tags", {}); 
    if e["type"] == "way" and (t.get("landuse") == "forest" or t.get("natural") == "wood" or t.get("leisure") == "park"): d.polygon([px(p) for p in S(e["geometry"])], fill=255); ok += 1
d.polygon([px((strefa.unii_x(y) + 11, y)) for y in range(110, 470, 20)] + [px(p) for p in ((285, 460), (270, 400), (245, 300), (225, 200), (200, 150), (180, 112))], fill=255)      # zadrzewienie między al. Unii a torami (ortofotomapa)
for b in blds: d.polygon([px(p) for p in b["p"]], fill=0, outline=0)
for w in D: d.line([px(p) for p in S([{"lat": a, "lon": b} for a, b in w["geometry"]])], fill=0, width=9)
x, y, r = spec["atlas"]; d.ellipse([*px((x - r - 14, y + r + 14)), *px((x + r + 14, y - r - 14))], fill=0); d.polygon([px(p) for p in spec["hala"]], fill=0)
strefa.maska(A + "nawierzchnie.webp", (*hale.AT, hale.R_FOSA)); d.polygon([px(p) for p in strefa.PLAC], fill=0, outline=0); d.ellipse([*px((46, 129)), *px((58, 117))], fill=0); d.polygon([px(p) for p in S(next(e for e in geo.OSM if e["id"] == 456381386)["geometry"])], fill=0, outline=0)
for z in (trening.PLOT, trening.TRAWNIK, trening.DOJAZD): d.polygon([px(p) for p in z], fill=0, outline=0); d.line([px(p) for p in z + z[:1]], fill=0, width=3)
for l in plot.LINIE: d.line([px(p) for p in l], fill=0, width=3)                                      # ogrodzenie terenu
mk = np.asarray(M.filter(ImageFilter.MinFilter(5))); lum = np.asarray(wide.resize((N, N)).convert("L").filter(ImageFilter.GaussianBlur(2)))
trees = []
def add(x, y, s): trees.append([round(float(x), 1), round(float(y), 1), round(s, 2), rnd.randrange(4), round(teren.z(x, y), 1)])
g = 6.6
for i in range(int(2 * H / g)):
    for j in range(int(2 * H / g)):
        x, y = -H + (i + .5 + rnd.uniform(-.42, .42)) * g, -H + (j + .5 + rnd.uniform(-.42, .42)) * g; c, q = int(x + H), int(H - y)
        if 0 <= c < N and 0 <= q < N and mk[q, c] and lum[q, c] < 96: add(x, y, rnd.uniform(.78, 1.25))
k = len(trees)
_z = Image.new("L", (N, N), 0); _d = ImageDraw.Draw(_z); _d.polygon([px(p) for p in strefa.PLAC], fill=255)
for q in strefa.ZIELEN[:5]: _d.polygon([px(p) for p in q], fill=0)
for p in strefa.UNII: _d.line([px(q) for q in p], fill=255, width=11)
for l in plot.LINIE: _d.line([px(q) for q in l], fill=255, width=2)
zakaz = lambda x, y: _z.getpixel((int(min(N - 1, x + H)), int(min(N - 1, max(0, H - y))))) > 0
for e in Z:
    if e["type"] == "node":
        x, y = geo.to_scene(e["lat"], e["lon"])
        if abs(x) < H and abs(y) < H and not zakaz(x, y): add(x, y, rnd.uniform(.5, .85))
for x, y, q in ((97, 60, .8), (98.5, 47, .95), (94, 33, .72), (97.5, 21, .9), (95, 11, .66), (99, 3, .85), (94, -9, .7), (97.5, -19, .95), (92, -31, .62), (91, 72, .6), (93, -47, .5), (-114, -38, .5), (-107, -62, .55), (-108, -70, .45)): add(x, y, q)      # pas przy al. Unii i trawniki, korony z ortofotomapy
for x, y, q in ((-243, 13, .2), (-239.5, 10.5, .24), (-236, 8.5, .2), (-234, 1.5, .2), (-236, -2.5, .22)): add(x, y, q)      # krzewy na wyspie przy dojeździe do boiska treningowego
for y in np.arange(-150, -96, 11): add(strefa.unii_x(y) + 9, y, rnd.uniform(.55, .8))
# szpalery przy al. Unii na północ od stadionu (Street View 07.2026: tunel starych drzew, po wschodniej stronie gęstszy)
KB = ulice.maluj(-H, H, 2 * H, 2 * H, 2); twardo = lambda x, y: any(KB[i].getpixel((int(min(N * 2 - 1, max(0, (x + H) * 2))), int(min(N * 2 - 1, max(0, (H - y) * 2))))) > 128 for i in (0, 1))
trees = [t for t in trees if not (t[0] > strefa.unii_x(t[1]) - 14 and twardo(t[0], t[1]))]
for str_, odl, krok, y0, a, b in ((-1, 8.6, 9, 138, .92, 1.22), (1, 7.2, 8, 112, .85, 1.15), (1, 15.5, 7, 118, .8, 1.2), (1, 23, 8, 122, .75, 1.15), (-1, 17, 9, 190, .85, 1.2)):
    for y in np.arange(y0, 690, krok):
        y += rnd.uniform(-1.6, 1.6); x = strefa.unii_x(y) + str_ * odl + rnd.uniform(-1, 1)
        if x < H - 5 and not twardo(x, y) and all(abs(t[0] - x) + abs(t[1] - y) > 4.6 for t in trees[-900:]): add(x, y, rnd.uniform(a, b))
lampy = ulice.latarnie(); ulice.swiatlo(A + "swiatla.webp", lampy); teren.zapisz(A + "teren.bin")
_k = ulice.maluj(teren.X0, teren.Y1, teren.X1 - teren.X0, teren.Y1 - teren.Y0, 8); Image.merge("RGB", [k.filter(ImageFilter.GaussianBlur(2.0)) for k in _k]).resize((2048, 2500), Image.BOX).point(lambda v: min(255, round(v / 16) * 16)).save(A + "nawierzchnie_daleko.webp", lossless=True, quality=90, method=6)
_L = np.array([[q[0], q[1]] for q in lampy] + strefa.latarnie() + [q[:2] for q in json.load(open(A + "stadion.json"))["lampy"]], "f4")      # światło latarni na koronach
for t in trees:
    w = float((1 / (1 + ((_L[:, 0] - t[0]) ** 2 + (_L[:, 1] - t[1]) ** 2) / 90) ** 1.6).sum())
    if w > .06: t.append(round(min(1.3, w), 2))
json.dump({"budynki": blds, "drzewa": trees, "lampy": [[round(x + ux * (0 if w else 2.2), 1), round(y + uy * (0 if w else 2.2), 1), round(zz + h, 1)] for x, y, zz, h, ux, uy, w in lampy], "auta": strefa.auta(), "ruch": ulice.trasy()}, open(A + "otoczenie.json", "w"), separators=(",", ":"))
print("budynki", len(blds), "las", k, "drzewa", len(trees), "wielokąty", ok, spec)
