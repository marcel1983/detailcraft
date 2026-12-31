/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-cover-lay.mjs — sheets on a surface (cover/lay.js) and the screws that hold them (cover/fix.js).
 * Usage: node .cc-test/bin/test-detailcraft-cover-lay.mjs
 */
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const APP = process.env.DETAILCRAFT_APP || path.join(import.meta.dirname, '..', '..', 'app'), load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const { layCover, outlineWith, areaOf } = await load('cover/lay.js'), { countFix, stitches, spacesOf } = await load('cover/fix.js'), { SHAPES, kgPerMetre, proposed } = await load('cover/shapes.js');
let passed = 0, failed = 0;
const ok = (v, what) => { if (v) passed++; else { failed++; console.log('FAIL: ' + what); } };
const eq = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), `${what}: ${JSON.stringify(a)} instead of ${JSON.stringify(b)}`);
const near = (a, b, tol, what) => ok(Math.abs(a - b) <= tol, `${what}: ${a} instead of ${b}`);
const rect = (w, h, u = 0, s = 0) => [[u, s], [u + w, s], [u + w, s + h], [u, s + h]], R101 = SHAPES.R101, lines = (at, w, u = 0, more = {}) => at.map((s, i) => ({ s, u0: u, u1: u + w, id: 'm' + (i + 1), width: 75, ...more }));
const orders = (r) => [...new Set(r.pieces.map((p) => p.order))].sort((a, b) => a - b), whys = (r) => [...new Set(r.problems.map((p) => p.why))].sort();
/** Nothing twice, nothing open: looked at in points, not with the areas of the program. */
function covers(r, ring, holes, what, lap = 0) {
  const inP = (P, u, s) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > s) !== (P[j][1] > s) && u < (P[j][0] - P[i][0]) * (s - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
  const us = ring.map((p) => p[0]), ss = ring.map((p) => p[1]), u0 = Math.min(...us), s0 = Math.min(...ss), W = Math.max(...us) - u0, H = Math.max(...ss) - s0; let bad = 0;
  for (let i = 0; i < 71; i++) for (let j = 0; j < 67; j++) {
    const u = u0 + W * (i + 0.37) / 71, s = s0 + H * (j + 0.41) / 67, over = r.pieces.filter((p) => u > p.u0 && u < p.u1 && s > p.s0 && s < p.s1);
    if (inP(ring, u, s) && !holes.some((h) => inP(h, u, s)) && !over.length) bad++; if (over.length > 1 && !r.joints.some((q) => Math.abs(q.s - s) <= lap / 2)) bad++;
  }
  eq(bad, 0, what + ': no gap, nothing twice');
}

// ---- across ----
{
  const r = layCover({ ring: rect(1008, 6000), supports: lines([100, 3000, 5900], 1008), shape: R101, rules: { max: 12000, step: 5 } });
  eq([r.pieces.length, r.pieces[0].key, r.pieces[0].order, r.pieces[0].kind, r.pieces[0].spans, r.problems], [1, '1.1', 6000, 'whole', 2, []], 'one sheet');
  const go = (w, rules = {}) => layCover({ ring: rect(w, 6000), supports: lines([100, 3000, 5900], w), shape: R101, rules: { max: 12000, ...rules } });
  eq([go(10080).pieces.length, go(10080).pieces.every((p) => p.kind === 'whole')], [10, true], '10,080 wide: 10 whole sheets');
  const q = go(10081), z = q.pieces.at(-1); eq([q.pieces.length, z.kind, z.back, z.wide, z.u0, z.u1], [11, 'lap', -864, 865, 10080, 10081], '10,081: 11, the last over its neighbour by 6 ribs'); eq(q.problems, [], '… and the areas add up');
  eq([go(10580).pieces.at(-1).kind, go(10580).pieces.at(-1).wide], ['cut', 500], 'half a sheet is cut lengthwise');
  const l = go(10580, { last: 'lap' }).pieces.at(-1); eq([l.kind, l.back, l.wide], ['lap', -432, 932], '… or lapped, when that is asked for');
  const b = go(10580, { start: 'right' }); eq([b.pieces[0].u1, b.pieces[0].col, b.pieces.at(-1).u0, b.pieces.at(-1).wide], [10580, 1, 0, 500], 'from the right: counted from there'); eq(go(10081, { start: 'right' }).pieces.at(-1).back, 864, '… and the last one goes back to the right');
  eq(go(2500, { start: 'middle' }).pieces.map((p) => [p.u0, p.u1]), [[0, 242], [242, 1250], [1250, 2258], [2258, 2500]], 'from the middle: a seam there');
  eq(go(3000, { start: 500 }).pieces.map((p) => p.u0), [0, 500, 1508, 2516], 'from a line that was typed'); eq(go(2016, { way: -1 }).pieces.map((p) => p.u0), [1008, 0], 'laid the other way: counted the other way');
}

