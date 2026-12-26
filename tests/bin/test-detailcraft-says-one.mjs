#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-says-one.mjs: the word 'one' of what the sheets say (app/one-flange.js): the heights of a beam's holes from one flange, each group with its own row. By hand, and then every hole of made-up
 * beams looked for on the paper (lib/height-check.mjs): copes, sloped and skewed ends, left and right hand, channel, angle, tube, both layouts, three papers, with sections, from either flange, in two
 * languages. Then: sheets without the word as they were, the file, undo, live sharing, merge, copy for 0.10, issued sheets, dimensions a person moved.   node tests/bin/test-detailcraft-says-one.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { heightModels } from '../lib/height-models.mjs';
import { heightCheck } from '../lib/height-check.mjs';
import { sheetModels } from '../lib/sheet-models.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), text = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8')), I = await load('i18n.js'), EN = text('en'), speak = (l) => I.init({ strings: l === 'en' ? EN : { ...EN, ...text(l) }, locale: l });
speak('en');
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), { markOpts } = await load('mark-rules.js'), D = await load('drawings.js'), G3 = await load('geom.js'), { olderModel } = await load('older-copy.js'), Lv = await load('live.js'), Me = await load('cmp-merge.js'), Ui = await load('sheet-gen-ui.js'), { sheetStatus, planIssue } = await load('issues.js'), W = await load('sheet-says.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; if (fail < 40) console.log('  FAIL ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': ' + JSON.stringify(a) + ' not ' + JSON.stringify(b));
const look = (m) => { const built = build(m.state); return { state: m.state, built, marks: Mk.markParts(built, markOpts(m.state)) }; }, put = (m, x) => { m.change('s', (tx) => tx.setSheetSetup(x)); return m; }, SAY = { sheetGen: 3, says: ['one'] };
const set = (m, o = {}, x = look(m)) => D.drawingSet(m.state, x.built, x.marks, { date: '2026-12-26', paper: 'A3', ...o }).sheets, hash = (l) => createHash('sha256').update(JSON.stringify(l.map((s) => [s.id, s.items.filter((q) => !/^[0-9A-F]{8}$/.test(q.s || ''))]))).digest('hex');
const { rowsOf, check } = heightCheck({ D, G3 }), figures = (s) => rowsOf(s).map((r) => r.at.filter((q) => q.s !== undefined).sort((a, b) => b.y - a.y).map((q) => q.s).join(' ')), words = (s) => s.items.filter((q) => q.k === 'text').map((q) => q.s), of = (l, id) => l.find((s) => s.id === id);

// ---- 1. by hand: a W16x36, 404 deep; holes 75, 150 and 225 down at the left, 100, 175, 250 at the right ----
const beam = (fn, setup = SAY, profile = 'W16x36') => { const m = new Md.Model(Md.starterState('x')); m.change('made', (tx) => { const b = tx.addMember({ type: 'beam', profile, start: [0, 0, 3000], end: [6000, 0, 3000], position: 'middle' }), half = build(tx.s).byId.get(b).profile.depth / 2; fn((x, l, o = {}) => { for (const v of l) tx.addHole(b, { face: 'web', x, y: half - v, d: 22, ...o }); }, tx, b); }); return put(m, setup); };
const two = (put2) => { put2(60, [75, 150, 225]); put2(5940, [100, 175, 250]); }, sheet = (m, o) => of(set(m, o), 'assembly:B1');
for (const layout of ['standard', 'stacked']) {
  const s = sheet(beam(two), { layout }), w = words(s); eq(figures(s), ['75 150 225', '100 175 250'], layout + ': two ends, two rows'); eq(w.filter((q) => q === '(404)').length, 1, layout + ': the depth once'); ok(!w.some((q) => ['179', '154', '404'].includes(q)), layout + ': nothing to the other flange'); eq(w.filter((q) => q === '75').length, 6, layout + ': the first height, and the spaces');
  const z = sheet(beam(two, { ...SAY, heights: 'bottom' }), { layout }), v = words(z); eq(figures(z).map((q) => q.split(' ').reverse().join(' ')), ['179 254 329', '154 229 304'], layout + ': from the bottom'); ok(!v.some((q) => q === '100'), layout + ': and nothing at the top'); ok(v.some((q) => /bottom flange/.test(q)) && w.some((q) => /top flange/.test(q)), layout + ': the notes say from which');
}
{ const s = sheet(beam((h) => { h(60, [75, 150]); h(2500, [100]); h(2570, [100]); h(3600, [120, 200]); })); eq(figures(s), ['75 150', '100', '120 200'], 'inside: each group its own row'); }
{ const s = sheet(beam((h) => { h(2000, [100]); h(2100, [103]); })); eq(figures(s), ['100', '103'], 'two heights that could be read one for the other are not in one row'); }
{ const s = sheet(beam((h) => two(h), { sheetGen: 3 })); eq(figures(s), [], 'without the word: none'); eq(figures(sheet(beam((h) => two(h), { says: ['one'] }))), [], 'nor the older way'); }
{ const m = new Md.Model(Md.starterState('x')); m.change('c', (tx) => { const c = tx.addMember({ type: 'column', profile: 'W14x68', start: [0, 0, 0], end: [0, 0, 5000] }); tx.addHole(c, { face: 'web', x: 900, y: 40, d: 22 }); }); const a = hash(set(put(m, { sheetGen: 3 }))), b = hash(set(put(m, SAY))); eq(b, a, 'a column: as it was'); }

