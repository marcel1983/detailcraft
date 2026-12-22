#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-group2.mjs — what a person puts on the drawings, all of it at once: notes, moves, dimensions, sections, weld symbols and rules on the same sheets,
 * on sheets with several parts and in sections asked for; what becomes of it when its piece is deleted, renumbered or replaced by another; what is said before issuing.
 *
 *   node bin/test-detailcraft-group2.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I18n = await load('i18n.js');
I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), { markParts, markFootings } = await load('marks.js'), Dw = await load('drawings.js'), Sh = await load('shop.js'), Is = await load('issues.js'), { keptFrom } = await load('kept-marks.js');
const At = await load('sheet-anchor.js'), An = await load('annotations.js'), Mv = await load('sheet-moves.js'), Ps = await load('part-sheets.js'), Uv = await load('user-views.js'), Dr = await load('dim-rules.js'), Cx = await load('sheet-context.js'), Lo = await load('sheet-lost.js'), Nu = await load('notes-ui.js'), Un = await load('sheet-undo.js');
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra !== '' ? ' — ' + extra : '')); } };
const same = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), name, (JSON.stringify(a) + ' for ' + JSON.stringify(b)).slice(0, 500));
const near = (a, b, tol = 0.05) => !!a && !!b && a.every((v, i) => Math.abs(v - b[i]) <= tol);

const made = (state) => { const b = build(state), k = markParts(b, { kept: state.keptMarks }); k.footingMark = markFootings(state.footings, { kept: state.keptMarks }); return [b, k]; };
const DATE = '2026-01-05';
const setOf = (state, o = {}, [b, k] = made(state)) => Dw.drawingSet(state, b, k, { date: DATE, ...o }).sheets;
const infoOf = (state, o = {}) => ({ state, model: state.name, date: DATE, paper: 'A3', issues: state.issues, ...o });
const shopOf = (state, o = {}, [b, k] = made(state)) => Sh.shopSet(b, k, infoOf(state, o)).sheets;
const world = (state, [built, marks] = made(state)) => ({ state, built, marks, recs: Cx.recordsOf(state, marks), kit: Dw.KIT });
const by = (l, id) => l.find((s) => s.id === id), view = (s, id) => s.views.find((v) => v.id === id), here = (s) => ({ sheet: s.id, ...(s.own ? { own: s.own } : {}) });
const noted = (s, id) => (s?.items || []).filter((it) => it.note === id);

/** Three columns and between them equal beams with end plates, made up; a fourth beam of another length. Every edit takes what is on the sheets along, as in the app. */
function frame() {
  const m = new Md.Model(Md.starterState('Example frame')), ids = { cols: [], beams: [] };

  let now = null; const real = m.change.bind(m);
  m.follow = (tx, s) => At.rehome(tx, s, { built: now[0], marks: now[1] });
  m.change = (label, fn) => { now = made(m.state); return real(label, fn); };
  m.change('frame', (tx) => {
    for (let i = 0; i < 4; i++) ids.cols.push(tx.addMember({ type: 'column', profile: 'W12x50', material: 'A992', start: [i * 6000, 0, 0], end: [i * 6000, 0, 4000] }));
    for (let i = 0; i < 3; i++) { const b = tx.addMember({ type: 'beam', profile: 'W16x26', material: 'A992', start: [i * 6000, 0, 3000], end: [(i + 1) * 6000, 0, 3000] }); ids.beams.push(b); for (const [end, c] of [['start', i], ['end', i + 1]]) tx.addConnection({ type: 'endplate', beam: b, end, column: ids.cols[c] }); }
  });
  return { m, ids };
}
const sheetWith = (l, own, kind = 'assembly') => l.find((s) => s.kind === kind && !s.template && (s.own === own || s.ids?.includes?.(own)));
const put = (m, list, x) => { let id; m.change('put', (tx) => { id = list === 'dimEdits' ? tx.setDimEdit(x) : tx.setSheetRecord(list, x); }); return id; };
/** A leader on a part in a view of a sheet, at t of its length. */
const leader = (s, vid, part, w, text = 'Grind smooth', t = 0.4) => { const v = view(s, vid), p = w.built.byId.get(part), f = p.frame, q = f.o.map((o, i) => o + f.x[i] * p.length * t + f.v[i] * (p.voff || 0)), at = At.toPaper(v, At.toView(v, q)); return { ...here(s), view: vid, kind: 'leader', anchor: At.partAnchor(part, v, at, w), off: [12, 9], text, last: at }; };

