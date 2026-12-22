#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-part-sheets.mjs — small parts together on a sheet (part-sheets.js, small-part.js, part-sheets-ui.js), and a sheet's own paper and scale.
 *
 *   node bin/test-detailcraft-part-sheets.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.PART_SHEETS_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I18n = await load('i18n.js');
I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Ps = await load('part-sheets.js'), Sp = await load('small-part.js'), Md = await load('model.js'), { build } = await load('build.js'), { markParts, markFootings } = await load('marks.js'), Dw = await load('drawings.js'), Sh = await load('shop.js'), Is = await load('issues.js'), { sampleModel } = await load('sample.js'), St = await load('sheet-state.js'), { keptFrom } = await load('kept-marks.js'), { toPdf } = await load('pdf.js');
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); } };
const same = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), name, (JSON.stringify(a) + ' for ' + JSON.stringify(b)).slice(0, 400));

const showcase = (name) => { const m = new Md.Model(); m.load(fs.readFileSync([path.join(ROOT, 'fixtures/showcase'), path.join(ROOT, '../fixtures/showcase')].map((d) => path.join(d, 'detailcraft-' + name + '.detailcraft.json')).find((f) => fs.existsSync(f)), 'utf8')); return m; };
const made = (state) => { const b = build(state), k = markParts(b, { kept: state.keptMarks }); k.footingMark = markFootings(state.footings, {}); return [b, k]; };
const infoFor = (state, o = {}) => ({ state, model: state.name, date: '2026-01-01', paper: 'A3', block: 'corner', weld: () => 'fillet 6', issues: state.issues, ...o });
const shopOf = (state, o = {}, mk = made(state)) => Sh.shopSet(...mk, infoFor(state, o)).sheets;
const setOf = (state, o = {}, mk = made(state)) => Dw.drawingSet(state, ...mk, { date: '2026-01-01', ...o }).sheets;
const plan = (m, how = {}, o = {}) => Ps.suggest(...made(m.state), infoFor(m.state, o), how);
const pack = (m, how = {}, o = {}) => { const p = plan(m, how, o), marks = made(m.state)[1], state = m.state; m.change('pack', (tx) => Ps.write(tx, p, { state, marks })); return p; };
const packed = (l) => l.filter((s) => s.covers), find = (l, id) => l.find((s) => s.id === id);
const ALL = { kinds: ['plate', 'angle', 'other'] }, setup = (m, p) => m.change('s', (tx) => tx.setSheetSetup({ pack: p }));
const issue = (m, ids, o = {}) => { const mk = made(m.state), l = shopOf(m.state, o, mk), list = Is.planIssue(l, m.state.issues, ids, { date: '2026-01-02' }); m.change('i', (tx) => { tx.addIssues(list); tx.keepMarks(keptFrom(mk[1], m.state.footings, l.filter((s) => ids.includes(s.id)))); }); return list; };

