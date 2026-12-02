# Utensil Hanger v2 — print files

Snapmaker U1, 0.4 mm nozzle, PLA. Source: `hanger.scad` (OpenSCAD). Rebuild and check everything with `./export.sh`.

## Ready-made Orca project: prototype first
`orca/utensil_hanger_v2_lines_fit20_detent.3mf` holds the parts on named plates in printing order, with the U1 0.4 mm printer, `0.20mm Standard`, `Generic PLA`, the Textured PEI plate and the settings from this page already applied. Open it with File > Open Project. Filament 1 is white, 2 black, 3 yellow; change the filament preset if yours has its own. The other projects in `orca/` hold the old wood-grain strips and twisted bar, or strips with the tighter 0.15 mm sockets that stuck in the first test: do not print from them. `utensil_hanger_v2_lines_fit20.3mf` is the same design with the old friction-ridge lock: its pegs fit the new sockets but have no click.

| Plate | Contents | Colour | Time | PLA |
| :--- | :--- | :--- | :--- | :--- |
| **0** | Detent coupon, three test pegs | white | 28 min | 14 g |
| 1A | Section 1: two strips, 5 screw plugs | white | 3 h 10 min | 104 g |
| 1B | Left and middle brackets, 8 pegs, 4 dowels (one spare) | black | 1 h 36 min | 38 g |
| 1C | Section 1 bar, one piece | black | 37 min | 26 g |
| 1D | One end cap, 5 screw caps | black, white, yellow | 11 min | 3 g |
| 2A | Section 2: two strips, 5 screw plugs | white | 3 h 10 min | 104 g |
| 2B | Right bracket, 8 pegs, 8 dowels including the joint pins | black | 1 h 17 min | 26 g |
| 2C | Section 2 bar, one piece | black | 37 min | 26 g |
| 2D | One end cap, 3 screw caps | black, white, yellow | 10 min | 3 g |

Orca's estimates: lock test 28 min, section 1 about 5 h 35 min and 171 g, section 2 about 5 h 15 min and 160 g. The flowers are built from coloured parts, so they need no manual filament changes. Rebuild after a model change with `python3 make_orca_project.py`; it overwrites the project, so save your own edits under another name.

### 1. Lock test (plate 0)
Do the lock test below. Go on only when a peg clicks into place and holds firmly. The dowel fit is already settled (see below). The look of the lines is judged on the first strip of section 1 instead of a sample.

### 2. Section 1, the prototype (plates 1A to 1D)
The left half, 8 screws (4 long for the strips, 4 short for the brackets).
- Join left bracket, dowel, bar, dowel, middle bracket. Push the end cap onto the left end with the shortest dowel.
- Start the strips **8 mm in from the left limit** of your 520 mm space, so the finished hanger fits and sits centred.
- The middle bracket reaches 9 mm past the strip ends. That is correct: section 2 shares it.

Check before printing section 2:
1. Both strips and the bar printed flat, without lifted ends, and the front looks right.
2. Every peg goes in, turns and stays locked.
3. Your heaviest utensils hang from the top row and come off one-handed without releasing a peg.
4. The bar and brackets feel firm (glue a dowel if one works loose).
5. After a few days of cooking, nothing near the stove has softened or sagged.

### 3. Section 2 (plates 2A to 2D)
6 screws (4 long, 2 short). Put two joint pins into each strip end of section 1, slide the section 2 strips onto them, then build the bar rightwards from the middle bracket. The joint between the halves is only tested at this stage.

