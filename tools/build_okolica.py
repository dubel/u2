"""Dworzec Łódź Kaliska, tory, wiadukty, latarnie, krawężniki i oznakowanie ulic -> build/okolica.raw.glb (osobny plik: własna kwantyzacja, stadion bez zmian).
Uruchomienie: npm run model:okolica. Rzuty z OpenStreetMap, wysokości z tools/teren.py, wygląd ze Street View 07.2026 i zdjęć prasowych (tylko oglądane). Wymiary i pewność: docs/pomiary.md."""
import bpy, math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import geo, strefa, teren, ulice
from kit import Kit, occlusion
from teren import z, ztor, zmost, zunii, w_wielokacie, O, WG
K = Kit(); K.phase = "W"; BUD = {i: [tuple(p) for p in g] for i, _, g in O["budynki"]}; rnd = np.random.default_rng(1908)
jedn = lambda a, b: ((b[0] - a[0]) / (math.dist(a, b) or 1), (b[1] - a[1]) / (math.dist(a, b) or 1))
def przesun(g, o):                                                   # łamana odsunięta w lewo o `o` metrów
    out = []
    for i, p in enumerate(g): u = jedn(g[max(0, i - 1)], g[min(len(g) - 1, i + 1)]); out.append((p[0] - u[1] * o, p[1] + u[0] * o))
    return out
def gesto(g, krok): return [q[:2] for q in ulice.wzdluz(g, krok)] + [tuple(g[-1])]
def pas(m, g, a, b, f, dz=0., uv=False):
    """pas wzdłuż łamanej między odsunięciami a > b (w lewo od kierunku), wysokość f(x, y) + dz; uv: (w poprzek, wzdłuż) w metrach"""
    L, P = przesun(g, a), przesun(g, b); s = 0
    for i in range(len(g) - 1):
        d = math.dist(g[i], g[i + 1])
        if d > .02: K.poly(m, [(*q, f(*q) + dz) for q in (P[i], P[i + 1], L[i + 1], L[i])], [(0, s), (0, s + d), (a - b, s + d), (a - b, s)] if uv else None)
        s += d
def scianka(m, g, z0, z1, uv=False):                                 # pionowa wstęga; z0, z1 funkcje (x, y); lico po prawej stronie kierunku
    s = 0
    for a, b in zip(g[:-1], g[1:]):
        d = math.dist(a, b)
        if d > .02: K.poly(m, [(*a, z0(*a)), (*b, z0(*b)), (*b, z1(*b)), (*a, z1(*a))], [(s, 0), (s + d, 0), (s + d, z1(*b) - z0(*b)), (s, z1(*a) - z0(*a))] if uv else None)
        s += d
def ccw(g): g = [tuple(p) for p in (g[:-1] if g[0] == g[-1] else g)]; return g if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(g, g[1:] + g[:1])) > 0 else g[::-1]
def belka(m, a, b, r, n=4): K.tube(m, [a, b], r, n)

# ---- tory: podkłady i szyny w jednym pasie (rysunek w shaderze Ok_Tor)
for t, g in [(t, g) for _, t, g in teren.ULICE if t.get("railway") == "rail"]:
    q = gesto(g, 6); q = [p for p in q if teren.X0 + 12 < p[0] < teren.X1 - 12 and teren.Y0 + 12 < p[1] < teren.Y1 - 12]
    if len(q) > 1: pas("Ok_Tor", q, 1.3, -1.3, lambda x, y: max(ztor(x, y), z(x, y) if not any(w_wielokacie((x, y), m) for m in teren.M_TORY) else -99), .13, uv=True)
# ---- perony
KR = {i: [tuple(p) for p in WG[i]] for i in range(1210722843, 1210722852) if i in WG}; ZP = .76; zp = lambda x, y: ztor(x, y) + ZP
def peron(lewa, prawa):
    """lewa i prawa krawędź w tym samym kierunku, prawa po prawej"""
    n = 46; A, B = (((lambda g, L: [g[min(len(g) - 1, round(k * (len(g) - 1) / n))] for k in range(n + 1)])(gesto(g, .5), 0)) for g in (lewa, prawa))
    for i in range(n): K.poly("Ok_Peron", [(*p, zp(*p)) for p in (B[i], B[i + 1], A[i + 1], A[i])], [(0, 0)] * 4)
    scianka("Ok_Beton", B, lambda x, y: ztor(x, y) - .1, zp); scianka("Ok_Beton", A[::-1], lambda x, y: ztor(x, y) - .1, zp)
    for g, s in ((A, -1), (B, 1)): pas("Ok_Zolta", g, s * .95 + .06, s * .95 - .06, zp, .015); pas("Ok_Linie", g, s * .1 + .1, s * .1 - .1, zp, .012)
