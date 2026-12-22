#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-sheet-notes.mjs — notes, leaders, weld symbols and shapes put on a sheet: they stay with what they point at, are left out when it is gone, and go
 * through undo, the file, a live session, issues, the PDF, the DWG and the DXF; the welding symbols by their geometry; the model's weld symbols changed on a sheet.
 *
 *   node bin/test-detailcraft-sheet-notes.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const EN = JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8'));
(await load('i18n.js')).init({ strings: EN });
const Md = await load('model.js'), { build } = await load('build.js'), { markParts, markFootings } = await load('marks.js'), Dw = await load('drawings.js'), Sh = await load('shop.js'), { sampleModel } = await load('sample.js');
const Is = await load('issues.js'), Co = await load('issue-copies.js'), Pdf = await load('pdf.js'), Dx = await load('dwgout.js'), { writeDwg } = await load('dwg/write.js'), { keptFrom } = await load('kept-marks.js'), { createLive } = await load('live.js');
const An = await load('annotations.js'), Wd = await load('weld-symbol.js'), Pk = await load('note-pick.js'), Nl = await load('note-library.js'), Nu = await load('notes-ui.js'), At = await load('sheet-anchor.js'), St = await load('sheet-state.js'), { withDims } = await load('dim-style.js'), Tb = await load('title-block.js');
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); } };
const same = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), name, (JSON.stringify(a) + ' for ' + JSON.stringify(b)).slice(0, 400));
const near = (a, b, tol = 0.05) => !!a && !!b && a.every((v, i) => Math.abs(v - b[i]) <= tol);

const sample = () => { const m = sampleModel(); m.state.uid = '0123456789abcdef'; return m; };
const made = (state) => { const b = build(state), k = markParts(b, { kept: state.keptMarks }); k.footingMark = markFootings(state.footings, { kept: state.keptMarks }); return [b, k]; };
const setOf = (state, o = {}, [b, k] = made(state)) => Dw.drawingSet(state, b, k, { date: '2026-01-05', ...o }).sheets;
const shopOf = (state, o = {}, [b, k] = made(state)) => Sh.shopSet(b, k, { state, model: state.name, date: '2026-01-05', issues: state.issues, ...o }).sheets;
const world = (state, [built, marks] = made(state)) => ({ state, built, marks });
const words = (sh) => sh.items.filter((it) => it.k === 'text').map((it) => it.s), of = (sh, id) => sh.items.filter((it) => it.note === id);
const put = (m, x) => { let id; m.change('note', (tx) => { id = tx.setSheetRecord('annots', x); }); return id; };
/** A leader on the middle of a part in a view of a sheet, off to the side. */
const leaderOn = (sh, view, part, w, more = {}) => {
  const v = sh.views.find((q) => q.id === view), p = w.built.byId.get(part), f = p.frame, mid = f.o.map((o, i) => o + f.x[i] * p.length * (more.t ?? 0.5) + f.v[i] * (p.voff || 0)), at = At.toPaper(v, v.space === 'asm' ? At.toView(v, mid) : At.toView(v, mid));
  return { sheet: sh.id, ...(sh.own ? { own: sh.own } : {}), view, kind: 'leader', anchor: At.partAnchor(part, v, at, w), off: [12, 9], text: 'Grind smooth', last: at };
};
const tipOf = (sh, id) => of(sh, id)[0]?.pts[0];

// ---- 1. nothing is drawn where nothing was added ----
{
  const m = sample(), before = [...setOf(m.state), ...shopOf(m.state)].map((s) => s.hash), id = put(m, { sheet: 'assembly:none', kind: 'note', anchor: { t: 'paper', at: [50, 100] }, text: 'x' });
  same([...setOf(m.state), ...shopOf(m.state)].map((s) => s.hash), before, 'a note of a sheet that is not there changes no other'); ok(!!id, 'and is kept');
}

// ---- 2. a note stays with its piece ----
{
  const m = sample(), w = world(m.state), sheets = setOf(m.state), beam = m.state.members.find((q) => q.type === 'beam'), sh = sheets.find((s) => s.kind === 'assembly' && s.own === beam.id || s.kind === 'assembly' && s.views[0].ids?.has(beam.id)), own = sh.own, plan = sheets.find((s) => s.kind === 'plan' && s.views[0].ids.has(own));
  const a = put(m, leaderOn(sh, 'front', own, w, { t: 0.9 })), b = put(m, leaderOn(plan, 'plan', own, w)), now = () => { const s = setOf(m.state); return [s.find((q) => of(q, a).length), s.find((q) => of(q, b).length), s]; };
  let [A, B] = now();
  ok(A?.id === sh.id && B?.id === plan.id && words(A).includes('Grind smooth'), 'notes are drawn on their sheets');
  ok(A.hash !== sh.hash && A.prints['note:' + a] && !A.orphans, 'and count as a change of them');
  const spot = () => { const cx = world(m.state), p = cx.built.byId.get(own), v = A.views.find((q) => q.id === 'front'); return At.toModel(v, tipOf(A, a))[0] - p.length; }, end0 = spot();
  m.change('longer', (tx) => { const q = m.member(own); tx.updateMember(own, { end: q.end.map((v, i) => v + (q.end[i] - q.start[i]) * 0.1) }); }); [A, B] = now();
  ok(!!A && Math.abs(spot() - end0) < 0.6, 'a note near the far end stays at that end when the beam grows', String(spot() - end0));
  const t0 = tipOf(B, b); m.change('move', (tx) => { const q = m.member(own); tx.updateMember(own, { start: [q.start[0], q.start[1] + 900, q.start[2]], end: [q.end[0], q.end[1] + 900, q.end[2]] }); }); [A, B] = now();
  ok(!!B && Math.hypot(tipOf(B, b)[0] - t0[0], tipOf(B, b)[1] - t0[1]) > 3, 'it goes where the beam goes on the plan');
  m.change('turn', (tx) => tx.updateMember(own, { rotation: 90 })); [A, B] = now(); ok(!!A && !!B, 'and when it is turned');
  m.change('lock', (tx) => tx.setLocked([own], true)); const c = put(m, { ...m.state.annots.find((q) => q.id === a), id: undefined, text: 'Locked is no matter' }); ok(!!c && setOf(m.state).some((s) => of(s, c).length), 'a locked member takes a note');
  m.change('unlock', (tx) => tx.setLocked([own], false));
  // another mark: the sheet has another name, and the note is on it
  const old = A.id; m.change('more', (tx) => { const q = m.member(own); tx.addMember({ type: 'beam', profile: 'W10x12', start: [0, -9000, 4000], end: [3000, -9000, 4000] }); tx.addMember({ type: 'beam', profile: 'W10x12', start: [0, -12000, 4000], end: [2500, -12000, 4000] }); }); m.change('scheme', (tx) => tx.setNumbering?.({ asm: { beam: 'QB' }, part: { beam: 'qb' } }));
  [A] = now(); ok(!!A && (A.id !== old || !m.state.numbering), 'renumbered, it stays on the sheet of its piece', old + ' → ' + A?.id);
}