/** Small parts of every kind, made up. */
function zoo() {
  const m = new Md.Model(Md.starterState('Example small parts')), ids = {}; m.state.uid = '0123456789abcdef';
  m.change('zoo', (tx) => {
    let y = 0;
    const at = (L) => { y += 1000; return { start: [0, y, 0], end: [L, y, 0] }; }, P = (L, w, t, o = {}) => tx.addMember({ type: 'plate', profile: 'PL' + t + 'x' + w, material: 'A36', position: 'middle', ...at(L), ...o }), A = (profile, L) => tx.addMember({ type: 'beam', profile, material: 'A36', position: 'middle', ...at(L) });
    const holes = (id, face, l) => { for (const [x, q, d, more] of l) tx.addHole(id, { face, x, y: q, d, ...more }); return id; };
    ids.plain = holes(P(300, 200, 10), 'plate', [[50, -60, 22], [50, 60, 22], [250, -60, 22], [250, 60, 22]]);
    for (let i = 0; i < 4; i++) ids.four = holes(P(250, 120, 10), 'plate', [[40, -30, 18], [40, 30, 18], [115, -30, 18], [115, 30, 18], [190, -30, 18], [190, 30, 18]]);
    ids.slots = holes(P(280, 150, 12), 'plate', [[60, 0, 18, { slot: { run: 30, a: 0 } }], [200, 20, 22, { slot: { run: 20, a: 90 } }], [140, -30, 14]]);
    ids.bevel = holes(P(300, 180, 20), 'plate', [[80, 0, 22], [220, 0, 22]]);
    tx.addPrep(ids.bevel, { edge: 0, type: 'bevel', angle: 45, land: 2, gap: 3, side: 'near' }); tx.setHoleCone(ids.bevel, tx.s.members.find((q) => q.id === ids.bevel).holes[0].id, { D: 40, angle: 90, side: 'near' });
    ids.shape = holes(P(400, 300, 12, { outline: { pts: [[0, -150, 0], [400, -150, 0], [400, 0, 0], [250, 150, 0], [60, 150, 0], [0, 60, 0]] } }), 'plate', [[60, -90, 22], [130, -90, 22]]);
    ids.angle = holes(holes(A('L100x100x10', 300), 'web', [[50, 20, 18], [120, 20, 18], [190, 20, 18]]), 'bottom', [[80, 15, 22], [220, 15, 22]]);
    ids.beam = holes(holes(A('W12x26', 400), 'web', [[60, -50, 22], [60, 50, 22]]), 'top', [[250, -40, 22], [250, 40, 22]]); tx.addCut(ids.beam, { kind: 'cope', end: 'start', side: 'top', length: 80, depth: 40 }); tx.addCut(ids.beam, { kind: 'cope', end: 'end', side: 'bottom', length: 60, depth: 30, r: 10 });
    ids.channel = holes(A('C8x11.5', 350), 'web', [[60, 0, 18], [290, 0, 18]]);
    ids.tube = holes(A('HSS4x4x1/4', 300), 'web', [[60, 0, 18], [240, 0, 18, { wall: -1 }]]);
    ids.bent = P(300, 100, 6, { bends: [{ at: 150, angle: 90 }] }); ids.big = P(1200, 500, 16);
    const c = tx.addMember({ type: 'column', profile: 'W12x50', start: [0, -6000, 0], end: [0, -6000, 4000] }), b = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, -6000, 3000], end: [6000, -6000, 3000] });
    tx.addConnection({ type: 'baseplate', column: c }); tx.addConnection({ type: 'sheartab', beam: b, end: 'start', column: c });
  });
  return { m, ids };
}
const inBox = (s, b) => s.items.filter((it) => { const [x, y] = it.k === 'text' ? [it.x, it.y] : it.k === 'circle' ? it.c : it.pts ? it.pts[0] : [-1, -1]; return x >= b.x0 - 0.1 && x <= b.x1 + 0.1 && y >= b.y0 - 0.1 && y <= b.y1 + 0.1; });
const texts = (l) => l.filter((it) => it.k === 'text').map((it) => it.s);

