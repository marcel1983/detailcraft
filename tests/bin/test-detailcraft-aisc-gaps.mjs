#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-aisc-gaps.mjs — when the AISC 360-22 check of a connection may say "OK" (app/aisc/check.js), and when it may not: a bolt off the steel or too short, a problem the model
 * lists, no force, a limit state of the beam's web, the panel zone or the cope left out, a weld over its greatest size, forces of a frame that has changed. The numbers are by hand.
 *   node bin/test-detailcraft-aisc-gaps.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const APP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), lang = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8'));
const I = await load('i18n.js'); I.init({ strings: lang('en') }); const { t } = I;
const { Model, starterState } = await load('model.js'), { build } = await load('build.js'); await load('conn-all.js');
const X = await load('aisc/check.js'), R = await load('aisc/report.js'), S = await load('aisc/solved.js'), { cleanDesign } = await load('conn-design.js'), AN = await load('analysis.js'), J = await load('joint-check.js');
const { generateCombos } = await load('frame/frame-combos.js'), { asce7Combos } = await load('frame/combos-asce7.js'), { cleanDesign: frameDesign } = await load('frame/frame-design.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } };
const near = (a, b, m, tol = 0.01) => ok(Number.isFinite(a) && Math.abs(a - b) <= tol * Math.abs(b), m + ': ' + a + ' for ' + b);
/** A model of members and connections; the joint that is looked at is the last. turn: about the vertical; flip: mirrored. */
function joint(ms, conns, { design = {}, turn = 0, flip = false } = {}) {
  const m = new Model(starterState()), ids = {}, list = [], c = Math.cos(turn * Math.PI / 180), s = Math.sin(turn * Math.PI / 180), P = ([x, y, z]) => { const v = flip ? -y : y; return [x * c - v * s + 900, x * s + v * c - 300, z]; };
  for (const [k, o] of Object.entries(ms)) m.change('m', (tx) => { ids[k] = tx.addMember({ material: 'A992', ...o, start: P(o.start), end: P(o.end), ...(o.type === 'column' ? { rotation: (flip ? -1 : 1) * (o.rotation || 0) + turn } : {}) }); });
  for (const { refs = { beam: 'b', column: 'c' }, ...q } of conns) m.change('c', (tx) => { const id = tx.addConnection({ end: 'start', ...q, ...Object.fromEntries(Object.entries(refs).map(([k, v]) => [k, ids[v]])) }); tx.setConnFields(id, { design: { method: 'LRFD', thread: 'N', fexx: 482.633, deform: true, ...design } }); list.push(id); });
  const b = build(m.state), of = (i) => m.state.connections.find((q) => q.id === list.at(i));
  return { m, b, of, check: (F, i = -1, o) => X.checkJoint(m.state, of(i), b, F, o) };
}
const why = (r, w, id) => r.rows.some((q) => q.why === w && (!id || q.id === id)), row = (r, id, place) => r.rows.find((q) => q.id === id && (!place || q.place === place) && q.status !== 'not-checked');
const COL = { type: 'column', profile: 'W14X90', start: [0, 0, 0], end: [0, 0, 5000] }, beam = (profile, o = {}) => ({ type: 'beam', profile, start: [0, 0, 3000], end: [7000, 0, 3000], ...o }), CB = { c: COL, b: beam('W16X50') };
const tab = (p = {}, o = {}) => ({ type: 'sheartab', params: { weld: 8, ...p }, ...o }), clip = (p = {}, o = {}) => ({ type: 'clipangle', params: p, ...o }), plate = (p = {}) => ({ type: 'endplate', params: p }), V = { V: 60 };

// ---- a good joint is still OK, and every reason has its words
ok(joint(CB, [tab()]).check(V).summary.ok && joint(CB, [clip()]).check(V).summary.ok, 'a tab and a pair of angles that are right are OK');

// ---- every bolt in the steel, in a whole hole
for (const at of [{}, { turn: 37 }, { flip: true, turn: 90 }]) {
  const n = JSON.stringify(at);
  for (const g of [1, 5, 10]) { const r = joint(CB, [clip({ gWeb: g })], at).check(V); ok(!r.summary.ok && why(r, 'hole-off'), 'angles with the bolts ' + g + ' mm from the support: past the end of the beam ' + n); }
  const r = joint({ c: COL, b: beam('W16X50', { end: [7000, 0, 5500] }) }, [tab({ plumb: 1 })], at).check(V); ok(!r.summary.ok && why(r, 'hole-off') && why(r, 'hole-cut'), 'a plumb tab on a steep beam: two holes off its end and one cut by it ' + n);
}
{ const r = joint({ ...CB, c: { ...COL, profile: 'W8X24' } }, [plate({ gauge: 170, width: 230 })]).check(V); ok(why(r, 'hole-cut') || why(r, 'hole-off'), 'an end plate wider than the column flange: the holes are on its edge');
  ok(why(joint(CB, [plate({ gauge: 40 })]).check(V), 'hole-round'), 'holes in the fillet of the column'); ok(why(joint(CB, [tab({ rows: 5, pitch: 92 })]).check(V), 'hole-round'), 'a row of a tab in the fillet or the flange of the beam'); }
// ---- a bolt as long as its grip and its nut
for (const L of [20, 30, 38]) { const r = joint(CB, [tab({ boltL: L })]).check(V); ok(!r.summary.ok && why(r, 'bolt-short'), 'a tab with bolts ' + L + ' mm long: 19.7 of steel and 19 of nut'); }
ok(joint(CB, [tab({ boltL: 45 })]).check(V).summary.ok, '45 mm is enough: 19.7, a washer of 4.6 and a nut of 20.7'); ok(why(joint(CB, [tab({ boltL: 40 })]).check(V), 'bolt-short'), 'and 40 is not');
ok(why(joint(CB, [tab()], { design: { thread: 'X' } }).check(V), 'threads-in') && !why(joint(CB, [tab()]).check(V), 'threads-in'), 'threads out of the shear plane, in a bolt threaded nearly to its head: told, not passed'); ok(!why(joint(CB, [tab({ tp: 25, boltL: 110 })], { design: { thread: 'X' } }).check(V), 'threads-in'), 'a long shank reaches the plane'); ok(why(joint(CB, [plate({ boltL: 50 })]).check(V), 'bolt-short'), 'an end plate: 38 of grip'); ok(why(joint(CB, [clip({ boltL: 40 })]).check(V), 'bolt-short'), 'angles: 28.8 of grip');

// ---- what the model lists
for (const [m, ms, q, F] of [['spacing', CB, tab({ pitch: 40 }), V], ['spacing of an end plate', CB, plate({ gauge: 50 }), V], ['a pending weld', CB, plate({ fJoint: 2 }), V], ['edge distance', { ...CB, c: { ...COL, profile: 'W8X24' } }, plate({ gauge: 140, width: 200 }), { V: 60, N: 20 }], ['the edge of the angles', CB, clip({ edge: 20 }), V]]) {
  const Q = joint(ms, [q]), r = Q.check(F), told = Q.b.problems.filter((p) => p.ref === Q.of(-1).id); ok(told.length && !r.summary.ok && told.every((p) => r.rows.some((x) => x.why === 'problem' && x.vars.text === p.text)), m + ': every problem of the model is a line of the answer (' + told.length + ')');
}
{ const Q = joint(CB, [tab({ pitch: 57 })]), r = Q.check(V); ok(Q.b.problems.some((p) => /preferred/.test(p.text)) && r.summary.ok && r.assume.some(([k, v]) => k === 'preferred' && /preferred/.test(v.text)), 'under 3 d is allowed: told with the assumptions, not a problem'); }

// ---- no force, no answer
for (const F of [{}, { V: 0 }, { V: 0, N: 0, M: 0, H: 0 }, { V: 1e-5 }, null]) for (const q of [tab(), clip(), plate(), clip({ seat: 1 })]) ok(why(joint(CB, [q]).check(F), 'no-force'), 'no force in ' + JSON.stringify(F) + ' on ' + q.type);
{ const Q = joint(CB, [tab()]), r = X.checkCases(Q.m.state, Q.of(-1), Q.b, [{ name: 'A', V: 60 }, { name: 'Empty', V: 0 }]); ok(!r.summary.ok && r.rows.some((q) => q.why === 'no-force' && q.caseName === 'Empty'), 'one empty case among others is told, with its name'); }

// ---- the splice: the beam's own web. By hand, with φ 0.75: min(0.6·450·1950, 0.6·345·3089) + 448·1054, N of the web 912 kN
const PAIR = { a: beam('W16X50', { end: [3000, 0, 3000] }), b: beam('W16X50', { start: [3000, 0, 3000] }) }, splice = (p) => ({ type: 'splice', aEnd: 'end', bEnd: 'start', refs: { a: 'a', b: 'b' }, params: p }), HEAVY = { webT: 20, flangeT: 25, webEdge: 40, webPitch: 60, webPitchX: 60, webRows: 4, webCols: 3, flangeRows: 6, grade: 'A490', plateGrade: 'A572 Gr 50' };
{ const r = joint(PAIR, [splice(HEAVY)]).check({ N: 2300 }), b = row(r, 'blockShear', 'beam-web'); ok(r.summary.status === 'fail', 'a splice whose beam web tears'); near(b?.available / 1e3, 748, 'block shear of the beam web'); near(b?.ratio, 1.22, 'its ratio'); ok(b?.inputs.find((q) => q[0] === 'U_{bs}')[1] === 1, 'a straight pull is even over the block');
  const s = row(r, 'tensionRupture', 'member-section'), out = 2 * 2 * 24 * 0 + s.inputs.find((q) => q[0] === 'A_n')[1]; ok(s && out < 9480 && out > 7000, 'the net section of the whole beam: ' + out);
  for (const F of [{ V: 80, N: 100, M: 30 }, { V: 80, M: 30 }, { N: 50 }]) { const q = joint(PAIR, [splice({})]).check(F); ok(!F.V || row(q, 'shearRupture', 'beam-web'), 'net shear of the web ' + JSON.stringify(F)); ok(!F.N || (row(q, 'blockShear', 'beam-web') && row(q, 'tensionRupture', 'member-section')), 'the pulled web and beam ' + JSON.stringify(F)); ok(!F.V || row(q, 'plateTogether', 'plate-web'), 'shear, pull and bending at once in the web plates'); ok(!(F.N && F.M) || row(q, 'flangeTogether'), 'H4-1'); } }
for (const q of [tab(), clip(), clip({ webWeld: 1 }), plate(), { type: 'moment', params: { fpWeld: 12, weld: 8 } }]) ok(row(joint(CB, [q]).check({ V: 60, N: 50 }), 'tensionRupture', 'member-section'), q.type + ' pulled: what the joint leaves of the beam');
{ const W = joint({ c: beam('W18X50', { start: [0, -3000, 3000], end: [0, 3000, 3000] }), b: beam('W16X50') }, [clip({ webWeld: 1 })]).check(V); ok(row(W, 'blockShear', 'beam-web'), 'angles welded to a coped web: its block shear'); }

// ---- the panel zone: the beam on the other side and the column's own force. By hand: 170/(0.413 + 0.020) = 392 kN of 742
const TWO = { c: COL, b: beam('W16X50'), d: beam('W16X50', { end: [-7000, 0, 3000] }) }, mo = { type: 'moment', params: { fpWeld: 12, weld: 8, fpT: 20, fpW: 170 } };
{ const one = joint(CB, [mo]).check({ V: 60, M: 170 }), two = joint(TWO, [{ ...mo, refs: { beam: 'd', column: 'c' } }, mo], { design: { pr: 500 } }); near(row(one, 'panelZone').ratio, 0.529, 'the panel zone of one beam'); ok(!one.summary.ok && why(one, 'panel-axial'), 'without the column\'s force it is not known');
  ok(joint(CB, [mo], { design: { pr: 500 } }).check({ V: 60, M: 170 }).summary.ok, 'with it, OK'); for (const i of [0, 1]) { const r = two.check({ V: 60, M: 170 }, i); ok(!r.summary.ok && why(r, 'panel-other'), 'beams with moments on both flanges: neither is OK alone'); }
  const high = joint(CB, [mo], { design: { pr: 5000 } }).check({ V: 60, M: 170 }); near(row(high, 'panelZone').available, row(one, 'panelZone').available * (1.4 - 5000 / (345 * 17.1)), 'J10-10 with 5000 kN in the column', 0.02);
  ok(joint(CB, [mo]).check({ V: 60, M: 50 }).summary.ok, 'where it holds with the column at its yield, nothing is asked');
  const up = joint({ ...TWO, c: { ...COL, end: [0, 0, 8000] }, d: beam('W16X50', { start: [0, 0, 6500], end: [-7000, 0, 6500] }) }, [{ ...mo, refs: { beam: 'd', column: 'c' } }, mo], { design: { pr: 500 } }).check({ V: 60, M: 170 }); ok(up.summary.ok, 'a beam on another floor does not count: ' + up.rows.filter((q) => q.why).map((q) => q.why)); }

// ---- the greatest fillet along an edge (J2.2b): 9.5 − 1.6
{ const r = joint(CB, [clip({ webWeld: 1, weld: 14, angle: 'L4X4X3/8' })]).check(V); near(row(r, 'weldMax')?.available, 9.525 - 1.6, '14 mm along a leg of 3/8 in.'); ok(r.summary.status === 'fail', 'is over'); ok(row(joint(CB, [clip({ webWeld: 1, weld: 6, angle: 'L4X4X3/8' })]).check(V), 'weldMax').status === 'ok', '6 mm is not'); }
// ---- the cope: the connection at least half of what it leaves (Manual, page 9-8)
{ const G = { c: beam('W27X84', { start: [0, -3000, 3000], end: [0, 3000, 3000] }), b: beam('W24X76') }; for (const q of [clip({ rows: 2 }), tab({ girder: 1, rows: 2 }), clip({ rows: 2, webWeld: 1 })]) { const r = joint(G, [q]).check({ V: 100 }); ok(!r.summary.ok && why(r, 'cope-short', 'copedBending') && !row(r, 'copedBending'), 'a short ' + q.type + ' on a deep coped beam'); } ok(row(joint(G, [clip({ rows: 5 })]).check({ V: 100 }), 'copedBending'), 'five rows are enough'); }
// ---- five eighths of the plate: the rule stays, and says what to change; weaker weld metal needs more
{ const r = joint(CB, [tab({ tp: 10, weld: 6 })]).check(V), w = row(r, 'weldDuctile'); near(w.ratio, 1.042, 'the default tab', 1e-3); ok(R.noteText(w, t) === 'make the weld 6.3 mm or more, or the plate 9.6 mm or thinner', 'and what to change: ' + R.noteText(w, t)); ok(/0\.246 in\..*0\.378 in\./.test(R.noteText(w, t, 'us')), 'in inches: ' + R.noteText(w, t, 'us'));
  near(row(joint(CB, [tab({ tp: 10, weld: 6.4 })], { design: { fexx: 413.7 } }).check(V), 'weldDuctile').available, 6.25 * 70 / 60, 'E60'); near(row(joint(CB, [tab({ tp: 10, weld: 6.4 })], { design: { fexx: 551.6 } }).check(V), 'weldDuctile').available, 6.25, 'E80 takes nothing off'); }
// ---- a plate that reaches the flanges is no pin
ok(why(joint(CB, [plate()]).check(V), 'ep-rigid'), 'an end plate as deep as the beam: its moment is asked for');
// ---- one bolt through two joints
{ const G = { c: beam('W12X14', { start: [0, -3000, 3000], end: [0, 3000, 3000] }), b: beam('W12X14'), d: beam('W12X14', { end: [-7000, 0, 3000] }) }, Q = joint(G, [clip({ rows: 2 }), clip({ rows: 2 }, { refs: { beam: 'd', column: 'c' } })]), [a, b] = [0, 1].map((i) => Q.check({ V: 80 }, i));
  for (const r of [a, b]) ok(!r.summary.ok && why(r, 'bolts-shared') && !why(r, 'no-bolts') && row(r, 'boltShear', 'bolts-support'), 'both joints have their rows, and are told of the other'); near(row(a, 'boltShear', 'bolts-support').ratio, row(b, 'boltShear', 'bolts-support').ratio, 'the same for both', 1e-6);
  const H = joint({ ...G, b: beam('W16X26'), c: { ...G.c, profile: 'W18X50' } }, [clip({ rows: 3 }), clip({ rows: 2 }, { refs: { beam: 'd', column: 'c' } })]).check({ V: 80 }, 0); ok(!H.rows.some((q) => q.why === 'bolts-apart') || why(H, 'problem'), 'bolts of which some are shared are one group'); }
// ---- a tube's wall and what the tube itself carries
{ const r = joint({ s: { ...COL, profile: 'HSS8X8X1/4', material: 'A500 Gr C' }, b: { type: 'brace', profile: 'L4X4X3/8', material: 'A36', start: [2500, 0, 0], end: [0, 0, 3000] } }, [{ type: 'gusset', end: 'end', refs: { brace: 'b', support: 's' }, params: { weld: 8 } }]), F = [5, 10, 15, 20, 30, 40, 60].map((N) => r.check({ N })), w = F.map((q) => q.rows.filter((x) => x.id === 'wallPlastic').map((x) => x.why || x.status).join('+')); ok(w[0] === 'ok' && w.includes('ok+chord-stress') && w.at(-1) === 'fail', 'little pull: OK even with the tube at its yield; more: its stress is asked for; too much: over 1: ' + w); }

// ---- forces of a solved frame are of that frame
{ const m = new Model(starterState()), col = (x) => m.change('c', (tx) => tx.addMember({ type: 'column', profile: 'W12x50', material: 'A992', start: [x, 0, 0], end: [x, 0, 3000] })), A = col(0), B = col(5000), b = m.change('b', (tx) => tx.addMember({ type: 'beam', profile: 'W16x26', material: 'A992', start: [0, 0, 3000], end: [5000, 0, 3000] }));
  const id = m.change('j', (tx) => tx.addConnection({ type: 'sheartab', beam: b, end: 'start', column: A, params: { weld: 8 } })); m.change('j', (tx) => tx.addConnection({ type: 'sheartab', beam: b, end: 'end', column: B, params: { weld: 8 } })); m.change('j', (tx) => tx.addConnection({ type: 'baseplate', column: A }));
  const loads = (w) => m.change('l', (tx) => { const a = AN.ANALYSIS_DEFAULTS(), cases = a.cases.map((q) => (q.kind === 'live' ? { ...q, loads: [{ type: 'udl', member: b, dir: 'Z', w: -w }] } : q)), k = cases.map((q) => ({ id: q.id, name: q.name, kind: q.kind })); tx.s.analysis = { ...a, cases, design: frameDesign({ code: 'asce-aisc' }), combos: [...generateCombos('asce-aisc', k, {}).combos, ...asce7Combos(k, { method: 'asd' }).combos] }; });
  const of = () => m.state.connections.find((q) => q.id === id), check = () => X.checkCases(m.state, of(), build(m.state), of().design.cases, { version: m.version }), take = (method = 'LRFD') => { const r = AN.analyse(m.state, m.state.analysis), s = S.solvedCases(m.state, of(), build(m.state), r.frame, r.sol, method); m.change('t', (tx) => tx.setConnFields(id, { design: { method, cases: s.cases } })); return r; };
  loads(20); take(); ok(of().design.cases.length && of().design.cases.every((q) => q.src?.m === 'LRFD'), 'the cases say where they are from'); const r0 = check(), h0 = X.modelHash(m.state, of()); ok(r0.summary.ok, 'taken from the frame, OK: ' + r0.rows.filter((q) => q.why).map((q) => q.why));
  const m2 = new Model(starterState()); m2.load(m.toJSON()); const c2 = m2.state.connections.find((q) => q.id === id); ok(X.checkCases(m2.state, c2, build(m2.state), c2.design.cases).summary.ok && X.modelHash(m2.state, c2) === h0, 'saved and opened they are still of the frame'); I.init({ strings: lang('es-MX'), locale: 'es-MX' }); ok(!check().rows.some((q) => q.why === 'forces-old'), 'and in another language'); I.init({ strings: lang('en') });
  loads(120); const r1 = check(); ok(!r1.summary.ok && r1.rows.some((q) => q.why === 'forces-old'), 'with another load they are old, and that is told'); ok(X.modelHash(m.state, of()) !== h0, 'and the report has another hash'); m.undo(); ok(check().summary.ok, 'undone: good again');
  m.change('s', (tx) => tx.updateMember(b, { profile: 'W16x31' })); ok(check().rows.some((q) => q.why === 'forces-old'), 'another section, other forces'); m.undo();
  m.change('m', (tx) => tx.setConnFields(id, { design: { ...of().design, method: 'ASD' } })); ok(check().rows.some((q) => q.why === 'forces-method'), 'LRFD forces in an ASD check'); m.undo(); m.change('d', (tx) => tx.setConnFields(id, { design: { ...of().design, deform: false, fexx: 500 } })); ok(check().summary.ok, 'how it is checked changes no force');
  loads(120); const a = take(); ok(!check().rows.some((q) => q.why === 'forces-old') && check().summary.status === 'fail', 'taken again: over 1'); const all = J.checkAll(m.state, build(m.state), a.frame, a.sol).find((q) => q.conn === id); near(all.util, check().summary.worst, 'as "Check connections" says', 1e-9);
  m.change('t', (tx) => tx.setConnFields(id, { design: { cases: [{ name: 'typed', V: 60 }] } })); loads(20); ok(!check().rows.some((q) => q.why === 'forces-old'), 'typed forces are of no frame'); }
ok(cleanDesign({ cases: [{ V: 1, src: { h: 'x', m: 'LRFD' } }] }).cases[0].src === undefined && cleanDesign({ cases: [{ V: 1, src: { h: '0123abcd', m: 'ASD', z: 1 } }] }).cases[0].src.h === '0123abcd' && cleanDesign({ pr: 0 }).pr === 0 && cleanDesign({ pr: -1 }) === null && cleanDesign({ pr: 'x' }) === null, 'the new fields are read as strictly as the rest');

console.log(`test-detailcraft-aisc-gaps: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
