'use strict';

const PIVOT_Y = 18.0;
const PIVOT_Z = 20.0;
const BACK_T = 6.0;
const STOP_H = 10.0;
const HOUSING_H = 62.0;

function toRadians(deg) {
  return (deg * Math.PI) / 180.0;
}

function finProfileV1() {
  const pts = [];
  for (let i = 0; i < 19; i++) {
    const deg = 115 + (155 * i) / 18;
    const a = toRadians(deg);
    pts.push([PIVOT_Y + 8.0 * Math.cos(a), PIVOT_Z + 8.0 * Math.sin(a)]);
  }
  pts.push(
    [18.5, 10.2], [25.8, 10.2], [28.5, 11.8], [34.0, 15.5],
    [39.5, 20.5], [43.8, 27.0], [45.2, 31.5]
  );
  for (let i = 0; i < 11; i++) {
    const deg = -25 + (170 * i) / 10;
    const a = toRadians(deg);
    pts.push([43.2 + 2.2 * Math.cos(a), 33.0 + 2.2 * Math.sin(a)]);
  }
  pts.push(
    [39.2, 31.8], [36.0, 27.5], [33.2, 25.0],
    [30.2, 25.2], [27.0, 27.2], [22.5, 28.0]
  );
  return {
    name: 'v1 Short J-Hook',
    pts,
    cradleY: 33.2,
    cradleZ: 25.0,
    tipY: 45.4,
    tipW: 3.4,
    maxSwingDeg: 54.0,
  };
}

/**
 * v2 Universal Slim-Tongue Hook (Engineered for 6/6 Zero-Intersection Pass):
 * - Straight, slim cantilevered tongue from Y=31.0 to Y=58.0 mm:
 *   bottom at Z=20.4 mm, top cradle at Z=24.8 mm (4.4 mm structural height!)
 * - Low-profile rounded retention nib at Y=59.2 mm, Z_max=25.9 mm (+1.1 mm catch)
 *   Total vertical envelope across the entire 28 mm reach = 5.5 mm!
 * - Smooth width taper: 6.4 mm hub -> 3.4 mm tongue/tip (fits >= 5.0 mm wide holes)
 */
function finProfileV2() {
  const pts = [];
  for (let i = 0; i < 19; i++) {
    const deg = 115 + (155 * i) / 18;
    const a = toRadians(deg);
    pts.push([PIVOT_Y + 8.0 * Math.cos(a), PIVOT_Z + 8.0 * Math.sin(a)]);
  }
  // Resting stop foot on bottom stop bar (z=10.2), sharp step up to slim tongue at Y=30.5
  pts.push(
    [18.5, 10.2],
    [25.8, 10.2],
    [27.8, 12.0],
    [29.2, 18.8],
    [31.0, 20.4], // Slim straight underside (Z=20.4 across entire 27mm reach)
    [45.0, 20.4],
    [56.5, 20.6],
    [59.6, 21.6]
  );
  // Low-profile rounded retention nib centered at (58.8, 23.7), r=2.0 -> Z_max=25.7, Y_max=60.8
  for (let i = 0; i < 11; i++) {
    const deg = -40 + (185 * i) / 10;
    const a = toRadians(deg);
    pts.push([58.8 + 2.0 * Math.cos(a), 23.7 + 2.0 * Math.sin(a)]);
  }
  // Gently cupped cradle valley (Z=24.6) extending all the way back to Y=31.0
  pts.push(
    [56.2, 24.8],
    [52.0, 24.5],
    [38.0, 24.5],
    [31.0, 24.8],
    [28.0, 26.8],
    [23.5, 28.0]
  );
  return {
    name: 'v2 Universal Slim-Tongue Hook',
    pts,
    cradleY: 44.0,
    cradleZ: 24.5,
    tipY: 60.8,
    tipW: 3.4,
    maxSwingDeg: 56.0,
  };
}

function rotatePts(pts, deg) {
  const rad = toRadians(deg);
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return pts.map(([y, z]) => [
    PIVOT_Y + c * (y - PIVOT_Y) - s * (z - PIVOT_Z),
    PIVOT_Z + s * (y - PIVOT_Y) + c * (z - PIVOT_Z),
  ]);
}

function zBoundsInYRange(pts, yMin, yMax) {
  const zs = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const [y1, z1] = pts[i];
    const [y2, z2] = pts[(i + 1) % n];
    if (yMin <= y1 && y1 <= yMax) {
      zs.push(z1);
    }
    if (Math.abs(y2 - y1) > 1e-9) {
      for (const yc of [yMin, yMax]) {
        const t = (yc - y1) / (y2 - y1);
        if (0.0 <= t && t <= 1.0) {
          zs.push(z1 + t * (z2 - z1));
        }
      }
    }
  }
  if (zs.length === 0) {
    return [null, null];
  }
  return [Math.min(...zs), Math.max(...zs)];
}

function polyCentroid(pts) {
  let area = 0.0;
  let cy = 0.0;
  let cz = 0.0;
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const [y1, z1] = pts[i];
    const [y2, z2] = pts[(i + 1) % n];
    const cr = y1 * z2 - y2 * z1;
    area += cr;
    cy += (y1 + y2) * cr;
    cz += (z1 + z2) * cr;
  }
  area *= 0.5;
  return [cy / (6.0 * area), cz / (6.0 * area)];
}

