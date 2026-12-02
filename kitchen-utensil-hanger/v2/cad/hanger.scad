// Kitchen Utensil Hanger v2 — printable parts for a Snapmaker U1 (0.4 mm nozzle, PLA).
// Every part is modelled in its PRINT orientation, flat on the bed, needing no supports.
// Export one part:  openscad -D 'part="strip"' -o strip.stl hanger.scad
// All dimensions are millimetres.

check = 1;
palette = "iron_centres"; // [iron, iron_centres, bronze_mix, grey_mix]
part = "assembly"; // [assembly, compare, section, lock_view, overlap, path, strip, strip_sample, peg_top, peg_bottom, peg_plate, bracket, bar, finial, rosette, rosette_plate, plug_plate, dowels, fit_coupon, detent_coupon, detent_pegs]

/* [Fits: gap per side. Print the fit coupon first] */
fit = 0.20;        // peg plug in its socket (first test print: 0.20 fitted at once, 0.15 stuck until worn in)
ridge_press = 0.03; // old lock only: how far the ridge under the plug reaches past the bore (0.08 stuck at 0.15)
dowel_fit = 0.12;  // square joining dowels
cap_fit = 0.05;    // flower screw caps (ribs add a light press)

/* [Click detent. Print the detent coupon and test pegs before whole strips] */
detent = true;     // a springy leaf on the plug clicks into a ring groove in the socket (false = the old friction ridge)
leaf_t = 0.9;      // leaf thickness: thicker clicks harder (the test pegs try 0.8, 1.0 and 1.2)
leaf_gap = 0.5;    // slot behind the leaf: how far it can flex, and where it stops
leaf_root = -3.0;  // where the leaf joins the plug (the slot runs from here to the tip)
bump_h = 0.6;      // bump height; minus twice `fit` is how far the leaf is pressed in on the bare bore
bump_x = -7.6;     // where the bump sits along the plug
seat_press = 0.05; // how far the bump flanks are pressed into the groove walls at rest (the coupon tries 0.02, 0.06, 0.10)

/* [Pegs] */
peg_len = 30;      // from the wall face of the strip to the tip
tilt_top = 45;     // degrees above horizontal
tilt_bottom = 15;
knob = 1.4;        // height of the knob lip

/* [Look] */
line_w = 3.8;      // strip lines: width of each groove
line_d = 1.5;      // groove depth
line_y = [7.9];    // groove centres, this far above and below the peg row ([6.3, 9.8] gives two a side)
bar_shape = "rect";    // [rect, trap]  rectangular, or trapezoidal with the wide face to the wall

/* [Layout] */
row_pitch = 150;   // bottom peg centre to top peg centre
bar_z = 52;        // dowel centre above the bottom peg centre
bar_y = 38;        // dowel centre out from the wall

/* [Hidden] */
$fn = 48;
eps = 0.01;
path_socket = 9; path_turn = 0; path_out = 0; path_tilt = 15;   // used by part="path"

// ---------------- shared numbers ----------------
seg_len = 252;               // two segments make one 504 mm row; fits the 270 mm bed
pitch = 16.8;                // socket spacing, 15 per segment
n_sockets = 15;
strip_h = 28;
strip_t = 12;

hex_w = 5.2;                 // peg width (flat sides): lies flat on the bed
hex_side = 3.5;              // height of those flat sides
hex_h = 6.5;                 // point-to-point height; upper and lower faces lean 30 degrees
plug_len = 9.5;
socket_depth = 10;

// Turn lock: a nub on top of the plug enters through a side slot, turns a quarter turn behind the
// face until it points up, then drops back into a notch that stops it turning again.
plug_r = 3.0;                // radius of the plug, which is round apart from its two print flats
nub_r = 4.8;                 // how far the nub reaches from the axis
nub_front = 3.3;             // depth of the nub's holding face at the plug surface, pushed fully in
nub_back = 6.3;              // depth of the back of the nub, pushed fully in
travel = detent ? 1.2 : 0.8; // how far the peg comes back out into the notch (the notch wall is this high)
det_out = travel - 0.1;      // where the detent seats the peg: just short of the notch roof

screw_d = 4.5;               // clearance for a #8 (4 mm) flat-head screw
head_d = 8.6;                // countersink and flower-cap seat
cap_depth = 1.8;

bracket_w = 18;
seg_gap = 0.3;
bar_space = seg_len - bracket_w / 2 - bracket_w;   // 225 mm between two brackets: one bar, no joint
bar_len = bar_space - seg_gap;
bar_depth = 12;              // bar, front to back (print height: it lies on its back face)
bar_tall = bar_shape == "trap" ? 13 : 12;          // height at the wall face
bar_front = bar_shape == "trap" ? 9 : 12;          // height at the front face
bar_edge = 1.0;              // 45 degree edge on all four long sides
dowel = 5.0;
align_pin = 4.0;             // smaller pins between strip segments, clear of the sockets
dowel_hole = dowel + 2 * dowel_fit;

