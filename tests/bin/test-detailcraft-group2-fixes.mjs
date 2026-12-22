#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-group2-fixes.mjs — what a person puts on the drawings stays with the piece it is about, also in a live session; details that follow
 * their joint, the marks in them, and the other corrections made when the drawing tools were first used together.
 *
 *   node bin/test-detailcraft-group2-fixes.mjs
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
const Km = await load('kept-marks.js'), At = await load('sheet-anchor.js'), Uv = await load('user-views.js'), Cx = await load('sheet-context.js'), Lo = await load('sheet-lost.js'), An = await load('annotations.js'), Ps = await load('part-sheets.js'), St = await load('sheet-state.js'), Lv = await load('live.js');
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra !== '' ? ' — ' + extra : '')); } };
const same = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), name, (JSON.stringify(a) + ' for ' + JSON.stringify(b)).slice(0, 600));

const made = (state) => { const b = build(state), k = markParts(b, { kept: state.keptMarks, scheme: state.numbering?.scheme }); k.footingMark = markFootings(state.footings, {}); return [b, k]; };
const dwg = (state, o = {}) => Dw.drawingSet(state, ...made(state), { date: '2026-01-05', ...o }).sheets;
const shop = (state, o = {}) => Sh.shopSet(...made(state), { state, model: state.name, date: '2026-01-05', issues: state.issues, weld: () => 'w', ...o }).sheets;
const ctxOf = (state, [b, k] = made(state)) => ({ state, built: b, marks: k, recs: Cx.recordsOf(state, k), kit: Dw.KIT });
/** A model whose edits take the drawings along as the app's do (detailcraft.js follow). */
const followed = (m) => { let now; m.follow = (tx, s) => At.rehome(tx, s, { built: now[0], marks: now[1], after: () => { const [built, marks] = made(s); return { built, marks }; } }); const r = Md.Model.prototype.change; m.change = (a, f) => { now = made(m.state); return r.call(m, a, f); }; return m; };
const fresh = () => followed(new Md.Model(Md.starterState('Example')));
const beam = (tx, y, holes = [], p = 'W16x26', L = 6000) => { const id = tx.addMember({ type: 'beam', profile: p, material: 'A992', start: [0, y, 3000], end: [L, y, 3000] }); for (const x of holes) tx.addHole(id, { face: 'web', x, y: 0, d: 22 }); return id; };
const has = (s, w) => !!s?.items.some((i) => i.k === 'text' && i.s === w), texts = (s, vw) => s.items.filter((it) => it.k === 'text' && it.vw === vw).map((it) => it.s);
const note = (m, s, text, more = {}) => m.change('note', (tx) => { const v = s.views[0]; tx.setSheetRecord('annots', { sheet: s.id, own: s.own, view: v.id, kind: 'note', anchor: At.viewAnchor(v, [v.box.x0, v.box.y1]), text, ...more }); });
const P = (v, fx, fy) => [v.box.x0 + (v.box.x1 - v.box.x0) * fx, v.box.y0 + (v.box.y1 - v.box.y0) * fy];

