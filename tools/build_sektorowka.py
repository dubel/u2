"""Sektorówka z meczu otwarcia (22.04.2022), rysunek własny na wzór zdjęcia; układ punktów 1640 x 345 odczytany ze zdjęcia. Wynik: public/assets/sektorowka.webp"""
import math, random, subprocess, os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); rnd = random.Random(1908); o = []
P = lambda pts: " ".join(f"{x:.1f},{y:.1f}" for x, y in pts)
poly = lambda pts, k, ob="none", g=0, ext="": o.append(f'<polygon points="{P(pts)}" fill="{k}" stroke="{ob}" stroke-width="{g}" stroke-linejoin="miter" {ext}/>')
CZ, SR, CR, ZL = "#121317", "#a6a9b4", "#c8161d", "#c9a93a"
# pasy jak w kartoniadzie: biel, czerwień, biel
o += ['<rect width="1640" height="345" fill="#ecebea"/>', f'<rect y="98" width="1640" height="140" fill="{CR}"/>']
L_ = [[(185, 12), (425, 12), (425, 84), (372, 84), (362, 100), (490, 78), (482, 142), (346, 172), (330, 215), (392, 215), (404, 172), (545, 172), (528, 288), (118, 288), (128, 215), (186, 215), (196, 190), (150, 200), (160, 142), (214, 128), (224, 84), (176, 84)]]
K_ = [[(585, 12), (800, 12), (800, 84), (764, 84), (764, 118), (842, 84), (822, 84), (822, 12), (1012, 12), (1012, 84), (968, 90), (872, 138), (978, 215), (1026, 215), (1026, 288), (838, 288), (838, 222), (764, 172), (764, 215), (800, 215), (800, 288), (568, 288), (568, 215), (612, 215), (612, 84), (585, 84)]]
S_ = "M1442 12 V118 H1300 C1290 84 1262 74 1236 76 C1206 80 1206 104 1236 110 L1370 134 C1450 150 1466 196 1446 236 C1424 280 1370 292 1300 290 H1026 V188 H1172 C1180 214 1206 222 1244 220 C1282 216 1284 194 1250 188 L1120 164 C1040 148 1024 104 1046 62 C1068 22 1120 10 1190 10 Z"
# czarny cień liter, cienki czerwony obrys i srebrne lico
for dx, dy, k, g in ((9, 9, CZ, 34), (0, 0, "#ecebea", 0), (0, 0, CZ, 15)):
    if k == "#ecebea": continue
    for q in (L_[0], K_[0]): poly([(x + dx, y + dy) for x, y in q], k, k, g)
    o.append(f'<path d="{S_}" transform="translate({dx} {dy})" fill="{k}" stroke="{k}" stroke-width="{g}"/>')
poly([(918, 142), (985, 108), (1040, 112), (1100, 150), (1290, 196), (1270, 214), (1130, 186), (1036, 184), (1030, 222), (985, 204)], CR, "#ecebea", 4)      # czerwona plama między K i S
o.append('<defs><linearGradient id="m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9bcc6"/><stop offset=".5" stop-color="#a3a6b1"/><stop offset="1" stop-color="#8f929d"/></linearGradient></defs>')
for q in (L_[0], K_[0]): poly(q, "url(#m)", "#d9dbe2", 2.5)
o.append(f'<path d="{S_}" fill="url(#m)" stroke="#d9dbe2" stroke-width="2.5"/>')
# pęknięcia
for x, y, a, n in ((250, 14, 1.9, 7), (398, 210, .4, 5), (640, 60, 1.3, 9), (900, 86, 2.2, 7), (735, 280, -1.5, 6), (1110, 60, .5, 9), (1400, 160, 2.4, 9), (1250, 284, -1.2, 5), (160, 270, -.5, 6)):
    p = [(x, y)]
    for i in range(n): a += rnd.uniform(-.7, .7); x += math.cos(a) * 14; y += math.sin(a) * 9; p.append((x, y))
    o.append(f'<polyline points="{P(p)}" fill="none" stroke="#3a3c44" stroke-width="2.4"/>')
# laur: łodyga i pary liści, czarny podkład
def laur(sg):
    X = lambda x: x if sg < 0 else 1640 - x; T = [(X(260 - 190 * math.sin(t) - 20 * t), 325 - 315 * t + 26 * math.sin(3.1 * t)) for t in [i / 40 for i in range(41)]]; T = [(X(105 + 150 * (1 - t) ** 2 * (1 if t < 2 else 0) + 85 * t ** 2.4), 322 - 300 * t) for t in [i / 40 for i in range(41)]]
    o.append(f'<polyline points="{P(T)}" fill="none" stroke="{CZ}" stroke-width="86" stroke-linecap="round" stroke-linejoin="round"/>'); o.append(f'<polyline points="{P(T)}" fill="none" stroke="#7d6a1e" stroke-width="6"/>')
    for i in range(1, 40, 3):
        (x0, y0), (x1, y1) = T[i - 1], T[i + 1]; b = math.atan2(y1 - y0, x1 - x0)
        for s in (-1, 1, 0) if i == 37 else (-1, 1):
            a = b + s * .72; L = 76 - i * .5; c, d = math.cos(a), math.sin(a); g = lambda u, v: (x0 + c * u - d * v, y0 + (d * u + c * v) * .86)
            A, B, C, D, E = g(2, 0), g(L * .42, 21), g(L, 0), g(L * .42, -21), g(L * .5, 0)
            o.append(f'<path d="M{A[0]:.1f} {A[1]:.1f}Q{B[0]:.1f} {B[1]:.1f} {C[0]:.1f} {C[1]:.1f}Q{D[0]:.1f} {D[1]:.1f} {A[0]:.1f} {A[1]:.1f}Z" fill="{ZL}" stroke="#4a3d0d" stroke-width="2"/><path d="M{A[0]:.1f} {A[1]:.1f}L{E[0]:.1f} {E[1]:.1f}" stroke="#f0e08a" stroke-width="3"/>')
laur(-1); laur(1)
o.append(f'<g transform="translate(790 326) scale(1 .62)" font-family="Z003" font-size="128" text-anchor="middle"><text stroke="{CZ}" stroke-width="22" stroke-linejoin="round" fill="{CZ}" textLength="1070">Największa Łodzi duma</text><text stroke="#f4f4f2" stroke-width="3.5" fill="#f4f4f2" textLength="1070">Największa Łodzi duma</text></g>')
svg = R + "/build/sektorowka.svg"; open(svg, "w").write('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1640 345" width="2560" height="1024" preserveAspectRatio="none">' + "".join(o) + "</svg>")
subprocess.run(["rsvg-convert", "-w", "2560", "-h", "1024", svg, "-o", R + "/build/sektorowka.png"], check=True); subprocess.run(["magick", R + "/build/sektorowka.png", "-quality", "82", R + "/public/assets/sektorowka.webp"], check=True)
