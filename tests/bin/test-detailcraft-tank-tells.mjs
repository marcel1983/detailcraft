#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-tank-tells.mjs — what the sheets and the report of a tank may not keep quiet about: a rule of the standard the form found broken, a plate the buyer has to approve, a mark with no room, whose
 * seams a figure is of, where the rest of the notes is; that nothing is drawn off the sheet; and which of its sheets have to be issued again.
 *   node bin/test-detailcraft-tank-tells.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = process.env.TANK_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), words = (l) => JSON.parse(fs.readFileSync(path.join(APP, `lang/${l}.json`), 'utf8'));
const I = await load('i18n.js'), say = (l) => I.init({ strings: { ...words('en'), ...words(l) }, locale: l }); say('en');
const { Model } = await load('model.js'), { build } = await load('build.js'), { putGen } = await load('gen-make.js'), { cleanRec, buildGen } = await load('gen-kinds.js'), { getProfile } = await load('profiles.js'), { markParts } = await load('marks.js'), { drawingSet } = await load('drawings.js');
const Kit = await load('gen-tank-sheet-kit.js'), { paperOf } = await load('paper.js'), { reportOf } = await load('tank-report.js'), { tankOf } = await load('tank-report-ui.js'), D = await load('tank-data.js'), { cleanDims } = await load('dim-style.js'), { compareModels } = await load('cmp-diff.js'), { reissue } = await load('cmp-shop.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} against ${JSON.stringify(b)}`);
const K = (h, ts) => ts.map((t) => ({ h, t, mat: 'A36' })), same = (h, n, t = 6.35) => K(h, Array(n).fill(t)), SMALL = { l: 6000, w: 1830, trimL: 10, trimW: 10 }, WIDE = { l: 12000, w: 2440, trimL: 10, trimW: 10 };
const plan = (rec) => buildGen(cleanRec(rec), { profileOf: (n) => getProfile(n) }), made = (rec) => { const m = new Model(); m.change('g', (tx) => putGen(tx, { rec, tr: I.t })); return m; };
const setOf = (m, o = {}) => { const b = build(m.state); return drawingSet(m.state, b, markParts(b), { date: '2026-12-25', ...o }).sheets; }, sheet = (m, what, o) => setOf(m, o).find((s) => s.id === 'gen:z1:' + what), texts = (s) => s.items.filter((i) => i.k === 'text');
const report = (rec) => reportOf({ rec: cleanRec(rec), r: plan(rec) }, { t: I.t }), table = (R, k) => R.tables.find((q) => q.title === I.t('gen.tank.rep.' + k))?.rows || [], api = (o) => ({ kind: 'tank', code: 'api650-13', liquid: { G: 1, ca: 0 }, stock: SMALL, ...o });
const CLOSE = api({ dia: 10000, courses: same(1800, 3, 8), stag: 30 });

// ---- what the form found against a clause is in "What fails", once, and not in the list of what the form only said ----
{ const R = report(CLOSE), f = table(R, 'fails'); eq(f.length, 1, 'one thing fails'); ok(f[0][0] === 'Upright seams' && /30 mm apart/.test(f[0][1]) && /40 mm/.test(f[0][1]) && /5\.1\.5\.2/.test(f[0][1]), 'the seams: ' + f[0]); ok(!table(R, 'form').some((r) => /30 mm apart/.test(r[1])), 'told once'); ok(!R.csv().includes(I.t('gen.tank.rep.fails.none')), 'it does not say that nothing fails');
  const m = made(CLOSE), T = texts(sheet(m, 'general')).map((i) => i.s).join(' '), S = texts(sheet(m, 'shell')).map((i) => i.s).join(' '); ok(/30 mm apart/.test(T), 'TK-1.1 says it'); ok(/IT DOES NOT COMPLY/.test(S) && /asks for 40/.test(S), 'and TK-1.2');
  ok(!/COMPLY/.test(texts(sheet(made({ ...CLOSE, stag: 'half' }), 'shell')).map((i) => i.s).join(' ')), 'far enough: nothing of that'); const bare = D.wordsOf(cleanRec({ ...CLOSE, code: 'none' }), plan({ ...CLOSE, code: 'none' })); ok(bare.notes.some((s) => /30 mm apart/.test(s)), 'without a standard the sheet says what the form says'); }
{ const f = table(report(api({ dia: 10000, courses: same(1200, 3, 8), stock: { l: 5000, w: 1250, trimL: 10, trimW: 10 }, bottom: { kind: 'butt' }, top: { sec: 'L3x3x1/4', weld: 3 }, cover: 'open' })), 'fails'); ok(f.some((r) => r[0] === 'Bottom' && /1230 mm wide/.test(r[1]) && /5\.4\.1/.test(r[1])), 'narrow rows of the bottom: ' + JSON.stringify(f));
  ok(f.some((r) => r[0] === 'Top angle' && /fillet of 3 mm/.test(r[1])), 'the weld of the top angle'); ok(f.some((r) => r[0] === 'Courses 1, 2, 3' && /unless the buyer/.test(r[1])), 'courses lower than a shell plate may be, together'); eq(new Set(f.map((r) => r.join())).size, f.length, 'none twice'); }
{ const rec = cleanRec({ ...CLOSE, stag: 'half' }), r = plan(rec), fills = { d: '1', min: '2', w: '3', a: '4', clause: '5.4.1' }; for (const code of ['tank-stag', 'tank-three', 'tank-lap-rim', 'tank-seam-turn', 'tank-seam-end', 'tank-base-narrow', 'tank-square-gap', 'tank-ring-seam']) { const p = { code, fills }, f = D.failsOf(rec, { ...r, problems: [...r.problems, p] }, I.t); eq(f.map((q) => q[1]), [I.t('gen.prob.' + code, fills)], code + ' fails'); ok(D.toldAs(p), code + ' is told there'); }
  for (const code of ['tank-gap', 'tank-taken', 'tank-open', 'tank-step']) eq(D.failsOf(rec, { ...r, problems: [{ code, fills }] }, I.t), [], code + ' is no failure'); }

// ---- an inch plate in place of the metric one: enough only if the buyer approves it, and TK-1.1 says so; its table has one unit in a row ----
{ const rec = api({ dia: 12000, liquid: { G: 0.9, ca: 1.5 }, courses: K(1800, [null, null, null, null]), bottom: { kind: 'lap' }, ring: {}, top: { sec: 'L3x3x1/4' } }), T = texts(sheet(made(rec), 'general')).map((i) => i.s); ok(T.join(' ').includes('Courses 2, 3, 4: The 4.76 mm plate is an inch plate used in place of the 5.00 mm one'), 'the approval is on TK-1.1');
  const us = D.wordsOf(cleanRec({ ...rec, code: 'awwa-d100-21', units: 'us' }), plan({ ...rec, code: 'awwa-d100-21', units: 'us', courses: same(1800, 4, 8) })); ok(us.courses.rows[0][2] === '0.3150' && /^0\.\d{4}$/.test(us.courses.rows[0].at(-3)), 'plate and need in inches: ' + us.courses.rows[0]); }

// ---- nothing off the sheet, and each letter of a joint on it ----
const off = (s, P) => s.items.flatMap((i) => { const b = i.k === 'text' ? Kit.wordBox(i, 0) : i.k === 'circle' ? { x0: i.c[0] - i.r, x1: i.c[0] + i.r, y0: i.c[1] - i.r, y1: i.c[1] + i.r } : { x0: Math.min(...i.pts.map((p) => p[0])), x1: Math.max(...i.pts.map((p) => p[0])), y0: Math.min(...i.pts.map((p) => p[1])), y1: Math.max(...i.pts.map((p) => p[1])) }; return b.x0 < 9.9 || b.y0 < 9 || b.x1 > P.w - 9.4 || b.y1 > P.h - 9.4 ? [i.s || i.k] : []; });
{ const long = 'ASTM A36M MODIFIED GRADE XYZ', big = api({ dia: 30000, code: 'none', courses: same(1500, 12), top: { sec: 'L4x4x1/2' }, bottom: { kind: 'strip', t: 8, beyond: 60 }, foot: { in: 6, out: 6 }, stag: 200, seam: -9.2 });
  for (const [name, rec, paper, dims, n] of [['3 m', api({ dia: 3000, courses: same(1800, 4) }), 'A2', {}, 2], ['3 m', api({ dia: 3000, courses: same(1800, 4) }), 'A3', {}, 2], ['2.5 m, long name', api({ dia: 2500, courses: same(1500, 4).map((c) => ({ ...c, mat: long })), steels: [{ name: long, fy: 250, fu: 400 }] }), 'A3', {}, 2], ['30 m', big, 'ANSI-B', { units: 'ftin' }, 3], ['2 m with all', api({ dia: 2000, courses: same(1800, 5), top: { sec: 'L3x3x1/4' }, rings: { at: [3000] } }), 'A2', {}, 4]]) {
    const s = sheet(made(rec), 'shell', { paper, dims: cleanDims(dims) }); eq(off(s, paperOf(paper)), [], `${name} on ${paper}: all of it on the sheet`); eq(texts(s).filter((i) => /^[A-D]$/.test(i.s)).map((i) => i.s).sort().join(''), 'ABCD'.slice(0, n), `${name} on ${paper}: its letters`); } }

// ---- the figures over the shell are of the course they touch ----
{ const m = made(api({ dia: 9000, diaAt: 'out', courses: K(2400, [8, 6.35, 6.35]), stock: WIDE, stag: 200, seam: -15 })), s = sheet(m, 'shell'), T = texts(s), first = T.find((i) => i.s === '0°' && i.bold), up = T.filter((i) => i.y > first.y + 20 && /°/.test(i.s)); ok(up.some((i) => i.s === '105°') && !up.some((i) => i.s === '107.55°'), 'course 3 has its seam at 105°'); eq(T.filter((i) => /^Course \d$/.test(i.s)).map((i) => i.s).sort(), ['Course 1', 'Course 3'], 'and both rows say whose they are'); ok(T.filter((i) => i.s === '107.55°').length === 1, 'course 2 is in the table'); }

// ---- a mark with no room is beside its course, and the sheet says so ----
for (const [name, rec, paper] of [['rings in the way', api({ dia: 20000, courses: K(1800, [30, 28, 26, 24, 22, 20, 18, 16, 14, 12]), rings: { at: [9500, 12100, 15200, 17000], sec: 'L6x4x1/2' } }), 'A3'], ['low courses', api({ dia: 30000, courses: K(2400, [20, 18, 16, 14, 12, 10, 9, 8]), stock: WIDE, top: { sec: 'L3x3x3/8' } }), 'ANSI-B']]) {
  const m = made(rec), b = build(m.state), M = markParts(b), T = texts(sheet(m, 'shell', { paper })).map((i) => i.s), mark = (n) => M.partMark.get(m.state.members.find((q) => q.gen === `z1:C${n}.1`).id); rec.courses.forEach((c, i) => ok(T.some((s) => s === mark(i + 1) || new RegExp(`^${i + 1}   PL.*\\b${mark(i + 1)}\\b`).test(s)), `${name}: course ${i + 1} has its mark ${mark(i + 1)}`)); ok(T.some((s) => /no room on its plate/.test(s)), name + ': told'); }
eq(Kit.spread([10, 11, 20], 3), [9, 12, 20], 'two words that would touch are moved apart'); eq(Kit.spread([10, 11, 12], 3, 9), [9, 12, 15], 'and not under the floor');

// ---- a small paper sends the reader to its second sheet; a level V says that the figure does not show it ----
{ const T = texts(sheet(made(api({ dia: 3000, courses: same(1800, 4) })), 'shell', { paper: 'A4' })).map((i) => i.s).join(' '); ok(/Details A, B( and more notes)?: sheet TK-1\.2-2\./.test(T), 'where the details are'); ok(/OUTSIDE face of the plates/.test(T), 'how to measure is on the first');
  const v = (o) => texts(sheet(made(api({ dia: 3000, courses: same(1800, 2), ...o })), 'shell')).map((i) => i.s).join(' '); ok(/Figure 5\.2 does not show/.test(v({})), 'a level V'); ok(!/Figure 5\.2/.test(v({ hj: { bev: 0 } })), 'square edges are in it'); ok(/Figure 3-2 does not show/.test(v({ code: 'api650-10' })), 'the figure of the 10th edition'); }

// ---- north: the letters keep off the arrow however the tank is turned ----
for (const angle of [0, 45, 90, 180, 270, -77.7]) for (const north of [undefined, 30]) { const m = made(api({ dia: 12000, courses: same(1800, 2, 8), angle })); if (north !== undefined) m.change('n', (tx) => { tx.s.sheetSetup = { ...tx.s.sheetSetup, north }; }); const s = sheet(m, 'general'); for (const i of texts(s).filter((q) => /^(N|NP|PN)$/.test(q.s))) ok(Kit.free({ items: s.items.filter((q) => q !== i) }, Kit.wordBox(i, 0)), `${i.s}, turned ${angle}, north ${north}: clear`); }

// ---- who gave the level ----
{ const by = { by: 'A. Example', doc: 'Memo 1' }, L = (liquid) => table(report({ ...CLOSE, liquid, given: by }), 'loads').find((r) => r[0] === 'Liquid level'); eq(L({ G: 1, ca: 0 }).slice(2, 4), ['the program: nobody gave a level', '-'], 'no level: it was the program'); eq(L({ G: 1, ca: 0, from: 'given', level: 5000 }).slice(1, 4), ['5 m', 'A. Example', 'Memo 1'], 'a level given'); }

// ---- which sheets to issue again, though the form is the same ----
{ const A = made(api({ dia: 12000, courses: same(1800, 3, 8), bottom: { kind: 'butt', t: 8 }, foot: { in: 6, out: 6 } })), snap = (m) => { const b = build(m.state); return { state: m.state, built: b, marks: markParts(b) }; }, again = (fn) => { const m = new Model(); m.load(A.toJSON()); if (fn) m.change('x', fn); const a = snap(A), b = snap(m), X = reissue(compareModels(a, b), a, b).sheets.filter((s) => s.id.startsWith('gen:')), old = new Map(setOf(A).map((s) => [s.id, s.hash])), now = setOf(m).filter((s) => s.id.startsWith('gen:') && s.hash !== old.get(s.id)).map((s) => s.id); return [X.map((s) => s.id.slice(7) + ' ' + s.state), now.map((s) => s.slice(7))]; };
  eq(again(null), [[], []], 'nothing changed'); const [told, are] = again((tx) => { tx.updateMember(tx.s.members.find((q) => q.gen === 'z1:C1.1').id, { material: 'A572-50' }); }); for (const k of ['general', 'shell']) ok(told.includes(k + ' changed') && are.includes(k), `a plate changed by hand: ${k}, ${told}`); eq(again((tx) => { tx.s.sheetSetup = { ...tx.s.sheetSetup, north: 40 }; }), [['general changed'], ['general']], 'the north');
  const moved = again((tx) => { for (let i = 0; i < 9; i++) tx.addMember({ type: 'plate', profile: 'PL10x' + (100 + i), start: [i * 300, -9000, 0], end: [i * 300, -9000, 5000 + i] }); }); eq(moved[0].map((s) => s.split(' ')[0]).sort(), moved[1].sort(), 'other plates moved the marks: the sheets that show them, ' + moved[0]); }
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
