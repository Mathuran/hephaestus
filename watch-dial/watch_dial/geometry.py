"""Watertight 3D mesh generation for single-body, Bayer-dithered, and stacked-RGB watch dials."""

from pathlib import Path
from typing import Dict, Tuple, Union

import numpy as np
from stl import mesh

from .designs import evaluate_design
from .palettes import DEFAULT_PALETTE
from .presets import DialPreset

BAYER_4X4 = (
    np.array(
        [
            [0, 8, 2, 10],
            [12, 4, 14, 6],
            [3, 11, 1, 9],
            [15, 7, 13, 5],
        ],
        dtype=np.float64,
    )
    / 16.0
)


def _build_cylinder_tris(
    cx: float,
    cy: float,
    radius: float,
    z_bottom: float,
    z_top: float,
    segments: int = 24,
) -> np.ndarray:
    """Build a watertight vertical cylinder centered at (cx, cy)."""
    theta = np.linspace(0.0, 2.0 * np.pi, segments, endpoint=False)
    xs = cx + radius * np.cos(theta)
    ys = cy + radius * np.sin(theta)

    faces = []
    for j in range(segments):
        jn = (j + 1) % segments
        # Side wall
        faces.append([[xs[j], ys[j], z_bottom], [xs[jn], ys[jn], z_bottom], [xs[jn], ys[jn], z_top]])
        faces.append([[xs[j], ys[j], z_bottom], [xs[jn], ys[jn], z_top], [xs[j], ys[j], z_top]])
        # Bottom cap (normal -Z)
        faces.append([[cx, cy, z_bottom], [xs[jn], ys[jn], z_bottom], [xs[j], ys[j], z_bottom]])
        # Top cap (normal +Z)
        faces.append([[cx, cy, z_top], [xs[j], ys[j], z_top], [xs[jn], ys[jn], z_top]])

    return np.array(faces, dtype=np.float32)


def build_dial_feet_tris(preset: DialPreset) -> np.ndarray:
    """Build optional underside dial-foot cylinders (z in [-foot_length, 0])."""
    if not preset.foot_positions:
        return np.zeros((0, 3, 3), dtype=np.float32)

    parts = []
    foot_r = preset.foot_diameter / 2.0
    for rad, angle_deg in preset.foot_positions:
        ang = np.deg2rad(angle_deg)
        cx = rad * np.cos(ang)
        cy = rad * np.sin(ang)
        parts.append(_build_cylinder_tris(cx, cy, foot_r, -preset.foot_length, 0.0))

    return np.concatenate(parts, axis=0)


def boxes_to_tris(
    xs: np.ndarray,
    ys: np.ndarray,
    z_bottoms: Union[float, np.ndarray],
    z_tops: np.ndarray,
    size: float,
) -> np.ndarray:
    """Vectorized watertight box generator for (x, y, z_bottom, z_top) columns."""
    n = len(xs)
    if n == 0:
        return np.zeros((0, 3, 3), dtype=np.float32)

    hs = size / 2.0
    x0, x1 = xs - hs, xs + hs
    y0, y1 = ys - hs, ys + hs
    z0 = np.full(n, z_bottoms, dtype=np.float64) if np.isscalar(z_bottoms) else np.asarray(z_bottoms, dtype=np.float64)
    z1 = np.asarray(z_tops, dtype=np.float64)

    v = np.zeros((n, 8, 3), dtype=np.float32)
    v[:, 0] = np.stack([x0, y0, z0], axis=1)
    v[:, 1] = np.stack([x1, y0, z0], axis=1)
    v[:, 2] = np.stack([x1, y1, z0], axis=1)
    v[:, 3] = np.stack([x0, y1, z0], axis=1)
    v[:, 4] = np.stack([x0, y0, z1], axis=1)
    v[:, 5] = np.stack([x1, y0, z1], axis=1)
    v[:, 6] = np.stack([x1, y1, z1], axis=1)
    v[:, 7] = np.stack([x0, y1, z1], axis=1)

    tri_idx = np.array(
        [
            [0, 2, 1], [0, 3, 2],  # bottom
            [4, 5, 6], [4, 6, 7],  # top
            [0, 1, 5], [0, 5, 4],  # front
            [2, 3, 7], [2, 7, 6],  # back
            [1, 2, 6], [1, 6, 5],  # right
            [3, 0, 4], [3, 4, 7],  # left
        ]
    )
    return v[:, tri_idx, :].reshape(-1, 3, 3)


