#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-sheet-moves.mjs — marks, weld symbols and views moved or hidden by hand on a sheet (sheet-moves.js, moves-ui.js), and the welds on the
 * part drawings of members (member-welds.js, member-welds-ui.js).
 *
 *   node bin/test-detailcraft-sheet-moves.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), { markParts, markFootings } = await load('marks.js'), Dw = await load('drawings.js'), Sh = await load('shop.js'), { sampleModel } = await load('sample.js');
const Mv = await load('sheet-moves.js'), Mw = await load('member-welds.js'), Is = await load('issues.js'), { toPdf } = await load('pdf.js'), Dx = await load('dwgout.js'), { writeDwg } = await load('dwg/write.js');
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); } };
const same = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), name, (JSON.stringify(a) + ' for ' + JSON.stringify(b)).slice(0, 500));
const near = (a, b, name, tol = 0.02) => ok(a && b && a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= tol), name, JSON.stringify(a) + ' for ' + JSON.stringify(b));

const sample = () => { const m = sampleModel(); m.state.uid = '0123456789abcdef'; return m; };
const made = (state) => { const b = build(state), k = markParts(b, { kept: state.keptMarks }); k.footingMark = markFootings(state.footings, {}); return [b, k]; };
const setOf = (state, o = {}, [b, k] = made(state)) => Dw.drawingSet(state, b, k, { date: '2026-01-01', ...o });
const shopOf = (state, o = {}, [b, k] = made(state)) => Sh.shopSet(b, k, { state, model: state.name, date: '2026-01-01', weld: () => 'w', issues: state.issues, ...o });
const FULL = { sections: true };
const asmOf = (m, o = FULL, own = null) => setOf(m.state, o).sheets.find((s) => s.kind === 'assembly' && (!own || s.own === own));
const put = (m, s, kind, key, x) => m.change('put', (tx) => tx.setSheetRecord('sheetEdits', { sheet: s.id, own: s.own, kind, key, ...x }));
const offset = (s, key) => { const q = s.marks.find((x) => x.key === key); return q && Mv.markOffset(Mv.itemsOf(s, key), q.tip, q.kind); };
const clear = (s) => JSON.stringify(s.items.filter((it) => !/^[0-9A-F]{8}$/.test(it.s || '')));   // without the model's print in the title block

