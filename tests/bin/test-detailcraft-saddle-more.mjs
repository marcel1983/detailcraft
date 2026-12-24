#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-saddle-more.mjs — a tube on another: the flat cut on a rectangular one and its template, the hole under the branch, the bevel through the
 * wall, and the saddle's true shape in the IFC file, there and back. Run: node bin/test-detailcraft-saddle-more.mjs. Exit 0 = pass.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const [M, B, F, Sd, G, Mk, Sh, I, In, SP, Net, EC, P, Rb, W] = await Promise.all(['model.js', 'build.js', 'saddle-fit.js', 'saddle.js', 'geom.js', 'marks.js', 'shop.js', 'ifc.js', 'ifc-import.js', 'step-part.js', 'net-weight.js', 'end-cut.js', 'profiles.js', 'rebar.js', 'ifc/api.js'].map(load));
const Pc = await load('part-cuts.js');
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra !== '' ? ': ' + extra : '')); } };
const near = (a, b, tol, name) => ok(Math.abs(a - b) <= tol, name, a + ' is not ' + b);
const scene = (main, branch, dir, o = {}) => {
  const m = new M.Model(), L = 1200, l = Math.hypot(...dir), end = dir.map((v) => v / l * L); let a, b;
  m.change('x', (tx) => { a = tx.addMember({ type: 'beam', profile: main, start: [-1500, 0, 0], end: [1500, 0, 0], position: 'middle', rotation: o.turn || 0 }); b = tx.addMember({ type: 'brace', profile: branch, start: [100, o.off || 0, 0], end: [100 + end[0], (o.off || 0) + end[1], end[2]], position: 'middle', rotation: o.spin || 0 }); });
  return { m, a, b, main: () => m.state.members.find((q) => q.id === a), br: () => m.state.members.find((q) => q.id === b) };
};
const cutIt = (s, kinds) => { const f = F.tubeAt(s.m.state, s.br(), 'start', kinds); if (f?.cut) s.m.change('cut', (tx) => tx.addCut(s.b, f.cut)); return f; };
const world = (p, x, u, v) => [0, 1, 2].map((i) => p.frame.o[i] + x * p.frame.x[i] + u * p.frame.u[i] + (v + p.voff) * p.frame.v[i]);