// ---- 1. all of it on one assembly drawing; the piece it is made from is deleted ----
{
  const { m, ids } = frame(), s0 = setOf(m.state), w0 = world(m.state), all = s0.filter((s) => s.kind === 'assembly'), s = all.find((q) => ids.beams.includes(q.own)), F = view(s, 'front');
  ok(s && w0.marks.assemblies.find((r) => 'assembly:' + r.mark === s.id).ids.length > 1, 'several equal beams have one sheet');
  const weld = s.marks.find((q) => q.kind === 'weld' && q.view === 'front'), label = s.marks.find((q) => q.kind === 'mark' && q.view === 'front' && !q.key.includes(s.own + '|')) || s.marks.find((q) => q.kind === 'mark');
  const dim = s.adjust.groups.find((g) => !g.hidden), info = An.weldEdit({ key: weld.key }, s, w0, Dw.weldId);
  const n = put(m, 'annots', leader(s, 'front', s.own, w0));
  put(m, 'sheetEdits', { ...here(s), kind: 'weld', key: weld.key, d: [9, 13], over: { arrow: { type: 'fillet', size: 9 }, other: null }, was: info.now });
  put(m, 'sheetEdits', { ...here(s), kind: 'mark', key: label.key, hide: true });
  put(m, 'dimEdits', { ...here(s), key: dim.key, shift: 4 });
  put(m, 'sheetOpts', { ...here(s), paper: 'A2' });
  const cut = Uv.newSection(s, 'front', [[F.box.x0 + (F.box.x1 - F.box.x0) * 0.5, F.box.y1 + 5], [F.box.x0 + (F.box.x1 - F.box.x0) * 0.5, F.box.y0 - 5]], 1, { name: 'K', depth: 200, scale: 10, on: s.id, onOwn: s.own }, w0), v = put(m, 'userViews', cut);
  const look = (state) => { const q = by(setOf(state), s.id), W = q.marks.filter((x) => x.kind === 'weld' && q.items.some((it) => it.mk === x.key && it.s === '9')); return { q, note: noted(q, n).length > 0, dim: q.adjust.groups.filter((g) => g.shift === 4).length, weld: W.length, hidden: q.adjust.moves?.hidden.length || 0, paper: q.paper, cut: !!view(q, 'uv:' + v), orphans: (q.orphans || []).length }; };
  const a = look(m.state), say = ({ q, ...x }) => x; same(say(a), { note: true, dim: 1, weld: 1, hidden: 1, paper: 'A2', cut: true, orphans: 0 }, 'a note, a dimension, a symbol changed and moved, a mark hidden, a section and its own paper on one sheet');
  const k = An.autoWeld(a.q.items, weld.key), at = a.q.marks.find((x) => x.key === weld.key).tip; ok(near(k.knee, [at[0] + 9, at[1] + 13], 0.05), 'the changed symbol is where it was moved to', JSON.stringify([k.knee, at]));
  const before = m.toJSON(), steps = m.undoStack.length; m.change('delete', (tx) => tx.removeMembers([s.own]));
  const b = look(m.state); ok(!made(m.state)[0].byId.has(s.own) && b.q.own !== s.own, 'the sheet is drawn from another of the equal beams'); same(say(b), say(a), 'and has all of it still');
  ok(JSON.parse(m.toJSON()).sheetEdits.every((e) => e.own === b.q.own) && m.state.dimEdits[0].own === b.q.own && m.state.userViews[0].onOwn === b.q.own && m.state.userViews[0].src.own === b.q.own, 'which now names that beam');
  same(m.undoStack.length, steps + 1, 'in one step'); m.undo(); const after = JSON.parse(m.toJSON()), first = JSON.parse(before); same(Object.keys(first).filter((q) => JSON.stringify(first[q]) !== JSON.stringify(after[q])), [], 'and one undo puts all back');
  m.redo(); const file = new Md.Model(); file.load(m.toJSON()); same(say(look(file.state)), say(a), 'read back from the file');
  // a second one deleted: the last beam still has it
  m.change('delete', (tx) => tx.removeMembers([b.q.own])); same(say(look(m.state)), say(a), 'the same when the next one goes');
}

