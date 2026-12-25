"""Teren wokół stadionu: maska nawierzchni, parkingi P1, P3, P4, P5, oznakowanie, mur od lasu, słup energetyczny, latarnie i auta.
Źródła: OpenStreetMap (data/strefa.json), oficjalny plan stadionu, ortofotomapa. Układ sceny (x wschód, y północ)."""
import json, math, os, random, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import geo, trening
E = json.load(open(geo.ROOT + "/data/strefa.json"))["elements"]
W = {e["id"]: [geo.to_scene(p["lat"], p["lon"]) for p in e["geometry"]] for e in E if e["type"] == "way"}
TAG = {e["id"]: e.get("tags", {}) for e in E if e["type"] == "way"}
UNII = [W[i] for i in (1006465407, 1058667140, 1006465408, 1006465409, 205042158, 454013446)]
SCIEZKA = W[174981083]; HALF = 300                                  # maska obejmuje kwadrat 600 m

def unii_x(y):                                                      # oś al. Unii dla danego y
    for p in UNII:
        for a, b in zip(p[:-1], p[1:]):
            if min(a[1], b[1]) <= y <= max(a[1], b[1]) and a[1] != b[1]: return a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])
    return 100
PLAC = [(-178, 27), (-162, 27), (-162, 137), (-93, 137), (-92, 145), (-78, 157), (-32, 142), (25, 122.6), (66, 109.7), (75, 107.2), (88, 106), (92, 101), (84, 93), (86.4, 84), (86.4, -70), (84, -80), (86, -90), (82.6, -95), (63.6, -156), (57, -178), (49, -204), (44, -231), (30, -286), (-151, -286), (-136, -237), (-131, -190), (-126, -152), (-178, -1)]
PAS = [(86.6, 84), (89, 92.5), (92, 93)] + [(unii_x(y) - 4.6, y) for y in range(88, -87, -8)] + [(85, -80), (86.6, -70)]
def skos(x): return -114 - .323 * (x + 97)                          # linia zieleni między placem a parkingiem P1
def grzadka(x0, x1, h): return [(x0, skos(x0) + h), (x1, skos(x1) + h), (x1 - .323 * h, skos(x1) - h), (x0 - .323 * h, skos(x0) - h)]
ZYWOPLOT = [grzadka(-66, -43, 1.2), grzadka(-24, 0, 1.2)] + [grzadka(x + 4.1 * i, x + 4.1 * i + 1.6, 3) for x, n in ((-96, 7), (2, 9)) for i in range(n)]
ZIELEN = [PAS, [(-131, -27), (-98, -39), (-112, -47), (-121, -48)], [(-117, -57), (-93, -48), (-102, -78), (-113, -79)], [(-17, 121.4), (-5, 121.4), (24, 113.4), (-13, 113.4), (-16, 117)], [(-162, 137.4), (-92, 137.4), (-92, 146), (-78, 156.5), (-88, 159.6), (-110, 166.6), (-162, 168)],
    [(40.5, -156.5), (54.5, -160.5), (51.8, -170), (47.7, -169.8), (37.3, -167.2)],      # trawniki przy ogrodzeniu od al. Unii: przy kasach i wzdłuż stanowisk autobusów (schodki po 5,35 m)
    [(48.4, -180), (46, -177), (41, -175), (36, -176.2), (33.4, -181)] + [q for i in range(6) for q in ((31.5 - 1.75 * i, -186.4 - 5.35 * i), (33.2 - 1.75 * i - 5.2, -184.2 - 5.35 * i))] + [(16, -248.5), (12.2, -250), (11.7, -253.5), (12.5, -257.5), (15.5, -259.7), (22.2, -262.2), (31.1, -234.7), (30.2, -234.4), (32.75, -225.1), (33.9, -225.4)]] + ZYWOPLOT

