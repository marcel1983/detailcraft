#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/* test-detailcraft-take-out.mjs: a part of the job (scope.js) for the lists, drawings and files: what is in by selection, phase and level, that parts of a job add up to it, that marks and ids stay, and the exporters with and without a part. No browser. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const APP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public_html/assets/apps/detailcraft/dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { build } = await load('build.js'), { markParts, markFootings, bomTables } = await load('marks.js'), { piecesOf, pickedPieces } = await load('prod-state.js'), { boltHomes, partOf, sheetsOfPart } = await load('prod-part.js'), { bendingSchedule } = await load('rebar.js'), { rcBuild, mergeSchedule } = await load('rc-detail.js');
const { scopeOf, notesOf, scopeName, sheetsOfScope } = await load('scope.js'), { indexOf } = await load('find-box.js'), { zOf } = await load('show-refs.js'), { writeIfc } = await load('ifc.js'), { concreteVolumes } = await load('concrete-volume.js'), { phaseReport } = await load('report.js'), { mountExports } = await load('export-ui.js'), { DIM_DEFAULTS } = await load('dim-style.js'), { sampleModel } = await load('sample.js');
let pass = 0, fail = 0; const eq = (a, b, m) => { const s = JSON.stringify(a), t = JSON.stringify(b); if (s === t) pass++; else { fail++; console.log('FAIL ' + m + ': ' + String(s).slice(0, 400) + ' vs ' + String(t).slice(0, 400)); } }, ok = (c, m) => eq(!!c, true, m), near = (a, b, m) => ok(Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b)), m + ' ' + a + ' vs ' + b);

/** Everything the window has of a model. */
function world(m) {
  const state = m.state, built = build(state), rcb = rcBuild(state), marks = Object.assign(markParts(built, { kept: state.keptMarks }), { footingMark: markFootings(state.footings, {}) }); built.rc = rcb;
  const pieces = piecesOf(state, built, marks), schedule = mergeSchedule(bendingSchedule(state.footings), rcb);
  return { state, built, marks, pieces, homes: boltHomes(state, built, pieces), schedule, rcb, index: indexOf(state, { built, marks, rcBox: zOf }) };
}
const M = sampleModel();
M.change('concrete', (tx) => { for (const x of [20000, 24000]) tx.addRc({ kind: 'column', x, y: 0, z0: 0, z1: 4000, w: 400, d: 400 }); tx.addRc({ kind: 'beam', a: [20000, 0, 4000], b: [24000, 0, 4000], w: 300, h: 500 }); });
const w = world(M), S = w.state, before = JSON.stringify(S), sum = (l, f) => l.reduce((s, x) => s + f(x), 0), kg = (W) => sum(W.built.parts, (p) => p.weight || 0), barKg = (P) => sum(P.schedule.rows, (r) => r.totalWeight);

// everything: no part at all, so the exporters do as before
eq(scopeOf(w, { k: 'all' }), null, 'everything is no part');

// levels: each thing in one level, and together they are the job
const levels = S.levels.map((l) => scopeOf(w, { k: 'level', name: l.name })); ok(levels.length > 1, 'more than one level');
const once = (name, get, all) => { const l = levels.flatMap(get); eq(l.length, new Set(l).size, name + ': none in two levels'); eq(l.slice().sort(), all.slice().sort(), name + ': none left out'); };
once('pieces', (P) => P.picks.ids, w.pieces.map((p) => p.id)); once('parts', (P) => P.built.parts.map((p) => p.id), w.built.parts.map((p) => p.id)); once('footings', (P) => P.state.footings.map((f) => f.id), S.footings.map((f) => f.id)); once('concrete', (P) => P.state.rc.elements.map((e) => e.id), S.rc.elements.map((e) => e.id));
eq(sum(levels, (P) => P.built.bolts.length), w.built.bolts.length, 'the bolts of the levels add up'); near(sum(levels, kg), kg(w), 'their steel weighs what the job does'); near(sum(levels, barKg), barKg(w), 'their bars weigh what the job\'s do');
const zs = new Map(S.levels.map((l) => [l.name, l.z])), at = (P, id) => P.picks.ids.some((q) => w.built.byId.get(q)?.member === id), low = levels.find((P) => zs.get(P.name) === Math.min(...zs.values()));
for (const m of S.members.filter((q) => q.type === 'column')) ok(at(low, m.id), 'a column is on the level where it starts: ' + m.id);
for (const m of S.members.filter((q) => q.type === 'beam')) ok(!at(low, m.id), 'a beam is not on the level below it: ' + m.id);

// marks are those of the job
for (const P of levels) for (const p of P.built.parts) { eq(P.marks.partMark.get(p.id), w.marks.partMark.get(p.id), 'the mark of ' + p.id); }
const jobBars = new Set(w.schedule.rows.map((r) => r.mark)); ok(levels.some((P) => P.schedule.rows.length) && levels.every((P) => P.schedule.rows.every((r) => jobBars.has(r.mark))), 'bar marks are those of the job');

