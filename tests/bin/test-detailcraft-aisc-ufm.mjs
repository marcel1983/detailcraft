#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-aisc-ufm.mjs — the forces on a gusset's edges (app/aisc/ufm.js): the results printed in AISC Design Guide 29, Examples 5.1 to 5.4 and 5.9,
 * and the balance of every free body for random joints, in tension and compression, mirrored and turned over.
 * Run: node bin/test-detailcraft-aisc-ufm.mjs. Exit 0 = pass.
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const U = await import(pathToFileURL(path.join(APP, 'aisc/ufm.js')).href);
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra ? ': ' + extra : '')); } };
const near = (a, b, tol, name) => ok(Math.abs(a - b) <= tol, name, a + ' is not ' + b + ' ± ' + tol);
const deg = (tan) => Math.atan(tan) * 180 / Math.PI;

// ---- Design Guide 29, printed values (kips, inches; printed page numbers). The book rounds each step to three figures and the angle to a tenth of a degree.
const e51 = { theta: deg(12 / 11.125), eb: 10.7, ec: 7 };
for (const [P, Vc, Vb, Hc, Hb, V, H] of [[840, 302, 269, 176, 440, 571, 616], [560, 201, 179, 117, 293, 380, 411]]) {
  const r = U.cornerForces({ ...e51, P, betaBar: 12 }), n = `Example 5.1, P = ${P}`;                                            // pp. 52 to 54
  near(r.alpha, 17.5, 0.05, n + ' alpha'); near(r.r, 33.4, 0.05, n + ' r');
  near(r.gussetColumn.shear, Vc, 1, n + ' Vc'); near(r.gussetBeam.normal, Vb, 1, n + ' Vb'); near(r.gussetColumn.normal, Hc, 1, n + ' Hc'); near(r.gussetBeam.shear, Hb, 1, n + ' Hb');
  near(r.brace.V, V, 1, n + ' V'); near(r.brace.H, H, 1, n + ' H');
  ok(r.gussetBeam.moment === 0 && r.gussetColumn.moment === 0 && !r.notes.length, n + ' has no moments');
}
{
  const r = U.cornerForces({ ...e51, P: 840, betaBar: 12, R: 50, A: -100 });                                                       // Fig. 5-3a and Example 5.3, p. 85
  near(r.beamColumn.shearWorst, 319, 1, 'beam to column shear'); near(r.beamColumn.axialWorst, 276, 1, 'beam to column axial'); near(r.beamColumn.axial, -276, 1, 'both push');
  const [u, a] = [840, 560].map((P) => U.cornerForces({ ...e51, P, method: 'case1' }));                                            // Example 5.2, pp. 81 to 83
  near(u.gussetColumn.shear, 571, 1, 'Example 5.2 Vc'); near(u.gussetBeam.shear, 616, 1, 'Example 5.2 Hb');
  near(u.beam.moment, 6590, 10, 'Example 5.2 beam moment'); near(u.column.moment, 2000, 5, 'Example 5.2 column moment');
  near(a.beam.moment, 4390, 12, 'Example 5.2 beam moment, ASD'); near(a.column.moment, 1330, 5, 'Example 5.2 column moment, ASD');
  const s = U.cornerForces({ ...e51, P: 840, betaBar: 12, method: 'case2', dVb: 102 });                                             // Example 5.3, p. 85
  near(s.gussetColumn.shear, 404, 1, 'Example 5.3 Vc'); near(s.gussetColumn.normal, 176, 1, 'Example 5.3 Hc'); near(s.gussetBeam.normal, 167, 1, 'Example 5.3 Vb');
  near(s.gussetBeam.moment, 102 * 17.5, 3, 'Eq. 13-13');
}
for (const [P, H, V, Mb, Me, Vend, R] of [[100, 86.3, 50.5, 123, 308, 80.5, 30], [66.7, 57.6, 33.7, 81.9, 206, 53.7, 20]]) {        // Example 5.4, pp. 105, 106
  const r = U.cornerForces({ P, theta: deg(12 / 7), eb: 8.85, ec: 6.1, method: 'case3', alphaBar: 11.5, R }), n = `Example 5.4, P = ${P}`;
  near(r.alpha, 9.07, 0.005, n + ' alpha'); near(r.gussetBeam.shear, H, 0.15, n + ' Hb'); near(r.gussetBeam.normal, V, 0.15, n + ' Vb');
  near(Math.abs(r.gussetBeam.moment), Mb, 0.8, n + ' Mb'); near(r.beamColumn.moment, Me, 1.2, n + ' end moment'); near(r.beamColumn.shearWorst, Vend, 0.15, n + ' end shear');
  ok(r.gussetColumn.shear === 0 && r.gussetColumn.normal === 0 && r.notes.includes('end-moment'), n + ' leaves the column free');
}
for (const [P, V, M, Mp, Vm] of [[289, 408, 5560, 676, -30.3], [193, 272, 3720, 454, -19.8]]) {                                     // Example 5.9, pp. 190 to 192
  const r = U.chevron({ P1: -P, P2: P, theta1: 45, theta2: 45, e: 13.65, L1: 32, L2: 32, h: 18 }), n = `Example 5.9, P = ${P}`;
  near(r.edge.shear, -V, 1.5, n + ' V'); near(r.edge.moment, -M, 25, n + ' M'); near(r.edge.normal, 0, 1e-9, n + ' N');
  near(r.middle.shear, Vm, 0.5, n + " V'"); near(r.middle.moment, 0, 1e-9, n + " M'"); near(r.middle.normal, 0, 1e-9, n + " N'");
  const one = U.chevron({ P1: -P, P2: 0, theta1: 45, theta2: 45, e: 13.65, L1: 32, L2: 32, h: 18 });
  near(one.middle.moment, Mp, 5, n + " M1'");
}

