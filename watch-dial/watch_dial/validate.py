"""3MF mesh integrity validator, layer-by-layer print walkthrough, and multi-angle close-up proof renderer."""

from pathlib import Path
from typing import Dict, List, Tuple, Union
import xml.etree.ElementTree as ET
import zipfile

import numpy as np


def load_3mf_parts(path: Union[str, Path]) -> List[Tuple[int, str, str, np.ndarray]]:
    """Parse an exported .3mf archive into [(extruder, name, hex_color, tris), ...]."""
    ns = {"m": "http://schemas.microsoft.com/3dmanufacturing/core/2015/02"}
    with zipfile.ZipFile(path, "r") as zf:
        model_root = ET.fromstring(zf.read("3D/3dmodel.model"))
        settings_root = ET.fromstring(zf.read("Metadata/model_settings.config"))

    # Read basematerial colors
    mat_colors: List[str] = []
    for base in model_root.findall(".//m:basematerials/m:base", ns):
        mat_colors.append(base.attrib.get("displaycolor", "#CCCCCC"))

    # Read extruder assignments from model_settings.config
    extruder_by_id: Dict[str, int] = {}
    for part in settings_root.findall(".//part"):
        pid = part.attrib["id"]
        for md in part.findall("metadata"):
            if md.attrib.get("key") == "extruder":
                extruder_by_id[pid] = int(md.attrib["value"])

    results = []
    for obj in model_root.findall(".//m:resources/m:object", ns):
        mesh_el = obj.find("m:mesh", ns)
        if mesh_el is None:
            continue
        oid = obj.attrib["id"]
        name = obj.attrib.get("name", f"object_{oid}")
        pindex = int(obj.attrib.get("pindex", "0"))
        color = mat_colors[pindex] if pindex < len(mat_colors) else "#CCCCCC"
        extruder = extruder_by_id.get(oid, pindex + 1)

        verts = np.array(
            [
                [float(v.attrib["x"]), float(v.attrib["y"]), float(v.attrib["z"])]
                for v in mesh_el.findall("m:vertices/m:vertex", ns)
            ],
            dtype=np.float64,
        )
        idx = np.array(
            [
                [int(t.attrib["v1"]), int(t.attrib["v2"]), int(t.attrib["v3"])]
                for t in mesh_el.findall("m:triangles/m:triangle", ns)
            ],
            dtype=np.int32,
        )
        tris = verts[idx]
        results.append((extruder, name, color, tris))

    results.sort(key=lambda item: item[0])
    return results


def slice_triangles_at_z(tris: np.ndarray, z_plane: float) -> np.ndarray:
    """Intersect triangles with horizontal plane z = z_plane; return (M, 2, 2) XY line segments."""
    z = tris[:, :, 2]
    above = z > z_plane
    below = z < z_plane
    # Keep triangles that strictly straddle z_plane
    cross = np.any(above, axis=1) & np.any(below, axis=1)
    ctris = tris[cross]
    if len(ctris) == 0:
        return np.zeros((0, 2, 2), dtype=np.float64)

    segs = []
    edges = ((0, 1), (1, 2), (2, 0))
    for tri in ctris:
        pts = []
        for a, b in edges:
            za, zb = tri[a, 2], tri[b, 2]
            if (za <= z_plane < zb) or (zb <= z_plane < za):
                t = (z_plane - za) / (zb - za + 1e-12)
                pts.append(tri[a, :2] + t * (tri[b, :2] - tri[a, :2]))
        if len(pts) == 2:
            segs.append(pts)
    return np.array(segs, dtype=np.float64) if segs else np.zeros((0, 2, 2), dtype=np.float64)


