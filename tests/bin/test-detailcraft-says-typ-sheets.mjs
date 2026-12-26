#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-says-typ-sheets.mjs: alike welds said once (weld-typ.js), what goes from one sheet to the next. A symbol changed, moved or hidden on the sheet of symbols A-<mark> W is drawn so and stays
 * on its page; the assembly sheet names that sheet also when its notes are elsewhere; no two arrows of a view point at one place unless their marks tell them apart; no leader of a lettered section
 * runs over words; a changed symbol has room for its words; equal pieces whose welds have another class or treatment are said.
 *   node tests/bin/test-detailcraft-says-typ-sheets.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { sheetModels } from '../lib/sheet-models.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), text = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8')), I = await load('i18n.js'), EN = text('en'), speak = (l) => I.init({ strings: l === 'en' ? EN : { ...EN, ...text(l) }, locale: l });
speak('en');
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), { markOpts } = await load('mark-rules.js'), D = await load('drawings.js'), W = await load('weld-typ.js'), { itemBox, strokes, through, itemsOf, markOffset, placeMark, frameOf } = await load('sheet-moves.js'), { formOf } = await load('weld-symbol.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; if (fail < 40) console.log('  FAIL ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': ' + JSON.stringify(a) + ' not ' + JSON.stringify(b));
const SAY = { sheetGen: 3, says: ['typ'] }, model = (fn) => { const m = new Md.Model(Md.starterState('x')); m.change('made', fn); m.change('s', (tx) => tx.setSheetSetup(SAY)); return m; };
const look = (m) => { const built = build(m.state); return { state: m.state, built, marks: Mk.markParts(built, markOpts(m.state)) }; }, set = (m, o = {}, x = look(m)) => D.drawingSet(m.state, x.built, x.marks, { date: '2026-12-25', ...o }).sheets, isAsm = (s) => /^assembly:/.test(s.id);
const words = (s, key) => s.items.filter((q) => q.mk === key && q.k === 'text').map((q) => q.s), welds = (s) => s.marks.filter((q) => q.kind === 'weld'), all = (s) => s.items.filter((q) => q.k === 'text').map((q) => q.s).join(' '), TIMES = /(?:TYP|TÍP)\. \((\d+)\)/;

