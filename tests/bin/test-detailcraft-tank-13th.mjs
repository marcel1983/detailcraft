#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-tank-13th.mjs — a tank to API 650, 13th edition (March 2020, Errata 1), against figures worked out by hand, each written out beside its test: the shell with the least thickness of its lowest
 * course and what one course may be under another (5.6.1), the bottom and the annular plates (5.4, 5.5), the weld at the foot (5.1.5.7), the top angle (5.1.5.9, 5.9), Annexes A and J; the 10th edition beside it
 * where they differ; tanks of 3, 9, 12 and 20 m with both, in metric and in inch plates. DOM-free.
 *   node bin/test-detailcraft-tank-13th.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = process.env.TANK_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const { calcTank } = await load('tank/calc.js'), V = await load('tank/values.js'), R = await load('tank/report.js'), I = await load('i18n.js'), { ringTable } = await load('tank/ring13.js'), { ringWidthStep } = await load('tank/formulas.js');
let pass = 0, fail = 0; const ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (x !== '' ? ' — ' + x : '')); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, JSON.stringify(a) + ' is not ' + JSON.stringify(b)), near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m, a + ' is not ' + b);
const IN = 25.4, FT = 304.8, N = 'api650-13', O = 'api650-10', INCH = [3, 4, 5, 6, 7, 8, 9, 10].map((n) => n * IN / 16), SI = [5, 6, 8, 10, 12, 14, 16, 18, 20];
const run = (o) => { const r = calcTank(o); if (!r.ok) throw Error(JSON.stringify(r.problems)); return r; }, codes = (o) => { const r = calcTank(o); return r.ok ? [] : r.problems.map((p) => p.code); }, notes = (p) => p.notes.map((n) => n.code), by = (c) => c.fails.map((f) => f.by);
/** D in mm, n courses of 2400 each; `ts` what is typed, `mat` one steel or one by course. */
const tank = (D, n, o = {}, ts = [], mat = 'A36') => ({ code: N, dia: D, units: 'si', liquid: { G: 1, ca: 0 }, courses: Array.from({ length: n }, (_, i) => ({ h: o.h ?? 2400, mat: Array.isArray(mat) ? mat[i] : mat, t: ts[i] ?? null })), stock: { ts: INCH }, ...o });
const needs = (r) => r.courses.map((c) => Math.round(c.need * 1000) / 1000), buys = (r) => r.courses.map((c) => (c.plate === null ? null : Math.round(c.plate * 100) / 100));