// ---- 1. every packed part says all that its own drawing says ----
{
  const { m, ids } = zoo(), alone = shopOf(m.state), before = JSON.stringify(alone);
  ok(!packed(alone).length && Ps.suggest(...made({ ...m.state, partSheets: undefined }), infoFor(m.state)).sheets.length > 0, 'nothing is packed until it is asked for');
  setup(m, ALL); same(JSON.stringify(shopOf(m.state)), before, 'the settings alone change no sheet');
  const STYLES = [{}, { dims: { units: 'ftin' } }, { block: 'side' }, { paper: 'A1' }, { paper: 'ANSI-D', dims: { style: 'running', h: 3 } }, { dims: { style: 'both' } }, { dims: { holes: false } }];
  for (const o of STYLES) {
    const name = JSON.stringify(o), q = new Md.Model(JSON.parse(JSON.stringify(m.state))), p = pack(q, {}, o), marks = made(q.state)[1], l = shopOf(q.state, o), own = shopOf(m.state, o), all = marks.parts.map((r) => r.mark);
    same([...new Set(l.flatMap((s) => (s.template ? [] : s.covers || [s.mark])))].sort(), [...all].sort(), 'every part is on a sheet, ' + name);
    ok(l.flatMap((s) => (s.template ? [] : s.covers || [s.mark])).length === all.length, 'and on one only, ' + name);
    ok(packed(l).flatMap((s) => s.covers).length >= 5, 'most small ones are packed, ' + name, String(p.apart.map((x) => x.mark + ' ' + x.why)));
    for (const s of packed(l)) for (const c of s.cells) if (c) {
      const o1 = own.find((x) => x.mark === c.mark && !x.template), inn = inBox(s, c.box), vw = new Set(inn.map((it) => it.vw).filter(Boolean)), vals = new Set(s.dims.filter((d) => vw.has(d.view)).map((d) => d.value)), say = texts(inn).join(' | '), row = marks.parts.find((r) => r.mark === c.mark), who = c.mark + ', ' + name;
      const lost = o1.dims.filter((d) => !vals.has(d.value) && !say.includes(d.label ?? '\u0000') && d.from !== 0).map((d) => d.value); same(lost, [], 'no dimension of its own drawing is missing, ' + who);
      const holes = (x) => x.filter((it) => it.k === 'circle' && !it.mk && it.vw).length; same(holes(inn), holes(o1.items), 'nor any hole, ' + who);
      const welds = (x) => new Set(x.map((it) => it.mk).filter((k) => k?.startsWith('weld'))).size; same(welds(inn), welds(o1.items), 'nor any weld symbol, ' + who);
      ok(say.includes('Qty ' + row.count) && texts(inn).includes(c.mark) && say.includes('A36'), 'its mark, quantity and material, ' + who);
      ok(texts(o1.items).filter((x) => /^\d+ x Ø/.test(x)).every((x) => say.includes(x)), 'its hole list, ' + who, say.slice(0, 300));
    }
  }
  const p = pack(m), marks = made(m.state)[1], l = shopOf(m.state), why = Object.fromEntries(p.apart.map((x) => [x.mark, x.why])), say = texts(packed(l).flatMap((s) => s.items)).join('|');
  same([why[marks.partMark.get(ids.big)], why[marks.partMark.get(ids.bent)]], ['large', 'bent'], 'a large plate and a bent one keep their sheets, with the reason');
  ok(/bevel 45/.test(say) && /countersink/.test(say) && /Cope 80 x 40/.test(say) && /18x48 slotted/.test(say) && /near wall only/.test(say), 'bevels, countersinks, copes, slots and holes in one wall are written');
  same(l.map((s) => s.kind + (s.covers ? '+' : '')).sort().at(-1), 'shop+', 'packed sheets are shop drawings'); ok(l.slice(-packed(l).length).every((s) => s.covers), 'after the others');
  const no = l.map((s) => texts(s.items).find((x) => /^Sheet \d+ of \d+/.test(x))); same(no.map((x) => /of (\d+)/.exec(x)[1]), l.map(() => String(l.length)), 'the title blocks count them all'); same(no.map((x) => +/Sheet (\d+)/.exec(x)[1]), l.map((s, i) => i + 1), 'in order');
  ok(l.every((s) => new Set(s.items.filter((it) => it.dim).flatMap((it) => it.dim)).size >= 0) && packed(l).every((s) => s.items.every((it) => (it.pts || [it.c || [it.x, it.y]]).every(([x, y]) => x >= 0 && y >= 0 && x <= s.w && y <= s.h))), 'nothing is drawn off the paper');
}

