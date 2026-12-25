"""
Stadion Miejski im. Władysława Króla (ŁKS), stan od 2022. blender -b --python tools/build_stadion.py
Układ: środek boiska, +Y oś boiska na północ (NW), +X na wschód (al. Unii), Z w górę, metry. Źródła wymiarów: docs/pomiary.md.
Wynik: build/stadion.blend, build/stadion.raw.glb, public/assets/krzeselka.bin (float32 x,y,z,obrót + bajty: barwa, strona, rząd, barwa 2015 | sektor, rząd i numer z biletu, 0).
Klucze siatek: W_* = etap 2015 (trybuna zachodnia z łukami), N_* = etap 2022.
"""
import math, os, sys, json, random
import numpy as np, bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import Kit, occlusion, SMOOTH
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); K = Kit(); rnd = random.Random(1908)

# ---------------------------------------------------------------- niecka
FX, FY, RC = 42.0, 62.2, 10.0                      # linia pierwszego rzędu (półosie), promień narożnika
CX, CY = FX - RC, FY - RC                          # środek łuku narożnika (32 ; 52,2)
ROWS, TREAD = 29, 0.87
def zr(r): return 1.35 + .34 * r + .19 * max(0, r - 10)   # posadzka rzędu r: do wejść łagodniej, wyżej stromiej (pomiar z dwóch zdjęć)
REAR = ROWS * TREAD                                # 25,2
D_RING, D_PROM, Z_PROM = 26.4, 27.5, zr(10)        # oś słupów, krawędź promenady, promenada w poziomie wejść na widownię (4,75 m)
D_MUR, D_RANT, Z_WD, Z_RING = 25.9, 27.0, 14.85, 17.0    # wieniec: lico od widowni, lico zewnętrzne, spód, wierzch
RANT = lambda s: 28.9 if s == "S" else D_RANT      # na południu wieniec wysunięty na wspornikach
FAS = 23.0                                         # elewacja parteru
SEAT = 0.557                                       # rozstaw krzesełek (plan miejsc klubu)
AISLE = 1.5
VOM_R, VOM_W, BLOK, BIEG = (11, 15), 2.6, 1.7, 2.95  # wejścia na widownię: rzędy wycięte, podłoga w poziomie promenady; nad nimi blok 6 krzesełek (do BLOK od osi) i dwa biegi (do BIEG)
TUN, TUN_R = 3.4, 10                               # tunele narożne: półszerokość, rzędy nad nimi od 10.
W_HALF = 50.4                                      # środkowa część trybuny zachodniej (budynek)

# strony: punkt o odsunięciu d i współrzędnej wzdłuż u; "łuk" ma u = kąt
def side_pt(s, d, u):
    if s == "E": return (FX + d, u)
    if s == "W": return (-FX - d, -u)
    if s == "N": return (-u, FY + d)
    if s == "S": return (u, -FY - d)
    c = {"NE": (1, 1), "NW": (-1, 1), "SW": (-1, -1), "SE": (1, -1)}[s]; R = RC + d
    a = u if c[0] * c[1] > 0 else math.pi / 2 - u  # u rośnie zawsze przeciwnie do wskazówek zegara
    return (c[0] * (CX + R * math.cos(a)), c[1] * (CY + R * math.sin(a)))
def inward(s, d, u):
    p, q = side_pt(s, d, u), side_pt(s, d + 1, u); return (p[0] - q[0], p[1] - q[1])
ORDER = ["E", "NE", "N", "NW", "W", "SW", "S", "SE"]
LEN = {"E": CY, "W": CY, "N": CX, "S": CX}
AIS = {"E": [-47, -28.2, -9.4, 9.4, 28.2, 47], "W": [-46.7, -28.5, -16.8, 16.8, 28.5, 46.7], "N": [-28.5, -9.5, 9.5, 14.9, 28.5], "S": [-28.5, -9.5, 9.5, 28.5]}
VOM = {"E": [-47, -28.2, -9.4, 9.4, 28.2, 47], "W": [-46.7, -28.5, 28.5, 46.7], "N": [-28.5, -9.5, 9.5, 28.5], "S": [-28.5, -9.5, 9.5, 28.5]}
WASKIE = {"E": [-37.6, -18.8, 0, 18.8, 37.6], "W": [-37.6, 37.6], "N": [-19, 0], "S": [-19, 0, 19]}   # wąskie schodki między sektorami
PREM, PREM_R, GAL_R = [-9.6, -2.9, 2.9, 9.6], 14, 19   # przejścia w sektorze premium, jego liczba rzędów, rzędy pod galerią lóż
import wnetrza, miejsca
UK = miejsca.Uklad(RC, TREAD, LEN, ORDER, {s: [(a, .3) for a in WASKIE[s]] + {"W": [(-16.8, .75), (16.8, .75)], "N": [(14.9, 1.2)]}.get(s, []) for s in LEN}, wnetrza.Budowa.kat_h4)

def biegi(s, a):
    """biegi nad wejściem: [(od, do)] względem osi"""
    if s == "N" and a == 28.5: return [(-BIEG, -BLOK)]                                       # sektor gości: po stronie łuku krzesełka bez przerwy
    if s == "W" and abs(a) == 46.7: z = math.copysign(1, a); return [tuple(sorted((-z * BLOK, -z * BIEG))), tuple(sorted((z * 3.95, z * 5.15)))]
    return [(-BIEG, -BLOK), (BLOK, BIEG)]
def intervals(s, r):
    """podział rzędu: [(typ, uL(R), uR(R))]; granice w łuku zależą od promienia (przejścia przy tunelu równoległe)"""
    cuts = []                                      # (typ, od, do)
    if s in LEN:
        L = LEN[s]
        if s == "W" and 0 <= r < PREM_R: cuts += [("aisle", a - .55, a + .55) for a in PREM if r >= 4 or abs(a) > 3] + ([("hole", -2.9, 2.9)] if r < 4 else [])
        if not (s == "S" and r == 28):              # najwyższy rząd południowej (D5) biegnie bez przejść
            for a in AIS[s]:
                if a in VOM[s] and VOM_R[0] <= r <= VOM_R[1]: k = "podest" if r == VOM_R[0] else "aisle"; cuts += [("vom", a - VOM_W / 2, a + VOM_W / 2), (k, a - BIEG, a - VOM_W / 2), (k, a + VOM_W / 2, a + BIEG)]
                elif a in VOM[s] and r > VOM_R[1]: cuts += [("aisle", a + p, a + q) for p, q in biegi(s, a)]
                else: cuts.append(("aisle", a - AISLE / 2, a + AISLE / 2))
            cuts += [("aisle", a - .3, a + .3) for a in WASKIE[s]]
        cuts.sort(key=lambda c: c[1]); out = []; p = -L; c_ = lambda v: (lambda R, v=v: v)
        for t, a, b in cuts:
            if a > p + .02: out.append(("seat", c_(p), c_(a)))
            out.append((t, c_(max(p, a)), c_(min(L, b)))); p = b
        if p < L - .02: out.append(("seat", c_(p), c_(L)))
        return out
    m = math.pi / 4; g = int(r >= VOM_R[0]); C = []
    lim = lambda t: (lambda R, t=t: m + math.copysign(math.asin(min(.70, abs(t) / R)), t))
    kat = lambda a, d: (lambda R, a=a, d=d: a + d / R)
    for k in (-1, 1):
        if (s, k) in UK.beta:                       # przejście między łukiem i trybuną prostą, wyżej drugie, promieniste
            a, c0 = UK.alfa[(s, k), g]; a, c0 = (a, c0) if k < 0 else (math.pi / 2 - a, -c0); C.append(("aisle", kat(a, c0 - .3), kat(a, c0 + .3)))
            if g: b = UK.beta[s, k]; C.append(("aisle", kat(m + b, 0), kat(m + b, 1.2)) if k > 0 else ("aisle", kat(m - b, -1.2), kat(m - b, 0)))
    if r < TUN_R: C += [("aisle", lim(-TUN - 1.0), lim(-TUN)), ("hole", lim(-TUN), lim(TUN)), ("aisle", lim(TUN), lim(TUN + 1.0))]
    elif r == TUN_R: C.append(("aisle", lim(-TUN - 1.0), lim(TUN + 1.0)))
    elif r <= VOM_R[1]:
        C.append(("vom", lim(-1.42), lim(1.42)))
        if r == VOM_R[0]: C += [("podest", lim(-BIEG), lim(-1.42)), ("podest", lim(1.42), lim(BIEG))]
    C.sort(key=lambda c: c[1](RC + r * TREAD)); out = []; p = lambda R: 0.0
    for c in C: out += [("seat", p, c[1]), c]; p = c[2]
    return out + [("seat", p, lambda R: math.pi / 2)]
def phase(s): K.phase = "W" if "W" in s else "N"
def cut_west(s, u, r):
    """zachód: premium do rzędu 14, dalej taras; reszta do rzędu 20, dalej galeria lóż; najniższego rzędu (-1) nie ma w premium"""
    if s != "W": return False
    if r < 0: return abs(u) < 16
    if abs(u) > W_HALF: return False
    return r >= (PREM_R if abs(u) < 16 else GAL_R)

# ---- krzesełka: barwy z ortofoto/zdjęć 2022 (napis ŁKS ŁÓDŹ na wschodniej, „chmury” czerwieni gdzie indziej)
# Wschodnia: odczyt krzesełko po krzesełku ze zdjęć z 2022 r. (X czerwone, # czarne); kolejne znaki to numery miejsc od 1, spacja = przejście.
NAPIS_E = {"F4": {
    26: "XXX#....... ...... .....XXX#..", 25: "XXX#....... ...... .....XXX#..", 24: "XXX#..XX#.. ...... .....XXX#..", 23: "XXX#.XX#... ...... .....XXX#..",
    22: "XXX#XX#.... ...... .....XXX#.X", 21: "XXXXX#..... ...... .....XXXXXX", 20: "XXXX#...... ...... .....XXX##X", 19: "XXX#....... ...... .....XXX#..",
    18: "XXX#....... ...... .....XXX#..", 17: "XXXXXXXX#.. ...... .....XXX#..", 16: "XXXXXXXX#.. .....XXX#..", 15: "#########.. .....####..",
    13: "........... ...XX#.....", 12: "........... ..XX#......",
    11: "....XXX#....... ....XXXXX#.....", 10: "....XXX#....... ...XXX#XXX#....", 9: "....XXX#.XX#... ..XXX#..XXX#...", 8: "....XXX#XX#.... ..XXX#..XXX#...",
    7: "....XXXXX#..... ..XXX#..XXX#...", 6: "....XXXX#...... ..XXX#..XXX#...", 5: "....XXX#....... ..XXX#..XXX#...", 4: "....XXX#....... ..XXX#..XXX#...",
    3: "....XXXXXXXX#.. ...XXX#XXX#....", 2: "....XXXXXXXX#.. ....XXXXX#.....", 1: "....#########.. .....####......"},
  "F3": {
    26: "...XXX#.... ...... ...XXXXX#..", 25: "..XXX#..... ...... ..XXX#XXX#.", 24: ".XXX#...... ...... .XXX#..XXX#", 23: "XXX#....... ...... .XXX#..####",
    22: "XX#........ ...... ...XXX#....", 21: "X#......... ...... ....XXX#...", 20: "XX#........ ...... ......XXX#.", 19: "XXX#....... ...... .......XXX#",
    18: ".XXX#...... ...... .XXX#..XXX#", 17: "..XXX#..... ...... ..XXX#XXX#.", 16: "...XXX#.... ...XXXXX#..", 15: "...####.... ....####...",
    13: "........... ...XX#.....", 12: "........... ..XX#......",
    11: "...XXXXXXX#.... ...XXXXXXXX#...", 10: "...XXXXXXXX#... ...XXXXXXXX#...", 9: "...XXX###XXX#.. ...#####XXX#...", 8: "...XXX#..XXX#.. .......XXX#....",
    7: "...XXX#..XXX#.. ......XXX#.....", 6: "...XXX#..XXX#.. .....XXX#......", 5: "...XXX#..XXX#.. ....XXX#.......", 4: "...XXX#..XXX#.. ...XXX#........",
    3: "...XXXXXXXX#... ...XXXXXXXX#...", 2: "...XXXXXXX#.... ...XXXXXXXX#...", 1: "...#######..... ...#########..."}}
for s_, R_ in NAPIS_E.items():                  # długości ciągów muszą zgadzać się z planem miejsc
    for r_, t_ in R_.items(): assert [len(q) for q in t_.split()] == [n for _, n, _ in miejsca.PLAN[s_][r_]], ("napis niezgodny z planem", s_, r_)
def napis_e(sek, rz, nr):
    """0 tło, 1 czerwone, 2 czarne"""
    t = NAPIS_E.get(sek, {}).get(rz); return ".X#".index(t.replace(" ", "")[nr - 1]) if t else 0
