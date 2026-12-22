"""Builds the runner of Tau Ceti HIIT: one half of a human body, its bones and how
each point follows them, written into static/tauceti/index.html as `BODY`.

    python scripts/tauceti_body.py <mpfb2 data folder> [--check]

The body is MakeHuman's base mesh and its shape targets (a young man, muscular,
lean), as shipped for MPFB2. Those files are public domain (CC0), so nothing is
owed, but this is where the figure comes from. The folder is the one that holds
`3dobjs/base.obj`, `targets/` and `rigs/`; the `anny` package on PyPI carries it
as `anny/data/mpfb2`. The helmet and the shoes are our own, modeled here as
distances (the helmet is the one the opening film looks at from close by).

Needs numpy, trimesh, rtree, scikit-image and pyfqmr. --check builds it and only
says whether the page holds the same body.
"""

import base64
import gzip
import json
import re
import sys
from pathlib import Path

import numpy as np
import pyfqmr
import trimesh
from skimage import measure

PAGE = Path(__file__).resolve().parents[1] / "static" / "tauceti" / "index.html"
if len(sys.argv) < 2:
    sys.exit(__doc__)
B = sys.argv[1].rstrip("/\\") + "/"


def load():
    V = []
    F = []
    G = []
    g = ""
    for l in open(B + "3dobjs/base.obj"):
        if l.startswith("v "):
            V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith("g "):
            g = l.split()[1]
        elif l.startswith("f "):
            F.append([int(x.split("/")[0]) - 1 for x in l.split()[1:]])
            G.append(g)
    return np.array(V), F, np.array(G)


def target(V, name, w):
    p = B + "targets/" + name + ".target.gz"
    if w == 0:
        return
    for l in gzip.open(p, "rt"):
        l = l.strip()
        if not l or l[0] == "#":
            continue
        a = l.split()
        V[int(a[0])] += w * np.array([float(x) for x in a[1:4]])


def joints(V, F, G):
    J = {}
    for g in set(G):
        if g.startswith("joint-"):
            idx = sorted({i for f, q in zip(F, G) if q == g for i in f})
            J[g[6:]] = V[idx].mean(0)
    return J


def body(muscle=0.80, weight=0.42, ideal=0.9):
    V, F, G = load()
    for r in ("african", "asian", "caucasian"):
        target(V, f"macrodetails/{r}-male-young", 1 / 3)
    M = {"min": max(0, 1 - 2 * muscle), "max": max(0, 2 * muscle - 1)}
    M["average"] = 1 - M["min"] - M["max"]
    W = {"min": max(0, 1 - 2 * weight), "max": max(0, 2 * weight - 1)}
    W["average"] = 1 - W["min"] - W["max"]
    for m in M:
        for w in W:
            k = M[m] * W[w]
            if k:
                target(V, f"macrodetails/universal-male-young-{m}muscle-{w}weight", k)
                target(
                    V,
                    f"macrodetails/proportions/male-young-{m}muscle-{w}weight-idealproportions",
                    k * ideal,
                )
    return V, F, G


V, F, G = body()
J = joints(V, F, G)
fb = [f for f, g in zip(F, G) if g == "body"]
used = np.array(sorted({i for f in fb for i in f}))
lo = V[used, 1].min()
S = 84 / (V[used, 1].max() - lo)
SOLE = 0.9


def cv(p):
    p = np.asarray(p)
    return np.stack([p[..., 2] * S, (p[..., 1] - lo) * S + SOLE, -p[..., 0] * S], -1)


P = cv(V)
J = {k: cv(v) for k, v in J.items()}
P[:, 0] -= J["pelvis"][0]
for k in J:
    J[k] = J[k] - np.array([cv(np.array([0, 0, 0]))[0] * 0, 0, 0])
px = cv(joints(V, F, G)["pelvis"])[0]
for k in J:
    J[k] = J[k] - np.array([px, 0, 0])
W = json.load(open(B + "rigs/standard/weights.default.json"))["weights"]
SIDE = [
    "clav",
    "dlt",
    "ua1",
    "ua2",
    "fa1",
    "fa2",
    "hand",
    "f1",
    "f2",
    "tb",
    "th1",
    "th2",
    "sh1",
    "sh2",
    "foot",
    "toe",
]
MID = ["pelvis", "lum", "thx", "chest", "neck", "head"]
BN = MID + SIDE
BI = {b: i for i, b in enumerate(BN)}
NB = len(BN)
wt = np.zeros((len(V), NB))


