#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-group2-equal.mjs — what is on the drawing of several equal pieces when one of them changes, goes to another phase or lies the other
 * way round; packed sheets taken apart; the scale of a detail, a view with no room, what the notes and the weld lines of a sheet say then; the room
 * a new detail is offered, and larger figures in the cell of an angle.
 *
 *   node bin/test-detailcraft-group2-equal.mjs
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
const beam = (tx, y, holes = [], p = 'W16x26', L = 6000) => { const id = tx.addMember({ type: 'beam', profile: p, material: 'A992', start: [0, y, 3000], end: [L, y, 3000] }); for (const x of holes) tx.addHole(id, { face: 'web', x, y: 0, d: 22 }); return id; };
const has = (s, w) => !!s?.items.some((i) => i.k === 'text' && i.s === w), texts = (s, vw) => s.items.filter((it) => it.k === 'text' && it.vw === vw).map((it) => it.s);
const note = (m, s, text, more = {}) => m.change('note', (tx) => { const v = s.views[0]; tx.setSheetRecord('annots', { sheet: s.id, own: s.own, view: v.id, kind: 'note', anchor: At.viewAnchor(v, [v.box.x0, v.box.y1]), text, ...more }); });
const P = (v, fx, fy) => [v.box.x0 + (v.box.x1 - v.box.x0) * fx, v.box.y0 + (v.box.y1 - v.box.y0) * fy];

/** n equal beams with two holes near one end; flip: all but the first are drawn from the other end, so their first hole is far from their start. */
const beams = (n, flip = false) => { const m = fresh(), ids = []; m.change('x', (tx) => { for (let i = 0; i < n; i++) { const L = 6000, f = flip && i, id = tx.addMember({ type: 'beam', profile: 'W16x26', material: 'A992', start: [f ? L : 0, i * 3000, 3000], end: [f ? 0 : L, i * 3000, 3000] }); for (const x of [600, 900]) tx.addHole(id, { face: 'web', x: f ? L - x : x, y: 50, d: 22 }); ids.push(id); } }); return [m, ids]; };
/** n plates of each length with one hole, on packed sheets. */
const plates = (list, o = {}) => { const m = fresh(), ids = []; m.change('x', (tx) => { for (const [n, L] of list) for (let i = 0; i < n; i++) { const k = ids.length, f = o.flip && i, id = tx.addMember({ type: 'plate', profile: 'PL10x150', material: 'A36', position: 'middle', start: [f ? L : 0, k * 900, 0], end: [f ? 0 : L, k * 900, 0] }); tx.addHole(id, { face: 'plate', x: f ? L - 50 : 50, y: 0, d: 18 }); ids.push(id); } }); pack(m); return [m, ids]; };
const pack = (m, o = {}) => { const st = m.state, k = made(st); m.change('pack', (tx) => Ps.write(tx, Ps.suggest(...k, { state: st, model: 'E', date: 'd', paper: 'A3', issues: st.issues || [], weld: () => 'w' }, o), { state: st, marks: k[1], built: k[0] })); };
const apart = (m, id = m.state.partSheets[0].id) => { const st = m.state, k = made(st); let n; m.change('apart', (tx) => { n = Ps.takeApart(tx, id, { state: st, marks: k[1], built: k[0] }); }); return n; };
const issue = (m, all, ids = all.map((q) => q.id)) => m.change('issue', (tx) => { tx.addIssues(Is.planIssue(all, m.state.issues || [], ids, { date: '2026-01-05' })); tx.keepMarks(Km.keptFrom(made(m.state)[1], m.state.keptMarks || [], all.filter((q) => ids.includes(q.id)))); });
const at = (s, w) => { const it = s.items.find((i) => i.k === 'text' && i.s === w), v = s.views.find((q) => q.id === it?.vw) || s.views[0]; return it && At.toModel(v, [it.x, it.y]).map(Math.round); };
const cellOf = (s, name) => s.cells.find((c) => c && c.name === name);

