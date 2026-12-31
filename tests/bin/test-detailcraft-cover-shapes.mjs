/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-cover-shapes.mjs — the shapes of ribbed sheets (cover/shapes.js): sizes, the weight, a gauge that is only a name, and a shape somebody typed.
 * Usage: node .cc-test/bin/test-detailcraft-cover-shapes.mjs
 */
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const APP = process.env.DETAILCRAFT_APP || path.join(import.meta.dirname, '..', '..', 'app');
const S = await import(pathToFileURL(path.join(APP, 'cover', 'shapes.js')).href);
let passed = 0, failed = 0;
const ok = (v, what) => { if (v) passed++; else { failed++; console.log('FAIL: ' + what); } };
const eq = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), `${what}: ${JSON.stringify(a)} instead of ${JSON.stringify(b)}`);
const near = (a, b, tol, what) => ok(typeof a === 'number' && Math.abs(a - b) <= tol, `${what}: ${a} instead of ${b}`);
const { SHAPES } = S;

// ---- sizes ----
eq([SHAPES.R101.cover, SHAPES.R101.depth, SHAPES.R101.pitch], [1008, 25, 144], 'R-101');
eq([SHAPES.R72.cover, SHAPES.R72.depth, SHAPES.R72.pitch], [720, 25, 144], 'R-72');
eq([SHAPES.PBR.cover, SHAPES.PBR.depth, SHAPES.PBR.pitch], [914.4, 31.75, 304.8], 'PBR');
eq(SHAPES.C78.cover, null, 'the makers of 7/8 in corrugated do not agree on its cover: typed');
for (const s of Object.values(SHAPES)) {
  const W = s.cover || s.covers[0];
  ok(Math.abs(W / s.pitch - Math.round(W / s.pitch)) < 0.02, `${s.key}: whole ribs in its cover`);
  ok(s.use.length && s.depth > 0 && Object.isFrozen(s), s.key + ': whole and frozen');
}

// ---- weight ----
near(S.kgPerMetre(SHAPES.R101, { t: 0.49 }), 4.69, 0.005, '1.219 x 0.49 x 7.85');
for (const [t, kg] of [[0.42, 3.96], [0.57, 5.42], [0.8, 7.61]]) near(S.kgPerMetre(SHAPES.R101, { t }) / kg, 1, 0.016, `the printed weight of R-101 at ${t} mm`);
near(S.kgPerMetre(SHAPES.R72, { t: 0.49 }), 3.52, 0.01, 'R-72 at 0.49');
eq(S.kgPerMetre(SHAPES.R101, { label: '26' }), null, 'no weight from a label alone');
eq(S.kgPerMetre(SHAPES.PBR, { t: 0.5 }), null, 'no weight for a shape whose coil nobody prints: not given, not zero');
eq(S.kgPerMetre(SHAPES.PBR, { t: 0.5, kg: 4.1 }), 4.1, 'the weight typed from the supplier counts');
near(S.kgPerMetre(SHAPES.C2, { t: S.thicknessOf(SHAPES.C2, '20'), label: '20' }), 1.9 * 4.88243 * 0.9144, 0.001, 'a deck weighs what its papers print');
eq(S.kgPerMetre(SHAPES.C2, { t: 0.7, label: '20' }), null, '… at that thickness only');
eq([S.kgPerMetre(SHAPES.N, { t: 0.749, label: '22' }), S.kgPerMetre(SHAPES.B, { t: 1.519, label: '16' })], [null, null], 'N, and 16 gauge of B: the papers do not agree');

// ---- a gauge is a name ----
for (const k of ['R101', 'R72', 'PBR', 'C78', 'L25']) for (const l of SHAPES[k].labels) eq(S.thicknessOf(SHAPES[k], l), null, `${k}: "${l}" is no thickness`);
near(S.thicknessOf(SHAPES.B, '22'), 0.749, 0.001, 'the deck tables print one for these very shapes');
near(S.thicknessOf(SHAPES.C3, '16'), 1.519, 0.001, '16');
eq(S.thicknessOf(SHAPES.B, '24'), null, 'and none for another gauge');