// ---- 3. equal pieces: the first is deleted; then the last ----
{
  const m = new Md.Model(); m.change('three', (tx) => { for (let i = 0; i < 3; i++) { const id = tx.addMember({ type: 'beam', profile: 'W10x12', start: [0, i * 3000, 3000], end: [4000, i * 3000, 3000] }); tx.addMember({ type: 'plate', profile: 'PL10x80', start: [2000, i * 3000, 3000], end: [2000, i * 3000, 3080], attach: id }); } });
  const ids = m.state.members.filter((q) => q.type === 'beam').map((q) => q.id), w = world(m.state), sh = setOf(m.state).find((s) => s.own === ids[0]), a = put(m, leaderOn(sh, 'front', ids[0], w, { t: 0.25 }));
  const part = shopOf(m.state).find((s) => s.own === ids[0]), P = part.views.find((v) => v.id === 'part'), b = put(m, { sheet: part.id, own: part.own, view: 'part', kind: 'leader', anchor: At.partAnchor(ids[0], P, [(P.box.x0 * 3 + P.box.x1) / 4, (P.box.y0 + P.box.y1) / 2], w), off: [10, 14], text: 'Clean this face' });
  const tips = () => [setOf(m.state).find((s) => of(s, a).length), shopOf(m.state).find((s) => of(s, b).length)].map((s, i) => s && tipOf(s, [a, b][i])), t0 = tips(); ok(!!t0[0] && !!t0[1], 'on an assembly and on a part drawing');
  m.change('gone', (tx) => tx.removeMembers([ids[0]])); same(tips(), t0, 'the first of three equal pieces is deleted: the notes stand at the same place of the next');
  m.change('gone', (tx) => tx.removeMembers([ids[1]])); same(tips(), t0, 'and of the last');
  m.change('other', (tx) => tx.addMember({ type: 'beam', profile: 'W8x31', start: [0, 0, 3000], end: [150, 0, 3000] })); m.change('all', (tx) => tx.removeMembers([ids[2]]));
  same(tips(), [undefined, undefined], 'with none left they are on no sheet, not on another beam'); ok(m.state.annots.length === 2, 'and are kept');
  m.undo(); m.undo(); same(tips(), t0, 'undo brings the piece and its notes back');
}

// ---- 4. nothing to hold on to: left out of everything ----
{
  const m = sample(), sheets = setOf(m.state), sh = sheets.find((s) => s.kind === 'assembly' && s.views[0].ids.size > 2), w = world(m.state), plan = sheets.find((s) => s.kind === 'plan'), brace = m.state.members.find((q) => q.type === 'brace').id, el = sheets.find((s) => s.kind === 'elevation' && s.views[0].ids.has(brace));
  const id = put(m, { ...leaderOn(el, 'elevation', brace, w), text: 'UNIQUEWORD' }), two = put(m, { ...leaderOn(el, 'elevation', brace, w), ends: [{ t: 'grid', x: '1', z: 0 }], text: 'TWOARROWS' }), seen = () => setOf(m.state).find((s) => s.id === el.id);
  let s = seen(); ok(words(s).includes('UNIQUEWORD') && of(s, two).filter((it) => it.fill).length === 2, 'a note, and one with two arrows');
  m.change('gone', (tx) => tx.removeMembers([brace])); s = seen();
  const clean = m.state.annots; m.state.annots = undefined; const bare = seen(); m.state.annots = clean;
  same(s.orphans?.map((o) => [o.list, o.id, o.why]), [['annots', id, 'part'], ['annots', two, 'part']], 'both are told to have nothing to hold on to');
  ok(s.hash === bare.hash && JSON.stringify(s.items.filter((it) => it.k === 'text' && /UNIQ|TWOA/.test(it.s))) === '[]', 'they are not drawn, and the sheet is as if they were not there');
  const dxf = Dx.sheetDxf(s, {}).text, dwg = Buffer.from(writeDwg(Dx.sheetModel(s, {}), { version: 'AC1015' }).bytes).toString('latin1'); ok(![Pdf.contentStream(s).text, dxf, dwg].some((x) => /UNIQUEWORD|TWOARROWS/.test(x)), 'nor in the PDF, the DXF or the DWG');
  m.undo(); s = seen(); ok(!s.orphans && words(s).includes('UNIQUEWORD'), 'undo brings them back');
  ok(/UNIQUEWORD/.test(Dx.sheetDxf(s, {}).text) && /UNIQUEWORD/.test(Pdf.contentStream(s).text) && Buffer.from(writeDwg(Dx.sheetModel(s, {}), { version: 'AC1015' }).bytes).toString('latin1').includes('UNIQUEWORD'), 'and in the PDF, the DXF and the DWG');
  const g = put(m, { sheet: plan.id, view: 'plan', kind: 'note', anchor: { t: 'grid', x: '2', y: 'B', z: 0 }, off: [3, 3], text: 'At the grid' }); ok(setOf(m.state).some((q) => of(q, g).length), 'a note on a crossing of grid lines');
  m.change('grids', (tx) => tx.setGrids({ ...m.state.grids, x: m.state.grids.x.filter((q) => q.label !== '2') })); same(setOf(m.state).find((q) => q.id === plan.id).orphans?.map((o) => o.why), ['grid'], 'the grid line goes: so does the note');
  // the arrow stays where the piece was when it gets shorter, and is told
  const e = put(m, leaderOn(sh, 'front', sh.own, w, { t: 0.45 })), o0 = m.member(sh.own); m.change('short', (tx) => tx.updateMember(sh.own, { end: o0.start.map((v, i) => v + (o0.end[i] - v) * 0.3) }));
  ok(setOf(m.state).some((q) => q.orphans?.some((o) => o.id === e && o.why === 'outside')), 'a piece that no longer reaches the point is told');
  // what an issue would leave out
  const st = m.state, all = setOf(st), W = Nu.issueWarnings({ sheets: all, ids: all.map((q) => q.id), state: st, marks: made(st)[1] }); ok(W.lost === 2 && W.on.size === 2, 'the issue asks about them', JSON.stringify([W.lost, [...W.on]]));
}