// ---- 2. who is where is stored ----
{
  const { m, ids } = zoo(); setup(m, ALL); pack(m);
  const recs = JSON.stringify(m.state.partSheets), first = m.state.partSheets[0], sid = 'parts:' + first.id, s1 = find(shopOf(m.state), sid);
  issue(m, [sid]); const printed = find(shopOf(m.state), sid).hash;
  const p9 = m.change('new', (tx) => { const id = tx.addMember({ type: 'plate', profile: 'PL8x90', material: 'A36', position: 'middle', start: [0, 90000, 0], end: [210, 90000, 0] }); tx.addHole(id, { face: 'plate', x: 50, y: 0, d: 18 }); return id; });
  const l = shopOf(m.state), st = Is.sheetStatus(l, m.state.issues);
  ok(find(l, sid).hash === printed && !st.get(sid).changed && JSON.stringify(m.state.partSheets) === recs, 'a new plate moves nothing');
  ok(l.some((s) => s.partId === p9), 'it has its own sheet'); const nAdd = plan(m, { mode: 'add' });
  ok(nAdd.sheets.every((s) => s.id !== first.id) && !nAdd.drop.length, 'adding leaves an issued sheet alone');
  pack(m, { mode: 'add' }); const l2 = shopOf(m.state); ok(packed(l2).some((s) => s.ids.includes(p9)) && find(l2, sid).hash === printed, 'added, it goes in a free cell of a sheet not issued');
  same(m.state.partSheets.filter((r) => r.id !== first.id).slice(0, 1).map((r) => r.number), JSON.parse(recs).slice(1, 2).map((r) => r.number), 'which keeps its number');
  setup(m, { ...ALL, order: 'size', perSheet: 4 }); pack(m); const l3 = shopOf(m.state);
  ok(find(l3, sid).hash === printed && !Is.sheetStatus(l3, m.state.issues).get(sid).changed, 'packing again, in another order, leaves it alone too');
  ok(packed(l3).filter((s) => s.id !== sid).every((s) => s.cells.length === 4), 'and fills the others afresh');
  // what a part's own sheet has issued
  const other = zoo().m; setup(other, ALL); const mk = made(other.state)[1], mark = mk.partMark.get(zoo().ids.plain), own = 'shop:' + mark; issue(other, [own]);
  same(plan(other).apart.find((x) => x.mark === mark)?.why, 'issued', 'a part already issued on its own sheet stays there');
  pack(other, { moved: true }); const lo = shopOf(other.state), on = lo.find((s) => s.covers?.includes(mark)); ok(on && on.revAfter === 'A', 'unless it is asked for');
  const [rec] = issue(other, [on.id]); same([rec.rev, rec.covers.includes(mark)], ['B', true], 'then the sheet\'s revision follows the one the mark had');
  same(Is.revsByNumber(other.state.issues).get(mark), 'B', 'and is the mark\'s'); const [again] = [Is.planIssue(shopOf(other.state), other.state.issues, [on.id], { date: 'x' })]; same(again.length, 0, 'which is then up to date');
  other.change('apart', (tx) => Ps.takeApart(tx, on.id.slice(6), { state: other.state, marks: made(other.state)[1] })); const back = find(shopOf(other.state), own); same([back.revAfter, Is.sheetStatus([back], other.state.issues).get(own).changed], ['B', true], 'taken apart, its own drawing needs issuing again'); same(issue(other, [own])[0].rev, 'C', 'as the next letter');
  // the piece a cell names is deleted
  const z = zoo(), q = z.m; setup(q, ALL); pack(q); const mk2 = made(q.state)[1], four = mk2.partMark.get(z.ids.four), row = mk2.parts.find((r) => r.mark === four), h = shopOf(q.state), on4 = h.find((s) => s.covers?.includes(four)), cell = on4.cells.findIndex((c) => c?.mark === four);
  const named = q.state.partSheets.flatMap((r) => r.parts).find((x) => row.ids.includes(x)); q.change('d', (tx) => tx.removeMembers([named]));
  const s4 = find(shopOf(q.state), on4.id), mk4 = made(q.state)[1]; ok(s4.cells[cell] && mk4.parts.find((r) => r.mark === s4.cells[cell].mark).ids.includes(row.ids.find((x) => x !== named)), 'an equal piece takes its place'); same(mk4.parts.find((r) => r.mark === s4.cells[cell].mark).count, 3, 'one fewer');
  q.change('d', (tx) => tx.removeMembers(row.ids.filter((x) => x !== named))); const s5 = find(shopOf(q.state), on4.id);
  ok(!s5.cells[cell], 'with none left the cell is empty'); same(s5.cells.map((c, i) => (i === cell ? null : c && c.box)), on4.cells.map((c, i) => (i === cell ? null : c && c.box)), 'and the others stay where they are');
  ok(s1.covers.length > 1 && ids.plain, 'more than one part on a sheet');
}

// ---- 3. a part that no longer fits, a changed one, the cloud ----
{
  const { m, ids } = zoo(); setup(m, ALL); pack(m); const mark = made(m.state)[1].partMark.get(ids.plain), sid = shopOf(m.state).find((s) => s.covers?.includes(mark)).id; issue(m, [sid]);
  m.change('hole', (tx) => tx.addHole(ids.plain, { face: 'plate', x: 150, y: 0, d: 26 }));
  const [rec] = issue(m, [sid]), s = find(shopOf(m.state), sid), at = s.cells.findIndex((c) => c?.id === ids.plain); same(rec.rev, 'B', 'a changed part: the next revision');
  const cloud = s.items.filter((it) => it.cloud || it.k === 'path' && it.pts.length > 40); ok(cloud.length >= 1, 'with a cloud'); ok(at >= 0 && s.revs !== null, 'its cell is the same');
  m.change('grow', (tx) => tx.updateMember(ids.plain, { end: [9000, tx.s.members.find((x) => x.id === ids.plain).end[1], 0] }));
  const l = shopOf(m.state), own = l.find((x) => x.ids?.includes(ids.plain) && !x.covers), was = find(l, sid);
  same([own?.packWhy?.why, own?.packWhy?.number], ['room', was.number], 'one that outgrew its cell has its own sheet, which says why'); ok(!was.covers.includes(own.mark) && texts(was.items).some((x) => x.includes('own sheet: ' + own.mark)), 'and its cell says where it is');
}

