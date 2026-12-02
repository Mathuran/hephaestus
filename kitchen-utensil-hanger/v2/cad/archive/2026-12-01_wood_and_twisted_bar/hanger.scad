// Kitchen Utensil Hanger v2 — printable parts for a Snapmaker U1 (0.4 mm nozzle, PLA).
// Every part is modelled in its PRINT orientation, flat on the bed, needing no supports.
// Export one part:  openscad -D 'part="strip"' -o strip.stl hanger.scad
// All dimensions are millimetres.

check = 1;
palette = "iron_centres"; // [iron, iron_centres, bronze_mix, grey_mix]
part = "assembly"; // [assembly, compare, section, lock_view, overlap, path, strip, peg_top, peg_bottom, peg_plate, bracket, bar, bar_sample, collar, finial, rosette, rosette_plate, dowels, fit_coupon]

/* [Fits: gap per side. Print the fit coupon first] */
fit = 0.15;        // peg plug in its socket
dowel_fit = 0.12;  // square joining dowels
cap_fit = 0.05;    // flower screw caps (ribs add a light press)

/* [Pegs] */
peg_len = 30;      // from the wall face of the strip to the tip
tilt_top = 45;     // degrees above horizontal
tilt_bottom = 15;
knob = 1.4;        // height of the knob lip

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
travel = 0.8;                // how far the peg comes back out into the notch

screw_d = 4.5;               // clearance for a #8 (4 mm) flat-head screw
head_d = 8.6;                // countersink and flower-cap seat
cap_depth = 1.8;