// ---- 5. look: text, box, width, shapes; the paper; feet and inches; an office's title block ----
{
  const draw = (rec, at = [100, 100], ends) => { const S = Dw.sheetBuilder(); An.drawNote(S, rec, at, ends); return S.items; };
  const L = draw({ kind: 'leader', off: [10, 5], text: 'One\nTwo' }), R = draw({ kind: 'leader', off: [-10, 5], text: 'One\nTwo' }), tx = (l) => l.filter((it) => it.k === 'text');
  ok(tx(L).every((t) => t.x > 110) && tx(R).every((t) => t.x + Pdf.textWidth(t.s, t.h) < 90), 'the text goes to the side its place is on'); ok(tx(L)[0].y < 105 && tx(L)[0].y + 2.5 > 105 && tx(R)[1].y < 105 && tx(R)[1].y + 2.5 > 105, 'the line meets the first line of a text on its right, the last of one on its left');
  const long = draw({ kind: 'note', text: 'A text that is longer than the width it was given', wrap: 30, box: true, align: 'center', bold: true, h: 3 }), b = An.itemsBox(tx(long)); ok(tx(long).length === 3 && tx(long).every((t) => Pdf.textWidth(t.s, 3, true) <= 30.01 && t.bold), 'a text breaks at its width'); const q = long.find((it) => it.closed).pts; ok(q.every(([x]) => x < b.x0 || x > b.x1) && q.some((p) => p[1] < b.y0) && q.some((p) => p[1] > b.y1 - 0.8), 'its box goes round it');
  ok(draw({ kind: 'rect', pts: [[20, -10]] })[0].pts.length === 4 && draw({ kind: 'line', pts: [[0, 0], [5, 5]], w: 0.7 })[0].w === 0.7 && Math.abs(draw({ kind: 'circle', pts: [[3, 4]], dash: [1.5, 1] })[0].r - 5) < 1e-9, 'a rectangle, a line, a circle');
  for (const pts of [[[0, 0], [40, 20]], [[0, 0], [40, -20]], [[0, 0], [30, 0], [30, 30]], [[0, 0], [30, 30], [30, 0]]]) { const c = An.itemsBox(draw({ kind: 'cloud', pts }, [0, 0])), r = pts.map((p) => p[0]), s = pts.map((p) => p[1]); ok(c.x0 < Math.min(...r) - 0.5 && c.x1 > Math.max(...r) + 0.5 || c.y0 < Math.min(...s) - 0.5, 'the arcs of a cloud go outward, whichever way it was drawn', JSON.stringify(c)); }
  const m = sample(), A = setOf(m.state).find((s) => s.kind === 'assembly'), n = put(m, { sheet: A.id, own: A.own, kind: 'weld', anchor: { t: 'paper', at: [150, 150] }, off: [8, 8], weld: { arrow: { type: 'fillet', size: 6.35, length: 50.8, pitch: 152.4 }, other: null } });
  const office = { block: Tb.builtinBlock('generic'), company: 'Example Steel', logo: null, fields: {} }, get = (o) => { const s = setOf(m.state, o).find((x) => x.id === A.id); return of(s, n).filter((it) => it.k === 'text').map((it) => it.s); };
  same(get({}), ['6.4', '51-152'].map((x, i) => (i ? '50.8-152.4' : x)), 'millimeters'); same(get({ dims: { units: 'ftin' }, block: 'side', paper: 'A1' }), ['1/4"', '2"-6"'], 'feet and inches'); same(get({ office }), ['6.4', '50.8-152.4'], 'under an office\'s title block');
}

