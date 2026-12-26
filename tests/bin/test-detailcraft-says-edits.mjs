#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-says-edits.mjs: the words 'cc' and 'paint' of the sheets (beam-ends.js, paint-notes.js) while a model is worked on and where pieces are mixed: joints added, turned and taken away after the
 * sheets were made once, joints that could not be made, pieces that only the heads of their shop bolts tell from themselves turned round, zinc on one plate only, flanges welded on site, and the note's place
 * on small part sheets.
 *   node tests/bin/test-detailcraft-says-edits.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { sheetModels } from '../lib/sheet-models.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), text = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8')), I = await load('i18n.js'), EN = text('en'), speak = (l) => I.init({ strings: l === 'en' ? EN : { ...EN, ...text(l) }, locale: l });
speak('en');
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), { markOpts } = await load('mark-rules.js'), D = await load('drawings.js'), Sh = await load('shop.js'), P = await load('paint-notes.js'), C = await load('beam-ends.js'), { textWidth } = await load('pdf.js'), { planIssue, sheetStatus } = await load('issues.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; if (fail < 60) console.log('  FAIL ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': ' + JSON.stringify(a) + ' not ' + JSON.stringify(b));
const look = (m) => { const built = build(m.state); return { state: m.state, built, marks: Mk.markParts(built, markOpts(m.state)) }; }, anew = (m) => new Md.Model(Md.readModel(m.toJSON()).state), words = (s) => s.items.filter((q) => q.k === 'text').map((q) => q.s), SAY = { sheetGen: 2, says: ['cc', 'paint'] };
const model = (fn, setup = SAY) => { const m = new Md.Model(Md.starterState('x')); m.change('made', fn); m.change('s', (tx) => tx.setSheetSetup(setup)); return m; }, set = (m, o = {}, x = look(m)) => D.drawingSet(m.state, x.built, x.marks, { date: '2026-12-25', ...o }).sheets, shop = (m, paper, x = look(m)) => Sh.shopSet(x.built, x.marks, { state: m.state, paper, date: '2026-12-25', model: 'x' }).sheets;
const beam = (tx, a, b, profile = 'W16x36', o = {}) => tx.addMember({ type: 'beam', profile, start: a, end: b, position: 'middle', ...o }), column = (tx, x, y = 0, profile = 'W14x68', o = {}) => tx.addMember({ type: 'column', profile, start: [x, y, 0], end: [x, y, 6000], ...o }), join = (tx, type, b, end, col, params = {}) => tx.addConnection({ type, beam: b, end, column: col, params });
const spans = (x) => x.marks.assemblies.filter((r) => x.built.byId.get(r.ids[0]).type === 'beam').map((r) => r.mark + ': ' + C.spanNotes(x, r, D.assemblyGeometry(x.built, x.marks, r.ids[0]).ext[0]).notes.join(' ')), paint = (x, re = /./) => x.marks.assemblies.filter((r) => re.test(r.mark)).flatMap((r) => P.paintNotes(x, r));