def build_white_base_tris(
    preset: DialPreset,
    segments: int = 180,
    include_feet: bool = False,
) -> np.ndarray:
    """Build a smooth circular annular disc from z=0 to z=preset.base_z."""
    theta = np.linspace(0.0, 2.0 * np.pi, segments, endpoint=False)
    xi, yi = preset.r_hole * np.cos(theta), preset.r_hole * np.sin(theta)
    xo, yo = preset.r_max * np.cos(theta), preset.r_max * np.sin(theta)
    bz = preset.base_z

    faces = []
    for j in range(segments):
        jn = (j + 1) % segments
        # Top annular ring
        faces.append([[xi[j], yi[j], bz], [xo[j], yo[j], bz], [xo[jn], yo[jn], bz]])
        faces.append([[xi[j], yi[j], bz], [xo[jn], yo[jn], bz], [xi[jn], yi[jn], bz]])
        # Bottom annular ring
        faces.append([[xi[j], yi[j], 0.0], [xo[jn], yo[jn], 0.0], [xo[j], yo[j], 0.0]])
        faces.append([[xi[j], yi[j], 0.0], [xi[jn], yi[jn], 0.0], [xo[jn], yo[jn], 0.0]])
        # Outer wall
        faces.append([[xo[j], yo[j], 0.0], [xo[jn], yo[jn], 0.0], [xo[jn], yo[jn], bz]])
        faces.append([[xo[j], yo[j], 0.0], [xo[jn], yo[jn], bz], [xo[j], yo[j], bz]])
        # Inner pinion wall
        faces.append([[xi[j], yi[j], bz], [xi[jn], yi[jn], bz], [xi[jn], yi[jn], 0.0]])
        faces.append([[xi[j], yi[j], bz], [xi[jn], yi[jn], 0.0], [xi[j], yi[j], 0.0]])

    tris = np.array(faces, dtype=np.float32)
    if include_feet:
        feet_tris = build_dial_feet_tris(preset)
        if len(feet_tris) > 0:
            tris = np.concatenate([tris, feet_tris], axis=0)
    return tris