// a round tube on a rectangular one: every point of its end is on the wall
for (const [name, dir, wall, o] of [['square, up', [0, 0, 1], 'z', {}], ['leaning', [1, 0, 1], 'z', {}], ['leaning the other way, turned about itself', [-1, 0, 1.4], 'z', { spin: 33 }], ['level, to the side', [0.4, 1, 0], 'y', {}], ['down', [0.3, 0, -1], 'z', {}]]) {
  const s = scene('HSS8x6x1/4', 'HSS3.500x0.250', dir, o), f = cutIt(s, ['RHS']); ok(f?.cut?.wrap, name + ': fitted', JSON.stringify(f)); if (!f?.cut) continue;
  const b = B.build(s.m.state), p = b.byId.get(s.b), on = P.getProfile('HSS8x6x1/4'), h = (wall === 'z' ? on.h : on.b) / 2;
  const off = p.profile.loops[0].map(([u, v]) => Math.abs(world(p, G.endX(p, 'start', u, v), u, v)[wall === 'z' ? 2 : 1]) - h);
  ok(Math.max(...off.map(Math.abs)) < 0.05, name + ': the end lies on the wall', off.map((v) => v.toFixed(2)).join().slice(0, 90)); ok(!b.problems.length, name + ': nothing said', b.problems.map((q) => q.text).join('; '));
  const rows = Sd.unroll(p, 'start', 24); ok(rows.length === 25 && Math.min(...rows.map((r) => r.back)) < (o.spin ? 20 : 0.2), name + ': a template from the end of the tube'); const tilt = Math.acos(Math.abs(p.frame.x[wall === 'z' ? 2 : 1])) * 180 / Math.PI;
  near(Math.min(...rows.map((r) => r.walls)), 90 - tilt, 0.6, name + ': the sharpest angle between the walls'); near(Math.max(...rows.map((r) => r.lean)), tilt, 0.6, name + ': the most the cut leans');
  const T = Sh.saddleSheets(p, { mark: 'a1', paper: 'A2' }); ok(tilt < 0.1 || T.length > 0, name + ': its full-size template', T.length); ok(EC.saddleNotes(p).length === 1 && /flat cut/.test(EC.saddleNotes(p)[0]) && EC.bevelNotes(p).length === 1, name + ': said on the drawing');
  const q = F.boreUnder(p, b.byId.get(s.a), 'start'); if (tilt < 25) { ok(q.cut, name + ': the hole under it', JSON.stringify(q)); near(q.d, 88.9 - 2 * p.profile.t, 0.1, name + ': as wide as its inside'); s.m.change('h', (tx) => tx.addCut(s.a, q.cut)); const b2 = B.build(s.m.state), M2 = b2.byId.get(s.a); ok(!b2.problems.length && M2.cuts.length === 1, name + ': cut', b2.problems.map((x) => x.text).join()); ok(Net.netWeight(M2) < Net.netWeight(b.byId.get(s.a)), name + ': and off its weight'); }
  ok(JSON.parse(s.m.toJSON()).version === 16, name + ': file version 16'); const back = new M.Model(); back.load(s.m.toJSON()); ok(back.state.members.find((x) => x.id === s.b).cuts[0].wrap === true, name + ': kept in the file');
}
{ const s = scene('HSS6x6x1/2', 'HSS6.625x0.250', [0, 0, 1]); ok(F.tubeAt(s.m.state, s.br(), 'start', ['RHS'])?.why === 'wide', 'wider than the flat: refused'); }
{ const s = scene('HSS8x6x1/4', 'HSS2.375x0.154', [1, 0, 0.2]); ok(F.tubeAt(s.m.state, s.br(), 'start', ['RHS'])?.why === 'steep', 'nearly along it: refused', JSON.stringify(F.tubeAt(s.m.state, s.br(), 'start', ['RHS']))); }

