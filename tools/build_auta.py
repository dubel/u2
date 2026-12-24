"""Auta z modeli Sketchfab (CC BY 4.0, autorzy w docs/CREDITS.md): zrodla/auta/*.glb -> public/assets/auta.glb, auta.webp, auta_maska.webp.
python3 tools/build_auta.py     (uruchamia Blendera osobno dla każdego modelu; oryginały nie trafiają do repo)
Każde auto: przód w +X, spód kół na 0, metry, bez wnętrza i ścian niewidocznych z zewnątrz, trzy poziomy szczegółów (nazwa_0..2).
Kolor wierzchołka: R klasa / 7 (0 nadwozie, 1 szyba, 2 reflektor, 3 lampa tylna, 4 koło, 5 tablica), G przesłonięcie nieba. Osie kół w extras.
Atlas: pole na model; piksele lakieru zapisane jako jasność względna (0,5 liniowo = lakier wzorcowy), maska lakieru osobno (barwi je kolor egzemplarza)."""
import json, math, os, struct, subprocess, sys
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); SRC = ROOT + "/zrodla/auta/"; TMP = ROOT + "/build/auta/"; OUT = ROOT + "/public/assets/"
# długość rzeczywista, kierunek przodu w pliku, promień koła, środek reflektora (z, pół wysokości, |y| od, do), wysokość tablic z przodu i z tyłu
MODELE = {
    "octavia": (4.69, "-x", .325, (.71, .07, .45, .88), .407, .79), "passat": (4.77, "-x", .33, (.71, .08, .42, .88), .486, .543),
    "logan": (4.35, "+x", .305, (.77, .11, .42, .92), .523, .512), "duster": (4.34, "+x", .345, (.85, .10, .38, .88), .597, .876),
    "a4": (4.73, "-y", .33, (.68, .06, .60, .92), .46, .785), "astra": (4.25, "-y", .315, (.67, .09, .52, .84), .41, .427),
    "e46": (4.47, "-y", .315, (.65, .07, .46, .84), .428, .765), "golf": (3.99, "+x", .29, (.72, .12, .42, .85), .47, .86)}
POLA = {"logan": (0, 0), "duster": (1, 0), "a4": (2, 0), "astra": (3, 0), "e46": (0, 1), "golf": (1, 1), "paleta": (2, 1)}; BOK = 768; KOL, RZ = 4, 2
PALETA = {"lakier": (.5, .5, .5), "czarny": (.018, .018, .02), "szyba": (.012, .016, .018), "chrom": (.42, .43, .44), "opona": (.02, .02, .021), "czerwony": (.42, .012, .012), "lampa": (.72, .74, .76), "pomarancz": (.7, .2, .02)}
PLASKIE = {"octavia": {"material": "czarny", "material_1": "czarny", "material_2": "lakier", "material_3": "chrom", "material_4": "czarny", "material_5": "chrom", "material_6": "szyba", "material_7": None, "material_8": "lampa", "material_9": "czerwony"},
           "passat": {"material": "lakier", "material_1": "chrom", "material_2": "chrom", "material_3": "szyba", "material_4": None, "material_5": "czarny", "material_6": "lampa", "material_7": "czerwony", "material_8": "czarny", "material_9": "opona"}}
TABLICE = ["EL 7K908", "EL 442WU", "ELW 19XF", "EPA 6R31", "EL 5ST76", "EZG 80CN", "EL 1V263", "EBE 45PJ"]        # zmyślone numery z łódzkimi wyróżnikami
LODY = (7000, 2200, 420)

def uv_pola(pole, u, v):                                    # v od dołu, jak w Blenderze; margines pół piksela
    c, r = POLA[pole]; return (c + min(max(u, .001), .999)) / KOL, 1 - (r + 1 - min(max(v, .001), .999)) / RZ
