"""Położenie każdego krzesełka według planu miejsc klubu (tools/miejsca.txt): sektor, rząd i numer jak na bilecie.
t: współrzędna wzdłuż rzędu na trybunie prostej (jak u w side_pt), poza jej końcem przechodzi w łuk. W planie numery rosną przeciwnie do t."""
import math, os, re
P0, POL = .557, math.pi / 4                         # rozstaw krzesełek: 30 miejsc i przejścia na 18,8 m sektora
PLIK = os.path.join(os.path.dirname(os.path.abspath(__file__)), "miejsca.txt")
# sektor: (trybuna, oś wejścia w modelu, oś w jednostkach planu)
PROSTE = {"F1": ("E", -47, 69.8), "F2": ("E", -28.2, 36.8), "F3": ("E", -9.4, 4), "F4": ("E", 9.4, -29), "F5": ("E", 28.2, -62), "F6": ("E", 47, -95),
          "H1": ("N", -28.5, 44), "H2": ("N", -9.5, 11), "H3": ("N", 9.5, -22), "H4": ("N", 28.5, -55), "D1": ("S", -28.5, 55.3), "D2": ("S", -9.5, 22.3), "D3": ("S", 9.5, -10.7), "D4": ("S", 28.5, -43.7),
          "B1": ("W", -46.7, 94.5), "B2": ("W", -28.5, 59.5), "B3": ("W", 28.5, -34.5), "B4": ("W", 46.7, -69.5)}
LUKI = {"G1": ("NE", -37.2, -36.7), "A1": ("NW", 35.5, 35.5), "C1": ("SW", -14.8, -13.7), "E1": ("SE", 19.7, 20.2)}      # oś w planie: rzędy pod wejściem, nad wejściem
SASIAD = {("NE", -1): "F6", ("NE", 1): "H1", ("NW", 1): "B1", ("SW", -1): "B4", ("SW", 1): "D1", ("SE", -1): "D4", ("SE", 1): "F1"}      # sektor prosty za końcem łuku: -1 przy u = 0
def wczytaj():
    out = {}
    for l in open(PLIK, encoding="utf-8"):
        if l.startswith("#") or not l.strip(): continue
        n, *R = l.strip().split("; "); out[n] = {}
        for q in R:
            rr, b = q.split(": "); a = [int(v) for v in rr.split("-")]; ciagi = [(float(x), int(y), int(z)) for x, y, z in re.findall(r"(-?[\d.]+)\*(\d+)#(\d+)", b)]
            for r in range(a[0], a[-1] + 1): out[n][r] = ciagi
    return out
PLAN = wczytaj(); SEKTORY = list(PLAN)
def idx(sek, r): return r - 2 if sek in ("A1", "C1", "B1", "B2", "B3", "B4") else r - 1      # etap 2015 ma o jeden rząd więcej na dole, a w łukach także na górze