// ---- 1. one of several equal pieces goes to another phase ----
{
  const [m, ids] = beams(3); m.change('ph', (tx) => tx.ensurePhase?.(2)); const s = dwg(m.state).find((q) => q.kind === 'assembly'); note(m, s, 'HERE'); m.change('p', (tx) => tx.setSheetRecord('sheetOpts', { sheet: s.id, own: s.own, paper: 'A2' }));
  m.change('phase', (tx) => tx.updateMember(s.own, { phase: 2 })); const set = dwg(m.state).filter((q) => q.kind === 'assembly'), old = set.find((q) => q.own !== s.own), now = set.find((q) => q.own === s.own);
  ok(set.length === 2 && has(old, 'HERE') && old.paper === 'A2', 'the note and the paper stay with the beams that did not change phase', set.map((q) => q.id + ' ' + q.paper).join()); ok(!has(now, 'HERE') && now.paper !== 'A2', 'and do not go to the other phase');
  m.undo(); ok(has(dwg(m.state).find((q) => q.kind === 'assembly'), 'HERE'), 'undo');
  const json = JSON.stringify(m.state.annots); m.change('all', (tx) => { for (const id of ids) tx.updateMember(id, { phase: 2 }); }); same(JSON.stringify(m.state.annots), json, 'when all of them go nothing is written');
}

// ---- 2. the sheet is made from an equal piece that lies the other way round ----
for (const how of ['change', 'delete']) {
  const [m] = beams(3, true), s = dwg(m.state).find((q) => q.kind === 'assembly'), F = s.views[0], c = ctxOf(m.state), rows = s.adjust.groups.filter((g) => g.dir === 'h' && /\|r/.test(g.key)), snap = [600, 900].map((x) => s.adjust.snaps.find((q) => q.view === 'front' && Math.abs(q.m[0] - x) < 1).m), sig = snap.map((q) => q.join()).join('|');
  m.change('n', (tx) => { tx.setSheetRecord('annots', { sheet: s.id, own: s.own, view: F.id, kind: 'leader', anchor: At.viewAnchor(F, At.toPaper(F, [900, -60])), off: [0, 10], text: 'FREE' });
    const q = Pk.pickPoint(s, At.toPaper(F, [900, 50]), c); tx.setSheetRecord('annots', { sheet: s.id, own: s.own, view: q.view, kind: 'leader', anchor: q.anchor, off: [0, 14], text: 'HOLE' });
    for (const g of rows) tx.setDimEdit({ sheet: s.id, own: s.own, key: g.key, shift: 3 }); tx.setDimEdit({ sheet: s.id, own: s.own, key: '+front|h|' + sig, add: { view: 'front', dir: 'h', a: snap[0], b: snap[1], off: 12 } }); });
  const before = dwg(m.state).find((q) => q.id === s.id); ok(rows.length > 0 && before.adjust.groups.filter((g) => g.shift === 3).length === rows.length && !before.adjust.lost.length, 'rows of dimensions are moved', JSON.stringify(before.adjust.lost));
  m.change('e', (tx) => (how === 'change' ? tx.updateMember(s.own, { profile: 'W16x31' }) : tx.removeMembers([s.own]))); const t = dwg(m.state).find((q) => q.id === s.id), tip = (id) => { const a = m.state.annots.find((x) => x.text === id), r = At.resolveAnchor(a.anchor, a.view, t.views, ctxOf(m.state)); return r.ok && At.toModel(t.views[0], r.at).map(Math.round); };
  ok(t.own !== s.own, 'the sheet is made from another beam'); same([tip('FREE'), tip('HOLE')], [[5100, -60], [5100, 50]], how + ': a note that is on no part goes to the same place as one on a hole');
  same([t.adjust.groups.filter((g) => g.shift === 3).length, t.adjust.lost], [rows.length, []], how + ': the moved rows are found in the drawing that runs the other way'); const add = t.adjust.groups.find((g) => g.add);
  ok(add && t.items.some((i) => i.k === 'text' && i.s === '300'), how + ': and the dimension that was added', JSON.stringify(m.state.dimEdits.filter((e) => e.add))); same(add?.add?.a?.[0] ?? m.state.dimEdits.find((e) => e.add).add.a[0], 5100, how + ': measures between the same two places');
  if (how === 'change') { m.change('back', (tx) => tx.updateMember(s.own, { profile: 'W16x26' })); const u = dwg(m.state).find((q) => q.kind === 'assembly'); same([u.own, u.adjust.lost, u.adjust.groups.filter((g) => g.shift === 3).length], [s.own, [], rows.length], 'changed back, it is made from the first beam again'); const a = m.state.annots.find((x) => x.text === 'FREE'); same(Math.round(a.anchor.m[0]), 900, 'and the note is back too'); }
}
{   // the ends: seen from opposite sides, and changed over
  const w = (m) => { const [built, marks] = made(m.state); return { built, marks }; }, [m, ids] = beams(2, true), v = At.mover('assembly', ids[0], ids[1], w(m));
  ok(v?.turn[0], 'one lies end for end on the other'); same(v.view('end:start'), 'end:end', 'what was at its start is at its end'); const p = v.anchor({ t: 'view', view: 'end:start', m: [40, 60] }); same([p.view, Math.abs(p.m[0]), Math.abs(p.m[1])], ['end:end', 40, 60], 'a note there too');
  const back = At.mover('assembly', ids[1], ids[0], w(m)); same(back.anchor(p), { t: 'view', view: 'end:start', m: [40, 60] }, 'and back'); same(back.dim(v.dim({ key: 'front|h|r0,600,900,6000', shift: 2 })), { key: 'front|h|r0,600,900,6000', shift: 2 }, 'a row of dimensions likewise'); same(v.view('sec:A') === 'sec:A', false, 'a lettered section has another letter there: what is on it is listed as lost');
}

