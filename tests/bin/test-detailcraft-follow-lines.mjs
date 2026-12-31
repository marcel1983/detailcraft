#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/* test-detailcraft-follow-lines.mjs: steel that goes with its level or grid line (follow-lines.js): which ends go, what stays and why, what goes along, one undo step. No browser. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const APP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public_html/assets/apps/detailcraft/dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Model } = await load('model.js'), { sampleModel } = await load('sample.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), { gridForm } = await load('form-merge.js'), F = await load('follow-lines.js');
let pass = 0, fail = 0; const eq = (a, b, m) => { const s = JSON.stringify(a), t = JSON.stringify(b); if (s === t) pass++; else { fail++; console.log('FAIL ' + m + ': ' + String(s).slice(0, 300) + ' vs ' + String(t).slice(0, 300)); } }, ok = (c, m) => eq(!!c, true, m), near = (a, b, m) => ok(a.every((v, i) => Math.abs(v - b[i]) < 1e-3), m + ': ' + a + ' vs ' + b);
const info = (m) => { const built = build(m.state); return { built, marks: markParts(built, { kept: m.state.keptMarks }) }; }, mem = (m, id) => m.state.members.find((q) => q.id === id), at = (m, id) => [mem(m, id).start, mem(m, id).end];
const levels = (m, by) => m.state.levels.map((l) => ({ name: l.name, was: l.name, z: l.z + (by[l.name] || 0) }));
/** Lines and steel in one step, as the window does it. */
function go(m, change, shifts, o = {}) { const r = F.tryFollow(m.state, change, shifts, { ...info(m), ...o }); m.change('move', (tx) => { change(tx); F.applyFollow(tx, r.plan); }); return r; }
const goLevels = (m, by, o) => { const rows = levels(m, by); return go(m, (tx) => tx.setLevels(rows), F.levelShifts(m.state, rows), o); };
const goGrid = (m, next, o) => { const q = F.gridShifts(m.state, '', next); return go(m, (tx) => tx.setGrids(next), q.list, o); };
const why = (r, id) => r.plan.stays.find((x) => x.ref.id === id)?.why;
/** Two bays of 6000, two levels of 4000: columns, a beam on each line, a brace, a beam in the middle of a bay. */
function frame() {
  const m = new Model(), I = {}; m.change('make', (tx) => {
    tx.setLevels([{ name: 'L0', z: 0 }, { name: 'L1', z: 4000 }, { name: 'L2', z: 8000 }]); tx.setGrids({ x: [{ label: '1', at: 0 }, { label: '2', at: 6000 }, { label: '3', at: 12000 }], y: [{ label: 'A', at: 0 }, { label: 'B', at: 5000 }] });
    const add = (k, type, start, end, profile = 'W12x50', more = {}) => { I[k] = tx.addMember({ type, profile, start, end, ...more }); };
    add('low', 'column', [0, 0, 0], [0, 0, 4000]); add('high', 'column', [0, 0, 4000], [0, 0, 8000]); add('through', 'column', [6000, 0, 0], [6000, 0, 8000]);
    add('beam', 'beam', [0, 0, 4000], [6000, 0, 4000], 'W16x26'); add('mid', 'beam', [3000, 0, 4000], [3000, 5000, 4000], 'W12x50'); add('brace', 'brace', [0, 0, 0], [6000, 0, 4000], 'HSS4x4x1/4'); add('last', 'beam', [12000, 0, 8000], [12000, 5000, 8000], 'W16x26'); add('off', 'beam', [6000, 0, 3950], [12000, 0, 3950], 'W16x26');
  }); return { m, I };
}