// ---- 2. a mark given to another piece ----
{
  const { m, ids } = frame(), s = sheetWith(setOf(m.state), made(m.state)[1].assemblies.find((r) => r.ids.includes(ids.beams[0])).ids[0]), w = world(m.state), n = put(m, 'annots', leader(s, 'front', s.own, w));
  put(m, 'dimEdits', { ...here(s), key: s.adjust.groups[0].key, shift: 5 }); const label = s.marks.find((q) => q.kind === 'weld'); put(m, 'sheetEdits', { ...here(s), kind: 'weld', key: label.key, d: [8, 12] });
  const F = view(s, 'front'), x = (F.box.x0 + F.box.x1) / 2; const v = put(m, 'userViews', Uv.newSection(s, 'front', [[x, F.box.y1 + 4], [x, F.box.y0 - 4]], 1, { name: 'A', scale: 10, on: s.id, onOwn: s.own }, w));
  m.change('other', (tx) => { tx.removeMembers(ids.beams); const b = tx.addMember({ type: 'beam', profile: 'W10x22', material: 'A992', start: [0, 0, 3000], end: [6000, 0, 3000] }); tx.addConnection({ type: 'sheartab', beam: b, end: 'start', column: ids.cols[0] }); });
  const l = setOf(m.state), t = by(l, s.id), mk = made(m.state); ok(!!t && mk[0].byId.get(t.own).profileName === 'W10X22' || /W10/i.test(mk[0].byId.get(t.own).profileName), 'the mark is another beam\'s now');
  ok(!noted(t, n).length && !t.orphans && !t.adjust.lost.length && !t.adjust.moves && !view(t, 'uv:' + v), 'whose sheet has nothing of the old one\'s');
  same(t.hash, by(setOf({ ...m.state, annots: undefined, dimEdits: undefined, sheetEdits: undefined, userViews: undefined }), s.id).hash, 'it is as if nothing had been put on it');
  const out = Lo.strays({ state: m.state, marks: mk[1], built: mk[0], ids: new Set(l.map((q) => q.id)), shop: false }); same(Object.values(out).map((q) => q.length), [1, 1, 1, 1], 'all of it is listed as without a sheet');
  const W = Nu.issueWarnings({ sheets: l, ids: l.map((q) => q.id), state: m.state, marks: mk[1], built: mk[0] }); same([W.away, W.on.size], [4, 0], 'and counted before issuing'); same(Lo.nameOf('assembly:B1~m3'), 'B1', 'by the name the sheet had');
}

// ---- 3. a note holds on to the same kind of piece, not to whatever has its mark or its place ----
{
  const { m, ids } = frame(), l = setOf(m.state), w = world(m.state), plan = l.find((s) => s.kind === 'elevation' && s.views[0].ids?.has(ids.beams[1])) || l.find((s) => s.views.some((v) => v.ids?.has(ids.beams[1]) && v.space === 'world')), vw = plan.views.find((v) => v.space === 'world'), n = put(m, 'annots', leader(plan, vw.id, ids.beams[1], w));
  same(m.state.annots[0].anchor.piece, w.marks.piece(ids.beams[1]), 'an anchor says the profile and length of its piece');
  const again = (profile) => { m.change('swap', (tx) => { const q = m.member(ids.beams[1]); tx.removeMembers([q.id]); ids.beams[1] = tx.addMember({ type: 'beam', profile, material: 'A992', start: q.start, end: q.end }); for (const [end, c] of [['start', 1], ['end', 2]]) tx.addConnection({ type: 'endplate', beam: ids.beams[1], end, column: ids.cols[c] }); }); return by(setOf(m.state), plan.id); };
  let s = again('W16x26'); ok(noted(s, n).length > 0, 'an equal piece drawn in its place takes the note, whatever its mark is'); m.undo(); ids.beams[1] = w.built.byId.has(ids.beams[1]) ? ids.beams[1] : m.state.annots[0].anchor.part;
  s = again('W14x22'); ok(!noted(s, n).length && s.orphans?.some((o) => o.id === n), 'another profile there does not'); const W = Nu.issueWarnings({ sheets: [s], ids: [s.id], state: m.state, marks: made(m.state)[1] }); same(W.lost, 1, 'and it is counted');
}

