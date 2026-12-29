#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-sheet-core.mjs — what the notes, moves, views and own settings of the drawings stand on: every sheet still drawn as it was, the
 * records in the file, undo and a live session, the anchors, and the hooks.
 *
 *   node bin/test-detailcraft-sheet-core.mjs            the checks
 *   node bin/test-detailcraft-sheet-core.mjs --golden   writes the prints of the sheets anew (GOLDEN below), when a change of the drawings is meant
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.SHEET_CORE_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I18n = await load('i18n.js');
I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), { markParts, markFootings } = await load('marks.js'), Dw = await load('drawings.js'), Sh = await load('shop.js'), { sampleModel } = await load('sample.js'), Is = await load('issues.js');
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); } };
const same = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), name, (JSON.stringify(a) + ' for ' + JSON.stringify(b)).slice(0, 400));
const throws = (fn) => { try { fn(); return false; } catch { return true; } };

const showcase = (name) => { const m = new Md.Model(); m.load(fs.readFileSync([path.join(ROOT, 'fixtures/showcase'), path.join(ROOT, '../fixtures/showcase')].map((d) => path.join(d, 'detailcraft-' + name + '.detailcraft.json')).find((f) => fs.existsSync(f)), 'utf8')); return m; };
const sample = () => { const m = sampleModel(); m.state.uid = '0123456789abcdef'; return m; };
const made = (state) => { const b = build(state), k = markParts(b, { kept: state.keptMarks }); k.footingMark = markFootings(state.footings, {}); return [b, k]; };
const setOf = (state, o = {}, [b, k] = made(state)) => Dw.drawingSet(state, b, k, { date: '2026-01-01', ...o });
const shopOf = (state, o = {}, [b, k] = made(state)) => Sh.shopSet(b, k, { state, model: state.name, date: '2026-01-01', weld: () => 'w', issues: state.issues, ...o });
/** What a sheet looks like, without the tags. */
const bare = (s) => JSON.stringify([s.id, s.number, s.scale, s.w, s.h, s.hash, s.items], (k, v) => (k === 'vw' || k === 'mk' || k === 'rl' || k === 'hole' ? undefined : v));

// ---- 1. every sheet as it was before the hooks ----
const LAYOUTS = { std: {}, full: { sections: true, below: true, places: true, approval: true, asmDims: 'locate' }, stacked: { layout: 'stacked', sections: true, places: true, paper: 'A1', asmDims: 'plates' }, ansi: { paper: 'ANSI-B', below: true, asm3d: false } };
const print = (m, lay, block, units) => {
  const o = { paper: 'A3', block, dims: { units }, ...LAYOUTS[lay] }, mk = made(m.state), h = createHash('sha256'), all = [...setOf(m.state, o, mk).sheets, ...shopOf(m.state, o, mk).sheets];
  for (const s of all) h.update(bare(s));
  return all.length + ':' + h.digest('hex').slice(0, 10);
};
const every = Object.keys(LAYOUTS).flatMap((l) => ['corner', 'side'].flatMap((b) => ['mm', 'ftin'].map((u) => [l, b, u])));
// a large one in each layout once: the block and the units take turns. The largest, site-three-frames, takes minutes and is left out
const some = [['std', 'corner', 'mm'], ['full', 'side', 'ftin'], ['stacked', 'side', 'mm'], ['ansi', 'corner', 'ftin']];
const MODELS = { sample: [sample, every], erection: [() => showcase('erection'), every], 'frame-live-load': [() => showcase('frame-live-load'), every], 'erection-tower': [() => showcase('erection-tower'), every], 'arena-roof': [() => showcase('arena-roof'), some] };
const GOLDEN = {
  'sample': '19:5c46f06db5 19:f82179e620 19:fd9d015e33 19:a134d052a7 26:744ae21553 26:7b3997963d 26:6f60ddda1b 26:6141e7e8c4 19:8b4dcad2bd 19:4208c61414 19:6a35863872 19:ebb2bfb2e0 19:649c17c72f 19:a13430775a 19:7e3b06a195 19:0e46965a18',
  'erection': '19:7a1a590dd6 19:c143e4b11b 19:63c6645f33 19:cc91181cee 26:6f34cba184 26:14c726cf7d 26:67e113f70f 26:c9f34ce792 19:14f80b47e4 19:7cf1491abd 19:0876bf6ee6 19:4b8d873c66 19:daeeeb8848 19:78b419412b 19:ec76b22b49 19:dc0b12cfaa',
  'frame-live-load': '19:4efa2b48cf 19:43828d7c47 19:d9b248e502 19:23368d40d7 26:6e5015d1ee 26:899501cb8c 26:22879f086f 26:a181323ae0 19:cf9274fee7 19:4eb78e8917 19:ef96a56920 19:6b81efa4e2 19:1cb0a2f103 19:ec1a4116ea 19:fd7a3c03c6 19:67de9baa70',
  'erection-tower': '20:1a396021ef 20:820dd1a5ad 20:f9bb771d9c 20:8417b05419 34:6c771002f1 34:d7ab8d3fdb 34:c3f28911d5 34:7efc49dedb 20:79bf09a669 20:c1c19334c8 20:ea1a715fcf 20:55651b4702 20:f9bfc05f80 20:cfd9c598fe 20:dcb177cd02 20:d7e4ee7566',
  'arena-roof': '149:154f987af3 152:349377d7b5 149:1c231e237e 149:a69caa5407',
};
const golden = process.argv.includes('--golden');
for (const [name, [open, combos]] of Object.entries(MODELS)) {
  const m = open(), got = combos.map((c) => print(m, ...c)).join(' ');
  if (golden) console.log(`  '${name}': '${got}',`);
  else { const a = got.split(' '), b = (GOLDEN[name] || '').split(' '); combos.forEach((c, i) => ok(a[i] === b[i], 'the sheets of ' + name + ' are as they were (' + c.join(', ') + ')', a[i] + ' for ' + b[i])); }
}
if (golden) process.exit(0);