// ---- 1. a record stays with the piece it is about ----
{   // two beams of one profile and length, one with holes
  const m = fresh(); let a, b; m.change('x', (tx) => { a = beam(tx, 0, [1000, 1500]); b = beam(tx, 3000); });
  const s = dwg(m.state).find((q) => q.own === a); note(m, s, 'Ream this hole'); m.change('paper', (tx) => tx.setSheetRecord('sheetOpts', { sheet: s.id, own: s.own, paper: 'A1' }));
  ok(/^[0-9A-F]{16}$/.test(m.state.annots[0].piece || ''), 'a note says what piece it is on when it is made', String(m.state.annots[0].piece));
  m.change('del', (tx) => tx.removeMembers([a])); const t = dwg(m.state).find((q) => q.own === b), [built, marks] = made(m.state);
  ok(!has(t, 'Ream this hole') && t.paper !== 'A1', 'a beam with other holes that has its mark now does not get its note or its paper', t.id + ' ' + t.paper);
  same(Lo.strays({ state: m.state, marks, built, ids: new Set(dwg(m.state).map((q) => q.id)), shop: false }).annots.length, 1, 'the note is listed as without a sheet');
  m.undo(); ok(has(dwg(m.state).find((q) => q.own === a), 'Ream this hole'), 'undo brings all of it back');
}
{   // one of three equal beams changes: note, section, detail and moved dimension stay with the other two
  const m = fresh(); m.change('x', (tx) => { for (let i = 0; i < 3; i++) beam(tx, i * 3000, [1000]); });
  const s = dwg(m.state).find((q) => q.kind === 'assembly'), c = ctxOf(m.state), F = s.views.find((q) => q.id === 'front'); note(m, s, 'Paint red');
  m.change('views', (tx) => { tx.setSheetRecord('userViews', Uv.newSection(s, 'front', [P(F, 0.5, 1.2), P(F, 0.5, -0.2)], 1, { name: 'A', scale: 10, depth: 200, on: s.id, onOwn: s.own }, c)); tx.setSheetRecord('userViews', Uv.newDetail(s, 'front', P(F, 0.02, 0.5), 8, { name: '1', on: 'views:1' }, c)); });
  m.change('dim', (tx) => tx.setDimEdit({ sheet: s.id, own: s.own, key: s.adjust.groups[0].key, shift: 5 }));
  m.change('edit', (tx) => tx.updateMember(s.own, { profile: 'W16x31' })); const set = dwg(m.state), old = set.find((q) => q.kind === 'assembly' && q.own !== s.own), now = set.find((q) => q.own === s.own);
  ok(has(old, 'Paint red') && !has(now, 'Paint red'), 'the note stays on the sheet of the beams that did not change');
  ok(old.views.some((v) => v.id === 'uv:' + m.state.userViews[0].id) && !now.views.some((v) => v.id.startsWith('uv:')), 'the section too');
  same([m.state.userViews[1].src.own === old.own, set.find((q) => q.id === 'views:1')?.orphans || null], [true, null], 'and the detail, which is still drawn'); ok(old.adjust.groups.some((g) => g.shift === 5) && !old.adjust.lost.length, 'and the moved dimension');
  same(old.orphans || null, null, 'with nothing lost');
}
{   // all of a kind change: their notes go with them
  const m = fresh(); const ids = []; m.change('x', (tx) => { for (let i = 0; i < 2; i++) ids.push(beam(tx, i * 3000)); }); const s = dwg(m.state).find((q) => q.kind === 'assembly'); note(m, s, 'Paint red');
  m.change('edit', (tx) => { for (const id of ids) tx.updateMember(id, { profile: 'W16x31' }); }); ok(has(dwg(m.state).find((q) => q.own === s.own), 'Paint red'), 'when every one of them changes the note stays on their sheet');
  m.change('edit', (tx) => tx.updateMember(ids[0], { material: 'A36' })); m.change('back', (tx) => tx.updateMember(ids[0], { material: 'A992' })); ok(dwg(m.state).some((q) => has(q, 'Paint red')), 'through one edit after another');
}
{   // the part goes, what made it stays
  const G = await load('steelstair/steelstair.js'), m = fresh(); m.change('s', (tx) => tx.addStair({ ...G.defaults(), rise: 3000, x: 0, y: 0, z: 0 }));
  const s = shop(m.state).find((q) => /tread1n$/.test(q.own)); note(m, s, 'File this edge'); m.change('paper', (tx) => tx.setSheetRecord('sheetOpts', { sheet: s.id, own: s.own, paper: 'A2' }));
  m.change('weld', (tx) => tx.updateStair(m.state.stairs[0].id, { fix: 'weld' })); const t = shop(m.state).find((q) => q.id === s.id);
  ok(t && t.own !== s.own && !has(t, 'File this edge') && t.paper !== 'A2', 'the tread that has the mark of an end plate now has not its note'); const [built, marks] = made(m.state); same(Lo.strays({ state: m.state, marks, built, ids: new Set(shop(m.state).map((q) => q.id)), shop: true }).annots.length, 1, 'which is listed');
}
{   // a weld changed on one sheet, its plate deleted
  const m = followed(sampleModel()), s = dwg(m.state).find((q) => q.id === 'assembly:B1'), w = s.marks.find((q) => q.kind === 'weld');
  const set = (over) => m.change('weld', (tx) => tx.setSheetRecord('sheetEdits', { sheet: s.id, own: s.own, kind: 'weld', key: w.key, over, was: An.weldEdit({ key: w.key }, s, ctxOf(m.state), Dw.weldId).now }));
  set({ arrow: { type: 'fillet', size: 10 }, other: null }); const t = dwg(m.state).find((q) => q.id === s.id), line = (q) => q.items.filter((i) => i.k === 'text' && /fillet weld/.test(i.s)).map((i) => i.s);
  same(line(s).length, 1, 'the notes of the sheet give the size of the weld'); ok(t.items.some((i) => /as its symbol on this sheet says/.test(i.s || '')), 'changed only there, they send to its symbol', line(t).join('|'));
  ok(!line(t).some((x) => /2 places/.test(x)), 'and count the others without it', line(t).join('|'));
  ok(t.items.some((i) => i.mk === w.key && i.s === '10') && !t.items.some((i) => i.mk === w.key && i.s === '8'), 'where it is as they changed it');
  m.change('model', (tx) => { for (const c of m.state.connections.filter((x) => x.type === 'endplate')) tx.updateConnection(c.id, { weld: 12 }); }); const u = dwg(m.state).find((q) => q.own === s.own);
  ok(!u.items.some((i) => /as its symbol on this sheet says/.test(i.s || '')) && line(u).some((x) => /12 mm/.test(x)), 'when the weld of the model changes later, the sheet draws and says that one', line(u).join('|')); m.undo();
  const e = m.state.sheetEdits[0], [, k0] = made(m.state), was = Lo.partsOf(e.key, k0, e), plate = e.key.split('|')[2].split('+').find((id) => /plate/.test(id)); m.change('del', (tx) => tx.removeConnection ? tx.removeConnection(plate.split('.')[0]) : tx.removeConnections([plate.split('.')[0]]));
  const [, k1] = made(m.state), left = m.state.sheetEdits?.[0]; ok(!k1.partMark.has(plate) || left.own !== e.own, 'the plate goes'); if (left && !left.key.split('|')[2].split('+').every((id) => k1.partMark.has(id))) same(Lo.partsOf(left.key, k1, left), was, 'the list still calls the weld by the marks of its parts');
  ok(!/\.plate/.test(Lo.partsOf(e.key, k1, null)), 'never by the names the program has for them', Lo.partsOf(e.key, k1, null));
}