# Zachodnia sprzed 2022: litery 10 rzędów wysokie, bez cienia.
GL = {"Ł": ["XXXX......", "XXXX......", "XXXX..XX..", "XXXXXXXX..", "XXXXXX....", "XXXX......", "XXXX......", "XXXX......", "XXXXXXXXXX", "XXXXXXXXXX"],
      "K": ["XXXX....XXXX", "XXXX...XXXX.", "XXXX..XXXX..", "XXXX.XXXX...", "XXXXXXXX....", "XXXXXXXX....", "XXXXXXXXX...", "XXXX.XXXXX..", "XXXX..XXXXX.", "XXXX...XXXXX"],
      "S": ["..XXXXXXX..", ".XXXXXXXXX.", "XXXX...XXXX", "XXXX.......", "XXXXXXXX...", "..XXXXXXXXX", ".......XXXX", "XXXX...XXXX", ".XXXXXXXXX.", "..XXXXXXX.."],
      "Ó": [".....XXX..", "....XXX...", "..XXXXXX..", ".XXXXXXXX.", "XXXX..XXXX", "XXXX..XXXX", "XXXX..XXXX", "XXXX..XXXX", "XXXX..XXXX", "XXXX..XXXX", ".XXXXXXXX.", "..XXXXXX.."],
      "D": ["XXXXXXXX..", "XXXXXXXXX.", "XXXX..XXXX", "XXXX..XXXX", "XXXX..XXXX", "XXXX..XXXX", "XXXX..XXXX", "XXXX..XXXX", "XXXXXXXXX.", "XXXXXXXX.."],
      "Ź": [".....XXX...", "....XXX....", "XXXXXXXXXXX", "XXXXXXXXXXX", ".......XXXX", "......XXXX.", ".....XXXX..", "....XXXX...", "...XXXX....", "..XXXX.....", "XXXXXXXXXXX", "XXXXXXXXXXX"]}
TEXT15 = [("Ł", 38.7, 2), ("K", 32.3, 2), ("S", 23.4, 2), ("Ł", -22.6, 2), ("Ó", -32.1, 2), ("D", -38.2, 2), ("Ź", -44.4, 2)]    # zachodnia do przebudowy barw przed 2022
def litery(u, r):
    for ch, c, r0 in TEXT15:
        g = GL[ch]; i = math.floor((c - u) / SEAT + len(g[0]) / 2); j = r - r0
        if 0 <= i < len(g[0]) and 0 <= j < len(g) and g[len(g) - 1 - j][i] == "X": return 1
    return 0
def color(s, u, r, sek, rz, nr):
    if s == "W" and abs(u) < 16: return 1
    if s == "E" and abs(u) < 27: return napis_e(sek, rz, nr)
    if s == "W": return 0
    w = abs(r - 13.5); p = 1.0 if w <= .6 else max(0, 1 - (w - .6) / 6.4) ** .8 * .85   # przeplatanka: dwa pełne rzędy na wysokości wejść, dalej coraz rzadziej (zdjęcie trybuny północnej)
    if s in ("NW", "SW"): p *= .75
    return int(rnd.random() < p)

seats = []; SEC = {}; STOPNIE = []             # czoła stopni pod numery rzędów: (strona, rząd, lewy i prawy koniec, dół, góra, zwrot)
def facing(m, pts, d):
    """wielokąt zwrócony przodem ku d, niezależnie od kierunku obiegu strony"""
    q = np.array(pts, float); K.poly(m, pts if np.dot(np.cross(q[1] - q[0], q[2] - q[0]), d) > 0 else pts[::-1])
def rows():
    for s in ORDER:
        phase(s)
        for r in range(-1 if s == "W" else 0, ROWS):
            d0, d1, z = r * TREAD, (r + 1) * TREAD, zr(r); zp = zr(r - 1) if r > 0 else z - .42
            for t, L, Rr in intervals(s, r):
                if t in ("hole", "vom"): continue
                arc = s not in LEN; f = lambda d, k: (lambda R: L(R) * (1 - k) + Rr(R) * k)(RC + d if arc else 0)
                ln = abs(f(d0, 1) - f(d0, 0)) * (RC + d0 if arc else 1); n = max(1, math.ceil(ln / (2.6 if arc else 3.2)))
                m = "Beton" if t == "seat" else "Beton_Schody"; pod = t == "podest"
                for i in range(n):
                    a, b = i / n, (i + 1) / n
                    if cut_west(s, f(d0, (a + b) / 2), r): continue
                    A0, B0, A1, B1 = side_pt(s, d0, f(d0, a)), side_pt(s, d0, f(d0, b)), side_pt(s, d1, f(d1, a)), side_pt(s, d1, f(d1, b))
                    iv = (A0[0] - A1[0], A0[1] - A1[1], 0); UP = (0, 0, 1)
                    if t in ("aisle", "podest") and r > 0 and i == 0 and ln >= .95:
                        dd = d0 + .66 if pod else d0; STOPNIE.append((s, r, side_pt(s, dd, f(dd, 0)), side_pt(s, dd, f(dd, 1)), (Z_PROM + z) / 2 if pod else (z + zp) / 2, z))
                    if pod:                         # podest w poziomie wejścia, za nim stopnie do biegów
                        D = [d0, d0 + .45, d0 + .66, d1]; H = [Z_PROM, (Z_PROM + z) / 2, z]
                        for j in range(3):
                            p, q, p1, q1 = side_pt(s, D[j], f(D[j], a)), side_pt(s, D[j], f(D[j], b)), side_pt(s, D[j + 1], f(D[j + 1], a)), side_pt(s, D[j + 1], f(D[j + 1], b)); facing(m, [(*p, H[j]), (*q, H[j]), (*q1, H[j]), (*p1, H[j])], UP)
                            if j: facing(m, [(*p, H[j - 1]), (*q, H[j - 1]), (*q, H[j]), (*p, H[j])], iv)
                        for e, h_ in ((0, 1), (1, 0)):
                            p, p1, w = np.array(side_pt(s, d0, f(d0, e))), np.array(side_pt(s, D[2], f(D[2], e))), np.array(side_pt(s, d0, f(d0, h_))); facing(m, [(*p, Z_PROM), (*p1, Z_PROM), (*p1, z), (*p, z)], (*(w - p), 0))
                        continue
                    facing(m, [(*B0, z), (*A0, z), (*A1, z), (*B1, z)], UP); facing(m, [(*A0, zp), (*B0, zp), (*B0, z), (*A0, z)], iv)
                    if s == "W" and abs(f(d0, (a + b) / 2)) < W_HALF:                                             # środek zachodniej: spód stopnia od razu pod rzędem; gdzie indziej robi to skos() i stopnie_od_dolu()
                        facing("Beton_Spod", [(*A0, z - .16), (*B0, z - .16), (*B1, z - .16), (*A1, z - .16)], (0, 0, -1)); facing("Beton_Spod", [(*A0, zp - .16), (*B0, zp - .16), (*B0, z - .16), (*A0, z - .16)], (-iv[0], -iv[1], 0))
                    nad = r == VOM_R[1] + 1 and s in LEN and min(abs(f(d0, .5) - c_) for c_ in VOM[s]) < .5       # nad wejściem: bez stopnia, inaczej wystaje przed nadproże
                    if t == "aisle" and r > 0 and not nad:         # stopień pośredni w przejściu, żółta krawędź
                        g = d0 - TREAD * .45; A, B = side_pt(s, g, f(g, a)), side_pt(s, g, f(g, b)); h = (z + zp) / 2
                        facing(m, [(*A, h), (*B, h), (*B0, h), (*A0, h)], UP); facing(m, [(*A, zp), (*B, zp), (*B, h), (*A, h)], iv)
                        e = d0 + .06; A2, B2 = side_pt(s, e, f(e, a)), side_pt(s, e, f(e, b)); facing("Zolty", [(*A0, z + .014), (*B0, z + .014), (*B2, z + .014), (*A2, z + .014)], UP)      # 14 mm: pozycje w GLB zaokrąglane są do ok. 1 cm
rows()
K.phase = "W"
for s in ("NW", "SW"):                              # 30. rząd łuków z 2015 r. na podwyższeniu pod wieńcem
    for i in range(16):
        a, b = math.pi / 32 * i, math.pi / 32 * (i + 1); z = zr(ROWS - 1); A, B, C, D = side_pt(s, REAR, a), side_pt(s, REAR, b), side_pt(s, D_MUR, b), side_pt(s, D_MUR, a); facing("Beton", [(*A, z + .35), (*B, z + .35), (*C, z + .35), (*D, z + .35)], (0, 0, 1)); facing("Beton", [(*A, z), (*B, z), (*B, z + .35), (*A, z + .35)], (A[0] - D[0], A[1] - D[1], 0))
for s, u, r, sek, rz, nr in UK.miejsca():
    d = UK.ds(r); x, y = side_pt(s, d, u); nx, ny = inward(s, d, u); k = color(s, u, r, sek, rz, nr); z = zr(r) if r < ROWS else zr(ROWS - 1) + .35
    if cut_west(s, u, r): raise SystemExit(f"krzesełko poza trybuną: {sek} {rz}/{nr}")
    seats.append((x, y, z, math.atan2(nx, -ny), k, ORDER.index(s), max(0, r), litery(u, r) if s == "W" and abs(u) >= 16 else k, sek, rz, nr))

RZEDY = []                                          # napisy do atlasu (kolejność = pole), rysuje je src/napisy.ts
def palak(s, r, p, n, bok):
    """pałąk przy krawędzi schodów (zdjęcia z 2022 r.): płaszczyzna wzdłuż biegu, półokrągła góra, skośna blacha, dolna noga podgięta do stopnia; p: krawędź przejścia na czole stopnia, n: ku boisku, bok: ku krzesełkom"""
    phase(s); R, z = .19, zr(r); dz = zr(min(r + 1, ROWS - 1)) - z; q = p - bok * .05; P = lambda d, h: (*(q - n * d), z + h); a, b = .41, .41 + 2 * R; T = 1.02 + dz * .25; m = (a + b) / 2
    K.tube("Palak", [P(a + .10, .04), P(a, .16), P(a, T - R)] + [P(m - R * math.cos(w), T - R + R * math.sin(w)) for w in (math.pi / 4, math.pi / 2, 3 * math.pi / 4)] + [P(b, T - R), P(b, 0)], .022, 6)
    k = dz / TREAD * 2 * R; B = [P(a, T - .52), P(b, T - .52 + k), P(b, T - .30 + k), P(a, T - .30)]; K.poly("Palak_Blacha", B)
def numery():
    """czarny szablon na czole stopnia: pośrodku numer rzędu, po bokach zakres miejsc najbliższego ciągu (raport z budowy, kwiecień 2022); treść z planu miejsc"""
    W, H = .42, .12; wg = {}; pole = lambda n: RZEDY.index(n) if n in RZEDY else (RZEDY.append(n), len(RZEDY) - 1)[1]; Q = []
    for q in seats:
        if q[8] and q[5] < 8 and "Loża" not in q[8]: wg.setdefault(q[6], []).append(q)
    for s, r, a, b, z0, z1 in STOPNIE:
        a, b = np.array(a), np.array(b); c = (a + b) / 2; iv = -c      # ku boisku
        e = (b - a) / np.linalg.norm(b - a); n = np.array([-e[1], e[0]]); n = n if n @ iv > 0 else -n; pr = np.array([-n[1], n[0]]); w = np.linalg.norm(b - a); L = {}
        for q in wg.get(r, []):
            v = np.array(q[:2]) - c; x = v @ pr
            if abs(v @ n) < 1.1 and abs(x) < w / 2 + 1.1 and (np.sign(x) not in L or abs(x) < L[np.sign(x)][0]): L[np.sign(x)] = (abs(x), q)
        if not L: continue
        for zn, (_, q) in L.items():
            if r % 2 == 0 and q[8] != "VIP": palak(s, r, c + pr * zn * w / 2, n, pr * zn)
        rz = min(L.values(), key=lambda k: k[0])[1][9]; sk = min(1, w / 1.25); N = [(0, str(rz))]
        for zn, (_, q) in L.items(): nr = next(z for _, m, z in miejsca.PLAN[q[8]][q[9]] if z <= q[10] < z + m); m = next(m for _, m, z in miejsca.PLAN[q[8]][q[9]] if z == nr); N.append((zn * (w / 2 - .09 - W * sk / 2), f"{nr:02d}-{nr + m - 1:02d}"))
        for x, txt in N: Q.append((s, c + n * .014 + pr * x, pr * W * sk / 2, (z0 + z1) / 2, min(H * sk, (z1 - z0) * .8) / 2, pole(txt)))
    KOL = 8; WIE = math.ceil(len(RZEDY) / KOL)
    for s, p, u, z, h, i in Q:
        phase(s); k, w = i % KOL, i // KOL; T = [(k / KOL, 1 - (w + 1) / WIE), ((k + 1) / KOL, 1 - (w + 1) / WIE), ((k + 1) / KOL, 1 - w / WIE), (k / KOL, 1 - w / WIE)]
        K.poly("Napis_Rzedy", [(*(p - u), z - h), (*(p + u), z - h), (*(p + u), z + h), (*(p - u), z + h)], T)
    print("NUMERY RZEDOW", len(STOPNIE), "stopni,", len(Q), "napisów,", len(RZEDY), "różnych"); return KOL, WIE
SIATKA_RZ = numery()

