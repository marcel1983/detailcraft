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

console.log(`mark rules: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
