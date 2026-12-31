#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-rc-phases.mjs — the weight of bars by phase: footings, concrete elements and bars read from a file, each in its phase,
 * adding up to the bending schedule; the report's table, CSV, PDF and workbook; a steel lot has none. Invented examples only.
 *   node bin/test-detailcraft-rc-phases.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js'), words = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8'));
I.init({ strings: words('en') });
let pass = 0, fail = 0;
const ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + x)); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), Rb = await load('rebar.js'), Rd = await load('rc-detail.js'), Rp = await load('report.js'), Lx = await load('lists-xlsx.js'), Ns = await load('nest.js'), Ds = await load('dim-style.js'), Ms = await load('rc/mesh.js'), Ph = await load('rc-phases.js').catch(() => ({}));

/** A model as the window keeps it: built, marked and scheduled. */
function made(m) {
  const built = build(m.state), rcb = Rd.rcBuild(m.state); built.rc = rcb;
  const marks = Mk.markParts(built, {}), schedule = Rd.mergeSchedule(Rb.bendingSchedule(m.state.footings), rcb);
  const rep = Rp.phaseReport(m.state, built, marks, schedule);
  return { state: m.state, built, marks, schedule, rcb, rep, kg: rep.phases.map((p) => p.totals.rebar), total: schedule.rows.reduce((s, r) => s + r.totalWeight, 0) };
}
const fresh = (fn) => { const m = new Md.Model(Md.emptyState('Bars')); m.change('made', fn); return m; };
const COL = (x, phase, more = {}) => ({ kind: 'column', x, y: 0, z0: 0, z1: 3000, phase, ...more });
const pdfOf = (r) => Rp.reportSheets(r.rep).flatMap((p) => p.items).filter((i) => i.k === 'text').map((i) => i.s);
const foot = (x, more = {}) => ({ x, y: 0, top: 0, L: 1500, B: 1500, H: 400, ...more });

// By hand, one column 400 x 400 x 3000 of the form's own values:
//   8 #8: 3000 + a compression lap of 0.071 · 420 · 25.4 = 757 → up to 775 = 3775 mm; 8 · 3.775 · 3.973 = 120.0 kg
//   #3 ties of 320 x 320 outside, 1425.8 mm each; 15 of them: 15 · 1.4258 · 0.5595 = 12.0 kg          132.0 kg in all
{
  const m = fresh((tx) => { tx.addPhase('Up'); tx.addRc(COL(0, 2)); }), r = made(m);
  near(r.rep.phases[1].totals.rebar, 132.0, 0.15, 'a column of phase 2 weighs there'); ok(r.rep.phases[0].totals.rebar === 0, 'and nothing in phase 1');
  near(r.rep.totals.rebar, r.total, 1e-6, 'the total is the bending schedule\'s');
  const id = m.state.rc.elements[0].id; m.change('phase', (tx) => tx.setPhaseOf([{ kind: 'rc', id }], 1)); near(made(m).rep.phases[0].totals.rebar, r.total, 1e-6, 'put in phase 1 it weighs there'); m.undo(); near(made(m).rep.phases[1].totals.rebar, r.total, 1e-6, 'undone, in phase 2 again');
}

// with a footing in phase 1: what the PDF and the CSV say of each
{
  const r = made(fresh((tx) => { tx.addPhase('Up'); tx.addFooting(foot(0)); tx.addRc(COL(0, 2)); }));
  near(r.kg[1], 132.0, 0.15, 'the column of phase 2 weighs there'); ok(r.kg[0] > 10, 'the footing in phase 1');
  near(r.kg[0] + r.kg[1], r.total, 1e-6, 'and they add up to the bending schedule'); near(r.rep.totals.rebar, r.total, 1e-6, 'as the total does');
  const pdf = pdfOf(r); ok(pdf.includes(`Rebar in this phase's footings: ${r.kg[0].toFixed(1)} kg (see the bending schedule).`) && pdf.includes("Rebar in this phase's footings and concrete: 132.0 kg (see the bending schedule)."), 'the PDF says whose bars they are');
  ok(Rp.reportCsv(r.rep).includes('Phase 2: Up: rebar (kg),132.0'), 'the CSV has them'); ok(Rp.reportTables(r.rep).summary.length === 4, 'and no line that is not needed');
}

