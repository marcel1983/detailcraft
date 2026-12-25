#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-turned-over.mjs: which pieces of a mark go the other way up than their sheet has them (turned-over.js) and how one lies on another (lies-on.js), where the places of
 * what is welded on are the same turned over and only how it lies tells the two apart; tubes bent up at mid-length, pipes rolled to an arc, plain pipes. Pieces made up as steel first.
 *   node tests/bin/test-detailcraft-turned-over.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js'); I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')), locale: 'en' });
const Md = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), { markOpts } = await load('mark-rules.js'), { turnedOver, waysOnto } = await load('turned-over.js'), { markedEnds } = await load('marked-end.js'), { mover } = await load('sheet-anchor.js'), { drawingSet } = await load('drawings.js'), { rotationFor } = await load('plate.js'), { moveTool } = await load('moves-ui.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': ' + JSON.stringify(a) + ' not ' + JSON.stringify(b));
const look = (m) => { const built = build(m.state); return { state: m.state, built, marks: markParts(built, markOpts(m.state)) }; }, model = (fn) => { const m = new Md.Model(Md.starterState('x')); m.change('s', (tx) => tx.setSheetSetup({ sheetGen: 2, says: ['end'] })); m.change('made', fn); return m; };
const rowOf = (x) => { const l = x.marks.assemblies.filter((r) => /^B/.test(r.mark)); eq(l.length, 1, 'one mark for the same steel'); return l[0]; }, words = (s) => s.items.filter((q) => q.k === 'text').map((q) => q.s), TOP = /^TOP|other way up/;
const over = (x, o) => { const r = rowOf(x), q = turnedOver(x, r.ids, o); return r.ids.filter((id) => q?.ids.includes(id)); };

// ---- 1. two angles on each side of nothing: at the same places turned over, but with their legs the other way ----
/** A beam with an angle at each end on one side of its web, at mid-depth, the standing leg down. up: 1 as it should be, -1 on its head; back, flip: only how it was drawn. */
function beam(tx, { y, up = 1, back = false, flip = false, L = 5000 }) {
  const dn = up * (flip ? -1 : 1), X = (s) => (back ? L - s : s), P = (s, w) => [s, y + up * w, 3000];
  const a = [P(back ? L : 0, 0), P(back ? 0 : L, 0)], id = tx.addMember({ type: 'beam', profile: 'W16x26', position: 'middle', start: a[0], end: a[1], rotation: rotationFor(...a, [0, 0, dn]) });
  for (const s of [100, 4900]) { const q = [P(s - 50, 42), P(s + 50, 42)]; tx.addMember({ type: 'plate', profile: 'L3x3x1/4', position: 'middle', start: q[0], end: q[1], rotation: rotationFor(...q, [0, 0, up]), attach: id, weld: 6 }); }
  return { id, up, back, flip, X };
}
{
  const list = [], x = look(model((tx) => { list.push(beam(tx, { y: 0 }), beam(tx, { y: 1500, up: -1 })); })), r = rowOf(x); eq(over(x), [list[1].id], 'the second beam lies on its head');
  const s = drawingSet(x.state, x.built, x.marks, { date: 'x' }).sheets.find((q) => q.id === 'assembly:' + r.mark); ok(words(s).some((q) => /^1 of the 2 pieces go the other way up/.test(q)) && words(s).some((q) => /^TOP in 1 of 2/.test(q)), 'and its sheet says so');
}
for (const first of [0, 1, 2, 3, 4, 5, 6, 7]) {   // whatever way each was drawn, and whichever is the first one
  const all = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => (n + first) % 8), list = [], x = look(model((tx) => { all.forEach((n, i) => list.push(beam(tx, { y: 1500 * i, up: n & 4 ? -1 : 1, back: !!(n & 1), flip: !!(n & 2) }))); })), r = rowOf(x);
  const of = (id) => list.find((q) => q.id === id), side = (q) => q.up * (q.flip ? -1 : 1), top = of(r.ids[0]).flip ? -1 : 1;   // the upper side of the sheet: the first one's v, which is its true upper side when it was drawn so
  eq(over(x), r.ids.filter((id) => of(id).up * top < 0), 'drawn every way, first ' + first); ok(list.every((q) => Math.sign(x.built.byId.get(q.id).frame.v[2]) === side(q)), 'and they are drawn so');
  // the same turns read for the bolts of a sheet and for the notes that go from one piece to an equal one: end for end and over as it was drawn
  const a = of(r.ids[0]); for (const id of r.ids.slice(1)) { const b = of(id), rev = a.back !== b.back, fv = a.flip !== b.flip, want = rev ? (fv ? 'ru' : 'rv') : fv ? 'rx' : 'id'; eq(waysOnto(x, id, a.id), [want], 'one way only'); eq(mover('assembly', a.id, id, x)?.turn, [rev, rev !== fv, fv], 'a note goes to the same steel'); }
}
// ---- 2. bent up at mid-length: a square or a round tube has the camber up however its section was turned ----
const tube = (profile, rots, more = () => ({})) => look(model((tx) => rots.forEach((rotation, i) => tx.addMember({ type: 'beam', profile, position: 'middle', start: [0, 2000 * i, 3000], end: [6000, 2000 * i, 3000], rotation, ...more(rotation, i) }))));
for (const p of ['HSS6x6x1/4', 'Pipe4STD']) for (const [rots, n] of [[[0, 180], 0], [[0, 90, 270, 180], 0], [[90, 180], 0], [[180, 0], 2], [[180, 90, 0], 3], [[180], 1]]) for (const alone of [false, true]) {
  const x = tube(p, rots, () => ({ camber: 20 })); eq(over(x, { alone }).length, n, p + ' with camber, turned ' + rots + (alone ? ', the part' : '')); const q = markedEnds(x, rowOf(x)); ok([...q.of.values()].every((e) => e.both), p + ' with camber: either way round');
}
{ const x = tube('HSS6x6x1/4', [0, 180], () => ({ camber: 20 })), all = [...drawingSet(x.state, x.built, x.marks, { date: 'x' }).sheets.filter((s) => /^(assembly|shop)/.test(s.id))]; ok(all.length && !all.some((s) => words(s).some((q) => TOP.test(q))), 'no TOP on their sheets'); }
eq(over(tube('W16x26', [0, 180], () => ({ camber: 20 }))).length, 0, 'an I shape as before'); eq(over(tube('W16x26', [180, 0], () => ({ camber: 20 }))).length, 2, 'the first one drawn on its head: its sketch points down, and all go so');
// a tube with camber and something welded on: its mark tells the sides apart, and so does this
{ const x = look(model((tx) => { for (const [i, r] of [[0, 0], [1, 180]]) { const y = 2000 * i, id = tx.addMember({ type: 'beam', profile: 'HSS6x6x1/4', position: 'middle', start: [0, y, 3000], end: [6000, y, 3000], rotation: r, camber: 20 }), a = [1000, y, 3000 + 81], b = [1200, y, 3000 + 81]; tx.addMember({ type: 'plate', profile: 'PL10x90', position: 'middle', start: a, end: b, rotation: rotationFor(a, b, [0, 0, 1]), attach: id, weld: 6 }); } })); eq(over(x).length, 0, 'with a plate on top, both have it up'); }
// ---- 3. round pipes: no upper side of their own ----
const arc = (axis, ...l) => tube('Pipe4STD', l.map((q) => q[0]), (r, i) => ({ curve: { axis, rise: l[i][1] } }));
{ const x = arc('weak', [0, 200], [180, -200]); eq([over(x).length, over(x, { alone: true }).length], [0, 0], 'rolled and lying flat, the same way'); ok([...markedEnds(x, rowOf(x)).of.values()].every((e) => e.both), 'either way round'); }
{ const x = arc('strong', [0, 200], [0, -200]); eq([over(x).length, over(x, { alone: true }).length], [1, 1], 'one arc rises and the other hangs: that is the other way up'); }
{ const x = arc('strong', [0, 200], [180, -200]); eq(over(x).length, 0, 'both rise'); } eq(over(tube('Pipe4STD', [0, 180, 90])).length, 0, 'straight and bare');
{ // equal pipes rolled to one arc, in several planes: all of them either way round, not one of them by a marked end
  const x = arc('weak', [0, 200], [90, 200], [180, 200], [270, 200], [40, 200]); eq([...markedEnds(x, rowOf(x)).of.values()].map((e) => !!e.both), [true, true, true, true, true], 'equal arcs'); }
// ---- 4. and what is as it was ----
eq(over(tube('WT6x20', [0, 180])).length, 1, 'a tee'); eq(over(tube('C10x20', [0, 180])).length, 0, 'a bare channel turned end for end'); eq(over(tube('HSS6x4x1/4', [0, 180])).length, 0, 'a tube'); eq(over(tube('W16x26', [0, 180])).length, 0, 'a beam');
// ---- 5. the bar of the drawings before a sheet is drawn ----
{
  const was = globalThis.document, node = () => ({ style: {}, hidden: false, append() {}, addEventListener() {}, setAttribute() {}, contains: () => true, classList: { toggle() {}, add() {}, remove() {} }, focus() {} }); globalThis.document = { createElement: node, createTextNode: node };
  try { const T = moveTool({ bar: node(), canvas: node(), sheet: () => null, commit() {}, paint() {}, sync() {}, say() {}, take() {}, state: () => ({}) }), tool = T?.panel ? T : T?.tool; const slot = node(); tool.panel(slot); ok(slot.hidden, 'nothing to move, and no error'); tool.paint(); tool.changed(); } catch (e) { ok(false, 'opened with no sheet: ' + e.message); }
  globalThis.document = was;
}
console.log((fail ? 'FAILED ' : 'ok ') + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
