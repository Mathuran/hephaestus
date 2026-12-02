"""3D relief and horological palette preview renderer for watch dials."""

from pathlib import Path
from typing import Optional, Sequence, Union

import numpy as np

from .designs import evaluate_design, weights_to_display_rgb
from .palettes import DEFAULT_PALETTE, PALETTES
from .presets import DialPreset


def render_previews(
    designs: Sequence[str],
    preset: DialPreset,
    palette_name: str = DEFAULT_PALETTE,
    save_path: Optional[Union[str, Path]] = None,
    show: bool = False,
    n_r: int = 120,
    n_t: int = 240,
) -> Optional[Path]:
    """Render 3D relief + horological palette previews for one or more designs."""
    import matplotlib

    if not show:
        matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    palette = PALETTES[palette_name]
    r_vals = np.linspace(preset.r_hole, preset.r_max, n_r)
    t_vals = np.linspace(0.0, 2.0 * np.pi, n_t, endpoint=False)
    t_closed = np.append(t_vals, 2.0 * np.pi)
    R, T = np.meshgrid(r_vals, t_closed, indexing="ij")
    X, Y = R * np.cos(T), R * np.sin(T)

    count = len(designs)
    cols = min(3, count)
    rows = int(np.ceil(count / cols))
    fig = plt.figure(figsize=(6 * cols, 5.2 * rows), facecolor="#0F1115")

    for idx, design in enumerate(designs, 1):
        Z, w2, w3, w4 = evaluate_design(design, R, T, preset, palette_name=palette_name)
        rgb = weights_to_display_rgb(w2, w3, w4, palette)
        facecolors = np.concatenate([rgb, np.ones((*rgb.shape[:2], 1))], axis=-1)

        ax = fig.add_subplot(rows, cols, idx, projection="3d", facecolor="#0F1115")
        ax.plot_surface(
            X,
            Y,
            Z,
            facecolors=facecolors,
            linewidth=0,
            antialiased=True,
            shade=True,
        )
        ax.set_title(
            f"{design.replace('_', ' ').title()}\n{preset.name.upper()} {preset.outer_diameter:.1f} mm · {preset.total_z:.2f} mm Z · {palette.name}",
            color="#E8ECF2",
            fontsize=10,
            pad=8,
        )
        ax.view_init(elev=58, azim=-90)
        ax.set_zlim(0, max(2.2, preset.total_z * 3.5))
        ax.set_axis_off()

    plt.tight_layout()

    out_path = None
    if save_path is not None:
        out_path = Path(save_path)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        fig.savefig(str(out_path), dpi=200, facecolor=fig.get_facecolor())

    if show:
        plt.show()
    else:
        plt.close(fig)

    return out_path
