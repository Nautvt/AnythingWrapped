# Turns Natural Earth outlines into a small text: shared borders are stored once.
import sys, math, json, collections
src, out, EPS = sys.argv[1], sys.argv[2], float(sys.argv[3])
Q = 100  # 0.01 degree

feats = []
for line in open(src, encoding="utf-8"):
    p = line.rstrip("\n").split("\t")
    if p[0] == "F":
        feats.append(dict(code=p[1], a2=p[2], a3=p[3], adm=p[4], admin=p[5], name=p[6], long=p[7], en=p[8], nl=p[9], de=p[10], fr=p[11], es=p[12], cont=p[13], lx=float(p[14] or 0), ly=float(p[15] or 0), unit=p[16], rings=[]))
    else:
        pts = [tuple(map(float, q.split(","))) for q in p[2].split(" ")]
        feats[-1]["rings"].append((int(p[1]), pts))

def area(pts):  # rough square km on the sphere
    s = 0
    for (x1, y1), (x2, y2) in zip(pts, pts[1:]):
        s += math.radians(x2 - x1) * (2 + math.sin(math.radians(y1)) + math.sin(math.radians(y2)))
    return abs(s * 6371.0 ** 2 / 2)

# Crimea goes with Ukraine, as the United Nations counts it.
rus = next(f for f in feats if f["code"] == "RUS"); ukr = next(f for f in feats if f["code"] == "UKR")
moved = [r for r in rus["rings"] if all(32 < x < 37 and 44 < y < 46.4 for x, y in r[1])]
rus["rings"] = [r for r in rus["rings"] if r not in moved]; ukr["rings"] += moved
print("moved to Ukraine:", [round(area(r[1])) for r in moved])

for f in feats:
    f["total"] = sum(area(r[1]) for r in f["rings"])
    big = max(area(r[1]) for r in f["rings"])
    keep = []
    for k, pts in f["rings"]:
        a = area(pts)
        if k > 1 and a < 300: continue               # tiny holes
        if k == 1 and a < 60 and a < big * 0.999: continue   # specks next to a bigger island
        q = []
        for x, y in pts:
            c = (round(x * Q), round(y * Q))
            if not q or q[-1] != c: q.append(c)
        if q[0] != q[-1]: q.append(q[0])
        if len(q) >= 4: keep.append((k, q, a))
    if not keep:  # keep something for the very smallest countries
        k, pts = max(f["rings"], key=lambda r: area(r[1]))
        x, y = pts[0]; x, y = round(x * Q), round(y * Q)
        keep = [(1, [(x, y), (x + 1, y), (x + 1, y + 1), (x, y + 1), (x, y)], area(pts))]
    f["q"] = keep

# junctions: points where the neighbours differ between rings
nb = {}
junction = set()
for f in feats:
    for k, q, a in f["q"]:
        n = len(q) - 1
        for i in range(n):
            pr, p, nx = q[(i - 1) % n], q[i], q[(i + 1) % n]
            s = frozenset((pr, nx))
            if p in nb:
                if nb[p] != s: junction.add(p)
            else: nb[p] = s

def dp(pts, eps):
    if len(pts) < 3: return pts
    keep = [False] * len(pts); keep[0] = keep[-1] = True
    st = [(0, len(pts) - 1)]
    while st:
        a, b = st.pop()
        (x1, y1), (x2, y2) = pts[a], pts[b]
        kx = math.cos(math.radians((y1 + y2) / 2 / Q)); kx = max(kx, 0.25)
        dx, dy = (x2 - x1) * kx, y2 - y1
        L = math.hypot(dx, dy)
        best, bi = -1, -1
        for i in range(a + 1, b):
            px, py = (pts[i][0] - x1) * kx, pts[i][1] - y1
            d = math.hypot(px, py) if L == 0 else abs(px * dy - py * dx) / L if 0 <= (px * dx + py * dy) / (L * L) <= 1 else min(math.hypot(px, py), math.hypot(px - dx, py - dy))
            if d > best: best, bi = d, i
        if best > eps * Q:
            keep[bi] = True; st += [(a, bi), (bi, b)]
    return [p for p, k in zip(pts, keep) if k]