// ---- random joints
let seed = 20260;
const rnd = (a, b) => { seed = (seed * 1103515245 + 12345) % 2147483648; return a + (b - a) * seed / 2147483648; };
const flat = (r) => [r.gussetColumn, r.gussetBeam].flatMap((g) => [g.shear, g.normal, g.moment]).concat(r.beamColumn.moment, r.beam.moment, r.column.moment);
const balance = (list, size, name) => {
  const s = U.residual(list);
  ok(Math.hypot(s.fx, s.fy) < 1e-9 * size && Math.abs(s.m) < 1e-9 * size * 1000, name, JSON.stringify(s));
};
let worst = 0;
for (let i = 0; i < 400; i++) {
  const g = { P: rnd(5e4, 4e6), theta: rnd(20, 72), eb: rnd(75, 500), ec: i % 5 ? rnd(60, 250) : 0, R: rnd(-2e5, 6e5), A: rnd(-5e5, 5e5) };
  const alphaBar = rnd(80, 700), betaBar = rnd(80, 700);
  const cases = [
    ['ideal alpha', { betaBar }], ['beam', { alphaBar, betaBar, stiff: 'beam' }], ['column', { alphaBar, betaBar, stiff: 'column' }], ['both', { alphaBar, betaBar, stiff: 'both' }],
    ['case 1', { method: 'case1', alphaBar, betaBar }], ['case 1, one part', { method: 'case1', columnParts: 1 }], ['case 2', { method: 'case2', alphaBar, betaBar, stiff: 'both', dVb: 'all' }],
    ['case 3', { method: 'case3', alphaBar }], ['case 4', { method: 'case4', betaBar }], ['case 4, unequal', { method: 'case4', alphaBar, betaBar }],
  ];
  for (const [n, more] of cases) {
    const r = U.cornerForces({ ...g, ...more }), size = Math.abs(g.P) + Math.abs(g.R) + Math.abs(g.A), name = `${n} #${i}`;
    if (!r.ok) { ok(r.reason === 'lengths' && (n === 'ideal alpha' || n === 'case 4') && U.idealAlpha(g.eb, g.ec, Math.tan(g.theta * Math.PI / 180), betaBar) <= 0, name + ' refused: ' + JSON.stringify(r)); continue; }
    ok(Object.values(r.free).flat().every((f) => Object.values(f).every((v) => typeof v === 'string' || Number.isFinite(v))), name + ' has only numbers');
    for (const [body, list] of Object.entries(r.free)) balance(list, size, `${name}, ${body}`);
    near((r.gussetColumn.shear + r.gussetBeam.normal) / size, r.brace.V / size, 1e-12, name + ' V'); near((r.gussetColumn.normal + r.gussetBeam.shear) / size, r.brace.H / size, 1e-12, name + ' H');
    const c = U.cornerForces({ ...g, ...more, P: -g.P });
    ok(flat(c).every((v, k) => Math.abs(v + flat(r)[k]) <= 1e-6 * (1 + Math.abs(v))), name + ' in compression is the same turned round');
    for (const [side, up] of [[-1, 1], [1, -1], [-1, -1]]) {
      const m = U.cornerForces({ ...g, ...more, side, up });
      ok(flat(m).every((v, k) => v === flat(r)[k]), `${name}, side ${side}, up ${up}: the same sizes`);
      ok(m.free.gusset.every((f, k) => { const o = r.free.gusset[k]; return f.x === o.x * side && f.y === o.y * up && f.fx === o.fx * side && f.fy === o.fy * up && f.m === o.m * side * up; }), name + ' mirrored');
      for (const [body, list] of Object.entries(m.free)) balance(list, size, `${name}, side ${side}, up ${up}, ${body}`);
      const down = m.free.beam.find((f) => f.id === 'span').fy, shear = m.free.beam.find((f) => f.id === 'column').fy;
      near(down, -g.R, 1e-6, name + ' the reaction stays down'); near(shear, m.beamColumn.shear, 1e-6, name + ' end shear is up on the beam');
    }
    if (n === 'both') {                                     // no other point of Eq. 13-1 has less eccentricity
      const tan = Math.tan(g.theta * Math.PI / 180), xi = (b) => ((b * tan + r.K - alphaBar) / alphaBar) ** 2 + ((b - betaBar) / betaBar) ** 2;
      near(r.alpha, r.beta * tan + r.K, 1e-6, name + ' is on Eq. 13-1');
      ok([-5, -0.1, 0.1, 5].every((d) => xi(r.beta + d) > xi(r.beta)), name + ' has the least sum'); worst = Math.max(worst, xi(r.beta));
    }
    if (n === 'beam') ok(r.gussetColumn.moment === 0, name + ' the column edge has no moment');
    if (n === 'column') ok(Math.abs(r.gussetBeam.moment) === 0, name + ' the beam edge has no moment');
    if (n === 'case 2') near(r.gussetBeam.normal / size, 0, 1e-12, name + ' no force across the beam edge');
  }
  const k = { P1: rnd(-3e6, 3e6), P2: rnd(-3e6, 3e6), theta1: rnd(20, 70), theta2: rnd(20, 70), e: rnd(0, 500), L1: rnd(150, 900), L2: rnd(150, 900), h: rnd(200, 800) };
  const r = U.chevron(k), size = Math.abs(k.P1) + Math.abs(k.P2);
  balance(r.free.gusset, size, `chevron #${i}, gusset`); balance(r.free.left, size, `chevron #${i}, left part`);
  for (const list of Object.values(U.chevron({ ...k, above: true }).free)) balance(list, size, `chevron #${i}, over the beam`);
  const m = U.chevron({ ...k, P1: k.P2, P2: k.P1, theta1: k.theta2, theta2: k.theta1, L1: k.L2, L2: k.L1 }), q = (a, b, n) => near(a / size, b / size, 1e-9, `chevron #${i} mirrored, ${n}`);
  q(m.edge.normal, r.edge.normal, 'N'); q(m.edge.shear, -r.edge.shear, 'V'); q(m.edge.moment, -r.edge.moment, 'M'); q(m.middle.normal, r.middle.normal, "N'"); q(m.middle.shear, -r.middle.shear, "V'"); q(m.middle.moment, r.middle.moment, "M'");
}
ok(worst > 0.01, 'the random joints do have eccentricities');