// Preview colours for the filaments on hand (red, yellow, black, white).
white = [0.93, 0.92, 0.88];
black = [0.13, 0.13, 0.14];
yellow = [0.96, 0.75, 0.07];
// On-screen guesses for layer-mixed colours; real prints will differ and show fine stripes.
mix_bronze = [0.46, 0.32, 0.09];
mix_grey = [0.47, 0.47, 0.48];
// Colour per role: [strips, brackets, bar, pegs, flower base, petals, flower centre]
function scheme(p) =
  p == "iron"       ? [white, black, black,      black, black, white,  white]  :
  p == "bronze_mix" ? [white, black, mix_bronze, black, black, yellow, yellow] :
  p == "grey_mix"   ? [white, black, mix_grey,   black, black, white,  white]  :
                      [white, black, black,      black, black, white,  yellow];

// =========================================================== pegs
// Cross-sections of the plug and nub: first axis up, second sideways. All faces within 45
// degrees of the print bed, so a peg lying on its flat side needs no support.
module plug2d() intersection() {
  square([2 * plug_r, hex_w], center = true);
  hull() {    // 45 degree faces run from the flats onto the circle
    circle(r = plug_r, $fn = 64);
    square([2 * (plug_r * sqrt(2) - hex_w/2), hex_w], center = true);
  }
}
module nub2d() polygon([[1.6, -hex_w/2], [nub_r - 0.9, -hex_w/2], [nub_r, -hex_w/2 + 0.9],
                        [nub_r, hex_w/2 - 0.9], [nub_r - 0.9, hex_w/2], [1.6, hex_w/2]]);
// Side view of the nub (x out of the strip, y up). Its holding face slopes at 45 degrees, which
// lets the socket print without support while still stopping a straight pull.
module nubside2d() polygon([[-nub_back, 1.6], [-(nub_front - (plug_r - 1.6)), 1.6], [-(nub_front + nub_r - plug_r), nub_r],
                            [-nub_back + 0.4, nub_r], [-nub_back, nub_r - 0.4]]);
module nub_solid(c = 0) intersection() {
  translate([-nub_back - 1, 0, hex_w/2]) rotate([90, 0, 90]) linear_extrude(nub_back + 2) offset(delta = c) nub2d();
  translate([0, 0, -1]) linear_extrude(hex_w + 2) offset(delta = c) nubside2d();
}
module along(x) translate([x, 0, hex_w/2]) rotate([90, 0, 90]) linear_extrude(eps) children();
// Click detent. Underneath the plug (opposite the nub) a slot leaves a thin springy leaf, free at the
// tip, which carries a ring-shaped bump with 45 degree flanks. It rubs lightly on the bore and clicks
// into a V groove in the socket when the peg is pulled back into the notch, so the peg is held in
// both directions by the leaf's spring, not by a snug fit that wears away. All faces print without
// support with the peg lying flat. Axis-centred frame: x along the plug, y up (nub side), z across.
module leaf_slot(lt) {
  y0 = -(plug_r - lt); h = plug_r + 1;
  hull() {
    translate([leaf_root, y0 + leaf_gap/2, -h]) cylinder(r = leaf_gap/2, h = 2 * h, $fn = 24);   // round end: no sharp corner at the root
    translate([-plug_len - 1, y0, -h]) cube([eps, leaf_gap, 2 * h]);
  }
}
module leaf_bump(lt) intersection() {
  translate([bump_x, 0, 0]) rotate([0, 90, 0]) rotate_extrude($fn = 64)
    polygon([[plug_r - 0.5, -(bump_h + 0.65)], [plug_r + bump_h, -0.15], [plug_r + bump_h, 0.15], [plug_r - 0.5, bump_h + 0.65]]);
  translate([-plug_len, -(plug_r + 1), -1.6]) cube([plug_len, (plug_r + 1) - (plug_r - lt) - 0.1, 3.2]);   // only the leaf's own width
}
module plug_solid(lt = leaf_t) {
  difference() {
    hull() { along(-plug_len) offset(delta = -0.5) plug2d(); along(-plug_len + 0.5) plug2d(); along(0) plug2d(); }
    if (detent) translate([0, 0, hex_w/2]) leaf_slot(lt);
  }
  if (detent) translate([0, 0, hex_w/2]) leaf_bump(lt);
  else   // old lock: friction ridge underneath resists turning by accident and takes up wobble
    hull() for (x = [-8.8, -7.2]) along(x)
      polygon([[-(plug_r - 0.5), -0.75], [-(plug_r + fit + ridge_press), 0], [-(plug_r - 0.5), 0.75]]);
}
// What shows on the face of a strip, used to keep surface texture clear of the sockets. It
// covers a slot on either side, because the two sockets beside the screws are mirrored.
module nubface2d() polygon([[-hex_w/2, 1.6], [hex_w/2, 1.6], [hex_w/2, nub_r - 0.9], [hex_w/2 - 0.9, nub_r],
                            [-hex_w/2 + 0.9, nub_r], [-hex_w/2, nub_r - 0.9]]);