// ---- 6. the welding symbols, by their geometry ----
{
  const sym = (weld, o = {}) => { const S = Dw.sheetBuilder(); Wd.drawWeld(S, { tips: [[0, 0]], knee: [10, 10], dir: 1, ...o }, weld); return S.items; }, body = (l) => l.filter((it) => !(it.k === 'path' && it.pts[0][0] === 0 && it.pts[0][1] === 0) && !(it.k === 'path' && it.pts.length === 2 && it.pts[0][1] === 10 && it.pts[1][1] === 10));
  const full = { size: 8, size2: 10, S: 12, E: 9, root: 3, angle: 60, length: 50, pitch: 150, count: 4, contour: 'flush', finish: 'G' };
  same(Object.keys(Wd.WELD_FIELDS).sort(), [...St.WELD_TYPES].sort(), 'every type has its fields');
  for (const type of St.WELD_TYPES) for (const dir of [1, -1]) for (const h of [2, 3.5]) {
    const say = type + (dir < 0 ? ', to the left' : '') + ' ' + h, A = body(sym({ arrow: { type, ...full } }, { dir, h })), O = body(sym({ other: { type, ...full } }, { dir, h })), box = (l) => An.itemsBox(l);
    ok(A.length && box(A).y1 <= 10.01 && box(O).y0 >= 9.99, 'the arrow side is under the line and the other side over it: ' + say, JSON.stringify([box(A), box(O)]));
    const shape = A.filter((it) => it.k !== 'text'), text = A.filter((it) => it.k === 'text'), x0 = Math.min(...shape.map((it) => box([it]).x0)), left = text.filter((it) => it.align === 'right'), right = text.filter((it) => it.align === 'left' && /-|^150$/.test(it.s));
    ok(left.every((it) => it.x <= x0 + 0.01) && right.every((it) => it.x > x0 + 2), 'its size on the left and length-pitch on the right: ' + say);
    const F = Wd.WELD_FIELDS[type]; ok((F.includes('size') || F.includes('E')) === (left.length === 1) && F.includes('pitch') === (right.length === 1) && F.includes('angle') === text.some((it) => it.s === '60°') && F.includes('count') === text.some((it) => it.s === '(4)') && F.includes('finish') === text.some((it) => it.s === 'G'), 'it says what was given, and nothing its symbol has no place for: ' + say, JSON.stringify(text.map((it) => it.s)));
    if (F.includes('E')) ok(left[0].s === '12(9)', 'depth of preparation, and the throat in parentheses: ' + say);
    const all = sym({ arrow: { type, ...full } }, { dir, h }), ref = all.find((it) => it.k === 'path' && it.pts.length === 2 && it.pts[0][1] === 10 && it.pts[1][1] === 10), span = [Math.min(ref.pts[0][0], ref.pts[1][0]), Math.max(ref.pts[0][0], ref.pts[1][0])], b = box(A); ok(b.x0 > span[0] && b.x1 < span[1], 'the line is as long as what stands on it: ' + say, JSON.stringify([span, b]));
  }
  for (const type of ['fillet', 'bevel', 'j', 'flare-bevel']) for (const dir of [1, -1]) for (const side of ['arrow', 'other']) {
    const l = body(sym({ [side]: { type } }, { dir })), b = An.itemsBox(l), up = l.flatMap((it) => it.pts.map((p, i) => [p, it.pts[i + 1]]).filter(([p, q]) => q && Math.abs(p[0] - q[0]) < 1e-9 && Math.abs(p[1] - q[1]) > 1.5));
    ok(up.length >= 1 && up.every(([p]) => Math.abs(p[0] - b.x0) < 1e-9), 'the upright leg is on the left: ' + type + ' ' + side + ' ' + dir);
  }
  const broken = (w) => sym(w).find((it) => it.k === 'path' && it.pts[0][0] === 0).pts.length === 4; same(['bevel', 'j', 'flare-bevel', 'v', 'u', 'fillet', 'square'].map((type) => broken({ arrow: { type } })), [true, true, true, false, false, false, false], 'the arrow is broken where one part only is prepared'); ok(broken({ other: { type: 'bevel' } }), 'also for the other side');
  const all = sym({ arrow: { type: 'fillet', size: 6 }, around: true, field: true, tail: 'E70XX' }), ring = all.find((it) => it.k === 'circle'), flag = all.find((it) => it.fill && it.pts[0][1] > 12); ok(near(ring.c, [10, 10]) && !ring.fill && flag.pts[0][0] === 10 && all.some((it) => it.s === 'E70XX'), 'all round and the flag at the knee, the tail\'s words');
  const st = body(sym({ arrow: { type: 'fillet', size: 6, length: 50, pitch: 150 }, other: { type: 'fillet', size: 6, length: 50, pitch: 150 }, stagger: true })).filter((it) => it.closed).map((it) => it.pts[0][0]); ok(st[1] - st[0] > 2.6, 'staggered: one symbol past the other'); const un = body(sym({ arrow: { type: 'fillet', size: 6 }, other: { type: 'fillet', size: 6 } })).filter((it) => it.closed).map((it) => it.pts[0][0]); same(un[0], un[1], 'else one over the other');
  const bar = body(sym({ arrow: { type: 'bevel', angle: 45, root: 6 }, other: { type: 'backing' } })), v = An.itemsBox(bar.filter((it) => it.k === 'path' && it.pts.length === 3)), r = An.itemsBox(bar.filter((it) => it.k === 'path' && it.pts.length === 4)); ok(r.y0 === 10 && r.x0 <= v.x0 && r.x1 >= v.x1, 'a backing bar covers the groove across the line');
  const cx = (contour) => { const p = body(sym({ arrow: { type: 'v', contour } })).at(-1).pts; return Math.sign(Math.round((p[0][1] - p[Math.floor(p.length / 2)][1]) * 100)) + 0; }; same(['flush', 'convex', 'concave'].map(cx), [0, 1, -1], 'flush, convex away from the line, concave toward it');
  same(Wd.weldHints({ arrow: { type: 'fillet', length: 100, pitch: 50, finish: 'G' }, other: null, stagger: true }).length, 4, 'what looks wrong is said'); same(Wd.weldHints({ arrow: { type: 'fillet', size: 6 }, other: null }), [], 'and nothing where nothing is');
  ok([...Wd.weldHints({ arrow: { type: 'fillet' }, other: { type: 'surfacing' } }), ...Wd.weldHints({ arrow: { type: 'back' } })].every((k) => EN[k]), 'in words there are');
}