// ---- 3. a cell of a packed sheet is named by the piece that stays as it was ----
for (const flip of [false, true]) for (const issued of [false, true]) {
  const [m] = plates([[3, 300], [1, 260], [1, 220]], { flip }), rec = () => m.state.partSheets[0], one = rec().parts.find((id) => made(m.state)[1].parts.find((r) => r.ids.includes(id)).ids.length === 3), sheet = () => shop(m.state).find((q) => q.covers), s = sheet(), vid = 'part:' + one, v = s.views.find((q) => q.id === vid), c = ctxOf(m.state);
  const q = Pk.pickPoint(s, At.toPaper(v, [50, 0]), c), g = s.adjust.groups.find((x) => x.key.startsWith(vid + '|h|r')), label = (flip ? 'turned ' : '') + (issued ? 'issued ' : '');
  m.change('n', (tx) => { tx.setSheetRecord('annots', { sheet: s.id, view: q.view, kind: 'leader', anchor: q.anchor, off: [6, 10], text: 'Ream' }); tx.setSheetRecord('annots', { sheet: s.id, view: vid, kind: 'leader', anchor: At.viewAnchor(v, At.toPaper(v, [60, 20])), off: [6, 10], text: 'Free' }); if (g) tx.setDimEdit({ sheet: s.id, key: g.key, shift: 3 }); });
  if (issued) issue(m, [sheet()]);
  m.change('e', (tx) => tx.addHole(one, { face: 'plate', x: 200, y: 0, d: 18 })); const t = sheet(), to = rec().parts[s.cells.findIndex((x) => x?.name === one)], own = shop(m.state).find((x) => x.partId === one);
  ok(to !== one && t.cells.some((x) => x?.id === to) && t.cells.every((x) => x?.id !== one), label + 'the cell draws one of the plates that did not change', JSON.stringify(rec().parts)); ok(own && !has(own, 'Ream'), label + 'the changed one gets a sheet of its own, without the note');
  ok(has(t, 'Ream') && has(t, 'Free') && !t.orphans && !t.adjust.lost.length && (!g || t.adjust.groups.some((x) => x.shift === 3)), label + 'the notes and the moved dimension stay in the cell', JSON.stringify([t.orphans, t.adjust.lost]));
  const f = m.state.annots.find((x) => x.text === 'Free').anchor; same([f.view, f.m[0]], ['part:' + to, flip ? 240 : 60], label + 'at the same place');
}