const St = await load('sheet-state.js'), An = await load('sheet-anchor.js'), Cx = await load('sheet-context.js'), Fi = await load('sheet-finish.js'), Tl = await load('sheet-tools.js'), Ad = await load('dim-adjust.js'), Dx = await load('dwgout.js');

// ---- 2. tags, views and marks ----
{
  const m = sample(), mk = made(m.state), [b, k] = mk, set = setOf(m.state, {}, mk), plan = set.sheets.find((s) => s.kind === 'plan'), asm = set.sheets.filter((s) => s.kind === 'assembly'), shop = shopOf(m.state, {}, mk).sheets.filter((s) => !s.template);
  same(plan.views.map((v) => v.id), ['plan'], 'a plan has its view');
  ok(plan.items.some((it) => it.mk?.startsWith('mark|plan|m')) && plan.items.some((it) => !it.vw), 'its labels say what part they are of, and its title block is in no view');
  ok(asm.every((s) => s.own && ['front', 'top'].every((v) => s.views.some((q) => q.id === v)) && s.items.some((it) => it.vw === 'front')), 'an assembly has its front and top views and its main part');
  ok(asm.some((s) => s.marks.some((q) => q.kind === 'weld' && /^weld\|front\|[\w.]+\+[\w.]+\|/.test(q.key))), 'a weld symbol is known by the parts it joins');
  for (const s of [...set.sheets, ...shop]) { const keys = s.marks.map((q) => q.key); if (new Set(keys).size !== keys.length) ok(false, 'marks are told apart', s.id); if (s.marks.some((q) => !s.items.some((it) => it.mk === q.key))) ok(false, 'a mark is drawn by its items', s.id); }
  ok(shop.every((s) => s.own && s.views.some((v) => v.id === 'part')), 'a part drawing has its view and its part');
  same(set.sheets.concat(shop).filter((s) => s.orphans || s.scaleNotes).length, 0, 'nothing is said to be lost where nothing was added');

  // ---- 3. anchors: every part of every view, there and back ----
  const ctx = { state: m.state, built: b, marks: k };
  let n = 0, off = 0, elsewhere = 0;
  const check = (sheets, cx, where) => { for (const s of sheets) for (const v of s.views) for (const id of v.ids || []) {
    const part = cx.built.byId.get(id), mid = [(v.box.x0 + v.box.x1) / 2, (v.box.y0 + v.box.y1) / 2], P = part.profile, c0 = An.partAnchor(id, v, mid, cx);
    // a point of the part this view shows: its middle, a little along it
    const spot = c0 ? mid : null; if (!spot) continue;
    n++;
    const a = St.cleanAnchor(c0), r = An.resolveAnchor(a, v.id, s.views, cx);
    if (!a || JSON.stringify(a) !== JSON.stringify(c0)) elsewhere++;
    if (!r.ok || Math.hypot(r.at[0] - spot[0], r.at[1] - spot[1]) > 0.05) { off++; if (off < 3) ok(false, 'an anchor is found where it was put, ' + where, s.id + ' ' + v.id + ' ' + id + ' ' + JSON.stringify(r)); }
  } };
  check([...asm, ...shop], ctx, 'sample');
  for (const f of ['erection-tower', 'arena-roof']) { const q = showcase(f), qm = made(q.state), cx = { state: q.state, built: qm[0], marks: qm[1] }; check([...setOf(q.state, { layout: 'stacked', paper: 'A1' }, qm).sheets, ...shopOf(q.state, {}, qm).sheets].filter((s) => s.own && !s.template), cx, f); }
  ok(n > 200 && !off && !elsewhere, 'anchors on ' + n + ' parts are found where they were put, and read back from a file unchanged', off + ' off, ' + elsewhere + ' changed');

  // an equal piece in its place
  const s = asm.find((q) => q.views[0].ids.size > 2), v = s.views.find((q) => q.id === 'front'), pl = [...v.ids].find((id) => id !== s.own && An.partAnchor(id, v, An.toPaper(v, An.toView(v, partMid(b.byId.get(id)))), ctx));
  function partMid(p) { const f = p.frame; return f.o.map((o, i) => o + f.x[i] * p.length / 2 + (p.voff ? f.v[i] * p.voff : 0)); }
  const at = An.toPaper(v, An.toView(v, partMid(b.byId.get(pl)))), a = An.partAnchor(pl, v, at, ctx);
  same(An.resolveAnchor({ ...a, part: 'm999' }, 'front', s.views, ctx).part, pl, 'a part made again with another number: the equal piece in the same place');
  same(An.resolveAnchor({ ...a, part: 'm999', asm: a.asm.map((x) => x + 40) }, 'front', s.views, ctx), { ok: false, why: 'part' }, 'an equal piece elsewhere is not taken for it');
  same(An.resolveAnchor({ ...a, p: [a.p[0] + 5000, 0, 0] }, 'front', s.views, ctx).why, 'outside', 'a point past the end of the part is not found');
  same(An.resolveAnchor(a, 'nowhere', s.views, ctx).why, 'view', 'a view that is not there');
  const g = plan.views[0], q = An.resolveAnchor({ t: 'grid', x: '2', y: 'A', z: 0 }, 'plan', plan.views, ctx);
  ok(q.ok && Math.abs(An.toModel(g, q.at)[0] - 6000) < 0.01, 'a grid crossing');
  same(An.resolveAnchor({ t: 'grid', x: '9', y: 'A', z: 0 }, 'plan', plan.views, ctx).why, 'grid', 'a grid line that is gone');
  same(An.resolveAnchor({ t: 'paper', at: [10, 20] }, null, [], ctx).at, [10, 20], 'a place on the paper');
  const vp = An.viewAnchor(v, [v.box.x0 + 5, v.box.y0 + 5]), back = An.resolveAnchor(vp, 'top', s.views, ctx);
  ok(back.ok && back.view === 'front' && Math.hypot(back.at[0] - v.box.x0 - 5, back.at[1] - v.box.y0 - 5) < 0.02, 'a place in a view');
  same(An.viewAt(s.views, [(v.box.x0 + v.box.x1) / 2, (v.box.y0 + v.box.y1) / 2]).id, 'front', 'the view under a point');
  // sheets follow their piece
  const own = s.own, mark = k.asmMark.get(own);
  same(An.sheetOf({ sheet: 'assembly:OLD1', own }, k), 'assembly:' + mark, 'a sheet is found by its piece after it got another mark');
  same(An.sheetOf({ sheet: 'shop:OLD:t1', own }, k), 'shop:' + k.partMark.get(own) + ':t1', 'and a template of a part');
  same(An.sheetOf({ sheet: 'assembly:OLD1', own: 'm999' }, k), 'assembly:OLD1', 'and by its name when the piece is gone');
}

