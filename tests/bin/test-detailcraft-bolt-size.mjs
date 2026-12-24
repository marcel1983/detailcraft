// SPDX-License-Identifier: Apache-2.0
// bolt-size.js: lengths worked out by hand from the values of the standards it cites, for every diameter, on both sides of a step.
import assert from 'node:assert/strict';
import { boltRow, boltLength, boltFault, bodyLeast, gripMost, hardware, rodNut, inchLength, nextLength } from '../public_html/assets/apps/detailcraft/dev/bolt-size.js';
const IN = 25.4, near = (a, b, e, m) => assert.ok(Math.abs(a - b) < e, m + ': ' + a + ' is not ' + b);
const len = (d, grade, grip, pack) => boltLength({ d, grade, grip, pack })?.length;

// Inch: a 3 in. bolt less 5/32 for the washer less the value of its diameter is the most it holds
for (const [d, grip] of [[1 / 2, 2 + 5 / 32], [5 / 8, 1 + 31 / 32], [3 / 4, 1 + 27 / 32], [7 / 8, 1 + 23 / 32], [1, 1 + 19 / 32], [9 / 8, 1 + 11 / 32], [5 / 4, 1 + 7 / 32], [11 / 8, 1 + 3 / 32], [3 / 2, 31 / 32]]) for (const g of ['A325', 'A490']) {
  near(len(d * IN, g, grip * IN), 3 * IN, 0.01, d + ' at the step'); near(len(d * IN, g, grip * IN + 0.2), 3.25 * IN, 0.01, d + ' past the step');
  near(len(d * IN, g, (grip - 1 / 4) * IN), 2.75 * IN, 0.01, d + ' a step lower'); near(len(d * IN, g, (grip + 5 - 5 / 32) * IN, 5 / 32 * IN), 8 * IN, 0.01, d + ' with a washer more, 8 in.');
}
near(len(3 / 4 * IN, 'A325', IN), 2.25 * IN, 0.01, '3/4, 1 in. of steel: 1 + 5/32 + 1 = 2 5/32');
near(len(1 / 2 * IN, 'F1852', 0.375 * IN), 1.25 * IN, 0.01, 'the shortest'); assert.equal(len(11 / 8 * IN, 'F2280', 50), undefined);
// Metric: 80 less 4.6 less the highest nut less what it may be short by
for (const [d, grip] of [[12, 60.1], [16, 55.3], [20, 50.7], [22, 47.8], [24, 47.2], [27, 41.8], [30, 38.7], [36, 32.8]]) { assert.equal(len(d, 'A325M', grip), 80, 'M' + d); assert.equal(len(d, 'A490', grip + 0.2), 85, 'M' + d + ' past'); }
assert.equal(len(20, 'A325', 70.7), 100); assert.equal(len(20, 'A325', 71), 110, 'by 10 over 100');
assert.equal(len(20, 'A325', 120.7), 150); assert.equal(len(20, 'A325', 121), 160); assert.equal(len(20, 'A325', 129.5), 170, 'over 150 it may be 6 short and not 4: 160.8');
// A307: washer 0.177, highest nut, a full thread, the minus tolerance of a 3 in. bolt
for (const [d, grip] of [[1 / 2, 2.21808], [5 / 8, 2.07309], [3 / 4, 1.958], [7 / 8, 1.79589], [1, 1.671], [9 / 8, 1.521143], [5 / 4, 1.426143], [11 / 8, 1.290333], [3 / 2, 1.179333]]) { near(len(d * IN, 'A307', grip * IN), 3 * IN, 0.01, 'A307 ' + d); near(len(d * IN, 'A307', grip * IN + 0.2), 3.25 * IN, 0.01, 'A307 past ' + d); }
// nothing is said of a bolt no standard was read for
for (const [d, g] of [[20, '8.8'], [20, '10.9'], [20, 'A307'], [22.225, 'F3148'], [18, 'A325'], [12.7, 'A325M'], [20, ''], [20, null], [20, 'A3250']]) { assert.equal(boltRow(d, g), null, d + ' ' + g); assert.equal(boltFault({ kind: 'BOLT', d, grade: g, grip: 20, length: 21 }), null); }
assert.equal(boltLength({ d: 20, grade: 'A325', grip: 0 }), null);
assert.equal(boltRow(15.875, 'A325').std, 'S'); assert.equal(boltRow(16, 'A325').std, 'M');

