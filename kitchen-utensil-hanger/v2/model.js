// Kitchen Utensil Hanger v2 — geometry, utensil library and STL builders.
// Shared by the browser demo, the Web Worker and the Node test script.
// Coordinates (mm): x = along the wall (viewer's right), y = out from the wall, z = up.
'use strict';
(function (root) {
  const MODULE_W = 168;
  const MODULES = 3;
  const SOCKET_PITCH = 16.8;
  const SOCKETS_PER_MODULE = 10;
  const NUM_SOCKETS = SOCKETS_PER_MODULE * MODULES;
  const RACK_W = MODULE_W * MODULES;

  const SOCKET = { w: 5.8, h: 8.2, depth: 8.0 };
  const PLUG = { w: 5.6, h: 8.0, depth: 7.8 };
  const PIN = { w: 4.7, h: 4.9, len: 17.6, holeW: 5.2, holeD: 5.0, holeDepth: 9.0 };
  const BED = 180;

  const DEFAULT_PARAMS = {
    design: 'A',
    ridge: 46,       // ridge distance from the wall
    drop: 95,        // top peg height above the ridge
    rowGap: 55,      // ridge height above the bottom peg
    tiltTop: 45,     // degrees above horizontal
    tiltBot: 15,
    pegLen: 32,
    pegD: 5.6,
    lip: 2.2,        // knob height above the peg (8 mm holes still pass)
    friction: 0.3,
    plateT: 10,
    margin: 22,
    undercut: 0.5,
    mount: 300       // height of the rail's bottom edge above the switch plate
  };

  const DESIGNS = {
    A: { name: 'A · Ridge below pegs', note: 'Top items rest on the ridge' },
    B: { name: 'B · Pegs on slope', note: 'Top pegs grow out of the slope' },
    C: { name: 'C · Pegs held out', note: 'Top items hang free' }
  };

  // The space it has to fit, measured (52 cm) or estimated from a photo of the wall.
  // Rack coordinates: x = 0 is the left end of the rail, z = 0 is its bottom.
  const SITE = {
    width: 520,                 // measured: open wall edge to cabinet
    sideGap: 8,                 // rail centred: (520 - 504) / 2
    switchX0: 72, switchX1: 142, switchH: 114,   // dimmer switch plate (estimate)
    tileAboveSwitch: 280,       // top of the tiles, above the switch plate (estimate)
    cabinetAboveSwitch: 295     // underside of the cabinet, above the switch plate (estimate)
  };

  // Each utensil hangs from its hole. u = distance below the hole centre.
  // w = width along the wall, t = thickness out from the wall, off = bulge away from the wall,
  // m = share of the mass. Sizes are estimated from the photo (about +/-15%) or typical values.
  // hole = inside diameter of the hole, ring or cord loop.
  const UTENSILS = [
    { id: 'tongs', name: 'Long Tongs', short: 'Tongs', mass: 170, hole: 20, kind: 'tongs', color: 0xcbd5e1,
      parts: [{ u0: -12, u1: 260, w: 40, t: 25, off: 0, m: 0.7 }, { u0: 260, u1: 368, w: 84, t: 28, off: 0, m: 0.3 }] },
    { id: 'turner', name: 'Wood-handle Turner', short: 'Turner', mass: 150, hole: 22, kind: 'turner', color: 0x94a3b8,
      parts: [{ u0: -12, u1: 252, w: 25, t: 16, off: 0, m: 0.65 }, { u0: 252, u1: 386, w: 88, t: 8, off: 2, m: 0.35 }] },
    { id: 'slotturner', name: 'Slotted Turner', short: 'Sl. turner', mass: 130, hole: 22, kind: 'slotturner', color: 0xf97316,
      parts: [{ u0: -12, u1: 235, w: 26, t: 18, off: 0, m: 0.65 }, { u0: 235, u1: 335, w: 88, t: 12, off: 4, m: 0.35 }] },
    { id: 'spatula', name: 'Silicone Spatula', short: 'Spatula', mass: 90, hole: 9, kind: 'spatula', color: 0xef4444,
      parts: [{ u0: -10, u1: 188, w: 22, t: 12, off: 0, m: 0.6 }, { u0: 188, u1: 282, w: 56, t: 12, off: 0, m: 0.4 }] },
    { id: 'spoon', name: 'Metal Spoon', short: 'Spoon', mass: 110, hole: 11, kind: 'spoon', color: 0xe2e8f0,
      parts: [{ u0: -11, u1: 245, w: 22, t: 8, off: 0, m: 0.65 }, { u0: 245, u1: 325, w: 66, t: 24, off: 7, m: 0.35 }] },
    { id: 'ladle', name: 'Large Ladle', short: 'Ladle', mass: 200, hole: 12, kind: 'ladle', color: 0xcbd5e1,
      parts: [{ u0: -11, u1: 305, w: 26, t: 10, off: 0, m: 0.5 }, { u0: 305, u1: 380, w: 90, t: 55, off: 20, m: 0.5 }] },
    { id: 'whisk', name: 'Balloon Whisk', short: 'Whisk', mass: 110, hole: 18, kind: 'whisk', color: 0xe2e8f0,
      parts: [{ u0: -10, u1: 120, w: 24, t: 24, off: 0, m: 0.65 }, { u0: 120, u1: 180, w: 46, t: 46, off: 0, m: 0.1 }, { u0: 180, u1: 270, w: 72, t: 72, off: 0, m: 0.25 }] },
    { id: 'wspoon', name: 'Wooden Spoon', short: 'Wood spoon', mass: 70, hole: 8, kind: 'wspoon', color: 0xc89566,
      parts: [{ u0: -10, u1: 228, w: 16, t: 15, off: 0, m: 0.65 }, { u0: 228, u1: 300, w: 54, t: 16, off: 0, m: 0.35 }] },
    { id: 'wflat', name: 'Wooden Spatula', short: 'Wood spat.', mass: 75, hole: 8.5, kind: 'wflat', color: 0xd4a373,
      parts: [{ u0: -10, u1: 200, w: 19, t: 12, off: 0, m: 0.65 }, { u0: 200, u1: 300, w: 60, t: 9, off: 0, m: 0.35 }] },
    { id: 'pasta', name: 'Pasta Spoon', short: 'Pasta', mass: 110, hole: 11, kind: 'pasta', color: 0x94a3b8,
      parts: [{ u0: -11, u1: 185, w: 20, t: 9, off: 0, m: 0.55 }, { u0: 185, u1: 258, w: 66, t: 42, off: 12, m: 0.45 }] },
    { id: 'slotspoon', name: 'Slotted Spoon', short: 'Sl. spoon', mass: 100, hole: 11, kind: 'slotspoon', color: 0x64748b,
      parts: [{ u0: -11, u1: 190, w: 20, t: 8, off: 0, m: 0.62 }, { u0: 190, u1: 272, w: 58, t: 20, off: 6, m: 0.38 }] },
    { id: 'masher', name: 'Potato Masher', short: 'Masher', mass: 190, hole: 22, kind: 'masher', color: 0x1e293b,
      parts: [{ u0: -11, u1: 150, w: 28, t: 24, off: 0, m: 0.5 }, { u0: 150, u1: 262, w: 30, t: 14, off: 0, m: 0.2 }, { u0: 262, u1: 286, w: 86, t: 66, off: 0, m: 0.3 }] },
    { id: 'strainer', name: 'Mesh Strainer', short: 'Strainer', mass: 140, hole: 14, kind: 'strainer', color: 0xa8b4c4,
      parts: [{ u0: -11, u1: 228, w: 22, t: 16, off: 0, m: 0.55 }, { u0: 228, u1: 356, w: 128, t: 50, off: 14, m: 0.45 }] },
    { id: 'spider', name: 'Spider Strainer', short: 'Spider', mass: 220, hole: 16, kind: 'spider', color: 0xd9a066,
      parts: [{ u0: -12, u1: 265, w: 20, t: 14, off: 0, m: 0.5 }, { u0: 265, u1: 425, w: 160, t: 42, off: 10, m: 0.5 }] },
    // Extras seen in the photo, off the rack by default.
    { id: 'tongs2', name: 'Short Tongs', short: 'Tongs 2', mass: 110, hole: 18, kind: 'tongs', color: 0x94a3b8, extra: true,
      parts: [{ u0: -11, u1: 170, w: 34, t: 22, off: 0, m: 0.7 }, { u0: 170, u1: 245, w: 64, t: 24, off: 0, m: 0.3 }] },
    { id: 'ladle2', name: 'Small Ladle', short: 'Ladle 2', mass: 130, hole: 12, kind: 'ladle', color: 0xe2e8f0, extra: true,
      parts: [{ u0: -11, u1: 226, w: 22, t: 10, off: 0, m: 0.5 }, { u0: 226, u1: 294, w: 78, t: 45, off: 16, m: 0.5 }] },
    { id: 'screen', name: 'Splatter Screen', short: 'Screen', mass: 210, hole: 14, kind: 'screen', color: 0x64748b, extra: true,
      parts: [{ u0: -9, u1: 28, w: 24, t: 8, off: 0, m: 0.1 }, { u0: 28, u1: 70, w: 180, t: 8, off: 0, m: 0.2 }, { u0: 70, u1: 224, w: 256, t: 8, off: 0, m: 0.5 }, { u0: 224, u1: 288, w: 180, t: 8, off: 0, m: 0.2 }] }
  ];

  // The tidiest arrangement found by an early layout search.
  const DEFAULT_LAYOUT = [
    { id: 'tongs', row: 'bot', socket: 1 }, { id: 'slotspoon', row: 'bot', socket: 5 },
    { id: 'pasta', row: 'bot', socket: 9 }, { id: 'whisk', row: 'bot', socket: 13 },
    { id: 'slotturner', row: 'bot', socket: 15 }, { id: 'spatula', row: 'bot', socket: 20 },
    { id: 'ladle', row: 'bot', socket: 24 }, { id: 'masher', row: 'bot', socket: 27 },
    { id: 'spider', row: 'top', socket: 4 }, { id: 'turner', row: 'top', socket: 9 },
    { id: 'strainer', row: 'top', socket: 14 }, { id: 'wspoon', row: 'top', socket: 21 },
    { id: 'spoon', row: 'top', socket: 24 }, { id: 'wflat', row: 'top', socket: 27 }
  ];

  const socketX = i => SOCKET_PITCH * (i + 0.5);

  function railGeometry(p) {
    const tp = p.plateT, D = p.ridge, design = p.design;
    const zBot = p.margin;
    const zRidge = zBot + p.rowGap;
    const zUnder = Math.max(zBot + 6, zRidge - 1.5 - (D - tp) * p.undercut);
    let zPegTop = zRidge + p.drop, height, profile, convexZ;

    if (design === 'B') {
      zPegTop = zRidge + p.drop * 0.65;
      height = zRidge + p.drop + 8;
      profile = [[0, tp], [zUnder, tp], [zRidge - 1.5, D], [zRidge + 1.5, D], [zRidge + p.drop, tp], [height, tp]];
      convexZ = [zRidge - 1.5, zRidge + 1.5];
    } else if (design === 'C') {
      height = zPegTop + p.margin;
      const zFace = zPegTop - 14;
      profile = [[0, tp], [zUnder, tp], [zFace, D], [height, D]];
      convexZ = [zFace, height - 0.5];
    } else {
      height = zPegTop + p.margin;
      const zSlope = zRidge + 1.5 + p.drop * 0.7;
      profile = [[0, tp], [zUnder, tp], [zRidge - 1.5, D], [zRidge + 1.5, D], [zSlope, tp], [height, tp]];
      convexZ = [zRidge - 1.5, zRidge + 1.5];
    }

    function segment(z) {
      let i = 0;
      while (i < profile.length - 2 && z > profile[i + 1][0]) i++;
      return i;
    }
    function surfaceY(z) {
      if (z < 0 || z > height) return 0;
      const i = segment(z), a = profile[i], b = profile[i + 1];
      return a[1] + (b[1] - a[1]) * ((z - a[0]) / Math.max(1e-9, b[0] - a[0]));
    }
    // Unit normal of the front surface as [ny, nz].
    function surfaceNormal(z) {
      if (z < 0 || z > height) return [1, 0];
      const i = segment(z), a = profile[i], b = profile[i + 1];
      const m = (b[1] - a[1]) / Math.max(1e-9, b[0] - a[0]), len = Math.hypot(1, m);
      return [1 / len, -m / len];
    }
    const depth = Math.max(...profile.map(v => v[1]));
    return { design, zBot, zRidge, zUnder, zPegTop, height, depth, profile, convexZ, surfaceY, surfaceNormal };
  }

  function pegSpec(p, geom, row, x) {
    const z = row === 'top' ? geom.zPegTop : geom.zBot;
    const a = ((row === 'top' ? p.tiltTop : p.tiltBot) * Math.PI) / 180;
    return {
      row, A: [x, geom.surfaceY(z), z], d: [0, Math.cos(a), Math.sin(a)], up: [0, -Math.sin(a), Math.cos(a)],
      L: p.pegLen, r: p.pegD / 2, lip: p.lip, lipStart: p.pegLen - 5, lipRamp: 2.5, tilt: a
    };
  }

  function printFit(geom) {
    const straight = geom.height <= BED && geom.depth <= BED;
    const diag = (geom.height + geom.depth) / Math.SQRT2;
    return { straight, diagonal: diag <= BED, diagonalNeed: diag, fits: straight || diag <= BED };
  }

  // =====================================================================
  // Meshes. A mesh is a list of triangles [[x,y,z],[x,y,z],[x,y,z]].
  // =====================================================================
  function railCuts(p, geom) {
    const cuts = [];
    const box = (x0, x1, y0, y1, z0, z1) => cuts.push({ x0, x1, y0, y1, z0, z1 });
    for (const row of ['bot', 'top']) {
      const z = row === 'top' ? geom.zPegTop : geom.zBot, floor = geom.surfaceY(z) - SOCKET.depth;
      for (let i = 0; i < SOCKETS_PER_MODULE; i++) {
        const x = socketX(i);
        box(x - SOCKET.w / 2, x + SOCKET.w / 2, floor, 1e4, z - SOCKET.h / 2, z + SOCKET.h / 2);
      }
    }
    // Two screws near the top and two near the bottom: counterbore down to 5 mm, then 4.4 mm through.
    for (const x of [SOCKET_PITCH * 2, SOCKET_PITCH * 8]) {
      for (const z of [9, geom.height - 9]) {
        box(x - 4.5, x + 4.5, 5, 1e4, z - 4.5, z + 4.5);
        box(x - 2.2, x + 2.2, -1, 5, z - 2.2, z + 2.2);
      }
    }
    // Blind holes in both end faces for the joining pins.
    for (const z of [10, geom.zPegTop - 20]) {
      box(-1, PIN.holeDepth, 3, 3 + PIN.holeD, z - PIN.holeW / 2, z + PIN.holeW / 2);
      box(MODULE_W - PIN.holeDepth, MODULE_W + 1, 3, 3 + PIN.holeD, z - PIN.holeW / 2, z + PIN.holeW / 2);
    }
    return cuts;
  }

  // Extrudes the side profile along x and subtracts axis-aligned boxes, producing a closed mesh.
  function buildRailMesh(p) {
    const geom = railGeometry(p), cuts = railCuts(p, geom), H = geom.height;
    const uniq = arr => Array.from(new Set(arr.map(v => Math.round(v * 1e5) / 1e5))).sort((a, b) => a - b);
    const xs = uniq([0, MODULE_W, ...cuts.flatMap(c => [c.x0, c.x1]).filter(v => v > 0 && v < MODULE_W)]);
    let zlist = [0, H, ...geom.profile.map(v => v[0]), ...cuts.flatMap(c => [c.z0, c.z1])].filter(v => v >= 0 && v <= H);
    // Add heights where the slanted front crosses a cut face, so no two faces cross inside a cell.
    const yLevels = uniq(cuts.flatMap(c => [c.y0, c.y1]).filter(v => v > 0 && v < 1e3));
    for (let i = 0; i < geom.profile.length - 1; i++) {
      const [z0, y0] = geom.profile[i], [z1, y1] = geom.profile[i + 1];
      for (const y of yLevels) {
        if (Math.abs(y1 - y0) > 1e-9) {
          const u = (y - y0) / (y1 - y0);
          if (u > 0 && u < 1) zlist.push(z0 + u * (z1 - z0));
        }
      }
    }
    const zs = uniq(zlist);
    const nx = xs.length - 1, nz = zs.length - 1;

    // cells[i][j] = list of solid y-intervals; each bound is [value at bottom of cell, value at top].
    const cells = [];
    for (let i = 0; i < nx; i++) {
      cells.push([]);
      const xm = (xs[i] + xs[i + 1]) / 2;
      for (let j = 0; j < nz; j++) {
        const z0 = zs[j], z1 = zs[j + 1], zm = (z0 + z1) / 2, e = 1e-6;
        let iv = [{ lo: [0, 0], hi: [geom.surfaceY(z0 + e), geom.surfaceY(z1 - e)].map(v => Math.round(v * 1e4) / 1e4) }];
        for (const c of cuts) {
          if (!(xm > c.x0 && xm < c.x1 && zm > c.z0 && zm < c.z1)) continue;
          const next = [];
          for (const s of iv) {
            const loM = (s.lo[0] + s.lo[1]) / 2, hiM = (s.hi[0] + s.hi[1]) / 2;
            if (c.y1 <= loM || c.y0 >= hiM) { next.push(s); continue; }
            if (c.y0 > loM) next.push({ lo: s.lo, hi: [c.y0, c.y0] });
            if (c.y1 < hiM) next.push({ lo: [c.y1, c.y1], hi: s.hi });
          }
          iv = next;
        }
        cells[i].push(iv);
      }
    }

    const faces = [];
    const corners = new Map();
    const note = (ix, iz, y) => {
      const k = ix + ',' + iz;
      if (!corners.has(k)) corners.set(k, new Set());
      corners.get(k).add(Math.round(y * 1e4) / 1e4);
    };
    // A vertex is {ix, iz, y}: grid indices in x and z plus a free y.
    const V = (ix, iz, y) => { const yy = Math.round(y * 1e4) / 1e4; note(ix, iz, yy); return { ix, iz, y: yy }; };
    const emit = (verts, normal) => faces.push({ verts, normal });

    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < nz; j++) {
        for (const s of cells[i][j]) {
          const run = s.hi[1] - s.hi[0], dz = zs[j + 1] - zs[j];
          emit([V(i, j, s.hi[0]), V(i + 1, j, s.hi[0]), V(i + 1, j + 1, s.hi[1]), V(i, j + 1, s.hi[1])], [0, dz, -run]);
          emit([V(i, j, s.lo[0]), V(i + 1, j, s.lo[0]), V(i + 1, j + 1, s.lo[1]), V(i, j + 1, s.lo[1])], [0, -1, 0]);
        }
      }
    }
    const inside = (list, y) => list.some(s => y > s[0] && y < s[1]);
    // Faces perpendicular to x.
    for (let k = 0; k <= nx; k++) {
      for (let j = 0; j < nz; j++) {
        const L = k > 0 ? cells[k - 1][j] : [], R = k < nx ? cells[k][j] : [];
        const bounds = [];
        for (const s of [...L, ...R]) bounds.push(s.lo, s.hi);
        bounds.sort((a, b) => a[0] + a[1] - b[0] - b[1]);
        for (let n = 0; n < bounds.length - 1; n++) {
          const a = bounds[n], b = bounds[n + 1], mid = (a[0] + a[1] + b[0] + b[1]) / 4;
          if (b[0] + b[1] - a[0] - a[1] < 1e-6) continue;
          const mids = l => l.map(s => [(s.lo[0] + s.lo[1]) / 2, (s.hi[0] + s.hi[1]) / 2]);
          const inL = inside(mids(L), mid), inR = inside(mids(R), mid);
          if (inL === inR) continue;
          emit([V(k, j, a[0]), V(k, j, b[0]), V(k, j + 1, b[1]), V(k, j + 1, a[1])], [inL ? 1 : -1, 0, 0]);
        }
      }
    }
    // Faces perpendicular to z.
    for (let i = 0; i < nx; i++) {
      for (let k = 0; k <= nz; k++) {
        const below = k > 0 ? cells[i][k - 1].map(s => [s.lo[1], s.hi[1]]) : [];
        const above = k < nz ? cells[i][k].map(s => [s.lo[0], s.hi[0]]) : [];
        const bounds = uniq([...below.flat(), ...above.flat()]);
        for (let n = 0; n < bounds.length - 1; n++) {
          const a = bounds[n], b = bounds[n + 1], mid = (a + b) / 2;
          const inB = inside(below, mid), inA = inside(above, mid);
          if (inB === inA) continue;
          emit([V(i, k, a), V(i + 1, k, a), V(i + 1, k, b), V(i, k, b)], [0, 0, inB ? 1 : -1]);
        }
      }
    }

    // Split edges that run along y wherever a neighbouring face has a vertex, then triangulate.
    const tris = [];
    for (const f of faces) {
      const poly = [];
      for (let n = 0; n < f.verts.length; n++) {
        const a = f.verts[n], b = f.verts[(n + 1) % f.verts.length];
        poly.push(a);
        if (a.ix === b.ix && a.iz === b.iz && a.y !== b.y) {
          const mids = Array.from(corners.get(a.ix + ',' + a.iz)).filter(y => y > Math.min(a.y, b.y) && y < Math.max(a.y, b.y));
          mids.sort((p1, p2) => (a.y < b.y ? p1 - p2 : p2 - p1));
          for (const y of mids) poly.push({ ix: a.ix, iz: a.iz, y });
        }
      }
      const pts = [];
      for (const v of poly) {
        const q = [xs[v.ix], v.y, zs[v.iz]], last = pts[pts.length - 1];
        if (!last || last.some((c, n) => c !== q[n])) pts.push(q);
      }
      if (pts.length > 1 && pts[0].every((c, n) => c === pts[pts.length - 1][n])) pts.pop();
      if (pts.length < 3) continue;
      // Newell normal to orient the polygon outwards.
      const nn = [0, 0, 0];
      for (let n = 0; n < pts.length; n++) {
        const a = pts[n], b = pts[(n + 1) % pts.length];
        nn[0] += (a[1] - b[1]) * (a[2] + b[2]); nn[1] += (a[2] - b[2]) * (a[0] + b[0]); nn[2] += (a[0] - b[0]) * (a[1] + b[1]);
      }
      if (Math.hypot(...nn) < 1e-9) continue;
      if (nn[0] * f.normal[0] + nn[1] * f.normal[1] + nn[2] * f.normal[2] < 0) pts.reverse();
      if (pts.length === 3) tris.push([pts[0], pts[1], pts[2]]);
      else if (pts.length === 4 && poly.length === f.verts.length) tris.push([pts[0], pts[1], pts[2]], [pts[0], pts[2], pts[3]]);
      else {
        const c = [0, 1, 2].map(n => pts.reduce((s, q) => s + q[n], 0) / pts.length);
        for (let n = 0; n < pts.length; n++) tris.push([c, pts[n], pts[(n + 1) % pts.length]]);
      }
    }
    return tris;
  }

  function signedVolume(tris) {
    let v = 0;
    for (const [a, b, c] of tris) {
      v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
    }
    return v;
  }
  const orientOutward = tris => (signedVolume(tris) < 0 ? tris.map(t => [t[0], t[2], t[1]]) : tris);

  // Peg with square-ish plug (y < 0) and a tilted octagonal shaft with a knob lip on top.
  function buildPegMesh(p, row) {
    const a = ((row === 'top' ? p.tiltTop : p.tiltBot) * Math.PI) / 180;
    const r = p.pegD / 2, L = p.pegLen;
    const ring = (hx, hz, c) => [[hx, -hz + c], [hx, hz - c], [hx - c, hz], [-hx + c, hz], [-hx, hz - c], [-hx, -hz + c], [-hx + c, -hz], [hx - c, -hz]];
    const plug = (y, shrink) => ring(PLUG.w / 2 - shrink, PLUG.h / 2 - shrink, 0.7).map(([u, w]) => [u, y, w]);
    const oct = ring(r, r, r * (1 - Math.tan(Math.PI / 8)));
    const d = [0, Math.cos(a), Math.sin(a)], up = [0, -Math.sin(a), Math.cos(a)];
    const shaft = (s, lip, shrink) => oct.map(([u, w]) => {
      const uu = u - Math.sign(u) * shrink, ww = w - Math.sign(w) * shrink + (w > 0 ? lip : 0);
      return [uu, d[1] * s + up[1] * ww, d[2] * s + up[2] * ww];
    });
    const rings = [
      plug(-PLUG.depth, 0.45), plug(-PLUG.depth + 0.6, 0), plug(0, 0),
      oct.map(([u, w]) => [u, 0, w / Math.cos(a)]),
      shaft(L - 5, 0, 0), shaft(L - 2.5, p.lip, 0), shaft(L, p.lip, 0), shaft(L + 0.8, p.lip, 0.8)
    ];
    const tris = [];
    for (let k = 0; k < rings.length - 1; k++) {
      for (let j = 0; j < 8; j++) {
        const p0 = rings[k][j], p1 = rings[k][(j + 1) % 8], p2 = rings[k + 1][(j + 1) % 8], p3 = rings[k + 1][j];
        tris.push([p0, p1, p2], [p0, p2, p3]);
      }
    }
    const first = rings[0], last = rings[rings.length - 1];
    for (let j = 1; j < 7; j++) { tris.push([first[0], first[j + 1], first[j]]); tris.push([last[0], last[j], last[j + 1]]); }
    return orientOutward(tris);
  }

  function boxMesh(x0, y0, z0, x1, y1, z1) {
    const v = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
    const q = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 4, 7, 3]];
    return q.flatMap(([a, b, c, d]) => [[v[a], v[b], v[c]], [v[a], v[c], v[d]]]);
  }

  // Print-ready layouts. Z is the printer's vertical axis.
  function printRail(p) {
    // Stand the module on its end: profile on the bed, length vertical.
    return orientOutward(buildRailMesh(p).map(t => t.map(([x, y, z]) => [z, y, x])));
  }
  function printPegs(p, nTop, nBot) {
    const out = [];
    const list = [...Array(nTop).fill('top'), ...Array(nBot).fill('bot')];
    let x = 3, y = 3, rowDepth = 0;
    for (const row of list) {
      // Lay each peg on its flat side, then pack them in rows across the bed.
      const laid = orientOutward(buildPegMesh(p, row).map(t => t.map(([px, py, pz]) => [py, pz, px])));
      const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
      for (const t of laid) for (const q of t) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], q[k]); max[k] = Math.max(max[k], q[k]); }
      const w = max[0] - min[0], d = max[1] - min[1];
      if (x + w > BED - 3) { x = 3; y += rowDepth + 3; rowDepth = 0; }
      for (const t of laid) out.push(t.map(([qx, qy, qz]) => [qx - min[0] + x, qy - min[1] + y, qz - min[2]]));
      x += w + 3;
      rowDepth = Math.max(rowDepth, d);
    }
    return out;
  }
  function printPins(count) {
    const out = [];
    for (let n = 0; n < count; n++) out.push(...boxMesh(0, n * 10, 0, PIN.len, n * 10 + PIN.w, PIN.h));
    return out;
  }

  function toSTL(tris, header) {
    const buf = new ArrayBuffer(84 + tris.length * 50), view = new DataView(buf);
    for (let i = 0; i < 80; i++) view.setUint8(i, i < header.length ? header.charCodeAt(i) : 32);
    view.setUint32(80, tris.length, true);
    let off = 84;
    for (const [a, b, c] of tris) {
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], len = Math.hypot(...n) || 1;
      for (const val of [n[0] / len, n[1] / len, n[2] / len, ...a, ...b, ...c]) { view.setFloat32(off, val, true); off += 4; }
      view.setUint16(off, 0, true); off += 2;
    }
    return buf;
  }

  // Closed-surface check: every directed edge must be matched by exactly one opposite edge.
  function openEdges(tris) {
    const key = q => q.map(v => Math.round(v * 1000)).join(',');
    const edges = new Map();
    for (const t of tris) {
      for (let i = 0; i < 3; i++) {
        const a = key(t[i]), b = key(t[(i + 1) % 3]);
        if (a === b) continue;
        const k = a < b ? a + '|' + b : b + '|' + a;
        edges.set(k, (edges.get(k) || 0) + (a < b ? 1 : -1));
      }
    }
    let bad = 0;
    for (const v of edges.values()) if (v !== 0) bad++;
    return bad;
  }

  const api = {
    MODULE_W, MODULES, SOCKET_PITCH, NUM_SOCKETS, RACK_W, SOCKET, PLUG, PIN, BED,
    DEFAULT_PARAMS, DESIGNS, UTENSILS, DEFAULT_LAYOUT, SITE,
    socketX, railGeometry, pegSpec, printFit, buildRailMesh, buildPegMesh,
    printRail, printPegs, printPins, toSTL, openEdges, signedVolume
  };
  root.HangerModel = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