def strip(m, s, d0, z0, d1, z1, u0=None, u1=None, size=3.2, flip=False, n=None):
    """pas wzdłuż strony między (d0,z0) a (d1,z1)"""
    a, b = (-LEN[s], LEN[s]) if s in LEN else (0, math.pi / 2); a = a if u0 is None else u0; b = b if u1 is None else u1
    ln = (b - a) * (RC + max(d0, d1) if s not in LEN else 1); n = n or max(1, math.ceil(ln / size))
    for i in range(n):
        p, q = a + (b - a) * i / n, a + (b - a) * (i + 1) / n
        P = [(*side_pt(s, d0, p), z0), (*side_pt(s, d0, q), z0), (*side_pt(s, d1, q), z1), (*side_pt(s, d1, p), z1)]
        K.quad(m, *(P[::-1] if flip else P), size)
def rail(s, d, z, u0=None, u1=None, h=1.1, m="Porecz", posts=1.6, bars=3):
    a, b = (-LEN[s], LEN[s]) if s in LEN else (0, math.pi / 2); a = a if u0 is None else u0; b = b if u1 is None else u1
    R = RC + d if s not in LEN else 1; n = max(1, round(abs(b - a) * R / posts)); P = [side_pt(s, d, a + (b - a) * i / n) for i in range(n + 1)]
    for p in P: K.tube(m, [(*p, z), (*p, z + h)], .025, 4)
    for k in range(bars): K.tube(m, [(*p, z + h * (1 - k / bars * .85)) for p in P], .028 if k == 0 else .012, 5 if k == 0 else 3)

# ---------------------------------------------------------------- krawędź od murawy: balustrada, furtki i schodki ewakuacyjne (zdjęcia z kwietnia 2022 r., rozmieszczenie z ujęcia z drona)
LUK_SCH = {"NE": 1, "NW": -1, "SW": 1, "SE": -1}      # schodki przy tunelu są po stronie trybuny północnej albo południowej
SCHODKI = {"E": [(c, 1.2) for c in AIS["E"]], "S": [(c, 1.2) for c in AIS["S"]], "N": [(c, 1.1 if c == 13.7 else 1.2) for c in (-28.5, -9.5, 9.5, 13.7, 28.5)],
           "W": [(z * c, w) for z in (-1, 1) for c, w in ((46.8, 1.15), (28.5, 1.2), (16.77, .73), (3.5, .53))], "NW": [(math.radians(75), .5)]}      # (środek, półszerokość); przy tunelu gości wejście jest obok przegrody
LUK_W = (TUN + .32, TUN + 1.5)                     # schodki przy tunelu: odległości boków od jego osi
def wyciete(s, a, b):
    """części krawędzi od a do b, których nie zajmują furtki"""
    q = 1 if s in LEN else RC; C = [(c - w / q, c + w / q) for c, w in SCHODKI.get(s, [])]
    if s not in LEN: z = LUK_SCH[s]; C.append(tuple(sorted(math.pi / 4 + z * math.asin(w / RC) for w in (TUN, LUK_W[1]))))
    out = []
    for p, k in sorted(C):
        if k <= a or p >= b: continue
        out.append((a, p)); a = k
    return [(p, k) for p, k in out + [(a, b)] if (k - p) * q > .5]
def barierka(s, e, z, a=None, b=None):
    """balustrada w kształcie odwróconego L: przęsła ok. 1,8 m, rama z rury wygięta nad murawę w poziomą półkę o zaokrąglonych narożach, w półce trzy rury, pod nią pionowe pręty"""
    a, b = (a, b) if a is not None else ((-LEN[s], LEN[s]) if s in LEN else (0, math.pi / 2)); H, G, R = 1.08, .48, .11; q = 1 if s in LEN else RC + e
    for a0, b0 in wyciete(s, a, b):
        n = max(1, round((b0 - a0) * q / 1.8))
        for i in range(n):
            A, B = (np.array(side_pt(s, e + .09, a0 + (b0 - a0) * (i + t) / n)) for t in (0, 1)); L = np.linalg.norm(B - A); x = (B - A) / L; A, L = A + x * .05, L - .1
            y = np.array(inward(s, e, a0 + (b0 - a0) * (i + .5) / n)); y /= np.linalg.norm(y); P = lambda u, g, h: (*(A + x * u + y * g), z + h); k = R * .29
            pol = [P(0, 0, 0), P(0, 0, H - .07), P(0, .02, H - .02), P(0, .07, H), P(0, G - R, H), P(k, G - k, H), P(R, G, H)]
            K.tube("Palak", pol + [P(L - u, g, h) for u, g, h in ((R, G, H), (k, G - k, H), (0, G - R, H), (0, .07, H), (0, .02, H - .02), (0, 0, H - .07), (0, 0, 0))], .024, 6)
            for g in (.12, .24, .36): K.tube("Palak", [P(0, g, H), P(L, g, H)], .015, 5)
            for h in (H - .1, .1): K.tube("Palak", [P(0, 0, h), P(L, 0, h)], .018, 5)
            K.quad("Barierka_Prety", P(0, 0, .1), P(L, 0, .1), P(L, 0, H - .1), P(0, 0, H - .1), 99, uv=True)
def schodki(p, y, w, z, sek):
    """betonowe schodki na murawę z poręczami i żółtą furtką u góry; p: środek krawędzi trybuny, y: ku boisku, w: półszerokość"""
    p, y = np.array(p, float), np.array(y, float); y /= np.linalg.norm(y); x = np.array([y[1], -y[0]]); n = round(z / .168); h = z / n; g = .3; D = (n - 1) * g      # x: w prawo dla patrzącego z trybuny
    for i in range(n - 1): K.obox("Beton_Schody", p + y * (i + .5) * g, y, g / 2, w, 0, z - (i + 1) * h)
    P = lambda u, d, v: (*(p + x * u + y * d), v)
    for sg in (-1, 1):
        u = sg * (w - .05); zp = lambda d: z - h * d / g
        for v in (.95, .62, .3): K.tube("Palak", [P(u, -.04, z + v), P(u, .12, z + v), P(u, D - .12, zp(D - .12) + v)] + ([P(u, D - .04, zp(D) + v - .08), P(u, D - .04, 0)] if v > .9 else []), .021 if v > .9 else .015, 6)
        K.tube("Palak", [P(u, D / 2, zp(D / 2) - h), P(u, D / 2, zp(D / 2) + .95)], .02, 6); K.tube("Palak", [P(sg * (w - .02), -.09, z), P(sg * (w - .02), -.09, z + 1.22)], .03, 8)
    m = 2 if w > .8 else 1; S = 2 * (w - .07) / m       # skrzydła
    for i in range(m):
        a = -(w - .07) + i * S + .02; b = a + S - .04; lo, hi = z + .09, z + 1.19; Q = [P(a, -.09, lo), P(b, -.09, lo), P(b, -.09, hi), P(a, -.09, hi)]
        for q0, q1 in zip(Q, Q[1:] + Q[:1]): K.tube("Zolty", [q0, q1], .021, 6)
        K.quad("Furtka_Prety", *Q, 99, uv=True); c = (a + b) / 2
        BW.tab("EWAKUACJA", P(c, -.125, z + .86), x, .54, .27); BW.tab("!" + sek, P(c, -.055, z + .86), -x, .40, .20)
def krawedz_murawy():
    for s in ORDER:
        phase(s)
        for c, w in SCHODKI.get(s, []):
            e, z = (-TREAD, zr(-1)) if s == "W" and abs(c) > 16 else (0, zr(0)); sek = "VIP" if s == "W" and abs(c) < 16 else BW.sektor(s, 0) if s not in LEN else wnetrza.SEKTORY[min((k for k in wnetrza.SEKTORY if k[0] == s), key=lambda k: abs(k[1] - c))]
            schodki(side_pt(s, e, c), inward(s, e, c), w, z, sek)
        if s in LEN: continue
        o = np.array(side_pt(s, -RC, 0)); y = -np.array(inward(s, 0, math.pi / 4)); y /= np.linalg.norm(y); t = np.array(side_pt(s, 0, math.pi / 4 + LUK_SCH[s] * .1)) - side_pt(s, 0, math.pi / 4); t -= y * (t @ y); t /= np.linalg.norm(t)      # układ tunelu: y od boiska, t w bok
        a, b = LUK_W; m, w = (a + b) / 2, (b - a) / 2; d = math.sqrt(RC ** 2 - b * b); g = math.sqrt(RC ** 2 - a * a) + .1; p = o + t * m + y * d
        K.obox("Beton_Schody", p + y * (g - d) / 2, y, (g - d) / 2, w, 0, zr(0) + .012); schodki(p, -y, w, zr(0), BW.sektor(s, 0))      # podest dochodzi do łuku

# ---------------------------------------------------------------- konstrukcja pod trybuną, promenada
import strefa, hale, trening, plot
BW = wnetrza.Budowa(K, side_pt, inward, zr, RC, TREAD, Z_PROM, ORDER, LEN, FX); BW.beta = UK.beta
def przerwy(s, d, h=1.3, a=None, b=None):
    """przedziały strony poza wejściami na widownię (na wysokości d)"""
    c = VOM[s] if s in LEN else [math.pi / 4]; h = h if s in LEN else math.asin(h / (RC + d)); a, b = (a, b) if a is not None else ((-LEN[s], LEN[s]) if s in LEN else (0, math.pi / 2)); out = []
    for v in sorted(c):
        if a < v - h and v + h < b: out.append((a, v - h)); a = v + h
    return out + [(a, b)]
zu = lambda d: max(.9, zr(d / TREAD - 1) - .35)     # spód płyty widowni
def skos(s, d0, d1, a, b):
    """spód widowni od d0 do d1, złamany tam, gdzie zmienia się spadek rzędów"""
    k = 11 * TREAD; D = [d0, *([k] if d0 < k < d1 else []), d1]
    for p, q in zip(D[:-1], D[1:]): strip("Beton_Spod", s, p, zu(p), q, zu(q), a, b)
SC = wnetrza.DW + wnetrza.PRZES                    # ściana promenady; dalej spód stopni jest odsłonięty
zs = lambda r: zr(r) - .16                         # spód płyty rzędu r
def stopnie_od_dolu(s, a=None, b=None):
    """schodkowy spód rzędów nad promenadą, od ściany do wieńca"""
    for r in range(int(SC / TREAD), ROWS):
        d0, d1 = max(SC, r * TREAD), (r + 1) * TREAD; strip("Beton_Spod", s, d0, zs(r), d1, zs(r), a, b)
        if r * TREAD > SC: strip("Beton_Spod", s, r * TREAD, zs(r - 1), r * TREAD, zs(r), a, b)
    strip("Beton_Spod", s, REAR, zs(ROWS - 1), D_MUR, zs(ROWS - 1), a, b); strip("Beton", s, REAR, zr(ROWS - 1), D_MUR, zr(ROWS - 1), a, b, flip=True); strip("Beton", s, D_MUR, zs(ROWS - 1), D_MUR, Z_WD, a, b)
def spod(s, a=None, b=None, d0=.3):
    """spód widowni z wycięciem na wejścia"""
    P = przerwy(s, 13, 1.32, a, b)
    for p, q in P: skos(s, d0, SC, p, q)
    for (_, p), (q, _) in zip(P[:-1], P[1:]):
        if d0 < 5: skos(s, d0, VOM_R[0] * TREAD, p, q)
