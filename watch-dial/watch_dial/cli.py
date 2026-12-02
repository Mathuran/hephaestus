"""Unified CLI for generating and previewing mathematical 3D-printed watch dials."""

import argparse
from pathlib import Path
from typing import List, Optional

from .designs import DESIGN_DESCRIPTIONS, DESIGN_NAMES
from .export_3mf import save_3mf
from .geometry import (
    build_bayer_assembly,
    build_ribbon_assembly,
    build_single_body_tris,
    build_stacked_assembly,
    save_stl,
)
from .palettes import DEFAULT_PALETTE, PALETTES
from .presets import PRESETS
from .preview import render_previews
from .validate import validate_and_render_proof


def _resolve_designs(design_arg: str) -> List[str]:
    if design_arg == "all":
        return list(DESIGN_NAMES)
    if design_arg not in DESIGN_NAMES:
        raise SystemExit(
            f"Unknown design '{design_arg}'. Choose from: {', '.join(DESIGN_NAMES)}, or 'all'."
        )
    return [design_arg]


def cmd_list(_args: argparse.Namespace) -> None:
    print("Available Mathematical Designs:")
    for name in DESIGN_NAMES:
        print(f"  - {name:16s}  {DESIGN_DESCRIPTIONS[name]}")

    print("\nAvailable Horological 4-Head Color Palettes:")
    for key, pal in PALETTES.items():
        swatches = " / ".join(pal.hex_colors())
        print(f"  - {key:12s}  [{swatches}]  {pal.description}")

    print("\nAvailable Watch-Case Presets (Real-Watch Clearance):")
    for key, p in PRESETS.items():
        feet_info = f"{len(p.foot_positions)} dial feet" if p.foot_positions else "no dial feet"
        print(
            f"  - {key:8s}  case={p.case_diameter:4.1f} mm, dial={p.outer_diameter:4.1f} mm, "
            f"Z={p.base_z:.2f}+{p.relief_z:.2f}={p.total_z:.2f} mm ({feet_info}) — {p.description}"
        )


def cmd_generate(args: argparse.Namespace) -> None:
    preset = PRESETS[args.preset]
    designs = _resolve_designs(args.design)
    out_root = Path(args.output_dir)
    out_root.mkdir(parents=True, exist_ok=True)

    fmt = args.format
    if fmt is None:
        fmt = "stl" if args.mode == "single" else "both"

    for design in designs:
        tag = f"{design}_{preset.name}_{args.palette}_{args.mode}"
        print(
            f"\nGenerating [{design}] preset={preset.name} ({preset.outer_diameter:.1f} mm, "
            f"Z={preset.total_z:.2f} mm) palette={args.palette} mode={args.mode} feet={args.feet}..."
        )

        if args.mode == "single":
            tris, _, _, _ = build_single_body_tris(
                design, preset, include_feet=args.feet, palette_name=args.palette
            )
            if fmt in ("stl", "both"):
                stl_path = out_root / f"{tag}.stl"
                n = save_stl(tris, stl_path)
                print(f"  -> {stl_path} ({n:,} triangles)")
            if fmt in ("3mf", "both"):
                mf_path = out_root / f"{tag}.3mf"
                n = save_3mf(
                    {"1_base": tris},
                    mf_path,
                    assembly_name=tag,
                    palette_name=args.palette,
                )
                print(f"  -> {mf_path} ({n:,} triangles)")
        else:
            if args.mode == "ribbon":
                parts = build_ribbon_assembly(
                    design,
                    preset,
                    line_width=args.line_width,
                    layer_height=args.layer_height,
                    include_feet=args.feet,
                    palette_name=args.palette,
                )
            elif args.mode == "bayer":
                parts = build_bayer_assembly(
                    design,
                    preset,
                    pixel_size=args.pixel_size,
                    layer_height=args.layer_height,
                    include_feet=args.feet,
                    palette_name=args.palette,
                )
            else:
                parts = build_stacked_assembly(
                    design,
                    preset,
                    pixel_size=args.pixel_size,
                    layer_height=args.layer_height,
                    include_feet=args.feet,
                    palette_name=args.palette,
                )

            if fmt in ("stl", "both"):
                part_dir = out_root / tag
                part_dir.mkdir(parents=True, exist_ok=True)
                for part_name, tris in parts.items():
                    stl_path = part_dir / f"dial_{part_name}.stl"
                    n = save_stl(tris, stl_path)
                    if n > 0:
                        print(f"  -> {stl_path} ({n:,} triangles)")
                    else:
                        print(f"  -> skipped {stl_path} (0 triangles)")

            if fmt in ("3mf", "both"):
                mf_path = out_root / f"{tag}.3mf"
                n = save_3mf(
                    parts,
                    mf_path,
                    assembly_name=tag,
                    palette_name=args.palette,
                )
                print(f"  -> {mf_path} ({n:,} triangles, 4-head Snapmaker Orca metadata)")

    if args.preview or args.show_preview:
        preview_path = (
            out_root / f"preview_{args.design}_{preset.name}_{args.palette}.png"
            if args.preview
            else None
        )
        saved = render_previews(
            designs,
            preset,
            palette_name=args.palette,
            save_path=preview_path,
            show=args.show_preview,
        )
        if saved:
            print(f"\nSaved preview image -> {saved}")


