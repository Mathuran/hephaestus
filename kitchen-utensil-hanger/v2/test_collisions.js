// Kitchen Utensil Hanger v2 — checks for the geometry and the knock-off simulator.
// Run with: node test_collisions.js          (checks + test matrix for designs A, B and C)
//           node test_collisions.js --quick  (checks only)
'use strict';
const M = require('./model.js');
const S = require('./sim.js');

let failures = 0;
function check(name, ok, detail) {
  if (!ok) failures++;
  console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${name}${detail ? `  (${detail})` : ''}`);
}
const rack = (layout, over) => ({ params: { ...M.DEFAULT_PARAMS, ...over }, layout, utensils: M.UTENSILS });
const one = (id, row, over) => rack([{ id, row, socket: 14 }], over);

console.log('Space and parts');
check('three modules fit the 52 cm wall', M.RACK_W + 2 * M.SITE.sideGap <= M.SITE.width, `${M.RACK_W} mm rail in ${M.SITE.width} mm`);
const badLoops = M.UTENSILS.filter(u => u.hole / 2 < M.DEFAULT_PARAMS.pegD / 2 + M.DEFAULT_PARAMS.lip / 2);
check('every hole passes over the knob', !badLoops.length, badLoops.map(u => u.name).join(', '));
for (const design of Object.keys(M.DESIGNS)) {
  const p = { ...M.DEFAULT_PARAMS, design }, rail = M.printRail(p);
  check(`design ${design} rail mesh is closed`, M.openEdges(rail) === 0, `${rail.length} triangles`);
  check(`design ${design} rail fits a 180 mm bed`, M.printFit(M.railGeometry(p)).fits && M.MODULE_W <= M.BED);
}
const plate = M.printPegs(M.DEFAULT_PARAMS, 8, 8), extent = [0, 1].map(k => Math.max(...plate.flat().map(q => q[k])));
check('peg plate is closed and fits the bed', M.openEdges(plate) === 0 && extent.every(v => v <= M.BED), extent.map(v => v.toFixed(0)).join(' x ') + ' mm');
check('joining pins are closed', M.openEdges(M.printPins(6)) === 0);

console.log('\nHanging at rest, one utensil at a time (design A)');
for (const row of ['bot', 'top']) {
  const bad = [];
  for (const u of M.UTENSILS) {
    const r = S.restReport(S.settledWorld(one(u.id, row)))[0];
    if (r.off || (row === 'bot' && Math.abs(r.lean) > 8) || (row === 'top' && (r.lean < 5 || r.lean > 35))) bad.push(`${u.name} lean ${r.lean.toFixed(0)}°${r.off ? ' off' : ''}`);
  }
  check(row === 'bot' ? 'bottom row hangs nearly straight' : 'top row leans out on the ridge', !bad.length, bad.join(', '));
}
const leanA = S.restReport(S.settledWorld(one('turner', 'top')))[0].lean;
const leanC = S.restReport(S.settledWorld(one('turner', 'top', { design: 'C' })))[0].lean;
check('design C top items hang straighter than design A', Math.abs(leanC) < leanA - 5, `A ${leanA.toFixed(1)}°, C ${leanC.toFixed(1)}°`);
const flat = S.restReport(S.settledWorld(one('spider', 'top', { tiltTop: 10, friction: 0.1 })))[0];
const steep = S.restReport(S.settledWorld(one('spider', 'top', { tiltTop: 50, friction: 0.1 })))[0];
check('a flatter top peg lets the ridge push the loop further out', flat.off || flat.seat > steep.seat + 0.1, `tilt 10°: ${flat.off ? 'falls off' : flat.seat.toFixed(2)}, tilt 50°: ${steep.seat.toFixed(2)}`);

console.log('\nPulls');
for (const row of ['bot', 'top']) {
  const w = S.settledWorld(one('ladle', row));
  const ok = S.APPROACHES.every(a => !S.simulatePull(w, 0, a, 0, false).impossible);
  check(`a lone ladle comes off the ${row === 'bot' ? 'bottom' : 'top'} row every way`, ok);
}
const far = rack([{ id: 'spoon', row: 'bot', socket: 2 }, { id: 'wspoon', row: 'top', socket: 26 }]);
const farWorld = S.settledWorld(far);
check('a pull never affects a utensil far across the rack', S.APPROACHES.every(a => !S.simulatePull(farWorld, 0, a, 0, false).knocked.length));
const pair = over => S.settledWorld(rack([{ id: 'ladle', row: 'bot', socket: 14 }, { id: 'turner', row: 'top', socket: 14 }], over));
const allPulls = w => S.pullTasks(1).map(t => S.simulatePull(w, 0, S.APPROACHES.find(x => x.id === t.approach), t.variant, false));
const weak = allPulls(pair({ tiltTop: 30, lip: 0.2, pegLen: 24 }));
const holding = pair({});
const strong = allPulls(holding);
const count = list => list.filter(r => r.knocked.includes('turner')).length;
check('weak top pegs: pulling from underneath knocks the top item off', count(weak) >= 6, `${count(weak)} of ${weak.length} pulls`);
check('default top pegs: far fewer of the same pulls knock it off', count(strong) <= 2 && strong.some(r => r.bumped.includes('turner')), `${count(strong)} of ${strong.length}`);
check('default top pegs: a careful removal never knocks it off', S.APPROACHES.filter(x => x.speed === 'careful').every(x => !S.evaluatePull(holding, 0, x, 0).knocked.length));
const full = rack(M.DEFAULT_LAYOUT);
const w1 = S.settledWorld(full), a = S.simulatePull(w1, 4, S.APPROACHES[4], 1, true), b = S.simulatePull(w1, 4, S.APPROACHES[4], 1, true);
check('the same pull gives the same result twice', JSON.stringify(a.frames) === JSON.stringify(b.frames));
check('no numbers blow up', a.frames.every(f => f.every(s => s.every(Number.isFinite))));
const idle = S.cloneWorld(w1);
idle.bodies.forEach(body => { if (!body.gone) body.asleep = false; });
for (let i = 0; i < 1200; i++) S.step(idle, i * S.H, 1);
const dropped = idle.bodies.filter(body => body.restHooked && !body.hooked).map(body => body.name);
check('a settled rack left alone drops nothing for 2 s', !dropped.length, dropped.join(', '));

if (!process.argv.includes('--quick')) {
  console.log('\nTest matrix, default layout (clean = nothing else came off)');
  console.log('  design              careful   quick    knock-offs  on knob/falls  furthest out');
  for (const design of Object.keys(M.DESIGNS)) {
    const s = S.evaluate(rack(M.DEFAULT_LAYOUT, { design })).summary;
    console.log(`  ${M.DESIGNS[design].name.padEnd(20)}${`${s.careful.clean}/${s.careful.total}`.padEnd(10)}${`${s.quick.clean}/${s.quick.total}`.padEnd(9)}${String(s.knocks).padEnd(12)}${String(s.riding + s.offAtRest).padEnd(15)}${s.stickOut.toFixed(0)} mm`);
  }
}
console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