// ---- 4. sheets with several parts ----
const zoo = () => {
  const m = new Md.Model(Md.starterState('Example plates')), ids = {};
  let now = null; const real = m.change.bind(m); m.follow = (tx, s) => At.rehome(tx, s, { built: now[0], marks: now[1] }); m.change = (label, fn) => { now = made(m.state); return real(label, fn); };
  m.change('zoo', (tx) => {
    let y = 0; const P = (L, w, t) => { y += 900; return tx.addMember({ type: 'plate', profile: 'PL' + t + 'x' + w, material: 'A36', position: 'middle', start: [0, y, 0], end: [L, y, 0] }); }, holes = (id, l) => { for (const [x, q, d] of l) tx.addHole(id, { face: 'plate', x, y: q, d }); return id; };
    ids.a = [0, 1, 2].map(() => holes(P(300, 200, 10), [[50, -60, 22], [50, 60, 22], [250, -60, 22], [250, 60, 22]])); ids.b = holes(P(260, 140, 12), [[40, 0, 18], [200, 30, 18]]); ids.c = P(180, 120, 8);
    y += 900; ids.angle = tx.addMember({ type: 'beam', profile: 'L100x100x10', material: 'A36', position: 'middle', start: [0, y, 0], end: [300, y, 0] }); tx.addHole(ids.angle, { face: 'web', x: 50, y: 20, d: 18 });
    ids.c1 = tx.addMember({ type: 'column', profile: 'W12x50', material: 'A992', start: [9000, 0, 0], end: [9000, 0, 4000] }); ids.b1 = tx.addMember({ type: 'beam', profile: 'W16x26', material: 'A992', start: [9000, 0, 3000], end: [15000, 0, 3000] }); tx.addConnection({ type: 'sheartab', beam: ids.b1, end: 'start', column: ids.c1 });
  });
  const mk = made(m.state), p = Ps.suggest(...mk, infoOf(m.state), {}), st = m.state; m.change('pack', (tx) => Ps.write(tx, p, { state: st, marks: mk[1] }));
  return { m, ids };
};
const packedOf = (l) => l.filter((s) => s.covers);
{
  const { m, ids } = zoo(), S = () => packedOf(shopOf(m.state))[0], s = S(), w = world(m.state), cell = s.cells.find((c) => c && ids.a.includes(c.id)), X = cell.name, vid = 'part:' + X;
  ok(s.covers.length >= 3 && view(s, vid), 'small parts share a sheet, each with its views'); ok(!Mv.canHide(vid) && Mv.canHide('leg:' + X), 'a part\'s own view stays on it');
  same(Mv.viewLabel(vid, s), 'Views of ' + cell.mark, 'a view is called by its part\'s mark');
  const n = put(m, 'annots', leader(s, vid, cell.id, w, 'Paint this side')), dim = s.adjust.groups.find((g) => g.vw === vid); put(m, 'dimEdits', { sheet: s.id, key: dim.key, shift: 3 });
  put(m, 'sheetEdits', { sheet: s.id, kind: 'view', key: vid, d: [400, 0] }); let t = S(), b = cell.box, v = view(t, vid); ok(t.adjust.moves.views[vid]?.d[0] > 0 && v.box.x1 <= b.x1 && noted(t, n).length > 0, 'a view is moved in its cell and not out of it, with its note', JSON.stringify([v.box, b, t.adjust.moves]));
  m.change('v', (tx) => tx.dropSheetRecords('sheetEdits', m.state.sheetEdits.map((e) => e.id)));
  // a section cut in a cell, and a detail on a sheet of its own
  const c0 = view(s, vid), x = c0.box.x0 + (c0.box.x1 - c0.box.x0) * 0.5, sec = Uv.newSection(s, vid, [[x, c0.box.y1 + 3], [x, c0.box.y0 - 3]], 1, { name: 'A', scale: 5, on: 'views:1' }, w), id = put(m, 'userViews', sec), set = setOf(m.state), page = by(set, 'views:1');
  ok(page && view(page, 'uv:' + id) && !page.orphans, 'a section can be cut in one of its cells', JSON.stringify(page?.orphans)); t = S(); ok(t.items.some((it) => it.k === 'text' && it.s === 'A' && it.vw === vid) && !t.orphans, 'with its letter there');
  // the piece named is deleted: an equal one is drawn
  const at = { hash: t.hash, piece: t.cells.find((c) => c?.name === X).id }; m.change('del', (tx) => tx.removeMembers([X])); t = S(); const now = t.cells.find((c) => c?.name === X);
  ok(now && now.id !== at.piece && now.mark, 'an equal plate is drawn in the cell when its own is deleted'); ok(noted(t, n).length > 0 && t.adjust.groups.some((g) => g.shift === 3) && !t.orphans && view(by(setOf(m.state), 'views:1'), 'uv:' + id), 'with the note, the dimension and the section', JSON.stringify(t.orphans));
  // the sheet taken apart
  const st = m.state, mk = made(st)[1]; m.change('apart', (tx) => Ps.takeApart(tx, st.partSheets[0].id, { state: st, marks: mk })); const own = shopOf(m.state).find((q) => q.id === 'shop:' + now.mark), u = m.state.userViews[0];
  ok(noted(own, n).length > 0 && u.src.sheet === own.id && u.src.view === 'part' && view(by(setOf(m.state), 'views:1'), 'uv:' + id) && own.items.some((it) => it.s === 'A' && it.vw === 'part'), 'taken apart, the note and the section go to the part\'s own drawing', JSON.stringify(u.src));
}
{   // put on the packed sheet itself; its free room is outside the cells
  const { m, ids } = zoo(), s = packedOf(shopOf(m.state))[0], cell = s.cells.find(Boolean), vid = 'part:' + cell.name, w = world(m.state), c0 = view(s, vid), d = Uv.newDetail(s, vid, [(c0.box.x0 + c0.box.x1) / 2, (c0.box.y0 + c0.box.y1) / 2], 6, { name: '1', scale: 2, on: s.id }, w), id = put(m, 'userViews', d), t = by(shopOf(m.state), s.id), v = view(t, 'uv:' + id);
  ok(v ? t.cells.every((c) => !c || v.box.x1 <= c.box.x0 || v.box.x0 >= c.box.x1 || v.box.y1 <= c.box.y0 || v.box.y0 >= c.box.y1) : t.orphans?.some((o) => o.why === 'room'), 'a detail on the sheet takes a free cell, or says there is no room; it is never on another part', JSON.stringify(t.orphans || v.box));
  m.change('gone', (tx) => tx.dropSheetRecords('partSheets', m.state.partSheets.map((q) => q.id))); ok(Uv.homeless(m.state.userViews[0], world(m.state)), 'a view on a sheet of parts that is gone has none');
}

