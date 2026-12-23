#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-mark-rules.mjs — the mark rules of a project (mark-rules.js, marks-by-rule.js, mark-plan.js): series and start numbers, what makes two pieces
 * equal, the order, main parts, places, kept marks, the preview, the file, and every output with the same mark. Invented examples only.
 *   node bin/test-detailcraft-mark-rules.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), R = await load('mark-rules.js'), P = await load('mark-plan.js'), K = await load('kept-marks.js'), F = await load('file-names.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const eq = (a, b, m) => { const s = JSON.stringify(a), t = JSON.stringify(b); ok(s === t, m + ': ' + s + ' vs ' + t); };

const make = (fn) => { const m = new Md.Model(Md.starterState('Example')), id = {}; m.change('make', (tx) => fn(tx, id)); return { m, id }; };
const reopen = (m) => { const r = Md.readModel(m.toJSON()); return new Md.Model(r.model?.state || r.state || r); };
const look = (m) => { const built = build(m.state), o = R.markOpts(m.state), marks = Mk.markParts(built, o); marks.footingMark = Mk.markFootings(m.state.footings, o); return { built, marks }; };
const rule = (m, r) => { m.change('rules', (tx) => tx.setNumbering({ rules: r && { v: 1, ...r } })); return look(m); };
const beam = (tx, x, y, o = {}) => tx.addMember({ type: 'beam', profile: 'W12X26', start: [x, y, 3000], end: [x + (o.L || 4000), y, 3000], ...o });
const plate = (tx, on, x, y, o = {}) => { const id = tx.addMember({ type: 'plate', profile: 'PL10X100', position: 'middle', start: [x, y - 100, 3000], end: [x, y - 300, 3000], ...o }); if (on) tx.setAttach([id], on); return id; };
const unique = (marks) => { for (const k of ['parts', 'assemblies']) { const l = marks[k].map((r) => r.mark.toLowerCase()); ok(new Set(l).size === l.length, k + ' marks differ in more than case: ' + l); } };

// ---- reading rules ----
eq(R.cleanRules(null), null, 'no rules'); eq(R.cleanRules({ v: 2 }), null, 'rules of a later build');
eq(R.cleanRules({ v: 1, sep: '/', pad: 9, main: 'x', grade: 0, holes: 7, order: 'z', rows: [{ of: 'part', pre: 'a:b' }, { of: 'asm', pre: '9x' }, { of: 'x', pre: 'A' }, { of: 'part', pre: 'X', start: 0 }, { of: 'part', pre: 'X', phases: '4-2' }] }), { v: 1 }, 'nothing of it can be used');
eq(R.cleanRules({ v: 1, base: { part: { beam: { pre: 'b', start: 1 }, plate: { pre: '', start: 1001 } } }, rows: [{ of: 'part', pre: 'S', start: 5, phases: '2, 4-6', profile: 'W*' }], sep: '-', holes: 1, grade: true }), { v: 1, base: { part: { plate: { pre: '', start: 1001 } } }, rows: [{ of: 'part', phases: '2, 4-6', profile: 'W*', pre: 'S', start: 5 }], sep: '-' }, 'only what differs from the usual is kept');
ok(R.badRules({ v: 1, rows: [{ of: 'part', pre: 'a:b' }] }) && !R.badRules({ v: 1, rows: [{ of: 'part', pre: 'A' }] }), 'a rule left out is told');
eq(R.cleanRules({ v: 1, rows: Array.from({ length: 500 }, () => ({ of: 'part', pre: 'A' })) }).rows.length, R.MAX_ROWS, 'no more than so many rows');
ok(R.wild('W*, HSS*', 'hss 6x6x1/4') && !R.wild('W*', 'HSS6X6') && R.wild('*X26', 'W12X26') && R.wild('W*X*6', 'W12X26') && !R.wild('W12', 'W12X26') && R.wild('L4*x*', 'L4X4X3/8') && !R.wild('AB*BA', 'ABA'), 'wildcards');
{ const t0 = Date.now(); R.wild('*a'.repeat(60) + 'b', 'a'.repeat(4000)); ok(Date.now() - t0 < 200, 'a nasty pattern takes no time'); }
eq(R.schemeOf({ v: 1, base: { part: { beam: { pre: 'v', start: 1 } } }, sep: '-', pad: 2 })?.scheme?.part?.beam, 'v-', 'a separator is said by a scheme');
eq(R.schemeOf({ v: 1, base: { part: { beam: { pre: 'v', start: 5 } } } }), null, 'a start number is not');
{ const s = { v: 1, base: { part: { beam: { pre: 'v', start: 1 } } }, sep: '-', pad: 2 }; eq(R.rulesOf({ scheme: R.schemeOf(s).scheme }), s, 'and read back the same'); }

{ // a condition that cannot be read takes its row away, it does not widen it; and that is said
  const row = (o) => ({ v: 1, rows: [{ of: 'part', pre: 'Q', start: 1, ...o }] });
  for (const o of [{ phases: [2] }, { phases: 2 }, { phases: '1, '.repeat(50) + '2' }, { profile: ['W*'] }, { name: 'x'.repeat(121) }, { kinds: 'beam' }, { kinds: ['beam', 'roof'] }]) ok(!R.cleanRules(row(o)).rows && R.badRules(row(o)), 'left out and said: ' + JSON.stringify(o).slice(0, 50));
  for (const o of [{ sep: '/' }, { pad: 9 }, { main: 'x' }, { holes: 4 }, { order: 'x' }, { pos: 1 }, { grade: 0 }, { base: { foot: { pre: '//' } } }]) ok(R.badRules({ v: 1, ...o }), 'said: ' + JSON.stringify(o));
  ok(!R.badRules({ v: 1, sep: '', pad: 0, main: '', holes: 1, order: 'size', grade: true, finish: true, camber: true, pos: false, loc: false, rows: [], base: { part: {}, asm: {}, foot: { pre: 'F', start: 1 } } }), 'what is usual is not odd');
}
// ---- the usual marks with empty rules, and series ----
{
  const { m, id } = make((tx, id) => { id.a = beam(tx, 0, 0); id.b = beam(tx, 0, 5000); id.c = beam(tx, 0, 9000, { L: 3000 }); id.p = plate(tx, id.a, 1000, 0); id.q = plate(tx, id.b, 1000, 5000); });
  const was = look(m), all = (k) => JSON.stringify([k.parts.map((r) => [r.mark, r.count, r.ids]), k.assemblies.map((r) => [r.mark, r.count, r.main, r.members])]);
  const now = rule(m, {}); eq(all(now.marks), all(was.marks), 'rules that say nothing number as before');
  ok(m.toJSON().includes('"version": 10') || JSON.parse(m.toJSON()).version === 10, 'a file with rules is version 10');
  m.undo(); ok(JSON.parse(m.toJSON()).version < 10 && !('rules' in m.state.numbering), 'undone: the file of before'); 
  const s = rule(m, { base: { part: { beam: { pre: 'b', start: 101 }, plate: { pre: 'P', start: 501 } }, asm: { beam: { pre: 'BM', start: 200 } } }, sep: '-', pad: 4 });
  eq([...s.marks.partMark.values()], ['b-0101', 'b-0101', 'b-0102', 'P-0501', 'P-0501'], 'prefix, separator, digits, start');
  eq([...s.marks.asmMark.values()], ['BM-0200', 'BM-0200', 'BM-0201'], 'assemblies');
  const back = reopen(m); eq(back.state.numbering, m.state.numbering, 'saved and opened');
  const shared = rule(m, { base: { part: { beam: { pre: '', start: 1001 }, plate: { pre: '', start: 1001 } }, asm: { beam: { pre: 'a', start: 1 } } } });
  eq([...new Set(shared.marks.partMark.values())], ['1001', '1002', '1003'], 'one series for beams and plates, without a prefix'); unique(shared.marks);
  const sp = rule(m, { rows: [{ of: 'part', kinds: ['beam'], profile: 'W12*', name: 'Roof*', pre: 'R', start: 1 }, { of: 'asm', phases: '2-3', pre: 'Z', start: 7 }] }); eq([...new Set(sp.marks.partMark.values())], ['b1', 'b2', 'p1'], 'a row that fits nothing');
  m.change('x', (tx) => { tx.updateMember(id.a, { name: 'Roof beam' }); tx.addPhase(); tx.updateMember(id.c, { phase: 2 }); }); const w = look(m);
  eq([w.marks.partMark.get(id.a), w.marks.partMark.get(id.b), w.marks.asmMark.get(id.c)], ['1-R1', '1-b1', '2-Z7'], 'rows by name and by phase, with the phase in front');
}
// ---- what makes two pieces equal ----
{
  const { m, id } = make((tx, id) => { id.a = beam(tx, 0, 0); id.b = beam(tx, 0, 5000, { material: 'A36' }); id.c = beam(tx, 0, 9000, { camber: 20 }); id.d = beam(tx, 0, 12000, { finish: 'Galvanized' }); id.e = beam(tx, 0, 15000); tx.addHole(id.a, { face: 'web', x: 500, y: 150, d: 22 }); tx.addHole(id.e, { face: 'web', x: 501, y: 150, d: 22 }); });
  const n = (r) => rule(m, r).marks.parts.length;
  eq([n({}), n({ grade: false }), n({ grade: false, camber: false }), n({ grade: false, camber: false, finish: false }), n({ holes: 2 })], [5, 5, 4, 3, 4], 'grade, camber, finish and hole places');
  const { marks } = rule(m, { grade: false, camber: false, finish: false, holes: 2 }), row = marks.parts.find((r) => r.count === 3);
  ok(row && /A36/.test(row.material) && row.material.includes(' / '), 'a row of two grades says both: ' + row?.material);
  eq(Object.keys(marks.byRule.mixed.get('part:' + row.mark)).sort(), ['camber', 'finish', 'grade'], 'and what is mixed');
  ok(JSON.parse(m.toJSON()).version === 10 && reopen(m).state.members.some((x) => x.finish === 'Galvanized'), 'the finish is in the file');
}
{   // plates with one hole a little off, turned and mirrored, shaped and with slots
  const { m } = make((tx) => {
    const sh = (dx, turn) => { const id = tx.addMember({ type: 'plate', profile: 'PL10X200', position: 'middle', start: turn ? [300, 0, 0] : [0, 0, 0], end: turn ? [0, 0, 0] : [300, 0, 0], outline: { pts: turn ? [[0, -100], [250, -100], [300, 0], [300, 100], [0, 100]] : [[0, -100], [300, -100], [300, 100], [50, 100], [0, 0]] } }); tx.addHole(id, { face: 'plate', x: turn ? 100 + dx : 200 - dx, y: 20 * (turn ? 1 : -1), d: 18, slot: { run: 10, a: 0 } }); return id; };
    sh(0, false); sh(1.4, false); sh(0.3, true); sh(6, false);
  });
  const n = (r) => rule(m, r).marks.parts.map((x) => x.count).sort().join(); ok(n({}) !== n({ holes: 2 }), 'shaped plates: ' + n({}) + ' / ' + n({ holes: 2 })); eq(n({ holes: 2 }).split(',').length, 2, 'shaped plates within 2 mm are one, drawn from either end');
}
// ---- order, places, main parts ----
{
  const { m, id } = make((tx, id) => { id.far = beam(tx, 20000, 10000, { L: 6000 }); id.near = beam(tx, 0, 0, { L: 3000 }); id.mid = beam(tx, 10000, 0, { L: 4000 }); id.mid2 = beam(tx, 10000, 10000, { L: 4000 }); id.p = plate(tx, id.near, 500, 0); });
  m.change('grid', (tx) => { tx.s.grids = { x: [{ name: 'A', at: 0 }, { name: 'B', at: 12000 }, { name: 'C', at: 22000 }], y: [{ name: '1', at: 0 }, { name: '2', at: 10000 }] }; });
  const o = (order) => { const k = rule(m, { order, pos: true }).marks; return [id.near, id.mid, id.mid2, id.far].map((q) => k.partMark.get(q)); };
  eq([o('size'), o('gridx')], [['b3', 'b2', 'b2', 'b1'], ['b1', 'b2', 'b2', 'b3']], 'by size, by grid');
  const k = look(m).marks; eq([k.byRule.posOf(id.mid), k.byRule.posOf(id.mid2), k.byRule.posOf(id.near)], ['B2/1', 'B2/2', 'B1/1'], 'a number for each place');
  const mm = rule(m, { main: 'asm', sep: '-' }).marks; for (const a of mm.assemblies) eq(a.main, a.mark, 'the main part has the mark of its assembly');
  ok(!mm.partMark.get(id.p).toLowerCase().startsWith('b-'), 'a plate has its own'); unique(mm);
}
// ---- kept marks stay; the plan ----
{
  const { m, id } = make((tx, id) => { id.a = beam(tx, 0, 0); id.b = beam(tx, 0, 5000); id.c = beam(tx, 0, 9000, { L: 3000 }); id.p = plate(tx, id.a, 1000, 0); });
  let w = look(m); const old = new Map(w.marks.partMark), oldA = new Map(w.marks.asmMark);
  m.change('keep', (tx) => tx.keepMarks(K.keptFrom(w.marks, m.state.footings).filter((k) => k.ids.includes(id.a))));
  const go = (next, o) => { w = look(m); const plan = P.planNumbering(m.state, w.built, w.marks, next, o); m.change('apply', (tx) => P.applyPlan(tx, plan)); const got = look(m).marks; eq([...got.partMark, ...got.asmMark], [...plan.marks.partMark, ...plan.marks.asmMark], 'the preview is what comes'); unique(got); return { plan, got }; };
  const r1 = go({ rules: { v: 1, base: { part: { beam: { pre: 'V', start: 10 } }, asm: { beam: { pre: 'VM', start: 10 } } } } });
  eq([r1.got.partMark.get(id.a), r1.got.asmMark.get(id.a)], [old.get(id.a), oldA.get(id.a)], 'a kept mark stays with other rules');
  ok(/^V1\d$/.test(r1.got.partMark.get(id.c)), 'the others change'); ok(r1.plan.changes.every((c) => c.from !== c.to) && r1.plan.changes.some((c) => c.to === r1.got.partMark.get(id.c)), 'and are listed');
  const back = reopen(m); eq([...look(back).marks.partMark], [...r1.got.partMark], 'the same after opening');
  const r2 = go({ rules: null }); eq([r2.got.partMark.get(id.a), 'rules' in m.state.numbering, m.state.keptMarks.some((k) => k.f)], [old.get(id.a), false, false], 'back to the usual marks, and to a file every build reads');
  const r3 = go({ scheme: { part: { beam: 'x-' }, asm: { beam: 'X-' }, pad: 0 } }); eq(r3.got.partMark.get(id.a), old.get(id.a), 'a scheme does not change kept marks either'); ok(!!m.state.numbering.rules, 'it is kept as rules then');
  m.change('move', (tx) => tx.updateMember(id.a, { end: [4500, 0, 3000] })); eq(look(m).marks.asmMark.get(id.a), oldA.get(id.a), 'a changed piece keeps its kept mark');
  const r4 = go({ scheme: { part: { beam: 'x-' }, asm: { beam: 'X-' }, pad: 0 } }, { release: true }); eq([!!m.state.keptMarks, r4.got.partMark.get(id.a).slice(0, 2), !!m.state.numbering.scheme], [false, 'x-', true], 'with leave, all change');
  m.undo(); eq(look(m).marks.asmMark.get(id.a), oldA.get(id.a), 'undone');
}
// ---- file names ----
eq(F.distinctNames([{ name: 'b1.nc1' }, { name: 'B1.nc1' }, { name: 'B1 (2).nc1' }, { name: 'COM1.dxf' }, { name: 'x.nc1' }]).files.map((f) => f.name), ['b1.nc1', 'B1 (3).nc1', 'B1 (2).nc1', 'COM1 (2).dxf', 'x.nc1'], 'names Windows can tell apart');

// ---- many rules on the sample frame, with some marks kept: what was kept stays, no mark is given twice, the preview is what comes ----
const { sampleModel } = await load('sample.js'), sampleState = () => { const q = sampleModel(); return structuredClone(q.state || q); };
{
  let seed = 7; const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 65536) % n; }, any = (l) => l[rnd(l.length)];
  const some = () => { const r = { v: 1, base: { part: {}, asm: {} }, rows: [] }; for (const of of ['part', 'asm']) for (const k of R.KINDS) if (!rnd(3)) r.base[of][k] = { pre: any(['B', 'b', '', 'X1', 'P', 'c', 'V-']), start: any([1, 1, 10, 501]) };
    for (let i = rnd(4); i--;) r.rows.push({ of: any(['part', 'asm']), pre: any(['Z', 'b', 'B', '', 'C']), start: any([1, 2, 100]), ...(rnd(2) ? { kinds: [any(R.KINDS)] } : {}), ...(rnd(3) ? {} : { profile: any(['W*', 'HSS*', 'PL2*']) }) });
    return { ...r, sep: any(R.SEPS), pad: rnd(4), main: any(['', 'asm']), order: any(R.ORDERS), pos: !!rnd(2), loc: !!rnd(2), grade: !!rnd(2), camber: !!rnd(2), finish: !!rnd(2), holes: any([1, 2, 5]) }; };
  for (let run = 0; run < 60; run++) {
    const m = new Md.Model(sampleState()); let w = look(m), all = true, stay = true, twice = false, same = true;
    for (let step = 0; step < 3; step++) {
      const kept = K.keptFrom(w.marks, m.state.footings).filter(() => !rnd(3)), was = Object.fromEntries([['part', w.marks.partMark], ['asm', w.marks.asmMark]]);
      m.change('keep', (tx) => tx.keepMarks(kept)); const w0 = look(m); for (const [k, id, v] of ['partMark', 'asmMark'].flatMap((q) => [...w.marks[q]].map((e) => [q, ...e]))) if (w0.marks[k].get(id) !== v) { all = false; if (process.env.SHOW) console.log('kept', run, step, k, id, v, w0.marks[k].get(id), JSON.stringify(m.state.numbering), JSON.stringify(m.state.keptMarks.map((q) => q.id))); }
      const plan = P.planNumbering(m.state, w0.built, w0.marks, { rules: some() }); m.change('go', (tx) => P.applyPlan(tx, plan)); w = look(reopen(m));
      same &&= JSON.stringify([...w.marks.partMark, ...w.marks.asmMark, ...w.marks.footingMark]) === JSON.stringify([...plan.marks.partMark, ...plan.marks.asmMark, ...plan.marks.footingMark]);
      for (const k of kept) { const of = k.id.split(':')[0], now = { part: w.marks.partMark, asm: w.marks.asmMark, foot: w.marks.footingMark }[of]; for (const id of k.ids) if (now.get(id) !== k.m) { stay = false; if (process.env.SHOW) console.log(run, step, k.id, id, was[of]?.get(id), now.get(id), JSON.stringify(m.state.numbering)); } }
      const P1 = w.marks.parts.map((r) => r.mark.toLowerCase()), A1 = w.marks.assemblies.map((r) => r.mark.toLowerCase()); twice ||= new Set(P1).size !== P1.length || new Set(A1).size !== A1.length;
      const asm = new Map(w.marks.assemblies.map((r) => [r.mark, r])), rules = m.state.numbering.rules; if (rules) for (const r of w.marks.parts) if (asm.has(r.mark)) twice ||= rules.main !== 'asm' && !kept.length || (rules.main === 'asm' && !r.ids.every((id) => w.marks.asmOf.get(id) === id) );
    }
    ok(all && stay && !twice && same, `run ${run}: ${JSON.stringify({ all, stay, twice, same })}`);
  }
}
// ---- a file from anywhere ----
{
  const j = JSON.parse(new Md.Model(sampleState()).toJSON()); j.version = 10; j.members[0].finish = 'x'.repeat(500) + '\u0000<b>'; j.keptMarks = [{ id: 'part:b1', m: 'b1', p: 1, s: '0123456789ABCDEF', ids: ['m1', '__proto__', 5], f: 'nope', n: [1, 'a', 3], o: ['x', '0123456789ABCDEF'] }, { id: 'part:<i>', m: '<i>', s: '0123456789ABCDEF', ids: [] }];
  j.numbering = { rules: { v: 1, rows: [...Array.from({ length: 100000 }, () => ({ of: 'part', pre: '<x>' })), { of: 'part', pre: 'Q', profile: '*'.repeat(1e5) }], base: { part: { __proto__: { pre: 'A' }, constructor: { pre: 'Z', start: 1 }, beam: { pre: 5, start: 'x' } } } } };
  const r = Md.readModel(JSON.stringify(j)); ok(r.warnings.length > 0, 'what cannot be read is said'); ok(r.state.members[0].finish.length <= R.FINISH_LEN && !r.state.numbering.rules.base && !('f' in r.state.keptMarks[0]) && !('n' in r.state.keptMarks[0]) && r.state.keptMarks.length === 1, 'and left out');
  const v = JSON.parse(new Md.Model(sampleState()).toJSON()); v.version = Md.VERSION_LAST + 1; let no = ''; try { Md.readModel(JSON.stringify(v)); } catch (e) { no = e.message; } ok(!!no, 'a later file is refused');
}
// ---- the template, and the copy for a build without rules ----
{
  const T = await load('project-template.js'), rules = R.cleanRules({ v: 1, base: { part: { beam: { pre: 'v', start: 100 } } }, main: 'asm' });
  const a = T.templateOf({}, { rules }), b = T.cleanTemplate(JSON.parse(JSON.stringify(a))); eq([a.version, b.numbering.rules, T.templateOf({}, { scheme: null }).version, T.templateOf({}, { rules: { v: 1, pad: 2 } }).numbering], [2, rules, 1, { scheme: { part: {}, asm: {}, pad: 2 } }], 'rules in a template, and a plain one as every build reads it');
  const m = new Md.Model(sampleState()); m.change('f', (tx) => tx.updateMember(m.state.members[0].id, { finish: 'Primer' })); rule(m, { ...rules, sep: '-', pos: true });
  const { built, marks } = look(m), o = P.withoutRules(m.state, built, marks), c = new Md.Model(o.state); ok(JSON.parse(c.toJSON()).version < 10 && o.n > 0 && m.state.members[0].finish === 'Primer', 'the copy needs no version 10, says how many differ, and the model is left alone');
  eq(P.withoutRules(sampleState(), built, marks), null, 'nothing to take out of a plain model');
}
// ---- every output says the same mark ----
{
  const m = new Md.Model(sampleState()); m.change('f', (tx) => { tx.updateMember(m.state.members[0].id, { material: 'A36' }); });
  const { built, marks } = rule(m, { base: { asm: { column: { pre: 'COL', start: 7 } } }, main: 'asm', sep: '-', pad: 2, pos: true, loc: true, grade: false });
  const D = await load('drawings.js'), Sh = await load('shop.js'), { writeIfc } = await load('ifc.js'), { kissFile } = await load('kiss.js'), { cutFiles } = await load('cutfile.js'), { listSheets } = await load('lists-xlsx.js'), { cutList } = await load('nest.js').then((n) => ({ cutList: n }));
  const words = (s) => s.sheets.flatMap((q) => q.items || q.S?.items || []).filter((i) => i.k === 'text').map((i) => i.s), dw = D.drawingSet(m.state, built, marks, {}), W1 = words(dw), sh = Sh.shopSet(built, marks, { state: m.state }), W2 = words(sh), a = marks.assemblies.find((r) => r.ids.includes(m.state.members[0].id));
  ok(!!a && W1.some((s) => s.startsWith(a.mark + '/2')) && dw.sheets.some((q) => q.id === 'assembly:' + a.mark), 'plans and assembly drawings: ' + a?.mark); ok(sh.sheets.some((q) => q.number === a.mark) && W2.some((s) => s.includes(a.mark + '/1')), 'part drawings with where they go'); ok(W2.some((s) => /several steel grades/.test(s)) && W1.some((s) => /several steel grades/.test(s)), 'mixed grades are said');
  const kiss = kissFile(m.state, built, marks, { metric: true }), txt = kiss.text || kiss.data || String(kiss); ok(txt.includes('A-' + a.mark), 'KISS'); const ifc = writeIfc(m.state, built, marks); ok(String(ifc).includes("'" + a.mark + "/2'") && /'Location'/.test(String(ifc)), 'IFC');
  ok(cutFiles(built, marks).every((f) => marks.parts.some((r) => f.name.startsWith(r.mark + ' '))), 'cutting files');
  const pieces = cutList.piecesFromMarks(marks, built).filter((q) => q.mark === a.mark); ok(pieces.length === 2 && pieces.reduce((n, q) => n + q.count, 0) === marks.parts.find((r) => r.mark === a.mark).count && pieces.every((q) => !q.material.includes('/')), 'steel is bought by its own grade');
}