## What to print
| File in `stl/` | Qty | Part | Colour | Rough PLA, total |
| :--- | :--- | :--- | :--- | :--- |
| `detent_coupon.stl`, `detent_pegs.stl` | 1 each | **Print first**: three click-detent sockets and three test pegs | white, black | 9 g |
| `fit_coupon.stl` | 1 | Five plain sockets, three dowel holes (already printed once: socket 0.20 and the middle dowel hole, 0.12, won) | any | 18 g |
| `strip_sample.stl` | optional | 60 mm offcut to judge the lines before a whole strip (not in the Orca project) | white | 13 g |
| `strip.stl` | 4 | Peg strip, 252 mm, one thick line above and below the pegs | white | 205 g |
| `bracket.stl` | 3 | Handle-shaped bar bracket and row spacer | black | 37 g |
| `bar.stl` | 2 | Plain bar, 12 x 12 x 224.7 mm, lying flat | black | 52 g |
| `finial.stl` | 2 | Flower end caps | black, white, yellow | 1 g |
| `rosette_plate.stl` | 1 | 8 flower screw caps (6 used, on the brackets) | black, white, yellow | 1 g |
| `plug_plate.stl` | 1 | 10 plain screw plugs (8 used, on the strips) | white | 1 g |
| `peg_plate.stl` | 1 | 9 top pegs (45°) and 9 bottom pegs (15°) | black | 26 g |
| `dowels.stl` | 1 | 12 square joining dowels (10 used): 5 mm for the bar, 4 mm for the strip joints | any | 4 g |

`peg_top.stl` and `peg_bottom.stl` are single pegs for reprints. Weights are rough estimates; the plate table has Orca's figures.

## Print settings
The Orca project already has these. If you slice the STLs yourself, start from `0.20mm Standard @Snapmaker U1 (0.4 nozzle)`:

| Parts | Settings |
| :--- | :--- |
| All | Supports off. Every STL is already in its printing orientation: do not rotate or stand anything up |
| All | 4 walls, 20 % infill; leave the profile's 0.15 mm elephant foot compensation |
| Pegs, dowels | 100 % infill |
| Strips, strip sample, coupons | **Solid infill rotation template: 0**, so the front lines run along the strip |
| Bar | **6 walls**, 25 % infill, solid infill rotation template 0 |
| Strips, bar | 5 mm brim (262 mm with brim fits the 270 mm bed) |

**Strength of the bar.** It prints lying down, so its walls and layers run its whole length and bending does not pull layers apart. Keep it that way. In the sliced file, 95 % of the wall line length runs along the bar, with six walls each side.

## Colours (filament on hand: red, yellow, black, white)
**Chosen look: black iron and white enamel, like the cupboard's black hinge barrels and white straps.** No mixing needed.

The Orca project colours the flowers for you. If you slice the flower STLs yourself, they change filament by height. In Snapmaker Orca's preview, drag the layer slider to each point and add a filament change:

| Plate | Starts | To white at the first petal-only layer | To yellow at the first centre-dot layer |
| :--- | :--- | :--- | :--- |
| `finial.stl` | black | about 3.5 mm | about 4.7 mm |
| `rosette_plate.stl` | black | about 1.8 mm | about 2.7 mm |

Skip the yellow change for plain white flowers.