// ---- own shapes ----
const mine = { name: 'KR-18', source: 'Supplier sheet 2026, page 4', cover: 1000, pitch: 200, depth: 40, top: 30, base: 70, coil: 1250 };
ok(S.checkShape(mine).ok, 'an own shape with its paper');
for (const source of [undefined, '', '  ', 'x', 7, '\u202e\u0000']) eq(S.checkShape({ ...mine, source }).why, 'source', 'without its paper it is refused: ' + JSON.stringify(source));
for (const [bad, why] of [[{ cover: 0 }, 'cover'], [{ cover: NaN }, 'cover'], [{ cover: '1000' }, 'cover'], [{ pitch: 1200 }, 'pitch'], [{ depth: 1e9 }, 'depth'], [{ top: 80 }, 'rib'], [{ base: 300 }, 'rib'], [{ coil: 900 }, 'coil'], [{ kg: 5 }, 'kg'], [{ name: '' }, 'name'], [{ minSlope: -1 }, 'slope']]) eq(S.checkShape({ ...mine, ...bad }).why, why, JSON.stringify(bad));
for (const x of [null, 1, 'a', [], {}, [mine]]) eq(S.cleanShape(x), null, 'no shape: ' + JSON.stringify(x));
const c = S.cleanShape({ ...mine, name: ' a\u202eb\n c ', evil: 1, __proto__: { cover: 5 }, use: ['wall', 'x'] });
eq([c.name, c.evil, c.use], ['a b c', undefined, ['wall']], 'only what is known stays');
const own = [{ id: 'l4', ...S.cleanShape(mine) }];
eq([S.shapeOf('l4', own).cover, S.shapeOf('l4', own).rough, S.shapeOf('l5', own), S.shapeOf('constructor'), S.shapeOf(null)], [1000, false, null, null, null], 'found by its id');
near(S.kgPerMetre(S.shapeOf('l4', own), { t: 0.5 }), 1.25 * 0.5 * 7.85, 1e-9, 'its weight from its coil');
eq(S.kgPerMetre({ ...S.shapeOf('l4', own), kg: 5, kgT: 0.6 }, { t: 0.6 }), 5, 'or what its paper prints for that thickness');
ok(S.cleanShape(JSON.parse(JSON.stringify(own[0]))) && JSON.stringify(S.cleanShape(own[0])) === JSON.stringify(S.cleanShape(S.cleanShape(own[0]))), 'cleaned twice is the same');

// ---- proposals ----
eq([S.proposed(SHAPES.PBR).fix.ends, S.proposed(SHAPES.PBR).fix.field, S.proposed(SHAPES.PBR).lap], [6, 3, 152], 'PBR: 6 and 3');
eq([S.proposed(SHAPES.R101).fix, S.proposed(SHAPES.R72).fix, S.proposed(SHAPES.R101).lap], [{}, {}, 200], 'R-101 and R-72: no number of screws, 200 lap');

// ---- the folds ----
for (const s of [...Object.values(SHAPES), S.shapeOf('l4', own)]) {
  const { pts } = S.shapeProfile(s), y = pts.map((p) => p[1]);
  ok(pts.every((p, i) => !i || p[0] >= pts[i - 1][0]) && Math.min(...y) >= -1e-9 && Math.abs(Math.max(...y) - s.depth) < 0.01, s.key + ': goes one way, as deep as it says');
}
ok(S.shapeProfile(SHAPES.R101).rough && S.shapeProfile(SHAPES.PBR).rough && !S.shapeProfile(SHAPES.C78).rough && !S.shapeProfile(S.shapeOf('l4', own)).rough, 'what is only drawn says so');
eq(S.shapeProfile(SHAPES.R101).pts.filter((p) => p[1] === 25).length, 16, 'R-101: 8 ribs, the last over the next sheet');
{ const { pts } = S.shapeProfile(SHAPES.C2); let low = 0; for (let i = 1; i < pts.length; i++) low += (pts[i][0] - pts[i - 1][0]) * (1 - (pts[i][1] + pts[i - 1][1]) / 2 / 50.8); near(low / 3, 152.4, 0.1, 'C2: the average width of its low rib'); }

console.log(`test-detailcraft-cover-shapes: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