module socket2d(c = fit) offset(delta = c) union() {
  circle(r = plug_r, $fn = 64);
  for (s = [-1, 1]) rotate(-s * 90) nubface2d();
}

// Convex side-view pieces of a peg. X = out from the wall, Y = up. `d` thickens them.
module peg_shape(k, tilt, d) {
  b = hex_side/2 + d;
  dir = [cos(tilt), sin(tilt)];
  up = [-sin(tilt), cos(tilt)];
  at = function(s, n = 0) [1 + dir[0]*s + up[0]*n, dir[1]*s + up[1]*n];
  tip = peg_len - 1 - hex_side/2;
  intersection() {    // everything in front of the strip stops at its face
    translate([0, -60]) square([120, 120]);
    if (k == 2)       // shoulder and tapered root: a stop when pushing in, and a fat joint
      hull() { translate([0, -(b + 2.4)]) square([1.4, 2*(b + 2.4)]); translate(at(4)) circle(r = b); }
    else if (k == 3)  // shaft
      hull() { translate(at(0)) circle(r = b); translate(at(tip)) circle(r = b); }
    else              // knob lip on the upper side
      hull() { translate(at(tip - 5)) circle(r = b); translate(at(tip - 2.6, knob)) circle(r = b);
               translate(at(tip - 0.6, knob)) circle(r = b); translate(at(tip)) circle(r = b); }
  }
}
// Lofting each shaft piece from thin to thick to thin gives the hexagonal section with no
// overhangs.
module peg(tilt, lt = leaf_t) {
  grow = (hex_h - hex_side)/2;
  for (k = [2:4], half = [0, 1])
    hull() {
      translate([0, 0, half * hex_w/2]) linear_extrude(eps) peg_shape(k, tilt, half * grow);
      translate([0, 0, (half + 1) * hex_w/2 - eps]) linear_extrude(eps) peg_shape(k, tilt, (1 - half) * grow);
    }
  plug_solid(lt);
  nub_solid();
}

// =========================================================== peg strip
module diamond_hole_x(len, size = dowel_hole) rotate([45, 0, 0]) translate([0, -size/2, -size/2]) cube([len, size, size]);

// Peg print frame (x out of the strip, y up, z across) to socket frame (x across, y up, z out).
module to_socket() multmatrix([[0, 0, -1, hex_w/2], [0, 1, 0, 0], [1, 0, 0, 0]]) children();
// The nub, grown by c, in a socket: `turn` degrees from locked toward the side slot, `out` mm
// back from fully pushed in. side = 1 puts the slot on the right, -1 on the left.
module nub_at(t, c, side, turn, out) translate([0, 0, t + out]) rotate([0, 0, -side * turn]) to_socket() nub_solid(c);
// Socket cut into the top face of a part t thick, with gap c per side: the bore, then the path of
// the nub (in through the slot, a quarter turn, back into the notch).
// The detent groove is a V ring in the bore wall, as wide as the bump's flanks less 2 x press, so the
// bump grips both flanks lightly when the peg sits at depth det_out.
module detent_groove(c, press) {
  w = 0.3 + 2 * (bump_h - 2 * c) - 2 * press;   // groove width at the bore wall
  g = w/2 - 0.05;                               // depth: 45 degree flanks, almost to a point
  r = plug_r + c;
  rotate_extrude($fn = 64)
    polygon([[r - 0.6, -(w/2 + 0.6)], [r, -w/2], [r + g, -(w/2 - g)], [r + g, w/2 - g], [r, w/2], [r - 0.6, w/2 + 0.6]]);
}
module socket_cut(t, c = fit, side = 1, groove = detent, press = seat_press) {
  r = plug_r + c;
  if (groove) translate([0, 0, t + bump_x + det_out]) detent_groove(c, press);
  translate([0, 0, t - socket_depth]) cylinder(r = r, h = socket_depth + eps, $fn = 64);
  translate([0, 0, t - 0.4]) cylinder(r1 = r, r2 = r + 0.4, h = 0.4 + eps, $fn = 64);
  hull() { nub_at(t, c, side, 90, 0); nub_at(t, c, side, 90, 10); }                       // entry slot
  for (a = [0:6:84]) hull() { nub_at(t, c, side, a, 0); nub_at(t, c, side, a + 6, 0); }  // quarter turn
  hull() { nub_at(t, c, side, 0, 0); nub_at(t, c, side, 0, travel); }                     // notch
}
// The slot faces right, except in the two sockets whose right-hand neighbour is a screw.
function key_side(i) = (i == 0 || i == n_sockets - 2) ? -1 : 1;

