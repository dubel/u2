"""Siatki zbierane po kluczu (faza, materiał); AO/przesłonięcie nieba na wierzchołek liczone promieniami (BVH Blendera)."""
import math, os
from collections import defaultdict
import numpy as np

SMOOTH = {"Palak", "Stal", "Membrana", "Lej"}
NO_AO = {"Membrana", "Szklo_Dach", "Szklo_Okno"}            # przepuszczają światło; nie zasłaniają nieba w pełni

class Kit:
    def __init__(self):
        self.v = defaultdict(list); self.f = defaultdict(list); self.uv = defaultdict(list); self.phase = "N"
    def key(self, m): return f"{self.phase}_{m}"
    def poly(self, m, pts, uvs=None):
        assert all(len(p) == 3 for p in pts), (m, pts); k = self.key(m); b = len(self.v[k]); self.v[k].extend(tuple(map(float, p)) for p in pts)
        self.f[k].append(tuple(range(b, b + len(pts)))); self.uv[k].extend(uvs if uvs else [(0, 0)] * len(pts))
    def quad(self, m, a, b, c, d, size=4.0, uv=False):
        """czworokąt podzielony na pola <= size (AO na wierzchołek); a->b->c->d przeciwnie do wskazówek od strony widza"""
        a, b, c, d = (np.array(p, float) for p in (a, b, c, d))
        lu = max(np.linalg.norm(b - a), np.linalg.norm(c - d)); lv = max(np.linalg.norm(d - a), np.linalg.norm(c - b))
        if lu < 1e-4 or lv < 1e-4: return
        nu, nv = max(1, math.ceil(lu / size)), max(1, math.ceil(lv / size))
        P = lambda i, j: (a * (1 - i / nu) + b * (i / nu)) * (1 - j / nv) + (d * (1 - i / nu) + c * (i / nu)) * (j / nv)
        for i in range(nu):
            for j in range(nv):
                q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
                self.poly(m, [P(*x) for x in q], [(x[0] / nu * (lu if uv != "unit" else 1), x[1] / nv * (lv if uv != "unit" else 1)) for x in q] if uv else None)
    def prism(self, m, foot, z0, z1, top=True, bottom=False, size=4.0, sides=None):
        """bryła na obrysie (przeciwnie do wskazówek); z0/z1 liczby albo listy wysokości na wierzchołek"""
        n = len(foot); z0 = z0 if hasattr(z0, "__len__") else [z0] * n; z1 = z1 if hasattr(z1, "__len__") else [z1] * n
        if sum(foot[i][0] * foot[(i + 1) % n][1] - foot[(i + 1) % n][0] * foot[i][1] for i in range(n)) < 0: foot, z0, z1 = foot[::-1], z0[::-1], z1[::-1]
        for i in range(n):
            j = (i + 1) % n
            self.quad(sides or m, (*foot[i], z0[i]), (*foot[j], z0[j]), (*foot[j], z1[j]), (*foot[i], z1[i]), size)
        if top:
            if n == 4: self.quad(m, *[(*foot[i], z1[i]) for i in range(4)], size)
            else: self.poly(m, [(*foot[i], z1[i]) for i in range(n)])
        if bottom: self.poly(m, [(*foot[i], z0[i]) for i in range(n)][::-1])
    def box(self, m, x0, x1, y0, y1, z0, z1, **k): self.prism(m, [(x0, y0), (x1, y0), (x1, y1), (x0, y1)], z0, z1, **k)
    def obox(self, m, c, ux, hx, hy, z0, z1, **k):
        """prostopadłościan obrócony: środek c, oś ux, półwymiary"""
        ux = np.array(ux, float); ux /= np.linalg.norm(ux); uy = np.array([-ux[1], ux[0]]); c = np.array(c, float)
        self.prism(m, [tuple(c + sx * hx * ux + sy * hy * uy) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))], z0, z1, **k)
    def tube(self, m, pts, r, n=8, caps=False):
        pts = [np.array(p, float) for p in pts]; k = self.key(m); rings = []
        for i, p in enumerate(pts):
            d = pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]; L = np.linalg.norm(d); assert L > 1e-6, ("rurka zawraca w punkcie", m, pts); d /= L      # NaN zawiesza liczenie AO
            h = np.array([0, 0, 1.0]) if abs(d[2]) < .95 else np.array([1.0, 0, 0]); s = np.cross(d, h); s /= np.linalg.norm(s); t = np.cross(s, d)
            b = len(self.v[k]); rr = r[i] if hasattr(r, "__len__") else r
            for a in range(n):
                q = 2 * math.pi * a / n; self.v[k].append(tuple(p + rr * (math.cos(q) * s + math.sin(q) * t))); self.uv[k].append((0, 0))
            rings.append(b)
        for i in range(len(pts) - 1):
            for a in range(n):
                c = (a + 1) % n; self.f[k].append((rings[i] + c, rings[i] + a, rings[i + 1] + a, rings[i + 1] + c))

