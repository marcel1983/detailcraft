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
const Pl = await load('rc-place.js'), Md = await load('model.js'), Rd = await load('rc-detail.js'), El = await load('rc/elements.js'), Ms = await load('rc/mesh.js'), Hb = await load('rc/handbars.js'), Rb = await load('rebar.js'), Vh = await load('view-hidden.js'), Sn = await load('snaps.js'), Ui = await load('rc-ui.js'), Pu = await load('rc-place-ui.js');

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
  same([400, 5600, 700, 850, 3000].map((s) => made(s)[0]), [0, 0, 0, 0, 0], 'no bar goes through the cut: in a piece too short for the legs a closed tie goes round it');
}
{   // the end U-bars of any wall: where an opening or the other end leaves no room for their lap, closed ties
  const checks = (more) => { const it = Rd.rcBuild({ rc: { settings: Rd.cleanSettingsRc({}), elements: [{ id: 'r1', ...clean(wall(more)) }] } }).items[0]; return { it, long: it.checks.filter((c) => c.code === 'edge-long'), open: it.checks.filter((c) => c.code === 'edge-open') }; }, none = (more) => { const q = checks(more); return !q.long.length && !q.open.length && !many(q, 'edge-tie'); };
  /** The U-bars that stand in an opening, from their lines. */
  const inside = ({ it }, [u0, v0, u1, v1]) => it.res.groups.filter((g) => /^edge/.test(g.role)).flatMap((g) => g.polys.map((p) => tessellate(p, g.rc))).filter((p) => { const u = p.map((q) => q[0]), z = p[0][2]; return Math.max(...u) > u0 - 24 && Math.min(...u) < u1 + 24 && z > v0 - 24 && z < v1 + 24; }).length, { tessellate } = await load('rc/bars.js'), many = ({ it }, role) => it.res.groups.filter((g) => g.role === role).reduce((n, g) => n + g.count, 0);
  const near = checks({ open: [{ at: 40, sill: 0, w: 900, h: 2100 }] }), end = checks({ open: [{ at: 2500, sill: 300, w: 300, h: 300 }, { at: 5000, sill: 900, w: 700, h: 1200 }] });
  const none40 = near.it.checks.filter((c) => c.code === 'edge-open-none'); ok(none40.length === 1 && none40[0].status === 'fail' && none40[0].severity === 'warning' && none40[0].vars.n === 1 && none40[0].vars.count > 5 && !near.open.length && !near.long.length && !many(near, 'edge-tie') && !inside(near, [40, 0, 940, 2100]), 'a door 40 from the start of a wall: nothing fits beside it, and it is said', near.it.checks.filter((c) => /^edge/.test(c.code)));
  ok(end.open.length === 1 && end.open[0].status === 'fail' && end.open[0].severity === 'warning' && end.open[0].vars.n === 2 && end.open[0].vars.count === many(end, 'edge-tie') && end.open[0].vars.room === 250 && !inside(end, [5000, 900, 5700, 2100]), 'a window at its end: closed ties beside that one only', end.open);
  same([many(end, 'edge') + many(end, 'edge-tie'), many(near, 'edge') + none40[0].vars.count], Array(2).fill(many(checks({}), 'edge')), 'every horizontal bar has one of them at each end'); const T = end.it.res.groups.filter((g) => g.role === 'edge-tie'); same([T.length, T[0].shape, Math.round(T[0].dims.A), Math.round(T[0].dims.B)], [1, 'T', 250, 200], 'one kind of tie, out to out: from the end to the window, and between the covers of both faces');
  { const same_ = checks({ open: [{ at: 5000, sill: 900, w: 700, h: 1200 }] }), away = checks({ open: [{ at: 4000, sill: 900, w: 700, h: 1200 }] }), plain = checks({}), U = (q) => q.it.res.groups.filter((g) => g.role === 'edge').flatMap((g) => g.polys.map((p) => JSON.stringify(p))), all = new Set(U(plain)); ok(U(same_).every((p) => all.has(p)) && JSON.stringify(U(away)) === JSON.stringify(U(plain)), 'the other U-bars stay where they were'); }
  ok(none({}) && none({ open: [{ at: 2500, sill: 0, w: 900, h: 2100 }] }) && none({ open: [{ at: 40, sill: 0, w: 900, h: 2100 }], ends: { on: false } }) && none({ b: [400, 0], ends: { on: false } }), 'nothing where they fit, or where there are none');
  const short = checks({ b: [400, 0] }); ok(short.long.length === 1 && !many(short, 'edge') && many(short, 'edge-tie') === many(short, 'f1-h') && short.long[0].vars.count === many(short, 'edge-tie') && short.long[0].severity === 'warning' && short.long[0].vars.room === 350 && short.long[0].vars.leg > 350, 'a wall shorter than their legs', short.long);
  const leg = short.long[0]?.vars.leg ?? 800; ok(none({ b: [leg + 50, 0] }) && checks({ b: [leg + 20, 0] }).long.length === 1, 'up to the cover at the other end');
  const thin = checks({ b: [400, 0], t: 120 }).it, said = thin.checks.filter((c) => c.code === 'edge-long-none'); ok(said.length === 1 && !thin.res.groups.some((g) => /^edge/.test(g.role)) && !thin.checks.some((c) => c.code === 'edge'), 'too thin for the hooks of a tie: none, and it is said', said);
  {   // the marks of all other bars stay, also in the walls that come after it
    const ends = (at) => { const m = fresh((tx) => { tx.addRc(wall({ open: [{ at, sill: 900, w: 700, h: 1200 }] })); tx.addRc(wall({ a: [0, 5000], b: [7000, 5000], u: { bar: '#4', s: 250 } })); }); return Rd.rcBuild(m.state); }, marks = (rb) => rb.items.map((i) => rb.schedule.byElement.get(i.el.id)), q = ends(500), l = marks(q), n = (m) => Number(/\d+$/.exec(m)[0]), four = l.flat().filter((x) => x.group.bar === '#4');
    const T = four.filter((x) => x.group.role === 'edge-tie'), rest = four.filter((x) => x.group.role !== 'edge-tie'); ok(T.length === 1 && rest.every((x) => n(x.mark) < n(T[0].mark)), 'the ties are numbered after the bars of every wall', four.map((x) => [x.group.role, x.mark])); same(l.map((x) => x.length), q.items.map((i) => i.res.groups.length), 'and every bar has its mark');
    const S = await load('rc/sheets.js'), P_ = await load('paper.js'), Pdf = await load('pdf.js'), it = q.items[0], o = { paper: P_.paperOf('A3'), textWidth: Pdf.textWidth, w: (k) => k, model: 'm', ref: 'r', date: 'd', bar: Rd.barOf, barLabel: String, shapeCode: String, scheduleDims: (a, d) => d, codeName: 'c', codesName: '', lapArc: 20 }, sheet = (more) => S.elementSheet({ el: { ...it.el, name: 'W' }, res: more ? { ...it.res, groups: it.res.groups.filter((g) => g.role !== 'edge-tie') } : it.res, marks: l[0], notes: [], n: 1, total: 1 }, o).items.length; ok(sheet(false) > sheet(true), 'they are drawn on its sheet');
  }
  {   // a slab: the same at each of its four sides; and what is made of it
    const m = fresh((tx) => tx.addRc({ kind: 'slab', x: 0, y: 0, z: 3000, L: 5000, B: 4000, t: 200, edges: { on: true, bar: '#4', s: 300 }, open: [{ x: 2000, y: 0, w: 400, h: 800 }, { x: 0, y: -1500, w: 900, h: 500 }] })), rb = Rd.rcBuild(m.state), it = rb.items[0], C = it.checks.filter((c) => c.code === 'edge-open'), ties = it.res.groups.filter((g) => g.role === 'edge-tie');
    same(C.map((c) => c.vars.n).sort(), [1, 2], 'a slab with an opening near two of its edges says it of both'); same(ties.reduce((n, g) => n + g.count, 0), C.reduce((n, c) => n + c.vars.count, 0), 'a tie at each place'); ok(ties.every((g) => g.polys.every((p) => tessellate(p, g.rc).every(([x, y]) => ![[1800, -400, 2200, 400], [-450, -1750, 450, -1250]].some(([x0, y0, x1, y1]) => x > x0 - 20 && x < x1 + 20 && y > y0 - 20 && y < y1 + 20) && Math.abs(x) < 2480 && Math.abs(y) < 1980))), 'none in an opening');
    const row = rb.schedule.rows.filter((r) => r.shape === 'T'); ok(row.length > 0 && row.reduce((n, r) => n + r.count, 0) === ties.reduce((n, g) => n + g.count, 0) && row.every((r) => r.roles.some((q) => /Closed ties at the edges/.test(q)) && r.mass * r.length > 0), 'they have marks and weights in the list', row.map((r) => [r.mark, r.count, r.roles]));
  }
  const m = fresh((tx) => tx.addRc(wall({ open: [{ at: 3000, sill: 0, w: 900, h: 2100 }] }))), r = split(m, m.state.rc.elements[0].id, 2925); ok(Rd.rcBuild(m.state).items.find((i) => i.el.id === r.ids[1]).checks.some((c) => c.code === 'edge-open-none'), 'and of a wall that was divided beside a door');
  for (const l of ['en', 'es-MX', 'es-ES']) { I.init({ strings: words(l) }); for (const c of [...none40, ...said, ...end.open, ...short.long]) ok(!/[{}]|undefined|rc\.chk/.test(Rd.checkText(c)), l + ': in words', Rd.checkText(c)); } I.init({ strings: words('en') });
}
{   // the trimmers of an opening and the other openings: they stop at the cover before one in their way, and never go on past it
  const Ps = await load('rc/panel-shape.js'), DOOR = { at: 3400, sill: 0, w: 1200, h: 2400 }, WIN = { at: 3500, sill: 3200, w: 1000, h: 800 }, tall = (open, more = {}) => wall({ b: [8000, 0], z1: 5000, t: 200, open, ...more });
  const built = (...els) => { const m = fresh((tx) => els.forEach((e) => tx.addRc(e))); return Rd.rcBuild(m.state); }, one = (e) => built(e).items[0], lines = (it, dir) => it.res.groups.filter((g) => g.role === 'trim-' + dir).flatMap((g) => g.polys), said = (it) => it.checks.filter((c) => c.code === 'trim-short'), other = (it) => said(it).filter((c) => c.say);
  /** Trimmers that are in an opening or its cover, from their lines in the panel, whichever opening they are of. */
  const inOne = (it) => { const F = it.res.info.frame, r = Rd.barOf(it.el.trim.bar).db / 2, cov = it.el.kind === 'wall' ? it.el.cover : it.el.cover.bot, to = (p) => [F.eu, F.ev].map((e) => e.reduce((s, x, k) => s + x * (p[k] - F.O[k]), 0)); return ['u', 'v'].flatMap((dir) => lines(it, dir).filter((p) => { const [a, b] = p.map(to), d = dir === 'u' ? [0, r] : [r, 0]; return F.openings.some((o) => [0, 1].every((k) => Math.max(a[k], b[k]) + d[k] > o[k] - cov + 0.01 && Math.min(a[k], b[k]) - d[k] < o[k + 2] + cov - 0.01)); })).length; };
  const a = one(tall([DOOR, WIN])), jamb = (it) => lines(it, 'v').filter((p) => p[0][0] > 3400 && p[0][0] < 4600), c = other(a).filter((q) => /-v$/.test(q.vars.role));
  ok(inOne(a) === 0 && jamb(a).length === 8 && jamb(a).every((p) => p[0][2] === 2425 && p[1][2] === 4925), 'a window over a door: its trimmers stop 25 over the door', jamb(a)[0]);
  ok(c.length === 2 && c.every((q) => q.status === 'fail' && q.severity === 'warning' && q.vars.n === 2 && q.vars.others === '1' && q.vars.reach === 775 && q.vars.ld > 775 && q.vars.one === 2 && q.vars.two === 2), 'and how far they really reach is said, against what is needed', c.map((q) => q.vars));
  const s = one(tall([DOOR, WIN], { tops: [5000, 5600] })); ok(inOne(s) === 0 && jamb(s).length === 8 && jamb(s).every((p) => p[0][2] === 2425) && other(s).some((q) => q.vars.reach === 775), 'under a slope too', jamb(s)[0]);
  const wide = one(tall([DOOR, { ...WIN, at: 2600, w: 2800 }])); ok(inOne(wide) === 0 && !other(wide).some((q) => q.vars.n === 2 && /-v$/.test(q.vars.role)), 'a window wider than the door has them beside it, whole');
  const row = one(tall([{ at: 1000, sill: 900, w: 1000, h: 1200 }, { at: 2400, sill: 950, w: 1000, h: 1200 }])), left = other(row).find((q) => q.vars.n === 1); ok(inOne(row) === 0 && left?.vars.others === '2' && left.vars.reach === 375, 'side by side: the horizontal ones', left?.vars);
  for (const [gap, name] of [[40, 'nearer than two covers'], [0, 'touching'], [-200, 'one over the other']]) { const q = one(tall([{ at: 1000, sill: 900, w: 1000, h: 1200 }, { at: 2000 + gap, sill: 900, w: 1000, h: 1200 }])), v = other(q).filter((x) => /-v$/.test(x.vars.role)); ok(inOne(q) === 0 && v.length === 4 && v.every((x) => x.vars.one + x.vars.two === x.vars.each && Math.min(x.vars.one, x.vars.two) === 0), name + ': no trimmer between the two, and it is said', v.map((x) => x.vars)); }
  const beside = one(tall([DOOR, { ...WIN, at: 4633.5 }])); ok(inOne(beside) === 0 && other(beside).some((q) => q.vars.n === 1 && /-v$/.test(q.vars.role)), 'a line that only passes in the cover beside a jamb stops too', other(beside).map((q) => q.vars));
  const boxed = one(tall([{ at: 2000, sill: 1000, w: 3000, h: 3000 }, { at: 3000, sill: 2000, w: 800, h: 800 }])), none = other(boxed).filter((q) => q.say === 'trim-short-none'); ok(inOne(boxed) === 0 && none.length > 0 && none.every((q) => q.vars.n === 2 && q.vars.one + q.vars.two === 0 && q.vars.reach === 0), 'an opening inside another has none', none.map((q) => q.vars));
  const same_ = one(tall([DOOR, { ...WIN, at: 3400, w: 1200 }])); ok(inOne(same_) === 0 && !other(same_).some((q) => /-v$/.test(q.vars.role)), 'with their jambs in one line the trimmers of both go on, one over the other, as before');
  { const S = { kind: 'slab', x: 0, y: 0, z: 0, L: 6000, B: 5000, t: 200 }, two = [{ x: -700, y: 0, w: 800, h: 800 }, { x: 600, y: 60, w: 800, h: 800 }], q = one({ ...S, rot: 30, open: two }), L = one({ ...S, open: two, outline: [[-3000, -2500], [3000, -2500], [3000, 1500], [1500, 1500], [1500, 2500], [-3000, 2500]] }); ok([q, L].every((x) => inOne(x) === 0 && other(x).some((k) => k.vars.reach > 0 && k.vars.reach < k.vars.ld)), 'slabs, turned and by points', [q, L].map((x) => [inOne(x), other(x).length])); }
  { const o = { q: 100, db: 16, a0: 1000, a1: 1500, own: 0, clear: 25, mm: false }, at = (opens, more = {}) => Ps.pastOthers([500, 2000], { ...o, opens: [[1000, 133, 1500, 900], ...opens], ...more }); same([at([]), at([[1700, 0, 1900, 300]]), at([[600, 0, 700, 300], [1700, 0, 1900, 300]]), at([[1520, 0, 1900, 300]]), at([[1700, 133, 1900, 300]]), at([[2030, 0, 2300, 300]]), at([[1700.6, 0, 1900, 300]], { mm: true })], [{ run: [500, 2000], by: [] }, { run: [500, 1675], by: [1] }, { run: [725, 1675], by: [1, 2] }, { run: null, by: [1] }, { run: [500, 2000], by: [] }, { run: [500, 2000], by: [] }, { run: [500, 1675], by: [1] }], 'one line, by what is in its way'); }
  {   // no other bar gets another mark because of them, here and in the walls after it; and what they were made of is what is listed
    const after = [wall({ a: [0, 9000], b: [6000, 9000], v: { bar: '#5', s: 250 } }), wall({ a: [0, 15000], b: [5000, 15000], z1: 3300, open: [{ at: 2000, sill: 900, w: 900, h: 900 }] })], far = { ...WIN, sill: 3600 }, marks = (rb) => rb.items.map((i) => rb.schedule.byElement.get(i.el.id).filter((x) => !x.group.late).map((x) => [x.group.role, Math.round(x.group.length), x.mark])), q = built(tall([DOOR, WIN]), ...after), late = q.schedule.byElement.get(q.items[0].el.id).filter((x) => x.group.late);
    const all = marks(q), seen = new Map(all.flat().map(([, l, k]) => [k, l])); ok(late.length === 1 && late[0].group.count === 8 && Math.round(late[0].group.length) === 2500 && !seen.has(late[0].mark), 'those that stop there have a mark of their own', late.map((x) => x.mark));
    const nums = q.schedule.rows.filter((r) => r.bar === '#5').map((r) => Number(/\d+$/.exec(r.mark)[0])); same(nums, nums.map((_, i) => i + 1), 'with no number left out: they take the one their whole form would have had'); const w = q.items.flatMap((i) => i.res.groups).reduce((n, g) => n + g.count * g.length / 1000 * Rd.barOf(g.bar).mass, 0); near(q.schedule.rows.reduce((n, r) => n + r.totalWeight, 0), w, 0.01, 'the list weighs what is drawn'); same(all.slice(1), marks(built(tall([DOOR, far]), ...after)).slice(1), 'the walls after it have the marks they have with a window high enough for whole ones');
  }
  // the words give the cause: a trimmer left out, one that stops at another opening, or the edge of the wall
  const pair = (sill, more = []) => one(tall([{ at: 2000, sill, w: 1000, h: 1200 }, { at: 3040, sill, w: 1000, h: 1200 }, ...more])), first = (it) => said(it).find((q) => q.vars.n === 1 && /-v$/.test(q.vars.role)), only = first(pair(1500)), edge = first(pair(900)), both = first(pair(1500, [{ at: 1500, sill: 0, w: 600, h: 1000 }]));
  ok(only?.say === 'trim-short-left' && only.vars.others === '2' && only.vars.gone === 2 && only.vars.one === 2 && only.vars.two === 0 && only.vars.reach >= only.vars.ld, 'left out beside another opening, the rest whole', only);
  ok(edge?.say === 'trim-short-left-edge' && edge.vars.others === '2' && edge.vars.gone === 2 && edge.vars.reach === 875 && edge.vars.ld > 875, 'left out there, and the rest cut by the foot of the wall', edge);
  ok(both?.say === 'trim-short-left-open' && both.vars.others === '2' && both.vars.stops === '3' && both.vars.gone === 2 && both.vars.reach === 475, 'one side left out for one opening, the other stopped by another', both);
  const enough = first(one(tall([{ at: 2000, sill: 900, w: 1000, h: 1200 }, { at: 1500, sill: 3035, w: 2000, h: 800 }]))); ok(enough && !enough.say && !enough.vars.others && enough.vars.reach === 875, 'an opening that leaves all the length needed is not blamed for what the foot cuts', enough);
  const corner = first(one(tall([{ at: 30, sill: 1500, w: 1000, h: 1200 }, { at: 1070, sill: 1500, w: 1000, h: 1200 }]))); ok(corner?.say === 'trim-short-left' && corner.vars.gone === 2 && corner.vars.one + corner.vars.two === 0, 'none fits, one side for the end of the wall and the other for an opening: only those of the opening are put down to it', corner);
  for (const l of ['en', 'es-MX', 'es-ES']) { I.init({ strings: words(l) }); for (const q of [c[0], left, none[0], only, edge, both, corner]) { const w = Rd.checkText(q), far = String(q.vars.reach) + ' mm'; ok(!/[{}]|undefined|rc\.chk/.test(w) && w.includes(q.vars.others) && w.includes(q.vars.stops || '') && w.includes(far) === !/none$|left$/.test(q.say), l + ': in words, with a reach only where one is short', w); } } I.init({ strings: words('en') });
  ok(Rd.rcProblems(built(tall([DOOR, WIN]))).some((p) => p.code === 'rc.trim-short' && p.msg.key === 'rc.chk.trim-short-open' && /775/.test(p.text)), 'and among the problems');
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
{   // bars placed by hand when the top of a wall or the corners of a slab change: they stay, and it is said
  const up = (host, x, A, more = {}) => ({ bar: '#5', shape: 'S', dims: { A }, frame: { o: [x, 0, 50], x: [0, 0, 1], y: [1, 0, 0] }, ...(host ? { host } : {}), ...more });
  const m = fresh((tx) => { tx.addRc(wall()); tx.addRc(wall({ a: [0, 3000], b: [6000, 3000] })); }), [w, o] = m.state.rc.elements.map((e) => e.id), rc = () => m.state.rc, el = (id) => rc().elements.find((e) => e.id === id), placed = () => rc().placed;
  const top = (id, tops) => { const was = el(id); m.change('top', (tx) => tx.updateRc(id, { tops })); return [Pl.handLeft(was, el(id), placed(), rc().settings), Pu.handSaid(was, rc())]; };
  same(top(w, [3000, 3500]), [{ n: 0, out: 0 }, ''], 'no bars placed by hand: nothing is said'); m.undo();
  m.change('bars', (tx) => { tx.addPlaced(up(w, 500, 2900)); tx.addPlaced(up(w, 5500, 1500)); tx.addPlaced(up(w, 1000, 2900, { set: { path: [[1000, 0, 50], [2000, 0, 50]], rule: { kind: 'fixed', n: 3 } } })); });
  same(top(o, [3000, 3500]), [{ n: 0, out: 0 }, ''], 'bars of another wall: nothing is said'); m.undo();
  const before = JSON.stringify(placed()); same(top(w, [3500, 3500]), [{ n: 5, out: 0 }, 'Check the bars placed by hand (5): they do not follow this change. '], 'a higher top'); same(JSON.stringify(placed()), before, 'and the bars are where they were'); m.undo();
  same(top(w, [2000, 3000]), [{ n: 5, out: 4 }, 'Bars placed by hand now outside the concrete: 4 of 5. Move or change them. '], 'a lower one: the short bar stays in'); same(Pl.handPast(el(w), placed(), rc().settings), 4, 'and it can be counted later'); same(Pl.handPast(el(o), placed(), rc().settings), 0, 'not for another wall');
  same(top(w, [2100, 3000])[0], { n: 5, out: 0 }, 'those that were outside before are not said again when it goes up'); m.undo(); m.undo();
  // placed on nothing, on another element, and starter bars
  m.change('more', (tx) => { tx.addPlaced(up(null, 4000, 2000)); tx.addPlaced(up(o, 4500, 2800)); tx.addPlaced(up(null, 4500, 2800, { frame: { o: [4500, 9000, 50], x: [0, 0, 1], y: [1, 0, 0] } })); });
  same(top(w, [3500, 3500])[0], { n: 6, out: 0 }, 'one placed on nothing counts where it runs in the wall'); m.undo(); same(top(w, [3000, 2000])[0], { n: 7, out: 5 }, 'one of another element only when it comes out of it'); m.undo();
  const st = fresh((tx) => { const id = tx.addRc(wall({ tops: [3000, 3500] })); tx.addPlaced(up(id, 3000, 5000)); tx.addPlaced(up(id, 1000, 1000, { frame: { o: [1000, 0, -500], x: [0, 0, 1], y: [1, 0, 0] } })); }); same(Pl.handPast(st.state.rc.elements[0], st.state.rc.placed, st.state.rc.settings), 1, 'over its top counts, under its foot does not');
  // wholly outside: a level bar over the new top; one that belongs to nothing is no bar of this wall there
  const lv = fresh((tx) => { const id = tx.addRc(wall({ tops: [4000, 4500] })); for (const h of [id, null]) tx.addPlaced(up(h, 0, 5000, { frame: { o: [500, 0, 3700], x: [1, 0, 0], y: [0, 0, 1] } })); }), was = lv.state.rc.elements[0]; lv.change('top', (tx) => tx.updateRc(was.id, { tops: [3000, 3400] }));
  same([Pl.handLeft(was, lv.state.rc.elements[0], lv.state.rc.placed, lv.state.rc.settings), Pl.handPast(lv.state.rc.elements[0], lv.state.rc.placed, lv.state.rc.settings)], [{ n: 2, out: 2 }, 1], 'a bar wholly over the top is still told afterwards');
  // level walls and rectangular slabs: only after a change
  const lw = fresh((tx) => { const id = tx.addRc(wall()); for (const x of [500, 1500, 5500]) tx.addPlaced(up(id, x, 2900)); tx.addPlaced(up(id, 3000, 3600)); }), saw = Pl.handWatch(), told = () => { const x = lw.state.rc.elements[0]; return saw(x, Pl.handPast(x, lw.state.rc.placed, lw.state.rc.settings)); }, tops = (v) => { lw.change('top', (tx) => tx.updateRc(lw.state.rc.elements[0].id, { tops: v })); return told(); };
  same([told(), told()], [false, false], 'a level wall with a starter bar over it: nothing is told'); same(tops([2000, 3000]), true, 'one end lower'); same(tops([2000, 2000]), true, 'and the other: level again, with the bars still out'); same(lw.state.rc.elements[0].tops, undefined, 'it is a level wall'); same(tops([3000, 3000]), false, 'as high as it was: nothing');
  same(tops([2000, 2000]), true, 'both ends at once'); lw.undo(); same(told(), false, 'undone'); lw.change('bar', (tx) => tx.addPlaced(up(lw.state.rc.elements[0].id, 3500, 3600))); same(told(), false, 'another starter bar, with no change of the wall'); same(tops([3100, 3100]), false, 'a higher top'); same(Pl.handWatch()({ ...lw.state.rc.elements[0] }, 2), false, 'a file just opened');
}
{   // of a slab
  const lie = (host, x, y, A, z = 2900) => ({ bar: '#5', shape: 'S', dims: { A }, frame: { o: [x, y, z], x: [1, 0, 0], y: [0, 1, 0] }, host });
  const m = fresh((tx) => { const id = tx.addRc({ kind: 'slab', x: 4000, y: 3000, z: 3000, L: 8000, B: 6000, t: 200, rot: 0 }); tx.addPlaced(lie(id, 500, 5000, 7000)); tx.addPlaced(lie(id, 500, 1000, 7000)); tx.addPlaced({ ...lie(id, 1000, 1000, 1500), frame: { o: [1000, 1000, 2900], x: [0, 0, 1], y: [1, 0, 0] } }); }), id = m.state.rc.elements[0].id, was = m.state.rc.elements[0];
  const r = Pl.outlinePatch(was, [[0, 0], [8000, 0], [8000, 3000], [3500, 3000], [3500, 6000], [0, 6000]]); m.change('corners', (tx) => tx.updateRc(id, r.patch)); const now = m.state.rc.elements[0], { placed, settings } = m.state.rc;
  same(Pl.handLeft(was, now, placed, settings), { n: 3, out: 1 }, 'a slab that becomes an L: the bar in its empty corner'); same(Pl.handPast(now, placed, settings), 1, 'a bar that goes up out of a slab does not count'); same(Pl.handLeft(now, was, placed, settings), { n: 3, out: 0 }, 'and back');
  { const k = fresh((tx) => { const q = tx.addRc({ kind: 'slab', x: 0, y: 0, z: 3000, L: 8000, B: 6000, t: 200, outline: [[-4000, -3000], [4000, -3000], [4000, 3000], [-4000, 2900]] }); tx.addPlaced(lie(q, -3500, 2000, 7000)); }), e0 = k.state.rc.elements[0]; k.change('in', (tx) => tx.updateRc(e0.id, { outline: [[-4000, -3000], [4000, -3000], [4000, 1000], [-4000, 900]] })); const e1 = k.state.rc.elements[0]; same([Pl.handLeft(e0, e1, k.state.rc.placed, k.state.rc.settings), Pl.handPast(e1, k.state.rc.placed, k.state.rc.settings)], [{ n: 1, out: 1 }, 1], 'a bar wholly past the new edge is still told afterwards'); }
  { const k = fresh((tx) => { const q = tx.addRc({ kind: 'slab', x: 3000, y: 3000, z: 3000, L: 6000, B: 5000, t: 200 }); tx.addPlaced(lie(q, 200, 3000, 5600)); }), saw = Pl.handWatch(), told = () => { const e = k.state.rc.elements[0]; return saw(e, Pl.handPast(e, k.state.rc.placed, k.state.rc.settings)); }; same(told(), false, 'a rectangular slab'); k.change('L', (tx) => tx.updateRc(k.state.rc.elements[0].id, { L: 4000 })); same(told(), true, 'made shorter than its bar'); k.undo(); same(told(), false, 'and undone'); }
  m.change('turn', (tx) => tx.updateRc(id, { rot: 90 })); ok(Pl.handLeft(now, m.state.rc.elements[0], placed, settings).out > 0, 'a turned slab is looked at in its own directions');
  for (const k of ['en', 'es-MX', 'es-ES']) { const q = JSON.parse(fs.readFileSync(path.join(APP, 'lang', k + '.json'), 'utf8')); ok(['stay', 'out', 'past'].every((x) => /\{n\}/.test(q['rc.draw.hand.' + x])), 'it has words: ' + k); }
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

// ---------------------------------------------------------------- the top of a wall, and openings under it
{
  const O = await load('rc/outline.js'), level = clean(wall({ open: [{ at: 4000, sill: 900, w: 900, h: 1200 }] })), s = { id: 'r1', ...clean(wall({ tops: [2000, 4000] })) }, g = { id: 'r2', ...clean(wall({ a: [9000, 1000], b: [3000, 1000], z0: 500, tops: [3000, 3000, 2000, 4500] })) };
  same(Pl.topsPatch(level, [3000, 4000]).patch, { tops: [3000, 4000] }, 'a slope'); same(Pl.topsPatch(s, [3500, 3500]).patch, { tops: [3500, 3500] }, 'level is said as two heights'); same(clean({ ...s, tops: [3500, 3500] }).z1, 3500, 'and is a level wall that high');
  same(Pl.topsPatch(level, [3000, 1000]), { why: 'slope-open', vars: { n: 1 } }, 'not through an opening'); same(Pl.topsPatch(level, [2000, 2000]).why, 'top-open', 'nor when it is made lower: that is no slope'); ok(Pl.topsPatch(level, [2140, 2140]).ok && Pl.topsPatch(level, [2110, 2110]).why, 'just over its cover'); same([[200, 3000], [3000, 20000], [3000, 3000, 20, 4000], [3000, 3000, 3000, 2000], [1]].map((t) => Pl.topsPatch(level, t).why), ['top-low', 'steep', 'peak-at', 'peak-low', 'tops'], 'the limits of a top'); same(Pl.topsPatch(clean({ kind: 'slab', x: 0, y: 0, z: 0, L: 3000, B: 3000 }), [1, 2]).why, 'what', 'of a wall only');
  // what the functions let through the model takes, and the other way round
  { let n = 0, bad = 0, q = 11; const r = () => (q = (q * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 1500; i++) { const t = [300 + r() * 4000, 300 + r() * 4000, ...(i % 3 ? [] : [r() * 6000, r() * 5000])], p = Pl.topsPatch(level, t), e = says(() => clean({ ...level, ...p.patch, ...(p.ok ? {} : { tops: t }) })); if (p.ok) n++; if (!!p.ok !== (e === '')) bad++; } ok(n > 100 && bad === 0, 'as the model has it', [n, bad]); }
  same(Pl.topGripsOf(s).map((k) => [k.part, ...k.p]), [['t0', 0, 0, 2000], ['t1', 6000, 0, 4000]], 'a grip at each top corner'); same(Pl.topGripsOf(g).map((k) => [k.part, ...k.p]), [['t0', 9000, 1000, 3500], ['t1', 3000, 1000, 3500], ['tp', 7000, 1000, 5000]], 'and at the higher point, of a wall drawn from right to left'); same([Pl.topGripsOf(level).length, Pl.topGripsOf({ kind: 'slab' }).length, Pl.gripsOf(s).length], [2, 0, 0], 'a level one too; the grips of openings are as they were');
  same(Pl.dragTop(s, 't0', [40, 0, 2513]).tops, [2510, 4000], 'an end goes in steps of 10, whatever the place along the wall'); same(Pl.dragTop(s, 't0', [0, 0, 3960], { reach: 50 }).tops, [4000, 4000], 'the height of the other end is caught'); same(Pl.dragTop(s, 't1', [0, 0, 3333], { levels: [0, 3351.5], reach: 20 }).tops, [2000, 3351.5], 'and a level'); same(Pl.dragTop(s, 't0', [0, 0, 100]).why, 'top-low', 'not under its least height');
  same(Pl.dragTop(g, 'tp', [6004, 1000, 5203]).tops, [3000, 3000, 3000, 4700], 'the higher point goes both ways'); same(Pl.dragTop(g, 'tp', [9500, 1000, 3560]).tops, [3000, 3000, 50, 3060], 'and stays off the ends'); same(Pl.dragTop(g, 'tp', [7000, 1000, 3504]).tops, [3000, 3000], 'put on the line between them it is gone'); same(Pl.dragTop(g, 'tp', [7000, 1000, 3000]).why, 'peak-low', 'not under it'); same([Pl.dragTop(s, 'tp', [0, 0, 0]).why, Pl.dragTop(undefined, 't0', [0, 0, 0]).why], ['gone', 'gone'], 'a point that is not there');
  same(Pl.peakAdd(level).tops, [3000, 3000, 3000, 3500], 'a higher point to begin with'); same(Pl.peakAdd(s).tops, [2000, 4000, 3000, 3500], 'over a slope'); ok([300, 400, 600].every((l) => Pl.peakAdd(clean(wall({ b: [l, 0] }))).ok), 'a short wall takes one too');
  // openings
  same(Pl.fitOpening(s, { at: 500, sill: 900, w: 900, h: 2200 }), { why: 'slope-fit', vars: { h: Math.floor(O.roofAt(s, 500, s.cover)) } }, 'too low there'); const f = Pl.fitOpening(s, { at: 500, sill: 1700, w: 900, h: 600 }); ok(f.ok && f.pushed && f.open.sill + 600 <= O.roofAt(s, 500, s.cover) && f.open.sill + 600 > O.roofAt(s, 500, s.cover) - 0.01, 'set lower under the slope', f); ok(says(() => clean({ ...s, open: [f.open] })) === '', 'where the model takes it');
  { const e = clean({ ...s, open: [{ at: 3000, sill: 1000, w: 900, h: 1500 }] }), r = Pl.dragOpening(e, 0, 'c2', [3900, 0, 3900]); ok(r.ok && r.pushed && r.open.sill === 1000 && r.open.at === 3000 && r.open.sill + r.open.h <= O.roofAt(e, 3000, e.cover) && r.open.h > 1900, 'a corner pulled up stops under the slope; the one across from it stays', r); const l = Pl.dragOpening(e, 0, 'c3', [500, 0, 2500]); ok(l.ok && l.open.sill === 1000 && l.open.at === 500 && l.open.w === 3400 && l.open.h < 1500, 'pulled to the lower side it gets less high', l); const m = Pl.dragOpening(e, 0, 'mid', [950, 0, 1750]); ok(m.ok && m.pushed && m.open.sill < 1000 && m.open.h === 1500, 'moved there it goes lower', m); }
  { let n = 0, bad = 0, q = 5; const r = () => (q = (q * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 2000; i++) { const e0 = i % 2 ? s : g, a = Pl.openingAt(e0, [0, 1, 2].map((k) => Pl.topGripsOf(e0)[0].p[k] + (Pl.topGripsOf(e0)[1].p[k] - Pl.topGripsOf(e0)[0].p[k]) * r()).map((v, k) => (k === 2 ? e0.z0 + r() * 4500 : v)), { kind: ['hole', 'door', 'window'][i % 3], w: 100 + r() * 1500, h: 100 + r() * 2500 }); if (!a.ok) continue; const e = { ...e0, open: [a.open] }; if (says(() => clean(e))) bad++; n++; const b = Pl.dragOpening(e, 0, ['mid', 'c0', 'c1', 'c2', 'c3', 'l', 'r'][i % 7], Pl.topGripsOf(e0)[0].p.map((v, k) => v + (k === 2 ? -r() * 3000 : k === 0 ? (r() - 0.5) * 9000 : 0))); if (b.ok && says(() => clean({ ...e, open: [b.open] }))) bad++; } ok(n > 500 && bad === 0, 'every opening put in or dragged under a slope is one the model takes', [n, bad]); }
  { const L = clean({ kind: 'slab', x: 1000, y: 1000, z: 0, outline: [[0, 0], [6000, 0], [6000, 2000], [2500, 2000], [2500, 5000], [0, 5000]] }); ok(Pl.openingAt(L, [2000, 2000, 0], {}).ok && Pl.openingAt(L, [2000, 5000, 0], {}).ok, 'an opening in each arm of a slab by points'); same([Pl.openingAt(L, [5000, 5000, 0], {}).why, Pl.openingAt(L, [3600, 3000, 0], { w: 600, h: 600 }).why], ['outside', 'outside'], 'none in its empty corner, nor across an edge'); const e = clean({ ...L, open: [Pl.openingAt(L, [2000, 5000, 0], {}).open] }); same(Pl.dragOpening(e, 0, 'mid', [5000, 5000, 0]).why, 'outside', 'nor dragged there'); }
  // in plan a wall counts where it reaches
  { const e = { id: 'r1', ...clean(wall({ tops: [1000, 4000], z0: 0 })) }; same([Pl.wallAt([e], [300, 0], { level: 2000 }), Pl.wallAt([e], [5000, 0], { level: 2000 })?.id], [null, 'r1'], 'above its low end there is no wall'); }
  // what a cut says
  { const lost = (e, at, more) => Pl.splitWall(e, at, more).lost; ok(!('levels' in lost(level, 2000)), 'a level wall says nothing new'); same([lost(s, 3000).levels, lost(s, 3000).laps], [false, false], 'nor does a plain slope'); same(lost(clean({ ...s, u: { ...s.u, rule: { k: 'fixed', n: 9 } } }), 3000).levels, true, 'level bars set out by number'); same(lost(clean(wall({ tops: [3000, 3000, 3000, 4500], u: s.u })), 3000).levels, false, 'two slopes'); same(lost(clean(wall({ tops: [3000, 4500, 3000, 4500] })), 3000).levels, true, 'one part comes out level'); same(lost(s, 3000, { stock: 3500 }).laps, true, 'upright bars that are lapped'); }
}

// ---------------------------------------------------------------- the top of a wall taken to a beam or a plane
{
  const Bd = await load('build.js'), Bu = await load('builtup.js'), Pf = await load('profiles.js'), Wp = await load('work-plane.js'), O = await load('rc/outline.js'), deg = Math.PI / 180;
  const W = { id: 'r1', ...clean(wall({ t: 200 })) }, steel = (o) => { let id; const m = fresh((tx) => { id = tx.addMember({ type: 'beam', profile: 'W12X26', material: 'A992', position: 'middle', rotation: 0, ...o }); }); return { m, built: Bd.build(m.state), id }; };
  const under = (o) => { const q = steel(o); return Pl.beamUnder(q.m.state, q.built, { kind: 'member', id: q.id }); }, to = (o, gap = 0, e = W) => Pl.trimTo(e, [].concat(o).map(under), gap), rc = (a, b, more = {}) => Pl.underOf(clean({ kind: 'beam', a, b, ...more }));
  const I = Pf.getProfile('W12X26'), H = I.depth / 2, C = Pf.getProfile('C12X20.7');
  // a level beam: its underside
  { const r = to({ start: [0, 0, 3500], end: [6000, 0, 3500] }); near(r.tops[0], 3500 - H, 0.002, 'the underside of a level I'); ok(r.tops[0] === r.tops[1] && r.tops[0] <= 3500 - H + 1e-5 && r.reach[0].whole, 'level, not into the beam, all along', r); same(r.patch, { tops: r.tops }, 'and the edit for it'); }
  near(to({ position: 'top', start: [6000, 0, 3500], end: [0, 0, 3500] }).tops[0], 3500 - 2 * H, 0.002, 'placed by its top, and drawn the other way');
  // a sloping one: its underside, and the gap, are square to it
  { const c = Math.hypot(1, 0.2), b = { start: [0, 0, 3000], end: [6000, 0, 4200] }, r = to(b), g = to(b, 25), h = (e) => to(b, 0, clean({ ...W, ...e })).tops; near(r.tops[0], 3000 - H * c, 0.002, 'a sloping I at the start'); near(r.tops[1], 4200 - H * c, 0.002, 'and at the end'); near(r.tops[0] - g.tops[0], 25 * c, 0.002, 'with a gap');
    same(h({ a: [6000, 0], b: [0, 0] }), [r.tops[1], r.tops[0]], 'a wall drawn from right to left'); near(h({ z0: 500, z1: 3000 })[1] + 500, r.tops[1], 0.002, 'one that stands higher'); }
  // turned sections: the lowest line counts
  { const s = Math.sin(30 * deg), c = Math.cos(30 * deg), own = [1, -1].map((q) => 3500 + Math.min(...C.loops.flat().map(([u, v]) => q * u * s + v * c))), a = under({ profile: 'C12X20.7', rotation: 30, start: [0, 0, 3500], end: [6000, 0, 3500] }), b = under({ profile: 'C12X20.7', rotation: -30, start: [0, 0, 3500], end: [6000, 0, 3500] }); same([a, b].map((q) => q.P.o[2].toFixed(3)).sort(), own.map((z) => z.toFixed(3)).sort(), 'a channel turned one way and the other'); }
  near(under({ rotation: 90, start: [0, 0, 3500], end: [6000, 0, 3500] }).P.o[2], 3500 - I.width / 2, 0.001, 'an I on its side');
  { let id; const m = fresh((tx) => { tx.addProfile({ name: 'TUBE', kind: 'CHS', D: 200, t: 8 }); id = tx.addMember({ type: 'beam', profile: 'TUBE', material: 'A36', position: 'middle', rotation: 17, start: [0, 0, 3500], end: [6000, 0, 3500] }); }); near(Pl.beamUnder(m.state, Bd.build(m.state), { kind: 'member', id }).P.o[2], 3400, 0.001, 'a round tube'); }
  // a tapered beam, also turned over, whichever of its plates was clicked
  for (const up of [[0, 0, 1], [0, 0, -1]]) { let ids; const m = fresh((tx) => { ids = Bu.addBuiltup(tx, { P: [0, 0, 3500], x: [1, 0, 0], up, material: 'A36', d0: 300, d1: 600, L: 6000, bf: 200, tf: 12, tw: 8, weld: 6 }); }), b = Bd.build(m.state), r = ['web', 'top', 'bottom'].map((k) => Pl.trimTo(W, [Pl.beamUnder(m.state, b, { kind: 'member', id: ids[k] })])); ok(r.every((q) => q.ok && JSON.stringify(q.tops) === JSON.stringify(r[0].tops)), 'one answer for the three plates', r); near(r[0].tops?.[0], up[2] > 0 ? 3500 : 3500 - 324, 0.5, 'a tapered beam at the start'); near(r[0].tops?.[1], up[2] > 0 ? 3500 : 3500 - 624, 0.5, 'and at the end'); }
  // concrete
  { const b = clean({ kind: 'beam', a: [0, 0, 3000], b: [6000, 0, 4200], w: 300, h: 500 }), r = Pl.trimTo(W, [Pl.underOf(b)]); near(r.tops[0], 3000 - 500 * Math.hypot(1, 0.2), 0.002, 'the bottom of a sloping concrete beam'); const m = fresh((tx) => { tx.addRc(b); tx.addRc(wall()); }), [x, y] = m.state.rc.elements, why = (kind, id) => Pl.beamUnder(m.state, null, { kind, id }).why; same(Pl.beamUnder(m.state, null, { kind: 'rc', id: x.id }), Pl.underOf(b), 'found by its id'); same([why('rc', y.id), why('rc', 'x'), why('member', 'x'), why('conn', 'x')], ['trim-what', 'gone', 'gone', 'trim-what'], 'what is no beam'); }
  // what it covers
  same(to({ start: [1000, 0, 3500], end: [4000, 0, 3500] }).reach, [{ from: 1000, to: 4000, whole: false }], 'a beam over a part of the wall'); same(to({ start: [-500, 0, 3500], end: [7000, 0, 3500] }).reach, [{ from: 0, to: 6000, whole: true }], 'one that goes on past it');
  // two slopes
  const left = { start: [-300, 0, 2900], end: [3000, 0, 4000] }, right = { start: [3000, 0, 4000], end: [6300, 0, 2900] };
  { const r = to([left, right]), b = to([right, left]); ok(r.ok && r.tops.length === 4 && Math.abs(r.tops[2] - 3000) < 0.01 && r.reach.every((q) => q.whole), 'a gable', r); near(r.tops[3], 4000 - H * Math.hypot(1, 1 / 3), 0.01, 'its higher point where the two undersides meet'); same(b.tops, r.tops, 'in either order'); ok(says(() => clean({ ...W, ...r.patch })) === '', 'the model takes it'); }
  same([[4000, 3000, 4000], [3900, 3000, 4400]].flatMap(([a, m, b]) => { const p = { start: [0, 0, a], end: [3000, 0, m] }, q = { start: [3000, 0, m], end: [6000, 0, b] }; return [to([p, q]).why, to([q, p]).why]; }), ['trim-valley', 'trim-valley', 'trim-valley', 'trim-valley'], 'a valley is refused');
  { const r = to([left, { start: [2000, 0, 5500], end: [6000, 0, 5500] }]); same(r.tops, to(left).tops, 'one beam lower all along: its slope alone'); ok(r.reach[1].whole && !r.reach[0].whole, 'and only of that one it is said', r.reach); }
  // planes
  const at = (z) => ({ P: Wp.levelPlane({ z }) }), P = Wp.throughPoints([0, 0, 3000], [6000, 0, 4000], [0, 1000, 3000]), round = (r) => r.tops.map((v) => Math.round(v * 100) / 100);
  same([Pl.trimTo(W, [at(3500)]).tops, Pl.trimTo(W, [at(3500)], 20).tops, Pl.trimTo(clean({ ...W, z0: 500 }), [at(3500)]).tops, Pl.trimTo(W, [at(3500)]).reach], [[3500, 3500], [3480, 3480], [3000, 3000], []], 'a level');
  same([round(Pl.trimTo(W, [{ P }])), round(Pl.trimTo(W, [{ P: { ...P, n: P.n.map((v) => -v) } }]))], [[3000, 4000], [3000, 4000]], 'a sloping plane, whichever way it looks'); same(Pl.trimTo(W, [{ P: Wp.throughPoints([0, 0, 0], [6000, 0, 0], [0, 0, 3000]) }]).why, 'trim-plumb', 'an upright one');
  same(round(Pl.trimTo(W, [{ P: Wp.throughPoints([0, 0, 3000.3], [6000, 0, 3000], [0, 1000, 3000.3]) }])), [3000, 3000], 'nearly level: as high as the lower end');
  // refused
  same([{ start: [3000, -3000, 3500], end: [3000, 3000, 3500] }, { start: [0, 1000, 3500], end: [6000, 1000, 3500] }, { start: [7000, 0, 3500], end: [9000, 0, 3500] }, { start: [3000, 0, 0], end: [3000, 0, 3000], type: 'column' }].map((o) => to(o).why), ['trim-cross', 'trim-away', 'trim-away', 'trim-what'], 'across the wall, beside it, past it, a column');
  same([to({ start: [0, 0, 400], end: [6000, 0, 3000] }), to({ start: [0, 0, -400], end: [6000, 0, -400] })].map((r) => [r.why, r.vars.h < 300, r.vars.h >= 0]), [['trim-low', true, true], ['trim-low', true, true]], 'too low at one end; never said to be less than nothing'); same(to({ start: [0, 0, 1000], end: [6000, 0, 14000] }).why, 'steep', 'steeper than a top may be');
  same(to({ start: [0, 0, 2000], end: [6000, 0, 2000] }, 0, clean({ ...W, open: [{ at: 1000, sill: 0, w: 900, h: 2100 }] })), { why: 'top-open', vars: { n: 1 } }, 'not through a door'); same(Pl.trimTo(clean({ kind: 'slab', x: 0, y: 0, z: 0, L: 3000, B: 3000 }), [at(100)]).why, 'what', 'a wall only');
  same([3000, 3060].map((y) => Pl.trimTo(W, [rc([0, 0, 3500], [3000, y, 3500])]).why), [undefined, 'trim-cross'], 'at 45 degrees it still counts, past that no more');
  { const q = steel({ start: [0, 0, 3500], end: [6000, 0, 3500] }); q.built.byId.get(q.id).curve = { R: 1 }; same(Pl.beamUnder(q.m.state, q.built, { kind: 'member', id: q.id }).why, 'trim-bent', 'a rolled one'); }
  // through the model: one step, and one undo
  { const m = fresh((tx) => { tx.addRc(wall({ open: [{ at: 1000, sill: 0, w: 900, h: 2100 }] })); tx.addMember({ type: 'beam', profile: 'W12X26', material: 'A992', position: 'middle', rotation: 0, start: [0, 0, 3000], end: [6000, 0, 4200] }); }), was = m.toJSON(), e = m.state.rc.elements[0], r = Pl.trimTo(e, [Pl.beamUnder(m.state, Bd.build(m.state), { kind: 'member', id: m.state.members[0].id })]); m.change('Trim wall', (tx) => tx.updateRc(e.id, r.patch)); same([m.state.rc.elements[0].tops, m.state.rc.elements[0].open], [r.tops, e.open], 'the wall has that top, and its door'); m.undo(); ok(m.toJSON() === was, 'undone, as it was'); }
  // any beam over any wall, at an angle to it too: the top is under it across the whole thickness, and touches it (0.6: a top nearly level is made level)
  { let n = 0, bad = 0, q = 7; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 3000; i++) {
      const e = clean(wall({ a: [rnd() * 4000, rnd() * 4000], b: [6000 + rnd() * 4000, rnd() * 9000], z0: rnd() * 1000, t: 150 + rnd() * 400 })), F = El.panelFrame(e), on = (k) => [0, 1].map((j) => e.a[j] + (e.b[j] - e.a[j]) * k + (rnd() - 0.5) * 900), beam = (k, l) => rc([...on(k), 3000 + rnd() * 3000], [...on(l), 3000 + rnd() * 3000], { w: 300, h: 400 });
      const S = i % 2 ? [beam(0, 0.5), beam(0.5, 1)] : [beam(rnd() * 0.3, 0.7 + rnd() * 0.3)], gap = i % 3 ? 0 : 20, r = Pl.trimTo(e, S, gap); if (!r.ok) continue; n++;
      const w = clean({ ...e, ...r.patch }); let least = Infinity;
      for (const u of [...Array.from({ length: 25 }, (_, k) => F.U * k / 24), ...(r.tops.length === 4 ? [r.tops[2]] : [])]) for (const t of [0, F.t]) for (const { P: { o, n: N } } of S) { const x = F.O[0] + F.eu[0] * u + F.en[0] * t - o[0], y = F.O[1] + F.eu[1] * u + F.en[1] * t - o[1]; least = Math.min(least, -(x * N[0] + y * N[1] + (e.z0 + O.topAt(w, u) - o[2]) * N[2]) - gap); }
      if (least < -0.002 || least > 0.6) bad++;
    } ok(n > 500 && bad === 0, 'under the beam everywhere, and touching it', [n, bad]); }
}

// ---------------------------------------------------------------- a slab by points
{
  const O = await load('rc/outline.js'), L = [[0, 0], [6000, 0], [6000, 2000], [2500, 2000], [2500, 5000], [0, 5000]], to = (p, a = 0, o = [0, 0], z = 3000) => { const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180); return [o[0] + p[0] * c - p[1] * s, o[1] + p[0] * s + p[1] * c, z]; };
  const at = (pts, a, o) => pts.map((p) => to(p, a, o)), far = (a, b) => Math.max(...a.map((p) => Math.min(...b.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1]))))), why = (r) => [r.why, r.vars?.min ?? r.vars?.n];
  { const r = Pl.slabFromPoints(at(L), 0, 180); same(r.e, { kind: 'slab', x: 3000, y: 2500, L: 6000, B: 5000, z: 3000, t: 180, outline: [[-3000, -2500], [3000, -2500], [3000, -500], [-500, -500], [-500, 2500], [-3000, 2500]] }, 'an L, its x, y in the middle of its box'); same(clean(r.e).outline, r.e.outline, 'as the model keeps it'); same(Pl.slabFromPoints(at(L).reverse(), 0, 180).e.outline.length, 6, 'the other way round too'); }
  same(Pl.slabFromPoints(at([[0, 0], [6000, 0], [6000, 4000], [0, 4000]]), 0, 180).e, Pl.slabFromCorners([0, 0, 3000], [6000, 4000, 3000], 0, 180).e, 'four square corners are the plain slab of the other way of drawing'); same(clean(Pl.slabFromPoints(at([[0, 0], [3000, 0], [6000, 0], [6000, 4000], [0, 4000]]), 0, 180).e).outline, undefined, 'also with a corner on the way along a side');
  { const p = at(L, 30, [1000, 500]), r = Pl.slabFromPoints(p, 30, 200), e = clean(r.e); ok(e.rot === 30 && e.L === 6000 && e.B === 5000 && far(p, Pl.cornersOf(e)) < 0.002, 'turned with its grid, where it was clicked', e); const q = clean(Pl.slabFromPoints(p, 0, 200).e); ok(!q.rot && q.L > 6000 && far(p, Pl.cornersOf(q)) < 0.002, 'and not turned, in the same place'); const s = Pl.slabFromPoints(at([[0, 0], [6000, 0], [6000, 4000], [0, 4000]], 30, [1000, 500]), 30).e; ok(!s.outline && Math.abs(s.L - 6000) < 0.002, 'square to a turned grid it is a plain slab', s); }
  same([[], L.slice(0, 2), [[0, 0], [1000, 0], [2000, 0]], [[0, 0], [4000, 4000], [4000, 0], [0, 4000]], [[0, 0], [4000, 0], [4000, 4000], [30, 4000], [0, 3980]], [[0, 0], [4000, 0], [4000, 200]], [[0, 0], [100001, 0], [100001, 4000]]].map((p) => why(Pl.slabFromPoints(at(p)))), [['few', undefined], ['few', undefined], ['few', undefined], ['crosses', undefined], ['edge', 50], ['small', 300], ['wide', undefined]], 'why it is none'); same(Pl.slabFromPoints(at([[0, 0], [100000, 0], [100000, 4000]])).ok, true, 'the longest there is');
  // corner by corner
  same([O.nextCorner([], [0, 0]), O.nextCorner(L.slice(0, 1), [0, 50])], [null, null], 'the first, and one 50 away'); same([[L.slice(0, 1), [0, 49]], [L.slice(0, 2), [6000, 0]], [L.slice(0, 2), [3000, 0]], [L.slice(0, 2), [-500, 0]], [L.slice(0, 3), [3000, -1000]], [L.slice(0, 3), [3000, 0]], [Array.from({ length: 100 }, (_, i) => [i * 100, (i % 2) * 1000]), [20000, 0]]].map(([p, q]) => why(O.nextCorner(p, q))), [['edge', 50], ['edge', 50], ['crosses', undefined], ['crosses', undefined], ['crosses', undefined], ['crosses', undefined], ['many', 100]], 'refused at the click: too near, back along the side, across one, onto one, too many'); same(O.nextCorner(L.slice(0, 2), [9000, 0]), null, 'straight on is no fault');
  { let n = 0, bad = 0, q = 23; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 3000; i++) { const pts = [], turn = i % 3 ? 0 : rnd() * 90 - 45; for (let k = 0; k < 20 && pts.length < 3 + i % 6; k++) { const p = [rnd() * 9000 + 12345.678, rnd() * 9000 - 777.7, 3000]; if (!O.nextCorner(pts, p)) pts.push(p); } const r = Pl.slabFromPoints(pts, turn); if (!r.ok) { if (!['crosses', 'edge', 'small', 'few'].includes(r.why)) bad++; continue; } n++; const e = says(() => clean(r.e)) ? null : clean(r.e); if (!e || JSON.stringify(clean(e)) !== JSON.stringify(e) || (e.outline && far(Pl.cornersOf(e), pts) > 0.003)) bad++; else if (JSON.stringify(Pl.outlinePatch(e, Pl.cornersOf(e)).patch.outline) !== JSON.stringify(e.outline)) bad++; } ok(n > 500 && bad === 0, 'every slab drawn is one the model takes, with its corners where they were clicked; its corners given back change nothing', [n, bad]); }
  // its corners afterwards
  { const m = fresh((tx) => tx.addRc({ ...Pl.slabFromPoints(at(L, 30, [1000, 500]), 30).e, open: [{ x: -2000, y: 1000, w: 600, h: 600 }] })), id = m.state.rc.elements[0].id, now = () => m.state.rc.elements[0], was = m.toJSON(), e = now(), put = (f) => { const r = Pl.outlinePatch(now(), f(Pl.cornersOf(now()))); return r.ok ? says(() => m.change('x', (tx) => tx.updateRc(id, r.patch))) : r.why; };
    same(put((c) => c.map((p, i) => (i === 1 ? to([7000, 0], 30, [1000, 500]) : p))), '', 'one corner moved'); same([now().x, now().y, now().open, now().L, now().outline.filter((p, i) => JSON.stringify(p) !== JSON.stringify(e.outline[i])).length], [e.x, e.y, e.open, 7000, 1], 'the others, its x, y and its opening stay; its length follows'); m.undo(); ok(m.toJSON() === was, 'undone, as it was');
    same(put((c) => [...c.slice(0, 1), to([3000, -800], 30, [1000, 500]), ...c.slice(1)]), '', 'one more'); same(now().outline.length, 7, 'seven'); m.undo(); same(put((c) => c.filter((_, i) => i !== 2)), '', 'one less'); same(now().outline.length, 5, 'five'); m.undo();
    ok(/opening/.test(put((c) => c.map((p, i) => (i > 3 ? to([i === 4 ? 2500 : 0, 3300], 30, [1000, 500]) : p)))), 'not through its opening'); same([put((c) => c.slice(0, 2)), put((c) => [c[0], c[4], c[1], c[5]]), put((c) => c.map((p, i) => (i ? p : [2e5, 0])))], ['few', 'crosses', 'wide'], 'nor what is no outline'); ok(m.toJSON() === was, 'and then nothing changes');
    same(says(() => clean({ ...e, open: [], outline: [[0, 0], [4000, 0], [4000, 4000], [30, 4000], [0, 3980]] })), 'Each side of the slab must be at least 50 mm long.', 'the model says a side too short in words'); }
  { const e = { id: 'r1', ...clean(Pl.slabFromPoints(at(L)).e) }, r = Pl.outlinePatch(e, [[0, 0], [6000, 0], [6000, 5000], [0, 5000]]), x = clean({ ...e, ...r.patch }); same([x.outline, x.L, x.B, Pl.cornersOf(x)], [undefined, 6000, 5000, [[0, 0], [6000, 0], [6000, 5000], [0, 5000]]], 'made square round its middle it is a plain slab'); const y = clean({ ...e, ...Pl.outlinePatch(e, [[0, 0], [7000, 0], [7000, 5000], [0, 5000]]).patch }); same([y.outline.length, y.x], [4, 3000], 'off its middle it keeps its corners'); same(Pl.outlinePatch(clean(wall()), []).why, 'what', 'of a slab only'); }
  // a corner more changes the slab also where the one beside it goes, as it then lies in line
  { const e = { id: 'r1', ...clean(Pl.slabFromPoints(at([[0, 0], [4000, 0], [6000, 1000], [6000, 4000], [0, 4000]])).e) }, c = Pl.cornersOf(e), more = (p) => [...c.slice(0, 2), p, ...c.slice(2)], of = (p) => [Pl.changesCorners(e, more(p)), Pl.outlinePatch(e, more(p)).patch?.outline.length];
    same([[5000, 500], [4400, 200], [6000, 0], [6000, 500], [5000, 0], [6500, 300]].map(of), [[false, 5], [false, 5], [true, 4], [true, 5], [true, 5], [true, 6]], 'halfway along its side it changes nothing; off it, it does'); same([Pl.changesCorners(e, [...c.slice(2), ...c.slice(0, 2)]), Pl.changesCorners(e, c.map((p, i) => (i ? p : [100, 0]))), Pl.changesCorners(e, more([-9000, 2000]))], [false, true, true], 'which one is the first does not matter; one that cannot be is not passed over'); }
  // what is refused says what is wrong with it
  { const m = fresh((tx) => { tx.addRc(wall({ open: [{ at: 1000, sill: 0, w: 900, h: 2100 }] })); tx.addRc(wall({ a: [0, 5000], b: [6000, 5000], z0: 1000, z1: 4000 })); tx.addRc(wall({ a: [0, 9000], b: [6000, 9000], bars: 'imported' })); tx.addRc(wall({ a: [0, 12000], b: [6000, 12000], top: 'splice' })); }), l = () => m.state.rc.elements, up = (i, patch) => says(() => m.change('x', (tx) => tx.updateRc(l()[i].id, patch)));
    same([up(0, { tops: [2000, 2000] }), up(0, { tops: [2000, 2500] })], ['The top would cut opening 1 or its cover.', 'The slope would cut opening 1 or its cover.'], 'a level top is no slope');
    same([up(1, { tops: [1e9, 3000] }), up(1, { tops: [1e6, 1e6] })], Array(2).fill('The top of this wall can be at most 999000 mm above its base.'), 'a height that is too much'); same(Pl.topsPatch(l()[1], [3000, 1e9]), { why: 'top-high', vars: { max: 999000 } }, 'by its grip too'); same(up(1, { tops: ['x', 3000] }), 'The heights of the wall\'s top could not be read.', 'what is no number is still that');
    same(Pl.outlinePatch(clean(Pl.slabFromPoints(at(L)).e), [[0, 0], [1e9, 0], [6000, 5000]]), { why: 'wide', vars: { max: 100000 } }, 'and a slab of a thousand kilometers'); for (const k of ['en', 'es-MX', 'es-ES']) ok(['wide', 'top-high', 'top-open'].every((w) => words(k)['rc.draw.err.' + w]), 'they have words: ' + k);
    // bars of a file stay as they are, so its wall keeps its height; one that cannot slope goes up and down whole
    const f = l()[2], no = 'The bars of this wall came from a file and would not follow.', S = { P: { o: [0, 0, 2000], n: [0, 0, 1] } }; same([Pl.trimTo(f, [S]).why, Pl.topsPatch(f, [2000, 2000]).why, Pl.topsPatch(f, [3000, 3000]).ok, up(2, { tops: [2000, 2000] }), up(2, { tops: [3000, 3000] }), up(2, { cover: 40 })], ['slope-imported', 'slope-imported', true, no, '', ''], 'a wall whose bars came from a file'); same(l()[2].z1, 3000, 'is as high as it was');
    const s = l()[3]; same([Pl.levelOnly(s), Pl.levelOnly(l()[0]), Pl.levelOnly({ ...l()[0], mesh: { near: {} } }), Pl.levelOnly({ ...s, tops: [3000, 4000] })], [true, false, true, false], 'which walls have one height only'); same([Pl.dragTop(s, 't0', [0, 12000, 3500]).tops, Pl.dragTop(s, 't1', [0, 12000, 2500]).tops, Pl.dragTop(l()[1], 't0', [0, 5000, 4500]).tops], [[3500, 3500], [2500, 2500], [3500, 3000]], 'one corner of its top takes the other with it'); same(up(3, { tops: [3500, 3500] }), '', 'and the model takes it'); }
}

console.log(`rc-place: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
