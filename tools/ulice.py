"""Ulice, chodniki, drogi rowerowe, torowiska i latarnie wokół stadionu z OpenStreetMap (data/okolica.json): wspólne źródło dla maski nawierzchni, mapy świateł, oznakowania i ruchu.
Kanały maski: R kostka, G asfalt, B trawa, R+G droga rowerowa, R+B tłuczeń, G+B płyty betonowe (dekoduje src/otoczenie.ts)."""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import geo, strefa, teren
KIND = {"kostka": (1, 0, 0), "asfalt": (0, 1, 0), "trawa": (0, 0, 1), "rower": (1, 1, 0), "tluczen": (1, 0, 1), "plyty": (0, 1, 1)}
JEZDNIE = ("primary", "secondary", "tertiary", "primary_link", "secondary_link", "tertiary_link")
def pasy(t): 
    try: return int(t.get("lanes", 2 if t.get("oneway") != "yes" else 1))
    except ValueError: return 2
def szer(t): return 8.6 if "Unii" in t.get("name", "") and pasy(t) <= 2 else pasy(t) * 3.4 + 1.0
UL = [(i, t, g) for i, t, g in teren.ULICE if not t.get("tunnel") and t.get("layer", "0")[0] != "-"]
DROGI = [(i, t, g) for i, t, g in UL if t.get("highway") in JEZDNIE]
def _naw(t, dom):
    s = t.get("surface", ""); return {"asphalt": "asfalt", "concrete": "plyty", "sett": "kostka", "paving_stones": "kostka", "fine_gravel": "tluczen", "gravel": "tluczen", "compacted": "tluczen", "ground": "tluczen", "dirt": "tluczen", "grass": "trawa"}.get(s, dom)
POLUDNIE = [(teren.X0, teren.Y0), (teren.X1, teren.Y0), (teren.X1, teren.Y1), (230, 460)] + [(strefa.unii_x(y) + 3, y) for y in range(450, -160, -10)] + [(52, -175), (30, -240), (18, -272), (-60, -318), (-160, -286), (-262, -166), (-420, -110)]      # tło trawiaste zamiast rozmytej ortofotomapy
PLAC_DWORCA = [(66, -180), (79, -186), (66, -233), (73, -240), (54, -286), (36, -284), (52, -222), (60, -196)]      # czerwona kostka przed pawilonem przy al. Unii (Street View); barwę nadaje shader gruntu
def maluj(x0, y1, wx, wy, s):
    """trzy obrazy L (R, G, B) prostokąta od lewego górnego rogu (x0, y1), s pikseli na metr"""
    from PIL import Image, ImageDraw
    K = [Image.new("L", (round(wx * s), round(wy * s)), 0) for _ in range(3)]; D = [ImageDraw.Draw(k) for k in K]; px = lambda p: ((p[0] - x0) * s, (y1 - p[1]) * s)
    def pole(p, k):
        if len(p) > 2: [D[i].polygon([px(q) for q in p], fill=255 * KIND[k][i]) for i in range(3)]
    def tasma(p, w, k):
        for i in range(3):
            f = 255 * KIND[k][i]; D[i].line([px(q) for q in p], fill=f, width=max(1, round(w * s)), joint="curve")
            for q in p: a, b = px(q); r = w * s / 2; D[i].ellipse([a - r, b - r, a + r, b + r], fill=f)
    pole(POLUDNIE, "trawa"); P = [(t, [tuple(q) for q in g]) for _, t, g in teren.O["pokrycie"]]
    for t, g in P:
        if t.get("landuse") == "grass" or t.get("leisure") in ("park", "garden") or t.get("natural") == "scrub":
            if g[0] == g[-1] and not (t.get("leisure") == "park"): pole(g, "trawa")
    for t, g in P:
        if t.get("amenity") == "parking" and g[0] == g[-1]: pole(g, _naw(t, "kostka"))
    for _, t, g in teren.ULICE:
        if t.get("railway") in ("rail", "disused", "tram") and not t.get("tunnel"): tasma(g, 7.5 if t["railway"] != "tram" else 3.4, "tluczen")
    for _, t, g in UL:
        if t.get("bridge") or t.get("highway") not in ("service", "residential", "unclassified", "track", "living_street", "pedestrian", "footway", "path", "steps", "platform"): continue
        h = t["highway"]; auto = h in ("service", "residential", "unclassified", "living_street")
        if t.get("area") == "yes" or h in ("pedestrian", "platform") and g[0] == g[-1]: pole(g, _naw(t, "kostka")); continue
        if auto: tasma(g, 6 if h != "service" else 3.4 if t.get("service") else 4.2, _naw(t, "asfalt"))
    for _, t, g in UL:
        if t.get("highway") in ("footway", "path", "steps", "track") and not t.get("bridge") and t.get("area") != "yes": tasma(g, 2.0 if t["highway"] != "track" else 2.8, _naw(t, "plyty" if t["highway"] in ("steps", "footway") else "tluczen"))
    pole(PLAC_DWORCA, "kostka")
    for _, t, g in UL:
        a = t.get("area:highway")
        if a and g[0] == g[-1] and not t.get("man_made"): pole(g, "asfalt" if a in JEZDNIE or a in ("service", "residential") else "rower" if a == "cycleway" else "kostka" if a in ("footway", "traffic_island", "emergency") else "trawa" if a == "grass" else "asfalt")
    for _, t, g in DROGI:
        if not t.get("bridge"): tasma(g, szer(t), "asfalt")
    for _, t, g in UL:
        if t.get("highway") == "cycleway" and not t.get("bridge"): tasma(g, 2.6, "rower")
    return K
