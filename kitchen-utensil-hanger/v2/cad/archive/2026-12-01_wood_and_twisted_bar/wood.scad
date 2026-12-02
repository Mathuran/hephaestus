// Wood-grain peg strips and plain screw plugs, built on top of hanger.scad.
// This file only adds surface texture: strip shape, sockets and pegs come from hanger.scad,
// so changes made there (such as snap-fit pegs) carry through automatically.
// Export:  openscad -D 'wood_part="strip_a"' -o stl/strip_wood_a.stl wood.scad   (or ./export_wood.sh)

include <hanger.scad>
part = "none";             // stops hanger.scad drawing anything of its own

wood_part = "assembly";    // [assembly, options, strip_a, strip_b, plug_plate, sample]
wood_style = "fine";       // [fine, knotty, straight, planks, flat]
wood_edge = "chamfer";     // [chamfer, round]  a 45 degree edge shows far smaller print steps
tint = false;              // previews only: darkens the grooves so they read on screen

grain_depth = 0.6;         // groove depth in the front face (three 0.2 mm layers)
grain_clear = 1.5;         // smooth margin left around every socket mouth
grain_edge = 9.1;          // grain stays between the two bead lines

// ---------------------------------------------------------------- 2D grain (x along strip, y up)
// A groove following the points p, w wide, pointed at both ends.
module grain_line(p, w) {
  n = len(p) - 1;
  taper = function(i) w * max(0.3, min(1, min(i, n - i) / 3));
  polygon(concat([for (i = [0:n]) [p[i][0], p[i][1] + taper(i)/2]], [for (i = [n:-1:0]) [p[i][0], p[i][1] - taper(i)/2]]));
}
module ring(rx, ry, w) difference() { scale([rx + w/2, ry + w/2]) circle(r = 1, $fn = 40); scale([rx - w/2, ry - w/2]) circle(r = 1, $fn = 40); }

// Knots sit in the gaps between sockets, above or below the centre line: [x, y]
function knots(seed) = seed == 1 ? [[50.4, 5.6], [168, -5.6]] : [[100.8, -5.6], [218.4, 5.6]];

// Horizontal grain: broken, gently waving lines that bend around any knots.
module grain_long(seed, knotty) {
  base = [-8.3, -6.4, -4.7, -2.7, -0.9, 1.2, 2.9, 4.9, 6.6, 8.4];
  r = rands(0, 1, 100, seed * 17);
  k = knotty ? knots(seed) : [];
  for (i = [0:len(base) - 1]) {
    cut = 40 + 170 * r[i];                       // each height is split into two separate strokes
    spans = [[1.5 + 14 * r[10 + i], cut - 3 - 8 * r[20 + i]], [cut + 3 + 8 * r[30 + i], seg_len - 1.5 - 14 * r[40 + i]]];
    for (s = spans) if (s[1] - s[0] > 12) {
      steps = ceil((s[1] - s[0]) / 2);
      pts = [for (j = [0:steps]) let (
        x = s[0] + (s[1] - s[0]) * j / steps,
        wave = (knotty ? 0.75 : 0.45) * sin(360 * x / (70 + 60 * r[50 + i]) + 360 * r[60 + i])
             + 0.25 * sin(360 * x / (23 + 14 * r[70 + i]) + 360 * r[80 + i]),
        bend = len(k) == 0 ? 0 : [for (c = k) let (dy = base[i] - c[1])
                 (dy >= 0 ? 1 : -1) * 3.2 * exp(-pow((x - c[0]) / 11, 2)) * exp(-pow(dy / 4.2, 2))] * [for (c = k) 1])
        [x, base[i] + wave + bend]];
      grain_line(pts, 0.75 + 0.45 * r[90 + i]);
    }
  }
  for (c = k) translate(c) { ring(5.4, 2.5, 0.85); ring(2.8, 1.2, 0.75); scale([1.3, 0.65]) circle(r = 0.9, $fn = 20); }
}

// Straight grain drawn to hide the print: unbroken lines close enough together that every ridge
// between them is only a few extrusion widths wide, so the slicer's walls follow the grain.
module grain_fine(seed) {
  base = [for (i = [0:9]) -8.5 + i * 1.89];
  r = rands(0, 1, 40, seed * 41);
  steps = 125;
  for (i = [0:len(base) - 1]) {
    pts = [for (j = [0:steps]) let (
      x = 0.8 + (seg_len - 1.6) * j / steps,
      shared = 0.55 * sin(360 * x / 95 + 133 * seed) + 0.3 * sin(360 * x / 37 + 71 * seed),   // neighbours bend together
      own = 0.22 * sin(360 * x / (38 + 24 * r[i]) + 360 * r[10 + i]))
      [x, base[i] + shared + own]];
    polygon(concat([for (p = pts) [p[0], p[1] + 0.3 + 0.12 * r[20 + i]]], [for (j = [steps:-1:0]) [pts[j][0], pts[j][1] - 0.3 - 0.12 * r[20 + i]]]));
  }
}

// Vertical grain inside each plank, like the cupboard doors.
module grain_planks(seed) {
  w = seg_len / 5;
  r = rands(0, 1, 200, seed * 29);
  for (k = [0:4], i = [0:10]) let (n = k * 11 + i, x0 = k * w + 2.8 + i * (w - 5.6) / 10 + 1.6 * (r[n] - 0.5))
    translate([x0, 0]) rotate(90) grain_line([for (j = [0:10]) let (y = -grain_edge + j * grain_edge / 5)
      [y, 0.9 * sin(360 * y / (24 + 22 * r[60 + n]) + 360 * r[120 + n]) * (0.4 + r[n])]], 0.7 + 0.35 * r[140 + n]);
}

