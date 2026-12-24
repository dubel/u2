"""Ogrodzenie terenu stadionu i Atlas Areny: szare przęsła z pionowych prętów, bramy wjazdowe 3 i 4 oraz dwie stare bramy z przeplatanką.
Przebieg: OpenStreetMap (866245793, 486617349, 1082517903) poprawiony na ortofotomapie. Stare bramy: położenie i układ ze Street View 07.2026 (tylko oglądane),
kształt przeplatanki i liter odrysowany ze zdjęcia bramy starego stadionu. Wymiary i pewność: docs/pomiary.md. Układ sceny (x wschód, y północ)."""
import math
import hale
H, SLUP = 2.15, 2.5                                                                # wysokość przęsła, rozstaw słupków
_a, _b = hale.KASY; _L = math.dist(_a, _b); _u = ((_b[0] - _a[0]) / _L, (_b[1] - _a[1]) / _L)
KASY_N, KASY_S = [(p[0] + _u[1] * .3 + _u[0] * s, p[1] - _u[0] * .3 + _u[1] * s) for p, s in ((_a, -.05), (_b, .05))]    # narożniki kas, lekko za licem
ROG = (54.6, -160.5); NAR_KAS = (40.8, -156.3)
WNEKA = ((30.2, -234.4), (32.75, -225.1))                                          # cofnięty odcinek ze starą bramą przy przejściu dla pieszych
# odcinki ciągłe; przerwy między nimi to bramy
PLAC_KAS = [KASY_N, (45.9, -140.4), (46.3, -138.9), (47.2, -133.4)]
PLAC_KAS2 = [(46.95, -117.8), (46.9, -111.8), (47.1, -106.9), (47.4, -102.6)]
UNII_1 = [ROG, (51.8, -169.7)]
UNII_2 = [(48.5, -180), (33.9, -225.4), WNEKA[1]]
UNII_3 = [WNEKA[0], (31.1, -234.7), (22.2, -262.3)]
POLUDNIE = [(19.9, -269.6), (17.9, -275.7), (13.6, -278.4), (5.1, -283.5), (1.6, -294.4), (-3.2, -309.7), (-10.3, -311.5), (-19.6, -313.2), (-26.2, -314.1), (-34, -314.4), (-42.8, -314), (-51.6, -312.9), (-60.8, -310.7), (-75.8, -305.9), (-148.4, -282.7)]
ATLAS = [(-153.3, -281.1), (-178.4, -273.2), (-247.4, -175.6), (-260.3, -165.4)]
ATLAS_2 = [(-259, -159.4), (-265.6, -152.8), (-282.2, -148.5), (-301.5, -134.1), (-309.3, -127.3), (-311.7, -121.9), (-311.3, -118), (-305.6, -106.7), (-289, -67.6)]
ZACHOD = [(-287.4, -61.5), (-293.2, -59.7), (-287.6, -46.6)]
LAS = [(-295.9, -42.5), (-305.1, -38), (-286.8, 21.1), (-276.7, 53.5), (-229.8, 154.8), (-140.3, 168.2)]
LINIE = [PLAC_KAS, PLAC_KAS2, UNII_1, UNII_2, WNEKA, UNII_3, [ROG, NAR_KAS], POLUDNIE, ATLAS, ATLAS_2, ZACHOD, LAS]      # także zakaz sadzenia drzew
os_ = lambda a, b: (lambda L: ((b[0] - a[0]) / L, (b[1] - a[1]) / L, L))(math.dist(a, b))

# przeplatanka z drutu: jednostki ze zdjęcia, środek (445, 460), promień obręczy 385
ZNAK = [[(540, 130), (290, 132), (235, 160), (210, 205), (225, 260), (300, 350), (430, 490), (545, 585), (575, 650), (560, 710), (510, 745), (190, 740)],
        [(305, 255), (285, 800), (600, 815)], [(185, 455), (400, 650)], [(545, 90), (510, 630)],
        [(530, 460), (640, 460), (700, 420), (735, 330), (760, 235)], [(640, 460), (700, 500), (728, 580), (725, 690)]]
# litery z drutu w kratce 1 x 1
LITERY = {"S": [[(.95, .85), (.7, 1), (.3, 1), (.05, .8), (.15, .6), (.85, .4), (.95, .2), (.7, 0), (.3, 0), (.05, .15)]], "T": [[(0, 1), (1, 1)], [(.5, 1), (.5, 0)]], "A": [[(0, 0), (.15, 1), (.85, 1), (1, 0)], [(.07, .5), (.93, .5)]],
          "D": [[(0, 0), (0, 1), (.6, 1), (.95, .75), (.95, .25), (.6, 0), (0, 0)]], "I": [[(.5, 0), (.5, 1)]], "O": [[(.3, 0), (.05, .2), (.05, .8), (.3, 1), (.7, 1), (.95, .8), (.95, .2), (.7, 0), (.3, 0)]], "N": [[(0, 0), (0, 1), (1, 0), (1, 1)]],
          "L": [[(0, 1), (0, 0), (.9, 0)]], "U": [[(0, 1), (0, .2), (.25, 0), (.75, 0), (1, .2), (1, 1)]], "2": [[(.05, .8), (.3, 1), (.7, 1), (.95, .8), (.9, .6), (0, 0), (1, 0)]], ".": [[(.4, 0), (.6, 0)]]}