// ---- 1. the sheet of symbols: a beam with stiffeners of many thicknesses and fillets, on a small paper ----
const many = (n = 24, kinds = 12) => model((tx) => { const b = tx.addMember({ type: 'beam', profile: 'W16x36', position: 'top', start: [0, 0, 0], end: [n * 100 + 200, 0, 0] }); for (let i = 0; i < n; i++) { const x = 150 + 100 * i, y = i % 2 ? -44 : 44; tx.addMember({ type: 'plate', profile: 'PL' + [10, 12, 14, 16, 18][i % kinds % 5] + 'x80', position: 'middle', start: [x, y, -390], end: [x, y, -12], attach: b, weld: [5, 6, 8, 10, 12][Math.floor(i % kinds / 5)] }); } });
{
  const m = many(), A4 = { paper: 'A4' }, page = (id) => set(m, A4).find((s) => s.id === id), pages = (l) => l.filter((s) => /:r7\d*$/.test(s.id)), rec = (sheet, key, x) => m.change('e', (tx) => tx.setSheetRecord('sheetEdits', { sheet, own: m.state.members[0].id, kind: 'weld', key, ...x }));
  const first = set(m, A4), W0 = pages(first); ok(W0.length > 0 && W0.flatMap(welds).some((q) => q.stands.length > 1), 'it has a sheet of symbols, some of them for several welds'); const total = (l) => l.filter(isAsm).flatMap(welds).reduce((n, q) => n + q.stands.length, 0), T0 = total(first);
  const { built } = look(m), formNow = (id) => formOf(built.welds.filter((w) => D.weldId(w) === id)); let tried = 0;
  for (const s of W0) for (const q of welds(s)) {   // each symbol of it, one at a time
    if (tried++ > 5) break;
    const n = q.stands.length, other = { arrow: { type: 'fillet', size: 9 }, other: { type: 'fillet', size: 9 }, tail: 'WPS-3' };
    for (const x of [{ tail: 'WPS-3' }, { over: other, was: formNow(q.id) }]) {
      rec(s.id, q.key, x); const l = set(m, A4), p = l.find((z) => z.id === s.id), k = welds(p).find((z) => z.key === q.key), said = k && words(p, k.key), tag = s.id + ' ' + q.key + ' ' + JSON.stringify(x);
      ok(k && k.stands.length === 1, tag + ': a symbol of its own'); ok(said?.includes('WPS-3') && (!x.over || said.filter((z) => z === '9').length === 2), tag + ': it says what was put in: ' + said); eq(l.filter(isAsm).flatMap((z) => z.orphans || []), [], tag + ': nothing left over');
      eq(total(l), T0, tag + ': every weld still said once'); if (n > 1) ok(l.filter(isAsm).flatMap((z) => welds(z).map((o) => [z, o])).some(([z, o]) => o.key !== q.key && o.stands.length === n - 1 && !words(z, o.key).includes('9')), tag + ': the others keep theirs');
      const lines = p.items.filter((z) => z.mk === q.key), away = p.items.filter((z) => z.k === 'text' && z.mk !== q.key).map(itemBox); ok(k && lines.every((z) => { const b = itemBox(z); return b.x0 > 9.9 && b.x1 < p.w - 9.9 && b.y0 > 9.9 && !(z.k === 'text' && away.some((o) => b.x0 < o.x1 && b.x1 > o.x0 && b.y0 < o.y1 && b.y1 > o.y0)); }), tag + ': clear of the other words, in the frame');
      if (x.over) { ok(all(p).includes(EN['typ.own']), tag + ': its words send to the symbol, not to the size of the model'); const asm = l.filter((z) => isAsm(z)).map(all).join(' '); ok(/as its symbol on sheet A-\S+ W says/.test(asm), tag + ': and so do the notes of the assembly'); }
      m.undo();
    }
    if (tried < 3) {
      const at = itemBox(first.find((z) => z.id === s.id).items.find((z) => z.mk === q.key)); rec(s.id, q.key, { d: [20, -3] }); let p = page(s.id), k = welds(p).find((z) => z.key === q.key); ok(k && k.stands.length === n, q.key + ' moved: it still stands for all'); eq((p.orphans || []).length, 0, q.key + ' moved: nothing left over');
      const b = itemBox(p.items.find((z) => z.mk === q.key)); ok(b.x0 - at.x0 > 15, q.key + ': it is where it was put'); m.undo();
      m.change('h', (tx) => { for (const key of q.stands) tx.setSheetRecord('sheetEdits', { sheet: s.id, own: m.state.members[0].id, kind: 'weld', key, hide: true }); }); const l = set(m, A4); p = l.find((z) => z.id === s.id); ok(!p.items.some((z) => q.stands.includes(z.mk)), q.key + ' hidden: gone'); ok(!l.filter(isAsm).some((z) => welds(z).some((o) => o.stands.some((v) => q.stands.map((g) => g.split('|').slice(2).join('|')).includes(v.split('|').slice(2).join('|'))))), q.key + ' hidden: not back on another sheet'); eq(l.filter(isAsm).flatMap((z) => z.orphans || []), [], q.key + ' hidden: nothing left over'); m.undo();
    }
  }
  { // moved on the screen, and once more from where it is: the place it is asked for is the place it says it has
    const s = W0[0], q = welds(s)[0], its = itemsOf(s, q.key), d0 = markOffset(its, q.tip, 'weld'), once = placeMark(its, q.tip, 'weld', [20, -3], frameOf(s)), again = placeMark(once, q.tip, 'weld', [25, 4], frameOf(s)), near = (a, b) => !!a && Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.01;
    ok(near(d0, [0, 0]) && near(markOffset(once, q.tip, 'weld'), [20, -3]) && near(markOffset(again, q.tip, 'weld'), [25, 4]), 'a symbol without an arrow says where it is: ' + JSON.stringify([d0, markOffset(once, q.tip, 'weld'), markOffset(again, q.tip, 'weld')])); ok(again.every((z, i) => Math.abs(itemBox(z).x0 - itemBox(its[i]).x0 - 25) < 0.01), 'and all of it goes along');
  }
  // a change stays when others make the sheet longer or shorter, and in a saved file
  const s = W0[0], q = welds(s).find((z) => z.stands.length > 1) || welds(s)[0]; rec(s.id, q.key, { tail: 'WPS-3' }); const back = new Md.Model(Md.readModel(m.toJSON()).state); ok(words(set(back, A4).find((z) => z.id === s.id), q.key).includes('WPS-3'), 'saved and read back');
  const big = set(m, { paper: 'A1' }), p = big.find((z) => z.id === s.id); ok(p && words(p, q.key).includes('WPS-3') && !(p.orphans || []).length, 'on a large paper the changed one is still on that sheet'); m.undo();
  // on the second page: it stays there, and a page that is named by nobody makes no sheet
  const two = many(60, 25), l2 = set(two, A4), P = pages(l2); ok(P.length > 1, 'two pages of symbols'); if (P.length > 1) { const z = P[1], k = welds(z)[1] || welds(z)[0]; two.change('e', (tx) => tx.setSheetRecord('sheetEdits', { sheet: z.id, own: two.state.members[0].id, kind: 'weld', key: k.key, tail: 'WPS-3' })); const now = set(two, A4), at = now.find((o) => o.id === z.id); ok(at && words(at, k.key).includes('WPS-3'), 'changed on the second page: drawn there'); eq(now.filter(isAsm).flatMap((o) => o.orphans || []), [], 'nothing left over'); const lone = set(two, { paper: 'A0' }), there = lone.find((o) => o.id === z.id); ok(there && words(there, k.key).includes('WPS-3'), 'and there when the first page is not needed'); }
  two.change('e', (tx) => tx.setSheetRecord('sheetEdits', { sheet: 'assembly:B1:r7999', own: two.state.members[0].id, kind: 'weld', key: 'weld||nobody', tail: 'x' })); ok(!set(two, A4).some((o) => /r7999/.test(o.id)), 'a page of a weld that is not there makes no sheet');
}

