# Utensil Hanger v2 — print files

Snapmaker U1, 0.4 mm nozzle, PLA. Source: `hanger.scad` (OpenSCAD). Rebuild and check everything with `./export.sh`.

## Ready-made Orca project: prototype first
`orca/utensil_hanger_v2_sections.3mf` holds the parts on named plates in printing order, with the U1 0.4 mm printer, `0.20mm Standard`, `Generic PLA`, the Textured PEI plate and the settings from this page already applied. Open it with File > Open Project. Filament 1 is white, 2 black, 3 yellow; change the filament preset if yours has its own.

| Plate | Contents | Colour | Time | PLA |
| :--- | :--- | :--- | :--- | :--- |
| **0** | Fit coupon, flat sample, one peg, one dowel | white | 59 min | 31 g |
| 1A | Section 1: two strips, 5 screw plugs | white | 3 h 7 min | 102 g |
| 1B | Left and middle brackets, 8 pegs, 5 dowels (one spare) | black | 1 h 36 min | 39 g |
| 1C | Two bar segments | black | 1 h 24 min | 18 g |
| 1D | One flower collar, one end cap, 5 screw caps | black, white, yellow | 26 min | 7 g |
| 2A | Section 2: two strips, 5 screw plugs | white | 3 h 7 min | 102 g |
| 2B | Right bracket, 8 pegs, 9 dowels including the joint pins | black | 1 h 18 min | 27 g |
| 2C | Two bar segments | black | 1 h 24 min | 18 g |
| 2D | One flower collar, one end cap, 3 screw caps | black, white, yellow | 25 min | 7 g |

Orca's estimates: fit test 1 h, section 1 about 6.5 h and 166 g, section 2 about 6 h and 154 g. The flowers are built from coloured parts, so they need no manual filament changes. Wood-grain strips are not in the project. Rebuild after a model change with `python3 make_orca_project.py`; it overwrites the project, so save your own edits under another name.

### 1. Fit test (plate 0)
Do the fit test below. Go on only when the peg locks well, a dowel fits and you like the flat surface.

### 2. Section 1, the prototype (plates 1A to 1D)
The left half, 8 screws (4 long for the strips, 4 short for the brackets).
- Join left bracket, dowel, bar, long dowel through the collar, bar, dowel, middle bracket. Push the end cap onto the left end with the shortest dowel.
- Start the strips **8 mm in from the left limit** of your 520 mm space, so the finished hanger fits and sits centred.
- The middle bracket reaches 9 mm past the strip ends. That is correct: section 2 shares it.

Check before printing section 2:
1. Both strips printed flat, without lifted ends, and the front looks right.
2. Every peg goes in, turns and stays locked.
3. Your heaviest utensils hang from the top row and come off one-handed without releasing a peg.
4. The bar and brackets feel firm (glue a dowel if one works loose).
5. After a few days of cooking, nothing near the stove has softened or sagged.

### 3. Section 2 (plates 2A to 2D)
6 screws (4 long, 2 short). Put two joint pins into each strip end of section 1, slide the section 2 strips onto them, then build the bar rightwards from the middle bracket. The joint between the halves is only tested at this stage.

## What to print
| File in `stl/` | Qty | Part | Colour | Rough PLA, total |
| :--- | :--- | :--- | :--- | :--- |
| `fit_coupon.stl` | 1 | **Print first**: five sockets, three dowel holes | any | 23 g |
| `strip_flat.stl` (trying now), or `strip_wood_a.stl` + `strip_wood_b.stl` | 4, or 2 + 2 | Peg strips, 252 mm: flat front or modelled grain (see the last section; `strip.stl` has grooved planks) | white | 255 g |
| `bracket.stl` | 3 | Handle-shaped bar bracket and row spacer | black | 53 g |
| `bar.stl` | 4 | Twisted bar segment, 106 mm | black | 47 g |
| `collar.stl` | 2 | Flower collar joining bar segments | black, white, yellow | 6 g |
| `finial.stl` | 2 | Flower end caps | black, white, yellow | 1 g |
| `rosette_plate.stl` | 1 | 16 flower screw caps (6 used, on the brackets) | black, white, yellow | 3 g |
| `plug_plate.stl` | 1 | 10 end-grain screw plugs (8 used, on the strips) | white | 1 g |
| `peg_plate.stl` | 1 | 9 top pegs (45°) and 9 bottom pegs (15°) | black | 26 g |
| `dowels.stl` | 1 | 14 square joining dowels (12 used): 5 mm for the bar, 4 mm for the strip joints | any | 6 g |
| `bar_sample.stl` | optional | 40 mm bar offcut for colour-mixing trials | mixed | 5 g |