peron(KR[1210722849], KR[1210722848][::-1])
peron(KR[1210722851], KR[1210722850][::-1]); peron(KR[1210722843][::-1], KR[1210722845]); peron(KR[1210722847], przesun(KR[1210722847], -4.2)); peron(przesun(KR[1210722846], -4.0)[::-1], KR[1210722846][::-1])
def wiata(g, h, zf, slupy=9., srodek=True):
    """zadaszenie: płyta na obrysie, spód ze świetlówkami, słupy w osi z rozwidleniem"""
    g = ccw(g); c = np.mean(g, 0); M = np.cov((np.array(g) - c).T); w, V = np.linalg.eigh(M); u = V[:, 1]; v = np.array([-u[1], u[0]]); s = [(np.array(p) - c) @ u for p in g]; t = [(np.array(p) - c) @ v for p in g]; W = max(t) - min(t)
    zz = [zf(*p) + h for p in g]; K.prism("Ok_Wiata", g, zz, [q + .32 for q in zz], bottom=False, size=99); K.poly("Ok_Wiata_Spod", [(*p, q) for p, q in zip(g, zz)][::-1])
    a = min(s) + 3
    while a < max(s) - 2:
        p = c + u * a
        if not w_wielokacie(tuple(p), g): a += slupy; continue
        b = zf(*p); K.obox("Ok_Slup", p, u, .13, .13, b, b + h - 1.1)
        for k in (-1, 1): q = p + v * k * W * .33; belka("Ok_Slup", (*p, b + h - 1.2), (*q, b + h), .075)
        if a + slupy < max(s): m = p + u * slupy / 2; K.obox("Ok_Swietlowka", m, u, 1.6, .07, zf(*m) + h - .09, zf(*m) + h - .02, bottom=True)
        a += slupy
for i in (850582006, 850582007, 328318937, 1303214838, 1303214839): wiata(BUD[i], 3.7, zp)
wiata(BUD[103270453], 4.6, z, 8); wiata(BUD[1307280672], 2.7, z, 6)
for i in (842466017,): wiata(BUD[i], 2.9, zp, 5)

# ---- wiadukty: al. Unii i oba torowe nad al. Bandurskiego
from PIL import Image
KM = ulice.maluj(teren.X0, teren.Y1, teren.X1 - teren.X0, teren.Y1 - teren.Y0, 2); MG = np.asarray(KM[1]) > 128; MR = np.asarray(KM[0]) > 128; MB = np.asarray(KM[2]) > 128
def co(x, y): i, j = int((x - teren.X0) * 2), int((teren.Y1 - y) * 2); return (bool(MR[j, i]), bool(MG[j, i]), bool(MB[j, i])) if 0 <= i < MG.shape[1] and 0 <= j < MG.shape[0] else (False,) * 3
asf = lambda x, y: co(x, y) == (False, True, False)
def wiadukt(g, f, gora, grub, os_, barier=True):
    g = ccw(g); q = [p for a, b in zip(g, g[1:] + g[:1]) for p in gesto([a, b], 12)[:-1]]; K.prism("Ok_Most", q, [f(*p) - grub for p in q], [f(*p) for p in q], top=False, bottom=True, size=99); K.poly(gora, [(*p, f(*p)) for p in q])
    os_ = np.array(os_) / np.linalg.norm(os_); n = np.array([-os_[1], os_[0]])
    for a, b in zip(q, q[1:] + q[:1]):                               # gzyms i balustrada na bokach, bez czół
        L = math.dist(a, b); u = jedn(a, b)
        if L < .6 or abs(np.dot(u, os_)) < .5 or not barier: continue
        c = ((a[0] + b[0]) / 2 - u[1] * .2, (a[1] + b[1]) / 2 + u[0] * .2); K.obox("Ok_Beton", c, u, L / 2, .22, f(*c) - .05, f(*c) + .22); K.quad("Ok_Balustrada", (*a, f(*a) + .22), (*b, f(*b) + .22), (*b, f(*b) + 1.3), (*a, f(*a) + 1.3), 99, uv=True)
    xs, ys = zip(*q); c = np.array([sum(xs) / len(xs), sum(ys) / len(ys)])
    for i in range(-14, 15):                                          # filary tam, gdzie pod spodem nie ma jezdni ani torów
        for j in range(-9, 10):
            p = c + os_ * i * 7 + n * j * 5.5
            if all(w_wielokacie(tuple(p + d), q) for d in (os_ * 2, -os_ * 2, n * 1.5, -n * 1.5)) and f(*p) - z(*p) > 3.6 and not any(asf(*(p + d)) or co(*(p + d))[0] for d in (os_, -os_, n, -n)): K.tube("Ok_Beton", [(*p, z(*p) - .5), (*p, f(*p) - grub + .05)], .45, 8)