// ---- 5. dimension rules, issued sheets of parts and of sections ----
{
  const { m, ids } = zoo(), sheet0 = packedOf(shopOf(m.state))[0], w = world(m.state), cell = sheet0.cells.find((c) => c && ids.a.includes(c.id)), vid = 'part:' + cell.name, c0 = view(sheet0, vid), x = (c0.box.x0 + c0.box.x1) / 2;
  const asm = setOf(m.state).find((s) => s.own === ids.b1), F = view(asm, 'front'), fx = F.box.x0 + (F.box.x1 - F.box.x0) * 0.02; put(m, 'userViews', Uv.newSection(sheet0, vid, [[x, c0.box.y1 + 3], [x, c0.box.y0 - 3]], 1, { name: 'A', scale: 5, depth: 50, on: 'views:1' }, w)); put(m, 'userViews', Uv.newDetail(asm, 'front', [fx, (F.box.y0 + F.box.y1) / 2], 8, { name: '1', scale: 5, on: 'views:1' }, w));
  const issue = (l, ids_) => { const mk = made(m.state), list = Is.planIssue(l, m.state.issues, ids_, { date: DATE }); m.change('i', (tx) => { tx.addIssues(list); tx.keepMarks(keptFrom(mk[1], m.state.footings, l.filter((s) => ids_.includes(s.id)))); }); };
  issue(shopOf(m.state), [sheet0.id]); issue(setOf(m.state), ['views:1', asm.id]);
  const settings = { dims: {}, paper: 'A3', layout: 'auto' }, draw = (kind, state, marks, set) => { const b = build(state), o = { dims: { ...set.dims, ...state.sheetSetup?.dims } }; return kind === 'shop' ? Sh.shopSet(b, marks, infoOf(state, o)).sheets : Dw.drawingSet(state, b, marks, { date: DATE, ...o }).sheets; };
  const eff = (change) => { const [built, marks] = made(m.state); return Dr.effectsOf({ state: m.state, settings, change, built, marks, draw }); }, what = Dr.whatOf(sheet0.id, { state: m.state, built: w.built, marks: w.marks });
  ok(what.parts.length === sheet0.covers.length && Dr.whatOf('parts:none', { state: m.state, ...w }) === null, 'a sheet with several parts is known by them'); same(Dr.typesOf(what), [], 'plates and angles have no kind in common'); same(Dr.typesOf({ ...what, parts: what.parts.filter((p) => p.type === 'plate') }), ['plate'], 'plates alone have');
  let e = eff({ setup: { dimRules: { plate: { h: 3.5 } } } }); same(e.issued.map((q) => q.id), [sheet0.id], 'a rule for plates changes the issued sheet they are on'); same([e.stay, e.pins[0]?.dims?.h], [0, 2.2], 'which its own setting would keep as it is'); { const two = { ...m.state, sheetSetup: { ...m.state.sheetSetup, dimRules: { plate: { h: 3.5 } } } }, mk = made(two), l = shopOf(two), q = by(l, sheet0.id), st = { ...two, issues: [{ ...m.state.issues[0], hash: q.hash }] }; same(Dr.effectsOf({ state: st, settings, change: { setup: { dimRules: { plate: { h: 4 } } } }, built: mk[0], marks: mk[1], draw }).stay, 1, 'but not where the plates and the angle on it are drawn each its own way'); }
  const inch = { h: 3.5, units: 'ftin' }; e = eff({ setup: { dims: inch } }); ok(e.issued.some((q) => q.id === sheet0.id) && e.issued.some((q) => q.id === 'views:1') && e.issued.some((q) => q.id === asm.id), 'the project\'s units change the issued sheets of parts, of sections and of the beam', JSON.stringify(e.issued.map((q) => q.id)));
  const hash = (state) => [by(shopOf(state, { dims: state.sheetSetup?.dims }), sheet0.id).hash, ...['views:1', asm.id].map((q) => by(setOf(state, { dims: state.sheetSetup?.dims }), q).hash)], was = hash(m.state); ok(was.every((h, i) => h === [m.state.issues.find((q) => q.sheet === sheet0.id), ...['views:1', asm.id].map((id) => m.state.issues.find((q) => q.sheet === id))][i].hash), 'they are as they were issued');
  m.change('rule', (tx) => Dr.makeChange(tx, { setup: { dims: inch }, sheets: e.pins })); same(hash(m.state), was, '“Only sheets not issued” leaves each of them as it was issued'); same(eff({ setup: { dims: inch } }).issued, [], 'and nothing is asked twice');
}

