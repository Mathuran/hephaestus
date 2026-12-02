#!/bin/sh
# Export every printable part to stl/ and run the printability checks.
set -e
cd "$(dirname "$0")"
mkdir -p stl
for part in strip strip_sample peg_top peg_bottom peg_plate bracket bar finial rosette_plate plug_plate dowels fit_coupon detent_coupon detent_pegs; do
  nice -n 10 openscad --backend=Manifold --export-format binstl -D "part=\"$part\"" -o "stl/$part.stl" hanger.scad 2>&1 | grep -E 'ERROR|WARNING' || true
done
python3 -I check_stl.py stl/*.stl