// ---- 3b. one of several equal pieces is changed or deleted, the very one its cell names ----
{
  const { m, ids } = zoo(); setup(m, ALL); pack(m);
  const mk = made(m.state)[1], mark = mk.partMark.get(ids.four), row = mk.parts.find((r) => r.mark === mark), rec = m.state.partSheets.find((r) => r.parts.some((x) => row.ids.includes(x))), named = rec.parts.find((x) => row.ids.includes(x)), other = row.ids.find((x) => x !== named), sid = 'parts:' + rec.id, view = Sp.viewId('part', { id: named });
  const sh = () => find(shopOf(m.state), sid), key = sh().adjust.groups.find((g) => g.key.startsWith(view + '|')).key;
  m.change('n', (tx) => { tx.setDimEdit({ sheet: sid, key, shift: 3 }); tx.setSheetRecord('annots', { sheet: sid, kind: 'note', text: 'grind', view, off: [5, 5] }); });
  const free = new Md.Model(JSON.parse(JSON.stringify(m.state)));   // the same, never issued
  issue(m, [sid]); m.change('hole', (tx) => tx.addHole(named, { face: 'plate', x: 20, y: 0, d: 14 }));
  const now = made(m.state)[1].partMark.get(named), again = () => { const s = sh(); return [s.covers.includes(mark), s.covers.includes(now), s.cells.find((c) => c?.mark === mark)?.id === named, s.adjust.groups.find((g) => g.key === key)?.shift]; };
  ok(now !== mark, 'one of four gets another hole: a mark of its own'); same(again(), [true, false, false, 3], 'the issued sheet keeps the mark it was issued with, and what was moved in its cell');
  same(issue(m, [sid])[0].rev, 'B', 'one fewer: the next revision'); same(again(), [true, false, false, 3], 'which stays so once issued');
  same(Ps.marksOn(rec, m.state, made(m.state)[1]), sh().covers, 'the window lists the marks that are on it');
  ok(shopOf(m.state).some((s) => s.mark === now), 'the changed one has a sheet of its own');
  m.change('new', (tx) => { for (const [L, y] of [[260, 95000], [270, 97000]]) tx.addMember({ type: 'plate', profile: 'PL8x90', material: 'A36', position: 'middle', start: [0, y, 0], end: [L, y, 0] }); });
  pack(m, { mode: 'add' }); const l = shopOf(m.state), all = l.flatMap((s) => (s.template ? [] : s.covers || [s.mark])); ok(l.some((s) => s.covers?.includes(now) && s.id !== sid) && new Set(all).size === all.length, 'added, it goes on another sheet, and every mark is on one'); same(again(), [true, false, false, 3], 'the issued one is as it was');
  m.change('apart', (tx) => Ps.takeApart(tx, rec.id, { state: m.state, marks: made(m.state)[1] })); same([m.state.annots[0].sheet, row.ids.includes(m.state.annots[0].own) && m.state.annots[0].own !== named], ['shop:' + mark, true], 'taken apart, the note goes with the mark it was written for');
  free.change('d', (tx) => tx.removeMembers([named])); const s = find(shopOf(free.state), sid); ok(s.cells.some((c) => c?.id && row.ids.includes(c.id)) && s.adjust.groups.find((g) => g.key === key)?.shift === 3 && !s.adjust.lost?.length, 'the piece named is deleted: a moved dimension stays with the equal piece');
  setup(free, { ...ALL, order: 'size', perSheet: 4 }); pack(free); const to = free.state.partSheets.find((r) => r.parts.some((x) => row.ids.includes(x))), id = to.parts.find((x) => row.ids.includes(x)), v2 = Sp.viewId('part', { id }), g = find(shopOf(free.state), 'parts:' + to.id).adjust;
  same([free.state.annots[0].sheet, free.state.annots[0].view, g.groups.filter((q) => q.key.startsWith(v2 + '|') && q.shift === 3).length, g.lost?.length || 0], ['parts:' + to.id, v2, 1, 0], 'and packed again, the note and the dimension go along'); ok(other, 'more than one');
}