// ---- marks ----
{
  const m = sample(), A = asmOf(m), label = A.marks.find((q) => q.view === 'front' && q.kind === 'mark').key, weld = A.marks.find((q) => q.kind === 'weld').key;
  for (const s of [...setOf(m.state, FULL).sheets, ...setOf(m.state, { ...FULL, layout: 'stacked' }).sheets]) for (const q of s.marks) {
    const items = Mv.itemsOf(s, q.key), d = Mv.markOffset(items, q.tip, q.kind), again = d && Mv.placeMark(items, q.tip, q.kind, d, Mv.frameOf(s), Mv.landing(s, q));
    if (!again || Math.hypot(...Mv.markOffset(again, q.tip, q.kind).map((v, i) => v - d[i])) > 0.02) ok(false, 'every mark has a place and keeps it', s.id + ' ' + q.key);
  }
  put(m, A, 'mark', label, { d: [-15, 25] });
  let s = asmOf(m), items = Mv.itemsOf(s, label);
  near(offset(s, label), [-15, 25], 'a label moved is where it was put');
  ok(items.some((it) => it.k === 'path' && !it.closed), 'far from its part it has a leader');
  ok(items.every((it) => it.vw === 'front' && it.mk === label), 'which is part of the label');
  same(s.dims.map((d) => d.text ?? d.s ?? d), A.dims.map((d) => d.text ?? d.s ?? d), 'the figures of the dimensions stay');
  same(clear(asmOf(m)), clear(s), 'made again, the sheet is the same');
  const hash = s.hash; ok(hash !== A.hash, 'and it is a change of the sheet');
  put(m, A, 'mark', label, { d: [0, 3] }); ok(!Mv.itemsOf(asmOf(m), label).some((it) => it.k === 'path' && !it.closed && Math.hypot(it.pts[0][0] - it.pts[1][0], it.pts[0][1] - it.pts[1][1]) > 7), 'near its part it needs no leader');
  m.undo(); same(asmOf(m).hash, hash, 'undone'); same(asmOf(new Md.Model(Md.readModel(m.toJSON()).state)).hash, hash, 'the file brings it back');

  // a weld symbol: to the other side of its arrow, the upright leg stays at the left
  put(m, A, 'weld', weld, { d: [-20, -12] }); s = asmOf(m); items = Mv.itemsOf(s, weld);
  const tip = s.marks.find((q) => q.key === weld).tip, lead = items.find((it) => it.k === 'path' && !it.closed && Math.hypot(it.pts[0][0] - tip[0], it.pts[0][1] - tip[1]) < 0.01), knee = lead.pts.at(-1), ref = items.find((it) => it !== lead && it.k === 'path' && it.pts.length === 2 && it.pts[0][0] === knee[0] && it.pts[1][1] === knee[1]);
  near(offset(s, weld), [-20, -12], 'a weld symbol moved is where it was put');
  ok(ref && ref.pts[1][0] < knee[0], 'its line runs away from the arrow');
  const leg = (l) => { const t = l.find((it) => it.k === 'path' && it.pts.length >= 3 && !it.pts.some((p) => Math.hypot(p[0] - tip[0], p[1] - tip[1]) < 0.01) && it.pts.some((p, i, a) => i && Math.abs(p[0] - a[i - 1][0]) < 1e-6)); if (!t) return null; const up = t.pts.find((p, i, a) => i && Math.abs(p[0] - a[i - 1][0]) < 1e-6)[0]; return up - Math.min(...t.pts.map((p) => p[0])); };
  near([leg(items)], [0], 'the upright leg of its fillet stays at the left'); near([leg(Mv.itemsOf(A, weld))], [0], 'as it was');
  ok(items.filter((it) => it.k !== 'path' || it !== ref).every((it) => { const b = Mv.itemBox(it); return b.x0 >= ref.pts[1][0] - 12 && b.x1 <= tip[0] + 1.3; }), 'all of it goes along');

  // hidden, shown, lost
  put(m, A, 'mark', label, { hide: true }); s = asmOf(m);
  ok(!Mv.itemsOf(s, label).length && !s.marks.some((q) => q.key === label) && s.adjust.moves.hidden.length === 1 && s.adjust.moves.hidden[0].label, 'a label hidden is not drawn, and the sheet knows');
  put(m, A, 'mark', 'mark|front|m999', { d: [1, 1] }); s = asmOf(m); ok(s.orphans.length === 1 && s.orphans[0].list === 'sheetEdits' && s.adjust.moves.hidden.length === 1, 'one whose mark is not there is told');
  m.change('none', (tx) => tx.dropSheetRecords('sheetEdits', m.state.sheetEdits.map((r) => r.id))); same(clear(asmOf(m)), clear(A), 'with none of them the sheet is as it was'); ok(!asmOf(m).adjust.moves, 'and says nothing of moves');
  // out of the paper: held at the frame, here and on a smaller one
  for (const o of [FULL, { ...FULL, paper: 'A4' }, { ...FULL, paper: 'A3', block: 'side' }]) {
    const n = sample(), a = asmOf(n, o); put(n, a, 'mark', label, { d: [900, -900] }); put(n, a, 'weld', weld, { d: [-900, 900] }); put(n, a, 'view', 'front', { d: [900, 900] });
    const z = asmOf(n, o), f = Mv.frameOf(z); ok(z.items.filter((it) => it.mk === label && it.k === 'text').every((it) => { const b = Mv.itemBox(it); return b.x1 <= f.x1 && b.y0 >= f.y0; }) && z.items.filter((it) => it.mk === weld).every((it) => { const b = Mv.itemBox(it); return b.x0 >= f.x0 - 0.01 && b.y1 <= f.y1 + 0.01; }), 'nothing goes out of the frame (' + JSON.stringify(o) + ')');
    const b0 = Mv.viewBoxes(a).get('front'), b1 = Mv.viewBoxes(z).get('front'); ok(b1.x1 <= Math.max(f.x1, b0.x1) + 0.01 && b1.y1 <= Math.max(f.y1, b0.y1) + 0.01, 'nor a view');
  }
}
{ // the sheet of another piece of the same mark, and other marks
  const m = sample(), A = asmOf(m), label = A.marks.find((q) => q.view === 'front' && q.key.includes('plate')).key;
  put(m, A, 'mark', label, { d: [-12, 14] });
  const kept = m.state.sheetEdits[0]; m.change('old', (tx) => { tx.dropSheetRecords('sheetEdits', [kept.id]); tx.setSheetRecord('sheetEdits', { ...kept, sheet: 'assembly:OLD7' }); });
  near(offset(asmOf(m, FULL, A.own), label), [-12, 14], 'a sheet with another mark now keeps its moves');
  m.undo(); m.change('gone', (tx) => tx.removeMembers([A.own]));
  const next = asmOf(m), k = next.marks.find((q) => q.view === 'front' && q.key.includes('plate')).key;
  ok(next.id === A.id && next.own !== A.own && k !== label, 'the piece deleted, the sheet is drawn from the next one of the mark'); near(offset(next, k), [-12, 14], 'and what was moved on it stays so');
  const r = m.state.sheetEdits[0]; m.change('hide', (tx) => tx.setSheetRecord('sheetEdits', { ...r, d: null, hide: true }, r.id)); const h = asmOf(m); ok(h.marks.some((q) => q.key === k) && h.orphans.length === 1, 'but nothing is left out on a guess');
}