// ---- 6. inside a section asked for ----
{
  const { m, ids } = frame(), l = setOf(m.state), s = l.find((q) => ids.beams.includes(q.own)), w = world(m.state), F = view(s, 'front'), x = F.box.x0 + (F.box.x1 - F.box.x0) * 0.01;
  const v = 'uv:' + put(m, 'userViews', Uv.newSection(s, 'front', [[x, F.box.y1 + 4], [x, F.box.y0 - 4]], 1, { name: 'M', scale: 5, on: s.id, onOwn: s.own, depth: 400 }, w)); const S = () => by(setOf(m.state), s.id); let t = S(); const V = view(t, v);
  ok(!!V && !Mv.canHide(v) && Mv.viewLabel(v, t, m.state) === 'Section M', 'a section asked for is on the sheet, by its name; it is deleted, not hidden');
  const snaps = t.adjust.snaps.filter((q) => q.view === v), n = put(m, 'annots', { ...here(t), view: v, kind: 'leader', anchor: At.viewAnchor(V, [(V.box.x0 + V.box.x1) / 2, (V.box.y0 + V.box.y1) / 2]), off: [10, 8], text: 'Here' }), mk = t.marks.find((q) => q.view === v);
  ok(mk, 'its marks can be moved'); if (mk) put(m, 'sheetEdits', { ...here(t), kind: mk.kind, key: mk.key, d: [14, 12] }); t = S(); ok(noted(t, n).length > 0 && (!mk || t.adjust.moves.marks[mk.key]), 'a note and a moved mark in it');
  const p0 = noted(t, n)[0].pts[0], b0 = view(t, v), r = m.state.userViews[0]; m.change('drag', (tx) => tx.setSheetRecord('userViews', { ...r, at: [b0.box.x0 + b0.mid[0] + 12, b0.box.y0 + b0.mid[1] - 6] })); t = S(); const p1 = noted(t, n)[0].pts[0], b1 = view(t, v); ok(near([p1[0] - p0[0], p1[1] - p0[1]], [b1.box.x0 - b0.box.x0, b1.box.y0 - b0.box.y0], 0.1), 'they go with it when it is dragged'); if (mk) ok(t.adjust.moves.marks[mk.key] && !t.orphans, 'the mark too');
  // letters
  const letters = (q) => q.views.map((x) => x.id).filter((k) => k.startsWith('sec:')); if (letters(t).length) { const A = letters(t)[0].slice(4); m.change('name', (tx) => tx.setSheetRecord('userViews', { ...m.state.userViews[0], name: A })); ok(!letters(S()).includes('sec:' + A), 'the sheet\'s own sections skip a letter a person used'); }
}