// ---- 7. a weld symbol of the model changed on one sheet ----
{
  const m = sample(), base = setOf(m.state), W = () => world(m.state), sh = base.find((s) => s.marks.some((q) => q.kind === 'weld')), mark = sh.marks.find((q) => q.kind === 'weld'), here = { sheet: sh.id, own: sh.own }, info = An.weldEdit({ key: mark.key }, sh, W(), Dw.weldId), w = info.welds[0], now = () => setOf(m.state).find((s) => s.own === sh.own), of1 = (s) => s.items.filter((it) => it.mk === mark.key);
  ok(!!w && info.now === Wd.formOf(info.welds), 'the symbol knows its weld');
  const seen = An.autoWeld(sh.items, mark.key); ok(near(seen.tip, mark.tip, 0.01) && seen.dir && seen.at.length === of1(sh).length, 'its arrow, knee and tail are read from the sheet', JSON.stringify(seen));
  const said = Wd.weldFrom(w, seen.tail); ok(said.arrow?.type === 'fillet' && said.arrow.size === w.size && !!said.other === !!w.both && !!said.around === !!w.allRound, 'and what it says');
  const over = { ...said, arrow: { type: 'v', angle: 60, S: 10, E: 8 }, other: null, tail: 'SEE WPS' }, set = (x) => m.change('weld', (tx) => tx.setSheetRecord('sheetEdits', { ...here, kind: 'weld', key: mark.key, ...x }));
  set({ over, was: info.now }); let s = now(); ok(!s.orphans && words(s).includes('SEE WPS') && of1(s).some((it) => it.s === '60°') && near(of1(s)[0].pts[0], mark.tip, 0.01), 'only on this sheet: the other weld is drawn, its arrow where it was'); ok(s.hash !== sh.hash && Object.keys(s.prints).filter((k) => k.startsWith('note:e')).length === 1, 'which counts as a change of the sheet');
  ok(setOf(m.state).filter((q) => q.id !== sh.id).every((q) => q.hash === base.find((x) => x.id === q.id).hash), 'and of no other');
  same(Nu.issueWarnings({ sheets: [s], ids: [s.id], state: m.state, marks: made(m.state)[1] }).over, 1, 'the issue says that it is not the model\'s');
  const c = m.state.connections.find((q) => q.id === w.conn), key = Object.keys(c.params).find((k) => /weld/i.test(k) && c.params[k] === w.size); m.change('bigger', (tx) => tx.updateConnection(c.id, { [key]: w.size + 2 })); s = now();
  same(s.orphans, [{ list: 'sheetEdits', id: m.state.sheetEdits[0].id, why: 'stale' }], 'the model\'s weld changes: the symbol is out of date'); ok(!words(s).includes('SEE WPS') && of1(s).some((it) => it.s === String(w.size + 2)), 'and the model\'s weld is drawn');
  m.undo(); ok(words(now()).includes('SEE WPS'), 'undo');
  set({ tail: 'TYP' }); s = now(); ok(of1(s).some((it) => it.s === 'TYP') && of1(s).filter((it) => it.k === 'text').length >= of1(sh).filter((it) => it.k === 'text').length, 'only its tail');
  const v = sh.views.find((q) => q.id === mark.view); set({ ends: [At.viewAnchor(v, [v.box.x0 + 10, v.box.y0 + 2])] }); s = now(); same(of1(s).filter((it) => it.fill).length, of1(sh).filter((it) => it.fill).length + 1, 'an arrow more'); set({ hide: true }); s = now(); ok(!of1(s).length && !s.orphans, 'hidden'); set({ over: null }); same(now().hash, sh.hash, 'and back as the model has it');
  // every weld symbol of the drawings can be turned into one by hand that says the same
  let n = 0; for (const f of ['erection-tower', 'arena-roof', 'frame-live-load']) { const q = new Md.Model(); q.load(fs.readFileSync([path.join(ROOT, 'fixtures/showcase'), path.join(ROOT, '../fixtures/showcase')].map((d) => path.join(d, 'detailcraft-' + f + '.detailcraft.json')).find((x) => fs.existsSync(x)), 'utf8')); const mk = made(q.state), cx = world(q.state, mk); for (const x of [...setOf(q.state, { sections: true }, mk), ...shopOf(q.state, {}, mk)]) for (const y of x.marks) if (y.kind === 'weld') { n++; const z = An.autoWeld(x.items, y.key), e = An.weldEdit({ key: y.key }, x, cx, Dw.weldId); if (!z || !e.welds.length || !near(z.tip, y.tip, 0.01) || !St.cleanWeld(Wd.weldFrom(e.welds[0], z.tail))) ok(false, 'a symbol is read', x.id + ' ' + y.key); } } ok(n > 30, 'read on ' + n + ' symbols');
  const cjp = Wd.weldFrom({ kind: 'cjp', groove: { angle: 45, root: 6, bar: true } }); same([cjp.arrow.type, cjp.other.type, cjp.tail], ['bevel', 'backing', 'CJP'], 'a groove with its bar'); same(Wd.weldFrom({ kind: 'cjp', groove: { angle: 45, root: 2 } }).other.type, 'back', 'or its back weld'); const pjp = Wd.weldFrom({ kind: 'pjp', size: 8, groove: { angle: 45, root: 0, depth: 11, throat: 8, double: true } }); same([pjp.arrow.S, pjp.arrow.E, pjp.other.type, pjp.tail], [11, 8, 'bevel', undefined], 'a double partial penetration');
}

// ---- 8. issues: clouds round new and changed notes, the copy, the file, live ----
{
  const m = sample(), sh = setOf(m.state).find((s) => s.kind === 'assembly'), w = world(m.state), get = (of_ = setOf) => of_(m.state).find((s) => s.id === sh.id);
  const issue = async (pick, date) => { const mk = made(m.state), now = pick(m.state, {}, mk).filter((s) => s.own === sh.own), list = Is.planIssue(now, m.state.issues, now.map((s) => s.id), { date }), kept = keptFrom(mk[1], m.state.footings, now), set = pick(Md.issuedState(m.state, list, kept), {}, mk), { copies } = await Co.makeCopies(set, list); for (const x of list) x.copy = m.issueCopies.put(copies.get(x.sheet)); m.change('issue', (tx) => { tx.addIssues(list); tx.keepMarks(kept); }); return list; };
  await issue(setOf, '2026-01-05'); await issue(shopOf, '2026-01-05');
  const a = put(m, leaderOn(sh, 'front', sh.own, w)); same(get().clouds?.map((c) => c.key), ['note:' + a], 'a new note is clouded, and only it');
  const ps = shopOf(m.state).find((s) => s.own === sh.own), b = put(m, { sheet: ps.id, own: ps.own, kind: 'note', anchor: { t: 'paper', at: [60, 120] }, text: 'On the part' }); same(shopOf(m.state).find((s) => s.own === sh.own).clouds?.map((c) => c.key), ['note:' + b], 'on a part drawing too');
  const two = await issue(setOf, '2026-02-01'); same(two[0].rev, 'B', 'issued again'); const copy = await Co.readCopy(m.issueCopies.get(two[0].copy)); ok(words(copy).includes('Grind smooth'), 'the copy has the note');
  m.change('edit', (tx) => tx.setSheetRecord('annots', { ...m.state.annots.find((x) => x.id === a), text: 'Changed' })); same(get().clouds?.map((c) => [c.key]), [['note:' + a]], 'a changed one is clouded'); ok(words(await Co.readCopy(m.issueCopies.get(two[0].copy))).includes('Grind smooth'), 'the copy stays');
  m.change('last', (tx) => tx.setSheetRecord('annots', { ...m.state.annots.find((x) => x.id === a), text: 'Grind smooth', last: [1, 1] })); ok(Is.sheetStatus([get()], m.state.issues).get(sh.id).changed === false, 'where it was last is no change');
  m.change('del', (tx) => tx.dropSheetRecords('annots', [a])); same(Nu.issueWarnings({ sheets: [get()], ids: [sh.id], state: m.state, marks: made(m.state)[1] }).gone, 1, 'a deleted one is told when issuing'); m.undo();
  const back = Md.readModel(m.toJSON()); same(back.state.annots, m.state.annots, 'the file has them'); same(setOf(back.state).map((s) => s.hash), setOf(m.state).map((s) => s.hash), 'and draws the same');
  // two people: each edits a note, one deletes the piece
  const other = new Md.Model(JSON.parse(JSON.stringify(m.state))), wire = [], A = createLive(() => m), B = createLive(() => other); A.bind({ c: 1, on() {}, localChange: (s) => wire.push(s), undoStack: [], redoStack: [], pending: [], canUndo: () => false, canRedo: () => false });
  m.change('mine', (tx) => tx.setSheetRecord('annots', { ...m.state.annots.find((x) => x.id === a), text: 'From the other' })); const c = put(m, { ...leaderOn(sh, 'front', sh.own, w), text: 'New one' }); m.change('gone', (tx) => tx.removeMembers([sh.own]));
  for (const s of wire) { same(B.validate(s.ops), null, 'let through'); B.apply(s.ops, 'remote'); } same(other.state.annots, m.state.annots, 'a colleague has the same notes, also when the piece is gone'); ok(other.state.annots.some((x) => x.id === c), 'the new one with its id');
}