`peg_top.stl` and `peg_bottom.stl` are single pegs for reprints. Weights are estimates from the mesh (4 walls, 20 % infill), not slicer figures.

## Print settings
Start from the `0.20mm Standard @Snapmaker U1 (0.4 nozzle)` profile in Snapmaker Orca, then:
- **Supports: off.** Every STL is already in its printing orientation. Do not rotate.
- **Walls: 4**, infill 20 %. Pegs and dowels: 100 % infill.
- **Elephant foot compensation:** leave the profile's 0.15 mm.
- **Brim 5 mm** on strips (long PLA parts can lift at the ends; 262 mm with brim fits the 270 mm bed) and on bars (tall and narrow).

## Colours (filament on hand: red, yellow, black, white)
**Chosen look: black iron and white enamel, like the cupboard's black hinge barrels and white straps.** No mixing needed.

The Orca project colours the flowers for you. If you slice the flower STLs yourself, they change filament by height. In Snapmaker Orca's preview, drag the layer slider to each point and add a filament change:

| Plate | Starts | To white at the first petal-only layer | To yellow at the first centre-dot layer |
| :--- | :--- | :--- | :--- |
| `collar.stl` | black | about 15 mm | about 15.9 mm |
| `finial.stl` | black | about 3.5 mm | about 4.7 mm |
| `rosette_plate.stl` | black | about 1.8 mm | about 2.7 mm |

Skip the yellow change for plain white flowers. Preview any scheme with `palette` at the top of `hanger.scad`, or all four with `part="compare"` (`renders/colours.png`).

**Colour mixing (experimental).** The U1 does not melt colours together. Snapmaker Orca alternates thin layers of different filaments and your eye blends them.
- It only suits the upright `bar.stl`. Flat faces (bracket fronts, flowers) are the last layers printed and will not blend well.
- To try a bronze: add a mixed filament in the Color Mixing panel (Match Mix, target `#755217`, from red, yellow and black), use the `0.10mm Color Mixing` profile or 0.08 mm layers, and print `bar_sample.stl` first.
- Expect fine stripes: opaque PLA, especially black, shows them. Snapmaker notes black and yellow blend to olive green.
- Thinner layers and constant tool changes make it much slower. Snapmaker's example model went from 2.8 to 6.75 hours moving from 0.2 to 0.1 mm layers.
- Grey from black and white has the most contrast and so the most visible stripes. Buy grey filament if you want grey.

## Design rules used
| Item | Value |
| :--- | :--- |
| Peg section | Shaft: hexagon with two flat sides, 5.2 × 6.5 mm. Plug: 6 mm round with two print flats and a locking nub on one side (the top). Prints lying on a flat side |
| Peg knob | 1.4 mm lip on top; loops and holes of 8 mm or more pass |
| Peg strength | The plug is slightly stronger than the shaft, so the lock does not weaken the peg. About 4 MPa with 220 g at the tip and 7 MPa with 400 g; a peg should break at roughly 3 kg on the tip (calculated) |
| Peg socket | Round bore, 0.15 mm gap per side, 0.4 mm lead-in. A low ridge under the plug rubs the bore to take up wobble and resist accidental turning |
| Turn lock | The nub goes in through a side slot, turns 90° in a groove behind a lip about 3 mm thick, then comes back 0.8 mm into a notch. Locked, it can move about 3° and 0.2 mm. The hidden ledge slopes at 45°, so it needs no support |
| Dowel holes | Square, turned to a diamond where horizontal, pointed roofs in the bars; 0.12 mm gap per side |
| Bed-face edges | Small chamfers |
| Overhangs | All 46° or less from vertical, except one 5 mm bridge inside each finial |