// ---- 2. the assembly sheet names the sheet of its other symbols, wherever its notes are ----
const models = await sheetModels(load); for (const m of Object.values(models)) m.change('s', (tx) => tx.setSheetSetup(SAY));
for (const l of ['es-MX', 'en']) for (const [name, m] of [['shed', models.shed], ['many', many()]]) {
  speak(l); const L = set(m, { paper: 'A4' }); let n = 0, apart = 0;
  for (const s of L.filter((q) => /^assembly:.*:r7$/.test(q.id))) { const id = s.id.replace(/:r7$/, ''), own = L.find((q) => q.id === id), more = L.find((q) => q.id === id + ':r3'), no = W.weldsNo(id.slice(9)); n++; apart += more ? 1 : 0; ok(all(own).includes(no), name + ' ' + l + ': ' + own.number + ' names ' + no); ok(!more || !all(more).includes(no), name + ' ' + l + ': its notes do not say "here" of another sheet'); }
  ok(n > 0, name + ' ' + l + ': there are sheets of symbols: ' + n); if (name === 'shed') ok(apart > 0, 'with notes on a sheet of their own too');
}
speak('en');

// ---- 3. two arrows at one place: only where the marks tell them apart; and no leader of a section over words ----
let arrows = 0, shared = 0; const lone = new Set();
for (const [name, o] of [['joint frame', { paper: 'A3', sections: true }], ['joint frame', { paper: 'A3' }], ['joint frame', { paper: 'A2', sections: true, layout: 'stacked' }], ['shed', { paper: 'A3', sections: true }], ['truss with gussets', { paper: 'A3' }], ['sloped beams', { paper: 'A4' }]]) for (const s of set(models[name], o).filter((q) => isAsm(q) && !/:r7/.test(q.id))) {
  const l = welds(s).filter((q) => q.stands); arrows += l.length;
  l.forEach((a, i) => { for (const b of l.slice(i + 1)) if (a.view === b.view && Math.hypot(a.tip[0] - b.tip[0], a.tip[1] - b.tip[1]) < 1.5) { shared++; lone.add(name + JSON.stringify(o) + s.id + b.key); ok(a.typ && b.typ && a.typ !== b.typ, name + ' ' + JSON.stringify(o) + ' ' + s.id + ': "' + words(s, a.key) + '" and "' + words(s, b.key) + '" at one point'); } });
  for (const q of l.filter((z) => /^sec:/.test(z.view))) { const lead = s.items.find((z) => z.mk === q.key && z.k === 'path' && !z.closed), over = s.items.find((z) => z.k === 'text' && z.mk !== q.key && strokes(lead).some(([p, r]) => through(p, r, itemBox(z)))); ok(!over, name + ' ' + JSON.stringify(o) + ' ' + s.id + ': the leader of "' + words(s, q.key) + '" runs over "' + over?.s + '"'); }
}
ok(arrows > 120 && lone.size < arrows / 6, arrows + ' arrows, ' + lone.size + ' at a place of another one');
{ // by hand: a stiffener with 5 mm to the web and the bottom flange (454 mm) and 8 mm to the top flange (72 mm): each arrow at its own
  const s = set(models['joint frame'], { paper: 'A3' }).find((q) => q.id === 'assembly:ST1'), l = welds(s).filter((q) => /^p22 TYP/.test(q.typ)), at = (n) => l.find((q) => words(s, q.key).includes(String(n)))?.tip; ok(at(5) && at(8) && at(8)[1] - at(5)[1] > 3, 'the 8 mm of p22 at the top, the 5 mm lower on the web: ' + JSON.stringify([at(5), at(8)]));
  const seam = (...l) => l.map((length) => ({ length })), got = (l, L) => W.surely(seam(...l), L).map((q) => q.length);
  eq(got([191, 191, 36, 36, 36, 36], 454), [191, 191], '454 has both of 191, and two of 36 that nobody can name'); eq(got([191, 191, 36, 36, 36, 36], 72), [], '72: two of four'); eq(got([354.4, 354.4, 72.3, 70, 70, 70, 70], 280), [70, 70, 70, 70], '280: the four of 70'); eq(got([180.3], 361), [180.3], 'one line for both sides'); eq(got([1186, 1186, 1054], 1186), [], 'one of two'); eq(got([100, 50], 999), [], 'no way of making it up'); eq(got([], 100), [], 'no seam');
}

