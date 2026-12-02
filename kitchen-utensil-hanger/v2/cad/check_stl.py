#!/usr/bin/env python3
"""Printability checks on exported STL files: closed mesh, bed fit and unsupported overhangs.

Usage: python3 -I check_stl.py stl/*.stl      (no third-party packages needed)
"""
import math, struct, sys
from collections import defaultdict

BED = 270.0
LIMIT = 46.0      # overhang angle from vertical, in degrees, beyond which a face is reported


def load(path):
    data = open(path, 'rb').read()
    n = struct.unpack_from('<I', data, 80)[0]
    if len(data) != 84 + 50 * n:
        raise SystemExit(f'{path}: not a binary STL')
    return [tuple(struct.unpack_from('<3f', data, 96 + 50 * i + 12 * k) for k in range(3)) for i in range(n)]


def check(path):
    tris = load(path)
    key = lambda p: (round(p[0], 3), round(p[1], 3), round(p[2], 3))
    edges, volume = defaultdict(int), 0.0
    lo, hi = [1e9] * 3, [-1e9] * 3
    flagged = []
    for a, b, c in tris:
        for p in (a, b, c):
            for k in range(3):
                lo[k], hi[k] = min(lo[k], p[k]), max(hi[k], p[k])
        ks = [key(a), key(b), key(c)]
        for i in range(3):
            p, q = ks[i], ks[(i + 1) % 3]
            if p != q:
                edges[(p, q) if p < q else (q, p)] += 1 if p < q else -1
        volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6
    for a, b, c in tris:
        u = [b[k] - a[k] for k in range(3)]
        v = [c[k] - a[k] for k in range(3)]
        nrm = (u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0])
        length = math.sqrt(sum(x * x for x in nrm))
        if length < 1e-9:
            continue
        nz = nrm[2] / length
        # faces within 0.45 mm of the bed are the first layers
        if nz < -math.sin(math.radians(LIMIT)) and max(a[2], b[2], c[2]) > lo[2] + 0.45:
            flagged.append(((a, b, c), length / 2))
    # group touching overhang faces into patches
    parent = list(range(len(flagged)))
    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i
    seen = {}
    for i, (t, _) in enumerate(flagged):
        for p in t:
            k = key(p)
            if k in seen:
                parent[find(i)] = find(seen[k])
            else:
                seen[k] = i
    patches = defaultdict(list)
    for i, f in enumerate(flagged):
        patches[find(i)].append(f)
    report = []
    for faces in patches.values():
        area = sum(f[1] for f in faces)
        pts = [p for f in faces for p in f[0]]
        size = [max(p[k] for p in pts) - min(p[k] for p in pts) for k in range(3)]
        # the shorter horizontal side is the distance the printer must bridge or cantilever
        span = min(size[0], size[1])
        report.append((area, span, size, min(p[2] for p in pts) - lo[2]))
    report.sort(reverse=True)
    size = [hi[k] - lo[k] for k in range(3)]
    open_edges = sum(1 for v in edges.values() if v)
    big = [r for r in report if r[0] > 2.0 and r[1] > 0.6]
    print(f'{path.split("/")[-1]:18s} {size[0]:6.1f} x {size[1]:6.1f} x {size[2]:6.1f} mm  {volume / 1000:6.1f} cm3  '
          f'closed {"yes" if not open_edges else f"NO ({open_edges})"}  fits bed {"yes" if max(size) <= BED else "NO"}  '
          f'overhang patches {len(big)}' + (f', longest unsupported span {max(r[1] for r in big):.1f} mm' if big else ''))
    for area, span, s, z in big[:4]:
        print(f'      patch {area:6.1f} mm2, {s[0]:.1f} x {s[1]:.1f} x {s[2]:.1f} mm, {z:.1f} mm above the bed')
    return not open_edges and max(size) <= BED


if __name__ == '__main__':
    results = [check(p) for p in sys.argv[1:]]
    sys.exit(0 if all(results) else 1)