_y = list(range(-150, 131, 8))
TLO = [[(unii_x(y) + 3, y) for y in _y] + [(unii_x(y) + 24, y) for y in _y[::-1]], [(-162, 169), (-78, 157.5), (-32, 142.5), (25, 123), (66, 110), (88, 107), (94, 150), (60, 195), (-162, 230)]]   # pobocze wschodnie i ziemia za murem
ZATOKA = [(unii_x(y) + 6.2, y) for y in range(-122, 4, 7)]            # auta przy wschodnim krawężniku al. Unii (ortofotomapa)
def rzad(x0, x1, y0, y1, krok=2.5, typ="n"):                        # miejsca jedno nad drugim, auto wzdłuż x
    n = int((y1 - y0) / krok); return [([(x0, y0 + i * krok), (x1, y0 + i * krok), (x1, y0 + (i + 1) * krok), (x0, y0 + (i + 1) * krok)], typ) for i in range(n)]
def kolumna(y0, y1, x0, x1, krok=2.5, typ="n"): return [([(y, x) for x, y in p], t) for p, t in rzad(y0, y1, x0, x1, krok, typ)]
def miejsca():
    """[(wielokąt, typ, parking)]"""
    out = []
    for i, t in TAG.items():
        if t.get("amenity") == "parking_space" and len(W[i]) == 5 and W[i][0][0] < 45: out.append((W[i][:4], {"disabled": "i", "bus": "b"}.get(t.get("parking_space"), "n"), "P1"))
    # 14 niebieskich miejsc przy placu jest w OSM (parking_space=disabled); osobny wpis dawał podwójne linie
    kraw = lambda x: -9 - (x + 153) * .3
    for x0, x1 in ((-150, -145.5), (-145.5, -141), (-136.5, -131.5), (-131.5, -126.5), (-122, -117.2), (-117.2, -112.5), (-107.5, -102.5), (-102.5, -97.5), (-93.4, -88.9)): out += [(p, t, "P3") for p, t in rzad(x0, x1, kraw(x1) + .5, 11.5)]
    out += [(p, t, "P3") for p, t in kolumna(18.5, 23.5, -127, -92)] + [(p, "b", "P3") for p, _ in kolumna(0, 13.5, -172, -157, 3.7)]
    out += [(p, t, "Z") for a, b in ((-42.5, -20), (21, 41), (50, 71)) for p, t in rzad(-82.2, -77.8 if b < 45 else -77.6, a, b)]
    for x0, x1, a, b in ((-82.2, -77.4, 96, 140), (-76.6, -71.8, 104, 139), (-66.5, -61.7, 104, 138)): out += [(p, t, "P5") for p, t in rzad(x0, x1, a, b)]
    out += [(p, "i", "P5") for x0, x1 in ((-76.6, -71.8), (-66.5, -61.7)) for p, _ in rzad(x0, x1, 92.5, 103.3, 3.6)]
    out += [(p, t, "P4") for y0, y1 in ((117, 122.2), (122.2, 127.4)) for p, t in kolumna(y0, y1, -158, -91)] + [(p, t, "P4") for p, t in kolumna(110.6, 115.2, -150, -92)]
    return out
def auta():
    rnd = random.Random(22); zaj = {"P1": .3, "P3": .62, "P5": .3, "P4": .35, "Z": .6}; out = []
    for p, t, g in miejsca():
        if t == "b" or rnd.random() > zaj[g] * (.35 if t == "i" else 1): continue
        c = [sum(q[k] for q in p) / 4 for k in (0, 1)]; L = [math.dist(p[i], p[(i + 1) % 4]) for i in range(4)]; i = 0 if L[0] > L[1] else 1; a = math.atan2(p[i + 1][1] - p[i][1], p[i + 1][0] - p[i][0]) + (math.pi if rnd.random() < .5 else 0)
        out.append([round(c[0] + rnd.uniform(-.15, .15), 2), round(c[1] + rnd.uniform(-.15, .15), 2), round(a + rnd.uniform(-.03, .03), 3)])
    for y in range(-56, 64, 6):                                     # wzdłuż elewacji wschodniej
        if rnd.random() < .5: out.append([76.3 + rnd.uniform(-.2, .2), y + rnd.uniform(-.5, .5), round(math.pi / 2 + (math.pi if rnd.random() < .5 else 0), 3)])
    for a, b in zip(ZATOKA[:-1], ZATOKA[1:]):
        if rnd.random() < .8: out.append([round((a[0] + b[0]) / 2, 2), (a[1] + b[1]) / 2, round(math.atan2(b[1] - a[1], b[0] - a[0]), 3)])
    return out
