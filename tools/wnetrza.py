"""Wnętrza i drogi dojścia: wejścia na sektory, ogrodzenie z kołowrotami, strefa VIP, tunel piłkarzy, trasy spaceru.
Układ sektorów i bram: oficjalny plan stadionu; wystrój: filmy ze zwiedzania. Wymiary pomieszczeń przyjęte (docs/pomiary.md)."""
import math
import numpy as np

SEKTORY = {("E", 47): "F6", ("E", 28.2): "F5", ("E", 9.4): "F4", ("E", -9.4): "F3", ("E", -28.2): "F2", ("E", -47): "F1",
           ("N", -28.5): "H1", ("N", -9.5): "H2", ("N", 9.5): "H3", ("N", 28.5): "H4", ("W", -46.7): "B1", ("W", -28.5): "B2", ("W", 28.5): "B3", ("W", 46.7): "B4",
           ("S", -28.5): "D1", ("S", -9.5): "D2", ("S", 9.5): "D3", ("S", 28.5): "D4", ("NE", 0): "G1", ("NW", 0): "A1", ("SW", 0): "C1", ("SE", 0): "E1"}
BRAMY = {"W4": ["D3", "D4", "E1", "F1", "F2", "F3"], "W5": ["B3", "B4", "C1", "D1", "D2"], "W3": ["H1", "H2", "G1", "F4", "F5", "F6"], "W2": ["A1", "B1", "B2", "H3"], "W1": ["H4"]}
TABLICE = sorted(set(SEKTORY.values())) + ["W1", "W2", "W3", "W4", "W5", "VIP", "SKYBOX", "MEDIA", "WC", "GASTRONOMIA", "SZATNIA", "WYJŚCIE", "BOISKO", "KLUB VIP", "LOŻA", "P1", "P3", "P4", "P5", "3,8 m", "1908", "WOMAN", "GOŚCIE", "KASA", "SEKTOR RODZINNY", "MENU", "△", "○"] + [str(i) for i in range(1, 11)]
TABLICE += [z + S for z in "#<=" for S in sorted(set(SEKTORY.values()))]      # # farba na betonie, < pas ze strzałkami od promenady, = płytka przy kołowrocie
TABLICE += ["EWAKUACJA", "!VIP"] + ["!" + S for S in sorted(set(SEKTORY.values()))]      # furtki na murawę: od trybuny wyjście ewakuacyjne, od boiska nazwa sektora
KOL, WIE = 8, 20; assert len(TABLICE) <= KOL * WIE
# pomieszczenia pod trybuną: (strona, oś, półszerokość, rodzaj); gastronomia przy sektorach z klubowej mapy punktów, toalety i ich układ przyjęte
POKOJE = ([("E", u, 2.2, "GASTRO") for u in (-42.6, -23.8, -5.0, 13.8, 32.6, 42.6)] + [("E", u, 2.7, "WC") for u in (-35.5, -16.7, 2.1, 20.9)] + [("E", 37.6, 2.5, "RODZINNY")]
          + [("S", u, 2.2, "GASTRO") for u in (-24.1, -5.1, 13.9, 24.1)] + [("S", u, 2.7, "WC") for u in (-17, 2, 19)] + [("N", u, 2.7, "WC") for u in (-17, 2)]
          + [("W", u, 2.2, "GASTRO") for u in (-42.3, -32.9, 32.9, 42.3)] + [("W", u, 2.4, "WC") for u in (-37.6, 37.6)])
GR, DP = .25, 13.2                                 # grubość ściany promenady, tył pomieszczeń
Z2, Z3 = 6.87, 10.68                               # klub VIP na poziomie tarasu (nad 14 rzędami), loże na poziomie galerii
DW, PRZES = 17.2, 3.0                              # ściana promenady w budynku zachodnim; na pozostałych trybunach cofnięta o PRZES
def przes(s): return 0 if s == "W" else PRZES