bracket_w = 18;
collar_w = 12;
seg_gap = 0.3;
bar_space = (seg_len - bracket_w / 2 - bracket_w - collar_w) / 2;  // 106.5 mm between bracket and collar
bar_len = bar_space - seg_gap;
bar_side = 10;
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
module plug_solid() {
  hull() { along(-plug_len) offset(delta = -0.5) plug2d(); along(-plug_len + 0.5) plug2d(); along(0) plug2d(); }
  // friction ridge underneath: resists turning by accident and takes up wobble
  hull() for (x = [-8.8, -7.2]) along(x)
    polygon([[-(plug_r - 0.5), -0.75], [-(plug_r + fit + 0.08), 0], [-(plug_r - 0.5), 0.75]]);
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
module peg(tilt) {
  grow = (hex_h - hex_side)/2;
  for (k = [2:4], half = [0, 1])
    hull() {
      translate([0, 0, half * hex_w/2]) linear_extrude(eps) peg_shape(k, tilt, half * grow);
      translate([0, 0, (half + 1) * hex_w/2 - eps]) linear_extrude(eps) peg_shape(k, tilt, (1 - half) * grow);
    }
  plug_solid();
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
module socket_cut(t, c = fit, side = 1) {
  r = plug_r + c;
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
module strip() {
  h = strip_h; t = strip_t; r = 2.4; c = 0.5;
  arc = [for (a = [0:15:90]) [h/2 - r + r*cos(a), t - r + r*sin(a)]];
  arc2 = [for (a = [90:15:180]) [-h/2 + r + r*cos(a), t - r + r*sin(a)]];
  difference() {
    intersection() {
      rotate([90, 0, 90]) linear_extrude(seg_len)
        polygon(concat([[-h/2 + c, 0], [h/2 - c, 0], [h/2, c]], arc, arc2, [[-h/2, c]]));
      translate([0, h/2 + 1, 0]) rotate([90, 0, 0]) linear_extrude(h + 2)
        polygon([[c, 0], [seg_len - c, 0], [seg_len, c], [seg_len, t - c], [seg_len - c, t], [c, t], [0, t - c], [0, c]]);
    }
    // beadboard grooves like the cupboard doors, evenly spaced across both segments
    for (i = [1:4]) translate([i * seg_len/5, h/2 + 1, 0]) rotate([90, 0, 0]) linear_extrude(h + 2)
      polygon([[-0.9, t + eps], [0.9, t + eps], [0, t - 0.9]]);
    // bead lines along the edges
    for (y = [-10.2, 10.2]) translate([-1, y, 0]) rotate([90, 0, 90]) linear_extrude(seg_len + 2)
      polygon([[-0.7, t + eps], [0.7, t + eps], [0, t - 0.7]]);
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

// =========================================================== twisted dowel
module bar_profile() offset(r = 1.2) square(bar_side - 2.4, center = true);
module ferrule2d() rounded_block(13, 13, 1.6);
// Print: standing upright (add a brim). The twist leans about 35 degrees, so no supports.
module bar(L = bar_len) {
  fer = 3; flare = 2;
  mid = L - 2 * (fer + flare);
  turn = 540 * mid / (bar_len - 2 * (fer + flare));   // same pitch at any length
  difference() {
    union() {
      linear_extrude(fer) ferrule2d();
      hull() { translate([0, 0, fer - eps]) linear_extrude(eps) ferrule2d();
               translate([0, 0, fer + flare]) linear_extrude(eps) bar_profile(); }
      translate([0, 0, fer + flare - eps]) linear_extrude(height = mid + 2*eps, twist = turn, slices = ceil(mid * 5)) bar_profile();
      hull() { translate([0, 0, L - fer - flare]) rotate(-turn) linear_extrude(eps) bar_profile();
               translate([0, 0, L - fer]) rotate(-turn) linear_extrude(eps) ferrule2d(); }
      translate([0, 0, L - fer - eps]) rotate(-turn) linear_extrude(fer) ferrule2d();
    }
    // dowel sockets with pointed roofs, so even the lower one prints without bridging
    for (m = [0, 1]) translate([0, 0, m ? L : 0]) mirror([0, 0, m]) rotate(m ? 45 - turn : 45) {
      translate([-dowel_hole/2, -dowel_hole/2, -eps]) cube([dowel_hole, dowel_hole, 6 + eps]);
      translate([0, 0, 6 - eps]) rotate(45) cylinder(d1 = dowel_hole * sqrt(2), d2 = 0, h = dowel_hole/2, $fn = 4);
    }
  }
}

// Print: back face down, flower up. Joins two bar segments and hides the joint.
module collar_body() {
  s = 15; c = 0.7;
  difference() {
    hull() {
      translate([c, c, 0]) cube([collar_w - 2*c, s - 2*c, eps]);
      translate([0, 0, c]) cube([collar_w, s, s - 2*c]);
      translate([c, c, s - eps]) cube([collar_w - 2*c, s - 2*c, eps]);
    }
    translate([-eps, s/2, s/2]) diamond_hole_x(collar_w + 2*eps);
  }
}
module on_collar() translate([collar_w/2, 7.5, 15 - eps]) children();
module collar() { collar_body(); on_collar() flower(10.4, 0.9); }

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

// The same three parts split by colour, for previews.
module painted_collar(c) { color(c[4]) collar_body(); on_collar() { color(c[5]) flower_petals(10.4, 0.9); color(c[6]) flower_centre(10.4, 0.9); } }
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
len_collar = collar_w + 6 + 6 - 0.6;     // through a collar (2)
len_finial = 7 + 2.5 - 0.5;              // finial to end bracket (2)
len_align = 15;                          // between strip segments (4)
module dowels() {
  big = [len_bracket, len_bracket, len_bracket, len_bracket, len_collar, len_collar, len_finial, len_finial, len_bracket];
  for (i = [0:len(big) - 1]) translate([0, i * (dowel + 4), 0]) dowel_bar(big[i]);
  for (i = [0:4]) translate([0, (len(big) + i) * (dowel + 4), 0]) dowel_bar(len_align, align_pin);   // 4 used, 1 spare
}

// =========================================================== plates and test coupon
module peg_on_bed(tilt) peg(tilt);
module peg_plate() {   // 9 top and 9 bottom pegs (14 needed plus spares)
  for (i = [0:8]) translate([14 + (i % 3) * 46, 4 + floor(i / 3) * 34, 0]) peg_on_bed(tilt_top);
  for (i = [0:8]) translate([14 + (i % 3) * 46, 112 + floor(i / 3) * 24, 0]) peg_on_bed(tilt_bottom);
}
module rosette_plate() for (i = [0:15]) translate([(i % 4) * 13, floor(i / 4) * 13, 0]) rosette();

// Five sockets from tight to loose (the number is the gap in hundredths of a millimetre),
// plus three dowel holes. Print this and one peg and one dowel before anything else.
module fit_coupon() {
  gaps = [0.05, 0.10, 0.15, 0.20, 0.25];
  t = strip_t;
  difference() {
    cube([5 * 17 + 10, 24, t]);
    for (i = [0:4]) translate([8.5 + i * 17, 15, 0]) {
      socket_cut(t, gaps[i]);
      translate([0, -10.5, t - 0.6]) linear_extrude(1) text(str(round(gaps[i] * 100)), size = 5, halign = "center", font = "Liberation Sans:style=Bold");
    }
    // dowel holes in the right-hand end, tightest at the bottom
    for (i = [0:2]) translate([5 * 17 + 2 + eps, 4.5 + i * 7.5, t/2]) diamond_hole_x(8, dowel + 2 * [0.08, 0.12, 0.18][i]);
  }
}

// =========================================================== assembly (for viewing)
// Scene: X along the wall, Z up, parts reach towards -Y (towards you).
module stand() rotate([90, 0, 0]) children();
module peg_at(socket, z, tilt) {
  x = pitch/2 + socket * pitch;
  multmatrix([[0, 0, 1, x - hex_w/2], [-1, 0, 0, -strip_t - travel], [0, 1, 0, z]]) peg(tilt);   // locked
}
rail = 2 * seg_len;
bx = [0, seg_len - bracket_w/2, rail - bracket_w];                       // bracket positions
bar_x = [bracket_w, bracket_w + bar_space + collar_w, bx[1] + bracket_w, bx[1] + bracket_w + bar_space + collar_w];
collar_x = [bracket_w + bar_space, bx[1] + bracket_w + bar_space];
used_bottom = [1, 5, 9, 13, 15, 20, 24, 27];
used_top = [4, 9, 14, 21, 24, 27];

module a_strips() for (z = [0, row_pitch], i = [0, 1]) translate([i * seg_len, 0, z]) stand() strip();
module a_strip_rosettes() for (z = [0, row_pitch], i = [0, 1], x = [pitch, seg_len - pitch])
  translate([i * seg_len + x, -(strip_t - cap_depth), z]) stand() rosette();
module a_brackets() for (x = bx) translate([x, 0, strip_h/2]) stand() bracket();
module a_bracket_rosettes() for (x = bx, y = [10.5, plate_h - 10.5])
  translate([x + bracket_w/2, -(plate_t - cap_depth), strip_h/2 + y]) stand() rosette();
module a_bars() for (x = bar_x) translate([x + seg_gap/2, -bar_y, bar_z]) rotate([0, 90, 0]) bar();
module a_collars() for (x = collar_x) translate([x, -(bar_y - 7.5), bar_z - 7.5]) stand() collar();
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
  for (i = [0, 2]) {
    a_dowel(bar_x[i] - 6.6, len_bracket);                       // into the bracket on the left
    a_dowel(bar_x[i + 1] + bar_space - 5.8, len_bracket);       // into the bracket on the right
  }
  for (x = collar_x) a_dowel(x - 5.7, len_collar);
  a_dowel(-2.4, len_finial);
  a_dowel(rail - len_finial + 2.4, len_finial);
}

module assembly(wall = true, c = scheme(palette)) {
  if (wall) color([1.0, 0.99, 0.96]) translate([-8, 0.05, -45]) cube([520, 4, 240]);
  color(c[0]) a_strips();
  color(c[1]) a_brackets();
  color(c[2]) a_bars();
  color(c[3]) a_pegs();
  for (z = [0, row_pitch], i = [0, 1], x = [pitch, seg_len - pitch])
    translate([i * seg_len + x, -(strip_t - cap_depth), z]) stand() painted_rosette(c);
  for (x = bx, y = [10.5, plate_h - 10.5])
    translate([x + bracket_w/2, -(plate_t - cap_depth), strip_h/2 + y]) stand() painted_rosette(c);
  for (x = collar_x) translate([x, -(bar_y - 7.5), bar_z - 7.5]) stand() painted_collar(c);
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
  if (which == 2) intersection() { a_strips(); union() { a_strip_rosettes(); a_bracket_rosettes(); } }
  if (which == 3) intersection() { a_strips(); union() { a_brackets(); a_bars(); a_collars(); a_finials(); } }
  if (which == 4) intersection() { a_bars(); union() { a_brackets(); a_collars(); a_finials(); } }
  if (which == 5) intersection() { a_dowels(); union() { a_bars(); a_brackets(); a_collars(); a_finials(); } }
  if (which == 6) intersection() { a_pegs(); union() { a_brackets(); a_bars(); a_strip_rosettes(); } }
  if (which == 7) intersection() { a_brackets(); union() { a_bracket_rosettes(); a_collars(); a_finials(); } }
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
else if (part == "bar_sample") bar(40);
else if (part == "collar") collar();
else if (part == "finial") finial();
else if (part == "rosette") rosette();
else if (part == "rosette_plate") rosette_plate();
else if (part == "dowels") dowels();
else if (part == "fit_coupon") fit_coupon();