// ---- the roof of the worked example: 60 m by two slopes of 15,251, eleven purlin lines, 12 m at the most ----
const at = Array.from({ length: 11 }, (_, i) => 500 + i * 1445.1), roof = { ring: rect(60000, 15251), supports: lines(at, 60000), shape: R101, rules: { max: 12000, lap: 200, step: 5, over: { eave: 50 } } };
{
  const r = layCover(roof), kg = kgPerMetre(R101, { t: 0.49 }), metres = r.pieces.reduce((n, p) => n + p.order, 0) * 2 / 1000;
  eq([r.pieces.length * 2, orders(r), r.columns, r.problems], [240, [7630, 7880], 60, []], 'the roof of the example: 240 sheets of 7,880 and 7,630');
  near(r.pieces[0].len, 7875.5, 0.01, 'exact length, low'); near(r.pieces[1].len, 7625.5, 0.01, 'exact length, high'); near(r.joints[0].s, 7725.5, 0.01, 'the lap is on a purlin'); near(r.pieces.at(-1).wide, 528, 0.01, 'the last column covers 528');
  near(metres, 1861.2, 0.1, 'metres'); near(metres * kg, 8727, 5, 'kilograms'); near(r.area.covered * 2 / 1e6, 1836.1, 0.1, 'm2 covered');
  covers(r, outlineWith(roof.ring, roof.rules.over), [], 'the roof', 200);
  const f = countFix({ laid: r, supports: roof.supports, shape: R101, fix: { ends: 4, field: 4, stitch: 600 }, lap: 200 });
  eq([f.support.n, f.support.rows], [11 * (59 * 4 + 3), 11 * 60], 'screws at the purlins: one row at a lap; the strip of 528 takes 3 of the 4');
  eq([f.side.n, f.side.laps], [59 * 31, 59], 'side laps: one at each of 11 purlins and two in each of the 10 spaces of 1,445'); eq(f.support.more, Math.ceil(f.support.n * 0.02), 'some to spare');
  const none = countFix({ laid: r, supports: roof.supports, shape: R101, fix: proposed(R101).fix, lap: 200 }); eq([none.support, none.side, none.total], [null, null, null], 'R-101 with nothing typed: not given, not zero');
  const e = countFix({ laid: r, supports: roof.supports, shape: R101, fix: { ends: 4, field: 3, edge: 5, strip: 2000 }, lap: 200 }).support;
  eq([e.ends, e.field, e.edge, e.n], [3 * 55 * 4, 8 * 55 * 3, 11 * (4 * 5 + 3), 660 + 1320 + 253], 'the edge strip has a number of its own');
  const by = layCover({ ...roof, rules: { ...roof.rules, joints: { 3: [500 + 6 * 1445.1], 4: [8000] } } }), of = (c) => by.joints.find((q) => q.col === c).s;
  near(of(3), 500 + 6 * 1445.1, 0.01, 'a joint moved by hand to another purlin'); near(of(4), 7725.5, 0.01, 'one on no purlin goes back'); eq(by.problems, [{ why: 'joint-off', col: 4, at: [8000] }], '… and it is said');
}