def cmd_preview(args: argparse.Namespace) -> None:
    preset = PRESETS[args.preset]
    designs = _resolve_designs(args.design)
    saved = render_previews(
        designs,
        preset,
        palette_name=args.palette,
        save_path=args.save,
        show=args.show,
    )
    if saved:
        print(f"Saved preview image -> {saved}")


def cmd_validate(args: argparse.Namespace) -> None:
    walkthrough, angles = validate_and_render_proof(
        args.file, layer_height=args.layer_height, out_dir=args.output_dir
    )
    print(f"Saved layer walkthrough -> {walkthrough}")
    print(f"Saved multi-angle proof -> {angles}")


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="watch-dial",
        description="Mathematical 3D-printed watch dial generator for Snapmaker U1.",
    )
    sub = parser.add_subparsers(dest="command", required=True)

    p_list = sub.add_parser("list", help="List available mathematical designs, palettes, and presets")
    p_list.set_defaults(func=cmd_list)

    p_gen = sub.add_parser("generate", help="Generate STL and/or multi-material 3MF watch dials")
    p_gen.add_argument(
        "--design",
        default="gyroid_slice",
        choices=list(DESIGN_NAMES) + ["all"],
        help="Mathematical design to generate (or 'all')",
    )
    p_gen.add_argument(
        "--palette",
        default=DEFAULT_PALETTE,
        choices=list(PALETTES.keys()),
        help=f"Horological 4-head color palette (default: {DEFAULT_PALETTE})",
    )
    p_gen.add_argument(
        "--mode",
        default="ribbon",
        choices=["ribbon", "single", "bayer", "stacked"],
        help="Export mode: continuous rose-engine ribbons (default), single-body, XY Bayer, or Z-stacked",
    )
    p_gen.add_argument(
        "--line-width",
        type=float,
        default=0.42,
        help="Target nozzle extrusion width in mm for ribbon mode (0.42 for 0.4mm nozzle, 0.24 for 0.2mm nozzle)",
    )
    p_gen.add_argument(
        "--format",
        default=None,
        choices=["stl", "3mf", "both"],
        help="Output file format (defaults to 'stl' for single, 'both' for bayer/stacked)",
    )
    p_gen.add_argument(
        "--preset",
        default="sbga211",
        choices=list(PRESETS.keys()),
        help="Watch-case dimension preset (default: sbga211 Grand Seiko Snowflake scale)",
    )
    p_gen.add_argument(
        "--pixel-size",
        type=float,
        default=0.30,
        help="XY dither/stack cell size in mm (0.25-0.30 for 0.2mm nozzle, 0.40 for 0.4mm nozzle)",
    )
    p_gen.add_argument(
        "--layer-height",
        type=float,
        default=0.08,
        help="Slicer layer height in mm (default: 0.08)",
    )
    p_gen.add_argument(
        "--feet",
        action="store_true",
        help="Include underside dial-foot cylinders from the selected preset",
    )
    p_gen.add_argument(
        "--output-dir",
        default="output",
        help="Directory for exported files (default: output)",
    )
    p_gen.add_argument(
        "--preview",
        action="store_true",
        help="Save a 3D preview PNG in the output directory",
    )
    p_gen.add_argument(
        "--show-preview",
        action="store_true",
        help="Open an interactive 3D matplotlib preview window",
    )
    p_gen.set_defaults(func=cmd_generate)

    p_prev = sub.add_parser("preview", help="Render 3D preview images without exporting meshes")
    p_prev.add_argument(
        "--design",
        default="all",
        choices=list(DESIGN_NAMES) + ["all"],
        help="Mathematical design to preview (default: all)",
    )
    p_prev.add_argument(
        "--palette",
        default=DEFAULT_PALETTE,
        choices=list(PALETTES.keys()),
        help=f"Horological 4-head color palette (default: {DEFAULT_PALETTE})",
    )
    p_prev.add_argument(
        "--preset",
        default="sbga211",
        choices=list(PRESETS.keys()),
        help="Watch-case dimension preset (default: sbga211)",
    )
    p_prev.add_argument(
        "--save",
        default="output/preview_omiwatari.png",
        help="Path to save preview PNG",
    )
    p_prev.add_argument(
        "--show",
        action="store_true",
        help="Open an interactive 3D matplotlib preview window",
    )
    p_prev.set_defaults(func=cmd_preview)

    p_val = sub.add_parser("validate", help="Validate a .3mf file and render layer walkthrough + multi-angle proof")
    p_val.add_argument("file", help="Path to exported .3mf file")
    p_val.add_argument("--layer-height", type=float, default=0.08, help="Slicer layer height in mm (default: 0.08)")
    p_val.add_argument("--output-dir", default="output", help="Directory for proof images (default: output)")
    p_val.set_defaults(func=cmd_validate)

    return parser


def main(argv: Optional[List[str]] = None) -> None:
    parser = build_parser()
    args = parser.parse_args(argv)
    args.func(args)


if __name__ == "__main__":
    main()