// ---- 4. a part issued on its own sheet again is not taken into a packed one ----
{
  const [m] = plates([[1, 300], [1, 260], [1, 220]]), rec = () => m.state.partSheets[0], id = rec().parts[0], mark = made(m.state)[1].partMark.get(id), own = 'shop:' + mark; const packed = rec().id;
  m.change('off', (tx) => tx.dropSheetRecords('partSheets', [packed])); issue(m, shop(m.state).filter((q) => q.id === own)); pack(m, { moved: true });
  ok(rec().parts.includes(id) && rec().movedRev?.[id] === 'A', 'a part issued on its own sheet is put on a packed one by hand', JSON.stringify(rec())); ok(!shop(m.state).some((q) => q.id === own), 'and is drawn there');
  const s = m.state; m.change('issued again', (tx) => tx.addIssues([{ ...s.issues[0], rev: 'B' }])); const all = shop(m.state); ok(all.some((q) => q.id === own) && all.find((q) => q.covers).covers.every((x) => x !== mark), 'issued on its own sheet since, it stays on that one'); same(((q) => { q.load(m.toJSON()); return q.state.partSheets; })(new Md.Model()), m.state.partSheets, 'the file keeps it');
}

// ---- 5. a packed sheet taken apart ----
{
  const m = followed(sampleModel()); pack(m); const sheet = () => shop(m.state).find((q) => q.covers), s = sheet(), wk = s.marks.filter((q) => q.kind === 'weld'), key = wk[0].key, cell = key.split('|')[1], v = s.views.find((q) => q.id === cell), welds = made(m.state)[0].welds.filter((w) => Dw.weldId(w) === wk[0].id), box = s.cells.find((c) => c && cell.endsWith(c.name)).box;
  const rows = s.adjust.groups.filter((g) => g.key.startsWith(cell + '|')); m.change('w', (tx) => { tx.setSheetRecord('sheetEdits', { sheet: s.id, kind: 'weld', key, over: { arrow: { type: 'fillet', size: 11 }, other: null }, was: Ws.formOf(welds) }); tx.setSheetRecord('sheetEdits', { sheet: s.id, kind: 'weld', key: wk[1].key, hide: true }); tx.setSheetRecord('sheetEdits', { sheet: s.id, kind: 'view', key: cell, d: [3, 0] }); tx.setDimEdit({ sheet: s.id, key: rows[0].key, hide: true }); tx.setDimEdit({ sheet: s.id, key: rows[1].key, shift: 2 });
    tx.setSheetRecord('annots', { sheet: s.id, view: cell, kind: 'note', anchor: At.viewAnchor(v, [box.x0 + 10, box.y0 + 10]), off: [-300, 20], text: 'FAR' }); });
  const t = sheet(), weldLine = (q) => q.items.filter((i) => i.k === 'text' && /^Weld:/.test(i.s)).map((i) => i.s); ok(has(t, '11'), 'a weld is another size on the packed sheet only'); ok(weldLine(t).includes('Weld: as its symbol on this sheet says'), 'and the line about it sends to its symbol, not to the model\'s weld', weldLine(t).join(' | ')); ok(weldLine(t).some((x) => x === 'Weld: w'), 'the others say theirs');
  const n = apart(m), set = shop(m.state), mark = s.cells.find((c) => c && cell.endsWith(c.name)).mark, own = set.find((q) => q.id === 'shop:' + mark); same(n, 2, 'taken apart, the moved view and the moved row are let go, and counted'); ok(has(own, '11') && !own.orphans, 'the weld changed there is on the part\'s own drawing', JSON.stringify(own.orphans)); same(weldLine(own), ['Weld: as its symbol on this sheet says'], 'whose line says so too');
  ok(m.state.sheetEdits.some((e) => e.hide && e.key.startsWith('weld|part|')), 'a hidden symbol is hidden there'); ok(own.adjust.groups.some((g) => g.hidden && g.key === rows[0].key.replace(cell, 'part')), 'and a hidden dimension', JSON.stringify(m.state.dimEdits));
  const far = own.items.find((i) => i.s === 'FAR'); ok(far && far.x > 10 && far.x < own.w - 10 && far.y > 10 && far.y < own.h - 10, 'a note whose place was far off is inside the frame', JSON.stringify([far?.x, far?.y]));
  const mdl = made(m.state)[0].welds.find((w) => Dw.weldId(w) === wk[0].id), old = m.state; m.change('conn', (tx) => { for (const c of old.connections) if (mdl.conn === c.id) tx.updateConnection(c.id, { weld: 10 }); }); const later = shop(m.state).find((q) => q.ids.includes(own.partId) && !q.covers); same(made(m.state)[0].welds.find((w) => Dw.weldId(w) === wk[0].id)?.size, 10, 'another weld in the model'); ok(later.items.some((i) => i.k === 'text' && /10 mm fillet/.test(i.s)) && !later.items.some((i) => i.k === 'text' && /as its symbol/.test(i.s)), 'which the line says then');
}