arcs, index = [], {}
def arc_id(pts):
    key = tuple(pts); rev = tuple(reversed(pts))
    if key in index: return index[key]
    if rev in index: return ~index[rev]
    index[key] = len(arcs); arcs.append(list(pts)); return index[key]

for f in feats:
    f["arcs"] = []
    for k, q, a in f["q"]:
        n = len(q) - 1
        ring = q[:-1]
        cuts = [i for i, p in enumerate(ring) if p in junction]
        ids = []
        if not cuts:
            # rotate to a fixed start so the same island in two features matches
            s = ring.index(min(ring)); r = ring[s:] + ring[:s] + [ring[s]]
            ids.append(arc_id(r))
        else:
            for a_i, b_i in zip(cuts, cuts[1:] + [cuts[0] + n]):
                seg = [ring[i % n] for i in range(a_i, b_i + 1)]
                ids.append(arc_id(seg))
        f["arcs"].append((k, ids, a))

# rings that are small must not be simplified away
small = {}
for f in feats:
    for k, ids, a in f["arcs"]:
        for i in ids:
            j = i if i >= 0 else ~i
            small[j] = min(small.get(j, 1e18), a)
before = sum(len(a) for a in arcs)
simple = []
for j, a in enumerate(arcs):
    e = min(EPS, math.sqrt(small[j]) / 111 * 0.05)
    s = dp(a, e)
    if len(s) < 4 and a[0] == a[-1]: s = a if len(a) <= 8 else [a[0], a[len(a)//3], a[2*len(a)//3], a[-1]]
    simple.append(s)
print("arcs", len(arcs), "points", before, "->", sum(len(a) for a in simple))

# text: one character per small step
ABC = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#%&()*+,-./:;=?@[]^_{|}~"
B = len(ABC); SM = 76; HI = B - SM - 1       # 0..76 is a step of -38..38; higher marks a two-character step
assert B == len(set(ABC)), B
RANGE = HI * B
def num(v):
    if -38 <= v <= 38: return ABC[v + 38]
    w = v + RANGE // 2
    assert 0 <= w < RANGE, v
    return ABC[SM + 1 + w // B] + ABC[w % B]
def big(v, n):
    s = ""
    for _ in range(n): s = ABC[v % B] + s; v //= B
    return s
LIM = RANGE // 2 - 1
parts = []
npts = 0
for a in simple:
    # long straight pieces get points in between, so they bend along the globe
    pts = [a[0]]
    for p in a[1:]:
        x0, y0 = pts[-1]; dx, dy = p[0] - x0, p[1] - y0
        n = max(1, math.ceil(max(abs(dx), abs(dy)) / min(LIM, 300)))
        for i in range(1, n + 1): pts.append((x0 + round(dx * i / n), y0 + round(dy * i / n)))
    s = big(pts[0][0] + 18000, 3) + big(pts[0][1] + 9000, 3)
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]): s += num(x1 - x0) + num(y1 - y0)
    npts += len(pts)
    parts.append(s)
arc_text = " ".join(parts)
print("points with extra", npts, "arc text KB", round(len(arc_text) / 1024, 1), "alphabet", B, "two-char range", LIM)
json.dump(dict(feats=[dict(code=f["code"], a2=f["a2"], a3=f["a3"], adm=f["adm"], admin=f["admin"], name=f["name"], long=f["long"], en=f["en"], nl=f["nl"], de=f["de"], fr=f["fr"], es=f["es"], cont=f["cont"], lx=f["lx"], ly=f["ly"], unit=f["unit"], total=round(f["total"]), arcs=f["arcs"]) for f in feats], arcs=arc_text, abc=ABC), open(out, "w"), ensure_ascii=False)