module screw_seat(t) {
  cs = (head_d - screw_d)/2;
  translate([0, 0, -1]) cylinder(d = screw_d, h = t + 2);
  translate([0, 0, t - cap_depth - cs]) cylinder(d1 = screw_d, d2 = head_d, h = cs + eps);
  translate([0, 0, t - cap_depth]) cylinder(d = head_d, h = cap_depth + 1);
}

// Print: flat on its back. X along the wall, Y up, Z out from the wall.
// The front edges are cut at 45 degrees, which shows far smaller print steps than a round edge.
module strip() {
  h = strip_h; t = strip_t; e = 2.4; c = 0.5;
  difference() {
    intersection() {
      rotate([90, 0, 90]) linear_extrude(seg_len)
        polygon([[-h/2 + c, 0], [h/2 - c, 0], [h/2, c], [h/2, t - e], [h/2 - e, t], [-h/2 + e, t], [-h/2, t - e], [-h/2, c]]);
      translate([0, h/2 + 1, 0]) rotate([90, 0, 0]) linear_extrude(h + 2)
        polygon([[c, 0], [seg_len - c, 0], [seg_len, c], [seg_len, t - c], [seg_len - c, t], [c, t], [0, t - c], [0, c]]);
    }
    // identical thick lines, unbroken from end to end, clear of the sockets and screw seats
    for (y = line_y, s = [-1, 1]) translate([-1, s * y, t]) rotate([90, 0, 90]) linear_extrude(seg_len + 2)
      polygon([[-line_w/2, eps], [line_w/2, eps], [0.2, -line_d], [-0.2, -line_d]]);   // V-shaped, so the whole line shades
    for (i = [0:n_sockets - 1]) translate([pitch/2 + i*pitch, 0, 0]) socket_cut(t, fit, key_side(i));
    for (x = [pitch, seg_len - pitch]) translate([x, 0, 0]) screw_seat(t);
    // holes for the alignment pins between segments (diamond shaped, so they print cleanly)
    for (y = [-9.4, 9.4], x = [-eps, seg_len - 8 + eps]) translate([x, y, t/2]) diamond_hole_x(8, align_pin + 2 * dowel_fit);
  }
}

// =========================================================== ornament
// Petals stay at least one nozzle width apart on the smallest (8.5 mm) cap.
module petals(d) for (i = [0:5]) rotate(i * 60) translate([d * 0.29, 0]) scale([1, 0.56]) circle(d = d * 0.42);
// A raised six-petal flower, d across, sitting on z = 0. The domed centre starts at height h,
// so a filament change at that layer gives it its own colour.
module flower_petals(d, h) {
  linear_extrude(h * 0.5) petals(d);
  translate([0, 0, h * 0.5 - eps]) linear_extrude(h * 0.5) offset(r = -d * 0.055) petals(d);
  cylinder(d = d * 0.26, h = h);
}
module flower_centre(d, h) translate([0, 0, h - eps]) cylinder(d1 = d * 0.24, d2 = d * 0.1, h = h * 0.5);
module flower(d, h = 0.8) { flower_petals(d, h); flower_centre(d, h); }
// Hammered facets like the cupboard handles: overlapping shallow dents of uneven size cut into
// a top face at height z.
module dimples(x0, x1, y0, y1, z, step = 3.0, seed = 7) {
  nx = floor((x1 - x0)/step); ny = floor((y1 - y0)/step);
  j = rands(-1, 1, 3 * (nx + 1) * (ny + 1), seed);
  for (i = [0:nx], k = [0:ny]) let (n = 3 * (i * (ny + 1) + k), R = 4.4 + 1.6 * j[n + 2], depth = 0.34 + 0.12 * j[n + 2])
    translate([x0 + i*step + 1.2*j[n], y0 + k*step + 1.2*j[n + 1], z + R - depth]) rotate(40 * j[n]) sphere(r = R, $fn = 11);
}

