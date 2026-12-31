#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-workplane.mjs — work planes (dev/work-plane.js), what the pointer catches (dev/snaps.js) and typed points (dev/point-input.js).
 *   node bin/test-detailcraft-workplane.mjs [--verbose]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const VERBOSE = process.argv.includes('--verbose');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const W = await load('work-plane.js'), Sn = await load('snaps.js'), I = await load('point-input.js'), Md = await load('model.js');
const { build } = await load('build.js');
const { sampleModel } = await load('sample.js');

let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (extra ? ' — ' + extra : '')); } };
const throws = (fn, re) => { try { fn(); return false; } catch (e) { return re ? re.test(e.message) : true; } };
const near = (a, b, tol = 0.01) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= tol);
const section = (s) => console.log('\n' + s);
const right = (Q) => Q && near(Q.v, [Q.n[1] * Q.u[2] - Q.n[2] * Q.u[1], Q.n[2] * Q.u[0] - Q.n[0] * Q.u[2], Q.n[0] * Q.u[1] - Q.n[1] * Q.u[0]], 1e-6);

section('planes');
{
  const { state: s } = sampleModel(), A = W.planeAt(s, 'y:A'), one = W.planeAt(s, 'x:1'), z = W.planeAt(s, 'z:1');
  ok(right(A) && near(A.u, [1, 0, 0]) && near(A.v, [0, 0, 1]) && near(A.n, [0, -1, 0]), 'a lettered line is seen as its elevation is, from the south');
  ok(right(one) && near(one.u, [0, 1, 0]) && near(one.n, [1, 0, 0]), 'a numbered one from the east');
  ok(right(z) && z.o[2] === s.levels[1].z && W.planeAt(s, 'z:9') === null && W.planeAt(s, 'x:zz') === null && W.planeAt(s, 'p1') === null, 'a level; and none for what is not there');
  ok(near(W.fromPlane(one, 100, 200, 5), [one.o[0] + 5, 100, 200]) && near(W.toPlane(one, W.fromPlane(one, 100, 200, 5)), [100, 200, 5]) && near(W.onPlane(one, [77, 8, 9]), [one.o[0], 8, 9]), 'to the plane and back');
  const roof = W.throughPoints([0, 0, 3000], [6000, 0, 3000], [0, 4000, 5000]);
  ok(right(roof) && near(roof.u, [1, 0, 0]) && roof.n[2] > 0 && roof.v[2] > 0 && !W.upright(roof) && !W.level(roof), 'a roof slope is seen from above, up the slope is up');
  const wall = W.throughPoints([0, 0, 0], [3000, 3000, 0], [0, 0, 4000]);
  ok(right(wall) && W.upright(wall) && near(wall.v, [0, 0, 1], 1e-6) && wall.u[0] > 0, 'an upright plane has up as up, and the second point to the right');
  ok(W.throughPoints([0, 0, 0], [1, 1, 1], [2, 2, 2]) === null && W.throughPoints([0, 0, 0], [0, 0, 0], [1, 0, 0]) === null, 'three points in one line make none');
  ok(W.about(roof).slope === 26.57, 'its slope', String(W.about(roof).slope));
}
section('faces of the steel');
{
  const { state: s } = sampleModel(), b = build(s), col = b.parts.find((p) => p.member && s.members.find((m) => m.id === p.member)?.type === 'column'), f = col.frame, d = col.profile.depth / 2;
  const at = (x, u, v) => [0, 1, 2].map((i) => f.o[i] + f.x[i] * x + f.u[i] * u + f.v[i] * (v + (col.voff || 0)));
  const F = W.facePlane(col, at(1000, 0, d));
  ok(right(F) && Math.abs(Math.abs(F.n[0] * f.v[0] + F.n[1] * f.v[1] + F.n[2] * f.v[2]) - 1) < 1e-6 && Math.abs(W.toPlane(F, at(500, 10, d))[2]) < 0.01 && near(F.v, [0, 0, 1], 1e-6), 'the flange of a column: upright, with up as up');
  ok(F.o[2] === Math.min(f.o[2], f.o[2] + f.x[2] * col.length) || Math.abs(F.o[2] - f.o[2]) < 0.01, 'measured from the foot of the column', String(F.o));
  const web = W.facePlane(col, at(1000, col.profile.tw / 2, 0));
  ok(right(web) && Math.abs(web.n[0] * f.u[0] + web.n[1] * f.u[1]) > 0.999, 'its web is another face');
  ok(W.facePlane(col, at(1000, 500, 900)).why === 'none' && W.facePlane({ ...col, bends: {} }, at(1000, 0, d)).why === 'bent', 'away from the steel, or on a bent plate: none');
  const beam = b.parts.find((p) => p.member && s.members.find((m) => m.id === p.member)?.type === 'beam'), g = beam.frame, top = W.facePlane(beam, [0, 1, 2].map((i) => g.o[i] + g.x[i] * 900 + g.v[i] * ((beam.voff || 0) + beam.profile.depth / 2)));
  ok(right(top) && near(top.n, [0, 0, 1], 1e-6) && Math.abs(Math.abs(top.u[0] * g.x[0] + top.u[1] * g.x[1]) - 1) < 1e-6, 'the top of a beam: level, along the beam');
}
section('kept with a name');
{
  const m = sampleModel(), before = m.toJSON(), roof = W.throughPoints([0, 0, 3000], [6000, 0, 3000], [0, 4000, 5000]);
  const id = m.change('p', (tx) => tx.putPlane({ name: ' Roof ', ...roof, sheet: true, depth: 500 })) , r = m.state.workPlanes[0];
  ok(/^p\d+$/.test(r.id) && r.name === 'Roof' && r.sheet === true && r.depth === 500 && !('v' in r), 'its name, depth and sheet');
  ok(JSON.parse(m.toJSON()).version === Md.VERSION_LARGE, 'the file says the version that knows it');
  const b = new Md.Model(); b.load(m.toJSON());
  ok(JSON.stringify(b.state.workPlanes) === JSON.stringify(m.state.workPlanes) && near(W.planeAt(b.state, r.id).v, roof.v, 1e-6), 'and keeps it');
  ok(throws(() => m.change('p', (tx) => tx.putPlane({ name: 'roof', ...roof })), /already a plane called roof/) && throws(() => m.change('p', (tx) => tx.putPlane({ name: 'x', o: [0, 0, 0], u: [0, 0, 1], n: [0, 0, 1] })), /do not make a plane/), 'a name twice, and axes that say nothing');
  const j = JSON.parse(m.toJSON()); j.workPlanes = [{ id: 'm1', name: 'A', o: [0, 0, 0], u: [1, 0, 0], n: [0, 0, 2] }, { name: 'B', o: [0, 0, 'x'], u: [1, 0, 0], n: [0, 0, 1] }, null, { name: 'C', o: [0, 0, 1e12], u: [1, 0, 0], n: [0, 0, 1] }];
  const w = b.load(JSON.stringify(j)).warnings;
  ok(b.state.workPlanes.length === 1 && b.state.workPlanes[0].n[2] === 1 && w.some((x) => /3 named work planes/.test(x)), 'a bad file: what is no plane is left out, with a warning', w.join('|'));
  ok(new Set([...b.state.members.map((x) => x.id), b.state.workPlanes[0].id]).size === b.state.members.length + 1, 'and its id is not a member\'s');
  m.undo(); ok(m.toJSON() === before, 'one undo step');
  void id;
}
section('typed points');
{
  const R = I.readPoint, roof = W.throughPoints([0, 0, 3000], [6000, 0, 3000], [0, 3000, 6000]), k = Math.SQRT1_2 * 1000;
  ok(near(R('1, 2.5, -3').p, [1, 2.5, -3]) && R('1000, 0', { plane: roof }).from === 'plane' && near(R('1000, 1000', { plane: roof }).p, [1000, k, 3000 + k], 0.01), 'in the building, and on the plane');
  ok(near(R('@100, 200', { base: [1000, 0, 50] }).p, [1100, 200, 50]) && near(R('@100, 200, 300', { base: [1000, 0, 50] }).p, [1100, 200, 350]) && near(R('@0, 1000', { base: [0, 0, 3000], plane: roof }).p, [0, k, 3000 + k], 0.01), 'from the point before, along the plane\'s axes when there is one');
  ok(near(R('@2000<90', { base: [1, 1, 1] }).p, [1, 2001, 1]) && near(R('@ 1000 < 45, 10', { base: [0, 0, 0] }).p, [707.107, 707.107, 10], 0.01) && near(R('@1000<90', { base: [0, 0, 0], plane: W.linePlane({ o: [0, 0], d: [1, 0] }) }).p, [0, 0, 1000]), 'a length and an angle');
  ok(R('1, 2').why === 'plane' && R('@1, 2').why === 'base' && R('100<45').why === 'polar' && R('').why === 'empty' && ['a, b, c', '1', '1,2,3,4', '@1<2<3', '1e99, 0, 0', '@1, 2, x'].every((t) => R(t, { base: [0, 0, 0] }).why === 'line'), 'what cannot be read');
  const l = I.readPoints('0,0,0; @1000,0\n@1000<90', {});
  ok(l.list.length === 3 && near(l.list[2], [1000, 1000, 0]) && I.readPoints(' ; ').why === 'empty' && I.readPoints('0,0,0; z').why === 'line', 'several, each from the one before');
}
section('what the pointer catches');
{
  const m = new Md.Model(); m.change('x', (tx) => { tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 0], end: [6000, 0, 0] }); tx.addMember({ type: 'beam', profile: 'W16x26', start: [2000, -3000, 0], end: [2000, 3000, 0] }); });
  const src = Sn.sourcesOf(m.state, build(m.state)), project = (p) => ({ x: p[0] / 10, y: -p[1] / 10, behind: false }), base = { project, pxPerMm: () => 0.1, radius: 18 };
  const at = (x, y, more = {}) => Sn.catchPoint(src, { ...base, x: x / 10, y: -y / 10, ...more });
  ok(at(30, 40).kind === 'end' && near(at(30, 40).p, [0, 0, 0]), 'an end');
  ok(at(3050, 30).kind === 'mid' && near(at(3050, 30).p, [3000, 0, 0]), 'a middle');
  ok(at(2040, 50, { on: { mid: false } }).kind === 'cross' && near(at(2040, 50, { on: { mid: false } }).p, [2000, 0, 0]), 'where two cross');
  const pp = at(4450, 40, { base: [4500, 2000, 0], on: { corner: false, edge: false } });
  ok(pp.kind === 'perp' && near(pp.p, [4500, 0, 0]), 'square from the point before', JSON.stringify(pp));
  const al = at(5200, 60, { along: 1500 }), al2 = at(1000, 60, { along: 1500 });
  ok(al.kind === 'along' && near(al.p, [4500, 0, 0]) && near(al2.p, [1500, 0, 0]), 'so far along, from the nearer end');
  const ln = at(5000, 50, { on: { edge: false, corner: false } });
  ok(ln.kind === 'line' && near(ln.p, [5000, 0, 0]), 'a place on a member');
  const c = at(0, -70, { on: { end: false, line: false, edge: false } });
  ok(c && c.kind === 'corner' && Math.abs(Math.abs(c.p[1]) - 70) < 1, 'a corner of its flange', JSON.stringify(c));
  ok(at(4000, 1000) === null && at(30, 40, { on: Object.fromEntries(Sn.SNAP_KINDS.map((k) => [k, false])) }) === null, 'nothing there, or all of them off');
  const up = { ...W.levelPlane({ z: 500 }) }, e = at(30, 40, { plane: up });
  ok(near(e.p, [0, 0, 500]) && e.off === 500, 'brought onto the work plane, and said from how far');
  // a camera from the side, in perspective: what is caught is under the pointer
  const eye = (p) => { const w = 20000 + p[1]; return { x: p[0] / w * 1000, y: -p[2] / w * 1000, behind: w <= 0 }; }, far = Sn.catchPoint(src, { x: eye([2000, 1000, 0]).x + 2, y: 1, project: eye, pxPerMm: () => 0.05, radius: 5, on: { end: true, mid: false, cross: false, corner: false, edge: false } });
  ok(far && far.kind === 'line' && Math.abs(eye(far.p).x - eye([2000, 1000, 0]).x) < 3, 'in perspective too', JSON.stringify(far));
  const wall = W.linePlane({ o: [0, 5000], d: [1, 0] });
  ok(Sn.catchPoint(src, { x: eye([0, 0, 0]).x, y: 0, project: eye, pxPerMm: () => 0.05, radius: 6, plane: wall, on: { line: false } })?.p[0] !== undefined === (Math.abs(eye([0, 5000, 0]).x - eye([0, 0, 0]).x) <= 6), 'an end is caught where it falls on the plane');
  ok(at(30, 40, { nodes: [{ p: [0, 0, 0], gx: '1', gy: 'A', level: 'L' }] }).kind === 'grid', 'a crossing of the grid goes before an end');
  ok(at(30, 40, { seen: () => false }) === null, 'what the view does not show is not caught');
}
section('concrete, for the tools that draw it');
{
  const m = new Md.Model(); let w, s; m.change('x', (tx) => { w = tx.addRc({ kind: 'wall', a: [0, 0], b: [6000, 0], z0: 0, z1: 3000, t: 200 }); s = tx.addRc({ kind: 'slab', x: 3000, y: 5000, z: 3000, L: 4000, B: 2000, t: 200 }); });
  const src = Sn.sourcesOf(m.state, build(m.state), { concrete: true }), at = (x, y, more = {}) => Sn.catchPoint(src, { project: (p) => ({ x: p[0] / 10, y: -p[1] / 10, behind: false }), pxPerMm: () => 0.1, radius: 18, x: x / 10, y: -y / 10, on: { edge: false }, ...more }), top = W.levelPlane({ z: 3000 }), foot = W.levelPlane({ z: 0 });
  const e = at(20, 60, { plane: top }), f = at(20, 60, { plane: foot }); ok(e.kind === 'end' && near(e.p, [0, 0, 3000]) && !e.off && e.id === w && near(f.p, [0, 0, 0]) && !f.off, 'the end of a wall, on the level drawn at', JSON.stringify([e, f]));
  ok(at(3020, 30).kind === 'mid' && at(4000, 40).kind === 'line' && at(1950, 40, { along: 2000 }).kind === 'along', 'its middle, a place on it, so far along it');
  const c = at(1010, 4020, { plane: top }), g = at(6000, 95, { plane: top, on: { end: false, line: false, edge: false } }); ok(c.kind === 'corner' && near(c.p, [1000, 4000, 3000]) && !c.off && c.id === s && g.kind === 'corner' && near(g.p, [6000, 100, 3000]), 'the corners of a slab and of a wall', JSON.stringify([c, g]));
  ok(at(3000, 4040, { on: {} }).kind === 'edge' && at(3000, 4040) === null, 'an edge only when edges are on');
  const none = Sn.sourcesOf(m.state, build(m.state)); ok(!none.lines.length && !none.solids.length, 'the other tools do not catch it');
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