for s in ORDER:
    phase(s); arc = s not in LEN; spans = [(None, None)]
    if arc:                                         # tunel narożny przecina front, spód i ścianę parteru
        g = lambda d: math.asin(TUN / (RC + d)); m45 = math.pi / 4
    fr = [(0, m45 - g(0)), (m45 + g(0), math.pi / 2)] if arc else ([(-CY, -16), (-16, -2.9), (2.9, 16), (16, CY)] if s == "W" else [(None, None)])
    for a, b in fr:
        e, h = (-TREAD, zr(-1)) if s == "W" and max(abs(a), abs(b)) > 16 else (0, zr(0))      # zachodnia poza premium ma o jeden rząd więcej na dole
        strip("Beton", s, e, 0, e, .55, a, b, flip=True); strip("Ciemny", s, e + .25, .55, e + .25, h - .4, a, b, flip=True); strip("Beton", s, e, h - .4, e, h + .01, a, b, flip=True)
        if s == "W": strip("Beton_Spod", s, e + .27, 0, e + .27, h - .1, a, b)                # tył ściany frontowej, widoczny spod trybuny
        barierka(s, e, h, a, b)
        for u in ((a, b) if e else ()): q = [(*side_pt(s, e, u), 0), (*side_pt(s, .3, u), 0), (*side_pt(s, .3, u), h), (*side_pt(s, e, u), h)]; K.poly("Beton", q); K.poly("Beton", q[::-1])
    W = s == "W"
    if arc:
        for a, b in ((0, m45 - g(17)), (m45 + g(17), math.pi / 2)):
            skos(s, .3, SC, a, b)
            if s == "SE" and a == 0: strip("Elewacja", s, FAS, 0, FAS, 4.4, 0, math.radians(5.5))   # dalej sklep
            else: strip("Elewacja", s, FAS, 0, FAS, 4.4, a, b)
        g_ = math.asin((TUN + .1) / (RC + TUN_R * TREAD)); spod(s, m45 - g_, m45 + g_, TUN_R * TREAD)
    elif not W:
        spod(s)
        if s == "N": strip("Elewacja", s, FAS, 0, FAS, 4.4, -CX, 13.8); strip("Elewacja", s, FAS, 2.35, FAS, 4.4, 13.8, 15.4); strip("Elewacja", s, FAS, 0, FAS, 4.4, 15.4, CX)
        else: strip("Elewacja", s, FAS, 0, FAS, 4.4)
    if W:
        for a, b in ((-CY, -W_HALF), (W_HALF, CY)):
            skos(s, .3, SC, a, b)
        for a, b in ((-W_HALF, -27), (27, W_HALF)): BW.mur(s, "Wn_Szara", a, b, wnetrza.DW, Z_PROM, 9.35)
    rr = [(-CY, -W_HALF), (W_HALF, CY)] if W else [(None, None)]
    for a, b in rr:                                 # wieniec: belka obwodowa nad słupami
        rt = RANT(s); strip("Beton", s, D_MUR, zr(ROWS - 1), D_MUR, Z_RING, a, b, flip=True); strip("Beton", s, D_MUR, Z_RING, rt, Z_RING, a, b, flip=True)
        strip("Beton", s, rt, Z_WD, rt, Z_RING, a, b); strip("Beton_Spod", s, D_MUR, Z_WD, rt, Z_WD, a, b); stopnie_od_dolu(s, a, b)
        if rt > D_RANT:                             # boczne lica wysuniętego wieńca
            for u in (-LEN[s], LEN[s]): BW.q("Beton", [(*side_pt(s, D_RANT, u), Z_WD), (*side_pt(s, rt, u), Z_WD), (*side_pt(s, rt, u), Z_RING), (*side_pt(s, D_RANT, u), Z_RING)], np.array([*side_pt(s, 0, math.copysign(1, u)), 0]) - np.array([*side_pt(s, 0, 0), 0]))
        gs = zs(int(SC / TREAD))                    # wierzch ściany promenady: pod stopniem
        if W:                                       # koniec korytarza w budynku; bok ściany łuku, cofniętej o 3 m
            strip("Sciana_Promenady", s, wnetrza.DW, Z_PROM, wnetrza.DW, zs(int(wnetrza.DW / TREAD)), a, b); u = a if a < 0 else b
            BW.q("Sciana_Promenady", [(*side_pt(s, wnetrza.DW, u), Z_PROM), (*side_pt(s, SC, u), Z_PROM), (*side_pt(s, SC, u), gs), (*side_pt(s, wnetrza.DW, u), zs(int(wnetrza.DW / TREAD)))], np.array([0, u, 0.]))
            for r in range(int(wnetrza.DW / TREAD), int(SC / TREAD) + 1): strip("Beton_Spod", s, max(wnetrza.DW, r * TREAD), zs(r), min(SC, (r + 1) * TREAD), zs(r), a, b); strip("Beton_Spod", s, r * TREAD, zs(r - 1), r * TREAD, zs(r), a, b) if r * TREAD > wnetrza.DW else None
        elif not arc: BW.mur(s, "Sciana_Promenady", -LEN[s], LEN[s], SC, Z_PROM, gs)
        else:
            P = przerwy(s, SC)
            for p, q in P: strip("Sciana_Promenady", s, SC, Z_PROM, SC, gs, p, q)
            for (_, p), (q, _) in zip(P[:-1], P[1:]): strip("Sciana_Promenady", s, SC, 7.35, SC, gs, p, q)
        for d0, d1, p, q in ([(14, D_PROM, a, 17.0), (14, D_PROM, 25.4, b), (14, 20.5, 17.0, 25.4), (22.7, D_PROM, 17.0, 25.4)] if s == "N" else [(14, D_PROM, a, b)]):   # otwór na schody gości
            strip("Posadzka", s, d0, Z_PROM, d1, Z_PROM, p, q, flip=True); strip("Beton_Spod", s, d0, Z_PROM - .42, d1, Z_PROM - .42, p, q)
        strip("Beton", s, D_PROM, Z_PROM - .42, D_PROM, Z_PROM, a, b)
        lo, hi = (math.radians(36), math.radians(61)) if s in ("NE", "SW") else (math.radians(29), math.radians(54))   # przejście na podest schodów
        for p, q in ([(0, lo), (hi, math.pi / 2)] if arc else [(a, b)]): rail(s, D_PROM - .1, Z_PROM, p, q); strip("Kolizja", s, D_PROM - .1, Z_PROM, D_PROM - .1, Z_PROM + 1.2, p, q)
        rail(s, rt - .15, Z_RING, a, b, 1.1, "Porecz_Ciemna")
        if not W:                                   # korytka kablowe i oprawy liniowe nad ścianą promenady co 6,3 m
            for f_ in (False, True): strip("Stal_Ciemna", s, SC + .02, 8.8, SC + .4, 8.8, a, b, flip=f_)
            strip("Stal_Ciemna", s, SC + .4, 8.8, SC + .4, 8.9, a, b)
            for u in (np.radians([9, 21, 69, 81]) if arc else [6.3 * k for k in range(-8, 9) if abs(6.3 * k) < LEN[s] - .8]):
                e = .7 / (RC + SC) if arc else .7; k_ = [(*side_pt(s, SC + .1, u - e), 8.38), (*side_pt(s, SC + .1, u + e), 8.38), (*side_pt(s, SC + .22, u + e), 8.5), (*side_pt(s, SC + .22, u - e), 8.5)]
                BW.q("Wn_Swiatlo", k_, np.array([*(-np.array(inward(s, SC, u))), -1.]), 9)
        strip("Siatka", s, D_RANT - .1, Z_PROM + 1.1, D_RANT - .1, Z_WD, a, b, size=6)
    # słupy co ok. 6,3 m
    ln = (math.pi / 2 * (RC + D_RING)) if arc else 2 * LEN[s]; n = round(ln / 6.3); a, b = (0, math.pi / 2) if arc else (-LEN[s], LEN[s])
    for i in range(n):
        u = a + (b - a) * (i + .5) / n
        if W and abs(u) < W_HALF + 1: continue
        if arc and abs(u - math.pi / 4) < math.asin(4.9 / (RC + D_RING)): u = math.pi / 4 + math.copysign(math.asin(5.0 / (RC + D_RING)), u - math.pi / 4 or 1)      # słupy odsunięte od wjazdu
        if s == "SE" and i == 1: u = math.radians(14.15)     # w osi filara między witrynami sklepu
        p, q = side_pt(s, D_RING, u), inward(s, D_RING, u); K.obox("Beton", p, q, .45, .35, 0, Z_WD)
        if RANT(s) > D_RANT: K.obox("Beton", side_pt(s, (D_RING + RANT(s)) / 2, u), q, (RANT(s) - D_RING) / 2 - .1, .2, Z_WD - .75, Z_WD, bottom=True)      # wspornik
        # belka podaudytoryjna: skośna, góra dochodzi do spodu stopni
        t = np.array([-q[1], q[0]]) * .2; bd = lambda d: 10.2 + .42 * (d - SC); cz = [(max(SC, r * TREAD), (r + 1) * TREAD, zs(r)) for r in range(int(SC / TREAD), ROWS)] + [(REAR, D_RING, zs(ROWS - 1))]
        for d0, d1, z in cz:
            A, B = np.array(side_pt(s, d0, u)), np.array(side_pt(s, d1, u))
            for sg in (1, -1): BW.q("Beton", [(*(A + sg * t), bd(d0)), (*(B + sg * t), bd(d1)), (*(B + sg * t), z), (*(A + sg * t), z)], np.array([*(t * sg), 0]))
            BW.q("Beton", [(*(A - t), bd(d0)), (*(B - t), bd(d1)), (*(B + t), bd(d1)), (*(A + t), bd(d0))], np.array([0, 0, -1.]))
    # parter: przeszklenia i bramy
    if not W:
        n = round(ln / 6.3)
        for i in range(n):
            u0 = a + (b - a) * (i + .12) / n; u1 = a + (b - a) * (i + .88) / n
            if arc and abs((u0 + u1) / 2 - math.pi / 4) < .24: continue
            if (s == "SE" and u0 < math.radians(37)) or (s == "N" and u1 > 13 and u0 < 27): continue
            strip("Szklo" if i % 3 else "Brama", s, FAS + .06, .1, FAS + .06, 3.5, u0, u1, n=1)
    # wyjścia (womitoria): ściany boczne, strop, głębia
    if s in LEN:
        for c in VOM[s]: BW.wejscie(s, c)
    else:                                           # tunel narożny: ściany, strop, czoło
        BW.wejscie(s, 0)
        for sg in (-1, 1):
            U = lambda d: math.pi / 4 + sg * math.asin(TUN / (RC + d)); U2 = lambda d: math.pi / 4 + sg * math.asin((TUN + .3) / (RC + d))
            n = 6; D = [i * TUN_R * TREAD / n for i in range(n + 1)]; top = lambda d: zr(d / TREAD) + .95
            for i in range(n):
                a, b = D[i], D[i + 1]; A, B, A2, B2 = side_pt(s, a, U(a)), side_pt(s, b, U(b)), side_pt(s, a, U2(a)), side_pt(s, b, U2(b))
                q = [(*A, 0), (*B, 0), (*B, top(b)), (*A, top(a))]; K.quad("Beton", *(q if sg > 0 else q[::-1]), 3)
                q = [(*A2, zr(a / TREAD) - .4), (*B2, zr(b / TREAD) - .4), (*B2, top(b)), (*A2, top(a))]; K.quad("Beton", *(q[::-1] if sg > 0 else q), 3)
                q = [(*A, top(a)), (*B, top(b)), (*B2, top(b)), (*A2, top(a))]; K.poly("Beton", q if sg > 0 else q[::-1])
            K.tube("Porecz", [(*side_pt(s, d, U2(d)), top(d) + .35) for d in D], .03, 5)
            d = TUN_R * TREAD; q = [(*side_pt(s, d, U(d)), 0), (*side_pt(s, FAS, U(FAS)), 0), (*side_pt(s, FAS, U(FAS)), 4.4), (*side_pt(s, d, U(d)), 4.4)]; K.quad("Wn_Beton", *(q if sg > 0 else q[::-1]), 3)
            K.poly("Beton", [(*side_pt(s, 0, U(0)), 0), (*side_pt(s, 0, U2(0)), 0), (*side_pt(s, 0, U2(0)), top(0)), (*side_pt(s, 0, U(0)), top(0))][::sg])
        d = TUN_R * TREAD; h = math.asin(TUN / (RC + d)); a, b = math.pi / 4 - h, math.pi / 4 + h
        strip("Beton", s, d, 4.4, d, zr(TUN_R) + 1.0, a, b, flip=True); strip("Beton", s, d, zr(TUN_R) + 1.0, d + .18, zr(TUN_R) + 1.0, a, b, flip=True); strip("Beton", s, d + .18, zr(TUN_R), d + .18, zr(TUN_R) + 1.0, a, b)
        strip("Wn_Beton", s, d, 4.4, FAS, 4.4, a, b, flip=False); rail(s, d + .1, zr(TUN_R) + 1.0, a, b, .45)

krawedz_murawy()

# ---------------------------------------------------------------- trybuna zachodnia: środek i budynek główny
K.phase = "W"; X = lambda d: -FX - d
def wbox(m, d0, d1, y0, y1, z0, z1, **k): K.box(m, X(d1), X(d0), y0, y1, z0, z1, **k)
DT, ZT = PREM_R * TREAD, zr(PREM_R)                                                   # krawędź i poziom tarasu
wbox("Beton", DT, 15.6, -16.0, 16.0, ZT - .5, ZT, bottom=True); wbox("Panel_Jasny", DT - .05, DT + .1, -16.0, 16.0, ZT, ZT + .95)
Z3 = wnetrza.Z3; Dg, Sg = GAL_R * TREAD + .02, .75; Zg = Z3 - 3 * .34                    # galeria lóż: 4 rzędy po 5 miejsc przed każdą lożą, za nimi przejście w poziomie lóż
wbox("Beton", Dg, 20.6, -W_HALF, W_HALF, Zg - .5, Zg, bottom=True); wbox("Beton", 15.0, Dg, -16, 16, Zg - .26, Zg, bottom=True)
for r in range(4): d = Dg + Sg * r; wbox("Beton", d, d + Sg if r < 3 else 20.6, -W_HALF, W_HALF, Zg + .34 * r - .34, Zg + .34 * r)
strip("Beton_Spod", "W", DT, zs(PREM_R - 1), DT, ZT - .5, -16, 16)                       # styk spodu ostatniego rzędu z płytą tarasu i galerii
for a, b in ((-W_HALF, -16), (16, W_HALF)): strip("Beton_Spod", "W", GAL_R * TREAD, zs(GAL_R - 1), GAL_R * TREAD, Zg - .5, a, b)
def galeria(d, y, z, sek, r, nr): seats.append((X(d), y, z, math.pi / 2, 0, 8, 0, 0, sek, r, nr))
for k in range(1, 19):                               # numeracja od północy; środkowa, podwójna to loża prezydencka
    c = (10.5 - k) * 4.2 if k < 10 else (8.5 - k) * 4.2; L = miejsca.PLAN[f"Loża {k}"]; w0 = (L[1][0][0] + L[1][-1][0] + L[1][-1][1] - 1) / 2
    for r, C in L.items():
        q = r - 1 - (len(L) - 4)                     # loża 10 ma dwa rzędy więcej, przed galerią
        for w, n, nr in C:
            for j in range(n): galeria(Dg + Sg * q + .42 if q >= 0 else 15.75 + .8 * (q + 1), c + (w + j - w0) * .56, Zg + .34 * max(0, q), f"Loża {k}", r, nr + j)