OSU = (75, 172); fu = lambda x, y: zmost(y)
wiadukt(teren.M_UNII, fu, "Ok_Asfalt", 1.25, OSU); wiadukt(WG[1082823878], lambda x, y: ztor(x, y) + .02, "Ok_Tluczen", 1.3, (.42, .9)); wiadukt(WG[405815501], lambda x, y: ztor(x, y) + .02, "Ok_Tluczen", 1.3, (.4, .91))
# mur oporowy torowiska od strony al. Unii i ogrodzenie na nim
MUR = gesto(teren.MUR, 6); zm_ = lambda x, y: ztor(x + 5, y - 2) + .35; print('skrajny tor', teren.SKRAJ)
scianka("Ok_Mur", MUR[::-1], lambda x, y: min(z(x, y), 0) - 1.2, zm_); scianka("Ok_Mur", przesun(MUR, -.3), lambda x, y: ztor(x + 5, y - 2) - 2.6, zm_); pas("Ok_Beton", MUR, .06, -.36, zm_, .0); scianka("Ok_Balustrada", przesun(MUR, -.15), zm_, lambda x, y: zm_(x, y) + 1.1, uv=True)
# ---- sieć trakcyjna: bramki kratowe w miejscach z ortofotomapy, przewody
BRAMKI = [((112.5, -169.4), (158, -188.7)), ((89.4, -217), (138, -234.8)), ((71.8, -274), (113.8, -292)), ((188.3, -173), (219.6, -180)), ((178.8, -220), (211, -226.6)), ((166.5, -262), (202.5, -269.8)), ((161.8, -303), (193, -310)), ((155, -340), (183.6, -347)), ((51.9, -334.6), (89.8, -347.9)), ((149.5, -374), (172, -382)), ((32, -386.7), (66, -398)), ((142, -142), (185.5, -150.5)),
    ((292, 385), (312, 378.5)), ((300, 340), (318, 334)), ((267.6, 312.7), (290, 306)), ((282, 285), (299.6, 280)), ((251.7, 241), (278.5, 233.4)), ((249, 212), (268, 205.7)), ((246, 182.6), (267.6, 175)), ((240, 153.5), (259.7, 147.4)), ((271.7, 162.6), (289.8, 156)), ((229.7, 117.7), (250, 111.6)), ((221, 92.8), (243, 86)), ((255.8, 91), (276, 83.7)),
    ((150, -88), (196, -103)), ((172, -36), (222, -52)), ((190, 14), (240, -2)), ((205, 56), (255, 42))]      # cztery ostatnie: położenie przybliżone
for a, b in BRAMKI:
    a, b = np.array(a), np.array(b); L = np.linalg.norm(b - a); u = (b - a) / L; za, zb = z(*a), z(*b); h = max(za, zb) + 7.6; n = round(L / 2.4); q = lambda s, k: (*(a + u * s), h + k * .75)
    for k in (0, 1): belka("Ok_Trakcja", q(-.3, k), q(L + .3, k), .055)
    for i in range(n): belka("Ok_Trakcja", q(L * i / n, i % 2), q(L * (i + 1) / n, (i + 1) % 2), .035, 3)
    for p, zz in ((a, za), (b, zb)):
        v = np.array([-u[1], u[0]]) * .3
        for s in (-1, 1): belka("Ok_Trakcja", (*(p + v * s), zz - .5), (*(p + v * s * .5), h + .8), .07)
        for i in range(5): belka("Ok_Trakcja", (*(p + v * (1 if i % 2 else -1)), zz + i * 1.6), (*(p + v * (-1 if i % 2 else 1)), zz + (i + 1) * 1.6), .03, 3)