console.log('the 12 m tank, 7.2 m high');
{ // 4.9 x 12 x 6.9 = 405.72; / 160 = 2.536; / 171 = 2.373
  const h = { h: 1800 }, r = run(tank(12000, 4, h)), old = run(tank(12000, 4, { ...h, code: O }));
  near(r.courses[0].design, 2.5358, 1e-3, 'liquid'); near(r.courses[0].test, 2.3726, 1e-3, 'test'); eq(needs(r), [6, 5, 5, 5], 'the lowest course needs 6'); eq(needs(old), [5, 5, 5, 5], 'the 10th edition: 5');
  eq(buys(r), [6.35, 4.76, 4.76, 4.76], 'the plates'); eq(buys(old), [4.76, 4.76, 4.76, 4.76], 'the 10th'); ok(notes(r.courses[0]).includes('low'), 'said why'); ok(notes(r.courses[1]).includes('approve') && r.courses[1].notes.find((n) => n.code === 'approve').ref.clause === '5.3.5', '3/16 for 5: the purchaser approves'); ok(r.confirm.includes('approve'), 'and it is in the list to confirm');
  eq(buys(run(tank(12000, 4, { ...h, stock: { ts: SI } }))), [6, 5, 5, 5], 'metric plates'); eq(by(run(tank(12000, 4, h, [4.7625, 4.7625, 4.7625, 4.7625])).courses[0]), ['least'], 'a first course of 3/16 is short');
  eq(needs(run(tank(12000, 4, { ...h, method: 'appA', E: 0.85 }))), [6, 5, 5, 5], 'Annex A: the same table'); ok(notes(run(tank(12000, 4, { ...h, method: 'appA', E: 0.85 })).courses[0]).includes('low-appA'), 'and told that it is our reading');
}
console.log('least thickness, limits');
{ for (const [D, a, b] of [[3200, 5, 5], [3201, 6, 5], [14999, 6, 5], [15000, 6, 6], [35999, 6, 6], [36000, 8, 8]]) { const r = run(tank(D, 2)); eq(r.courses.map((c) => c.least.mm), [a, b], D + ' mm'); }
  for (const [D, a, b] of [[10.5, 3, 3], [10.6, 4, 3], [49.9, 4, 3], [50, 4, 4], [120, 5, 5]]) { const r = run(tank(D * FT, 2, { units: 'us' })); eq(r.courses.map((c) => Math.round(c.least.mm / IN * 16)), [a, b], D + ' ft'); }
  const j = (D, units = 'si') => run(tank(D, 2, { method: 'shop', E: 0.7, units })).courses.map((c) => Math.round(c.least.mm * 1e3) / 1e3); eq(j(3000), [4.8, 4.8], 'Annex J, 3 m'); eq(j(3300), [6, 6], 'Annex J, 3.3 m'); eq(j(3300, 'us'), [5.994, 5.994], '0.236 in.');
  eq(codes(tank(61100, 2)), ['dia-api'], 'the one-foot method ends at 61 m'); eq(codes(tank(61000, 2)), [], '61 m is in'); eq(codes(tank(6100, 2, { method: 'shop', E: 0.7 })), ['dia-shop'], 'Annex J at 6 m'); eq(codes(tank(12000, 2, { method: 'appA', E: 0.6 })), ['E-appA'], 'the two efficiencies of Annex A');
  eq(by(run(tank(12000, 2, { method: 'appA', E: 0.85 }, [13, 6])).courses[0]), [], 'Annex A to 13 mm'); eq(by(run(tank(12000, 2, { method: 'appA', E: 0.85 }, [13.5, 6])).courses[0]), ['appA-limit'], 'not 13.5'); const thick = run(tank(5000, 2, { method: 'shop', E: 0.7 }, [14, 6])).courses[0]; eq(by(thick), [], 'Annex J over 13 mm: not refused'); ok(notes(thick).includes('shop-thick'), 'but told');
  const n8 = run(tank(40000, 2, {}, [7.9375, 7.9375])).courses[1]; eq(by(n8), [], '5/16 for 8 mm'); ok(notes(n8).includes('approve-none'), 'the clause does not name it: ask');
}
console.log('steels of this edition');
{ // 4.9 x 20 x 11.7 = 1146.6
  const c = (m, o = {}) => run(tank(20000, 5, o, [], m)).courses[0], s = c('S355J2'); near(s.design, 1146.6 / 188, 1e-9, 'S355J2, liquid 6.099'); near(s.test, 1146.6 / 201, 1e-9, 'test 5.704'); eq(by(run(tank(20000, 5, {}, [6, 6, 6, 6, 6], 'S355J2')).courses[0]), ['design'], 'a plate of 6 is short');
  near(c('E 355 C', { code: O }).design, 1146.6 / 196, 1e-9, 'the 10th: 5.850'); near(c('E 355 C').design, 1146.6 / 188, 1e-9, 'the old name gets the figures of now'); ok(notes(c('E 355 C')).includes('steel-was'), 'and it is told');
  const j = c('S275J0'); near(j.design, 1146.6 / 164, 1e-9, 'S275J0 6.991'); near(j.test, 1146.6 / 176, 1e-9, '6.515'); near(c('S275J0+N').design, 1146.6 / 164, 1e-9, '+N is how it is delivered');
  eq(c('S275JR').why, 'steel-unknown', 'S275JR needs its strengths'); const jr = c('S275JR', { steels: [{ name: 'S275JR', fy: 275, fu: 410 }] }); eq([jr.Sd, jr.St], [157, 171], 'and gets no more than grade 250'); ok(notes(jr).includes('jr'), 'told');
  eq(c('S355J2', { code: O }).why, 'steel-unknown', 'the 10th edition does not know S355J2'); eq(V.findSteel('S355J2', O), null, 'not by its name either'); near(c('A573-70').design, 1146.6 / 193, 1e-9, 'A573-70 as before');
}
console.log('a course under another one');
{ const f = (lo, up, m = 'A36') => run(tank(8000, 2, {}, [lo, up], m)).courses[0];
  eq(by(f(6.35, 8)), [], '8 on 6.35: 0.83 of 1.6 mm'); ok(notes(f(6.35, 8)).includes('above-practice'), 'told'); eq(by(f(6, 10)), [], '10 on 6: 2.0 of 2.0'); ok(notes(f(6, 10)).includes('taper'), 'and it is tapered'); eq(by(f(6, 11)), ['step'], '11 on 6: 2.5 of 2.2'); eq(by(f(12, 20)), ['step'], '20 on 12: 4 of 3 mm');
  // A283 C on A36, 20 m, five courses: 4.9 x 20 x (9.6 - 0.3) = 911.4 / 137 = 6.652 for the second; the first course of A36 1146.6 / 160 = 7.166; with a thinner need below, the first may not be under what the second needs
  const r = run(tank(20000, 5, { given: { Sd: null } }, [7.2, 6.7, 6, 6, 6], ['A36', 'A283 C', 'A36', 'A36', 'A36'])); eq(by(r.courses[0]), [], 'over what the upper one needs'); const w = run(tank(20000, 5, {}, [6.2, 6.7, 6, 6, 6], ['S355J2', 'A283 C', 'A36', 'A36', 'A36'])).courses[0]; eq(by(w), ['above'], 'a strong plate of 6.2 under a weak one that needs 6.652'); near(w.fails[0].short, 911.4 / 137 - 6.2, 1e-9, 'short by 0.452');
}
console.log('annular plates: when, how thick, how wide');
{ const ring = (o = {}) => ({ t: 6.35, in: 9300, out: 10060, mat: 'A36', ...o }), T = (t1, o = {}, m = 'S355J2', code = N) => run(tank(20000, 5, { ring: ring(), bottom: { t: 6, kind: 'lap', out: 9360 }, ...o, code }, [t1, 6, 6, 6, 6].map((t, i) => (i ? t : t1)), [m, 'A36', 'A36', 'A36', 'A36']));
  const a = T(6.35); near(a.ring.steps[0].res[1], 1146.6 / 6.35, 1e-6, '180.6 MPa'); eq([a.ring.own, a.ring.need, a.ring.rows[0].need, a.ring.rows[0].ok], [false, 6, 600, true], 'asked for; 6 mm; 600 mm wide'); ok(notes(run(tank(20000, 5, { bottom: { t: 6, kind: 'lap' } }, [6.35], 'S355J2')).ring).includes('ring-must'), 'without them: told');
  // 171.5 MPa: over the 171 of this edition, under the 172 of the 10th
  const m = 1146.6 / 171.5; eq(T(m, {}, 'A573-70').ring.own, false, 'this edition: asked for at 171.5 MPa'); ok(notes(T(m, { ring: null }, 'A573-70', O).ring).some((n) => n.startsWith('ring-free')), 'the 10th: not');
  const own = T(8, { ring: ring({ t: 6, in: 9700 }), bottom: { t: 6, kind: 'lap', out: 9760 } }); eq([own.ring.own, own.ring.need, own.ring.rows[0].ok, own.ring.rows[0].free], [true, 6, null, true], '143.3 MPa: not asked for, so they are bottom plates and their width is not judged'); ok(own.ring.status === 'enough' && !own.summary.pieces, 'and nothing is wrong');
  const L = (sys, tb, Fy, H, G) => ringWidthStep({ sys, tb, H, G, Fy, Y: V.RING_W[N].Y[sys], ref: null });
  near(L('si', 10, 250, 12000, 1).mm, 651.8, 0.1, '2 x 10 x sqrt(250 / (2 x 0.00981 x 12)) = 651.7'); near(L('si', 8, 250, 12000, 0.9).mm, 549.6, 0.1, 'G 0.9: 549.6'); near(L('si', 10, 345, 14630, 1).mm, 693.4, 0.1, 'Fy 345, 14.63 m: 693.4'); near(L('si', 10, 250, 12000, 1.4).mm, 651.8, 0.1, 'G is taken as 1 at most'); near(L('us', IN, 36000, FT, 1).res[1], 407.6, 0.1, 'US: 407.6 tb / sqrt(H G)');
  const W = (o) => run(tank(20000, 6, { h: 2438, ring: ring({ t: 10, ...o }), bottom: { t: 6, kind: 'lap', out: 9360 } }, [6.7, 6, 6, 6, 6, 6], ['S355J2', 'S355J2', 'A36', 'A36', 'A36', 'A36'])).ring; near(W({ mat: 'S355J2' }).rows[0].need, 703.4, 0.2, 'their own steel, 10 mm of S355: Fy 355, 14.628 m'); eq(notes(W({ mat: '' })).includes('ring-steel'), true, 'without their steel: asked for'); eq(W({ mat: '' }).rows[0].ok, null, 'and not judged');
  // 4.9 x 20 x 11.7 = 1146.6; x 1.2 / (9.525 - 2) = 182.8; / 9.525 = 120.4
  const c = T(9.525, { liquid: { G: 1.2, ca: 2 }, ring: ring({ t: 8 }), bottom: { t: 8, kind: 'lap', out: 9360 } }, 'A573-70').ring; eq(c.own, true, 'water test 120.4: not asked for');
  const v = { code: N, units: 'si' }, u = { code: N, units: 'us' }; eq([ringTable(v, 7.5, 182.8), ringTable(v, 9.5, 120.4)], [6, 6], 'the table: 6 and 6'); eq([ringTable(v, 20, 193.1), ringTable(v, 20, 173.8), ringTable(v, 45, 250), ringTable(v, 46, 100), ringTable(v, 19, 251)], [7, 6, 19, null, null], 'its rows and columns'); eq([ringTable(u, 0.75 * IN, 27000), ringTable(u, 1.5 * IN, 32001)].map((x) => Math.round(x / IN * 1e4) / 1e4), [0.236, 0.6875], 'US');
  // 40 m x 20 m, G 0.9: 4.9 x 40 x 19.7 = 3861.2; / 20 = 193.1; x 0.9 / 20 = 173.8
  const big = (G, h) => run(tank(40000, 8, { h, liquid: { G, ca: 0 }, ring: { t: 8, in: 19000, out: 20100, mat: 'A573-70' }, bottom: { t: 6, kind: 'lap', out: 19100 } }, [20, 18, 16, 14, 12, 10, 8, 8], 'A573-70')).ring, b = big(0.9, 2500);
  eq(b.reads.map((q) => q.v), [6, 7], 'liquid 6, water test 7'); eq(b.need, 7, 'the greater one'); near(b.reads[1].S, 193.06, 0.01, '193.1 MPa'); ok(notes(b).includes('ring-read') && notes(b).includes('ring-soil'), 'both readings are told'); const hi = big(1.2, 2500); eq([hi.status, hi.need], ['unsaid', null], '24 m of H x G: not said'); ok(notes(hi).includes('ring-high'), 'and why');
}
console.log('bottom, weld at the foot, top');
{ const B = (o = {}, t = 6.35, code = N) => run(tank(12000, 3, { bottom: { t: 6, kind: 'butt', out: 6055 }, foot: { in: 6, out: 6 }, ...o, code }, [t, 6, 6])), f = B().bottom.rows[0]; eq([f.id, f.need, f.ok], ['face', 50, true], '50 mm from the face'); near(f.has, 6055 - 6000 - 3.175, 1e-6, '6055 - 6003.175'); eq(B({ bottom: { t: 6, kind: 'butt', out: 6053 } }).bottom.rows[0].ok, false, '6053 is narrow (6053.2)'); eq(B({ bottom: { t: 6, kind: 'butt', out: 6035 } }, 6.35, O).bottom.rows[0].ok, true, 'the 10th: 25 mm past the weld, 6034.2');
  const j = run(tank(4000, 2, { method: 'shop', E: 0.7, bottom: { t: 6, kind: 'butt', out: 2035 }, foot: { in: 6, out: 6 } }, [6, 6])).bottom; eq([j.rows[0].id, j.rows[0].need, j.rows[0].ok], ['beyond', 25, true], 'Annex J: 25 mm past the weld'); eq(B({ bottom: { t: 5, kind: 'butt', out: 6055 } }).bottom.status, 'short', '5 mm is short of 6'); near(B({ units: 'us', bottom: { t: null, kind: 'butt', out: 6060 } }).bottom.need, 0.236 * IN, 1e-9, '0.236 in.');
  const foot = (t, rt, w = 6) => run(tank(20000, 2, { ring: { t: rt, in: 9200, out: 10080, mat: 'A36' }, bottom: { t: 6, kind: 'lap', out: 9360 }, foot: { in: w, out: w } }, [t, 8])).foot; eq([foot(20, 13, 13).status, foot(20, 13, 13).groove === undefined], ['enough', true], '13 mm: fillets'); const g = foot(20, 16); eq([g.status, g.groove], ['groove', { leg: 8, depth: 8 }], '16 on 20: a groove of 8 and a leg of 8'); eq(foot(20, 13.5).status, 'groove', '13.5 too'); eq(foot(20, 13, 12).status, 'short', 'as large as the thinner plate: 12 is short of 13'); eq(foot(20, 13, 14).status, 'over', '14 is over 13');
  const top = (D, roof, units, t, up) => run(tank(D, 2, { units, roof: { kind: roof }, top: { a: 65, b: 65, t: 6, at: 'edge', up } }, [6, t])).top, ang = (p) => [p.angle.leg, p.angle.t].map((x) => Math.round(x * 100) / 100); eq(ang(top(11000, 'supported', 'si', 6)), [50, 5], '11 m: 50 x 5'); eq(ang(top(11001, 'supported', 'si', 6)), [50, 6], 'to 18 m: 50 x 6'); eq(ang(top(20000, 'supported', 'si', 6)), [75, 10], 'over: 75 x 10'); eq(ang(top(40 * FT, 'supported', 'us', 6)), [50.8, 6.35], 'US, 40 ft'); eq(top(20000, 'supported', 'si', 6).status, 'short', '65 x 65 x 6 is small there');
  eq([V.CURB[N].thin, V.CURB[N].thick, V.OPEN_ANGLE[N]], [[[65, 2.5], [6, 3 / 16]], [[75, 3], [6, 1 / 4]], [[65, 2.5], [6, 1 / 4]]], 'the curb and the open top');
}
console.log('corrosion of the bottom, Annex J (both editions)');
for (const code of [N, O]) { const r = run(tank(4000, 2, { code, method: 'shop', E: 0.7, liquid: { G: 1, ca: 1 }, bottom: { t: 6.35, kind: 'butt', out: 2050 } }, [6.35, 6.35])).bottom; eq([r.CA, r.status], [0, 'enough'], code + ': an allowance without a place is for the shell alone'); ok(notes(r).includes('ca-shop'), code + ': told'); eq(run(tank(4000, 2, { code, method: 'shop', E: 0.7, liquid: { G: 1, ca: 1 }, bottom: { t: 6.35, ca: 1, kind: 'butt', out: 2050 } }, [6.35, 6.35])).bottom.status, 'short', code + ': typed for the bottom, it counts'); eq(run(tank(4000, 2, { code, liquid: { G: 1, ca: 1 }, bottom: { t: 6.35, kind: 'butt', out: 2050 } }, [6.35, 6.35])).bottom.CA, 1, code + ': the other methods as before'); }

