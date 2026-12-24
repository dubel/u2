"""Atlas Arena, Sport Arena im. Józefa „Ziuny” Żylińskiego i kasy przy al. Unii. Wymiary i ich pewność: docs/pomiary.md.
Materiały mają własne przedrostki (At_, Ha_, Ks_), żeby siatki stadionu nie traciły dokładności przy kwantyzacji na większym obszarze."""
import math, random
AT = (-193.5, -95.0)                                        # środek Atlas Areny (fosa i osie schodów na ortofotomapie)
R_DACH, R_SCIANA, R_TARAS, R_FOSA = 73.0, 63.5, 74.6, 84.0
Z_TARAS, Z_SPOD, Z_OKAP, Z_SZCZYT, Z_FOSA = 1.7, 11.6, 14.4, 33.3, -3.2
OS = math.radians(28)                                       # kierunek grzbietu dachu
PORTALE = [math.radians(5 + 22.5 * i) for i in range(16) if i not in (1, 9)]       # 1: zjazd do fosy, 9: brak schodów na ortofotomapie
ZJAZD = ((-122.0, -49.0), (-96.0, -39.0), 4.0)              # od fosy do poziomu placu, połowa szerokości
HX0, HX1, HY0, HY1, HZ, HB = -162.7, -92.7, 27.4, 109.0, 19.0, 13.8                # hala: obrys, góra attyki, spód czerwonego pasa
KASY = ((45.5, -141.48), (41.6, -153.79))                   # lico z okienkami, od północy; za nim budynek w głąb parkingu

def dach(x, y):
    """wysokość dachu Atlasa: spłaszczona czasza"""
    r = min(1, math.hypot(x - AT[0], y - AT[1]) / 72.4); return 14.3 + (Z_SZCZYT - 14.3) * (1 - r * r)

def buduj(K):
    K.phase = "W"; atlas(K); hala(K); kasy(K)

