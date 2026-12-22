#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-group2-packed.mjs — packed sheets once everything is renumbered; a weld changed on the drawing of equal plates when the first of them goes or
 * changes; what stands beside a part on a packed sheet; the arrows of a section and the words near them; what cannot be drawn is counted once.
 *
 *   node bin/test-detailcraft-group2-packed.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const words = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8'));
const I18n = await load('i18n.js');
I18n.init({ strings: words('en') });
const Md = await load('model.js'), { build } = await load('build.js'), { markParts, markFootings } = await load('marks.js'), Dw = await load('drawings.js'), Sh = await load('shop.js'), { sampleModel } = await load('sample.js'), Is = await load('issues.js');
const At = await load('sheet-anchor.js'), Uv = await load('user-views.js'), Cx = await load('sheet-context.js'), Lo = await load('sheet-lost.js'), An = await load('annotations.js'), Ps = await load('part-sheets.js'), St = await load('sheet-state.js'), Pk = await load('note-pick.js'), Km = await load('kept-marks.js'), Ws = await load('weld-symbol.js');
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra !== '' ? ' — ' + extra : '')); } };
const same = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), name, (JSON.stringify(a) + ' for ' + JSON.stringify(b)).slice(0, 600));

const made = (state) => { const b = build(state), k = markParts(b, { perPhase: true, kept: state.keptMarks, scheme: state.numbering?.scheme }); k.footingMark = markFootings(state.footings, {}); return [b, k]; };
const dwg = (state, o = {}) => Dw.drawingSet(state, ...made(state), { date: '2026-01-05', ...o }).sheets;
const shop = (state, o = {}) => { const k = made(state); return Sh.shopSet(...k, { state, model: state.name, date: '2026-01-05', issues: state.issues, weld: (part, skip) => (k[0].welds.some((w) => w.between.includes(part.id) && !skip?.(w)) ? 'w' : ''), ...o }).sheets; };
const ctxOf = (state, [b, k] = made(state)) => ({ state, built: b, marks: k, recs: Cx.recordsOf(state, k), kit: Dw.KIT });
/** A model whose edits take the drawings along as the app's do (detailcraft.js follow). */
const followed = (m) => { let now; m.follow = (tx, s) => At.rehome(tx, s, { built: now[0], marks: now[1], after: () => { const [built, marks] = made(s); return { built, marks }; } }); const r = Md.Model.prototype.change; m.change = (a, f) => { now = made(m.state); return r.call(m, a, f); }; return m; };
const fresh = () => followed(new Md.Model(Md.starterState('Example')));
const has = (s, w) => !!s?.items.some((i) => i.k === 'text' && i.s === w);
/** Plates of these lengths, each with one hole, on packed sheets of `per`. */
const plates = (list, per = 4) => { const m = fresh(), ids = []; m.change('x', (tx) => { for (const [i, L] of list.entries()) { const id = tx.addMember({ type: 'plate', profile: 'PL10x150', material: 'A36', position: 'middle', start: [0, i * 900, 0], end: [L, i * 900, 0] }); tx.addHole(id, { face: 'plate', x: 50, y: 0, d: 18 }); ids.push(id); } tx.setSheetSetup({ pack: { perSheet: per } }); }); pack(m); return [m, ids]; };
/** A beam between two columns with an equal end plate at each end, and two loose plates. */
const framed = () => { const m = fresh(); m.change('x', (tx) => { const c = [0, 6000].map((x) => tx.addMember({ type: 'column', profile: 'W12x50', material: 'A992', start: [x, 0, 0], end: [x, 0, 4000] })), beam = tx.addMember({ type: 'beam', profile: 'W16x26', material: 'A992', start: [0, 0, 3000], end: [6000, 0, 3000] }); for (const [i, end] of ['start', 'end'].entries()) tx.addConnection({ type: 'endplate', beam, end, column: c[i] }); for (const L of [260, 300]) tx.addMember({ type: 'plate', profile: 'PL10x150', material: 'A36', position: 'middle', start: [0, L * 20, 0], end: [L, L * 20, 0] }); }); return m; };
const pack = (m, o = {}) => { const st = m.state, k = made(st); m.change('pack', (tx) => Ps.write(tx, Ps.suggest(...k, { state: st, model: 'E', date: 'd', paper: 'A3', issues: st.issues || [], weld: () => 'w' }, o), { state: st, marks: k[1], built: k[0] })); };
const apart = (m, id = m.state.partSheets[0].id) => { const st = m.state, k = made(st); let n; m.change('apart', (tx) => { n = Ps.takeApart(tx, id, { state: st, marks: k[1], built: k[0] }); }); return n; };
const issue = (m, all, ids = all.map((q) => q.id)) => m.change('issue', (tx) => { tx.addIssues(Is.planIssue(all, m.state.issues || [], ids, { date: '2026-01-05' })); tx.keepMarks(Km.keptFrom(made(m.state)[1], m.state.keptMarks || [], all.filter((q) => ids.includes(q.id)))); });

