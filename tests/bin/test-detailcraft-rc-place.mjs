#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-rc-place.mjs — concrete walls and slabs drawn by clicking, openings put in, moved and resized, and a wall divided in two:
 * rc-place.js and Model splitRc. What is drawn has to stay where it was in space, and one undo has to give the same text back. Invented examples only.
 *   node bin/test-detailcraft-rc-place.mjs [--build dev]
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
const ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + (typeof x === 'string' ? x : JSON.stringify(x)))); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
const same = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, JSON.stringify(a) + ' vs ' + JSON.stringify(b));
const Pl = await load('rc-place.js'), Md = await load('model.js'), Rd = await load('rc-detail.js'), El = await load('rc/elements.js'), Ms = await load('rc/mesh.js'), Hb = await load('rc/handbars.js'), Rb = await load('rebar.js'), Vh = await load('view-hidden.js'), Sn = await load('snaps.js'), Ui = await load('rc-ui.js');

const fresh = (fn = null) => { const m = new Md.Model(Md.emptyState('Walls')); if (fn) m.change('made', fn); return m; };
const wall = (more = {}) => ({ kind: 'wall', a: [0, 0], b: [6000, 0], z0: 0, z1: 3000, ...more });
const clean = (e) => Rd.cleanOne(e), says = (fn) => { try { fn(); return ''; } catch (e) { return e.message; } };

// ---------------------------------------------------------------- walls
{
  const r = Pl.wallFrom([1000, 2000, 0], [7000, 2000, 0], { t: 200, z0: 0, z1: 3500 });
  same(r.e, { kind: 'wall', a: [1000, 2000], b: [7000, 2000], z0: 0, z1: 3500, t: 200 }, 'a wall from two points');
  same(Pl.wallFrom([7000, 2000], [1000, 2000], { z0: 0, z1: 3500 }).e, { kind: 'wall', a: [7000, 2000], b: [1000, 2000], z0: 0, z1: 3500, t: 250 }, 'and the other way round, at the usual thickness');
  ok(Pl.wallFrom([0, 0], [299, 0], { z0: 0, z1: 3000 }).why === 'short' && Pl.wallFrom([0, 0], [300, 0], { z0: 0, z1: 3000 }).ok, '300 is the shortest');
  ok(Pl.wallFrom([5, 5, 0], [5, 5, 0], { z0: 0, z1: 3000 }).why === 'short', 'the same point twice');
  ok(Pl.wallFrom([5, 5, 0], [5, 5, 3000], { z0: 0, z1: 3000 }).why === 'vertical', 'two points one above the other');
  ok(Pl.wallFrom([0, 0], [900, 0], { z0: 0, z1: 200 }).why === 'height', 'too low');
}
{
  const lv = [{ name: 'L2', z: 7000 }, { name: 'Base', z: 0 }, { name: 'L1', z: 3500 }, { name: 'Mezz', z: 3600 }];
  same(Pl.baseTop(lv, 0, {}), { z0: 0, z1: 3500 }, 'from the level clicked to the next one, in whatever order they come');
  same(Pl.baseTop(lv, 1700, {}), { z0: 0, z1: 3500 }, 'a click between two levels stands on the one under it');
  same(Pl.baseTop(lv, 0, { to: 'L2' }), { z0: 0, z1: 7000 }, 'up to a named level');
  same(Pl.baseTop(lv, 0, { base: 'L1', to: 'L2' }), { z0: 3500, z1: 7000 }, 'from a named level');
  same(Pl.baseTop(lv, 7000, { to: Pl.TO_HEIGHT, height: 2800 }), { z0: 7000, z1: 9800 }, 'a height of its own needs no level above');
  ok(Pl.baseTop(lv, 7000, {}).why === 'no-level', 'no level above the last'); ok(Pl.baseTop(lv, 0, { to: 'gone' }).why === 'no-level' && Pl.baseTop(lv, 0, { base: 'gone' }).why === 'no-level', 'a level that is gone');
  ok(Pl.baseTop(lv, 3500, {}).why === 'height' && Pl.baseTop(lv, 7000, { to: 'L1' }).why === 'height' && Pl.baseTop(lv, 0, { to: Pl.TO_HEIGHT, height: 0 }).why === 'height', 'no room for a wall');
  same(Pl.baseTop([], -500, { to: Pl.TO_HEIGHT, height: 1000 }), { z0: -500, z1: 500 }, 'with no level under it, from where it was clicked');
}
{
  const q = Pl.wallOutline([0, 0], [0, 4000], 200, 50);
  ok(q.length === 4 && q.every(([a, b], i) => JSON.stringify(b) === JSON.stringify(q[(i + 1) % 4][0]) && a[2] === 50), 'an outline closes, at its height');
  same([Math.min(...q.map(([a]) => a[0])), Math.max(...q.map(([a]) => a[0])), Math.min(...q.map(([a]) => a[1])), Math.max(...q.map(([a]) => a[1]))], [-100, 100, 0, 4000], 'and is as thick as the wall');
  ok(Pl.wallOutline([1, 1], [1, 1], 200, 0).length === 0, 'nothing for one point');
}

// ---------------------------------------------------------------- slabs
{
  same(Pl.slabFromCorners([6000, 0, 3000], [0, 4000, 3000], 0, 180).e, { kind: 'slab', x: 3000, y: 2000, L: 6000, B: 4000, z: 3000, t: 180 }, 'a slab from any two opposite corners');
  const c = Math.cos(Math.PI / 6), s = Math.sin(Math.PI / 6), at = (u, v) => [1000 + u * c - v * s, 500 + u * s + v * c, 3000];
  const e = clean(Pl.slabFromCorners(at(0, 0), at(5000, 3000), 30, 200).e);
  near(e.L, 5000, 0.001, 'turned 30 degrees: its length'); near(e.B, 3000, 0.001, 'its width'); ok(e.rot === 30, 'its turn');
  const F = El.panelFrame(e); near(F.O[0], 1000, 0.01, 'its corner is where it was clicked, x'); near(F.O[1], 500, 0.01, 'and y');
  ok(Pl.slabFromCorners([0, 0, 0], [5000, 200, 0], 0).why === 'small' && Pl.slabFromCorners([0, 0, 0], [0, 0, 0], 30).why === 'small', 'too narrow');
}