for g in teren.SZYNY:
    q = [p for p in gesto(g, 24) if -420 < p[1] < 330 and p[0] < 330]
    if len(q) > 1 and sum(math.dist(a, b) for a, b in zip(q[:-1], q[1:])) > 60: K.tube("Ok_Trakcja", [(*p, ztor(*p) + 5.7) for p in q], .022, 3)
# ---- pociągi przy peronach
def pociag(kr, bok, y0, n, dl=18.6):
    g = gesto(kr, 1); g = g if g[0][1] < g[-1][1] else g[::-1]; g = przesun(g, bok); i = min(range(len(g)), key=lambda k: abs(g[k][1] - y0)); G = lambda s: g[min(len(g) - 1, i + round(s))]
    for k in range(n):
        a, b = np.array(G(k * (dl + .8))), np.array(G(k * (dl + .8) + dl)); u = (b - a) / np.linalg.norm(b - a); v = np.array([-u[1], u[0]]) * 1.43; zz = ztor(*((a + b) / 2)) + .32; H1, H2 = zz + 3.1, zz + 3.75; w = v * .62
        for s in (1, -1):
            A, B = (a - v, b - v) if s > 0 else (b + v, a + v); K.poly("Ok_Pociag", [(*A, zz + .55), (*B, zz + .55), (*B, H1), (*A, H1)], [(0, 0), (dl, 0), (dl, 2.55), (0, 2.55)]); C, D = (a - w, b - w) if s > 0 else (b + w, a + w); K.poly("Ok_Pociag_Dach", [(*A, H1), (*B, H1), (*D, H2), (*C, H2)]); K.poly("Ok_Czarny", [(*(A * .97 + B * .03), zz), (*(B * .97 + A * .03), zz), (*B, zz + .55), (*A, zz + .55)])
        K.poly("Ok_Pociag_Dach", [(*(a - w), H2), (*(b - w), H2), (*(b + w), H2), (*(a + w), H2)])
        for p, d, e in ((a, -u, k == 0), (b, u, k == n - 1)):
            r = np.array([-d[1], d[0]]) * 1.43; f = p + d * (1.1 if e else .35); m = "Ok_Pociag_Czolo" if e else "Ok_Czarny"; rr = r * (.86 if e else .9)
            K.poly(m, [(*(f - rr), zz + .5), (*(f + rr), zz + .5), (*(f + rr), zz + 1.75), (*(f - rr), zz + 1.75)]); K.poly("Ok_Szyba" if e else m, [(*(f - rr), zz + 1.75), (*(f + rr), zz + 1.75), (*(p + r * .9), H1), (*(p - r * .9), H1)]); K.poly(m, [(*(p - r * .9), H1), (*(p + r * .9), H1), (*(p + r * .62), H2), (*(p - r * .62), H2)])
            for s in (1, -1): c = [(*(p + s * r), zz + .5), (*(f + s * rr), zz + .5), (*(f + s * rr), zz + 1.75), (*(p + s * r), H1)]; K.poly(m, c if s < 0 else c[::-1])
        c = (a + b) / 2; K.obox("Ok_Pociag_Dach", c, u, 3.2, .75, H2 - .05, H2 + .32); K.obox("Ok_Pociag_Dach", c + u * 6, u, 1.4, .6, H2 - .05, H2 + .28)
pociag(KR[1210722851], 1.68, -262, 4); pociag(KR[1210722848], -1.68, -196, 3); pociag(KR[1210722845], -1.68, -300, 4)