def latarnie(): return [[round(unii_x(y) - 5.2, 1), y] for y in range(-150, 150, 31)]

def maska(plik, atlas):
    """R kostka, G asfalt, B trawa; krawędzie wygładzone nadpróbkowaniem"""
    from PIL import Image, ImageDraw
    N = 6144; s = N / (2 * HALF); px = lambda p: ((p[0] + HALF) * s, (HALF - p[1]) * s); K = [Image.new("L", (N, N), 0) for _ in range(3)]; D = [ImageDraw.Draw(k) for k in K]
    D[0].polygon([px(p) for p in PLAC], fill=255); x, y, _ = atlas; kolo = lambda r: [*px((x - r, y + r)), *px((x + r, y - r))]
    D[2].pieslice(kolo(120), 152, 212, fill=255); D[0].ellipse(kolo(99), fill=255); D[2].ellipse(kolo(99), fill=0)      # pas kostki wokół fosy Atlas Areny, dalej trawnik od zachodu (zdjęcie z drona)
    for i in (0,): D[0].polygon([px(p) for p in PAS], fill=0)
    def tasma(d, p, w, f=255):
        d.line([px(q) for q in p], fill=f, width=round(w * s), joint="curve")
        for q in p: a, b = px(q); d.ellipse([a - w * s / 2, b - w * s / 2, a + w * s / 2, b + w * s / 2], fill=f)
    for z in TLO[1:]: D[2].polygon([px(p) for p in z], fill=255); D[0].polygon([px(p) for p in z], fill=0)
    for z in ZIELEN: D[2].polygon([px(p) for p in z], fill=255); D[0].polygon([px(p) for p in z], fill=0)
    for z, k in ((trening.TRAWNIK, 2), (trening.CHODNIK, 0), (trening.DOJAZD, 0), (trening.TRAWA_POLUDNIE, 2), (trening.WYSPA, 2), (trening.FURTKA, 0)):      # przy boisku treningowym
        for i in range(3): D[i].polygon([px(p) for p in z], fill=255 if i == k else 0)
    for p in UNII: tasma(D[1], p, 8.6); tasma(D[0], p, 8.6, 0); tasma(D[2], p, 8.6, 0)
    for p, w in ((ZATOKA, 4.0), ([(100, 75), (142, 74)], 6)): tasma(D[1], p, w); tasma(D[2], p, w, 0)
    tasma(D[1], SCIEZKA, 2.6); tasma(D[2], SCIEZKA, 2.6, 0); tasma(D[0], SCIEZKA, 2.6)      # czerwony i zielony razem: droga rowerowa (KIND w tools/ulice.py)
    for a, b in (((86, 99), (97, 100)), ((82, -90), (90, -92))): D[0].line([px(a), px(b)], fill=255, width=round(7 * s)); D[2].line([px(a), px(b)], fill=0, width=round(7 * s)); D[1].line([px(a), px((a[0] + 5, a[1]))], fill=0, width=round(7 * s))
    # poza terenem stadionu: ulice, chodniki i torowiska z OSM
    import ulice
    from PIL import ImageChops, ImageFilter
    jest = ImageChops.lighter(ImageChops.lighter(*K[:2]), K[2]); T = ulice.maluj(-HALF, HALF, 2 * HALF, 2 * HALF, s); kostka = K[0]; K = [Image.composite(a, b, jest) for a, b in zip(K, T)]
    im = Image.merge("RGB", [k.filter(ImageFilter.GaussianBlur(2.0)) for k in K]).resize((3072, 3072), Image.BOX)      # miękka krawędź 0,5 m: próg w shaderze daje z niej gładką linię bez schodków
    im.point(lambda v: min(255, round(v / 16) * 16)).save(plik, lossless=True, quality=90, method=6); return kostka.resize((1400, 1400))      # bezstratnie: podpróbkowanie barw mieszałoby kanały