// ---- along ----
{
  const r = layCover({ ring: rect(2016, 20000), supports: lines([0, 5000, 18000, 20000], 2016), shape: R101, rules: { max: 12000, lap: 200 } });
  eq([whys(r), r.pieces.filter((p) => p.long).length], [['reach'], 2], 'no support near enough: a problem, and the sheet is named'); near(r.area.covered, 2016 * 20000, 1, '… and still laid'); eq(r.pieces.slice(0, 3).map((p) => [p.len, !!p.long]), [[5100, false], [13200, true], [2100, false]], '… with joints where they can be');
  eq(whys(layCover({ ring: rect(2016, 5000), shape: R101 })), ['bare'], 'nothing under it');
  const some = (more) => layCover({ ring: rect(1008, 20000), supports: [...lines([0, 6000, 13000, 20000], 1008), ...more], shape: R101, rules: { max: 12000 } }).joints.map((q) => q.s);
  eq([some([]), some([{ s: 10000, u0: 0, u1: 500, id: 'a' }, { s: 10000.5, u0: 495, u1: 1008, id: 'b' }]), some([{ s: 10000, u0: 0, u1: 500 }])], [[6000, 13000], [10000], [6000, 13000]], 'two purlins that lap make one line; one that ends half way carries no joint');
  eq(layCover({ ring: rect(1008, 30000), supports: lines([0, 5000, 10000, 12000, 15000, 20000, 25000, 30000], 1008), shape: R101, rules: { max: 12000 } }).pieces.map((p) => p.len), [10000, 10000, 10000], 'fewest sheets, then fewest lengths');
  { const l = layCover({ ring: rect(1008, 30000), supports: lines([0, 11000, 12000, 21000, 24000, 30000], 1008), shape: R101, rules: { max: 12000 } }).pieces.map((p) => p.len); eq([l.length, new Set(l).size], [3, 2], 'two lengths and not three, though the longest is longer for it'); }
  eq(whys(layCover({ ring: rect(1008, 12500), supports: lines([0, 5000, 10000, 12000], 1008), shape: R101, rules: { max: 12000, min: 3000 } })), [], 'no sheet under the shortest when there is another way');
  eq(whys(layCover({ ring: rect(1008, 12500), supports: lines([12000], 1008), shape: R101, rules: { max: 12000, min: 3000 } })), ['short'], '… and it is said when there is none');
}

// ---- a side wall, 60 by 6 m, a door from 13,000 to 17,000, 4,500 high ----
{
  const ring = rect(60000, 6000), door = rect(4000, 4500, 13000), sup = lines([100, 1500, 3000, 4600, 5900], 60000).flatMap((q) => (q.s < 4500 ? [{ ...q, u1: 13000 }, { ...q, u0: 17000 }] : [q])), r = layCover({ ring, holes: [door], supports: sup, shape: R101, rules: { max: 12000 } });
  const cut = r.pieces.filter((p) => p.len < 5000), notched = r.pieces.filter((p) => p.notches.length);
  eq([cut.length, cut.every((p) => p.s0 === 4500 && p.kind === 'whole'), notched.map((p) => p.notches[0].u1 - p.notches[0].u0)], [3, true, [104, 872]], 'the door cuts 5 columns: 3 whole ones and 2 with a notch of 104 and 872');
  eq(r.problems, [], 'and the areas add up'); ok(notched.every((p) => !p.site && p.len === 6000), 'a notch leaves the sheet as long as it was'); covers(r, ring, [door], 'the wall');
  const sm = layCover({ ring: rect(5040, 6000), holes: [rect(300, 300, 1100, 2000)], supports: lines([100, 5900], 5040), shape: R101, rules: { siteHole: 400 } }); eq([sm.pieces[1].notches[0].site, sm.pieces[1].area, sm.problems], [true, 1008 * 6000, []], 'a small hole is cut on site: the sheet is counted whole');
  eq(countFix({ laid: r, supports: sup, shape: R101, fix: { ends: 4, field: 4, stitch: 600 } }).support.rows, 60 * 5 - 3 * 3, 'no screws where the door is');
  eq(countFix({ laid: r, supports: lines([100, 1500, 3000, 4600, 5900], 60000), shape: R101, fix: { ends: 4, field: 4 } }).support.n, 59 * 5 * 4 + 5 * 3 - 3 * 3 * 4 - 3 * 3, '… and fewer where a notch takes part of the sheet');
  const d = layCover({ ring: rect(3024, 9000), holes: [rect(1008, 2000, 1008, 3000)], supports: lines([0, 2900, 5100, 9000], 3024), shape: R101 }); eq(d.pieces.filter((p) => p.col === 2).map((p) => [p.key, p.s0, p.s1]), [['2.1', 0, 3000], ['2.2', 5000, 9000]], 'a hole as wide as the sheet divides it');
}