# ---- pawilon przy al. Unii 2: kremowy parterowy budynek, nad południową częścią duży wznoszący się dach
A, B, C, D = [np.array(BUD[101005230][i]) for i in (0, 2, 3, 4)]; ux = (B - A) / np.linalg.norm(B - A); uy = np.array([-ux[1], ux[0]]); LP, WP = np.linalg.norm(B - A), np.linalg.norm(D - A); PP = lambda u, v: tuple(A + ux * u + uy * v)      # u: ku południowi od narożnika NW, v: ku torom
def pbox(m, u0, u1, v0, v1, z0, z1, **k): K.prism(m, [PP(u0, v0), PP(u1, v0), PP(u1, v1), PP(u0, v1)], z0, z1, size=5, **k)
pbox("Ok_Tynk", 0, LP - 8, 0, WP, .45, 4.2); pbox("Ok_Cokol", -.05, LP - 7.95, -.05, WP + .05, -.6, .45); pbox("Ok_Dach", -.5, 24.6, -.5, WP + .5, 4.2, 4.55, bottom=True); pbox("Ok_Tynk", LP - 8, LP, WP - 4.5, WP, -.6, 4.2)
def okno(u, v, w, z0, z1, m="Ok_Okno", d=-1): K.quad(m, (*PP(u, v), z0), (*PP(u + w, v), z0), (*PP(u + w, v), z1), (*PP(u, v), z1), 99)      # lico ku al. Unii
for i, u in enumerate((2, 5.2, 8.4, 13, 16.2, 19.4, 27, 30.6, 34.2)):
    drzwi = i in (2, 7); a, b = (.05, 2.35) if drzwi else (1.35, 2.85); okno(u - .1, -.03, 1.9 if not drzwi else 1.3, a - .1 if not drzwi else a, b + .1, "Ok_Roleta"); 
    if not drzwi and i % 3: okno(u, -.05, 1.7, a, b)
u0, u1, v0, v1 = 22.8, LP + 6.2, -9.3, WP + .3; zs = lambda u, v: 4.75 + 2.6 * (u - u0) / (u1 - u0) - .035 * v      # dach: wznosi się ku południowi i ku ulicy
r = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]; dol, gora = [(*PP(*p), zs(*p)) for p in r], [(*PP(*p), zs(*p) + .62) for p in r]; K.poly("Ok_Blacha_Spod", dol[::-1], [(p[1], p[0]) for p in r[::-1]]); K.poly("Ok_Dach", gora)
for i in range(4): j = (i + 1) % 4; K.quad("Ok_Okap", dol[i], dol[j], gora[j], gora[i], 99)
for k in range(6):                                                    # wiązary pod dachem
    u = u0 + 1.2 + (u1 - u0 - 2.4) * k / 5; n = 9; q = lambda v, d: (*PP(u, v), zs(u, v) - .06 - d); w = [v0 + .6 + (v1 - v0 - 1.2) * i / n for i in range(n + 1)]; belka("Ok_Stal", q(w[0], .75), q(w[-1], .75), .05); belka("Ok_Stal", q(w[0], .05), q(w[-1], .05), .05)
    for i in range(n): belka("Ok_Stal", q(w[i], .75 * (i % 2)), q(w[i + 1], .75 * ((i + 1) % 2)), .032, 3)
    if k in (1, 3, 5): K.tube("Ok_Stal", [(*PP(u, v0 + 1.4), -.3), (*PP(u, v0 + 1.4), zs(u, v0) - .7)], .13, 8)
for v in (v0 + 2.5, 3, 11): q = lambda u: (*PP(u, v), zs(u, v) - .85); belka("Ok_Stal", q(u0 + 1), q(u1 - 1), .045)
def napis(a, b, z0, z1, w): K.poly("Ok_Szyld", [(*a, z0), (*b, z0), (*b, z1), (*a, z1)], [(0, w), (1, w), (1, w + .5), (0, w + .5)])
pbox("Ok_Granat", LP - 7.9, LP - 7.7, 1.2, 8.8, 3.0, 3.95); napis(PP(LP - 7.68, 1.3), PP(LP - 7.68, 8.7), 3.05, 3.9, 0.); pbox("Ok_Granat", 23, 31, -.16, -.06, 3.15, 4.05); napis(PP(23.1, -.18), PP(30.9, -.18), 3.2, 4.0, 0.)
for i in range(9): u = 6 + i * 1.1; a, b = PP(u, -5.4), PP(u, -4.6); K.tube("Ok_Stal", [(*a, 0), (*a, .82), (*b, .82), (*b, 0)], .025, 5)      # stojaki rowerowe
for i in range(7): p = PP(24 + i * 4, -9.9); K.tube("Ok_Linie", [(*p, 0), (*p, .9)], .06, 6); K.tube("Ok_Czarny", [(*p, .35), (*p, .6)], .066, 6)
b = ccw(BUD[509777803]); K.prism("Ok_Mur", b, -1.2, 4.1, size=6, top=False); K.poly("Ok_Dach", [(*p, 4.1) for p in b])