// ---- views ----
{
  const m = sample(), A = asmOf(m), top0 = Mv.viewBoxes(A).get('top'), key = A.adjust.groups.find((g) => g.vw === 'front').key;
  put(m, A, 'view', 'front', { d: [6, -7.5] }); let s = asmOf(m); const f0 = Mv.viewBoxes(A).get('front'), f1 = Mv.viewBoxes(s).get('front');
  near([f1.x0 - f0.x0, f1.y1 - f0.y1], [6, -7.5], 'a view moved goes as far as asked'); same(Mv.viewBoxes(s).get('top'), top0, 'the others stay');
  same(s.dims.map((d) => d.text ?? d.s ?? d.length ?? 0), A.dims.map((d) => d.text ?? d.s ?? d.length ?? 0), 'the dimensions measure what they did');
  ok(s.items.filter((it) => it.k === 'text' && it.vw === 'front').some((it) => it.s === 'A') === A.items.filter((it) => it.k === 'text' && it.vw === 'front').some((it) => it.s === 'A'), 'the letters of the cuts go with it');
  // moved view and moved dimension, in both orders
  const both = (order) => { const n = sample(); for (const f of order) f(n); return clear(asmOf(n)); };
  const V = (n) => put(n, A, 'view', 'front', { d: [6, -7.5] }), D = (n) => n.change('d', (tx) => tx.setDimEdit({ sheet: A.id, own: A.own, key, shift: 4 })), L = (n) => put(n, A, 'mark', A.marks.find((q) => q.view === 'front').key, { d: [20, 15] });
  same(both([V, D, L]), both([L, D, V]), 'moves and dimensions give one sheet, whichever came first');
  const n = sample(); L(n); const a = asmOf(n); V(n); const b = asmOf(n), k = A.marks.find((q) => q.view === 'front').key; near(Mv.markBox(Mv.itemsOf(b, k)) && [Mv.markBox(Mv.itemsOf(b, k)).x0 - Mv.markBox(Mv.itemsOf(a, k)).x0], [6], 'a moved label goes with its view');
  // hiding
  put(m, A, 'view', '3d', { hide: true }); put(m, A, 'view', 'front', { hide: true }); put(m, A, 'view', 'sec:A', { hide: true }); s = asmOf(m);
  ok(!s.items.some((it) => it.vw === '3d') && s.adjust.moves.hidden.length === 1, 'the 3D view can be hidden'); ok(s.items.some((it) => it.vw === 'front') && s.items.some((it) => it.vw === 'sec:A') && s.orphans.length === 2, 'the main view and a lettered section cannot, whatever the file says');
  put(m, A, 'view', 'top', { hide: true }); s = asmOf(m); ok(!s.views.some((v) => v.id === 'top') && !s.adjust.groups.some((g) => g.vw === 'top') && !s.adjust.snaps.some((q) => q.view === 'top'), 'nothing of a hidden view is left to pick');
  ok(s.items.every((it) => it.k !== 'text' || Mv.itemBox(it).x1 < 500), 'and the sheet is whole');
  // the cloud of a revision is where the view is now
  const c = sample(), s0 = asmOf(c), rec = { sheet: s0.id, number: s0.number, rev: 'A', date: '2026-01-01', note: '', hash: s0.hash, ...(s0.prints ? { parts: s0.prints } : {}) };
  c.change('issue', (tx) => tx.addIssues([rec])); V(c); const moved = asmOf(c); ok(moved.hash !== rec.hash, 'an issued sheet with a view moved shows as changed');
}
{ // on a sheet with the office's own title block
  const { builtinBlock } = await load('title-block.js');
  for (const id of ['generic', 'generic-side']) {
    const o = { ...FULL, office: { block: builtinBlock(id), company: 'Example', logo: null, fields: {} } }, n = sample(), a = asmOf(n, o), k = a.marks.find((q) => q.view === 'front').key; put(n, a, 'mark', k, { d: [900, 900] }); put(n, a, 'view', '3d', { d: [900, 0] });
    const s = asmOf(n, o), f = Mv.frameOf(s), b = Mv.markBox(Mv.itemsOf(s, k)); ok(f.x1 < s.w - 9 && b.x1 <= f.x1 && b.y1 <= f.y1 && Mv.viewBoxes(s).get('3d').x1 <= f.x1 + 0.01, 'moves stay inside its frame: ' + id, JSON.stringify([f, b]));
  }
}
{ // running over something
  const m = sample(), A = asmOf(m), k = A.marks.find((q) => q.view === 'front').key; put(m, A, 'view', 'top', { d: [0, 60] }); put(m, A, 'mark', k, { d: [40, 25] });
  const s = asmOf(m); ok(Mv.overlaps(s, { view: 'top' }).length > 0, 'a view over another is told');
  const n = sample(); put(n, A, 'view', '3d', { d: [0, 1] }); same(Mv.overlaps(asmOf(n), { view: '3d' }), [], 'one in free paper is not');
}
{ // every writer
  const m = sample(), A = asmOf(m); put(m, A, 'mark', A.marks[0].key, { d: [-15, 25] }); put(m, A, 'weld', A.marks.find((q) => q.kind === 'weld').key, { d: [-20, 10] }); put(m, A, 'view', 'top', { d: [5, -5] });
  for (const o of [FULL, { ...FULL, dims: { units: 'ftin' } }]) { const s = asmOf(m, o); ok((await toPdf(s, { title: 't' })).bytes.length > 2000, 'PDF'); const x = Dx.sheetDxf(s, {}).text; ok(!/NaN|undefined/.test(x), 'DXF'); ok(writeDwg(Dx.sheetModel(s, {}), { version: 'AC1015' }).bytes.length > 2000, 'DWG'); }
  const { createLive } = await load('live.js'), a = sample(), b = new Md.Model(JSON.parse(JSON.stringify(a.state))), wire = [], P = createLive(() => a), Q = createLive(() => b); P.bind({ c: 1, on() {}, localChange: (s) => wire.push(s), undoStack: [], redoStack: [], pending: [], canUndo: () => false, canRedo: () => false });
  put(a, A, 'view', 'top', { d: [5, -5] }); same(Q.validate(wire[0].ops), null, 'a colleague\'s copy takes a move'); Q.apply(wire[0].ops, 'remote'); same(asmOf(b).hash, asmOf(a).hash, 'and draws the same sheet');
}