for r, C in miejsca.PLAN["Prezydencka"].items():
    y = -(16 * .48 + 3 * .2) / 2
    for w, n, nr in C:
        for j in range(n): galeria(Dg + Sg * (r - 1) + .42, y + .24, Zg + .34 * (r - 1), "Prezydencka", r, nr + j); y += .48
        y += .2
for a, b, d in ((-W_HALF, -16, Dg + .05), (-16, 16, 15.1), (16, W_HALF, Dg + .05)): K.box("Szklo_Balustrada", X(d + .02), X(d - .02), a, b, Zg, Zg + .95); K.tube("Porecz", [(X(d), a, Zg + .97), (X(d), b, Zg + .97)], .03, 5)
wbox("Panel_Jasny", 17.6, 21.6, -W_HALF, W_HALF, 13.3, 14.35)                        # taras prasowy
for y in (-32.4, -26.8, -21.2, 21.2, 26.8, 32.4):
    for r in range(2): wbox("Panel_Jasny", 18.3 + 1.4 * r, 18.7 + 1.4 * r, y - 2.1, y + 2.1, 14.35 + .3 * r, 15.15 + .3 * r)
for i, (r, C) in enumerate(miejsca.PLAN["Prasa"].items()):                            # stanowiska prasowe: pulpit przed każdym ciągiem miejsc
    for w, n, nr in C:
        y = (w - 12.5) * SEAT; d, z = 17.85 + 1.15 * i, 14.35 + .15 * i; wbox("Panel_Jasny", d, d + .38, y - .3, y + (n - 1) * SEAT + .3, 14.35, z + .75)
        if i: wbox("Panel_Jasny", d, min(21.6, d + 1.15), y - .3, y + (n - 1) * SEAT + .3, 14.35, z)
        for j in range(n): galeria(d + .72, y + j * SEAT, z, "Prasa", r, nr + j)
for sg in (-1, 1):                                                                    # kabiny (reżyserka, stanowisko dowodzenia)
    y0, y1 = sorted((sg * 38.2, sg * 50.4)); wbox("Panel", 16.6, 23.0, y0, y1, 14.35, 15.1); wbox("Szklo_Ciemne", 16.7, 23.0, y0 + .1, y1 - .1, 15.1, 17.0); wbox("Panel", 16.4, 23.2, y0 - .1, y1 + .1, 17.0, 17.5)
    for z0 in (zr(GAL_R - 1),):                            # ściana schodkowa przy łuku
        y = sg * W_HALF; q = [(X(GAL_R * TREAD), y, z0 - .5), (X(D_RANT), y, z0 - .5), (X(D_RANT), y, Z_RING), (X(D_MUR), y, Z_RING), (X(D_MUR - .1), y, zr(ROWS - 1) + 1), (X(GAL_R * TREAD), y, z0 + .9)]
        K.poly("Beton", q); K.poly("Beton", q[::-1])
    for y in (sg * 16.0,):
        q = [(X(DT - .2), y, ZT - .4), (X(GAL_R * TREAD), y, ZT - .4), (X(GAL_R * TREAD), y, zr(GAL_R - 1) + 1), (X(DT - .2), y, ZT + .9)]; K.poly("Beton", q); K.poly("Beton", q[::-1])
for y in (-24, -5.8, 5.8, 24):                                                       # ekrany/klimatyzatory na tarasie
    if abs(y) > 10: wbox("Panel", 21.0, 22.4, y - 3.4, y + 3.4, 14.35, 16.8)
# wyjście drużyn w osi
for sg in (-1, 1): q = [(X(0), sg * 2.9, 0), (X(4), sg * 2.9, 0), (X(4), sg * 2.9, zr(4) + .5), (X(0), sg * 2.9, 1.9)]; K.poly("Beton", q); K.poly("Beton", q[::-1])
wbox("Panel_Jasny", .1, 3.3, -2.9, 2.9, 2.5, 2.7, bottom=True); wbox("Beton", 3.3, 3.45, -2.9, 2.9, 2.5, zr(4) + .2)
# budynek
BX0, BX1, H = -79.4, X(21.6), 17.0
K.box("Panel", BX0, BX1, -W_HALF, W_HALF, 15.6, H); K.box("Dach_Plaski", BX0 + .4, BX1 + 4, -W_HALF + .4, W_HALF - .4, H - .5, H - .45)
for y0, y1 in ((-50.4, -37.8), (-21, -11.5), (11.5, 21), (37.8, 50.4)): K.box("Panel", BX0, BX0 + 6, y0, y1, H, 20.0)
for sg in (-1, 1):
    q = [(BX0, sg * W_HALF, 0), (BX1 + 1, sg * W_HALF, 0), (BX1 + 1, sg * W_HALF, 15.6), (BX0, sg * W_HALF, 15.6)]; K.quad("Panel", *(q[::-1] if sg > 0 else q))
G = [(-49.2, -21.2), (-18.4, 18.4), (21.2, 49.2)]; px = BX0
def wface(m, y0, y1, z0, z1, dx=0, **k): K.quad(m, (px + dx, y1, z0), (px + dx, y0, z0), (px + dx, y0, z1), (px + dx, y1, z1), **k)
for y0, y1 in G:
    wface("Fasada_Szklo", y0, y1, 4.5, 15.6, .12); n = round((y1 - y0) / 2.55)
    for i in range(n + 1): y = y0 + (y1 - y0) * i / n; K.box("Profil", px, px + .1, y - .035, y + .035, 4.5, 15.6)
    for z in np.linspace(4.5, 15.6, 8): K.box("Profil", px - .06, px + .12, y0, y1, z - .05, z + .05, bottom=True)
for y0, y1 in ((-50.4, -49.2), (49.2, 50.4)): wface("Panel", y0, y1, 0, 15.6)
for y0, y1 in ((-21.2, -18.4), (18.4, 21.2)): wface("Zaluzja", y0, y1, 0, 15.6, -.04)
for i in range(24):                                                                  # parter: filary i cofnięte wejścia
    y = -49.2 + i * 98.4 / 23; w = 1.5 if i % 3 == 0 else .55
    if y < -42: continue                                                             # południowy kraniec to pełna ściana z wejściem MEDIA (niżej)
    if 18 < abs(y) < 21.4 or any(a - w < y < b + w for a, b in ((-17.2, -15.0), (.6, 2.8))): continue
    K.box("Panel", px, px + 1.6, max(-50, y - w), min(50, y + w), 0, 4.5)
wface("Panel_Jasny", -49.2, 49.2, 4.2, 4.5, -.02); DRZWI = [(-17.2, -15.0), (.6, 2.8)]                                                  # Skybox, VIP (plan stadionu)
for a, b in zip([-42.95] + [q[1] for q in DRZWI], [q[0] for q in DRZWI] + [49.2]): K.quad("Szklo", (px + 1.6, b, 0), (px + 1.6, a, 0), (px + 1.6, a, 4.4), (px + 1.6, b, 4.4))
for (a, b), t in zip(DRZWI, ("SKYBOX", "VIP")):
    K.quad("Szklo", (px + 1.6, b, 2.5), (px + 1.6, a, 2.5), (px + 1.6, a, 4.4), (px + 1.6, b, 4.4)); BW.tab(t, (px + 1.5, (a + b) / 2, 3.0), (0, -1), 2.0, .8)
    for y in (a, b): K.box("Profil", px + 1.5, px + 1.7, y - .06, y + .06, 0, 2.5); K.obox("Szklo_Balustrada", (px + 2.1, y), (1, 0), .5, .02, .05, 2.45)
K.quad("Beton_Spod", (px, 49.2, 4.35), (px + 1.6, 49.2, 4.35), (px + 1.6, -49.2, 4.35), (px, -49.2, 4.35))
K.quad("Napis_Lodz", (px - .02, -22.4, 5.0), (px - .02, -44.3, 5.0), (px - .02, -44.3, 15.6), (px - .02, -22.4, 15.6), 99)      # kształt liter liczy shader (src/stadion.ts)
# południowy kraniec: ściana z paneli, wejście MEDIA i dwie tablice pamiątkowe (zdjęcie wyprostowane do płaszczyzny elewacji)
MA, MB = -47.5, -45.27
for a, b in ((-49.2, MA), (MB, -42.95)): K.box("Panel", px, px + 1.6, a, b, 0, 4.5)
K.box("Panel", px, px + 1.6, MA, MB, 2.5, 4.5, bottom=True); K.quad("Szklo", (px + .3, MB, 0), (px + .3, MA, 0), (px + .3, MA, 2.5), (px + .3, MB, 2.5))
for y in (MA + .05, (MA + MB) / 2, MB - .05): K.box("Profil", px + .22, px + .3, y - .06, y + .06, 0, 2.5)
K.box("Profil", px + .22, px + .3, MA, MB, 2.38, 2.5, bottom=True); K.box("Lampa", px - .09, px, -46.6, -46.2, 2.63, 2.85, bottom=True)
BW.tab("MEDIA", (px - .03, -48.47, 1.78), (0, -1), .96, .54)
for m, y0, z0 in (("Tablica_1988", -43.62, 2.30), ("Tablica_2015", -47.90, 2.37)):    # y0: krawędź północna, od strony patrzącego lewa
    y1, z1, r = y0 - .93, z0 + .70, .032
    K.quad(m, (px - .02, y0 - r, z0 + r), (px - .02, y1 + r, z0 + r), (px - .02, y1 + r, z1 - r), (px - .02, y0 - r, z1 - r), 99, uv="unit")
    for a, b, c, d in ((y1, y0, z0, z0 + r), (y1, y0, z1 - r, z1), (y1, y1 + r, z0, z1), (y0 - r, y0, z0, z1)): K.box("Ramka", px - .035, px, a, b, c, d, bottom=True)

BW.vip(); BW.tunele(); BW.promenada(); BW.ogrodzenie(); BW.klatka(); BW.sklep(); strefa.buduj(K, BW.tab); hale.buduj(K); trening.buduj(K); plot.buduj(K); K.phase = "W"
# ---------------------------------------------------------------- północ: biurowiec w podtrybuniu; południe: ściana z herbem
K.phase = "N"
Y0, Y1, OX, OH = 89.7, 106.5, 31.5, 18.0; PZ = 4.6                       # parter otwarty: podcień na słupach z bramami W2 i W3
K.box("Panel_Jasny", -OX, OX, Y0, Y1, PZ - .35, PZ, bottom=True); K.box("Szklo", -13, 11, 90.6, 95.2, 0, PZ - .35, top=False)
for x in (-31, -25, -19, -13, -7, -1, 5, 11, 17, 23, 29):
    K.box("Beton", x - .25, x + .25, 102.75, 103.25, 0, PZ - .35, top=False)
    if x < -13 or x > 11: K.box("Beton", x - .25, x + .25, 95.05, 95.55, 0, PZ - .35, top=False)
    K.box("Beton", x - .11, x + .11, 95.2, 95.32, 0, PZ - .35, top=False)
    for y in (93.2, 99.2, 105): K.box("Lampa", x + 2.4, x + 3.6, y - .08, y + .08, PZ - .39, PZ - .35, bottom=True)
for z in range(4):
    a = PZ + z * 3.35; K.box("Panel_Jasny", -OX, OX, Y0, Y1, a, a + 1.15, top=False); K.box("Fasada_Szklo", -OX + .15, OX - .15, Y0, Y1 - .15, a + 1.15, a + 3.35, top=False)
    for i in range(26): x = -OX + 2 * OX * i / 25; K.box("Panel", x - .22, x + .22, Y1 - .16, Y1 + .02, a + 1.15, a + 3.35, top=False)
    for i in range(9):
        y = Y0 + (Y1 - Y0) * i / 8
        for sg in (-1, 1): K.box("Panel", sg * OX - .1, sg * OX + .1, y, y + (Y1 - Y0) / 8, a, a + 3.36, top=False) if i < 8 else None
YM = FY + D_MUR; K.box("Panel_Jasny", -OX, OX, YM, Y1, 17.75, OH + .4, bottom=True); K.box("Beton", -OX, OX, YM - .1, YM + .15, zr(ROWS - 1), 19.8)      # szara ściana za ostatnim rzędem
for i in range(10): x = -27 + i * 6; K.box("Profil", x - 1.6, x + 1.6, 101.2, 104.5, OH + .4, OH + 1.8)          # centrale na dachu
S0 = SH = -91.4                                                                      # lico ściany z tarczą; zastrzały biegną przed nią
K.box("Beton_Plyta", -7, 7, S0, -FY - D_MUR, 0, Z_WD, top=False); K.box("Beton_Plyta", -14, 14, S0, -FY - RANT("S") + .5, Z_WD, 20.0, bottom=True); K.box("Beton_Plyta", -14, 14, -FY - RANT("S") + .5, -FY - D_MUR, Z_WD, Z_RING - .01, bottom=True)
c = 10.1; RH = 5.2; n = 56; ring = [(RH * math.cos(2 * math.pi * i / n), RH * math.sin(2 * math.pi * i / n)) for i in range(n)]
K.poly("Herb_Tlo", [(x, SH - .16, c + z) for x, z in ring]); 
for i in range(n): a, b = ring[i], ring[(i + 1) % n]; K.poly("Herb_Tlo", [(a[0], SH, c + a[1]), (b[0], SH, c + b[1]), (b[0], SH - .16, c + b[1]), (a[0], SH - .16, c + a[1])][::-1])
K.quad("Herb", (-RH, SH - .19, c - RH), (RH, SH - .19, c - RH), (RH, SH - .19, c + RH), (-RH, SH - .19, c + RH), 99, uv="unit")
K.quad("Napis_Stadion", (-7.2, S0 - .06, 15.95), (7.2, S0 - .06, 15.95), (7.2, S0 - .06, 18.8), (-7.2, S0 - .06, 18.8), 99, uv="unit")