# ---- nowy dworzec: bryła z ciemnej patynowanej miedzi, przeszklone wnęki od placu i od północy, świetlik w osi
g = [np.array(p) for p in ((160.58, -271.99), (146.22, -317.56), (116.55, -308.1), (131.19, -262.54))]; NE, SE, SW, NW = g; e = (NE - NW) / np.linalg.norm(NE - NW); s_ = (SW - NW) / np.linalg.norm(SW - NW); WD, LD = np.linalg.norm(NE - NW), np.linalg.norm(SW - NW); Q = lambda u, v: tuple(NW + e * u + s_ * v); z0 = min(z(*Q(u, v)) for u in (0, WD) for v in (0, LD)) - .1; HD = z0 + 8.6
def dbox(m, u0, u1, v0, v1, a, b, **k): K.prism(m, [Q(u0, v1), Q(u1, v1), Q(u1, v0), Q(u0, v0)], a, b, size=6, **k)
c0, c1 = WD * .30, WD * .74; dbox("Ok_Miedz", 0, WD, 3.2, LD - 3.2, z0 - .6, HD, top=False)
for v0_, v1_ in ((0, 3.2), (LD - 3.2, LD)):
    dbox("Ok_Miedz", 0, c0, v0_, v1_, z0 - .6, HD, top=False); dbox("Ok_Miedz", c1, WD, v0_, v1_, z0 - .6, HD, top=False); dbox("Ok_Miedz", c0, c1, v0_, v1_, z0 + 5.6, HD, top=False, bottom=True)
K.poly("Ok_Dach", [(*Q(u, v), HD) for u, v in ((0, LD), (WD, LD), (WD, 0), (0, 0))])
szk = lambda a, b, z1, z2, n: K.quad("Ok_Witryna", (*a, z1), (*b, z1), (*b, z2), (*a, z2), 99, uv=True)
szk(Q(c0, LD - 3.17), Q(c1, LD - 3.17), z0, z0 + 5.6, 0); szk(Q(c1, 3.17), Q(c0, 3.17), z0, z0 + 5.6, 0)
for i in range(4): a = 8 + i * 9.5; [szk(*q, z0 + .9, z0 + 6.4, 0) for q in ((Q(-.04, a), Q(-.04, a + 4.2)), (Q(WD + .04, a + 4.2), Q(WD + .04, a)))]      # pionowe okna boczne
dbox("Ok_Witryna", WD * .42, WD * .58, 6, LD - 6, HD, HD + 1.7); dbox("Ok_Okap", -.12, WD + .12, -.12, LD + .12, HD - .05, HD + .25, bottom=True, top=False); napis(Q(c0 + .6, LD + .06), Q(c0 + 9.2, LD + .06), z0 + 6.3, z0 + 7.6, .5)
for u, v, a in ((6, 12, 2.2), (6, 24, 1.6), (WD - 7, 16, 2.4), (WD - 7, 32, 1.8)): dbox("Ok_Okap", u, u + a * 1.6, v, v + a * 2, HD, HD + 1.5)

