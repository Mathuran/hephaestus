# Mathematical 3D-Printed Watch Dial (`watch-dial`)

Generate 3D-printable, circular, 12-hour mechanical watch dials driven by mathematical functions, engineered for multi-head translucent RGB color mixing on a **Snapmaker U1** 3D printer.

## Features
- **5 Mathematical Designs:**
  1. `roots_of_unity` — Complex Roots of Unity (`w^12 - 1`) with phase-to-hue stained-glass RGB
  2. `chladni_bessel` — Circular Chladni Figures (`J_6(k*r) * cos(6*theta)`)
  3. `math_guilloche` — 12-spoke Rose Curves + Concentric Ripples with 10° RGB phase offset
  4. `phyllotaxis` — Vogel's Golden-Angle Spiral (`137.508°`) with boosted 12-hour outer nodes
  5. `gyroid_slice` — Polar-Mapped Minimal Surface (Gyroid slice) with alternating RGB waves
- **3 Export Modes:**
  - `single` — Single-body watertight relief STL
  - `bayer` — 4-part XY Bayer-dithered RGB + Opaque White Base assembly
  - `stacked` — 4-part Z-stacked horizontal RGB translucent sheets (`0.08 mm` layer increments)
- **Direct Multi-Material `.3mf` Export:** Pre-assigned Snapmaker Orca / OrcaSlicer toolhead metadata (`extruder` 1–4) plus multi-part `.stl` export.
- **Curated Horological Palettes (`--palette`):** `omiwatari` (glacier ice-blue), `snowflake` (alabaster & blued steel), `lake_suwa` (midnight indigo & pale gold), `shunbun` (muted sakura blush & titanium), `matcha_moss` (linen, sage, moss & bronze), plus `classic_rgb`.
- **Real-Watch Clearance & Presets:** Wristwatch presets (`sbga211` 34.5 mm Grand Seiko Snowflake scale, `nh35` 28.5 mm, `miyota` 31.0 mm) use `0.24 mm` base + `0.32 mm` micro-relief = **`0.56 mm` max thickness** (safely under the `0.60 mm` NH35 hour-hand limit), with optional `--feet` underside dial-foot geometry.

## Quick Start

```bash
source .venv/bin/activate
pip install -e .

# List all designs and presets
watch-dial list

# Render a 3D RGB preview of all 5 designs
watch-dial preview --design all --save output/preview_all.png

# Generate a 4-head XY Bayer-dithered NH35 Roots of Unity dial (both STL + 3MF)
watch-dial generate --design roots_of_unity --mode bayer --preset nh35 --format both --preview

# Generate a Z-stacked horizontal RGB Guilloche dial with underside dial feet
watch-dial generate --design math_guilloche --mode stacked --preset nh35 --feet --format 3mf
```

## Snapmaker Orca Workflow
- **Multi-material `.3mf`:** Open the `.3mf` file directly in Snapmaker Orca — toolheads 1–4 (White Base, Red, Green, Blue) are pre-assigned.
- **Multi-part `.stl`:** Drag all 4 `.stl` files onto the build plate simultaneously, click **Yes** to load as a single multi-part object, and assign Head 1–4 in the **Objects** tab.
- **Recommended Slicer Settings:** `0.08 mm` layer height, **Arachne** wall generator, **Concentric** or **Monotonic** top surface pattern, `0.2 mm` nozzle (`--pixel-size 0.30`) or `0.4 mm` nozzle (`--pixel-size 0.40`).
