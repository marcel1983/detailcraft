#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-analysis-left.mjs — members left out of the analysis (analysis-left.js, frame/frame-leave.js, frame/frame-leave-panel.js): the reactions against those worked by hand, what went with
 * them, nothing supposed anew, no check that passes for them nor for their connections, the words over the results and in the report, undo, copy, edits, the file and two people at once. Invented models only.
 *   node bin/test-detailcraft-analysis-left.mjs
 */
import path from 'node:path';
import fs from 'node:fs';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tick } from './small-page.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href);
let bad = 0, n = 0; const ok = (v, what) => { n++; if (!v) { bad++; console.log('FAIL ' + what); } }, eq = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), `${what}: ${JSON.stringify(a)} for ${JSON.stringify(b)}`);
const near = (a, b, tol, what) => ok(Math.abs(a - b) <= tol, `${what}: ${a} for ${b}`);
const VENDOR = pathToFileURL(path.join(ROOT, 'public_html/assets/vendor')).href;
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { return s === 'three' ? { url: '${VENDOR}/three/current/three.module.js', format: 'module', shortCircuit: true } : n(s, c); }`));
const words = Object.fromEntries(['en', 'es-MX', 'es-ES'].map((l) => [l, JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8'))])), I18n = await load('i18n.js'); I18n.init({ strings: words.en }); const { t } = I18n;
const { Model, starterState } = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), AN = await load('analysis.js'), CL = await load('clipboard.js'), ED = await load('edit-members.js');
const Box = await load('frame/frame-box.js'), Lv = await load('frame/frame-leave.js'), RI = await load('frame/report-inputs.js'), JC = await load('joint-check.js'), Ends = await load('frame/frame-ends.js');

/** A portal of 6 m × 4 m with pinned beam ends, a second beam at half the span to a third column, loads on all. */
const col = (x, y = 0, z = [0, 4000]) => ({ type: 'column', profile: 'W12x50', start: [x, y, z[0]], end: [x, y, z[1]] }), beam = (a, b, o = {}) => ({ type: 'beam', profile: 'W12x26', start: a, end: b, ...o });
function model(list, { loads = [], supports = [], leave = [], own = 0, ...more } = {}) {
  const m = new Model(starterState('L')), ids = []; m.change('f', (tx) => { for (const q of list) ids.push(tx.addMember({ material: 'A992', ...q })); const at = (o) => JSON.parse(JSON.stringify(o), (k, v) => (typeof v === 'string' && /^#\d+$/.test(v) ? ids[Number(v.slice(1))] : v));
    tx.s.analysis = AN.cleanAnalysis({ bases: 'fixed', beamEnds: 'pinned', braces: 'pinned', cases: [{ id: 'D', name: 'Dead', kind: 'dead', selfWeight: own, loads: at(loads) }], combos: [{ id: 'C', name: 'C', factors: [{ case: 'D', f: 1 }] }], supports: at(supports), leave: at(leave), ...more }); }); return { m, ids };
}
const solve = (m) => { const r = AN.analyse(m.state, m.state.analysis); if (!r.sol.ok) throw new Error(JSON.stringify(r.sol.error)); return r; };
const at = ({ frame, sol }, p) => { const k = frame.model.nodes.findIndex((q) => Math.hypot(q.x - p[0], q.y - p[1], q.z - p[2]) < 0.01); return k < 0 ? null : [0, 1, 2].map((d) => sol.results['combo:C'].reactions[6 * k + d] / 1000); };

// ---- two bays of 6 m and 4 m, 10 kN/m on both pinned beams: 30, 50 and 20 kN. The second beam out: 30, 30 and 0 ----
const two = (o = {}) => model([col(0), col(6000), col(10000), beam([0, 0, 4000], [6000, 0, 4000]), beam([6000, 0, 4000], [10000, 0, 4000])], { loads: [{ type: 'udl', member: '#3', dir: 'Z', w: -10 }, { type: 'udl', member: '#4', dir: 'Z', w: -10 }], ...o });
{
  const all = solve(two().m), F = (r) => [0, 6000, 10000].map((x) => Number((at(r, [x, 0, 0])?.[2] ?? NaN).toFixed(3))); eq(F(all), [30, 50, 20], 'both bays'); ok(!('left' in all.frame), 'nothing is said when nobody is left out');
  const { m, ids } = two({ leave: ['#4'] }), r = solve(m); eq(F(r), [30, 30, 0], 'one beam left out: its half is gone from the middle column'); eq(r.frame.left.members, [ids[4]], 'who'); eq([r.frame.left.sums.length, r.frame.left.sums[0].n, r.frame.left.sums[0].F], [1, 1, [0, 0, -40000]], '40 kN went with it');
  ok(!r.frame.parts.has(ids[4]) && !r.frame.model.members.some((q) => q.from.part === ids[4]), 'it is not in the frame'); ok(!r.frame.lost.length, 'its load is not one without a place'); eq(m.state.members.length, 5, 'it is in the model');
  // the last column out: its base and node go; the beam that stood on it ends in the air
  const c = two({ leave: ['#2'] }), f = AN.frameOf(c.m.state, c.m.state.analysis); eq([f.model.supports.length, f.nodes.some((q) => q.p[0] === 10000 && q.p[2] === 0)], [2, false], 'a column goes with its base'); eq(f.loose.map((q) => [q.part, q.end]), [[c.ids[4], 'end']], 'the beam has a loose end now, and is told'); ok(Ends.looseEnds(f).length === 1, 'in the list of them');
}
{ // its weight: the frame without it weighs less by A · L · ρ · g
  const a = solve(two({ own: 1, loads: [] }).m), q = two({ own: 1, loads: [], leave: ['#4'] }), b = solve(q.m), R = (r) => r.sol.results['combo:C'].reacted[2], sec = a.frame.model.sections.find((s) => /W12X26/i.test(s.name)), W = sec.A * 4000 * 7850e-9 * 9.80665; near(R(a) - R(b), W, 0.5, 'its own weight'); near(-b.frame.left.sums[0].F[2], W, 0.5, 'and that is what is said'); ok(b.frame.left.sums[0].n === 0, 'no load of its own');
}
{ // a total load of 100 kN by length over both beams: 60 and 40; the share of the one left out goes with it, the other keeps its own
  const L = [{ type: 'total', members: ['#3', '#4'], dir: 'Z', F: -100000, share: 'length' }], r = solve(two({ loads: L, leave: ['#4'] }).m); near(at(r, [0, 0, 0])[2], 30, 1e-3, 'half of 60, not of 100'); near(r.frame.left.sums[0].F[2], -40000, 1e-3, '40 went'); ok(r.frame.totals[0].rows.some((x) => / \(left out/.test(x.label)), 'and the shares say whose'); near(r.frame.totals[0].rows[0].F, -60000, 1e-3, 'the share as it was');
}
{ // a load at a joint stays while somebody is there, and goes when nobody is
  const J = (x) => [{ type: 'node', at: [x, 0, 4000], F: [0, 0, -7000, 0, 0, 0] }]; near(at(solve(two({ loads: J(6000), leave: ['#4'] }).m), [6000, 0, 0])[2], 7, 1e-3, 'on the middle column'); const r = solve(two({ loads: J(10000), leave: ['#4', '#2'] }).m); near(r.sol.results['combo:C'].applied[2], 0, 1e-6, 'at a corner that is gone'); eq(r.frame.left.sums[0].F, [0, 0, -7000], 'and told'); ok(!r.frame.lost.length, 'once');
}
{ // a column on a beam, and that beam left out: no base is made up for it
  const { m } = model([col(0), col(6000), beam([0, 0, 4000], [6000, 0, 4000]), col(3000, 0, [4000, 7000])], { leave: ['#2'], beamEnds: 'rigid' }), f = AN.frameOf(m.state, m.state.analysis); eq(f.model.supports.map((s) => f.nodes.find((q) => q.id === s.node).p[2]), [0, 0], 'only the two on the ground');
  const up = model([col(0, 0, [0, 4000]), col(0, 0, [4000, 8000])], { leave: ['#0'] }); eq(AN.frameOf(up.m.state, up.m.state.analysis).model.supports, [], 'nor for the upper part of a column'); ok(!AN.analyse(up.m.state, up.m.state.analysis).sol.ok, 'so it does not run');
}
{ // supports put by hand
  const S = [{ at: [0, 0, 0], fix: [1, 1, 1, 0, 0, 0], on: { member: '#4', a: 2000 } }, { at: [6000, 0, 4000], fix: [0, 1, 0, 0, 0, 0], on: { member: '#4', end: 'start' } }], r = solve(two({ supports: S, leave: ['#4'] }).m); eq([r.frame.left.supports, r.frame.model.supports.length], [[0, 1], 3], 'they go with their member, and are told'); eq(solve(two({ supports: S }).m).frame.model.supports.length, 5, 'and are there without that');
}

// ---- the words: never a pass ----
{
  const { m, ids } = two({ leave: ['#4'], own: 1 }), r = solve(m), nameOf = (id) => id, rows = [...r.frame.parts.keys()].map((id) => ({ id, status: 'ok', partial: [] })), box = (steel) => Box.boxTexts(Box.boxOf({ frame: r.frame, sol: r.sol, steel }), t, nameOf);
  ok(box({ drawn: rows }).some((s) => s === '4 of 5 members checked, 1 not checked.'), 'counted as not checked: ' + box({ drawn: rows })); ok(box(null).some((s) => /Strength of the 5 members: not checked/.test(s)), 'before a check too'); for (const b of [box(null), box({ drawn: rows })]) ok(b.some((s) => s.includes('left out of the analysis and not checked: ' + ids[4])) && b.some((s) => /Dead: 1 load, own weight \(Z −?-?4\d\.\d\d kN\)/.test(s)), 'who and what went: ' + b.join(' | '));
  const tb = RI.loadTables({ frame: r.frame, analysis: m.state.analysis, names: nameOf, t })[0].rows; ok(/left out/.test(tb.find((x) => x[0] === ids[4])[3]) && !/left out/.test(tb.find((x) => x[0] === ids[3])[3]), 'its load in the report is marked'); const T = Lv.leftTables(r.frame.left, t, nameOf); ok(T[0].rows[0][0] === ids[4] && T[1].rows[0][4].startsWith('-4'), 'and it has its table: ' + JSON.stringify(T[1].rows));
}
{ // a connection of one that is left out has no force to be checked with
  const m0 = new Model(starterState('J')); let b, c; m0.change('j', (tx) => { c = tx.addMember({ ...col(0), material: 'A992' }); const d = tx.addMember({ ...col(6000), material: 'A992' }); b = tx.addMember({ ...beam([0, 0, 3000], [6000, 0, 3000]), profile: 'W16x26', material: 'A992' }); tx.addConnection({ type: 'sheartab', beam: b, end: 'start', column: c, params: {} }); void d; }); const A = AN.cleanAnalysis({ cases: [{ id: 'D', name: 'D', kind: 'dead', selfWeight: 1, loads: [{ type: 'udl', member: b, dir: 'Z', w: -10 }] }], combos: [{ id: 'S', name: 'S', use: 'strength', factors: [{ case: 'D', f: 1.4 }] }] });
  const go = (leave) => { const a = { ...A, leave }, r = AN.analyse(m0.state, a); return JC.checkAll({ ...m0.state, analysis: a }, build(m0.state), r.frame, r.sol)[0]; }; ok(go([]).forces, 'with all of them it has forces: ' + JSON.stringify(go([])).slice(0, 200)); for (const id of [b, c]) eq([go([id]).status, go([id]).util], ['not-checked', null], 'not checked with ' + id + ' out');
}

// ---- edits, copies, the file, two people ----
{
  const { m, ids } = two({ leave: ['#4'] }), text = m.toJSON(), Md = await load('model.js'), { olderModel } = await load('older-copy.js'); eq(JSON.parse(text).version, Md.VERSION_HELD, 'the newer file'); const back = new Model(); back.load(text); eq(back.state.analysis.leave, [ids[4]], 'opened again'); ok(JSON.parse(two().m.toJSON()).version < 42 && !('leave' in JSON.parse(two().m.toJSON()).analysis), 'a project without it is written as before');
  const old = olderModel(m, { built: build(m.state), marks: markParts(build(m.state)) }); ok(old.frame && !old.model.state.analysis.leave, 'not in the copy for the older program, and it says so');
  m.change('d', (tx) => tx.removeMembers([ids[4]])); const f = AN.frameOf(m.state, m.state.analysis); eq([f.left.gone, f.lost.map((q) => q.kind), f.left.members], [[ids[4]], ['member', 'leave-gone'], []], 'one that was deleted is told, and its load'); m.undo(); eq(AN.frameOf(m.state, m.state.analysis).left.members, [ids[4]], 'and is out again when it comes back');
  let r; m.change('s', (tx) => { r = ED.splitMembers(tx, [ids[4]], { kind: 'equal', n: 2 }, { gap: 0 }); }); eq(m.state.analysis.leave.length, 2, 'cut in two: both are out'); m.change('j', (tx) => ED.joinMembers(tx, r.pieces)); eq(m.state.analysis.leave, [ids[4]], 'joined again: out'); m.undo(); m.change('b', (tx) => { const q = structuredClone(tx.s.analysis); q.leave = [r.pieces[1]]; tx.s.analysis = q; }); let j; m.change('j', (tx) => { j = ED.joinMembers(tx, r.pieces); }); ok(!m.state.analysis.leave && j.back === 1, 'when only one of them was, the joined one is in, and it is told: ' + j.back); m.undo(); m.change('b', (tx) => { tx.s.analysis = { ...tx.s.analysis, leave: [...r.pieces] }; }); m.change('j', (tx) => { j = ED.joinMembers(tx, r.pieces); }); eq(j.back, 0, 'nothing to tell when it is still out'); m.undo(); m.undo();
  const src = two({ leave: ['#4'] }), clip = CL.readClip(JSON.stringify(CL.copyClip(src.m.state, [{ kind: 'member', id: src.ids[4] }]).clip)); let id; src.m.change('p', (tx) => { id = CL.pasteInto(tx, clip, [0, 5000, 0]).refs[0].id; }); eq(src.m.state.analysis.leave, [src.ids[4], id], 'a copy of one that is out is out');
  const Live = await load('live.js'), t2 = two().m.toJSON(), x = new Model(), y = new Model(); x.load(t2); y.load(t2); const lx = Live.createLive(() => x), ly = Live.createLive(() => y), wx = [], wy = [], bind = (l, w) => l.bind({ c: 1, on() {}, localChange: (s) => w.push(s), undoStack: [], redoStack: [], pending: [], canUndo: () => false, canRedo: () => false }); bind(lx, wx); bind(ly, wy); const did = (q, fn) => q.change('q', (tx) => { const a = structuredClone(tx.s.analysis); fn(a); tx.s.analysis = a; });
  did(x, (a) => { a.leave = [x.state.members[4].id]; }); did(y, (a) => { a.bases = 'pinned'; a.supports.push({ at: [0, 0, 4000], fix: [false, true, false, false, false, false], on: { member: y.state.members[3].id, a: 3000 } }); }); const ox = wx.pop().ops, oy = wy.pop().ops; eq([ly.validate(ox), lx.validate(oy)], [null, null], 'both let through'); ly.apply(ox, 'remote'); lx.apply(oy, 'remote'); eq(x.state.analysis, y.state.analysis, 'both have the same'); eq([y.state.analysis.leave.length, x.state.analysis.bases, x.state.analysis.supports.length], [1, 'pinned', 1], 'and what each did');
}

// ---- on the page ----
{
  const { mountAnalysis } = await load('analysis-ui.js'), { m, ids } = two(); let sel = [ids[4]]; const root = document.body, said = [], files = [];
  const A = mountAnalysis({ getModel: () => m, getBuilt: () => build(m.state), getMarks: () => markParts(build(m.state)), getDims: () => null, getView: () => null, edit: (l, f) => m.change(l, f), selected: () => sel.map((id) => ({ kind: 'member', id })), select() {}, selectMany() {}, print: (s) => said.push(s), rerender() {}, download: async (name, data) => { files.push([name, data]); return true; }, safeName: () => 'x', setBreakProblems() {} });
  const draw = async () => { root.replaceChildren(...A.panel()); await tick(); }, q = (s) => root.querySelector(s), press = async (s) => { q(s).click(); await draw(); };
  await draw(); await press('[data-fa-am-leave]'); eq(m.state.analysis.leave, [ids[4]], 'left out with the button'); A.modelChanged(); await draw(); ok(/1 member left out/.test(q('[data-fa-step-state="frame"]').textContent) && q('[data-fa-leave-sums]').textContent.includes('Z -40.00 kN'), 'said before a run: ' + q('[data-fa-step-state="frame"]').textContent + q('[data-fa-leave-sums]')?.textContent); ok(q('[data-fa-am-leave]').disabled, 'one that is out is not left out twice');
  await A.run(); await draw(); ok(q('[data-fa-box-line="left"]').textContent.includes(ids[4]), 'over the results'); m.change('c', (tx) => { const a = structuredClone(tx.s.analysis); a.design = { ...a.design, code: 'asce-aisc', grade: 'A992' }; a.combos[0].use = 'strength'; tx.s.analysis = AN.cleanAnalysis(a); }); await A.run(); A.runDesign(); await draw(); ok(/4 of 5 members checked|of 5 members checked/.test(q('[data-fa-step-state="results"]').textContent), 'the heading counts it: ' + q('[data-fa-step-state="results"]').textContent); ok(q('[data-fa-des-left]'), 'and the checks say it');
  ok(/^Analyzed 4 members .*left out of the analysis/.test(said.find((s) => /^Analyzed/.test(s))), 'the run counts those it analyzed and says who is out: ' + said.find((s) => /^Analyzed/.test(s)));
  await press('[data-fa-weld-run]'); ok(q('[data-fa-weld-left]')?.textContent.includes(ids[4]) && said.at(-1).includes(ids[4]), 'the weld check says whose welds are not in it: ' + said.at(-1));
  { const { detailTools } = await load('agents.js'), T = detailTools({ model: () => m, analysis: () => A, built: () => build(m.state), marks: () => markParts(build(m.state)), selected: () => [], busy: () => null }).find((x) => x.name === 'frame_break'), out = await T.run({}); eq([out.notChecked >= 1, out.membersLeftOut], [true, [ids[4]]], 'the tool of an assistant too'); await A.runBreak(); await draw(); }
  { const s = m.state.analysis.supports.length; m.change('mid', (tx) => { const a = structuredClone(tx.s.analysis); a.supports.push({ at: [3000, 0, 4000], fix: [false, false, true, false, false, false], on: { member: ids[3], a: 3000 } }); tx.s.analysis = a; }); A.modelChanged(); await A.run(); await A.runBreak(); await draw(); const w = q('[data-fa-break-combo]').textContent; ok(!/m\d+\.\d/.test(w), 'what fails first is a member, not a piece of one: ' + w); m.undo(); A.modelChanged(); await A.run(); await draw(); eq(m.state.analysis.supports.length, s, 'back'); }
  await press('[data-fa-csv]'); await tick(); ok(files.at(-1)?.[1].includes(ids[4]) && files.at(-1)[1].includes('left out of the analysis'), 'in the tables'); await press('[data-fa-am-back]'); ok(!m.state.analysis.leave, 'brought back'); m.undo(); eq(m.state.analysis.leave, [ids[4]], 'undone');
}
for (const l of ['es-MX', 'es-ES']) eq(Object.keys(words.en).filter((k) => /^frame\.(leave|sup|step|box|lost)\./.test(k) && !words[l][k]), [], 'words in ' + l);

console.log(bad ? `test-detailcraft-analysis-left: ${bad} of ${n} failed` : `test-detailcraft-analysis-left: ${n} ok`); process.exit(bad ? 1 : 0);