# ---- latarnie
for x, y, zz, h, lx, ly, wys in ulice.latarnie():
    if not (-330 < x < 440 and -600 < y < 700): continue
    if wys:
        K.tube("Ok_Latarnia", [(x, y, zz - .3), (x, y, zz + h)], [.17, .1], 6)
        for k in range(6): a = k * math.pi / 3; p, q = (x + .25 * math.cos(a), y + .25 * math.sin(a), zz + h - .1), (x + 1.15 * math.cos(a), y + 1.15 * math.sin(a), zz + h + .12); belka("Ok_Latarnia", p, q, .04, 3); K.obox("Ok_Oprawa", (x + 1.35 * math.cos(a), y + 1.35 * math.sin(a)), (math.cos(a), math.sin(a)), .32, .13, zz + h + .04, zz + h + .16, bottom=True)
    else: K.tube("Ok_Latarnia", [(x, y, zz - .3), (x, y, zz + h - 1.1), (x + lx * .5, y + ly * .5, zz + h - .25), (x + lx * 1.9, y + ly * 1.9, zz + h)], [.1, .065, .05, .04], 6); K.obox("Ok_Oprawa", (x + lx * 2.2, y + ly * 2.2), (lx, ly), .38, .14, zz + h - .06, zz + h + .07, bottom=True)
# ---- oznakowanie: pasy ruchu, krawędź zatoki, ścieżki rowerowe, przejścia, krawężniki
def kreska(m, x, y, ux, uy, dl, w, f, dz=.03):
    a, b = (x, y), (x + ux * dl, y + uy * dl); n = (-uy * w / 2, ux * w / 2); K.poly(m, [(p[0] + s * n[0], p[1] + s * n[1], f(p[0] + s * n[0], p[1] + s * n[1]) + dz) for p, s in ((a, -1), (b, -1), (b, 1), (a, 1))])
U_ALL = ulice.trasy()[0]["p"]; UO = [(p[0], p[1]) for p in U_ALL]
for i, t, g in ulice.DROGI:
    n = ulice.pasy(t); un = "Unii" in t.get("name", "") or "Marato" in t.get("name", ""); f = zunii if un else z
    if un and g[0][1] > -150 and g[-1][1] > -196 or t.get("bridge") and not un: continue
    if un and max(p[1] for p in g) > -190: continue
    for k in range(1, n):
        o = (k - n / 2) * 3.4; ciagla = t.get("oneway") != "yes" and k == n // 2; q = przesun(g, o)
        for x, y, ux, uy in ulice.wzdluz(q, 5 if ciagla else 9): 
            if abs(x) < 420 and -620 < y < 440: kreska("Ok_Linie", x, y, ux, uy, 5 if ciagla else 4, .14, f)
UN = [p for p in UO if 132 < p[1] < 620]
for x, y, ux, uy in ulice.wzdluz(przesun(UN, -3.75), 2.2): kreska("Ok_Linie", x, y, ux, uy, 1.1, .24, zunii)
for _, t, g in ulice.UL:
    if t.get("highway") == "cycleway" and not t.get("bridge") and sum(math.dist(a, b) for a, b in zip(g[:-1], g[1:])) > 25:
        for x, y, ux, uy in ulice.wzdluz(g, 3.5):
            if -330 < x < 330 and -560 < y < 420 and co(x, y)[:2] == (True, True) and abs(x) + abs(y) > 60: kreska("Ok_Linie", x, y, ux, uy, 1.3, .1, z)