// =========================================================== bracket (also the row spacer)
plate_h = row_pitch - strip_h;     // butts against both strips, so it sets their spacing
plate_t = 5;
arm_at = bar_z - strip_h/2;        // arm position up the plate
module handle_end() {              // one flared, notched end, echoing the handle backplates
  polygon([[-6.2, 0], [-2.4, 0], [0, 1.4], [2.4, 0], [6.2, 0], [7.4, 19], [9, 22], [9, 24.5], [5.5, 26], [-5.5, 26], [-9, 24.5], [-9, 22], [-7.4, 19]]);
}
module bracket_outline() translate([bracket_w/2, 0]) {
  handle_end();
  translate([0, plate_h]) mirror([0, 1]) handle_end();
  translate([-5.5, 25]) square([11, plate_h - 50]);
  translate([-8, arm_at - 9]) offset(r = 1) offset(r = -1) square([16, 18]);
}
module rounded_block(w, h, r = 1.5) offset(r = r) square([w - 2*r, h - 2*r], center = true);
// Print: wall plate flat on the bed, arm pointing up. X along the wall, Y up, Z out.
module bracket() {
  head_start = bar_y - 8;
  difference() {
    union() {   // two small steps at the bed face act as an elephant-foot chamfer
      linear_extrude(0.2) offset(delta = -0.4) bracket_outline();
      translate([0, 0, 0.2]) linear_extrude(0.2) offset(delta = -0.2) bracket_outline();
      translate([0, 0, 0.4]) linear_extrude(plate_t - 0.4) bracket_outline();
    }
    for (y = [10.5, plate_h - 10.5]) translate([bracket_w/2, y, 0]) screw_seat(plate_t);
    difference() {
      dimples(1, bracket_w - 1, 2, plate_h - 2, plate_t);
      for (y = [10.5, plate_h - 10.5]) translate([bracket_w/2, y, -1]) cylinder(d = head_d + 1.6, h = plate_t + 10);
    }
  }
  // raised notched straps, like the bands wrapped around the handle grip
  for (m = [0, 1]) translate([bracket_w/2, m ? plate_h : 0, plate_t - 0.5]) mirror([0, m, 0])
    linear_extrude(1.5) polygon([[-3.2, 16.5], [0, 18], [3.2, 16.5], [3.2, 25], [-3.2, 25]]);
  // arm: chamfered root, then a gentle flare into the head
  translate([bracket_w/2, arm_at, 0]) difference() {
    union() {
      // root starts just inside the plate so it fills any dents beneath it, and stays within its edges
      hull() { translate([0, 0, plate_t - 0.6]) linear_extrude(0.6) rounded_block(16, 16);
               translate([0, 0, plate_t + 2]) linear_extrude(eps) rounded_block(14, 12); }
      translate([0, 0, plate_t + 2]) linear_extrude(head_start - plate_t - 5) rounded_block(14, 12);
      hull() { translate([0, 0, head_start - 3]) linear_extrude(eps) rounded_block(14, 12);
               translate([0, 0, head_start]) linear_extrude(eps) rounded_block(bracket_w, 16); }
      hull() { translate([0, 0, head_start]) linear_extrude(bar_y + 7 - head_start) rounded_block(bracket_w, 16);
               translate([0, 0, bar_y + 8 - eps]) linear_extrude(eps) rounded_block(bracket_w - 2, 14); }
    }
    translate([-bracket_w/2 - eps, 0, bar_y]) diamond_hole_x(7);
    translate([bracket_w/2 - 7 + eps, 0, bar_y]) diamond_hole_x(7);
    dimples(-6, 6, -5, 5, bar_y + 8, seed = 11);
  }
}

// =========================================================== bar
// Cross-section: first axis up the wall, second out from the back face.
module bar_profile() {
  b = bar_tall/2; f = bar_front/2; d = bar_depth; e = bar_edge;
  hull() for (m = [-1, 1]) scale([m, 1])
    polygon([[0, 0], [b - e, 0], [b - (b - f) * e/d, e], [f + (b - f) * e/d, d - e], [f - e, d], [0, d]]);
}
// Print: lying flat on its back face, full length along the bed, so the layers and the walls run
// the whole way along the bar and bending does not pull layers apart. No supports.
module bar(L = bar_len) difference() {
  rotate([90, 0, 90]) linear_extrude(L) bar_profile();
  // dowel sockets, turned to a diamond so they print without a bridge
  for (x = [-eps, L - 6]) translate([x, 0, bar_depth/2]) diamond_hole_x(6 + eps);
}

// Flower cover for the outer end of each end bracket. Print flower up.
module finial_body() difference() {
  union() {
    cylinder(d1 = 13, d2 = 14, h = 0.5);
    translate([0, 0, 0.5 - eps]) cylinder(d = 14, h = 3);
  }
  translate([0, 0, -eps]) rotate(45) translate([-dowel_hole/2, -dowel_hole/2, 0]) cube([dowel_hole, dowel_hole, 2.5]);
}
module on_finial() translate([0, 0, 3.5 - eps]) children();
module finial() { finial_body(); on_finial() flower(13, 1.2); }