# ---------------------------------------------------------------- cztery schody na promenadę (narożniki)
for sx in (-1, 1):
    for sy in (-1, 1):
        K.phase = "W" if sx < 0 else "N"; f = lambda P: [(sx * x, sy * y) for x, y in P] if sx * sy > 0 else [(sx * x, sy * y) for x, y in P][::-1]
        inner = [side_pt("NE", D_PROM - .05, a) for a in np.linspace(math.radians(61), math.radians(36), 7)]
        plat = [(50, 91.6), (50, 104.3), (59, 99.6), (62.6, 88)]
        K.tube("Porecz", [(sx * 50, sy * 85.2, Z_PROM + 1.1), (sx * 50, sy * 91.6, Z_PROM + 1.1)], .03, 4)
        out = [np.array(p) for p in (plat[0], *plat[1:])]; L = np.cumsum([0] + [np.linalg.norm(b - a) for a, b in zip(out[:-1], out[1:])]); m = len(inner) - 1   # pasy od łuku promenady do krawędzi podestu
        O = [tuple(np.array([np.interp(L[-1] * k / m, L, [q[c] for q in out]) for c in (0, 1)])) for k in range(m + 1)]
        for a, b, c_, d_ in zip(inner[:-1], inner[1:], O[1:], O[:-1]): K.prism("Posadzka", f([a, b, c_, d_]), Z_PROM - .42, Z_PROM + .005, bottom=True, sides="Beton")
        N = 30; run = 13.4
        for i in range(N):
            x1 = 50 - run * i / N - (1.2 if i >= 15 else 0); x0 = x1 - run / N - (1.2 if i == 14 else 0); z = Z_PROM * (1 - (i + 1) / N)
            K.prism("Beton_Schody", f([(x0, 91.8), (x1, 91.8), (x1, 104.2), (x0, 104.2)]), max(0, z - .9), z + .004)
        for y in (91.8, 95.9, 100.1, 104.2):
            q = [(sx * 50, sy * y, Z_PROM + 1), (sx * 43.3, sy * y, Z_PROM / 2 + 1), (sx * 42.1, sy * y, Z_PROM / 2 + 1), (sx * 35.4, sy * y, 1.0)]
            K.tube("Porecz", q, .035, 5); K.tube("Porecz", [(a, b, z - .5) for a, b, z in q], .02, 4)
            for a, b, z in q + [((q[0][0] + q[1][0]) / 2, q[0][1], (q[0][2] + q[1][2]) / 2), ((q[2][0] + q[3][0]) / 2, q[0][1], (q[2][2] + q[3][2]) / 2)]: K.tube("Porecz", [(a, b, z - 1), (a, b, z)], .03, 4)
        q = [(sx * x, sy * y) for x, y in ((50, 104.2), (59, 99.5), (62.5, 88))]
        for h in (1.1, .75, .4): K.tube("Porecz", [(*p, Z_PROM + h) for p in q], .03, 4)
        for p in ((55, 98), (57.4, 92.4), (52, 101)): K.tube("Beton", [(sx * p[0], sy * p[1], 0), (sx * p[0], sy * p[1], Z_PROM - .4)], .28, 14)
        for a in (37, 57): p = side_pt("NE", D_PROM - .7, math.radians(a)); K.tube("Beton", [(sx * p[0], sy * p[1], 0), (sx * p[0], sy * p[1], Z_PROM - .4)], .28, 14)
        # osłona podestu: blacha perforowana (poza narożnikiem południowo-wschodnim) i wysoka siatka
        kraw = [(sx * x, sy * y) for x, y in ((50, 104.3), (59, 99.6), (62.6, 88))] + [tuple(np.array(side_pt("NE", D_PROM, math.radians(a))) * (sx, sy)) for a in np.linspace(36, 8, 6)]
        if (sx, sy) != (1, -1):
            for a, b in zip(kraw[:-1], kraw[1:]): K.quad("Blacha_Perf", (*a, Z_PROM - .1), (*b, Z_PROM - .1), (*b, Z_PROM + 1.55), (*a, Z_PROM + 1.55), 3)
        BW.plot(kraw[:4], 3.2, Z_PROM, "Siatka_Drobna", 2.2)

# ---------------------------------------------------------------- dach: 46 dźwigarów, membrana z lejami, szklany okap
XE, XW, YN = 78.4, -81.5, 99.0
side = [(XE, 12.6 * k) for k in range(-4, 5)]; cor = [(76.0, 67.0), (69.5, 79.7), (59.0, 90.0), (46.3, 96.6)]
corw = [(-(x + 3.1 * min(1, (x - 40) / 30)), y) for x, y in cor]; nn = [(12.6 * (k + .5), YN) for k in range(2, -4, -1)]
outer = side + cor + nn + corw[::-1] + [(XW, 12.6 * k) for k in range(4, -5, -1)] + [(x, -y) for x, y in corw] + [(x, -y) for x, y in nn[::-1]] + [(x, -y) for x, y in cor[::-1]]
def inner_ring(xe, xw, yn):
    q = lambda x: [(math.copysign(31.5 + (abs(x) - 31.5) * math.cos(a), x), 50.4 + (yn - 50.4) * math.sin(a)) for a in (math.pi / 2 * i / 5 for i in range(1, 5))]
    e, w = q(xe), q(xw)
    return [(xe, 12.6 * k) for k in range(-4, 5)] + e + [(12.6 * (k + .5), yn) for k in range(2, -4, -1)] + w[::-1] + [(xw, 12.6 * k) for k in range(4, -5, -1)] + [(x, -y) for x, y in w] + [(12.6 * (k + .5), -yn) for k in range(-3, 3)] + [(x, -y) for x, y in e[::-1]]
mem, tip = inner_ring(50.5, -49.0, 70.6), inner_ring(44.0, -39.5, 63.7); NT = len(outer); assert NT == 46 == len(mem) == len(tip)
is_w = lambda i: 19 <= i % NT <= 35               # 17 dźwigarów etapu 2015
# okap z 2015 r. ma pełną długość także w łukach i kończy się uskokiem na granicy etapów; nowy jest o ok. 2,9 m krótszy (ortofotomapa)
tip_w = list(tip)
for k, (x, y) in enumerate([(-33.3, 60.3), (-36.0, 59.3), (-37.9, 57.7), (-39.1, 54.7)]): tip_w[19 + k], tip_w[35 - k] = (x, y), (x, -y)
ZO = 21.5
def ztop(s): return ZO + 3.7 * s ** .85
Frames = []
for i in range(NT):
    o, m_, t = (np.array(a[i]) for a in (outer, mem, tip_w)); ax = m_ - o; L = np.linalg.norm(ax); ax /= L; nrm = np.array([-ax[1], ax[0]]); Frames.append((o, ax, nrm, L, t))
HB = 1.65                                                                           # półszerokość pasa blachy
def sw(p): return 8.9 + (2.3 * min(1, max(0, -p[0] - 40) / 30))                      # odległość leja od krawędzi: zachodni okap wystaje dalej
def band(i, dist): return HB * min(1, dist / sw(Frames[i % NT][0]))
def do_osi(o, ax):
    """odległość od węzła krawędzi do osi słupów wieńca"""
    a, b = 0.0, 25.0
    for _ in range(30):
        m = (a + b) / 2; p = np.abs(o + ax * m) - (CX, CY); q = np.maximum(p, 0); g = np.hypot(*q) + min(0, max(p)) - RC - D_RING; a, b = (m, b) if g > 0 else (a, m)
    return a
def bp(i, dist, sg):
    o, ax, nrm, L, _ = Frames[i % NT]; p = o + ax * dist + nrm * sg * band(i, dist); return np.array([*p, ztop(dist / L)])
for i in range(NT):
    K.phase = "W" if is_w(i) else "N"; o, ax, nrm, L, t = Frames[i]; ds = np.linspace(0, L, 11)
    for a, b in zip(ds[:-1], ds[1:]):
        q = [bp(i, a, 1), bp(i, a, -1), bp(i, b, -1), bp(i, b, 1)]; q = [p + np.array([0, 0, .12]) for p in q]; w = lambda d: band(i, d)
        uv = [(-w(a), a), (w(a), a), (w(b), b), (-w(b), b)]                 # wierzch patrzy w górę, spód w dół; odwrotnie warstwy zacieniają się nawzajem i pas jest czarny
        K.poly("Blacha", q, uv); K.poly("Blacha", [p - np.array([0, 0, .1]) for p in q[::-1]], uv[::-1])
    TL = np.linalg.norm(t - o); dsup = do_osi(o, ax); ZG = 19.7
    def zb(d): return ZO + (ZG - ZO) * (d / dsup) if d < dsup else ZG + (25.0 - ZG) * ((d - dsup) / (TL - dsup)) ** .82
    def zt(d): return ztop(min(1, d / L)) + max(0, d - L) * .09
    P3 = lambda d, sg, z: (*(o + ax * d + nrm * sg), z)
    full = [d for d in np.linspace(0, TL, 15)]
    for sg in (-1, 1): K.tube("Stal", [P3(d, sg * (band(i, d) if d <= L else HB * (1 - .55 * (d - L) / (TL - L))), zt(d) - .08) for d in full], .13, 7)
    K.tube("Stal", [P3(d, 0, zb(d)) for d in full], [.2] * 15, 8)
    st = np.linspace(2.6, TL - .8, 14)
    for a, b in zip(st[:-1], st[1:]):
        mid = (a + b) / 2; w = band(i, mid) if mid <= L else HB * .7
        for sg in (-1, 1): K.tube("Stal", [P3(a, 0, zb(a)), P3(mid, sg * w, zt(mid) - .1), P3(b, 0, zb(b))], .055, 5)
        if mid <= L: K.tube("Stal", [P3(mid, -w, zt(mid) - .1), P3(mid, w, zt(mid) - .1)], .05, 4)
    g = o + ax * dsup; Zd = (OH + .4 if abs(g[0]) < OX and g[1] > 0 else 17.0 if g[0] < 0 and abs(g[1]) < W_HALF else zr(ROWS - 1))
    K.obox("Beton", g, ax, .55, .36, Zd, ZG - .25)                                       # słup nad wieńcem; niżej skośna przypora od strony widowni
    if Zd < 15:
        T_ = [(*(g + ax * .5), Zd), (*(g + ax * 1.1), Zd), (*(g + ax * .5), Z_RING + 1.2)]; h_ = np.array([*(nrm * .36), 0])
        for s_ in (-1, 1): facing("Beton", [tuple(np.array(p) + h_ * s_) for p in T_], h_ * s_)
        BW.q("Beton", [tuple(T_[1] - h_), tuple(T_[1] + h_), tuple(T_[2] + h_), tuple(T_[2] - h_)], np.array([*ax, .3]))
    for m, w, h_ in (("Lampa_Biala", -.05, .3), ("Lampa", .27, .15)):                    # na głowicy słupa: naświetlacz na widownię i lej, obok ciepła oprawa (film z meczu ŁKS - Jagiellonia)
        c_ = o + ax * (dsup + .68) + nrm * w; K.obox("Stal_Ciemna", c_, ax, .14, h_ * .55, 18.5, 18.5 + h_ * 1.1, bottom=True); c_ = c_ + ax * .15; a_, b_ = c_ - nrm * h_ * .48, c_ + nrm * h_ * .48; BW.q(m, [(*a_, 18.52), (*b_, 18.52), (*b_, 18.48 + h_ * 1.1), (*a_, 18.48 + h_ * 1.1)], np.array([*ax, 0]))
    K.tube("Stal", [P3(-.25, 0, ZO), P3(.25, 0, ZO)], .42, 10)
SKIP_W, SKIP_N = set(range(23, 32)), set(range(13, 19))                              # nad budynkami słupki zamiast zastrzałów V
for i in range(NT):
    j = (i + 1) % NT; K.phase = "W" if is_w(i) and is_w(j) else "N"; A, B = np.array(outer[i]), np.array(outer[j]); mid = (A + B) / 2; e = (B - A) / np.linalg.norm(B - A); inn = np.array([-e[1], e[0]])
    K.tube("Stal", [(*A, ZO), (*B, ZO)], .2, 8)
    for f in (.02, 1 - .02): pass
    si, sj = i in SKIP_W | SKIP_N, j in SKIP_W | SKIP_N
    if si and sj: continue
    f = mid + inn * (4.7 + (2.6 if is_w(i) else 0))
    if abs(mid[0]) > 55 and abs(mid[1]) > 80:                          # nad tunelem: dwie osobne stopy po bokach wjazdu (oficjalny plan)
        f = np.array([math.copysign(57.65, mid[0]), math.copysign(77.9, mid[1])])
        for g, q in ((f - e * 2.87, A), (f + e * 2.87, B)): K.obox("Beton", g, e, .5, .5, 0, .7); K.tube("Stal", [(*g, .6), (*q, ZO)], [.24, .3], 10)
        continue
    K.obox("Beton", f, e, .8, .55, 0, .7)
    if not si: K.tube("Stal", [(*(f - e * .35), .6), (*A, ZO)], [.24, .3], 10)
    if not sj: K.tube("Stal", [(*(f + e * .35), .6), (*B, ZO)], [.24, .3], 10)