// the rule never makes a bolt too short, and in inches never one whose nut meets the shank
for (const d of [1 / 2, 5 / 8, 3 / 4, 7 / 8, 1, 9 / 8, 5 / 4, 11 / 8, 3 / 2]) for (const grade of ['A325', 'A307']) for (let grip = 9; grip < 260; grip += 0.7) assert.equal(boltFault({ kind: 'BOLT', d: d * IN, grade, grip, length: len(d * IN, grade, grip) }), null, d + ' ' + grade + ' ' + grip);
for (const d of [12, 16, 20, 22, 24, 27, 30, 36]) for (let grip = 9; grip < 260; grip += 0.7) { const f = boltFault({ kind: 'BOLT', d, grade: 'A325', grip, length: len(d, 'A325', grip) }); assert.ok(!f || (f.how === 'runs' && f.length === 0 && f.washers === 1 && len(d, 'A325', grip) > 100), 'M' + d + ' ' + grip); }
// typed by hand: 1 1/4 bolt, 1 in. of steel: 1 + 5/32 + 1 7/32 = 2 3/8
const b = (o) => ({ kind: 'BOLT', d: 5 / 4 * IN, grade: 'A325', grip: IN, ...o });
assert.deepEqual([boltFault(b({ length: 2.25 * IN })).how, Math.round(boltFault(b({ length: 2.25 * IN })).length / IN * 1e6) / 1e6], ['short', 3]); near(boltFault(b({ length: 2.25 * IN })).need, 2.375 * IN, 0.01, 'need');
assert.equal(boltFault(b({ length: 2.5 * IN })), null);
// 3/4 x 4: the thread is 1 3/8, so it holds 2 5/8 at the least; the shank is a quarter less
const r = boltRow(3 / 4 * IN, 'A325'); near(gripMost(r, 4 * IN), 2.625 * IN, 0.01, 'LG'); near(bodyLeast(r, 4 * IN), 2.375 * IN, 0.01, 'LB'); assert.equal(bodyLeast(r, 1.75 * IN), 0, 'threaded all along');
// metric, the figures of B18.2.6M-2012 Table 2: the least shank of some sizes, and M36 whose table is shorter than its thread length says; the grip keeps the thread's 56
for (const [d, L, body] of [[20, 100, 56.5], [24, 60, 10], [27, 65, 12], [30, 70, 10.5], [30, 120, 60.5], [36, 85, 12], [36, 100, 27], [36, 110, 32], [36, 200, 122]]) near(bodyLeast(boltRow(d, 'A325M'), L), body, 0.01, `M${d} x ${L}: shank`);
near(gripMost(boltRow(36, 'A325M'), 150), 94, 0.01, 'M36: grip');
const run = boltFault({ kind: 'BOLT', d: 3 / 4 * IN, grade: 'A325', grip: IN, length: 4 * IN }); assert.equal(run.how, 'runs'); near(run.length, 2.25 * IN, 0.01, 'the one that would do');
assert.equal(boltFault({ kind: 'BOLT', d: 3 / 4 * IN, grade: 'A325', grip: 0, length: 20 }), null, 'a loose bolt says nothing of its grip');

// sizes, only of a bolt the rule made
assert.equal(hardware({ kind: 'BOLT', d: 19.05, grade: 'A325' }), null); const h = hardware({ kind: 'BOLT', d: 19.05, grade: 'A325', std: 1 }); near(h.across, 31.75, 0.01, 'flats'); near(h.head, 11.906, 0.01, 'head'); near(h.nut, 18.653, 0.01, 'nut');
near(hardware({ kind: 'BOLT', d: 19.05, grade: 'A307', std: 1 }).across, 28.575, 0.01, 'a hex bolt is 1 1/8');
near(rodNut(50.8).across, 79.375, 0.01, '2 in. rod'); near(rodNut(101.6).nut, 100.0125, 0.01, '4 in. rod'); assert.equal(rodNut(110), null);
// written in inches
const said = (L, o) => inchLength({ d: 19.05, grade: 'A325', std: 1, length: L, ...o });
assert.deepEqual([said(57.15), said(57), said(76.2), said(19.05), said(55), said(60, { d: 20 }), said(57.15, { std: undefined })], ['2 1/4"', '2 1/4"', '3"', '3/4"', null, null, null]);
near(nextLength(r, 57.17), 57.15, 0.01, 'a hair over stays');
console.log('bolt-size: ok');