// ---- 3c. what is read on a cell ----
{
  const { m, ids } = zoo(); setup(m, ALL); pack(m); const of = (l, id) => { const s = l.find((x) => x.covers && x.ids.includes(id)); return [s, s.cells.find((c) => c && s.covers.includes(c.mark) && c.mark === made(m.state)[1].partMark.get(id))]; };
  const l = shopOf(m.state), [s, c] = of(l, ids.shape); ok(texts(inBox(s, c.box)).some((x) => /Face area 0\.\d+ m², cut edge \d+ mm/.test(x)), 'the area and the cut edge of a shaped plate');
  const no = { dims: { holes: false } }, [s0, c0] = of(shopOf(m.state, no), ids.shape); ok(texts(inBox(s0, c0.box)).join(' ').includes('at X 60'), 'and where its holes are when no dimension says it');
  const id = m.state.partSheets[0].id; m.change('s', (tx) => tx.setSheetRecord('sheetOpts', { sheet: 'parts:' + id, scale: { views: 2 } })); const n = find(shopOf(m.state), 'parts:' + id); ok(n.scaleNotes?.length === 1 && n.scaleNotes[0].marks.length === n.cells.filter((x) => x && x.n !== 2).length, 'a scale that does not fit some parts: which');
  // the symbol of a weld all around, off the holes of a plate that is mostly holes
  const big = showcase('site-three-frames'); setup(big, { kinds: ['plate'], maxSize: [2000, 900], minScale: 25 }); const p = plan(big); ok(p.sheets.length > 1, 'plates with welds');
  big.change('p', (tx) => Ps.write(tx, p, { state: big.state, marks: made(big.state)[1] })); let over = 0, seen = 0;
  for (const q of packed(shopOf(big.state))) { const holes = q.items.filter((it) => it.k === 'circle' && it.vw && !it.mk); for (const w of q.items.filter((it) => it.k === 'circle' && it.mk?.startsWith('weld'))) { seen++; if (holes.some((h) => Math.hypot(h.c[0] - w.c[0], h.c[1] - w.c[1]) < h.r + w.r)) over++; } }
  ok(seen > 5 && !over, 'no all-around circle on a hole', over + ' of ' + seen);
}

// ---- 4. the settings ----
{
  const { m, ids } = zoo(), parts = (p) => p.sheets.map((s) => s.parts.filter(Boolean)), mk = made(m.state), by = (id) => mk[0].byId.get(id);
  setup(m, { ...ALL, order: 'thickness', perSheet: 20, minScale: 25 }); const th = parts(plan(m)).flat().map((id) => by(id).profile.t || by(id).profile.tw); same(th, [...th].sort((a, b) => a - b), 'in order of thickness');
  setup(m, { ...ALL, order: 'size', perSheet: 6 }); const sz = parts(plan(m)).flat().map((id) => by(id).length); ok(sz[0] >= sz.at(-1), 'or of size');
  setup(m, { group: true }); const gr = plan(m); ok(gr.sheets.length && parts(gr).every((l) => new Set(l.map((id) => by(id).profile.t + by(id).material)).size === 1), 'grouped: one material and thickness on a sheet'); ok(gr.apart.some((x) => x.why === 'alone') && parts(gr).every((l) => l.length > 1), 'a part alone in its group keeps its own sheet');
  setup(m, { ...ALL, sameScale: true }); pack(m); ok(packed(shopOf(m.state)).some((s) => /^1:/.test(s.scaleText)) && m.state.sheetOpts?.length, 'one scale on a sheet'); m.undo(); m.undo();
  setup(m, { kinds: ['angle'] }); same(plan(m).sheets, [], 'one angle alone is not packed'); setup(m, { maxSize: [120, 100] }); ok(!plan(m).sheets.length && plan(m).apart.filter((x) => x.why === 'large').length > 3, 'the size limit');
  const o = JSON.parse(JSON.stringify(m.state)); m.change('n', (tx) => tx.setSheetRecord('annots', { sheet: 'shop:' + mk[1].partMark.get(ids.plain), own: ids.plain, kind: 'note', text: 'ask', view: 'part', off: [5, 5] })); setup(m, ALL);
  same(plan(m).apart.find((x) => x.mark === mk[1].partMark.get(ids.plain))?.why, 'edited', 'a part whose own sheet has a note keeps it'); ok(!o.annots, 'which it had not');
  m.change('lock', (tx) => tx.setLocked?.([ids.slots], true)); ok(plan(m).sheets.some((s) => s.parts.includes(ids.slots)), 'a locked part can be packed');
}

