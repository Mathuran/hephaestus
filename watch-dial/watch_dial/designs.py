"""Mathematical height-field and horological tonal-mapping functions for the 5 watch dial designs."""

from typing import Dict, Optional, Tuple

import numpy as np
from scipy.special import jn_zeros, jv

from .palettes import DEFAULT_PALETTE, PALETTES, DialPalette
from .presets import DialPreset

DESIGN_NAMES = (
    "roots_of_unity",
    "chladni_bessel",
    "math_guilloche",
    "phyllotaxis",
    "gyroid_slice",
)

DESIGN_DESCRIPTIONS: Dict[str, str] = {
    "roots_of_unity": "Complex Roots of Unity: f(w) = w^12 - 1 with 12 sculptural hour valleys",
    "chladni_bessel": "Circular Chladni Figures: J_6(k*r)*cos(6*theta) acoustic standing waves",
    "math_guilloche": "Mathematical Guilloche: 12-spoke rose + concentric ripples (Breguet-inspired)",
    "phyllotaxis": "Phyllotaxis (Vogel's Spiral): 137.508-deg golden-angle micro-domes with 12-hour accents",
    "gyroid_slice": "Polar-Mapped Minimal Surface: organic gyroid micro-relief (Snowflake-inspired)",
}


def hsv_to_rgb_vec(h: np.ndarray) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Vectorized HSV-to-RGB with S=1, V=1 for classic optical RGB mode."""
    h6 = (h % 1.0) * 6.0
    r = np.clip(np.abs(h6 - 3.0) - 1.0, 0.0, 1.0)
    g = np.clip(2.0 - np.abs(h6 - 2.0), 0.0, 1.0)
    b = np.clip(2.0 - np.abs(h6 - 4.0), 0.0, 1.0)
    return r, g, b


def _hour_index_mask(r: np.ndarray, theta: np.ndarray, r_max: float) -> np.ndarray:
    """Subtle Grand Seiko-style applied baton index mask at the 12 hour positions."""
    # 12 o'clock is at theta = pi/2
    r_norm = r / r_max
    # Angular distance to nearest 30-degree (pi/6) hour ray
    step = np.pi / 6.0
    ang = ((theta - np.pi / 2.0) + np.pi) % (2.0 * np.pi) - np.pi
    nearest = np.round(ang / step) * step
    d_ang = np.abs(ang - nearest)
    # Tangential half-width in mm (~0.32 mm baton half-width)
    tangential = r * d_ang
    in_radial = (r_norm >= 0.74) & (r_norm <= 0.90)
    # Slightly bolder 12, 3, 6, 9 cardinal indices
    cardinal = (np.abs(np.round(ang / step)) % 3) == 0
    half_w = np.where(cardinal, 0.36, 0.24)
    return in_radial & (tangential <= half_w)


def _scalar_to_tonal_weights(
    u: np.ndarray,
    index_mask: np.ndarray,
) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Map a smooth scalar u in [0, 1] onto (Head 2 low, Head 3 mid, Head 4 accent) weights.

    Produces a serene, cohesive horological gradient where ~60% of the dial lives in
    soft low/mid tones and Head 4 acts as a refined accent on ridges and 12-hour batons.
    """
    u = np.clip(u, 0.0, 1.0)
    # Smooth tent weights across Head 2 (0.0), Head 3 (0.55), Head 4 (1.0)
    w2 = np.clip(1.0 - u / 0.62, 0.0, 1.0) ** 1.25
    w3 = np.clip(1.0 - np.abs(u - 0.52) / 0.52, 0.0, 1.0) ** 1.15
    w4 = np.clip((u - 0.58) / 0.42, 0.0, 1.0) ** 1.5 * 0.65

    # Boost Head 4 cleanly on the 12-hour baton indices
    w2 = np.where(index_mask, 0.02, w2)
    w3 = np.where(index_mask, 0.08, w3)
    w4 = np.where(index_mask, 0.90, w4)
    return w2, w3, w4


def weights_to_display_rgb(
    w2: np.ndarray,
    w3: np.ndarray,
    w4: np.ndarray,
    palette: DialPalette,
) -> np.ndarray:
    """Blend Head 2/3/4 weights into an (..., 3) display RGB array in [0, 1]."""
    rgb_pal = palette.rgb_colors()  # (4, 3)
    total = w2 + w3 + w4 + 1e-9
    p2 = (w2 / total)[..., None]
    p3 = (w3 / total)[..., None]
    p4 = (w4 / total)[..., None]
    return np.clip(p2 * rgb_pal[1] + p3 * rgb_pal[2] + p4 * rgb_pal[3], 0.0, 1.0)