// ---------------------------------------------------------------- the click and the form make one record
for (const code of ['aci', 'ec2']) {
  const m = fresh((tx) => tx.setRcSettings({ code })), ui = Ui.mountRc({ getModel: () => m, phase: () => 1 });
  const id = (e) => { let r; m.change('x', (tx) => { r = tx.addRc(e); }); const { id: _, ...x } = m.state.rc.elements.find((q) => q.id === r); return x; };
  same(id(ui.make('wall', Pl.wallFrom([0, 0, 0], [6000, 0, 0], { z0: 0, z1: 3500 }).e)), id(ui.make('wall', { a: [0, 0], b: [6000, 0], z0: 0, z1: 3500, t: 250 })), code + ': a wall');
  same(id(ui.make('slab', Pl.slabFromCorners([0, 6000, 3500], [6000, 0, 3500], 0, 200).e)), id(ui.make('slab', { x: 3000, y: 3000, L: 6000, B: 6000, z: 3500, t: 200 })), code + ': a slab');
  ok(m.state.rc.elements[0].u.bar === (code === 'ec2' ? 'H10' : '#4'), code + ': with its own bars');
}

// ---------------------------------------------------------------- places
for (const [a, b, name] of [[[0, 0], [6000, 0], 'east'], [[6000, 0], [0, 0], 'west'], [[0, 0], [0, 6000], 'north'], [[0, 6000], [0, 0], 'south'], [[100, 200], [3700, 5000], 'slanting']]) {
  const el = { id: 'r1', ...clean(wall({ a, b, z0: 500, z1: 3500 })) }, F = El.panelFrame(el), d = [F.eu[0], F.eu[1]];
  const at = (u, v) => [a[0] + d[0] * u, a[1] + d[1] * u, 500 + v];
  const q = Pl.placeOn(el, at(1500, 700)); near(q.u, 1500, 1e-6, name + ': along'); near(q.v, 700, 1e-6, name + ': up');
  const o = Pl.openingAt(el, at(1500, 1500), { kind: 'door' }); same(o.open, { at: 1050, sill: 0, w: 900, h: 2100 }, name + ': a door in the middle of the click');
  const w = { ...el, open: [o.open] }, R = Pl.openingRect(w, o.open), g = Pl.gripsOf(w), mid = [0, 1, 2].map((i) => R.reduce((s, p) => s + p[i], 0) / 4);
  ok(g.length === 5 && g[0].part === 'mid' && mid.every((v, i) => Math.abs(v - g[0].p[i]) < 1e-6) && [0, 1, 2, 3].every((k) => R[k].every((v, i) => Math.abs(v - g[k + 1].p[i]) < 1e-9) && g[k + 1].part === 'c' + k), name + ': five grips on its corners and middle');
  near(Math.abs(g[0].n[0] * d[0] + g[0].n[1] * d[1]) + Math.abs(g[0].n[2]), 0, 1e-9, name + ': dragged in the face of the wall');
}

// ---------------------------------------------------------------- the wall under a point of the plan
{
  const els = [{ id: 'r1', ...clean(wall({ z1: 3500 })) }, { id: 'r2', ...clean(wall({ z0: 3500, z1: 7000, t: 200 })) }, { id: 'r3', ...clean(wall({ a: [3000, -2000], b: [3000, 2000], z1: 3500 })) }];
  const at = (p, o) => Pl.wallAt(els, p, o)?.id ?? null;
  ok(at([1000, 100], { level: 0 }) === 'r1' && at([1000, 90], { level: 3500 }) === 'r2', 'of two walls one over the other, the one of the level');
  ok(at([1000, 110], { level: 3500 }) === null && at([1000, 150], { level: 0 }) === null && at([1000, 150], { level: 0, reach: 30 }) === 'r1' && at([-20, 0], { level: 0, reach: 30 }) === 'r1', 'beside it only within reach');
  ok(at([3010, 100], { level: 0 }) === 'r3' && at([3100, 10], { level: 0 }) === 'r1', 'where two cross, the nearer middle');
  ok(at([1000, 0], { level: 7000 }) === null, 'none on the level above them');
  const H = new Vh.Hidden(); H.hide({ members: [], connections: [], rc: { elements: els } }, [{ kind: 'rc', id: 'r1' }]);
  ok(at([1000, 0], { level: 0, hidden: H.off }) === null && at([1000, 0], { level: 0, hidden: null }) === 'r1' && at([1000, 0], { level: 0, hidden: (k, e) => e.phase === 2 }) === 'r1', 'what is hidden is not found');
  const low = [{ id: 'r1', ...clean(wall({ z1: 1000 })) }, { id: 'r2', ...clean(wall({ z0: 1000 })) }]; ok(Pl.wallAt(low, [500, 0], { level: 0 }).id === 'r2', 'of two in one plan, the upper');
}