// ---- 1. "Renumber everything" after an issue: a cell stays with its piece ----
for (const kill of [0, 2, 5]) for (const more of [false, true]) {
  const [m, ids] = plates([180, 200, 220, 240, 260, 280]), all = shop(m.state), sheets = all.filter((s) => s.covers); same(sheets.length, 2, 'six plates are on two sheets');
  m.change('n', (tx) => { for (const s of sheets) for (const c of s.cells) if (c) { const v = s.views.find((q) => q.id === 'part:' + c.name); tx.setSheetRecord('annots', { sheet: s.id, view: v.id, kind: 'note', anchor: At.viewAnchor(v, At.toPaper(v, [90, 30])), text: 'FOR ' + c.id }); } });
  issue(m, shop(m.state)); m.change('r', (tx) => tx.releaseMarks()); m.change('d', (tx) => { tx.removeMembers([ids[kill]]); if (more) tx.addMember({ type: 'plate', profile: 'PL10x150', material: 'A36', position: 'middle', start: [0, 20000, 0], end: [150, 20000, 0] }); });
  const now = shop(m.state), where = (l) => Object.fromEntries(l.flatMap((s) => (s.cells || []).flatMap((c, i) => (c ? [[c.id, s.id + ' ' + i]] : [])))), was = where(sheets); delete was[ids[kill]];
  same(Object.entries(where(now)).sort(), Object.entries(was).sort(), 'renumbered and one deleted, each other plate keeps its cell, and no plate takes the empty one');
  const notes = now.flatMap((s) => s.items.filter((i) => /^FOR /.test(i.s || '')).map((i) => [i.s, 'FOR ' + s.cells.find((c) => c && i.vw === 'part:' + c.name)?.id])); ok(notes.length === 5 && notes.every(([a, b]) => a === b), 'and its note', JSON.stringify(notes));
  same(now.flatMap((s) => s.orphans || []).length, 1, 'the note of the deleted one is listed');
}
{   // a part issued on its own sheet, then all renumbered: its old mark is another part's
  const [m, ids] = plates([180, 200, 220]); m.change('x', (tx) => tx.addMember({ type: 'plate', profile: 'PL10x150', material: 'A36', position: 'middle', start: [0, 9000, 0], end: [900, 9000, 0] })); issue(m, shop(m.state)); m.change('r', (tx) => tx.releaseMarks());
  const big = m.state.members.at(-1).id, mark = made(m.state)[1].partMark.get(big); m.change('d', (tx) => tx.removeMembers([big]));
  const s = shop(m.state).find((q) => q.covers); ok(s.cells.filter(Boolean).length === 3 && s.covers.includes(mark), 'a small plate that has the mark of one issued on its own sheet stays on the packed one', JSON.stringify([mark, s.covers]));
}