def atlas(K):
    cx, cy = AT; p = lambda r, a, z: (cx + r * math.cos(a), cy + r * math.sin(a), z); N = 128; T = 2 * math.pi; kat = [T * i / N for i in range(N + 1)]
    def walec(m, r0, r1, z0, z1, na_zewn=True, bez=lambda a: False):
        for a, b in zip(kat[:-1], kat[1:]):
            if bez((a + b) / 2): continue
            q = [p(r0, a, z0), p(r0, b, z0), p(r1, b, z1), p(r1, a, z1)]; K.quad(m, *(q if na_zewn else [q[1], q[0], q[3], q[2]]), 99)
    def ring(m, r0, r1, z, gora=True):
        for a, b in zip(kat[:-1], kat[1:]): q = [p(r0, a, z), p(r1, a, z), p(r1, b, z), p(r0, b, z)]; K.quad(m, *(q if gora else q[::-1]), 99)
    # dach: siatka pierścieni, wzór blachy i załamania liczy shader
    rr = [0, 6, 12, 18, 25, 32, 39, 46, 53, 60, 66.5, 72.4]
    for r0, r1 in zip(rr[:-1], rr[1:]):
        for a, b in zip(kat[:-1], kat[1:]):
            q = [p(r, w, dach(cx + r, cy)) for r, w in ((r0, a), (r1, a), (r1, b), (r0, b))]; K.poly("At_Dach", q if r0 else q[1:3] + [q[0]])
    walec("At_Obrobka", 72.4, 72.4, 14.0, 14.3); ring("At_Obrobka", 72.4, R_DACH - .25, 14.0); walec("At_Obrobka", R_DACH - .25, R_DACH - .25, 14.0, Z_OKAP + .12, False); ring("At_Obrobka", R_DACH - .25, R_DACH + .06, Z_OKAP + .12); walec("At_Obrobka", R_DACH + .06, R_DACH + .06, Z_OKAP - .05, Z_OKAP + .12)
    walec("At_Okap", R_DACH - .5, R_DACH, Z_SPOD, Z_OKAP); ring("At_Podsufitka", R_SCIANA, R_DACH - .5, Z_SPOD, False)
    # klapy dymowe i świetliki: kratownica co 10 m w osiach dachu, bez skrajów (układ jak na zdjęciu lotniczym)
    ux, uy = math.cos(OS), math.sin(OS)
    for i in range(-4, 5):
        for j in range(-3, 4):
            u, v = i * 9.4 + (4.7 if j % 2 else 0), j * 9.2
            if math.hypot(u, v) > 40 or abs(u) < 3 and abs(v) < 3: continue
            x, y = cx + u * ux - v * uy, cy + u * uy + v * ux; z = dach(x, y); K.obox("At_Swietlik", (x, y), (ux, uy), 1.25, .85, z - .3, z + .55)
    # przeszklony parter i żaluzje nad nim
    walec("At_Szklo", R_SCIANA, R_SCIANA, Z_TARAS, 4.75); walec("At_Zaluzja", R_SCIANA + .25, R_SCIANA + .25, 4.75, Z_SPOD); ring("At_Podsufitka", R_SCIANA, R_SCIANA + .25, 4.75, False)
    # taras i fosa z drogą techniczną
    ring("At_Kostka", R_SCIANA, R_TARAS, Z_TARAS); walec("At_Beton", R_TARAS, R_TARAS, Z_TARAS - .75, Z_TARAS + .02); ring("At_Beton", 66, R_TARAS, Z_TARAS - .75, False); walec("At_Ciemny", 66, 66, Z_FOSA, Z_TARAS - .75); ring("At_Dno", 66, R_FOSA, Z_FOSA)
    (zx, zy), (kx, ky), szer = ZJAZD; L = math.dist(*ZJAZD[:2]); zu = ((kx - zx) / L, (ky - zy) / L); zn = (-zu[1], zu[0]); w_zj = lambda a: math.hypot(*(lambda q: (max(0, abs((q[0] - zx) * zn[0] + (q[1] - zy) * zn[1]) - szer), min(0, (q[0] - zx) * zu[0] + (q[1] - zy) * zu[1] + 14)))(p(R_FOSA, a, 0)[:2])) < .01
    walec("At_Beton", R_FOSA, R_FOSA, Z_FOSA, .06, False, w_zj); ring("At_Beton", R_FOSA, R_FOSA + .3, .06)
    zj = lambda t, s, z: (zx + zu[0] * t + zn[0] * s, zy + zu[1] * t + zn[1] * s, z); t0 = -5.0
    K.quad("At_Dno", zj(t0, -szer, Z_FOSA), zj(L, -szer, 0), zj(L, szer, 0), zj(t0, szer, Z_FOSA), 6)
    for s in (-1, 1): q = [zj(0, s * szer, Z_FOSA), zj(L, s * szer, 0), zj(L, s * szer, .06), zj(0, s * szer, .06)]; K.quad("At_Beton", *(q if s < 0 else [q[1], q[0], q[3], q[2]]), 6)
    # podpory w kształcie litery V między osiami schodów: noga nachylona pod okap i pionowa przy ścianie
    def noga(a, r0, r1, z0, z1, gr0, gr1, h0, h1):
        """r0, r1: promień środka u dołu i u góry; gr: grubość wzdłuż promienia; h: połowa szerokości"""
        e, f = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a)); P = lambda r, s, z: (cx + e[0] * r + f[0] * s, cy + e[1] * r + f[1] * s, z)
        d = [P(r0 + u * gr0 / 2, s * h0, z0) for u, s in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; g = [P(r1 + u * gr1 / 2, s * h1, z1) for u, s in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        for i in range(4): j = (i + 1) % 4; K.quad("At_Beton", d[i], d[j], g[j], g[i], 3)
    for i in range(16):
        a = math.radians(5 + 11.25 + 22.5 * i); noga(a, 68.3, 71.0, Z_TARAS, Z_SPOD, 1.5, 2.3, 1.0, .75); noga(a, 66.6, 66.3, Z_TARAS, Z_SPOD, 1.1, 1.2, .8, .75); noga(a, 72.5, 72.5, Z_FOSA, Z_TARAS - .75, 1.2, 1.2, .7, .7)
    # balustrady: ocynkowane ramy z pięcioma prętami; w przerwach schody
    def balustrada(r, z, bez, wsp=0.0):
        n = 210
        for i in range(n):
            a, b = T * i / n, T * (i + .93) / n
            if bez((a + b) / 2): continue
            K.tube("At_Stal", [p(r, a, z - wsp), p(r, a, z + 1.1), p(r, (a + b) / 2, z + 1.13), p(r, b, z + 1.1), p(r, b, z - wsp)], .032, 4)
            for k in range(1, 5): K.tube("At_Stal", [p(r, a, z + k * .22), p(r, b, z + k * .22)], .017, 3)
    kat_d = lambda a, b: abs((a - b + math.pi) % T - math.pi)
    schody = lambda r: lambda a: any(kat_d(a, q) * r < 3.35 for q in PORTALE)
    balustrada(R_TARAS - .1, Z_TARAS, schody(R_TARAS), .4); balustrada(R_FOSA + .15, .06, lambda a: schody(R_FOSA)(a) or w_zj(a))
    walec("Kolizja_Hale", R_TARAS, R_TARAS, Z_TARAS, Z_TARAS + 1.1, True, schody(R_TARAS)); walec("Kolizja_Hale", R_FOSA + .2, R_FOSA + .2, 0, 1.2, True, schody(R_FOSA)); walec("Kolizja_Hale", R_TARAS, R_TARAS, Z_TARAS, Z_TARAS + 1.1, False, schody(R_TARAS))
    # portale: pomost nad fosą, schody, dwa słupy z belką i zastrzałami
    for a in PORTALE:
        e, f = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a)); P = lambda r, s, z: (cx + e[0] * r + f[0] * s, cy + e[1] * r + f[1] * s, z)
        def klocek(m, r0, r1, s0, s1, z0, z1, **k): K.prism(m, [P(r, s, 0)[:2] for r, s in ((r0, s0), (r1, s0), (r1, s1), (r0, s1))], z0, z1, **k)
        klocek("At_Beton", R_TARAS - .1, 80.6, -3.3, 3.3, Z_TARAS - .55, Z_TARAS, bottom=True); n = 11
        for i in range(n - 1): klocek("At_Beton", 80.6 + i * .34, 80.94 + i * .34, -3.0, 3.0, Z_TARAS - (i + 1) * Z_TARAS / n - .45, Z_TARAS - (i + 1) * Z_TARAS / n, bottom=True)
        klocek("At_Beton", 83.9, 85.2, -3.3, 3.3, -.2, .03)
        for s in (-1, 1):
            klocek("At_Beton", 79.4, 80.6, s * 3.3 - .42, s * 3.3 + .42, Z_FOSA, 6.1)
            K.tube("At_Biala", [P(80.6, s * 3.3, 4.9), P(85.6, s * 3.55, .1)], .085, 6); K.tube("At_Biala", [P(79.4, s * 3.3, 4.9), P(75.2, s * 3.55, Z_TARAS)], .085, 6)
            K.tube("At_Slup", [P(69.5, s * 3.7, Z_TARAS), P(69.5, s * 3.7, Z_SPOD)], .2, 10)
            for d in (0, .5, .9):                  # poręcze biegu i pomostu
                K.tube("At_Stal", [P(R_TARAS, s * 3.05, Z_TARAS + 1.1 - d), P(80.6, s * 3.05, Z_TARAS + 1.1 - d), P(84.2, s * 3.05, 1.1 - d), P(85.2, s * 3.05, 1.1 - d)], .03, 4)
            for r, z in ((76.5, Z_TARAS), (78.6, Z_TARAS), (80.6, Z_TARAS), (82.4, .85), (84.2, 0), (85.2, 0)): K.tube("At_Stal", [P(r, s * 3.05, z), P(r, s * 3.05, z + 1.1)], .03, 4)
        for d in (0, .5): K.tube("At_Stal", [P(80.7, 0, Z_TARAS + 1.05 - d), P(84.2, 0, 1.05 - d)], .03, 4)
        for r, z in ((80.7, Z_TARAS), (82.4, .85), (84.2, 0)): K.tube("At_Stal", [P(r, 0, z), P(r, 0, z + 1.05)], .03, 4)
        klocek("At_Nieb", 79.5, 80.5, -3.75, 3.75, 6.1, 7.45, bottom=True)
        for z in (6.08, 7.43): klocek("At_Biala", 79.42, 80.58, -3.8, 3.8, z, z + .07, bottom=True)
        for r, k in ((80.54, 1), (79.46, -1)): K.quad("At_Szyld", P(r, -k * 3.7, 6.17), P(r, k * 3.7, 6.17), P(r, k * 3.7, 7.41), P(r, -k * 3.7, 7.41), 99, uv="unit")
    # numery wejść nad drzwiami
    for i in range(26):
        a = math.radians(185) - i * T / 26; n = (13 + i) % 26; e, f = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a)); q = lambda s, z: (cx + e[0] * (R_SCIANA + .42) + f[0] * s, cy + e[1] * (R_SCIANA + .42) + f[1] * s, z)
        K.poly("At_Numery", [q(-.42, 4.95), q(.42, 4.95), q(.42, 5.95), q(-.42, 5.95)], [(n / 26, 0), ((n + 1) / 26, 0), ((n + 1) / 26, 1), (n / 26, 1)])