// ---- 4. words put in by a person have their room: nothing under them that was not there ----
for (const [name, mark] of [['shed, tapered', 'P1'], ['shed, tapered', 'P2'], ['shed', 'C1']]) {
  const m = models[name], s0 = set(m, { paper: 'A4' }).find((q) => q.id === 'assembly:' + mark), q0 = s0 && welds(s0)[0]; if (!q0) continue;
  for (const q of welds(s0).slice(0, 3)) { m.change('e', (tx) => tx.setSheetRecord('sheetEdits', { sheet: s0.id, own: s0.own, kind: 'weld', key: q.key, tail: 'WPS-3' })); const s = set(m, { paper: 'A4' }).find((z) => z.id === s0.id), k = welds(s).find((z) => words(s, z.key).includes('WPS-3')), tag = name + ' ' + mark + ' ' + q.key; ok(k, tag + ': drawn'); if (k) {
    const its = s.items.filter((z) => z.mk === k.key), lead = its.find((z) => z.k === 'path' && !z.closed), txt = s.items.filter((z) => z.k === 'text' && z.mk !== k.key), tail = itemBox(its.find((z) => z.s === 'WPS-3')); const over = txt.find((z) => strokes(lead).some(([p, r]) => through(p, r, itemBox(z)))); ok(!over, tag + ': its leader over "' + over?.s + '"');
    const line = s.items.find((z) => z.k === 'path' && z.mk !== k.key && strokes(z).some(([p, r]) => through(p, r, tail))); ok(!line, tag + ': a line under its words'); } m.undo(); }
}

// ---- 5. equal pieces with another class or treatment ----
{
  const m = models.shed, x = look(m), row = x.marks.assemblies.find((a) => a.ids.length > 1 && x.built.welds.some((w) => w.between.includes(a.ids[0]))), sheet = () => all(set(m).find((s) => s.id === 'assembly:' + row.mark)), more = () => set(m).filter((s) => s.id.startsWith('assembly:' + row.mark)).map(all).join(' '), say = (n) => new RegExp(n + ' of the ' + row.ids.length + ' pieces ' + row.mark + ' ');
  ok(!/of the \d+ pieces/.test(more()), 'all alike: nothing said'); m.change('q', (tx) => tx.setWeldOverride('asm', row.ids[1], { cls: 'B', treatment: 'Ground flush' })); ok(say(1).test(more()), 'one of ' + row.mark + ' has a class and a treatment: said'); m.undo(); ok(!/of the \d+ pieces/.test(more()), 'undone');
}
{ // two welds alike in all but the filler metal said for one of them: two symbols, and a note that says which
  const m = many(8, 1), b = m.state.members[0].id, count = () => set(m).filter(isAsm).flatMap((s) => welds(s)).length; eq(count(), 1, 'eight alike: one symbol');
  const HW = await load('hand-welds.js'), bt = build(m.state), beam = bt.byId.get(b); m.change('w', (tx) => { for (const p of m.state.members.slice(1)) tx.updateMember(p.id, { weld: null }); for (const p of m.state.members.slice(1)) { const s = HW.seams(bt.byId.get(p.id), beam, { memberOf: (k) => m.member(k) })[0]; tx.addWeld({ on: [p.id, b], at: s.at, type: 'fillet', size: 6, sides: 'both' }); } });
  const n0 = count(), id = m.state.welds[3].id; m.change('f', (tx) => tx.setWeldOverride('weld', id, { fill: 'E8018-C3' })); eq(count(), n0 + 1, 'another filler metal for one: a symbol more'); const said = set(m).filter(isAsm).map(all).join(' '); ok(/filler metal E8018-C3/.test(said), 'and a note says which: ' + said.slice(-400));
}
console.log((fail ? 'FAILED ' : 'ok ') + pass + ' passed, ' + fail + ' failed; ' + arrows + ' arrows'); process.exit(fail ? 1 : 0);