# ---- przesłonięcie nieba ----
_S = None
def _dirs(n=40):
    g = math.pi * (3 - math.sqrt(5)); o = []
    for i in range(n):
        u = (i + .5) / n; r = math.sqrt(u); o.append((r * math.cos(i * g), r * math.sin(i * g), math.sqrt(1 - u)))
    return o
def _work(rng):
    from mathutils import Vector
    solid, veil, P, N, D, W = _S; out = np.empty(rng[1] - rng[0], "f4")
    for q, i in enumerate(range(*rng)):
        n = Vector(N[i]); p = Vector(P[i]) + n * .06
        h = Vector((0, 0, 1)) if abs(n.z) < .9 else Vector((1, 0, 0)); s = n.cross(h).normalized(); t = n.cross(s); v = 0.0
        for a, b, c in D:
            d = s * a + t * b + n * c
            if W[i]: h1 = solid.ray_cast(p, d, 4.5)[3]; v += .24 * (1.0 if h1 is None else (h1 / 4.5) ** .6); continue
            hit = solid.ray_cast(p, d, 90.0)
            if hit[0] is None:
                e = 1.0 if d.z > -.02 else .30                       # niebo / odbicie od gruntu
                if d.z > 0 and veil.ray_cast(p, d, 120.0)[0] is not None: e *= .42   # przez membranę
                v += e
            else: v += .30 * min(1.0, hit[3] / 14.0)                # odbicie od jasnego betonu: im dalej, tym więcej światła
        out[q] = v / len(D)
    return out
def occlusion(kit):
    global _S
    import multiprocessing as mp
    from mathutils.bvhtree import BVHTree
    sv, sf, vv, vf = [], [], [], []
    for k in kit.v:
        m = k.split("_", 1)[1]; V, F = (vv, vf) if m in NO_AO else (sv, sf)
        if m.startswith(("Kolizja", "Tr_Siatka", "Tr_Plot", "Tr_Pleksi", "Pl_Prety")): continue
        if m in ("Siatka", "Siatka_Drobna", "Kolizja", "Kolizja_Hale", "At_Stal", "Oznak_Biale", "Oznak_Niebieskie", "Ogrodzenie", "Tablice", "Herb", "Herb_Tlo", "Napis_Stadion"): continue
        b = len(V); V.extend(kit.v[k]); F.extend(tuple(i + b for i in f) for f in kit.f[k])
    solid, veil = BVHTree.FromPolygons(sv, sf), BVHTree.FromPolygons(vv, vf)
    P, N, back = [], [], []; seen = {}
    W = []                                                       # wnętrza (Wn_*): zamiast nieba krótki zasięg, ciemne kąty i styki
    for k in kit.v:
        if "_Oznak" in k: continue                               # farba na ziemi: bez liczenia
        wn = "_Wn_" in k; V = np.array(kit.v[k])
        for fi, f in enumerate(kit.f[k]):
            q = V[list(f)]; c = q.mean(0); n = np.cross(q[1] - q[0], q[2] - q[0]) if len(f) > 3 and np.linalg.norm(q[1] - q[0]) > 1e-6 else np.cross(q[1] - q[0], q[-1] - q[0])
            L = np.linalg.norm(n); n = n / L if L > 1e-9 else np.array([0, 0, 1.0])
            for vi, p in zip(f, q):
                s = p + (c - p) * .12; kk = (*np.round(s, 1), *np.round(n, 1), wn); i = seen.get(kk)
                if i is None: i = seen[kk] = len(P); P.append(tuple(s)); N.append(tuple(n)); W.append(wn)
                back.append((k, vi, i))
    _S = (solid, veil, P, N, _dirs(), W); n = len(P); st = 1500
    with mp.get_context("fork").Pool(max(2, os.cpu_count() - 4)) as pool: R = np.concatenate(pool.map(_work, [(i, min(n, i + st)) for i in range(0, n, st)]))
    acc = {k: np.zeros((len(kit.v[k]), 2)) for k in kit.v}
    for k, vi, i in back: acc[k][vi] += (R[i], 1)
    print("AO: próbek", n)
    return {k: np.ones(len(a)) if "_Oznak" in k else a[:, 0] / np.maximum(a[:, 1], 1) for k, a in acc.items()}