def evaluate_design(
    name: str,
    r: np.ndarray,
    theta: np.ndarray,
    preset: DialPreset,
    mask: Optional[np.ndarray] = None,
    palette_name: str = DEFAULT_PALETTE,
    hour_indices: bool = True,
) -> Tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Evaluate a mathematical dial design on polar coordinates (r, theta).

    Returns:
        z_height: Total Z height in mm (including base_z and center-hole taper).
        w2, w3, w4: Non-negative material weights for Snapmaker U1 Heads 2, 3, and 4.
    """
    if palette_name not in PALETTES:
        raise ValueError(f"Unknown palette '{palette_name}'. Choose from: {', '.join(PALETTES)}")

    r_max = preset.r_max
    r_hole = preset.r_hole
    x = r * np.cos(theta)
    y = r * np.sin(theta)
    is_classic_rgb = palette_name == "classic_rgb"

    if name == "roots_of_unity":
        # Radial power compression keeps the 12 exact roots at r = 0.74 * r_max
        # while preventing |w|^12 from collapsing to 0 across the inner dial.
        rn = np.maximum(r / r_max, 1e-4)
        rho12 = (rn / 0.74) ** 2.4
        f_w = rho12 * np.exp(1j * 12.0 * theta) - 1.0
        mag = np.log1p(np.abs(f_w))
        phase = np.angle(f_w)
        # Sculpted 12-root amphitheater valleys + subtle harmonic phase flutes
        z_raw = mag + 0.16 * np.cos(3.0 * phase)
        if is_classic_rgb:
            hue = (phase + np.pi) / (2.0 * np.pi)
            w2, w3, w4 = hsv_to_rgb_vec(hue)
        else:
            mag_norm = (mag - np.min(mag)) / (np.ptp(mag) + 1e-9)
            phase_wave = 0.5 + 0.5 * np.cos(phase)
            u_tone = 0.52 * mag_norm + 0.48 * phase_wave

    elif name == "chladni_bessel":
        k = jn_zeros(6, 3)[-1]
        wave = jv(6, k * (r / r_max)) * np.cos(6 * theta)
        z_raw = np.abs(wave)
        if is_classic_rgb:
            hue = (0.5 + 0.35 * np.sign(wave) + 0.15 * (theta / (2.0 * np.pi))) % 1.0
            w2, w3, w4 = hsv_to_rgb_vec(hue)
        else:
            # Smooth standing-wave shading: calm nodal valleys, sculpted antinodes
            u_tone = 0.5 + 0.5 * np.tanh(2.4 * wave / (np.max(np.abs(wave)) + 1e-9))

    elif name == "math_guilloche":
        z_raw = 0.55 * np.cos(12 * theta) + 0.45 * np.sin(24.0 * (r / r_max))
        if is_classic_rgb:
            offset = np.deg2rad(10.0)
            w2 = 0.5 + 0.5 * np.cos(12 * (theta - offset))
            w3 = 0.5 + 0.5 * np.cos(12 * theta)
            w4 = 0.5 + 0.5 * np.cos(12 * (theta + offset))
        else:
            # Fine Breguet-like radial shimmer with gentle outer vignette
            u_tone = 0.55 * ((z_raw - np.min(z_raw)) / (np.ptp(z_raw) + 1e-9)) + 0.35 * (r / r_max)

    elif name == "phyllotaxis":
        golden_angle = np.deg2rad(137.508)
        n_seeds = 260
        idx = np.arange(1, n_seeds + 1)
        scale_ratio = r_max / 14.25
        sr = (r_max - 0.8 * scale_ratio) * np.sqrt(idx / n_seeds)
        st = idx * golden_angle
        sx = sr * np.cos(st)
        sy = sr * np.sin(st)

        z_raw = np.zeros_like(r, dtype=np.float64)
        sigma2 = (0.32 * scale_ratio) ** 2
        for xi, yi, ri, ti in zip(sx, sy, sr, st):
            if ri < r_hole + 0.8 * scale_ratio:
                continue
            hour_align = np.cos(12 * ti)
            amp = 1.35 if (hour_align > 0.92 and ri > r_max * 0.65) else 0.85
            z_raw += amp * np.exp(-((x - xi) ** 2 + (y - yi) ** 2) / (2.0 * sigma2))

        if is_classic_rgb:
            hue = ((theta / (2.0 * np.pi)) + 0.35 * (r / r_max)) % 1.0
            w2, w3, w4 = hsv_to_rgb_vec(hue)
        else:
            u_tone = 0.65 * (z_raw / (np.max(z_raw) + 1e-9)) + 0.35 * (r / r_max)

    elif name == "gyroid_slice":
        scale = 1.45 * (14.25 / r_max)
        z0 = 0.5
        g_val = (
            np.sin(scale * x) * np.cos(scale * y)
            + np.sin(scale * y) * np.cos(scale * z0)
            + np.sin(scale * z0) * np.cos(scale * x)
        )
        z_raw = g_val
        if is_classic_rgb:
            w2 = 0.5 + 0.5 * np.sin(scale * x)
            w3 = 0.5 + 0.5 * np.sin(scale * y)
            w4 = 0.5 + 0.5 * np.cos(scale * (x - y))
        else:
            # Organic snowdrift / frozen-lake tonal gradient
            u_tone = 0.68 * ((g_val - np.min(g_val)) / (np.ptp(g_val) + 1e-9)) + 0.25 * (r / r_max)

    else:
        raise ValueError(f"Unknown design '{name}'. Choose from: {', '.join(DESIGN_NAMES)}")

    # Normalize relief height over valid dial region (or full array)
    if mask is not None and np.any(mask):
        z_min = float(np.min(z_raw[mask]))
        z_ptp = float(np.ptp(z_raw[mask]))
    else:
        z_min = float(np.min(z_raw))
        z_ptp = float(np.ptp(z_raw))

    z_norm = np.clip((z_raw - z_min) / (z_ptp + 1e-9), 0.0, 1.0)
    taper = np.clip((r - r_hole) / preset.taper_width, 0.0, 1.0)

    idx_mask = _hour_index_mask(r, theta, r_max) if (hour_indices and not is_classic_rgb) else np.zeros_like(r, dtype=bool)
    # Give applied 12-hour batons a crisp, flat-topped micro-elevation within safe clearance
    z_relief = np.where(idx_mask, np.maximum(z_norm, 0.92), z_norm * 0.85)
    z_height = preset.base_z + preset.relief_z * z_relief * taper

    if not is_classic_rgb:
        w2, w3, w4 = _scalar_to_tonal_weights(u_tone, idx_mask)

    return z_height, w2, w3, w4