// ---- 5. undo, file, live, notes ----
{
  const { m, ids } = zoo(); setup(m, ALL); const s0 = JSON.stringify(shopOf(m.state)); pack(m); const s1 = JSON.stringify(shopOf(m.state)); m.undo(); same(JSON.stringify(shopOf(m.state)) === s0, true, 'one undo step'); m.redo(); same(JSON.stringify(shopOf(m.state)) === s1, true, 'and redo');
  const text = JSON.stringify(m.state), n = new Md.Model(); n.load(text); same(JSON.stringify(shopOf(n.state)) === s1, true, 'saved and opened, the same sheets'); same(n.state.partSheets, m.state.partSheets, 'the records are in the file');
  const { createLive } = await load('live.js'), { m: a } = zoo(), b = new Md.Model(JSON.parse(JSON.stringify(a.state))), A = createLive(() => a), B = createLive(() => b), wire = [];
  A.bind({ c: 1, on() {}, localChange: (s) => wire.push(s), undoStack: [], redoStack: [], pending: [], canUndo: () => false, canRedo: () => false });
  setup(a, { ...ALL, sameScale: true }); pack(a); setup(a, { ...ALL, order: 'size', perSheet: 4 }); pack(a);
  same(wire.map((w) => { const bad = B.validate(w.ops); B.apply(w.ops, 'remote'); return bad; }), wire.map(() => null), 'a colleague gets the packing'); same([b.state.partSheets, b.state.sheetSetup, b.state.sheetOpts], [a.state.partSheets, a.state.sheetSetup, a.state.sheetOpts], 'as it is'); same(JSON.stringify(shopOf(b.state)) === JSON.stringify(shopOf(a.state)), true, 'and has the same sheets');
  const r = m.state.partSheets[0], sid = 'parts:' + r.id, id = r.parts[0], view = Sp.viewId('part', { id });
  const dim = find(shopOf(m.state), sid).adjust.groups.find((g) => g.key.startsWith(view + '|')); ok(dim, 'a cell\'s dimensions can be picked');
  const at = (sh) => sh.adjust.groups.find((g) => g.key === dim.key);
  m.change('note', (tx) => { tx.setSheetRecord('annots', { sheet: sid, kind: 'note', text: 'grind smooth', view, off: [5, 5] }); tx.setSheetRecord('annots', { sheet: sid, kind: 'note', text: 'on the paper', pts: [[30, 30]] }); tx.setDimEdit({ sheet: sid, key: dim.key, shift: 3 }); });
  same(at(find(shopOf(m.state), sid)).shift, 3, 'a dimension of a cell is moved');
  setup(m, { ...ALL, order: 'size', perSheet: 3 }); pack(m); const nw = m.state.partSheets.find((x) => x.parts.includes(id));
  same([m.state.annots[0].sheet, at(find(shopOf(m.state), 'parts:' + nw.id)).shift], ['parts:' + nw.id, 3], 'packed again, a note and a moved dimension go with their part');
  for (const x of [...m.state.partSheets]) m.change('apart', (tx) => Ps.takeApart(tx, x.id, { state: m.state, marks: made(m.state)[1] }));
  const own = shopOf(m.state).find((s) => s.ids?.includes(id)); ok(!own.covers, 'taken apart'); same(m.state.annots.map((x) => [x.text, x.sheet.slice(0, 5), x.view || '']), [['grind smooth', 'shop:', 'part'], ['on the paper', 'parts', '']], 'a note is on its part\'s own drawing; one of the paper is about none of them, and is on no sheet'); ok(m.state.annots[0].sheet === own.id && m.state.annots[0].own === id, 'each on its part\'s');
  ok(!m.state.partSheets && !m.state.dimEdits && ids.plain, 'and no record is left behind');
}

// ---- 6. title blocks, files, copies ----
{
  const { m } = zoo(); setup(m, ALL); pack(m); const B = await load('title-block.js'), office = { block: B.builtinBlock('generic'), company: 'Example Steel', logo: null, fields: { client: 'Example client' } };
  const l = shopOf(m.state, { office, block: 'tpl:generic' }), s = packed(l)[0]; ok(texts(s.items).join('|').includes('Example client') && texts(s.items).includes(s.number), 'an office\'s title block, with the sheet\'s number');
  const { sheetDxf, sheetModel } = await load('dwgout.js'), { writeDwg } = await load('dwg/write.js'), dxf = sheetDxf(s, { title: s.title }).text; ok(/DIMENSION/.test(dxf) && dxf.includes('Small parts'), 'a DXF with dimensions'); ok(writeDwg(sheetModel(s, { title: s.title }), { version: 'AC1032' }).bytes.length > 1000, 'and a DWG');
  const { makeCopies } = await load('issue-copies.js'), list = Is.planIssue(l, [], [s.id], { date: 'x' }), c = await makeCopies(l, list, 1e7); ok(c.copies.size === 1, 'its issue keeps a copy');
  same(list[0].covers, s.covers, 'and says the marks on it'); const cln = JSON.parse(JSON.stringify(m.state)); cln.issues = list; const n = new Md.Model(); n.load(JSON.stringify(cln)); same(n.state.issues[0].covers, s.covers, 'which the file keeps');
}