// ---- the welds on a member's part drawing ----
/** A made-up beam with a part welded on in every way; `more` changes the model. */
function fitted(more = () => {}) {
  const m = new Md.Model(Md.starterState('Made up')), id = {};
  m.change('x', (tx) => {
    const M = (o) => tx.addMember({ position: 'middle', rotation: 0, material: 'A36', ...o }), P = (profile, start, end, rotation, to, size = 6) => { const p = M({ type: 'plate', profile, start, end, rotation }); tx.setAttach([p], to, size); return p; };
    id.M = M; id.P = P;
    const b = id.beam = M({ type: 'beam', profile: 'W12x26', start: [0, 0, 3000], end: [6000, 0, 3000] });
    id.tab = P('PL10x150', [1500, -8, 2880], [1500, -8, 3100], 90, b);
    id.stiff = [-42, 42].flatMap((y) => [2500, 3500].map((x) => P('PL10x78', [x, y, 2856], [x, y, 3144], 0, b)));
    id.lug = P('PL20x100', [4500, 0, 3155], [4500, 0, 3275], 90, b);
    id.shoe = P('PL16x200', [4900, 0, 2837], [5200, 0, 2837], 0, b);
    id.end = P('PL16x200', [6008, 0, 2820], [6008, 0, 3180], 0, b);
    id.tube = M({ type: 'beam', profile: 'HSS6X6X1/4', start: [0, 3000, 3000], end: [3000, 3000, 3000] });
    id.cap = P('PL10x180', [3005, 3000, 2910], [3005, 3000, 3090], 0, id.tube);
    id.fin = P('PL10x120', [1200, 3000, 3076], [1200, 3000, 3196], 90, id.tube);
    more(tx, id);
  });
  return { m, id };
}
const on = (m) => { m.change('on', (tx) => tx.setSheetSetup({ memberWelds: true })); return m; };
const sheetFor = (m, id, o = {}) => { const mk = made(m.state), set = shopOf(m.state, o, mk).sheets; return set.find((s) => s.mark === mk[1].partMark.get(id)); };
const texts = (s) => s.items.filter((it) => it.k === 'text').map((it) => it.s);
{
  const { m, id } = fitted(), [b] = made(m.state), at = (part, other) => Mw.weldSpotOn(b.byId.get(part), b.byId.get(other), b.welds.find((w) => w.between.includes(part) && w.between.includes(other))), box = (l) => [0, 1].flatMap((i) => [Math.min(...l.map((q) => q[i])), Math.max(...l.map((q) => q[i]))]);
  const tab = at(id.beam, id.tab); ok(tab.on === 'web' && tab.side === 'N', 'a tab on the near face of the web', JSON.stringify(tab)); near(box(tab.pts), [1425, 1575, -120, 100], 'where it is', 0.1);
  const st = id.stiff.map((q) => at(id.beam, q)); same(st.map((q) => q.on + q.side), ['webN', 'webN', 'webF', 'webF'], 'stiffeners on both sides of the web'); near(box(st[0].pts), [2495, 2505, -144, 144], 'as thin as they are', 0.1);
  const lug = at(id.beam, id.lug); ok(lug.on === 'top', 'a lug on the top flange'); near(box(lug.plan), [4450, 4550, -10, 10], 'its trace in the plan of the flange', 0.1); same(at(id.beam, id.shoe).on, 'bottom', 'a plate under the bottom flange');
  const e = at(id.beam, id.end); same([e.on, e.end], ['end', 1], 'an end plate at the end'); near([e.tip[0]], [6000], 'with its weld at the cut', 0.1);
  same([at(id.tube, id.cap).on, at(id.tube, id.cap).end, at(id.tube, id.fin).on], ['end', 1, 'top'], 'a tube\'s cap and the plate on it');
  const off = shopOf(m.state).sheets, mk = made(m.state); on(m); const with_ = shopOf(m.state).sheets, kind = (s) => mk[0].byId.get(s.partId).profile.kind;
  same(with_.filter((s, i) => s.hash !== off[i].hash).map((s) => s.partId).sort(), [id.beam, id.tube].sort(), 'only the members with welds change when it is turned on');
  m.change('off', (tx) => tx.setSheetSetup({ memberWelds: false })); same(shopOf(m.state).sheets.map((s) => s.hash), off.map((s) => s.hash), 'and nothing is left when it is off'); on(m);
  ok(off.every((s) => kind(s) === 'PL' || !s.marks.some((q) => q.kind === 'weld')), 'off, a member has no weld symbols');
  const s = sheetFor(m, id.beam), said = texts(s), mark = (i) => mk[1].partMark.get(i);
  ok(said.includes(mark(id.stiff[0]) + ' TYP. (4)'), 'equal welds have one symbol', said.join('|')); same(s.marks.filter((q) => q.kind === 'weld').length, 5, 'one a kind');
  same(said.filter((q) => q === mark(id.stiff[0]) + ' (B/S)').length, 2, 'two stiffeners behind one another are one trace, on both sides'); ok(said.includes(mark(id.tab) + ' (N/S)'), 'the side of the tab');
  ok(said.join(' ').includes('WELDED AT ASSEMBLY') && said.join(' ').includes('A-' + mk[1].asmMark.get(mk[1].asmOf.get(id.beam))), 'the note names the assembly');
  const f = Mv.frameOf(s); ok(s.items.filter((it) => it.mk || /SEE A-/.test(it.s)).every((it) => { const q = Mv.itemBox(it); return q.x0 >= f.x0 - 0.6 && q.x1 <= f.x1 + 0.6; }), 'all inside the frame');
  for (const o of [{ paper: 'A4' }, { paper: 'A1', block: 'side' }, { dims: { units: 'ftin' } }]) { const q = sheetFor(m, id.beam, o), g = Mv.frameOf(q); ok(q.marks.filter((x) => x.kind === 'weld').length === 5 && q.items.filter((it) => it.mk || /SEE A-/.test(it.s)).every((it) => { const c = Mv.itemBox(it); return c.x0 >= g.x0 - 0.6 && c.x1 <= g.x1 + 0.6; }), 'also with ' + JSON.stringify(o)); }
  // those symbols can be moved too
  const w = s.marks.find((q) => q.kind === 'weld').key; put(m, s, 'weld', w, { d: [-18, 12] }); near(offset(sheetFor(m, id.beam), w), [-18, 12], 'its symbols can be moved like any other');
}
{ // a member with holes in its flange has the plan: the lug is there; a column's base plate; a rolled beam
  const { m, id } = fitted((tx, id) => {
    tx.addHole(id.beam, { face: 'top', x: 800, y: 40, d: 22 });
    id.col = id.M({ type: 'column', profile: 'W12x50', start: [0, 6000, 0], end: [0, 6000, 4000] });
    tx.addConnection({ type: 'baseplate', column: id.col, params: {} });
    id.arc = id.M({ type: 'beam', profile: 'W12x26', start: [0, 9000, 0], end: [6000, 9000, 0], curve: { rise: 1000, axis: 'strong' } });
    id.on = id.P('PL10x78', [3000, 8958, 856], [3000, 8958, 1144], 0, id.arc);
  });
  on(m); const s = sheetFor(m, id.beam); ok(s.views.some((v) => v.id === 'flange') && s.marks.some((q) => q.kind === 'weld' && q.view === 'flange'), 'with a plan of the flange, its welds are in it');
  const [b] = made(m.state), col = b.byId.get(id.col), w = b.welds.find((q) => q.between.includes(id.col)), sp = Mw.weldSpotOn(col, b.byId.get(w.between.find((x) => x !== id.col)), w); same([sp.on, sp.end], ['end', -1], 'a column\'s base plate is at its foot');
  const arc = b.byId.get(id.arc), wa = b.welds.find((q) => q.between.includes(id.arc)), a = Mw.weldSpotOn(arc, b.byId.get(id.on), wa); ok(a.on === 'web' && Math.abs(a.c[0] - arc.curve.dev / 2) < 20 && Math.abs(a.c[2]) < 20, 'on a rolled beam, where it is on the bar as cut', JSON.stringify([a.on, a.c, arc.curve.dev]));
  ok(sheetFor(m, id.arc)?.marks.some((q) => q.kind === 'weld'), 'and on its drawing');
}
{ // many different plates close together: each symbol drawn can be read, the others are counted
  const { m, id } = fitted((tx, id) => {
    id.many = id.M({ type: 'beam', profile: 'W21x62', start: [0, 20000, 0], end: [9000, 20000, 0] });
    for (let i = 0; i < 11; i++) id.P('PL' + (6 + i * 2) + 'x' + (80 + i * 10), [600 + i * 280, 19990 - i, -100], [600 + i * 280, 19990 - i, i * 10], 90, id.many, 4 + i);
    for (const y of [40, -40]) tx.addHole(id.many, { face: 'top', x: 5000, y, d: 22 });
    id.P('PL12x120', [7000, 20000, 272], [7300, 20000, 272], 0, id.many);
  });
  on(m); const mk = made(m.state), total = mk[0].welds.filter((w) => w.between.includes(id.many)).length;
  for (const o of [{}, { paper: 'A4' }, { paper: 'A1' }, { block: 'side', dims: { units: 'ftin' } }]) {
    const s = sheetFor(m, id.many, o), sym = s.marks.filter((q) => q.kind === 'weld'), n = JSON.stringify(o), left = Number(/\+(\d+) more weld/.exec(texts(s).join(' '))?.[1] || 0);
    ok(sym.length >= 3 && sym.length <= 8, 'some symbols are drawn ' + n, String(sym.length)); same(sym.length + left, total, 'and every other weld is counted ' + n); ok(sym.some((q) => q.view === 'flange'), 'the crowd on the web does not keep out the one on the flange ' + n);
    const words = s.items.filter((it) => it.k === 'text'), bad = [];
    for (const q of sym) for (const it of Mv.itemsOf(s, q.key)) {
      if (it.k === 'text') { for (const w of words) if (w.mk !== q.key && Mv.meet(Mv.itemBox(it), Mv.itemBox(w))) bad.push(it.s + ' on ' + w.s); } else for (const [a, b] of Mv.strokes(it)) for (const w of words) if (w.mk !== q.key && Mv.through(a, b, Mv.itemBox(w))) bad.push('a line of ' + q.key + ' through ' + w.s);
    }
    same(bad, [], 'none runs over words ' + n);
    const lead = sym.map((q) => Mv.itemsOf(s, q.key).find((it) => it.k === 'path' && !it.closed).pts); ok(lead.every((a, i) => lead.every((b, j) => j <= i || !Mv.cross(a[0], a.at(-1), b[0], b.at(-1)))), 'nor do their leaders cross ' + n);
  }
}
{ // one mark, welded differently
  const pair = (x) => fitted((tx, id) => { id.two = [0, 1].map((i) => id.M({ type: 'beam', profile: 'W8x18', start: [0, 12000 + 2000 * i, 0], end: [4000, 12000 + 2000 * i, 0] })); id.two.forEach((q, i) => { const y = 12000 + 2000 * i; id.P('PL10x100', [1000, y - 8, -60], [1000, y - 8, 60], 90, q); id.P('PL10x100', [x(i), y - 8, -60], [x(i), y - 8, 60], 90, q); }); });
  let { m, id } = pair(() => 2600); on(m); let k = made(m.state)[1]; same(k.partMark.get(id.two[0]), k.partMark.get(id.two[1]), 'two pieces of one mark');
  let s = sheetFor(m, id.two[0]); ok(texts(s).some((t) => /TYP. \(2\)/.test(t)) && !texts(s).join(' ').includes('not the same on every piece'), 'welded the same: both welds are drawn', texts(s).join('|'));
  ({ m, id } = pair((i) => 2600 + 300 * i)); on(m); k = made(m.state)[1]; same(k.partMark.get(id.two[0]), k.partMark.get(id.two[1]), 'welded in other places they are one mark still');
  s = sheetFor(m, id.two[0]); ok(s.marks.filter((q) => q.kind === 'weld').length === 1 && !texts(s).some((t) => /TYP/.test(t)) && /1 weld is not the same on every piece/.test(texts(s).join(' ')), 'only the common weld is drawn, the other is told', texts(s).join('|'));
  same(s.items.filter((it) => it.mk?.startsWith('mark|')).length, 1, 'and one trace');
}