// ---- 7. every kind that has lost its hold is counted ----
{
  const { m, ids } = frame(), s = setOf(m.state).find((q) => ids.beams.includes(q.own)), w = world(m.state), wd = s.marks.find((q) => q.kind === 'weld' && q.view === 'front');
  put(m, 'annots', { ...leader(s, 'front', s.own, w), view: 'nowhere' }); put(m, 'dimEdits', { ...here(s), key: 'front|h|gone', shift: 4 }); put(m, 'sheetEdits', { ...here(s), kind: 'view', key: 'nowhere', d: [5, 5] }); put(m, 'sheetEdits', { ...here(s), kind: 'weld', key: wd.key, over: { arrow: { type: 'fillet', size: 5 }, other: null }, was: 'other' });
  const F = view(s, 'front'), x = (F.box.x0 + F.box.x1) / 2; put(m, 'userViews', { ...Uv.newSection(s, 'front', [[x, F.box.y1 + 4], [x, F.box.y0 - 4]], 1, { name: 'Z', scale: 10, on: s.id, onOwn: s.own }, w), src: { ...here(s), view: 'uv:v99' } });
  const l = setOf(m.state), [built, marks] = made(m.state), W = Nu.issueWarnings({ sheets: l, ids: l.map((q) => q.id), state: m.state, marks, built }); same([W.lost, W.dims, W.moves, W.stale, W.views, W.away], [1, 1, 1, 1, 1, 0], 'a note, a dimension, a moved view, a changed symbol and a section'); ok(W.on.size === 1, 'on one sheet');
  same(Nu.issueWarnings({ sheets: l, ids: [], state: m.state, marks, built }).on.size, 0, 'a sheet that is not issued is not counted');
}

