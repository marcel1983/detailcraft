#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-aisc-joints.mjs — whole connections of a model checked to ANSI/AISC 360-22 (app/aisc/check.js): the joints of the AISC Companion v16.0
 * built as models and compared limit state by limit state with the published values (kips, kip-in.; three significant figures, tolerance 1 % unless said);
 * then what every kind must keep to: the same answer turned and mirrored, no force let pass without a row, nothing "OK" with a line not checked.
 *   node bin/test-detailcraft-aisc-joints.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const APP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Model, starterState } = await load('model.js'), { build } = await load('build.js'); await load('conn-all.js');
const X = await load('aisc/check.js'), { kindTypes } = await load('conn-kinds.js'), { checkOf } = await load('aisc/kinds.js'), { IN, KIP } = await load('aisc/strength.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } };
const near = (a, b, m, tol = 0.01) => ok(Number.isFinite(a) && Math.abs(a - b) <= tol * Math.abs(b), m + ': ' + a + ' for ' + b);
const KIN = KIP * IN, kNm = (kipin) => kipin * KIN / 1e6, kN = (k) => k * KIP / 1e3;
/** A model from members and one connection; turn: about the vertical, degrees; flip: mirrored across the xz plane. */
function joint(members, conn, { turn = 0, flip = false, design = {} } = {}) {
  const m = new Model(starterState()), ids = {}, c = Math.cos(turn * Math.PI / 180), s = Math.sin(turn * Math.PI / 180), P = ([x, y, z]) => { const v = flip ? -y : y; return [x * c - v * s + 1234, x * s + v * c - 777, z]; };
  for (const [k, o] of Object.entries(members)) m.change('m', (tx) => { ids[k] = tx.addMember({ material: 'A992', ...o, start: P(o.start), end: P(o.end), ...(o.type === 'column' ? { rotation: (flip ? -1 : 1) * (o.rotation || 0) + turn } : {}) }); });
  const list = Array.isArray(conn) ? conn : [conn]; let id;
  for (const q of list) m.change('c', (tx) => { const { refs, ...rest } = q; id = tx.addConnection({ ...rest, ...Object.fromEntries(Object.entries(refs).map(([k, v]) => [k, ids[v]])) }); tx.setConnFields(id, { design: { method: 'LRFD', thread: 'N', fexx: 482.633, deform: true, ...design } }); });
  const b = build(m.state), of = (i) => m.state.connections.find((x) => x.id === i);
  return { m, b, id, c: of(id), ids, check: (F, opt) => X.checkJoint(m.state, of(id), b, F, opt) };
}
const row = (r, id, place) => r.rows.find((q) => q.id === id && (!place || q.place === place) && q.status !== 'not-checked');
const kips = (r, id, place, want, m, tol) => { const q = row(r, id, place); near(q ? q.available / KIP : NaN, want, m, tol); };
const kipin = (r, id, place, want, m, tol) => { const q = row(r, id, place); near(q ? q.available / KIN : NaN, want, m, tol); };
const COL = { type: 'column', profile: 'W14X90', start: [0, 0, 0], end: [0, 0, 5000] }, beam = (profile, more = {}) => ({ type: 'beam', profile, start: [0, 0, 3000], end: [7000, 0, 3000], ...more });
const A572 = 'A572 Gr 50', h34 = 13 / 16 * IN, h78 = 15 / 16 * IN, D34 = { boltD: 0.75 * IN, hole: h34 };

// ---- II.A-17A: W16×50 on a W14×90 flange, PL ¼ × 4½ × 11½, four ¾ A325-N
const TAB = { refs: { beam: 'b', column: 'c' }, type: 'sheartab', end: 'start', params: { ...D34, tp: 0.25 * IN, width: 4.5 * IN, rows: 4, pitch: 3 * IN, edge: 1.25 * IN, gap: 0.5 * IN, eh: 3 * IN, weld: 3 / 16 * IN, plateGrade: A572 } };
{ const J = joint({ c: COL, b: beam('W16X50') }, TAB), l = J.check({ V: kN(49.6) }), a = J.check({ V: kN(33) }, { method: 'ASD' });
  ok(l.summary.status === 'ok', 'II.A-17A holds: ' + l.summary.status);
  kips(l, 'boltShear', 'bolts', 63.4, 'II.A-17A C φrn'); kips(l, 'shearYield', 'plate', 86.4, 'II.A-17A yielding'); kips(l, 'shearRupture', 'plate', 58.5, 'II.A-17A rupture'); kips(l, 'blockShear', 'plate', 65.3, 'II.A-17A block shear'); kips(a, 'shearRupture', 'plate', 39, 'II.A-17A rupture ASD'); kips(a, 'blockShear', 'plate', 43.6, 'II.A-17A block shear ASD');
  // C/n (end bolt 12.4 + three at 17.9) by the plate
  kips(l, 'boltsTogether', 'bolts', 3.54 / 4 * (12.4 + 3 * 17.9), 'II.A-17A bolts with tearout'); near(row(l, 'weldDuctile').available, 0.625 * 0.25 * IN, 'the weld asked for: ⅝ of the plate'); ok(l.assume.some((q) => q[0] === 'st-conventional'), 'the conventional configuration'); }
// ---- II.A-19A: W16×36 on a W14×90 web, extended: a 9, 2 × 4 bolts are not in this kind yet: one line with the same a, by the plate's own numbers
{ const J = joint({ c: { ...COL, rotation: 90 }, b: beam('W16X36') }, { ...TAB, params: { ...TAB.params, tp: 0.5 * IN, rows: 4, edge: 1.5 * IN, width: 10.25 * IN, eh: 9 * IN - 0, gap: 8 * IN, weld: 5 / 16 * IN } }), l = J.check({ V: kN(36) });
  kips(l, 'shearYield', 'plate', 180, 'II.A-19A yielding'); kips(l, 'shearRupture', 'plate', 125, 'II.A-19A rupture'); kipin(l, 'flexRupture', 'plate', 624, 'II.A-19A rupture in bending'); near(row(l, 'plateTogether', 'plate').ratio, 0.2, 'II.A-19A shear with bending'); ok(l.assume.some((q) => q[0] === 'st-extended'), 'the extended configuration');
  near(row(l, 'boltShear', 'bolts').required / KIP, 36 / (() => { let c = 0; const q = row(l, 'boltShear', 'bolts').inputs.find((i) => i[0] === 'C'); c = q[1]; return c; })(), 'the worst bolt: V / C', 1e-6); }
// ---- II.A-12A: a seat 8 long, L6×4×⅝, W16×50: the outstanding leg φRn 113 kips at lb,req 1⅛; four ¾ bolts take 71.6 of Table 10-5's six
{ const J = joint({ c: COL, b: beam('W16X50') }, { type: 'clipangle', end: 'start', refs: { beam: 'b', column: 'c' }, params: { ...D34, seat: 1, seatAngle: 'L6x4x5/8', seatLen: 8 * IN, seatRows: 1, gap: 0.5 * IN, plateGrade: A572 } }), l = J.check({ V: kN(54.8) });
  const q = row(l, 'seatBending', 'seat'), e = q.inputs.find((i) => i[0] === 'e')[1], lb = q.inputs.find((i) => i[0] === 'l_{b,req}')[1]; near(lb / IN, 1.03, 'II.A-12A needs kdes of bearing', 0.02); near(q.available / KIP * e / IN / 0.3125, 113, 'II.A-12A the leg, at the example\'s e', 0.01); }
// ---- II.B-1: W18×50 on a W14×99, flange plates ¾ × 7 with 2 × 4 ⅞ bolts, web plate ⅜ × 9 with three
{ const J = joint({ c: { ...COL, profile: 'W14X99' }, b: beam('W18X50') }, { type: 'moment', end: 'start', refs: { beam: 'b', column: 'c' }, params: { fpT: 0.75 * IN, fpW: 7 * IN, fpD: 0.875 * IN, fpHole: h78, fpRows: 4, fpPitch: 3 * IN, fpGauge: 4 * IN, fpFirst: 1.25 * IN, fpEdge: 1.5 * IN, fpWeld: 0.375 * IN, tp: 0.375 * IN, width: 4.5 * IN, boltD: 0.875 * IN, hole: h78, rows: 3, pitch: 3 * IN, edge: 1.5 * IN, gap: 0.5 * IN, eh: 2.5 * IN, weld: 0.25 * IN, plateGrade: A572 } });
  const l = J.check({ V: kN(42), M: kNm(252 * 12) }), a = J.check({ V: kN(28), M: kNm(168 * 12) }, { method: 'ASD' });
  near(row(l, 'boltShear', 'bolts-top').required / KIP, 168, 'II.B-1 the bolts\' flange force'); near(row(l, 'tensionYield', 'plate-top').required / KIP, 161, 'II.B-1 the plate\'s flange force'); near(row(a, 'tensionYield', 'plate-top').required / KIP, 108, 'II.B-1 ASD');
  kips(l, 'boltShear', 'bolts-top', 194, 'II.B-1 eight bolts'); kips(l, 'tensionYield', 'plate-top', 237, 'II.B-1 plate yielding'); kips(l, 'tensionRupture', 'plate-top', 183, 'II.B-1 plate rupture'); kips(l, 'blockShear', 'plate-top', 300, 'II.B-1 plate block shear, case 3');
  kips(l, 'blockShear', 'beam-flange', 294, 'II.B-1 flange block shear, two outer blocks'); near(row(l, 'flangeHoles', 'beam-flange').available / KIN / 12, 318, 'II.B-1 F13-1', 0.015); kips(l, 'flangeBending', 'support', 171, 'II.B-1 flange local bending'); kips(a, 'flangeBending', 'support', 114, 'II.B-1 flange bending ASD');
  kips(l, 'webYielding', 'support', 186 + 0.75 * 24.3, 'II.B-1 web yielding, with the welds\' ¾ in. more of bearing', 0.015); kips(l, 'boltsTogether', 'bolts', 71.2, 'II.B-1 web bolts'); kips(l, 'shearYield', 'plate', 101, 'II.B-1 web plate yielding'); kips(l, 'shearRupture', 'plate', 65.9, 'II.B-1 web plate rupture'); kips(l, 'blockShear', 'plate', 82.2, 'II.B-1 web plate block shear'); kips(l, 'weld', 'weld-support', 100, 'II.B-1 web weld'); kips(l, 'baseShear', 'support', 410, 'II.B-1 column flange at the weld');
  ok(l.summary.status === 'ok', 'II.B-1 holds: ' + l.summary.status + ' ' + l.rows.filter((r) => r.status !== 'ok').map((r) => r.id + '@' + r.place + ':' + (r.why || r.ratio)).join()); }

// ---- whatever the kind: turned and mirrored the answer is the same; a force without end never passes
const CHB = { b: beam('W16X50'), c: COL }, KINDS = {
  sheartab: [CHB, TAB], endplate: [CHB, { type: 'endplate', end: 'start', refs: { beam: 'b', column: 'c' } }], 'endplate on a web': [{ ...CHB, c: { ...COL, rotation: 90 } }, { type: 'endplate', end: 'start', refs: { beam: 'b', column: 'c' } }],
  clipangle: [CHB, { type: 'clipangle', end: 'start', refs: { beam: 'b', column: 'c' } }], 'one angle': [CHB, { type: 'clipangle', end: 'start', refs: { beam: 'b', column: 'c' }, params: { sides: 1 } }], 'welded angles': [CHB, { type: 'clipangle', end: 'start', refs: { beam: 'b', column: 'c' }, params: { webWeld: 1 } }], seat: [CHB, { type: 'clipangle', end: 'start', refs: { beam: 'b', column: 'c' }, params: { seat: 1 } }],
  moment: [CHB, { type: 'moment', end: 'start', refs: { beam: 'b', column: 'c' }, params: { fpWeld: 12, weld: 6 } }],
  splice: [{ a: beam('W16X50', { end: [3000, 0, 3000] }), b: beam('W16X50', { start: [3000, 0, 3000] }) }, { type: 'splice', aEnd: 'end', bEnd: 'start', refs: { a: 'a', b: 'b' } }],
  gusset: [{ s: beam('W16X50'), b: { type: 'brace', profile: 'L4X4X3/8', material: 'A36', start: [1000, 0, 0], end: [3500, 0, 3000] } }, { type: 'gusset', end: 'end', refs: { brace: 'b', support: 's' } }],
  'gusset of a tube': [{ s: beam('W16X50'), b: { type: 'brace', profile: 'HSS4X4X1/4', material: 'A500 Gr C', start: [1000, 0, 0], end: [3500, 0, 3000] } }, { type: 'gusset', end: 'end', refs: { brace: 'b', support: 's' } }],
  'gusset with a plate in the tube': [{ s: beam('W16X50'), b: { type: 'brace', profile: 'HSS4X4X1/4', material: 'A500 Gr C', start: [1000, 0, 0], end: [3500, 0, 3000] } }, { type: 'gusset', end: 'end', refs: { brace: 'b', support: 's' }, params: { tube: 1, tubeWeld: 6 } }],
  baseplate: [{ c: COL }, { type: 'baseplate', refs: { column: 'c' }, params: { length: 500, width: 500, sx: 420, sy: 400 } }],
  purlin: [{ s: beam('W16X50'), p: { type: 'beam', profile: 'C8X11.5', material: 'A36', start: [1000, -1500, 3203.2], end: [1000, 1500, 3203.2] } }, { type: 'purlin', refs: { purlin: 'p', support: 's' } }],
};
const digest = (r) => r.rows.map((q) => [q.id, q.place, q.status, q.ratio === null ? q.why : q.ratio]).sort((a, b) => (a[0] + a[1] < b[0] + b[1] ? -1 : 1)), alike = (a, b) => a.length === b.length && a.every((q, i) => q[0] === b[i][0] && q[1] === b[i][1] && q[2] === b[i][2] && (typeof q[3] !== 'number' || Math.abs(q[3] - b[i][3]) <= 0.004 * (1 + q[3])));
const diff = (a, b) => a.filter((q, i) => !b[i] || String(q.slice(0, 3)) !== String(b[i].slice(0, 3)) || (typeof q[3] === 'number' && Math.abs(q[3] - b[i][3]) > 0.004 * (1 + q[3]))).slice(0, 3).map(String).join(' ; ');
const FC = { fc: 28 };
for (const [name, [ms, conn]] of Object.entries(KINDS)) {
  const F = name.startsWith('gusset') ? [{ N: 80 }, { N: -80 }] : name === 'purlin' ? [{ V: 8 }] : name === 'baseplate' ? [{ N: -600 }, { N: -300, M: 40, V: 10 }, { N: 60 }] : [{ V: 60 }, { V: 60, N: 20, M: name === 'moment' || name === 'splice' ? 50 : 0 }];
  const J = joint(ms, conn, { design: FC }), base = F.map((f) => digest(J.check(f)));
  ok(J.b.parts.some((p) => p.conn === J.id), name + ' is built'); ok(base.every((d) => d.some((q) => q[2] === 'ok')), name + ' has rows that are checked');
  for (const at of [{ turn: 37 }, { turn: 90 }, { turn: 203 }, { flip: true }, { flip: true, turn: 61 }]) { const K = joint(ms, conn, { ...at, design: FC }); F.forEach((f, i) => { const d = digest(K.check(f)); ok(alike(base[i], d), name + ' ' + JSON.stringify(at) + ' ' + JSON.stringify(f) + ': ' + diff(base[i], d) + ' | ' + diff(d, base[i])); }); }
  for (const f of [{ V: 1e5 }, { N: 1e5 }, { N: -1e5 }, { M: 1e5 }, { M: -1e5 }, { H: 1e5 }]) for (const method of ['LRFD', 'ASD']) { const s = J.check(f, { method }).summary.status; ok(s !== 'ok', name + ' lets ' + JSON.stringify(f) + ' pass (' + method + ')'); }
  const r = J.check(F[0]); ok(r.rows.every((q) => q.status !== 'not-checked' || (q.why && q.ratio === null && q.available === null)), name + ': what is not checked says why and has no ratio'); ok(r.rows.every((q) => q.status === 'not-checked' || (q.eq !== undefined && Number.isFinite(q.available) && Array.isArray(q.inputs))), name + ': every row has its equation and numbers');
}
for (const t of kindTypes()) ok(checkOf(t) || X.checkJoint({ members: [], connections: [], profiles: [] }, { id: 'x', type: t, params: {} }, { parts: [], bolts: [], welds: [], byId: new Map(), problems: [] }, { V: 1 }).summary.status === 'not-checked', t + ' answers, or says it is not coded');

console.log(`test-detailcraft-aisc-joints: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