class Budowa:
    def __init__(self, K, side_pt, inward, zr, RC, TREAD, Z_PROM, ORDER, LEN, FX):
        self.__dict__.update(locals()); self.X = lambda d: -FX - d
    # ---- pomocnicze
    def q(self, m, pts, d, size=3.0, uv=False):
        """czworokąt przodem ku d; przy uv="unit" punkty podane od lewego dolnego rogu widza"""
        p = np.array(pts, float); ok = np.dot(np.cross(p[1] - p[0], p[2] - p[0]), d) > 0
        if uv: assert ok, (m, pts); return self.K.quad(m, *pts, 99, uv=uv)
        self.K.quad(m, *(pts if ok else pts[::-1]), size)
    def tab(self, napis, c, prawo, w=1.0, h=.5, m="Tablice"):
        """tablica z atlasu: środek c, wektor „w prawo” dla patrzącego"""
        i = TABLICE.index(napis); u0, v1 = (i % KOL) / KOL, 1 - (i // KOL) / WIE; u1, v0 = u0 + 1 / KOL, v1 - 1 / WIE
        c = np.array(c, float); r = np.array([*prawo, 0], float); r /= np.linalg.norm(r); a, b = r * w / 2, np.array([0, 0, h / 2])
        self.K.poly(m, [tuple(c - a - b), tuple(c + a - b), tuple(c + a + b), tuple(c - a + b)], [(u0, v0), (u1, v0), (u1, v1), (u0, v1)])
    def P(self, s, c, d, w, z=None):
        """punkt w osi wejścia c, bok w (równolegle do osi, także na łuku)"""
        p = self.side_pt(s, d, c + w if s in self.LEN else math.pi / 4 + math.asin(w / (self.RC + d))); return p if z is None else (*p, z)

    # ---- wejście z promenady na widownię: drzwi, schody, wyjście w połowie wysokości
    def wejscie(self, s, c):
        K, zr, T, Zp = self.K, self.zr, self.TREAD, self.Z_PROM; arc = s not in self.LEN; P = lambda d, w, z: self.P(s, c, d, w, z); h = 1.3; DW = globals()["DW"] + przes(s)
        r0, r1 = 11, 15; fl = Zp; df, d1 = r0 * T, (r1 + 1) * T; d0 = df + T       # korytarz płaski w poziomie promenady; ścianki boczne zaczynają się za podestem (rząd 12)
        o, i_ = np.array(P(0, 0, 0)), np.array(P(1, 0, 0)); ku = o - i_; bok = np.array(P(5, 1, 0)) - np.array(P(5, 0, 0)); UP = np.array([0, 0, 1.])
        for m, a, b, z in (("Posadzka", df, d1, fl), ("Wn_Beton", d1, DW + .02, fl + .012)): self.q(m, [P(a, -h, z), P(a, h, z), P(b, h, z), P(b, -h, z)], UP)
        zs = lambda r: min(zr(r) - .42, 9.3); zc, zd, zg = zs(r1 + 1), 7.35, zr(r1) + 1; top = lambda d: fl + 1.45 + (zg - fl - 1.45) * (d - d0) / (d1 - d0)
        # strop schodkowy: spód kolejnych rzędów, wznosi się ku promenadzie
        r = r1 + 1; z_ = zc
        while r * T < DW - .01:
            a, b, z = r * T, min(DW, (r + 1) * T), zs(r); self.q("Wn_Beton", [P(a, -h, z), P(a, h, z), P(b, h, z), P(b, -h, z)], -UP)
            if z > z_: self.q("Wn_Beton", [P(a, -h, z_), P(a, h, z_), P(a, h, z), P(a, -h, z)], -ku)
            for sg in (-1, 1): self.q("Wn_Beton", [P(a, sg * h, fl), P(b, sg * h, fl), P(b, sg * h, z), P(a, sg * h, z)], -sg * bok)
            if (r - r1) % 2 == 1 and b - a > .5: m = (a + b) / 2; self.q("Wn_Swiatlo", [P(m - .06, -.6, z - .03), P(m - .06, .6, z - .03), P(m + .06, .6, z - .03), P(m + .06, -.6, z - .03)], -UP)
            z_ = z; r += 1
        self.q("Wn_Beton", [P(DW - .02, -h, zd), P(DW - .02, h, zd), P(DW - .02, h, z_), P(DW - .02, -h, z_)], ku)
        for sg in (-1, 1):
            w = sg * h; v = sg * (h + .12); e = sg * (h - .03); e2 = sg * (h - .015)
            self.q("Beton", [P(d0, w, fl), P(d1, w, fl), P(d1, w, top(d1)), P(d0, w, top(d0))], -sg * bok)
            self.q("Beton", [P(d0, v, fl - .4), P(d1, v, zr(r1) - .4), P(d1, v, top(d1)), P(d0, v, top(d0))], sg * bok); self.q("Beton", [P(d0, w, top(d0)), P(d1, w, top(d1)), P(d1, v, top(d1)), P(d0, v, top(d0))], UP)
            self.q("Beton", [P(d0, w, fl - .4), P(d0, v, fl - .4), P(d0, v, top(d0)), P(d0, w, top(d0))], ku); K.tube("Porecz", [P(d0 + .1, sg * 1.2, fl + .95), P(DW - .1, sg * 1.2, fl + .95)], .025, 5)
            self.q("Wn_Swiatlo", [P(d0 + .5, e, fl + 1.18), P(d1 - .3, e, fl + 2.1), P(d1 - .3, e, fl + 2.18), P(d0 + .5, e, fl + 1.26)], -sg * bok); self.q("Profil", [P(d0 + .45, e2, fl + 1.13), P(d1 - .25, e2, fl + 2.05), P(d1 - .25, e2, fl + 2.23), P(d0 + .45, e2, fl + 1.31)], -sg * bok)
            K.tube("Porecz", [P(d0, sg * (h + .06), top(d0) + .25), P(d1, sg * (h + .06), top(d1) + .25)], .025, 5)          # poręcz na murku
            g0, g1 = np.array(P(DW + .1, sg * 1.36, Zp + .06)), np.array(P(DW + .1, sg * 2.56, Zp + .06)); H_ = np.array([0, 0, 2.5])      # skrzydło kraty odchylone na ścianę
            K.quad("Ogrodzenie", tuple(g0), tuple(g1), tuple(g1 + H_), tuple(g0 + H_), 99, uv=True); K.tube("Stal_Ciemna", [tuple(x) for x in (g0, g1, g1 + H_, g0 + H_, g0)], .03, 4); K.tube("Stal_Ciemna", [tuple(g0 + H_ * .45), tuple(g1 + H_ * .45)], .025, 4)
        self.q("Beton", [P(d1, -h, zc), P(d1, h, zc), P(d1, h, zg), P(d1, -h, zg)], ku); t = d1 + .18; self.q("Beton", [P(d1, -h - .12, zg), P(d1, h + .12, zg), P(t, h + .12, zg), P(t, -h - .12, zg)], UP); self.q("Beton", [P(t, -h - .12, zr(r1)), P(t, h + .12, zr(r1)), P(t, h + .12, zg), P(t, -h - .12, zg)], -ku)
        K.tube("Porecz", [P(d1 + .09, -h - .06, zg + .3), P(d1 + .09, h + .06, zg + .3)], .025, 5)
        # ościeże i tablice: od promenady i od boiska
        for sg in (-1, 1): K.tube("Profil", [P(DW + .03, sg * h, Zp), P(DW + .03, sg * h, zd)], .06, 6)
        K.tube("Profil", [P(DW + .03, -h, zd), P(DW + .03, h, zd)], .06, 6)
        S = self.sektor(s, c); r = np.array(P(9, -1, 0)[:2]) - np.array(P(9, 1, 0)[:2]); wpr = lambda patrz: (patrz[1], -patrz[0])   # w prawo od kierunku patrzenia
        hn = min(1.2, .95 * (zg - zc))
        self.tab("<" + S, np.array(P(DW + .1, 0, zd + .5)), wpr(ku[:2]), 2.6, .65); self.tab("#" + S, np.array(P(d1 - (.09 if arc else .02), 0, (zc + zg) / 2)), wpr(-ku[:2]), 2 * hn, hn)   # czarny napis na nadprożu
        self.tab("WYJŚCIE", np.array(P(d1 - .05, 0, zc - .16)), wpr(-ku[:2]), .6, .3)
        x = 2.95 * (1 if (s, c) in (("E", 47), ("S", 28.5), ("W", -28.5), ("W", 46.7)) else -1)            # hydrant po stronie bez okna gastronomii
        c_ = np.array(P(DW + .13, x, 0)[:2]); self.K.obox("Wn_Czerwona", c_, bok[:2], .35, .13, Zp + .75, Zp + 1.6, bottom=True)
    def sektor(self, s, c): return SEKTORY[(s, c if s in self.LEN else 0)]

    # ---- ogrodzenie i kołowroty (położenie bram z oficjalnego planu)
    def plot(self, pts, h=2.4, z=.0, m="Ogrodzenie", krok=2.5):
        K = self.K
        for a, b in zip(pts[:-1], pts[1:]):
            L = math.dist(a, b); K.quad(m, (*a, z + .05), (*b, z + .05), (*b, z + h), (*a, z + h), 99, uv=True); n = max(1, round(L / krok))
            for i in range(n + 1): p = np.array(a) + (np.array(b) - a) * i / n; K.tube("Stal_Ciemna", [(*p, z), (*p, z + h + .05)], .035, 4)
            K.tube("Stal_Ciemna", [(*a, z + h), (*b, z + h)], .025, 4)
    def bramka(self, nazwa, p0, u, n, ku, znak=2.75):
        """rząd kołowrotów wysokich co 1,3 m od p0 wzdłuż u; ku = kierunek wchodzenia"""
        K = self.K; p0, u, ku = (np.array(v, float) for v in (p0, u, ku)); u /= np.linalg.norm(u); ku /= np.linalg.norm(ku); f = lambda a, b=0: tuple(p0 + u * a + ku * b); s = 1 if u[0] * ku[1] - u[1] * ku[0] > 0 else -1
        for i in range(n + 1):
            a = 1.3 * i; K.obox("Stal_Ciemna", f(a + .175), u, .175, .5, 0, 2.3)
            if i == n: break
            if nazwa in BRAMY: self.tab("=" + BRAMY[nazwa][i % len(BRAMY[nazwa])], (*f(a + .175, -.515), 1.75), (ku[1], -ku[0]), .34, .17)
            K.obox("Panel_Jasny", f(a + .175, -.5), u, .135, .06, .95, 1.25, bottom=True); K.obox("Stal_Ciemna", f(a + .825), u, .475, .5, 2.12, 2.3, bottom=True); K.tube("Stal", [(*f(a + .42), 0), (*f(a + .42), 2.12)], .045, 6)
            for t in (-.75, 1.35, 3.45):
                for z in np.arange(.35, 2.05, .24): K.tube("Stal", [(*f(a + .42), z), (*f(a + .42 + .5 * max(.12, math.cos(t)), .42 * math.sin(t)), z)], .018, 4)
        c = (1.3 * n + .35) / 2; self.tab(nazwa, (*f(c, -.52), znak), (ku[1], -ku[0]), 1.8, .9)
        for d in (-.6, .6): K.tube("Stal_Ciemna", [(*f(c + d), 2.3), (*f(c + d), znak + .4)], .03, 4)
    def ogrodzenie(self):
        K = self.K; K.phase = "N"; pl = self.plot
        self.bramka("W4", (25.6, -106), (1, 0), 9, (0, 1)); self.bramka("W5", (-38.1, -106), (1, 0), 8, (0, 1)); self.bramka("W3", (20, 91.2), (0, 1), 8, (1, 0)); self.bramka("W2", (-24, 91.2), (0, 1), 8, (-1, 0))
        pl([(25.6, -106), (23, -106), (23, -92), (36.6, -91.7)]); pl([(37.6, -106), (38, -104.3)]); pl([(-27.3, -106), (-23.5, -106), (-23.5, -92), (-36.6, -91.7)]); pl([(-38.1, -106), (-38, -104.3)])
        pl([(20, 101.9), (20, 103.4), (36.6, 104.3)]); pl([(20, 91.2), (20, 90.2), (36.6, 91.7)]); pl([(-24, 101.9), (-24, 103.4), (-36.6, 104.3)]); pl([(-24, 91.2), (-24, 90.9), (-36.6, 91.7)])
        pl([(-6.5, -90.9), (-6.1, -98.5), (-1.2, -98.5)]); pl([(1.2, -98.5), (6.1, -98.5), (6.5, -90.9)])      # wejście dla osób z niepełnosprawnością
    # ---- sektor gości H4: brama W1, zakratowane dojście pod promenadą, schody, wygrodzenie promenady i widowni
    @staticmethod
    def kat_h4(r): return min(math.radians(17.6), math.pi / 4 - math.asin(min(.7, 5.45 / r)))
    def klatka(self):
        K = self.K; K.phase = "N"; Zp = self.Z_PROM; P0 = lambda u, d, z=None: self.side_pt("N", d, u) if z is None else (*self.side_pt("N", d, u), z); P = lambda u, d, z=None: P0(u, d + PRZES, z); UP = (0, 0, 1)      # P: część za ścianą promenady
        a, b = np.array((-57.6, 86.0)), np.array((-47.2, 90.5)); u = b - a; self.bramka("W1", a, u, 8, (u[1], -u[0])); self.plot([tuple(a), (-48.6, 77.4)], 3.4); self.plot([tuple(b), (-42, 90.0), (-33, 90.0), (-13, 90.0), (-13, 85.3)], 3.4)
        self.tab("GOŚCIE", (-14.6, 85.32, 2.75), (-1, 0), 1.8, .6)
        # przejście za elewacją i schody w górę (u rośnie ku zachodowi)
        d0, d1, ua, ub = 17.5, 19.7, 13.6, 17.0; n = 28; run = .3; ue = ub + n * run
        self.q("Wn_Posadzka", [P(ua, d0, .03), P(ub, d0, .03), P(ub, 20.1, .03), P(ua, 20.1, .03)], UP); self.q("Wn_Beton", [P(ua, d0, 4.28), P(ub, d0, 4.28), P(ub, 20, 4.28), P(ua, 20, 4.28)], (0, 0, -1))
        self.q("Wn_Beton", [P(ua, d0, 0), P(ue, d0, 0), P(ue, d0, Zp), P(ua, d0, Zp)], (0, 1, 0)); self.q("Wn_Beton", [P(ub, d1, 0), P(ue, d1, 0), P(ue, d1, Zp), P(ub, d1, Zp)], (0, -1, 0)); self.q("Wn_Beton", [P(ub, d1, 0), P(ub, 20, 0), P(ub, 20, 4.3), P(ub, d1, 4.3)], (1, 0, 0))
        self.q("Wn_Beton", [P(ua, d0, 0), P(ua, 20, 0), P(ua, 20, 4.3), P(ua, d0, 4.3)], (-1, 0, 0)); self.q("Wn_Beton", [P(ub, d0, 4.28), P(ub, d1, 4.28), P(ub, d1, Zp), P(ub, d0, Zp)], (-1, 0, 0))
        for a, b in ((ua, 13.8), (15.4, ub)): self.q("Wn_Beton", [P(a, 19.98, 0), P(b, 19.98, 0), P(b, 19.98, 4.3), P(a, 19.98, 4.3)], (0, -1, 0))
        self.q("Wn_Beton", [P(13.8, 19.98, 2.35), P(15.4, 19.98, 2.35), P(15.4, 19.98, 4.3), P(13.8, 19.98, 4.3)], (0, -1, 0)); self.podswietl([P(14.2, 18.2, 4.26), P(16.6, 18.2, 4.26), P(16.6, 18.4, 4.26), P(14.2, 18.4, 4.26)])
        for k in range(n):
            a = ub + k * run; z, zp = Zp * (k + 1) / n, Zp * k / n; self.q("Beton_Schody", [P(a, d0, z), P(a + run, d0, z), P(a + run, d1, z), P(a, d1, z)], UP); self.q("Beton_Schody", [P(a, d0, zp), P(a, d1, zp), P(a, d1, z), P(a, d0, z)], (1, 0, 0)); self.q("Zolty", [P(a, d0, z + .006), P(a + .05, d0, z + .006), P(a + .05, d1, z + .006), P(a, d1, z + .006)], UP)
        for d in (d0 + .08, d1 - .08): K.tube("Porecz", [P(ub, d, .95), P(ue, d, Zp + .95)], .025, 5)
        self.plot([P(ue, d1), P(ub, d1), P(ub, d0)], 1.15, Zp, krok=1.4)
        # promenada: krata od posadzki do 3,4 m, z sufitem z siatki
        g = 21.15; self.plot([P(15.4, 17.25), P(15.4, g), P(31.7, g), P(31.7, 17.25)], 3.4, Zp); self.tab("GOŚCIE", P(23.5, g + .06, Zp + 2.2), (-1, 0), 1.8, .6)
        for a in range(8): K.tube("Stal_Ciemna", [P(15.4 + a * 2.33, 17.3, Zp + 3.42), P(15.4 + a * 2.33, g, Zp + 3.42)], .025, 4)
        # widownia: szkło na słupkach wzdłuż buforu przy H3 i skosem przy A1, wysoka krata od boiska z żółtą furtką
        zr, T = self.zr, self.TREAD
        P = P0
        def bok(f):
            for r in range(29):
                a, b = f(r * T), f((r + 1) * T); z = zr(r); K.quad("Szklo_Balustrada", (*a, z), (*b, z), (*b, zr(min(28, r + 1)) + 2.3), (*a, z + 2.3), 99); K.tube("Stal", [(*a, z - .3), (*a, z + 2.6)], .035, 5); K.tube("Stal", [(*a, z + 2.3), (*b, zr(min(28, r + 1)) + 2.3)], .025, 4)
        bok(lambda d: P(14.9, d)); bok(lambda d: self.side_pt("NW", d, self.kat_h4(self.RC + d)))
        A = [P(14.9, .06), P(27.6, .06)]; B = [P(29.4, .06), P(32, .06)] + [self.side_pt("NW", .06, self.kat_h4(self.RC) * k / 2) for k in (1, 2)]; self.plot(A, 2.6, 1.36, krok=1.6); self.plot(B, 2.6, 1.36, krok=1.6)
        for a in (27.6, 29.4): K.tube("Zolty", [P(a, .06, 1.36), P(a, .06, 4.0)], .06, 6)
        for z in (1.45, 2.5, 3.9): K.tube("Zolty", [P(27.6, .06, z), P(29.4, .06, z)], .05, 6)
        for i in range(1, 9): K.tube("Zolty", [P(27.6 + .2 * i, .06, 1.45), P(27.6 + .2 * i, .06, 3.9)], .018, 4)
        K.quad("Kolizja", P(27.6, .06, 1.3), P(29.4, .06, 1.3), P(29.4, .06, 3.9), P(27.6, .06, 3.9), 99)
    def podswietl(self, pts): self.q("Wn_Swiatlo", pts, (0, 0, -1))

    # ---- sklep klubowy U2 ŁKS Store: parter narożnika południowo-wschodniego
    def sklep(self):
        K = self.K; K.phase = "N"; rad = math.radians; S = lambda d, a, z=None: self.side_pt("SE", d + PRZES, rad(a)) if z is None else (*self.side_pt("SE", d + PRZES, rad(a)), z); H = 3.75
        def luk(m, d0, z0, d1, z1, a0, a1, kier):                # pas łuku; kier: "g" góra, "d" dół, "z" na zewnątrz, "w" do środka
            n = max(1, math.ceil((a1 - a0) / 5))
            for i in range(n):
                a, b = a0 + (a1 - a0) * i / n, a0 + (a1 - a0) * (i + 1) / n; o = np.array(S(1, (a + b) / 2, 0)) - np.array(S(0, (a + b) / 2, 0)); self.q(m, [S(d0, a, z0), S(d0, b, z0), S(d1, b, z1), S(d1, a, z1)], {"g": (0, 0, 1), "d": (0, 0, -1), "z": o, "w": -o}[kier])
        def os_(a): o = np.array(S(1, a)) - np.array(S(0, a)); return o / np.linalg.norm(o)
        def bry(m, d, a, hd, hw, z0, z1, **k): K.obox(m, S(d, a), os_(a), hd, hw, z0, z1, **k)
        L, Rr, TYL = 5.5, 28.5, 9.2
        luk("Wn_Posadzka", TYL, .03, 20.2, .03, L, Rr, "g"); luk("Wn_Trawa", 11.5, .045, 19.6, .045, L, 12.2, "g"); luk("Wn_Czarny", TYL, H, 20, H, L, Rr, "d"); luk("Wn_Czarny", TYL, 0, TYL, H, L, Rr, "z"); luk("Wn_Czarny", 19.96, 3.55, 19.96, H, L, Rr, "w")
        for a, sg in ((L, 1), (Rr, -1)): t = np.array(S(12, a + sg, 0)) - np.array(S(12, a, 0)); self.q("Wn_Czarny", [S(TYL, a, 0), S(20, a, 0), S(20, a, H), S(TYL, a, H)], t)
        # front: dwie witryny, filary, kasetony świetlne, wejście w prawej
        luk("Beton", 20.02, 3.55, 20.02, 4.4, L, Rr, "z"); luk("Beton", 20.02, 0, 20.02, 3.55, 13.4, 14.9, "z"); luk("Beton", 20.02, 0, 20.02, 4.4, Rr, 36.6, "z")
        def tafla(a, b, z0, z1): K.quad("Szklo_Okno", S(19.95, a, z0), S(19.95, b, z0), S(19.95, b, z1), S(19.95, a, z1), 99)
        for a, b in ((L, 13.4), (14.9, 20.2), (23.6, Rr)):
            tafla(a, b, .06, 2.6); m = max(1, round((b - a) / 2.8))
            for i in range(m + 1): e = a + (b - a) * i / m; bry("Profil", 19.97, e, .06, .04, 0, 2.6)
            luk("Profil", 20.05, 2.55, 20.05, 2.65, a, b, "z"); luk("Profil", 20.05, .0, 20.05, .1, a, b, "z")
        tafla(20.2, 23.6, 2.25, 2.6)
        for a, sg in ((20.2, 1), (23.6, -1)): o = os_(a); K.obox("Szklo_Balustrada", tuple(np.array(S(19.95, a)) + o * .45), o, .45, .02, .04, 2.2)                # skrzydła otwarte na zewnątrz
        for a0, a1 in ((L + .1, 13.3), (15, Rr - .1)):
            n = 3; p = [S(20.32, a0 + (a1 - a0) * i / n) for i in range(n + 1)]; w = [i / n for i in range(n + 1)]; uv0 = 0 if a1 > 20 else .18; uv1 = 1 if a1 > 20 else .82; f = lambda t: uv0 + (uv1 - uv0) * t
            for i in range(n): K.poly("Wn_Szyld", [(*p[i], 2.65), (*p[i + 1], 2.65), (*p[i + 1], 3.55), (*p[i], 3.55)], [(f(w[i]), 0), (f(w[i + 1]), 0), (f(w[i + 1]), 1), (f(w[i]), 1)])
            luk("Panel_Jasny", 20.0, 3.55, 20.32, 3.55, a0, a1, "g"); luk("Panel_Jasny", 20.0, 2.65, 20.32, 2.65, a0, a1, "d")
            for a in (a0, a1): o = os_(a); bry("Panel_Jasny", 20.16, a, .16, .01, 2.65, 3.55, bottom=True)
        for a in (15.6, 27.8):                                   # ramy LED w witrynie
            t = [S(19.7, a - 1.1), S(19.7, a + 1.1)] if a > 20 else [S(19.7, a), S(19.7, a + 2.2)]; K.tube("Wn_Swiatlo", [(*t[0], .2), (*t[0], 2.45), (*t[1], 2.45), (*t[1], .2), (*t[0], .2)], .02, 4)
        # betonowa ściana obok: okrągły szary herb
        o = os_(32.6); c = np.array(S(20.1, 32.6)); u = np.array([-o[1], o[0]]); R = .72; n = 28; kr = [(*(c + o * .06 + u * R * math.cos(2 * math.pi * i / n)), 2.35 + R * math.sin(2 * math.pi * i / n)) for i in range(n)]
        K.poly("Wn_Szara", kr); q = c + o * .075; w = .62; K.quad("Herb_Maly", (*(q - u * w), 2.35 - w), (*(q + u * w), 2.35 - w), (*(q + u * w), 2.35 + w), (*(q - u * w), 2.35 + w), 99, uv="unit")
        luk("Trawa_Szt", 20.5, .015, 23.2, .015, 18.8, 25, "g")
        # lada z herbem, ściana z telewizorem i świetlówkami
        def lico(m, d, a, w, z0, z1, uv="unit"):                 # płaszczyzna ku wejściu; w prawo dla patrzącego od wejścia
            o = os_(a); u = np.array([-o[1], o[0]]); c = np.array(S(d, a)); self.q(m, [(*(c - u * w / 2), z0), (*(c + u * w / 2), z0), (*(c + u * w / 2), z1), (*(c - u * w / 2), z1)], (*o, 0), uv=uv); return u
        bry("Wn_Biala", 12.0, 21.9, .35, 1.9, 0, 1.0); bry("Wn_Czarny", 12.0, 21.9, .42, 1.97, 1.0, 1.05, bottom=True); lico("Wn_Herb", 12.37, 21.9, .8, .1, .9); lico("Wn_TV", 9.32, 21.9, 1.9, 1.75, 2.75)
        o = os_(21.9); u = np.array([o[1], -o[0]]); c = np.array(S(9.3, 21.9))
        for i in range(13): x = -1.65 + i * .275; g = c + u * x; K.tube("Wn_Neon" if i % 2 else "Wn_Swiatlo", [(*g, 1.3), (*g, 3.2)], .018, 4)
        o1 = os_(27); u1 = np.array([-o1[1], o1[0]]); self.tab("1908", (*S(9.32, 26.6), 2.85), tuple(u1), 1.1, .5); self.tab("WOMAN", (*S(9.32, 16.2), 2.85), (-os_(16.2)[1], os_(16.2)[0]), 1.3, .5)
        for a in (17, 26.8):                                     # półki z drobiazgami po bokach telewizora
            for z in (.9, 1.35, 1.8, 2.25):
                bry("Wn_Szara", 9.42, a, .16, .62, z, z + .03, bottom=True)
                for k in range(5): g = np.array(S(9.42, a)) + np.array([-os_(a)[1], os_(a)[0]]) * (-.48 + k * .24); K.tube("Wn_Czerwona" if (k + int(z * 10)) % 2 else "Wn_Biala", [(*g, z + .03), (*g, z + .15)], [.05, .05], 7, True)
        KOLOR = ("Wn_Biala", "Wn_Czerwona", "Wn_Biala", "Wn_Czarny")
        def koszulka(p, n, m, z=1.75, sk=1.0):                   # wieszak: płaski krój, obie strony
            n = np.array(n, float); n /= np.linalg.norm(n); u = np.array([-n[1], n[0]]); kr = [(-.24, -.72), (.24, -.72), (.24, -.2), (.4, -.3), (.46, -.14), (.22, .02), (.08, .0), (0, -.05), (-.08, 0), (-.22, .02), (-.46, -.14), (-.4, -.3), (-.24, -.2)]
            for e in (1, -1): K.poly(m, [(*(np.array(p) + n * .02 * e + u * a * sk * e), z + b * sk) for a, b in kr])
        def wieszak(p, q, n, z=1.75, przes=0):                   # drążek między p i q, ubrania prostopadle do niego
            p, q = np.array(p), np.array(q); K.tube("Stal_Ciemna", [(*p, z + .06), (*q, z + .06)], .015, 4)
            for i in range(n): koszulka(p + (q - p) * (i + .5) / n, q - p, KOLOR[(i // 3 + przes) % 4], z)
        # ściana boczna od strony tunelu i od południa: czerwone tło, czarne ramy, półki, ubrania
        for a, sg in ((Rr, -1), (L, 1)):
            for k, d in enumerate((11.0, 13.4, 15.8)):
                e = lambda x, y: tuple(np.array(S(x, a)) + sg * np.array([-os_(a)[1], os_(a)[0]]) * y)     # y: odsunięcie od ściany do wnętrza
                self.q("Wn_Czerwona", [(*e(d, .03), .3), (*e(d + 2.1, .03), .3), (*e(d + 2.1, .03), 2.7), (*e(d, .03), 2.7)], (*(np.array(e(d, 1)) - e(d, 0)), 0))
                for x in (d, d + 2.1): K.tube("Stal_Ciemna", [(*e(x, .5), 0), (*e(x, .5), 2.7), (*e(x, .03), 2.7)], .03, 4)
                for z in (.35, 2.15): c = np.array(e(d + 1.05, .27)); K.obox("Wn_Czarny", tuple(c), os_(a), 1.04, .22, z, z + .04, bottom=True)
                for z, j in ((z, j) for z in (.35, 2.15) for j in range(4)): c = np.array(e(d + 1.05, .27)); K.obox(KOLOR[(j + k) % 4], tuple(c + os_(a) * (-.75 + j * .5)), os_(a), .17, .14, z + .04, z + .2)
                wieszak(e(d + .1, .3), e(d + 2.0, .3), 9, 1.7, k)
        for a, d, pr in ((10.2, 14.2, 1), (17.6, 15.2, 0)):      # stojaki wolnostojące
            o = os_(a); u = np.array([-o[1], o[0]]); c = np.array(S(d, a)); f = lambda x, y: tuple(c + o * x + u * y)
            for x in (-1.1, 1.1):
                for y in (-.35, .35): K.tube("Stal_Ciemna", [(*f(x, y), 0), (*f(x, y), 2.4)], .025, 4)
                K.tube("Stal_Ciemna", [(*f(x, -.35), 2.4), (*f(x, .35), 2.4)], .025, 4)
            for y in (-.35, .35): K.tube("Stal_Ciemna", [(*f(-1.1, y), 2.4), (*f(1.1, y), 2.4)], .025, 4)
            wieszak(f(-1, 0), f(1, 0), 12, 1.75, pr)
        def manekin(p, kier, m, sp="Wn_Czerwona", z=.45):        # czarna sylwetka w stroju
            p = np.array(p, float); k = np.array(kier, float); k /= np.linalg.norm(k); u = np.array([-k[1], k[0]]); f = lambda a, b, h: (*(p + u * a + k * b), z + h)
            for s_ in (-1, 1): K.tube("Wn_Czarny", [f(s_ * .1, 0, 0), f(s_ * .11, .02, .45), f(s_ * .1, 0, .85)], [.045, .06, .085], 8); K.tube(sp, [f(s_ * .1, 0, .55), f(s_ * .09, 0, .92)], [.115, .12], 8); K.tube(m, [f(s_ * .2, 0, 1.42), f(s_ * .31, .02, 1.16)], [.075, .07], 7); K.tube("Wn_Czarny", [f(s_ * .31, .02, 1.16), f(s_ * .33, .1, .88)], [.045, .035], 6)
            K.tube(m, [f(0, 0, .85), f(0, 0, 1.05), f(0, 0, 1.35), f(0, 0, 1.47), f(0, 0, 1.5)], [.16, .15, .2, .16, .06], 10); K.tube("Wn_Czarny", [f(0, 0, 1.48), f(0, 0, 1.56), f(0, 0, 1.62), f(0, 0, 1.72), f(0, 0, 1.8), f(0, 0, 1.83)], [.05, .05, .085, .105, .07, .01], 10)
        bry("Wn_Biala", 16.6, 24.8, .55, .9, 0, .25); bry("Wn_Biala", 16.6, 25.4, .5, .45, .25, .45); manekin(S(16.6, 24.0), os_(24.0), "Wn_Czarny", "Wn_Czarny", .25); manekin(S(16.6, 25.5), os_(25.5), "Wn_Biala"); bry("Wn_Biala", 18.2, 8.2, .4, .4, 0, .2); manekin(S(18.2, 8.2), os_(8.2), "Wn_Limonka", "Wn_Limonka", .2)
        for a in (13.6,):                                        # słup z podświetlanym pasem
            bry("Wn_Czarny", 13.0, a, .3, .3, 0, H); lico("Wn_Baner", 13.32, a, .5, .7, 2.3)
        for d in (11.2, 14.4, 17.6):                             # szyny z reflektorkami i panele
            K.tube("Stal_Ciemna", [S(d, a, H - .1) for a in np.linspace(L + 1, Rr - 1, 7)], .02, 4)
            for a in np.linspace(L + 2, Rr - 2, 7): K.tube("Wn_Czarny", [S(d, a, H - .1), S(d + .12, a, H - .32)], .05, 6); g = S(d + .125, a, H - .33); K.tube("Wn_Swiatlo", [g, (g[0], g[1], g[2] - .012)], [.045, .045], 6, True)
        for d, a in ((12.8, 10), (12.8, 24), (16, 13), (16, 20.5)): c = S(d, a); o = os_(a); u = np.array([-o[1], o[0]]); self.podswietl([(*(np.array(c) + o * x + u * y), H - .02) for x, y in ((-.3, -.6), (.3, -.6), (.3, .6), (-.3, .6))])
        for k in range(9): g = np.array(S(10.6, 9.5)) + np.array([(k % 3) * .23, (k // 3) * .23]); K.tube("Wn_Biala" if k % 2 else "Wn_Czerwona", [(*g, .1 + z) for z in (0, .03, .11, .19, .22)], [.01, .07, .11, .07, .01], 8)

    # ---- strefa VIP: hol, klatka schodowa, klub, korytarz i loże, tunel piłkarzy
    def B(self, m, d0, d1, y0, y1, z0, z1, **k): self.K.box(m, self.X(d1), self.X(d0), y0, y1, z0, z1, **{"size": 3.0, **k})
    def podloga(self, m, d0, d1, y0, y1, z, gora=True): X = self.X; self.q(m, [(X(d0), y0, z), (X(d1), y0, z), (X(d1), y1, z), (X(d0), y1, z)], (0, 0, 1 if gora else -1))
    def sciana_y(self, m, d0, d1, y, z0, z1): self.B(m, d0, d1, y - .06, y + .06, z0, z1)
    def sciana_d(self, m, d, y0, y1, z0, z1, otw=(), h=2.15):
        """ściana poprzeczna z otworami [(y0, y1)] wysokości h"""
        y = y0
        for a, b in sorted(otw):
            if a > y: self.B(m, d - .06, d + .06, y, a, z0, z1)
            self.B(m, d - .06, d + .06, a, b, z0 + h, z1, bottom=True); y = b
        if y < y1: self.B(m, d - .06, d + .06, y, y1, z0, z1)
    def obraz(self, m, d, y, z, w, h, ku):
        """obraz na ścianie poprzecznej; ku=-1: widoczny od strony boiska, 1: od parkingu"""
        x = self.X(d + ku * .075); s = -ku; self.K.quad(m, (x, y + s * -w / 2, z - h / 2), (x, y + s * w / 2, z - h / 2), (x, y + s * w / 2, z + h / 2), (x, y + s * -w / 2, z + h / 2), 99, uv="unit")
    def lampy(self, d0, d1, y0, y1, z, kd=2.4, ky=2.4, a=.6, b=.09):
        d = d0 + kd / 2
        while d < d1:
            y = y0 + ky / 2
            while y < y1: self.podloga("Wn_Swiatlo", d - b, d + b, y - a, y + a, z - .02, False); y += ky
            d += kd
    def krzeslo(self, d, y, z, a, m="Wn_Skora"):
        c, X = (math.cos(a), math.sin(a)), self.X(d); K = self.K; f = lambda u, v: (X + u * c[0] - v * c[1], y + u * c[1] + v * c[0])
        K.obox(m, (X, y), c, .22, .22, z + .42, z + .5, bottom=True); K.obox(m, f(-.22, 0), c, .035, .22, z + .5, z + .95)
        for u, v in ((-.18, -.18), (.18, -.18), (.18, .18), (-.18, .18)): K.tube("Stal_Ciemna", [(*f(u, v), z), (*f(u, v), z + .42)], .014, 3)
    def stolik(self, d, y, z, r=.36, m="Wn_Czerwona"):
        K = self.K; x = self.X(d); K.tube(m, [(x, y, z), (x, y, z + .55), (x, y, z + 1.08), (x, y, z + 1.1)], [r * .95, r * .55, r, .01], 14)
    def vip(self):
        K, X, B = self.K, self.X, self.B; K.phase = "W"; pod, sy, sd = self.podloga, self.sciana_y, self.sciana_d
        # klatka schodowa: d 29,5..35,7, y -13..-9,4; dwa biegi na kondygnację, wejście od strony boiska
        poz = [0.03, 3.56, Z2, Z3]; L1, L2 = (-11.1, -9.45), (-12.95, -11.3)
        for a, b in zip(poz[:-1], poz[1:]):
            m = (a + b) / 2; n = 11; run = .3
            for (y0, y1), z0, z1, kier in ((L1, a, m, 1), (L2, m, b, -1)):
                for k in range(n):
                    p0 = 31 + k * run if kier > 0 else 34.3 - k * run; p1 = p0 + kier * run; z = z0 + (z1 - z0) * (k + 1) / n; B("Wn_Posadzka", min(p0, p1), max(p0, p1), y0, y1, z - .3, z, bottom=True)
                yy = y0 + .04 if kier > 0 else y1 - .04; e0, e1 = (31, 34.3) if kier > 0 else (34.3, 31); K.tube("Stal_Ciemna", [(X(e0), yy, z0 + 1.0), (X(e1), yy, z1 + 1.0)], .03, 6)
                for k in range(2 * n): t = (k + .5) / (2 * n); x = X(e0 + (e1 - e0) * t); K.tube("Panel_Jasny", [(x, yy, z0 + (z1 - z0) * t), (x, yy, z0 + (z1 - z0) * t + 1.0)], .013, 4)
            B("Wn_Posadzka", 34.3, 35.7, -12.95, -9.45, m - .2, m, bottom=True); B("Wn_Posadzka", 29.4, 31, -12.95, -9.45, b - .2, b, bottom=True); self.obraz("Wn_Herb", 35.68, -11.2, m + 1.65, 1.3, 1.3, -1)
        sy("Wn_Biala", 29.4, 35.8, -13.02, 0, 13.25); sy("Wn_Biala", 29.4, 35.8, -9.38, 0, 13.25); sd("Wn_Biala", 35.75, -13, -9.4, 0, 13.25); pod("Wn_Biala", 29.4, 35.7, -13, -9.4, 13.2, False); sd("Wn_Biala", 29.45, -13, -9.4, 3.45, Z2 - .2)
        K.quad("Kolizja", (X(31), -11.2, Z3), (X(34.3), -11.2, Z3), (X(34.3), -11.2, Z3 + 1.1), (X(31), -11.2, Z3 + 1.1), 99)
        B("Panel_Jasny", 30.97, 31.03, -11.1, -9.45, Z3, Z3 + 1.0)                                          # balustrada: ostatni bieg kończy się w L2
        # hol na parterze
        D0, D1, HZ = 24.5, 35.75, 3.45; pod("Wn_Posadzka", D0, D1 + 1.7, -18, 14, .03); pod("Wn_Sufit", D0, 29.4, -18, 14, HZ, False); pod("Wn_Sufit", 29.4, D1, -18, -13, HZ, False); pod("Wn_Sufit", 29.4, D1, -9.35, 14, HZ, False)
        self.lampy(D0, 29.4, -18, 14, HZ, 2.4, 2.6); self.lampy(29.4, D1, -9.3, 14, HZ, 2.4, 2.6); self.lampy(29.4, D1, -18, -13, HZ, 2.4, 2.4)
        sy("Wn_Biala", D0, D1, -18, 0, HZ); sy("Wn_Biala", D0, D1, 14, 0, HZ); sd("Wn_Biala", D0, -18, 14, 0, HZ, [(-1.6, 1.6)], 2.6)
        self.obraz("Wn_Herb", D0, 5.2, 1.95, 1.9, 1.9, 1); self.tab("BOISKO", (X(D0 + .09), 0, 2.95), (0, -1), 1.6, .5); self.obraz("Wn_Historia", D0, -9.8, 1.75, 9.0, 2.2, 1)
        B("Wn_Czerwona", 27.4, 27.5, 7.2, 11.2, 0, 1.1); B("Wn_Czarny", 26.7, 27.6, 7.1, 11.3, 1.1, 1.16, bottom=True)             # recepcja
        for y in (-.9, .8, 2.5, 4.2): B("Panel_Jasny", 31.2, 32.4, y - .11, y + .11, 0, 1.02); B("Wn_Swiatlo", 32.1, 32.3, y - .08, y + .08, 1.02, 1.035)
        for y in (-.62, 1.08, 2.78): K.quad("Szklo_Balustrada", (X(31.8), y, .15), (X(31.55), y + .45, .15), (X(31.55), y + .45, .95), (X(31.8), y, .95), 99)
        for y in (6.2, 7.6): B("Wn_Czarny", 33.2, 34.9, y - .35, y + .35, 0, .45)
        self.tab("SKYBOX", (X(29.35), -11.2, 2.75), (0, 1), 1.6, .5); sd("Wn_Biala", 29.45, -13, -9.4, 2.4, 3.45)
        # klub VIP na poziomie tarasu
        Y = 26.5; C = 10.25
        for a, b, c, d in ((15.6, 29.4, -Y, Y), (29.4, 37.2, -Y, -13), (29.4, 37.2, -9.4, Y), (35.7, 37.2, -13, -9.4)): pod("Wn_Drewno", a, b, c, d, Z2 + .005); pod("Beton_Spod", a, b, c, d, Z2 - .25, False)
        pod("Wn_Sufit", 15.6, 20, -15.6, 15.6, 9.1, False); [pod("Wn_Sufit", 16.7, 20, *sorted((sg * 15.6, sg * Y)), 9.1, False) for sg in (-1, 1)]; self.q("Wn_Ciemna", [(X(20), -Y, 9.1), (X(20), Y, 9.1), (X(20), Y, C), (X(20), -Y, C)], (-1, 0, 0))
        for a, b, c, d in ((20, 29.4, -Y, Y), (29.4, 37.2, -Y, -13), (29.4, 37.2, -9.4, Y)): pod("Wn_Sufit", a, b, c, d, C, False)
        self.lampy(20.4, 29.2, -Y, Y, C, 2.9, 3.0); self.lampy(29.6, 37, -9, Y, C, 2.6, 3.0); self.lampy(17, 19.6, -Y, Y, 9.1, 1.8, 3.0)
        for sg in (-1, 1): sy("Wn_Szara", 16.7, 37.2, sg * Y, Z2, C); a, b = sorted((sg * 15.6, sg * Y)); sd("Wn_Szara", 16.7, a, b, Z2, 9.4); sy("Wn_Szara", 15.5, 16.7, sg * 15.6, Z2, 9.4)      # obok tarasu ściana za ostatnimi rzędami B2 i B3
        for y in np.arange(-21.6, 22, 7.2): B("Wn_Biala", 24.8, 25.3, y - .25, y + .25, Z2, C)
        B("Wn_Czarny", 33.0, 33.8, 6, 18, Z2, Z2 + 1.1); B("Wn_Biala", 32.95, 33.85, 5.95, 18.05, Z2 + 1.1, Z2 + 1.14, bottom=True); B("Wn_Czarny", 35.6, 36, 6, 18, Z2, Z2 + 2.2); self.tab("KLUB VIP", (X(35.55), 12, Z2 + 2.55), (0, -1), 2.4, .6)
        for i, (d, y) in enumerate([(18.2, -12), (18.2, -3), (18.2, 3), (18.2, 12), (22.2, -17), (22.2, -9), (22.2, 8), (22.2, 15.5), (28, 4), (28, 10), (28, 17), (30.8, 0)]): self.stolik(d, y, Z2)
        for d, y in ((21.5, 21), (28, 22.5), (21.5, -21.5), (27.5, -20.5), (33, -18), (33, 22.5)):
            K.tube("Wn_Biala", [(X(d), y, Z2 + .72), (X(d), y, Z2 + .76), (X(d), y, Z2 + .765)], [.75, .75, .01], 20); K.tube("Stal_Ciemna", [(X(d), y, Z2), (X(d), y, Z2 + .72)], .05, 6)
            for k in range(5): a = k * 2 * math.pi / 5 + d; self.krzeslo(d - 1.05 * math.cos(a), y + 1.05 * math.sin(a), Z2, a + math.pi)
        for y in (-18, 18): self.obraz("Wn_Baner", 16.78, y, Z2 + 1.2, 1.5, 2.1, 1)
        K.quad("Kolizja", (X(37.2), -Y, Z2), (X(37.2), Y, Z2), (X(37.2), Y, Z2 + 1.2), (X(37.2), -Y, Z2 + 1.2), 99)
        # loże: 18 zwykłych i prezydencka podwójnej szerokości, korytarz z osią czasu, część wspólna
        W, G0, G1, C3 = 4.2, 20.6, 25.8, 13.22; gran = [k * W for k in range(-10, 11) if k != 0]; loze = [(a, b) for a, b in zip(gran[:-1], gran[1:])]
        for a, b, c, d in ((20.55, 29.4, -42.1, 42.1), (29.4, 37.2, -9.4, 20)): pod("Wn_Drewno", a, b, c, d, Z3 + .012); pod("Beton_Spod", a, b, c, d, Z3 - .06, False); pod("Wn_Sufit", a, b, c, d, C3, False)
        for y in gran: sy("Wn_Ciemna", G0, G1, y, Z3, C3)
        drzwi = [(b - 1.35, b - .35) for a, b in loze]; sd("Wn_Biala", G1 + .06, -42, 42, Z3, C3, drzwi)
        nr = 19
        for a, b in loze:
            y, prez = (a + b) / 2, b - a > 5; self.lampy(G0 + .8, G1 - .6, a + .3, b - .3, C3, 1.7, 1.75, .45, .07); L = 1.35 if not prez else 2.4; yt = y - .55
            B("Wn_Stol", 22.6 - L, 22.6 + L, yt - .45, yt + .45, Z3 + .7, Z3 + .75, bottom=True)
            for sd_ in (-1, 1): B("Stal_Ciemna", 22.6 + sd_ * (L - .15) - .03, 22.6 + sd_ * (L - .15) + .03, yt - .38, yt + .38, Z3, Z3 + .7)
            n = 4 if not prez else 7
            for k in range(n):
                d = 22.6 - L + (k + .5) * 2 * L / n
                for sg in (-1, 1): self.krzeslo(d, yt + sg * .78, Z3, -sg * math.pi / 2)
            B("Wn_Drewno_Sciana", 21.0, 24.6, a + .065, a + .1, Z3, C3); self.q("Wn_TV", [(X(22.2), a + .13, Z3 + 1.35), (X(23.25), a + .13, Z3 + 1.35), (X(23.25), a + .13, Z3 + 1.95), (X(22.2), a + .13, Z3 + 1.95)], (0, 1, 0), uv="unit")
            B("Wn_Czarny", 25.1, 25.7, a + .3, a + 2.0, Z3, Z3 + .95)
            nr -= not prez; self.tab("LOŻA" if prez else str(nr) if nr <= 10 else "SKYBOX", (X(G1 + .15), b - 1.75, Z3 + 1.7), (0, -1), .5, .25); B("Wn_Szara", 25.95, 26.85, b - .36, b - .31, Z3, Z3 + 2.1)
        sd("Wn_Biala", 29.0, -42, -13, Z3, C3); sd("Wn_Biala", 29.0, 20, 42, Z3, C3); sy("Wn_Ciemna", 25.8, 29, -42, Z3, C3); sy("Wn_Ciemna", 25.8, 29, 42, Z3, C3); sy("Wn_Ciemna", 29, 37.2, 20, Z3, C3)
        for y in (-34, -22, 26, 36): self.obraz("Wn_Historia", 29.0, y, Z3 + 1.35, 9.0, 2.2, -1)
        self.lampy(26.2, 28.9, -42, 42, C3, 1.3, 1.8, .55, .05); self.lampy(29.6, 37, -9, 20, C3, 2.4, 2.4)
        self.obraz("Wn_Baner", 36.9, -6.5, Z3 + 1.25, 1.6, 2.2, -1); B("Wn_Ciemna", 36.9, 37, -8.6, -4.4, Z3, C3)
        for y in (0, 6, 12): B("Wn_Skora", 32.2, 33.1, y - 1.1, y + 1.1, Z3, Z3 + .42); B("Wn_Skora", 33.1, 33.35, y - 1.1, y + 1.1, Z3, Z3 + .85); B("Wn_Stol", 30.7, 31.4, y - .6, y + .6, Z3 + .35, Z3 + .4, bottom=True); B("Stal_Ciemna", 31, 31.1, y - .05, y + .05, Z3, Z3 + .35)
        B("Wn_Czarny", 34.2, 34.9, 14, 19, Z3, Z3 + 1.1)
        K.quad("Kolizja", (X(37.2), -42, Z3), (X(37.2), 42, Z3), (X(37.2), 42, Z3 + 1.2), (X(37.2), -42, Z3 + 1.2), 99)
        [K.quad("Kolizja", (X(d), a, 9.6), (X(d), b, 9.6), (X(d), b, 10.9), (X(d), a, 10.9), 99) for a, b, d in ((-50.4, -16, 16.6), (-16, 16, 15.1), (16, 50.4, 16.6))]
        # fronty: szkło z drzwiami na taras i galerię
        def front(d, y0, y1, z0, z1, otw, h, krok):
            y = y0
            for a, b in sorted(otw) + [(y1, y1)]:
                if a > y: K.quad("Szklo_Okno", (X(d), y, z0), (X(d), a, z0), (X(d), a, z1), (X(d), y, z1), 99)
                if b > a: K.quad("Szklo_Okno", (X(d), a, z0 + h), (X(d), b, z0 + h), (X(d), b, z1), (X(d), a, z1), 99); K.obox("Szklo_Balustrada", (X(d - .45), b), (1, 0), .45, .02, z0, z0 + h, bottom=True)
                for e in ((a, b) if b > a else ()): B("Profil", d - .06, d + .06, e - .04, e + .04, z0, z1)
                y = b
            for y in np.arange(y0, y1 + .01, krok):
                if not any(a - .1 < y < b + .1 for a, b in otw): B("Panel", d - .08, d + .06, y - .05, y + .05, z0, z1)
        front(15.5, -15.6, 15.6, Z2, 9.42, [(-8.6, -6.4), (6.4, 8.6)], 2.12, 2.6); front(20.45, -50.4, 50.4, Z3, 13.3, [(a + .5, a + 1.5) for a, b in loze], 2.1, 2.1)
        # tunel piłkarzy z holu na murawę, szatnia
        pod("Wn_Posadzka", 3.3, 24.5, -1.6, 1.6, .03); pod("Wn_Posadzka", 0, 6, -2.9, 2.9, .025); pod("Wn_Sufit", 6, 24.5, -1.6, 1.6, 2.9, False); pod("Wn_Biala", 3.3, 6, -2.9, 2.9, 2.5, False); self.lampy(6.4, 24.4, -1.6, 1.6, 2.9, 2.2, 3.2, .1, .6)
        sy("Wn_Biala", 6, 24.5, -1.66, 0, 2.9); sy("Wn_Biala", 6, 14, 1.66, 0, 2.9); sy("Wn_Biala", 15.3, 24.5, 1.66, 0, 2.9); B("Wn_Biala", 14, 15.3, 1.6, 1.72, 2.15, 2.9, bottom=True)
        for sg in (-1, 1): sy("Wn_Czerwona", 3.3, 6, sg * 2.9, 0, 2.5); a, b = sorted((sg * 1.6, sg * 2.9)); sd("Wn_Czerwona", 6, a, b, 0, 2.9)
        self.q("Wn_Czerwona", [(X(6), -1.6, 2.5), (X(6), 1.6, 2.5), (X(6), 1.6, 2.9), (X(6), -1.6, 2.9)], (1, 0, 0)); self.tab("SZATNIA", (X(13.2), 1.58, 1.9), (1, 0), 1.0, .4)
        pod("Wn_Posadzka", 10, 20, 1.72, 9.8, .03); pod("Wn_Sufit", 10, 20, 1.72, 9.8, 2.9, False); self.lampy(10, 20, 1.8, 9.8, 2.9, 2.5, 2.6); sy("Wn_Szara", 10, 20, 9.8, 0, 2.9); sd("Wn_Szara", 10, 1.72, 9.8, 0, 2.9); sd("Wn_Szara", 20, 1.72, 9.8, 0, 2.9)
        def szafki(p, u, n):                       # białe wnęki z pomarańczowymi siedziskami i koszulką
            p, u = np.array(p, float), np.array(u, float); w = np.array([-u[1], u[0]])
            for i in range(n):
                c = p + u * (i + .5) * .85
                K.obox("Wn_Biala", c + w * .25, u, .4, .25, 0, .42); K.obox("Wn_Pomarancz", c + w * .25, u, .37, .23, .42, .5); K.obox("Wn_Biala", c + u * .41 + w * .25, u, .02, .25, .42, 2.0); K.obox("Wn_Biala", c + w * .25, u, .42, .25, 2.0, 2.05, bottom=True)
                K.obox("Wn_Czerwona" if i % 2 else "Wn_Biala", c + w * .16, u, .24, .03, 1.15, 1.8, bottom=True)
        szafki((X(10.6), 9.72), (-1, 0), 10); szafki((X(10.06), 2.4), (0, 1), 8); szafki((X(19.94), 9.0), (0, -1), 8)
        x, y = X(15), 5.8; self.q("Wn_Herb", [(x + .9, y - .9, .04), (x + .9, y + .9, .04), (x - .9, y + .9, .04), (x - .9, y - .9, .04)], (0, 0, 1), uv="unit")
        # korytarze B1, B2 i B3, B4 w budynku, przedłużenie promenady
        for sg in (-1, 1):
            a, b = sorted((sg * 27, sg * 50.4)); Zp = self.Z_PROM; pod("Wn_Posadzka", DW, 21.4, a, b, Zp + .002); pod("Beton_Spod", DW, 21.4, a, b, Zp - .25, False); pod("Wn_Sufit", DW, 21.4, a, b, 9.3, False); self.lampy(DW, 21.4, a, b, 9.3, 2.1, 3); sd("Wn_Szara", 21.4, a, b, Zp, 9.35); sy("Wn_Szara", DW, 21.4, sg * 27, Zp, 9.35)

    def tunele(self):
        """tunele narożne: wjazd techniczny z placu na murawę; beton, brama dwuskrzydłowa, drzwi, oprawy, koryta kablowe, odwodnienie"""
        K = self.K; H = 4.36
        for s in ("NE", "NW", "SW", "SE"):
            K.phase = "W" if "W" in s else "N"; P = lambda d, w, z: self.P(s, 0, d * 8.7 / 6.4 if d < 6.4 else 8.7 + (d - 6.4) * 14.3 / 13.6, w, z); bok = np.array(P(5, 1, 0)) - np.array(P(5, 0, 0)); ku = np.array(P(0, 0, 0)) - np.array(P(1, 0, 0)); UP = (0, 0, 1)
            for a, b in ((0, 6.4), (6.4, 11.2), (11.2, 15.8), (15.8, 20.4)): self.q("Posadzka" if b < 7 else "Wn_Beton", [P(a, -3.38, .015), P(a, 3.38, .015), P(b, 3.38, .015), P(b, -3.38, .015)], UP)
            for d in (.5, 6.8, 19.7): self.q("Kratka", [P(d, -3.38, .02), P(d, 3.38, .02), P(d + .22, 3.38, .02), P(d + .22, -3.38, .02)], UP)               # odwodnienie liniowe
            for w in (-2.3, 2.3): self.q("Oznak_Biale", [P(1.2, w - .05, .021), P(1.2, w + .05, .021), P(19.4, w + .05, .021), P(19.4, w - .05, .021)], UP)
            for sg in (-1, 1):
                w = sg * 3.36; lic = -sg * bok; f = lambda m, a, b, z0, z1, e=0: self.q(m, [P(a, w - sg * e, z0), P(b, w - sg * e, z0), P(b, w - sg * e, z1), P(a, w - sg * e, z1)], lic)
                f("Wn_Szara", 6.5, 19.9, 0, 1.15, .012); f("Wn_Czerwona", 6.5, 19.9, 1.15, 1.27, .014)                                                     # lamperia z czerwonym pasem
                for d in (12.6, 16.6):
                    f("Brama", d, d + 1.1, 0, 2.15, .03); K.tube("Profil", [P(d - .04, w - sg * .04, 0), P(d - .04, w - sg * .04, 2.2), P(d + 1.14, w - sg * .04, 2.2), P(d + 1.14, w - sg * .04, 0)], .045, 4); f("Wn_Swiatlo", d + .25, d + .85, 2.42, 2.52, .05); K.tube("Porecz", [P(d + .16, w - sg * .09, 1.0), P(d + .16, w - sg * .09, 1.22)], .015, 4)
                K.obox("Wn_Czerwona", P(15.1, w - sg * .12, 0)[:2], ku[:2], .38, .12, .85, 1.65, bottom=True); f("Oznak_Biale", 14.9, 15.3, 1.1, 1.4, .245)     # hydrant
                for z, o, r in ((3.95, .22, .05), (3.8, .12, .035)): K.tube("Porecz", [P(6.5, w - sg * o, z), P(19.9, w - sg * o, z)], r, 6)
                self.q("Panel_Jasny", [P(6.5, w - sg * .3, 4.12), P(19.9, w - sg * .3, 4.12), P(19.9, w - sg * .75, 4.12), P(6.5, w - sg * .75, 4.12)], (0, 0, -1)); K.tube("Porecz", [P(6.5, w - sg * .75, 4.18), P(19.9, w - sg * .75, 4.18)], .03, 4)
                for d in (7.6, 10.0, 12.2, 14.4, 16.6, 18.8): self.q("Wn_Swiatlo", [P(d, sg * 1.5 - .09, H), P(d, sg * 1.5 + .09, H), P(d + 1.3, sg * 1.5 + .09, H), P(d + 1.3, sg * 1.5 - .09, H)], (0, 0, -1))
                for d in (.4, 20.25):                                                                                                                       # odboje w żółto-czarne pasy
                    for k in range(6): K.tube("Zolty" if k % 2 else "Ciemny", [P(d, sg * 3.0, k * .2), P(d, sg * 3.0, (k + 1) * .2)], .09, 8)
                    K.tube("Zolty", [P(d, sg * 3.0, 1.2), P(d, sg * 3.0, 1.23)], [.09, .01], 8)
                # skrzydło bramy otwarte na zewnątrz, dosunięte do słupa
                a, b = np.array(P(20.15, sg * 3.35, 0)), np.array(P(23.6, sg * 3.95, 0)); K.quad("Ogrodzenie", tuple(a + [0, 0, .1]), tuple(b + [0, 0, .1]), tuple(b + [0, 0, 3.6]), tuple(a + [0, 0, 3.6]), 99, uv=True)
                for p in (a, b): K.tube("Stal_Ciemna", [tuple(p), tuple(p + [0, 0, 3.65])], .06, 6)
                for z in (.12, 1.25, 2.4, 3.62): K.tube("Stal_Ciemna", [tuple(a + [0, 0, z]), tuple(b + [0, 0, z])], .035, 4)
            for k in range(8): K.tube("Oznak_Biale" if k % 2 else "Wn_Czerwona", [P(20.3, -2.8 + k * .7, 3.95), P(20.3, -2.1 + k * .7, 3.95)], .06, 6)     # ogranicznik wysokości
            for w in (-2.4, 2.4): K.tube("Stal_Ciemna", [P(20.3, w, 3.95), P(20.3, w, 4.3)], .012, 3)
            o = -ku; self.tab("3,8 m", np.array(P(20.42, 0, 3.6)), (ku[1], -ku[0]), .9, .45)
    # ---- promenada: ściana z otworami i pomieszczenia pod trybuną
    def otwory(self, s):
        """otwory ściany promenady na prostej stronie: (u0, u1, z0, z1)"""
        Zp = self.Z_PROM; o = [(c - 1.3, c + 1.3, Zp, 7.35) for (q, c) in SEKTORY if q == s and SEKTORY[(q, c)] != "H4" or (q == s and s == "N")]
        for q, u, hw, typ in POKOJE:
            if q != s: continue
            if typ == "GASTRO": o.append((u - 1.5, u + 1.5, Zp + 1.0, Zp + 2.35))
            elif typ == "WC": o += [(u + x * hw / 2 - .5, u + x * hw / 2 + .5, Zp, Zp + 2.1) for x in (-1, 1)]
            else: o.append((u - hw, u + hw, Zp, Zp + 2.9))
        return sorted(o)
    def mur(self, s, m, a, b, d, z0, z1, tyl=False):
        """ściana na prostej stronie między a i b z otworami; tyl = lico od strony pomieszczenia"""
        P = lambda u, z: (*self.side_pt(s, d, u), z); ku = np.array(self.side_pt(s, 1, 0)) - np.array(self.side_pt(s, 0, 0)); n = np.array([*ku, 0]) * (-1 if tyl else 1)
        def f(u0, u1, a0, a1):
            if u1 - u0 > 1e-3 and a1 - a0 > 1e-3: self.q(m, [P(u0, a0), P(u1, a0), P(u1, a1), P(u0, a1)], n)
        x = a
        for u0, u1, o0, o1 in self.otwory(s):
            if u1 <= a or u0 >= b: continue
            f(x, u0, z0, z1); f(u0, u1, z0, o0); f(u0, u1, o1, z1); x = u1
        f(x, b, z0, z1)
    def promenada(self):
        K = self.K; Zp = self.Z_PROM; UP = np.array([0, 0, 1.])
        for s, u, hw, typ in POKOJE:
            K.phase = "W" if s == "W" else "N"; ku = np.array(self.side_pt(s, 1, 0)) - np.array(self.side_pt(s, 0, 0)); k3 = np.array([*ku, 0]); wz = np.array(self.side_pt(s, 0, 1)) - np.array(self.side_pt(s, 0, 0)); b3 = np.array([*wz, 0])
            sh = przes(s); P = lambda d, w, z=0: (*self.side_pt(s, d + sh, u + w), Zp + z); D2 = DW - GR; H = 2.9 if sh else 2.45; pr = (-ku[1], ku[0])          # pr: w prawo dla patrzącego na ścianę z promenady
            def ob(m, d0, d1, w0, w1, z0, z1, **k): K.obox(m, P((d0 + d1) / 2, (w0 + w1) / 2)[:2], wz, abs(w1 - w0) / 2, abs(d1 - d0) / 2, Zp + z0, Zp + z1, **k)
            sc, po, su = {"GASTRO": ("Wn_Biala", "Wn_Posadzka", "Wn_Biala"), "WC": ("Wn_Plytka", "Wn_Posadzka", "Wn_Biala"), "RODZINNY": ("Wn_Arlekin", "Wn_Trawa", "Wn_Beton")}[typ]
            self.q(po, [P(DP, -hw, .012), P(DW, -hw, .012), P(DW, hw, .012), P(DP, hw, .012)], UP); self.q(sc, [P(DP, -hw), P(DP, hw), P(DP, hw, H), P(DP, -hw, H)], k3)
            for sg in (-1, 1): self.q(sc, [P(DP, sg * hw), P(D2, sg * hw), P(D2, sg * hw, H), P(DP, sg * hw, H)], -sg * b3)
            if typ == "RODZINNY":
                for i in range(5):                 # spód stopni widowni
                    a, b = DW - i * .8, DW - (i + 1) * .8; z = H - i * .1; self.q(su, [P(a, -hw, z), P(a, hw, z), P(b, hw, z), P(b, -hw, z)], -UP); self.q(su, [P(b, -hw, z - .1), P(b, hw, z - .1), P(b, hw, z), P(b, -hw, z)], k3)
                    if i % 2 == 0:
                        for w in (-1.3, 1.3): self.q("Wn_Swiatlo", [P(a - .35, w - .6, z - .02), P(a - .35, w + .6, z - .02), P(a - .45, w + .6, z - .02), P(a - .45, w - .6, z - .02)], -UP)
                for sg in (-1, 1): self.q(sc, [P(D2, sg * hw), P(DW, sg * hw), P(DW, sg * hw, H), P(D2, sg * hw, H)], -sg * b3)
                self.tab("SEKTOR RODZINNY", P(DW + .06, 0, H + .4), pr, 2.4, .6)
                for d, w in ((14.3, -1.5), (14.3, 1.5), (16.0, 1.7)):                     # niskie stoliki i krzesełka
                    K.tube("Wn_Biala", [P(d, w, 0), P(d, w, .55)], .04, 6); K.tube("Wn_Czerwona", [P(d, w, .55), P(d, w, .58), P(d, w, .581)], [.42, .42, .01], 14)
                    for q in (.6, 2.7, 4.8): K.tube("Wn_Biala", [P(d + .66 * math.cos(q), w + .66 * math.sin(q), 0), P(d + .66 * math.cos(q), w + .66 * math.sin(q), .32), P(d + .66 * math.cos(q), w + .66 * math.sin(q), .325)], [.13, .13, .01], 8)
                c = np.array(P(DP + .12, 0, 1.45)); R = lambda t, r: tuple(c + b3 * r * math.cos(t) + UP * r * math.sin(t))        # koło fortuny
                for i in range(12): a, b = i * math.pi / 6, (i + 1) * math.pi / 6; self.q("Wn_Czerwona" if i % 2 else "Wn_Biala", [R(a, .001), R(a, .7), R(b, .7), R(b, .001)], k3)
                K.tube("Profil", [R(i * math.pi / 12, .72) for i in range(25)], .03, 4); K.tube("Profil", [P(DP + .1, 0, 0), P(DP + .1, 0, 1.45)], .04, 5)
                continue
            self.q(su, [P(DP, -hw, H), P(DP, hw, H), P(D2, hw, H), P(D2, -hw, H)], -UP); self.mur(s, sc, u - hw, u + hw, D2 + sh, Zp, Zp + H, tyl=True)
            if typ == "GASTRO":
                for sg in (-1, 1): self.q("Panel_Jasny", [P(D2, sg * 1.5, 1.0), P(DW, sg * 1.5, 1.0), P(DW, sg * 1.5, 2.35), P(D2, sg * 1.5, 2.35)], -sg * b3)
                self.q("Panel_Jasny", [P(D2, -1.5, 2.35), P(DW, -1.5, 2.35), P(DW, 1.5, 2.35), P(D2, 1.5, 2.35)], -UP)
                ob("Wn_Biala", DW - .06, DW - .2, -1.5, 1.5, 2.08, 2.35, bottom=True); ob("Porecz", DW + .3, D2 - .35, -1.62, 1.62, .95, 1.0, bottom=True)     # podwinięta roleta, blat ze stali
                ob("Wn_Szara", D2 - .02, D2 - .5, -hw + .05, hw - .05, 0, .94)
                ob("Wn_Ciemna", DP + .02, DP + .72, .2, 1.5, 0, .9); ob("Wn_Czarny", DP + .08, DP + .66, .3, 1.4, .9, .97); ob("Wn_Szara", DP + .02, DP + .85, .1, 1.6, 1.9, 2.4, bottom=True)   # płyta grillowa i okap
                for w in (-1.95, -1.15): ob("Wn_Ciemna", DP + .02, DP + .66, w - .37, w + .37, 0, 2.0); self.q("Wn_Kuchnia", [P(DP + .67, w - .3, .15), P(DP + .67, w + .3, .15), P(DP + .67, w + .3, 1.85), P(DP + .67, w - .3, 1.85)], k3)     # lodówki
                ob("Wn_Szara", DP + .02, DP + .4, -.65, .05, 1.5, 1.54, bottom=True)
                for i in range(4): K.tube("Wn_Biala", [P(DP + .2, -.55 + i * .17, 1.54), P(DP + .2, -.55 + i * .17, 1.8)], .05, 8)
                for w in (-.9, -.7): K.tube("Porecz", [P(D2 - .1, w, 1.0), P(D2 - .1, w, 1.42), P(D2 + .08, w, 1.42), P(D2 + .08, w, 1.34)], .025, 6)       # nalewaki
                for w in (-1.0, 1.0): self.q("Wn_Swiatlo", [P(14.6, w - .3, H - .02), P(15.8, w - .3, H - .02), P(15.8, w + .3, H - .02), P(14.6, w + .3, H - .02)], -UP)
                self.tab("GASTRONOMIA", P(DW + .05, 0, 2.72), pr, 2.6, .5)
                for w in ((1.95,) if (s, round(u - 4.4, 1)) in SEKTORY else (-1.95,)): self.tab("MENU", P(DW + .05, w, 1.75), pr, .6, .8); K.tube("Profil", [P(DW + .05, w + x * .32, 1.75 + z * .42) for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1), (-1, -1))], .02, 4)
                if s != "W":
                    for w in (-1.3, 1.3): K.tube("Stal_Ciemna", [P(24.2, w, 0), P(24.2, w, .02), P(24.2, w, .03), P(24.2, w, 1.08)], [.24, .24, .035, .035], 10); K.tube("Ciemny", [P(24.2, w, 1.08), P(24.2, w, 1.12), P(24.2, w, 1.121)], [.36, .36, .01], 16)      # stoliki wysokie
                continue
            # toalety: męska po stronie w < 0, damska po w > 0
            for sg in (-1, 1): self.q(sc, [P(DP, sg * .05), P(D2, sg * .05), P(D2, sg * .05, H), P(DP, sg * .05, H)], sg * b3)
            for sg in (-1, 1):
                w0 = sg * hw / 2
                for x in (-.5, .5): self.q("Profil", [P(D2, w0 + x), P(DW, w0 + x), P(DW, w0 + x, 2.1), P(D2, w0 + x, 2.1)], -np.sign(x) * b3)
                self.q("Profil", [P(D2, w0 - .5, 2.1), P(DW, w0 - .5, 2.1), P(DW, w0 + .5, 2.1), P(D2, w0 + .5, 2.1)], -UP); K.tube("Profil", [P(DW + .02, w0 - .53), P(DW + .02, w0 - .53, 2.13), P(DW + .02, w0 + .53, 2.13), P(DW + .02, w0 + .53)], .045, 4)
                self.q("Brama", [P(DW + .07, w0 + sg * .56, .02), P(DW + .07, w0 + sg * 1.08, .02), P(DW + .07, w0 + sg * 1.08, 2.08), P(DW + .07, w0 + sg * .56, 2.08)], k3)      # skrzydło odchylone na ścianę
                self.tab("△" if sg < 0 else "○", P(DW + .05, w0, 2.42), pr, .7, .35)
                ob("Wn_Szara", D2 - .7, 14.9, sg * .06, sg * .52, .78, .86, bottom=True); self.q("Wn_Lustro", [P(D2 - .75, sg * .07, 1.1), P(14.95, sg * .07, 1.1), P(14.95, sg * .07, 1.95), P(D2 - .75, sg * .07, 1.95)], sg * b3)
                for d in (15.9, 15.2): K.tube("Wn_Biala", [P(d, sg * .29, .87), P(d, sg * .29, .885), P(d, sg * .29, .886)], [.17, .19, .01], 12); K.tube("Porecz", [P(d, sg * .1, .86), P(d, sg * .1, 1.03), P(d, sg * .24, 1.03)], .015, 5)
                for d in ((16.3, 15.6, 14.9) if sg < 0 else ()):
                    K.tube("Wn_Biala", [P(d, sg * (hw - .15), .55), P(d, sg * (hw - .17), .62), P(d, sg * (hw - .16), 1.15), P(d, sg * (hw - .06), 1.22)], [.06, .19, .16, .03], 10); self.q("Porecz", [P(d - .09, sg * (hw - .012), 1.34), P(d + .09, sg * (hw - .012), 1.34), P(d + .09, sg * (hw - .012), 1.46), P(d - .09, sg * (hw - .012), 1.46)], -sg * b3)
                    if d < 16: ob("Wn_Szara", d + .33, d + .36, sg * hw, sg * (hw - .42), .6, 1.4, bottom=True)
                f = 14.45; w1 = hw / 2                                                     # kabiny: ścianki, jedne drzwi uchylone
                ob("Wn_Szara", DP, f, sg * (w1 - .015), sg * (w1 + .015), .12, 2.05, bottom=True)
                for a, b in ((.06, .3), (1.0, w1 + .15), (hw - .3, hw)): ob("Wn_Szara", f - .02, f + .02, sg * a, sg * b, .12, 2.05, bottom=True)
                ob("Wn_Czerwona", f - .015, f + .015, sg * .31, sg * .99, .15, 2.0, bottom=True); ob("Wn_Czerwona", f, f + .66, sg * (hw - .33), sg * (hw - .30), .15, 2.0, bottom=True)
                w = sg * (w1 + hw) / 2; K.tube("Wn_Biala", [P(DP + .5, w, 0), P(DP + .5, w, .3), P(DP + .5, w, .42), P(DP + .5, w, .425)], [.11, .15, .2, .01], 12); ob("Wn_Biala", DP + .01, DP + .16, w - .2, w + .2, .4, .9, bottom=True)
                for d in (14.0, 15.9): self.q("Wn_Swiatlo", [P(d - .3, w0 - .12, H - .02), P(d + .3, w0 - .12, H - .02), P(d + .3, w0 + .12, H - .02), P(d - .3, w0 + .12, H - .02)], -UP)
            self.tab("WC", P(DW + .05, 0, 2.6), pr, 1.1, .55)

    # ---- trasy: [x, y, z] w układzie sceny; z orientacyjne (kamera i tak stoi na podłożu)
    def trasy(self):
        zr, T, Zp, X = self.zr, self.TREAD, self.Z_PROM, self.X; O = self.ORDER; Lf = lambda s: (-self.LEN[s], self.LEN[s]) if s in self.LEN else (0, math.pi / 2)
        out = {}; DR = 22.4; dr = lambda s: 19.4 if s == "W" else DR
        brama = {"W4": ("SE", 1, -1, [(31.63, -112), (31.63, -103.4)]), "W5": ("SW", -1, -1, [(-32.07, -112), (-32.07, -103.4)]), "W3": ("NE", 1, 1, [(14, 111), (14, 98.53), (30, 98.53)]), "W2": ("NW", -1, 1, [(-16, 111), (-16, 98.53), (-30, 98.53)])}
        for g, lista in BRAMY.items():
            if g == "W1": continue
            nar, sx, sy, start = brama[g]; start = start + [(33.8 * sx, sy * 98), (35.2 * sx, sy * 98)]
            zs = [0] * len(start); start += [(42.2 * sx, sy * 98), (43.2 * sx, sy * 98), (50.6 * sx, sy * 98), (53.5 * sx, sy * 93.5), (55.0 * sx, sy * 80.6)]; zs += [Zp / 2, Zp / 2, Zp, Zp, Zp]      # ostatni punkt: między słupami wieńca
            for S in lista:
                s, c = next(k for k, v in SEKTORY.items() if v == S); arc = s not in self.LEN; cu = math.pi / 4 if arc else c; ga = math.radians(50) if nar in ("NE", "SW") else math.radians(40)
                cel = [(nar, ga)]; i, j = O.index(nar), O.index(s); d_ccw, d_cw = (j - i) % 8, (i - j) % 8; kr = 1 if d_ccw <= d_cw else -1; k = i; u = ga
                while True:                        # wzdłuż pierścienia do osi wejścia
                    si = O[k % 8]; a, b = Lf(si); kon = cu if k % 8 == j else (b if kr > 0 else a); m = max(1, math.ceil(abs(kon - u) * (1 if si in self.LEN else self.RC + DR) / 4)); cel += [(si, u + (kon - u) * q / m) for q in range(1, m + 1)]
                    if k % 8 == j: break
                    k += kr; a, b = Lf(O[k % 8]); u = a if kr > 0 else b
                if S == "H3":                      # obok klatki gości: zewnętrznym pasem promenady
                    szer = [(self.side_pt(a, 25.0, b)) for a, b in cel if a == "NW" or b > 14.5] + [self.side_pt("N", 25.0, 12.8), self.side_pt("N", DR, 12.6), self.side_pt("N", DR, 9.5)]
                else:
                    if s == "W": e = next(i for i, q in enumerate(cel) if q[0] == "W"); cel.insert(e, ("W", math.copysign(51.3, cel[e][1])))      # do korytarza przed ścianą budynku
                    szer = [self.side_pt(a, dr(a), b) for a, b in cel]
                pts = [(*p, z) for p, z in zip(start, zs)] + [(*p, Zp) for p in szer]; P = lambda d, w, z: self.P(s, 0 if arc else c, d, w, z)
                if arc: R = 14; bw = lambda q: (self.RC + q * T) * math.sin(self.beta[s, 1] + .6 / (self.RC + q * T)); pts += [P(20.5, 0, Zp), P(9.15, 0, Zp), P(9.15, 3.9, Zp), P(9.95, 4.7, zr(11)), *(P(q * T + .2, bw(q), zr(q)) for q in (12, 13, 14)), P(R * T + .15, bw(R) + 1.6, zr(R))]
                else: R = 5; pts += [P(17.5 + przes(s), .07, Zp), P(9.1, .07, Zp), P(R * T + .2, .07, zr(R)), P(R * T + .18, 3.2, zr(R))]
                out[S] = {"brama": g, "p": [[round(float(v), 2) for v in q] for q in pts], "rzad": R + 1}
        N = lambda u, d, z: (*self.side_pt("N", d, u), z); u8 = np.array((10.4, 4.5)) / math.hypot(10.4, 4.5); w1 = np.array((-57.6, 86.0)) + u8 * 6.025; n1 = np.array((u8[1], -u8[0])); f = lambda b: (*(w1 + n1 * b), 0); R = 5
        pts = [(-66, 99, 0), f(-5), f(1.6), (-44, 89.0, 0), (-39.5, 89.0, 0), (-37, 87.3, 0), (-20, 87.3, 0), N(14.6, 25.4, 0), N(14.6, 21.6, 0), N(16.9, 21.6, 0), N(25.5, 21.6, Zp), N(26.6, 21.9, Zp), N(28.57, 22.3, Zp), N(28.57, 20.5, Zp), N(28.57, 9.1, Zp), N(28.5, R * T + .2, zr(R)), N(25.3, R * T + .18, zr(R))]
        out["H4"] = {"brama": "W1", "p": [[round(float(v), 2) for v in q] for q in pts], "rzad": R + 1}
        Sk = lambda d, a: (*self.side_pt("SE", d, math.radians(a)), 0); out["SKLEP"] = {"brama": "PARTER", "p": [[round(float(v), 2) for v in q] for q in [(66, -104, 0), Sk(30, 23.6), Sk(26, 21.9), Sk(21.6, 21.9), Sk(20.2, 20.6), Sk(17.2, 21.4), Sk(16.4, 21.9)]]}
        L_ = lambda s, d, u, z=Zp: (*self.side_pt(s, d, u), z); luk = lambda s, d, a, b: [L_(s, d, math.radians(a + (b - a) * i / 6)) for i in range(7)]; zap = lambda l: [[round(float(v), 2) for v in q] for q in l]
        st = lambda sx: [(31.63 * sx, -112, 0), (31.63 * sx, -103.4, 0), (33.8 * sx, -98, 0), (35.2 * sx, -98, 0), (42.2 * sx, -98, Zp / 2), (43.2 * sx, -98, Zp / 2), (50.6 * sx, -98, Zp), (53.5 * sx, -93.5, Zp), (55.0 * sx, -80.6, Zp)]
        wc = lambda s, u, hw: [L_(s, d, u - hw / 2) for d in (21.6, 19.4, 18.1, 19.4, 21.6)]
        out["PROMENADA"] = {"brama": "PROMENADA", "p": zap(st(1) + luk("SE", 22.4, 50, 90) + [L_("E", 22.0, -47), L_("E", 21.7, -42.6), *wc("E", -35.5, 2.7), L_("E", 22.4, -28.2), L_("E", 21.7, -23.8), L_("E", 22.4, 0), L_("E", 22.4, 28.2), L_("E", 21.7, 37.6), L_("E", 18.6, 37.6)])}
        out["OBWÓD"] = {"brama": "PROMENADA", "p": zap(st(-1) + luk("SW", 22.4, 50, 90) + [L_("S", 22.4, -28), L_("S", 22.4, 28)] + luk("SE", 22.4, 0, 90) + [L_("E", 22.4, -48), L_("E", 22.4, 48)] + luk("NE", 22.4, 0, 90) + [L_("N", 22.4, 28 * -1), L_("N", 22.4, 0)])}
        t_ = lambda d: (*self.P("NE", 0, d, 0), 0); out["WJAZD"] = {"brama": "PARTER", "p": [[round(float(v), 2) for v in q] for q in [t_(38), t_(22), t_(11), t_(-1.5), t_(-9), (18, 30, 0)]]}
        D = lambda *l: [[round(X(d), 2), y, z] for d, y, z in l]; pietro = lambda a, b: [(30.2, -10.3, a), (31, -10.3, a), (34.3, -10.3, (a + b) / 2), (35, -10.3, (a + b) / 2), (35, -12.1, (a + b) / 2), (34.3, -12.1, (a + b) / 2), (31, -12.1, b), (30.2, -12.1, b)]
        out["VIP"] = {"brama": "VIP", "p": D((46, 1.7, 0), (36.5, 1.7, 0), (33, 1.7, 0), (28.6, 1.7, 0), (28.2, -10.3, 0), *pietro(0, 3.56), *pietro(3.56, Z2), (28.4, -11, Z2), (27, -5, Z2), (23.5, 0, Z2), (20, 5.5, Z2), (17.4, 7.5, Z2), (14, 7.5, Z2), (12.4, 6.2, Z2), (12.3, 0.2, Z2))}
        out["SKYBOX"] = {"brama": "SKYBOX", "p": D((46, -16.1, 0), (36.5, -16.1, 0), (33, -15.6, 0), (28.2, -15, 0), (28.2, -10.3, 0), *pietro(0, 3.56), *pietro(3.56, Z2), *pietro(Z2, Z3), (27.4, -11, Z3), (27.4, 6, Z3), (30, 9, Z3), (27.4, 12, Z3), (27.3, 15.95, Z3), (24.9, 15.95, Z3), (21.05, 15.85, Z3), (21.0, 13.6, Z3), (19.95, 13.6, Z3), (19.9, 12.7, Z3))}
        out["TUNEL"] = {"brama": "VIP", "p": D((36.5, 1.7, 0), (33, 1.7, 0), (28, 1.2, 0), (24.5, 0, 0), (14.65, 0, 0), (14.65, 4.2, 0), (14.65, 0, 0), (3, 0, 0), (-4, 0, 0), (-16, -4, 0))}
        return out