// ---- 2. a weld changed on the drawing of equal plates ----
for (const packed of [false, true]) for (const how of ['conn', 'column', 'plate']) {
  const m = framed(), say = how + (packed ? ', packed: ' : ': '); if (packed) pack(m);
  const sheets = () => shop(m.state, { weld: (part, skip) => { const w = made(m.state)[0].welds.find((q) => q.between.includes(part.id) && !skip?.(q)); return w ? w.size + ' mm fillet' : ''; } }), weldOf = (s) => s?.marks.find((q) => q.kind === 'weld' && /plate/.test(q.key)), size = (s) => s.items.filter((i) => i.mk === weldOf(s).key && /^\d+$/.test(i.s || '')).map((i) => i.s), line = (s) => s.items.filter((i) => /^Weld:/.test(i.s || '')).map((i) => i.s);
  const s = sheets().find((q) => weldOf(q)), key = weldOf(s).key, first = /j\d+/.exec(key)[0], mark = made(m.state)[1].partMark.get(first + '.plate');
  m.change('w', (tx) => tx.setSheetRecord('sheetEdits', { sheet: s.id, ...(s.own ? { own: s.own } : {}), kind: 'weld', key, over: { arrow: { type: 'fillet', size: 11 }, other: null }, was: Ws.formOf(made(m.state)[0].welds.filter((q) => Dw.weldId(q) === weldOf(s).id)) }));
  m.change('e', (tx) => { if (how === 'conn') tx.removeConnections([first]); else if (how === 'column') tx.removeMembers([m.state.connections.find((q) => q.id === first).column]); else tx.updateConnection(first, { tp: 25 }); });
  const t = sheets().find((q) => (q.covers || [q.mark]).includes(mark)); same([size(t), line(t), t.orphans], [['11'], ['Weld: as its symbol on this sheet says'], undefined], say + 'the sheet of the plate that is left says the changed weld, in its symbol and in words');
  if (how === 'plate') { const o = sheets().find((q) => q.partId === first + '.plate' && !q.covers); same([size(o), line(o)], [['8'], ['Weld: 8 mm fillet']], say + 'the one that is another plate now says the model\'s'); }
  if (packed) { same(apart(m), 0, say + 'taken apart, nothing is let go'); const o = sheets().find((q) => q.mark === mark); same([size(o), line(o), o.orphans], [['11'], ['Weld: as its symbol on this sheet says'], undefined], say + 'and its own drawing says the same'); }
}
{   // a record whose key names another piece than the one drawn, as an old file can have: never two sizes on one sheet
  const m = framed(), s = shop(m.state).find((q) => /plate/.test(q.partId)), w = s.marks.find((q) => q.kind === 'weld'); const [a, b] = m.state.connections.map((c) => c.id + '.plate'), key = w.key.replace(a, b);
  m.change('w', (tx) => tx.setSheetRecord('sheetEdits', { sheet: s.id, own: s.own, kind: 'weld', key, over: { arrow: { type: 'fillet', size: 11 }, other: null }, was: Ws.formOf(made(m.state)[0].welds.filter((q) => Dw.weldId(q) === w.id)) })); const t = shop(m.state).find((q) => q.id === s.id);
  same([has(t, '11'), t.items.some((i) => /as its symbol/.test(i.s || '')), t.orphans?.length || 0], [false, false, 1], 'one that cannot be told is not drawn, and is listed');
}

// ---- 3. what stands beside a part on a packed sheet is about that part ----
{
  const [m] = plates([180, 200, 220, 240, 260]), s = shop(m.state).find((q) => q.covers), c = s.cells[1], v = s.views.find((q) => q.id === 'part:' + c.name), p = [(c.box.x0 + v.box.x0) / 2, (v.box.y0 + v.box.y1) / 2], w = ctxOf(m.state);
  const q = Pk.pickPoint(s, p, w, { steel: false }), out = Pk.pickPoint(s, [s.w / 2, 12], w, { steel: false }); same([At.viewAt(s.views, p), q.anchor.t, q.view], [null, 'view', v.id], 'outside its view, in its space: held by the view'); same(out.anchor.t, 'paper', 'outside every space: by the paper'); same(Pk.anchorAs('view', s, p, w)?.view, v.id, 'also when it is asked for');
  m.change('n', (tx) => { tx.setSheetRecord('annots', { sheet: s.id, view: q.view, kind: 'note', anchor: q.anchor, text: 'BESIDE' }); for (const [text, at] of [['PAPER', p], ['ALL', [s.w / 2, 12]]]) tx.setSheetRecord('annots', { sheet: s.id, kind: 'note', anchor: { t: 'paper', at }, text }); });
  const t = shop(m.state).find((x) => x.id === s.id); ok(['BESIDE', 'PAPER', 'ALL'].every((x) => has(t, x)) && Math.abs(t.items.find((i) => i.s === 'BESIDE').x - t.items.find((i) => i.s === 'PAPER').x) < 0.02, 'they are drawn where they were put', JSON.stringify(t.items.filter((i) => i.note)));
  const one = JSON.stringify(m.state.annots); pack(m); same(JSON.stringify(m.state.annots), one, 'packed again the same way, they stay');
  const st = m.state, k = made(st), cx = { state: st, marks: k[1], built: k[0] }; m.change('apart', (tx) => Ps.takeApart(tx, s.id.slice(6), cx)); same(cx.loose, 2, 'taken apart, two have no part'); const l = shop(m.state), on = (x) => l.filter((q2) => has(q2, x)).map((q2) => q2.id);
  same([on('BESIDE'), on('PAPER'), on('ALL')], [['shop:' + c.mark], [], []], 'the one beside a part is on that part\'s drawing, those of the paper on none'); const mk = made(m.state); same(Lo.strays({ state: m.state, marks: mk[1], built: mk[0], ids: new Set(l.map((x) => x.id)), shop: true }).annots.map((a) => [a.text, Lo.nameOf(a.sheet)]), [['PAPER', s.number], ['ALL', s.number]], 'where they are listed, with the sheet they were on');
  m.undo(); same(JSON.stringify(m.state.annots), one, 'undo');
}
{   // the note of a plate that is gone, and the weld changed there
  const [m, ids] = plates([180, 200, 220]), s = shop(m.state).find((q) => q.covers), v = s.views.find((q) => q.id === 'part:' + ids[1]); m.change('n', (tx) => { tx.setSheetRecord('annots', { sheet: s.id, view: v.id, kind: 'note', anchor: At.viewAnchor(v, [v.box.x0, v.box.y0]), text: 'GONE' }); tx.setSheetRecord('sheetEdits', { sheet: s.id, kind: 'weld', key: 'weld|' + v.id + '|' + ids[1] + '+x1|fillet|0', over: { arrow: { type: 'fillet', size: 11 }, other: null }, was: '8' }); });
  m.change('d', (tx) => tx.removeMembers([ids[1]])); const n = apart(m); same([n, m.state.annots?.map((a) => a.sheet), m.state.sheetEdits?.map((a) => a.sheet), shop(m.state).some((q) => has(q, 'GONE'))], [0, ['parts:' + s.number], ['parts:' + s.number], false], 'taken apart, they are kept and on no sheet, not thrown away nor on another plate');
}
{   // cells dealt again
  const [m, ids] = plates([180, 200, 220]), s = shop(m.state).find((q) => q.covers); m.change('n', (tx) => tx.setSheetRecord('annots', { sheet: s.id, kind: 'note', anchor: { t: 'paper', at: [60, 200] }, text: 'PAPER' })); m.change('d', (tx) => tx.removeMembers([ids[0]])); m.change('a', (tx) => tx.addMember({ type: 'plate', profile: 'PL10x150', material: 'A36', position: 'middle', start: [0, 20000, 0], end: [150, 20000, 0] })); pack(m);
  ok(!shop(m.state).some((q) => has(q, 'PAPER')) && m.state.annots.length === 1, 'packed again with other parts, a note of the paper is not left beside another one');
}

