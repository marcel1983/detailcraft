#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-shell-fast.mjs: the quick search for the weld lines of rolled plates gives what the plain one gives, to the last figure: the distance to a formed plate against
 * one that looks at every face, points along a line against one that goes along it from the start, the stretches where lines touch against both of those together, one edge against
 * all of them; two shells of a tank with the welds they had before; and how much work it is, counted and not timed.   node tests/bin/test-detailcraft-shell-fast.mjs [--say]
 */
import fs from 'node:fs';
import path from 'node:path';
import inspector from 'node:inspector';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { SHELLS, shellModel } from '../lib/shell-models.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev'), say = process.argv.includes('--say');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I = await load('i18n.js'); I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Model } = await load('model.js'), { build } = await load('build.js'), { putGen } = await load('gen-make.js'), { worldMesh } = await load('shell-mesh.js'), { formedAt, shellGap } = await load('shell-part.js'), { meshGap } = await load('shell-near.js');
const { cutLine, pointAt, walker, touching, seams, gapTo, lengthOf, cornersOn } = await load('hand-welds.js'), { add, sub, mul, dot, cross, len } = await load('geom.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } }, J = JSON.stringify;
let seed = 20261224; const rnd = () => { seed = (seed + 0x6D2B79F5) >>> 0; let q = Math.imul(seed ^ (seed >>> 15), seed | 1); q ^= q + Math.imul(q ^ (q >>> 7), q | 61); return ((q ^ (q >>> 14)) >>> 0) / 4294967296; }, U = (a, b) => a + (b - a) * rnd(), P = (l) => l[Math.floor(rnd() * l.length)];

// ---- two shells of a tank: the welds they had with the plain search; first, for the count is only right for code that has not run yet ----
const S = new inspector.Session(); S.connect(); const post = (q, o) => { let r; S.post(q, o, (e, v) => { if (e) throw new Error(e.message); r = v; }); return r; };
post('Profiler.enable'); post('Profiler.startPreciseCoverage', { callCount: true, detailed: true });
for (const [rec, plates, welds, length] of [[{ d0: 10000, h: 7200, t: 8, sl: 6000, sw: 2440 }, 18, 42, 106078.631], [{ d0: 30000, h: 12000, t: 10, sl: 6100, sw: 2440 }, 80, 208, 569099.387]]) {
  const m = new Model(), name = `a shell ${rec.d0 / 1000} m across in ${plates} plates`, count = plates === 18; let r, work = 0; if (count) post('Profiler.takePreciseCoverage');
  m.change('g', (tx) => { r = putGen(tx, { rec: { kind: 'shell', shape: 'cylinder', side: 'mid', one: 'plates', ...rec }, tr: I.t }); });
  if (count) {   // the engine's own count of how many times each block of the files that look for the welds ran: 273 million with the plain search
    for (const s of post('Profiler.takePreciseCoverage').result) if (/\/(hand-welds|shell-part|shell-near|shell-mesh|geom)\.js$/.test(s.url)) for (const f of s.functions) for (const q of f.ranges) work += q.count;
    post('Profiler.stopPreciseCoverage'); if (say) console.log(`${name}: ${work} blocks run`); ok(work > 1e5 && work < 12e6, `${name}: ${work} blocks run to find its welds, 12 million at most`);
  }
  const b = build(m.state), L = b.welds.reduce((s, w) => s + w.length, 0); ok(b.parts.length === plates && b.welds.length === welds && Math.abs(L - length) < 0.001 && !b.problems.length && !r.notes.length, `${name}: ${b.parts.length} plates, ${b.welds.length} welds, ${L} mm`);
}

// ---- the plain way: every face, every piece of the line ----
function plainGap(part, w, near = Infinity) {
  const m = worldMesh(part); let best = Infinity, inside = 0;
  for (const f of m.faces) {
    const l = f.v.map((i) => m.P[i]), o = [0, 1, 2].map((k) => Math.max(Math.min(...l.map((p) => p[k])) - w[k], w[k] - Math.max(...l.map((p) => p[k])), 0)), lim = Math.min(best, near) + 1e-9; if (o[0] * o[0] + o[1] * o[1] + o[2] * o[2] > lim * lim) continue;
    const h = dot(sub(w, l[0]), f.n), q = sub(w, mul(f.n, h)); let isIn = true, e = Infinity;
    l.forEach((p, i) => { const d = sub(l[(i + 1) % l.length], p); if (dot(cross(d, sub(q, p)), f.n) < 0) isIn = false; const k = Math.max(0, Math.min(1, dot(sub(w, p), d) / (dot(d, d) || 1))); e = Math.min(e, len(sub(w, add(p, mul(d, k))))); });
    const g = isIn ? Math.abs(h) : e; if (g < best - 1e-9) { best = g; inside = isIn ? h : 1; }
  }
  return inside <= 0 ? (best === Infinity ? Infinity : 0) : best;
}
function plainTouching(line, part, tol) {
  const L = lengthOf(line); if (L < 1) return [];
  const n = Math.max(4, Math.min(400, Math.ceil(L / 4))), out = [], on = (d) => { const w = pointAt(line, d), g = part.shell ? plainGap(part, w, 2 * tol + 1) : gapTo(part, w); return g !== null && g <= tol; };
  const edge = (a, b) => { const was = on(a); for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (on(m) === was) a = m; else b = m; } return (a + b) / 2; };
  let from = null, was = false; for (let i = 0; i <= n; i++) { const d = L * i / n, now = on(d); if (now && !was) from = i ? edge(L * (i - 1) / n, d) : 0; if (!now && was) out.push([from, edge(L * (i - 1) / n, d)]); was = now; }
  if (was) out.push([from, L]); return out;
}