// one mark in two phases: each has its own bars, three columns and one of the same marks
{
  const r = made(fresh((tx) => { for (const [x, p] of [[0, 1], [4000, 1], [8000, 1], [12000, 2]]) tx.addRc(COL(x, p)); }));
  ok(r.schedule.rows.length === 2, 'the four columns share their two marks'); near(r.rep.phases[0].totals.rebar, 3 * r.rep.phases[1].totals.rebar, 1e-6, 'three columns weigh three times one'); near(r.rep.totals.rebar, r.total, 1e-6, 'and add up');
}

// a whole made-up building: footings, columns, beams, slab with an opening, wall, in three phases; bars of two families
const LOOSE = (x, more = {}) => ({ bar: '#5', db: 15.875, pts: [[x, 0, 0], [x + 1000, 0, 0]], rc: 0, mark: '', ...more });
const building = (tx) => {
  tx.addPhase('Frame'); tx.addPhase('Deck');
  tx.addFooting(foot(0)); tx.addFooting(foot(6000, { phase: 2, L: 1837.4, B: 1612.3 })); tx.addFooting(foot(12000, { phase: 2 }));
  for (const [x, p] of [[0, 1], [6000, 2], [12000, 2]]) tx.addRc(COL(x, p));
  tx.addRc({ kind: 'beam', a: [0, 0, 3000], b: [6000, 0, 3000], phase: 2 }); tx.addRc({ kind: 'beam', a: [6000, 0, 3000], b: [12000, 0, 3000], phase: 3, stir: { bar: 'H10', hook: 135, s: 250, ends: { len: 1200, s: 125 }, first: 50 } });
  tx.addRc({ kind: 'slab', x: 3000, y: 3000, z: 3000, L: 6000, B: 4000, t: 200, phase: 3, open: [{ x: 1000, y: 1000, w: 800, h: 800 }] }); tx.addRc({ kind: 'wall', a: [0, 6000], b: [5000, 6000], z0: 0, z1: 3000, phase: 1 });
};
/** What a phase weighs worked out from its bars one by one, with no schedule. */
const oneByOne = (r, n) => r.state.footings.filter((f) => f.phase === n).flatMap((f) => Rb.footingBars(f)).concat(r.rcb.items.filter((i) => i.el.phase === n).flatMap((i) => i.res.groups)).reduce((s, g) => s + g.count * g.length / 1000 * Rd.barOf(g.bar).mass, 0);
{
  const m = fresh(building), was = JSON.stringify(m.state), r = made(m), kg = r.rep.phases.map((p) => p.totals.rebar);
  ok(r.rcb.items.length === 7 && r.rcb.items.every((i) => i.res.groups.length), 'seven elements, all with bars'); ok(kg.every((v) => v > 50), 'every phase has bars', kg.join(' '));
  kg.forEach((v, i) => near(v, oneByOne(r, i + 1), 0.05, 'phase ' + (i + 1) + ' bar by bar'));
  near(kg.reduce((a, b) => a + b, 0), r.total, 1e-6, 'the phases add up to the bending schedule'); near(r.rep.totals.rebar, r.total, 1e-6, 'so does the total'); ok(!r.rep.loose, 'nothing left over');
  ok(JSON.stringify(m.state) === was, 'the report changes nothing in the model');
  // the total of the schedule's own table and of the report's, as they are read
  const T = Rp.reportTables(r.rep), last = T.summary.at(-1).at(-1); ok(last === Rb.scheduleTable(r.schedule.rows).at(-1)[12], 'the same figure in both tables', last);
  ok(T.summary.length === 5 && !T.notes.some((n) => /mesh/.test(n)), 'no line and no note that are not needed');
  const pdf = Rp.reportSheets(r.rep).flatMap((p) => p.items).filter((i) => i.k === 'text').map((i) => i.s); for (const v of kg) ok(pdf.includes(`Rebar in this phase's footings and concrete: ${v.toFixed(1)} kg (see the bending schedule).`), 'the PDF says it under the phase');
  const csv = Rp.reportCsv(r.rep); ok(csv.includes(`Phase 2: Frame: rebar (kg),${kg[1].toFixed(1)}`), 'the CSV too', csv.match(/.*rebar \(kg\).*/g)?.join(' | '));
  const nest = Ns.nestBars(Ns.piecesFromMarks(r.marks)), sheet = Lx.listSheets({ ...r, nest }).find((s) => s.name === I.t('xlsx.phases')); ok(sheet.rows.at(-1).at(-1) === Number(last), 'the workbook as a number');
  const lb = Rp.reportTables(r.rep, { ...Ds.DIM_DEFAULTS, units: 'ftin' }); near(Number(String(lb.summary.at(-1).at(-1)).replace(/[^\d.]/g, '')), r.total * 2.20462, 1, 'in pounds');
  // a lot is of steel: its workbook has no bars of the project, whatever the project has
  const lot = Lx.listSheets({ ...r, schedule: Ph.NO_BARS, nest }).find((s) => s.name === I.t('xlsx.phases')); ok(lot.rows.slice(1).every((q) => q.at(-1) === 0), 'a lot of steel has no bars');
}