const api = new W.IfcAPI(); await api.Init();
// a round tube on a round one: the hole, the bevel, the IFC shape
const vol = (p) => { const { facets } = SP.partSolid(p); let v = 0; for (const f of facets) for (let i = 1; i + 1 < f.v.length; i++) { const [a, b, c] = [f.v[0], f.v[i], f.v[i + 1]]; v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; } return Math.abs(v); };
for (const [name, dir, o] of [['square', [0, 0, 1], {}], ['at 45 degrees', [1, 0, 1], {}], ['leaning in two ways, off the middle', [-0.6, 0.5, 1], { off: 15, spin: 20 }]]) {
  const s = scene('HSS8.625x0.322', 'HSS4.000x0.250', dir, o), f = cutIt(s, ['CHS']); ok(f?.cut?.kind === 'saddle', name + ': saddle'); let b = B.build(s.m.state); const p = b.byId.get(s.b), on = b.byId.get(s.a);
  ok(JSON.parse(s.m.toJSON()).version < 16, name + ': a saddle alone is an older version', JSON.parse(s.m.toJSON()).version);
  const q = F.boreUnder(p, on, 'start'); ok(q.cut, name + ': the hole', JSON.stringify(q)); if (!q.cut) continue;
  const A = q.cut, r = [Math.cos(A.at * Math.PI / 180), Math.sin(A.at * Math.PI / 180)], th = A.angle * Math.PI / 180, mid = world(on, A.x, -r[1] * A.offset, r[0] * A.offset), ax = [0, 1, 2].map((i) => on.frame.x[i] * Math.cos(th) + (on.frame.u[i] * r[0] + on.frame.v[i] * r[1]) * Math.sin(th));
  ok(Math.hypot(...ax.map((v, i) => v - p.frame.x[i])) < 1e-3, name + ': it runs the way the branch does', ax.join()); const g = mid.map((v, i) => v - world(p, 0, 0, 0)[i]), k = g.reduce((t, v, i) => t + v * p.frame.x[i], 0); ok(Math.hypot(...g.map((v, i) => v - k * p.frame.x[i])) < 0.05, name + ': on its center line');
  s.m.change('h', (tx) => { const c = s.br().cuts[0]; tx.removeCut(s.b, c.id); const { id: _i, ...rest } = c; tx.addCut(s.b, { ...rest, bevel: true }); tx.addCut(s.a, q.cut); }); b = B.build(s.m.state); ok(!b.problems.length, name + ': nothing said', b.problems.map((x) => x.text).join());
  const pb = b.byId.get(s.b), rows = Sd.unroll(pb, 'start', 8); ok(JSON.parse(s.m.toJSON()).version === 16 && EC.bevelNotes(pb)[0].split(';').length === 8, name + ': the bevel is asked for and said', EC.bevelNotes(pb)[0]); if (name === 'at 45 degrees') { near(Math.min(...rows.map((x) => x.walls)), 45, 0.5, name + ': sharp side'); near(Math.max(...rows.map((x) => x.walls)), 135, 0.5, name + ': open side'); }
  const text = I.writeIfc(s.m.state, b, Object.assign(Mk.markParts(b), { footingMark: new Map() }), Rb.bendingSchedule([]), { now: new Date('2026-12-13T00:00:00Z') }); ok(/IFCOPENINGELEMENT\([^\n]*'Saddle'/.test(text), name + ': its shape is in the IFC file');
  const m2 = await In.importIfc(W, api, new TextEncoder().encode(text)), rep = m2.report, br = m2.state.members.find((x) => x.profile === 'HSS4.000x0.250'), mn = m2.state.members.find((x) => x.profile === 'HSS8.625x0.322');
  ok(br?.cuts.some((c) => c.kind === 'saddle' && c.bevel) && mn?.cuts.some((c) => c.kind === 'bore'), name + ': both come back', JSON.stringify([br?.cuts, mn?.cuts, rep?.skipped])); if (!br?.cuts.length) continue;
  const b3 = B.build(m2.state), p3 = b3.byId.get(br.id); near(vol(p3), vol(pb), vol(pb) * 2e-3, name + ': the same steel'); near(p3.length, pb.length, 0.3, name + ': the same length');
}
// the note gives the middle of the hole where it is marked, on the outside of the wall, as the sheet's own dimensions do
for (const [name, main, dir, o, side] of [['rectangular', 'HSS8x8x3/8', [1, 0, 2.66], {}, 'top'], ['rectangular, off the middle', 'HSS8x8x3/8', [-1, 0, 2], { off: 20 }, 'top'], ['round', 'HSS8.625x0.322', [1, 0, 2.66], {}, '90°'], ['square to it', 'HSS8x8x3/8', [0, 0, 1], {}, 'top']]) {
  const s = scene(main, 'HSS4.000x0.250', dir, o), b0 = B.build(s.m.state), q = F.boreUnder(b0.byId.get(s.b), b0.byId.get(s.a), 'start'); ok(q.cut, name + ': a hole', JSON.stringify(q)); s.m.change('h', (tx) => tx.addCut(s.a, q.cut));
  const on = B.build(s.m.state).byId.get(s.a), sh = Pc.shapeOfCut(on.cuts[0], on), xs = sh.outer.map((v) => v[0]), mid = (Math.min(...xs) + Math.max(...xs)) / 2, note = Pc.cutNote(on.cuts[0], on), said = Number(/middle ([\d.]+)/.exec(note)?.[1]);
  near(Number(/middle ([\d.]+)/.exec(EC.slotNotes(on, 25)[0])?.[1]) - said, 25, 1, name + ': counted from where the drawing counts');
  near(said, mid, 0.51, name + ': the middle as drawn: ' + note); ok(note.includes(side), name + ': and the wall', note); if (o.off) ok(/20 off the center line, toward this side: (near|far) side/.test(note), name + ': and to which side', note);
}
console.log((fail ? 'FAIL ' : 'ok ') + pass + ' checks' + (fail ? ', ' + fail + ' failed' : ''));
process.exit(fail ? 1 : 0);