// ---- 6. the scale of a detail ----
{
  const m = followed(sampleModel()), own = dwg(m.state).find((q) => q.id === 'assembly:B1').own, sheet = () => dwg(m.state).find((q) => q.own === own), s = sheet(), F = s.views[0], c = ctxOf(m.state), src = Math.min(1 / Math.abs(F.bx), 1 / Math.abs(F.by)), d = Uv.newDetail(s, F.id, P(F, 0.02, 0.5), 12, { name: '1', on: s.id, onOwn: s.own }, c);
  ok(d.auto <= src + 0.01, 'a detail\'s own scale is no smaller than its view\'s'); m.change('v', (tx) => tx.setSheetRecord('userViews', d)); const n = (q) => { const v = q.views.find((x) => x.id.startsWith('uv:')); return v && Math.round(1 / v.bx * 100) / 100; }; same(n(sheet()), d.auto, 'it is drawn at it');
  const alike = made(m.state)[1].assemblies.find((r) => r.ids.includes(own)).ids; m.change('holes', (tx) => { for (const id of alike) for (const x of [1500, 2000, 2500]) tx.addHole(id, { face: 'web', x, y: 0, d: 22 }); });
  const t = sheet(); ok(n(t) === d.auto || (n(t) === undefined && t.orphans?.some((o) => o.list === 'userViews' && o.why === 'room')), 'on a fuller sheet it keeps it, or is listed as without room: never smaller', String(n(t)) + JSON.stringify(t.orphans));
  // a new one gets the scale at which there is room, down to its view's, or none
  const kit = Dw.KIT, on = (r, items = s.items) => kit.withSheet({ paper: s.paper }, () => Uv.roomScale({ ...r, id: 'v0' }, F, s.id, c, { items, views: s.views })), big = Uv.newDetail(s, F.id, P(F, 0.5, 0.5), 20, { name: '2', on: s.id }, c), k = on(d); ok(k === null || (k >= d.auto && k <= src + 0.01), 'a new detail gets a scale with room for it', String(k)); same(on(big, [...s.items, { k: 'path', pts: [[10, 10], [410, 287]], w: 1 }]), null, 'or none when the sheet is full: it goes on another sheet');
}

// ---- 7. a view its sheet has no room for has no mark elsewhere ----
{
  const m = followed(sampleModel()), set = dwg(m.state), g = set.find((q) => q.kind === 'plan'), a = set.find((q) => q.id === 'assembly:B1'), c = ctxOf(m.state), F = g.views[0], put = (s, v, p, r, name, scale) => m.change('v', (tx) => tx.setSheetRecord('userViews', Uv.newDetail(s, v.id, p, r, { name, on: 'views:1', scale }, c)));
  for (let i = 0; i < 5; i++) put(g, F, [F.box.x0 + 10 + i * 6, F.box.y0 + 5], 9, 'P' + i, 10); put(a, a.views[0], P(a.views[0], 0.5, 0.5), 10, 'Q', 2);
  const now = dwg(m.state), by = (id) => now.find((q) => q.id === id), name = (id) => m.state.userViews.find((v) => v.id === id).name, why = (s, w) => (s.orphans || []).filter((o) => o.list === 'userViews' && o.why === w).map((o) => name(o.id)), full = why(by('views:1'), 'room'), drawn = by('views:1').views.map((v) => name(v.id.slice(3)));
  ok(full.length > 0 && drawn.length > 0, 'a sheet of views has room for some', drawn.join() + ' not ' + full.join()); same([...why(by(g.id), 'full'), ...why(by(a.id), 'full')].sort(), [...full].sort(), 'the sheets the others were cut on say so: issuing them asks');
  const marks = [by(g.id), by(a.id)].flatMap((s) => s.items.filter((i) => i.k === 'text' && /^(P\d|Q)$/.test(i.s)).map((i) => i.s)); same(marks.sort(), drawn.filter((x) => /^(P\d|Q)$/.test(x)).sort(), 'and have marks only to those that are drawn'); ok(Lo.lostOn(by(a.id), m.state).views === (full.includes('Q') ? 1 : 0), 'counted with what an issue leaves out');
  // a part drawing, whose set has no sheets of views
  const p = shop(m.state)[0], v = p.views[0]; put(p, v, P(v, 0.5, 0.5), 10, 'R', 1); const q = shop(m.state).find((x) => x.id === p.id), there = dwg(m.state).find((x) => x.id === 'views:1'), room = !(there.orphans || []).some((o) => name(o.id) === 'R'); ok(has(q, 'R') === room && (room || q.orphans?.some((o) => o.why === 'full')), 'the same on a part drawing', String(room));
}

