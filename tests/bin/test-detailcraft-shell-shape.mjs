#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-shell-shape.mjs: rolled, conical and twisted plates, their figures: patterns, weights and centers against formulas worked out here, the lines to
 * lay one out by hand, closed solids, openings, what cannot be made, and records not to be trusted.   node tests/bin/test-detailcraft-shell-shape.mjs
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const { shellOf, cleanShell, checkShell, perimeterOf, MAX_OPS } = await load('shell.js'), { meshOf, volumeOf } = await load('shell-mesh.js'), { layoutOf } = await load('shell-flat.js'), { mirrorShell } = await load('shell-part.js');
const { SHELLS } = await import('../lib/shell-models.mjs');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, `${m}: ${a} against ${b}`);
const RAD = Math.PI / 180, V = (k) => { const q = SHELLS[k]; return shellOf(cleanShell(q.shell), q.H, q.t); }, D = (p, q) => Math.hypot(...p.map((v, i) => v - q[i])), make = (shell, H, t) => shellOf(cleanShell(shell), H, t);

// ---- a cylinder: a rectangle as long as the middle fiber, less the gap ----
{
  const c = V('cylinder'); ok(!c.bad, 'the cylinder can be made');
  near(c.L, 2 * Math.PI * 500 - 2, 0.02, 'as long as its girth less the gap'); near(c.w, 1500, 0.001, 'as wide as it is high'); near(c.area, (2 * Math.PI * 500 - 2) * 1500, 40, 'its area');
  near(perimeterOf(c), 2 * (c.L + c.w), 0.05, 'the cut round it'); near(c.roll.R, 500, 0.05, 'rolled to its radius'); near(c.roll.eps, 10 / 1000, 1e-5, 'stretch of the outer fiber t / 2R');
  // K = 0.4: the fiber that keeps its length is 0.1 t in from the middle
  near(make({ ...SHELLS.cylinder.shell, gap: 0, k: 0.4 }, 1500, 10).L, 2 * Math.PI * 499, 0.02, 'a bend allowance of its own');
}
// ---- a right cone: the sector of a ring ----
for (const [r0, r1, H, sweep] of [[500, 300, 800, 180], [500, 300, 800, 360], [300, 700, 350, 120], [6000, 5800, 2400, 20]]) {
  const c = make({ kind: 'cone', s0: { r: r0 }, s1: { r: r1 }, from: 0, to: sweep }, H, 12), s = Math.hypot(H, r0 - r1), R0 = r0 * s / Math.abs(r0 - r1), R1 = r1 * s / Math.abs(r0 - r1), w = sweep * RAD * r0 / R0, name = `cone ${r0}-${r1}, ${sweep} degrees`;
  ok(!c.bad, name + ': can be made'); near(c.area, w / 2 * Math.abs(R0 * R0 - R1 * R1), c.area * 2e-5, name + ': area'); near(c.area3, sweep * RAD * (r0 + r1) / 2 * s, c.area3 * 1e-6, name + ': area of the formed plate');
  ok(c.err < 0.05, name + ': the error is told and small (' + c.err + ')');
  const { rows, fan } = layoutOf(c); near(fan.R0, R0, R0 * 1e-4, name + ': large radius'); near(fan.R1, R1, R1 * 1e-4 + 0.05, name + ': small radius'); near(fan.angle, w / RAD, 0.01, name + ': the angle of the fan'); near(fan.c0, 2 * R0 * Math.sin(w / 2), 0.1, name + ': its chord');
  ok(rows.every((r) => Math.abs(D(r.a, fan.apex) - R0) < R0 * 2e-4 && Math.abs(D(r.b, fan.apex) - R1) < R0 * 2e-4 && Math.abs(r.len - s) < 0.02), name + ': every line of the table on both arcs, as long as the slope');
  // its center: on the axis of a whole turn, and where the middle of a slope line weighs by its radius
  const z = H * (r0 + 2 * r1) / (3 * (r0 + r1)); near(c.c[2], z, 0.05, name + ': center up'); if (sweep === 360) near(Math.hypot(c.c[0], c.c[1]), 0, 0.01, name + ': center on its axis');
  const rm = 2 * (r0 * r0 + r0 * r1 + r1 * r1) / (3 * (r0 + r1)); near(Math.hypot(c.c[0], c.c[1]), rm * Math.abs(Math.sin(sweep * RAD / 2) / (sweep * RAD / 2)), rm * 2e-4, name + ': center out from its axis');
}
// ---- an eccentric cone: every line runs to one point, and its length is that of the solid ----
{
  const e = make({ kind: 'cone', s0: { r: 450 }, s1: { r: 250 }, off: [200, 0], from: 0, to: 360 }, 900, 8), { rows, fan } = layoutOf(e); ok(!e.bad && fan === null, 'an eccentric cone has no compass layout');
  for (const r of rows) near(r.len, Math.hypot(200 + (250 - 450) * Math.cos(r.deg * RAD), (250 - 450) * Math.sin(r.deg * RAD), 900), 0.02, 'its line at ' + r.deg + ' degrees');
  // the area by adding thin triangles from the apex, worked out here
  let A = 0; const N = 40000, H0 = 900 * 450 / 200, apex = [450, 0, H0], k2 = 1 - (250 / 450) ** 2; for (let i = 0; i < N; i++) { const p = (j) => [450 * Math.cos(2 * Math.PI * j / N) - apex[0], 450 * Math.sin(2 * Math.PI * j / N), -H0], [a, b] = [p(i), p(i + 1)]; A += Math.hypot(a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]) / 2; }
  near(e.area, A * k2, A * 2e-5, 'its area');
}
// ---- a cylinder cut by a plane: the edge is a sine curve ----
{
  const c = make({ kind: 'cone', s0: { r: 400 }, s1: { r: 400 }, from: 0, to: 360, cut1: { tilt: 30, dir: 0 } }, 1200, 8), { rows } = layoutOf(c); for (const r of rows) near(r.len, 1200 + 400 * Math.tan(30 * RAD) * Math.cos(r.deg * RAD), 0.03, 'the height at ' + r.deg + ' degrees');
  near(c.area, 2 * Math.PI * 400 * 1200, 60, 'a level cut takes as much as it leaves');
}
// ---- rectangle to round: flat triangles and parts of cones ----
{
  const s = make({ kind: 'cone', s0: { a: 800, b: 600, r: 12 }, s1: { r: 250 }, from: 0, to: 360 }, 600, 6), q = (u, v, z) => [u, v, z], half = 400 - 12, hv = 300 - 12;
  const tri = (w, d) => w / 2 * Math.hypot(600, d); let A = 2 * tri(2 * half, 300 - 250) + 2 * tri(2 * hv, 400 - 250);   // the four flat triangles, base on the rectangle
  const N = 20000; let cones = 0; for (let i = 0; i < N; i++) { const at = (j) => { const g = Math.PI / 2 * j / N, c = Math.cos(g), z = Math.sin(g); return [q(half + 12 * c, hv + 12 * z, 0), q(250 * c, 250 * z, 600)]; }, [p, e] = at(i), [p1, e1] = at(i + 1), T = (a, b, c) => { const x = b.map((v, k) => v - a[k]), y = c.map((v, k) => v - a[k]); return Math.hypot(x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]) / 2; }; cones += T(p, e, e1) + T(p, e1, p1); }
  A += 4 * cones; near(s.area, A, A * 5e-5, 'rectangle to round: area by flat triangles and cone corners'); ok(s.err < 0.1, 'rectangle to round: error ' + s.err);
}
// ---- what cannot be developed: the stretch is told ----
{
  const t = make({ kind: 'twist', w: 200, turn: 90 }, 3000, 8), g = Math.PI / 2 / 3000; ok(!t.bad && t.err === null, 'a twisted strip has no exact pattern, and says so');
  let A = 0; const N = 4000; for (let i = 0; i < N; i++) { const r = -100 + 200 * (i + 0.5) / N; A += 3000 * Math.hypot(1, g * r) * 200 / N; } near(t.area3, A, 1, 'its formed area');
  ok(t.strain.max > 0 && t.strain.max < 0.01, 'its stretch is told: ' + t.strain.max); near(t.strain.max - t.strain.min, Math.hypot(1, g * 100) - 1, 3e-4, 'as much as its edge is longer than its middle');
  const h = V('helix'), run = Math.hypot(270 * RAD * 1000, 3000); near(h.area, run * 300 * (270 * RAD * 1000) / run, 200, 'an upright helical band: a parallelogram'); ok(h.flatWays && h.err < 0.02, 'which has an exact pattern'); near(h.lens.a, run, 0.02, 'its edge as long as the helix');
  const l = make({ kind: 'helix', r0: 1000, r1: 1000, h: 300, from: 0, to: 180, low: 60 }, 1500, 8); ok(!l.bad && l.area < 180 * RAD * 1000 * 300 && l.err < 0.02, 'cut level at the bottom: less steel, still exact (' + l.err + ')'); near(l.area, 180 * RAD * 1000 * 300 - (60 - 0) ** 2 / 2 / (1500 / (180 * RAD * 1000)), 200, 'less the corner that is cut off');
  const w = make({ kind: 'warp', e0: [300, 0, 0], e1: [300 * Math.cos(10 * RAD), 300 * Math.sin(10 * RAD), 0] }, 3000, 10); ok(!w.bad && w.err === null && w.strain.max < 0.01, 'a warped plate');
  const no = make({ kind: 'twist', w: 900, turn: 180 }, 1500, 8); ok(no.bad?.code === 'stretch' && no.bad.is > no.bad.lim && no.bad.lim === 1, 'past the limit it is refused with both figures');
  const lim = make({ kind: 'twist', w: 400, turn: 160, lim: 5 }, 3000, 8), one = make({ kind: 'twist', w: 400, turn: 160 }, 3000, 8); ok(!lim.bad && one.bad?.code === 'stretch', 'a limit the user raises lets it pass'); ok(cleanShell({ kind: 'twist', w: 400, turn: 120, lim: 40 })?.lim === undefined, 'but never past 5 %');
}
// ---- every solid: closed, turned outward, as heavy as its pattern ----
for (const k of Object.keys(SHELLS)) {
  const v = V(k); ok(!v.bad, k + ': can be made ' + JSON.stringify(v.bad)); if (v.bad) continue; const m = meshOf(v);
  ok(m.edges.every((e) => e.f.length === 2), k + ': closed'); const vol = volumeOf(m); near(vol / (v.area3 * v.t), 1, v.ops.length ? 0.06 : 0.004, k + ': the solid weighs what its middle face does'); near(vol / (v.area * v.t), 1, 0.012, k + ': and what its pattern does');
  // a point of the pattern goes to the formed plate and back
  let worst = 0; for (let i = 1; i < 8; i++) for (let j = 1; j < 4; j++) { const s = v.n * i / 8, f = j / 4, p = v.flat(s, f), q = v.find(p[0], p[1]); worst = Math.max(worst, D(v.place(q.s, q.f), v.place(s, f))); } ok(worst < 1e-3, k + ': there and back, ' + worst);
  // distances measured on the pattern are those on the formed plate
  if (v.flatWays) { let e = 0; for (let i = 0; i < v.n; i += 7) { const a = v.flat(i, 0.3), b = v.flat(i + 1, 0.7); e = Math.max(e, Math.abs(D(a, b) - D(v.place(i, 0.3), v.place(i + 1, 0.7)))); } ok(e < 0.02, k + ': nothing stretched, ' + e); }
  // the mirror image: the same pattern turned over, and back again it is itself
  const mir = mirrorShell(v.rec), vm = shellOf(mir, v.H, v.t); near(vm.area, v.area, 1 + v.area * 1e-6, k + ': its mirror image has the same area'); ok(JSON.stringify(shellOf(mirrorShell(mir), v.H, v.t).outline.pts.map((p) => p.slice(0, 2).map(Math.round))) === JSON.stringify(v.outline.pts.map((p) => p.slice(0, 2).map(Math.round))), k + ': mirrored twice it is as it was');
}
// ---- openings ----
{
  const n = V('nozzles'), whole = make({ ...SHELLS.nozzles.shell, ops: [] }, 1500, 10); ok(n.outline.inner.length === 2, 'two openings'); near(whole.area - n.area, n.ops.reduce((s, o) => s + (o.aim === 'flat' ? Math.PI * o.d ** 2 / 4 : 0), 0) + (whole.area - n.area - Math.PI * 120 ** 2 / 4), 1, 'a round one cut flat takes a circle');
  // the pipe's opening: on the cylinder the girth is longer than the pipe is wide, by the arc at the inner face
  const p = n.ops.find((o) => o.aim === 'level'), ri = 495; near(p.width, 2 * 500 * Math.asin(109.5 / ri), 0.6, 'a pipe needs, round the shell, the arc at the inside'); near(p.height, 219, 0.1, 'and its own diameter along it');
  const at = (ops, more = {}) => checkShell(cleanShell({ ...SHELLS.nozzles.shell, ...more, ops }), 1500, 10)?.code;
  ok(at([{ at: 90, z: 60, d: 219, aim: 'level' }]) === 'op-edge', 'too near the edge'); ok(at([{ at: 2, z: 700, d: 219, aim: 'level' }]) !== undefined, 'over the seam'); ok(at([{ at: 90, z: 700, d: 219, aim: 'level' }, { at: 95, z: 800, d: 219, aim: 'level' }]) === 'op-near', 'two in one place'); ok(at([{ at: 200, z: 700, d: 100, aim: 'level' }], { from: 0, to: 180 }) === 'op-off', 'not on this plate');
  ok(at([{ at: 90, z: 750, d: 1000, aim: 'level' }]) !== undefined, 'a pipe as wide as the shell');
}
// ---- what cannot be made, each with its reason ----
{
  const why = (shell, H, t) => { const r = cleanShell(shell); return r ? checkShell(r, H, t)?.code : 'record'; };
  ok(why({ kind: 'cone', s0: { r: 4 }, s1: { r: 100 } }, 500, 10) === 'small', 'a radius under the thickness'); ok(why({ kind: 'cone', s0: { a: 500, b: 500, r: 3 }, s1: { r: 200 } }, 500, 10) === 'corner', 'a corner too sharp'); ok(why({ kind: 'cone', s0: { a: 500, b: 500, r: 20 }, s1: { r: 200 }, from: 30, to: 210 }, 500, 10) === 'seam-corner', 'a seam on a corner');
  ok(why({ kind: 'cone', s0: { r: 2000 }, s1: { r: 1000 } }, 5, 10) === 'flat', 'a flat ring'); ok(why({ kind: 'cone', s0: { r: 500 }, s1: { r: 500 }, cut0: { tilt: 60, dir: 0 }, cut1: { tilt: -60, dir: 0 } }, 500, 10) === 'cuts', 'cuts that cross'); ok(why({ kind: 'cone', s0: { r: 500 }, s1: { r: 500 } }, 70000, 10) === 'height', 'over 60 m');
  ok(why({ kind: 'helix', r0: 200, r1: 1000, from: 0, to: 360 }, 200, 10) !== undefined, 'a flat ring of a spiral');
  for (const bad of [null, 1, 'x', [], {}, { kind: 'x' }, { kind: 'cone' }, { kind: 'cone', s0: { r: 'a' }, s1: { r: 1 } }, { kind: 'cone', s0: { r: NaN }, s1: { r: 100 } }, { kind: 'cone', s0: { r: 1e9 }, s1: { r: 100 } }, { kind: 'cone', s0: { r: 100 }, s1: { r: 100 }, from: 0, to: 0 }, { kind: 'cone', s0: { r: 100 }, s1: { r: 100 }, from: 0, to: 900 }, { kind: 'twist', w: -5, turn: 9 }, { kind: 'helix', r0: 1 }, { kind: 'warp', e0: [1, 2], e1: [1, 2, 3] }, { kind: 'warp', e0: [1, 2, 'z'], e1: [1, 2, 3] }]) ok(cleanShell(bad) === null, 'not a record: ' + JSON.stringify(bad));
  const many = cleanShell({ ...SHELLS.cylinder.shell, evil: '<img>', __proto__: null, ops: Array.from({ length: 500 }, (_, i) => ({ at: i, z: 10, d: 5, aim: 'x', more: 1 })) }); ok(many.ops.length === MAX_OPS && !('evil' in many) && many.ops.every((o) => o.aim === 'flat' || o.aim === 'level' || o.aim === 'square') && !('more' in many.ops[0]), 'only what it knows, and not without end');
  for (const k of Object.keys(SHELLS)) { const r = cleanShell(SHELLS[k].shell); ok(JSON.stringify(cleanShell(r)) === JSON.stringify(r), k + ': cleaned twice it is the same'); }
  const t0 = Date.now(); for (let i = 0; i < 20; i++) make({ kind: 'cone', s0: { r: 15000 }, s1: { r: 14000 + i } }, 60000, 200); ok(Date.now() - t0 < 6000, 'the largest there is does not take long: ' + (Date.now() - t0));
}
// ---- a sloped cut at the round end of a rectangle to round piece: past the point of a flat side it is refused, short of it the pattern is as large as the formed plate ----
{
  const s0 = { a: 806, b: 606, r: 53 }, s1 = { r: 253 }, cone = (o) => make({ kind: 'cone', s0, s1, from: 0, to: 180, ...o }, 600, 6);
  for (const tilt of [1, 2, 5, 10]) ok(cone({ cut1: { tilt, dir: 90 } }).bad?.code === 'cut-point', `cut ${tilt} degrees, rising over a flat side: refused`);
  const down = cone({ cut1: { tilt: 10, dir: 270 } }); ok(!down.bad, 'the half where the cut goes down can be made'); near(down.area / down.area3, 1, 2e-5, 'and its pattern is right');
  ok(cone({ s0: s1, s1: s0, cut0: { tilt: 5, dir: 270 } }).bad?.code === 'cut-point', 'the same with the round end at the start'); const base = cone({ cut0: { tilt: 5, dir: 45 } }); ok(!base.bad, 'the rectangle can be cut to a slope'); near(base.area / base.area3, 1, 2e-5, 'with a right pattern');
  let made = 0, seed = 7; const rnd = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };
  for (let i = 0; i < 60; i++) { const v = make({ kind: 'cone', s0: { a: rnd(300, 1200), b: rnd(300, 1200), r: rnd(20, 140) }, s1: i % 3 ? { r: rnd(60, 500) } : { a: rnd(300, 900), b: rnd(300, 900), r: rnd(20, 140) }, off: [rnd(-150, 150), rnd(-150, 150)], from: 90 * (i % 4), to: 90 * (i % 4) + 180, cut0: { tilt: rnd(-12, 12), dir: rnd(0, 360) }, cut1: { tilt: rnd(-25, 25), dir: rnd(0, 360) } }, rnd(400, 1500), 6); if (v.bad) { ok(['cut-point', 'cuts', 'cut-far'].includes(v.bad.code), 'refused for a reason: ' + v.bad.code); continue; } made++; near(v.area / v.area3, 1, 1e-4, 'cut both ways, pattern and plate'); ok(v.err < 0.1, 'told error ' + v.err); }
  ok(made > 8, 'some of them can be made: ' + made);
}
console.log(`shell-shape: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