// ---- 4. the hooks at work: own settings, finish, set and globals ----
{
  const m = sample(), first = setOf(m.state).sheets, A = first.find((s) => s.kind === 'assembly'), P = first.find((s) => s.kind === 'plan'), P1 = shopOf(m.state).sheets[0];
  m.change('own', (tx) => {
    tx.setSheetRecord('sheetOpts', { sheet: A.id, own: A.own, paper: 'A2', dims: { units: 'ftin' }, scale: { views: 40 } });
    tx.setSheetRecord('sheetOpts', { sheet: P.id, scale: { views: 1 } });
    tx.setSheetRecord('sheetOpts', { sheet: P1.id, own: P1.own, paper: 'A4', dims: { h: 3 } });
  });
  const set = setOf(m.state).sheets, by = new Map(set.map((s) => [s.id, s])), shop = shopOf(m.state).sheets;
  ok(by.get(A.id).paper === 'A2' && by.get(A.id).w === 594 && by.get(A.id).items.some((it) => it.dim && /'-/.test(it.s)), 'a sheet with a paper and dimensions of its own', by.get(A.id).paper + ' ' + JSON.stringify(by.get(A.id).dims.slice(0, 2)));
  ok(/1:40/.test(by.get(A.id).scale), 'and its scale', by.get(A.id).scale);
  same(by.get(P.id).scaleNotes?.map((q) => [q.which, q.want]), [['views', 1]], 'a scale that does not fit is said, and not used');
  same(by.get(P.id).hash, P.hash, 'that sheet is drawn as before');
  ok(shop[0].paper === 'A4' && shop[1].paper === P1.paper, 'a part drawing with its own paper, and the next with the set\'s');
  ok(set.filter((s) => s.id !== A.id && s.id !== P.id).every((s) => s.hash === first.find((q) => q.id === s.id).hash), 'the other sheets do not change');
  same(set.map((s) => s.number), first.map((s) => s.number), 'nor do the numbers');

  // whatever is thrown while a sheet is drawn, the next set is drawn as if nothing had been
  const before = setOf(m.state).sheets.map(bare), O = { paper: 'A1', block: 'side', layout: 'stacked', sections: true, below: true, places: true, dims: { units: 'ftin' }, approval: true, asm3d: false, hiddenLines: false };
  for (const at of ['levels', 'grids', 'connections']) { const bad = { ...m.state }; Object.defineProperty(bad, at, { enumerable: true, get() { throw new Error('stop'); } }); const mk = made(m.state); ok(throws(() => setOf(bad, O, mk)), 'a set that cannot be made says so (' + at + ')'); }
  ok(throws(() => Dw.withSheet({ ...O, scale: { views: 5 }, area: { x0: 1, x1: 2, y0: 1, y1: 2 } }, () => { throw new Error('x'); })), 'an error inside a sheet of its own gets out');
  same(Cx.sheetNow(), {}, 'no scale is left behind');
  same(setOf(m.state).sheets.map(bare), before, 'and the next set is as before');
  let inside = null; Dw.withSheet({ paper: 'A1', block: 'side' }, () => { inside = { key: Dw.KIT.SHEET.key, area: Dw.KIT.area() }; });
  ok(inside.key === 'A1' && Dw.KIT.SHEET.key === 'A3' && Dw.KIT.area().x1 < inside.area.x1, 'withSheet puts the paper and its area back');
  // an office's title block: its room and its data go with the sheet, and leave with it
  const B = await load('title-block.js'), office = { block: B.builtinBlock('generic-side'), company: 'Example Steel', logo: null, fields: { client: 'Example client' } }, room = () => JSON.stringify([Dw.KIT.SHEET, Dw.KIT.titleRoom(), Dw.KIT.area()]), empty = room();
  ok(throws(() => Dw.withSheet({ paper: 'A1', office }, () => { inside = room(); throw new Error('x'); })) && inside !== empty && room() === empty, 'the room of a title block is put back after an error');
  const mk0 = made(m.state), plain = JSON.stringify(setOf(m.state, O, mk0)); ok(throws(() => Dw.drawingSet(Object.defineProperty({ ...m.state }, 'levels', { get() { throw new Error('stop'); } }), ...mk0, { ...O, office })), 'a set with one that cannot be drawn');
  ok(JSON.stringify(setOf(m.state, O, mk0)) === plain, 'leaves nothing of it on the next set');
  const pid = m.state.members[0].id, sid = 'assembly:' + mk0[1].asmMark.get(pid), m2 = sample(); m2.change('own paper', (tx) => tx.setSheetRecord('sheetOpts', { sheet: sid, own: pid, paper: 'A2' }));
  const set2 = setOf(m2.state, { ...O, paper: 'A1', office }).sheets, said = (s) => s.items.filter((it) => it.k === 'text').map((it) => it.s).join('|'); ok(set2.find((s) => s.id === sid)?.paper === 'A2' && set2.some((s) => s.paper === 'A1') && set2.every((s) => said(s).includes('Example client')), 'a sheet with a paper of its own has the office\'s title block too');

  // the finish: edits of dimensions, then a view moved with all that is in it
  const S = Dw.sheetBuilder(), ctx = { state: {}, recs: Cx.recordsOf({ dimEdits: [{ id: 'x|k', sheet: 'x', key: 'front|h|c0,10', shift: 5 }, { id: 'x|q', sheet: 'x', key: 'gone', shift: 5 }] }, null), kit: Dw.KIT };
  S.inView('front', () => { S.track.frame('front', (x) => x, (y) => y, [0, 0, 100, 100]); S.view('front', (x) => x, (y) => y, [0, 0, 100, 100], { o: [0, 0, 0], R: [1, 0, 0], U: [0, 0, 1], space: 'world' }); S.P([[0, 0], [100, 0]], {}); S.region('part:m1', [[0, 0], [100, 20]]); S.mark('weld', 'm1+m2|fillet|0', [50, 10], () => S.weldSymbol([50, 10], 6, {})); });
  S.P([[0, 200], [10, 200]], {});
  const sheet = Fi.finishSheet({ id: 'x', kind: 'assembly', S }, ctx), h0 = sheet.hash, n0 = S.items.length, w0 = { ...S.welds[0] };
  same(sheet.adjust.lost.length, 2, 'edits with nothing to apply to are told');
  ok(w0.mk === 'weld|front|m1+m2|fillet|0' && w0.vw === 'front', 'a weld drawn knows its key');
  ok(Fi.shiftView(sheet, 'front', [10, -5]) && !Fi.shiftView(sheet, 'none', [1, 1]), 'a view is moved, one that is not there is not');
  ok(JSON.stringify(S.items[0].pts) === '[[10,-5],[110,-5]]' && JSON.stringify(S.items.at(-1).pts) === '[[0,200],[10,200]]' && S.items.length === n0, 'with its lines, and nothing else');
  ok(S.regions[0].x0 === 10 && S.regions[0].y0 === -5 && S.views[0].ax === 10 && S.views[0].box.y1 === 97 && S.track.frames[0].ax === 10 && S.welds[0].x === w0.x + 10 && S.marks[0].tip[0] === 60, 'its region, frame, weld and mark go with it');
  ok(Is.contentHash(S.items) !== h0, 'which is a change of the sheet');
  Fi.orphan(sheet, 'annots', 'n1', 'part'); same(S.orphans, [{ list: 'annots', id: 'n1', why: 'part' }], 'an orphan is told');
  // a moved view and a dimension on a real sheet
  const D = first.find((s) => s.kind === 'assembly' && s.adjust.groups.length), g = D.adjust.groups[0];
  m.change('move', (tx) => tx.setDimEdit({ sheet: 'assembly:OLD', own: D.own, key: g.key, shift: 5 }));
  const moved = setOf(m.state).sheets.find((s) => s.id === D.id).adjust.groups.find((x) => x.key === g.key);
  ok(moved.shift === 5 && moved.edit === 'assembly~' + D.own + '|' + g.key, 'a dimension moved stays moved when the sheet has another mark', JSON.stringify(moved));
  m.change('back', (tx) => tx.setDimEdit({ sheet: D.id, own: D.own, key: g.key }, moved.edit)); same(m.state.dimEdits, undefined, 'and is put back');
  // one record of an older file, without the piece: replaced, not doubled
  m.change('old', (tx) => tx.setDimEdit({ sheet: D.id, key: g.key, shift: 2 })); m.change('new', (tx) => tx.setDimEdit({ sheet: D.id, own: D.own, key: g.key, shift: 3 }, D.id + '|' + g.key));
  same(m.state.dimEdits.map((e) => e.shift), [3], 'an edit of an older file is replaced by the new one');
  m.change('clear', (tx) => tx.clearDimEdits(D.id, null, D.own)); same(m.state.dimEdits, undefined, 'a sheet\'s edits are all cleared, whatever its mark was');
}

// ---- 5. the records: file, version, undo, live ----
const NOTE = { sheet: 'assembly:C1', own: 'm1', view: 'front', kind: 'leader', anchor: { t: 'part', part: 'm1', mark: 'c1', p: [100, 0, 50.5], from: 'end', asm: [3900, 0, 50.5], sig: '0123ABCD' }, ends: [{ t: 'grid', x: 'A', y: '1', z: 0 }], off: [20, 15], text: 'Grind smooth\nboth sides', h: 2.5, bold: true, align: 'left', box: true, wrap: 40, last: [120, 80] };
const WELD = { arrow: { type: 'fillet', size: 6, length: 50, pitch: 150 }, other: { type: 'v', angle: 60, root: 2, S: 10, E: 8, contour: 'flush', finish: 'G' }, around: true, field: true, tail: 'E70' };
const fill = (tx) => {
  tx.setSheetRecord('annots', NOTE);
  tx.setSheetRecord('annots', { sheet: 'plan:Level 1', kind: 'weld', anchor: { t: 'paper', at: [10, 10] }, weld: WELD });
  tx.setSheetRecord('annots', { sheet: 'plan:Level 1', kind: 'cloud', pts: [[0, 0], [10, 0], [10, 10]], w: 0.35, dash: [2, 1] });
  tx.setSheetRecord('sheetEdits', { sheet: 'assembly:C1', own: 'm1', kind: 'view', key: 'top', d: [0, -12.5] });
  tx.setSheetRecord('sheetEdits', { sheet: 'assembly:C1', own: 'm1', kind: 'weld', key: 'weld|front|m1+m2|fillet|0', hide: true, over: WELD, was: 'abc' });
  tx.setSheetRecord('sheetOpts', { sheet: 'assembly:C1', own: 'm1', paper: 'A2', scale: { views: 10 }, dims: { units: 'ftin' }, sections: false, fields: { note: 'x' } });
  tx.setSheetRecord('userViews', { kind: 'section', name: 'S1', src: { sheet: 'assembly:C1', own: 'm1', view: 'front' }, on: null, line: [{ t: 'view', view: 'front', m: [0, 0] }, { t: 'view', view: 'front', m: [0, 100] }], dir: -1, depth: 200, scale: 5 });
  tx.setSheetRecord('partSheets', { number: 'P-01', parts: ['m1', '', 'm2'], paper: 'A3', cols: 3 });
  tx.setSheetSetup({ paper: 'A1', block: 'side', dims: { h: 3 }, fields: [{ key: 'client', label: 'Client', scope: 'project' }], values: { client: 'Example' }, title: { place: 'corner', cols: [60, 60], rows: [10, 10], cells: [{ r: 0, c: 0, cs: 2, kind: 'field', field: 'title' }, { r: 0, c: 1, kind: 'blank' }] }, dimRules: { column: { ord: 'start', h: 3 } }, pack: { on: true, perSheet: 6, maxSize: [300, 300] }, memberWelds: true });
};
{
  const m = sample(), v0 = JSON.parse(m.toJSON()).version, s0 = JSON.stringify(m.state);
  m.change('setup', (tx) => tx.setSheetSetup({ paper: 'A2' })); same(JSON.parse(m.toJSON()).version, v0, 'the project\'s own drawing settings do not raise the version of the file');
  m.undo(); same(JSON.stringify({ ...m.state, seq: 0, uid: '' }), JSON.stringify({ ...JSON.parse(s0), seq: 0, uid: '' }), 'undone');
  m.change('fill', fill);
  same(St.SHEET_KEYS.map((k) => m.state[k]?.length), [3, 2, 1, 1, 1], 'every list is kept');
  ok(m.state.annots.every((x) => /^n\d+$/.test(x.id)) && /^v\d+$/.test(m.state.userViews[0].id) && /^y\d+$/.test(m.state.partSheets[0].id), 'with ids of their own');
  same(m.state.annots[0], { id: m.state.annots[0].id, ...JSON.parse(JSON.stringify(m.state.annots[0])) , id: m.state.annots[0].id }, 'a note is plain data');
  same(Object.fromEntries(Object.entries(NOTE).map(([k]) => [k, m.state.annots[0][k]])), NOTE, 'a note is kept whole');
  same(m.state.annots[1].weld, WELD, 'and a weld symbol');
  same(m.state.sheetSetup.title.cells.length, 1, 'a cell over another one is left out of the title block');
  same(JSON.parse(m.toJSON()).version, Md.VERSION_SHEETS, 'the file is of the version with sheets'); ok(Md.VERSION_SHEETS === 10 && Md.VERSION_LAST >= Md.VERSION_SHEETS, 'and is read');
  const back = Md.readModel(m.toJSON()), pick = (s) => [...St.SHEET_KEYS, 'sheetSetup'].map((k) => s[k]);
  same(pick(back.state), pick(m.state), 'they come back from the file as they were'); same(back.warnings, [], 'with nothing to say');
  const full = JSON.stringify(pick(m.state)), id = m.state.annots[0].id;
  m.change('edit', (tx) => tx.setSheetRecord('annots', { ...m.state.annots[0], text: 'New' })); ok(m.state.annots[0].id === id && m.state.annots[0].text === 'New' && m.state.annots.length === 3, 'a note changed is the same note, in its place');
  m.undo(); same(JSON.stringify(pick(m.state)), full, 'undo gives back every list'); m.undo(); ok(!St.usesSheets(m.state) && !m.state.sheetSetup, 'and takes them away'); m.redo(); same(JSON.stringify(pick(m.state)), full, 'redo brings them again');
  m.change('none', (tx) => { tx.setSheetRecord('sheetEdits', { sheet: 'assembly:C9', own: 'm1', kind: 'view', key: 'top', d: [0, 0] }); tx.dropSheetRecords('annots', m.state.annots.map((x) => x.id)); });
  ok(m.state.sheetEdits.length === 1 && !m.state.annots, 'an edit with nothing left is taken out, whatever mark its sheet has now; a list with nothing in it is not kept');
  for (const [l, x] of [['annots', { sheet: 'a', kind: 'note', text: ' ' }], ['annots', { sheet: 'a', kind: 'weld' }], ['userViews', { kind: 'section', name: 'x' }], ['members', {}], ['partSheets', { number: 'x', parts: [] }], ['__proto__', {}]]) ok(throws(() => m.change('bad', (tx) => tx.setSheetRecord(l, x))), 'a bad record is refused: ' + l);
  // a file from outside: what is not valid is left out and said
  const raw = JSON.parse(m.toJSON()); raw.annots = [{ id: 'n1', sheet: 'a', kind: 'note', text: 'ok', evil: 1, h: 1e9 }, { id: 'n1', sheet: 'a', kind: 'note', text: 'two' }, { kind: 'note' }, 7]; raw.sheetEdits = { a: 1 }; raw.sheetSetup = { paper: 'nonsense' };
  const r = Md.readModel(raw); ok(r.state.annots.length === 2 && new Set(r.state.annots.map((x) => x.id)).size === 2 && !('evil' in r.state.annots[0]) && !r.state.annots[0].h && !r.state.sheetEdits && !r.state.sheetSetup && r.warnings.some((w) => /drawings/.test(w)), 'an outside file is read field by field', JSON.stringify(r.warnings));
  // settings
  const own = St.drawOptions({ sheetSetup: { paper: 'A1', dims: { h: 3 } } }, { paper: 'A3', block: 'side', dims: { h: 2, units: 'mm' }, x: 1 }); same(own, { paper: 'A1', block: 'side', dims: { h: 3, units: 'mm' }, x: 1 }, 'the project\'s settings win over the browser\'s');
}
{
  // live: a colleague deletes the member a note is on
  const { createLive, SCHEMA } = await load('live.js'); ok(SCHEMA >= 3, 'a build that does not know the lists is not let in');
  const m = sample(), other = new Md.Model(JSON.parse(JSON.stringify(m.state))), A = createLive(() => m), B = createLive(() => other), wire = [];
  const client = { c: 1, on() {}, localChange: (s) => wire.push(s), undoStack: [], redoStack: [], pending: [], canUndo: () => false, canRedo: () => false };
  A.bind(client);
  m.change('fill', fill);
  same(B.validate(wire[0].ops), null, 'notes and changes of a drawing are let through');
  B.apply(wire[0].ops, 'remote');
  same(St.SHEET_KEYS.map((k) => other.state[k]), St.SHEET_KEYS.map((k) => m.state[k]), 'and arrive as they are'); same(other.state.sheetSetup, m.state.sheetSetup, 'with the project\'s settings');
  same(B.validate([{ ...wire[0].ops.find((o) => o.path?.[0] === 'annots'), v: { id: 'n77', sheet: 'a', kind: 'note', text: 'x', bad: 1 } }]), 'invalid', 'a record with something else in it is refused');
  m.change('gone', (tx) => { tx.removeMembers(['m1']); });
  same(B.validate(wire[1].ops), null, 'the member can be deleted'); B.apply(wire[1].ops, 'remote');
  ok(!other.state.members.some((x) => x.id === 'm1') && other.state.annots.length === 3, 'the note stays when its member goes');
  const note = wire[0].ops.find((o) => o.path?.[0] === 'annots');
  same((A.touched([note]) || []).filter((x) => String(x).includes('members')), [], 'and does not hold on to the member');
  const [b, k] = made(other.state), set = setOf(other.state, {}, [b, k]);
  ok(set.sheets.length && An.resolveAnchor(NOTE.anchor, 'front', set.sheets.find((s) => s.kind === 'assembly').views, { state: other.state, built: b, marks: k }).ok === false, 'where it has nothing to hold on to');
}

// ---- 6. an issue's record ----
{
  const m = sample(), rec = { sheet: 'parts:y1', number: 'P-01', rev: 'A', date: '2026-01-01', note: 'n', hash: '0123ABCD', parts: { 'part:m1': 'AAAAAAAA', 'note:n4': 'BBBBBBBB', 'other:x': 'CCCCCCCC' }, covers: ['p1', 'p2', 'p1', ''], tbHash: '89ABCDEF', copy: 'sha-0123456789', junk: 1 };
  m.change('issue', (tx) => tx.addIssues([rec]));
  const got = m.state.issues[0]; same(got, { sheet: 'parts:y1', number: 'P-01', rev: 'A', date: '2026-01-01', note: 'n', hash: '0123ABCD', parts: { 'part:m1': 'AAAAAAAA', 'note:n4': 'BBBBBBBB' }, covers: ['p1', 'p2'], tbHash: '89ABCDEF', copy: 'sha-0123456789', id: 'parts:y1|A' }, 'an issue keeps its notes, the parts it covers, its title block and its copy');
  same(Md.readModel(m.toJSON()).state.issues[0], got, 'also through the file');
  same([...Is.revsByNumber(m.state.issues)], [['P-01', 'A'], ['p1', 'A'], ['p2', 'A']], 'each part on the sheet has its revision');
  const [p] = Is.planIssue([{ id: 'parts:y1', number: 'P-01', hash: '11111111', prints: { 'note:n4': 'DDDDDDDD' }, covers: ['p1'], tbHash: '22222222' }], m.state.issues, ['parts:y1'], { date: '2026-01-02', copies: new Map([['parts:y1', 'copy-0001']]) });
  same([p.rev, p.covers, p.tbHash, p.copy, p.parts], ['B', ['p1'], '22222222', 'copy-0001', { 'note:n4': 'DDDDDDDD' }], 'planIssue writes them');
  same(Object.keys(Is.planIssue([{ id: 'a', number: '1', hash: '11111111' }], [], ['a'], { date: '2026-01-02' })[0]), ['sheet', 'number', 'rev', 'date', 'note', 'hash'], 'and nothing more for a sheet without them');
}

// ---- 7. a picture in every writer ----
{
  const { toPdf } = await load('pdf.js'), { writeDwg } = await load('dwg/write.js'), Cv = await load('sheet-canvas.js');
  const img = { k: 'image', x: 20, y: 30, w: 40, h: 15, hash: 'logo-0001' }, sheet = { w: 210, h: 297, items: [{ k: 'path', pts: [[0, 0], [10, 10]], w: 0.25, dash: null, closed: false, fill: false }, img, { k: 'text', s: 'A', x: 5, y: 5, h: 3, align: 'left', rot: 0, bold: false }], dims: [] };
  ok(Is.contentHash(sheet.items) !== Is.contentHash([sheet.items[0], { ...img, hash: 'logo-0002' }, sheet.items[2]]), 'another picture is another content');
  same(Dw.KIT.sheetBoxes({ items: [img], labels: [], taken: [] }).slice(0, 1).map((b) => [b.x0, b.x1, b.y0, b.y1]), [[20, 60, 30, 45]], 'it takes its place on the sheet');
  ok((await toPdf(sheet, { title: 't' })).bytes.length > 300, 'the PDF is written');
  const x = Dx.sheetDxf(sheet, {}); ok(/POLYLINE/.test(x.text) && !/NaN|undefined/.test(x.text) && x.notes.some((q) => q.key === 'dxf.note.images' && q.n === 1), 'the DXF has its outline and says so');
  const mod = Dx.sheetModel(sheet, {}); ok(!/null,null|NaN/.test(JSON.stringify(mod.entities ?? mod)) && writeDwg(mod, { version: 'AC1015' }).bytes.length > 1000, 'the DWG too');
  ok(!Dx.layersOf(sheet).some((l) => !l.name) && I18n.t('dxf.note.images', { n: 2 }).includes('2'), 'on a layer, in words');
  const ed = Ad.applyEdits({ items: [img], dims: [] }, [], [], []); ok(ed.items.length === 1, 'the dimensions\' edits leave it alone');
  // the canvas: drawn with its picture, or its outline
  const calls = [], c2 = new Proxy({}, { get: (o, k) => (k in o ? o[k] : (...a) => { calls.push([k, ...a]); }), set: (o, k, v) => { o[k] = v; return true; } });
  globalThis.window ??= { devicePixelRatio: 1 };
  const canvas = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 210, height: 297 }), getContext: () => c2 };
  Cv.paintSheet(canvas, sheet, [{ box: { x0: 0, y0: 0, x1: 1, y1: 1 } }, { items: [img], dx: 3 }], (it) => (it.hash === 'logo-0001' ? { it } : null));
  ok(calls.filter((q) => q[0] === 'drawImage').length === 2, 'the canvas paints it, also in a preview');
  calls.length = 0; Cv.paintSheet(canvas, sheet); ok(calls.some((q) => q[0] === 'strokeRect') && !calls.some((q) => q[0] === 'drawImage'), 'or its outline when it is not there');
  same(Cv.toPaper(canvas, { clientX: 10, clientY: 297 - 20 }).map(Math.round), [10, 20], 'a point of the canvas is a point of the paper');
  // a stub module per feature, all of them found by the same names
  same(Tl.TOOLS.length, 9, 'the dimensions and eight more tools');
}

