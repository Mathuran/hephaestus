// Kitchen Utensil Hanger v2 — rigid-body knock-off simulator (position-based dynamics).
// Each utensil is a rigid body made of boxes. Its hole is a ring that must stay around its peg
// until it slides past the knob. Units: mm, seconds, grams.
'use strict';
(function (root) {
  const M = root.HangerModel || require('./model.js');

  const G = 9810;
  const H = 1 / 600;            // physics step
  const FRAME_STEPS = 10;       // 60 recorded frames per second
  const SETTLE_TIME = 1.6;      // gentle phase
  const SETTLE_LIMIT = 4;       // longest wait for the rack to come to rest
  const SIDEWAYS_COST = 2;
  const AFTER_TIME = 0.9;       // time simulated after the hand has left
  const MAX_CORR = 2.5;         // largest position correction per contact per step (mm)
  const SETTLE_CORR = 0.25;     // gentler while the rack settles, so nothing gets flicked
  const DEG = Math.PI / 180;

  const APPROACHES = [
    { id: 'top-careful', grab: 'top', speed: 'careful', label: 'Near hole' },
    { id: 'mid-careful', grab: 'mid', speed: 'careful', label: 'Middle' },
    { id: 'bot-careful', grab: 'bot', speed: 'careful', label: 'Bottom end' },
    { id: 'top-quick', grab: 'top', speed: 'quick', label: 'Near hole' },
    { id: 'mid-quick', grab: 'mid', speed: 'quick', label: 'Middle' },
    { id: 'bot-quick', grab: 'bot', speed: 'quick', label: 'Bottom end' }
  ];
  // How the hand carries a utensil away once it is off the peg: [sideways, outwards, up].
  // A careful person tries these in turn and uses the first that knocks nothing off.
  // A quick pull gets no choice, and must be clean drifting either way.
  const ROUTES = {
    careful: [
      { name: 'down and out', exit: [0, 90, -230] }, { name: 'straight out', exit: [0, 190, -60] },
      { name: 'out to the left', exit: [-140, 120, -100] }, { name: 'out to the right', exit: [140, 120, -100] }
    ],
    quick: [{ name: 'flick drifting left', exit: [-60, 150, 40], drift: -1 }, { name: 'flick drifting right', exit: [60, 150, 40], drift: 1 }]
  };
  const GRIP = { top: { at: 0.12, hold: 0.004 }, mid: { at: 0.5, hold: 0.03 }, bot: { at: 0.9, hold: 0.06 } };
  const HAND_MASS = 300;        // the hand adds this much effective mass to what it holds

  let maxCorr = MAX_CORR;
  const SOFTNESS = 0.25;        // share of a utensil-to-utensil overlap removed per step
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };

  // ---------------------------------------------------------------- bodies
  function updateR(b) {
    const q = b.q, R = b.R, w = q[0], x = q[1], y = q[2], z = q[3];
    R[0] = 1 - 2 * (y * y + z * z); R[1] = 2 * (x * y - w * z); R[2] = 2 * (x * z + w * y);
    R[3] = 2 * (x * y + w * z); R[4] = 1 - 2 * (x * x + z * z); R[5] = 2 * (y * z - w * x);
    R[6] = 2 * (x * z - w * y); R[7] = 2 * (y * z + w * x); R[8] = 1 - 2 * (x * x + y * y);
  }
  function toWorld(b, lx, ly, lz) {
    const R = b.R, p = b.p;
    return [p[0] + R[0] * lx + R[1] * ly + R[2] * lz, p[1] + R[3] * lx + R[4] * ly + R[5] * lz, p[2] + R[6] * lx + R[7] * ly + R[8] * lz];
  }
  function toLocal(b, wx, wy, wz) {
    const R = b.R, dx = wx - b.p[0], dy = wy - b.p[1], dz = wz - b.p[2];
    return [R[0] * dx + R[3] * dy + R[6] * dz, R[1] * dx + R[4] * dy + R[7] * dz, R[2] * dx + R[5] * dy + R[8] * dz];
  }
  function quatMul(a, b) {
    return [
      a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
      a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
      a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
      a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]
    ];
  }
  // Math.sqrt rather than Math.hypot: hypot is several times slower and these run millions of times.
  const len3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
  function normalize(q) {
    const n = Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]) || 1;
    q[0] /= n; q[1] /= n; q[2] /= n; q[3] /= n;
  }
  function addRotation(q, wx, wy, wz, scale) {
    const a = q[0], b = q[1], c = q[2], d = q[3];
    q[0] += scale * (-wx * b - wy * c - wz * d);
    q[1] += scale * (a * wx + wy * d - wz * c);
    q[2] += scale * (a * wy + wz * b - wx * d);
    q[3] += scale * (a * wz + wx * c - wy * b);
    normalize(q);
  }

  function makeBody(u, entry, peg, index) {
    const total = u.parts.reduce((s, p) => s + p.m, 0);
    let c = 0, cy = 0;
    for (const p of u.parts) { c += (p.m / total) * ((p.u0 + p.u1) / 2); cy += (p.m / total) * p.off; }
    const I = [0, 0, 0];
    const parts = u.parts.map(p => {
      const len = p.u1 - p.u0, w = p.w, t = Math.max(p.t, 6), m = (u.mass * p.m) / total;
      const center = [0, p.off - cy, c - (p.u0 + p.u1) / 2];
      I[0] += m * ((t * t + len * len) / 12 + center[1] ** 2 + center[2] ** 2);
      I[1] += m * ((w * w + len * len) / 12 + center[2] ** 2);
      I[2] += m * ((w * w + t * t) / 12 + center[1] ** 2);
      return { c: center, h: [w / 2, t / 2, len / 2], r: len3(w / 2, t / 2, len / 2) };
    });
    // Points on the back face used for contact with the hanger.
    const samples = [];
    for (const p of parts) {
      const [hw, ht, hl] = p.h, n = Math.max(2, Math.ceil((2 * hl) / 28) + 1);
      const ws = hw > 12 ? [-hw, 0, hw] : [-hw, hw];
      for (let i = 0; i < n; i++) for (const w of ws) samples.push([w, p.c[1] - ht, p.c[2] + hl - (2 * hl * i) / (n - 1)]);
    }
    return {
      index, id: u.id, name: u.name, row: entry.row, socket: entry.socket,
      peg, mass: u.mass, invM: 1 / u.mass, invI: I.map(v => 1 / v), c, cy,
      hole: [0, -cy, c], holeR: u.hole / 2, parts, samples,
      length: Math.max(...u.parts.map(p => p.u1)), maxW: Math.max(...u.parts.map(p => p.w)),
      p: [0, 0, 0], q: [1, 0, 0, 0], R: new Float64Array(9), v: [0, 0, 0], om: [0, 0, 0],
      pp: [0, 0, 0], qp: [1, 0, 0, 0], Rp: new Float64Array(9), aabb: new Float64Array(6),
      hooked: true, gone: false, held: false, asleep: false, maxS: 0, touched: false, path: null
    };
  }

  function updateAABB(b) {
    const R = b.R, p = b.p, a = b.aabb;
    a[0] = a[1] = a[2] = Infinity; a[3] = a[4] = a[5] = -Infinity;
    for (const part of b.parts) {
      const c = part.c, h = part.h;
      for (let k = 0; k < 3; k++) {
        const r0 = R[3 * k], r1 = R[3 * k + 1], r2 = R[3 * k + 2];
        const mid = p[k] + r0 * c[0] + r1 * c[1] + r2 * c[2];
        const e = Math.abs(r0) * h[0] + Math.abs(r1) * h[1] + Math.abs(r2) * h[2];
        if (mid - e < a[k]) a[k] = mid - e;
        if (mid + e > a[k + 3]) a[k + 3] = mid + e;
      }
    }
  }

  const isDynamic = b => b !== null && !b.asleep && !b.gone;

  // Generalised inverse mass of body b for a push along n at offset r from the centre of mass.
  function invMassAt(b, r, n) {
    const ax = r[1] * n[2] - r[2] * n[1], ay = r[2] * n[0] - r[0] * n[2], az = r[0] * n[1] - r[1] * n[0];
    const R = b.R;
    const lx = R[0] * ax + R[3] * ay + R[6] * az, ly = R[1] * ax + R[4] * ay + R[7] * az, lz = R[2] * ax + R[5] * ay + R[8] * az;
    return b.invM + lx * lx * b.invI[0] + ly * ly * b.invI[1] + lz * lz * b.invI[2];
  }
  function applyPush(b, r, n, lambda) {
    const px = n[0] * lambda, py = n[1] * lambda, pz = n[2] * lambda;
    b.p[0] += px * b.invM; b.p[1] += py * b.invM; b.p[2] += pz * b.invM;
    const ax = r[1] * pz - r[2] * py, ay = r[2] * px - r[0] * pz, az = r[0] * py - r[1] * px;
    const R = b.R;
    const lx = (R[0] * ax + R[3] * ay + R[6] * az) * b.invI[0];
    const ly = (R[1] * ax + R[4] * ay + R[7] * az) * b.invI[1];
    const lz = (R[2] * ax + R[5] * ay + R[8] * az) * b.invI[2];
    addRotation(b.q, R[0] * lx + R[1] * ly + R[2] * lz, R[3] * lx + R[4] * ly + R[5] * lz, R[6] * lx + R[7] * ly + R[8] * lz, 0.5);
    updateR(b);
  }
  // Push A along n and B along -n by a total of `depth`, split by their inverse masses.
  function separate(A, B, point, n, depth) {
    const rA = A ? [point[0] - A.p[0], point[1] - A.p[1], point[2] - A.p[2]] : null;
    const rB = B ? [point[0] - B.p[0], point[1] - B.p[1], point[2] - B.p[2]] : null;
    const wA = isDynamic(A) ? invMassAt(A, rA, n) : 0;
    const wB = isDynamic(B) ? invMassAt(B, rB, n) : 0;
    if (wA + wB <= 0) return;
    const lambda = depth / (wA + wB);
    if (wA) applyPush(A, rA, n, lambda);
    if (wB) applyPush(B, rB, [-n[0], -n[1], -n[2]], lambda);
  }
  // Non-penetration plus Coulomb friction at one contact point.
  function contact(A, B, point, n, depth, mu) {
    // Utensil-on-utensil contacts are slightly soft, which stops resting piles from chattering.
    const gentle = B && !A.held && !B.held;
    const d = gentle ? Math.min(depth * SOFTNESS, maxCorr, 0.9) : Math.min(depth, maxCorr);
    const lA = toLocal(A, point[0], point[1], point[2]);
    const lB = B ? toLocal(B, point[0], point[1], point[2]) : null;
    separate(A, B, point, n, d);
    if (mu <= 0) return;
    // How far the two touching points have slid past each other during this step.
    const now = toWorld(A, lA[0], lA[1], lA[2]);
    const pa = A.pp, Ra = A.Rp;
    let sx = now[0] - (pa[0] + Ra[0] * lA[0] + Ra[1] * lA[1] + Ra[2] * lA[2]);
    let sy = now[1] - (pa[1] + Ra[3] * lA[0] + Ra[4] * lA[1] + Ra[5] * lA[2]);
    let sz = now[2] - (pa[2] + Ra[6] * lA[0] + Ra[7] * lA[1] + Ra[8] * lA[2]);
    if (B && !B.asleep) {
      const nb = toWorld(B, lB[0], lB[1], lB[2]), pb = B.pp, Rb = B.Rp;
      sx -= nb[0] - (pb[0] + Rb[0] * lB[0] + Rb[1] * lB[1] + Rb[2] * lB[2]);
      sy -= nb[1] - (pb[1] + Rb[3] * lB[0] + Rb[4] * lB[1] + Rb[5] * lB[2]);
      sz -= nb[2] - (pb[2] + Rb[6] * lB[0] + Rb[7] * lB[1] + Rb[8] * lB[2]);
    }
    const dot = sx * n[0] + sy * n[1] + sz * n[2];
    sx -= dot * n[0]; sy -= dot * n[1]; sz -= dot * n[2];
    const len = len3(sx, sy, sz);
    if (len < 1e-7) return;
    separate(A, B, now, [-sx / len, -sy / len, -sz / len], Math.min(len, mu * d));
  }

  // ---------------------------------------------------------------- constraints
  const lipAt = (peg, s) => peg.lip * smooth((s - peg.lipStart) / peg.lipRamp);

  function solvePeg(w, b, t) {
    const peg = b.peg, hole = toWorld(b, b.hole[0], b.hole[1], b.hole[2]);
    const rx = hole[0] - peg.A[0], ry = hole[1] - peg.A[1], rz = hole[2] - peg.A[2];
    const s = rx * peg.d[0] + ry * peg.d[1] + rz * peg.d[2];
    if (s > b.maxS) b.maxS = s;
    if (s > peg.L + 1.2) { b.hooked = false; b.offAt = t; return; }
    if (s < 0) contact(b, null, hole, peg.d, -s, w.mu);
    const lip = lipAt(peg, s), dlip = (lipAt(peg, s + 0.2) - lipAt(peg, s - 0.2)) / 0.4;
    const vx = rx - peg.d[0] * s - peg.up[0] * lip / 2;
    const vy = ry - peg.d[1] * s - peg.up[1] * lip / 2;
    const vz = rz - peg.d[2] * s - peg.up[2] * lip / 2;
    const dist = Math.hypot(vx, vy, vz);
    const slack = Math.max(0.05, b.holeR - (peg.r + lip / 2));
    const C = dist - slack;
    if (C <= 0 || dist < 1e-9) return;
    const hx = vx / dist, hy = vy / dist, hz = vz / dist;
    const dCds = (dlip / 2) * (1 - (hx * peg.up[0] + hy * peg.up[1] + hz * peg.up[2]));
    const gx = hx + peg.d[0] * dCds, gy = hy + peg.d[1] * dCds, gz = hz + peg.d[2] * dCds;
    const g = Math.hypot(gx, gy, gz);
    contact(b, null, toWorld(b, b.hole[0], b.hole[1], b.hole[2]), [-gx / g, -gy / g, -gz / g], C / g, w.mu);
  }

  function hangerPoint(w, b, lx, ly, lz) {
    const g = w.geom, R = b.R, p = b.p;
    const x = p[0] + R[0] * lx + R[1] * ly + R[2] * lz;
    const y = p[1] + R[3] * lx + R[4] * ly + R[5] * lz;
    const z = p[2] + R[6] * lx + R[7] * ly + R[8] * lz;
    if (y < g.depth && z > -2 && z < g.height && x > -1 && x < M.RACK_W + 1) {
      const pen = g.surfaceY(z) - y;
      if (pen > 0) {
        const n = g.surfaceNormal(z);
        contact(b, null, [x, y, z], [0, n[0], n[1]], pen * n[0], w.mu);
        return;
      }
    }
    if (y < 0) contact(b, null, [x, y, z], [0, 1, 0], -y, w.mu);
    // Cabinet beside the right-hand end of the space.
    const px = x - w.cabX, pz = z - w.cabZ;
    if (px > 0 && pz > 0) {
      if (px < pz) contact(b, null, [x, y, z], [-1, 0, 0], px, w.mu);
      else contact(b, null, [x, y, z], [0, 0, -1], pz, w.mu);
    }
  }
  function solveHanger(w, b) {
    const a = b.aabb;
    if (a[1] > w.geom.depth + 2 && a[3] < w.cabX - 2) return;
    for (const s of b.samples) hangerPoint(w, b, s[0], s[1], s[2]);
    // The ridge can poke between sample points, so test exactly where each part crosses it.
    for (const p of b.parts) {
      const [hw, ht, hl] = p.h, ly = p.c[1] - ht;
      const z0 = toWorld(b, p.c[0], ly, p.c[2] + hl)[2], z1 = toWorld(b, p.c[0], ly, p.c[2] - hl)[2];
      for (const zc of w.geom.convexZ) {
        if ((zc - z0) * (zc - z1) >= 0) continue;
        const lz = p.c[2] + hl - 2 * hl * ((zc - z0) / (z1 - z0));
        hangerPoint(w, b, -hw, ly, lz); hangerPoint(w, b, 0, ly, lz); hangerPoint(w, b, hw, ly, lz);
      }
    }
  }

  function solvePegBumps(w, b) {
    for (let j = 0; j < w.bodies.length; j++) {
      if (j === b.index) continue;
      const peg = w.bodies[j].peg, a = b.aabb;
      const tipY = peg.A[1] + peg.d[1] * peg.L, tipZ = peg.A[2] + peg.d[2] * peg.L;
      if (peg.A[0] < a[0] - 6 || peg.A[0] > a[3] + 6 || tipY < a[1] - 6 || peg.A[1] > a[4] + 6 ||
          tipZ + 6 < a[2] || peg.A[2] - 6 > a[5]) continue;
      for (let k = 1; k <= 4; k++) {
        const s = (peg.L * k) / 4, lip = lipAt(peg, s), rad = peg.r + lip / 2;
        const P = [peg.A[0] + peg.d[0] * s + peg.up[0] * lip / 2, peg.A[1] + peg.d[1] * s + peg.up[1] * lip / 2, peg.A[2] + peg.d[2] * s + peg.up[2] * lip / 2];
        let l = toLocal(b, P[0], P[1], P[2]);
        for (let n = 0; n < b.parts.length; n++) {
          const p = b.parts[n];
          if (Math.abs(l[0] - p.c[0]) > p.h[0] + rad || Math.abs(l[1] - p.c[1]) > p.h[1] + rad || Math.abs(l[2] - p.c[2]) > p.h[2] + rad) continue;
          const q = [l[0] - p.c[0], l[1] - p.c[1], l[2] - p.c[2]];
          const cl = [clamp(q[0], -p.h[0], p.h[0]), clamp(q[1], -p.h[1], p.h[1]), clamp(q[2], -p.h[2], p.h[2])];
          const d = [q[0] - cl[0], q[1] - cl[1], q[2] - cl[2]], dist = Math.hypot(d[0], d[1], d[2]);
          let nl, depth, at;
          if (dist > 1e-6) {
            if (dist >= rad) continue;
            nl = [-d[0] / dist, -d[1] / dist, -d[2] / dist]; depth = rad - dist; at = cl;
          } else {
            // Peg axis is inside the part: push the utensil out, away from the wall.
            nl = [0, 1, 0]; depth = q[1] + p.h[1] + rad; at = [q[0], -p.h[1], q[2]];
          }
          const R = b.R;
          const nw = [R[0] * nl[0] + R[1] * nl[1] + R[2] * nl[2], R[3] * nl[0] + R[4] * nl[1] + R[5] * nl[2], R[6] * nl[0] + R[7] * nl[1] + R[8] * nl[2]];
          contact(b, null, toWorld(b, at[0] + p.c[0], at[1] + p.c[1], at[2] + p.c[2]), nw, depth, w.mu);
          l = toLocal(b, P[0], P[1], P[2]);
        }
      }
    }
  }

  // Oriented box overlap by separating axes. Returns the push direction for A, depth and contact point.
  const BC = new Float64Array(9), BAC = new Float64Array(9);
  // While the rack settles, sideways separation is penalised: gravity makes crowded utensils slip
  // in front of one another far more readily than swing out to the side.
  let sidewaysCost = 0;
  const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  function boxBox(A, pa, B, pb) {
    const RA = A.R, RB = B.R, ca = pa.c, cb = pb.c;
    const ax0 = A.p[0] + RA[0] * ca[0] + RA[1] * ca[1] + RA[2] * ca[2];
    const ay0 = A.p[1] + RA[3] * ca[0] + RA[4] * ca[1] + RA[5] * ca[2];
    const az0 = A.p[2] + RA[6] * ca[0] + RA[7] * ca[1] + RA[8] * ca[2];
    const bx0 = B.p[0] + RB[0] * cb[0] + RB[1] * cb[1] + RB[2] * cb[2];
    const by0 = B.p[1] + RB[3] * cb[0] + RB[4] * cb[1] + RB[5] * cb[2];
    const bz0 = B.p[2] + RB[6] * cb[0] + RB[7] * cb[1] + RB[8] * cb[2];
    const dx = bx0 - ax0, dy = by0 - ay0, dz = bz0 - az0;
    const reach = pa.r + pb.r;
    if (dx * dx + dy * dy + dz * dz > reach * reach) return null;
    const hA = pa.h, hB = pb.h;
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        const c = RA[i] * RB[j] + RA[3 + i] * RB[3 + j] + RA[6 + i] * RB[6 + j];
        BC[3 * i + j] = c; BAC[3 * i + j] = Math.abs(c) + 1e-9;
      }
    }
    // kind 0..2: face of A, 3..5: face of B, 6..14: edge pair.
    let bestScore = Infinity, best = 0, kind = -1, ex = 0, ey = 0, ez = 0;
    for (let i = 0; i < 3; i++) {
      const t = dx * RA[i] + dy * RA[3 + i] + dz * RA[6 + i];
      const pen = hA[i] + hB[0] * BAC[3 * i] + hB[1] * BAC[3 * i + 1] + hB[2] * BAC[3 * i + 2] - Math.abs(t);
      if (pen <= 0) return null;
      const score = pen * (1 + sidewaysCost * Math.abs(RA[i]));
      if (score < bestScore) { bestScore = score; best = pen; kind = i; }
    }
    for (let j = 0; j < 3; j++) {
      const t = dx * RB[j] + dy * RB[3 + j] + dz * RB[6 + j];
      const pen = hB[j] + hA[0] * BAC[j] + hA[1] * BAC[3 + j] + hA[2] * BAC[6 + j] - Math.abs(t);
      if (pen <= 0) return null;
      const score = pen * (1 + sidewaysCost * Math.abs(RB[j]));
      if (score < bestScore) { bestScore = score; best = pen; kind = 3 + j; }
    }
    for (let i = 0; i < 3; i++) {
      const i1 = (i + 1) % 3, i2 = (i + 2) % 3;
      const t1 = dx * RA[i1] + dy * RA[3 + i1] + dz * RA[6 + i1], t2 = dx * RA[i2] + dy * RA[3 + i2] + dz * RA[6 + i2];
      for (let j = 0; j < 3; j++) {
        const j1 = (j + 1) % 3, j2 = (j + 2) % 3;
        const c = BC[3 * i + j], len = Math.sqrt(Math.max(0, 1 - c * c));
        if (len < 1e-3) continue;
        const ra = hA[i1] * BAC[3 * i2 + j] + hA[i2] * BAC[3 * i1 + j], rb = hB[j1] * BAC[3 * i + j2] + hB[j2] * BAC[3 * i + j1];
        const pen = (ra + rb - Math.abs(t2 * BC[3 * i1 + j] - t1 * BC[3 * i2 + j])) / len;
        if (pen <= 0) return null;
        const nx = (RA[3 + i] * RB[6 + j] - RA[6 + i] * RB[3 + j]) / len;
        const score = pen * (1 + sidewaysCost * Math.abs(nx));
        if (score < bestScore * 0.95 - 0.3) {
          bestScore = score; best = pen; kind = 6 + 3 * i + j;
          ex = nx; ey = (RA[6 + i] * RB[j] - RA[i] * RB[6 + j]) / len; ez = (RA[i] * RB[3 + j] - RA[3 + i] * RB[j]) / len;
        }
      }
    }
    // Only a real overlap gets this far.
    const a = [[RA[0], RA[3], RA[6]], [RA[1], RA[4], RA[7]], [RA[2], RA[5], RA[8]]];
    const b = [[RB[0], RB[3], RB[6]], [RB[1], RB[4], RB[7]], [RB[2], RB[5], RB[8]]];
    const cA = [ax0, ay0, az0], cB = [bx0, by0, bz0], d = [dx, dy, dz];
    const axis = kind < 3 ? a[kind] : kind < 6 ? b[kind - 3] : [ex, ey, ez];
    const sign = dot(d, axis) > 0 ? -1 : 1;
    const n = [axis[0] * sign, axis[1] * sign, axis[2] * sign];
    let point;
    if (kind < 6) {
      let sx = 0, sy = 0, sz = 0, count = 0;
      const gather = (c1, ax1, h1, c2, ax2, h2) => {
        for (let m = 0; m < 8; m++) {
          const s0 = m & 1 ? h1[0] : -h1[0], s1 = m & 2 ? h1[1] : -h1[1], s2 = m & 4 ? h1[2] : -h1[2];
          const vx = c1[0] + ax1[0][0] * s0 + ax1[1][0] * s1 + ax1[2][0] * s2;
          const vy = c1[1] + ax1[0][1] * s0 + ax1[1][1] * s1 + ax1[2][1] * s2;
          const vz = c1[2] + ax1[0][2] * s0 + ax1[1][2] * s1 + ax1[2][2] * s2;
          let inside = true;
          for (let k = 0; k < 3 && inside; k++) {
            if (Math.abs((vx - c2[0]) * ax2[k][0] + (vy - c2[1]) * ax2[k][1] + (vz - c2[2]) * ax2[k][2]) > h2[k] + 0.05) inside = false;
          }
          if (inside) { sx += vx; sy += vy; sz += vz; count++; }
        }
      };
      gather(cA, a, hA, cB, b, hB);
      gather(cB, b, hB, cA, a, hA);
      if (count) point = [sx / count, sy / count, sz / count];
      else {
        // Crossing faces with no corner inside: use the midpoint of each centre clamped into the other box.
        const into = (p, c, ax2, h2) => {
          const r = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], out = [c[0], c[1], c[2]];
          for (let k = 0; k < 3; k++) { const s = clamp(dot(r, ax2[k]), -h2[k], h2[k]); for (let m = 0; m < 3; m++) out[m] += ax2[k][m] * s; }
          return out;
        };
        const p1 = into(cB, cA, a, hA), p2 = into(p1, cB, b, hB);
        point = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2, (p1[2] + p2[2]) / 2];
      }
    } else {
      const i = Math.floor((kind - 6) / 3), j = (kind - 6) % 3;
      const edge = (c, ax2, h2, skip, dir) => {
        const out = [c[0], c[1], c[2]];
        for (let k = 0; k < 3; k++) {
          if (k === skip) continue;
          const s = dot(ax2[k], dir) > 0 ? h2[k] : -h2[k];
          for (let m = 0; m < 3; m++) out[m] += ax2[k][m] * s;
        }
        return out;
      };
      const p1 = edge(cA, a, hA, i, [-n[0], -n[1], -n[2]]), p2 = edge(cB, b, hB, j, n);
      const w0 = [p1[0] - p2[0], p1[1] - p2[1], p1[2] - p2[2]];
      const k = BC[3 * i + j], e1 = dot(a[i], w0), e2 = dot(b[j], w0), den = Math.max(1e-6, 1 - k * k);
      const s = clamp((k * e2 - e1) / den, -hA[i], hA[i]), u = clamp((e2 - k * e1) / den, -hB[j], hB[j]);
      point = [0, 1, 2].map(m => (p1[m] + a[i][m] * s + p2[m] + b[j][m] * u) / 2);
    }
    return { n, depth: best, point };
  }

  function overlapAABB(a, b) {
    return a[0] < b[3] && b[0] < a[3] && a[1] < b[4] && b[1] < a[4] && a[2] < b[5] && b[2] < a[5];
  }

  function solvePairs(w) {
    const bs = w.bodies;
    for (let i = 0; i < bs.length; i++) {
      const A = bs[i];
      if (A.gone) continue;
      for (let j = i + 1; j < bs.length; j++) {
        const B = bs[j];
        if (B.gone || (!isDynamic(A) && !isDynamic(B))) continue;
        if (!overlapAABB(A.aabb, B.aabb)) continue;
        for (const pa of A.parts) {
          for (const pb of B.parts) {
            const hit = boxBox(A, pa, B, pb);
            if (!hit) continue;
            if (A.held) B.touched = true;
            if (B.held) A.touched = true;
            if (A.asleep) A.asleep = false;
            if (B.asleep) B.asleep = false;
            // Friction between utensils is lower than against the printed parts.
            contact(A, B, hit.point, hit.n, hit.depth, w.mu * 0.8);
          }
        }
      }
    }
  }

  // The hole can only twist so far on its peg, and tends to face along the peg.
  function solveTwist(b) {
    const psi = Math.atan2(b.R[1], b.R[4]);
    let phi = psi * Math.min(1, H * 3);
    if (Math.abs(psi) > 0.9) phi = (psi - Math.sign(psi) * 0.9) * 0.2;
    const half = phi / 2;
    b.q = quatMul([Math.cos(half), 0, 0, Math.sin(half)], b.q);
    normalize(b.q);
    updateR(b);
  }

  // The hand: pulls the grabbed point to where it should be and loosely holds the angle.
  function solveHand(b, t) {
    const target = b.path(t), k = b.grip.hold;
    const sign = b.q[0] * target.q[0] + b.q[1] * target.q[1] + b.q[2] * target.q[2] + b.q[3] * target.q[3] < 0 ? -1 : 1;
    for (let i = 0; i < 4; i++) b.q[i] = b.q[i] * (1 - k) + sign * target.q[i] * k;
    normalize(b.q);
    updateR(b);
    const g = toWorld(b, b.grabL[0], b.grabL[1], b.grabL[2]);
    const dx = target.grab[0] - g[0], dy = target.grab[1] - g[1], dz = target.grab[2] - g[2];
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 1e-6) return;
    separate(b, null, g, [dx / dist, dy / dist, dz / dist], Math.min(dist, 4) * 0.5);
  }

  function step(w, t, damping) {
    for (const b of w.bodies) {
      if (b.gone || b.asleep) continue;
      b.pp[0] = b.p[0]; b.pp[1] = b.p[1]; b.pp[2] = b.p[2];
      b.qp[0] = b.q[0]; b.qp[1] = b.q[1]; b.qp[2] = b.q[2]; b.qp[3] = b.q[3]; b.Rp.set(b.R);
      const damp = b.held ? 12 : damping;
      const lin = 1 - damp * H, ang = 1 - damp * 1.3 * H;
      b.v[2] -= G * H;
      for (let k = 0; k < 3; k++) { b.v[k] *= lin; b.om[k] *= ang; b.p[k] += b.v[k] * H; }
      addRotation(b.q, b.om[0], b.om[1], b.om[2], 0.5 * H);
      updateR(b);
      updateAABB(b);
    }
    solvePairs(w);
    for (const b of w.bodies) {
      if (!isDynamic(b)) continue;
      if (b.held) solveHand(b, t);
      solveHanger(w, b);
      solvePegBumps(w, b);
      if (b.hooked) { solvePeg(w, b, t); if (b.hooked) solveTwist(b); }
    }
    for (const b of w.bodies) {
      if (!isDynamic(b)) continue;
      for (let k = 0; k < 3; k++) b.v[k] = (b.p[k] - b.pp[k]) / H;
      // Angular velocity from q * conj(previous q).
      const [qw, qx, qy, qz] = b.q, [pw, px, py, pz] = b.qp;
      const s = ((qw * pw + qx * px + qy * py + qz * pz < 0 ? -1 : 1) * 2) / H;
      b.om[0] = (-qw * px + qx * pw - qy * pz + qz * py) * s;
      b.om[1] = (-qw * py + qy * pw - qz * px + qx * pz) * s;
      b.om[2] = (-qw * pz + qz * pw - qx * py + qy * px) * s;
      const speed = len3(b.v[0], b.v[1], b.v[2]);
      if (speed > 1600) for (let k = 0; k < 3; k++) b.v[k] *= 1600 / speed;
      const spin = len3(b.om[0], b.om[1], b.om[2]);
      if (spin > 20) for (let k = 0; k < 3; k++) b.om[k] *= 20 / spin;
      // Utensils clinking against each other lose their small motions quickly.
      if (!b.held && speed < 30 && spin < 0.25) for (let k = 0; k < 3; k++) { b.v[k] *= 0.9; b.om[k] *= 0.9; }
      if (b.p[2] < -1200) b.gone = true;
    }
  }

  // ---------------------------------------------------------------- world
  function setPose(b, holeAt, q) {
    b.q = q.slice(); b.p = [0, 0, 0]; updateR(b);
    const o = toWorld(b, b.hole[0], b.hole[1], b.hole[2]);
    b.p = [holeAt[0] - o[0], holeAt[1] - o[1], holeAt[2] - o[2]];
    b.pp = b.p.slice(); b.qp = b.q.slice(); b.Rp.set(b.R); b.v = [0, 0, 0]; b.om = [0, 0, 0];
    updateAABB(b);
  }

  function hitsHanger(w, b) {
    const g = w.geom;
    for (const s of b.samples) {
      const p = toWorld(b, s[0], s[1], s[2]);
      if (p[2] > 0 && p[2] < g.height && p[0] > 0 && p[0] < M.RACK_W && g.surfaceY(p[2]) - p[1] > 0.8) return true;
      if (p[1] < -0.5) return true;
    }
    for (const p of b.parts) {
      const [hw, ht, hl] = p.h, ly = p.c[1] - ht;
      const z0 = toWorld(b, p.c[0], ly, p.c[2] + hl)[2], z1 = toWorld(b, p.c[0], ly, p.c[2] - hl)[2];
      for (const zc of g.convexZ) {
        if ((zc - z0) * (zc - z1) >= 0) continue;
        const lz = p.c[2] + hl - 2 * hl * ((zc - z0) / (z1 - z0));
        for (const x of [-hw, 0, hw]) {
          const q = toWorld(b, x, ly, lz);
          if (q[0] > 0 && q[0] < M.RACK_W && g.surfaceY(q[2]) - q[1] > 0.8) return true;
        }
      }
    }
    return false;
  }
  function hitsBodies(b, placed) {
    for (const o of placed) {
      if (!overlapAABB(b.aabb, o.aabb)) continue;
      for (const pa of b.parts) for (const pb of o.parts) { const hit = boxBox(b, pa, o, pb); if (hit && hit.depth > 1) return true; }
    }
    return false;
  }

  function createWorld(config) {
    const p = config.params, geom = M.railGeometry(p);
    const lib = new Map(config.utensils.map(u => [u.id, u]));
    const bodies = config.layout.map((e, i) => makeBody(lib.get(e.id), e, M.pegSpec(p, geom, e.row, M.socketX(e.socket)), i));
    return {
      geom, bodies, mu: p.friction, mount: p.mount,
      cabX: M.RACK_W + M.SITE.sideGap, cabZ: M.SITE.cabinetAboveSwitch - p.mount
    };
  }

  // Hang the utensils one at a time (bottom row first). Each goes as close to the peg root and as
  // close to its natural angle as it can while clearing the hanger and the utensils already there.
  function hang(w) {
    const order = w.bodies.slice().sort((a, b) => (a.row === b.row ? a.socket - b.socket : a.row === 'bot' ? -1 : 1));
    const placed = [];
    for (const b of order) {
      const peg = b.peg, slack = Math.max(0.05, b.holeR - peg.r);
      const start = -Math.atan2(b.cy, b.c);
      // Candidate poses, least disturbed first.
      const poses = [];
      for (let s = 4; s <= peg.lipStart - 3; s += 1.5) for (let deg = 0; deg <= 45; deg += 1) poses.push([deg + (s - 4) * 4, deg, s]);
      poses.sort((a, c) => a[0] - c[0]);
      const place = ([, deg, s]) => {
        const hole = [0, 1, 2].map(k => peg.A[k] + peg.d[k] * s - peg.up[k] * slack), angle = start + deg * DEG;
        setPose(b, hole, [Math.cos(angle / 2), Math.sin(angle / 2), 0, 0]);
        b.startAngle = angle;
      };
      let found = false;
      // Prefer clearing both; if the rack is too crowded, settle for clearing the hanger.
      for (const avoidBodies of [true, false]) {
        for (const pose of poses) {
          place(pose);
          if (!hitsHanger(w, b) && !(avoidBodies && hitsBodies(b, placed))) { found = true; break; }
        }
        b.crowded = !avoidBodies;
        if (found) break;
      }
      placed.push(b);
    }
  }

  const speedOf = b => len3(b.v[0], b.v[1], b.v[2]);

  function settle(w) {
    hang(w);
    let i = 0;
    maxCorr = SETTLE_CORR; sidewaysCost = SIDEWAYS_COST;
    for (; i < SETTLE_TIME / H; i++) step(w, i * H, 18);
    // Then let go properly until, over half a second, nothing has moved more than 1.5 mm.
    maxCorr = 0.9;
    let mark = null;
    for (let n = 0; n < SETTLE_LIMIT / H; n++, i++) {
      step(w, i * H, 2);
      if (n % 300 !== 0) continue;
      const still = mark && w.bodies.every((b, k) => !b.hooked || len3(b.p[0] - mark[k][0], b.p[1] - mark[k][1], b.p[2] - mark[k][2]) < 1.5);
      if (still) break;
      mark = w.bodies.map(b => b.p.slice());
    }
    maxCorr = MAX_CORR; sidewaysCost = 0;
    w.settleTime = i * H;
    for (const b of w.bodies) {
      b.restS = pegS(b); b.maxS = b.restS; b.restHooked = b.hooked; b.touched = false; b.restP = b.p.slice();
      b.v = [0, 0, 0]; b.om = [0, 0, 0];
      if (b.hooked) b.asleep = true; else b.gone = true;
    }
    // Which utensils lean on each other: if one is moved, its partners must be free to respond.
    for (const b of w.bodies) b.partners = [];
    for (let a = 0; a < w.bodies.length; a++) {
      for (let c = a + 1; c < w.bodies.length; c++) {
        const A = w.bodies[a], B = w.bodies[c];
        if (A.gone || B.gone) continue;
        const near = A.parts.some(pa => B.parts.some(pb => boxBox(A, { c: pa.c, h: pa.h.map(v => v + 1), r: pa.r + 2 }, B, { c: pb.c, h: pb.h.map(v => v + 1), r: pb.r + 2 })));
        if (near) { A.partners.push(c); B.partners.push(a); }
      }
    }
    return w;
  }

  function pegS(b) {
    const h = toWorld(b, b.hole[0], b.hole[1], b.hole[2]), peg = b.peg;
    return (h[0] - peg.A[0]) * peg.d[0] + (h[1] - peg.A[1]) * peg.d[1] + (h[2] - peg.A[2]) * peg.d[2];
  }
  // The loop has reached the knob: one more nudge could take it off.
  const nearKnob = (b, s) => s > b.peg.lipStart - 1.5;

  function cloneWorld(w) {
    const bodies = w.bodies.map(b => ({
      ...b, p: b.p.slice(), q: b.q.slice(), R: b.R.slice(), v: b.v.slice(), om: b.om.slice(),
      pp: b.pp.slice(), qp: b.qp.slice(), Rp: b.Rp.slice(), aabb: b.aabb.slice()
    }));
    return { ...w, bodies };
  }

  function restReport(w) {
    const switchTop = -w.mount;
    return w.bodies.map(b => {
      const hole = toWorld(b, b.hole[0], b.hole[1], b.hole[2]);
      const lean = Math.atan2(b.p[1] - hole[1], hole[2] - b.p[2]) / DEG;
      const a = b.aabb, S = M.SITE;
      return {
        id: b.id, row: b.row, off: !b.restHooked, riding: b.restHooked && nearKnob(b, b.restS),
        seat: b.restS / b.peg.L, lean, stickOut: a[4], minX: a[0], maxX: a[3], bottom: a[2],
        coversSwitch: a[0] < S.switchX1 && a[3] > S.switchX0 && a[2] < switchTop && a[5] > switchTop - S.switchH
      };
    });
  }

  // ---------------------------------------------------------------- taking a utensil off
  function makePath(b, approach, route) {
    const peg = b.peg, q0 = b.q.slice();
    const h0 = toWorld(b, b.hole[0], b.hole[1], b.hole[2]);
    const rel = [h0[0] - peg.A[0], h0[1] - peg.A[1], h0[2] - peg.A[2]];
    const s0 = rel[0] * peg.d[0] + rel[1] * peg.d[1] + rel[2] * peg.d[2];
    const perp0 = [0, 1, 2].map(k => rel[k] - peg.d[k] * s0);
    const quick = approach.speed === 'quick';
    const T = quick ? 0.65 : 1.6;
    const tilt = (quick ? { top: 12, mid: 30, bot: 60 } : { top: 4, mid: 15, bot: 35 })[approach.grab] * DEG;
    const lift = peg.lip / 2 + (quick ? 10 : 2);      // how far above the peg axis the hand lifts the hole
    const sEnd = peg.L + 8;
    const swing = approach.grab === 'bot' ? 0.25 : 0;  // swing the bottom out first
    const unhooked = quick ? 0.45 : 0.55;
    const drift = quick ? route.drift * 8 : 0;
    const end = [0, 1, 2].map(k => peg.A[k] + peg.d[k] * sEnd + peg.up[k] * lift);
    end[0] += drift;
    const grip = GRIP[approach.grab];
    const u = grip.at * b.length;
    const grabL = [0, 0, b.c - u];
    const arm = [grabL[0] - b.hole[0], grabL[1] - b.hole[1], grabL[2] - b.hole[2]];
    const probe = { q: q0, p: [0, 0, 0], R: new Float64Array(9) };
    const pose = t => {
      const f = clamp(t / T, 0, 1);
      const beta = tilt * smooth(f / (swing || unhooked));
      let hole, v = 0;
      if (f <= swing) hole = h0;
      else if (f <= unhooked) {
        const a = smooth((f - swing) / (unhooked - swing)), s = s0 + (sEnd - s0) * a, m = smooth(a * 1.6);
        hole = [0, 1, 2].map(k => peg.A[k] + peg.d[k] * s + perp0[k] * (1 - m) + peg.up[k] * lift * m);
        hole[0] += drift * a;
      } else {
        v = smooth((f - unhooked) / (1 - unhooked));
        hole = [end[0] + route.exit[0] * v, end[1] + route.exit[1] * v, end[2] + route.exit[2] * v];
      }
      let q = quatMul([Math.cos(beta / 2), Math.sin(beta / 2), 0, 0], q0);
      if (quick && v > 0) { const r = route.drift * 15 * DEG * v; q = quatMul([Math.cos(r / 2), 0, Math.sin(r / 2), 0], q); }
      normalize(q);
      probe.q = q; updateR(probe);
      const o = toWorld(probe, arm[0], arm[1], arm[2]);
      return { grab: [hole[0] + o[0], hole[1] + o[1], hole[2] + o[2]], q };
    };
    return { pose, T, grip, grabL };
  }

  function snapshot(w) {
    return w.bodies.map(b => [b.p[0], b.p[1], b.p[2], b.q[0], b.q[1], b.q[2], b.q[3], b.hooked ? 1 : 0, b.gone ? 1 : 0, b.touched ? 1 : 0, b.held ? 1 : 0]);
  }

  // Take one utensil off a settled rack along one route and report what happens to the others.
  function simulatePull(settled, index, approach, route, record) {
    const w = cloneWorld(settled), held = w.bodies[index];
    const result = { id: held.id, knocked: [], near: [], bumped: [], impossible: false, frames: null, duration: 0, route };
    if (!held.restHooked) { result.impossible = true; return result; }
    if (held.holeR < held.peg.r + held.peg.lip / 2) result.impossible = true;
    const wake = j => { const b = w.bodies[j]; if (!b.gone && b.asleep) b.asleep = false; };
    for (const b of w.bodies) { b.maxS = b.restS; b.touched = false; }
    wake(index);
    held.partners.forEach(wake);
    const path = makePath(held, approach, ROUTES[approach.speed][route]);
    held.held = true; held.hooked = false; held.path = path.pose; held.grip = path.grip; held.grabL = path.grabL;
    const share = held.mass / (held.mass + HAND_MASS);
    held.invM *= share; held.invI = held.invI.map(v => v * share);
    const frames = record ? [snapshot(w)] : null;
    const total = Math.round((path.T + AFTER_TIME) / H), release = Math.round(path.T / H);
    let i = 0;
    for (; i < total; i++) {
      if (i === release) held.gone = true;
      step(w, i * H, 1.0);
      if (i % 20 === 19) {
        for (const b of w.bodies) {
          if (b === held || b.asleep || b.gone) continue;
          if (Math.hypot(b.p[0] - b.restP[0], b.p[1] - b.restP[1], b.p[2] - b.restP[2]) > 3) b.partners.forEach(wake);
        }
      }
      if (record && (i + 1) % FRAME_STEPS === 0) frames.push(snapshot(w));
      // Stop early once everything has come to rest.
      if (!record && i > release + 150 && i % 30 === 0) {
        let busy = false;
        for (const b of w.bodies) if (b !== held && !b.gone && !b.asleep && Math.hypot(b.v[0], b.v[1], b.v[2]) > 25) { busy = true; break; }
        if (!busy) break;
      }
    }
    for (const b of w.bodies) {
      if (b === held) continue;
      if (b.restHooked && !b.hooked) result.knocked.push(b.id);
      else if (b.restHooked && nearKnob(b, b.maxS) && !nearKnob(b, b.restS)) result.near.push(b.id);
      if (b.touched) result.bumped.push(b.id);
    }
    result.frames = frames;
    result.duration = i * H;
    return result;
  }

  const badness = r => r.knocked.length * 100 + r.near.length * 10 + r.bumped.length;

  // One matrix entry. Careful: the best route. Quick: the one drift direction asked for.
  function evaluatePull(settled, index, approach, variant) {
    if (approach.speed === 'quick') return simulatePull(settled, index, approach, variant, false);
    let best = null;
    for (let route = 0; route < ROUTES.careful.length; route++) {
      const r = simulatePull(settled, index, approach, route, false);
      if (!best || badness(r) < badness(best)) best = r;
      if (!r.knocked.length) { if (!r.near.length) break; }
    }
    return best;
  }

  // ---------------------------------------------------------------- task runner (worker or main thread)
  const cache = new Map();
  function settledWorld(config) {
    const key = JSON.stringify(config);
    let w = cache.get(key);
    if (!w) {
      w = createWorld(config);
      settle(w);
      cache.set(key, w);
      if (cache.size > 4) cache.delete(cache.keys().next().value);
    }
    return w;
  }
  function runTask(config, task) {
    if (task.type === 'evaluate') return evaluate(config, task.limit === undefined || task.limit === null ? Infinity : task.limit);
    const w = settledWorld(config);
    if (task.type === 'rest') return { report: restReport(w), pose: snapshot(w) };
    const approach = APPROACHES.find(a => a.id === task.approach);
    if (task.type === 'replay') {
      const r = simulatePull(w, task.item, approach, task.route, true);
      return { frames: r.frames, knocked: r.knocked, near: r.near, bumped: r.bumped, route: ROUTES[approach.speed][task.route].name };
    }
    const r = evaluatePull(w, task.item, approach, task.variant);
    return { id: r.id, knocked: r.knocked, near: r.near, bumped: r.bumped, impossible: r.impossible, route: r.route };
  }

  // Every pull for a rack, as a flat task list.
  function pullTasks(count) {
    const tasks = [];
    for (let item = 0; item < count; item++) {
      for (const a of APPROACHES) {
        const variants = a.speed === 'quick' ? ROUTES.quick.length : 1;
        for (let variant = 0; variant < variants; variant++) tasks.push({ type: 'pull', item, approach: a.id, variant });
      }
    }
    return tasks;
  }

  // Merge the two drift directions of each quick pull into one cell.
  function summarize(rest, tasks, results) {
    const cells = {};
    results.forEach((r, i) => {
      const t = tasks[i], key = t.item + '|' + t.approach;
      const c = cells[key] || (cells[key] = { item: t.item, approach: t.approach, knocked: [], near: [], bumped: [], impossible: false, route: r.route, worst: -1 });
      for (const k of ['knocked', 'near', 'bumped']) for (const id of r[k]) if (!c[k].includes(id)) c[k].push(id);
      c.impossible = c.impossible || r.impossible;
      if (badness(r) > c.worst) { c.worst = badness(r); c.route = r.route; }
    });
    const list = Object.values(cells);
    const bad = c => c.knocked.length > 0 || c.impossible;
    const failed = list.filter(bad).length;
    const careful = list.filter(c => c.approach.endsWith('careful'));
    const quick = list.filter(c => c.approach.endsWith('quick'));
    const near = list.filter(c => !bad(c) && c.near.length).length;
    const knocks = list.reduce((s, c) => s + c.knocked.length, 0);
    const riding = rest.filter(r => r.riding).length, offAtRest = rest.filter(r => r.off).length;
    const onSwitch = rest.filter(r => r.coversSwitch).length;
    return {
      cells, total: list.length, clean: list.length - failed, failed, near, knocks, riding, offAtRest, onSwitch,
      careful: { total: careful.length, clean: careful.filter(c => !bad(c)).length },
      quick: { total: quick.length, clean: quick.filter(c => !bad(c)).length },
      stickOut: Math.max(...rest.map(r => r.stickOut)),
      overhang: Math.max(0, -M.SITE.sideGap - Math.min(...rest.map(r => r.minX))),
      // Lower is better. Knock-offs dominate; the rest breaks ties.
      cost: offAtRest * 2000 + failed * 100 + knocks * 15 + riding * 40 + near * 8 + onSwitch * 20
    };
  }

  // ---------------------------------------------------------------- layout search
  const MIN_GAP = 2;            // sockets between neighbouring pegs in a row
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // Can utensil entry `i` sit where it is? It must clear the cabinet and other pegs.
  function fits(layout, i, lib) {
    const e = layout[i], half = Math.max(...lib.get(e.id).parts.map(p => p.w)) / 2, x = M.socketX(e.socket);
    if (e.socket < 0 || e.socket >= M.NUM_SOCKETS) return false;
    if (x + half > M.RACK_W + M.SITE.sideGap || x - half < -M.SITE.sideGap - 25) return false;
    return layout.every((o, j) => j === i || o.row !== e.row || Math.abs(o.socket - e.socket) >= MIN_GAP);
  }
  // One random change to the layout, aimed more often at utensils involved in knock-offs.
  function mutate(config, trouble, random) {
    const lib = new Map(config.utensils.map(u => [u.id, u]));
    const n = config.layout.length;
    const weights = config.layout.map(e => 1 + (trouble[e.id] || 0));
    const total = weights.reduce((s, v) => s + v, 0);
    const pick = () => { let r = random() * total; for (let i = 0; i < n; i++) { r -= weights[i]; if (r <= 0) return i; } return n - 1; };
    for (let attempt = 0; attempt < 400; attempt++) {
      const layout = config.layout.map(e => ({ ...e }));
      const i = pick(), kind = random();
      let changed = [i];
      if (kind < 0.45) {
        const j = Math.floor(random() * n);
        if (i === j) continue;
        const a = layout[i], b = layout[j];
        [a.row, b.row, a.socket, b.socket] = [b.row, a.row, b.socket, a.socket];
        changed = [i, j];
      } else if (kind < 0.78) {
        layout[i].socket += (random() < 0.5 ? -1 : 1) * (1 + Math.floor(random() * 3));
      } else {
        layout[i].row = layout[i].row === 'top' ? 'bot' : 'top';
        layout[i].socket = Math.floor(random() * M.NUM_SOCKETS);
      }
      if (changed.every(k => fits(layout, k, lib))) return layout;
    }
    return config.layout;
  }
  // How often each utensil was removed badly or got knocked off.
  function troubleOf(config, summary) {
    const t = {};
    for (const c of Object.values(summary.cells)) {
      if (!c.knocked.length) continue;
      const culprit = config.layout[c.item].id;
      t[culprit] = (t[culprit] || 0) + 0.5;
      for (const id of c.knocked) t[id] = (t[id] || 0) + 0.5;
    }
    return t;
  }
  // Score a whole rack. Gives up early once it cannot beat `limit`.
  function evaluate(config, limit = Infinity) {
    const w = settledWorld(config), rest = restReport(w), tasks = pullTasks(config.layout.length);
    const done = [], results = [];
    let bound = rest.filter(r => r.off).length * 2000 + rest.filter(r => r.riding).length * 40 + rest.filter(r => r.coversSwitch).length * 20;
    const failed = new Set();
    for (const task of tasks) {
      if (bound > limit) return null;
      const r = runTask(config, task);
      done.push(task); results.push(r);
      if (r.knocked.length || r.impossible) {
        const key = task.item + '|' + task.approach;
        if (!failed.has(key)) { failed.add(key); bound += 100; }
      }
    }
    const summary = summarize(rest, done, results);
    return { summary, rest };
  }

  const api = {
    rng, fits, mutate, troubleOf, evaluate,
    APPROACHES, ROUTES, H, FRAME_STEPS, createWorld, settle, settledWorld, restReport, simulatePull, evaluatePull, snapshot,
    runTask, pullTasks, summarize, cloneWorld, step, pegS, toWorld
  };
  root.HangerSim = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
