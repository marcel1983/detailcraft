#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-double-angle.mjs — the double angle '2L' (double-angle.js): its name, its area and outline; the two parts it is built as, back to back
 * with the gap between them at any slope and turn; one mark for both; weights, lists, files, IFC and NC.
 * Run: node bin/test-detailcraft-double-angle.mjs. Exit 0 = pass.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const [M, B, G, P, D, Mk, Ifc, IfcIn, Rb, W, Nc, Clash, An] = await Promise.all(['model.js', 'build.js', 'geom.js', 'profiles.js', 'double-angle.js', 'marks.js', 'ifc.js', 'ifc-import.js', 'rebar.js', 'ifc/api.js', 'nc1.js', 'clash.js', 'analysis.js'].map(load));
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra !== '' ? ': ' + extra : '')); } };
const near = (a, b, tol, name) => ok(Math.abs(a - b) <= tol, name, a + ' is not ' + b);

const clashes = (m, b) => { const r = Clash.clashCheck(m.state, b); return r.rows || r.clashes || r; };
// ---- the name and the section ----
const q = P.getProfile('2L4x4x3/8x3/8'), L4 = P.getProfile('L4x4x3/8');
ok(q?.kind === '2L' && q.name === '2L4x4x3/8x3/8', 'the Manual\'s name', q?.name);
near(q.gap, 9.525, 1e-9, 'its gap'); near(q.area, 2 * L4.area, 1e-6, 'twice the area'); near(q.mass, 2 * L4.mass, 1e-9, 'twice the weight');
near(Math.abs(P.shoelace(q.loops[0])), 2 * L4.area, 1, 'its outline has that area'); near(q.width, 2 * 101.6 + 9.525, 1e-9, 'how wide it is'); near(q.depth, 101.6, 1e-9, 'how deep it is');
for (const [typed, name, gap, back] of [['2L6X4X1/2X3/4', '2L6x4x1/2x3/4LLBB', 19.05, 152.4], ['2l6x4x1/2x3/4slbb', '2L6x4x1/2x3/4SLBB', 19.05, 101.6], ['2L4x4x3/8x12MM', '2L4x4x3/8x12MM', 12, 101.6], ['2L4x4x3/8x1-1/8', '2L4x4x3/8x1-1/8', 28.575, 101.6], ['2L100x100x10x12', '2L100x100x10x12', 12, 100], ['2L150x90x10x10', '2L150x90x10x10LLBB', 10, 150], ['2L4x4x3/8x0', '2L4x4x3/8x0', 0, 101.6]]) {
  const x = P.getProfile(typed); ok(x && x.name === name && Math.abs(x.gap - gap) < 1e-6 && Math.abs(x.depth - back) < 1e-6, typed + ' is read', x && [x.name, x.gap, x.depth].join()); ok(P.getProfile(x?.name)?.name === name, 'and its own name again', x?.name);
}
ok(!P.getProfile('2L4x4x3/8') && !P.getProfile('2L9x9x9x1/2') && !P.getProfile('2L4x4x3/8x500'), 'a name without a gap, of no angle or with too much of a gap is no section');
ok(!P.cleanCustom({ name: '2L4x4x3/8x1', kind: 'CHS', D: 100, t: 5 }).ok && P.getProfile('2L4x4x3/8x1', [P.cleanCustom({ name: '2L4x4x3/8x1', kind: 'CHS', D: 100, t: 5 }, { saved: true }).profile]).kind === 'CHS', 'the name is taken, but a saved model\'s own section of that name stays');