module grain2d(style, seed) {
  difference() {
    intersection() {
      translate([1.2, -grain_edge]) square([seg_len - 2.4, 2 * grain_edge]);
      union() {
        if (style == "planks") grain_planks(seed);
        else if (style == "fine") grain_fine(seed);
        else grain_long(seed, style == "knotty");
      }
    }
    for (i = [0:n_sockets - 1]) translate([pitch/2 + i * pitch, 0]) offset(r = grain_clear) socket2d();
    for (x = [pitch, seg_len - pitch]) translate([x, 0]) circle(d = head_d + 1.6);
    // keep clear of the plank joints
    if (style == "planks") for (i = [1:4]) translate([i * seg_len/5 - 1.5, -20]) square([3, 40]);
  }
}

// ---------------------------------------------------------------- parts
// Horizontal grain reads as one board, so the vertical plank grooves are filled in first.
module board(style) intersection() {
  filled(style);
  if (wood_edge == "chamfer") { c = 2.4; w = strip_h/2; t = strip_t;
    translate([-1, 0, 0]) rotate([90, 0, 90]) linear_extrude(seg_len + 2)
      polygon([[-w - 1, -1], [w + 1, -1], [w + 1, t - c - 1], [w - c - 1, t + 1], [-(w - c - 1), t + 1], [-w - 1, t - c - 1]]);
  }
}
module filled(style) {
  strip();
  if (style != "planks") difference() {
    intersection() {
      hull() strip();
      for (i = [1:4]) translate([i * seg_len/5, strip_h, 0]) rotate([90, 0, 0]) linear_extrude(2 * strip_h)
        polygon([[-2, strip_t + 1], [2, strip_t + 1], [0, strip_t - 1]]);   // wider than the groove it fills
    }
    // keep the edge bead lines running unbroken across the filled grooves (same profile as strip())
    for (y = [-10.2, 10.2]) translate([-1, y, 0]) rotate([90, 0, 90]) linear_extrude(seg_len + 2)
      polygon([[-0.7, strip_t + 0.01], [0.7, strip_t + 0.01], [0, strip_t - 0.7]]);
  }
}
// "flat" has no modelled grain: the slicer's own print lines are the grain (see README).
module wood_strip(style = wood_style, seed = 1) difference() {
  board(style);
  if (style != "flat") translate([0, 0, strip_t - grain_depth]) linear_extrude(grain_depth + 1) grain2d(style, seed);
}

// Flush plug for a strip screw, like a wooden dowel plug showing end grain.
module wood_plug() difference() {
  rosette_body();
  translate([0, 0, cap_depth - 0.4]) linear_extrude(1) translate([0.5, -0.3]) { ring(1.2, 1.1, 0.45); ring(2.7, 2.5, 0.45); }
}
module plug_plate() for (i = [0:9]) translate([(i % 5) * 12, floor(i / 5) * 12, 0]) wood_plug();   // 8 used, 2 spare

// ---------------------------------------------------------------- previews
module painted_strip(style, seed, c) {
  color(c) wood_strip(style, seed);
  if (tint && style != "flat") color(c * 0.72) translate([0, 0, strip_t - grain_depth - 0.02]) linear_extrude(0.06) grain2d(style, seed);
}
module wood_assembly(style = wood_style, c = scheme("iron_centres")) {
  color([1.0, 0.99, 0.96]) translate([-8, 0.05, -45]) cube([520, 4, 240]);
  // two strip variants, swapped between rows, so the grain does not visibly repeat
  for (row = [0, 1], i = [0, 1]) translate([i * seg_len, 0, row * row_pitch]) stand() painted_strip(style, (row + i) % 2 + 1, c[0]);
  for (row = [0, 1], i = [0, 1], x = [pitch, seg_len - pitch])
    translate([i * seg_len + x, -(strip_t - cap_depth), row * row_pitch]) stand() color(c[0]) wood_plug();
  color(c[1]) a_brackets();
  color(c[2]) a_bars();
  color(c[3]) a_pegs();
  for (x = bx, y = [10.5, plate_h - 10.5]) translate([x + bracket_w/2, -(plate_t - cap_depth), strip_h/2 + y]) stand() painted_rosette(c);
  for (x = collar_x) translate([x, -(bar_y - 7.5), bar_z - 7.5]) stand() painted_collar(c);
  translate([0, -bar_y, bar_z]) rotate([0, -90, 0]) painted_finial(c);
  translate([rail, -bar_y, bar_z]) rotate([0, 90, 0]) painted_finial(c);
}
module options() {
  list = [["fine", "2+  Straight grain, refined to hide print lines"], ["straight", "2   Straight grain"], ["knotty", "1   Knotty board"], ["planks", "3   Planks"]];
  for (i = [0:3]) translate([0, 0, -i * 52]) {
    stand() painted_strip(list[i][0], 1, white);
    for (x = [pitch, seg_len - pitch]) translate([x, -(strip_t - cap_depth), 0]) stand() color(white) wood_plug();
    color(black) translate([2, -2, -25]) rotate([90, 0, 0]) linear_extrude(1) text(list[i][1], size = 7.5, font = "Liberation Sans:style=Bold");
  }
}

if (wood_part == "assembly") wood_assembly();
else if (wood_part == "options") options();
else if (wood_part == "strip_a") wood_strip(wood_style, 1);
else if (wood_part == "strip_b") wood_strip(wood_style, 2);
else if (wood_part == "plug_plate") plug_plate();
// 60 mm offcut with a knot and three sockets, to judge the grain before printing whole strips
else if (wood_part == "sample") translate([-25.2, 0, 0]) intersection() { wood_strip(wood_style, 1); translate([25.2, -strip_h, -1]) cube([60, 2 * strip_h, strip_t + 2]); }