Fit values are starting points. Snapmaker suggests 0.1–0.2 mm for snug fits and Prusa gives 0.2 mm as printer accuracy; only the coupon tells you what your printer does.

## First: the fit test
Print `fit_coupon.stl`, one peg and one dowel. Sockets are labelled 5, 10, 15, 20, 25 (gap in hundredths of a mm), all with the slot on the right. Push the peg in with its nub to the right until the shoulder touches, turn it anticlockwise until the nub points up, then pull it back until it stops. Pick the tightest socket where it turns by hand without forcing and then stays put when you pull and twist it. To remove it: push, turn back, pull. If that socket is not 15, change `fit` at the top of `hanger.scad` (the ridge under the plug follows `fit`, so reprint the peg). If the peg twists out of the notch too easily, raise `travel` by 0.2. Do the same for `dowel_fit` with the three holes (0.08, 0.12, 0.18; tightest at the bottom). Then run `./export.sh`, and also `./export_wood.sh` if you are printing the flat or wood-grain strips, so their sockets match.

## Hardware
14 flat-head screws, #8 (or 4 mm): 1¼ in (30–35 mm) for the strips (8), 1 in (25 mm) for the brackets (6), with wall anchors to suit your wall.

## Assembly
1. On a table, join left to right: bracket, dowel (12.4 mm), bar, long dowel through a collar, bar, dowel, middle bracket, then the same again to the right bracket. Push a finial onto each outer end with the shortest dowel. A dab of glue stops anything working loose.
2. Mount every strip with **most side slots opening to the right**. Level and screw the bottom pair (two 4 mm × 15 mm dowels align the joint).
3. Rest the bar assembly on the strip, screw the brackets, then butt the top strip onto the brackets and screw it. The brackets set the row spacing (bottom peg to top peg: 150 mm).
4. Press a flower cap into each bracket screw seat and a wood plug into each strip screw seat.
5. Fit each peg: push it in with the nub to the right until the shoulder touches, turn it anticlockwise until the nub points up, and pull it back until it stops. To move it: push, turn back, pull out. In the 1st and 14th sockets of each strip (beside the screws) the slot is on the left: start with the nub left and turn clockwise. Per your rule, heavy and big utensils go on top, light ones below.
   A top peg cannot be turned past another top peg in the next socket on its slot side: take that neighbour out first. Pegs two sockets apart are clear.

## Size and placement
- Overall about **515 mm wide**, 178 mm tall, 47 mm deep. Your measured space is 520 mm, so there is under 3 mm per side: measure at the mounting height, or leave off the cabinet-side finial.
- Mount above the tile line, about 300 mm above the light switch plate or higher.

## Not verified
- Nothing has been printed. All nine plates of the Orca project were test-sliced from the command line.
- Peg strength, socket grip and the feel of the turn lock are calculated or checked on the model, not tested in plastic. The notch resists twisting with a step about 0.8 mm high, so pushing and twisting at once, or a hard sideways yank, could release a peg. `renders/lock.png` shows how the lock works.
- **Heat:** the U1's PLA profile lists a softening point of 45 °C. Your stove is close to this wall; if the spot gets warm or steamy, use PETG.

The simulator in `../index.html` still models the earlier wedge design.