// ---- 2. two people ----
{
  const wires = (m) => { const live = Lv.createLive(() => m), out = []; live.bind({ c: 1, on() {}, localChange: (s) => out.push(s), undoStack: [], redoStack: [], pending: [], canUndo: () => false, canRedo: () => false }); return { live, out }; };
  const base = JSON.stringify(sampleModel().state), one = () => { const m = new Md.Model(JSON.parse(base)); return { m, ...wires(m) }; };
  const both = (f, g, first = null) => { const A = one(), B = one(), H = one(); if (first) { A.m.change('0', first); for (const X of [B, H]) X.live.apply(A.out[0].ops, 'remote'); } const n = A.out.length; A.m.change('a', f(A.m)); B.m.change('b', g(B.m)); const ops = [A.out[n].ops, B.out.at(-1).ops]; const why = ops.map((o) => { const w = H.live.validate(o); if (!w) H.live.apply(o, 'remote'); return w; }); A.live.apply(ops[1], 'remote'); return { state: H.m.state, why, equal: A.live.hash() === H.live.hash(), A, H }; };
  const N = (t) => () => (tx) => tx.setSheetRecord('annots', { sheet: 'assembly:B1', kind: 'note', anchor: { t: 'paper', at: [60, 60] }, text: t }), said = (s) => (s.annots || []).map((a) => a.text).sort().join();
  // records whose id is what they are about
  const opt = (sheet) => () => (tx) => tx.setSheetRecord('sheetOpts', { sheet, paper: 'A2' });
  const o = both(opt('assembly:B1'), opt('assembly:C1')); same([o.state.sheetOpts?.length, o.why, o.equal], [2, [null, null], true], 'two first settings of two sheets, made at the same moment: both are kept');
  const u = both(() => (tx) => tx.setSheetSetup({ paper: 'A2' }), () => (tx) => tx.setSheetSetup({ memberWelds: true })); same([u.state.sheetSetup, u.equal], [{ v: 1, paper: 'A2', memberWelds: true }, true], 'the first two settings of the project too');
  const d = both((m) => (tx) => tx.dropSheetRecords('annots', m.state.annots.map((x) => x.id)), opt('assembly:B1'), N('old')()); ok(!d.state.annots && d.state.sheetOpts.length === 1 && d.equal, 'a list that becomes empty goes, as in the model');
  const x = both((m) => (tx) => tx.dropSheetRecords('sheetOpts', m.state.sheetOpts.map((q) => q.id)), opt('assembly:C1'), opt('assembly:B1')()); same([x.state.sheetOpts?.map((q) => q.sheet), x.equal], [['assembly:C1'], true], 'one takes the only one away while the other adds one: the new one stays');
  const z = one(); z.m.change('n', N('first')()); same([z.out[0].ops.some((p) => p.o === 'put' && p.path?.length === 1), said(z.m.state)], [false, 'first'], 'no list is sent as a whole');
  const y = one(); y.live.apply(z.out[0].inverse, 'remote'); ok(!y.m.state.annots, 'and taking back the first one leaves none');
}

