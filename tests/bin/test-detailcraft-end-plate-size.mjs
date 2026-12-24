#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-end-plate-size.mjs — "Propose sizes for the end plate" (app/conn-size-ep.js) on made-up joints: every row holds afterwards, what was right stays, nothing is
 * called right that is not, and a joint that no size mends says what is over.
 *   node bin/test-detailcraft-end-plate-size.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const APP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), I18 = await load('i18n.js'); I18.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Model, starterState } = await load('model.js'), { build } = await load('build.js'); await load('conn-all.js');
const X = await load('aisc/check.js'), { sizeEnd, sizesEnd } = await load('conn-size-ep.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } };
function joint(ms, conn) {
  const m = new Model(starterState()), ids = {}; let id;
  m.change('m', (tx) => { for (const [k, q] of Object.entries(ms)) ids[k] = tx.addMember({ material: 'A992', ...q }); const { design, ...c0 } = conn; id = tx.addConnection({ ...c0, ...Object.fromEntries(Object.entries(conn).filter(([k]) => ['a', 'b', 'beam', 'column'].includes(k)).map(([k, v]) => [k, ids[v]])) }); tx.setConnFields(id, { design: { method: 'LRFD', thread: 'X', fexx: 482.633, pr: 100, ...design } }); });
  const J = { m, check: () => { const B = build(m.state), c = m.state.connections[0], r = X.checkCases(m.state, c, B, c.design.cases); return Object.assign(J, { B, c, r, over: r.rows.filter((q) => q.status === 'fail').map((q) => q.id + ' ' + q.place), open: r.rows.filter((q) => q.status === 'not-checked').map((q) => q.id + ' ' + q.why) }); }, set: (p) => { m.change('s', (tx) => tx.updateConnection(id, p)); return J.check(); } };
  return J.check();
}
const col = (profile) => ({ type: 'column', profile, start: [0, 0, 0], end: [0, 0, 6000] }), beam = (profile, end = [7000, 0, 3000]) => ({ type: 'beam', profile, start: [0, 0, 3000], end });
const cases = (...l) => ({ cases: l.map((f, i) => ({ name: 'C' + i, ...f })) }), EP = (params, design) => ({ type: 'endplate', beam: 'b', column: 'c', end: 'start', params, design });
const LIST = [
  ['W14, small moment', { c: col('W12X53'), b: beam('W14X30') }, EP({ plateGrade: 'A572 Gr 50' }, cases({ M: 60, V: 50 }))], ['W18 both ways', { c: col('W14X90'), b: beam('W18X50') }, EP({ plateGrade: 'A572 Gr 50' }, cases({ M: 200, V: 90 }, { M: -120, V: 40 }))],
  ['W24', { c: col('W14X132'), b: beam('W24X76') }, EP({ plateGrade: 'A572 Gr 50' }, cases({ M: 520, V: 150 }))], ['in inches', { c: col('W14X90'), b: beam('W18X50') }, EP({ plateGrade: 'A572 Gr 50', boltD: 19.05, hole: 20.6375, tp: 15.875 }, cases({ M: 220, V: 90 }))],
  ['thin column', { c: col('W12X40'), b: beam('W16X31') }, EP({ plateGrade: 'A572 Gr 50' }, cases({ M: 110, V: 60 }))], ['sloped', { c: col('W14X90'), b: beam('W18X50', [7000, 0, 4500]) }, EP({ plateGrade: 'A572 Gr 50' }, cases({ M: 120, V: 60 }))],
  ['a splice', { a: { type: 'beam', profile: 'W18X50', start: [0, 0, 0], end: [4000, 0, 0] }, b: { type: 'beam', profile: 'W18X50', start: [4000, 0, 0], end: [8000, 0, 0] } }, { type: 'splice', a: 'a', b: 'b', aEnd: 'end', params: { spWay: 2, spRows: 4, spPitch: 100, spExt: 0, spGauge: 100, spWidth: 190, plateGrade: 'A572 Gr 50' }, design: cases({ M: 120, V: 60 }) }],
  ['a splice as it comes', { a: { type: 'beam', profile: 'W18X50', start: [0, 0, 0], end: [4000, 0, 0] }, b: { type: 'beam', profile: 'W18X50', start: [4000, 0, 0], end: [8000, 0, 0] } }, { type: 'splice', a: 'a', b: 'b', aEnd: 'end', params: { spWay: 2, plateGrade: 'A572 Gr 50' }, design: cases({ M: 250, V: 60 }, { M: -250 }) }],
  ['a miter', { a: { type: 'beam', profile: 'W18X50', start: [-5000, 0, 3000], end: [0, 0, 3000] }, b: { type: 'beam', profile: 'W18X50', start: [0, 0, 3000], end: [4500, 0, 1800] } }, { type: 'mitre', a: 'a', b: 'b', aEnd: 'end', bEnd: 'start', params: { plateGrade: 'A572 Gr 50', extOuter: 15, extInner: 15 }, design: cases({ M: 120, V: 30 }) }],
];
for (const [name, ms, conn] of LIST) {
  const J = joint(ms, conn), was = J.over.length, bad = J.B.problems.length, T = Date.now(); ok(sizesEnd(J.c, J.r), name + ' has the button'); const s = sizeEnd(J.m.state, J.c); ok(!s.why, name + ': ' + s.why); const steps = J.m.undoStack?.length; J.set(s.params);
  if (process.env.SHOW) console.log(name, was, Date.now() - T, 'ms', JSON.stringify(s.params), J.over.join('; '), '|', J.open.join('; '), J.B.problems.map((q) => q.text));
  ok(s.ok && !J.over.length, name + ': still over: ' + J.over); ok(J.B.problems.length <= bad, name + ': ' + J.B.problems.map((q) => q.text)); for (const q of J.B.bolts) ok(q.length >= q.grip + 1.2 * q.d + 5 - 1e-6, `${name}: ${q.d} x ${q.length} for ${q.grip}`);
  const again = sizeEnd(J.m.state, J.c); ok(!Object.keys(again.params).length, name + ': asked twice it changes nothing more: ' + JSON.stringify(again.params));
}
// a haunch that is pushed: its thin web and flange get what the check asks, and the sizes are written as they are, not in whole mm
{ const p = { plateGrade: 'A572 Gr 50', haunchD: 300, haunchL: 600, haunchTw: 6, haunchTf: 4, width: 190, rows: 6, gauge: 100 }; for (const [what, end, more] of [['level', [7000, 0, 3000], {}], ['sloped', [7000, 0, 3800], { hnTurn: 1 }]]) {
  const J = joint({ c: col('W14X90'), b: beam('W18X50', end) }, EP({ ...p, ...more }, cases({ M: 180, V: 60 }))), was = J.over.join(); ok(/haunchWeb/.test(was) && /haunch-flange/.test(was), `haunch, ${what}: its web and flange are over at first: ${was} ${J.open}`); const s = sizeEnd(J.m.state, J.c); J.set(s.params); if (process.env.SHOW) console.log(what, s.params, J.over, J.open);
  ok(!J.B.problems.length && !(s.params.tp > 30), `haunch, ${what}: no weld that runs into a bolt, no plate thicker than it need be: ${s.params.tp} ${J.B.problems.map((q) => q.text)}`); ok(s.params.haunchTw > 6 && s.params.haunchTf > 4, `haunch, ${what}: both are proposed: ${JSON.stringify(s.params)}`); ok(!J.over.some((q) => / haunch-(web|flange)$/.test(q)), `haunch, ${what}: and hold: ${J.over}`);
} }
{ const J = joint({ c: col('W12X53'), b: beam('W14X30') }, EP({ plateGrade: 'A572 Gr 50' }, cases({ M: 900, V: 50 }))), s = sizeEnd(J.m.state, J.c); ok(!s.ok && s.left.length > 0, 'more than the beam can give is told'); J.set(s.params); ok(J.over.length > 0, 'and fails in the check too'); }
{ const J = joint({ c: col('W12X53'), b: beam('W14X30') }, EP({}, cases({ V: 50 }))); ok(!sizesEnd(J.c, J.r), 'no moment: no button'); }
console.log(`end-plate-size: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