class Uklad:
    def __init__(self, RC, TREAD, LEN, ORDER, przeszkody, kat_h4):
        self.__dict__.update(locals()); self.alfa, self.beta = {}, {}      # (łuk, koniec, góra?) i (łuk, koniec): kąty przejść
        for k, s in SASIAD.items(): self.dopasuj(k, s)
    def ds(self, r): return r * self.TREAD + (.27 if r == 29 else .48)
    def krawedz(self, o): return .18 + P0 * (o - .5)
    def zewn(self, sek, r):
        """ciąg sektora prostego sięgający w łuk: (początek od osi wejścia, liczba)"""
        s, c, wc = PROSTE[sek]; zn = 1 if c > 0 else -1; L = [(min(abs(w - wc), abs(w + n - 1 - wc)), n) for w, n, _ in PLAN[sek].get(r, []) if (wc - (w + (n - 1) / 2)) * zn > 0 and not w < wc < w + n - 1]
        return max(L) if L else None
    def dopasuj(self, k, sek):
        """przejścia w łuku (kąt a + b / R; w dole prawie równoległe do trybuny prostej) takie, żeby krzesełka z planu były jak najmniej ściśnięte"""
        luk, kon = k; lsek = next(n for n, v in LUKI.items() if v[0] == luk); s, c, _ = PROSTE[sek]; L = self.LEN[s] - abs(c); RC = self.RC; W = {0: [], 1: []}
        for r in range(1, 32):
            i = idx(sek, r); z = self.zewn(sek, r)
            if z: W[i >= 11].append(("p", RC + self.ds(i), self.krawedz(z[0]), z[1]))
            i = idx(lsek, r); C = sorted(PLAN[lsek].get(r, []))
            if not C: continue
            R = RC + self.ds(i); wc = LUKI[lsek][1 + (i >= 11)]
            if i < 11: C = [q for q in C if (wc - q[0] - (q[1] - 1) / 2) * kon > 0]; W[0] += [("d", R, 0, q[1]) for q in C]
            else:
                W[1].append(("g", R, 0, (C[0] if kon > 0 else C[-1])[1])); sr = C[1:] if lsek == "A1" else C[1:-1]
                if i >= 16 and lsek != "A1": W[1].append(("s", R, 0, max(abs(w + (-.5 if kon > 0 else n - .5) - wc) for w, n, _ in sr)))
        def ocena(w, a, b, c0=0):
            t, R, e, n = w; m = {"p": L + a * R + c0 - .3 - e, "d": R * (POL - a) - c0 - .3 - self.tunel(R), "g": R * (POL - a - b) - 1.5, "s": b * R - .05}[t]; return min(1, m / (n * P0))
        siatka = [i / 200 for i in range(8, 100)]
        dol = max(((a, c0 / 10) for a in [i / 100 for i in range(-10, 40)] for c0 in range(0, 51, 2)), key=lambda q: (round(min(ocena(w, q[0], 0, q[1]) for w in W[0]), 2), sum(ocena(w, q[0], 0, q[1]) for w in W[0]))); self.alfa[k, 0] = dol
        a, b = max(((a, b) for a in siatka for b in (siatka if luk != "NW" else [.30]) if a + b < .75), key=lambda q: (min(ocena(w, *q) for w in W[1]), sum(ocena(w, *q) for w in W[1])))
        self.alfa[k, 1], self.beta[k] = (a, 0), b; print("PRZEJSCIA", k, sek, "dół %.3f + %.1f/R góra %.3f środek %.3f" % (*dol, a, b), "ścisk %.2f %.2f" % (min(ocena(w, dol[0], 0, dol[1]) for w in W[0]), min(ocena(w, a, b) for w in W[1])))
    def kat(self, k, gora, R): a, b = self.alfa[k, gora]; return a + b / R
    def tunel(self, R): return R * math.asin(min(.8, 4.45 / R))
    def granica(self, sek, zn, R, gora):
        """odległość od osi wejścia do najbliższego przejścia po stronie zn"""
        s, c, _ = PROSTE[sek]; B = [abs(u - c) - h for u, h in self.przeszkody[s] if (u - c) * zn > 0]
        if B: return min(B)
        luk, kon = next(((a, k) for (a, k), v in SASIAD.items() if v == sek), ("NW", -1)); a = self.kat_h4(R) if sek == "H4" else self.kat((luk, kon), gora, R); return self.LEN[s] - abs(c) + a * R - .3
    def miejsca(self):
        """(strona, t lub kąt, rząd modelu, sektor, rząd, numer)"""
        out = []
        for sek, (s, c, wc) in PROSTE.items():
            for r, C in PLAN[sek].items():
                i = idx(sek, r); R = self.RC + self.ds(i)
                for w, n, nr in C:
                    o = [w + k - wc for k in range(n)]; zn = -1 if o[n // 2] > 0 else 1; lim = self.granica(sek, zn, R, i >= 11)
                    if o[0] < 0 < o[-1] or (sek == "H4" and i >= 11 and zn > 0): f = min(1, lim / (.18 + P0 * (max(abs(x + q - wc) for x, m, _ in C for q in (0, m - 1) if sek == "H4" and x < wc or x == w) + .5))); T = [-P0 * v * (f if v * zn < 0 else 1) for v in o]
                    else:
                        e = self.krawedz(min(map(abs, o))) if not (sek == "H4" and zn > 0) else .9; p = min(P0, (lim - e) / n); T = [zn * (e + p * (abs(v) - min(map(abs, o)) + .5)) for v in o]
                    out += [(*self.punkt(s, c + t, R), i, sek, r, nr + k) for k, t in enumerate(T)]
        for sek, (luk, w0, w1) in LUKI.items():
            for r, C in PLAN[sek].items():
                i = idx(sek, r); R = self.RC + self.ds(i); C = sorted(C)
                for j, (w, n, nr) in enumerate(C):
                    wc = w1 if i >= 11 else w0; zn = 1 if w + (n - 1) / 2 < wc else -1; k_ = (luk, zn); skr = i >= 11 and (j == 0 or (j == len(C) - 1 and sek != "A1"))
                    if i < 11: e = self.tunel(R); p = min(P0, (R * (POL - self.kat(k_, 0, R)) - .3 - e) / n); T = [zn * (e + p * (q + .5)) for q in (range(n)[::-1] if zn > 0 else range(n))]
                    elif skr: e = R * (POL - self.kat(k_, 1, R)) - .3; p = min(P0, (e - R * self.beta[k_] - 1.2) / n); T = [zn * (e - p * (q + .5)) for q in (range(n) if zn > 0 else range(n)[::-1])]
                    elif i < 16: T = [zn * (2.95 + P0 * (q + .5)) for q in (range(n)[::-1] if zn > 0 else range(n))]
                    elif sek == "A1": T = [R * self.beta[luk, 1] - .05 - P0 * (q + .5) for q in range(n)]
                    else: h = max(abs(C[1][0] - .5 - wc), abs(C[-2][0] + C[-2][1] - .5 - wc)); p = min(P0, (R * min(self.beta[luk, 1], self.beta[luk, -1]) - .05) / h); T = [-p * (w + q - wc) for q in range(n)]
                    out += [(luk, POL + t / R, i, sek, r, nr + q) for q, t in enumerate(T)]
        for r, C in PLAN["VIP"].items():
            for w, n, nr in C: o = w + (n - 1) / 2 - 12.5; cs = math.copysign((0, 6.25, 12.85)[round(abs(o) / 9.75)], o); out += [("W", -cs - P0 * (k - (n - 1) / 2), r - 1, "VIP", r, nr + k) for k in range(n)]
        for w, n, nr in PLAN["D5"][1]: out += [("S", -(w + k * 1.343 - 5.8) * .5757, 28, "D5", 1, nr + k) for k in range(n)]
        return out
    def punkt(self, s, t, R):
        L = self.LEN[s]; i = self.ORDER.index(s)
        if t > L: return self.ORDER[(i + 1) % 8], (t - L) / R
        if t < -L: return self.ORDER[i - 1], math.pi / 2 + (t + L) / R
        return s, t