// ---- 9. what is under the pointer ----
{
  const m = sample(), w = world(m.state), sheets = setOf(m.state), sh = sheets.find((s) => s.kind === 'assembly' && s.views[0].ids.size > 2), v = sh.views.find((q) => q.id === 'front'), sn = sh.adjust.snaps.filter((s) => s.view === 'front');
  const q = Pk.pickPoint(sh, [sn[0].p[0] + 0.8, sn[0].p[1] - 0.8], w); ok(q.on === 'part' && sn.some((s) => near(s.p, q.at, 0.001)) && At.resolveAnchor(q.anchor, q.view, sh.views, w).ok, 'an arrow goes to a corner or hole of the steel', JSON.stringify(q));
  let on = 0; for (const s of sn) { const x = Pk.pickPoint(sh, s.p, w), r = At.resolveAnchor(x.anchor, x.view, sh.views, w); if (x.on === 'part' && r.ok && near(r.at, x.at, 0.1)) on++; } ok(on > sn.length * 0.9, 'each point of the steel is on a piece: ' + on + ' of ' + sn.length);
  same(Pk.pickPoint(sh, [14, 14], w).on, 'paper', 'outside the views: the paper'); same(Pk.pickPoint(sh, sn[0].p, w, { steel: false }).on, 'view', 'a note without an arrow is held by the view');
  const plan = sheets.find((s) => s.kind === 'plan'), at = At.toPaper(plan.views[0], [3000, 3500]), g = Pk.anchorAs('grid', plan, At.toPaper(plan.views[0], [6200, 6800]), w); same(g && [g.anchor.x, g.anchor.y], ['2', 'B'], 'the grid crossing near a point'); ok(['view', 'grid'].includes(Pk.pickPoint(plan, at, w).on), 'between the steel: the view');
  same(Pk.anchorAs('grid', plan, At.toPaper(plan.views[0], [2000, 1500]), w)?.anchor.x, '1', 'the nearest one, however far');
  const el = sheets.find((s) => s.kind === 'elevation' && s.id.startsWith('elevation:y')), e = Pk.anchorAs('grid', el, At.toPaper(el.views[0], [6100, 2000]), w), r = e && At.resolveAnchor(e.anchor, e.view, el.views, w); ok(e?.anchor.x === '2' && !e.anchor.y && near(At.toModel(el.views[0], r.at), [6000, 2000], 1), 'a grid line of an elevation, at a height', JSON.stringify(e));
  const id = put(m, leaderOn(sh, 'front', sh.own, w)), box = put(m, { sheet: sh.id, own: sh.own, kind: 'rect', anchor: { t: 'paper', at: [100, 100] }, pts: [[60, 40]] }), s = setOf(m.state).find((x) => x.id === sh.id), word = s.items.find((it) => it.note === id && it.k === 'text');
  ok(Pk.noteAt(s, [word.x + 3, word.y + 1]) === id && Pk.noteAt(s, [100, 120]) === box && Pk.noteAt(s, [130, 120.5]) !== box, 'a note is picked by its words and lines, not by what a rectangle goes round'); const wm = s.marks.find((x) => x.kind === 'weld'), k = An.autoWeld(s.items, wm.key); same(Pk.weldAt(s, k.knee)?.key, wm.key, 'and a weld symbol'); same(Pk.weldAt(s, [14, 14]), null, 'or none');
}