// ---- an issued sheet is the same one in another language, and says it changed when its marks do ----
{
  const I = await load('i18n.js'), D = await load('drawings.js'), Is = await load('issues.js'), lang = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8')), m = new Md.Model(sampleState());
  m.change('f', (tx) => { const [a, b] = m.state.members; tx.updateMember(a.id, { material: 'A36', finish: 'Galvanized' }); tx.updateMember(b.id, { finish: 'Primer' }); }); rule(m, { grade: false, finish: false, pos: true, loc: true, sep: '-', pad: 3, main: 'asm' });
  const draw = () => { const { built, marks } = look(m); return { ...D.drawingSet(m.state, built, marks, {}), built, marks }; };
  I.init({ strings: lang('en'), locale: 'en' }); const en = draw(), ids = en.sheets.map((q) => q.id); m.change('issue', (tx) => { tx.addIssues(Is.planIssue(en.sheets, [], ids, { date: '2026-01-02', plain: en.plain() })); tx.keepMarks(K.keptFrom(en.marks, m.state.footings)); });
  const changed = () => { const q = draw(), st = Is.sheetStatus(q.sheets, m.state.issues); return q.sheets.filter((x) => st.get(x.id).changed).map((x) => x.id); };
  eq(changed(), [], 'nothing changed by issuing'); I.init({ strings: { ...lang('en'), ...lang('es-MX') }, locale: 'es-MX' }); ok(I.t('mrule.sheet.finish', { finish: '' }) !== lang('en')['mrule.sheet.finish'], 'the page is in Spanish'); eq(changed(), [], 'nor by reading it in Spanish'); I.init({ strings: lang('en'), locale: 'en' });
  const l = look(m), plan = P.planNumbering(m.state, l.built, l.marks, { rules: { ...m.state.numbering.rules, base: { asm: { column: { pre: 'K', start: 1 } } } } }); eq([plan.changes.length, plan.stay > 0], [0, true], 'issued marks stay under other prefixes'); m.change('go', (tx) => P.applyPlan(tx, plan)); eq(changed(), [], 'and their sheets with them');
}
// ---- two people at once ----
{
  const { createLive } = await load('live.js'), a = new Md.Model(sampleState()), b = new Md.Model(sampleState()), wire = [], LA = createLive(() => a), LB = createLive(() => b); LA.bind({ c: 1, on() {}, localChange: (x) => wire.push(x), undoStack: [], redoStack: [], pending: [], canUndo: () => false, canRedo: () => false });
  rule(a, { rows: [{ of: 'part', pre: 'T', start: 5, profile: 'W*' }], pos: true }); a.change('f', (tx) => { tx.updateMember(a.state.members[0].id, { finish: 'Galvanized' }); tx.keepMarks(K.keptFrom(look(a).marks, a.state.footings)); });
  const ops = wire.map((x) => x.ops || x).flat(); eq(LB.validate(ops), null, 'the rules are taken'); LB.apply(ops, 'remote'); eq([b.state.numbering, b.state.keptMarks, b.state.members[0].finish], [a.state.numbering, a.state.keptMarks, 'Galvanized'], 'both have them'); eq([...look(b).marks.asmMark], [...look(a).marks.asmMark], 'and the same marks');
  eq([{ rules: { v: 1, sep: '/' } }, { rules: { v: 1, rows: [{ of: 'part', pre: '../x' }] } }, { rules: 'x' }].map((v) => LB.validate([{ o: 'put', path: ['numbering'], v }])), Array(3).fill('invalid'), 'what is unsound is not');
}
// ---- the finish goes out and comes back, and two pieces of other finishes are not joined ----
{
  const { m, id } = make((tx, q) => { q.a = beam(tx, 0, 0, { finish: 'Galvanized' }); q.b = beam(tx, 4000, 0, { finish: 'Primer' }); }), { built, marks } = look(m), { joinMembers } = await load('edit-members.js'); let no = ''; try { m.change('j', (tx) => joinMembers(tx, [id.a, id.b])); } catch (e) { no = e.message; } ok(/finish/i.test(no), 'joining says why not: ' + no);
  m.change('same', (tx) => tx.updateMember(id.b, { finish: 'GALVANIZED' })); eq(look(m).marks.parts.length, 1, 'capitals make no other finish');
  const W = await load('ifc/api.js'), api = new W.IfcAPI(); await api.Init(); const back = await (await load('ifc-import.js')).importIfc(W, api, new TextEncoder().encode((await load('ifc.js')).writeIfc(m.state, built, marks))); eq(back.state.members.map((x) => x.finish), ['Galvanized', 'Primer'], 'IFC there and back');
}