// ---- 3. packed sheets ----
{
  const m = fresh(); m.change('x', (tx) => { for (const [i, L] of [200, 260, 300].entries()) tx.addMember({ type: 'plate', profile: 'PL10x150', material: 'A36', position: 'middle', start: [0, i * 900, 0], end: [L, i * 900, 0] }); });
  const st = m.state, mk = made(st); m.change('pack', (tx) => Ps.write(tx, Ps.suggest(...mk, { state: st, model: 'Example', date: 'd', paper: 'A3', issues: [] }, {}), { state: st, marks: mk[1] }));
  const all = () => shop(m.state, St.drawOptions(m.state, { dims: {}, paper: 'A3' })), s = all().find((q) => q.covers), head = (q) => q.items.find((i) => /^t = /.test(i.s || ''))?.s;
  m.change('own', (tx) => { tx.setSheetRecord('sheetOpts', { sheet: s.id, dims: { units: 'mm' } }); tx.setSheetSetup({ dims: { units: 'ftin' } }); }); const t = all().find((q) => q.id === s.id);
  same([head(t), t.hash], [head(s), s.hash], 'a packed sheet with units of its own has its heading in them, and is the same sheet');
}
{   // issued by itself while it did not fit
  const m = fresh(); m.change('x', (tx) => { for (let i = 0; i < 4; i++) { const id = tx.addMember({ type: 'plate', profile: 'PL10x150', material: 'A36', position: 'middle', start: [0, i * 900, 0], end: [200 + 10 * i, i * 900, 0] }); if (!i) for (let k = 0; k < 6; k++) tx.addHole(id, { face: 'plate', x: 40 + k * 23, y: -50 + k * 21, d: 18 }); } });
  const st = m.state, mk = made(st), all = (paper = 'A4') => shop(m.state, St.drawOptions(m.state, { dims: {}, paper })); m.change('pack', (tx) => Ps.write(tx, Ps.suggest(...mk, { state: st, model: 'E', date: 'd', paper: 'A4', issues: [] }, {}), { state: st, marks: mk[1] }));
  m.change('u', (tx) => tx.setSheetSetup({ dims: { units: 'ftin', style: 'chain', h: 3.5 } })); const s = all().find((q) => q.packWhy);
  ok(s && all().some((q) => q.covers), 'one part does not fit in its space in feet and inches', all().map((q) => q.id).join(' '));
  if (s) { m.change('i', (tx) => { tx.addIssues(Is.planIssue([s], [], [s.id], { date: '2026-01-05' })); tx.keepMarks(Km.keptFrom(made(m.state)[1], [], [s])); }); m.change('back', (tx) => tx.setSheetSetup({ dims: null })); const t = all().find((q) => q.id === s.id); same(t?.packWhy?.why, 'issued', 'issued on its own sheet it stays there when it would fit again'); ok(!all().some((q) => q.covers?.includes(s.number)), 'and is not drawn twice'); }
}