// ---- 7. the paper and the scale of one sheet ----
{
  const m = sampleModel(), O = { sections: true, below: true, places: true, approval: true }, l0 = [...setOf(m.state, O), ...shopOf(m.state)], Ui = await load('part-sheets-ui.js'), seen = new Set();
  for (const s of l0) {
    if (seen.has(s.kind)) continue; seen.add(s.kind); if (!Ui.scalesOf(s).length) continue;
    const q = new Md.Model(JSON.parse(JSON.stringify(m.state))), again = () => find([...setOf(q.state, O), ...shopOf(q.state)], s.id);
    q.change('p', (tx) => tx.setSheetRecord('sheetOpts', { ...Ui.ownRecord(s), paper: 'A1' })); const p = again(); same([p.paper, p.w > s.w], ['A1', true], 'its own paper: ' + s.kind);
    const rest = [...setOf(q.state, O), ...shopOf(q.state)].filter((x) => x.id !== s.id && !(s.kind === 'field' && x.kind === 'field')); same(rest.filter((x) => x.w !== l0.find((y) => y.id === x.id)?.w).map((x) => x.id), [], 'and nobody else\'s: ' + s.kind);
    q.change('p', (tx) => tx.setSheetRecord('sheetOpts', { ...Ui.ownRecord(s), scale: { views: 200 } })); const c = again(); ok(c.hash !== s.hash && (c.scaleNotes || JSON.stringify(c.items).includes('200')), 'its own scale: ' + s.kind, JSON.stringify(c.scaleNotes));
    q.change('p', (tx) => tx.setSheetRecord('sheetOpts', { ...Ui.ownRecord(s), scale: { views: 0.5 } })); const f = again(); ok(f.scaleNotes?.[0]?.want === 0.5 && f.hash === s.hash, 'one that does not fit is said, and the sheet is as it was: ' + s.kind, JSON.stringify(f.scaleNotes));
    q.change('p', (tx) => tx.setSheetRecord('sheetOpts', Ui.ownRecord(s))); ok(!q.state.sheetOpts && again().hash === s.hash, 'none again: ' + s.kind);
  }
  ok(['plan', 'elevation', 'approval', 'anchor', 'field', 'assembly', 'shop'].every((k) => seen.has(k)), 'every kind of sheet tried', [...seen].join());
  const z = zoo().m; setup(z, ALL); pack(z); const id = z.state.partSheets[0].id; z.change('p', (tx) => tx.setSheetRecord('sheetOpts', { sheet: 'parts:' + id, paper: 'A2', scale: { views: 5 } })); const l = shopOf(z.state), s = find(l, 'parts:' + id); same(s.paper, 'A2', 'a packed sheet too'); ok(s.cells.some((c) => c?.n === 5), 'and its scale');
  const pdf = Buffer.from((await toPdf(l, { title: 't' })).bytes).toString('latin1'), boxes = [...pdf.matchAll(/\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)/g)].map((q) => Math.round(q[1] / 72 * 25.4)); ok(boxes.includes(594) && boxes.includes(420), 'one PDF with both papers', [...new Set(boxes)].join());
  same(['12', '1:12', '1 : 2.5', '1 1/2" = 1\'', '3/4"=1\'', 'x', '0', '1:0'].map(Ui.scaleOf), [12, 12, 2.5, 8, 16, null, null, null], 'a scale as it is typed');
  same(Ui.ownRecord({ id: 'shop:br1:t2', kind: 'shop', template: {}, partId: 'm3' }), { sheet: 'shop:br1', own: 'm3' }, 'a template goes with its part'); same(Ui.ownRecord({ id: 'field:2', kind: 'field' }), { sheet: 'field:1' }, 'and the field pages together');
  same(Is.laterRev('B', 'AA') + Is.laterRev('', 'A') + Is.laterRev('C', 'B'), 'AAAC', 'the later revision');
  const bad = { partSheets: [{ id: 'y1', number: 'S-01', parts: ['m1', 5, 'm1'], forms: { m1: 'x', m2: '0123456789ABCDEF' }, cols: 1e9 }] }, cl = St.SHEET_LISTS.partSheets.clean(bad.partSheets[0]); ok(cl === null || (!cl.forms && cl.cols === undefined), 'a damaged record is cleaned', JSON.stringify(cl));
}

// ---- 8. the models of the examples, and a large one's time ----
for (const name of ['arena-roof', 'frame-live-load']) {
  const m = showcase(name); setup(m, { ...ALL, maxSize: [2000, 900], minScale: 25, perSheet: 4 }); const t0 = performance.now(), p = pack(m), marks = made(m.state)[1], l = shopOf(m.state).filter((s) => !s.template);
  same(l.flatMap((s) => s.covers || [s.mark]).sort(), marks.parts.filter((r) => l.some((s) => (s.covers || [s.mark]).includes(r.mark))).map((r) => r.mark).sort(), 'every part once: ' + name); ok(p.sheets.length > 0 && performance.now() - t0 < 20000, 'packed in time: ' + name);
}

console.log(`${pass} ok, ${fail} failed`);
if (fail) process.exit(1);