def build_single_body_tris(
    design: str,
    preset: DialPreset,
    n_r: int = 120,
    n_t: int = 240,
    include_feet: bool = False,
    palette_name: str = DEFAULT_PALETTE,
) -> Tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Build a single-body watertight STL mesh for a mathematical watch dial."""
    r_vals = np.linspace(preset.r_hole, preset.r_max, n_r)
    t_vals = np.linspace(0.0, 2.0 * np.pi, n_t, endpoint=False)
    R, T = np.meshgrid(r_vals, t_vals, indexing="ij")
    X, Y = R * np.cos(T), R * np.sin(T)
    Z, _, _, _ = evaluate_design(design, R, T, preset, palette_name=palette_name)

    faces = []

    def add_quad(p1, p2, p3, p4):
        faces.append([p1, p2, p3])
        faces.append([p1, p3, p4])

    for i in range(n_r - 1):
        for j in range(n_t):
            jn = (j + 1) % n_t
            add_quad(
                [X[i, j], Y[i, j], Z[i, j]],
                [X[i + 1, j], Y[i + 1, j], Z[i + 1, j]],
                [X[i + 1, jn], Y[i + 1, jn], Z[i + 1, jn]],
                [X[i, jn], Y[i, jn], Z[i, jn]],
            )
            add_quad(
                [X[i, j], Y[i, j], 0.0],
                [X[i, jn], Y[i, jn], 0.0],
                [X[i + 1, jn], Y[i + 1, jn], 0.0],
                [X[i + 1, j], Y[i + 1, j], 0.0],
            )

    for j in range(n_t):
        jn = (j + 1) % n_t
        add_quad(
            [X[-1, j], Y[-1, j], 0.0],
            [X[-1, jn], Y[-1, jn], 0.0],
            [X[-1, jn], Y[-1, jn], Z[-1, jn]],
            [X[-1, j], Y[-1, j], Z[-1, j]],
        )
        add_quad(
            [X[0, j], Y[0, j], Z[0, j]],
            [X[0, jn], Y[0, jn], Z[0, jn]],
            [X[0, jn], Y[0, jn], 0.0],
            [X[0, j], Y[0, j], 0.0],
        )

    tris = np.array(faces, dtype=np.float32)
    if include_feet:
        feet_tris = build_dial_feet_tris(preset)
        if len(feet_tris) > 0:
            tris = np.concatenate([tris, feet_tris], axis=0)
    return tris, X, Y, Z


def build_bayer_assembly(
    design: str,
    preset: DialPreset,
    pixel_size: float = 0.30,
    layer_height: float = 0.08,
    include_feet: bool = False,
    palette_name: str = DEFAULT_PALETTE,
) -> Dict[str, np.ndarray]:
    """Build 4-part XY Bayer-dithered multi-filament assembly."""
    coords = np.arange(-preset.r_max, preset.r_max + pixel_size, pixel_size)
    X, Y = np.meshgrid(coords, coords, indexing="ij")
    R = np.hypot(X, Y)
    T = np.arctan2(Y, X)

    mask = (R >= preset.r_hole + pixel_size * 0.5) & (R <= preset.r_max - pixel_size * 0.5)
    z_height, rc, gc, bc = evaluate_design(design, R, T, preset, mask=mask, palette_name=palette_name)
    z_top = np.maximum(preset.base_z + layer_height, z_height)

    total = rc + gc + bc + 1e-9
    p_r = rc / total
    p_rg = (rc + gc) / total

    ix, iy = np.indices(X.shape)
    threshold = BAYER_4X4[ix % 4, iy % 4]

    head2_mask = mask & (threshold < p_r)
    head3_mask = mask & (threshold >= p_r) & (threshold < p_rg)
    head4_mask = mask & (threshold >= p_rg)

    return {
        "1_base": build_white_base_tris(preset, include_feet=include_feet),
        "2_low": boxes_to_tris(X[head2_mask], Y[head2_mask], preset.base_z, z_top[head2_mask], pixel_size),
        "3_mid": boxes_to_tris(X[head3_mask], Y[head3_mask], preset.base_z, z_top[head3_mask], pixel_size),
        "4_accent": boxes_to_tris(X[head4_mask], Y[head4_mask], preset.base_z, z_top[head4_mask], pixel_size),
    }


def build_stacked_assembly(
    design: str,
    preset: DialPreset,
    pixel_size: float = 0.30,
    layer_height: float = 0.08,
    include_feet: bool = False,
    palette_name: str = DEFAULT_PALETTE,
) -> Dict[str, np.ndarray]:
    """Build 4-part Z-stacked horizontal translucent sheet assembly.

    Each XY column's relief height is quantized into integer multiples of `layer_height`
    (default 0.08 mm) and partitioned vertically into Heads 2, 3, and 4 proportional
    to the local palette weights.
    """
    coords = np.arange(-preset.r_max, preset.r_max + pixel_size, pixel_size)
    X, Y = np.meshgrid(coords, coords, indexing="ij")
    R = np.hypot(X, Y)
    T = np.arctan2(Y, X)

    mask = (R >= preset.r_hole + pixel_size * 0.5) & (R <= preset.r_max - pixel_size * 0.5)
    z_height, rc, gc, bc = evaluate_design(design, R, T, preset, mask=mask, palette_name=palette_name)

    xs = X[mask]
    ys = Y[mask]
    relief = np.maximum(layer_height, z_height[mask] - preset.base_z)
    n_layers = np.maximum(1, np.rint(relief / layer_height).astype(np.int32))

    r_w = rc[mask]
    g_w = gc[mask]
    b_w = bc[mask]
    total = r_w + g_w + b_w + 1e-9
    p_r = r_w / total
    p_g = g_w / total

    n_r = np.rint(n_layers * p_r).astype(np.int32)
    n_g = np.rint(n_layers * p_g).astype(np.int32)
    # Ensure n_r + n_g <= n_layers so n_b >= 0
    overflow = np.maximum(0, (n_r + n_g) - n_layers)
    n_g = np.maximum(0, n_g - overflow)
    n_r = np.minimum(n_r, n_layers - n_g)
    n_b = n_layers - n_r - n_g

    z0_r = np.full(len(xs), preset.base_z, dtype=np.float64)
    z1_r = z0_r + n_r * layer_height
    z0_g = z1_r
    z1_g = z0_g + n_g * layer_height
    z0_b = z1_g
    z1_b = z0_b + n_b * layer_height

    m_r = n_r > 0
    m_g = n_g > 0
    m_b = n_b > 0

    return {
        "1_base": build_white_base_tris(preset, include_feet=include_feet),
        "2_low": boxes_to_tris(xs[m_r], ys[m_r], z0_r[m_r], z1_r[m_r], pixel_size),
        "3_mid": boxes_to_tris(xs[m_g], ys[m_g], z0_g[m_g], z1_g[m_g], pixel_size),
        "4_accent": boxes_to_tris(xs[m_b], ys[m_b], z0_b[m_b], z1_b[m_b], pixel_size),
    }


def _build_ribbon_tris(
    xs: np.ndarray,
    ys: np.ndarray,
    half_width: float,
    z_bottom: float,
    z_top: float,
    closed: bool = True,
) -> np.ndarray:
    """Build a watertight smooth 3D ribbon extruded along a 2D curve (xs, ys).

    Designed so Snapmaker Orca's Arachne wall generator traces each ribbon as
    a single continuous, unbroken curved extrusion path (zero square voxels).
    """
    n = len(xs)
    if n < 2:
        return np.zeros((0, 3, 3), dtype=np.float32)

    pts = np.stack([xs, ys], axis=1)
    if closed:
        tangents = np.roll(pts, -1, axis=0) - np.roll(pts, 1, axis=0)
    else:
        tangents = np.zeros_like(pts)
        tangents[1:-1] = pts[2:] - pts[:-2]
        tangents[0] = pts[1] - pts[0]
        tangents[-1] = pts[-1] - pts[-2]

    norms = np.hypot(tangents[:, 0], tangents[:, 1])[:, None] + 1e-9
    # Outward unit normal in XY plane
    normals = np.stack([tangents[:, 1], -tangents[:, 0]], axis=1) / norms

    outer = pts + half_width * normals
    inner = pts - half_width * normals

    faces = []

    def add_quad(p1, p2, p3, p4):
        faces.append([p1, p2, p3])
        faces.append([p1, p3, p4])

    seg_count = n if closed else n - 1
    for i in range(seg_count):
        inext = (i + 1) % n
        o0, o1 = outer[i], outer[inext]
        i0, i1 = inner[i], inner[inext]
        # Top face (+Z)
        add_quad([i0[0], i0[1], z_top], [o0[0], o0[1], z_top], [o1[0], o1[1], z_top], [i1[0], i1[1], z_top])
        # Bottom face (-Z)
        add_quad([i0[0], i0[1], z_bottom], [i1[0], i1[1], z_bottom], [o1[0], o1[1], z_bottom], [o0[0], o0[1], z_bottom])
        # Outer wall
        add_quad([o0[0], o0[1], z_bottom], [o1[0], o1[1], z_bottom], [o1[0], o1[1], z_top], [o0[0], o0[1], z_top])
        # Inner wall
        add_quad([i0[0], i0[1], z_top], [i1[0], i1[1], z_top], [i1[0], i1[1], z_bottom], [i0[0], i0[1], z_bottom])

    if not closed:
        # Start cap
        add_quad(
            [inner[0, 0], inner[0, 1], z_bottom],
            [outer[0, 0], outer[0, 1], z_bottom],
            [outer[0, 0], outer[0, 1], z_top],
            [inner[0, 0], inner[0, 1], z_top],
        )
        # End cap
        add_quad(
            [outer[-1, 0], outer[-1, 1], z_bottom],
            [inner[-1, 0], inner[-1, 1], z_bottom],
            [inner[-1, 0], inner[-1, 1], z_top],
            [outer[-1, 0], outer[-1, 1], z_top],
        )

    return np.array(faces, dtype=np.float32)


def _build_hour_indices_and_ring_tris(
    preset: DialPreset,
    line_width: float,
    z_bottom: float,
    z_top: float,
) -> np.ndarray:
    """Build crisp 12-hour applied baton indices (double at 12) + outer chapter ring."""
    parts = []
    r_max = preset.r_max

    # Subtle outer chapter ring framing the dial
    theta = np.linspace(0.0, 2.0 * np.pi, 180, endpoint=False)
    r_ring = r_max * 0.935
    parts.append(
        _build_ribbon_tris(
            r_ring * np.cos(theta),
            r_ring * np.sin(theta),
            half_width=line_width * 0.52,
            z_bottom=z_bottom,
            z_top=z_top,
            closed=True,
        )
    )

    # 12 applied baton indices (12 o'clock at +Y, pi/2)
    r_in = r_max * 0.74
    r_out = r_max * 0.895
    for h in range(12):
        ang = np.pi / 2.0 - h * (np.pi / 6.0)
        ca, sa = np.cos(ang), np.sin(ang)
        # Perpendicular unit vector for double-baton offset at 12 o'clock
        px, py = -sa, ca
        if h == 0:
            # Signature Grand Seiko double baton at 12 o'clock
            offset = line_width * 0.85
            for sgn in (-1.0, 1.0):
                xs = np.array([r_in * ca + sgn * offset * px, r_out * ca + sgn * offset * px])
                ys = np.array([r_in * sa + sgn * offset * py, r_out * sa + sgn * offset * py])
                parts.append(
                    _build_ribbon_tris(xs, ys, half_width=line_width * 0.52, z_bottom=z_bottom, z_top=z_top, closed=False)
                )
        else:
            is_cardinal = (h % 3) == 0
            hw = line_width * (0.65 if is_cardinal else 0.52)
            xs = np.array([r_in * ca, r_out * ca])
            ys = np.array([r_in * sa, r_out * sa])
            parts.append(
                _build_ribbon_tris(xs, ys, half_width=hw, z_bottom=z_bottom, z_top=z_top, closed=False)
            )

    return np.concatenate(parts, axis=0)


def _extract_contour_ribbons(
    X: np.ndarray,
    Y: np.ndarray,
    F: np.ndarray,
    levels: Tuple[float, ...],
    r_min: float,
    r_max: float,
    half_width: float,
    z_bottom: float,
    z_top: float,
) -> list:
    """Extract smooth iso-contour ribbons of scalar field F(X, Y) inside [r_min, r_max]."""
    import contourpy

    cgen = contourpy.contour_generator(x=X, y=Y, z=F)
    parts = []
    for lvl in levels:
        for line in cgen.lines(float(lvl)):
            if len(line) < 4:
                continue
            r = np.hypot(line[:, 0], line[:, 1])
            inside = (r >= r_min) & (r <= r_max)
            # Split into contiguous segments inside the dial annulus
            idx = np.flatnonzero(inside)
            if len(idx) < 3:
                continue
            splits = np.where(np.diff(idx) > 1)[0] + 1
            for seg_idx in np.split(idx, splits):
                if len(seg_idx) < 3:
                    continue
                seg = line[seg_idx]
                # Skip tiny noisy flecks (< 0.8 mm arc length)
                arc = float(np.sum(np.hypot(np.diff(seg[:, 0]), np.diff(seg[:, 1]))))
                if arc < 0.8:
                    continue
                is_closed = (
                    len(seg) == len(line)
                    and float(np.hypot(seg[0, 0] - seg[-1, 0], seg[0, 1] - seg[-1, 1])) < 0.25
                )
                if is_closed:
                    seg = seg[:-1]
                parts.append(
                    _build_ribbon_tris(
                        seg[:, 0],
                        seg[:, 1],
                        half_width=half_width,
                        z_bottom=z_bottom,
                        z_top=z_top,
                        closed=is_closed,
                    )
                )
    return parts


def build_ribbon_assembly(
    design: str,
    preset: DialPreset,
    line_width: float = 0.42,
    layer_height: float = 0.08,
    include_feet: bool = False,
    palette_name: str = DEFAULT_PALETTE,
) -> Dict[str, np.ndarray]:
    """Build a 4-head, zero-voxel, continuous-ribbon assembly for Snapmaker Orca.

    All parts are grounded directly to z = base_z (zero floating mid-air geometry) and
    are at least 2 layers tall (>= 0.16 mm) with width ~1.24 * line_width so Snapmaker
    Orca slices 100% of every curve cleanly at 0.08 mm, 0.12 mm, or 0.16 mm layer heights.
    """
    _ = palette_name  # Palette colors/names are applied in save_3mf
    r_start = preset.r_hole + max(1.1, line_width * 2.5)
    r_end = preset.r_max * 0.905
    # 1.24 * line_width (~0.52 mm for 0.4 mm nozzle) guarantees zero dropped walls in Orca
    half_w = line_width * 0.62

    z_base = preset.base_z
    # Every part rests solidly on z_base (no floating layers!) with distinct micro-relief heights:
    # Head 1 (base):   0.00 -> 0.24 mm (3 layers @ 0.08)
    # Head 2 (low):    0.24 -> 0.40 mm (2 layers @ 0.08, 0.16 mm tall)
    # Head 3 (mid):    0.24 -> 0.48 mm (3 layers @ 0.08, 0.24 mm tall)
    # Head 4 (accent): 0.24 -> 0.56 mm (4 layers @ 0.08, 0.32 mm tall, 0.56 mm NH35-safe max)
    z_h2_top = min(preset.total_z - 2.0 * layer_height, z_base + 2.0 * layer_height)
    z_h3_top = min(preset.total_z - layer_height, z_base + 3.0 * layer_height)
    z_h4_top = preset.total_z

    h2_parts = []
    h3_parts = []

    if design == "phyllotaxis":
        # Authentic Vogel / Fibonacci parastichy lattice scaled to nozzle resolution:
        # 8 CW x 13 CCW for 0.4 mm nozzle (clean spacing), 13 CW x 21 CCW for 0.2 mm nozzle
        n_cw, n_ccw = (13, 21) if line_width <= 0.30 else (8, 13)
        s = np.linspace(0.0, 1.0, 80)
        r_curve = r_start + (r_end - r_start) * np.sqrt(s)
        for k in range(n_cw):
            th = k * (2.0 * np.pi / n_cw) + 2.35 * np.sqrt(s)
            h2_parts.append(
                _build_ribbon_tris(
                    r_curve * np.cos(th),
                    r_curve * np.sin(th),
                    half_width=half_w,
                    z_bottom=z_base,
                    z_top=z_h2_top,
                    closed=False,
                )
            )
        for k in range(n_ccw):
            th = k * (2.0 * np.pi / n_ccw) - 1.75 * np.sqrt(s)
            h3_parts.append(
                _build_ribbon_tris(
                    r_curve * np.cos(th),
                    r_curve * np.sin(th),
                    half_width=half_w,
                    z_bottom=z_base,
                    z_top=z_h3_top,
                    closed=False,
                )
            )

    elif design == "math_guilloche":
        # Classic Swiss braided rose-engine guilloche:
        # Bold 12-petal rosettes (Head 2) woven with opposite-phase 12-petal rosettes (Head 3)
        theta = np.linspace(0.0, 2.0 * np.pi, 240, endpoint=False)
        pitch = line_width * 3.6
        radii = np.arange(r_start + 0.6, r_end - 0.6, pitch)
        for r0 in radii:
            env = np.clip((r0 - r_start) / (r_end - r_start + 1e-9), 0.0, 1.0)
            amp = (0.40 + 0.90 * env) * (preset.r_max / 17.25)
            r_a = np.clip(r0 + amp * np.cos(12.0 * theta), r_start, r_end)
            r_b = np.clip(r0 + amp * np.cos(12.0 * theta + np.pi), r_start, r_end)
            h2_parts.append(
                _build_ribbon_tris(
                    r_a * np.cos(theta),
                    r_a * np.sin(theta),
                    half_width=half_w,
                    z_bottom=z_base,
                    z_top=z_h2_top,
                    closed=True,
                )
            )
            h3_parts.append(
                _build_ribbon_tris(
                    r_b * np.cos(theta),
                    r_b * np.sin(theta),
                    half_width=half_w,
                    z_bottom=z_base,
                    z_top=z_h3_top,
                    closed=True,
                )
            )

    else:
        # True mathematical iso-contour extraction via marching squares (contourpy)
        from scipy.special import jn_zeros, jv

        grid_n = 260
        coords = np.linspace(-preset.r_max, preset.r_max, grid_n)
        X, Y = np.meshgrid(coords, coords)
        R = np.hypot(X, Y)
        T = np.arctan2(Y, X)
        rn = np.maximum(R / preset.r_max, 1e-4)

        if design == "roots_of_unity":
            # Exact 12 roots of unity at r = 0.68 * r_max with Cassini-oval separatrices
            rho12 = (rn / 0.68) ** 2.35
            fw = rho12 * np.exp(1j * 12.0 * T) - 1.0
            F = np.log1p(np.abs(fw))
            h3_parts = _extract_contour_ribbons(
                X, Y, F, (0.32, 0.60), r_start, r_end, half_w, z_base, z_h3_top
            )
            h2_parts = _extract_contour_ribbons(
                X, Y, F, (0.78, 1.02, 1.28), r_start, r_end, half_w, z_base, z_h2_top
            )

        elif design == "chladni_bessel":
            # Circular Chladni acoustic resonance standing waves: J_6(k*r)*cos(6*theta)
            k_bessel = jn_zeros(6, 3)[-1]
            F = jv(6, k_bessel * rn) * np.cos(6.0 * T)
            f_max = float(np.max(np.abs(F))) + 1e-9
            F_norm = F / f_max
            h2_parts = _extract_contour_ribbons(
                X, Y, F_norm, (0.16, 0.46), r_start, r_end, half_w, z_base, z_h2_top
            )
            h3_parts = _extract_contour_ribbons(
                X, Y, F_norm, (-0.16, -0.46), r_start, r_end, half_w, z_base, z_h3_top
            )

        else:
            # gyroid_slice: interlocking minimal-surface level sets
            scale = 1.15 * (14.25 / preset.r_max)
            z0 = 0.5
            F = (
                np.sin(scale * X) * np.cos(scale * Y)
                + np.sin(scale * Y) * np.cos(scale * z0)
                + np.sin(scale * z0) * np.cos(scale * X)
            )
            h2_parts = _extract_contour_ribbons(
                X, Y, F, (0.20, 0.72), r_start, r_end, half_w, z_base, z_h2_top
            )
            h3_parts = _extract_contour_ribbons(
                X, Y, F, (-0.20, -0.72), r_start, r_end, half_w, z_base, z_h3_top
            )

    return {
        "1_base": build_white_base_tris(preset, include_feet=include_feet),
        "2_low": np.concatenate(h2_parts, axis=0) if h2_parts else np.zeros((0, 3, 3), dtype=np.float32),
        "3_mid": np.concatenate(h3_parts, axis=0) if h3_parts else np.zeros((0, 3, 3), dtype=np.float32),
        "4_accent": _build_hour_indices_and_ring_tris(preset, line_width=line_width * 1.15, z_bottom=z_base, z_top=z_h4_top),
    }


def save_stl(tris: np.ndarray, path: Union[str, Path]) -> int:
    """Save a (N, 3, 3) triangle array to an STL file and return triangle count."""
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    n_tris = len(tris)
    if n_tris == 0:
        return 0
    m = mesh.Mesh(np.zeros(n_tris, dtype=mesh.Mesh.dtype))
    m.vectors = tris
    m.save(str(path))
    return n_tris