// ---- 1. the sheets after each edit are those of the file opened anew ----
{
  let b, c, last; const m = model((tx) => { c = [column(tx, 0), column(tx, 6000, 0, 'W12x50')]; b = beam(tx, [0, 0, 3000], [6000, 0, 3000]); tx.addHole(b, { face: 'web', x: 1500, y: 60, d: 22 }); join(tx, 'endplate', b, 'start', c[0]); });
  const same = (what) => { const now = spans(look(m)); eq(now, spans(look(anew(m))), what + ', as in the file opened again'); return now; };
  ok(/right end: support not known/.test(same('one joint')[0]), 'one joint: the other end is not known');
  m.change('add', (tx) => { last = join(tx, 'endplate', b, 'end', c[1]); }); ok(/c-c 6000/.test(same('a joint added')[0]), 'a joint added: center to center');
  m.undo(); same('undone'); m.redo(); same('done again');
  m.change('new', (tx) => { const d = column(tx, 0, 5000), e = beam(tx, [0, 5000, 3000], [5000, 5000, 3000], 'W14x22'); join(tx, 'sheartab', e, 'start', d); }); eq(same('a beam with its first joint').filter((s) => /c-c/.test(s)).length, 2, 'both beams have it');
  const id = m.state.connections[0].id, ends = m.state.connections.map((q) => q.end); m.change('swap', (tx) => { tx.updateMember(b, { start: [6000, 0, 3000], end: [0, 0, 3000] }); for (const q of m.state.connections.slice(0, 2).map((v) => v.id)) tx.swapConnectionEnd(q, b); }); ok(m.state.connections[0].end !== ends[0], 'turned end for end'); { const now = same('a beam turned end for end'); ok(now.some((q) => /c-c 6000/.test(q)), 'turned: center to center: ' + now); }
  m.change('off', (tx) => tx.removeConnections([id])); same('a joint taken away'); ok(m.state.connections.every((q) => q.id !== id), 'it is gone');
}
{ // the sheet issued after the joint was added is not a changed one when the file is opened again
  let b, c; const m = model((tx) => { c = [column(tx, 0), column(tx, 6000, 0, 'W12x50')]; b = beam(tx, [0, 0, 3000], [6000, 0, 3000]); tx.addHole(b, { face: 'web', x: 1500, y: 60, d: 22 }); join(tx, 'sheartab', b, 'start', c[0], { shTight: 3 }); }); set(m); m.change('add', (tx) => join(tx, 'sheartab', b, 'end', c[1], { shTight: 1 }));
  const l = set(m); m.change('i', (tx) => tx.addIssues(planIssue(l, [], l.map((s) => s.id), { date: '2026-12-25', note: 'x' }))); const y = anew(m); eq([...sheetStatus(set(y), y.state.issues)].filter(([, q]) => q.changed).map(([k]) => k), [], 'issued, saved and opened: nothing changed'); ok(words(l.find((s) => s.id === 'assembly:B1')).includes('(c-c of supports 6000)'), 'and the figure is on it');
}
// ---- 2. a joint that could not be made is no support ----
for (const [what, type, make] of [['a channel for a column', 'endplate', (tx, x) => column(tx, x, 0, 'C12x20.7')], ['a channel for a girder', 'clipangle', (tx, x) => beam(tx, [x, -2000, 3000], [x, 2000, 3000], 'C15x33.9')]]) {
  const one = (both) => { let b; const m = model((tx) => { const c = [make(tx, 0), both ? make(tx, 6000) : column(tx, 6000)]; b = beam(tx, [0, 0, 3000], [6000, 0, 3000], 'W8x18'); join(tx, type, b, 'start', c[0]); join(tx, both ? type : 'sheartab', b, 'end', c[1]); }), x = look(m), row = x.marks.assemblies.find((r) => r.ids.includes(b)); ok(x.built.problems.some((q) => q.hard), what + ': the program says so'); return C.spanNotes(x, row, D.assemblyGeometry(x.built, x.marks, b).ext[0]).notes.join(' '); };
  ok(/supports not known/.test(one(true)), what + ' at both ends: ' + one(true)); ok(/left end: support not known; -\d[\d.]* at the right end/.test(one(false)), what + ' at one: ' + one(false));
}
// ---- 3. the same steel at both ends, tightened otherwise: either way round, whatever its shop bolts look like ----
for (const type of ['clipangle', 'tee', 'endplate', 'sheartab']) for (const [a, b] of [[3, 1], [1, 3]]) {
  const x = look(model((tx) => { const c = [column(tx, 0), column(tx, 6000)], g = beam(tx, [0, 0, 3000], [6000, 0, 3000]); join(tx, type, g, 'start', c[0], { shTight: a }); join(tx, type, g, 'end', c[1], { shTight: b }); })), [n] = paint(x, /^B/), L = x.built.parts.find((p) => p.type === 'beam').length, at = [...n.matchAll(/at (-?\d+)/g)].map((q) => +q[1]);
  ok(/goes in either way round, so leave both bare/.test(n), type + ' ' + a + b + ': said: ' + n.slice(-200)); for (const v of at) ok(at.some((w) => Math.abs(v + w - L) < 1.6), type + ' ' + a + b + ': ' + v + ' has its place at the other end: ' + at + ' of ' + L);
}
{ const x = look(model((tx) => { const c = [column(tx, 0), column(tx, 6000)], g = beam(tx, [0, 0, 3000], [6000, 0, 3000]); tx.addHole(g, { face: 'web', x: 1500, y: 60, d: 22 }); join(tx, 'clipangle', g, 'start', c[0], { shTight: 3 }); join(tx, 'clipangle', g, 'end', c[1], { shTight: 1 }); })), [n] = paint(x, /^B/); ok(!/either way/.test(n) && !/at 5\d\d\d/.test(n), 'a hole on one side of the middle: one way only, one end only: ' + n.slice(-200)); }
// ---- 4. the finish of the part whose face it is ----
{
  const mixed = (own, plate) => model((tx) => { const c = column(tx, 0, 0, 'W14x68', own ? { finish: own } : {}), b = beam(tx, [0, 0, 3000], [4000, 0, 3000]); join(tx, 'moment', b, 'start', c, { flangeJoin: 1, weld: 8, shTight: 3 }); const p = tx.addMember({ type: 'plate', profile: 'PL10x100', start: [0, 188, 1000], end: [0, 188, 1300], position: 'middle', ...(plate ? { finish: plate } : {}) }); tx.setAttach([p], c, 6); });
  const n = paint(look(mixed('', 'Galvanized')), /^C/); ok(n.some((s) => /^If it is painted: NO PAINT within 50 mm .*top flange/.test(s)) && !n.some((s) => /ZINC|WIRE BRUSH/.test(s)), 'one galvanized plate, the column as it is: ' + n); const r = paint(look(mixed('Red primer', 'Galvanized')), /^C/); ok(r.some((s) => /^NO PAINT within 50 mm .*top flange/.test(s)) && !r.some((s) => /ZINC/.test(s)), 'a painted column: ' + r);
  const z = paint(look(mixed('Galvanized', 'Red primer')), /^C/); ok(z.some((s) => /ZINC within 50 mm .*top flange/.test(s)) && !z.some((s) => /NO PAINT/.test(s)), 'a galvanized column with a painted plate: ' + z); eq(paint(look(mixed('Galvanized', '')), /^C/), z, 'and with a plate that says nothing');
  const s = look(model((tx) => { const g = beam(tx, [0, 0, 3000], [4000, 0, 3000]); join(tx, 'sheartab', g, 'start', column(tx, 0), { shTight: 3 }); const p = tx.addMember({ type: 'plate', profile: 'PL10x100', start: [2000, 8, 2900], end: [2000, 8, 3100], position: 'middle', finish: 'Galvanized' }); tx.setAttach([p], g, 6); })), w = paint(s, /^B/); ok(/^If it is painted: NO PAINT or overspray .*26 mm around .*web/.test(w[0]) && !w.some((q) => /WIRE/.test(q)), 'slip critical, the web of a beam with a galvanized plate: ' + w);
  const k = look(model((tx) => { const c = column(tx, 0, 0, 'W14x68', { finish: 'Hot-dip | galv' }); join(tx, 'endplate', beam(tx, [0, 0, 3000], [4000, 0, 3000]), 'start', c, { shTight: 3 }); })); ok(paint(k, /^C/).some((q) => q.includes('Hot-dip | galv')), 'the name of the finish, whole: ' + paint(k, /^C/));
}
// ---- 5. flanges welded on site: at each flange, not all the way between; a face at its own distance ----
{
  const x = look(model((tx) => join(tx, 'moment', beam(tx, [0, 0, 3000], [4000, 0, 3000]), 'start', column(tx, 0), { flangeJoin: 1, weld: 8 }))), h = x.built.parts.find((p) => p.type === 'beam').profile, [n] = paint(x, /^C/), l = [...n.matchAll(/from (\d+) to (\d+)/g)].map((q) => [+q[1], +q[2]]);
  eq(l.length, 2, 'two strips: ' + n); l.forEach(([a, b], i) => { const z = 3000 + (i ? 1 : -1) * h.depth / 2, [lo, hi] = i ? [z - h.tf, z] : [z, z + h.tf]; ok(Math.abs(a - lo) < 9 && Math.abs(b - hi) < 9 && a <= lo + 1 && b >= hi - 1, 'flange ' + i + ': ' + [a, b] + ' round ' + [lo, hi]); });
  const y = look(model((tx) => { const g = beam(tx, [0, 0, 3000], [6000, 0, 3000]); join(tx, 'endplate', g, 'start', column(tx, 0), { tp: 20, shTight: 3 }); join(tx, 'clipangle', g, 'end', column(tx, 6000), { shTight: 3 }); })), row = y.marks.assemblies.find((r) => /^B/.test(r.mark)), e = D.assemblyGeometry(y.built, y.marks, row.ids[0]).ext[0], q = P.paintNotes(y, row, { before: -e[0] })[0]; ok(/left face, at 0[;,.]/.test(q), 'the face of the end plate is the end of the sheet: ' + q); ok(q.includes('right face, at ' + Math.round(e[1] - e[0])), 'and that of the angles the other: ' + q);
}
// ---- 6. part sheets on small paper: the note is on it, over nothing ----
{
  const box = (q) => { const w = textWidth(q.s, q.h, q.bold), x = q.align === 'right' ? q.x - w : q.align === 'center' ? q.x - w / 2 : q.x; return q.rot ? [q.x - q.h, q.y - w / 2, q.x, q.y + w / 2] : [x, q.y, x + w, q.y + q.h]; }, hit = (a, b) => a[0] < b[2] - 0.2 && b[0] < a[2] - 0.2 && a[1] < b[3] - 0.2 && b[1] < a[3] - 0.2, crosses = (a, it) => it.k === 'path' && it.pts.some((p, i) => { const q = it.pts[i + 1]; return q && (Math.abs(p[0] - q[0]) < 0.01 || Math.abs(p[1] - q[1]) < 0.01) && hit(a, [Math.min(p[0], q[0]) - 0.21, Math.min(p[1], q[1]) - 0.21, Math.max(p[0], q[0]) + 0.21, Math.max(p[1], q[1]) + 0.21]); });
  const models = await sheetModels(load); let n = 0;
  for (const name of ['girders, sheartab', 'girders, clipangle', 'brace', 'shed', 'sloped beams']) { const m = models[name]; m.change('t', (tx) => { for (const c of tx.s.connections) c.params.shTight = 3; }); m.change('s', (tx) => tx.setSheetSetup(SAY));
    for (const [l, paper] of [['es-MX', 'A4'], ['en', 'letter'], ['es-ES', 'A3']]) { speak(l); const x = look(m), see = I.t('sheet.paint.see').split('{')[0];
      for (const s of shop(m, paper, x)) { const row = x.marks.parts.find((r) => 'shop:' + r.mark === s.id), want = row ? P.paintLines(x, row) : []; if (!want.length) continue; n++; const T = s.items.filter((q) => q.k === 'text' && q.s.trim()), i = T.findIndex((q) => want[0].startsWith(q.s) || q.s.startsWith(see)); ok(i >= 0, name + ' ' + s.id + ' ' + paper + ': the note is on it'); if (i < 0) continue; const all = want.join(' ').split(/\s+/); let k = i; const mine = []; for (const q of T.slice(i)) { if (!q.s.split(/\s+/).filter(Boolean).every((v) => all.includes(v))) break; mine.push(q); }
        for (const q of mine) { const a = box(q), o = T.find((r) => !mine.includes(r) && hit(a, box(r))), c = s.items.find((r) => crosses(a, r)); ok(!o && !c && a[0] > 10 && a[2] < s.w - 10 && a[1] > 10, [name, s.id, paper].join(' ') + ': ' + q.s.slice(0, 40) + ' is over ' + (o?.s || (c ? 'a line' : 'the frame'))); } } } } speak('en'); ok(n > 30, 'part sheets with the note: ' + n);
}
console.log((fail ? 'FAILED ' : 'ok ') + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
