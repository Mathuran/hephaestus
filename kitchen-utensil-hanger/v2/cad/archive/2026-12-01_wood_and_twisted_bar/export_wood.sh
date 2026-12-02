#!/bin/sh
# Export the flat-front strips, the wood-grain strips and the plain screw plugs, then run the printability checks.
# Usage: ./export_wood.sh [fine|knotty|straight|planks]   (picks the modelled grain; the flat strip is always built)
set -e
cd "$(dirname "$0")"
style="${1:-fine}"
mkdir -p stl
export_one() {   # wood_part  file_name  wood_style
  nice -n 10 openscad --backend=Manifold --export-format binstl -D "wood_part=\"$1\"" -D "wood_style=\"$3\"" \
    -o "stl/$2.stl" wood.scad 2>&1 | grep -E 'ERROR|WARNING' || true
}
export_one strip_a strip_flat flat
export_one sample flat_sample flat
export_one strip_a strip_wood_a "$style"
export_one strip_b strip_wood_b "$style"
export_one plug_plate plug_plate "$style"
export_one sample wood_sample "$style"
python3 -I check_stl.py stl/strip_flat.stl stl/flat_sample.stl stl/strip_wood_a.stl stl/strip_wood_b.stl stl/plug_plate.stl stl/wood_sample.stl