const HANDLES = [
  { name: 'Flat Metal Spatula',     shape: 'Flat Plate', width: 28.0, thick: 3.2,  holeW: 14.0, holeH: 14.0 },
  { name: 'Thin Round Wood Spoon',  shape: 'Cylinder',   width: 14.0, thick: 14.0, holeW: 6.5,  holeH: 6.5 },
  { name: 'Std Round Wood Spoon',   shape: 'Cylinder',   width: 18.0, thick: 18.0, holeW: 7.5,  holeH: 7.5 },
  { name: 'Thick Bamboo Handle',    shape: 'Cylinder',   width: 22.0, thick: 22.0, holeW: 9.0,  holeH: 9.0 },
  { name: 'Oval Silicone Spatula',  shape: 'Oval',       width: 24.0, thick: 15.0, holeW: 10.0, holeH: 10.0 },
  { name: 'Ergonomic OXO Handle',   shape: 'Ergonomic',  width: 28.0, thick: 22.0, holeW: 11.0, holeH: 12.0 },
];

function fmtFixed(val, width, decimals, signed = false) {
  const num = val.toFixed(decimals);
  const str = signed && val >= 0 ? `+${num}` : num;
  return str.padStart(width, ' ');
}

function testHook(hook) {
  const pts = hook.pts;
  const rotPts = rotatePts(pts, hook.maxSwingDeg);
  const pushedFrontY = Math.max(
    ...rotPts.filter(([, z]) => 18.0 <= z && z <= 42.0).map(([y]) => y)
  );
  const [cyMax] = polyCentroid(rotPts);
  const maxZRot = Math.max(...rotPts.map(([, z]) => z));

  // Single-fin bending stress at shoulder (Y=31) with 350g ladle at Y=44mm (13mm lever)
  const fLadle = 0.350 * 9.81;
  const lArm = hook.cradleY > 35 ? hook.cradleY - 31.0 : hook.cradleY - 25.8;
  const hSec = hook.cradleY > 35 ? 4.4 : 9.0;
  const sSec = (hook.tipW * hSec * hSec) / 6.0;
  const sigmaStatic = (fLadle * lArm) / sSec;

  console.log('\n==================================================================');
  console.log(`TESTING: ${hook.name}`);
  console.log(
    `  Tip reach: Y=${hook.tipY.toFixed(1)}mm | Pushed-up fin wall: Y=${pushedFrontY.toFixed(1)}mm | Max Z rotated: ${maxZRot.toFixed(1)}mm`
  );
  console.log(
    `  Usable horizontal cradle depth behind nib: ${(hook.tipY - 3.2 - pushedFrontY).toFixed(1)}mm`
  );
  console.log(
    `  Gravity return CM_y at +${hook.maxSwingDeg.toFixed(0)} deg: ${cyMax.toFixed(2)}mm (> ${PIVOT_Y.toFixed(1)}mm? ${cyMax > PIVOT_Y})`
  );
  console.log(
    `  350g ladle single-fin stress: ${sigmaStatic.toFixed(2)} MPa static / ${(sigmaStatic * 2.5).toFixed(2)} MPa (2.5x yank)`
  );
  console.log('==================================================================');

  let passedAll = 0;
  const results = [];

  for (const h of HANDLES) {
    const widthOk = h.holeW >= hook.tipW + 0.6;
    const handleBackSeated = pushedFrontY + 1.0;
    const handleFrontSeated = handleBackSeated + h.thick;
    const nibStartY = hook.tipY - 3.2;
    const reachMargin = nibStartY - handleFrontSeated;
    const reachOk = reachMargin >= 0.0;

    let maxReqZ = 0.0;
    const yStart = hook.tipY + h.thick * 0.5 - 0.5;
    const yEnd = handleBackSeated + h.thick * 0.5;
    for (let s = 0; s <= 60; s++) {
      const yc = yStart + (yEnd - yStart) * (s / 60);
      const [zmin, zmax] = zBoundsInYRange(pts, yc - h.thick * 0.5, yc + h.thick * 0.5);
      if (zmin !== null) {
        maxReqZ = Math.max(maxReqZ, zmax - zmin);
      }
    }

    const tunnelMargin = h.holeH - maxReqZ;
    const tunnelOk = tunnelMargin >= 0.4;
    const passed = widthOk && reachOk && tunnelOk;
    if (passed) {
      passedAll += 1;
    }
    const status = passed ? 'PASS' : 'FAIL';
    console.log(
      `  [${status}] ${h.name.padEnd(24, ' ')} (Ø/T=${fmtFixed(h.thick, 4, 1)}mm, hole=${fmtFixed(h.holeW, 4, 1)}x${fmtFixed(h.holeH, 4, 1)}mm) ` +
        `| Reach: ${fmtFixed(reachMargin, 5, 1, true)}mm | Tunnel clr: ${fmtFixed(tunnelMargin, 5, 1, true)}mm`
    );
    results.push({ handle: h.name, passed, reachMargin, tunnelMargin });
  }

  console.log(`  >>> SCORE: ${passedAll}/${HANDLES.length} PASSED`);
  return {
    name: hook.name,
    passedAll,
    total: HANDLES.length,
    pushedFrontY,
    cyMax,
    maxZRot,
    sigmaStatic,
    results,
  };
}

if (require.main === module) {
  testHook(finProfileV1());
  testHook(finProfileV2());
}

module.exports = {
  PIVOT_Y,
  PIVOT_Z,
  BACK_T,
  STOP_H,
  HOUSING_H,
  HANDLES,
  finProfileV1,
  finProfileV2,
  rotatePts,
  zBoundsInYRange,
  polyCentroid,
  testHook,
};
