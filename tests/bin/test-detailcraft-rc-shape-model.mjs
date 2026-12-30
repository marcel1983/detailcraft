#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-rc-shape-model.mjs — concrete walls with a sloped top and slabs by points as the rest of the model sees them: their volume, their body for the clash check, the solid in the
 * IFC file, what the pointer catches, what a window selects, and where a bar placed by hand is put on them. Level walls and rectangles beside them, as they were (test-detailcraft-rc-shape.mjs
 * compares those with what was recorded). Invented examples only.
 *   node bin/test-detailcraft-rc-shape-model.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js');
I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
let pass = 0, fail = 0;
const ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + (typeof x === 'string' ? x : JSON.stringify(x)))); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`), same = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, JSON.stringify(a) + ' vs ' + JSON.stringify(b));
const Md = await load('model.js'), Rd = await load('rc-detail.js'), El = await load('rc/elements.js'), O = await load('rc/outline.js'), Rb = await load('rebar.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), Cv = await load('concrete-volume.js'), Vo = await load('rc/volume.js');
const ELL = [[0, 0], [6000, 0], [6000, 2000], [2500, 2000], [2500, 5000], [0, 5000]].map(([x, y]) => [x - 3000, y - 2500]), YOU = [[0, 0], [6000, 0], [6000, 4000], [4000, 4000], [4000, 1500], [2000, 1500], [2000, 4000], [0, 4000]].map(([x, y]) => [x - 3000, y - 2000]);
const WALL = (more = {}) => ({ kind: 'wall', a: [0, 0], b: [6000, 0], z0: 0, z1: 3000, t: 200, ...more }), SLAB = (more = {}) => ({ kind: 'slab', x: 0, y: 0, z: 3200, L: 6000, B: 5000, t: 200, ...more });
const modelOf = (...els) => { const m = new Md.Model({ ...Md.emptyState('x'), uid: '0123456789abcdef' }); m.change('made', (tx) => { for (const e of els) tx.addRc(e); }); return m; }, el = (m, i = 0) => m.state.rc.elements[i];
const made = (m) => { const b = build(m.state); b.rc = Rd.rcBuild(m.state); return { b, marks: Object.assign(markParts(b), { footingMark: new Map() }) }; };
/** A place in the panel's own coordinates, in the world. */
const world = (e, u, v, n) => { const F = El.panelFrame(e); return [0, 1, 2].map((k) => F.O[k] + F.eu[k] * u + F.ev[k] * v + F.en[k] * n); }, own = (e, p) => { const F = El.panelFrame(e), d = p.map((v, k) => v - F.O[k]), on = (a) => d[0] * a[0] + d[1] * a[1] + d[2] * a[2]; return [on(F.eu), on(F.ev), on(F.en)]; };
const has = (list, p, tol = 0.02) => list.some((q) => Math.hypot(...q.map((v, k) => v - p[k])) < tol);
// each with its area by hand, less its openings, m²
const CASES = {
  'a wall that rises': [WALL({ tops: [3000, 4000], open: [{ at: 1000, sill: 900, w: 1200, h: 1200 }] }), 21 - 1.44],
  'one that falls and slants in plan, with a door': [WALL({ a: [1000, 500], b: [1000 - 3600, 500 + 4800], z0: -250, tops: [4000, 2500], open: [{ at: 2000, sill: 0, w: 900, h: 2100 }] }), 19.5 - 1.89],
  'a gable with a window under its peak': [WALL({ a: [0, 9000], b: [6000, 9000], tops: [3000, 3500, 2000, 4500], open: [{ at: 1500, sill: 1000, w: 1000, h: 2500 }] }), 2 * 3.75 + 4 * 4 - 2.5],
  'an L with an opening in each leg': [SLAB({ outline: ELL, open: [{ x: -1750, y: 1000, w: 800, h: 600 }, { x: 1500, y: -1500, w: 500, h: 500 }] }), 19.5 - 0.48 - 0.25],
  'a turned U whose box is not round its x, y': [SLAB({ x: 20000, rot: 30, outline: YOU.map(([x, y]) => [x + 700, y - 300]), open: [{ x: 700, y: -1500, w: 700, h: 500 }] }), 19 - 0.35],
  'a level wall': [WALL({ a: [0, 15000], b: [6000, 15000], open: [{ at: 1000, sill: 900, w: 1200, h: 1200 }] }), 18 - 1.44],
  'a rectangle': [SLAB({ x: 20000, y: 9000, rot: 30, open: [{ x: 0, y: 0, w: 1000, h: 1000 }] }), 30 - 1],
}, NAMES = Object.keys(CASES), all = modelOf(...Object.values(CASES).map((c) => c[0])), M = made(all), shaped = (i) => i < 5;

{ // ---- the volume
  NAMES.forEach((n, i) => near(Vo.volumeOf(Cv.elementPieces(el(all, i))) / 1e9, CASES[n][1] * 0.2, 1e-6, n + ': its volume by hand'));
  const v = Cv.concreteVolumes(all.state, M.b, M.marks), sum = NAMES.reduce((s, n) => s + Math.round(CASES[n][1] * 200) / 1000, 0); near(v.total, sum, 0.0021, 'and the project’s, to the liter of each');
  // what stands in the empty corner of an L takes nothing from it; what stands in its leg does
  const post = (x, y) => ({ kind: 'column', x, y, z0: 0, z1: 3200, w: 400, d: 400 }), off = (x, y) => { const m = modelOf(SLAB({ outline: ELL }), post(x, y)), q = made(m), r = Cv.concreteVolumes(m.state, q.b, q.marks).rows.find((w) => w.kind === 'slab'); return Math.round((r.gross - r.net) * 1000) / 1000; };
  same([off(1500, 1500), off(-1750, 1500), off(1500, -1500)], [0, 0.032, 0.032], 'a column through its concrete is counted once, one in its empty corner takes nothing');
  const under = modelOf(WALL({ tops: [2000, 4000] }), { kind: 'beam', a: [0, 0, 3000], b: [6000, 0, 3000], w: 200, h: 500 }), q = made(under), W = Cv.concreteVolumes(under.state, q.b, q.marks).rows; near(W.reduce((s, r) => s + r.net, 0), (6 * 3 + 6 * 0.5 - (3 * 0.5 + 1.5 * 0.5 / 2)) * 0.2, 0.0011, 'a beam that goes into the high part of a wall: the place they share once');
}

{ // ---- the body the clash check looks at
  const { ourPieces } = await load('clash-mesh.js'), { tidyBody } = await load('rmod-flat.js'), { solid, between, insideOf } = await load('clash-dist.js'), list = ourPieces(all.state, M.b, { marks: M.marks }).list, body = (i) => list.find((p) => p.key === 'rc' + el(all, i).id);
  NAMES.forEach((n, i) => {
    const e = el(all, i), p = body(i), T = tidyBody(p.mesh().pos, p.mesh().idx), F = El.panelFrame(e), R = F.ring || [[0, 0], [F.U, 0], [F.U, F.V], [0, F.V]], pts = []; for (let k = 0; k < p.mesh().pos.length; k += 3) pts.push([0, 1, 2].map((j) => p.mesh().pos[k + j]));
    near(T.vol / 1e9, CASES[n][1] * 0.2, 1e-5, n + ': the body holds what it should'); ok(T.closed, n + ': and is closed'); ok(R.every((c) => [0, F.t].every((z) => has(pts, world(e, ...c, z), 1e-6))), n + ': its corners');
    ok(shaped(i) === !has(pts, world(e, F.U, F.V, 0), 1e-6) || /rises|turned U/.test(n), n + ': nothing at the corner of the box'); near(p.size[2], Math.max(...R.map((c) => world(e, ...c, F.t)[2])) - world(e, 0, 0, 0)[2], 1e-6, n + ': its height');
  });
  const S = body(0).solid(), at = (i, u, v) => insideOf(body(i).solid(), world(el(all, i), u, v, 90.3)); same([at(0, 300, 2990), at(0, 300, 3100), at(0, 5700, 3900), at(0, 5700, 3990), at(0, 1500, 1500)], [true, false, true, false, false], 'inside a sloped wall, over it, and in its opening'); same([at(3, 1007, 4511), at(3, 5511, 1007), at(3, 4011, 4013), at(4, 3011, 3013), at(4, 511, 3013)], [true, true, false, false, true], 'and in the legs of a slab, not between them');
  const ball = (p) => { const k = 100, c = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]].flatMap((q) => q.map((v, j) => p[j] + v * k)); return solid(c, [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7]); }; ok(between(S, ball(world(el(all, 0), 500, 3400, 100)), { near: 50 }) === null, 'a thing over the low end, in the box of the wall, does not touch it'); ok(between(S, ball(world(el(all, 0), 500, 3050, 100)), { near: 50 })?.d < 0, 'one that goes into the slope does');
}

{ // ---- the solid in the IFC file, read again as another program would
  const { writeIfc } = await load('ifc.js'), { readIfc } = await load('rmod-ifc.js'), { tidyBody } = await load('rmod-flat.js'), Bo = await load('rmod-bool.js'); if (Bo.ready) await Bo.ready();
  const write = (m) => { const q = made(m); return writeIfc(m.state, q.b, q.marks, Rd.mergeSchedule(Rb.bendingSchedule([]), q.b.rc), { now: new Date('2026-01-01T00:00:00Z') }); };
  NAMES.forEach((n, i) => {
    const m = modelOf(CASES[n][0]), e = el(m), text = write(m), F = El.panelFrame(e), R = F.ring || [[0, 0], [F.U, 0], [F.U, F.V], [0, F.V]]; same((text.match(/IFCARBITRARYCLOSEDPROFILEDEF/g) || []).length, shaped(i) ? 1 : 0, n + ': an outline of its own only where there is one');
    const f = readIfc(new TextEncoder().encode(text)), k = [...Array(f.n).keys()].find((j) => /IfcWall|IfcSlab/i.test(JSON.stringify([f.groups.type?.[f.of.type[j]], f.names[j]])) || f.vol[j] === Math.max(...f.vol)), pts = []; for (let v = f.vs[k]; v < f.vs[k + 1]; v++) pts.push([0, 1, 2].map((j) => f.pos[3 * v + j] + f.origin[j]));
    near(f.vol[k] / 1e9, CASES[n][1] * 0.2, 1e-4, n + ': its volume, openings cut'); ok(R.every((c) => [0, F.t].every((z) => has(pts, world(e, ...c, z), 0.1))), n + ': its corners, where they are');
  });
}

{ // ---- what the pointer catches
  const Sn = await load('snaps.js'), src = (i) => Sn.sourcesOf({ ...all.state, rc: { ...all.state.rc, elements: [el(all, i)] } }, { parts: [] }, { concrete: true }), flat = ([x, y, z]) => ({ x: x * 0.05, y: 500 - y * 0.02 - z * 0.025, behind: false }), front = ([x, , z]) => ({ x: x * 0.05, y: 500 - z * 0.05, behind: false }), plan = ([x, y]) => ({ x: x * 0.05, y: 500 - y * 0.05, behind: false });
  const get = (S, p, project, on = {}) => { const q = project(p); return Sn.catchPoint(S, { x: q.x, y: q.y, project, pxPerMm: () => 0.05, radius: 6, on }); }, only = (k) => Object.fromEntries(Sn.SNAP_KINDS.map((s) => [s, s === k]));
  const S = src(0), G = src(2); same(S.lines.map((l) => [l.a, l.b]), [[[0, 0, 0], [6000, 0, 0]], [[0, 0, 3000], [6000, 0, 4000]]], 'the lines of a wall: its foot, and its top along the slope'); same(G.lines.slice(1).map((l) => [l.a, l.b]), [[[0, 9000, 3000], [2000, 9000, 4500]], [[2000, 9000, 4500], [6000, 9000, 3500]]], 'two where it has a peak');
  same(src(5).lines.map((l) => [l.a, l.b]), [[[0, 15000, 0], [6000, 15000, 0]], [[0, 15000, 3000], [6000, 15000, 3000]]], 'a level one as it was'); const s = el(all, 1), T = src(1); ok(T.lines.every((l) => [l.a, l.b].every((p) => Math.abs(own(s, p)[2] - 100) < 1e-6)) && Math.abs(T.lines[1].b[2] - 2250) < 1e-9, 'one that slants, from its own foot', T.lines);
  same([get(S, [6000, 0, 4000], front, only('end'))?.p, get(G, [2000, 9000, 4500], front, only('end'))?.p, get(S, [0, 0, 4000], front)], [[6000, 0, 4000], [2000, 9000, 4500], null], 'its high end and the peak are caught, the corner of the box is not'); const c = get(S, [1500, 0, 3250], front, only('line')); ok(c && Math.abs(c.p[2] - (3000 + c.p[0] / 6)) < 0.002, 'a place along the slope is on it', c);
  same([get(S, [0, -100, 3000], front, only('corner'))?.p[2], get(S, [3000, 0, 4000], front, only('edge'))], [3000, null], 'the corners and edges of a wall follow it'); const d = get(S, [4500, 0, 3750], front, only('edge')); ok(d && Math.abs(d.p[2] - (3000 + d.p[0] / 6)) < 0.002, 'its upper edge', d);
  const l = el(all, 3), L = src(3), corners = O.ringOf(l).map((q) => world(l, ...q, 200)); ok(corners.every((p) => { const q = get(L, p, flat, only('corner')); return q && has([q.p], p); }), 'every corner of a slab by points, at its top'); same([get(L, [3000, 2500, 3200], plan), get(L, [3000, 0, 3200], plan)?.kind], [null, undefined], 'nothing at the empty corner of its box, or on the box’s side there'); same(L.solids[0].e.length, 6, 'its six sides, of the top face only');
  const inner = get(L, [-500, -500, 3200], plan, only('corner')); same(inner?.p, [-500, -500, 3200], 'also the inner corner'); const e = get(L, [-500, 1000, 3200], plan, only('edge')); near(e?.p[0], -500, 0.001, 'and the side in the gap'); same(src(6).solids[0].e, null, 'made only when asked for');
}

{ // ---- what a window selects
  const Ws = await load('winsel.js'), items = Ws.selectionItems(all.state, M.b), of = (i) => items.find((q) => q.ref.id === el(all, i).id), front = ([x, , z]) => ({ x: x * 0.05, y: 500 - z * 0.05, behind: false }), plan = ([x, y]) => ({ x: x * 0.05, y: 500 - y * 0.05, behind: false }), pick = (i, a, b, mode, project) => Ws.windowSelect([of(i)], project, Ws.rectPath(project(a), project(b)), mode).length;
  same(NAMES.map((_, i) => of(i).segs.length), [12, 12, 15, 18, 24, 12, 12], 'three edges for each corner'); NAMES.forEach((n, i) => { const e = el(all, i), F = El.panelFrame(e), R = F.ring || [[0, 0], [F.U, 0], [F.U, F.V], [0, F.V]], pts = of(i).segs.flat(); ok(R.every((c) => [0, F.t].every((z) => has(pts, world(e, ...c, z), 1e-6))) && pts.every((p) => R.some((c) => { const q = own(e, p); return Math.hypot(q[0] - c[0], q[1] - c[1]) < 1e-6; })), n + ': from corner to corner'); });
  same([pick(3, [-3100, -2600, 0], [3100, 2600, 0], 'window', plan), pick(3, [-3100, -2600, 0], [2900, 2600, 0], 'window', plan), pick(3, [-400, 0, 0], [3500, 2600, 0], 'fence', plan), pick(3, [-600, 0, 0], [3500, 2600, 0], 'fence', plan)], [1, 0, 0, 1], 'a slab by points: a window round it takes it, a fence only where its sides are'); same([pick(0, [-100, 0, -100], [6100, 0, 4100], 'window', front), pick(0, [-100, 0, 3600], [2000, 0, 5000], 'fence', front), pick(0, [-100, 0, 3100], [2000, 0, 5000], 'fence', front)], [1, 0, 1], 'a wall by its slope');
}

{ // ---- a bar placed by hand on them: the corners and edges it goes to, and a place on the slope stays on it
  const { mountBarUi } = await load('bar-ui.js'), { sub, dot } = await load('geom.js'), look = (i, hit, project, at) => {
    const ST = { tool: 'bar', multi: [], settings: {}, model: { state: all.state }, rcb: { ...M.b.rc, items: [M.b.rc.items[i]].map((it) => ({ ...it, res: { ...it.res, groups: [] } })), hand: [], loose: [] }, view: { canvas: { getBoundingClientRect: () => ({ width: 1000, height: 1000 }) }, screenFn: () => project, activeNodes: () => [], pickRef: () => hit || {}, drawOverlay() {} } };
    const ui = mountBarUi({ ST, opts: { shape: { step: 10, plane: 'z:0' } }, print() {}, edit() {}, plateUi: { planes: () => [], plane: () => null } }); ui.toolStarted('bar'); const s = project(at); return ST.view.pointPick(s.x, s.y);
  }, skew = ([x, y, z]) => ({ x: x * 0.05 + y * 0.013, y: 500 - y * 0.021 - z * 0.05, behind: false }), close = (p) => { const q = skew(p); return { x: q.x * 20, y: q.y * 20, behind: false }; };   // so near that no edge is under the pointer
  NAMES.forEach((n, i) => { const e = el(all, i), F = El.panelFrame(e), R = F.ring || [[0, 0], [F.U, 0], [F.U, F.V], [0, F.V]]; ok(R.every((c) => [0, F.t].every((z) => { const p = world(e, ...c, z), q = look(i, null, skew, p); return q?.snap && has([q.p], p); })), n + ': every corner is caught'); });
  same([look(3, null, skew, world(el(all, 3), 6000, 5000, 200)), look(0, null, skew, world(el(all, 0), 0, 4000, 0))], [null, null], 'not those of the box'); const on = look(0, null, skew, world(el(all, 0), 3010, 3000 + 3010 / 6, 200)); ok(on?.snap && Math.abs(own(el(all, 0), on.p)[1] - (3000 + own(el(all, 0), on.p)[0] / 6)) < 0.002, 'its sloped edge is', on);
  for (const [n, i, u, side] of [['a slope', 0, 1234.567, 0], ['one that slants', 1, 3333.3, 0], ['the steep side of a gable', 2, 777.7, 0], ['the other side', 2, 4567.8, 1]]) {
    const e = el(all, i), F = El.panelFrame(e), R = F.ring, a = R[R.length - 1 - side], b = R[R.length - 2 - side], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nn = [0, 1, 2].map((k) => (-(b[1] - a[1]) * F.eu[k] + (b[0] - a[0]) * F.ev[k]) / l), p = world(e, u, O.topAt(e, u), 61.3), q = look(i, { ref: { kind: 'rc', id: e.id }, point: p, normal: nn }, close, p);
    near(dot(sub(q.p, p), nn), 0, 0.0011, n + ': a bar’s place is on the slope'); ok(q.face && q.p.slice(0, 2).every((v) => Math.abs(v / 10 - Math.round(v / 10)) < 1e-9) && Math.hypot(...sub(q.p, p)) < 15, n + ': and in whole steps along it', [p, q.p]);
  }
  const e = el(all, 5), p = world(e, 1234.567, 1111.1, 0), q = look(5, { ref: { kind: 'rc', id: e.id }, point: p, normal: [0, 1, 0] }, close, p); same(q.p, [1230, p[1], 1110], 'on a level wall as ever');
}

console.log(`rc-shape-model: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);