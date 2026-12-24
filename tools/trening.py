"""Boisko treningowe ŁKS na zachód od Sport Areny: hybrydowa murawa, ogrodzenie z bandami klubowymi, piłkochwyty, bramki, ławki, maszty.
Położenie z ortofotomapy (rzut wyprostowany do osi boiska), bandy i osprzęt ze zdjęć z treningu 23.06.2026. Wymiary i pewność: docs/pomiary.md.
Układ boiska: u w poprzek (ku Sport Arenie), v wzdłuż (ku lasowi); te same stałe powtarzają się w src/stadion.ts (TRENING)."""
import math
C, U, V = (-215.78, 73.87), (.9523, -.3051), (.3051, .9523)
SE, SW, NW, NE = (36.4, -55.6), (-37.6, -54.6), (-34.3, 55.4), (37.4, 55.4)       # ogrodzenie w układzie boiska
B0, B1, PANEL, SIATKA_H = .35, 2.6, 13.85, 6.0                                     # dół i góra band, długość jednego panelu, wysokość piłkochwytu
P = lambda u, v, z=0.0: (C[0] + u * U[0] + v * V[0], C[1] + u * U[1] + v * V[1], z)
PLOT = [P(*q)[:2] for q in (SW, SE, NE, NW)]                                        # przeciwnie do wskazówek, układ sceny
# nawierzchnie przy boisku (maska w tools/strefa.py): trawnik do chodnika hali, dojazd od południa, dojście do furtki
TRAWNIK = [(-199, 9), (-206, 4.5), (-195, 2), (-185, 0), (-184.5, 3.5), (-175.5, 3.5), (-174.6, 14), (-166.5, 40), (-166.5, 112), (-162, 117)]
CHODNIK = [(-174.6, 14), (-162, 24), (-162, 117), (-166.5, 112), (-166.5, 40)]
DOJAZD = [(-275, -3), (-268.5, 11), (-265.5, 20), (-263, 29.5), (-255, 27.2), (-245, 24), (-236, 20.6), (-231, 15), (-227, 8), (-222, 4), (-215, 2.6), (-206, 4), (-204, -2), (-229, -3), (-230, 2), (-232, 7.5), (-235.5, 12.5), (-240, 16), (-246, 17.6), (-254, 15.5), (-261, 9), (-267, -3)]
TRAWA_POLUDNIE = [(-262, 30.5), (-255, 28.3), (-198, 10), (-199, 4), (-206, 3), (-215, 2.6), (-222, 4), (-227, 8), (-231, 15), (-236, 20.6), (-245, 24), (-255, 27.2)]; WYSPA = [(-267, -3), (-261, 9), (-254, 15.5), (-246, 17.6), (-240, 16), (-235.5, 12.5), (-232, 7.5), (-230, 2), (-229, -3), (-233, -12), (-245, -16), (-262, -14)]
FURTKA = [(-206.6, 12.3), (-203.6, 11.3), (-202.8, 2.5), (-208, 2.5)]
BRAMY = {0: (6.6, 8.8), 1: (108.2, 109.6), 3: (48.5, 49.7)}                         # bok (od SE zgodnie ze wskazówkami): przerwa w bandach, metry od początku