for i in sorted(SKIP_W | SKIP_N):
    K.phase = "W" if i in SKIP_W else "N"; o = np.array(outer[i]); ax = Frames[i][1]; b = o + ax * 2.6; y = b[1]
    z0 = (20.0 if any(a <= y <= c for a, c in ((-50.5, -37.7), (-21, -11.5), (11.5, 21), (37.7, 50.5))) else 17.0) if i in SKIP_W else OH + .4
    K.tube("Stal", [(*b, z0), (*o, ZO)], .16, 8)
    if i in SKIP_W and i not in (23, 31) and i % 3 == 1: K.tube("Stal", [(b[0], b[1] + 6, 17.0), (*o, ZO)], .12, 7)
# membrana: siatka biegunowa od leja (kształt katenoidy jak w napiętej powłoce)
R0, ZD = .78, 3.2
for i in range(NT):
    j = (i + 1) % NT; K.phase = "W" if is_w(i) and is_w(j) else "N"; Li, Lj = Frames[i][3], Frames[j][3]
    nb = 10; A = [bp(i, d, -1) for d in np.linspace(0, Li, nb)]; B = [bp(j, d, 1) for d in np.linspace(0, Lj, nb)]
    if np.linalg.norm(A[5][:2] - B[5][:2]) > np.linalg.norm(bp(i, Li / 2, 1)[:2] - bp(j, Lj / 2, -1)[:2]): A = [bp(i, d, 1) for d in np.linspace(0, Li, nb)]; B = [bp(j, d, -1) for d in np.linspace(0, Lj, nb)]
    seg = lambda p, q, n: [p + (q - p) * k / n for k in range(n)]
    loop = seg(A[0], B[0], 10) + B[:-1] + seg(B[-1], A[-1], 8) + A[::-1][:-1]
    mo = (outer[i][0] + outer[j][0]) / 2, (outer[i][1] + outer[j][1]) / 2; ii = (mem[i][0] + mem[j][0]) / 2, (mem[i][1] + mem[j][1]) / 2; v = np.array(ii) - mo; Lm = np.linalg.norm(v); SW = sw(mo); C = np.array(mo) + v / Lm * SW
    sag = lambda z: z; NR = 11; k = K.key("Membrana"); base = len(K.v[k]); n = len(loop); zc = ztop(SW / Lm)
    for ring_ in range(NR + 1):
        for p in loop:
            d = p[:2] - C; R = np.linalg.norm(d); t0 = R0 / R; t = t0 ** (1 - ring_ / NR); xy = C + d * t; drop = ZD * (math.log(1 / t) / math.log(1 / t0)) ** 1.55
            z = (zc * (1 - t) + p[2] * t) - drop; K.v[k].append((*xy, z)); K.uv[k].append((math.atan2(d[1], d[0]), R * t))
    for r in range(NR):
        for a in range(n): b = (a + 1) % n; K.f[k].append((base + r * n + b, base + r * n + a, base + (r + 1) * n + a, base + (r + 1) * n + b)[::-1])
    zl = zc - ZD; K.tube("Lej", [(*C, zl + .1), (*C, zl - .8)], .82, 16)
    for h in (.0, -.27, -.53, -.8): K.tube("Stal", [(C[0] + .86 * math.cos(q), C[1] + .86 * math.sin(q), zl + h) for q in np.linspace(0, 2 * math.pi, 13)], .03, 3)
    # węzeł na wieńcu (na zachodzie i północy na dachu budynku): wachlarz cienkich prętów z obręczy leja i dwa zastrzały z załamań sąsiednich dźwigarów
    bud = abs(C[0]) < OX and C[1] > 0 or C[0] < 0 and abs(C[1]) < W_HALF; g = np.array(C) if bud else np.array(mo) + v / Lm * (do_osi(np.array(mo), v / Lm) - (0 if C[1] > -80 or abs(C[0]) > CX else .6)); zg = (OH + .4 if C[1] > YM else H) if bud else Z_RING
    if zg < zl - 1.1:
        for k in range(10): q = 2 * math.pi * k / 10; K.tube("Stal", [(C[0] + .8 * math.cos(q), C[1] + .8 * math.sin(q), zl - .78), (*(g + .12 * np.array([math.cos(q), math.sin(q)])), zg + .12)], .028, 4)
        K.obox("Stal", g, v / Lm, .3, .3, zg, zg + .14)
    for k_, s_ in ((i, 1), (j, -1)):
        q = min((bp(k_, sw(Frames[k_][0]), t_) for t_ in (-1, 1)), key=lambda p: np.linalg.norm(p[:2] - g)); K.tube("Stal", [(q[0], q[1], q[2] - .1), (*g, zg + .1)], .11, 7)
    # okap: szkło na żebrach
    kr = tip_w if K.phase == "W" else tip; a0, a1, b0, b1 = (np.array(x) for x in (mem[i], mem[j], kr[i], kr[j])); zi, ze = ztop(1) + .12, ztop(1) + .55; ln = np.linalg.norm(b1 - b0); nf = max(3, round(np.linalg.norm(a1 - a0) / 1.25))
    K.poly("Szklo_Dach", [(*a0, zi), (*a1, zi), (*b1, ze), (*b0, ze)], [(0, 0), (nf, 0), (nf, 1), (0, 1)])
    for q in range(nf): t = q / nf; K.tube("Stal", [(*(a0 + (a1 - a0) * t), zi - .05), (*(b0 + (b1 - b0) * t), ze - .05)], .045, 4)
    for t in (.33, .66, 1.0): K.tube("Stal", [(*(a0 + (b0 - a0) * t), zi + (ze - zi) * t - .1), (*(a1 + (b1 - a1) * t), zi + (ze - zi) * t - .1)], .07 if t < 1 else .13, 6)
    K.tube("Stal", [(*a0, zi - .05), (*a1, zi - .05)], .12, 6); K.tube("Stal", [(*(a0 + (b0 - a0) * .5), 22.8), (*(a1 + (b1 - a1) * .5), 22.8)], .07, 5)
    if K.phase == "W":                             # zachodnia: kratownice i pomost serwisowy nad szkłem
        for q, h in ((a0 + (b0 - a0) * .04, .95), (a0 + (b0 - a0) * .5, .8)):
            q2 = q + (a1 - a0) if h > .9 else a1 + (b1 - a1) * .5; K.tube("Stal", [(*q, zi + h + .1), (*q2, zi + h + .1)], .06, 5)
            for w in range(5): t = w / 4; p = q + (q2 - q) * t; K.tube("Stal", [(*p, zi + .1), (*p, zi + h + .1)], .035, 4)
            for w in range(4): p, p2 = q + (q2 - q) * (w / 4), q + (q2 - q) * ((w + 1) / 4); K.tube("Stal", [(*p, zi + .1), (*p2, zi + h + .1)], .03, 4)
K.phase = "W"
for i, sg in ((19, -1), (35, 1)):                  # krawędź uskoku: szkło domknięte do skrajnego pasa ostatniego dźwigara z 2015 r.
    o, ax, nrm, L, t = Frames[i]; TL = np.linalg.norm(t - o); sg *= np.sign(np.dot(nrm, np.array(mem[i - 1]) - np.array(mem[i + 1]))) * -1; z_ = lambda d: ztop(1) + .12 + .43 * (d - L) / (TL - L)
    kr = lambda d, w: (*(o + ax * d + nrm * sg * w * HB * (1 - .55 * (d - L) / (TL - L))), z_(d)); q = [kr(L, 0), kr(L, 1), kr(TL, 1), kr(TL, 0)]
    K.poly("Szklo_Dach", q, [(0, 0), (1, 0), (1, 1), (0, 1)]); K.tube("Stal", [(x, y, z - .1) for x, y, z in (q[2], q[3])], .13, 6)
# jupitery (zdjęcia z 2022 r.): rama z trzema listwami LED na jarzmie, każda oprawa celuje gdzie indziej
LED = []; jr = random.Random(2022)
def bryla(m, c, r, u, f, hr, hu, hf, przod=None):
    """prostopadłościan w układzie (w prawo, w górę, w przód); przod = materiał czoła, wpuszczony w obudowę"""
    c, r, u, f = (np.array(x, float) for x in (c, r, u, f)); P = lambda i, j, k: tuple(c + r * hr * i + u * hu * j + f * hf * k)
    for n_, q in ((f, [(-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)]), (-f, [(-1, -1, -1), (1, -1, -1), (1, 1, -1), (-1, 1, -1)]), (r, [(1, -1, -1), (1, -1, 1), (1, 1, 1), (1, 1, -1)]), (-r, [(-1, -1, -1), (-1, -1, 1), (-1, 1, 1), (-1, 1, -1)]), (u, [(-1, 1, -1), (1, 1, -1), (1, 1, 1), (-1, 1, 1)]), (-u, [(-1, -1, -1), (1, -1, -1), (1, -1, 1), (-1, -1, 1)])): BW.q(m, [P(*x) for x in q], n_, 9)
    if przod:
        g = c + f * (hf + .012); a_, b_ = r * (hr - .035), u * (hu - .028); q = [g - a_ - b_, g + a_ - b_, g + a_ + b_, g - a_ + b_]
        if np.dot(np.cross(q[1] - q[0], q[2] - q[0]), f) < 0: q = [q[1], q[0], q[3], q[2]]
        K.quad(przod, *q, 9, uv=True)
def jupiter(c, kier, pochyl, z_moc, sk=1.0):
    """c = środek ramy, kier = azymut świecenia (wektor xy), pochyl = kąt w dół, z_moc = wysokość pomostu, do którego schodzi jarzmo"""
    c = np.array(c, float); k = np.array(kier, float); k /= np.linalg.norm(k); f = np.array([*(k * math.cos(pochyl)), -math.sin(pochyl)]); r = np.array([k[1], -k[0], 0]); u = np.cross(r, f); W, H = .56 * sk, .155 * sk
    for i in (-1, 0, 1): bryla("Reflektor_Obudowa", c + u * i * .335 * sk, r, u, f, W, H, .075, "Reflektor")
    for sg in (-1, 1): bryla("Reflektor_Obudowa", c + r * sg * (W + .02) - f * .02, r, u, f, .02, .50 * sk, .055)
    bryla("Reflektor_Obudowa", c - f * .14, r, u, f, W * .55, .2 * sk, .07)                                          # zasilacz z tyłu
    b = np.array([c[0], c[1], z_moc]); e = r * (W + .075); K.tube("Porecz", [tuple(x) for x in (c + e, b + e + [0, 0, .05 * np.sign(c[2] - z_moc)], b - e + [0, 0, .05 * np.sign(c[2] - z_moc)], c - e)], .028, 4)
    LED.append(tuple(float(x) for x in c + f * .1))
def drabina(m, A, B, r_, krok, n=5):
    """dwa pasy (listy punktów A, B) ze szczeblami co krok"""
    A, B = [np.array(x, float) for x in A], [np.array(x, float) for x in B]; K.tube(m, A, r_, n); K.tube(m, B, r_, n)
    for a0_, a1_, b0_, b1_ in zip(A[:-1], A[1:], B[:-1], B[1:]):
        k = max(1, round(np.linalg.norm(a1_ - a0_) / krok))
        for i in range(k + 1): K.tube(m, [tuple(a0_ + (a1_ - a0_) * i / k), tuple(b0_ + (b1_ - b0_) * i / k)], r_ * .7, 4)
def glosnik(c, kier):
    k = np.array(kier, float); k /= np.linalg.norm(k); f = np.array([*(k * .82), -.57]); r = np.array([k[1], -k[0], 0]); bryla("Ciemny", c, r, np.cross(r, f), f, .3, .36, .28); K.tube("Stal_Ciemna", [tuple(np.array(c) + [0, 0, .3]), tuple(np.array(c) + [0, 0, .75])], .03, 4)