// bars read from a file: in no phase, unless one says a phase the project has; a size the table does not have; a mark that a footing has too
{
  const file = (m, loose) => { const j = JSON.parse(m.toJSON()); j.rc = { ...(j.rc || {}), loose }; return new Md.Model(Md.readModel(JSON.stringify(j)).state); };
  const base = fresh((tx) => { tx.addPhase('Two'); tx.addFooting(foot(0)); tx.addRc(COL(0, 2)); }), own = made(base), mark = own.schedule.footRows[0].mark;
  const m = file(base, [LOOSE(0), LOOSE(500, { phase: 2 }), LOOSE(1000, { phase: 7 }), LOOSE(1500, { bar: null, db: 14.5, mark }), LOOSE(2000, { bar: null, db: 14.5, mark, phase: 1 })]), r = made(m);
  // 1 m of #5 is 1.552 kg; 1 m of 14.5 mm is 165.13 mm² · 7850 = 1.2963 kg
  ok(m.state.rc.loose.length === 5, 'five bars read'); ok(r.schedule.rcRows.some((q) => q.mark === mark), 'one has the mark of a footing\'s bar');
  near(r.rep.loose, 2 * 1.552 + 1.2963, 0.003, 'on their own: with no phase, and with one the project does not have');
  near(r.rep.phases[0].totals.rebar, own.rep.phases[0].totals.rebar + 1.2963, 0.002, 'phase 1 has only what says so'); near(r.rep.phases[1].totals.rebar, own.rep.phases[1].totals.rebar + 1.552, 0.002, 'and phase 2');
  near(r.rep.phases.reduce((s, p) => s + p.totals.rebar, 0) + r.rep.loose, r.total, 1e-6, 'phases and the rest add up'); near(r.rep.totals.rebar, r.total, 1e-6, 'and are the total');
  for (const weights of ['gross', 'net', 'both']) { const T = Rp.reportTables(r.rep, { ...Ds.DIM_DEFAULTS, weights }), row = T.summary.at(-2); ok(row[0] === 'Bars read from a file, in no phase' && T.summary.every((q) => q.length === row.length) && row.at(-1) === '4.4' && row.slice(1, -1).every((c) => c === ''), 'a line of their own, ' + weights, row.join('|')); }
  for (const l of ['es-MX', 'es-ES']) { I.init({ strings: words(l), fallback: words('en') }); ok(/^(Varillas|Barras) leídas de un archivo, sin fase$/.test(Rp.reportTables(r.rep).summary.at(-2)[0]), 'in ' + l); } I.init({ strings: words('en') });
  ok(Rp.reportCsv(r.rep).includes('"Bars read from a file, in no phase",,,,,4.4'), 'in the CSV', Rp.reportCsv(r.rep).match(/.*read from.*/)?.[0]);
}