// ---- the two parts ----
const one = (profile, start, end, rotation = 0, more = {}) => { const m = new M.Model(M.starterState('2L')); const id = m.change('make', (tx) => tx.addMember({ type: 'brace', profile, start, end, rotation, position: 'middle', ...more })); return { m, id, b: B.build(m.state) }; };
for (const profile of ['2L4x4x3/8x1/2', '2L6x4x1/2x3/4LLBB', '2L6x4x1/2x3/4SLBB']) for (const [end, rot] of [[[3000, 0, 2000], 0], [[1000, -2500, 1500], 30], [[0, 0, 3000], 90], [[-3000, 0, 0], 180]]) {
  const { m, id, b } = one(profile, [100, 200, 300], end.map((v, i) => v + [100, 200, 300][i]), rot), A = b.byId.get(id), T = b.byId.get(id + '.2'), pr = P.getProfile(profile), f = G.frame(m.state.members[0].start, m.state.members[0].end, rot), at = `${profile} to ${end} turned ${rot}°`;
  ok(A && T && A.profile.kind === 'L' && T.member === id && T.attachTo === id, at + ': two angles, the second with the first');
  for (const x of [A, T]) { const g = G.frame(x.start, x.end, x.rotation); ok(['x', 'u', 'v'].every((k) => G.dist(g[k], x.frame[k]) < 1e-6) && G.dist(G.cross(x.frame.u, x.frame.v), x.frame.x) < 1e-6, at + ': its line and turn give its frame, right-handed'); }
  // every corner of the two, across the pair: nothing in the gap, the backs on its two faces, all of it in the pair's box
  const us = [A, T].map((x) => x.profile.loops[0].map(([u, v]) => G.dot(G.sub(G.toWorld(x.frame, 0, u, v), f.o), f.u))), vs = [A, T].map((x) => x.profile.loops[0].map(([u, v]) => G.dot(G.sub(G.toWorld(x.frame, 0, u, v), f.o), f.v)));
  const s = profile.endsWith('SLBB') ? -1 : 1;
  near(Math.min(...us[0].map((u) => s * u)), pr.gap / 2, 1e-6, at + ': one back at the gap'); near(Math.max(...us[1].map((u) => s * u)), -pr.gap / 2, 1e-6, at + ': the other one too');
  near(Math.max(...us.flat()) - Math.min(...us.flat()), pr.width, 1e-6, at + ': as wide as the section'); ok(vs.every((v) => Math.abs(Math.min(...v) + pr.depth / 2) < 1e-6 && Math.abs(Math.max(...v) - pr.depth / 2) < 1e-6), at + ': as deep');
  // the outstanding legs are at the bottom: most of the steel is there
  const low = [A, T].map((x) => { const l = x.profile.loops[0]; return l.reduce((r, [u, v]) => r + G.dot(G.sub(G.toWorld(x.frame, 0, u, v), f.o), f.v), 0) / l.length; }); ok(low.every((v) => v < 0), at + ': the outstanding legs at the bottom', low.join());
  const k = Mk.markParts(b); ok(k.partMark.get(id) === k.partMark.get(id + '.2') && k.asmOf.get(id + '.2') === id, at + ': one mark, one assembly', k.partMark.get(id) + ' ' + k.partMark.get(id + '.2'));
  near(A.weight + T.weight, pr.mass * f.len / 1000, 0.01, at + ': its weight');
  ok(!b.problems.length && !clashes(m, b).length, at + ': nothing to say', b.problems.map((x) => x.text).join());
}
{   // cuts and holes typed on it
  const { b, id } = one('2L4x4x3/8x1/2', [0, 0, 0], [3000, 0, 3000], 0, {}), m = new M.Model(M.starterState('cut'));
  const i2 = m.change('make', (tx) => { const i = tx.addMember({ type: 'brace', profile: '2L4x4x3/8x1/2', start: [0, 0, 0], end: [3000, 0, 3000], position: 'middle' }); tx.addCut(i, { kind: 'plumb', end: 'start', back: 0 }); return i; }), c = B.build(m.state), [A, T] = [c.byId.get(i2), c.byId.get(i2 + '.2')];
  const x0 = (p, e, v) => G.dot(G.toWorld(p.frame, G.endX(p, e, 0, v), 0, v), [1, 0, 0]), y = [-50, 0, 50].map((v) => [x0(A, 'start', v), x0(T, 'end', v)]);
  ok(y.every(([p, r]) => Math.abs(p - y[0][0]) < 1e-6 && Math.abs(r - p) < 1e-6), 'a plumb cut is plumb on both angles', JSON.stringify(y));
  near(b.byId.get(id).length, A.length, 1e-6, 'and its longest point stays');
  m.change('hole', (tx) => tx.addHole?.(i2, { face: 'web', x: 100, y: 0, d: 22 })); ok(!B.build(m.state).byId.get(i2).holes.length, 'no hole of its own');
}
{   // file, undo, cached builds, IFC, NC, analysis
  const { m, id } = one('2L4x4x3/8x1/2', [0, 0, 0], [3000, 0, 3000]), text = m.toJSON(), back = new M.Model(); back.load(text);
  ok(JSON.parse(typeof text === 'string' ? text : JSON.stringify(text)).version === 10 && back.state.members[0].profile === '2L4x4x3/8x1/2', 'it is in the file, of a version older builds refuse');
  const cache = {}; B.build(m.state, { cache }); m.change('move', (tx) => tx.updateMember(id, { end: [3000, 0, 2500] })); const plain = (x) => JSON.stringify(x.parts);
  ok(plain(B.build(m.state, { cache })) === plain(B.build(m.state)) && plain(B.build(m.state, { cache })) === plain(B.build(m.state)), 'kept parts are the same as new ones'); m.undo(); ok(plain(B.build(m.state, { cache })) === plain(B.build(m.state)), 'and after undo');
  const b = B.build(m.state), k = Object.assign(Mk.markParts(b), { footingMark: new Map() }), api = new W.IfcAPI(); await api.Init();
  const r = await IfcIn.importIfc(W, api, new TextEncoder().encode(Ifc.writeIfc(m.state, b, k, Rb.bendingSchedule([]), { now: new Date('2026-12-13T00:00:00Z') }))), b2 = B.build(r.state);
  ok(b2.parts.length === 2 && b.parts.every((p) => b2.parts.some((o) => o.profileName === p.profileName && ['u', 'v', 'x'].every((e) => G.dist(o.frame[e], p.frame[e]) < 1e-4) && G.dist(o.frame.o, p.frame.o) < 0.1)), 'out to IFC and back in: two angles in the same places');
  ok(!Nc.ncRefusal(b.byId.get(id)) === !Nc.ncRefusal(B.build(one('L4x4x3/8', [0, 0, 0], [3000, 0, 0]).m.state).parts[0]), 'the NC file is the one of an angle');
  const sec = An.sectionsOf(m.state)[0], a1 = An.sectionsOf(one('L4x4x3/8', [0, 0, 0], [3000, 0, 0]).m.state)[0]; near(sec.A, 2 * a1.A, 0.01, 'the analysis has both angles');
  // about the axis of symmetry: 2 (Iv + A (gap/2 + x)²); Manual, Table 1-15, 2L4x4x3/8 with 3/8 in.: ry = 1.80 in, rx = 1.23 in
  const s2 = An.sectionsOf(one('2L4x4x3/8x3/8', [0, 0, 0], [3000, 0, 0]).m.state)[0], [r1, r2] = [s2.Iy, s2.Iz].map((I) => Math.sqrt(I / s2.A) / 25.4).sort((x, y) => x - y); near(r1, 1.23, 0.02, 'rx'); near(r2, 1.8, 0.02, 'ry');
}
console.log(`double-angle: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