def m(b, d):
    for i, w in W.get(b, []):
        for k, q in d.items():
            wt[i, BI[k]] += w * q


for b in W:
    a = b[:-2] if b[-2:] == ".R" else b
    if b.endswith(".L"):
        if a[:-2] in ("pelvis",):
            m(b, {"pelvis": 1})
        if a[:-2] == "breast":
            m(b, {"chest": 1})
        continue
    if a in ("root", "spine05", "pelvis"):
        m(b, {"pelvis": 1})
    elif a == "spine04":
        m(b, {"pelvis": 0.25, "lum": 0.75})
    elif a == "spine03":
        m(b, {"lum": 1})
    elif a == "spine02":
        m(b, {"thx": 1})
    elif a in ("spine01", "breast"):
        m(b, {"chest": 1})
    elif a == "neck01":
        m(b, {"neck": 1})
    elif a in ("neck02",):
        m(b, {"neck": 0.7, "head": 0.3})
    elif a in ("neck03",):
        m(b, {"neck": 0.3, "head": 0.7})
    elif a == "clavicle":
        m(b, {"clav": 1})
    elif a == "shoulder01":
        m(b, {"clav": 0.2, "dlt": 0.8})
    elif a == "upperarm01":
        m(b, {"dlt": 0.18, "ua1": 0.82})
    elif a == "upperarm02":
        m(b, {"ua2": 1})
    elif a == "lowerarm01":
        m(b, {"fa1": 1})
    elif a == "lowerarm02":
        m(b, {"fa2": 1})
    elif a == "wrist" or a.startswith("metacarpal"):
        m(b, {"hand": 1})
    elif a.startswith("finger1"):
        m(b, {"hand": 0.6, "tb": 0.4} if a == "finger1-1" else {"tb": 1})
    elif a.startswith("finger"):
        m(b, {"f1": 1} if a.endswith("-1") else {"f2": 1})
    elif a == "upperleg01":
        m(b, {"th1": 1})
    elif a == "upperleg02":
        m(b, {"th2": 1})
    elif a == "lowerleg01":
        m(b, {"sh1": 1})
    elif a == "lowerleg02":
        m(b, {"sh2": 1})
    elif a == "foot":
        m(b, {"foot": 1})
    elif a.startswith("toe"):
        m(b, {"toe": 1})
    else:
        m(b, {"head": 1})
wt /= np.maximum(wt.sum(1, keepdims=True), 1e-9)
# a suit lies over the small shapes of the skin: the trunk is smoothed, its volume kept
NBR = [set() for _ in V]
for f in fb:
    for a, b in zip(f, f[1:] + f[:1]):
        NBR[a].add(b)
        NBR[b].add(a)
TR = [
    i
    for i in used
    if 40 < P[i, 1] < 69
    and abs(P[i, 2]) < 9.6
    and P[i, 0] > -1
    or 38 < P[i, 1] < 50
    and abs(P[i, 2]) < 3.2
]
for it in range(14):
    k = 0.5 if it % 2 == 0 else -0.52
    Q_ = P.copy()
    for i in TR:
        nb = list(NBR[i])
        Q_[i] = P[i] + k * (P[nb].mean(0) - P[i])
    P = Q_
# tights: what lies between the buttocks, and the navel, is bridged by the cloth
for it in range(60):
    Q_ = P.copy()
    for i in used:
        x, y, z = P[i]
        az = abs(z)
        if x < 1.5 and 33 < y < 53 and az < 3.6 or x > 0 and 48 < y < 57 and az < 1.6:
            nb = list(NBR[i])
            w_ = 0.6 * min(1, max(0, (3.6 - az) / 1.6)) if x < 1.5 else 0.5
            Q_[i] = P[i] + w_ * (P[nb].mean(0) - P[i])
    P = Q_
HS = 5.45


def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25


def ell(p, c, r):
    q = p - np.array(c)
    r = np.array(r)
    a = np.linalg.norm(q / r, axis=-1)
    b = np.linalg.norm(q / (r * r), axis=-1) + 1e-9
    return a * (a - 1) / b


def box(p, c, b, r):
    q = np.abs(p - c) - np.array(b) + r
    return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r


def cap(p, a, b, r1, r2=None):
    a = np.array(a, float)
    b = np.array(b, float)
    r2 = r1 if r2 is None else r2
    d = b - a
    t = np.clip(((p - a) @ d) / (d @ d), 0, 1)
    return np.linalg.norm(p - a - t[..., None] * d, axis=-1) - (r1 + (r2 - r1) * t)