// ---- 8. a change of one of several equal pieces puts no cloud on what did not change ----
{
  const m = fresh(), ids = [], cols = []; m.change('x', (tx) => { for (let i = 0; i < 2; i++) { const c = [0, 4000].map((x) => tx.addMember({ type: 'column', profile: 'W12x53', material: 'A992', start: [x, i * 3000, 0], end: [x, i * 3000, 4000] })); cols.push(c); ids.push(beam(tx, i * 3000, [900], 'W16x26', 4000)); } }); m.change('c', (tx) => { ids.forEach((id, i) => ['start', 'end'].forEach((end, k) => tx.addConnection({ type: 'endplate', beam: id, end, column: cols[i][k] }))); });
  const s = dwg(m.state).find((q) => q.kind === 'assembly' && q.own === ids[0]), F = s.views[0], c = ctxOf(m.state), wk = s.marks.find((q) => q.kind === 'weld'), plate = s.marks.find((q) => q.kind === 'mark' && q.id !== s.own); ok(s && wk && plate, 'a beam with its plates');
  m.change('n', (tx) => { for (const p of [[900, 0], [3000, 50]]) { const q = Pk.pickPoint(s, At.toPaper(F, p), c); tx.setSheetRecord('annots', { sheet: s.id, own: s.own, view: q.view, kind: 'leader', anchor: q.anchor, off: [6, 14], text: 'N' + p[0] }); } const q = Pk.pickPoint(s, plate.tip, c); tx.setSheetRecord('annots', { sheet: s.id, own: s.own, view: F.id, kind: 'leader', anchor: q.anchor, off: [6, 20], text: 'PL' });
    tx.setSheetRecord('userViews', Uv.newDetail(s, F.id, P(F, 0.02, 0.5), 8, { name: '1', on: 'views:1' }, c)); tx.setSheetRecord('sheetEdits', { sheet: s.id, own: s.own, kind: 'weld', key: wk.key, over: { arrow: { type: 'fillet', size: 11 }, other: null }, was: Ws.formOf(c.built.welds.filter((w) => Dw.weldId(w) === wk.id)) }); });
  issue(m, dwg(m.state)); const clouds = () => dwg(m.state).flatMap((q) => q.clouds.map((x) => x.key)).filter((k) => k.startsWith('note:')); same(clouds(), [], 'issued');
  m.change('e', (tx) => tx.addHole(s.own, { face: 'web', x: 2500, y: 0, d: 30 })); const t = dwg(m.state).find((q) => q.id === s.id); ok(t.own !== s.own && has(t, 'PL') && has(t, '11'), 'the sheet is made from the other beam, with its notes', t.own); same(clouds(), [], 'no cloud on the notes, the detail or the changed weld');
  const n = m.state.annots.find((x) => x.text === 'N900'); m.change('t', (tx) => tx.setSheetRecord('annots', { ...n, text: 'N901' })); same(clouds(), ['note:' + n.id], 'a note that changes has one'); m.undo();
  const u = dwg(m.state).find((q) => q.id === s.id), w = ctxOf(m.state), tips = u.marks.filter((q) => q.kind === 'mark' && q.id !== u.own).map((q) => Pk.pickPoint(u, q.tip, w)?.anchor).filter(Boolean), pl = m.state.annots.find((x) => x.text === 'PL'), z = tips.find((x) => x.part && x.part !== pl.anchor.part); if (z) { m.change('a', (tx) => tx.setSheetRecord('annots', { ...pl, anchor: z })); same(clouds(), ['note:' + pl.id], 'and so has one whose arrow goes to the plate at the other end'); } else ok(false, 'a plate at the other end');
}

