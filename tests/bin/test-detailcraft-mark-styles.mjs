#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/* test-detailcraft-mark-styles.mjs: the ready ways of numbering, how firm a mark is and why two pieces do not share one (mark-styles.js), with mark-plan.js. No browser. Invented examples only. */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const APP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public_html/assets/apps/detailcraft/dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const words = JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')); (await load('i18n.js')).init({ strings: words });
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), R = await load('mark-rules.js'), P = await load('mark-plan.js'), K = await load('kept-marks.js'), S = await load('mark-styles.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } }, eq = (a, b, m) => { const s = JSON.stringify(a), t = JSON.stringify(b); ok(s === t, m + ': ' + s + ' vs ' + t); };
const look = (m) => { const built = build(m.state), o = R.markOpts(m.state), marks = Mk.markParts(built, o); marks.footingMark = Mk.markFootings(m.state.footings, o); return { state: m.state, built, marks }; };

const id = {}, m = new Md.Model(Md.starterState('Example'));
const beam = (tx, x, y, z = 3000, o = {}) => tx.addMember({ type: 'beam', profile: 'W12X26', start: [x, y, z], end: [x + (o.L || 4000), y, z], ...o });
const plate = (tx, on, x, y, z = 3000, o = {}) => { const p = tx.addMember({ type: 'plate', profile: 'PL10X100', position: 'middle', start: [x, y - 100, z], end: [x, y - 300, z], ...o }); if (on) tx.setAttach([p], on); return p; };
m.change('make', (tx) => {
  id.a = beam(tx, 0, 0); id.b = beam(tx, 0, 2000); id.pa = plate(tx, id.a, 1000, 0); id.pb = plate(tx, id.b, 1000, 2000);   // alike
  id.long = beam(tx, 0, 4000, 3000, { L: 5000 }); id.bare = beam(tx, 0, 6000); id.moved = beam(tx, 0, 8000); id.pm = plate(tx, id.moved, 1500, 8000);
  id.grade = beam(tx, 0, 10000, 3000, { material: 'A36' }); id.other = beam(tx, 0, 12000, 3000, { profile: 'W16X26' }); id.col = tx.addMember({ type: 'column', profile: 'W12X26', start: [0, 0, 0], end: [0, 0, 4000] });
});
const now = look(m), plan = (s, o) => P.planNumbering(m.state, now.built, now.marks, S.nextOf(s), o);

// ---- the styles ----
for (const s of S.STYLES) { eq(R.cleanRules(s.rules), JSON.parse(JSON.stringify(R.cleanRules(R.cleanRules(s.rules)))), s.id + ' is a rule set that reads back'); ok(!R.badRules(s.rules), s.id + ': nothing in it is left out'); for (const k of ['', '.hint']) ok(words['mstyle.' + s.id + k], s.id + k + ' has words'); }
eq([S.styleOf(undefined), S.styleOf({ perPhase: true }), S.styleOf({ rules: { v: 1, pad: 3 } }), S.styleOf({ scheme: { part: { beam: 'v' } } })], ['usual', 'usual', 'own', 'own'], 'what a project has');
for (const s of S.STYLES) { const n = S.nextOf(s.id); eq(S.styleOf({ perPhase: n.perPhase ?? true, rules: n.rules }), s.id, s.id + ' is known again'); eq(S.styleOf(plan(s.id).numbering), s.id, s.id + ' is known again once it is planned'); }
eq(plan('usual').changes.length, 0, 'the usual marks on a new project change nothing');
{ const q = plan('simple').marks, of = (x) => [q.asmMark.get(x), q.partMark.get(x)]; ok(/^B-\d\d$/.test(of(id.a)[0]) && of(id.a)[0] === of(id.a)[1], 'simple: the beam has the mark of its assembly: ' + of(id.a)); ok(/^P-\d\d$/.test(q.partMark.get(id.pa)), 'and its plate is ' + q.partMark.get(id.pa)); eq(of(id.a), of(id.b), 'equal beams share a mark'); eq(q.asmMark.get(id.col), 'C-01', 'the column');
  const l = [...new Set(q.partMark.values())]; eq(new Set(l.map((x) => x.toLowerCase())).size, l.length, 'no two marks differ in capitals only'); }
{ const q = plan('each').marks; eq([id.a, id.b].map((x) => q.byRule.posOf(x)).map((x) => x.split('/')[1]).sort(), ['1', '2'], 'each: a number for every beam in its place'); }
{ const q = plan('place').marks, n = (x) => Number(q.asmMark.get(x).split('-')[1]); ok(n(id.a) < n(id.other) && q.byRule.loc, 'place: along the lines, not by size'); }
{ const c = plan('simple').changes; ok(c.length && c.every((x) => x.ids.length === x.n && new Set(x.ids).size === x.n), 'every change names its pieces'); }
// phases
{ const m2 = new Md.Model(structuredClone(m.state)); m2.change('phase', (tx) => { tx.setPhases?.([{ n: 1, name: '' }, { n: 2, name: '' }]); tx.updateMember(id.other, { phase: 2 }); }); const L = look(m2);
  if (L.state.members.find((x) => x.id === id.other).phase === 2) { const go = (s) => P.planNumbering(m2.state, L.built, L.marks, S.nextOf(s)); ok(/^2-B-\d\d$/.test(go('phase').marks.asmMark.get(id.other)), 'phase: 2-B-01'); ok(/^B-\d\d$/.test(go('simple').marks.asmMark.get(id.other)), 'simple: no phase in the mark');
    const p = go('simple'); m2.change('apply', (tx) => P.applyPlan(tx, p)); eq([m2.state.numbering.perPhase, S.styleOf(m2.state.numbering)], [false, 'simple'], 'applied, with how phases count'); eq([...look(m2).marks.asmMark], [...p.marks.asmMark], 'and the model is marked as it was shown');
    eq(S.whyApart(look(m2), id.a, id.other).why[0].key === 'phase', false, 'phases do not tell pieces apart where they do not count'); ok(S.whyApart(L, id.a, id.other).why.some((w) => w.key === 'phase' && w.a === '1' && w.b === '2'), 'they do where they count'); } else ok(false, 'a member in phase 2'); }

// ---- how firm a mark is ----
{ const s0 = S.markStates(m.state, now.marks); eq([s0.count.kept, s0.count.issued, s0.count.shop, s0.count.free], [0, 0, 0, s0.all], 'nothing is fixed yet'); ok(s0.all === now.marks.parts.length + now.marks.assemblies.length, 'every mark is counted once');
  const m3 = new Md.Model(structuredClone(m.state)), p = plan('simple'); m3.change('fix', (tx) => { P.applyPlan(tx, p); tx.keepMarks(K.keptFrom(p.marks, m3.state.footings)); }); const L = look(m3), s1 = S.markStates(m3.state, L.marks); eq([s1.count.free, s1.count.kept], [0, s1.all], 'applied and fixed in one step'); eq([...L.marks.asmMark], [...p.marks.asmMark], 'with the marks shown');
  m3.change('new', (tx) => { id.n = beam(tx, 0, 20000, 3000, { L: 7000 }); }); const N = look(m3), s2 = S.markStates(m3.state, N.marks); eq(N.marks.asmMark.get(id.a), L.marks.asmMark.get(id.a), 'a new beam changes no fixed mark'); eq(s2.of('asm', N.marks.asmMark.get(id.n)), 'free', 'and its own is provisional');
  const mark = L.marks.asmMark.get(id.a), st = { ...m3.state, issues: [{ sheet: 'assembly:' + mark, number: 'A-1' }] }, s3 = S.markStates(st, L.marks); eq([s3.of('asm', mark), s3.of('part', L.marks.partMark.get(id.pa)), s3.of('asm', L.marks.asmMark.get(id.col))], ['issued', 'issued', 'kept'], 'an issued drawing makes its marks firmer');
  const s4 = S.markStates({ ...st, sendings: [{ asm: [{ m: mark }], part: [] }, { void: true, asm: [{ m: L.marks.asmMark.get(id.col) }], part: [] }] }, L.marks); eq([s4.of('asm', mark), s4.of('asm', L.marks.asmMark.get(id.col))], ['shop', 'kept'], 'in the shop; one called off is not'); }

// ---- why not the same mark ----
const why = (a, b) => { const r = S.whyApart(now, a, b); for (const w of r.why) ok(words['mstyle.why.' + w.key], 'words for ' + w.key); return r; }, keys = (a, b) => why(a, b).why.map((w) => w.key);
eq(why(id.a, id.b), { same: { part: true, asm: true }, why: [] }, 'the same piece'); eq(why(id.a, id.long).why[0], { key: 'length', a: 4000, b: 5000 }, 'another length'); ok(keys(id.a, id.other).includes('profile'), 'another profile'); ok(keys(id.bare, id.grade).join() === 'material', 'another grade: ' + keys(id.bare, id.grade)); ok(keys(id.a, id.col).includes('type'), 'a beam and a column');
{ const r = why(id.a, id.bare); eq([r.same.part, r.same.asm, r.why.map((w) => w.key)], [true, false, ['welded']], 'a plate on one of them'); ok(/PL10X100/i.test(r.why[0].a) && r.why[0].b === '', 'and which: ' + r.why[0].a); }
eq(keys(id.a, id.moved), ['weldedat'], 'the same plate somewhere else'); eq(S.whyApart(now, id.a, 'none'), null, 'a piece that is not there');
{ const m4 = new Md.Model(structuredClone(m.state)); m4.change('keep', (tx) => tx.keepMarks(K.keptFrom(now.marks, []))); m4.change('same', (tx) => tx.updateMember(id.long, { end: [4000, 4000, 3000] })); const L = look(m4); if (L.marks.asmMark.get(id.long) !== L.marks.asmMark.get(id.bare)) eq(S.whyApart(L, id.long, id.bare).why.map((w) => w.key), ['firm'], 'equal now, but a mark was fixed'); else pass++; }

// ---- what is not a difference is not said to be one ----
eq([S.styleOf({ rules: { v: 1 } }), S.styleOf({ perPhase: false, rules: { v: 1 } }), S.styleOf(plan('usual').numbering)], ['usual', 'usual', 'usual'], 'rules that say nothing are the usual marks');
eq(why(id.pa, id.pm).why.map((w) => w.key), ['weldedat'], 'equal plates on beams that differ: what tells the beams apart'); { const r = why(id.pa, id.pb); eq([r.same.part, r.same.asm, r.why.length], [true, true, 0], 'equal plates on equal beams'); }
{ const m5 = new Md.Model(Md.starterState('Studs')), n = {}, studs = (o) => ({ d: 19, length: 100, rows: 1, spacing: 300, where: 'shop', ...o }); m5.change('make', (tx) => { for (const [k, y] of [['none', 0], ['s', 2000], ['more', 4000], ['off', 6000]]) n[k] = beam(tx, 0, y, 3000, { L: 6000 }); });
  m5.change('studs', (tx) => { tx.updateMember(n.s, { studs: studs({}) }); tx.updateMember(n.more, { studs: studs({ spacing: 200 }) }); }); const L = look(m5);
  if (L.built.studs?.get(n.s)) { const r = S.whyApart(L, n.none, n.s); eq(r.why.map((w) => w.key), ['studs'], 'studs on one of them'); eq(S.whyApart(L, n.s, n.more).why.map((w) => w.key), ['studs'], 'more studs'); const B = L.built.studs.get(n.s), moved = new Map(L.built.studs); moved.set(n.none, { ...B, at: B.at.map((a, i) => ({ ...a, x: a.x + (i ? 0 : 60) })) }); const L2 = { ...L, built: { ...L.built, studs: moved } }; L2.marks = Mk.markParts(L2.built, R.markOpts(m5.state)); eq(S.whyApart(L2, n.none, n.s).why.map((w) => w.key), ['studsat'], 'as many studs, one of them moved'); for (const k of ['studs', 'studsat', 'put', 'on']) ok(words['mstyle.why.' + k], 'words for ' + k); } else ok(false, 'a beam with shop studs'); }
{ const h = (x, y) => ({ face: 'web', x, y, d: 22 }), B = (id2, holes) => ({ ...now.built.byId.get(id.bare), id: id2, holes }), A = Mk.holesAlike; ok(A(B('p', [h(100, 30), h(700, -20)]), B('q', [h(3900, 30), h(3300, -20)])), 'turned end for end the holes are the same'); ok(A(B('p', [h(100, 30)]), B('q', [h(100, -30)])), 'and turned over'); ok(!A(B('p', [h(100, 30)]), B('q', [h(140, 30)])), 'one of them is not');
  const O = (outline, holes) => ({ outline, holes }), sq = [[0, 0], [200, 0], [200, 100], [0, 60]], back = [[200, 100], [0, 100], [0, 0], [200, 40]]; ok(A(O(sq, [h(30, 20)]), O(back, [h(170, 80)])), 'a shaped plate drawn from another corner'); ok(!A(O(sq, [h(30, 20)]), O(back, [h(150, 80)])), 'with its hole somewhere else'); ok(A(O(sq, [h(30, 20)]), O([[0, 0], [90, 0], [0, 90]], [h(30, 20)])), 'another outline: nothing is said of the holes'); }
{ const m6 = new Md.Model(structuredClone(m.state)); m6.change('phase', (tx) => { tx.addPhase(); for (const x of [id.b, id.pb]) tx.updateMember(x, { phase: 2 }); }); const L = look(m6); if (L.state.members.find((x) => x.id === id.b).phase === 2) { eq(S.whyApart(L, id.a, id.b).why.map((w) => w.key), ['phase'], 'equal beams with equal plates, in two phases: only the phase'); eq(S.whyApart(L, id.pa, id.pb).why.map((w) => w.key), ['phase'], 'and of their plates too'); } else ok(false, 'a beam in phase 2'); }

console.log(`mark styles: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