for sx, xt, w in ((1, 44.0, "N"), (-1, -39.5, "W")):
    K.phase = w
    for sg in (-1, 1):
        X_ = lambda d: xt + sx * d; ob = lambda kat: (-sx * math.cos(kat), sg * -math.sin(kat))                       # kat > 0: ku środkowi boiska, < 0: ku bramce
        # górny pomost na okapie: skośne koryto ze szczeblami, listwa na oprawy, zwody odgromowe
        y0, y1 = sg * 16.2, sg * 53.0; drabina("Stal", [(X_(.05), y0, 25.88), (X_(.05), y1, 25.88)], [(X_(.8), y0, 26.2), (X_(.8), y1, 26.2)], .045, 1.4); K.tube("Stal", [(X_(.42), y0, 26.24), (X_(.42), y1, 26.24)], .06, 5)
        for y in (y0, sg * 34.6, y1): K.tube("Stal", [(X_(.8), y, 26.1), (X_(.8), y, 28.9)], [.035, .015], 4)
        for i in range(26):
            t = i / 25; jupiter((X_(.42), sg * (17 + 35 * t), 26.98), ob(math.radians(46 - 82 * t + jr.uniform(-6, 6))), math.radians(33 + jr.uniform(-4, 5)), 26.26)
        # dolny pomost: kratownica pod okapem, zastrzały V do dźwigarów, oprawy między pasami, głośniki pod spodem
        # biegnie ciągiem: długa trybuna, łuk, krótka trybuna do drugiego dźwigara od środka (tam środek jest pusty)
        zd_, zg_ = 19.95, 21.3; R_ = lambda q, d: (sx * (31.5 + (abs(xt) - 31.5 + d) * math.cos(q)), sg * (50.4 + (13.3 + d) * math.sin(q)))
        dl = lambda d: [(X_(d), 0), (X_(d), sg * 50.4)]; lk = lambda d: [R_(math.pi / 20 * i, d) for i in range(11)]; kr_ = lambda d: [(sx * 31.5, sg * (63.7 + d)), (sx * 18.9, sg * (63.7 + d))]
        for faza, tor in ((w, dl), (w, lk), ("N", kr_)):
            K.phase = faza
            for d in (2.7, 3.45): drabina("Stal", [(*p, zd_) for p in tor(d)], [(*p, zg_) for p in tor(d)], .05, 2.8)
            A, B = tor(2.7), tor(3.45)
            for (a0_, a1_), (b0_, b1_) in zip(zip(A[:-1], A[1:]), zip(B[:-1], B[1:])):
                k = max(1, round(math.dist(a0_, a1_) / 1.4))
                for i in range(k + 1): t = i / k; K.tube("Stal", [(a0_[0] + (a1_[0] - a0_[0]) * t, a0_[1] + (a1_[1] - a0_[1]) * t, zd_), (b0_[0] + (b1_[0] - b0_[0]) * t, b0_[1] + (b1_[1] - b0_[1]) * t, zd_)], .03, 4)
        K.phase = w
        for k in (0, 12.6, 25.2, 37.8, 50.4):
            for e in (-1.4, 1.4): K.tube("Stal", [(X_(3.3), sg * k, 23.7), (X_(3.1), sg * k + e, zg_)], .05, 5)
        for i in range(1, 5):
            for e in (-.09, .09): K.tube("Stal", [(*R_(math.pi / 10 * i, 3.3), 23.7), (*R_(math.pi / 10 * i + e, 3.1), zg_)], .05, 5)
        for t, dz in ((.02, 0), (.09, 0), (.15, 0), (.21, 0), (.27, 0), (.33, 0), (.385, 0), (.45, 1.15), (.5, 0), (.555, 0), (.61, 0), (.7, 0), (.76, 0), (.82, 0), (.875, 1.15), (.93, 0), (.98, 0)):
            jupiter((X_(2.55), sg * (17 + 35 * t), 20.62 + dz), ob(math.radians(50 - 88 * t + jr.uniform(-14, 14))), math.radians(27 + jr.uniform(-5, 6)), zg_ if dz == 0 else zg_ + .05, .92)
        for y in (18.5, 27.6, 28.7, 38.4, 47.0, 48.1): glosnik((X_(3.0), sg * y, 19.3), ob(math.radians(jr.uniform(-35, 35)) if y > 20 else .5))
        # łuk: dwa gęste pola po dwa rzędy; krótka trybuna: pięć opraw przy końcu pomostu
        for q0, q1 in ((.66, .91), (.97, 1.22)):
            for q in (q0, q1): K.tube("Stal", [(*R_(q, 2.7), zg_), (*R_(q, 2.7), 22.75)], .05, 5)
            K.tube("Stal", [(*R_(q0 + (q1 - q0) * i / 4, 2.7), 22.75) for i in range(5)], .05, 5)
            for z in (20.65, 22.1):
                for i in range(4):
                    if z > 22 and i == 0 and q0 > .9: continue
                    c = np.array([*R_(q0 + (q1 - q0) * (i + .5) / 4, 2.5), z]); d_ = np.array([sx * -4., sg * 14.]) - c[:2]; q_ = math.radians(jr.uniform(-16, 16)); d_ = np.array([d_[0] * math.cos(q_) - d_[1] * math.sin(q_), d_[0] * math.sin(q_) + d_[1] * math.cos(q_)]); jupiter(c, d_, math.radians(24 + jr.uniform(-4, 5)), zg_ if z < 22 else 22.75, .92)
        K.phase = "N"
        for x in (18.9, 31.5):
            for e in (-1.4, 1.4) if x < 30 else (-1.4,): K.tube("Stal", [(sx * x, sg * 67.0, 23.7), (sx * (x + (abs(e) if x < 30 and e > 0 else e if x > 30 else 0)), sg * 66.8, zg_)], .05, 5)
        for x in (20.6, 23.9, 25.2, 26.5, 27.9): jupiter((sx * x, sg * 66.25, 20.65), (sx * jr.uniform(-.7, .15), -sg), math.radians(24 + jr.uniform(-4, 5)), zg_, .92)
        glosnik((sx * 30.3, sg * 66.7, 19.3), (sx * -.3, -sg)); glosnik((*R_(.94, 3.0), 19.3), (-sx, -sg))
# telebimy w narożnikach wschodnich
K.phase = "N"; SCR = []
for sy in (-1, 1):
    c = np.array([57.9, sy * 76.3]); n_ = -c / np.linalg.norm(c); t = np.array([-n_[1], n_[0]]); K.obox("Panel", c, t, 4.3, .25, 15.5, 20.1, bottom=True); p = c + n_ * .28
    K.quad("Telebim", (*(p - t * 4.1), 15.7), (*(p + t * 4.1), 15.7), (*(p + t * 4.1), 19.9), (*(p - t * 4.1), 19.9), 99, uv="unit")

# ---------------------------------------------------------------- murawa, bandy, bramki, ławki
K.phase = "N"
K.poly("Murawa", [(-44, -64, 0), (44, -64, 0), (44, 64, 0), (-44, 64, 0)])
def bbox(m, *a, **k): K.box(m, *a, **k)
for y in (-59.2, 59.2): K.quad("Banda", *(((-33, y, 0), (33, y, 0), (33, y, .95), (-33, y, .95)) if y > 0 else ((33, y, 0), (-33, y, 0), (-33, y, .95), (33, y, .95))), 99, uv=True)
K.quad("Banda", (39.2, 54, 0), (39.2, -54, 0), (39.2, -54, .95), (39.2, 54, .95), 99, uv=True)
for y in (-59.2, 59.2): bbox("Stal_Ciemna", -33, 33, min(y, y + math.copysign(.25, y)) + (.02 if y > 0 else 0), max(y, y + math.copysign(.25, y)) - (.02 if y < 0 else 0), 0, .95)
bbox("Stal_Ciemna", 39.22, 39.45, -54, 54, 0, .95)
for sy in (-1, 1):
    y = sy * 52.5; K.tube("Bramka", [(-3.72, y, 0), (-3.72, y, 2.5), (3.72, y, 2.5), (3.72, y, 0)], .06, 10)
    b = y + sy * 2.0; B = [(-3.72, b, 0), (-3.72, b, 1.9), (3.72, b, 1.9), (3.72, b, 0)]; K.tube("Porecz", [(-3.72, y, .03), (-3.72, b, .03), (3.72, b, .03), (3.72, y, .03)], .03, 5)
    for q in (((-3.7, b, 0), (3.7, b, 0), (3.7, b, 1.9), (-3.7, b, 1.9)), ((-3.7, b, 1.9), (3.7, b, 1.9), (3.7, y, 2.45), (-3.7, y, 2.45)), ((-3.7, y, 0), (-3.7, b, 0), (-3.7, b, 1.9), (-3.7, y, 2.45)), ((3.7, y, 0), (3.7, b, 0), (3.7, b, 1.9), (3.7, y, 2.45))): K.quad("Siatka_Bramki", *q, 99, uv=True)
    for i in range(12): x = -33 + 6 * i; K.tube("Stal_Zielona", [(x, sy * 58.4, 0), (x, sy * 58.4, 5.2)], .05, 6)                  # piłkochwyty
    K.quad("Pilkochwyt", (-33, sy * 58.4, 0), (33, sy * 58.4, 0), (33, sy * 58.4, 5.1), (-33, sy * 58.4, 5.1), 99, uv=True)
K.phase = "W"
for c, w in ((22.2, 4.5), (-22.2, 4.5), (6.8, 1.6), (-6.8, 1.6)):                       # ławki: łukowe zadaszenia
    A = [(-38.9 - 1.9 + .0, 0.0), (-40.9, 1.5), (-40.4, 2.1), (-39.4, 2.35), (-38.6, 2.25)]; A[0] = (-41.0, 0.0)
    for a, b in zip(A[:-1], A[1:]): q = [(a[0], c - w, a[1]), (a[0], c + w, a[1]), (b[0], c + w, b[1]), (b[0], c - w, b[1])]; K.quad("Lawka", *q); K.quad("Lawka", *q[::-1])
    for y in (c - w, c + w): K.poly("Lawka", [(a, y, z) for a, z in A] + [(-39.6, y, 0)])
    n = int(2 * w / .62)
    for i in range(n): seats.append((-40.2, c - w + .35 + i * .62, .06, math.pi / 2, 1, 9, 0, 1, "", 0, 0))

# ---------------------------------------------------------------- maszty flagowe, latarnie na placu
K.phase = "N"
for i in range(5): x = -9.6 + i * 4.8; K.tube("Stal", [(x, -121, 0), (x, -121, 12)], [.09, .05], 8); K.quad("Flaga_Herb" if i % 2 else "Flaga", (x + .08, -121, 9.2), (x + 1.7, -121, 9.2), (x + 1.7, -121, 11.8), (x + .08, -121, 11.8), .11, uv="unit")      # gęsta siatka: falowanie w shaderze (FALA w src/stadion.ts)
LAMP = [(-30, -112), (0, -112), (30, -112), (62, -104), (-68, -106), (-83.4, -70), (-83.2, -15), (-83.2, 17), (92, -70), (94, -25), (94, 20), (92, 62), (70, 104), (-59.4, 112), (-30, -140), (10, -140), (48, -135)]
for x, y in LAMP:
    K.tube("Stal_Ciemna", [(x, y, 0), (x, y, 8.2)], [.1, .06], 6)
    for k in range(4): a = k * math.pi / 2 + .4; K.tube("Stal_Ciemna", [(x, y, 7.9), (x + .8 * math.cos(a), y + .8 * math.sin(a), 8.1)], .03, 4); K.tube("Lampa", [(x + .8 * math.cos(a), y + .8 * math.sin(a), 8.05), (x + .8 * math.cos(a), y + .8 * math.sin(a), 8.25)], .28, 10)

# ================================================================ zapis
home = [s for s in seats if s[5] != 9]
print("KRZESELKA", len(home), "| zachód z łukami do osi:", sum(1 for s in home if s[0] < 0 and (s[5] in (4, 8))), {ORDER[i] if i < 8 else i: sum(1 for s in seats if s[5] == i) for i in range(10)})
os.makedirs(ROOT + "/build", exist_ok=True); os.makedirs(ROOT + "/public/assets", exist_ok=True)
SEK = miejsca.SEKTORY; a = np.array([s[:4] for s in seats], "<f4"); b = np.array([[s[4], s[5], s[6], s[7]] for s in seats], "u1"); e = np.array([[SEK.index(s[8]) if s[8] else 255, s[9], s[10], 0] for s in seats], "u1")
open(ROOT + "/public/assets/krzeselka.bin", "wb").write(np.array([len(seats)], "<u4").tobytes() + a.tobytes() + b.tobytes() + e.tobytes())
json.dump({"led": LED, "lampy": LAMP, "krzeselka": len(home), "sektory": SEK, "tablice": wnetrza.TABLICE, "siatka": [wnetrza.KOL, wnetrza.WIE], "rzedy": RZEDY, "siatkaRzedow": SIATKA_RZ, "trasy": BW.trasy()}, open(ROOT + "/public/assets/stadion.json", "w"))
ao = occlusion(K) if "--bez-ao" not in sys.argv else {k: np.ones(len(v)) for k, v in K.v.items()}
bpy.ops.wm.read_factory_settings(use_empty=True); tris = 0
for k in sorted(K.v):
    me = bpy.data.meshes.new(k); me.from_pydata(K.v[k], [], K.f[k]); m = k.split("_", 1)[1]; me.materials.append(bpy.data.materials.get(m) or bpy.data.materials.new(m))
    vi = np.empty(len(me.loops), int); me.loops.foreach_get("vertex_index", vi)
    if any(u != (0, 0) for u in K.uv[k]): me.uv_layers.new(name="UV").data.foreach_set("uv", np.array(K.uv[k], "f4")[vi].ravel())
    c = np.ones((len(K.v[k]), 4), "f4"); c[:, :3] = ao[k][:, None]; me.color_attributes.new("Col", "FLOAT_COLOR", "POINT").data.foreach_set("color", c.ravel())
    me.polygons.foreach_set("use_smooth", [m in SMOOTH] * len(me.polygons)); me.update(); bpy.context.scene.collection.objects.link(bpy.data.objects.new(k, me)); tris += sum(len(f) - 2 for f in K.f[k])
print("TROJKATY", tris, "siatek", len(K.v))
bpy.ops.wm.save_as_mainfile(filepath=ROOT + "/build/stadion.blend")
bpy.ops.export_scene.gltf(filepath=ROOT + "/build/stadion.raw.glb", export_yup=True, export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_animations=False)