// ---- 9. the room a new detail is offered on its own sheet is there once its mark is drawn ----
{
  const m = followed(sampleModel()), sheet = () => dwg(m.state).find((q) => q.id === 'assembly:B1'), s0 = sheet(), F = s0.views[0], b = F.box, c0 = ctxOf(m.state), q = Pk.pickPoint(s0, [b.x0 + 120, b.y1], c0);
  m.change('n', (tx) => { tx.setSheetRecord('annots', { sheet: s0.id, own: s0.own, view: q.view, kind: 'leader', anchor: q.anchor, off: [20, 14], text: 'GRIND SMOOTH THIS FACE' }); tx.setSheetRecord('userViews', Uv.newSection(s0, F.id, [[b.x0 + 70, b.y1 + 3], [b.x0 + 70, b.y0 - 3]], 1, { name: 'A', depth: 500, on: s0.id, onOwn: s0.own }, c0)); });
  let said = 0, none = 0; const wrong = [];
  for (const y of [-12, -20, -30]) for (const r of [8, 9.5, 10.8, 12]) for (const x of [1.2, -2]) {
    const s = sheet(), c = ctxOf(m.state), d = Uv.newDetail(s, F.id, [b.x1 + x, b.y1 + y], r, { name: '1', on: s.id, onOwn: s.own }, c), n = Dw.KIT.withSheet({ paper: s.paper }, () => Uv.roomScale({ ...d, id: 'v0' }, s.views[0], s.id, c, s));
    if (!n) { none++; continue; } said++; m.change('d', (tx) => tx.setSheetRecord('userViews', { ...d, auto: n })); if (sheet().orphans?.length) wrong.push([x, y, r, n].join()); m.undo();
  }
  ok(said > 0 && none > 0, 'some have room there, some not', said + ' ' + none); same(wrong, [], 'each that is offered a place is drawn');
}

// ---- 10. larger figures in a cell of a packed sheet keep off the title of an angle's other leg ----
{
  const m = fresh(); m.change('x', (tx) => { const col = tx.addMember({ type: 'column', profile: 'W12x50', material: 'A992', start: [0, 0, 0], end: [0, 0, 4000] }), b = tx.addMember({ type: 'beam', profile: 'W16x26', material: 'A992', start: [0, 0, 2000], end: [6000, 0, 2000] }); tx.addConnection({ type: 'clipangle', beam: b, end: 'start', column: col, params: {} }); for (const L of [260, 300]) tx.addMember({ type: 'plate', profile: 'PL10x150', material: 'A36', position: 'middle', start: [0, 5000 + L * 10, 0], end: [L, 5000 + L * 10, 0] }); }); pack(m);
  const id = 'parts:' + m.state.partSheets[0].id; let seen = 0; const under = [];
  for (const h of [2.2, 3, 3.5, 4]) { m.change('d', (tx) => tx.setSheetRecord('sheetOpts', { sheet: id, dims: { style: 'running', ord: 'center', h } })); const s = shop(m.state).find((q) => q.id === id), title = s.items.find((i) => i.k === 'text' && i.bold && i.vw?.startsWith('leg:')); if (!title) continue; seen++; for (const i of s.items) if (i.k === 'text' && i !== title && i.vw === title.vw && !i.rot && i.y < title.y + 1.6 && i.y + 0.72 * i.h > title.y) under.push(h + ': ' + i.s); }
  ok(seen > 1, 'an angle is drawn with its two legs', String(seen)); same(under, [], 'no figure is as high as the title over the leg');
}

console.log(`equal pieces, packed sheets and details: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