// ---- 8. weld symbols on members, moved, changed and with a note ----
{
  const { m, ids } = zoo(); m.change('mw', (tx) => tx.setSheetSetup({ memberWelds: true })); const S = () => shopOf(m.state).find((s) => s.ids?.includes(ids.c1) && !s.template), s = S(), wd = s.marks.find((q) => q.kind === 'weld'); ok(wd, 'the column has the symbol of the tab welded on it');
  if (wd) { const info = An.weldEdit({ key: wd.key }, s, world(m.state), Dw.weldId); put(m, 'sheetEdits', { ...here(s), kind: 'weld', key: wd.key, d: [10, 15], over: { arrow: { type: 'fillet', size: 11 }, other: null }, was: info.now }); const n = put(m, 'annots', { ...here(s), view: 'part', kind: 'leader', anchor: At.viewAnchor(view(s, 'part'), wd.tip), off: [-12, 14], text: 'Seal' }), t = S(), k = An.autoWeld(t.items, wd.key);
    ok(near(k.knee, [wd.tip[0] + 10, wd.tip[1] + 15], 0.05) && t.items.some((it) => it.mk === wd.key && it.s === '11') && noted(t, n).length > 0 && !t.orphans, 'moved, changed and beside a note', JSON.stringify([k.knee, wd.tip, t.orphans])); }
}

// ---- 9. undo in the windows ----
{
  const { m } = frame(), steps = Un.sheetSteps(() => m), edit = steps.counted((label, fn) => { m.change(label, fn); return true; }), n0 = m.toJSON(); steps.clear();
  edit('note', (tx) => tx.setSheetRecord('annots', { sheet: 'assembly:B1', kind: 'note', anchor: { t: 'paper', at: [50, 50] }, text: 'x' })); edit('move', (tx) => tx.setSheetRecord('sheetEdits', { sheet: 'assembly:B1', kind: 'view', key: 'top', d: [1, 1] })); edit('setup', (tx) => tx.setSheetSetup({ paper: 'A2' }));
  same([steps.undo(), steps.undo(), steps.undo(), steps.undo()], ['setup', 'move', 'note', null], 'one undo for every tool, and none past the opening of the window'); same(JSON.parse(m.toJSON()), JSON.parse(n0), 'the model as it was'); same(steps.redo(), 'note', 'and redo');
}

// ---- 10. the bar under the sheet ----
{
  const ui = fs.readFileSync(path.join(APP, 'ui.inc'), 'utf8'), all = (re) => [...ui.matchAll(re)].map((q) => q[1]), tabs = all(/data-dimbar-tab="(\w+)"/g), groups = all(/data-dimbar-group="(\w+)"/g);
  same(tabs, [...tabs.slice(0, 5), ...tabs.slice(0, 5)], 'the same groups under both windows'); same(new Set(tabs).size, 5, 'five of them'); same(groups, tabs, 'each with its buttons');
  same(all(/(data-dimbar-review)/g).length, 2, 'and what is unattached beside them');
  for (const l of ['en', 'es-MX', 'es-ES']) {
    const L = JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8')), names = [...new Set(tabs)].map((k) => L['sheet.tab.' + k]), acts = ['dwg.adj.hide', 'dwg.adj.reset', 'move.hide', 'move.hide.weld', 'move.hide.view', 'move.back', 'move.all', 'note.weld.hide', 'lost.open'].map((k) => L[k]);
    ok([...names, ...acts].every(Boolean) && new Set([...names, ...acts]).size === 14, 'no two buttons by one name, ' + l, JSON.stringify([...names, ...acts]));
  }
}

console.log(`group 2: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