for _, t, g in O["punkty"]:
    if t.get("highway") != "crossing" or t.get("crossing") in ("unmarked", "no"): continue
    d, u, td = ulice.najblizsza(g[0]); x, y = g[0]
    if d > 2 or not td or -100 < y < 100 and x < 130 or td.get("bridge"): continue
    b = min(((a, c) for _, tt, gg in ulice.DROGI for a, c in zip(gg[:-1], gg[1:])), key=lambda s: math.dist(s[0], (x, y)) + math.dist(s[1], (x, y)) - math.dist(*s)); ux, uy = jedn(*b); w = ulice.szer(td) / 2 - .5
    for k in range(int(w * 2 // 1.0) + 1): o = -w + k * 1.0; kreska("Ok_Linie", x - uy * o - ux * 2, y + ux * o - uy * 2, ux, uy, 4, .5, zunii, .035)
def kraweznik(g, s, f, kr=3.):
    """krawężnik na granicy asfaltu: od osi jezdni w bok do końca asfaltu w masce; przerwa tam, gdzie krawędź skacze (skrzyżowania, wjazdy)"""
    q = gesto(g, kr); odl = []
    for i, p in enumerate(q):
        u = jedn(q[max(0, i - 1)], q[min(len(q) - 1, i + 1)]); d = 2.
        while d < 14 and asf(p[0] - u[1] * s * d, p[1] + u[0] * s * d): d += .25
        d -= .32; odl.append((d, u) if 2.2 < d < 14 else None)
    P = [None if o is None else (p[0] - o[1][1] * s * o[0], p[1] + o[1][0] * s * o[0]) for p, o in zip(q, odl)]; D = [o[0] if o else 0 for o in odl]
    for i in range(1, len(q) - 2):                                    # wygładzenie kroku próbkowania
        if P[i - 1] and P[i] and P[i + 1] and abs(D[i - 1] - D[i]) + abs(D[i + 1] - D[i]) < 1.2: P[i] = tuple((P[i - 1][k] + 2 * P[i][k] + P[i + 1][k]) / 4 for k in (0, 1))
    for i in range(len(q) - 1):
        a, b = P[i], P[i + 1]
        if not a or not b or abs(D[i] - D[i + 1]) > .8 or math.dist(a, b) < .5: continue
        u = jedn(a, b); n = (-u[1] * .15 * s, u[0] * .15 * s); p = [a, b, (b[0] + n[0], b[1] + n[1]), (a[0] + n[0], a[1] + n[1])]; zz = [f(*c) for c in p]; T = [(*c, h + .12) for c, h in zip(p, zz)]
        K.poly("Ok_Kraweznik", T if s > 0 else T[::-1]); W = [(*p[0], zz[0] - .05), (*p[1], zz[1] - .05), T[1], T[0]]; K.poly("Ok_Kraweznik", W if s > 0 else W[::-1])
for s in (-1, 1): kraweznik([p for p in UO if 128 < p[1] < 640], s, z); kraweznik([p for p in UO if -334 < p[1] < -148], s, z)
for _, t, g in ulice.DROGI:
    if t.get("bridge") or "Unii" in t.get("name", ""): continue
    for s in (-1, 1): kraweznik(g, s, z, 5.)
# ---- ciemne ogrodzenie za pasem zieleni po wschodniej stronie al. Unii
for y in range(-60, 96, 12):
    if 66 < y < 84: continue
    a, b = (strefa.unii_x(y) + 21, y), (strefa.unii_x(y + 12) + 21, y + 12); K.quad("Ogrodzenie", (*a, z(*a)), (*b, z(*b)), (*b, z(*b) + 1.7), (*a, z(*a) + 1.7), 99, uv=True); K.tube("Stal_Ciemna", [(*a, z(*a) - .2), (*a, z(*a) + 1.75)], .04, 4)

ao = occlusion(K); tr = 0
for k in ("W_Ok_Asfalt", "W_Ok_Tluczen", "W_Ok_Tor", "W_Ok_Linie"): ao[k] = np.ones(len(ao[k]))      # wielkie wielokąty: AO z samych narożników przyciemniałoby całą płytę
bpy.ops.wm.read_factory_settings(use_empty=True)
for k, v in K.v.items():
    nazwa = k.split("_", 1)[1]; me = bpy.data.meshes.new(k); me.from_pydata(v, [], K.f[k]); mt = bpy.data.materials.get(nazwa) or bpy.data.materials.new(nazwa); me.materials.append(mt); idx = np.empty(len(me.loops), "i4"); me.loops.foreach_get("vertex_index", idx)
    if any(q != (0, 0) for q in K.uv[k]): me.uv_layers.new(name="UVMap").data.foreach_set("uv", np.array(K.uv[k], "f4")[idx].ravel())
    c = np.ones((len(v), 4), "f4"); c[:, :3] = np.clip(ao[k], 0, 1)[:, None]; me.color_attributes.new("Col", "FLOAT_COLOR", "POINT").data.foreach_set("color", c.ravel()); me.color_attributes.active_color = me.color_attributes["Col"]
    me.update(); bpy.context.scene.collection.objects.link(bpy.data.objects.new(k, me)); n = sum(len(f) - 2 for f in K.f[k]); tr += n; print(f"  {k:24} {n}")
print("OKOLICA trójkątów", tr); os.makedirs(geo.ROOT + "/build", exist_ok=True)
bpy.ops.export_scene.gltf(filepath=geo.ROOT + "/build/okolica.raw.glb", export_yup=True, export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_animations=False)