// ---------------------------------------------------------------- openings
{
  const el = clean(wall()), P = (u, v) => [u, 0, v];
  same(Pl.openingAt(el, P(3004, 1000), { kind: 'window' }), { ok: true, open: { at: 2400, sill: 900, w: 1200, h: 1200 }, pushed: false }, 'a window at its sill, to the 10 mm');
  same(Pl.openingAt(el, P(3000, 1504), { kind: 'hole' }).open, { at: 2700, sill: 1200, w: 600, h: 600 }, 'a plain one is centered both ways');
  same(Pl.openingAt(el, P(3000, 3000), { kind: 'hole', inPlan: true }).open, { at: 2700, sill: 900, w: 600, h: 600 }, 'in plan its height is the sill');
  same(Pl.openingAt(el, P(3000, 3000), { kind: 'hole', inPlan: true, sill: 300, w: 500, h: 400 }).open, { at: 2750, sill: 300, w: 500, h: 400 }, 'as typed');
  same(Pl.openingAt(el, P(100, 0), { kind: 'door' }), { ok: true, open: { at: 25, sill: 0, w: 900, h: 2100 }, pushed: true }, 'pushed in to the cover at the start');
  same(Pl.openingAt(el, P(5990, 0), { kind: 'door' }).open.at, 6000 - 25 - 900, 'and at the end');
  same(Pl.openingAt(el, P(3000, 2990), { kind: 'hole' }).open.sill, 3000 - 25 - 600, 'and under the top');
  same(Pl.openingAt(el, P(3000, 10), { kind: 'hole' }), { ok: true, open: { at: 2700, sill: 0, w: 600, h: 600 }, pushed: false }, 'down to the foot as a door, with no word of cover');
  same(Pl.openingAt(el, P(3000, 0), { kind: 'door', h: 3000 }), { why: 'large', vars: { w: 5950, h: 2975 } }, 'too high: the most that fits is said');
  ok(Pl.openingAt(el, P(3000, 0), { kind: 'door', w: 5950, h: 2975 }).ok, 'and that fits');
  ok(Pl.openingAt({ kind: 'beam' }, P(0, 0), {}).why === 'what' && Pl.fitOpening(null, {}).why === 'what', 'not in a beam');
  const one = { ...el, open: [{ at: 2000, sill: 0, w: 900, h: 2100 }] };
  ok(Pl.openingAt(one, P(2900, 0), { kind: 'door' }).why === 'overlap' && Pl.openingAt(one, P(3350, 0), { kind: 'door' }).ok && Pl.openingAt(one, P(2400, 2500), { kind: 'hole' }).ok, 'not into another one; beside and above it');
  ok(Pl.fitOpening(one, { at: 2100, sill: 0, w: 900, h: 2100 }, 0).ok, 'an opening is not in its own way');
  const many = clean(wall({ b: [60000, 0], open: Array.from({ length: 50 }, (_, i) => ({ at: 100 + i * 1000, sill: 0, w: 500, h: 500 })) }));
  same(Pl.openingAt(many, P(55000, 0), { kind: 'door' }), { why: 'most', vars: { n: 50 } }, 'the 51st'); ok(Pl.fitOpening(many, many.open[3], 3).ok, 'the 50 there are can be moved');

  // what is pushed in is taken by the model, whatever the length of the wall
  let bad = 0;
  for (let i = 1; i <= 400; i++) {
    const e = clean(wall({ a: [i * 0.37, 0], b: [2000 + i * 7.3, i * 11.71], z1: 2500 + i / 7, cover: 25 + (i % 5) / 3 })), F = El.panelFrame(e);
    for (const u of [0, F.U]) for (const [kind, v] of [['hole', F.V], ['door', 0]]) { const r = Pl.openingAt(e, [0, 1, 2].map((k) => F.O[k] + F.eu[k] * u + F.ev[k] * v), { kind }); if (!r.ok || !r.pushed || says(() => clean({ ...e, open: [r.open] }))) bad++; }
  }
  ok(bad === 0, 'every opening pushed in is one the model takes', bad);
}
{
  const el = clean({ kind: 'slab', x: 1000, y: 2000, z: 3000, L: 6000, B: 4000, rot: 30 }), F = El.panelFrame(el), at = (u, v) => [0, 1, 2].map((i) => F.O[i] + F.eu[i] * u + F.ev[i] * v + F.en[i] * 200);
  same(Pl.openingAt(el, at(4000, 2503), { kind: 'hole' }).open, { x: 1000, y: 500, w: 600, h: 600 }, 'in a slab, from its middle');
  ok(Pl.openingAt(el, at(4000, 2500), { kind: 'door' }).why === 'door-slab' && Pl.openingAt(el, at(4000, 2500), { kind: 'window' }).why === 'door-slab', 'no doors in a slab');
  const r = Pl.openingAt(el, at(0, 4000), { kind: 'hole' }); same(r, { ok: true, open: { x: -3000 + 20 + 300, y: 2000 - 20 - 300, w: 600, h: 600 }, pushed: true }, 'pushed in at a corner');
  ok(!says(() => clean({ ...el, open: [r.open] })), 'which the model takes');
  same(Pl.openingAt(el, at(0, 0), { kind: 'hole', w: 6000 }), { why: 'large', vars: { w: 5960, h: 3960 } }, 'too large');
  const s = { id: 'r1', ...el, open: [r.open] }, g = Pl.gripsOf(s, { plan: true }); ok(g.length === 5 && g.every((q) => q.n[2] === 1 && Math.abs(q.p[2] - 3000) < 1e-9), 'its grips lie on its top');
  same(Pl.dragOpening(s, 0, 'mid', at(3000, 2000)).open, { x: 0, y: 0, w: 600, h: 600 }, 'moved to the middle');
  same(Pl.dragOpening({ ...s, open: [{ x: 0, y: 0, w: 600, h: 600 }] }, 0, 'c0', at(2300, 1500)).open, { x: -200, y: -100, w: 1000, h: 800 }, 'a corner moved, the other three edges as they were');
}