// Flower cap that presses into a screw seat. Print flower up.
cap_d = head_d - 2 * cap_fit;
module rosette_body() {
  cylinder(d1 = cap_d - 0.6, d2 = cap_d, h = 0.4);
  translate([0, 0, 0.4 - eps]) cylinder(d = cap_d, h = cap_depth - 0.4);
  for (a = [0, 120, 240]) rotate(a) translate([cap_d/2 - 0.35, 0, 0.5]) cylinder(r = 0.5, h = cap_depth - 0.7, $fn = 16);
}
module on_rosette() translate([0, 0, cap_depth - eps]) children();
module rosette() { rosette_body(); on_rosette() flower(cap_d - 0.1, 0.9); }
module plug() rosette_body();     // the same cap left plain, flush in a strip screw seat

// The flower parts split by colour, for previews.
module painted_finial(c) { color(c[4]) finial_body(); on_finial() { color(c[5]) flower_petals(13, 1.2); color(c[6]) flower_centre(13, 1.2); } }
module painted_rosette(c) { color(c[4]) rosette_body(); on_rosette() { color(c[5]) flower_petals(cap_d - 0.1, 0.9); color(c[6]) flower_centre(cap_d - 0.1, 0.9); } }

// Square joining dowel, printed lying flat.
module dowel_bar(len, w = dowel) {
  c = 0.5;
  hull() {
    translate([c, c, 0]) cube([len - 2*c, w - 2*c, w]);
    translate([0, c, c]) cube([len, w - 2*c, w - 2*c]);
    translate([c, 0, c]) cube([len - 2*c, w, w - 2*c]);
  }
}
len_bracket = 7 + 6 - 0.6;               // bracket to bar (4 needed)
len_finial = 7 + 2.5 - 0.5;              // finial to end bracket (2)
len_align = 15;                          // between strip segments (4)
module dowels() {
  big = [len_bracket, len_bracket, len_bracket, len_bracket, len_finial, len_finial, len_bracket];
  for (i = [0:len(big) - 1]) translate([0, i * (dowel + 4), 0]) dowel_bar(big[i]);
  for (i = [0:4]) translate([0, (len(big) + i) * (dowel + 4), 0]) dowel_bar(len_align, align_pin);   // 4 used, 1 spare
}

// =========================================================== plates and test coupon
module peg_on_bed(tilt) peg(tilt);
module peg_plate() {   // 9 top and 9 bottom pegs (14 needed plus spares)
  for (i = [0:8]) translate([14 + (i % 3) * 46, 4 + floor(i / 3) * 34, 0]) peg_on_bed(tilt_top);
  for (i = [0:8]) translate([14 + (i % 3) * 46, 112 + floor(i / 3) * 24, 0]) peg_on_bed(tilt_bottom);
}
module rosette_plate() for (i = [0:7]) translate([(i % 4) * 13, floor(i / 4) * 13, 0]) rosette();   // 6 used, 2 spare
module plug_plate() for (i = [0:9]) translate([(i % 5) * 12, floor(i / 5) * 12, 0]) plug();           // 8 used, 2 spare
// 60 mm offcut of a strip with three sockets, to judge the surface before printing whole strips
module strip_sample() translate([-25.2, 0, 0]) intersection() { strip(); translate([25.2, -strip_h, -1]) cube([60, 2 * strip_h, strip_t + 2]); }

// Five sockets from tight to loose (the number is the gap in hundredths of a millimetre),
// plus three dowel holes. Print this and one peg and one dowel before anything else.
module fit_coupon() {
  gaps = [0.05, 0.10, 0.15, 0.20, 0.25];
  t = strip_t;
  difference() {
    cube([5 * 17 + 10, 24, t]);
    for (i = [0:4]) translate([8.5 + i * 17, 15, 0]) {
      socket_cut(t, gaps[i], 1, false);
      translate([0, -10.5, t - 0.6]) linear_extrude(1) text(str(round(gaps[i] * 100)), size = 5, halign = "center", font = "Liberation Sans:style=Bold");
    }
    // dowel holes in the right-hand end, tightest at the bottom
    for (i = [0:2]) translate([5 * 17 + 2 + eps, 4.5 + i * 7.5, t/2]) diamond_hole_x(8, dowel + 2 * [0.08, 0.12, 0.18][i]);
  }
}