def uv_palety(nazwa): i = list(PALETA).index(nazwa); return uv_pola("paleta", (i + .5) / 8, 1 - 1 / 16)
def uv_tablicy(i, u, v): return uv_pola("paleta", (i % 2 + u) / 2, 1 - (1 + (i // 2) + 1 - v) / 8 * .98 - .01)

def atlas():
    from PIL import Image, ImageDraw, ImageFont
    import io
    lin = lambda s: np.where(s <= .04045, s / 12.92, ((s + .055) / 1.055) ** 2.4); srgb = lambda l: np.where(l <= .0031308, l * 12.92, 1.055 * np.clip(l, 0, 1) ** (1 / 2.4) - .055)
    A = np.zeros((RZ * BOK, KOL * BOK, 3), np.float32); M = np.zeros((RZ * BOK, KOL * BOK), np.float32)
    for n, (c, r) in POLA.items():
        if n == "paleta": continue
        b = open(SRC + n + ".glb", "rb").read(); L = struct.unpack("<I", b[12:16])[0]; j = json.loads(b[20:20 + L]); v = j["bufferViews"][j["images"][0]["bufferView"]]; s = 28 + L + v.get("byteOffset", 0)
        a = np.asarray(Image.open(io.BytesIO(b[s:s + v["byteLength"]])).convert("RGB").resize((BOK, BOK), Image.LANCZOS), np.float32) / 255; R, G, B = a[..., 0], a[..., 1], a[..., 2]; hi, lo = a.max(-1), a.min(-1); nas = (hi - lo) / np.maximum(hi, .02)
        st = lambda x, p, q: np.clip((x - p) / (q - p), 0, 1)
        m = {"logan": st(B - R, .12, .25) * st(B, .15, .28), "duster": st(R - B, .25, .4) * st(G, .25, .35), "a4": st(hi, .38, .52) * st(.22 - nas, 0, .08), "astra": st(hi, .36, .50) * st(.24 - nas, 0, .08),
             "e46": st(hi, .44, .5) * st(.70 - hi, 0, .06) * st(.12 - nas, 0, .05), "golf": st(hi, .72, .84) * st(.12 - nas, 0, .05)}[n]
        l = lin(a); jas = l @ np.array([.2126, .7152, .0722], np.float32); ref = np.median(jas[m > .9]); w = np.clip(jas / ref * .5, 0, 1); l = l * (1 - m[..., None]) + w[..., None] * m[..., None]
        A[r * BOK:(r + 1) * BOK, c * BOK:(c + 1) * BOK] = srgb(l); M[r * BOK:(r + 1) * BOK, c * BOK:(c + 1) * BOK] = m
    im = Image.new("RGB", (BOK, BOK), (90, 90, 90)); d = ImageDraw.Draw(im); mk = np.zeros((BOK, BOK), np.float32); e = BOK // 8
    for i, (k, v) in enumerate(PALETA.items()): d.rectangle([i * e, 0, (i + 1) * e, e], fill=tuple(int(round(float(q) * 255)) for q in srgb(np.array(v)))); mk[:e, i * e:(i + 1) * e] = k == "lakier"
    f = ImageFont.truetype("/usr/share/fonts/liberation/LiberationSansNarrow-Bold.ttf" if os.path.exists("/usr/share/fonts/liberation/LiberationSansNarrow-Bold.ttf") else "/usr/share/fonts/liberation/LiberationSans-Bold.ttf", 76)
    for i, t in enumerate(TABLICE):                         # tablica w czarnej ramce, pole 0,62 x 0,16 m
        x, y = (i % 2) * BOK // 2, e + (i // 2) * e; d.rectangle([x, y, x + BOK // 2, y + e], fill=(18, 18, 19)); d.rounded_rectangle([x + 22, y + 12, x + BOK // 2 - 22, y + e - 13], 7, fill=(236, 238, 236)); d.rectangle([x + 25, y + 15, x + 56, y + e - 16], fill=(20, 62, 150))
        d.text((x + 41, y + e - 32), "PL", font=f.font_variant(size=20), fill=(245, 245, 245), anchor="mm"); w = f.getlength(t); q = Image.new("L", (int(w) + 4, 90), 0); ImageDraw.Draw(q).text((2, 45), t, font=f, fill=255, anchor="lm"); q = q.resize((286, 90)); im.paste((22, 22, 24), (x + 64, y + e // 2 - 45), q)
    c, r = POLA["paleta"]; A[r * BOK:(r + 1) * BOK, c * BOK:(c + 1) * BOK] = np.asarray(im, np.float32) / 255; M[r * BOK:(r + 1) * BOK, c * BOK:(c + 1) * BOK] = mk
    im = Image.fromarray((A * 255 + .5).clip(0, 255).astype(np.uint8)); im.save(OUT + "auta.webp", quality=88, method=6); Image.fromarray((M * 255).astype(np.uint8)).resize((KOL * BOK // 2, RZ * BOK // 2), Image.BOX).save(OUT + "auta_maska.webp", quality=80, method=6); np.save(TMP + "maska.npy", M)
    np.save(TMP + "kolor.npy", A)

def model(n):                                               # w Blenderze
    import bpy, bmesh
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    dl, przod, rk, (lz, ldz, ly0, ly1), tz0, tz1 = MODELE[n]; maska, kolor = np.load(TMP + "maska.npy"), np.load(TMP + "kolor.npy")
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=SRC + n + ".glb"); dg = bpy.context.evaluated_depsgraph_get()
    V, F = [], []                                           # F: (wierzchołki, uv w atlasie, materiał)
    for o in list(bpy.data.objects):
        if o.type != "MESH" or not o.data.materials or o.data.materials[0].name.startswith("Concrete"): continue
        e = o.evaluated_get(dg).data; b = len(V); mw = o.matrix_world; V += [mw @ v.co for v in e.vertices]; uv = e.uv_layers[0].data if e.uv_layers else None; odw = mw.determinant() < 0
        for p in e.polygons: k = list(p.loop_indices); k = k[::-1] if odw else k; F.append(([b + e.loops[i].vertex_index for i in k], [tuple(uv[i].uv) for i in k] if uv else None, e.materials[p.material_index].name))
    P = np.array([v[:] for v in V]); x, y, z = P.T; X, Y = {"+x": (x, y), "-x": (-x, -y), "-y": (-y, x)}[przod]; P = np.stack([X, Y, z], 1); s = dl / np.ptp(P[:, 0]); lo, hi = P.min(0), P.max(0); P = (P - [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]]) * s
    pol = dl / 2; dol = P[P[:, 2] < .035]; osie = [float((dol[m][:, 0].min() + dol[m][:, 0].max()) / 2) for m in (dol[:, 0] > 0, dol[:, 0] < 0)]; wys = float(P[:, 2].max()); szer = float(np.abs(P[(P[:, 2] < .5)][:, 1]).max())
    def probka(u): c = int(u[0] * KOL * BOK) % (KOL * BOK); r = int((1 - u[1]) * RZ * BOK) % (RZ * BOK); return maska[r, c], kolor[r, c]
    G = []
    for f, uv, m in F:
        c = P[f].mean(0); w = np.zeros(3); q = P[f]
        for i in range(len(f)): w += np.cross(q[i], q[(i + 1) % len(f)])
        nn = w / (np.linalg.norm(w) + 1e-12); os = min(osie, key=lambda a: abs(a - c[0])); kolo = math.hypot(c[0] - os, c[2] - rk) < rk * 1.03 and abs(c[1]) > szer - .30
        klosz = abs(c[0]) > pol - .95 and c[2] < 1.08 and abs(c[1]) > .3
        if "interior" in m or m == "UV_int": continue
        if n in PLASKIE:
            k = PLASKIE[n][m]
            if k is None: continue
            if n == "octavia" and m == "material" and abs(nn[1]) > .5 and abs(c[1]) > .68 and c[2] > .3: k = "lakier"
            if n == "octavia" and m == "material_4" and c[0] < -pol + .55 and c[2] > .45: k = "lakier"
            if kolo and k == "czarny": k = "opona"
            u = [uv_palety(k)] * len(f); kl = {"szyba": 1, "czerwony": 3, "lampa": 0}.get(k, 0); mk = k == "lakier"; kk = np.array(PALETA[k])
        else:
            szklo = any(t in m for t in ("transparent", "glass_clear", "GLASS")); swiatlo = any(t in m for t in ("Foglight", "Headlight", "Reverselight", "Taillight"))
            if (szklo or swiatlo) and klosz: continue       # przezroczyste klosze: zostaje odbłyśnik i wkład pod spodem
            u = [uv_palety("szyba")] * len(f) if szklo or swiatlo else [uv_pola(n, a % 1 if not 0 <= a <= 1 else a, b % 1 if not 0 <= b <= 1 else b) for a, b in uv]; mk, kk = probka(np.mean(u, 0)); kl = 1 if szklo else 0
            if n in ("a4", "astra", "e46") and max(kk) < .42 and c[2] > .82 and mk < .3 and abs(c[0]) < pol - .25: kl = 1
            if "red" in m or (kk[0] > .3 and kk[0] > 2.2 * kk[1] and c[0] < -pol + .75): kl = 3
        if c[0] > pol - 1.0 and abs(c[2] - lz) < ldz and ly0 < abs(c[1]) < ly1 and (mk < .5 or n in ("a4", "astra")) and nn[0] > -.2: kl = 2
        if kolo: kl = 4
        G.append((f, u, kl))
    bvh = BVHTree.FromPolygons([tuple(p) for p in P], [g[0] for g in G]); zl = math.pi * (3 - 5 ** .5)
    KIER = [Vector((math.cos(i * zl) * math.sqrt(1 - h * h), math.sin(i * zl) * math.sqrt(1 - h * h), h)) for i in range(44) for h in [1 - 1.22 * (i + .5) / 44]]
    def widac(f):                                           # czy ze ściany widać otoczenie (choć jeden promień ucieka)
        q = P[f]; c = q.mean(0); w = np.zeros(3)
        for i in range(len(f)): w += np.cross(q[i], q[(i + 1) % len(f)])
        L = np.linalg.norm(w)
        if L < 1e-9: return False
        nn = Vector(w / L)
        for t in [c] + [c * .3 + q[i] * .7 for i in range(min(3, len(f)))]:
            t = Vector(t)
            for k in KIER:
                if abs(k.dot(nn)) > .08 and bvh.ray_cast(t + nn * (.0015 if k.dot(nn) > 0 else -.0015), k)[0] is None: return True
        return False
    ile = len(G); G = [g for g in G if widac(g[0])]
    # tablice rejestracyjne przed najbardziej wysuniętym punktem zderzaka lub klapy
    il = list(MODELE).index(n); T = []
    for zn, zt in ((1, tz0), (-1, tz1)):
        x = max([zn * h[0].x for yy in np.linspace(-.3, .3, 9) for zz in np.linspace(-.075, .075, 5) for h in [bvh.ray_cast(Vector((zn * 4, yy, zt + zz)), Vector((-zn, 0, 0)))] if h[0]] or [pol]) + .008
        T.append(([(zn * x, -.31 * zn, zt - .08), (zn * x, .31 * zn, zt - .08), (zn * x, .31 * zn, zt + .08), (zn * x, -.31 * zn, zt + .08)], [uv_tablicy(il, *q) for q in ((0, 0), (1, 0), (1, 1), (0, 1))]))
    bm = bmesh.new(); vv = [bm.verts.new(p) for p in P]; lu = bm.loops.layers.uv.new("uv"); lk = bm.faces.layers.int.new("kl")
    for f, u, kl in G:
        if len(set(f)) < 3: continue
        try: q = bm.faces.new([vv[i] for i in f])
        except ValueError: continue
        q[lk] = kl
        for l, a in zip(q.loops, u): l[lu].uv = a
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS"); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0012); bmesh.ops.triangulate(bm, faces=bm.faces)
    me = bpy.data.meshes.new(n); bm.to_mesh(me); wynik = {"osie": osie, "rk": rk, "dl": dl}; print("AUTO", n, "ścian", ile, "widocznych", len(G), "trójkątów", len(me.polygons), "osie", [round(a, 2) for a in osie], "wys", round(wys, 2), "szer", round(szer * 2, 2))
    for nr, cel in enumerate(LODY):
        o = bpy.data.objects.new("o", me.copy()); bpy.context.scene.collection.objects.link(o); d = o.modifiers.new("d", "DECIMATE"); d.ratio = min(1, cel / len(me.polygons)); dg = bpy.context.evaluated_depsgraph_get(); m = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); m.shade_smooth(); m.set_sharp_from_angle(angle=math.radians((38, 50, 60)[nr]))
        kl = np.zeros(len(m.polygons), int); m.attributes["kl"].data.foreach_get("value", kl); N = [Vector(c.vector) for c in m.corner_normals]; uv = m.uv_layers[0].data; hb = BVHTree.FromPolygons([v.co[:] for v in m.vertices], [tuple(p.vertices) for p in m.polygons]); suma = {}
        for l in m.loops: suma.setdefault(l.vertex_index, Vector((0, 0, 0))); suma[l.vertex_index] += N[l.index]
        ao = {}
        for i, a in suma.items():                           # przesłonięcie nieba: własna bryła i grunt
            a = a.normalized() if a.length > 1e-6 else Vector((0, 0, 1)); p = m.vertices[i].co + a * .012; t = w = 0
            for j in range(36):
                h = 1 - 2 * (j + .5) / 36; k = Vector((math.cos(j * zl) * math.sqrt(1 - h * h), math.sin(j * zl) * math.sqrt(1 - h * h), h)); c = k.dot(a)
                if c <= .02: continue
                w += c; t += 0 if hb.ray_cast(p, k, 3)[0] else c * (1 if h > 0 else .35 if p.z > .5 else .12)
            ao[i] = t / w if w else 0
        W = []
        for p in m.polygons:
            for i in p.loop_indices: v = m.loops[i].vertex_index; W.append((*m.vertices[v].co, *N[i], *uv[i].uv, kl[p.index] / 7, ao[v]))
        for q, u in T if nr < 2 else []:
            nx = 1. if q[0][0] > 0 else -1.
            for i in (0, 1, 2, 0, 2, 3): W.append((*q[i], nx, 0, 0, *u[i], 5 / 7, .6))
        wynik[f"lod{nr}"] = np.array(W, np.float32)
    np.savez(TMP + n + ".npz", **wynik)

def zapisz():
    """GLB w układzie three.js (x, z, -y); wierzchołki bez powtórzeń"""
    B = bytearray(); j = {"asset": {"version": "2.0", "generator": "tools/build_auta.py"}, "scene": 0, "scenes": [{"nodes": []}], "nodes": [], "meshes": [], "accessors": [], "bufferViews": [], "materials": [{"name": "Auto", "doubleSided": True}]}
    def dodaj(a, typ, ct, norm=False, cel=34962):
        while len(B) % 4: B.append(0)
        j["bufferViews"].append({"buffer": 0, "byteOffset": len(B), "byteLength": a.nbytes, "target": cel}); B.extend(a.tobytes()); q = {"bufferView": len(j["bufferViews"]) - 1, "componentType": ct, "count": len(a), "type": typ}
        if norm: q["normalized"] = True
        if typ == "VEC3": q["min"], q["max"] = a.min(0).tolist(), a.max(0).tolist()
        j["accessors"].append(q); return len(j["accessors"]) - 1
    for n in MODELE:
        d = np.load(TMP + n + ".npz"); ex = {"osie": [round(float(a), 3) for a in d["osie"]], "rk": float(d["rk"]), "dl": float(d["dl"])}
        for k in range(len(LODY)):
            W, ix = np.unique(np.round(d[f"lod{k}"], 5), axis=0, return_inverse=True); p = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1).astype(np.float32); uv = np.stack([W[:, 6], 1 - W[:, 7]], 1).astype(np.float32)
            kol = np.stack([W[:, 8] * 255, W[:, 9].clip(0, 1) * 255, W[:, 8] * 0, W[:, 8] * 0 + 255], 1).round().astype(np.uint8)
            j["meshes"].append({"name": f"{n}_{k}", "primitives": [{"attributes": {"POSITION": dodaj(p(W[:, :3]), "VEC3", 5126), "NORMAL": dodaj(p(W[:, 3:6]), "VEC3", 5126), "TEXCOORD_0": dodaj(uv, "VEC2", 5126), "COLOR_0": dodaj(kol, "VEC4", 5121, True)}, "indices": dodaj(ix.astype(np.uint32).ravel(), "SCALAR", 5125, cel=34963), "material": 0}]})
            j["nodes"].append({"name": f"{n}_{k}", "mesh": len(j["meshes"]) - 1, "extras": ex}); j["scenes"][0]["nodes"].append(len(j["nodes"]) - 1)
    while len(B) % 4: B.append(0)
    j["buffers"] = [{"byteLength": len(B)}]; h = json.dumps(j).encode(); h += b" " * (-len(h) % 4); open(TMP + "auta.raw.glb", "wb").write(struct.pack("<4sII", b"glTF", 2, 28 + len(h) + len(B)) + struct.pack("<I4s", len(h), b"JSON") + h + struct.pack("<I4s", len(B), b"BIN\0") + bytes(B))
    subprocess.run(["npx", "gltf-transform", "meshopt", TMP + "auta.raw.glb", OUT + "auta.glb", "--level", "high"], cwd=ROOT, check=True)

if __name__ == "__main__":
    if "--" in sys.argv: model(sys.argv[-1]); sys.exit()
    os.makedirs(TMP, exist_ok=True); atlas(); pr = {n: subprocess.Popen(["blender", "-b", "--python-exit-code", "1", "--python", os.path.abspath(__file__), "--", n], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True) for n in MODELE}
    zle = []
    for n, p in pr.items():
        t = p.communicate()[0]; print("\n".join(l for l in t.split("\n") if l.startswith("AUTO")))
        if p.returncode: zle.append(n); print(t[-1500:])
    if zle: sys.exit("nie zbudowano: " + ", ".join(zle))
    zapisz()