{ // a level
  const { m, I } = frame(), before = JSON.stringify(m.toJSON()), r = goLevels(m, { L1: 300 });
  near(at(m, I.beam).flat(), [0, 0, 4300, 6000, 0, 4300], 'a beam on the level goes whole'); near(at(m, I.low).flat(), [0, 0, 0, 0, 0, 4300], 'the column below gets longer'); near(at(m, I.high).flat(), [0, 0, 4300, 0, 0, 8000], 'the one above shorter');
  near(at(m, I.through).flat(), [6000, 0, 0, 6000, 0, 8000], 'one that runs through stays'); near(at(m, I.brace).flat(), [0, 0, 0, 6000, 0, 4300], 'a brace at another slope'); near(at(m, I.off).flat(), [6000, 0, 3950, 12000, 0, 3950], '50 below: not on it'); near(at(m, I.last).flat(), [12000, 0, 8000, 12000, 5000, 8000], 'another level: stays');
  eq([r.plan.moves.length, r.plan.stretch.length], [5, 3], 'as many as said'); eq(r.plan.stretch.find((q) => q.id === I.low).len, [4000, 4300], 'the lengths said'); eq(F.newLines(frame().m.state, r.plan).length, 5, 'a line for each');
  m.undo(); eq(JSON.stringify(m.toJSON()), before, 'one undo takes all of it back');
}
{ // how far from it
  const { m, I } = frame(); goLevels(m, { L1: 300 }, { tol: 60 }); near(at(m, I.off).flat(), [6000, 0, 4250, 12000, 0, 4250], 'with 60 mm the lower beam goes, as far below as it was');
  eq(F.shiftAt(m.state, [{ kind: 'level', key: 'L2', z: 8000, d: 100 }], [0, 0, 8000.4]), [0, 0, 100], '0.4 off is on it'); eq(F.shiftAt(m.state, [{ kind: 'level', key: 'L2', z: 8000, d: 100 }], [0, 0, 8000.6]), null, '0.6 is not');
  const s = { ...m.state, levels: [{ name: 'a', z: 0 }, { name: 'b', z: 100 }] }; eq(F.shiftAt(s, [{ kind: 'level', key: 'a', z: 0, d: 50 }], [0, 0, 70], 200), null, 'nearer to a level that stays: stays');
}
{ // names, places traded, nothing moved
  const { m } = frame(), s = m.state; eq(F.levelShifts(s, [{ name: 'Roof', was: 'L2', z: 8500 }]).map((q) => [q.key, q.now, q.d]), [['L2', 'Roof', 500]], 'a new name and a new height at once'); eq(F.levelShifts(s, [{ name: 'New', z: 100 }, ...levels(m, {})]), [], 'a new level moves none');
  const two = frame(), rows = [{ name: 'L0', was: 'L0', z: 0 }, { name: 'L1', was: 'L1', z: 8000 }, { name: 'L2', was: 'L2', z: 4000 }]; go(two.m, (tx) => tx.setLevels(rows), F.levelShifts(two.m.state, rows)); near(at(two.m, two.I.beam).flat(), [0, 0, 8000, 6000, 0, 8000], 'levels that trade places move each end once'); near(at(two.m, two.I.last).flat(), [12000, 0, 4000, 12000, 5000, 4000], 'the other way too'); near(at(two.m, two.I.high).flat(), [0, 0, 4000, 0, 0, 8000].map((v, i) => (i === 2 ? 4000 : v)), 'a column that would turn round stays');
}
{ // a spacing of the first grid
  const { m, I } = frame(), next = { x: [{ label: '1', at: 0 }, { label: '2', at: 6500 }, { label: '3', at: 12500 }], y: m.state.grids.y }; eq(F.gridShifts(m.state, '', next).list.map((q) => [q.key, q.d]), [['2', 500], ['3', 500]], 'each later line has moved'); goGrid(m, next);
  near(at(m, I.through).flat(), [6500, 0, 0, 6500, 0, 8000], 'a column on the line'); near(at(m, I.beam).flat(), [0, 0, 4000, 6500, 0, 4000], 'the beam to it'); near(at(m, I.mid).flat(), [3000, 0, 4000, 3000, 5000, 4000], 'one in the middle of the bay stays'); near(at(m, I.last).flat(), [12500, 0, 8000, 12500, 5000, 8000], 'the last line'); near(at(m, I.low).flat(), [0, 0, 0, 0, 0, 4000], 'the first line stays');
  const g = (x) => F.gridShifts(m.state, '', { x, y: m.state.grids.y }), X = (...l) => l.map((a, i) => ({ label: String(i + 1), at: a }));
  eq(g(X(0, 3000, 6500, 12500)), { list: [], unknown: [], turned: false }, 'a line put in and the rest named anew: none moved'); eq(g([{ label: '1', at: 0 }, { label: 'X', at: 6500 }, { label: '3', at: 12500 }]).list, [], 'a new name at the same place'); eq(g([{ label: '1', at: 0 }, { label: '3', at: 13000 }]).unknown, ['2'], 'a line that is gone is told');
}
{ // a first grid that does not start at 0: the form counts from its first line
  const G = { x: [{ label: '1', at: 1000 }, { label: '2', at: 7000 }], y: [{ label: 'A', at: -500 }, { label: 'B', at: 4500 }] }, form = { x: [{ label: '1', at: 0 }, { label: '2', at: 6000 }], y: [{ label: 'A', at: 0 }, { label: 'B', at: 5000 }] }, r = gridForm(G, form, G);
  eq([r.x, r.y], [G.x, G.y], 'as it was typed, it stays where it is'); form.x[1].at = 6500; eq(gridForm(G, form, G).x.map((q) => q.at), [1000, 7500], 'one spacing moves its line');
}
{ // what is measured from a start that moves
  const { m, I } = frame(); m.change('h', (tx) => { tx.updateMember(I.high, { holes: [{ x: 1000, y: 0, d: 18, face: 'web' }] }); }); const h0 = mem(m, I.high).holes[0].x, z0 = 4000 + h0; goLevels(m, { L1: 300 }); eq(4300 + mem(m, I.high).holes[0].x, z0, 'a hole stays where it is in the building');
}
{ // locked, and what is welded on
  const { m, I } = frame(); let p, q; m.change('w', (tx) => { p = tx.addMember({ type: 'plate', profile: 'PL10x100', start: [0, 100, 3900], end: [0, 300, 3900], attach: I.low }); q = tx.addMember({ type: 'plate', profile: 'PL10x100', start: [3000, 0, 4000], end: [3000, 0, 4200], attach: I.beam }); tx.updateMember(I.high, {}); }); m.change('lock', (tx) => { tx.s.members.find((x) => x.id === I.high).locked = true; });
  const r = goLevels(m, { L1: 300 }); eq(why(r, I.high), 'locked', 'locked: it stays, and why'); near(at(m, I.high).flat(), [0, 0, 4000, 0, 0, 8000], 'as it was'); near(at(m, q).flat(), [3000, 0, 4300, 3000, 0, 4500], 'a plate goes with the beam it is welded to, once'); near(at(m, p).flat(), [0, 100, 4200, 0, 300, 4200], 'and with the end it is near to');
  const g = F.planFollow(m.state, F.gridShifts(m.state, '', { x: [{ label: '1', at: 0 }, { label: '2', at: 6500 }, { label: '3', at: 12000 }], y: m.state.grids.y }).list); eq(g.stays.length, 0, 'longer along its line with a plate on it: it can'); const side = F.planFollow(m.state, F.gridShifts(m.state, '', { x: m.state.grids.x, y: [{ label: 'A', at: 200 }, { label: 'B', at: 5000 }] }).list); ok(side.n > 0, 'the other way of the grid');
}
{ // purlins on two rafters
  const { m } = frame(); let a, b, P; m.change('p', (tx) => { a = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 8000], end: [0, 5000, 8000] }); b = tx.addMember({ type: 'beam', profile: 'W16x26', start: [6000, 0, 8000], end: [6000, 5000, 8000] }); P = tx.addMember({ type: 'beam', profile: 'C8x11.5', position: 'bottom', start: [-300, 2500, 8000], end: [6300, 2500, 8000] }); });
  const s = m.state, off = { ...s, members: s.members.map((q) => (q.id === P ? { ...q, start: [-300, 2500, 8001], end: [6300, 2500, 8001] } : q)) }, sh = [{ kind: 'level', key: 'L2', z: 8000, d: 400 }], r = F.planFollow(off, sh); ok(r.moves.includes(P), 'a purlin on them, off the level itself, goes up with them');
  const one = F.planFollow({ ...off, members: off.members.map((q) => (q.id === b ? { ...q, locked: true } : q)) }, sh); ok(!one.moves.includes(P) && one.stays.find((x) => x.ref.id === P)?.why === 'supports', 'when one of them stays, so does the purlin');
}
{ // the purlin on the level itself, and rafters that get another slope
  const { m } = frame(); let a, b, P, Q; m.change('p', (tx) => { a = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 8000], end: [0, 5000, 9000] }); b = tx.addMember({ type: 'beam', profile: 'W16x26', start: [6000, 0, 8000], end: [6000, 5000, 9000] }); P = tx.addMember({ type: 'beam', profile: 'C8x11.5', position: 'bottom', start: [-300, 2500, 8501], end: [6300, 2500, 8501] }); Q = tx.addMember({ type: 'beam', profile: 'C8x11.5', position: 'bottom', start: [-300, 0, 8000], end: [6300, 0, 8000] }); });
  const sh = [{ kind: 'level', key: 'L2', z: 8000, d: 400 }], v = (r, id) => r.whole.find((g) => g.refs.some((q) => q.id === id))?.v, r = F.planFollow(m.state, sh); near(v(r, P) || [], [0, 0, 200], 'half way up a rafter whose foot goes up 400: 200'); near(v(r, Q) || [], [0, 0, 400], 'at its foot: 400');
  const held = F.planFollow({ ...m.state, members: m.state.members.map((q) => (q.id === a ? { ...q, locked: true } : q)) }, sh); ok(!held.moves.includes(P), 'one rafter stays: so does the purlin');
  const lvl = frame(); let d, T; lvl.m.change('p', (tx) => { for (const x of [0, 6000]) d = tx.addMember({ type: 'beam', profile: 'W16x26', start: [x, 0, 8000], end: [x, 5000, 8000] }); T = tx.addMember({ type: 'beam', profile: 'C8x11.5', position: 'bottom', start: [-300, 2500, 8000], end: [6300, 2500, 8000] }); });
  const lock = (id) => F.planFollow({ ...lvl.m.state, members: lvl.m.state.members.map((q) => (q.id === id ? { ...q, locked: true } : q)) }, sh); ok(lock('').moves.includes(T), 'a purlin on the level itself goes'); eq(lock(d).stays.find((x) => x.ref.id === T)?.why, 'supports', 'but not when a beam under it stays');
  const flat = F.planFollow(m.state, F.gridShifts(m.state, '', { x: m.state.grids.x, y: [{ label: 'A', at: -1500 }, { label: 'B', at: 5000 }] }).list); near((v(flat, P) || [0, 0, 0]).slice(2), [115.385], 'a rafter made flatter in plan takes them along too');
}
{ // a footing under a column that stays
  const m = sampleModel(), L = m.state.grids.x.at(-1), col = m.state.members.find((q) => q.type === 'column' && Math.abs(q.start[0] - L.at) < 1), foot = m.state.footings.find((f) => Math.hypot(f.x - col.start[0], f.y - col.start[1]) < 1), s = { ...m.state, members: m.state.members.map((q) => (q === col ? { ...q, locked: true } : q)) }, r = F.planFollow(s, F.gridShifts(s, '', { x: m.state.grids.x.map((q) => (q === L ? { ...q, at: q.at + 500 } : q)), y: m.state.grids.y }).list);
  ok(!r.feet.some((f) => f.id === foot.id) && r.stays.some((x) => x.ref.id === foot.id), 'it stays with it, and is told');
}
{ // plates, and what the analysis has on a beam that gets shorter
  const { m, I } = frame(); let p, q; m.change('p', (tx) => { p = tx.addMember({ type: 'plate', profile: 'PL10x60', start: [3000, 0, 4000], end: [3000, 0, 3650] }); q = tx.addMember({ type: 'plate', profile: 'PL10x60', start: [3000, 0, 4000], end: [3000, 0, 4200], attach: I.beam }); }); eq(why({ plan: F.planFollow(m.state, F.levelShifts(m.state, levels(m, { L1: 300 }))) }, p), 'shape', 'a plate is never made longer');
  const next = { x: [{ label: '1', at: 0 }, { label: '2', at: 5500 }, { label: '3', at: 11500 }], y: [{ label: 'A', at: 200 }, { label: 'B', at: 5000 }] }; m.change('a', (tx) => { tx.s.analysis = { supports: [{ at: [5800, 0, 4000], fix: [1, 1, 1, 0, 0, 0], on: { member: I.beam, a: 5800 } }], cases: [{ name: 'D', loads: [{ type: 'point', member: I.beam, a: 5700, F: [0, 0, -1] }, { type: 'udl', member: I.beam, w: 2, a: 3000, b: 6000 }] }] }; });
  goGrid(m, next); near(at(m, q)[0], [3000, 200, 4000], 'a plate welded in the middle goes sideways with its beam'); const A = m.state.analysis; ok(A.supports[0].on.a <= 5500 && A.cases[0].loads[0].a <= 5500 && (A.cases[0].loads[1].b ?? 5500) <= 5500 && A.cases[0].loads[1].a === 3000, 'support and loads stay on the beam');
}
{ // the loads of many members at once: the same as one after another
  const E = await load('edit-members.js'), make = () => { const m = new Model(), ids = []; m.change('b', (tx) => { for (let i = 0; i < 12; i++) ids.push(tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 1000 * i, 0], end: [6000 + 50 * i, 1000 * i, 0] })); tx.s.analysis = { supports: ids.map((id, i) => ({ at: [100, 1000 * i, 0], fix: [1, 1, 1, 0, 0, 0], on: i % 3 ? { member: id, a: 500 * i } : { member: id, end: 'start' } })), cases: ['D', 'L'].map((name) => ({ name, loads: ids.flatMap((id, i) => [{ type: 'udl', member: id, w: 2 }, { type: 'udl', member: id, w: 1, w2: 3, a: 100 * i, b: 5000 }, { type: 'udl', member: id, w: 4, a: 0, b: 60 }, { type: 'point', member: id, a: 5950, F: [0, 0, -1] }, { type: 'node', at: [0, 0, 0], F: [1, 0, 0] }]) })) }; }); return { m, list: ids.slice(0, 10).map((id, i) => ({ id, by: [-300, 0, 250][i % 3] })) }; };
  const a = make(), b = make(); a.m.change('all', (tx) => E.restretch(tx, a.list)); b.m.change('each', (tx) => { for (const q of b.list) E.restretch(tx, [q]); }); eq(a.m.state.analysis, b.m.state.analysis, 'all at once or one by one'); ok(JSON.stringify(a.m.state.analysis) !== JSON.stringify(make().m.state.analysis), 'and they did change');
  let copies = 0; const c = make(), had = globalThis.structuredClone; c.m.change('n', (tx) => { globalThis.structuredClone = (...x) => { copies++; return had(...x); }; try { E.restretch(tx, c.list); } finally { globalThis.structuredClone = had; } }); eq(copies, 1, 'the settings are copied once, not once for each member');
}
{ // footings and base plates: the sample
  const m = sampleModel(), g = m.state.grids, L = g.x.at(-1), next = { x: g.x.map((q) => (q === L ? { ...q, at: q.at + 500 } : q)), y: g.y }, feet = m.state.footings.filter((f) => Math.abs(f.x - L.at) < 1).map((f) => f.id), was = build(m.state).problems.length, r = goGrid(m, next);
  ok(feet.length > 0 && feet.every((id) => Math.abs(m.state.footings.find((f) => f.id === id).x - L.at - 500) < 1e-3), 'the footings on the line go'); eq(r.plan.feet.length, feet.length, 'and no others'); eq(build(m.state).problems.length, was, 'no new problem'); eq(r.problems, [], 'and none is said'); ok(m.state.connections.length > 0 && build(m.state).bolts.length > 0, 'the connections are made again');
}
{ // a sent piece keeps as it was sent; a rack's pieces stay, or are let go
  const { m, I } = frame(); m.change('g', (tx) => { tx.s.members.find((x) => x.id === I.beam).gen = 'pl1:x'; }); const r = F.planFollow(m.state, F.levelShifts(m.state, levels(m, { L1: 300 }))); eq(r.stays.find((x) => x.ref.id === I.beam)?.why, 'made', 'a piece of a rack stays'); const t = F.planFollow(m.state, F.levelShifts(m.state, levels(m, { L1: 300 })), { made: true }); ok(t.detach.includes(I.beam) && t.moves.includes(I.beam), 'when asked, it goes and is let go from it');
}
{ // further grids
  const m = new Model(); let c, id, k; m.change('g', (tx) => { tx.setLevels([{ name: 'L0', z: 0 }, { name: 'L1', z: 4000 }]); tx.setGrids({ x: [{ label: '1', at: 0 }], y: [{ label: 'A', at: 0 }] }); id = tx.putGrid({ name: 'G2', kind: 'rect', at: [20000, 0], turn: 30, cross: 90, x: [{ label: '11', at: 0 }, { label: '12', at: 6000 }], y: [{ label: 'P', at: 0 }, { label: 'Q', at: 4000 }] }); });
  const R = Math.PI / 6, on = (s, w) => [20000 + s * Math.cos(R) - w * Math.sin(R), s * Math.sin(R) + w * Math.cos(R)]; m.change('c', (tx) => { c = tx.addMember({ type: 'column', profile: 'W12x50', start: [...on(6000, 4000), 0], end: [...on(6000, 4000), 4000] }); k = tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 4000] }); });
  const G = m.state.moreGrids[0], next = { ...G, x: [{ label: '11', at: 0 }, { label: '12', at: 7000 }] }, q = F.gridShifts(m.state, id, next); eq(q.list.map((x) => [x.key, x.d]), [['12', 1000]], 'one line of a turned grid'); go(m, (tx) => tx.putGrid(next, id), q.list); near(at(m, c)[0], [...on(7000, 4000), 0], 'the column goes along the grid\'s own way'); near(at(m, k)[0], [0, 0, 0], 'the first grid\'s stays');
  const G2 = m.state.moreGrids[0], away = F.gridShifts(m.state, id, { ...G2, at: [21000, 0] }); near(F.shiftAt(m.state, away.list, at(m, c)[0]), [1000, 0, 0], 'its zero moved: all of it goes'); ok(F.gridShifts(m.state, id, { ...G2, turn: 45 }).turned, 'turned: told, and nothing goes'); eq(F.gridShifts(m.state, id, { ...G2, turn: 45 }).list, [], 'no line');
  const m2 = new Model(); let r; m2.change('r', (tx) => { tx.setLevels([{ name: 'L0', z: 0 }]); r = tx.putGrid({ name: 'R', kind: 'radial', at: [0, 0], turn: 0, x: [{ label: 'R1', at: 0 }, { label: 'R2', at: 90 }], y: [{ label: 'T', at: 5000 }] }); }); const g = m2.state.moreGrids[0], ring = F.gridShifts(m2.state, r, { ...g, y: [{ label: 'T', at: 6000 }] }); near(F.shiftAt(m2.state, ring.list, [0, 5000, 0]), [0, 1000, 0], 'a ring goes outwards'); near(F.shiftAt(m2.state, F.gridShifts(m2.state, r, { ...g, at: [300, 0] }).list, [0, 5000, 0]), [300, 0, 0], 'the center takes all of it along');
}
{ // a further grid keeps its level when that is moved and named anew at once
  const m = new Model(); m.change('g', (tx) => { tx.setLevels([{ name: 'L0', z: 0 }, { name: 'L1', z: 4000 }]); tx.putGrid({ name: 'G2', kind: 'rect', at: [0, 0], turn: 0, cross: 90, x: [{ label: '11', at: 0 }, { label: '12', at: 6000 }], y: [{ label: 'P', at: 0 }, { label: 'Q', at: 4000 }], levels: ['L1'] }); }); m.change('n', (tx) => tx.setLevels([{ name: 'L0', z: 0, was: 'L0' }, { name: 'Roof', z: 4500, was: 'L1' }])); eq(m.state.moreGrids[0].levels, ['Roof'], 'the level of a further grid');
}
console.log(`follow-lines: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