## Design rules used
| Item | Value |
| :--- | :--- |
| Peg section | Shaft: hexagon with two flat sides, 5.2 × 6.5 mm. Plug: 6 mm round with two print flats and a locking nub on one side (the top). Prints lying on a flat side |
| Peg knob | 1.4 mm lip on top; loops and holes of 8 mm or more pass |
| Peg strength | The shaft stresses were about 4 MPa with 220 g at the tip and 7 MPa with 400 g, breaking at roughly 3 kg (calculated, before the detent). The slot behind the detent leaf leaves about half the plug's bending strength where it ends, so by a rough hand estimate that spot now takes about 25 % more stress than the full plug did: the plug may be the weak point, at roughly 2 to 2.5 kg on the tip. Not recalculated or tested |
| Peg socket | Round bore, 0.20 mm gap per side (`fit`), 0.4 mm lead-in, and a V-shaped ring groove 6.5 mm down for the click detent. With `detent = false` the old friction ridge returns (`ridge_press`, 0.03 mm past the bore) and the groove is left out |
| Turn lock | The nub goes in through a side slot, turns 90° in a groove behind a lip about 3 mm thick, then comes back 1.2 mm into a notch (`travel`; 0.8 mm with the old lock). Locked, the nub can still rattle about 4° in the notch (a 0.20 mm clearance each side, an estimate); only the detent was changed. The hidden ledge slopes at 45°, so it needs no support |
| Click detent | Under the plug, opposite the nub, a 0.5 mm slot leaves a 0.9 mm leaf (`leaf_t`) that is free at the tip and carries a ring-shaped bump with 45° flanks, 0.6 mm tall (`bump_h`). It rubs lightly on the bare bore (pressed in about 0.2 mm) and clicks into the groove when the peg is pulled back, 0.1 mm short of the notch roof. The leaf's spring holds the peg in both directions, instead of a snug fit that wears away. Hand estimate for the hold: about 2 N light, 7 N at the peak of the click for a 0.9 mm leaf (not measured). Slot, leaf and groove print without supports and the sliced file keeps the slot open |
| Dowel holes | Square, turned to a diamond so they print without a bridge; 0.12 mm gap per side |
| Strip lines | V-shaped, 3.8 mm wide, 1.5 mm deep, centred 7.9 mm above and below the peg row (`line_w`, `line_d`, `line_y`) |
| Bar | Rectangular, 12 x 12 mm with 1 mm 45° edges. `bar_shape = "trap"` gives a trapezoid, 13 mm at the wall and 9 mm at the front |
| Bed-face edges | Small chamfers |
| Overhangs | All 46° or less from vertical, except one 5 mm bridge inside each finial |

Fit values are starting points. The click detent is new and untested in plastic (see the lock test below). In the first coupon print (2 December) the 0.20 socket took the peg at once and the 0.15 socket stuck until the peg had been worked in and out, so `fit` is 0.20. Snapmaker suggests 0.1–0.2 mm for snug fits and Prusa gives 0.2 mm as printer accuracy; only the coupon tells you what your printer does.

## First: the lock test (plate 0)
Print plate 0 (`detent_coupon.stl` and `detent_pegs.stl`), all in white, which saves the tool changes of a two-colour plate. White and black PLA can print very slightly differently, so reprint one black peg with the winning leaf before the real run. The coupon has three sockets labelled 2, 6 and 10: how hard the groove grips the bump, in hundredths of a millimetre. The three test pegs, left to right, have a thin, medium and thick leaf (0.8, 1.0, 1.2 mm). Push a peg in with the nub to the right, turn it anticlockwise until the nub points up, then pull it back until it clicks. Try all nine pairings and judge: (1) it clicks into place and is not hard to insert or turn; (2) pushing the peg back in by hand takes a clear push, and a utensil put on the peg does not move it; (3) after about twenty insertions the click is as firm as at first. Then note the pairing you like (leaf thickness and socket number): set `leaf_t` and `seat_press` to those values in `hanger.scad`, run `./export.sh` and `python3 make_orca_project.py`. If every pairing is too loose, raise `bump_h` by 0.1; too stiff or sticky, lower it by 0.1. If you like none, set `detent = false` for the old lock.

## Earlier: the plain fit test
Print `fit_coupon.stl`, one peg and one dowel. Sockets are labelled 5, 10, 15, 20, 25 (gap in hundredths of a mm), all with the slot on the right. Push the peg in with its nub to the right until the shoulder touches, turn it anticlockwise until the nub points up, then pull it back until it stops. Pick the tightest socket where it turns by hand without forcing from the first insertion, and then stays put when you pull and twist it. A socket that only fits after you work the peg in and out does not count: that wears the plastic away. To remove it: push, turn back, pull. If that socket is not 20, change `fit` at the top of `hanger.scad` and reprint the pegs too, because the bump height and groove follow `fit`. The three dowel holes (0.08, 0.12, 0.18; tightest at the bottom) were tried on 2 December: the middle one, 0.12, works best, which is what `dowel_fit` already is. Then run `./export.sh` and `python3 make_orca_project.py`.