// ---- 10. the tool, with a window that is not there: its buttons, the pointer and the keys ----
{
  const nodes = [], node = (tag) => { const n = { tag, children: [], on: {}, dataset: {}, hidden: false, value: '', className: '', append(...l) { this.children.push(...l); }, replaceChildren(...l) { this.children = l; }, setAttribute(k, v) { this[k] = v; }, addEventListener(k, f) { this.on[k] = f; }, focus() {}, closest: () => null, get textContent() { return this.words ?? ''; }, set textContent(v) { this.words = v; } }; nodes.push(n); return n; };
  const real = globalThis.document; globalThis.document = { createElement: node, createTextNode: (s) => ({ text: s }) };
  const m = sample(), pick = setOf(m.state).find((s) => s.kind === 'assembly' && s.views[0].ids.size > 2), slot = node('div'), canvas = node('canvas'), done = []; let cur = pick, tk = null, said = '';
  const ctx = { ...world(m.state), settings: {}, connName: () => null, dwgSet: { sheets: setOf(m.state) } }, again = () => { Object.assign(ctx, world(m.state)); ctx.dwgSet = { sheets: setOf(m.state) }; cur = ctx.dwgSet.sheets.find((s) => s.own === pick.own); };
  const host = { ctx, kind: 'dwg', canvas, bar: node('div'), sheet: () => cur, state: () => m.state, commit: (label, fn) => { done.push(label); m.change(label, fn); again(); tool.changed(); return true; }, take: (t) => { tk = t; }, paint() {}, sync: () => tool.panel(slot), say: (s) => { said = s; } };
  const tool = Nu.noteTool(host); tool.panel(slot); const get = (k) => nodes.find((n) => n.dataset.note === k), key = (k, o = {}) => tool.key({ key: k, ...o });
  ok(!slot.hidden && !get('add').hidden && get('edit').hidden && get('review').hidden && said === '', 'the bar adds notes, and nothing else until there is one');
  const id = put(m, { ...leaderOn(pick, 'front', pick.own, world(m.state)), last: undefined }); again(); const word = () => cur.items.find((it) => it.note === id && it.k === 'text'), rec = () => m.state.annots.find((x) => x.id === id), at0 = [word().x + 2, word().y + 1], tip = tipOf(cur, id);
  ok(tool.hit(at0) && !tool.hit([14, 14]), 'it answers for its own notes'); tool.down(at0); tool.move([at0[0] + 7, at0[1] + 4]); ok(tool.paint().some((h) => h.items?.length), 'a preview while it is dragged'); tool.up([at0[0] + 7, at0[1] + 4]);
  ok(near([word().x + 2, word().y + 1], [at0[0] + 7, at0[1] + 4], 0.02) && near(tipOf(cur, id), tip, 0.001) && done.length === 1 && !!rec().last, 'the text goes, the arrow stays; one step of undo'); ok(!get('edit').hidden && !get('arrow').hidden && said.includes(ctx.marks.partMark.get(pick.own)), 'picked: its buttons, and what holds it');
  const o1 = rec().off; key('ArrowLeft'); key('ArrowUp', { shiftKey: true }); ok(near(rec().off, [o1[0] - 1, o1[1] + 5], 0.001), 'the arrow keys, 1 and 5 mm');
  const w0 = [word().x, word().y], sn = cur.adjust.snaps.filter((s) => s.view === 'front' && Math.hypot(s.p[0] - tip[0], s.p[1] - tip[1]) > 15)[0]; tool.down(tip); tool.up([sn.p[0] + 0.5, sn.p[1] + 0.5]); ok(cur.adjust.snaps.some((q) => near(tipOf(cur, id), q.p, 0.02)) && near([word().x, word().y], w0, 0.05) && rec().anchor.t === 'part', 'the point of the arrow is dragged to other steel; the text stays');
  get('arrow').on.click(); ok(tk === tool && !get('cancel').hidden, 'an arrow is added with a click'); const s2 = cur.adjust.snaps.filter((s) => s.view === 'front').at(-1); tool.down(s2.p); same([rec().ends?.length, tk], [1, null], 'and then the pointer is given back');
  const h = get('hold'); for (const [k, t] of [['paper', 'paper'], ['view', 'view'], ['part', 'part']]) { const p0 = [word().x, word().y]; h.value = k; h.on.change(); ok(rec().anchor.t === t && near([word().x, word().y], p0, 0.05), 'held by the ' + k + ', at the same place', JSON.stringify([rec().anchor, said])); }
  // a shape: moved with what it is held by, and its far corner
  const box = put(m, { sheet: cur.id, own: cur.own, view: 'front', kind: 'rect', anchor: At.viewAnchor(cur.views.find((v) => v.id === 'front'), [120, 120]), pts: [[30, 20]] }); again(); const b = () => An.itemsBox(of(cur, box)), r0 = b(); tool.down([r0.x0, r0.y0 + 9]); tool.up([r0.x0 + 6, r0.y0 + 9]); ok(Math.abs(b().x0 - r0.x0 - 6) < 0.05 && Math.abs(b().x1 - r0.x1 - 6) < 0.05, 'a rectangle is dragged'); const r1 = b(); tool.down([r1.x1, r1.y1]); tool.up([r1.x1 + 5, r1.y1 + 5]); ok(Math.abs(b().x0 - r1.x0) < 0.05 && Math.abs(b().x1 - r1.x1 - 5) < 0.05, 'and by its corner made bigger');
  key('Delete'); ok(!m.state.annots.some((x) => x.id === box), 'Delete'); same(key('Delete'), false, 'with none picked the key is not its own'); const a = get('add'); a.value = 'cloud'; a.on.change(); ok(tk === tool, 'placing takes the pointer'); tool.down([100, 100]); tool.move([130, 120]); ok(tool.paint().some((x) => x.items?.length > 0), 'a preview while placing'); tool.cancel(); key('Escape'); ok(tk === null, 'Esc leaves');
  m.change('gone', (tx) => { for (const q of m.state.annots) if (q.anchor.t === 'part') tx.setSheetRecord('annots', { ...q, anchor: { ...q.anchor, part: 'gone', mark: '', piece: undefined } }); }); again(); tool.panel(slot); ok(tool.lostCount() === 1 && tool.always().some((x) => x.color && x.items.length), 'one with nothing to hold on to: told in the bar, red on the sheet');
  // near the edge of the paper: what it says stays inside the frame, dragged or written longer
  const edge = put(m, { sheet: cur.id, own: cur.own, kind: 'note', anchor: { t: 'paper', at: [200, 40] }, text: 'A note as long as a sentence' }); again(); const e0 = An.itemsBox(of(cur, edge)); tool.down([e0.x0 + 3, e0.y0 + 1.5]); tool.up([cur.w + 40, -20]);
  const e1 = An.itemsBox(of(cur, edge)); ok(e1.x1 <= cur.w - 10 && e1.y0 >= 10 && e1.x1 > cur.w - 14, 'a note dragged off the paper stays in the frame, whole', JSON.stringify(e1)); ok(!/arrow/.test(said), 'and the bar speaks of no arrow it does not have', said);
  globalThis.document = real;
}

// ---- 11. the standard notes ----
{
  const box = new Map(), store = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) }; same(Nl.readNotes(store), [], 'none at first'); ok(Nl.keepNotes(store, ['Paint two coats', ' Paint two coats ', '', 7, 'Two\nlines']), 'kept'); same(Nl.readNotes(store), ['Paint two coats', 'Two\nlines'], 'once each'); same(Nl.readNotesFile(Nl.notesFile(Nl.readNotes(store))), Nl.readNotes(store), 'through a file');
  same([Nl.readNotesFile('{}'), Nl.readNotesFile('nonsense'), Nl.readNotesFile('{"format":"detailcraft-standard-notes","version":2,"notes":[]}')], [null, null, null], 'another file is refused'); ok(!Nl.keepNotes({ setItem() { throw new Error('full'); } }, ['x']) && Nl.readNotes(null).length === 0, 'a browser that keeps nothing'); box.set(Nl.NOTES_KEY, '{'); same(Nl.readNotes(store), [], 'or something broken');
}