// the selection
const beam = S.members.find((q) => q.type === 'beam'), foot = S.footings[0], one = scopeOf(w, { k: 'picked', refs: [{ kind: 'member', id: beam.id }, { kind: 'footing', id: foot.id }] });
eq([one.picks.ids.length, one.state.footings.length, one.state.rc.elements.length], [1, 1, 0], 'one beam and one footing'); ok(one.built.parts.length > 0 && one.built.parts.every((p) => w.marks.asmOf.get(p.id) === one.picks.ids[0]), 'the plates welded to the beam go with it'); ok(barKg(one) > 0 && barKg(one) < barKg(w), 'the bars of that footing alone');
const N = notesOf(w, one); ok(N.joints.length === 2 && N.joints.every((q) => q.in.length && q.out.length), 'a joint at each end has the column left out');
eq(pickedPieces(w.built, w.marks, w.pieces, []), [], 'nothing picked, no pieces');
const col = scopeOf(w, { k: 'picked', refs: [{ kind: 'rc', id: S.rc.elements[0].id }] }); eq([col.built.parts.length, col.state.rc.elements.length, col.state.footings.length], [0, 1, 0], 'one concrete column'); ok(barKg(col) > 0, 'with its bars');
const empty = scopeOf(w, { k: 'picked', refs: [] }); eq([empty.built.parts.length, empty.built.bolts.length, empty.schedule.rows.length], [0, 0, 0], 'nothing picked, nothing in');

// phases
const M2 = sampleModel(); M2.change('phase', (tx) => { tx.s.phases = [{ n: 1, name: '' }, { n: 2, name: 'East' }]; tx.s.members = tx.s.members.map((q) => (q.id === beam.id ? { ...q, phase: 2 } : q)); });
const w2 = world(M2), P2 = scopeOf(w2, { k: 'phase', n: 2 }), P1 = scopeOf(w2, { k: 'phase', n: 1 }); eq(P2.picks.ids.length, 1, 'the beam of phase 2'); eq(P1.picks.ids.length + 1, w2.pieces.length, 'the rest in phase 1'); eq(P1.built.bolts.length + P2.built.bolts.length, w2.built.bolts.length, 'no bolt in both or in neither'); ok(scopeName(w2.state, P2.scope).includes('East'), 'the phase by its name');
const rep = phaseReport(P2.state, P2.built, P2.marks); ok(rep, 'the weight report of a phase');

// concrete: the volumes of the parts are those of the job
const V = concreteVolumes(S, w.built, w.marks), vs = levels.map((P) => concreteVolumes(P.state, P.built, P.marks)).filter(Boolean); ok(Math.abs(sum(vs, (v) => v.total) - V.total) < 0.002 * vs.length, 'the concrete adds up'); const names = new Set(V.rows.map((r) => r.name)); ok(vs.every((v) => v.rows.every((r) => names.has(r.name))), 'with the names of the job');

// IFC: what is in a part has the ids it has in the file of the whole job
const guids = (s) => new Set([...String(s).matchAll(/=\s*IFC(?:MECHANICALFASTENER|BEAM|COLUMN|PLATE|FOOTING|MEMBER)\('([^']{22})'/g)].map((x) => x[1])), textOf = (r) => (typeof r === 'string' ? r : r.text || r.ifc || r.data || ''), ifc = (P) => guids(textOf(writeIfc(P.state, P.built, P.marks, P.schedule)));
const whole = ifc(w), some = levels.map(ifc); ok(whole.size > 0, 'ids in the file'); ok(some.every((g) => [...g].every((id) => whole.has(id))), 'no new ids in the file of a part'); eq(sum(some, (g) => g.size), whole.size, 'and each id in one of them');

// drawings
const sheets = [...S.levels.map((l) => ({ id: 'plan:' + l.name, kind: 'plan' })), ...[...new Set(w.marks.asmMark.values())].map((m) => ({ id: 'assembly:' + m, kind: 'assembly' }))], got = sheetsOfScope(low, sheets, []).map((s) => s.id);
ok(got.includes('plan:' + low.name) && got.filter((id) => id.startsWith('plan:')).length === 1, 'the plan of that level and no other'); ok(!sheetsOfScope(one, sheets, []).some((s) => s.kind === 'plan'), 'no plan for a selection');
const st = [{ id: 'stair:s1', kind: 'stair' }, { id: 'assembly:B1', kind: 'assembly' }], every = { ...w, state: { ...S, stairs: [{ id: 's1' }] }, scope: { k: 'all' }, name: '' }; ok(sheetsOfScope(every, st, []).some((s) => s.kind === 'stair'), 'everything has the stair drawings too'); ok(!sheetsOfScope({ ...every, scope: undefined }, st, []).some((s) => s.kind === 'stair'), 'a lot is as it was');
ok(partOf(w, one.picks.ids, w.homes).state.footings.length === 0 && Array.isArray(sheetsOfPart(one, sheets, [])), 'lots stay as they were');

eq(JSON.stringify(S), before, 'the model is not changed'); ok(typeof mountExports === 'function' && DIM_DEFAULTS, 'the exporters load');
console.log(`take-out: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);