// Click detent test: three sockets with the groove pressed in lightly, medium and firmly (the number is
// the press in hundredths of a millimetre), and three pegs with the leaf thin, medium and thick, in that
// order from the left. Nine pairings to feel; the pegs go in with the nub to the right.
module detent_coupon() {
  presses = [0.02, 0.06, 0.10];
  t = strip_t;
  difference() {
    cube([3 * 17, 24, t]);
    for (i = [0:2]) translate([8.5 + i * 17, 15, 0]) {
      socket_cut(t, fit, 1, true, presses[i]);
      translate([0, -10.5, t - 0.6]) linear_extrude(1) text(str(round(presses[i] * 100)), size = 5, halign = "center", font = "Liberation Sans:style=Bold");
    }
  }
}
leaf_tests = [0.8, 1.0, 1.2];
module detent_pegs() for (i = [0:2]) translate([14 + i * 46, 4, 0]) peg(tilt_top, leaf_tests[i]);

// =========================================================== assembly (for viewing)
// Scene: X along the wall, Z up, parts reach towards -Y (towards you).
module stand() rotate([90, 0, 0]) children();
// Locked: seated by the detent, and (detent only) pushed up by its leaf until the plug touches the top of the bore.
module peg_at(socket, z, tilt) {
  x = pitch/2 + socket * pitch;
  multmatrix([[0, 0, 1, x - hex_w/2], [-1, 0, 0, -strip_t - det_out], [0, 1, 0, z + (detent ? fit : 0)]]) peg(tilt);
}
rail = 2 * seg_len;
bx = [0, seg_len - bracket_w/2, rail - bracket_w];                       // bracket positions
bar_x = [bracket_w, bx[1] + bracket_w];
used_bottom = [1, 5, 9, 13, 15, 20, 24, 27];
used_top = [4, 9, 14, 21, 24, 27];

module a_strips() for (z = [0, row_pitch], i = [0, 1]) translate([i * seg_len, 0, z]) stand() strip();
module a_strip_plugs() for (z = [0, row_pitch], i = [0, 1], x = [pitch, seg_len - pitch])
  translate([i * seg_len + x, -(strip_t - cap_depth), z]) stand() plug();
module a_brackets() for (x = bx) translate([x, 0, strip_h/2]) stand() bracket();
module a_bracket_rosettes() for (x = bx, y = [10.5, plate_h - 10.5])
  translate([x + bracket_w/2, -(plate_t - cap_depth), strip_h/2 + y]) stand() rosette();
module a_bars() for (x = bar_x) translate([x + seg_gap/2, -bar_y + bar_depth/2, bar_z]) stand() bar();
module a_finials() {
  translate([0, -bar_y, bar_z]) rotate([0, -90, 0]) finial();
  translate([rail, -bar_y, bar_z]) rotate([0, 90, 0]) finial();
}
module a_pegs() {
  for (s = used_bottom) peg_at(s, 0, tilt_bottom);
  for (s = used_top) peg_at(s, row_pitch, tilt_top);
}
// Joining dowels where they sit once assembled (hidden inside the parts).
module a_dowel(x, len) translate([x, -bar_y, bar_z]) rotate([45, 0, 0]) translate([0, -dowel/2, -dowel/2]) dowel_bar(len);
module a_dowels() {
  for (x = bar_x) {
    a_dowel(x - 6.6, len_bracket);                   // into the bracket on the left
    a_dowel(x + bar_space - 5.8, len_bracket);       // into the bracket on the right
  }
  a_dowel(-2.4, len_finial);
  a_dowel(rail - len_finial + 2.4, len_finial);
}

module assembly(wall = true, c = scheme(palette)) {
  if (wall) color([1.0, 0.99, 0.96]) translate([-8, 0.05, -45]) cube([520, 4, 240]);
  color(c[0]) a_strips();
  color(c[1]) a_brackets();
  color(c[2]) a_bars();
  color(c[3]) a_pegs();
  color(c[0]) a_strip_plugs();
  for (x = bx, y = [10.5, plate_h - 10.5])
    translate([x + bracket_w/2, -(plate_t - cap_depth), strip_h/2 + y]) stand() painted_rosette(c);
  translate([0, -bar_y, bar_z]) rotate([0, -90, 0]) painted_finial(c);
  translate([rail, -bar_y, bar_z]) rotate([0, 90, 0]) painted_finial(c);
}

// Four colour schemes side by side.
module compare() {
  list = [["iron", "A   Black and white"], ["iron_centres", "B   Black and white, yellow centres"],
          ["bronze_mix", "C   Mixed bronze bar (screen guess)"], ["grey_mix", "D   Mixed grey bar (screen guess)"]];
  for (i = [0:3]) translate([(i % 2) * 600, 0, -floor(i / 2) * 310]) {
    assembly(true, scheme(list[i][0]));
    color(black) translate([252, -1, -78]) rotate([90, 0, 0]) linear_extrude(1)
      text(list[i][1], size = 21, halign = "center", font = "Liberation Sans:style=Bold");
  }
}