def buduj(K):
    K.phase = "W"
    def klocek(m, u0, u1, v0, v1, z0, z1, **k): K.prism(m, [P(u, v)[:2] for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))], z0, z1, **k)
    rura = lambda m, q, r, n=6: K.tube(m, [P(*p) for p in q], r, n)
    K.quad("Tr_Murawa", *[(*q, 0.0) for q in PLOT], 7)
    # ogrodzenie: zielone słupki i siatka, od środka naciągnięte bandy; u w UV to metry od początku boku, dla patrzącego z boiska od lewej
    rogi = [SE, SW, NW, NE]
    for i in range(4):
        a, b = rogi[i], rogi[(i + 1) % 4]; L = math.dist(a, b); d = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); n = (d[1], -d[0])                       # n: do środka boiska
        if a[0] * n[0] + a[1] * n[1] > 0: n = (-n[0], -n[1])
        q = lambda s, o, z: P(a[0] + d[0] * s + n[0] * o, a[1] + d[1] * s + n[1] * o, z); g0, g1 = BRAMY.get(i, (L, L))
        for s0, s1 in ((0, g0), (g1, L)):
            if s1 - s0 < .3: continue
            k = max(1, math.ceil((s1 - s0) / 6))
            for j in range(k):
                e, f = s0 + (s1 - s0) * j / k, s0 + (s1 - s0) * (j + 1) / k; r = [q(e, .07, B0), q(f, .07, B0), q(f, .07, B1), q(e, .07, B1)]
                K.poly("Tr_Banda", r, [(e, 0), (f, 0), (f, B1 - B0), (e, B1 - B0)]); K.poly("Tr_Banda_Tyl", [q(f, .055, B0), q(e, .055, B0), q(e, .055, B1), q(f, .055, B1)])
            K.quad("Tr_Plot", q(s0, 0, .03), q(s1, 0, .03), q(s1, 0, 2.65), q(s0, 0, 2.65), 999); K.quad("Kolizja_Tr", q(s0, 0, 0), q(s1, 0, 0), q(s1, 0, 2.7), q(s0, 0, 2.7), 999)
            m = max(1, round((s1 - s0) / 2.5))
            for j in range(m + 1): s = s0 + (s1 - s0) * j / m; K.tube("Tr_Zielony", [q(s, -.03, 0), q(s, -.03, 2.72)], .032, 5)
        if i in BRAMY:                                      # furtka: rama z siatką; południowa otwarta na zewnątrz, żeby dało się wejść
            w = g1 - g0; o = (lambda t: q(g0 + .08, -t, 0)) if i == 0 else (lambda t: q(g0 + t, -.02, 0)); h = lambda t, z: (*o(t)[:2], z)
            K.tube("Tr_Zielony", [h(.05, .1), h(.05, 2.1), h(w - .05, 2.1), h(w - .05, .1), h(.06, .1)], .028, 5); r = [h(.05, .1), h(w - .05, .1), h(w - .05, 2.1), h(.05, 2.1)]; K.quad("Tr_Plot" if i == 0 else "Tr_Zielony", *r, 999)             # boczne furtki pełne
            K.quad("Kolizja_Tr", h(0, 0), h(w, 0), h(w, 2.1), h(0, 2.1), 999)
            for s in (g0, g1): K.tube("Tr_Zielony", [q(s, 0, 0), q(s, 0, 2.75)], .05, 6)
    # piłkochwyty: 8 pól po 5 m, zastrzały na końcach
    for sg in (-1, 1):
        v = sg * 54.85; K.quad("Tr_Siatka", P(-20, v, .05), P(20, v, .05), P(20, v, SIATKA_H), P(-20, v, SIATKA_H), 999)
        for i in range(9): rura("Tr_Zielony", [(-20 + 5 * i, v, 0), (-20 + 5 * i, v, SIATKA_H + .05)], .05)
        for s in (-1, 1): rura("Tr_Zielony", [(s * 20, v, 4.6), (s * 17.6, v, 0)], .032, 5)
        rura("Tr_Zielony", [(-20, v, SIATKA_H), (20, v, SIATKA_H)], .012, 3)
    # bramki: stała na linii i przenośna obok
    def bramka(u, v, sg, w=7.32, h=2.44, gl=1.9, g=.06, kol="Tr_Bramka", siatka="Tr_Siatka_Bramki"):
        a, b, t = u - w / 2 - g, u + w / 2 + g, v + sg * gl; ht = h * .8
        rura(kol, [(a, v, 0), (a, v, h + 2 * g)], g, 8); rura(kol, [(b, v, 0), (b, v, h + 2 * g)], g, 8); rura(kol, [(a, v, h + g), (b, v, h + g)], g, 8); rura("Tr_Biala", [(a, v, .03), (a, t, .03), (b, t, .03), (b, v, .03)], g * .5, 5)
        for x in (a, b): rura("Tr_Biala", [(x, t, .03), (x, v + sg * gl * .55, h)], g * .4, 4)
        s = v + sg * gl * .55
        for r in (((a, s, h), (b, s, h), (b, v, h), (a, v, h)), ((a, t, .03), (b, t, .03), (b, s, h), (a, s, h)), ((a, v, 0), (a, t, .03), (a, s, h), (a, v, h)), ((b, v, 0), (b, t, .03), (b, s, h), (b, v, h))): K.quad(siatka, *[P(*p) for p in r], 999)
    bramka(0, 52.5, 1); bramka(0, -52.5, -1); bramka(-14.7, 52.9, 1, gl=1.6); bramka(10.9, -52.95, -1, gl=1.6)
    # sprzęt treningowy: rodzaj ze zdjęć, rozstawienie przyjęte
    for u, v in ((14, 20), (19, 20.6)): bramka(u, v, 1, 3, 2, 1.2, .045, "Tr_Stal", "Tr_Siatka_Mala")
    for i in range(4):
        u, v = -14 + i * 1.1, -20 + .2 * (i % 2)
        for s in (-1, 1): rura("Tr_Czerwony", [(u + s * .2, v, 0), (u + s * .2, v, 1.35), (u + s * .1, v, 1.55), (u + s * .1, v, 1.8), (u, v, 1.85)], .018, 4)
        for z in (.75, .95, 1.15, 1.35): rura("Tr_Czerwony", [(u - .2, v, z), (u + .2, v, z)], .016, 4)
        klocek("Tr_Ciemny", u - .26, u + .26, v - .1, v + .1, 0, .05)
    for i, (u, v) in enumerate(((6, 21), (6.4, 20.7), (6.3, 21.4), (6.9, 21.1), (-3, -8))):
        for z0, z1, r0, r1 in ((0, .035, .05, .09), (.035, .11, .09, .11), (.11, .185, .11, .09), (.185, .22, .09, .04)): K.tube("Tr_Pilka", [P(u, v, z0), P(u, v, z1)], [r0, r1], 9)
    # ławki rezerwowych przy zachodnim ogrodzeniu
    for v0 in (-24.4, 20.6):
        L = 7.0; x = lambda v: SW[0] + (NW[0] - SW[0]) * (v - SW[1]) / (NW[1] - SW[1]) + .3; u0 = x(v0)
        prof = [(u0 + .15, .05), (u0, 1.7), (u0 + .25, 2.05), (u0 + 1.35, 2.15)]
        for k in range(5): v = v0 + L * k / 4; rura("Tr_Biala", [(a, v, z) for a, z in prof], .028, 5); rura("Tr_Biala", [(u0 + .15, v, .05), (u0 + 1.2, v, .05)], .028, 5)
        for (a, z), (b, y) in zip(prof[:-1], prof[1:]): K.quad("Tr_Pleksi", P(a, v0, z), P(a, v0 + L, z), P(b, v0 + L, y), P(b, v0, y), 999); rura("Tr_Biala", [(b, v0, y), (b, v0 + L, y)], .022, 4)
        for v in (v0, v0 + L): K.poly("Tr_Pleksi", [P(a, v, z) for a, z in prof] + [P(u0 + 1.05, v, .05)])
        for k in range(12): v = v0 + .4 + k * .564; klocek("Tr_Biala", u0 + .5, u0 + .92, v - .21, v + .21, .40, .45, bottom=True); klocek("Tr_Biala", u0 + .44, u0 + .5, v - .21, v + .21, .45, .82)
        klocek("Tr_Stal", u0 + .66, u0 + .74, v0 + .2, v0 + L - .2, .3, .38)
    # siedziska za wschodnim ogrodzeniem: dwa rzędy w czterech odcinkach
    for k in range(4):
        v0 = -47.2 + k * 12
        for r, (u, z) in enumerate(((39.3, .42), (40.5, .8))):
            klocek("Tr_Stal", u - .15, u + .15, v0, v0 + 11, z - .1, z - .03, bottom=True)
            for j in range(5): w = v0 + .3 + j * 2.6; klocek("Tr_Stal", u - .05, u + .05, w - .05, w + .05, 0, z - .1)
            for j in range(22): w = v0 + .25 + j * .5; klocek("Tr_Biala", u - .2, u + .2, w - .21, w + .21, z - .03, z + .02); klocek("Tr_Biala", u + .18, u + .23, w - .21, w + .21, z + .02, z + .34)
    # maszty oświetleniowe za ogrodzeniem: poprzeczka z dwoma rzędami po cztery naświetlacze
    for u, v in MASZTY:
        rura("Tr_Maszt", [(u, v, 0), (u, v, 8), (u, v, 16.3)], [.17, .12, .07], 8); s = -1 if u > 0 else 1
        for z in (15.3, 16.1):
            rura("Tr_Maszt", [(u, v - 1.7, z), (u, v + 1.7, z)], .05, 5)
            for k in range(4):
                w = v - 1.5 + k; a, b = u + s * .1, u + s * .42; t = [(b, w - .3, z - .3), (b, w + .3, z - .3), (a + s * .06, w + .3, z + .16), (a + s * .06, w - .3, z + .16)]; t = t if s > 0 else [t[1], t[0], t[3], t[2]]
                klocek("Tr_Ciemny", min(a, a + s * .1), max(a, a + s * .1), w - .3, w + .3, z - .28, z + .2, bottom=True); K.quad("Tr_Lampa", *[P(*q) for q in t], 9); K.quad("Tr_Ciemny", *[P(*q) for q in t[::-1]], 9)
MASZTY = [(-35.6, 33.3), (-37.6, -32.3), (37.9, 33.4), (37.3, -31.5)]
