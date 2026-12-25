#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-tank-shell.mjs: the shell of a tank by courses (gen-tank.js, gen-tank-shell.js): plates, weights, seams and capacity against figures worked by hand, thicknesses taken from the calculation,
 * what is refused, one step back, copied, turned, mirrored.   node tests/bin/test-detailcraft-tank-shell.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I = await load('i18n.js'); I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Model } = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), { putGen, genLosses } = await load('gen-make.js'), { cleanRec, buildGen } = await load('gen-kinds.js'), { clashCheck } = await load('clash.js'), T = await load('transform.js'), C = await load('clipboard.js'), { getProfile } = await load('profiles.js'), { LATER } = await load('tank-rec.js'), { buildTank } = await load('gen-tank.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, `${m}: ${a} against ${b}`), J = (m) => JSON.stringify(m.state), shells = (b) => b.parts.filter((p) => p.shell);
const put = (m, rec, more = {}) => m.change('g', (tx) => putGen(tx, { rec, tr: I.t, ...more })), throws = (f) => { try { f(); return ''; } catch (e) { return e.message || 'x'; } }, sum = (l) => l.reduce((a, v) => a + v, 0), opts = { profileOf: (n) => getProfile(n) };
/** A state without its counter and without the order of its keys. */
const calm = (st) => JSON.stringify({ ...st, seq: 0 }, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v)), course = (h, t, mat = 'A36') => ({ h, t, mat }), square = { gap: 0, bev: 0, face: 2, side: 'out' }, T1 = { kind: 'tank', dia: 12000, courses: [8, 6, 6, 6].map((t) => course(1800, t)), stock: { l: 6000, w: 1830, trimL: 10, trimW: 10 } };
const plan = (rec) => buildGen(cleanRec(rec), opts), codes = (r) => r.problems.map((p) => p.code), hard = (r) => r.problems.filter((p) => p.hard).map((p) => p.code), weldOf = (b) => b.welds.filter((w) => w.kind === 'cjp');

