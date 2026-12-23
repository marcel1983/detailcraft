#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-gen-checks.mjs: the steel of many forms put to the checks a shop would make: nothing runs into anything (the rules of the clash check), every bolt goes
 * through its holes, both sides of thin plates are welded, equal columns have one mark, plates are of thicknesses that are sold; and where the pieces land on a grid.
 *   node tests/bin/test-detailcraft-gen-checks.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), maybe = (f) => load(f).catch(() => ({}));
const I = await load('i18n.js'); I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) }); const tr = I.t;
const { Model, starterState } = await load('model.js'), { build } = await load('build.js'), { putGen, genLosses } = await load('gen-make.js'), { buildGen, cleanRec } = await load('gen-kinds.js'), { getProfile } = await load('profiles.js'), { markParts } = await load('marks.js');
const { runNow } = await load('clash-run.js'), { DEFAULT_RULES } = await load('clash-rules.js'), { gridRead } = await load('gen-grid.js'), { gridsFromSpacings } = await load('model.js'), { planSheet } = await load('drawings.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } };
const profileOf = (n) => getProfile(n, []), RULES = DEFAULT_RULES.filter((q) => ['steel-steel', 'bolts-steel', 'twice-steel'].includes(q.id));
const make = (rec, before = null) => { const m = new Model(starterState()); if (before) m.change('b', before); const r = m.change('g', (tx) => putGen(tx, { rec, tr })), b = build(m.state); return { m, r, b, marks: markParts(b, {}) }; };
const hits = ({ m, b, marks }) => runNow({ state: m.state, built: b, marks, rules: RULES }).items;
const clean = (what, rec, before) => {
  let x; try { x = make(rec, before); } catch (e) { ok(false, what + ': made (' + e.message + ')'); return null; }
  const h = hits(x), hard = x.b.problems.filter((p) => p.hard); ok(!h.length, `${what}: nothing runs into anything (${h.length}: ${h.slice(0, 3).map((i) => i.rule + ' ' + (i.a.name || '') + ' / ' + (i.b.name || '')).join('; ')})`); ok(!hard.length, `${what}: the program has nothing against it (${[...new Set(hard.map((p) => p.text))].slice(0, 2)})`); return x;
};
const of = (x, key) => x.m.state.members.filter((q) => new RegExp('^z\\d+:' + key + '$').test(q.gen || ''));

// ---- knees: bolts in their holes, welds on both sides, stiffeners once, plates that are sold ----
const P = { kind: 'portal', bays: '2x6000', purlin: '', girt: '' };
for (const [what, rec] of [
  ['rolled', P], ['haunch 400', { ...P, haunchD: 400 }], ['haunch 300, no base plate', { ...P, haunchD: 300, base: false }], ['two spans', { ...P, spans: '2x15000' }], ['two spans, haunches', { ...P, spans: '2x15000', haunchD: 300 }], ['one slope', { ...P, roof: 'mono' }], ['one ridge over two spans', { ...P, spans: '2x12000', roof: 'gable', haunchD: 300 }],
  ['tapered', { ...P, build: 'tapered' }], ['tapered, eave struts', { ...P, build: 'tapered', strut: 'W8x18' }], ['mitred, wide flange struts', { ...P, eave: 'mitre', strut: 'W8x18' }], ['mitred steep, channel struts', { ...P, eave: 'mitre', slope: 40, strut: 'C8x11.5' }],
  ['all of it', { kind: 'portal', bays: '3x6000', haunchD: 400, strut: 'W8x18', fly: '2', rb: '1', wb: '1', sag: 1, doors: 'R2 3000x3000', purlin: 'C8x11.5', girt: 'C8x11.5' }],
]) {
  const x = clean('portal, ' + what, rec); if (!x) continue;
  const plates = x.m.state.members.filter((q) => q.type === 'plate').map((q) => profileOf(q.profile)?.t ?? Number(/^PL([\d.]+)x/.exec(q.profile)?.[1])); ok(plates.every((t) => Math.abs(t - Math.round(t)) < 1e-6), `portal, ${what}: plates of whole millimeters (${[...new Set(plates)]})`);
}
{
  const x = make({ kind: 'portal', bays: '5x6000', haunchD: 300, strut: 'W8x18', fly: '2' }), cols = new Set(of(x, 'f\\d+\\.C\\d').map((q) => x.marks.asmMark?.get(q.id) ?? x.marks.partAsm?.get(q.id))), rafs = new Set(of(x, 'f\\d+\\.R1[ab]').map((q) => x.marks.asmMark?.get(q.id)));
  ok(cols.size <= 3 && !cols.has(undefined), 'twelve columns of a shed, both walls: three marks at most (first, middle and last frame): ' + [...cols]); ok(rafs.size <= 3 && !rafs.has(undefined), 'and twelve rafters: ' + [...rafs]);
}
{
  const x = make({ ...P, purlin: '8ZS2.75x070' }), one = of(x, 'f1\\.R1a\\.p1')[0] || x.m.state.members.find((q) => q.attach && /R1a/.test(q.gen || '') && /p/.test(q.gen.split('.').pop()));
  const cleats = x.m.state.members.filter((q) => q.name === 'Cleat'), n = (id) => x.m.state.welds.filter((w) => w.on.some((p) => p.split('.')[0] === id)).length;
  ok(cleats.length > 10 && cleats.every((q) => n(q.id) === 2), 'a cleat 6 mm thick is welded on both of its sides (' + [...new Set(cleats.map((q) => n(q.id)))] + ')'); void one;
}
{ const say = (rec) => buildGen(cleanRec({ kind: 'portal', ...rec }), { profileOf }).problems.filter((p) => p.hard).map((p) => p.code).join(); ok(say({ slope: 1 }) === 'flat-ridge' && !say({ slope: 1, haunchD: 300 }) && !say({ slope: 1, roof: 'mono' }) && !say({ slope: 1.2 }), 'a ridge too flat to be mitred is refused, and only that'); ok(!make({ ...P, slope: 1.2 }).b.problems.some((p) => p.hard), 'just over it the joint is made'); }

// ---- trusses with a small slope ----
for (const angle of [0, 90, 33]) for (const h1 of [1200, 1300, 1400]) clean(`truss 900 to ${h1}, turned ${angle}`, { kind: 'truss', shape: 'mono', span: 6000, panels: '4', h0: 900, h1, angle });

// ---- on a grid ----
{
  const m = new Model(starterState()); m.change('g', (tx) => tx.setGrids(gridsFromSpacings('1 2 3 4 5 6', '6000 6000 6000 6000 7000', 'A B', '18000')));
  for (const on of [':x', ':y']) {
    const r = gridRead(m.state, on), lines = on === ':y' ? m.state.grids.x : m.state.grids.y; const rec = cleanRec({ kind: 'portal', ...r, on, ...(on === ':y' ? { doors: 'L2 3000x3000', girt: 'C8x11.5' } : {}) }), res = buildGen(rec, { profileOf }), a = rec.angle * Math.PI / 180;
    const at = res.lines.y.map((y) => (on === ':y' ? rec.origin[0] - Math.sin(a) * y : rec.origin[1] + Math.cos(a) * y)); ok(at.every((v, i) => Math.abs(v - lines[i].at) < 0.01), on + ': the first bay of the form is the first of the grid (' + at.map(Math.round) + ')');
    if (on === ':y') { const jambs = res.members.filter((q) => q.name === 'gen.name.jamb'); ok(jambs.length === 2 && jambs.every((q) => q.start[0] > 6000 && q.start[0] < 12000), 'a door in bay 2 is between lines 2 and 3 (' + jambs.map((q) => q.start[0]) + ')'); }
  }
  const N = await maybe('gen-names.js'); if (N.namesOf) {
    const r = gridRead(m.state, ':y'), q = m.change('p', (tx) => putGen(tx, { rec: { kind: 'portal', ...r, on: ':y', doors: 'L2 3000x3000', girt: 'C8x11.5' }, tr })), rec = m.gen(q.id).rec, l = N.namesOf(m.state, rec, q), d = N.doorsAt(m.state, rec, q);
    ok(l.filter((z) => z.kind === 'bay').map((z) => z.text).join() === '1,2,3,4,5' && l.filter((z) => z.kind === 'grid').map((z) => z.text).join() === '1,2,3,4,5,6' && l.filter((z) => z.kind === 'wall').map((z) => z.text).join() === 'L (B),R (A)', 'the picture has the bays, the walls and the grid lines: ' + l.map((z) => z.text)); ok(d.length === 1 && d[0].from === '2' && d[0].to === '3' && d[0].line === 'B', 'and says where the door is');
  } else ok(false, 'names in the picture');
}
{
  for (const angle of [0, 90, 180, 270]) { const x = make({ ...P, spans: '9000 12000', grid: true, angle }), g = x.m.state.grids, ats = (angle % 180 ? g.y : g.x).map((l) => l.at), rec = x.m.gen(x.r.id).rec; ok(!x.m.state.moreGrids && g.x.length === (angle % 180 ? 3 : 3) && Math.abs(ats[ats.length - 1] - ats[0]) === 21000 && !rec.grid && x.r.told?.some((q) => /grid/i.test(q)), `turned ${angle}: the starting grid nothing used gives its place, and it is said`); if (rec.on) ok(gridRead(x.m.state, rec.on).spans === '9000 12000', 'and the form stands on it'); }
  const y = make({ ...P, grid: true }, (tx) => tx.addMember({ type: 'column', profile: 'W10x33', material: 'A992', start: [0, 0, 0], end: [0, 0, 3000], rotation: 0, position: 'middle' })); ok(y.m.state.moreGrids?.length === 1 && y.m.state.grids.x.length === 3 && y.m.state.grids.x[2].at === 12000, 'with other steel in the model its grid stays');
  const z = make({ ...P, grid: true, angle: 20 }); ok(z.m.state.moreGrids?.length === 1, 'and frames askew get a grid of their own');
}

// ---- a plan of the roof ----
{
  const x = make({ kind: 'portal' }), lv = x.m.state.levels.find((l) => l.name === 'Roof'); ok(lv && x.r.told?.some((q) => /Roof/.test(q)), 'a level is added at the roof, and it is said'); const S = lv && planSheet(x.m.state, x.b, x.marks, lv, 3);
  ok(S, 'with a plan'); const n = x.m.state.levels.length; x.m.change('again', (tx) => putGen(tx, { id: x.r.id, rec: x.m.gen(x.r.id).rec, tr, keep: true })); ok(x.m.state.levels.length === n, 'made again, there is one'); x.m.undo(); x.m.undo(); ok(x.m.state.levels.length === 2 && !x.m.state.members.length, 'Undo takes it back with the frames');
  ok(make({ kind: 'portal', level: false }).m.state.levels.length === 2, 'not when it is not wanted');
}

// ---- pieces that left the form ----
{
  const x = make({ kind: 'portal', bays: '2x6000' }), { m } = x, id = x.r.id, pur = m.state.members.filter((q) => /:p/.test(q.gen || '') || q.name === 'Purlin').map((q) => q.id); ok(pur.length > 5, 'purlins to change');
  m.change('hand', (tx) => { for (const q of pur) tx.updateMember(q, { material: 'A992' }); }); m.change('go', (tx) => putGen(tx, { id, rec: m.gen(id).rec, tr, keep: true }));
  const rec = cleanRec({ ...m.gen(id).rec, slope: 14 }), l = genLosses(m.state, m.gen(id), buildGen(rec, { profileOf })); ok(l.behind?.length === pur.length, `the ones that would be left behind are told before (${l.behind?.length} of ${pur.length})`); ok(!genLosses(m.state, m.gen(id), buildGen(m.gen(id).rec, { profileOf })).behind?.length, 'and none when nothing moves');
  const q = m.change('go', (tx) => putGen(tx, { id, rec, tr, keep: true })); ok(q.notes.some((n) => n.includes(String(pur.length)) && /stay/.test(n)), 'and after'); m.undo();
  m.change('go', (tx) => putGen(tx, { id, rec, tr, keep: false, back: true })); const now = m.state.members.filter((z) => z.name === 'Purlin'); ok(now.length === pur.length && now.every((z) => z.gen) && !hits({ m, b: build(m.state), marks: markParts(build(m.state), {}) }).length, 'asked for, they are made again with the rest');
}

// ---- the form says it before the steel is in the model ----
{
  const { lookInto } = await maybe('gen-clash.js'), { trial } = await load('gen-view.js'); const ask = (rec) => { const T = trial(starterState(), { rec: cleanRec(rec), tr, profileOf }), g = lookInto(T); for (;;) { const r = g.next(); if (r.done) return r.value; } };
  if (lookInto) { ok(ask({ kind: 'truss' }).n === 0, 'a truss with nothing against it'); const r = ask({ kind: 'portal', spans: '10000 14000', roof: 'gable', slope: 5, rb: '1', fly: '2', run: 'through', bays: '2x6000' }); ok(r.n > 0 && r.first.every(Boolean), 'fly braces in the way of the roof bracing are told: ' + r.n + ' ' + r.first); } else ok(false, 'the form looks for clashes');
}
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