def wzdluz(g, krok, start=0.):
    """punkty co `krok` m z kierunkiem: (x, y, ux, uy)"""
    out = []; s = start
    for a, b in zip(g[:-1], g[1:]):
        L = math.dist(a, b)
        if L < 1e-6: continue
        while s < L: out.append((a[0] + (b[0] - a[0]) * s / L, a[1] + (b[1] - a[1]) * s / L, (b[0] - a[0]) / L, (b[1] - a[1]) / L)); s += krok
        s -= L
    return out
def najblizsza(p, drogi=DROGI):
    """(odległość, kierunek do osi, tagi) najbliższej jezdni"""
    b = (1e9, (1, 0), {})
    for _, t, g in drogi:
        for a, c in zip(g[:-1], g[1:]):
            dx, dy = c[0] - a[0], c[1] - a[1]; L = dx * dx + dy * dy
            if L < 1e-6: continue
            u = min(1, max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)); q = (a[0] + u * dx - p[0], a[1] + u * dy - p[1]); d = math.hypot(*q)
            if d < b[0]: b = (d, (q[0] / max(d, 1e-6), q[1] / max(d, 1e-6)), t)
    return b
WEJSCIA = [(73.6, -195.5), (66.8, -214.3), (63.9, -223.9), (61, -233.5), (127, -264), (137, -267), (148, -270), (120, -285), (124, -298)]
MASZTY_P1 = [(-112, -152), (-62, -167), (-12, -182), (-97, -200), (-47, -215), (3, -230), (-84, -246), (-34, -262)]      # maszty na parkingu P1: istnieją (zdjęcia 06.2022 i z drona), rozstaw przybliżony
def latarnie():
    """[(x, y, z podstawy, h, ux, uy, wysoki maszt)]: słupy z OSM, wzdłuż al. Unii co 31 m po stronie parku, na pozostałych jezdniach uzupełnione co 38 m"""
    out = []; daleko = lambda x, y, r: all(math.hypot(x - q[0], y - q[1]) > r for q in out)
    def dodaj(x, y, wys=None):
        if not (teren.X0 + 5 < x < teren.X1 - 5 and teren.Y0 + 5 < y < 880): return
        if -180 < x < 86 and -286 < y < 170 and not (y < -165 and x > 20): return                                  # plac stadionu: lampy w build_stadion.py i strefa.py
        d, u, t = najblizsza((x, y)); w = t.get("highway") in ("primary", "secondary") and d < 22 if wys is None else wys
        out.append((x, y, teren.zunii(x, y), 14. if w else 8.6, *u, bool(w)))
    for _, t, g in teren.O["punkty"]:
        if t.get("highway") == "street_lamp" and daleko(*g[0], 9): dodaj(*g[0])
    for x, y in MASZTY_P1: out.append((x, y, 0., 12., 1., 0., True))
    for y in list(range(181, 870, 31)) + [-181, -212, -243, -274, -305, -330]:
        x = strefa.unii_x(y) - 5.6 if y > -190 else next((a + (c - a) * (y - b) / (d - b) for i in (1006465406, 601027906, 563281430, 1058667165, 1006465407) for (a, b), (c, d) in zip(teren.WG[i][:-1], teren.WG[i][1:]) if min(b, d) <= y <= max(b, d) and b != d), 30) - 9.5
        if daleko(x, y, 12): dodaj(x, y, False)
    for _, t, g in DROGI:
        if "Unii" in t.get("name", ""): continue
        for x, y, ux, uy in wzdluz(g, 38, 12):
            o = szer(t) / 2 + 1.2; x, y = x + uy * o, y - ux * o
            if daleko(x, y, 27) and najblizsza((x, y))[0] > 3 and not any(teren.w_wielokacie((x, y), m) for m in teren.M_TORY): dodaj(x, y)
    return out