## Hardware
14 flat-head screws, #8 (or 4 mm): 1¼ in (30–35 mm) for the strips (8), 1 in (25 mm) for the brackets (6), with wall anchors to suit your wall.

## Assembly
1. On a table, join left to right: bracket, dowel (12.4 mm), bar, dowel, middle bracket, dowel, bar, dowel, right bracket. Push a finial onto each outer end with the shortest dowel. A dab of glue stops anything working loose.
2. Mount every strip with **most side slots opening to the right** (never turned round by 180°, although the screw holes would still line up). Level and screw the bottom pair (two 4 mm × 15 mm dowels align the joint).
3. Rest the bar assembly on the strip, screw the brackets, then butt the top strip onto the brackets and screw it. The brackets set the row spacing (bottom peg to top peg: 150 mm).
4. Press a flower cap into each bracket screw seat and a plain plug into each strip screw seat.
5. Fit each peg: push it in with the nub to the right until the shoulder touches, turn it anticlockwise until the nub points up, and pull it back until it stops. To move it: push, turn back, pull out. In the 1st and 14th sockets of each strip (beside the screws) the slot is on the left: start with the nub left and turn clockwise. Per your rule, heavy and big utensils go on top, light ones below.
   A top peg cannot be turned past another top peg in the next socket on its slot side: take that neighbour out first. Pegs two sockets apart are clear.

## Size and placement
- Overall about **515 mm wide**, 178 mm tall, 46 mm deep. Your measured space is 520 mm, so there is under 3 mm per side: measure at the mounting height, or leave off the cabinet-side finial.
- Mount above the tile line, about 300 mm above the light switch plate or higher.

## Not verified
- Nothing of this design has been printed beyond the first fit coupon. All nine plates of the Orca project were test-sliced from the command line (2 December, after the detent), and the sliced test pegs keep the leaf slot open.
- Bar and bracket strength under load is untested. By section shape the bar is about 1.7 times as strong as the old twisted one, before counting the better layer direction, and the old 5 mm joint at mid-span is gone. The bracket arms still print upright, across their layers.
- The 0.20 socket fitted well on the printed coupon, with the peg printed when `ridge_press` gave 0.03 mm of interference. Full strips with 0.20 sockets are not printed yet. The dowel holes (0.12 mm gap) fitted best of the three on the coupon.
- **The click detent is untested in plastic.** Its force, the leaf's life (PLA can creep or fatigue) and the grip after wear are hand estimates. The leaf is bent by about 0.2 mm on the bare bore, which I put at about 1 % strain, but a printed leaf that sits bent all day could creep: the bump is meant to sit in the groove, with the leaf nearly relaxed, when the peg is locked. The 4° rattle of the nub in its notch is unchanged. Peg strength is calculated, not tested. `renders/lock.png` shows how the lock works (drawn before the detent).
- **Heat:** the U1's PLA profile lists a softening point of 45 °C. Your stove is close to this wall; if the spot gets warm or steamy, use PETG.

The simulator in `../index.html` still models the earlier wedge design.

## References
- [Snapmaker U1 specifications](https://www.snapmaker.com/en-US/snapmaker-u1/specs)
- [Snapmaker: 3D printing tolerances](https://www.snapmaker.com/blog/3d-printing-tolerances)
- [Prusa: modeling with 3D printing in mind](https://help.prusa3d.com/article/modeling-with-3d-printing-in-mind_164135)
- [Snapmaker: getting started with Full Spectrum slicing](https://blog.snapmaker.com/blog/getting-started-with-full-spectrum-slicing/)
- Socket-and-insert idea: [Honeycomb Storage Wall](https://www.printables.com/model/152592-honeycomb-storage-wall) and its [improved hex inserts](https://www.printables.com/model/926144-honeycomb-storage-wall-improved-hex-inserts)

## Earlier version
The wood-grain strips, twisted bar and flower collars are kept in `archive/2026-12-01_wood_and_twisted_bar/`.