// ---- 8. the tools of a sheet ----
{
  const El = () => { const on = {}, e = { hidden: false, textContent: '', dataset: {}, disabled: false, children: [], setAttribute() {}, focus() {}, setPointerCapture() {}, replaceChildren(...c) { e.children = c; }, addEventListener(k, f) { (on[k] ||= []).push(f); }, fire(k, ev = {}) { const v = { preventDefault() { v.used = true; }, stopPropagation() {}, ...ev }; (on[k] || []).forEach((f) => f(v)); return v; }, click() { e.fire('click'); } }; return e; };
  const parts = {}, bar = { querySelector: (s) => (parts[s] ||= El()), closest: () => null }, canvas = Object.assign(El(), { getBoundingClientRect: () => ({ left: 0, top: 0 }), _map: { k: 1, ox: 0, oy: 0, dpr: 1 } });
  const at = (x, y) => ({ clientX: x, clientY: -y, pointerId: 1 }), groups = [{ key: 'a', dir: 'h', label: '100', box: { x0: 0, x1: 100, y0: 0, y1: 10 }, shift: 0, hidden: false, edit: 'E1' }], sheet = { id: 'assembly:C1', own: 'm1', adjust: { groups, snaps: [], lost: [] } };
  const log = [], tx = { setDimEdit: (...a) => log.push(a), clearDimEdits() {} }, painted = [];
  const note = (host) => { note.host = host; let had = null; return { id: 'note', hit: (p) => (p[0] < 5 ? { area: 4 } : null), down(p) { had = p; log.push(['down']); return true; }, move() { log.push(['move']); }, up() { log.push(['up']); }, leave() { if (had) log.push(['leave']); had = null; }, paint: () => ({ items: [] }), key: (e) => e.key === 'x', panel: (slot) => { slot.hidden = false; host.say(had ? 'a note' : ''); } }; };
  const T = Tl.mountTools({ canvas, bar, kind: 'dwg', sheet: () => sheet, refill() { log.push(['refill']); }, edit: (l, f) => { f(tx); return true; }, ctx: { model: { state: {} }, connName: () => '' }, draw: (h) => painted.push(h), makers: [Tl.TOOLS[0], note, () => null] });
  T.shown();
  const st = parts['[data-dimbar-st]'];
  ok(st.textContent === I18n.t('dwg.adj.hint') && !parts['[data-dimbar-slot="note"]'].hidden, 'the bar has the first tool\'s words and the others\' slots');
  canvas.fire('pointerdown', at(50, 5)); same(painted.at(-1), { box: groups[0].box, dx: 0, dy: 0 }, 'a dimension is picked');
  canvas.fire('pointermove', at(50, 9)); same(painted.at(-1).dy, 4, 'dragged'); canvas.fire('pointerup', at(50, 9));
  same(log, [[{ sheet: 'assembly:C1', own: 'm1', key: 'a', shift: 4 }, 'E1'], ['refill']], 'and moved, with its sheet\'s piece, in place of the record it had');
  ok(canvas.fire('keydown', { key: 'ArrowUp' }).used && log.length === 4 && log[2][0].shift === 1, 'the arrow keys move it');
  log.length = 0; canvas.fire('pointerdown', at(2, 5)); canvas.fire('pointermove', at(3, 5)); canvas.fire('pointerup', at(3, 5));
  same(log.map((x) => x[0]), ['down', 'move', 'up'], 'the smaller thing under the pointer is taken, by its tool'); same(st.textContent, 'a note', 'whose words are shown');
  ok(canvas.fire('keydown', { key: 'x' }).used && !canvas.fire('keydown', { key: 'ArrowUp' }).used, 'and which has the keys');
  canvas.fire('pointerdown', at(300, 300)); ok(log.at(-1)[0] === 'leave' && st.textContent === I18n.t('dwg.adj.hint') && painted.at(-1) === null, 'a press on nothing lets go of it');
  parts['[data-dimbar-add]'].click(); same(st.textContent, I18n.t('dwg.adj.add.first'), 'adding a dimension'); log.length = 0; canvas.fire('pointerdown', at(2, 5)); same(log, [], 'has every press'); ok(canvas.fire('keydown', { key: 'Escape' }).used && st.textContent === I18n.t('dwg.adj.hint'), 'until Escape');
  T.clear(); T.shown(); same(painted.at(-1), null, 'another sheet starts with nothing picked');
  // a record taken away gives null (model.js setSheetRecord), as a weld symbol put back as in the model: the sheet is made again all the same; an edit refused does not
  const had = [], h2 = {}, edit = (l, f) => { try { const r = f(tx); return r === undefined ? true : r; } catch { return null; } };   // as detailcraft.js edit()
  Tl.mountTools({ canvas: Object.assign(El(), { getBoundingClientRect: () => ({ left: 0, top: 0 }), _map: { k: 1, ox: 0, oy: 0, dpr: 1 } }), bar: { querySelector: (q) => (h2[q] ||= El()), closest: () => null }, kind: 'dwg', sheet: () => sheet, refill() { had.push('made'); }, edit, ctx: { model: { state: {} }, connName: () => '' }, draw() {}, makers: [(host) => { h2.host = host; return { id: 'note' }; }] });
  ok(h2.host.commit('back', () => null) === true && had.length === 1, 'a record taken away: the sheet is made again'); ok(h2.host.commit('no', () => { throw Error('x'); }) === false && had.length === 1, 'an edit refused: it is not');
}

console.log(`${pass} ok, ${fail} failed`);
process.exit(fail ? 1 : 0);