def trasy():
    """osie ruchu dla src/auta.ts: {p: [x, y, z], pasy: [[kierunek, przesunięcie w prawo]], v: m/s, co: średni odstęp}"""
    P = sorted({(round(a, 2), round(b, 2)) for i in (178601231, 24228536, 24228523, 601027905, 165296651, 563281432, 563281430, 1058667165, 1006465406, 601027906) for a, b in teren.WG[i]} | {(round(a, 2), round(b, 2)) for p in strefa.UNII for a, b in p}, key=lambda q: q[1]); u = [P[0]]
    for p in P[1:]:
        if math.dist(p, u[-1]) > 4: u.append(p)
    def z3(g, f): return [[round(x, 2), round(y, 2), round(f(x, y), 2)] for x, y, _, _ in wzdluz(g, 8)]
    out = [{"p": z3(u, teren.zunii), "pasy": [[1, 1.75], [-1, 1.75]], "v": 12.6, "co": 62}]
    B = {i: g for i, t, g in DROGI if t["highway"] == "secondary" and "Bandurskiego" in t.get("name", "")}; konce = {g[-1] for g in B.values()}; lan = []
    for i, g in B.items():
        if g[0] in konce: continue
        c = list(g); uz = {i}
        while (n := next((k for k, h in B.items() if k not in uz and h[0] == c[-1]), None)): c += B[n][1:]; uz.add(n)
        lan.append(c)
    dl = lambda c: sum(math.dist(a, b) for a, b in zip(c[:-1], c[1:]))
    for c in sorted(lan, key=dl)[-2:]: out.append({"p": z3(c, teren.z), "pasy": [[1, -1.7], [1, 1.8]], "v": 16, "co": 58})
    print("trasy", [(len(o["p"]), o["p"][0], o["p"][-1]) for o in out]); return out
def swiatlo(plik, lampy):
    """mapa świateł na gruncie, 1 px = 1 m, obszar terenu: R latarnie sodowe, G białe maszty parkingów (zdjęcie nocne z drona)"""
    import numpy as np
    from PIL import Image
    W, H = teren.X1 - teren.X0, teren.Y1 - teren.Y0; S, B = np.zeros((H, W)), np.zeros((H, W)); Y, X = np.mgrid[-46:47, -46:47]
    import json
    PLAC = [tuple(q[:2]) for q in json.load(open(geo.ROOT + "/public/assets/stadion.json"))["lampy"]] + [tuple(q) for q in strefa.latarnie()]
    # oprawy pod okapem dworca i wzdłuż pawilonu przy al. Unii (położenie umowne)
    lampy = lampy + [(x, y, 0, 6., 0, 0, False) for x, y in WEJSCIA]
    for x, y, _, h, ux, uy, w in lampy + [(x, y, 0, 8.6, 0, 0, None) for x, y in PLAC]:
        k = np.clip(.62 / (1 + (X * X + Y * Y) * .012 + (X * X + Y * Y) ** 2 * .00001) - .02, 0, 2) if w is None else np.clip(1 / (1 + (X * X + Y * Y) / (h * h * .9)) ** 1.3 - .02, 0, 1) * (.55 if (x, y) in MASZTY_P1 else 1.25 if w else 1.15); i, j = round(x + ux * 1.5 - teren.X0), round(teren.Y1 - y - uy * 1.5); a, b, c, d = max(0, j - 46), min(H, j + 47), max(0, i - 46), min(W, i + 47)
        if a < b and c < d: (B if (x, y) in MASZTY_P1 or w is None and x < 60 else S)[a:b, c:d] += k[a - j + 46:b - j + 46, c - i + 46:d - i + 46]
    def kanal(M): M[:2] = M[-2:] = 0; M[:, :2] = M[:, -2:] = 0; return Image.fromarray(((np.clip(M / 1.6, 0, 1) ** .5 * 63).round() * 4).astype("u1"))
    Image.merge("RGB", [kanal(S), kanal(B), Image.new("L", (W, H), 0)]).save(plik, lossless=True, quality=90, method=6)
if __name__ == "__main__":
    from PIL import Image
    K = maluj(teren.X0, teren.Y1, teren.X1 - teren.X0, teren.Y1 - teren.Y0, 2); Image.merge("RGB", K).save(sys.argv[1]); L = latarnie(); print("lampy", len(L)); trasy(); swiatlo(sys.argv[2], L)
    import numpy as np; Image.fromarray(np.clip((teren.Z[::-1] + 7) * 25, 0, 255).astype("u1")).resize((900, 1100)).save(sys.argv[3])
