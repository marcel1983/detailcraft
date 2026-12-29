#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-hand-welds.mjs — welds put in by hand (hand-welds.js): where they can go, how they follow their parts, what makes one a problem, their weights, the
 * list, the marks, the drawings, a split, a join, a trim, a copy, a mirror, live sharing, the file and IFC. DOM-free.
 *   node bin/test-detailcraft-hand-welds.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), { markParts, weldForm } = await load('marks.js'), H = await load('hand-welds.js'), W = await load('weld-list.js'), { weldMetal } = await load('fasteners.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const near = (a, b, m, tol = 1e-3) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b}`);
const throws = (fn, m) => { try { fn(); ok(false, m); } catch { pass++; } };

/** A beam with its top at z 0 along X, and a plate 300 x 100 x 10 standing on it from x 1000, across the middle of the flange. */
function tee({ attach = false, weld = 0 } = {}) {
  const m = new Md.Model(Md.starterState('Made up'));
  const ids = {};
  m.change('a', (tx) => {
    ids.beam = tx.addMember({ type: 'beam', profile: 'W12X26', position: 'top', start: [0, 0, 0], end: [6000, 0, 0] });
    ids.plate = tx.addMember({ type: 'plate', profile: 'PL10x100', position: 'middle', rotation: 90, start: [1000, 0, 50], end: [1300, 0, 50], ...(attach ? { attach: ids.beam, ...(weld ? { weld } : {}) } : {}) });
  });
  const made = () => { const built = build(m.state); return { built, marks: markParts(built) }; };
  return { m, ...ids, made, part: (id) => made().built.byId.get(id) };
}
const memberOf = (m) => (id) => m.member(id);
const seamsOf = (g) => H.seams(g.part(g.plate), g.part(g.beam), { memberOf: memberOf(g.m) });

// ---- where two parts touch ----
const g = tee({ attach: true });
const all = seamsOf(g), edge = all.find((s) => s.at.kind === 'edge' && s.at.v > 0);
ok(edge && edge.two && edge.at.part === g.plate && edge.at.from === 0 && edge.at.to === null, 'the plate\'s lower edge, both faces: ' + JSON.stringify(all.map((s) => s.at)));
near(edge.length, 300, 'as long as the plate');
ok(edge.path.every((p) => Math.abs(p[2]) < 1e-6 && Math.abs(Math.abs(p[1]) - 5) < 1e-6), 'at the root of the fillet, on the face of the plate');
ok(!all.some((s) => s.at.edge === 1 || s.at.edge === 3), 'the ends that only stand on the flange are no place for one');
{
  const m = new Md.Model(Md.starterState('Made up')); let p, c;
  m.change('a', (tx) => { c = tx.addMember({ type: 'column', profile: 'W10X49', start: [0, 0, 0], end: [0, 0, 3000] }); p = tx.addMember({ type: 'plate', profile: 'PL20x400', start: [-200, 0, -10], end: [200, 0, -10] }); });
  const b = build(m.state), s = H.seams(b.byId.get(c), b.byId.get(p), { memberOf: memberOf(m) });
  ok(s.some((q) => q.whole && q.at.kind === 'line' && q.at.part === c), 'round the end of a column on its base plate');
  ok(s.filter((q) => q.at.kind === 'line' && !q.whole).length >= 6, 'and each side of its section');
  m.change('w', (tx) => tx.addWeld({ on: [c, p], at: s.find((q) => q.whole).at, type: 'fillet', size: 8, allRound: true, field: true }));
  const w = build(m.state).welds.find((q) => q.hand);
  ok(w && w.allRound && w.field, 'a weld all round');
}

// ---- one is put in ----
let id;
g.m.change('w', (tx) => { id = tx.addWeld({ on: [g.plate, g.beam], at: edge.at, type: 'fillet', size: 6, sides: 'both' }); });
let { built, marks } = g.made(), w = built.welds.find((x) => x.hand === id);
ok(/^y\d+$/.test(id) && w, 'it is in the build');
ok(w.between[0] === g.beam && w.between[1] === g.plate, 'the part that carries comes first');
near(w.length, 600, 'both sides are in its length'); near(w.lineLength, 300, 'and its line is there too');
near(weldMetal(w, built).kg, 6 * 6 / 2 * 600 * 7.85e-6, 'the metal is counted once');
ok(!built.problems.some((p) => p.ref === id), 'no problem with it');
const count = (patch) => { g.m.change('u', (tx) => tx.updateWeld(id, patch)); const b = g.made().built, x = b.welds.find((q) => q.hand === id); return x && { L: x.length, n: x.sideLengths, kg: weldMetal(x, b)?.kg ?? null, w: x, b }; };
{
  let r = count({ len: 50, pitch: 100, sides: 'near' }); near(r.L, 150, '50 every 100 on 300: three');
  r = count({ sides: 'stagger' }); ok(r.n[0] === 150 && r.n[1] === 150, 'staggered: three each side ' + r.n);
  r = count({ sides: 'stagger', len: 60 }); ok(r.n[0] === 180 && r.n[1] === 120, 'the far side starts half a pitch on ' + r.n);
  r = count({ len: null, pitch: null, sides: 'both', sizeFar: 8 }); near(r.kg, (36 + 64) / 2 * 300 * 7.85e-6, 'two sizes');
  r = count({ sizeFar: null, type: 'pjp', sides: 'near', groove: { angle: 45, depth: 6, throat: 5 } }); near(r.kg, 300 * 18 * 7.85e-6, 'a bevel of 6 at 45°');
  r = count({ type: 'cjp', groove: { angle: 45, root: 5, bar: true } }); near(r.kg, 300 * (5 * 10 + 50) * 7.85e-6, 'CJP through 10 mm');
  r = count({ type: 'plug', groove: null, size: 20, pitch: 100 }); near(r.kg, 4 * 10 * Math.PI * 100 * 7.85e-6, 'four plugs');
  r = count({ type: 'flare', pitch: null, size: null, groove: { throat: 5 } }); ok(r.kg === null, 'a flare groove has no metal worked out');
  r = count({ type: 'fillet', size: 6, sides: 'both', groove: null }); near(r.L, 600, 'back to what it was');
}
throws(() => g.m.change('x', (tx) => tx.addWeld({ on: [g.plate, 'm99999'], at: edge.at, type: 'fillet', size: 6 })), 'a part that is not there');
throws(() => g.m.change('x', (tx) => tx.addWeld({ on: [g.plate, g.beam], at: edge.at, type: 'solder' })), 'a kind that is not one');

// ---- it follows ----
const lineOf = () => g.made().built.welds.find((x) => x.hand === id);
g.m.change('mv', (tx) => tx.updateMember(g.plate, { start: [2000, 0, 50], end: [2300, 0, 50] }));
near(Math.min(...lineOf().path.map((p) => p[0])), 2000, 'it goes with the plate');
g.m.change('len', (tx) => tx.updateMember(g.plate, { end: [2500, 0, 50] }));
near(lineOf().length, 1000, 'and is as long as its edge');
g.m.undo(); near(lineOf().length, 600, 'undo'); g.m.undo(); g.m.redo(); g.m.undo(); near(Math.min(...lineOf().path.map((p) => p[0])), 1000, 'undo and redo');
// a part of the edge stays on the same steel when the plate is made longer at its start
g.m.change('part', (tx) => tx.updateWeld(id, { at: { ...g.m.state.welds[0].at, from: 100, to: 200 } }));
const xs = () => { const x = lineOf().path.map((p) => p[0]); return [Math.min(...x), Math.max(...x)].map((v) => Math.round(v * 1000) / 1000); };
const was = xs().join();
g.m.change('longer', (tx) => tx.updateMember(g.plate, { start: [900, 0, 50] })); ok(xs().join() === was, 'the plate longer at its start: ' + xs() + ' vs ' + was);
g.m.change('longer', (tx) => tx.updateMember(g.plate, { end: [1400, 0, 50] })); ok(xs().join() === was, 'and at its end: ' + xs());
g.m.undo(); g.m.undo(); g.m.undo();

// ---- what makes it a problem ----
const trouble = () => { const b = g.made().built; return { made: b.welds.some((x) => x.hand === id), said: b.problems.filter((p) => p.ref === id).map((p) => p.text) }; };
g.m.change('off', (tx) => tx.updateMember(g.plate, { start: [1000, 0, 150], end: [1300, 0, 150] }));
{ const r = trouble(); ok(!r.made && r.said.length === 1 && /do not touch/.test(r.said[0]), 'moved off the beam: a problem, no metal ' + r.said); }
g.m.undo();
const kept = JSON.stringify(g.m.state.welds);
g.m.change('shape', (tx) => tx.updateMember(g.plate, { outline: { pts: [[0, -50], [300, -50], [300, 50], [150, 80], [0, 50]] }, profile: 'PL10x130' }));
{ const r = trouble(), e = g.m.state.welds[0].at; ok(r.made && !e.lost && e.of === 5, 'another corner elsewhere: it stays on its edge ' + JSON.stringify(e) + r.said); }
g.m.undo(); ok(JSON.stringify(g.m.state.welds) === kept, 'undo gives the same record');
{
  const a = g.m.state.welds[0].at.edge, pts = a === 0 ? [[0, 0], [150, -50], [300, 0], [300, 50], [0, 50]] : [[0, -50], [300, -50], [300, 0], [150, 50], [0, 0]];
  g.m.change('gone', (tx) => tx.updateMember(g.plate, { outline: { pts } }));
  const r = trouble(); ok(!r.made && g.m.state.welds.length === 1 && /edge/.test(r.said[0] || ''), 'its edge cut to a point: listed as a problem, not moved ' + r.said);
  ok(g.made().built.handWelds.get(id).problem, 'and its row says why');
  g.m.undo();
}
g.m.change('range', (tx) => tx.updateWeld(id, { at: { ...g.m.state.welds[0].at, from: 0, to: 280 } }));
g.m.change('short', (tx) => tx.updateMember(g.plate, { end: [1200, 0, 50] }));
{ const r = trouble(); ok(!r.made && /past an end|gone/.test(r.said[0] || ''), 'longer than its edge: ' + r.said); }
g.m.undo(); g.m.undo();
{
  const f = tee(), s = seamsOf(f).find((q) => q.at.kind === 'edge'); let y;
  f.m.change('w', (tx) => { y = tx.addWeld({ on: [f.beam, f.plate], at: s.at, type: 'fillet', size: 6 }); });
  ok(f.made().built.problems.some((p) => p.ref === y && /two assemblies/.test(p.text)), 'a shop weld between two assemblies is said');
  f.m.change('w', (tx) => tx.updateWeld(y, { field: true })); ok(!f.made().built.problems.some((p) => p.ref === y), 'made on site it is right');
  const d = tee({ attach: true, weld: 6 }); d.m.change('w', (tx) => { y = tx.addWeld({ on: [d.beam, d.plate], at: s.at && { ...s.at, part: d.plate }, type: 'fillet', size: 6 }); });
  ok(d.made().built.problems.some((p) => p.ref === y && /counted/.test(p.text)), 'and two welds on one pair');
}

// ---- the list ----
({ built, marks } = g.made());
{
  const rows = W.weldRows(g.m.state, built, marks), r = rows.find((x) => x.hand === id);
  ok(W.columnsOf(rows).slice(0, W.COLUMNS.length + 7).join() === [...W.COLUMNS, ...W.HAND_COLUMNS].join() && r.length === 600 && r.line === 300 && r.sides === 'both' && r.field === 'shop', 'its row: ' + JSON.stringify(r));
  const csv = W.weldCsv(rows).split('\r\n'); ok(csv[0].startsWith(W.weldCsv([]).split('\r\n')[0].split(',Size that counts')[0] + ','), 'the new columns are the last');
  ok(r.id === '1' && csv.some((l) => l.includes(',1,300,')), 'called by its number, not by its id: ' + r.id);
  ok(JSON.parse(W.weldJson(rows, 'x')).welds.some((x) => x.id === id && x.line === 300), 'and in the JSON');
}

// ---- marks ----
{
  const two = () => { const a = tee({ attach: true }); let b, p; a.m.change('b', (tx) => { b = tx.addMember({ type: 'beam', profile: 'W12X26', position: 'top', start: [0, 3000, 0], end: [6000, 3000, 0] }); p = tx.addMember({ type: 'plate', profile: 'PL10x100', rotation: 90, start: [1000, 3000, 50], end: [1300, 3000, 50], attach: b }); }); return { ...a, b, p }; };
  const a = two(), M = () => { const k = a.made(); return [k.marks.asmMark.get(a.beam), k.marks.asmMark.get(a.b)]; };
  ok(M()[0] === M()[1], 'alike');
  const at = seamsOf(a).find((s) => s.at.kind === 'edge' && s.at.v > 0).at;
  a.m.change('w', (tx) => tx.addWeld({ on: [a.beam, a.plate], at, type: 'fillet', size: 6 })); ok(M()[0] !== M()[1], 'one welded by hand is another assembly');
  a.m.change('w', (tx) => tx.addWeld({ on: [a.b, a.p], at: { ...at, part: a.p }, type: 'fillet', size: 6 })); ok(M()[0] === M()[1], 'the same weld on both: one mark');
  a.m.change('w', (tx) => tx.updateWeld(a.m.state.welds[1].id, { at: { ...at, part: a.p, from: 50, to: 250 } })); ok(M()[0] !== M()[1], 'at another place it is not');
  a.m.change('w', (tx) => tx.updateWeld(a.m.state.welds[1].id, { at: { ...at, part: a.p }, size: 8 })); ok(M()[0] !== M()[1], 'nor of another size');
  const plain = tee({ attach: true, weld: 5 }).made().built.welds[0]; ok(!JSON.stringify(weldForm(plain)).includes('hand'), 'the form of the other welds is as it was');
}

// ---- the file ----
{
  const text = g.m.toJSON(), back = Md.Model.load ? Md.readModel(text) : Md.readModel(text);
  ok(JSON.parse(text).version === 10 && JSON.stringify(back.state.welds) === JSON.stringify(g.m.state.welds), 'version 10, and the same after reading');
  ok(JSON.parse(tee().m.toJSON()).version < 8 && !('welds' in JSON.parse(tee().m.toJSON())), 'a model without them is written as before');
  const bad = JSON.parse(text); bad.welds.push({ id: 'y9', on: ['m1'], type: 'fillet' }, { ...bad.welds[0], id: 'y9', on: ['j77.plate', g.beam], at: { ...bad.welds[0].at, part: 'j77.plate' } });
  const r = Md.readModel(JSON.stringify(bad)); ok(r.state.welds.length === 2 && r.warnings.length === 1, 'a row that is not a weld is left out and said: ' + r.warnings);
  ok(build(r.state).problems.some((p) => p.ref === 'y9'), 'one on a part that is not there stays, as a problem');
  g.m.change('del', (tx) => tx.removeMembers([g.plate])); ok(!g.m.state.welds, 'it goes with its part'); g.m.undo(); ok(g.m.state.welds.length === 1, 'and comes back with it');
  g.m.change('del', (tx) => tx.removeWelds([id])); ok(!('welds' in g.m.state), 'taken out'); g.m.undo();
}
// ---- copy, mirror, move, split, join, trim, lock, live ----
const Cl = await load('clipboard.js'), X = await load('transform.js'), Ed = await load('edit-members.js');
const set = (o = {}) => { const a = tee({ attach: true }), s = seamsOf(a).find((q) => q.at.kind === 'edge' && q.at.v > 0); let y; a.m.change('w', (tx) => { y = tx.addWeld({ on: [a.beam, a.plate], at: s.at, type: 'fillet', size: 6, sides: 'both', ...o }); }); return { ...a, y }; };
const pathOf = (a, y = a.y) => a.made().built.welds.find((x) => x.hand === y)?.path, ends = (p) => [Math.min(...p.map((q) => q[0])), Math.max(...p.map((q) => q[0]))].map((v) => Math.round(v * 100) / 100).join();
{
  const a = set(), refs = [a.beam, a.plate].map((k) => ({ kind: 'member', id: k }));
  const { clip } = Cl.copyClip(a.m.state, refs), back = Cl.readClip(JSON.stringify(clip));
  ok(back.welds.length === 1, 'the weld is in the clipboard');
  a.m.change('p', (tx) => Cl.pasteInto(tx, back, [0, 2000, 0]));
  const [w0, w1] = a.m.state.welds; ok(w1 && w1.id !== w0.id && w1.on.every((k) => !w0.on.includes(k)) && w1.at.part === w1.on[1], 'and comes in on the copies ' + JSON.stringify(w1));
  near(pathOf(a, w1.id)[0][1] - pathOf(a, w0.id)[0][1], 2000, 'at its place there');
  ok(!('welds' in Cl.copyClip(a.m.state, [refs[1]]).clip), 'one part alone does not take it');
  a.m.undo(); ok(a.m.state.welds.length === 1, 'undo of the paste');
}
{
  const a = set({ at: undefined }.at ? {} : {}), p0 = pathOf(a); a.m.change('half', (tx) => tx.updateWeld(a.y, { at: { ...a.m.state.welds[0].at, from: 0, to: 100 }, sides: 'near' }));
  const was = pathOf(a).map((p) => [-p[0], p[1], p[2]]);
  a.m.change('mir', (tx) => X.transformRefs(tx, a.m.state, [a.beam, a.plate].map((k) => ({ kind: 'member', id: k })), X.mirrorXf([0, 0], [0, 1])));
  const now = pathOf(a), d = (p) => Math.min(...was.map((q) => Math.hypot(...q.map((v, i) => v - p[i])))); ok(now && now.every((p) => d(p) < 0.01), 'its mirror image is at the image of its line: ' + JSON.stringify([was, now, a.m.state.welds[0].at]) + (p0 ? '' : 'none'));
  const b = set(), q0 = pathOf(b); b.m.change('mv', (tx) => X.transformRefs(tx, b.m.state, [b.beam, b.plate].map((k) => ({ kind: 'member', id: k })), X.rotateXf([0, 0], 90)));
  const q1 = pathOf(b); near(q1[0][1], q0[0][0], 'turned with both parts');
}
{
  const a = set(); let r;
  a.m.change('split', (tx) => { r = Ed.splitMembers(tx, [a.beam], { kind: 'distance', x: 600 }); });
  let q = a.m.state.welds[0]; ok(q.on[0] === r.pieces[1] && q.on[1] === a.plate, 'a cut before it: it is on the second piece ' + q.on); ok(ends(pathOf(a)) === '1000,1300', 'at the same place');
  a.m.undo(); ok(a.m.state.welds[0].on[0] === a.beam, 'undo');
  throws(() => a.m.change('split', (tx) => Ed.splitMembers(tx, [a.beam], { kind: 'distance', x: 1100 })), 'no cut through it');
  // a line on the beam itself
  const b = tee({ attach: true }); let y; b.m.change('w', (tx) => { y = tx.addWeld({ on: [b.beam, b.plate], at: { kind: 'line', part: b.beam, pts: [[1050, 5, b.part(b.beam).profile.depth / 2], [1250, 5, b.part(b.beam).profile.depth / 2]] }, type: 'fillet', size: 6 }); });
  const pb = pathOf(b, y); ok(pb && ends(pb) === '1050,1250', 'a line between two points');
  b.m.change('split', (tx) => { r = Ed.splitMembers(tx, [b.beam], { kind: 'distance', x: 600 }); }); ok(b.m.state.welds[0].at.part === r.pieces[1] && ends(pathOf(b, y)) === '1050,1250', 'split: the line is measured on its new piece ' + JSON.stringify(b.m.state.welds[0]));
  b.m.change('join', (tx) => Ed.joinMembers(tx, r.pieces)); ok(b.m.state.members.length === 2 && ends(pathOf(b, y) || [[0]]) === '1050,1250', 'and on the joined beam ' + JSON.stringify(b.m.state.welds));
  b.m.change('trim', (tx) => Ed.trimMembers(tx, [b.beam], { kind: 'plane', p: [500, 0, 0], n: [1, 0, 0] }, { end: 'start' })); ok(ends(pathOf(b, y) || [[0]]) === '1050,1250', 'a beam trimmed at its start leaves it where it was ' + JSON.stringify(b.m.state.members[0].start));
}
{
  const a = set(); a.m.change('lock', (tx) => tx.setLocked([a.beam], true));
  throws(() => a.m.change('x', (tx) => tx.updateWeld(a.y, { size: 8 })), 'a weld on a locked beam is locked'); throws(() => a.m.change('x', (tx) => tx.removeWelds([a.y])), 'and is not taken off');
}
{
  const { createLive } = await load('live.js'), a = set(), b = set(), L = createLive(() => a.m), put = (path, v) => L.validate([{ o: 'put', path, v }]);
  ok(put(['welds', '#' + a.y, 'size'], 8) === null, 'live: a weld is changed ' + put(['welds', '#' + a.y, 'size'], 8)); ok(put(['welds', '#' + a.y, 'type'], 'solder') !== null, 'but not to nonsense');
  const wire = [], B = createLive(() => b.m); L.bind({ c: 1, on() {}, localChange: (q) => wire.push(q), undoStack: [], redoStack: [], pending: [], canUndo: () => false, canRedo: () => false });
  a.m.change('x', (tx) => { tx.updateWeld(a.y, { size: 8 }); }); a.m.change('x', (tx) => { tx.addWeld({ ...a.m.state.welds[0], id: undefined, type: 'plug', size: 20 }); });
  for (const q of wire) { ok(B.validate(q.ops) === null, 'let in'); B.apply(q.ops, 'remote'); }
  ok(b.m.state.welds.length === 2 && JSON.stringify(b.m.state.welds) === JSON.stringify(a.m.state.welds), 'the same welds on the other side');
  const add = wire[1].ops.find((o) => o.path?.[0] === 'welds'); ok(add?.v && B.validate([{ ...add, id: 'y99', v: { ...add.v, id: 'y99', on: ['j999.plate', a.beam], at: { ...add.v.at, part: a.beam } } }]) !== null, 'one on a connection that is not there is refused');
}

// ---- IFC ----
{
  const { writeIfc } = await load('ifc.js'), { importIfc } = await load('ifc-import.js'), WI = await load('ifc/api.js'), api = new WI.IfcAPI(); await api.Init();
  const out = (a) => { const { built: b, marks: k } = a.made(); return writeIfc(a.m.state, b, k, [], { now: new Date('2026-01-01T00:00:00Z') }); };
  const plain = out(tee({ attach: true })); ok(!plain.includes('IFCFASTENER'), 'no weld, no word of it');
  for (const field of [false, true]) {
    const a = set({ field, sides: 'stagger', len: 50, pitch: 100, sizeFar: 8 }), text = out(a), r = await importIfc(WI, api, new TextEncoder().encode(text)), n = r.state.welds?.[0];
    ok(/IFCFASTENER\(.*\.WELD\.\)/.test(text) && /IFCRELCONNECTSWITHREALIZINGELEMENTS\(.*'Weld'\)/.test(text), 'a fastener that is a weld, and what it joins');
    ok(!r.state.bolts?.length, 'it does not come back as a bolt'); ok(n && n.at.kind === 'edge' && n.sides === 'stagger' && n.pitch === 100 && n.sizeFar === 8 && !!n.field === field, 'and is the same weld: ' + JSON.stringify([n, r.report.notConverted]));
    const b0 = a.made().built.welds.find((x) => x.hand), b1 = build(r.state).welds.find((x) => x.hand); ok(b1 && Math.abs(b0.length - b1.length) < 0.01 && Math.hypot(...b0.path[0].map((v, i) => v - b1.path[0][i])) + Math.hypot(...b0.path[0].map((v, i) => v - b1.path.at(-1)[i])) < 300.1, 'in the same place');
    const alien = text.replace(/'WeldDefinition'/g, "'Other'"), q = await importIfc(WI, api, new TextEncoder().encode(alien)); ok(!q.state.welds && !q.state.bolts?.length && q.report.notConverted.some((x) => x.cls === 'IfcFastener'), 'a weld of another program is counted, not made a bolt');
  }
}

// ---- the drawings ----
{
  const Dr = await load('drawings.js'), sheets = (a) => { const { built: b, marks: k } = a.made(); return Dr.drawingSet(a.m.state, b, k, {}).sheets; }, words = (s) => s.items.filter((i) => i.s !== undefined || i.t === 'T' || i.text !== undefined).map((i) => String(i.s ?? i.text ?? '')).join('|');
  const a = set({ sides: 'stagger', sizeFar: 8, len: 50, pitch: 100 }), sh = sheets(a).find((s) => s.id.startsWith('assembly:')), mk = (sh.marks || []).filter((m) => m.kind === 'weld');
  ok(mk.length === 1 && mk[0].id.endsWith('|' + a.y), 'one symbol on the assembly drawing: ' + JSON.stringify(mk)); ok(words(sh).includes('50-100') && /staggered/.test(words(sh)), 'its pitch, and the note');
  a.m.change('more', (tx) => tx.addWeld({ on: [a.beam, a.plate], at: { ...a.m.state.welds[0].at, from: 0, to: 80 }, type: 'fillet', size: 10 })); ok(sheets(a).find((s) => s.id.startsWith('assembly:')).marks.filter((m) => m.kind === 'weld').length === 2, 'two welds between the same parts: two symbols');
  // two assemblies welded on site: a detail of the joint
  const b = tee(), at = seamsOf(b).find((q) => q.at.kind === 'edge').at, before = sheets(b).length; b.m.change('w', (tx) => tx.addWeld({ on: [b.beam, b.plate], at, type: 'fillet', size: 6, field: true }));
  const fs2 = sheets(b), fd = fs2.find((s) => (s.marks || []).some((m) => m.kind === 'weld')); ok(fs2.length === before + 1 && fd && /made on site/.test(words(fd)), 'a site weld has a detail on the field connections sheet: ' + fs2.map((s) => s.id));
  ok(H.cleanHandWeld({ on: [b.plate, b.beam], at: { ...at, edge: -1 }, type: 'fillet', size: 6 }).allRound, 'one round a whole outline says so in its symbol');
}
// ---- an edit of both ends, a cut at the start, more than one thing in one edit ----
{
  const at0 = seamsOf(tee({ attach: true })).find((s) => s.at.kind === 'edge' && s.at.v > 0).at;
  const put = (at, on = 'plate') => { const a = tee({ attach: true }); let y; a.m.change('w', (tx) => { y = tx.addWeld({ on: [a.beam, a.plate], at: { ...at, part: a[on] }, type: 'fillet', size: 6 }); }); a.y = y; a.at = () => ({ x: pathOf(a) && ends(pathOf(a)), said: a.made().built.problems.filter((p) => p.ref === y).map((p) => p.text).join(' ') }); a.do = (id, patch) => a.m.change('e', (tx) => tx.updateMember(a[id], patch)); return a; };
  for (const edge of [0, 2]) {   // the two long edges run opposite ways
    const at = edge ? { ...at0, edge: (at0.edge + 2) % 4, dir: at0.dir.map((v) => -v) } : at0, a = put({ ...at, from: 50, to: 250 }), rec = () => a.m.state.welds[0].at, x0 = () => { const P = H.placeOf(a.part(a.plate), rec()); return P.near && ends(P.near); }, was = JSON.stringify([rec().from, rec().to]);
    ok(x0() === '1050,1250', 'edge ' + edge + ': ' + x0());
    a.do('plate', { start: [1150, 0, 50] }); ok(x0() === undefined && /past an end/.test(a.at().said), 'cut back at its start: a problem, not a shorter weld ' + JSON.stringify([rec(), a.at()]));
    { const r = Md.readModel(a.m.toJSON()).state.welds; ok(JSON.stringify(r) === JSON.stringify(a.m.state.welds), 'and so it is in the file ' + JSON.stringify(r)); }
    a.do('plate', { start: [1000, 0, 50] }); ok(x0() === '1050,1250' && JSON.stringify([rec().from, rec().to]) === was, 'put back: as it was ' + x0());
    a.do('plate', { start: [1400, 0, 50], end: [1700, 0, 50] }); ok(x0() === '1450,1650', 'moved whole: it goes along ' + x0()); a.m.undo();
    a.do('plate', { start: [960, 0, 50], end: [1340, 0, 50] }); ok(x0() === '1050,1250', 'longer at both ends in one edit: it stays ' + x0());
    a.do('plate', { start: [1260, 0, 50], end: [1500, 0, 50] }); ok(!x0() && rec(), 'cut away under it'); a.do('plate', { start: [1000, 0, 50], end: [1300, 0, 50] }); ok(x0() === '1050,1250', 'and back ' + x0());
  }
  const h = tee().part('m1')?.profile || tee({}).made().built.parts[0].profile, top = h.depth / 2;
  const b = put({ kind: 'line', pts: [[1050, 5, top], [1250, 5, top]] }, 'beam'); b.do('beam', { start: [-100, 0, 0], end: [6200, 0, 0] }); ok(b.at().x === '1050,1250', 'a line on a beam made longer at both ends ' + JSON.stringify(b.at()));
  b.do('beam', { start: [-100, 500, 0], end: [6200, 500, 0] }); ok(b.m.state.welds[0].at.pts[0][0] === 1150, 'moved whole: its line is the same');
  const c = put({ kind: 'line', pts: [[100, -50, 5], [200, -50, 5]] }); c.do('plate', { profile: 'PL12x100', start: [900, 0, 50] }); ok(c.at().x === '1100,1200' && c.m.state.welds[0].at.pts.every((p) => p[2] === 6), 'another thickness and another start in one edit ' + JSON.stringify([c.at(), c.m.state.welds[0].at]));
  const d = put({ ...at0, edge: 1, dir: [0, 1], from: 20, to: 80 }); d.do('plate', { profile: 'PL10x120' }); ok(d.m.state.welds[0].at.from === 30 && d.m.state.welds[0].at.to === 90, 'a wider plate: a weld on its end stays on the steel ' + JSON.stringify(d.m.state.welds[0].at));
}
// ---- the names, one side, the assembly's own weld, made in ----
{
  const a = set(); let y2; a.m.change('w', (tx) => { y2 = tx.addWeld({ ...a.m.state.welds[0] }); }); const [w1, w2] = a.m.state.welds; ok(w1.no === 1 && w2.no === 2 && H.weldName(w2) === '2', 'numbered 1, 2');
  const q = new Md.Model(); q.load(a.m.toJSON()); q.takeIdBlock(); let y3; q.change('w', (tx) => { y3 = tx.addWeld({ ...q.state.welds[0] }); }); ok(y3.length > 9 && H.weldName(q.state.welds[2]) === '3', 'after the file is opened again the next one is 3, whatever its id: ' + y3);
  ok(build(q.state).problems.every((p) => !p.text.includes(y3)), 'and no text has the id');
  q.change('u', (tx) => tx.updateWeld(y3, { size: 9 })); ok(q.state.welds[2].no === 3, 'an edit keeps it'); q.change('d', (tx) => tx.removeWelds([w1.id])); ok(q.state.welds.map((w) => w.no).join() === '2,3', 'the others keep theirs');
  const old = JSON.parse(a.m.toJSON()); delete old.welds[0].no; old.welds[1].no = 7; ok(Md.readModel(JSON.stringify(old)).state.welds.map((w) => w.no).join() === '8,7', 'one without a number gets the next');
}
{
  const m = new Md.Model(Md.starterState('Made up')); let b, p; m.change('a', (tx) => { b = tx.addMember({ type: 'beam', profile: 'W12X26', position: 'top', start: [0, 0, 0], end: [6000, 0, 0] }); p = tx.addMember({ type: 'column', profile: 'W8X31', start: [3000, 0, 0], end: [3000, 0, 2000] }); });
  const B0 = build(m.state), s = H.seams(B0.byId.get(p), B0.byId.get(b), { memberOf: memberOf(m) }).find((q) => q.at.kind === 'line' && !q.whole && q.at.part === p); let y; m.change('w', (tx) => { y = tx.addWeld({ on: [b, p], at: s.at, type: 'fillet', size: 6, sizeFar: 8, sides: 'both', field: true }); });
  const B1 = build(m.state), w = B1.welds.find((q) => q.hand === y); near(w.length, s.length, 'both sides on the edge of a section: the line once', 0.01); ok(w.sides === 'near' && !w.sizeFar && !w.both && B1.problems.some((q) => q.ref === y && !q.hard && /one side/.test(q.text)), 'drawn on one side, and said ' + JSON.stringify(B1.problems));
  m.change('w', (tx) => tx.updateWeld(y, { sides: 'near', sizeFar: null })); ok(!build(m.state).problems.some((q) => q.ref === y), 'one side: nothing to say');
}
{
  const d = tee({ attach: true, weld: 6 }), at = seamsOf(d).find((q) => q.at.kind === 'edge').at; let y; d.m.change('w', (tx) => { y = tx.addWeld({ on: [d.beam, d.plate], at, type: 'fillet', size: 6 }); });
  ok(d.made().built.problems.some((p) => p.ref === y && /to 0/.test(p.text)), 'the weld of the assembly beside it: how to take it off is said'); d.m.change('z', (tx) => tx.setAttach([d.plate], d.beam, 0)); ok(d.made().built.welds.length === 1 && !d.made().built.problems.some((p) => p.ref === y), 'taken off');
  ok(H.handJoined(d.m.state.welds, d.plate, d.beam) && !H.handJoined(d.m.state.welds, d.plate, 'm99') && !H.handJoined(undefined, 'm1', 'm2'), 'joined by hand');
}
{
  const m = new Md.Model(Md.starterState('Made up')); let c, r, j; m.change('a', (tx) => { c = tx.addMember({ type: 'column', profile: 'W14x68', start: [0, 0, 0], end: [0, 0, 5000] }); r = tx.addMember({ type: 'brace', profile: 'HSS4x4x1/4', start: [0, 0, 500], end: [4000, 0, 3500] }); j = tx.addConnection({ type: 'gusset', brace: r, end: 'start', support: c, params: { slotCut: 0 } }); });
  ok(!('slotCut' in m.connection(j).params) && JSON.parse(m.toJSON()).version === JSON.parse(m.toJSON()).version && JSON.parse(m.toJSON()).version < 8, 'a setting at what it is without it is not kept: the file stays readable by older builds');
  const g0 = m.state.connections[0], row = () => { const b = build(m.state), k = markParts(b); return W.weldRows(m.state, b, k); }; ok(row().every((x) => !('field' in x)) && W.columnsOf(row()).join() === [...W.COLUMNS, ...W.MORE_COLUMNS].join(), 'without welds put in by hand the list is as it was');
  const b = build(m.state), gp = b.parts.find((p) => p.conn === g0.id), s = H.seams(gp, b.byId.get(c), { memberOf: memberOf(m) })[0]; m.change('w', (tx) => tx.addWeld({ on: [gp.id, c], at: s.at, type: 'fillet', size: 6 }));
  const rows = row().filter((x) => !x.hand).map((x) => x.field); ok(rows.includes('field') && rows.includes('shop') && rows.every(Boolean), 'with one, every weld says where it is made: ' + rows);
}
// ---- the clouds go round the weld that changed ----
{
  const Dr = await load('drawings.js'), Is = await load('issues.js'), a = tee({ attach: true }), at = seamsOf(a).find((q) => q.at.kind === 'edge' && q.at.v > 0).at; let y; a.m.change('w', (tx) => { y = tx.addWeld({ on: [a.beam, a.plate], at, type: 'fillet', size: 6 }); });
  const sheet = () => { const { built: b, marks: k } = a.made(); return Dr.drawingSet(a.m.state, b, k, { date: '2026-01-01' }).sheets.find((s) => s.kind === 'assembly'); }, issue = () => { const s = sheet(); a.m.change('i', (tx) => { tx.s.issues = [...(tx.s.issues || []), ...Is.planIssue([s], a.m.state.issues || [], [s.id], { date: '2026-01-01', force: true }).map((q) => ({ ...q, id: q.sheet + '|' + q.rev }))]; }); };
  issue(); ok(!sheet().clouds.length, 'issued: no cloud');
  a.m.change('u', (tx) => tx.updateWeld(y, { size: 8, sides: 'stagger', len: 50, pitch: 100 })); let s = sheet(); const box = (key) => { const q = s.items.filter((i) => i.mk === key && i.k === 'text'); return q.map((i) => [i.x, i.y]); }, mk = s.marks.find((m) => m.kind === 'weld');
  ok(s.clouds.length === 1 && s.clouds[0].key === 'weld:' + y && box(mk.key).length && box(mk.key).every(([x, v]) => x > s.clouds[0].x0 && x < s.clouds[0].x1 && v > s.clouds[0].y0 && v < s.clouds[0].y1), 'the weld changed: one cloud, round its symbol ' + JSON.stringify([s.clouds, box(mk.key)]));
  issue(); s = sheet(); ok(s.clouds.length === 1 && s.clouds[0].key === 'weld:' + y, 'and it stays on the revision it made');
  a.m.change('u', (tx) => tx.updateMember(a.plate, { profile: 'PL10x90' })); s = sheet(); ok(s.clouds.some((c) => c.key === 'part:' + a.plate), 'a changed plate is clouded as before');
  a.m.undo(); issue(); a.m.change('d', (tx) => tx.removeWelds([y])); s = sheet(); ok(s.clouds.some((c) => c.key === 'part:' + a.plate), 'a weld taken off: round the part it was on ' + JSON.stringify(s.clouds));
}
{   // the sheet drawn from another, equal piece: nothing to cloud; and with that one's weld changed too
  const Dr = await load('drawings.js'), Is = await load('issues.js'), a = tee({ attach: true }), at = seamsOf(a).find((q) => q.at.kind === 'edge' && q.at.v > 0).at; let b, p, y1, y2;
  a.m.change('two', (tx) => { b = tx.addMember({ type: 'beam', profile: 'W12X26', position: 'top', start: [0, 3000, 0], end: [6000, 3000, 0] }); p = tx.addMember({ type: 'plate', profile: 'PL10x100', position: 'middle', rotation: 90, start: [1000, 3000, 50], end: [1300, 3000, 50], attach: b }); y1 = tx.addWeld({ on: [a.beam, a.plate], at, type: 'fillet', size: 6 }); y2 = tx.addWeld({ on: [b, p], at: { ...at, part: p }, type: 'fillet', size: 6 }); });
  const all = () => { const { built: q, marks: k } = a.made(); return Dr.drawingSet(a.m.state, q, k, { date: '2026-01-01' }).sheets.filter((s) => s.kind === 'assembly'); };
  const s0 = all(); ok(s0.length === 1, 'two alike, one sheet'); a.m.change('i', (tx) => { tx.s.issues = Is.planIssue(s0, [], [s0[0].id], { date: '2026-01-01' }).map((q) => ({ ...q, id: q.sheet + '|' + q.rev })); });
  a.m.change('d', (tx) => tx.removeMembers([a.beam, a.plate])); let s = all()[0]; ok(s.own === b && !s.clouds.length, 'drawn from the other piece: no cloud ' + JSON.stringify(s.clouds));
  a.m.change('u', (tx) => tx.updateWeld(y2, { size: 8 })); s = all()[0]; ok(s.clouds.length === 1 && s.clouds[0].key === 'weld:' + y2, 'its weld changed: one ' + JSON.stringify(s.clouds));
}
// built edit by edit, as the page does: the same as built at once
{
  const a = set(), cache = {}, one = () => build(a.m.state, { cache, dirty: null }).welds.length; ok(one() === 1 && one() === 1, 'no weld twice when built again');
}
console.log(`${fail ? 'FAILED' : 'OK'}: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