// ---- 2. every hole of the made-up beams, from the paper ----
const models = await heightModels(load), CASES = [['en', { paper: 'A3' }], ['es-MX', { paper: 'A4' }], ['es-MX', { paper: 'A3', sections: true }], ['en', { paper: 'A1', sections: true, below: true }], ['en', { paper: 'A3', layout: 'stacked' }], ['es-MX', { paper: 'A1', layout: 'stacked' }]];
let seen = 0; for (const heights of [null, 'bottom']) for (const says of [['one'], ['one', 'typ', 'end', 'cc', 'paint', 'filler', 'face', 'dir']]) for (const [k, [lang, o]] of CASES.entries()) { if (says.length > 1 && (k + (heights ? 1 : 0)) % 2) continue; speak(lang);
  for (const [name, m] of Object.entries(models)) { put(m, { sheetGen: 3, says, heights }); const x = look(m), [n] = check(name, x, set(m, o, x), { heights }, (...a) => ok(false, a.join(' | ') + ' ' + lang + ' ' + JSON.stringify(o) + ' ' + (heights || 'top') + ' ' + says.length)); seen += n; ok(n > 0, name + ': has holes'); } }
speak('en'); ok(seen > 3000, 'holes looked for: ' + seen);

// ---- 3. the word taken away, the sheets are the ones of before ----
for (const [name, m] of [...Object.entries(models), ...Object.entries(await sheetModels(load)).filter((_, i) => i % 5 === 0)]) { put(m, { sheetGen: 3, says: null, heights: null }); const a = hash(set(m)); put(m, { heights: 'bottom' }); eq(hash(set(m)), a, name + ': the flange alone does nothing'); put(m, { sheetGen: null, says: ['one'], heights: null }); const b = hash(set(m)); put(m, { says: null }); eq(b, hash(set(m)), name + ': the older way the word does nothing'); }

