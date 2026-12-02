# Kitchen Utensil Hanger — Project Handoff

## 1. Project Goal & Design Concept
Design and 3D-print a wall-mounted kitchen utensil rack (spatulas, ladles, slotted spoons) inspired by the dynamic pivoting-arm motion of the [LIHIT LAB A-3575 Firm Book End](https://www.eng.lihit-lab.com/a-3575/) and 3D-printable riffs like [Kit Crafters' Modular Stand-Up Bookstand](https://makerworld.com/en/models/406386-modular-stand-up-bookstand).

**Core mechanism:**
- A horizontal row of 20 narrow, independently pivoting tapered hook-fins sits on a lower axle inside a wall-mounted rail.
- Pushing a utensil handle straight toward the wall swings the fins touching the solid handle **up and back** (`+56° CCW`) into the open upper housing.
- Whichever **1 to 4 adjacent fins** align with the handle's hanging hole remain at `0°`, pass cleanly through the hole, and support the utensil once lowered.
- Gravity pulls the loaded fin(s) clockwise onto an integrated **lower stop bar**, locking the load into the housing. Lifting the utensil releases it and lets the pushed-up fins swing smoothly back to `0°` by gravity alone (no springs).

## 2. Current Workspace Files
All files live in `/Users/mathuransadagopan/WorkSpace/art-and-craft/kitchen-utensil-hanger/`:

| File | Purpose |
| :--- | :--- |
| `index.html` | Entry point for the interactive 3D CAD & Handle Clearance Test Lab (open in any browser). |
| `app.js` | Three.js procedural 3D CAD assembly, real-time kinematic push/hang/release solver, live `v1` vs. `v2` hook comparison, live `v2` reach/height tuning sliders, automated 6-handle pass/fail matrix, synchronized 2D side/front schematics, and binary `.stl` exporter. |
| `styles.css` | Responsive dark-mode UI stylesheet (mobile- and desktop-friendly with window-height 3D viewport sizing). |
| `test_hook_clearances.js` | Standalone Node.js geometric sweep and tunnel-intersection verifier comparing `v1` vs. `v2` across 6 handle shapes (rewritten from `test_hook_clearances.py`). Run with `node test_hook_clearances.js`. |

## 3. Current Locked CAD Parameters (`v2 Universal Slim-Tongue`)
All dimensions in millimeters:

- **Rail Housing**: `168.0 mm` total width (`144.0 mm` inner cavity + `2 × 12.0 mm` side cheeks; fits 180 mm beds), `62.0 mm` tall, `6.0 mm` backplate, `32.0 mm` cheek depth.
- **Lower Stop Bar**: `Y = 6.0..26.0 mm`, `Z = 0..10.0 mm` (supports the flat resting heel of every fin at `Z = 10.2 mm`).
- **Pivot Axle**: Centered at `(Y = 18.0 mm, Z = 20.0 mm)`, `8.0 mm` flat-to-flat hex rod, `8.4 mm` hex sockets in side cheeks rotated `30°` for support-free printing, `9.8 mm` (`r = 4.9 mm`) circular bore in fins.
- **Fin Spacing & Width Taper**: 20 fins at `7.2 mm` pitch (`6.4 mm` hub width, `0.8 mm` clearance gap), tapering smoothly to `3.4 mm` width along the tongue/tip.
- **`v2` Slim-Tongue Hook Profile** (replaces `v1` Short J-Hook):
  - Straight, slim cantilevered tongue from `Y = 31.0 mm` to `Y = 58.0 mm` (`Z = 20.4..24.5 mm`, `4.1–4.4 mm` tall).
  - Low-profile rounded retention nib at `Y_max = 60.8 mm`, `Z_max = 25.7 mm` (`+1.2 mm` catch bump; `5.3 mm` total vertical envelope).
  - Usable horizontal cradle depth behind nib: **`27.1 mm`** (clears pushed-up neighboring fins at `Y = 30.5 mm`).
  - Rotated clearance at `+56° CCW`: max height `57.9 mm` (`< 62.0 mm` housing height), center of mass `CM_y = 23.19 mm` (`> 18.0 mm` pivot, guaranteeing gravity return).

## 4. Handle Clearance Test Results (`v1` vs. `v2`)
Verified via full horizontal insertion sweep (`test_hook_clearances.js`) requiring zero tunnel intersection and full nib clearance behind the front face of the handle:

| Handle Profile | Depth / Dia | Hole (W × H) | v1 Reach / Tunnel Clr | v2 Reach / Tunnel Clr | v2 Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Flat Metal Spatula | 3.2 mm | 14.0 × 14.0 mm | +7.0 mm / −1.0 mm | +22.9 mm / +8.9 mm | **PASS** |
| Thin Round Wood Spoon | Ø 14.0 mm | 6.5 × 6.5 mm | −3.8 mm / −14.5 mm | +12.1 mm / +1.2 mm | **PASS** |
| Std Round Wood Spoon | Ø 18.0 mm | 7.5 × 7.5 mm | −7.8 mm / −13.5 mm | +8.1 mm / +2.2 mm | **PASS** |
| Thick Bamboo Handle | Ø 22.0 mm | 9.0 × 9.0 mm | −11.8 mm / −12.0 mm | +4.1 mm / +3.7 mm | **PASS** |
| Oval Silicone Spatula | 15.0 mm | 10.0 × 10.0 mm | −4.8 mm / −11.0 mm | +11.1 mm / +4.7 mm | **PASS** |
| Ergonomic OXO Handle | 22.0 mm | 11.0 × 12.0 mm | −11.8 mm / −9.0 mm | +4.1 mm / +6.7 mm | **PASS** |

## 5. Structural, Material & Hidden Drywall Mounting Analysis
Design load: 5 heavy stainless steel utensils (`300 g` each) + `170 g` printed rack = **`1.67 kg` static** (`4.17 kg` under a 2.5× dynamic tug).

- **Single `v2` Hook-Fin** (350 g ladle on 1 fin): `4.07 MPa` static / `10.17 MPa` (2.5× tug) — well below printed PLA's [50–60 MPa tensile strength](https://ultimaker.com/learn/petg-vs-pla-vs-abs-3d-printing-strength-comparison/).
- **Lower Stop Bar**: `0.32 MPa` static / `0.79 MPa` dynamic — sturdy, but add a **3–4 mm fillet** at the backplate root and print with 4 walls because it loads across Z-layers.
- **Axle Rod (Known Bottleneck — Must Address in Final CAD)**: Lever equilibrium (`F_cradle` at `Y = 33–44 mm`, stop reaction at `Y = 23 mm`, pivot at `Y = 18 mm`) pulls **upward** on the 8 mm axle with `>2×` the utensil weight (`8.77 MPa` static / `21.93 MPa` dynamic across the 144 mm span). In PLA, sustained stress near 9 MPa risks [long-term creep](https://filamentspecs.com/creep-resistance-3d-printed-parts/) and bowing, especially near stove heat ([55–57.6 °C HDT](https://ca.qidi3d.com/blogs/print-lab/pla-petg-heavy-wall-hook-material-guide)).
  - **Fix options**: (1) Add a **center support rib** in the housing (halves span, drops rod stress 4× to ~2.2 MPa), or (2) size the bore/sockets for an **8 mm (or 5/16") steel/aluminum rod**. Print in **PETG** ([70–72 °C HDT](https://ca.qidi3d.com/blogs/print-lab/pla-petg-heavy-wall-hook-material-guide)) if mounted near a stove.
- **Hidden Drywall Mounting**: Peak anchor loads (2 anchors, 100 mm apart at `Z = 46 mm`) are **4.6 lb shear / 3.2 lb pull-out** per anchor — easily handled by two medium-duty **self-drilling threaded drywall anchors** ([25–75 lb](https://buildtoolhq.com/post/types-of-drywall-anchors)) or **3/16" toggle bolts** ([50–100+ lb](https://www.doityourself.com/stry/a-guide-to-weight-limits-for-toggle-bolts)).
  - **Recommended invisible mount**: Add a separate **4 mm printed French cleat** screwed to the drywall with a matching recessed pocket on the back of the rail housing. Hides all screws, lets you assemble all 20 fins flat on a counter, and lets the rack lift off for cleaning.

## 6. Recommended Next Steps in Antigravity
1. **Finish Interactive Testing**: Open `index.html`, test any additional handle shapes/hole sizes from your own kitchen drawer, and use the **v2 Hook Geometry Tuning** sliders if you want more or less reach/nib height.
2. **Build Final Production CAD**: Create a parametric CAD script (e.g., CadQuery, OpenSCAD, or Python STL generator) implementing:
   - The final tuned `v2` slim-tongue fin (`pivoting_hook_fin_v2.stl`).
   - Updated `rail_housing_v2.stl` with a **center axle support rib** (or 8 mm metal-rod socket), **3–4 mm stop-bar root fillet**, and **hidden French-cleat rear pocket**.
   - Matching `french_cleat_wall_mount.stl` with countersunk screw holes for drywall anchors.
3. **Print a Fit-Test Coupon First**: Print a 3-fin mini rail section (30 mm wide) before printing the full 168 mm rack to verify fin pivot clearance (`0.8 mm` axial gap, `0.3 mm` radial bore clearance) and real-world utensil feel on your printer.
