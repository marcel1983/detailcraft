#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-steel-sheets-more.mjs: the levels in the table of places name their grids and no heading says start or end of the member; shop bolts of more than one kind say where on the
 * piece they go, also in a mark that stands for pieces with them swapped; an older project with anything issued keeps its marks until told; notes clear of the title block on a small sheet;
 * plate names rounded everywhere; the sheet of a leaning plate named; the words of a view of a piece that lies turned over.   node tests/bin/test-detailcraft-steel-sheets-more.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { sheetModels } from '../lib/sheet-models.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), text = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8')), I = await load('i18n.js'), EN = text('en'), speak = (l) => I.init({ strings: l === 'en' ? EN : { ...EN, ...text(l) }, locale: l });
speak('en');
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), { markOpts } = await load('mark-rules.js'), D = await load('drawings.js'), Sh = await load('shop.js'), Ui = await load('sheet-gen-ui.js'), { keptFrom } = await load('kept-marks.js'), { textWidth } = await load('pdf.js'), B = await load('sheet-bolts.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': ' + JSON.stringify(a) + ' not ' + JSON.stringify(b));
const fresh = (fn) => { const m = new Md.Model(Md.starterState('x')); m.change('made', fn); return m; }, on = (m) => { m.change('on', (tx) => tx.setSheetSetup({ sheetGen: 2 })); return m; };
const look = (m) => { const built = build(m.state); return { state: m.state, built, marks: Mk.markParts(built, markOpts(m.state)) }; };
const sheets = (m, o = {}, x = look(m)) => D.drawingSet(m.state, x.built, x.marks, { date: '2026-12-24', places: true, sections: true, ...o }).sheets, shop = (m, o = {}, x = look(m)) => Sh.shopSet(x.built, x.marks, { state: m.state, date: '2026-12-24', model: 'm', ...o }).sheets;
const words = (s) => s.items.filter((q) => q.k === 'text').map((q) => q.s), asm = (l, mark) => l.filter((s) => s.id === 'assembly:' + mark || s.id.startsWith('assembly:' + mark + ':'));

// ---- 1. the levels of a beam that slopes ----
{
  const beam = (rev) => fresh((tx) => { const a = [0, 0, 4600], b = [0, 6000, 5300]; tx.addMember({ type: 'beam', profile: 'W16x36', start: rev ? b : a, end: rev ? a : b, position: 'middle' }); }), names = (m) => { const g = m.state.grids.y; return [g[0].label, g[1].label]; };
  for (const lang of ['en', 'es-MX', 'es-ES']) {
    speak(lang); const T = lang === 'en' ? EN : text(lang); ok(!/inici|fin\b|final|start|end/i.test(T['sheet.places.from-name'] + ' ' + T['sheet.places.to-name']), lang + ': the headings speak of no start or end');
    for (const rev of [false, true]) {
      const m = beam(rev), [A, B1] = names(m), old = words(asm(sheets(m), 'B1')[0]), now = words(asm(sheets(on(m)), 'B1')[0]);
      ok(now.includes('+4600 (' + A + ')') && now.includes('+5300 (' + B1 + ')'), lang + ', drawn from ' + (rev ? B1 : A) + ': each level names its grid: ' + now.filter((q) => /^\+/.test(q)));
      ok(!now.includes(T['sheet.places.from']) || lang === 'en', lang + ': the newer way has the newer heading');
      eq(old.includes(T['sheet.places.from-name']), rev || lang === 'en', lang + ', the older way: the heading changes only where the levels had to');
    }
  }
  speak('en'); const flat = on(fresh((tx) => tx.addMember({ type: 'beam', profile: 'W16x36', start: [0, 0, 4000], end: [0, 6000, 4000] }))); ok(words(asm(sheets(flat), 'B1')[0]).filter((q) => q === '+4000').length === 2, 'a level beam needs no more');
  const l = words(asm(sheets(on(fresh((tx) => { tx.addMember({ type: 'beam', profile: 'W16x36', start: [6000, 6000, 5000], end: [0, 0, 4000] }); }))), 'B1')[0]).filter((q) => /^\+/.test(q)); ok(l.every((q) => /^\+\d+ \(\w+\/\w+\)$/.test(q)) && l.length === 2, 'an oblique one: ' + l);
}
// ---- 2. which end takes which bolt ----
const ends = (list) => fresh((tx) => list.forEach(([gs, ge, back], k) => {
  const y = 8000 * k, g = [0, 6000].map((x) => tx.addMember({ type: 'beam', profile: 'W21x50', start: [x, y - 2500, 4000], end: [x, y + 2500, 4000], position: 'top' })), p = [[0, y, 4000], [6000, y, 4000]], m = tx.addMember({ type: 'beam', profile: 'W14x22', start: p[back ? 1 : 0], end: p[back ? 0 : 1], position: 'top' });
  tx.addHole(m, { face: 'web', x: back ? 5964.348 - 1500 : 1500, y: 0, d: 22 }); tx.addConnection({ type: 'clipangle', beam: m, end: back ? 'end' : 'start', column: g[0], params: { grade: gs } }); tx.addConnection({ type: 'clipangle', beam: m, end: back ? 'start' : 'end', column: g[1], params: { grade: ge } });
}));
const beams = (x) => x.state.members.filter((q) => q.profile === 'W14x22').map((q) => x.marks.asmMark.get(q.id)), a = 'A325', b = 'A490', SHOP = /^\s*(\d+) x bolt .* (A\d+) .*fitted in the shop\)\s+at (\d+)( from the left)?/, whole = (l) => l.reduce((out, q) => { if (/^\s*\d+ x |^[A-Z\d]/.test(q) || !out.length) out.push(q); else out[out.length - 1] += ' ' + q.trim(); return out; }, []), said = (l) => whole(l).map((q) => SHOP.exec(q)).filter(Boolean).map((q) => [q[2], +q[3] < 3000 ? 'left' : 'right']);
{
  const m = on(ends([[a, b], [b, a]])), x = look(m), l = sheets(m, {}, x), [p, q] = beams(x); ok(p !== q, 'two marks'); const [s, r] = [p, q].map((k) => said(asm(l, k).flatMap(words)));
  eq(s.sort(), [[a, 'left'], [b, 'right']], p + ' says which end has which'); eq(r.sort(), [[a, 'right'], [b, 'left']], q + ' the other way about');
  const st = sheets(m, { stacked: true }, x); eq(said(asm(st, p).flatMap(words)).sort(), s, 'and on the stacked views');
  const old = ends([[a, b], [b, a]]); ok(!sheets(old).flatMap(words).some((w) => /left end of the front view\b.*A\d|shop\).*from the left/.test(w)), 'the older way as it was');
  ok(!sheets(on(ends([[a, a]]))).flatMap(words).some((w) => /shop\) *at /.test(w)), 'bolts of one kind: nothing more to say');
  // the same beam drawn from its other end is the same piece and says the same
  const t = on(ends([[a, b], [a, b, true]])), y = look(t); eq(new Set(beams(y)).size, 1, 'drawn from either end: one mark'); eq(said(asm(sheets(t, {}, y), beams(y)[0]).flatMap(words)).sort(), s, 'and one list'); eq(B.boltGroups({ ...y, gen: true }, y.marks.assemblies.find((r2) => r2.mark === beams(y)[0])).length, 1, 'not two groups');
  // one mark issued for both
  const h = ends([[a, b], [b, a, true]]), z = look(ends([[a, a], [a, a, true]])); h.change('i', (tx) => { tx.addIssues([{ sheet: 'assembly:B1', number: 'A-B1', rev: 'A', date: '2026-12-01', hash: '00000000', note: '' }]); tx.keepMarks(keptFrom(z.marks, [])); }); on(h);
  const w = look(h); eq(new Set(beams(w)).size, 1, 'issued: one mark for both'); const both = said(asm(sheets(h, {}, w), beams(w)[0]).flatMap(words)); eq([...both].sort(), [[a, 'left'], [a, 'right'], [b, 'left'], [b, 'right']], 'and its sheet says by place which has which');
}
{ // at one end, over and under each other
  const m = on(fresh((tx) => { const c = tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 6000] }); const p = [100, 160].map((x) => [x, 0]); void c; const f = tx.addMember({ type: 'beam', profile: 'W14x22', start: [300, 0, 4000], end: [5000, 0, 4000], position: 'middle' });
    void p; tx.addConnection({ type: 'endplate', beam: f, end: 'start', column: c, params: {} }); })), x = look(m), main = x.built.parts.find((q) => q.profileName === 'W14x22'), marks = x.marks, W = await load('bolt-where.js'), { toWorld } = await load('geom.js');
  // two made-up bolts through the web, one over the other: the middle of the holes is what counts
  const at = (px, u, v) => toWorld(main.frame, px, u, v, main.voff || 0), bolt = (grade) => ({ kind: 'BOLT', d: 20, length: 50, grade, shop: true }), p = bolt(a), q = bolt(b), w = W.whereOf({ built: x.built, marks }, main.id, () => ({ face: false, x0: 0 })); void at;
  const say = (u, v) => w.lines([p, q], new Map([[p, u], [q, v]])).map((r) => r.text);
  eq(say([100, 0, 50], [900, 0, 50]), ['at 100 from the left end of the front view', 'at 900 from the left end of the front view'], 'along');
  eq(say([100, 0, 50], [100, 0, -50]), ['at 100 from the left end of the front view, +50 from its center line (+ up)', 'at 100 from the left end of the front view, −50 from its center line (+ up)'], 'one over the other');
  ok(say([100, 40, 50], [100, -40, 50]).every((r, i) => r.endsWith((i ? '−' : '+') + '40 from its middle (+ away from you)')), 'one behind the other'); eq(W.whereOf({ built: x.built, marks }, main.id, null).lines([p], new Map([[p, [0, 0, 0]]])).length, 1, 'a sheet without such a view');
}
// ---- 3. marks of an older project with something issued ----
{
  const two = () => fresh((tx) => [a, b].forEach((grade, k) => { const y = 8000 * k, g = tx.addMember({ type: 'beam', profile: 'W21x50', start: [0, y - 2500, 4000], end: [0, y + 2500, 4000], position: 'top' }), q = tx.addMember({ type: 'beam', profile: 'W14x22', start: [0, y, 4000], end: [4000, y, 4000], position: 'top' }); tx.addConnection({ type: 'clipangle', beam: q, end: 'start', column: g, params: { grade } }); }));
  const issue = (sheet) => ({ sheet, number: 'x', rev: 'A', date: '2026-12-01', hash: '00000000', note: '' });
  eq(new Set(beams(look(two()))).size, 2, 'nothing issued: two marks');
  for (const [what, sheet, kept] of [['a plan', 'plan:Level 1', 0], ['a site detail', 'field:J1', 0], ['a part drawing', 'shop:b1', 0], ['a part drawing, its mark kept', 'shop:b1', 1], ['an assembly', 'assembly:B1', 0]]) {
    const m = two(); m.change('i', (tx) => { tx.addIssues([issue(sheet)]); if (kept) tx.keepMarks(keptFrom(look(m).marks, []).filter((k) => k.id.startsWith('part:'))); });
    const x = look(m); eq(beams(x), ['B1', 'B1'], what + ' was issued: the mark stays on both'); eq(x.marks.unlike?.length, 1, what + ': and it is told');
    // the newer way of writing the sheets does not split it either
    const next = { ...m.state, sheetSetup: { v: 1, sheetGen: 2 } }, stay = Ui.steady(x, next); m.change('go', (tx) => { tx.setSheetSetup({ sheetGen: 2 }); tx.keepMarks(stay); }); const y = look(m); eq([beams(y), y.marks.unlike?.length], [['B1', 'B1'], 1], what + ': nor when the sheets are updated');
    m.change('own', (tx) => tx.setNumbering({ shopBolts: true })); eq(new Set(beams(look(m))).size, 2, what + ': until it is asked for');
  }
  // a new project: a part drawing issued first does not put two pieces under one mark, nor does the way back
  const n = on(two()), was = beams(look(n)); n.change('i', (tx) => tx.addIssues([issue('shop:b1')])); eq(beams(look(n)), was, 'a new project: issuing changes no mark');
  const x = look(n), { sheetSetup, ...back } = n.state, stay = Ui.steady(x, back); void sheetSetup; n.change('back', (tx) => { tx.setSheetSetup({ sheetGen: null }); tx.keepMarks(stay); }); eq(beams(look(n)), was, 'nor does writing its sheets the older way');
  eq(Ui.steady(look(two()), two().state), [], 'nothing issued: nothing is kept'); ok(Ui.heldMarks({}, look((() => { const m = two(); m.change('i', (tx) => tx.addIssues([issue('plan:Level 1')])); return m; })()).marks).some((k) => k.id === 'asm:B1' && k.ids.length === 2), 'the next issue keeps it');
  // issued apart, they stay apart, and that can be told
  const s = two(); s.change('own', (tx) => { tx.setNumbering({ shopBolts: true }); tx.addIssues([issue('assembly:B1'), issue('assembly:B2')]); tx.keepMarks(keptFrom(look(s).marks, [])); }); const apart = look((s.change('k', (tx) => { tx.keepMarks(keptFrom(look(s).marks, [])); tx.setNumbering({ shopBolts: false }); }), s)); eq([beams(apart), apart.marks.unlike], [['B1', 'B2'], undefined], 'marks issued apart do not come together again');
}
// ---- 4. a small sheet: notes, and what a view of a turned piece is called ----
const models = await sheetModels(load);
for (const lang of ['en', 'es-MX']) {
  speak(lang); const T = lang === 'en' ? EN : text(lang); let apart = 0;
  for (const name of ['shed', 'shed, tapered', 'sloped beams', 'girders, clipangle', 'brace']) for (const s of sheets(on(models[name]), { paper: 'A4' }).filter((q) => q.kind === 'assembly')) {
    if (/ N$/.test(s.number)) apart++;
    const head = s.items.find((i) => i.k === 'text' && i.s === T['sheet.notes']), low = head ? s.items.filter((i) => i.k === 'text' && Math.abs(i.x - head.x) < 3.2 && i.h === 2.1 && i.y < 51.2 && i.y > 12 && i.x > s.w - 175) : []; ok(!low.length, lang + ' ' + name + ' ' + s.number + ': a note over the title block: ' + low.slice(0, 1).map((i) => i.s));
  }
  ok(apart > 0, lang + ': notes without room have a sheet of their own');
  const l = sheets(models.shed), off = l.filter((s) => / V$/.test(s.number)); ok(off.length > 0, 'some true views are on a sheet of their own'); for (const s of off) ok(words(l.find((q) => q.number === s.number.slice(0, -2))).join(' ').includes(s.number), lang + ': ' + s.number.slice(0, -2) + ' says that the view is on ' + s.number);
  const t = asm(sheets(on(models['truss of tees'])), 'B1').flatMap(words); ok(t.some((q) => q.includes(T['turned.second'])), lang + ': the view from above of a piece that lies turned over says so');
  for (const s of shop(on(models['joint frame']), { paper: 'A4' })) { const out = s.items.filter((i) => i.k === 'text' && !i.rot && (i.y < 5 || (i.align || 'left') === 'left' && i.x + textWidth(i.s, i.h, i.bold) > s.w - 5)); ok(!out.length, lang + ' ' + s.number + ' on A4: text off the paper ' + out.slice(0, 1).map((i) => i.s)); }
}
speak('en');
// ---- 5. a plate's name everywhere ----
{
  const m = fresh((tx) => tx.addMember({ type: 'plate', profile: 'PL9.525x205.42', start: [0, 3000, 0], end: [500, 3000, 0] })), raw = (l) => l.flatMap(words).filter((q) => /9\.52|205\.42|9\.53/.test(q)); ok(raw(sheets(m)).length > 0, 'the older way as it was');
  on(m); for (const units of ['mm', 'ftin']) { const l = [...sheets(m, { dims: { units } }), ...shop(m, { dims: { units } })]; eq(raw(l), [], units + ': the plate\'s name is rounded on every sheet'); if (units === 'ftin') ok(!l.flatMap(words).some((q) => /PL9/.test(q)), 'and in inches'); }
}
console.log('detailcraft steel sheets, more: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