// ---------------------------------------------------------------- grips
{
  const el = { id: 'r7', ...clean(wall({ open: [{ at: 2000, sill: 875, w: 900, h: 1200 }] })) }, P = (u, v) => [u, 0, v], open = (part, p) => Pl.dragOpening(el, 0, part, p);
  const g = Pl.gripsOf(el, { plan: true });
  same(g.map((q) => q.part), ['mid', 'l', 'r'], 'three in plan'); same(g[0], { rc: true, id: 'r7', i: 0, part: 'mid', p: [2450, 0, 1475], n: [0, 0, 1] }, 'a grip says what it is of');
  same(open('mid', [3454, 60, g[0].p[2]]).open, { at: 3000, sill: 875, w: 900, h: 1200 }, 'moved along in plan: its sill stays, also off the 10 mm');
  same(open('l', [1800, 0, g[1].p[2]]).open, { at: 1800, sill: 875, w: 1100, h: 1200 }, 'the left jamb: the right one stays'); same(open('r', [3000, 0, g[2].p[2]]).open, { at: 2000, sill: 875, w: 1000, h: 1200 }, 'the right jamb');
  same(open('c2', P(3103, 2300)).open, { at: 2000, sill: 875, w: 1100, h: 1430 }, 'the upper right corner'); same(open('c0', P(1900, 775)).open, { at: 1900, sill: 775, w: 1000, h: 1300 }, 'the lower left');
  same(open('c1', P(2900, -500)), { ok: true, open: { at: 2000, sill: 0, w: 900, h: 2075 }, pushed: false }, 'down to the foot');
  same(open('c2', P(9000, 9000)), { ok: true, open: { at: 2000, sill: 875, w: 3975, h: 2100 }, pushed: true }, 'no farther than the cover');
  same(open('c0', P(5000, 2900)).open, { at: 2850, sill: 2025, w: 50, h: 50 }, 'never turned inside out');
  ok(Pl.dragOpening(el, 1, 'mid', P(0, 0)).why === 'gone', 'an opening that is gone'); same(el.open[0], { at: 2000, sill: 875, w: 900, h: 1200 }, 'nothing is changed by asking');
  const two = { ...el, open: [...el.open, { at: 3500, sill: 0, w: 900, h: 2100 }] }; ok(Pl.dragOpening(two, 0, 'r', P(3700, 1475)).why === 'overlap' && Pl.dragOpening(two, 0, 'r', P(3500, 1475)).ok, 'up to another opening');
}

// ---------------------------------------------------------------- where a wall is cut
{
  const el = clean(wall({ a: [6000, 1000], b: [0, 1000] })), lines = [{ a: [2000, 0], b: [2000, 9000] }, { a: [0, 0], b: [9000, 0] }, [[9000, 0], [9000, 1]]];
  same(Pl.cutAt(el, [3040, 900, 0], { lines }), { s: 3000, snapped: 'mid' }, 'the middle'); same(Pl.cutAt(el, [2060, 1000, 0], { lines }), { s: 4000, snapped: 'line' }, 'a grid line across it');
  same(Pl.cutAt(el, [2204, 1000, 0], { lines }), { s: 3800, snapped: null }, 'else every 10 mm'); same(Pl.cutAt(el, [2060, 1000, 0], { lines, reach: 20 }).snapped, null, 'only within reach');
  same(Pl.cutAt(el, [-500, 1000, 0], { lines }).s, 6000, 'never past its end');
}