// ---- 4. the marks of sections, and what cannot be drawn ----
{
  const m = followed(sampleModel()), sheet = () => dwg(m.state).find((q) => q.id === 'assembly:B1'), s = sheet(), F = s.views.find((q) => q.id === 'front'), box = (i) => Dw.KIT.textBox(i.s, i.x, i.y, i.h, i), title = box(s.items.find((i) => i.vw === 'front' && /1:\d/.test(i.s || ''))), hits = [];
  for (const f of [0.1, 0.5, 0.9]) for (const dir of [1, -1]) {
    const x = title.x0 + (title.x1 - title.x0) * f, r = Uv.newSection(s, 'front', [[x, F.box.y1 + 3], [x, F.box.y0 - 3]], dir, { name: 'Q', on: 'views:1' }, ctxOf(m.state)); m.change('s', (tx) => tx.setSheetRecord('userViews', r)); const t = sheet(), arrows = t.items.filter((i) => i.k === 'path' && i.vw === 'front' && i.w === 0.5 && i.pts.length === 3); same(arrows.length, 2, 'a section has two arrows');
    for (const a of arrows) for (const i of t.items) if (i.k === 'text' && i.s !== 'Q') { const o = box(i); if ([[0, 1], [1, 2]].some(([p, q]) => Math.min(a.pts[p][0], a.pts[q][0]) < o.x1 && Math.max(a.pts[p][0], a.pts[q][0]) > o.x0 && Math.min(a.pts[p][1], a.pts[q][1]) < o.y1 && Math.max(a.pts[p][1], a.pts[q][1]) > o.y0)) hits.push(i.s); }
    m.undo();
  }
  same([...new Set(hits)], [], 'the arrow of a section is not drawn over words');
}
{
  const Nu = await load('notes-ui.js'), m = followed(sampleModel()), a = dwg(m.state).find((q) => q.id === 'assembly:B1'), c = ctxOf(m.state);
  m.change('v', (tx) => { for (let i = 0; i < 9; i++) tx.setSheetRecord('userViews', Uv.newDetail(a, a.views[0].id, [a.views[0].box.x0 + 10 + 8 * i, (a.views[0].box.y0 + a.views[0].box.y1) / 2], 12, { name: String(i + 1), on: 'views:1', scale: 1 }, c)); });
  const l = dwg(m.state), k = made(m.state), n = new Set(l.flatMap((s) => (s.orphans || []).filter((o) => o.list === 'userViews').map((o) => o.id))).size, twice = l.flatMap((s) => (s.orphans || []).filter((o) => o.list === 'userViews')).length;
  ok(n > 0 && twice > n, 'details without room are listed on two sheets', n + ' ' + twice); same(Nu.issueWarnings({ sheets: l, ids: l.map((s) => s.id), state: m.state, marks: k[1], built: k[0] }).views, n, 'and counted once before an issue');
}

console.log(`packed sheets, changed welds and section marks: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