{   // the arrow of a weld keeps off the holes
  const Mv = await load('sheet-moves.js'), m = fresh(); m.change('x', (tx) => { const c = tx.addMember({ type: 'column', profile: 'W10x49', material: 'A992', start: [0, 0, 0], end: [0, 0, 7000] }); for (const [i, width] of [100, 115, 130].entries()) { const z = 1500 + i * 2000, b = tx.addMember({ type: 'beam', profile: 'W16x26', material: 'A992', start: [0, 0, z], end: [0, 6000, z], position: 'top' }); tx.addConnection({ type: 'sheartab', column: c, beam: b, end: 'start', params: { width, rows: 3, pitch: 75, tp: 10, edge: 38, eh: 65, gap: 13, hole: 22, weld: 6 } }); } });
  const st = m.state, mk = made(st); m.change('pack', (tx) => Ps.write(tx, Ps.suggest(...mk, { state: st, model: 'E', date: 'd', paper: 'A3', issues: [] }, {}), { state: st, marks: mk[1] })); let n = 0; const bad = [];
  for (const s of [...shop(m.state, { paper: 'A3' }), ...shop(m.state, { paper: 'A3', dims: { style: 'running', h: 3.5 } })].filter((q) => q.covers)) { const holes = s.items.filter((i) => i.k === 'circle' && !i.mk && !i.dim).map((i) => Mv.itemBox(i)); for (const k of s.marks.filter((q) => q.kind === 'weld')) { const l = s.items.find((i) => i.mk === k.key && i.k === 'path').pts; n++; if (holes.some((h) => l.some((p, i) => i && Mv.through(l[i - 1], p, { x0: h.x0 - 0.3, x1: h.x1 + 0.3, y0: h.y0 - 0.3, y1: h.y1 + 0.3 })))) bad.push(k.key); } }
  ok(n >= 3, 'the plates on a packed sheet have their welds', String(n)); same(bad, [], 'whose arrows pass by no hole');
}