// Overlaps between neighbouring parts. Anything beyond the tiny press-fit ribs is a mistake.
module overlap(which) {
  if (which == 1) intersection() { a_strips(); a_pegs(); }
  if (which == 2) intersection() { a_strips(); union() { a_strip_plugs(); a_bracket_rosettes(); } }
  if (which == 3) intersection() { a_strips(); union() { a_brackets(); a_bars(); a_finials(); } }
  if (which == 4) intersection() { a_bars(); union() { a_brackets(); a_finials(); } }
  if (which == 5) intersection() { a_dowels(); union() { a_bars(); a_brackets(); a_finials(); } }
  if (which == 6) intersection() { a_pegs(); union() { a_brackets(); a_bars(); a_strip_plugs(); } }
  if (which == 7) intersection() { a_brackets(); union() { a_bracket_rosettes(); a_finials(); } }
  // Locked pegs tugged 0.5 mm further out: this must collide with the notches.
  if (which == 8) intersection() { a_strips(); translate([0, -0.5, 0]) a_pegs(); }
}

// A thin slice through one top and one bottom peg socket, to check how parts seat.
module section_view(x = pitch/2 + 9 * pitch) intersection() { assembly(false); translate([x - 0.15, -120, -40]) cube([0.3, 140, 240]); }

// One peg somewhere along its way into socket i of a strip.
module peg_in_strip(i, turn, out, tilt) translate([pitch/2 + i * pitch, 0, strip_t + out])
  rotate([0, 0, -key_side(i) * turn]) to_socket() peg(tilt);

// How the lock works: two views of the face as you see it, then two cuts from the side.
module slice_side(x) projection(cut = true) rotate([0, 90, 0]) translate([-x, 0, 0]) children();
module slice_front(z) projection(cut = true) translate([0, 0, -z]) children();
module lock_view() {
  i = 9; x = pitch/2 + i * pitch;
  grey = [0.62, 0.62, 0.64]; hole = [0.28, 0.28, 0.3]; hidden = [1.0, 0.89, 0.55];
  module label(a, b) color(black) for (n = [0, 1]) translate([0, -19 - n * 4, 0]) linear_extrude(1)
    text([a, b][n], size = 2.6, halign = "center", font = "Liberation Sans:style=Bold");
  module opening() slice_front(strip_t - 0.6) socket_cut(strip_t);
  module plug_face(turn) projection() rotate([0, 0, -turn]) to_socket() { plug_solid(); nub_solid(); }
  module front(turn) {
    color(grey) linear_extrude(1) square([22, 28], center = true);
    color(hole) linear_extrude(1.2) opening();
    color(hidden) linear_extrude(1.4) difference() { plug_face(turn); opening(); }   // behind the face
    color(yellow) linear_extrude(1.6) intersection() { plug_face(turn); opening(); }
  }
  front(90); label("1  push in with", "the nub right");
  translate([28, 0, 0]) {
    front(0); label("2  turn it up", "to the top");
    color(black) linear_extrude(2) {    // arrow from the side slot round to the top
      polygon(concat([for (q = [6:6:72]) 8.8 * [cos(q), sin(q)]], [for (q = [72:-6:6]) 7.9 * [cos(q), sin(q)]]));
      polygon([9.9 * [cos(70), sin(70)], 8.35 * [cos(88), sin(88)], 6.8 * [cos(70), sin(70)]]);
    }
  }
  for (s = [0, 1]) translate([44 + s * 34, 0, 0]) {
    color(grey) linear_extrude(1) slice_side(x + 1.8) strip();
    color(yellow) linear_extrude(1.5) intersection() {
      slice_side(x + 1.8) peg_in_strip(i, 0, s * travel, path_tilt);
      translate([-1, -20]) square([strip_t + 15, 40]);
    }
    translate([12, 0, 0]) label(s ? "4  pull back:" : "3  seen from", s ? "locked" : "the side");
  }
}

if (part == "assembly") assembly();
else if (part == "lock_view") lock_view();
else if (part == "compare") compare();
else if (part == "section") section_view();
else if (part == "overlap") overlap(check);
else if (part == "path") intersection() { strip(); peg_in_strip(path_socket, path_turn, path_out, path_tilt); }
else if (part == "strip") strip();
else if (part == "peg_top") peg(tilt_top);
else if (part == "peg_bottom") peg(tilt_bottom);
else if (part == "peg_plate") peg_plate();
else if (part == "bracket") bracket();
else if (part == "bar") bar();
else if (part == "finial") finial();
else if (part == "rosette") rosette();
else if (part == "rosette_plate") rosette_plate();
else if (part == "plug_plate") plug_plate();
else if (part == "strip_sample") strip_sample();
else if (part == "dowels") dowels();
else if (part == "fit_coupon") fit_coupon();
else if (part == "detent_coupon") detent_coupon();
else if (part == "detent_pegs") detent_pegs();