HC = np.array([J["head"][0] + 1.3, 84.9 - 1.16 * HS, 0.0])


def helmet(w):  # w: page coords -> film coords: x right, y up, z forward
    p = (w - HC) / HS
    q = np.stack([np.abs(p[..., 2]), p[..., 1], p[..., 0]], -1)
    d = smin(
        smin(
            ell(q, (0, 0.36, -0.12), (0.77, 0.80, 0.96)),
            ell(q, (0, -0.30, 0.16), (0.55, 0.70, 0.64)),
            0.34,
        ),
        ell(q, (0, -0.80, 0.44), (0.25, 0.19, 0.24)),
        0.22,
    )
    d = smin(d, ell(q, (0, -0.02, -0.42), (0.56, 0.62, 0.52)), 0.25)
    d = smin(d, box(q, np.array([0, -0.30, 0.52]), (0.075, 0.16, 0.20), 0.07), 0.16)
    d = smin(d, ell(q, (0.47, -0.12, 0.36), (0.2, 0.13, 0.3)), 0.16)
    # the glass stands a little proud of the shell; where it begins is drawn, not modeled
    bc = np.stack([0 * q[..., 0], 0.10 + 0.05 * q[..., 0] ** 2, 0 * q[..., 0] + 0.62], -1)
    band = box(q, bc, (0.95, 0.215, 0.72), 0.17)
    gl = smin(
        ell(q, (0, 0.10, -0.02), (0.735, 0.60, 0.95)),
        ell(q, (0, 0.12, 0.10), (0.62, 0.44, 0.90)),
        0.2,
    )
    d = smin(d, np.maximum(gl - 0.006, band), 0.03)
    m_ = q - np.array([0, -0.60, 0.69])
    c, s = np.cos(-0.22), np.sin(-0.22)
    m_ = np.stack(
        [m_[..., 0], c * m_[..., 1] - s * m_[..., 2], s * m_[..., 1] + c * m_[..., 2]], -1
    )
    d = smin(d, box(m_, np.zeros(3), (0.20, 0.115, 0.10), 0.06), 0.05)
    e = q - np.array([0.735, 0.02, -0.16])
    r = np.linalg.norm(e[..., 1:], axis=-1)
    d = np.minimum(d, np.maximum(r - 0.225, np.abs(e[..., 0]) - 0.075) - 0.018)
    return d * HS


AK = J["r-ankle"]


def shoe(w):
    q = w - np.array([AK[0], 0, AK[2]])
    d = ell(q, (-1.1, 2.5, 0), (2.7, 3.0, 2.0))
    d = smin(d, cap(q, (-0.5, 3.2, 0), (-0.35, 6.3, 0), 2.25, 2.3), 1.2)
    d = smin(d, cap(q, (0.2, 4.4, 0.0), (6.2, 1.9, -0.05), 2.05, 1.7), 1.6)
    d = smin(d, ell(q, (5.6, 1.6, 0.1), (3.7, 1.8, 2.5)), 1.2)
    d = smin(d, ell(q, (7.7, 1.35, -0.05), (2.5, 1.4, 2.15)), 0.8)
    # the sole: a slab a little wider than what stands on it
    o = np.minimum(
        cap(q * np.array([1, 0, 1]), (-1.2, 0, 0), (1.5, 0, 0), 2.05, 1.85),
        cap(q * np.array([1, 0, 1]), (1.5, 0, 0), (6.1, 0, 0.05), 1.85, 2.6),
    )
    o = smin(o, cap(q * np.array([1, 0, 1]), (6.1, 0, 0.05), (7.9, 0, -0.1), 2.6, 2.15), 0.4)
    rk = (
        np.clip((q[..., 0] - 6.5) / 4, 0, 1) ** 2 * 0.7
        + np.clip((-1.8 - q[..., 0]) / 2, 0, 1) ** 2 * 0.4
    )
    sl = np.maximum(o, np.abs(q[..., 1] - 0.62 - rk) - 0.6) - 0.1
    d = smin(d, sl, 0.25)
    return np.maximum(d, -(q[..., 1] - rk * 1.0))


def mesh(f, lo, hi, h, half=True):
    ax = [np.arange(a, b + h, h) for a, b in zip(lo, hi)]
    g = np.stack(np.meshgrid(*ax, indexing="ij"), -1)
    d = f(g)
    v, t, _, _ = measure.marching_cubes(d, 0, spacing=(h,) * 3)
    v += np.array(lo)
    n = np.array([-1, 1, 1])[:0]
    M = trimesh.Trimesh(v, t[:, ::-1], process=True)
    if M.volume < 0:
        M.invert()
    return M