## References
- [Snapmaker U1 specifications](https://www.snapmaker.com/en-US/snapmaker-u1/specs)
- [Snapmaker: 3D printing tolerances](https://www.snapmaker.com/blog/3d-printing-tolerances)
- [Prusa: modeling with 3D printing in mind](https://help.prusa3d.com/article/modeling-with-3d-printing-in-mind_164135)
- [Snapmaker: getting started with Full Spectrum slicing](https://blog.snapmaker.com/blog/getting-started-with-full-spectrum-slicing/)
- Socket-and-insert idea: [Honeycomb Storage Wall](https://www.printables.com/model/152592-honeycomb-storage-wall) and its [improved hex inserts](https://www.printables.com/model/926144-honeycomb-storage-wall-improved-hex-inserts)

## Peg strips (design B): flat front or modelled grain
These are the strips to print; they carry no flowers. `wood.scad` builds them on top of `hanger.scad`, so socket changes carry through. **Re-run `./export_wood.sh` after changing the model**; it builds both kinds. Print full strips only after the fit coupon passes.
- **Flat front (trying now):** no modelled grain. The print lines are the grain, so it depends on the slicer setting below. The two bead lines and the 45° front edge remain.
- **Modelled grain:** grooves in the front face. The default is `fine` (straight grain refined to hide print lines); `./export_wood.sh straight`, `knotty` or `planks` give the others.

| File in `stl/` | Qty | Part | Colour |
| :--- | :--- | :--- | :--- |
| `flat_sample.stl` | 1 | 60 mm flat offcut: judge the surface first | white |
| `strip_flat.stl` | 4 | Flat-front peg strip | white |
| `wood_sample.stl` | optional | 60 mm grain offcut, to compare | white |
| `strip_wood_a.stl`, `strip_wood_b.stl` | 2 + 2 | Grain strips, instead of the flat ones | white |
| `plug_plate.stl` | 1 | 10 flush end-grain screw plugs (8 used), for either kind | white |

- Only 6 flower caps from `rosette_plate.stl` are now needed (brackets).
- **Never turn a strip round by 180°**, although the screw holes would still line up. Mount each one with most side slots opening to the right (all but the 1st and 14th sockets), or the pegs lock upside down.
- Modelled grain only: put A left and B right on one row, and swap their places on the other without turning either round, so the grain does not repeat. Grooves are 0.6 mm deep and stay 1.5 mm clear of every socket mouth. On white PLA they will look subtler than in the renders, which shade them darker.
- `renders/flat_detail.png` shows the flat strips fitted. It does not draw the print lines.

### Slicer settings for the strips (these matter most)
The front face is the last layer printed, so what shows there is the pattern of the extrusion lines, not layer steps. By default this slicer turns those lines from layer to layer.

| Setting in Snapmaker Orca | Value | Needed? |
| :--- | :--- | :--- |
| Solid infill rotation template | **0** | Yes. This one does nearly all the work |
| Wall loops | 4 | For strength |
| Only one wall on top surfaces, wall generator | off, Arachne | Optional; little effect on the lines |

- Setting **Solid infill direction** to 0 on its own does not work: with the template empty, the top layer still came out across the strip.
- Keep each strip lying along the bed's X axis, as exported, and check the top layer in the preview.
- Slice the strips as their own job, so other parts keep the default alternating layers.
- Keep the 5 mm brim: with every solid layer running lengthwise, the ends may lift more easily (not tested).

Measured on command-line slices (stripped-down printer profile, 4 walls, top layer only; share of line length more than 25° off the strip's length):

| Front face | Default settings | Rotation template 0 |
| :--- | :--- | :--- |
| Flat, 60 mm sample | 83 % | 3 % |
| Flat, full strip | 82 % | 3 % |
| Modelled `fine` grain, 60 mm sample | 25 % | 6 % |

So the setting alone gives fine straight lines on a flat front; the modelled grain adds a visible wood pattern. Fuzzy skin changed the walls only, not the front face. Ironing smooths the front face but adds no grain. See `renders/orca_settings.png`. Nothing has been printed.

The top and bottom edges of a strip show layer lines running along its length, the same way as the grain. The 45° front edge replaces the rounded one, whose nearly flat top would print as wide steps.