// ---- the example worked by hand: 12 m, four courses of 1 800, 8 mm and 6 mm, sheets of 6 000 x 1 830 ----
{
  const r = plan({ ...T1, vj: square, hj: square }), s = r.stats; ok(!hard(r).length, 'made'); ok(s.n === 7 && s.plates === 28, `seven plates in each course, 28: ${s.n}, ${s.plates}`);
  near(s.pitch, Math.PI * 12000 / 7, 1e-6, 'a plate along the middle'); near(s.courses[0].L, 5385.6, 0.05, 'and flat'); near(s.stag, 2692.8, 0.05, 'half a plate between seams');
  near(s.courses[0].kg, 4261.5, 0.1, 'first course'); near(s.courses[1].kg, 3196.1, 0.1, 'second course'); near(sum(s.courses.map((c) => c.kg)), 13849.9, 0.2, 'the shell'); near(s.kg, 13849.9, 1, 'and as the form says it'); near(s.cap.top, 813.4, 0.05, 'capacity'); ok(s.cap.level === null, 'no level was given');
  const m = new Model(); put(m, { ...T1, vj: square, hj: square }); near(sum(shells(build(m.state)).map((p) => p.weight)), 13849.9, 0.5, 'the steel in the model weighs the same');
  const L = plan({ ...T1, liquid: { G: null, ca: null, level: 6000, from: 'overflow' } }).stats; near(L.cap.level, Math.PI / 4 * (11.992 ** 2 * 1.8 + 11.994 ** 2 * 4.2), 1e-3, 'capacity to the overflow'); ok(L.level === 6000, 'its level');
  ok(plan({ ...T1, stock: { ...T1.stock, l: 12000 } }).stats.n === 4, 'sheets of 12 m: four plates'); ok(plan({ ...T1, plates: 9 }).stats.n === 9, 'nine asked for, nine made');
}
// ---- made, one step back and forward, made again ----
for (const [name, rec, marks, extra] of [['the example', T1, 3], ['12 mm over 6', { ...T1, dia: 6000, courses: [course(1800, 6), course(1800, 12)] }, 2, 'tank-step'], ['6 mm over 12, beveled from the inside', { ...T1, dia: 6000, courses: [course(1800, 12), course(1500, 6)], vj: { gap: 2, bev: 30, face: 2, side: 'in' }, hj: { gap: 2, bev: 30, face: 2, side: 'in' } }, 2, 'tank-step'],
  ['one course', { ...T1, dia: 3000, courses: [course(1800, 6)], seam: 37 }, 1], ['one plate round', { ...T1, dia: 1500, courses: [course(1500, 6), course(1500, 6)] }, null], ['two plates round, courses in the shop', { ...T1, dia: 3000, ship: 'courses', courses: [course(1800, 6), course(1200, 5)] }, null], ['50 mm along, all in the shop', { ...T1, dia: 5000, stagAt: 0, stag: 50, ship: 'one' }, null]]) {
  const m = new Model(), was = m.toJSON(), r = put(m, rec), made = J(m), b = build(m.state), s = shells(b), nc = rec.courses.length, n = s.length / nc, C = cleanRec(rec); ok(!r.notes.length, `${name}: every weld found ${JSON.stringify(r.notes)}`); ok(s.length && !b.problems.length, `${name}: nothing against it ${b.problems.map((p) => p.text)}`); ok(!clashCheck(m.state, b).clashes.length, name + ': nothing clashes');
  const K = markParts(b), names = new Set(s.map((p) => K.partMark.get(p.id))); if (marks) ok(names.size === marks, `${name}: ${marks} marks for ${s.length} plates, ${names.size}`); ok(K.assemblies.reduce((a, q) => a + q.count, 0) === (C.ship === 'one' ? 1 : C.ship === 'courses' ? nc : s.length), name + ': assemblies as they leave the shop');
  // the seams: upright ones as long as their plate, level ones all the way round but for the gaps
  const W = weldOf(b), up = W.filter((w) => new Set(w.between.map((id) => m.state.members.find((q) => q.id === s.find((p) => p.id === id).member).start[2])).size === 1), level = W.filter((w) => !up.includes(w)); ok(up.length === n * nc, `${name}: ${n * nc} upright seams, ${up.length}`); near(sum(up.map((w) => w.length)), sum(C.courses.map((c, i) => n * (c.h - C.hj.gap / 2 * ((i > 0) + (i < nc - 1))))), 1 * n * nc, name + ': their length');
  if (nc > 1) { const out = C.hj.side === 'out' ? 1 : -1, round = sum(C.courses.slice(1).map((c, i) => Math.PI * (C.dia + out * Math.min(c.t, C.courses[i].t)))), got = sum(level.map((w) => w.length)); near(got, round, 5 * n * (nc - 1), `${name}: level seams all round`); }   // a level seam goes on over the ends of the plates under it
  if (extra) ok(r && codes(plan(rec)).includes(extra), `${name}: told ${extra}`);
  m.undo(); ok(m.toJSON().replace(/"seq":\{[^}]*\}|"seq":\d+/, '') === was.replace(/"seq":\{[^}]*\}|"seq":\d+/, ''), name + ': one step back'); m.redo(); ok(J(m) === made, name + ': and forward'); const g = m.state.gens[0], again = put(m, g.rec, { id: g.id, keep: true }); ok(again.added === 0 && again.removed === 0 && calm(m.state) === calm(JSON.parse(made)), name + ': made again it is the same');
}
// ---- the same seams as the form of rolled plates ----
{
  const cut = { gap: 2, bev: 30, face: 2 }, a = new Model(), b = new Model(); put(a, { kind: 'shell', shape: 'cylinder', side: 'mid', d0: 6000, h: 3600, t: 8, sl: 6000, sw: 1830, courses: 2, plates: 4, joint: 'cjp', ...cut, bside: 'out', one: 'plates', stag: true }); put(b, { ...T1, dia: 6000, plates: 4, courses: [course(1800, 8), course(1800, 8)], vj: { ...cut, side: 'out' }, hj: { ...cut, side: 'out' } });
  const [p, q] = [a, b].map((m) => build(m.state)), len = (x) => sum(weldOf(x).map((w) => w.length)); ok(weldOf(p).length === weldOf(q).length, `as many welds: ${weldOf(p).length}, ${weldOf(q).length}`); near(len(p), len(q), 0.5, 'as long'); near(sum(shells(p).map((s) => s.weight)), sum(shells(q).map((s) => s.weight)), 0.01, 'as heavy');
}
// ---- thicknesses from the calculation ----
{
  const free = { ...T1, courses: [1, 2, 3, 4].map(() => course(1800, null)), code: 'awwa-d100-21', liquid: { G: 1, ca: 0 } }, r = plan(free); ok(!hard(r).length && codes(r).includes('tank-taken'), 'taken, and told'); ok(JSON.stringify(r.stats.courses.map((c) => [c.t, c.by])) === JSON.stringify([[6.35, 'calc'], [4.7625, 'calc'], [4.7625, 'calc'], [4.7625, 'calc']]), 'the plates of the calculation ' + JSON.stringify(r.stats.courses.map((c) => c.t)));
  ok(r.stats.calc.summary.status === 'enough' && r.stats.calc.courses.every((c) => c.typed !== null), 'and the plates made are the ones that were checked'); const said = I.t('gen.prob.tank-taken', r.problems.find((p) => p.code === 'tank-taken').fills); ok(/1\/4 in\. \(6\.35 mm\)/.test(said), said);
  const short = plan({ ...free, courses: [4, 5, 5, 5].map((t) => course(1800, t)) }); ok(codes(short).includes('tank-short') && !hard(short).length, 'too thin as typed: told, and made as typed'); const none = plan({ ...T1, courses: [course(1800, 8), course(1800, null)] }); ok(hard(none).join() === 'tank-thick' && none.problems.find((p) => p.hard).fills.list === '2', 'no standard and no thickness: refused, course 2');
  const blank = plan({ ...free, liquid: {} }); ok(hard(blank).every((c) => c === 'tank-need') && hard(blank).length === 2, 'no gravity and no allowance: asked for'); const typed = plan({ ...T1, code: 'api650-10' }); ok(!hard(typed).length && codes(typed).includes('tank-no-calc') && !typed.stats.calc, 'all typed but the liquid is not said: made, and said that it was not checked');
  ok(hard(plan({ ...free, stock: { ...T1.stock, ts: [4] } })).includes('tank-no-plate'), 'no plate in the list reaches it: refused'); ok(hard(plan({ ...free, courses: free.courses.map((c) => ({ ...c, mat: 'X-1' })) })).includes('tank-no-plate'), 'a steel that is not known: refused'); ok(codes(plan(T1)).includes('tank-uncalc'), 'without a standard it says that nobody checked it');
  const m = new Model(); put(m, free); ok(m.state.gens[0].rec.courses.every((c) => c.t === null) && !/calc|need/.test(JSON.stringify(m.state.gens[0].rec)), 'the record keeps them open, and no result');
  // measured outside with 3/16 in. plate: API 12D 750, 15 ft 6 in.
  const D = plan({ ...T1, dia: 4724.4, diaAt: 'out', courses: [course(2438.4, 4.7625)], stock: { l: 12192, w: 2438.4, trimL: 0, trimW: 0 } }); near(D.stats.D, 4719.6375, 1e-6, 'the middle of the plate'); ok(D.stats.n === 2, `two plates of ${Math.PI * 4719.6 / 2}`); ok(!hard(D).length, 'a whole sheet with no trim'); const U = plan({ ...T1, dia: 4724.4, courses: [course(2438.4, 4.7625)], stock: { l: 2500, w: 2438.4, trimL: 10, trimW: 10 }, plates: 2 }); ok(hard(U).includes('tank-stock'), 'with a trim it does not fit');
}
// ---- refused or told ----
{
  for (const [name, rec, code, h] of [['40 m', { ...T1, dia: 40000 }, 'tank-dia', true], ['too many plates', { ...T1, dia: 20000, courses: Array(20).fill(0).map(() => course(300, 6)), plates: 0, stock: { l: 2500, w: 1830 } }, 'tank-stock', true], ['more than a model holds', { ...T1, dia: 20000, courses: Array(20).fill(0).map(() => course(300, 6)), plates: 24, stock: { l: 6000, w: 1830 } }, null, false], ['level seams', { ...T1, stag: 10 }, 'tank-stag', false], ['a sheet too narrow for the course', { ...T1, stock: { l: 6000, w: 1810, trimL: 10, trimW: 10 } }, 'tank-upright', false],
    ['a level over the top', { ...T1, liquid: { from: 'overflow', level: 9000 } }, 'tank-no-calc', true], ['square edges', { ...T1, vj: square }, 'square', false]]) { const r = plan(rec); ok(code ? r.problems.some((p) => p.code === code && !!p.hard === h) : !hard(r).length, `${name}: ${codes(r)}`); for (const p of r.problems) { const s = I.t('gen.prob.' + p.code, p.fills); ok(!/\{\w+\}|gen\.|undefined|NaN/.test(s), 'in words: ' + s); } }
  ok(!codes(plan({ ...T1, code: 'awwa-d100-21', liquid: { G: 1, ca: 0 }, stag: 0 })).includes('tank-stag'), 'AWWA lets seams be in line'); const m = new Model(), was = J(m), e = throws(() => put(m, { ...T1, dia: 40000 })); ok(/30000/.test(e) && J(m) === was, 'refused, and nothing made: ' + e);
  for (const part of LATER) { ok(cleanRec({ ...T1, [part]: { t: 6 } }) === null, `a record with ${part} is not read`); ok(buildTank({ ...cleanRec(T1), [part]: { t: 6 } }, opts).problems.some((p) => p.code === 'tank-later' && p.hard), `${part}: refused in words`); }
}
// ---- the most a model holds ----
{
  const big = { ...T1, dia: 20000, plates: 24, courses: Array(20).fill(0).map(() => course(300, 6)) }, m = new Model(), r = put(m, big); ok(m.state.members.length === 480 && !r.notes.length, '480 plates'); const was = J(m), e = throws(() => put(m, { ...T1, origin: [50000, 0, 0] })); ok(/500/.test(e) && !/shell\.err/.test(e) && J(m) === was, 'the next one does not go in: ' + e);
}
// ---- turned, copied, mirrored ----
{
  const m = new Model(), g = put(m, { ...T1, dia: 5000, name: 'TK-1' }), refs = m.state.members.map((x) => ({ kind: 'member', id: x.id })), W = build(m.state).welds.length; m.change('t', (tx) => T.transformRefs(tx, tx.s, refs, T.rotateXf([0, 0, 0], 40))); ok(!genLosses(m.state, m.gen(g.id)).changed.length && Math.abs(m.gen(g.id).rec.angle - 40) < 1e-6 && !build(m.state).problems.length, 'turned, its form goes along');
  const n = m.state.members.length; const again = put(m, m.gen(g.id).rec, { id: g.id, keep: true }); ok(!again.added && !again.removed && m.state.members.length === n, 'and is the same when made again');
  { const w = new Model(); put(w, { ...T1, dia: 5000 }); const old = w.state.gens[0], clip = C.readClip(JSON.parse(JSON.stringify(C.copyClip(w.state, w.state.members.map((x) => ({ kind: 'member', id: x.id }))).clip))); w.change('p', (tx) => C.pasteInto(tx, clip, [9000, 0, 500])); const g2 = w.state.gens[1], b = build(w.state); ok(w.state.gens.length === 2 && JSON.stringify(g2.rec) === JSON.stringify({ ...old.rec, origin: [9000, 0, 500] }), 'a copy has its own form, in its place'); ok(!b.problems.length && shells(b).length === 2 * old.rec.courses.length * 3, 'all of it ' + shells(b).length); }
  m.change('m', (tx) => T.transformRefs(tx, tx.s, refs, T.mirrorXf([5000, 0], [5000, 1000]))); const b = build(m.state); ok(!m.gen(g.id) && b.welds.length === W && !b.problems.length && !clashCheck(m.state, b).clashes.length, `mirrored, it is steel without a form, welds and all: ${b.welds.length} of ${W}`);
}
console.log(`tank-shell: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