def buduj(K):
    K.phase = "W"
    def slup(p, u, h=H + .1, r=.04): K.obox("Pl_Slup", p, u, r, r, 0, h)
    def prety(p, q, z0=.05, z1=H): K.quad("Pl_Prety", (*p, z0), (*q, z0), (*q, z1), (*p, z1), 999, uv=True)      # kreski i poprzeczki w shaderze; u, v w metrach
    def przesla(pts, koniec=True):
        for i, (p, q) in enumerate(zip(pts[:-1], pts[1:])):
            ux, uy, L = os_(p, q); m = max(1, round(L / SLUP)); prety(p, q)
            for j in range(m + (koniec and i == len(pts) - 2)): slup((p[0] + ux * L * j / m, p[1] + uy * L * j / m), (ux, uy))
    def skrzydlo(p, q):                                     # rama z profilu, pręty w środku
        ux, uy, L = os_(p, q); prety(p, q, .1, H - .05); c = lambda s: (p[0] + ux * s, p[1] + uy * s)
        for s in (.03, L - .03): K.obox("Pl_Slup", c(s), (ux, uy), .03, .025, .08, H)
        for z in (.08, H - .06): K.obox("Pl_Slup", c(L / 2), (ux, uy), L / 2 - .06, .025, z, z + .06, bottom=True)
    def brama(p, q, otwarta=0):                             # dwa skrzydła; otwarta: wychylenie w radianach na lewo od kierunku p -> q
        ux, uy, L = os_(p, q); slup(p, (ux, uy), H + .15, .07); slup(q, (ux, uy), H + .15, .07); w = L / 2 - .12
        for o, s in ((p, 1), (q, -1)):
            a = math.atan2(uy * s, ux * s) + otwarta * s; o = (o[0] + ux * s * .1, o[1] + uy * s * .1); skrzydlo(o, (o[0] + w * math.cos(a), o[1] + w * math.sin(a)))
    def stara(o, u):
        """dawna brama „STADION AL. UNII 2”: o lewy dolny róg dla patrzącego z ulicy, u w prawo; dwa skrzydła po 3 m"""
        n = (u[1], -u[0]); W = 3.0; P = lambda s, z, d=0.0: (o[0] + u[0] * s + n[0] * d, o[1] + u[1] * s + n[1] * d, z); M = "Pl_Brama"; pas = (1.676, 1.98)
        for s in (0, W + .15, 2 * W + .3): slup(P(s, 0)[:2], u, 2.28, .055)
        for lewe in (True, False):
            b = .075 if lewe else W + .225; S = (lambda x: b + x) if lewe else (lambda x: b + W - x); lit = (1.88, W - .06)          # x od zewnętrznej krawędzi skrzydła, lustrzanie
            kl = lambda x, z0, z1, r=.013, d=0.0: K.obox(M, P(S(x), 0, d)[:2], u, r, r, z0, z1)
            for x in (.025, W - .025): kl(x, .06, 2.2, .025)
            for z in (.06, 2.15): K.obox(M, P(S(W / 2), 0)[:2], u, W / 2 - .05, .025, z, z + .05, bottom=True)
            for z in pas: K.obox(M, P(S(sum(lit) / 2), 0)[:2], u, (lit[1] - lit[0]) / 2, .012, z - .008, z + .008, bottom=True)
            for i in range(1, 18):
                x = W * i / 18
                if lit[0] < x < lit[1]: kl(x, .11, pas[0]); kl(x, pas[1], 2.15)
                else: kl(x, .11, 2.15)
            kl(lit[0], *pas, .008)
            # ukośny pas z blachy, przerwany kołem z przeplatanką
            cx, cz, R, hw, a = 1.487, 1.046, .354, .189, (.791, -.612); m = 8
            for sg in (-1, 1):
                kraw = []
                for j in range(m + 1):
                    w = -hw + 2 * hw * j / m; bx, bz = .612 * w, .791 * w; t0 = math.sqrt(R * R - w * w); t1 = min((1.09 - sg * bx) / a[0], (.85 + sg * bz) / -a[1]) if sg > 0 else min((1.09 + bx) / a[0], (.85 - bz) / -a[1])
                    kraw.append([(cx + bx + sg * a[0] * t, cz + bz + sg * a[1] * t) for t in (t0, t1)])
                for (p0, p1), (q0, q1) in zip(kraw[:-1], kraw[1:]):
                    for d in (.022, .034):
                        r = [P(S(x), z, d) for x, z in (p0, p1, q1, q0)]; K.poly(M, r if ((sg > 0) == lewe) == (d > .03) else r[::-1])
            c = (S(cx), cz); K.tube(M, [P(c[0] + .325 * math.cos(t * math.pi / 14), c[1] + .325 * math.sin(t * math.pi / 14), .03) for t in range(29)], .011, 5)
            for l in ZNAK: K.tube(M, [P(c[0] + (x - 445) / 385 * .325, c[1] - (y - 460) / 385 * .325, .03) for x, y in l], .010, 5)
            for sg in (-1, 1): K.tube(M, [P(S(cx + sg * 1.09), cz - sg * .85, .028), P(S(cx + sg * 1.43), cz - sg * .99, .028)], .01, 4)
            napis, x = ("STADION", b + lit[0] + .03) if lewe else ("AL. UNII 2", b + .08); k = 1.02 / len(napis)
            for zn in napis:
                for l in LITERY.get(zn, []): K.tube(M, [P(x + q[0] * k * .72, pas[0] + .02 + q[1] * .264, .012) for q in l], .007, 4)
                x += k
        K.quad("Kolizja_Pl", P(0, 0), P(2 * W + .3, 0), P(2 * W + .3, 2.2), P(0, 2.2), 999)
    def szyld(p, u, w, h, z, pole):                         # u: w prawo dla patrzącego; pola atlasu: szyldyBram() w src/napisy.ts
        n = (u[1], -u[0]); f = lambda s, zz: (p[0] + u[0] * s + n[0] * .06, p[1] + u[1] * s + n[1] * .06, zz); a, b, c, d = pole; K.poly("Pl_Szyld", [f(0, z), f(w, z), f(w, z + h), f(0, z + h)], [(a, b), (c, b), (c, d), (a, d)])
        g = (p[0] + u[0] * w / 2 + n[0] * .03, p[1] + u[1] * w / 2 + n[1] * .03); K.obox("Pl_Slup", g, u, w / 2, .025, z, z + h, bottom=True)
    for l in (PLAC_KAS, PLAC_KAS2, UNII_1, UNII_2, UNII_3, POLUDNIE, ATLAS, ATLAS_2, ZACHOD, LAS): przesla(l)
    # przy kasach: węższe skrzydło, przęsła i pierwsza stara brama tuż przy narożniku
    skrzydlo(KASY_S, NAR_KAS); ux, uy, L = os_(ROG, NAR_KAS); przesla([(ROG[0] + ux * 6.45, ROG[1] + uy * 6.45), NAR_KAS]); stara((ROG[0] + ux * .1, ROG[1] + uy * .1), (ux, uy))
    # druga stara brama we wnęce
    ux, uy, L = os_(*WNEKA); f = lambda s: (WNEKA[0][0] + ux * s, WNEKA[0][1] + uy * s); przesla([WNEKA[0], f(1.35)], False); stara(f(1.35), (ux, uy)); przesla([f(7.65), WNEKA[1]], False)
    # plac przed kasami: trzy bramy dwuskrzydłowe, środkowa otwarta (dojście piesze w spacerze)
    p, q = PLAC_KAS[-1], PLAC_KAS2[0]; g = [(p[0] + (q[0] - p[0]) * i / 3, p[1] + (q[1] - p[1]) * i / 3) for i in range(4)]
    for i in range(3): brama(g[i], g[i + 1], math.radians(100) if i == 1 else 0)
    # bramy zamknięte: południowa, techniczna przy Atlas Arenie, przy drodze do lasu
    brama(POLUDNIE[-1], ATLAS[0]); brama(ATLAS[-1], ATLAS_2[0]); brama(ZACHOD[-1], LAS[0])
    # wjazdy 3 i 4: skrzydła złożone wzdłuż płotu od środka, szyldy nad pierwszym przęsłem na południe
    for nr, l, polnoc in ((0, UNII_2, UNII_1), (1, POLUDNIE, UNII_3)):
        ux, uy, L = os_(l[0], l[1]); d = 3.0; w = (l[0][0] + ux * d, l[0][1] + uy * d); szyld(w, (-ux, -uy), d, .78, H + .08, (0, .5 - .5 * nr, .75, 1 - .5 * nr)); szyld((l[0][0] + ux * 1.6, l[0][1] + uy * 1.6), (-ux, -uy), .7, .5, 1.45, (.75, .5 - .5 * nr, 1, 1 - .5 * nr))
        a, b = polnoc[-1], polnoc[-2]; ux, uy, L = os_(a, b); n = (-uy, ux); w = min(L, 4.6); s = lambda t: (a[0] + ux * t + n[0] * .22, a[1] + uy * t + n[1] * .22); skrzydlo(s(.05), s(w)); slup(a, (ux, uy), H + .15, .07); slup(l[0], (ux, uy), H + .15, .07)