// ---- which way things turn
{
  const r = U.cornerForces({ P: 1e6, theta: 45, eb: 200, ec: 200, alphaBar: 300, betaBar: 200, stiff: 'beam' });
  near(r.alpha, 200, 1e-9, 'alpha = beta tan'); ok(r.gussetBeam.moment < 0 && r.free.gusset[2].m > 0, 'alphaBar over alpha: anticlockwise on the gusset');
  const w = U.cornerForces({ P: 1e6, theta: 45, eb: 300, ec: 100, betaBar: 200, method: 'case4', sh: 75, leh: 40 });
  near(w.weldLength, 2 * (400 - 37.5 - 40 - 19.05), 1e-9, 'Eqs. 13-16, 13-17'); ok(w.gussetColumn.normal > 0 && w.gussetBeam.moment > 0, 'case 4 adds to the column edge');
  const lift = U.cornerForces({ P: 1e6, theta: 45, eb: 300, ec: 100, betaBar: 200, R: 1e5, up: -1 });
  ok(lift.beamColumn.shear > 1e5, 'a tension brace under the beam adds to its reaction');
  ok(U.cornerForces({ P: 1e6, theta: 60, eb: 300, ec: 0, alphaBar: 100, betaBar: 200, stiff: 'column' }).notes.includes('beta-negative'), 'a point over the corner is told');
}

// ---- what is missing is asked for
const bad = (o, reason, name) => { const r = U.cornerForces({ P: 1, theta: 45, eb: 1, ec: 1, betaBar: 1, ...o }); ok(r.ok === false && r.reason === reason, name, JSON.stringify(r)); };
bad({ alphaBar: 5 }, 'stiff', 'no stiff edge named'); bad({ betaBar: undefined }, 'lengths', 'no lengths'); bad({ method: 'case2' }, 'dVb', 'case 2 without dVb'); bad({ method: 'x' }, 'method', 'unknown method');
for (const [k, v] of [['P', NaN], ['P', undefined], ['theta', 0], ['theta', 90], ['eb', 0], ['ec', -1], ['betaBar', 0], ['betaBar', '12'], ['side', 0], ['up', 2], ['R', NaN], ['A', '1'], ['columnParts', 3]]) bad({ [k]: v }, 'input', k + ' = ' + v);
bad({ theta: 10, ec: 9 }, 'lengths', 'no ideal alpha'); bad({ method: 'case4', betaBar: undefined, alphaBar: 1 }, 'lengths', 'case 4 needs betaBar');
ok(U.cornerForces({ P: 1, theta: 45, eb: 1, ec: 1, betaBar: 1, method: 'case2', dVb: 9 }).notes.includes('dVb-over'), 'too much moved is told');
ok(U.cornerForces().ok === false && U.chevron().ok === false && U.chevron({ P1: 1, P2: 1, theta1: 45, theta2: 45, e: 1, L1: 1, L2: 1 }).field === 'h', 'nothing given');

console.log(`aisc-ufm: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