// ---- 4. the file, undo, live sharing, merge, the copy for 0.10 ----
{
  const m = beam(two, { ...SAY, heights: 'bottom' }), j = JSON.parse(m.toJSON()); eq(j.version, 23, 'the file version that has the words'); const back = new Md.Model(Md.readModel(m.toJSON()).state); eq(back.state.sheetSetup, m.state.sheetSetup, 'read back'); eq(hash(set(back)), hash(set(m)), 'the same sheets');
  eq(Md.readModel(JSON.stringify({ ...j, sheetSetup: { ...j.sheetSetup, heights: '<b>' } })).state.sheetSetup.heights, undefined, 'a file is not trusted'); const n = beam(two, null), before = n.toJSON(); put(n, SAY); n.undo(); eq(n.toJSON(), before, 'undone: the file it was'); n.redo(); eq(n.state.sheetSetup.says, ['one'], 'and done again');
  const a = beam(two, { sheetGen: 3 }), b = new Md.Model(structuredClone(a.state)), s0 = structuredClone(a.state); put(a, { says: ['one'], heights: 'bottom' }); Lv.putSteps(b.state, Lv.stepsBetween(s0, a.state)); eq(b.state.sheetSetup, a.state.sheetSetup, 'the other window has it'); const s1 = structuredClone(a.state); put(a, { says: null, heights: null }); Lv.putSteps(b.state, Lv.stepsBetween(s1, a.state)); eq(b.state.sheetSetup, { v: 1, sheetGen: 3 }, 'and has it no more');
  const base = beam(two, { sheetGen: 3 }).state, A = structuredClone(base), B = structuredClone(base); A.sheetSetup = { v: 1, ...SAY, heights: 'bottom' }; B.members[0].profile = 'W16x31'; const r = Me.merge3(base, A, B), st = r.state || r.model.state; ok(st.sheetSetup.heights === 'bottom' && st.members[0].profile === 'W16x31', 'joined: both stay');
  const old = olderModel(m, look(m)); ok(old.said && !old.model.state.sheetSetup && JSON.parse(old.model.toJSON()).version < 20, 'the copy for 0.10 has none of it'); ok(W.BUILT.includes('one'), 'drawn by this version');
}
// ---- 5. issued sheets stay until somebody ticks it and are told before; so are the dimensions a person moved, hid or added ----
{
  const m = beam(two, { sheetGen: 3 }), l = set(m); m.change('i', (tx) => tx.addIssues(planIssue(l, [], l.map((s) => s.id), { date: '2026-12-26', note: 'x' }))); ok(![...sheetStatus(set(m), m.state.issues).values()].some((q) => q.changed), 'nothing issued is changed by itself');
  { const x = look(m), draw = (kind, state) => (kind === 'shop' ? [] : set({ state }, {}, x)); eq(Ui.wouldChange(m.state, { ...m.state, sheetSetup: { v: 1, ...SAY } }, draw, x.marks).map((q) => q.number), ['A-B1'], 'told which issued sheet would change'); }
  const g = of(set(m), 'assembly:B1').adjust.groups, v = g.find((q) => q.dir === 'v' && /^front/.test(q.key)), h = g.find((q) => q.dir === 'h' && /^front/.test(q.key)); ok(v && h, 'dimensions to move: ' + g.map((q) => q.key));
  m.change('move', (tx) => { tx.setDimEdit({ sheet: 'assembly:B1', key: v.key, shift: 4 }); tx.setDimEdit({ sheet: 'assembly:B1', key: h.key, shift: 4 }); });
  const x = look(m), draw = (kind, state) => (kind === 'shop' ? [] : set({ state }, {}, { built: x.built, marks: x.marks })), next = { ...m.state, sheetSetup: { v: 1, ...SAY } }; eq(Ui.lostDims(m.state, next, draw, x.marks), { n: 1, sheets: ['A-B1'] }, 'and that a dimension moved by hand is not kept'); eq(Ui.lostDims(m.state, m.state, draw, x.marks), { n: 0, sheets: [] }, 'nothing is lost without it');
  put(m, SAY); const s = of(set(m), 'assembly:B1'), k = s.adjust.groups.find((q) => /@L$/.test(q.key)); ok(k, 'a row of heights can be moved too: ' + s.adjust.groups.map((q) => q.key)); m.change('hide', (tx) => tx.setDimEdit({ sheet: 'assembly:B1', key: k.key, hide: true })); eq(figures(of(set(m), 'assembly:B1')), ['100 175 250'], 'and hidden, the other stays');
  m.undo(); m.undo(); ok(of(set(m), 'assembly:B1').adjust.lost.length === 0, 'the tick undone: the moved ones are there');
}
console.log((fail ? 'FAILED ' : 'ok ') + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
