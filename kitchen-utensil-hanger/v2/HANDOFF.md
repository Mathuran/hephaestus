# Kitchen Utensil Hanger v2 — Handoff

## 1. Design concept
Two staggered rows of knob-ended pegs. The bottom row is an ordinary peg rail. A triangular ridge between the rows pushes the top-row utensils out from the wall so the bottom row can be unhooked behind them. Top pegs tilt up more than bottom pegs.

Decisions made with the owner:

| Question | Answer |
| :--- | :--- |
| Side profile | Start on **A** (ridge below the top pegs), keep **B** (pegs on the slope) and **C** (pegs held far out) for comparison |
| Pegs | Straight peg with end knob, **plugged into sockets** (movable, swappable tilt) |
| Failure | Taking one utensil off **knocks another off**. Bumping alone is not a failure |
| Removal styles | Grab near the hole, middle or bottom end; careful and quick one-hand |
| Utensils | About 14: tongs, turners, spatulas, metal and wooden spoons, ladles, whisk, pasta spoon, slotted spoon, potato masher, mesh and spider strainers |
| Size | About 50 cm from three modules. Measured wall space: **52 cm**, open edge to cabinet |

## 2. Files
| File | Purpose |
| :--- | :--- |
| `index.html`, `styles.css`, `app.js` | The demo: 3D view, knock-off matrix, layout editor, search, comparisons, STL export |
| `meshes.js` | 3D models of the utensils and the kitchen wall |
| `model.js` | Dimensions, utensil library, wall space, rail/peg/pin meshes |
| `sim.js` | Rigid-body knock-off simulator and layout search |
| `worker.js` | Runs the simulator off the page's main thread |
| `test_collisions.js` | `node test_collisions.js` (add `--quick` to skip the A/B/C table) |

Run it with the `hanger-lab-v2` launch configuration, then open `/v2/`.

## 3. Starting dimensions (mm)
- Rail: 3 × 168 = 504 wide (8 spare each side), 194 tall, 46 deep at the ridge, 10 plate.
- Bottom peg 22 above the rail's bottom edge; ridge 55 above that; top peg 95 above the ridge.
- Pegs: 5.6 mm, 32 long, 2.2 knob, top tilt 45°, bottom tilt 15°. Holes under 8 mm will not pass the knob.
- Sockets 5.8 × 8.2 × 8 deep at 16.8 pitch (10 per module); plug 5.6 × 8.0 × 7.8.
- Mounting: 4 screws per module (4.4 mm through, 9 mm square counterbore). Two joining pins per joint.
- Rail bottom assumed 300 above the light switch plate.

## 4. Results (simulated, starting layout, 84 pulls = 14 utensils × 6 ways)
| Case | Clean pulls |
| :--- | :--- |
| Design A | 64 (careful 40/42, quick 24/42) |
| Design B | 56 (careful 39/42, quick 17/42) |
| Design C | 54 (careful 40/42, quick 14/42) |
| A with top pegs at 30° | 55 |
| A with top pegs at 15° | 55, and 5 utensils on the knob or falling off at rest |

- In design A every knock-off came from pulling a **bottom-row** utensil: 26 hit top-row items, 8 hit bottom-row neighbours. Turner, mesh strainer and whisk fell most.
- **No design wins consistently between A and C.** On four layouts, C led on two (by 7–9 pulls), A on one (by 6) and one was close. Changing grip by ±0.02 moved a score by up to 10.
- Layout matters at least as much as profile: a 12-layout search took design C from 56 to 71.

These come from Node. The browser can differ by a few pulls for the same rack.

## 5. What the simulator does and does not do
- Utensils are 2–4 solid boxes each; a spider strainer's open wire is treated as solid.
- Sizes, weights and hole sizes are **estimates from a photo** (about ±15%) or typical values. The switch, tile line and cabinet positions are estimates too; only the 52 cm width was measured.
- The hand pulls the grabbed point along a set path with some give. Careful tries four exit routes and keeps the best; quick flicks up and out, drifting left and right.
- A crowded rack can rest in more than one way, so treat gaps under about 10 pulls as noise.
- Peg strength, socket retention and creep have **not** been analysed. Nothing has been printed.

## 6. CPU use
The page uses at most two background threads, shuts them down after 15 s idle, draws only when something changes, and pauses searches while hidden. A full test takes about 1.5 s; a full 100-layout search takes a few minutes on two cores. A search stops at once and keeps the best layout found.

## 7. Printable CAD (supersedes the wedge geometry above)
The design was simplified to two identical peg strips, a printed twisted bar with flower accents on handle-shaped brackets, and plug-in hexagonal pegs. Source, STLs, print settings and assembly are in `cad/` (see `cad/README.md`). The simulator still models the earlier wedge.

## 8. Next steps
1. Measure each utensil (length below hole, widest part, hole, weight) and enter them in the demo.
2. Measure switch and cabinet heights from the rail position.
3. Run the layout search on A and on C with real sizes, then pick the profile.
4. Print one peg and a one-socket test piece to check the plug fit and whether a friction fit holds; add a latch if it pulls out.
5. Print one module and try the quick bottom-row pull by hand to see whether the simulator is right.