def hala(K):
    x0, x1, y0, y1, Z, B = HX0, HX1, HY0, HY1, HZ, HB; o = 1.0; C = "Ha_Czerwien"; xp = -146.9; yp = y1 - 7       # xp: filar południowy, yp: filar północno-wschodni
    # ściany pochylone na zewnątrz: u góry obrys większy o `o`
    f = lambda z: o * max(0, z) / Z; sc = lambda a, b, na, nb, z0, z1, m=C: K.quad(m, (a[0] + na[0] * f(z0), a[1] + na[1] * f(z0), z0), (b[0] + nb[0] * f(z0), b[1] + nb[1] * f(z0), z0), (b[0] + nb[0] * f(z1), b[1] + nb[1] * f(z1), z1), (a[0] + na[0] * f(z1), a[1] + na[1] * f(z1), z1), 7)
    SW, SE, NE, NW = (x0, y0), (x1, y0), (x1, y1), (x0, y1); nS, nE, nN, nW = (0, -1), (1, 0), (0, 1), (-1, 0); nSW, nSE, nNE, nNW = (-1, -1), (1, -1), (1, 1), (-1, 1)
    sc(SW, (xp, y0), nSW, nS, 0, Z); sc((xp, y0), SE, nS, nSE, B, Z); sc(SE, (x1, yp), nSE, nE, B, Z); sc((x1, yp), NE, nE, nNE, 0, Z)
    sc(NW, (x0, 74), nNW, nW, 0, Z); sc((x0, 44), SW, nW, nSW, 0, Z)                       # zachód: pas okien między y 44 i 74
    for a, b in ((0, 5.2), (7.4, Z)): sc((x0, 74), (x0, 44), nW, nW, a, b)
    sc((x0 + .35, 74), (x0 + .35, 44), nW, nW, 5.2, 7.4, "Ha_Okna")
    # północ: dwa skrzydła i cofnięta część środkowa (obrys OSM)
    xa, xb, yc = -150.9, -104.5, 106.4; sc(NE, (xb, y1 - 1.6), nNE, nN, 0, Z); sc((xb, y1 - 1.6), (xb, yc), (0, 0), (0, 0), 0, Z); sc((xb, yc), (xa, yc), (0, 0), (0, 0), 0, Z); sc((xa, yc), (xa, y1 - 1.6), (0, 0), (0, 0), 0, Z); sc((xa, y1 - 1.6), NW, nN, nNW, 0, Z)
    # szkło cofnięte pod czerwony pas, narożnik południowo-wschodni szklany
    gy, gx = y0 + 3.0, x1 - 2.6; K.quad("Ha_Szklo", (xp + 1.6, gy, 0), (gx, gy, 0), (gx, gy, B), (xp + 1.6, gy, B), 99); K.quad("Ha_Szklo", (gx, gy, 0), (gx, yp, 0), (gx, yp, B), (gx, gy, B), 99)
    K.quad(C, (xp, y0, 0), (xp + 1.6, gy, 0), (xp + .4, gy, B), (xp - .1, y0 - .7, B), 99); K.quad(C, (gx, yp, 0), (x1, yp, 0), (x1 + .7, yp, B), (gx, yp, B), 99)
    s = f(B); K.quad("Ha_Spod", (xp - .1, gy, B), (gx, gy, B), (x1 + s, y0 - s, B), (xp - .1, y0 - s, B), 99); K.quad("Ha_Spod", (gx, gy, B), (gx, yp, B), (x1 + s, yp, B), (x1 + s, y0 - s, B), 99)
    for x in range(8): X = xp + 3.2 + x * 7.0; K.box("Ha_Profil", X, X + .12, gy - .16, gy, 0, B, top=False)
    for y in range(10): Y = gy + 2.3 + y * 7.0; K.box("Ha_Profil", gx, gx + .16, Y, Y + .12, 0, B, top=False) if Y < yp else None
    for X in (-131, -124, -112, -101): K.box("Ha_Dach", X, X + 3.6, gy - 1.3, gy, 2.75, 2.9, bottom=True); K.box("Ha_Drzwi", X + .1, X + 3.5, gy - .06, gy, 0, 2.7)
    # dach: attyka, niecka z urządzeniami, wyższa część nad halą
    q = [(x0 - o, y0 - o), (x1 + o, y0 - o), (x1 + o, y1 + .6), (x0 - o, y1 + .6)]; w = [(x0 + .1, y0 + .1), (x1 - .1, y0 + .1), (x1 - .1, y1 - 3), (x0 + .1, y1 - 3)]
    for i in range(4): j = (i + 1) % 4; K.quad("Ha_Obrobka", (*q[i], Z), (*q[j], Z), (*w[j], Z), (*w[i], Z), 99); K.quad(C, (*w[j], 17.0), (*w[i], 17.0), (*w[i], Z), (*w[j], Z), 9)
    K.quad("Ha_Niecka", *[(*c, 17.0) for c in w], 9)
    ax, bx, ay, by, ZG = -155.0, -100.0, 39.0, 99.5, 21.8; K.box(C, ax, bx, ay, by, 17.0, ZG, top=False); K.box("Ha_Obrobka", ax, bx, ay, by, ZG - .02, ZG); K.quad("Ha_Dach", (ax + .5, ay + .5, ZG + .02), (bx - .5, ay + .5, ZG + .02), (bx - .5, by - .5, ZG + .02), (ax + .5, by - .5, ZG + .02), 12)
    for i in range(9):                                       # kratownice nad południowym pasem
        X = ax + 1.5 + i * 6.5; K.tube("Ha_Stal", [(X, y0 + .4, 18.6), (X, 33, 19.6), (X, ay, 18.7)], .09, 5); K.tube("Ha_Stal", [(X, 33, 19.6), (X, 33, 17)], .07, 4); K.tube("Ha_Stal", [(X, y0 + .4, 18.6), (X + 3.2, 33, 17.1), (X + 6.5, y0 + .4, 18.6)], .06, 4)
    rnd = random.Random(11)
    for X0, X1 in ((x0 + 1.2, ax - 1.2), (bx + 1.2, x1 - 1.2)):  # centrale i kanały wzdłuż boków
        y = ay
        while y < by - 6: l = rnd.uniform(2.2, 5.5); K.box("Ha_Centrala", X0 + rnd.uniform(0, .8), X1 - rnd.uniform(.2, 2), y, y + l, 17.2, 17.2 + rnd.uniform(1.0, 2.0)); y += l + rnd.uniform(.8, 3)
        for i in range(14): K.tube("Ha_Stal", [(X0 - .8, ay + i * 4.4, 18.7), (X1 + .8, ay + i * 4.4, 18.9)], .06, 4)
    for i in range(9):                                       # tuje przy placu od strony Atlas Areny
        X, Y = -148 + i * 3.9, -9.5 - i * 1.25; K.prism("Ha_Tuja", [(X + .95 * math.cos(t * math.pi / 4), Y + .95 * math.sin(t * math.pi / 4)) for t in range(8)], 0, 2.3 + .5 * math.sin(i * 2.1), top=False)
        zt = 2.3 + .5 * math.sin(i * 2.1); r = [(X + .95 * math.cos(t * math.pi / 4), Y + .95 * math.sin(t * math.pi / 4), zt) for t in range(8)]
        for t in range(8): K.poly("Ha_Tuja", [r[t], r[(t + 1) % 8], (X, Y, zt + 1.7)])

