#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-aisc-welded.mjs — beam flanges welded to the column, its stiffeners and doublers (app/aisc/kinds-welded.js, stiffeners.js) to ANSI/AISC 360-22, against sums worked
 * out by hand here, in kip and in., from the Manual's sizes: a W18x50 on a W10x49, 250 kip-ft; the web filleted to its plate; a beam at the column's web; and that what does not count is not counted.
 *   node bin/test-detailcraft-aisc-welded.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const APP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Model, starterState } = await load('model.js'), { build } = await load('build.js'); await load('conn-all.js');
const X = await load('aisc/check.js'), K = await load('conn-kinds.js'), S = await load('aisc/solved.js'), { cleanDesign } = await load('conn-design.js'), { IN, KIP } = await load('aisc/strength.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } };
const near = (a, b, m, tol = 0.01) => ok(Number.isFinite(a) && Math.abs(a - b) <= tol * Math.abs(b), m + ': ' + a + ' for ' + b);
const KIN = KIP * IN, kNm = (kipin) => kipin * KIN / 1e6, kN = (k) => k * KIP / 1e3;
/** A model from members and one connection; turn: about the vertical, degrees; flip: mirrored across the xz plane. */
function joint(members, conn, { turn = 0, flip = false, design = {} } = {}) {
  const m = new Model(starterState()), ids = {}, c = Math.cos(turn * Math.PI / 180), s = Math.sin(turn * Math.PI / 180), P = ([x, y, z]) => { const v = flip ? -y : y; return [x * c - v * s + 1234, x * s + v * c - 777, z]; };
  for (const [k, o] of Object.entries(members)) m.change('m', (tx) => { ids[k] = tx.addMember({ material: 'A992', ...o, start: P(o.start), end: P(o.end), ...(o.type === 'column' ? { rotation: (flip ? -1 : 1) * (o.rotation || 0) + turn } : {}) }); });
  const list = Array.isArray(conn) ? conn : [conn]; let id;
  for (const q of list) m.change('c', (tx) => { const { refs, starts, braces, ...rest } = q, raw = { ...rest, ...Object.fromEntries(Object.entries(refs).map(([k, v]) => [k, ids[v]])), ...(braces ? { braces: braces.map(([k, end]) => ({ id: ids[k], end })) } : {}) }; id = tx.addConnection(starts ? K.newOne(tx.s, raw) : raw); tx.setConnFields(id, { design: { method: 'LRFD', thread: 'N', fexx: 482.633, deform: true, ...design } }); });
  const b = build(m.state), of = (i) => m.state.connections.find((x) => x.id === i);
  return { m, b, id, c: of(id), ids, check: (F, opt) => X.checkJoint(m.state, of(id), b, F, opt) };
}
const row = (r, id, place) => r.rows.find((q) => q.id === id && (!place || q.place === place) && q.status !== 'not-checked');
const kips = (r, id, place, want, m, tol) => { const q = row(r, id, place); near(q ? q.available / KIP : NaN, want, m, tol); };
const kipin = (r, id, place, want, m, tol) => { const q = row(r, id, place); near(q ? q.available / KIN : NaN, want, m, tol); };
const COL = { type: 'column', profile: 'W14X90', start: [0, 0, 0], end: [0, 0, 5000] }, beam = (profile, more = {}) => ({ type: 'beam', profile, start: [0, 0, 3000], end: [7000, 0, 3000], ...more });
const A572 = 'A572 Gr 50', h34 = 13 / 16 * IN, h78 = 15 / 16 * IN, D34 = { boltD: 0.75 * IN, hole: h34 };

const open = (r, why) => r.rows.some((q) => q.status === 'not-checked' && q.why === why), input = (q, name) => q?.inputs.find(([k]) => k === name)?.[1];
const HSS = (profile, more = {}) => ({ type: 'column', profile, material: 'A500 Gr C', start: [0, 0, 0], end: [0, 0, 5000], ...more }), refs = { beam: 'b', column: 'c' };

const at = (params, F, { col = 'W10X49', bm = 'W18X50', design = { pr: 0 }, more = {}, turn = 0, flip = false } = {}) => { const J = joint({ c: { ...COL, profile: col, ...more }, b: beam(bm) }, { refs, type: 'moment', end: 'start', params: { flangeJoin: 1, weld: 8, ...params } }, { design, turn, flip }); return { J, r: J.check(F) }; };
const mm = (v) => v * IN, STIFF = { cstSides: 2, cstT: 12.7, cstClip: 20, cstWeld: 8 };

/* W10x49: d 10.0, tw 0.340, bf 10.0, tf 0.560, kdes 1.06, A 14.4 in.; W18x50: d 18.0, bf 7.50, tf 0.570, tw 0.355. A992: 50 and 65 ksi. M = 250 kip-ft.
 * The flange's force: 250 x 12 / (18.0 - 0.570) = 172.1 kip */
{ const { r } = at({}, { V: 150, M: kNm(3000) }), P = 172.1;
  near(row(r, 'flangeBending').required / KIP, P, 'the force of a flange', 0.002);
  kips(r, 'flangeBending', 'support', 88.2, 'J10-1: 0.9 (6.25)(50)(0.560)^2', 0.003);
  kips(r, 'webYielding', 'support', 99.8, 'J10-2: 1.0 (50)(0.340)(5 x 1.06 + 0.570)', 0.003);
  kips(r, 'webCrippling', 'support', 115.9, 'J10-4: 0.75 (0.80)(0.340)^2 [1 + 3 (0.570/10.0)(0.340/0.560)^1.5] sqrt(29000 x 50 x 0.560/0.340)', 0.003);
  kips(r, 'webBuckling', 'support', 129.7, 'J10-8: 0.9 (24)(0.340)^3 sqrt(29000 x 50) / (10.0 - 2 x 1.06)', 0.006);
  kips(r, 'panelZone', 'support', 91.8, 'J10-9: 0.9 (0.6)(50)(10.0)(0.340)', 0.004);
  ok(r.rows.filter((q) => q.status === 'fail').map((q) => q.id).join() === 'flangeBending,webYielding,webCrippling,webBuckling,panelZone' && r.summary.status === 'fail', 'the column alone does not hold: ' + r.rows.filter((q) => q.status === 'fail').map((q) => q.id)); }
/* The same with pairs of 1/2 in. A36 stiffeners, full depth, clips of 20 mm (0.787 in.). Each: (10.0 - 0.340)/2 = 4.83 in. wide, 8.88 in. long.
 * What is left to them: 172.1 - 88.2 = 83.9 kip pulled, 172.1 - 99.8 = 72.3 kip pushed */
{ const { r } = at(STIFF, { V: 150, M: kNm(3000) }), one = (id, place, want, need, what) => { const q = row(r, id, place); near(q?.available / KIP, want, what, 0.006); near(q?.required / KIP, need, what + ': the force on it', 0.006); };
  one('tensionYield', 'stiffener', 131.0, 83.9, 'J4-1: 0.9 (36)(2)(0.500)(4.83 - 0.787)');
  one('tensionRupture', 'stiffener', 175.9, 83.9, 'J4-2: 0.75 (58)(2)(0.500)(4.043)');
  one('compression', 'stiffener', 131.0, 72.3, 'J4-6 at the flange');
  one('weld', 'stiffener-flange', 170.1, 83.9, 'J2-4: 8 mm fillets both sides, 0.75 (0.6)(70)(1.5)(0.707)(0.315) x 4 x 4.043');
  one('weld', 'stiffener-web', 204.8, 83.9, 'J2-4 along the web: 0.75 (0.6)(70)(0.707)(0.315) x 4 x (8.88 - 2 x 0.787)');
  one('shearYield', 'stiffener', 157.8, 83.9, 'J4-3: 1.0 (0.6)(36)(2)(0.500)(7.306)');
  one('stiffColumn', 'stiffener', 250.1, 172.1, 'J4-6 with 25 tw = 8.5 in. of web: 0.9 (36)(2 x 4.83 x 0.500 + 8.5 x 0.340)');
  near(row(r, 'flangeBending').available / KIP, 88.2 + 131.0, 'the flange and the stiffeners together', 0.004); ok(row(r, 'flangeBending').note === 'stiffeners-add' && row(r, 'webYielding').status === 'ok', 'and it holds');
  near(row(r, 'stiffWidth').required / IN, 4.83 + 0.17, 'J10.8(a): width and half the web', 0.004); near(row(r, 'stiffWidth').available / IN, 2.5, 'a third of 7.50'); near(row(r, 'stiffThick').available / IN, Math.max(0.285, 4.83 / 16), 'J10.8(b)', 0.004);
  const w = at(STIFF, { V: 150, M: kNm(3000) }, { turn: 40, flip: true }).r; near(row(w, 'weld', 'stiffener-flange').available, row(r, 'weld', 'stiffener-flange').available, 'turned and mirrored, the same', 1e-6);
  const b = at(STIFF, { V: 150, M: kNm(3000) / 1.5 }, { design: { pr: 0, method: 'ASD' } }).r; near(row(b, 'tensionYield', 'stiffener').available / KIP, 131.0 / 0.9 / 1.67, 'ASD: Rn / 1.67', 0.006); near(row(b, 'tensionYield', 'stiffener').required / KIP, 172.1 / 1.5 - 88.2 / 0.9 / 1.67, 'and what is left to them', 0.01); }
/* what does not count */
{ const F = { V: 150, M: kNm(3000) }, one = at({ ...STIFF, cstSides: 1 }, F).r, short = at({ ...STIFF, cstLen: 130 }, F).r, top = at({ ...STIFF, cstAt: 1 }, F).r;
  ok(row(one, 'flangeBending').status === 'fail' && row(one, 'flangeBending').note === 'stiffeners-not', 'a stiffener on one side does not hold the flange (J10.1)');
  ok(row(short, 'webCrippling').status === 'fail' && row(short, 'webYielding').note === 'stiffeners-add', 'one over half of the depth: for yielding, not for crippling (J10.3)');
  ok(row(top, 'flangeBending').status === 'ok' && row(top, 'webCrippling').status === 'fail' && row(top, 'webCrippling').note === null, 'at the top only: nothing at the bottom');
  const none = at(STIFF, { V: 100, M: 60 }).r; ok(!row(none, 'tensionYield', 'stiffener') && row(none, 'flangeBending').note === null, 'nothing is left to them under a small moment'); }
/* A 10 mm (0.394 in.) A36 doubler, filleted all round with 8 mm: 0.394 x 36/50 = 0.283 in. of the column's steel */
{ const F = { V: 150, M: kNm(3000) }, r = at({ ...STIFF, dblT: 10, dblExt: 50, dblJoint: 0, dblWeld: 8 }, F).r;
  kips(r, 'panelZone', 'support', 168.3, 'J10-9: 0.9 (0.6)(50)(10.0)(0.340 + 0.283)', 0.005);
  const w = row(r, 'weld', 'weld-doubler'); near(w.required / w.available, 172.1 * 0.283 / 0.623 / 10.0 / (0.75 * 0.6 * 70 * 0.7071 * 0.315), 'the weld along each side takes the doubler\'s part of the shear: 7.82 kip/in. on 7.02', 0.01); ok(w.status === 'fail', 'which is too much for an 8 mm fillet');
  near(row(r, 'doublerThin').available, 72.1, 'G2-3: 1.10 sqrt(5.34 x 29000 / 36)', 0.003);
  ok(at({ ...STIFF, dblT: 12, dblExt: 50, dblJoint: 1 }, F).r.summary.status === 'ok', 'a groove welded one of 12 mm holds');
  const alone = at({ dblT: 12, dblExt: 50 }, F).r; ok(open(alone, 'doubler-web') && row(alone, 'flangeBending').status === 'fail', 'a doubler alone: what it adds for the web is not counted, and it does not hold the flange'); }
/* The web filleted to its plate: 280 x 100 x 10, the beam's end 6 mm off the column, 8 mm fillets on three sides, 150 kN at the column's face.
 * Lines: two of 94 and one of 280 = 468 mm; their middle from the face (2 x 94 x 53 + 280 x 100)/468 = 81.1 mm; M = 150 x 81.1 = 12.17 kN·m
 * Ip per mm of throat: Iy' = 280^3/12 + 2 x 94 x 140^2 = 5.514e6; Iz' = 2 [94^3/12 + 94 (53 - 81.1)^2] + 280 (100 - 81.1)^2 = 0.387e6
 * At a corner: fz = 150e3/468 + 12.17e6 x (81.1 - 6)/5.901e6 = 320.5 + 154.9; fy = 12.17e6 x 140/5.901e6 = 288.7: 556.2 N/mm over 5.657 mm = 98.3 MPa */
{ const { J, r } = at({ wWeb: 2, tabH: 280, tp: 10, width: 100, gauge: 0 }, { V: 150, M: 100 }, { col: 'W14X90' }), w = row(r, 'weld', 'weld-web'); ok(J.b.problems.length === 0, 'the plate filleted to the web: ' + J.b.problems.map((q) => q.text));
  near(w?.required, 98.3, 'the worst of the C of fillets, elastic', 0.01); near(w?.available, 0.75 * 0.6 * 482.633, 'its strength', 0.001); near(row(r, 'shearYield', 'plate').available, 0.6 * 248.2 * 280 * 10, 'the plate, gross', 0.002); ok(!row(r, 'boltShear') && r.assume.some(([k]) => k === 'erection-bolts') && r.summary.status === 'ok', 'the bolts only hold it: ' + r.rows.filter((q) => q.status !== 'ok').map((q) => q.id + q.why)); }
/* The web welded to the column between holes of 25 mm: 0.75 (0.6)(65)(0.355)(18.0 - 2 x 0.570 - 2 x 0.984) = 154.6 kip */
{ const r = at({ wWeb: 1, tabH: 385, width: 120, tabSlope: 0 }, { V: 150, M: 100 }, { col: 'W14X90' }).r; kips(r, 'shearRupture', 'beam-web', 154.6, 'the web, J4-4', 0.006); ok(!row(r, 'boltShear') && r.summary.status === 'ok', 'and no bolt: ' + r.rows.filter((q) => q.status !== 'ok').map((q) => q.id + q.why)); }
/* At the web of a W14x90 (d 14.0, tf 0.710, bf 14.5): a W16x36 (bf 6.99, tf 0.430, d 15.9), 100 kN·m: 100e6 / (15.47 x 25.4) = 254.5 kN on a plate of 15 mm */
{ const { J, r } = at({}, { V: 100, M: 100 }, { bm: 'W16X36', more: { rotation: 90 } }), { J: J14, r: q } = at({}, { V: 100, M: 100 }, { col: 'W14X90', bm: 'W16X36', more: { rotation: 90 } }); ok(J.b.problems.length === 0 && J14.b.problems.length === 0, 'built at the web'); void r;
  near(row(q, 'tensionYield', 'cont-plate').required, 254.5e3, 'the flange\'s force on the plate', 0.003); near(row(q, 'tensionYield', 'cont-plate').available, 0.9 * 248.2 * 6.99 * IN * 15, 'the plate over the flange\'s width', 0.003);
  near(row(q, 'flangePanel').available / KIP, 556, 'G6-1: 0.9 (0.6)(50)(2)(14.5)(0.710)', 0.003); const l = row(q, 'weld', 'weld-cont'); near(l.available, 0.75 * 0.6 * 482.633 * 0.7071 * 8 * 4 * (l.inputs.find(([k]) => k === 'l')[1]), 'four fillets on the column\'s flanges'); ok(l.inputs.find(([k]) => k === 'l')[1] > 150 && l.inputs.find(([k]) => k === 'l')[1] < 178, 'as long as the plate is on them'); ok(!row(q, 'panelZone') && !open(q, 'support-web'), 'no web panel there'); }
/* no force without a row, nothing passes unsaid */
for (const p of [{}, STIFF, { wWeb: 1, tabH: 385, width: 140 }, { wWeb: 2, tabH: 300 }]) for (const F of [{ V: 10 }, { N: 50 }, { M: 50 }, { H: 5 }]) { const r = at(p, F, { col: 'W14X90' }).r; ok(r.rows.some((q) => q.required > 0) || r.summary.status === 'not-checked', 'an answer for ' + JSON.stringify(F) + ' ' + JSON.stringify(p)); if (F.H) ok(open(r, 'force-h'), 'H is told'); }

console.log(`aisc-welded: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