// ---- 12. a changed symbol taller than the model's; one whose weld is gone; feet in a pitch ----
{
  const m = sample(), base = setOf(m.state), sh = base.find((s) => s.kind === 'assembly' && s.marks.some((q) => q.kind === 'weld' && q.view === 'front')), mark = sh.marks.find((q) => q.kind === 'weld' && q.view === 'front'), here = { sheet: sh.id, own: sh.own, kind: 'weld', key: mark.key }, info = An.weldEdit(here, sh, world(m.state), Dw.weldId);
  const seen = An.autoWeld(sh.items, mark.key), set = (x) => { m.change('weld', (tx) => tx.setSheetRecord('sheetEdits', { ...here, was: info.now, ...x })); const s = setOf(m.state).find((q) => q.id === sh.id); return { s, own: s.items.filter((it) => it.mk === mark.key), now: An.autoWeld(s.items, mark.key) }; };
  const box = (l) => An.itemsBox(l.filter((it) => it.k !== 'path' || !it.pts.some((p) => near(p, mark.tip, 0.01)))), cover = (r) => { const b = box(r.own); return r.s.items.filter((it) => it.k === 'text' && it.mk !== mark.key && !it.rot).filter((it) => { const q = An.itemsBox([it]); return q.x0 < b.x1 && q.x1 > b.x0 && q.y0 < b.y1 && q.y1 > b.y0; }).map((it) => it.s); };
  const tall = set({ over: { arrow: { type: 'bevel', angle: 45, root: 6 }, other: { type: 'backing' }, tail: 'CJP' } }), k = tall.own.find((it) => it.k === 'path' && it.pts.length === 4 && near(it.pts[0], mark.tip, 0.01)).pts[3]; ok(box(tall.own).y0 > mark.tip[1] + 0.4, 'a groove in the place of a fillet does not lie on the steel', JSON.stringify([box(tall.own), mark.tip])); same(cover(tall), [], 'nor on a text');
  ok(Math.sign(k[0] - mark.tip[0]) === seen.dir && k[1] > mark.tip[1], 'its arrow comes from the same side of the joint: the arrow side is still that side');
  const same1 = set({ over: { arrow: { type: 'fillet', size: 10 }, other: null } }); ok(near(same1.now.knee, seen.knee, 0.01), 'one that fits keeps the place');
  const put_ = set({ over: { arrow: { type: 'bevel', angle: 45 }, other: null }, d: [9, 14] }); ok(near(put_.own.find((it) => it.k === 'path' && it.pts.length === 4 && near(it.pts[0], put_.now.tip, 0.01))?.pts[3], [mark.tip[0] + 9, mark.tip[1] + 14], 0.1), 'one a person moved is left there');
  m.change('gone', (tx) => tx.setSheetRecord('sheetEdits', { ...here, key: mark.key.replace(/[\w.]+\+/, 'gone+'), over: { arrow: { type: 'v' }, other: null }, was: 'x' })); m.change('back', (tx) => tx.dropSheetRecords('sheetEdits', m.state.sheetEdits.filter((e) => e.key === mark.key).map((e) => e.id)));
  const all = setOf(m.state); same(Nu.issueWarnings({ sheets: all, ids: [sh.id], state: m.state, marks: made(m.state)[1] }).stale, 1, 'a changed symbol whose weld is not on the sheet any more is told when issuing');
  const say = (length, pitch) => withDims({ units: 'ftin' }, () => { const S = Dw.sheetBuilder(); Wd.drawWeld(S, { knee: [0, 0] }, { arrow: { type: 'fillet', size: 6.35, length, pitch }, other: null }); return S.items.filter((it) => it.k === 'text').map((it) => it.s)[1]; }); same([say(50.8, 152.4), say(50.8, 304.8)], ['2"-6"', '2" - 1\'-0"'], 'a pitch in feet is not run into the length');
}

// ---- 13. a sheet drawn small on the screen; undo by the keys in the window ----
{
  const m = sample(), w = world(m.state), sh = shopOf(m.state).find((s) => s.views.some((v) => v.id === 'part')), v = sh.views.find((q) => q.id === 'part'), top = Math.max(...sh.items.filter((it) => it.vw === v.id && it.k === 'path' && it.w > 0.3).flatMap((it) => it.pts.map((p) => p[1]))), x = v.box.x0 * 0.7 + v.box.x1 * 0.3, on = (dy, px) => Pk.pickPoint(sh, [x, top + dy], w, { px });
  ok(on(3, 0).on !== 'part' && on(3, 1.1).on === 'part' && near(on(3, 1.1).at, [x, top], 1), 'three pixels off an edge of an A1 sheet is on it', JSON.stringify([on(3, 0), on(3, 1.1)])); same([on(12, 1.1).on, on(2.2, 0).on === 'part'], ['paper', false], 'and far from it the paper');
  const U = await load('sheet-undo.js'), M = sample(), S = U.sheetSteps(() => M), edit = S.counted((label, fn) => { M.change(label, fn); return true; }); M.change('before', (tx) => tx.setSheetRecord('annots', { sheet: 'x', kind: 'note', anchor: { t: 'paper', at: [20, 20] }, text: 'before' }));
  same([S.undo(), S.redo()], [null, null], 'what was done before the window opened is not undone from it'); const add = (text) => edit(text, (tx) => tx.setSheetRecord('annots', { sheet: 'x', kind: 'note', anchor: { t: 'paper', at: [20, 20] }, text })), texts = () => M.state.annots.map((a) => a.text); add('one'); add('two');
  same([S.undo(), S.undo(), S.undo()], ['two', 'one', null], 'its own edits are, the last first'); same(texts(), ['before'], 'and no more'); same([S.redo(), texts()], ['one', ['before', 'one']], 'redo'); add('three'); same(S.redo(), null, 'a new edit ends the redo'); S.clear(); same(S.undo(), null, 'opened again: nothing of its own yet');
  const key = (key, o = {}) => U.undoKey({ key, ctrlKey: true, target: { tagName: 'CANVAS' }, ...o }); same([key('z'), key('Z', { shiftKey: true }), key('y'), key('z', { ctrlKey: false }), key('z', { target: { tagName: 'INPUT', type: 'text' } }), key('z', { target: { tagName: 'TEXTAREA' } }), key('z', { target: { tagName: 'SELECT' } })], ['undo', 'redo', 'redo', null, null, null, 'undo'], 'Ctrl+Z, Ctrl+Shift+Z, Ctrl+Y, not in a field with text');
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