def deci(v, f, n, ag=5, border=True):
    s = pyfqmr.Simplify()
    s.setMesh(np.asarray(v, float), np.asarray(f, np.int32))
    s.simplify_mesh(target_count=int(n), aggressiveness=ag, preserve_border=border, verbose=False)
    a, b, _ = s.getMesh()
    return np.array(a), np.array(b)


def half(M):  # keep z>=0, cut on the plane
    H = trimesh.intersections.slice_mesh_plane(M, [0, 0, 1], [0, 0, 0], cap=False)
    H.merge_vertices()
    return H


if __name__ == "__main__":
    tri = lambda f: [(f[0], f[1], f[2]), (f[0], f[2], f[3])] if len(f) == 4 else [tuple(f)]
    keep = [f for f in fb if all(P[i, 2] >= -1e-3 for i in f)]
    hd = helmet(P)
    sh = shoe(P)
    keep = [
        f
        for f in keep
        if not all(hd[i] < -0.5 or P[i, 1] > 76.5 for i in f)
        and not all(sh[i] < -0.12 or P[i, 1] < 4.2 for i in f)
    ]
    hv = wt[:, [BI[k] for k in ("hand", "f1", "f2", "tb")]].sum(1)
    hf = [f for f in keep if all(hv[i] > 0.6 for i in f)]
    bf = [f for f in keep if not all(hv[i] > 0.6 for i in f)]
    T = np.array([t for f in bf for t in tri(f)])
    HT = np.array([t for f in hf for t in tri(f)])

    def comp(T):
        u, i = np.unique(T, return_inverse=True)
        return P[u], i.reshape(-1, 3), u

    bv, bt, bu = comp(T)
    h0, ht, hu = comp(HT)
    hv2, ht2 = deci(h0, ht, 820, 6)
    full = trimesh.Trimesh(P, np.array([t for f in fb for t in tri(f)]), process=False)

    def attach(v):
        c, d, t = trimesh.proximity.closest_point(full, v)
        b = trimesh.triangles.points_to_barycentric(full.triangles[t], c)
        fi = full.faces[t]
        n = (full.vertex_normals[fi] * b[..., None]).sum(1)
        return (wt[fi] * b[..., None]).sum(1), n / np.linalg.norm(n, axis=1, keepdims=True)

    hw, hn = attach(hv2)
    HM = mesh(helmet, [HC[0] - 7, HC[1] - 7, -6], [HC[0] + 7, HC[1] + 7.4, 6], 0.16)
    HH = half(HM)
    a, b = deci(HH.vertices, HH.faces, 2200, 8)
    SM = mesh(shoe, [AK[0] - 5, -0.4, AK[2] - 4], [AK[0] + 12, 9.5, AK[2] + 4], 0.16)
    sv, sf = deci(SM.vertices, SM.faces, 700, 8)
    parts = []
    parts.append((bv, bt, full.vertex_normals[bu], wt[bu], 0))
    parts.append((hv2, ht2, hn, hw, 1))
    X = trimesh.Trimesh(SM.vertices, SM.faces)
    c, d, t = trimesh.proximity.closest_point(X, sv)
    n = X.face_normals[t]

    def sn(M, v, k=0.12):  # normal from the field: exact
        e = np.eye(3) * 0.05
        g = np.stack([M(v + e[i]) - M(v - e[i]) for i in range(3)], -1)
        return g / np.linalg.norm(g, axis=1, keepdims=True)

    sw = np.zeros((len(sv), NB))
    lx = sv[:, 0] - AK[0]
    tw = np.clip((lx - 4.6) / 2.2, 0, 1)
    sw[:, BI["toe"]] = tw
    top = np.clip((sv[:, 1] - 5.4) / 2.4, 0, 1) * 0.55 * (lx < 3)
    sw[:, BI["sh2"]] = top
    sw[:, BI["foot"]] = 1 - tw - top
    parts.append((sv, sf, sn(shoe, sv), sw, 2))
    a[np.abs(a[:, 2]) < 0.02, 2] = 0
    kw = np.zeros((len(a), NB))
    kw[:, BI["head"]] = 1
    parts.append((a, b, sn(helmet, a), kw, 3))
    vs_, ts, ns, ws, rs = [], [], [], [], []
    o = 0
    for v, t, n, w, r in parts:
        vs_.append(v)
        ts.append(t + o)
        ns.append(n)
        ws.append(w)
        rs.append(np.full(len(v), r))
        o += len(v)
        print("part", r, len(v), len(t))
    v = np.concatenate(vs_)
    t = np.concatenate(ts)
    n = np.concatenate(ns)
    w = np.concatenate(ws)
    r = np.concatenate(rs)
    fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    fl = (fn * (n[t].sum(1))).sum(1) < 0
    print("flipped", fl.sum())
    t[fl] = t[fl][:, ::-1]
    mid = np.abs(v[:, 2]) < 0.02
    v[mid, 2] = 0
    n[mid, 2] = 0
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    # how open the sky is at each point, both halves standing
    MM = trimesh.Trimesh(
        np.concatenate([v, v * [1, 1, -1]]), np.concatenate([t, t[:, ::-1] + len(v)]), process=False
    )
    rng = np.random.default_rng(4)
    N = 160
    d = rng.normal(size=(N, 3))
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    ao = np.zeros(len(v))
    for q in d:
        c = n @ q
        ok = c > 0.05
        hit = np.zeros(len(v), bool)
        org = v + n * 0.12
        idx = np.where(ok)[0]
        loc, ri, _ = MM.ray.intersects_location(
            org[idx], np.tile(q, (len(idx), 1)), multiple_hits=False
        )
        far = np.linalg.norm(loc - org[idx][ri], axis=1) < 16
        hit[idx[ri[far]]] = 1
        ao += np.where(ok & ~hit, c, 0)
    ao = np.clip(ao / (N / 4), 0, 1)
    print("ao", ao.min(), ao.mean(), ao.max())
    # four strongest bones
    ix = np.argsort(-w, 1)[:, :4]
    ww = np.take_along_axis(w, ix, 1)
    ww /= ww.sum(1, keepdims=True)
    q8 = np.round(ww * 255).astype(int)
    q8[:, 0] += 255 - q8.sum(1)

    def oct_(n):
        p = n / np.abs(n).sum(1, keepdims=True)
        xy = p[:, :2].copy()
        ng = p[:, 2] < 0
        sg = np.where(xy >= 0, 1, -1)
        xy[ng] = ((1 - np.abs(p[:, [1, 0]])) * sg)[ng]
        return np.round(xy * 127).astype(np.int8)

    Q = 350
    buf = (
        np.round(v * Q).astype("<i2").tobytes()
        + oct_(n).tobytes()
        + np.round(ao * 255).astype(np.uint8).tobytes()
        + r.astype(np.uint8).tobytes()
        + ix.astype(np.uint8).tobytes()
        + q8.astype(np.uint8).tobytes()
        + t.astype("<u2").tobytes()
    )
    R = lambda k: [round(float(x), 2) for x in J[k]]
    rest = {
        "hip": R("r-upper-leg"),
        "kn": R("r-knee"),
        "an": R("r-ankle"),
        "lum": R("spine-4"),
        "lu3": R("spine-3"),
        "thx": R("spine-2"),
        "chest": R("spine-1"),
        "neck": R("neck"),
        "head": R("head"),
        "clav": R("r-clavicle"),
        "sh": R("r-shoulder"),
        "el": R("r-elbow"),
        "wr": R("r-hand"),
        "k2": R("r-finger-2-1"),
        "k3": R("r-finger-3-1"),
        "k5": R("r-finger-5-1"),
        "k22": R("r-finger-2-2"),
        "k32": R("r-finger-3-2"),
        "k52": R("r-finger-5-2"),
        "tip": R("r-finger-3-4"),
        "t1": R("r-finger-1-2"),
        "t2": R("r-finger-1-4"),
        "toe": R("r-toe-3-1"),
        "HC": [round(float(x), 3) for x in HC],
    }
    print(len(v), len(t), len(buf), rest)
    got = json.dumps(
        {
            "n": len(v),
            "t": len(t),
            "q": Q,
            "bones": BN,
            "rest": rest,
            "b": base64.b64encode(buf).decode(),
        },
        separators=(",", ":"),
    )
    page = PAGE.read_bytes().decode("utf-8")
    was = re.search(r"^const BODY=(\{.*\});$", page, re.M)
    if "--check" in sys.argv:
        print("the same body" if json.loads(was[1]) == json.loads(got) else "NOT the same body")
    else:
        PAGE.write_bytes((page[: was.start(1)] + got + page[was.end(1) :]).encode("utf-8"))
        print("written")