// ---- the tools ----
{
  class El { constructor(tag) { this.tag = tag; this.kids = []; this.on = {}; this.attrs = {}; this.hidden = false; this.disabled = false; this.checked = false; this.textContent = ''; } append(...c) { for (const x of c) { this.kids.push(x); if (typeof x === 'string') this.textContent += x; else x.up = this; } } contains(x) { return x === this || this.kids.some((k) => k.contains?.(x)); } addEventListener(n, f) { (this.on[n] ||= []).push(f); } setAttribute(k, v) { this.attrs[k] = v; } focus() {} click() { if (!this.disabled) for (const f of this.on.click || []) f({}); } fire(n, e = {}) { for (const f of this.on[n] || []) f(e); } }
  globalThis.document ??= { createElement: (t) => new El(t) };
  const { moveTool } = await load('moves-ui.js'), { memberWeldTool } = await load('member-welds-ui.js');
  const stage = (m, own, maker, kind = 'dwg') => {
    const get = () => (kind === 'shop' ? sheetFor(m, own) : asmOf(m)); let sheet = get(), held = null, tool = null, said = '';
    const slot = new El('span'), labels = [], mk = made(m.state), host = { ctx: { model: m, built: mk[0], marks: mk[1] }, kind, canvas: new El('canvas'), bar: new El('div'), slot, sheet: () => sheet, state: () => m.state, commit(l, fn) { m.change(l, fn); labels.push(l); sheet = get(); tool.changed?.(); tool.panel(slot); return true; }, take(t) { held = t; }, paint() { tool.paint?.(); }, sync() { tool.panel(slot); }, say(t) { said = t; } };
    tool = maker(host); tool?.panel(slot); return { m, tool, slot, labels, sheet: () => sheet, held: () => held, said: () => said, button: (t) => { const find = (e) => (e.textContent === t || e.textContent.trim() === t ? e : (e.kids || []).map((k) => typeof k !== 'string' && find(k)).find(Boolean)); return find(slot); }, drag(a, b) { tool.down(a, {}); tool.move(b, {}); const hl = tool.paint(); tool.up(b, {}); return hl; } };
  };
  const mid = (b) => [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2], plus = (p, d) => [p[0] + d[0], p[1] + d[1]];
  const m = sample(), T = stage(m, null, moveTool), label = T.sheet().marks.find((q) => q.view === 'front' && q.key.includes('plate')).key, box = (k) => Mv.markBox(Mv.itemsOf(T.sheet(), k)), b0 = box(label), d0 = offset(T.sheet(), label);
  ok(!T.slot.hidden && T.tool.hit(mid(b0)) && !T.tool.hit([15, 15]), 'a label is under the pointer, empty paper is not'); ok(T.tool.hit(mid(b0)).area < 200, 'and is as large as its words');
  const hl = T.drag(mid(b0), plus(mid(b0), [-10, 12])); ok(hl.some((h) => h.items?.length > 1), 'while dragged it is shown with its leader');
  near(offset(T.sheet(), label), plus(d0, [-10, 12]), 'dragged, it is there'); same(m.state.sheetEdits.length, 1, 'one record');
  T.tool.key({ key: 'ArrowRight' }); T.tool.key({ key: 'ArrowDown', shiftKey: true }); near(offset(T.sheet(), label), plus(d0, [-9, 7]), 'the arrow keys move it 1 and 5 mm'); same(T.labels.length, 3, 'a step to undo each');
  ok(/Moved by hand/.test(T.said()), 'the bar says it was moved'); T.button('Back to its own place').click(); ok(!m.state.sheetEdits, 'back to its place leaves nothing in the model'); m.undo(); ok(m.state.sheetEdits.length === 1, 'and can be undone'); m.redo();
  T.tool.key({ key: 'Delete' }); ok(!T.sheet().marks.some((q) => q.key === label), 'Delete hides it'); T.button('Show the hidden mark or view').click(); ok(T.sheet().marks.some((q) => q.key === label) && !m.state.sheetEdits, 'and it is shown again');
  T.tool.down([15, 15], {}); ok(!T.tool.key({ key: 'ArrowUp' }), 'with nothing picked the keys are the dialog\'s');
  // views
  const views = () => Mv.viewBoxes(T.sheet()), v0 = views(), into = (b) => [b.x0 + 3, b.y1 - 2];
  T.button('Move views').click(); ok(T.held() === T.tool, 'moving views takes every press'); const p = into(v0.get('top')); T.drag(p, plus(p, [5, -3])); const v1 = views();
  near([v1.get('top').x0 - v0.get('top').x0, v1.get('top').y0 - v0.get('top').y0, v1.get('front').x0 - v0.get('front').x0, v1.get('front').y0 - v0.get('front').y0], [5, -3, 5, 0], 'front and top stay over one another'); same(T.labels.at(-1), 'Move a view', 'in one step'); ok(T.sheet().items.length > 0);
  const line = T.slot.kids.find((k) => k.tag === 'label').kids[0]; line.checked = false; line.fire('change'); T.drag(into(views().get('top')), plus(into(views().get('top')), [4, 0])); near([views().get('front').x0 - v1.get('front').x0, views().get('top').x0 - v1.get('top').x0], [0, 4], 'unless they are let go');
  line.checked = true; line.fire('change'); near([views().get('top').x0 - v0.get('top').x0], [5], 'in line again, they are put so');
  T.drag(mid(v0.get('sec:A')), [-500, -500]); const fr = Mv.frameOf(T.sheet()), z = views().get('sec:A'); ok(z.x0 >= fr.x0 && z.y0 >= fr.y0, 'no view goes out of the frame'); ok(/Check \d+ overlap/.test(T.slot.kids.map((k) => (k.hidden ? '' : k.textContent)).join('|')), 'what it runs over is told'); ok(T.tool.paint().some((h) => h.marks?.length), 'and ringed');
  T.tool.key({ key: 'Delete' }); ok(/can be moved but not hidden/.test(T.said()) && views().has('sec:A'), 'a lettered section is not hidden');
  T.button('All marks and views back').click(); ok(!m.state.sheetEdits && clear(T.sheet()) === clear(asmOf(sample())), 'everything back'); T.tool.key({ key: 'Escape' }); ok(T.held() === null, 'Esc ends it');
  // a locked member does not hold its label
  const L = sample(); L.change('lock', (tx) => { for (const x of L.state.members) tx.setLocked([x.id], true); }); const U = stage(L, null, moveTool), c = Mv.markBox(Mv.itemsOf(U.sheet(), label)); U.drag(mid(c), plus(mid(c), [-10, 12])); same(L.state.sheetEdits?.length, 1, 'the label of a locked member can be moved');
  // the switch of the member welds
  same(memberWeldTool({ kind: 'dwg' }), null, 'the drawings\' window has no switch'); const F = fitted(), W = stage(F.m, F.id.beam, memberWeldTool, 'shop'), sw = W.slot.kids[0].kids[0];
  sw.checked = true; sw.fire('change'); ok(F.m.state.sheetSetup.memberWelds === true && W.sheet().marks.some((q) => q.kind === 'weld'), 'the switch turns them on'); sw.checked = false; sw.fire('change'); ok(!F.m.state.sheetSetup, 'and off, leaving nothing');
  F.m.change('issue', (tx) => tx.addIssues([{ sheet: W.sheet().id, number: 'x', rev: 'A', date: '2026-01-01', note: '', hash: '0123ABCD' }])); sw.checked = true; sw.fire('change');
  ok(!F.m.state.sheetSetup && /1 issued part drawing/.test(W.slot.kids[1].textContent) && !W.slot.kids[1].hidden, 'with issued drawings it asks first'); W.slot.kids[3].click(); ok(!F.m.state.sheetSetup && W.slot.kids[1].hidden && !sw.checked, 'and can be left'); sw.checked = true; sw.fire('change'); W.slot.kids[2].click(); ok(F.m.state.sheetSetup.memberWelds, 'or done');
}
console.log(`sheet moves: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