// ---- 4. details and the marks in them ----
{
  const m = followed(sampleModel()), s = dwg(m.state).find((q) => q.id === 'assembly:B1'), c = ctxOf(m.state), F = s.views.find((q) => q.id === 'front');
  const rec = Uv.newDetail(s, 'front', [F.box.x1 + 1.5, (F.box.y0 + F.box.y1) / 2], 12, { name: '1', on: 'views:1' }, c); same([rec.c.t, !!rec.off], ['part', true], 'a detail whose middle is just off the steel holds on to the nearest piece');
  m.change('d', (tx) => tx.setSheetRecord('userViews', rec)); const v0 = Uv.resolveView(m.state.userViews[0], ctxOf(m.state)); same([v0.c.map(Math.round), v0.rec.off], [[...At.toModel(F, [F.box.x1 + 1.5, (F.box.y0 + F.box.y1) / 2])].map(Math.round), m.state.userViews[0].off], 'its middle is where it was put');
  const own = m.state.members.find((x) => x.id === s.own), one = followed(new Md.Model(JSON.parse(JSON.stringify(m.state))));
  one.change('alone', (tx) => tx.removeMembers(made(one.state)[1].assemblies.find((x) => x.mark === 'B1').ids.filter((id) => id !== s.own)));
  const grown = one.state, g = grown.members.find((x) => x.id === s.own), k = [0, 1, 2].find((i) => Math.abs(own.end[i] - own.start[i]) > 1), by = 600 * Math.sign(own.end[k] - own.start[k]);
  one.change('longer', (tx) => { for (const x of grown.members) if (x.type === 'column' && [0, 1].every((i) => Math.abs(x.start[i] - own.end[i]) < 1)) tx.updateMember(x.id, Object.fromEntries(['start', 'end'].map((q) => [q, x[q].map((v, i) => v + (i === k ? by : 0))])));   // the column it frames to
    tx.updateMember(g.id, { end: g.end.map((v, i) => v + (i === k ? by : 0)) }); });
  const v1 = Uv.resolveView(one.state.userViews[0], ctxOf(one.state)); ok(v1.ok && v1.parts.some((p) => /plate$/.test(p.id)) && Math.abs(Math.abs(v1.c[0] - v0.c[0]) - 600) < 1, 'a longer beam takes it along with its end plate', JSON.stringify([v0.c, v1.c]));
  // the scale
  ok(rec.auto > 0 && rec.auto <= 1 / Math.abs(F.by) + 0.01, 'its own scale is no smaller than that of the view', rec.auto + ' of ' + 1 / Math.abs(F.by)); same(Md.readModel(m.toJSON()).state.userViews[0], m.state.userViews[0], 'it and its place are kept in the file');
  // each mark is on its own piece, or has a line to it
  m.change('more', (tx) => { tx.setSheetRecord('userViews', Uv.newDetail(s, 'front', P(F, 0.98, 0.7), 10, { name: '2', on: 'views:1', scale: 5 }, c)); tx.setSheetRecord('userViews', Uv.newDetail(s, 'end:start', P(s.views.find((q) => q.id === 'end:start'), 0.5, 0.7), 8, { name: '3', on: 'views:1', shape: 'rect' }, c)); const S = Math.SQRT1_2; tx.setSheetRecord('userViews', Uv.newSaved(null, { R: [S, S, 0], U: [-0.5 * S, 0.5 * S, Math.sqrt(0.75)], N: [S * Math.sqrt(0.75), -S * Math.sqrt(0.75), 0.5] }, { name: 'Yard', on: 'views:2', scale: 100 }, c)); });
  const { partSolid, viewOf } = await load('solidview.js'); let on = 0, led = 0; const wrong = [];
  for (const page of dwg(m.state).filter((q) => q.kind === 'views')) for (const view of page.views) {
    const r = Uv.resolveView(m.state.userViews.find((x) => 'uv:' + x.id === view.id), ctxOf(m.state)), { top } = viewOf(r.parts.map(partSolid), { o: r.o, R: r.R, U: r.U, N: r.N, win: r.win, near: r.near, far: r.far });
    for (const q of page.marks.filter((x) => x.view === view.id && x.kind === 'mark')) {
      const it = page.items.filter((x) => x.mk === q.key), txt = it.find((x) => x.k === 'text'), line = it.some((x) => x.k === 'path' && x.pts.length === 2), b = Dw.KIT.textBox(txt.s, txt.x, txt.y, txt.h, txt), under = top(...At.toModel(view, [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2]));
      if (line) { led++; if (top(...At.toModel(view, q.tip)) !== q.id) wrong.push(q.key + ' points at ' + top(...At.toModel(view, q.tip))); } else { on++; if (under !== q.id) wrong.push(q.key + ' is over ' + under); }
    }
  }
  same(wrong, [], 'no mark stands on another piece without a line to its own'); ok(on > 2 && led > 4, 'some are on their piece, others beside it', on + ' and ' + led);
  ok(dwg(m.state).find((q) => q.id === 'views:1').marks.some((q) => q.view === 'uv:' + m.state.userViews[2].id && q.kind === 'mark'), 'a plate that fills the detail has its mark too');
}
{   // another language is no change
  const m = followed(sampleModel()), s = dwg(m.state).find((q) => q.id === 'assembly:B1'), c = ctxOf(m.state), F = s.views.find((q) => q.id === 'front'), plan = dwg(m.state).find((q) => q.id === 'plan:Level 2'), V = plan.views[0];
  m.change('v', (tx) => { tx.setSheetRecord('userViews', Uv.newSection(s, 'front', [P(F, 0.5, 1.2), P(F, 0.5, -0.2)], 1, { name: 'A', scale: 10, depth: 300, on: s.id, onOwn: s.own }, c)); tx.setSheetRecord('userViews', Uv.newDetail(s, 'front', P(F, 0.98, 0.5), 10, { name: '1', scale: 10, on: plan.id }, c)); tx.setSheetRecord('userViews', Uv.newSection(plan, V.id, [P(V, 0.3, 1.02), P(V, 0.3, -0.02)], 1, { name: 'B', depth: 1000, on: 'views:1' }, c)); });
  const prints = () => dwg(m.state).flatMap((q) => Object.entries(q.prints instanceof Map ? Object.fromEntries(q.prints) : q.prints || {}).filter(([k]) => /^note:(uv|cut):/.test(k)).map(([k, v]) => q.id + ' ' + k + ' ' + v)), en = prints(); I18n.init({ strings: words('es-MX') }); const es = prints(); I18n.init({ strings: words('en') });
  ok(en.length >= 5, 'sections, details and their cuts are looked at for clouds', String(en.length)); same(es, en, 'they are the same in another language');
  m.change('w', (tx) => tx.updateMember(s.own, { profile: 'W16x31' })); ok(prints().some((x) => !en.includes(x)), 'and not when the steel changes');
}