// ---- the distance ----
{
  const { m } = shellModel(Model), b = build(m.state), parts = b.parts.filter((p) => p.shell); ok(parts.length === Object.keys(SHELLS).length, 'every kind of formed plate');
  for (const p of parts) {
    const V = p.shell; let same = 0, near = 0; const n = 150, wrong = [];
    for (let i = 0; i < n; i++) {
      const w = formedAt(p, U(-40, V.L + 40), U(-V.w / 2 - 40, V.w / 2 + 40), P([0, V.t / 2, -V.t / 2, U(-V.t, V.t), U(-30, 30), U(-2000, 2000)])), lim = P([Infinity, Infinity, 5, 11, 0.5]), a = plainGap(p, w, lim), g = shellGap(p, w, lim);
      if (Object.is(a, g)) same++; else wrong.push([a, g, lim]); if (a < 5) near++;
    }
    ok(same === n && near > 20, `${V.rec.kind}: the distance to it from ${n} points, ${near} of them on it or next to it, as with every face looked at ${J(wrong.slice(0, 3))}`);
  }
  // how many of the faces it looks at: counted on a mesh that tells
  const p = b.parts.find((q) => q.shell?.ops.length), M = worldMesh(p); let asked = 0; const told = { ...M, faces: new Proxy(M.faces, { get: (t, k) => { if (typeof k === 'string' && /^\d+$/.test(k)) asked++; return t[k]; } }) };
  meshGap(told, [0, 0, 0]); asked = 0; let most = 0, all = 0; const N = 200;
  for (let i = 0; i < N; i++) { const was = asked; meshGap(told, formedAt(p, U(20, p.shell.L - 20), U(20 - p.shell.w / 2, p.shell.w / 2 - 20), p.shell.t / 2), 7); most = Math.max(most, asked - was); all += asked - was; }
  if (say) console.log(`faces ${M.faces.length}, looked at for a point on it: ${all / N}, at most ${most}`);
  ok(M.faces.length > 200 && all / N < 12 && most < 60, `a point on a plate of ${M.faces.length} faces: ${all / N} of them looked at, at most ${most}`); asked = 0; ok(meshGap(told, [9e5, 0, 0], 7) === Infinity && asked === 0, 'a point far away: none of them');
}
// ---- points along a line ----
{
  let same = true; for (let i = 0; i < 300 && same; i++) {
    const l = Array.from({ length: 2 + Math.floor(U(0, 60)) }, () => [U(-900, 900), U(-900, 900), U(-900, 900)]); if (rnd() < 0.5) l.splice(1, 0, [...l[0]]); if (rnd() < 0.3) l.push([...l.at(-1)]);   // a point there twice
    const at = walker(l), L = lengthOf(l), ends = l.map((_, k) => lengthOf(l.slice(0, k + 1)));
    for (const d of [0, L, L / 2, L + 5e-10, L + 1, -1, -5e-10, ...ends, ...ends.map((e) => e + 1e-9), ...ends.map((e) => e - 1e-9), ...Array.from({ length: 20 }, () => U(0, L))]) if (J(at(d)) !== J(cutLine(l, d, d)[0] || l[0])) { same = false; ok(false, `a point ${d} along a line of ${l.length} points`); }
  }
  ok(same, 'points along 300 lines, at their corners and past their ends too'); ok(J(walker([[1, 2, 3], [1, 2, 3]])(0)) === '[1,2,3]', 'a line with no length');
}
// ---- where lines touch: a shell, its neighbors, a pipe, flat plates and a bar on it ----
{
  const m = new Model(); m.change('g', (tx) => putGen(tx, { rec: { kind: 'shell', shape: 'cylinder', d0: 1200, h: 1500, t: 10, courses: 2, plates: 2, one: 'plates', noz: '80 400 HSS4.500x0.237 150' }, tr: I.t }));
  m.change('p', (tx) => { const r = 610; for (const q of [{ profile: 'PL10x150', start: [r, 0, 900], end: [r + 200, 0, 900], rotation: 90 }, { profile: 'PL10x150', start: [r + 3, 0, 300], end: [r + 200, 0, 300] }, { profile: 'PL12x200', start: [r + 6, -150, 1200], end: [r + 6, 150, 1200], rotation: 90 }]) tx.addMember({ type: 'plate', material: 'A36', position: 'middle', ...q }); tx.addMember({ type: 'beam', profile: 'L4x4x3/8', material: 'A36', position: 'middle', start: [-r, 0, 700], end: [-r - 400, 0, 700] }); });
  const b = build(m.state), L = b.parts; let lines = 0, on = 0, wrong = 0;
  for (const p of L) for (const q of L) if (p !== q) {
    const l = cornersOn(p), long = [...Array.from({ length: l.length >> 1 }, (_, i) => [l[2 * i], l[2 * i + 1]]), ...seams(p, q, { tol: 3 }).map((s) => s.path)];
    for (const line of long) { const tol = P([1, 2, 5]), a = J(plainTouching(line, q, tol)), c = J(touching(line, q, tol)); lines++; if (a !== '[]') on++; if (a !== c) { wrong++; if (wrong < 4) ok(false, `${p.id} on ${q.id}: ${a} / ${c}`); } }
    if (p.shell) for (const tag of ['A+', 'B-', '0+', '1-', 'op+']) if (J(seams(p, q, { only: p, tag })) !== J(seams(p, q, { only: p }).filter((s) => s.tag === tag))) { wrong++; ok(false, `${p.id} on ${q.id}: edge ${tag} by itself`); }
  }
  if (say) console.log(`lines ${lines}, touching ${on}`); ok(!wrong && lines > 200 && on > 40, `where ${lines} lines touch the other piece (${on} do), and one edge asked for by itself: the same`);
}
console.log(`shell-fast: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