// ---- slanted ----
{
  const ring = [[0, 0], [10080, 0], [10080, 3000], [0, 8000]], r = layCover({ ring, supports: lines([100, 1500, 2900], 10080), shape: R101, rules: { step: 5 } });
  near(r.area.covered, 10080 * 5500, 1, 'a slanted side: the areas add up'); eq([r.problems, r.pieces.every((p) => p.site), r.pieces[0].order, r.pieces[1].order], [[], true, 8000, 7500], '… each sheet as long as its longest side, cut on site'); covers(r, ring, [], 'the slanted one');
  const gable = layCover({ ring: [[0, 0], [20160, 0], [20160, 4000], [10080, 5500], [0, 4000]], supports: lines([100, 2000, 3900], 20160), shape: R101 }); eq([gable.pieces.length, gable.problems], [20, []], 'an end wall with its peak'); near(gable.pieces[9].len, 5500, 0.01, '… the highest ones reach it'); near(gable.pieces[10].len, 5500, 0.01, '… on both sides');
  const bay = (u) => [[0, 0], [1008, 0], [1008, 9000], [0, 9000], [0, 6000], [u, 6000], [u, 3000], [0, 3000]], n = (P) => layCover({ ring: P, supports: lines([100, 2900, 6100, 8900], 1008), shape: R101 });
  eq([n(bay(900)).pieces.length, n(bay(900)).problems], [1, []], 'an edge that comes in leaves one sheet with a piece out'); eq(layCover({ ring: [[0, 0], [2016, 0], [2016, 9000], [0, 9000], [0, 6000], [1008, 6000], [1008, 3000], [0, 3000]], supports: lines([100, 2900, 6100, 8900], 2016), shape: R101 }).pieces.map((p) => p.key), ['1.1', '1.2', '2.1'], 'one that goes out of the strip and comes back is two sheets');
  const hip = layCover({ ring: [[0, 0], [8000, 0], [0, 8000]], supports: [500, 3000, 6000].map((s) => ({ s, u0: 0, u1: 8000 - s })), shape: R101, rules: { max: 5000, lap: 200 } }); eq(whys(hip), [], 'at a hip a purlin has to cross only what is there'); near(hip.area.covered, 32e6, 1, '… and the areas add up');
  eq(layCover({ ring: rect(2016, 6000).reverse(), supports: lines([100], 2016), shape: R101 }).problems, [], 'either way round'); near(areaOf(outlineWith(rect(1000, 1000), { eave: 50, ridge: 20, left: 10, right: 5 })), 1015 * 1070, 0.01, 'each edge by what its side says');
}
for (const x of [null, [], [[0, 0], [1, 1]], [[0, 0], [NaN, 0], [1, 1]], rect(0, 5)]) eq(whys(layCover({ ring: x, shape: R101 })), ['what'], 'no edge: ' + JSON.stringify(x));
eq([whys(layCover({ ring: rect(1e9, 10), shape: R101 })), whys(layCover({ ring: rect(10, 10), shape: SHAPES.C78 }))], [['what'], ['what']], 'more columns than anybody lays; no cover typed');