// ---------------------------------------------------------------- dividing
const frame = (e) => El.panelFrame(e), boxes = (els) => els.flatMap((e) => { const F = frame(e); return F.openings.map(([u0, v0, u1, v1]) => [...[u0, u1].flatMap((u) => [0, 1].map((i) => F.O[i] + F.eu[i] * u)), v0, v1]); }).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[4] - b[4]);
const close = (a, b, tol) => a.length === b.length && a.every((q, i) => q.every((v, k) => Math.abs(v - b[i][k]) <= tol));
const split = (m, id, s) => { let r; m.change('Divide wall', (tx) => { r = tx.splitRc(id, s); }); return { ...r, els: r.ids.map((i) => m.state.rc.elements.find((x) => x.id === i)) }; };
const OPEN = [{ at: 500, sill: 0, w: 900, h: 2100 }, { at: 4000, sill: 900, w: 1200, h: 1200 }, { at: 700, sill: 2300, w: 300, h: 300 }];
{
  const m = fresh((tx) => { tx.addPhase('Up'); tx.addRc(wall({ name: 'W1', phase: 2, open: OPEN })); tx.addRc(wall({ a: [0, 5000], b: [6000, 5000] })); });
  const text = JSON.stringify(m.state), file = m.toJSON(), v = JSON.parse(file).version, was = m.state.rc.elements[0], labels = Rd.rcLabels(m.state.rc);
  const r = split(m, was.id, 2500), [a, b] = r.els;
  ok(r.ids[0] === was.id && r.ids[1] !== was.id && m.state.rc.elements.length === 3 && m.state.rc.elements[2] === b, 'two walls, the second at the end of the list');
  same([a.a, a.b, b.a, b.b], [[0, 0], [2500, 0], [2500, 0], [6000, 0]], 'cut where it was asked'); ok(a.name === 'W1' && b.name === '' && a.phase === 2 && b.phase === 2, 'the first keeps the name, both the phase');
  same(boxes([a, b]), boxes([was]), 'the openings stay where they were'); ok(a.open.length === 2 && b.open.length === 1, 'each in its own piece');
  same(Rd.rcLabels(m.state.rc).get(m.state.rc.elements[1].id), labels.get(m.state.rc.elements[1].id), 'a wall with no name keeps its number');
  same(r.lost, { mesh: false, laps: false, filled: false, hand: 0, over: 0, sets: 0 }, 'nothing to say'); ok(JSON.parse(m.toJSON()).version === v, 'the file version is as it was');
  const back = new Md.Model(Md.emptyState('x')), opened = back.load(m.toJSON()); same(back.state.rc.elements, m.state.rc.elements, 'and the file reads back the same'); ok(!opened.warnings.length, 'with no warning', opened.warnings);
  const bars = Rd.rcBuild(m.state).items; ok(bars.every((i) => i.res.groups.length && !i.checks.some((c) => c.code === 'build')), 'both have their bars');
  const cross = bars.filter((i) => r.ids.includes(i.el.id)).flatMap((i) => i.res.groups.flatMap((g) => g.polys)).filter((p) => Pl.crossesCut(was, 2500, p)).length; ok(cross === 0, 'and none goes through the cut', cross);
  m.undo(); same(JSON.stringify(m.state), text, 'one undo gives the same text back'); ok(m.toJSON() === file, 'and the same file'); m.redo(); ok(m.state.rc.elements.length === 3, 'and it can be done again');
}
{   // refusals, in words, with nothing changed
  const m = fresh((tx) => { tx.addRc(wall({ open: OPEN })); tx.addRc({ kind: 'beam', a: [0, 0, 3000], b: [6000, 0, 3000] }); tx.addRc(wall({ bars: 'imported' })); }), text = JSON.stringify(m.state), [w, b, i] = m.state.rc.elements.map((e) => e.id);
  const no = (id, s) => says(() => m.change('x', (tx) => tx.splitRc(id, s)));
  ok(no(w, 299) === I.t('rc.draw.err.cut-short', { min: 300 }) && no(w, 5701) === no(w, 299) && no(w, NaN) === no(w, 299), 'too short a piece', no(w, 299));
  ok(no(w, 1000) === I.t('rc.draw.err.cut-open', { at: 500 }) && no(w, 480) === no(w, 1000) && no(w, 1420) === no(w, 1000), 'through an opening or its cover', no(w, 1000));
  ok(no(w, 4600) === I.t('rc.draw.err.cut-open', { at: 4000 }), 'it says which');
  ok(no(b, 3000) === I.t('rc.draw.err.what') && no(i, 3000) === I.t('rc.draw.err.cut-imported') && no('r999', 3000) === I.t('rc.err.gone'), 'not a beam, not one with bars from a file, not one that is gone', [no(b, 3000), no(i, 3000), no('r999', 3000)]);
  for (const k of ['cut-short', 'cut-open', 'what', 'cut-imported']) for (const l of ['en', 'es-MX', 'es-ES']) ok(!!words(l)['rc.draw.err.' + k], l + ' has the word ' + k);
  same(JSON.stringify(m.state), text, 'and nothing was changed');
  ok(Pl.splitWall(m.state.rc.elements[0], 475).ok && Pl.splitWall(m.state.rc.elements[0], 1425).ok, 'right at the cover of an opening it goes');
}
{   // decimals and slants: whatever is not refused has to be a wall the model takes, with its openings in place
  let bad = [], n = 0;
  for (let i = 1; i <= 300; i++) {
    const L = 2400 + i * 3.337, an = i * 0.61, e = clean(wall({ a: [i / 3, i / 7], b: [i / 3 + L * Math.cos(an), i / 7 + L * Math.sin(an)], open: [{ at: 25, sill: 0, w: 700.3, h: 2000 }, { at: 900 + i / 9, sill: 10, w: 400 + i / 11, h: 600 }] })), F = frame(e);
    for (const s of [300, 750.3, 750.3 + (900 + i / 9 - 25 - 750.3) / 2, 900 + i / 9 - 25, 900 + i / 9 + 400 + i / 11 + 25, F.U - 300]) {
      const r = Pl.splitWall(e, s); if (!r.ok) { if (s !== 300 || r.why !== 'opening') bad.push([i, s, r.why]); continue; }
      n++; const why = says(() => { const p = [clean(r.first), clean(r.second)]; if (!close(boxes(p), boxes([e]), 0.03)) throw new Error('moved'); if (Math.abs(frame(p[0]).U + frame(p[1]).U - F.U) > 0.01) throw new Error('length'); }); if (why) bad.push([i, s, why]);
    }
  }
  ok(!bad.length && n > 1000, 'cuts at any place and slant', [n, ...bad.slice(0, 4)]);
}
{   // the number of upright bars
  const n = (rule, s, more = {}) => { const r = Pl.splitWall(clean(wall({ v: { bar: '#5', s: 200, rule }, ...more })), s); return [r.first, r.second].map((p) => { const e = clean(p), res = Rd.rcBuild({ rc: { settings: Rd.cleanSettingsRc({}), elements: [{ id: 'r1', ...e }] } }).items[0].res; return [p.v.rule?.n ?? null, res.info.layers[0].dirs.v.n, res.info.setIssues.length]; }); };
  same(n({ k: 'fixed', n: 21 }, 2000), [[8, 8, 0], [15, 15, 0]], 'a fixed number: as many in each as keep them no farther apart'); same(n({ k: 'fixed', n: 3 }, 1000), [[2, 2, 0], [3, 3, 0]], 'at least two in each');
  const gaps = (nn, len, s) => { const e = clean(wall({ b: [len, 0], v: { bar: '#5', s: 200, rule: { k: 'fixed', n: nn } } })), r = Pl.splitWall(e, s), gap = (x) => Rd.rcBuild({ rc: { settings: Rd.cleanSettingsRc({}), elements: [{ id: 'r1', ...x }] } }).items[0].res.info.layers[0].dirs.v; return [gap(e), gap(clean(r.first)), gap(clean(r.second))]; };
  same(gaps(11, 3000, 1500).map((q) => q.n), [11, 6, 6], 'one bar more in all, for the two ends at the cut'); same(gaps(9, 3600, 1800).map((q) => q.n), [9, 5, 5], 'and in a wider wall');
  let wide = 0; for (let k = 2; k <= 40; k++) for (const s of [300, 777.7, 1500, 2600]) { const [w, a, b] = gaps(k, 3000, Math.min(s, 2700)); if (a.spacing > w.spacing + 1e-6 || b.spacing > w.spacing + 1e-6) wide++; } ok(wide === 0, 'never farther apart than they were', wide);
  same(n({ k: 'fixed', n: 500 }, 5700).map((q) => q[2]), [0, 0], 'nor more than the rule takes');
  // a rule the wall refused gave it its typed spacing: so do the pieces
  for (const k of ['fixed', 'nAt']) same(n({ k, n: 1 }, 3000), [[1, 16, 2], [1, 16, 2]], k + ': one bar was refused, and is in both, with its warning');
  same(n({ k: 'nAt', n: 60 }, 3000), [[null, 16, 0], [null, 16, 0]], 'more than fit in the wall: refused there, not made to fit in the pieces');
  // bars put together at the start stay there
  const lostOf = (rule, s, more = {}) => Pl.splitWall(clean(wall({ v: { bar: '#5', s: 200, rule }, ...more })), s).lost.filled;
  same(n({ k: 'nAt', n: 10 }, 3000), [[10, 10, 0], [null, 16, 0]], 'ten bars at the start of the wall stay in the first piece, and the second has the usual rule'); ok(lostOf({ k: 'nAt', n: 10 }, 3000), 'and that is said');
  same(n({ k: 'nAt', n: 10 }, 1000), [[5, 5, 0], [5, 5, 0]], 'cut among them, the second has the rest'); ok(!lostOf({ k: 'nAt', n: 10 }, 1000) && !lostOf({ k: 'nAt', n: 60 }, 3000) && !lostOf({ k: 'fixed', n: 1 }, 3000) && !lostOf({ k: 'fixed', n: 3 }, 300), 'with nothing to say');
  const sheet = { type: { name: 'A', dL: 8, dC: 8, pL: 200, pC: 200, length: 3000, width: 1500 } }; ok(!lostOf({ k: 'nAt', n: 10 }, 3000, { mesh: { near: sheet, far: sheet } }) && lostOf({ k: 'nAt', n: 10 }, 3000, { mesh: { near: sheet } }), 'nor where mesh stands in place of the bars');
  same(n({ k: 'nAt', n: 29 }, 3000), [[15, 15, 0], [14, 14, 0]], 'a number at a spacing too'); same(n({ k: 'nAt', n: 30 }, 1000), [[5, 5, 0], [25, 25, 0]], 'and it fits in both'); ok(lostOf({ k: 'nAt', n: 8 }, 300, { v: { bar: '#5', s: 700, rule: { k: 'nAt', n: 8 } } }), 'one bar alone in a piece: said');
  same(n({ k: 'nAt', n: 8 }, 300, { v: { bar: '#5', s: 700, rule: { k: 'nAt', n: 8 } } })[0], [null, 2, 0], 'where two do not fit at the spacing, the usual rule');
  same(n({ k: 'clear', g: 150 }, 2000).map((q) => q[2]), [0, 0], 'a clear gap needs no change');
  const u = { bar: '#4', s: 300, rule: { k: 'fixed', n: 11 } }, r = Pl.splitWall(clean(wall({ u })), 2000); same([r.first.u, r.second.u], [u, u], 'the level bars keep their rule'); ok(clean(r.first).v.rule === undefined, 'no rule, none made');
}
{   // a piece shorter than the legs of its end U-bars
  const made = (s) => { const m = fresh((tx) => tx.addRc(wall())), was = m.state.rc.elements[0], r = split(m, was.id, s); return [r.lost.over, Rd.rcBuild(m.state).items.flatMap((i) => i.res.groups.flatMap((g) => g.polys)).filter((p) => Pl.crossesCut(was, s, p)).length]; };
  for (const s of [400, 5600]) { const [over, seen] = made(s); ok(over > 0 && over === seen, 'cut at ' + s + ': the bars that go through the cut are counted', [over, seen]); } same([850, 3000].map((s) => made(s)[0]), [0, 0], 'none where the legs fit');
}
{   // the end U-bars of any wall: in an opening, or longer than the wall
  const checks = (more) => { const it = Rd.rcBuild({ rc: { settings: Rd.cleanSettingsRc({}), elements: [{ id: 'r1', ...clean(wall(more)) }] } }).items[0]; return { it, long: it.checks.filter((c) => c.code === 'edge-long'), open: it.checks.filter((c) => c.code === 'edge-open') }; }, none = (more) => { const q = checks(more); return !q.long.length && !q.open.length; };
  /** The U-bars that stand in an opening, from their lines. */
  const inside = ({ it }, [u0, v0, u1, v1]) => it.res.groups.filter((g) => g.role === 'edge').flatMap((g) => g.polys).filter((p) => { const u = p.map((q) => q[0]), z = p[0][2]; return Math.max(...u) > u0 && Math.min(...u) < u1 && z > v0 && z < v1; }).length;
  const near = checks({ open: [{ at: 40, sill: 0, w: 900, h: 2100 }] }), end = checks({ open: [{ at: 2500, sill: 300, w: 300, h: 300 }, { at: 5000, sill: 900, w: 700, h: 1200 }] });
  ok(near.open.length === 1 && near.open[0].status === 'fail' && near.open[0].severity === 'warning' && near.open[0].vars.n === 1 && near.open[0].vars.count === inside(near, [40, 0, 940, 2100]) && !near.long.length, 'a door at the start of a wall', near.open);
  ok(end.open.length === 1 && end.open[0].vars.n === 2 && end.open[0].vars.count === inside(end, [5000, 900, 5700, 2100]), 'a window at its end: that one only', end.open);
  ok(none({}) && none({ open: [{ at: 2500, sill: 0, w: 900, h: 2100 }] }) && none({ open: [{ at: 40, sill: 0, w: 900, h: 2100 }], ends: { on: false } }) && none({ b: [400, 0], ends: { on: false } }), 'nothing where they fit, or where there are none');
  const short = checks({ b: [400, 0] }); ok(short.long.length === 1 && short.long[0].severity === 'warning' && short.long[0].vars.room === 350 && short.long[0].vars.leg > 350, 'a wall shorter than their legs', short.long);
  const leg = short.long[0]?.vars.leg ?? 800; ok(none({ b: [leg + 50, 0] }) && checks({ b: [leg + 49, 0] }).long.length === 1, 'up to the cover at the other end');
  const m = fresh((tx) => tx.addRc(wall({ open: [{ at: 3000, sill: 0, w: 900, h: 2100 }] }))), r = split(m, m.state.rc.elements[0].id, 2925); ok(Rd.rcBuild(m.state).items.find((i) => i.el.id === r.ids[1]).checks.some((c) => c.code === 'edge-open'), 'and of a wall that was divided beside a door');
  for (const l of ['en', 'es-MX', 'es-ES']) { I.init({ strings: words(l) }); for (const c of [...near.open, ...short.long]) ok(!/[{}]|undefined|rc\.chk/.test(Rd.checkText(c)), l + ': in words', Rd.checkText(c)); } I.init({ strings: words('en') });
}
{   // laps
  const plan = { mode: 'at', at: [3000, 9000, 14000], free: [{ from: 5000, to: 8000, role: 'all' }], draw: 'ticks' }, long = (more) => clean(wall({ b: [18000, 0], lapPlan: plan, ...more }));
  const r = Pl.splitWall(long(), 7000, { stock: 6000 });
  same(clean(r.first).lapPlan, { mode: 'at', at: [3000], free: [{ from: 5000, to: 7000, role: 'all' }], draw: 'ticks' }, 'the first piece has the laps and the free length up to the cut'); same(clean(r.second).lapPlan, { mode: 'at', at: [2000, 7000], free: [{ from: 0, to: 1000, role: 'all' }], draw: 'ticks' }, 'the second the rest, from its own start'); ok(!r.lost.laps, 'nothing lost');
  ok(clean(Pl.splitWall(long({ lapPlan: { mode: 'at', at: [9000] } }), 7000).first).lapPlan === undefined, 'none of the places in a piece: laps as usual');
  const tall = Pl.splitWall(long({ z1: 9000 }), 7000, { stock: 6000 }); ok(tall.lost.laps, 'upright bars with laps of their own: said'); same([clean(tall.first).lapPlan, clean(tall.second).lapPlan], [long().lapPlan, long().lapPlan], 'and the plan is as it was in both');
  ok(!Pl.splitWall(long({ z1: 9000, lapPlan: { mode: 'stagger' } }), 7000, { stock: 6000 }).lost.laps, 'a plan with no places loses none');
  // the upright laps of a high wall stay at their heights
  const m = fresh((tx) => { tx.setRcSettings({ stock: 6000 }); tx.addRc(wall({ b: [14000, 0], z1: 9000, lapPlan: { mode: 'at', at: [4000, 7000] } })); }), ups = () => [...new Set(Rd.rcBuild(m.state).items.flatMap((i) => i.res.laps.filter((l) => /-v$/.test(l.role)).map((l) => l.at)))].sort((a, b) => a - b), was = ups();
  const q = split(m, m.state.rc.elements[0].id, 5000); ok(was.length === 2 && q.lost.laps, 'a high wall has upright laps', was); same(ups(), was, 'they stay at their heights');
  // the splice over the top counts with the bar
  const near6 = (top) => { const x = fresh((tx) => { tx.setRcSettings({ stock: 6000 }); tx.addRc(wall({ b: [14000, 0], z1: 5800, top, lapPlan: { mode: 'at', at: [4000, 7000] } })); }); return split(x, x.state.rc.elements[0].id, 5000).lost.laps; };
  ok(!near6('straight') && near6('splice'), 'with its splice an upright bar is over the stock length');
}
{   // mesh: every sheet stays on the pattern it was laid on
  const type = { name: 'A', dL: 8, dC: 8, pL: 200, pC: 200, length: 3000, width: 1500 };
  for (const startCorner of [0, 1, 2, 3]) for (const shift of [[0, 0], [130, -70]]) for (const s of [4100, 6321.5]) {
    const m = fresh((tx) => tx.addRc(wall({ b: [11000, 0], mesh: { near: { type, lapSide: 200, lapEnd: 250, startCorner, shift, stagger: true }, far: { type, lapSide: 300, lapEnd: 300, startCorner } } }))), e = m.state.rc.elements[0], name = 'corner ' + startCorner + ' ' + shift + ' cut ' + s;
    /** The whole sheets of a layer: where each begins along the wall, up it, before it is cut. */
    const sheets = (x, key) => { const F = frame(x), L = Ms.layMesh(F, x, key); return L.pieces.map((p) => [F.O[0] + (L.flip[0] ? p.rect[2] + p.local[0] - type.length : p.rect[0] - p.local[0]), L.flip[1] ? p.rect[3] + p.local[1] : p.rect[1] - p.local[1]]); };
    const was = { near: sheets(e, 'near'), far: sheets(e, 'far') }, r = split(m, e.id, s);
    ok(r.els.every((x) => ['near', 'far'].every((key) => { const q = sheets(x, key); return q.length > 0 && q.every(([u, v]) => was[key].some(([u1, v1]) => Math.abs(u - u1) < 0.01 && Math.abs(v - v1) < 0.01)); })), name + ': the sheets are where they were'); ok(!r.lost.mesh, name + ': nothing lost');
    same(r.els.map((x) => x.mesh.near.type), [e.mesh.near.type, e.mesh.near.type], name + ': the same sheets');
  }
  const m = fresh((tx) => tx.addRc(wall({ b: [11000, 0], mesh: { near: { type, removed: [1], moved: { 2: [50, 0] } } } }))), r = split(m, m.state.rc.elements[0].id, 5000);
  ok(r.lost.mesh && r.els.every((x) => !x.mesh.near.removed.length && !Object.keys(x.mesh.near.moved).length), 'sheets moved or taken out by hand are back, and it is said');
}
{   // bars placed by hand
  const bar = (host, x, A, more = {}) => ({ bar: '#5', shape: 'S', dims: { A }, frame: { o: [x, 0, 1000], x: [1, 0, 0], y: [0, 1, 0] }, ...(host ? { host } : {}), ...more });
  const m = fresh((tx) => {
    const w = tx.addRc(wall()), o = tx.addRc(wall({ a: [0, 3000], b: [6000, 3000] }));
    tx.addPlaced(bar(w, 500, 1000)); tx.addPlaced(bar(w, 4000, 1000)); tx.addPlaced(bar(w, 2000, 1500)); tx.addPlaced(bar(o, 5000, 500)); tx.addPlaced(bar(null, 5000, 500));
    tx.addPlaced(bar(w, 2700, 1000, { set: { path: [[2700, 0, 500], [2700, 0, 1500]], rule: { kind: 'fixed', n: 3 } } })); tx.addPlaced(bar(null, 2000, 2000, { frame: { o: [2000, 3000, 1000], x: [1, 0, 0], y: [0, 1, 0] } }));
  }), text = JSON.stringify(m.state), [w, o] = m.state.rc.elements.map((e) => e.id), was = structuredClone(m.state.rc.placed), r = split(m, w, 3000);
  same(m.state.rc.placed.map((b) => b.host ?? null), [w, r.ids[1], w, o, null, w, null], 'each belongs to the piece it begins in'); same(m.state.rc.placed.map(({ host, ...b }) => b), was.map(({ host, ...b }) => b), 'and is left as it was');
  ok(r.lost.hand === 4, 'one bar and a set of three cross the cut; one of the other wall does not', r.lost.hand); ok(r.lost.sets === 0, 'no set with bars on both sides'); m.undo(); same(JSON.stringify(m.state), text, 'one undo puts all of it back');
}
{   // a set of bars along the wall
  const up = (host, path, n = 9) => ({ bar: '#5', shape: 'S', dims: { A: 1000 }, frame: { o: path[0], x: [0, 0, 1], y: [1, 0, 0] }, host, set: { path, rule: { kind: 'fixed', n } } });
  const m = fresh((tx) => { const w = tx.addRc(wall()), o = tx.addRc(wall({ a: [0, 3000], b: [6000, 3000] })); tx.addPlaced(up(w, [[500, 0, 500], [4500, 0, 500]])); tx.addPlaced(up(w, [[4900, 0, 500], [2900, 0, 500]], 5)); tx.addPlaced(up(w, [[500, 0, 1500], [2000, 0, 1500]])); tx.addPlaced(up(o, [[500, 3000, 500], [4500, 3000, 500]])); }), w = m.state.rc.elements[0].id, was = structuredClone(m.state.rc.placed), r = split(m, w, 3000);
  same([r.lost.sets, r.lost.hand], [2, 0], 'two sets of this wall have bars on both sides, and none goes through the cut'); same(m.state.rc.placed.map((b) => b.host), [w, r.ids[1], w, m.state.rc.elements[1].id], 'each stays whole with the piece it begins in'); same(m.state.rc.placed.map(({ host, ...b }) => b), was.map(({ host, ...b }) => b), 'as it was made');
}