// ---- 5. dimensions and clouds ----
{
  const m = followed(sampleModel()), s = dwg(m.state).find((q) => q.id === 'assembly:B1'), g = s.adjust.groups.find((q) => q.dir === 'h'), pts = s.adjust.snaps.filter((q) => q.view === 'front'), a = pts[0], b = pts.find((q) => Math.abs(q.m[1] - a.m[1]) > 50) || pts.at(-1);
  m.change('d', (tx) => { tx.setDimEdit({ sheet: s.id, own: s.own, key: g.key, shift: -290 }); tx.setDimEdit({ sheet: s.id, own: s.own, key: 'add1', add: { view: 'front', dir: 'v', a: a.m, b: b.m, off: -290 } }); });
  const t = dwg(m.state).find((q) => q.id === s.id), F = { x0: 10, y0: 10, x1: t.w - 10, y1: t.h - 10 }, boxes = t.adjust.groups.filter((q) => q.shift || q.add).map((q) => q.box);
  same(boxes.length, 2, 'both are drawn'); ok(boxes.every((q) => q.x0 >= F.x0 && q.y0 >= F.y0 && q.x1 <= F.x1 && q.y1 <= F.y1), 'a dimension dropped past the frame is drawn inside it', JSON.stringify(boxes));
}
{
  const m = followed(sampleModel()), l0 = dwg(m.state); m.change('i', (tx) => tx.addIssues(Is.planIssue(l0, [], l0.map((s) => s.id), { date: '2026-01-05' }))); const own = l0.find((q) => q.id === 'assembly:B1').own; m.change('e', (tx) => { for (const x of m.state.members.filter((q) => q.profile === m.member(own).profile)) tx.updateMember(x.id, { profile: 'W16x31' }); });
  let clouds = 0, cut = 0, onWords = 0; for (const s of dwg(m.state, { issues: m.state.issues })) for (const c of s.clouds || []) { clouds++; for (const it of s.items) if (it.k === 'text') { const b = Dw.KIT.textBox(it.s, it.x, it.y, it.h, it), over = b.x0 < c.x1 && b.x1 > c.x0 && b.y0 < c.y1 && b.y1 > c.y0, near = b.x0 > c.x0 - 14 && b.x1 < c.x1 + 14 && b.y0 > c.y0 - 14 && b.y1 < c.y1 + 14, T = c.tri; if (it.s !== 'B' && b.x0 < T.x1 && b.x1 > T.x0 && b.y0 < T.y1 && b.y1 > T.y0) onWords++; if (over && near && (b.x0 < c.x0 || b.x1 > c.x1 || b.y0 < c.y0 || b.y1 > c.y1) && !/^[A-Z]$/.test(it.s)) cut++; } }
  ok(clouds > 3, 'a changed beam has its clouds', String(clouds)); same(cut, 0, 'which go round words, not through them'); same(onWords, 0, 'and whose triangles stand on none');
}

console.log(`drawing tools, corrections: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