console.log('3, 9, 12 and 20 m, both editions, metric and inch plates');
{ // 4.9 D (H - 0.3) / 160 of the first course: 3 m x 4.8: 0.413; 9 m x 7.2: 1.902; 12 m x 9.6: 3.418; 20 m x 12: 7.166 (test, / 171: 6.705); second course of 20 m: 98 x 9.3 / 160 = 5.696
  for (const [D, n, td, si, inch, siO, inchO] of [
    [3000, 2, 0.413, [5, 5], [3, 3], [5, 5], [3, 3]], [9000, 3, 1.902, [6, 5, 5], [4, 3, 3], [5, 5, 5], [3, 3, 3]], [12000, 4, 3.418, [6, 5, 5, 5], [4, 3, 3, 3], [5, 5, 5, 5], [3, 3, 3, 3]], [20000, 5, 7.166, [8, 6, 6, 6, 6], [5, 4, 4, 4, 4], [8, 6, 6, 6, 6], [5, 4, 4, 4, 4]]])
    for (const [code, a, b] of [[N, si, inch], [O, siO, inchO]]) { const r = run(tank(D, n, { code, stock: { ts: SI } })); near(r.courses[0].design, td, 1e-3, `${D} ${code}: liquid`); eq(buys(r), a, `${D} ${code}: metric`); eq(run(tank(D, n, { code })).courses.map((c) => Math.round(c.plate / IN * 16)), b, `${D} ${code}: sixteenths`); }
  // US figures: 2.6 x 65.617 (39.37 - 1) / 23200 = 0.28215 in. for 20 m x 12 m
  near(run(tank(20000, 5, { units: 'us' })).courses[0].design / IN, 2.6 * (20000 / FT) * (12000 / FT - 1) / 23200, 1e-9, 'US formula'); eq(run(tank(20000, 5, { units: 'us' })).courses.map((c) => Math.round(c.plate / IN * 16)), [5, 4, 4, 4, 4], 'US plates');
}
console.log('the report');
for (const lang of ['en', 'es-MX', 'es-ES']) {
  I.init({ locale: lang, strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang', lang + '.json'), 'utf8')) }); const of = (o) => JSON.stringify(R.tankTables(run(o), { t: I.t })), full = tank(20000, 5, { liquid: { G: 1, ca: 1 }, steels: [{ name: 'S275JR', fy: 275, fu: 410 }], ring: { t: 8, in: 9200, out: 10080, mat: 'S355J2' }, bottom: { t: 8, kind: 'lap', out: 9360 }, foot: { in: 6, out: 6 }, roof: { kind: 'supported' }, top: { a: 80, b: 80, t: 10, at: 'edge' } }, [6.35, 8], ['S355J2', 'S275JR', 'E 275 C', 'A36', 'A36']);
  for (const [k, o] of Object.entries({ full, shop: tank(4000, 2, { method: 'shop', E: 0.7, roof: { kind: 'supported' }, liquid: { G: 0.9, ca: 1 }, bottom: { t: 14, kind: 'lap' } }, [14, 14]), appA: tank(9000, 2, { method: 'appA', E: 0.7, liquid: { G: 0.8, ca: 0 }, bottom: { t: 14, kind: 'butt' } }, [14, 6]), us: { ...full, units: 'us' }, high: tank(40000, 10, { liquid: { G: 1.2, ca: 0 }, ring: { t: 20, in: 19000, out: 20100, mat: 'X' }, bottom: { t: 6, kind: 'lap', out: 19100 }, foot: { in: 6, out: 6 } }, [40], 'A573-70') })) {
    const s = of(o); ok(!/gen\.tank|undefined|NaN|\{[a-z]+\}/i.test(s), `${lang} ${k}: every text is there`, (s.match(/.{60}(gen\.tank|undefined|NaN|\{[a-z]+\}).{40}/i) || [''])[0]); ok(!/(?<![\d.])3\.6\.|10th|10\.ª|[Aa]ppendix|[Aa]péndice/.test(s.replace(/[^"]*(name of the 10th|nombre de la 10)[^"]*/g, '')), `${lang} ${k}: nothing of the 10th edition`, (s.match(/.{60}((?<![\d.])3\.6\.|10th|10\.ª|[Aa]ppendix|[Aa]péndice).{40}/) || [''])[0]); ok(/2020/.test(s) && /(Errata|errata) 1/.test(s), `${lang} ${k}: edition and errata`);
  }
}
console.log(`${fail ? 'FAILED' : 'ok'} tank, 13th edition: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