// ---------------------------------------------------------------- what is caught of concrete
{
  const m = fresh((tx) => { tx.addRc(wall()); tx.addRc({ kind: 'slab', x: 3000, y: 3000, z: 3000, L: 6000, B: 4000 }); }), src = (o) => Sn.sourcesOf(m.state, { parts: [] }, o);
  const none = src({}), all = src({ concrete: true }); ok(!none.lines.length && !none.solids.length, 'other tools catch no concrete'); ok(all.lines.length === 2 && all.solids.length === 2, 'the wall and slab tools do');
  const id = m.state.rc.elements[0].id; ok(src({ concrete: true, off: (k) => k === 'rc:' + id }).solids.length === 1 && src({ concrete: true, hidden: new Set([1]) }).solids.length === 0, 'not what is hidden');
  // in 3D the top and the underside of a slab are a few pixels apart: only the top is caught
  const project = ([x, y, z]) => ({ x: x * 0.05, y: 500 - y * 0.02 - z * 0.025, behind: false }), slab = fresh((tx) => tx.addRc({ kind: 'slab', x: 3000, y: 3000, z: 4000, L: 6000, B: 4000, t: 200 })), S = Sn.sourcesOf(slab.state, { parts: [] }, { concrete: true });
  let low = 0, hits = 0; for (const [x, y] of [[0, 1000], [6000, 1000], [6000, 5000], [0, 5000]]) for (const dy of [0, 3, 5, 8]) { const p = project([x, y, 4000]), c = Sn.catchPoint(S, { x: p.x, y: p.y + dy, project, pxPerMm: () => 0.05 }); if (c?.kind === 'corner') { hits++; if (JSON.stringify(c.p) !== JSON.stringify([x, y, 4000])) low++; } }
  ok(hits === 16 && low === 0, 'every corner of a slab is caught at its top', [hits, low]);
  const e = project([3000, 1000, 3800]), c = Sn.catchPoint(S, { x: e.x, y: e.y, project, pxPerMm: () => 0.05, on: { corner: false } }); ok(c?.kind === 'edge' && c.p[2] === 4000, 'and its edges too', c);
  const W = all.solids.find((q) => q.part.rc === id), at = project([0, 125, 0]), foot = Sn.catchPoint({ lines: [], solids: [W], rc: all.rc }, { x: at.x, y: at.y, project, pxPerMm: () => 0.05 }); ok(foot?.kind === 'corner' && foot.p[2] === 0, 'a wall still at its foot', foot);
}

console.log(`rc-place: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