// mesh sheets are no bars: they are told, never added
{
  const slab = (mesh) => made(fresh((tx) => tx.addRc({ kind: 'slab', x: 0, y: 0, z: 0, L: 6000, B: 4000, t: 200, ...(mesh ? { mesh: { bottom: { type: { ...Ms.SHEET_EXAMPLE }, ...Ms.MESH_EXAMPLE } } } : {}) }))), r = slab(true), T = Rp.reportTables(r.rep), kg = r.rcb.mesh.totals.weight;
  ok(kg > 50 && r.rep.totals.rebar < slab(false).rep.totals.rebar, 'the layer has mesh in place of bars'); near(r.rep.totals.rebar, r.total, 1e-6, 'the total stays that of the bars');
  ok(T.notes.at(-1) === `Welded mesh sheets are not in the rebar weights: ${kg.toFixed(1)} kg of wires, in the mesh list of the Concrete tab.`, 'and the mesh is told', T.notes.at(-1));
  ok(!Rp.phaseReport(r.state, r.built, r.marks, Ph.NO_BARS).mesh, 'not in a lot of steel');
}

// bars placed by hand, each in its own phase: a set of five 1 m bars, and a single one with a mark of its own
{
  const at = (x) => ({ o: [x, 0, 0], x: [1, 0, 0], y: [0, 1, 0] }), one = { bar: '#5', shape: 'S', dims: { A: 1000 }, mark: '' };
  const r = made(fresh((tx) => {
    tx.addPhase('Two'); tx.addFooting(foot(0)); tx.addRc(COL(0, 2));
    tx.addPlaced({ ...one, frame: at(5000), phase: 2, set: { path: [[5000, 0, 0], [5000, 0, 800]], rule: { kind: 'fixed', n: 5 }, startOff: 0, endOff: 0, side: 1 } });
    tx.addPlaced({ ...one, frame: at(9000), phase: 1, mark: 'H1' });
  })), none = made(fresh((tx) => { tx.addPhase('Two'); tx.addFooting(foot(0)); tx.addRc(COL(0, 2)); }));
  near(r.kg[1] - none.kg[1], 5 * 1.552, 0.01, 'the set weighs in phase 2'); near(r.kg[0] - none.kg[0], 1.552, 0.003, 'and the single bar in phase 1');
  near(r.kg[0] + r.kg[1], r.total, 1e-6, 'the phases add up to the schedule'); near(r.rep.totals.rebar, r.total, 1e-6, 'as the total does'); ok(r.rep.loose === 0, 'none is without a phase');
  ok(pdfOf(r).some((x) => x.startsWith("Rebar in this phase's footings and concrete") && x.includes(r.kg[0].toFixed(1))), 'the PDF of phase 1 no longer says footings only');
  // a lapped bar: its pieces weigh more than the bar, all in its phase
  const long = made(fresh((tx) => { tx.addPhase('Two'); tx.addPlaced({ ...one, dims: { A: 20000 }, frame: at(0), phase: 2, lapPlan: { mode: 'equal' } }); }));
  near(long.kg[1], long.total, 1e-6, 'a lapped bar, in pieces'); ok(long.kg[0] === 0 && long.total > 20 * 1.552 && long.schedule.rows.length > 0, 'and nothing in phase 1: ' + long.total);
}

// a project whose first phase is not 1: what names a phase it lost goes in the first, as its steel does
{
  const m = fresh((tx) => { tx.addPhase('Two'); tx.addRc(COL(0, 2)); }); m.change('x', (tx) => { tx.s.phases = [{ n: 2, name: '' }, { n: 3, name: '' }]; tx.s.rc.elements = tx.s.rc.elements.map((e) => ({ ...e, phase: 1 })); });
  const r = made(m); near(r.kg[0], r.total, 1e-6, 'nothing is lost'); ok(r.total > 100, 'and there is something');
}

// a project of footings alone reads as it did
{
  const r = made(fresh((tx) => { tx.addPhase(''); tx.addFooting(foot(0)); tx.addFooting(foot(4000, { phase: 2 })); })), pdf = Rp.reportSheets(r.rep).flatMap((p) => p.items).filter((i) => i.k === 'text').map((i) => i.s);
  ok(pdf.filter((s) => s.startsWith("Rebar in this phase's footings: ")).length === 2 && !pdf.some((s) => /concrete|mesh|read from/.test(s)), 'the same words'); near(r.rep.totals.rebar, r.total, 1e-6, 'and the same total');
  const plain = Rp.phaseReport(r.state, r.built, r.marks, Rb.bendingSchedule(r.state.footings)); near(plain.totals.rebar, r.total, 1e-9, 'also with the schedule of the footings alone');
}

console.log(`rc-phases: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