// ---- a deck: a bay of 30 ft with a beam each 10 ft ----
{
  const FT = 304.8, C2 = SHAPES.C2, ft = (l) => l.map((v) => v * FT), beams = lines(ft([0, 10, 20, 30]), 30 * FT, 0, { width: 165 }), rules = { ends: 'butt', bearing: 50, max: 40 * FT, spans3: true }, r = layCover({ ring: rect(30 * FT, 30 * FT), supports: beams, shape: C2, rules });
  eq([r.pieces.length, r.pieces.every((p) => p.kind === 'whole' && p.spans === 3), r.problems], [10, true, []], 'a deck bay of 30 by 30 ft: 10 sheets of 30 ft');
  eq(countFix({ laid: r, supports: beams, shape: C2, ends: 'butt', deck: { pattern: '36/7', sideEvery: 914.4 } }).support.n, 244, '10 sheets of 36/7 on 4 beams: 61 on each, the shared rib once');
  const long = ft([0, 10, 20, 30, 40, 50, 60]), z = layCover({ ring: rect(30 * FT, 60 * FT), supports: lines(long, 30 * FT, 0, { width: 165 }), shape: C2, rules: { ...rules, max: 25 * FT } });
  ok(z.joints.length === 20 && z.joints.every((q) => long.some((s) => Math.abs(s - q.s) < 0.01)), '25 ft at the most: every joint on a beam');
  eq(whys(layCover({ ring: rect(30 * FT, 60 * FT), supports: lines(long, 30 * FT, 0, { width: 90 }), shape: C2, rules: { ...rules, max: 30 * FT } })), ['narrow'], 'a flange under two bearings');
  const two = (spans3) => layCover({ ring: rect(914.4, 40 * FT), supports: lines(ft([0, 4, 8, 12, 19, 30, 40]), 914.4), shape: C2, rules: { ...rules, spans3, max: 30 * FT } }).pieces.map((p) => p.spans);
  eq([two(false), two(true)], [[4, 2], [3, 3]], 'a deck goes over three spans or more where it can, though one sheet is longer for it');
  const joint = layCover({ ring: rect(914.4, 60 * FT), supports: lines(long, 914.4), shape: C2, rules: { ...rules, max: 30 * FT } }); eq(countFix({ laid: joint, supports: lines(long, 914.4), shape: C2, ends: 'butt', deck: { pattern: '36/4' } }).support.n, 8 * 4, 'a butt joint is two rows');
}
eq([spacesOf('36/7'), spacesOf('24/4'), spacesOf('x'), spacesOf('36/1'), spacesOf([0, 150, 300])], [6, 3, null, null, 2], 'patterns'); eq([stitches(0, 1500, [0, 1500], 600), stitches(0, 1200, [0, 1200], 600), stitches(0, 100, [], 600)], [4, 3, 1], 'never farther apart than what was typed');
{ const sup = lines([100, 2000, 4000, 5900], 9144), r = layCover({ ring: rect(9144, 6000), supports: sup, shape: SHAPES.PBR }), f = countFix({ laid: r, supports: sup, shape: SHAPES.PBR, fix: proposed(SHAPES.PBR).fix }); eq([f.support.ends, f.support.field], [120, 60], 'PBR: 6 at the ends and 3 between'); }

// ---- many ----
{ const t0 = performance.now(), many = Array.from({ length: 80 }, (_, i) => 200 + i * 1250), r = layCover({ ring: [[0, 0], [300000, 0], [300000, 100500], [0, 100000]], supports: lines(many, 300000), shape: R101, rules: { max: 12000, lap: 200, step: 5 } }), ms = performance.now() - t0; eq(r.problems, [], 'a very large slanted surface'); ok(ms < 8000, `… in good time (${Math.round(ms)} ms)`); console.log(`(${r.pieces.length} sheets in ${Math.round(ms)} ms)`); }

console.log(`test-detailcraft-cover-lay: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