{ // marks given while grade, finish or camber did not count stay when it counts again: every output still tells the pieces apart, and issuing again moves nobody
  const N = await load('nc-set.js'), { NC_DEFAULTS } = await load('nc-machine.js'), Ns = await load('nest.js'), W = await load('mark-notes.js'), { kissFile } = await load('kiss.js');
  const odd = { grade: { material: 'A36' }, finish: { finish: 'Galvanized' }, camber: { camber: 20 } }, issue = (m) => m.change('issue', (tx) => tx.keepMarks(K.keptFrom(look(m).marks, [])));
  for (const what of Object.keys(odd)) for (const next of [{ rules: { v: 1 } }, { rules: { v: 1, sep: '-' } }, { rules: { v: 1, main: 'asm' } }, { rules: { v: 1, [what === 'grade' ? 'finish' : 'grade']: false } }, { scheme: null }]) {
    const { m, id } = make((tx, id) => { id.a = beam(tx, 0, 0, { material: 'A992' }); id.b = beam(tx, 0, 5000, { material: 'A992' }); id.c = beam(tx, 0, 9000, { material: 'A992', ...odd[what] }); }), say = what + ' ' + JSON.stringify(next);
    const go = (n) => { const l = look(m), p = P.planNumbering(m.state, l.built, l.marks, n); m.change('rules', (tx) => P.applyPlan(tx, p)); return p; }, marksNow = () => JSON.stringify([[...look(m).marks.partMark], [...look(m).marks.asmMark]]);
    go({ rules: { v: 1, [what]: false } }); eq([...new Set(look(m).marks.partMark.values())], ['b1'], say + ': one mark while it does not count'); issue(m); const was = marksNow();
    const p = go(next); eq(marksNow(), was, say + ': the marks stay'); ok(p.notes.some((n) => n.key === 'mixed' && n.mark === 'b1'), say + ': the preview says the mark is on unlike pieces');
    const { built, marks } = look(m), said = W.saysOf(marks, built.byId.get(id.a), 'b1').join(); ok({ grade: /A992.*A36/, finish: /Galvanized/, camber: /20/ }[what].test(said), say + ': the drawing says it: ' + said);
    if (what === 'grade') {
      eq(marks.parts[0].material, 'A992 / A36', say + ': the list'); ok(/A992 \/ A36/.test(N.ncSet({ built, marks, order: 'X', opt: NC_DEFAULTS }).files[0].data), say + ': the machine file');
      eq(Ns.piecesFromMarks(marks, built).map((q) => [q.material, q.count]), [['A992', 2], ['A36', 1]], say + ': the cut list'); ok(/A36/.test(JSON.stringify(kissFile(m.state, built, marks, { metric: true }))), say + ': KISS');
    }
    issue(m); eq(marksNow(), was, say + ': issued again, nobody moves'); issue(m); eq(marksNow(), was, say + ': nor a third time'); ok(m.state.keptMarks.every((k) => k.o?.length === 1), say + ': the other form stays with the mark');
  }
  const { m } = make((tx) => { beam(tx, 0, 0, { material: 'A992' }); beam(tx, 0, 5000, { material: 'a992' }); }), { marks } = rule(m, {}); ok(!marks.byRule.mixed.size && marks.parts.length === 1, 'the same grade in small letters is no other grade');
}
{ // a special series just added and still empty takes nothing
  const { m, id } = make((tx, id) => { id.a = beam(tx, 0, 0); }), row = { of: 'part', pre: '', start: 1, added: true };
  eq(R.filledRows([row, { ...row, pre: 'X' }, { ...row, kinds: ['beam'] }, { ...row, start: 7 }, { of: 'part', pre: '', start: 1 }]), { rows: [{ ...row, pre: 'X' }, { ...row, kinds: ['beam'] }, { ...row, start: 7 }, { of: 'part', pre: '', start: 1 }], at: [2, 3, 4, 5], blank: [1] }, 'only the untouched one is left out');
  eq(rule(m, { rows: R.filledRows([row]).rows }).marks.partMark.get(id.a), 'b1', 'and the marks stay');
}
console.log(`mark rules: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
