#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-foot-under.mjs: a footing with its pedestal under each of many columns in one step (foot-under.js): which columns, their groups, where the footings are, the tie to the
 * base plates, those that are there already, footings that run into each other, and a form whose plates are tied keeps them.   node tests/bin/test-detailcraft-foot-under.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I = await load('i18n.js'); I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) }); const tr = I.t;
const { Model, starterState } = await load('model.js'), { build } = await load('build.js'), { putGen, genLosses } = await load('gen-make.js'), { clashCheck } = await load('clash.js'), U = await load('foot-under.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)}, not ${JSON.stringify(b)}`);
const ask = (state, more = {}, ids = null) => { const g = U.footGroups(U.footCols(state, ids).cols); return { ids, groups: Object.fromEntries(g.map((q) => [q.key, { ...U.groupStart(q), ...more }])), common: { ...U.COMMON }, again: false }; };
const frames = (rec = {}) => { const m = new Model(starterState()), r = m.change('p', (tx) => putGen(tx, { rec: { kind: 'portal', bays: '2x6000', ends: 'both', purlin: '8CS2.5x070', girt: '8CS2.5x070', ...rec }, tr })); return { m, id: r.id }; }, go = (m, q) => m.change('f', (tx) => U.putFootings(tx, q));
const tied = (m) => m.state.connections.filter((c) => c.type === 'baseplate' && m.state.footings.some((f) => f.id === c.extra?.footing)).length;

for (const [name, rec] of Object.entries({ plain: {}, turned: { angle: 30 }, 'on another level': { origin: [1000, 2000, 1500] }, 'with a door': { doors: 'F2 4000x4000' }, haunched: { haunchD: 400 } })) {
  const { m } = frames(rec), { cols, bare } = U.footCols(m.state), q = ask(m.state), T = U.tryFootings(m.state, q), was = m.state.footings.length; ok(T.ok && !T.problems.length && !T.over.size, name + ': fits: ' + (T.error || T.problems.map((p) => p.text))); eq([was, m.state.footings.length], [0, 0], name + ': a trial leaves the model alone');
  eq(bare, name === 'with a door' ? 2 : 0, name + ': the jambs are left out, and said'); const r = go(m, q); eq([r.made, m.state.footings.length, tied(m)], [cols.length, cols.length, cols.length], name + ': one each, tied');
  for (const c of cols) { const f = m.state.footings.find((k) => k.id === m.state.connections.find((k2) => k2.id === c.conn.id).extra.footing); ok(Math.hypot(f.x - c.F.p[0], f.y - c.F.p[1]) < 0.01 && Math.abs(f.top + f.peds[0].h - c.F.p[2] + (c.conn.params.grout || 0)) < 0.01, name + ': under its column, the pedestal up to the grout'); const a = f.rotation * Math.PI / 180; ok(Math.abs(Math.cos(a) * c.F.v[1] - Math.sin(a) * c.F.v[0]) < 1e-3, name + ': along the web'); }
  const b = build(m.state); ok(!b.problems.length, name + ': sound: ' + b.problems.map((p) => p.text).slice(0, 2)); eq(clashCheck(m.state, b).clashes.length, 0, name + ': no clash');
  const back = new Model(starterState()); back.load(m.toJSON()); eq(back.state.footings, m.state.footings, name + ': read back from its file'); eq(go(m, ask(m.state)).kept, cols.length, name + ': asked again, they stay');
}
{ // those that are there: new sizes under the same number
  const { m } = frames(), q = ask(m.state); go(m, q); const ids = m.state.footings.map((f) => f.id), id = ids[0]; m.change('i', (tx) => tx.updateFooting(id, { peds: [{ ...m.state.footings[0].peds[0], cover: 60 }], mat: { cover: 80 } }));
  const r = go(m, { ...ask(m.state, { L: 2400, H: 500 }), again: true }); eq([r.made, r.changed, r.kept], [0, ids.length, 0], 'changed, none made'); eq(m.state.footings.map((f) => f.id), ids, 'the same footings'); ok(m.state.footings.every((f) => f.L === 2400 && f.H === 500), 'with the new sizes'); eq([m.state.footings[0].peds[0].cover, m.state.footings[0].mat.cover], [60, 80], 'what the form does not ask for stays');
}
{ // chosen columns, groups left out, no pedestal
  const { m } = frames(), all = U.footCols(m.state).cols, two = all.slice(0, 2).map((c) => c.id); eq(U.footCols(m.state, two).cols.map((c) => c.id), two, 'only those chosen'); eq(U.footCols(m.state, [all[0].conn.id]).cols.map((c) => c.id), [all[0].id], 'or whose base plate is');
  const g = U.footGroups(all); eq(g.map((k) => k.ids.length), [6, 4], 'the frames’ columns and the wind posts apart'); const q = ask(m.state, { ped: false }); delete q.groups[g[1].key]; const r = go(m, q); eq(r.made, 6, 'one group only'); ok(m.state.footings.every((f) => !f.peds && f.starters.on && Math.abs(f.top) < 0.01), 'without a pedestal the plate stands on the footing');
}
{ // what does not fit is said; a size that cannot be is refused in words
  const { m } = frames(), T = U.tryFootings(m.state, ask(m.state, { w: 400 })); ok(T.ok && T.problems.some((p) => p.n >= 6), 'a plate wider than its pedestal is said, once for all'); eq(U.tryFootings(m.state, ask(m.state, { B: 6500 })).over.size > 0, true, 'footings in one another are said'); eq(U.tryFootings(m.state, ask(m.state, { H: 150 })).ok ? 'made' : 'refused', 'refused', 'too shallow');
}
{ // one that several columns share stays as it is
  const { m } = frames(); m.change('s', (tx) => tx.addFooting({ x: 0, y: 6000, top: 0, L: 2000, B: 14000, H: 600 })); const s = JSON.stringify(m.state.footings[0]), r = go(m, { ...ask(m.state), again: true }); eq([r.shared, r.made, JSON.stringify(m.state.footings[0]) === s], [3, 7, true], 'a shared footing is not touched');
}
{ // the form whose plates are tied: nothing changed by hand, and made again it keeps the ties
  const { m, id } = frames(); go(m, ask(m.state)); eq(genLosses(m.state, m.gen(id)).changed.length, 0, 'a tie is no change of the form by hand'); m.change('a', (tx) => putGen(tx, { id, rec: { ...m.gen(id).rec, bt: 30 }, keep: true, tr })); eq(tied(m), 10, 'made again: still tied'); ok(!build(m.state).problems.length, 'and sound');
  m.change('b', (tx) => putGen(tx, { id, rec: { ...m.gen(id).rec, spans: '17000' }, keep: true, tr })); const r = go(m, { ...ask(m.state), again: true }); eq([r.made, r.changed], [0, 10], 'a narrower frame: the same footings go under their columns'); ok(!build(m.state).problems.length, 'and it is sound again');
}
{ // the whole building step by step: every field of the frames is asked for, once; and what it begins with can be made
  const { STEPS, SHED_START, columnsOf } = await load('gen-steps.js'), { FORMS } = await load('gen-form.js'); eq(STEPS.flatMap((s) => s.groups).sort(), FORMS.portal.map((g) => g.group).sort(), 'each group of fields in one step'); ok(STEPS.every((s) => s.open.every((k) => s.groups.includes(k)) && ['', '.lede'].every((k) => tr('shed.s.' + s.key + k) !== 'shed.s.' + s.key + k)), 'with its words');
  const { m, id } = frames({ ...SHED_START, bays: '4x6000', doors: 'F2 4000x4000; L2 3000x3000' }), ids = columnsOf(m.state, id); ok(ids.length > 14, 'the jambs are columns of it too'); const r = go(m, { ...ask(m.state), ids: ids.filter((k) => m.state.connections.some((c) => c.column === k && c.type === 'baseplate')) }); eq(r.made, 14, 'a footing under each with a base plate');
  m.change('q', (tx) => tx.updateFooting(m.state.footings[0].id, { L: 2600 })); eq(U.groupStart(U.footGroups(U.footCols(m.state).cols)[0]).L, 2600, 'opened again it begins with the sizes that are there');
}
eq(U.footOver([{ id: 'a', x: 0, y: 0, top: 0, L: 2000, B: 2000, H: 500 }, { id: 'b', x: 2000, y: 0, top: 0, L: 2000, B: 2000, H: 500 }, { id: 'c', x: 0, y: 0, top: -500, L: 1000, B: 1000, H: 500 }, { id: 'd', x: 2700, y: 0, top: 0, L: 1000, B: 1000, H: 500, rotation: 45 }]).size, 2, 'side by side or one below the other is not into each other');
{ // step by step, opened again: what was set by hand stays, new columns get their own, and none is left alone
  const { m, id } = frames(), from = (st) => { const g = U.footGroups(U.footCols(st).cols); return { groups: Object.fromEntries(g.map((q) => [q.key, U.groupStart(q)])), common: U.commonStart(g) }; }, step = (rec, change = {}, more = {}) => m.change('s', (tx) => { putGen(tx, { id, rec: { ...m.gen(id).rec, ...rec }, keep: true, tr }); const f = from(tx.s), q = structuredClone(f); for (const z of Object.values(q.groups)) Object.assign(z, change); return U.putFootings(tx, { ...q, from: f, again: true, ...more }); });
  go(m, ask(m.state)); const hand = m.state.footings[3].id; m.change('h', (tx) => tx.updateFooting(hand, { L: 3000, B: 2600, H: 700, mat: { ...m.state.footings[3].mat, barX: '#7', barY: '#7' } })); const F = () => m.state.footings.find((f) => f.id === hand);
  step({}); eq([F().L, F().B, F().H, F().mat.barX], [3000, 2600, 700, '#7'], 'nothing changed: the footing sized by hand is as it was'); step({ spans: '17000' }); eq([F().L, F().B, F().H, F().mat.barX], [3000, 2600, 700, '#7'], 'nor by another span'); ok(!build(m.state).problems.length, 'and it goes with its column');
  step({}, { H: 650 }); eq([F().L, F().H, m.state.footings[0].H], [3000, 650, 650], 'what is changed goes to all, and only that');
  step({ spans: '2x17000', bays: '6x6000' }); const cols = U.footCols(m.state).cols, own = cols.map((c) => c.own); ok(own.every(Boolean) && new Set(own).size === cols.length && !build(m.state).problems.length, 'more spans and bays: a footing for each column, none shared: ' + own.filter(Boolean).length + ' of ' + cols.length);
  const had = new Set(m.state.footings.map((f) => f.id)); step({ spans: '17000', bays: '2x6000' }); const alone = U.lonely(m.state, had); eq(m.state.footings.length - alone.length, U.footCols(m.state).cols.length, 'fewer: those left without a column are known');
  const c = U.footCols(m.state).cols[0]; m.change('r', (tx) => tx.removeFootings([c.own])); const r = step({}, {}, { skip: new Set([c.m.gen]) }); eq(r.made, 0, 'one taken away by hand does not come back unasked');
}
{ // a form of more than 5000 welds loses none of them in its file
  const { cleanGen } = await load('gen-kinds.js'), { m, id } = frames(), g = structuredClone(m.gen(id)), one = Object.values(g.made.w)[0]; for (let i = 0; i < 6000; i++) g.made.w['x' + i] = one; ok(Object.keys(cleanGen(g).made.w).length > 6000, 'all are kept');
}

console.log(`foot-under: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