def buduj(K, tab):
    """oznakowanie i obiekty; K = kit, tab = tablica z atlasu"""
    K.phase = "W"; Z = .012
    def linia(a, b, w=.12, m="Oznak_Biale", z=Z):
        L = math.dist(a, b) or 1; n = (-(b[1] - a[1]) / L * w / 2, (b[0] - a[0]) / L * w / 2); K.quad(m, (a[0] - n[0], a[1] - n[1], z), (b[0] - n[0], b[1] - n[1], z), (b[0] + n[0], b[1] + n[1], z), (a[0] + n[0], a[1] + n[1], z), 999)
    def wozek(p):
        """biały symbol wózka pośrodku miejsca, 1,1 x 1,6 m, górą w głąb miejsca: przy placu ku stadionowi (zdjęcie z drona), na P5 od alejki między rzędami"""
        q = [np.array(c) for c in p]; c = sum(q) / 4; i = 0 if math.dist(q[0], q[1]) > math.dist(q[1], q[2]) else 1; g = q[i + 1] - q[i]; g = g / np.linalg.norm(g)
        if (g[1] < 0 if abs(g[1]) > abs(g[0]) else g[0] * (c[0] + 69.15) < 0): g = -g
        x = np.array([g[1], -g[0]]); P = lambda u, v: tuple(c + x * u + g * v); W, M = .13, "Oznak_Wozek"      # osobna siatka: w Oznak_Biale (600 m) kwantyzacja szarpie krawędzie
        def lam(o):                                                 # łamana z zachodzącymi końcami
            for a, b in zip(o[:-1], o[1:]): a, b = np.array(P(*a)), np.array(P(*b)); e = (b - a) / np.linalg.norm(b - a) * W * .3; linia(tuple(a - e), tuple(b + e), W, M)
        K.poly(M, [(*P(-.13 + .13 * math.cos(k * math.pi / 6), .67 + .13 * math.sin(k * math.pi / 6)), Z) for k in range(12)])                    # głowa
        lam([(-.12, .46), (-.08, -.12), (.26, -.12), (.42, -.62), (.55, -.57)]); lam([(-.10, .20), (.22, .20)])                                             # tułów, siedzisko, noga, ręka
        O = np.linspace(math.radians(118), math.radians(345), 19); k = lambda r, w: (*P(-.10 + r * math.cos(w), -.34 + r * math.sin(w)), Z)
        for a, b in zip(O[:-1], O[1:]): K.poly(M, [k(.355, a), k(.485, a), k(.485, b), k(.355, b)])                                                          # koło
    byly = set()
    for p, t, _ in miejsca():
        if t == "i": wozek(p)
        if t == "i":
            q = p if sum(p[i][0] * p[(i + 1) % 4][1] - p[(i + 1) % 4][0] * p[i][1] for i in range(4)) > 0 else p[::-1]; K.quad("Oznak_Niebieskie", *[(*c, .008) for c in q], 999)
        for i in range(4):
            a, b = p[i], p[(i + 1) % 4]; k = tuple(sorted(((round(a[0], 0), round(a[1], 0)), (round(b[0], 0), round(b[1], 0)))))
            if k in byly: continue
            byly.add(k); linia(a, b)
    for p in UNII:                                                  # oś jezdni przerywana, krawędzie przy bramach
        for a, b in zip(p[:-1], p[1:]):
            L = math.dist(a, b); s = 0
            while s < L - 1: q = lambda t: (a[0] + (b[0] - a[0]) * t / L, a[1] + (b[1] - a[1]) * t / L); linia(q(s), q(min(L, s + 4)), .14); s += 6.5
    for y0 in (-84, 88):                                            # przejścia dla pieszych
        x = unii_x(y0)
        for k in range(8): X = x - 3.7 + k * 1.05; linia((X - .5, y0 - 2), (X + .5, y0 + 2), .5)
    for y in range(-66, 80, 3): linia((78.2, y), (78.2, y + 1.5), .1)
    for i in range(14): linia((79 + .2 * (i % 2), -72 - i * .9), (81.6, -73.4 - i * .9), .1)
    # krawężniki
    for z in ZIELEN[:5]:
        for a, b in zip(z, z[1:] + z[:1]):
            L = math.dist(a, b)
            if L < .3: continue
            c = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); K.obox("Krawez", c, ((b[0] - a[0]) / L, (b[1] - a[1]) / L), L / 2, .07, 0, .11)
    for sg in (-1, 1):                                              # krawężniki al. Unii, przerwy przy bramach i ulicy bocznej
        for y in range(-150, 130, 4):
            if sg < 0 and -98 < y < 106 or sg > 0 and 69 < y < 78: continue
            o = 7.75 if sg > 0 and y < 0 else 4.36; a, b = (unii_x(y) + sg * o, y), (unii_x(y + 4) + sg * (7.75 if sg > 0 and y + 4 <= 0 else 4.36), y + 4); L = math.dist(a, b); K.obox("Krawez", ((a[0] + b[0]) / 2, y + 2), ((b[0] - a[0]) / L, 4 / L), L / 2, .08, 0, .12)
    for z in ZYWOPLOT:                                              # żywopłoty w donicach gruntowych
        a, b, c_, d = z; L = math.dist(a, b); B = math.dist(b, c_); c = (sum(q[0] for q in z) / 4, sum(q[1] for q in z) / 4); K.obox("Zywoplot", c, ((b[0] - a[0]) / L, (b[1] - a[1]) / L), L / 2 - .15, B / 2 - .15, 0, .95)
    # mur z płyt od strony lasu i ogrodzenie wewnętrzne przy drodze północnej
    def plot(p, m, h, slup, krok):
        for a, b in zip(p[:-1], p[1:]):
            L = math.dist(a, b); u = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); n = max(1, round(L / krok))
            if m == "Mur": K.obox(m, ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), u, L / 2, .06, 0, h)
            else: K.quad(m, (*a, .05), (*b, .05), (*b, h), (*a, h), 99, uv=True)
            for i in range(n + 1): q = (a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n); K.obox(slup, q, u, .09, .1, 0, h + .06) if m == "Mur" else K.tube(slup, [(*q, 0), (*q, h + .05)], .035, 4)
    plot([(-140, 168), (-110, 167), (-88, 160), (-78, 157), (-32, 142), (25, 122.6), (66, 109.7)], "Mur", 2.25, "Beton", 2.5)
    plot([(-32, 125), (-2, 125), (25, 116), (64, 103.4)], "Ogrodzenie", 2.0, "Stal_Ciemna", 2.5); plot([(-32, 125), (-32, 134), (-71, 144)], "Ogrodzenie", 2.0, "Stal_Ciemna", 2.5)
    def szlaban(p, u, L):                                           # uniesiony, obok słupek z czytnikiem
        K.obox("Panel_Jasny", p, u, .18, .18, 0, 1.05); n = 8
        for i in range(n): f = lambda t: (p[0] + u[0] * L * t * .34, p[1] + u[1] * L * t * .34, 1 + L * t * .94); K.tube("Oznak_Biale" if i % 2 else "Wn_Czerwona", [f(i / n), f((i + 1) / n)], .045, 5)
    szlaban((66, 109), (.33, -.94), 6); szlaban((43, -171), (.95, .3), 5); szlaban((-99, -42), (.9, .43), 5); szlaban((-71, 144), (-.97, .26), 5)
    szlaban((17.0, -268.7), (.305, .952), 3.4); szlaban((19.3, -261.5), (-.305, -.952), 3.4); szlaban((-293.4, -60.4), (-.25, -.97), 4.5); szlaban((-295.5, -105.2), (-.96, .28), 5)      # brama 4, wjazd zachodni i wjazd za Atlas Arenę
    for c, u in (((19.4, -258.6), (.305, .952)), ((-297.2, -69.6), (.36, .93))): K.obox("Ks_Biala", c, u, 1.0, .8, .08, 2.35); K.obox("Ks_Okno", c, u, 1.02, .5, 1.05, 1.95, top=False); K.obox("Ks_Okno", c, u, .7, .82, 1.05, 1.95, top=False); K.obox("Ks_Granat", c, u, 1.08, .88, 2.35, 2.5, bottom=True)      # budki przy szlabanach
    # słup kratowy 110 kV przy murze i linia na wschód (OSM)
    def slup(cx, cy, kier, gest):
        ca, sa = math.cos(kier), math.sin(kier); R = lambda a, b, z: (cx + a * ca - b * sa, cy + a * sa + b * ca, z); H = 45; pol = lambda z: 3.1 - 2.45 * min(1, z / 33); lv = [0, 6, 11.5, 16.5, 21, 25, 29, 33, 37, 41, H] if gest else [0, 11, 21, 29, 37, H]; g = .09 if gest else .13
        for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)): K.tube("Stal", [R(sx * pol(z), sy * pol(z), z) for z in lv], g * 1.3, 4)
        for z0, z1 in zip(lv[:-1], lv[1:]):
            a, b = pol(z0), pol(z1)
            for (x0, y0), (x1, y1) in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1))):
                K.tube("Stal", [R(x0 * a, y0 * a, z0), R(x1 * b, y1 * b, z1)], g * .6, 3); K.tube("Stal", [R(x1 * a, y1 * a, z0), R(x0 * b, y0 * b, z1)], g * .6, 3); K.tube("Stal", [R(x0 * b, y0 * b, z1), R(x1 * b, y1 * b, z1)], g * .5, 3)
        for z, r in ((27, 5.2), (32, 6.6), (37, 5.0)):
            for s in (-1, 1):
                for e in (-.6, .6): K.tube("Stal", [R(e, s * .6, z), R(0, s * r, z + .2)], g * .8, 3); K.tube("Stal", [R(e, s * .6, z + 1.7), R(0, s * r, z + .2)], g * .6, 3)
                K.tube("Panel", [R(0, s * r, z + .2), R(0, s * r, z - 1.5)], .11, 5)
        return [R(0, s * r, z - 1.5) for z, r in ((27, 5.2), (32, 6.6), (37, 5.0)) for s in (-1, 1)] + [R(0, 0, H)]
    T = W[797798044][:3]; P = []
    for i, t in enumerate(T): a, b = T[max(0, i - 1)], T[min(2, i + 1)]; P.append(slup(*t, math.atan2(b[1] - a[1], b[0] - a[0]), i == 0))
    for a, b in zip(P[:-1], P[1:]):
        for p, q in zip(a, b): L = math.dist(p, q); K.tube("Stal_Ciemna", [tuple(p[k] + (q[k] - p[k]) * t / 14 - (L * .028 * 4 * (t / 14) * (1 - t / 14) if k == 2 else 0) for k in range(3)) for t in range(15)], .025, 3)
    # latarnie al. Unii, stojaki rowerowe, tablice parkingów
    for x, y in latarnie(): K.tube("Stal", [(x, y, 0), (x, y, 8.6), (x + .5, y, 9.3), (x + 2.2, y, 9.6)], [.1, .07, .05, .05], 6); K.box("Lampa", x + 1.7, x + 2.6, y - .16, y + .16, 9.52, 9.66, bottom=True)
    for i in range(10): x, y = 72.4, 62 + i * .9; K.tube("Stal", [(x, y, 0), (x, y, .8), (x + .8, y, .8), (x + .8, y, 0)], .025, 5)
    for t, x, y, r in (("P1", -30, -147, (1, 0)), ("P3", -87.9, 14.5, (0, -1)), ("P4", -90, 129.5, (0, 1)), ("P5", -58.5, 141, (-1, 0)), ("P5", 88, 96.5, (0, 1))):
        n = (r[1], -r[0]); K.tube("Stal", [(x, y, 0), (x, y, 3.2)], .04, 6); tab(t, (x + n[0] * .06, y + n[1] * .06, 2.75), r, 1.6, .8); tab(t, (x - n[0] * .06, y - n[1] * .06, 2.75), (-r[0], -r[1]), 1.6, .8)