def kasy(K):
    (ax, ay), (bx, by) = KASY; L = math.dist(*KASY); u = ((bx - ax) / L, (by - ay) / L); n = (-u[1], u[0]); H = 3.35               # u: wzdłuż lica na południe, n: na zewnątrz, do ulicy
    P = lambda s, d, z: (ax + u[0] * s + n[0] * d, ay + u[1] * s + n[1] * d, z)
    def klocek(m, s0, s1, d0, d1, z0, z1, **k): K.prism(m, [P(s, d, 0)[:2] for s, d in ((s0, d0), (s1, d0), (s1, d1), (s0, d1))], z0, z1, **k)
    lico = lambda m, s0, s1, d, z0, z1, **k: K.quad(m, P(s1, d, z0), P(s0, d, z0), P(s0, d, z1), P(s1, d, z1), 99, **k)            # patrzący od ulicy ma południe po lewej
    # bryła: część przy ulicy i szersza część południowa od strony parkingu (obrys OSM)
    okna = [(L - .92 - i * 1.3 - .96, L - .92 - i * 1.3) for i in range(9)]; z0, z1 = 1.0, 2.24
    lico("Ks_Panel", 0, L, 0, .12, z0); lico("Ks_Panel", 0, L, 0, z1, H); br = [0] + [q for w in okna[::-1] for q in w] + [L]
    for a, b in zip(br[::2], br[1::2]): lico("Ks_Panel", a, b, 0, z0, z1)
    lico("Ks_Cokol", 0, L, -.06, 0, .12)
    for i, (a, b) in enumerate(okna):                        # okienka: wnęka, rama, dzielona szyba, szyld u góry, parapet
        for s, k in ((a, 1), (b, -1)): q = [P(s, -.14, z0), P(s, 0, z0), P(s, 0, z1), P(s, -.14, z1)]; K.quad("Ks_Rama", *(q if k > 0 else q[::-1]), 99)
        klocek("Ks_Rama", a, b, -.14, .05, z0 - .04, z0 + .01, bottom=True)
        klocek("Ks_Rama", a, b, -.14, 0, z1 - .01, z1 + .01, bottom=True); lico("Ks_Okno", a, b, -.14, z0, z1)
        for s in (a + .03, b - .03): klocek("Ks_Rama", s - .03, s + .03, -.14, -.09, z0, z1)
        klocek("Ks_Rama", a, b, -.14, -.09, z0 + .4, z0 + .46, bottom=True); klocek("Ks_Rama", (a + b) / 2 - .025, (a + b) / 2 + .025, -.14, -.09, z0, z0 + .42); klocek("Ks_Rama", a, b, -.14, -.09, z1 - .06, z1, bottom=True)
        K.poly("Ks_Szyld", [P(b - .06, -.085, z1 - .34), P(a + .06, -.085, z1 - .34), P(a + .06, -.085, z1 - .06), P(b - .06, -.085, z1 - .06)], [(0, 1 - (i + 1) / 9), (1, 1 - (i + 1) / 9), (1, 1 - i / 9), (0, 1 - i / 9)])
    G0, G1, sp = -3.37, -4.55, 5.0                           # głębokość części północnej i południowej
    def bok(a, b, m="Ks_Panel", z0=.12, z1=H): K.quad(m, (*a, z0), (*b, z0), (*b, z1), (*a, z1), 99)
    pk = [P(0, 0, 0)[:2], P(0, G0, 0)[:2], P(sp, G0, 0)[:2], P(sp, G1, 0)[:2], P(L, G1, 0)[:2], P(L, 0, 0)[:2]]
    for a, b in zip(pk[:-1], pk[1:]): bok(a, b); bok(a, b, "Ks_Cokol", 0, .12)
    # od parkingu: dwa okna obsługi i drzwi
    tyl = lambda m, s0, s1, d, z0, z1: K.quad(m, P(s0, d, z0), P(s1, d, z0), P(s1, d, z1), P(s0, d, z1), 99)
    for s in (L - 3.4, L - 2.0): tyl("Ks_Rama", s, s + 1.25, G1 - .03, .95, 2.2); tyl("Ks_Okno", s + .07, s + 1.18, G1 - .05, 1.45, 2.13); tyl("Ks_Okno", s + .07, s + .58, G1 - .05, 1.02, 1.38); tyl("Ks_Okno", s + .67, s + 1.18, G1 - .05, 1.02, 1.38)
    tyl("Ks_Rama", 1.6, 2.7, G0 - .03, .1, 2.2); tyl("Ks_Drzwi", 1.68, 2.62, G0 - .05, .12, 2.12)
    # czerwony okap wokół płaskiego dachu, dwie nasady wentylacyjne
    o = .75; klocek("Ks_Czerwien", -o, L + o, G1 - .35, o, H, H + .62, bottom=False); K.poly("Ks_Spod", [P(-o, G1 - .35, H), P(-o, o, H), P(L + o, o, H), P(L + o, G1 - .35, H)])
    klocek("Ks_Dach", -o + .12, L + o - .12, G1 - .23, o - .12, H + .6, H + .635)
    for s in (4.2, 8.9):
        c = P(s, -2.1, 0); K.tube("Ks_Ocynk", [(c[0], c[1], H + .6), (c[0], c[1], H + .85), (c[0], c[1], H + .9), (c[0], c[1], H + 1.02), (c[0], c[1], H + 1.16), (c[0], c[1], H + 1.24)], [.13, .13, .2, .25, .2, .04], 14)
    # tabliczki przy narożnikach, kosz, kontener depozytu, budka przy szlabanie, stojaki rowerowe
    lico("Ks_Kartka", .22, .52, .012, 1.55, 1.9); lico("Ks_Kartka", L - .52, L - .22, .012, 1.35, 1.75)
    k = P(L - 1.2, G1 - .9, 0); K.obox("Ks_Beton", k[:2], u, .24, .24, 0, .95)
    dx, dy = 31.6, -146.4; w = (math.cos(math.radians(-14)), math.sin(math.radians(-14))); K.obox("Ks_Kontener", (dx, dy), w, 2.95, 1.2, .1, 2.65); K.obox("Ks_Ocynk", (dx, dy), w, 3.0, 1.25, 2.6, 2.75)
    for sx in (-1, 1):
        for sy in (-1, 1): c = (dx + w[0] * 2.95 * sx - w[1] * 1.2 * sy, dy + w[1] * 2.95 * sx + w[0] * 1.2 * sy); K.obox("Ks_Ocynk", c, w, .09, .09, 0, 2.65)
    gx, gy = 48.6, -168.0; K.obox("Ks_Biala", (gx, gy), u, 1.0, 1.0, .08, 2.35); K.obox("Ks_Okno", (gx, gy), u, 1.02, .62, 1.05, 1.95, top=False); K.obox("Ks_Okno", (gx, gy), u, .62, 1.02, 1.05, 1.95, top=False); K.obox("Ks_Granat", (gx, gy), u, 1.08, 1.08, 2.35, 2.5, bottom=True)
    for i in range(11): c = P(-2.2 + i * 1.45, 8.2, 0); K.tube("Ks_Ocynk", [(c[0], c[1], 0), (c[0], c[1], .72), (c[0] + n[0] * .12, c[1] + n[1] * .12, .84), (c[0] + n[0] * .62, c[1] + n[1] * .62, .84), (c[0] + n[0] * .74, c[1] + n[1] * .74, .72), (c[0] + n[0] * .74, c[1] + n[1] * .74, 0)], .028, 6)
    # ogrodzenie z pionowych prętów: na północ do bramy stadionu, na południe do wjazdu
    a = P(-.05, -.3, 0); b = P(L + .05, -.3, 0)
    for l in ([a[:2], (45.9, -136), (45.8, -100)], [b[:2], (54.4, -160.6), (51.2, -170.6)]):
        for p, q in zip(l[:-1], l[1:]):
            D = math.dist(p, q); m = max(1, round(D / 2.6)); K.quad("Ks_Plot", (*p, .06), (*q, .06), (*q, 2.15), (*p, 2.15), 99, uv=True)
            for i in range(m + 1): c = (p[0] + (q[0] - p[0]) * i / m, p[1] + (q[1] - p[1]) * i / m); K.obox("Ks_Ocynk", c, ((q[0] - p[0]) / D, (q[1] - p[1]) / D), .045, .045, 0, 2.2)
            for z in (.12, 2.08): K.tube("Ks_Ocynk", [(*p, z), (*q, z)], .028, 4)