def validate_and_render_proof(
    mf_path: Union[str, Path],
    layer_height: float = 0.08,
    out_dir: Union[str, Path] = "output",
) -> Tuple[Path, Path]:
    """Validate a .3mf file and render (1) layer-by-layer print walkthrough and (2) multi-angle + close-up proof."""
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    from matplotlib.collections import LineCollection, PolyCollection
    from mpl_toolkits.mplot3d.art3d import Poly3DCollection

    mf_path = Path(mf_path)
    out_dir = Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    stem = mf_path.stem

    parts = load_3mf_parts(mf_path)
    print(f"\n=== 3MF Print-Job Validation: {mf_path.name} ===")

    base_z_top = 0.0
    max_r = 0.0
    max_z = 0.0
    for extruder, name, color, tris in parts:
        v0, v1, v2 = tris[:, 0], tris[:, 1], tris[:, 2]
        vol = float(np.sum(np.einsum("ij,ij->i", v0, np.cross(v1, v2))) / 6.0)
        zmin, zmax = float(tris[:, :, 2].min()), float(tris[:, :, 2].max())
        rmax = float(np.hypot(tris[:, :, 0], tris[:, :, 1]).max())
        max_r = max(max_r, rmax)
        max_z = max(max_z, zmax)
        if extruder == 1:
            base_z_top = zmax
        grounded = (extruder == 1) or (zmin <= base_z_top + 1e-4)
        status = "OK" if (vol > 0 and grounded and (zmax - zmin) >= 0.15) else "WARN"
        print(
            f"  Head {extruder} ({name:28s}) z=[{zmin:.2f}, {zmax:.2f}] "
            f"h={zmax-zmin:.2f} mm  vol={vol:6.2f} mm^3  grounded={grounded}  [{status}]"
        )

    # --- 1. Layer-by-Layer Slicer Walkthrough ---
    n_layers = int(round(max_z / layer_height))
    layer_zs = [(i + 0.5) * layer_height for i in range(n_layers)]
    print(f"  Walking {n_layers} layers @ {layer_height:.2f} mm:")

    cols = min(4, n_layers)
    rows = int(np.ceil(n_layers / cols))
    fig, axes = plt.subplots(rows, cols, figsize=(4.5 * cols, 4.5 * rows), facecolor="#111318")
    axes_flat = np.atleast_1d(axes).ravel()

    for idx, z_mid in enumerate(layer_zs):
        ax = axes_flat[idx]
        ax.set_facecolor("#111318")
        active_heads = []
        for extruder, _, color, tris in parts:
            segs = slice_triangles_at_z(tris, z_mid)
            if len(segs) > 0:
                active_heads.append(f"H{extruder}")
                lc = LineCollection(segs, colors=color, linewidths=1.15)
                ax.add_collection(lc)
        z_top_lbl = (idx + 1) * layer_height
        print(f"    Layer {idx + 1} (z={z_top_lbl:.2f} mm): active={', '.join(active_heads) or 'NONE'}")
        ax.set_xlim(-max_r - 1.2, max_r + 1.2)
        ax.set_ylim(-max_r - 1.2, max_r + 1.2)
        ax.set_aspect("equal")
        ax.set_title(
            f"Layer {idx + 1} · z={z_top_lbl:.2f} mm\nActive: {', '.join(active_heads)}",
            color="#E8ECF2",
            fontsize=10,
            pad=6,
        )
        ax.axis("off")

    for j in range(n_layers, len(axes_flat)):
        axes_flat[j].axis("off")

    plt.tight_layout()
    walkthrough_path = out_dir / f"proof_{stem}_layers.png"
    fig.savefig(str(walkthrough_path), dpi=170, facecolor="#111318")
    plt.close(fig)

    # --- 2. Multi-Angle 3D + Macro Close-Up Proof ---
    fig2 = plt.figure(figsize=(18, 5.6), facecolor="#111318")

    # Panel A: Oblique 3D view (elev=42, azim=-55) — Z exaggerated 3x so step heights & curves pop clearly
    z_scale = 3.0
    for panel_idx, (title, elev, azim, lim_xy) in enumerate(
        [
            ("Oblique 3D Relief (3x Z-scale)", 42, -55, (-max_r - 0.8, max_r + 0.8)),
            ("Low Grazing Angle (Texture & Layer Steps)", 16, -35, (-max_r - 0.8, max_r + 0.8)),
        ],
        1,
    ):
        ax3 = fig2.add_subplot(1, 3, panel_idx, projection="3d", facecolor="#111318")
        for extruder, _, color, tris in parts:
            # Subsample slightly only if huge; keep all geometry crisp
            t_scaled = tris.copy()
            t_scaled[:, :, 2] *= z_scale
            # Simple directional shading from upper-left
            nrm = np.cross(t_scaled[:, 1] - t_scaled[:, 0], t_scaled[:, 2] - t_scaled[:, 0])
            nrm /= np.linalg.norm(nrm, axis=1, keepdims=True) + 1e-9
            light = np.array([-0.45, 0.45, 0.77])
            shade = np.clip(0.55 + 0.45 * (nrm @ light), 0.35, 1.0)
            rgb = np.array(
                [int(color[1:3], 16) / 255.0, int(color[3:5], 16) / 255.0, int(color[5:7], 16) / 255.0]
            )
            fcols = np.clip(shade[:, None] * rgb[None, :], 0.0, 1.0)
            poly = Poly3DCollection(t_scaled, facecolors=fcols, edgecolors="none", antialiased=False)
            ax3.add_collection3d(poly)
        ax3.set_xlim(lim_xy)
        ax3.set_ylim(lim_xy)
        ax3.set_zlim(0, max_z * z_scale * 3.5)
        ax3.view_init(elev=elev, azim=azim)
        ax3.set_title(title, color="#E8ECF2", fontsize=11, pad=6)
        ax3.set_axis_off()

    # Panel C: Macro Close-Up (12 o'clock -> 3 o'clock quadrant, true 1:1 mm grid!)
    ax_zoom = fig2.add_subplot(1, 3, 3, facecolor="#111318")
    for extruder, _, color, tris in parts:
        v1 = tris[:, 1] - tris[:, 0]
        v2 = tris[:, 2] - tris[:, 0]
        nz = v1[:, 0] * v2[:, 1] - v1[:, 1] * v2[:, 0]
        top = tris[nz > 1e-6][:, :, :2]
        pc = PolyCollection(top, facecolors=color, edgecolors="#101820", linewidths=0.12)
        ax_zoom.add_collection(pc)
    ax_zoom.set_xlim(-1.5, max_r * 0.98)
    ax_zoom.set_ylim(-1.5, max_r * 0.98)
    ax_zoom.set_aspect("equal")
    ax_zoom.set_title("Macro Close-Up (12–3 o'clock Quadrant, 1:1 mm)", color="#E8ECF2", fontsize=11, pad=6)
    ax_zoom.tick_params(colors="#9AA3B2", labelsize=8)
    for spine in ax_zoom.spines.values():
        spine.set_color("#2A303C")
    ax_zoom.set_xlabel("X (mm)", color="#9AA3B2", fontsize=8)
    ax_zoom.set_ylabel("Y (mm)", color="#9AA3B2", fontsize=8)

    plt.tight_layout()
    angles_path = out_dir / f"proof_{stem}_angles.png"
    fig2.savefig(str(angles_path), dpi=180, facecolor="#111318")
    plt.close(fig2)

    return walkthrough_path, angles_path
