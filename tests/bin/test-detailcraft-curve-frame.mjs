#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-curve-frame.mjs — rolled members in the frame analysis: their forces and movements against closed forms.
 *   node bin/test-detailcraft-curve-frame.mjs
 *
 * Closed forms: thin curved bars, worked out here from the strain energy of bending, twist and axial force (no shear deformation, no warping), as the elements have them.
 * A bow girder's: from its middle, where by symmetry it has only a moment M0; at the angle f from there M = M0 cos f - wR²(1 - cos f), T = M0 sin f - wR²(f - sin f), and
 * the least energy gives M0. A helical girder's: the end taken off and held again by six forces, with the exact line, integrated by Simpson's rule.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I18n = await load('i18n.js'); I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), A = await load('analysis.js'), Sp = await load('curve-shape.js'), F = await load('curve-form.js'), { diagram, solveFrame } = await load('frame/frame-solve.js'), { cleanFrame, memberAxes } = await load('frame/frame-model.js');
const { partResults } = await load('frame/frame-panel.js'), { reportData, reportTables } = await load('frame/frame-report.js'), { resultGeometry } = await load('frame/frame-draw.js'), { checkFrame, partDeflection, jointsOf } = await load('frame/frame-design.js');
const { frameHash } = await load('aisc/stale.js'), { arcAt } = await load('frame/frame-arc.js'), FC = await load('frame-curve.js'), { frameArrays } = await load('frame/frame-craft.js');

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } };
const near = (a, b, rel, m) => ok(Math.abs(a - b) <= rel * Math.max(Math.abs(b), 1e-9), m + ': ' + a + ', not ' + b + ' (' + (100 * (a / b - 1)).toFixed(3) + ' %)');
const TOL = 0.002, FIX = [true, true, true, true, true, true], PIN = [true, true, true, false, false, false];
const bend = (R, a, axis = 'weak', side = 1) => ({ R, a, axis, side }), runs = (...r) => ({ kind: 'runs', runs: r });
const model = (f) => { const m = new Md.Model(); let out; m.change('x', (tx) => { out = f(tx); }); return { m, out }; };
const put = (tx, profile, c, at, dir, o = {}) => tx.addMember({ type: 'beam', profile, material: 'A992', position: 'middle', ...(c.kind === 'helix' ? F.helixAt(c, at, dir) : Sp.placeAt(c, at, dir, o.up || [0, 0, 1])), curve: c, ...(({ up, ...q }) => q)(o) });
const settings = (o) => A.cleanAnalysis({ ...A.ANALYSIS_DEFAULTS((k) => k), beamEnds: 'rigid', combos: [], ...o });
const only = (loads, selfWeight = 0) => [{ id: 'c', name: 'c', kind: 'dead', selfWeight, loads }];
const run = (m, o) => { const a = settings(o), r = A.analyse(m.state, a); if (!r.sol.ok) throw new Error(JSON.stringify(r.sol.error)); return { ...r, R: r.sol.results['case:c'], a }; };
/** All the stations of a drawn member, in order. */
const along = (r, id, n = 4, key = 'case:c') => r.frame.parts.get(id).flatMap((q) => { const d = diagram(r.sol.prep, r.sol.results[key], q.k, n); return d.x.map((x, i) => ({ s: q.s0 + x, ...Object.fromEntries(['N', 'Vy', 'Vz', 'T', 'My', 'Mz', 'dx', 'dy', 'dz'].map((k) => [k, d[k][i]])), p: d.base?.[i] })); });
const most = (list, k) => list.reduce((v, q) => (Math.abs(q[k]) > Math.abs(v) ? q[k] : v), 0), move = (r, i) => { const n = r.frame.nodes.findIndex((q) => Math.hypot(...q.p.map((v, k) => v - i[k])) < 0.5); return [...r.R.u.subarray(6 * n, 6 * n + 6)]; };
const S = 'W16x26', R0 = 6000;
const secOf = (r) => { const s = r.frame.model.sections[0]; return { E: 200000, G: 77000, ...s }; };

console.log('a quarter circle held at one end, a load at the other');
{
  const { m, out: id } = model((tx) => put(tx, S, runs(bend(R0, 90, 'strong')), [0, 0, 3000], [1, 0, 0])), b = m.member(id), P = -1e4;
  // the load along the way the bar comes from at its end: square to the tangent at the held end
  const r = run(m, { supports: [{ at: b.start, fix: FIX }], cases: only([{ type: 'node', at: b.end, F: [0, 0, P, 0, 0, 0] }]) }), s = secOf(r), L = along(r, id);
  // the bend's outside is up: it goes down. At its end it points down, so the load is along it: M = P R (1 - cos f') from the tip
  const EI = s.E * s.Iy, EA = s.E * s.A;
  near(most(L, 'My'), Math.abs(P) * R0 * Math.sign(most(L, 'My')), TOL, 'the moment at the held end is P R'); near(Math.abs(L[0].Vz), Math.abs(P), TOL, 'its shear is P'); near(L.at(-1).N, -P, TOL, 'the axial force at the tip is P');
  near(move(r, b.end)[2], P * (R0 ** 3 / EI * (3 * Math.PI / 4 - 2) + R0 / EA * Math.PI / 4), TOL, 'how far the tip goes down');
  near(move(r, b.end)[0], P * (R0 ** 3 / EI - R0 / EA) / 2, TOL, 'and across');
}

console.log('a ring pulled at two ends of a diameter');
{
  const { m, out } = model((tx) => [put(tx, S, runs(bend(R0, 180, 'strong')), [-R0, 0, 9000], [0, 0, 1], { up: [-1, 0, 0] }), put(tx, S, runs(bend(R0, 180, 'strong')), [R0, 0, 9000], [0, 0, -1], { up: [1, 0, 0] })]), [a, b] = out.map((i) => m.member(i));
  ok(Math.hypot(...a.end.map((v, i) => v - b.start[i])) < 0.01, 'two halves that close');
  const P = 2e4, top = [0, 0, 9000 + R0], foot = [0, 0, 9000 - R0];
  const r = run(m, { supports: [{ at: foot, fix: FIX.map((v, i) => i !== 2 || true) }], cases: only([{ type: 'node', at: top, F: [0, 0, P, 0, 0, 0] }]) }), s = secOf(r), L = [...along(r, out[0]), ...along(r, out[1])], EI = s.E * s.Iy, EA = s.E * s.A;
  // thin ring with its axial stiffness: M under the load = PR/pi (1 + nothing of the axial force for a ring whose bars meet at both loads)
  const at = (q) => L.filter((x) => x.p && Math.hypot(...x.p.map((v, i) => v - q[i])) < 1)[0];
  near(Math.abs(at(top).My), P * R0 / Math.PI, TOL, 'the moment at the load is P R / pi'); near(Math.abs(at([R0, 0, 9000]).My), P * R0 * (0.5 - 1 / Math.PI), TOL, 'at the sides P R (1/2 - 1/pi)'); near(at([R0, 0, 9000]).N, P / 2, TOL, 'half of the pull on each side');
  near(move(r, top)[2], P * R0 ** 3 / EI * (Math.PI / 4 - 2 / Math.PI) + P * R0 / EA * Math.PI / 4, TOL, 'how far it opens');
}

console.log('an arch of half a circle on two pins, a load at its top');
{
  const { m, out: id } = model((tx) => put(tx, S, runs(bend(R0, 180, 'strong')), [0, 0, 0], [0, 0, 1], { up: [-1, 0, 0] })), b = m.member(id), P = 3e4, top = [R0, 0, R0];
  const r = run(m, { supports: [b.start, b.end].map((at) => ({ at, fix: [true, true, true, true, false, true] })), cases: only([{ type: 'node', at: top, F: [0, 0, -P, 0, 0, 0] }]) }), s = secOf(r), L = along(r, id), q = s.Iy / s.A / R0 ** 2;
  // thrust by the least energy of bending and axial force: H = P (1/2 - I/(AR²)·1/2) / (pi/2 (1 + q)) for M = P/2 R (1 - cos f) - H R sin f, N = -(P/2 cos f + H sin f)
  const H = P * (0.5 - q / 2) / (Math.PI / 2 * (1 + q)), k = r.frame.nodes.findIndex((n) => Math.hypot(...n.p) < 0.5);
  near(Math.abs(r.R.reactions[6 * k]), H, TOL, 'the thrust is P / pi'); near(r.R.reactions[6 * k + 2], P / 2, TOL, 'half the load at each foot');
  near(Math.abs(L.reduce((v, x) => (Math.hypot(...(x.p || [1e9, 0, 0]).map((c, i) => c - top[i])) < 1 ? x.My : v), 0)), P * R0 / 2 - H * R0, TOL, 'the moment under the load');
  ok(L.every((x) => Math.abs(x.T) < 1 && Math.abs(x.Vy) < 1e-3), 'nothing goes out of its plane');
}

console.log('a bow girder held at both ends, loaded square to its plane');
for (const [deg, profile] of [[60, S], [180, S], [120, 'HSS8x6x1/4']]) {
  const w = -8, { m, out: id } = model((tx) => put(tx, profile, runs(bend(R0, deg)), [0, 0, 3000], [1, 0, 0])), b = m.member(id), W = Sp.lineOfMember(b);
  const r = run(m, { supports: [b.start, b.end].map((at) => ({ at, fix: FIX })), cases: only([{ type: 'udl', member: id, dir: 'Z', w }]) }), s = secOf(r), L = along(r, id), h = deg * Math.PI / 360, q = s.E * s.Iy / (s.G * s.J), wR = -w * R0 ** 2;
  // M0 (∫cos² + q ∫sin²) = wR² (∫(1 - cos) cos + q ∫(f - sin) sin)
  const c2 = h / 2 + Math.sin(2 * h) / 4, s2 = h / 2 - Math.sin(2 * h) / 4, M0 = wR * ((Math.sin(h) - c2) + q * (Math.sin(h) - h * Math.cos(h) - s2)) / (c2 + q * s2);
  const mid = L.reduce((v, x) => (Math.abs(x.s - W.dev / 2) < Math.abs(v.s - W.dev / 2) ? x : v));
  near(mid.My, M0, TOL, profile + ' ' + deg + ': the moment in its middle'); near(L[0].My, M0 * Math.cos(h) - wR * (1 - Math.cos(h)), TOL, 'the moment at its ends'); near(Math.abs(L[0].T), Math.abs(M0 * Math.sin(h) - wR * (h - Math.sin(h))), TOL, 'the twist at its ends');
  near(Math.abs(L[0].Vz), -w * W.dev / 2, 1e-6, 'half of the whole load at each end, by its true length'); near(r.R.reacted[2], -w * W.dev, 1e-7, 'and nothing lost'); ok(Math.abs(mid.T) < 1e-3 * wR, 'no twist in the middle');
  // by the unit load in the middle: m = -R sin f / 2, t = -R (1 - cos f) / 2 ... both halves, with the unit case's own M0 left out because the true state is compatible with it
  const n = 2000, simpson = (f) => { let v = 0; for (let i = 0; i <= n; i++) v += f(h * i / n) * (i === 0 || i === n ? 1 : i % 2 ? 4 : 2); return v * h / n / 3; };
  const d = 2 * simpson((f) => ((M0 * Math.cos(f) - wR * (1 - Math.cos(f))) * (-R0 * Math.sin(f) / 2) / (s.E * s.Iy) + (M0 * Math.sin(f) - wR * (f - Math.sin(f))) * (-R0 * (1 - Math.cos(f)) / 2) / (s.G * s.J)) * R0);
  near(Math.abs(mid.dz), Math.abs(d), TOL, 'how far its middle goes down');
}

/** A bar along any line, fixed at both ends, under w a mm (world Z): its end taken off and held again. → the forces the end 0 puts on it. */
function sixForces(W, s, w, N = 1200) {
  const pts = Array.from({ length: N + 1 }, (_, i) => W.at(W.dev * i / N)), h = W.dev / N, cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], O = pts[0].p, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  // actions in the section at each place: of the load on the part before it, and of each unit force at the start
  const load = []; let W0 = 0, mom = [0, 0, 0];
  pts.forEach((q, i) => { if (i) { const a = pts[i - 1].p, c = q.p.map((v, k) => (v + a[k]) / 2); W0 += w * h; mom = mom.map((v, k) => v + cr(c, [0, 0, w * h])[k]); } load.push([[0, 0, W0], mom.map((v, k) => v - cr(q.p, [0, 0, W0])[k])]); });
  const own = (q, [f, g]) => [dot(f, q.x), dot(g, q.x), dot(g, q.u), dot(g, q.v)], C = [1 / (s.E * s.A), 1 / (s.G * s.J), 1 / (s.E * s.Iy), 1 / (s.E * s.Iz)];
  const units = Array.from({ length: 6 }, (_, k) => { const e = [0, 1, 2].map((i) => (i === k % 3 ? 1 : 0)); return pts.map((q) => own(q, k < 3 ? [e, cr(O.map((v, i) => v - q.p[i]), e)] : [[0, 0, 0], e])); });
  const L0 = pts.map((q, i) => own(q, load[i])), sum = (a, b) => { let v = 0; for (let i = 0; i <= N; i++) { let e = 0; for (let k = 0; k < 4; k++) e += a[i][k] * b[i][k] * C[k]; v += e * (i === 0 || i === N ? 1 : i % 2 ? 4 : 2); } return v * h / 3; };
  const M = units.map((a, i) => [...units.map((b) => sum(a, b)), -sum(a, L0)]);
  for (let c = 0; c < 6; c++) { let p = c; for (let r = c; r < 6; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r; [M[c], M[p]] = [M[p], M[c]]; for (let r = 0; r < 6; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k < 7; k++) M[r][k] -= f * M[c][k]; } }
  const X = M.map((r, i) => r[6] / r[i]);
  return { X, at: (i) => L0[i].map((v, k) => -(v + units.reduce((t, u, j) => t + u[i][k] * X[j], 0))), pts };
}

console.log('a helical girder held at both ends');
for (const [profile, R, turn, H, axis] of [['HSS12x4x3/8', 1500, 180, 3000, 'weak'], ['HSS12x4x3/8', 1200, -270, 3300, 'weak'], ['W12x26', 4000, 90, 2000, 'weak'], ['HSS6.000x0.500', 2000, 400, 5000, 'strong']]) {
  const c = { kind: 'helix', R, turn, H, axis, side: 1 }, w = -5, { m, out: id } = model((tx) => put(tx, profile, c, [0, 0, 0], [1, 0, 0])), b = m.member(id), W = Sp.lineOfMember(b), name = profile + ' ' + turn + ' ';
  const r = run(m, { supports: [b.start, b.end].map((at) => ({ at, fix: FIX })), cases: only([{ type: 'udl', member: id, dir: 'Z', w }]) }), s = secOf(r), E = sixForces(W, s, w), L = along(r, id, 2), k = r.frame.nodes.findIndex((n) => Math.hypot(...n.p.map((v, i) => v - b.start[i])) < 0.5);
  const big = [Math.max(...E.X.slice(0, 3).map(Math.abs)), Math.max(...E.X.slice(3).map(Math.abs))]; let off = [0, 0];
  E.X.forEach((v, i) => { off[i < 3 ? 0 : 1] = Math.max(off[i < 3 ? 0 : 1], Math.abs(r.R.reactions[6 * k + i] - v) / big[i < 3 ? 0 : 1]); });
  ok(off[0] < TOL && off[1] < TOL, name + 'the six reactions: off by ' + off.map((v) => (100 * v).toFixed(3) + ' %').join(', ')); near(r.R.reacted[2], -w * W.dev, 1e-7, name + 'the whole load');
  // along it: N, T, My, Mz in the section's own axes
  let worst = [0, 0, 0, 0]; const peak = [0, 0, 0, 0]; const exact = E.pts.map((_, i) => E.at(i)); for (const e of exact) e.forEach((v, i) => { peak[i] = Math.max(peak[i], Math.abs(v)); });
  const N = E.pts.length - 1, M = Math.max(...peak.slice(1)); for (const q of L) { const x = q.s / W.dev * N, i = Math.min(N - 1, Math.floor(x)), e = exact[i].map((v, j) => v + (exact[i + 1][j] - v) * (x - i)); [q.N, q.T, -q.My, q.Mz].forEach((v, j) => { worst[j] = Math.max(worst[j], Math.abs(v - e[j]) / (j ? M : peak[0])); }); }
  ok(worst.every((v) => v < TOL), name + 'N, T, My, Mz everywhere along it: off by ' + worst.map((v) => (100 * v).toFixed(3) + ' %').join(', '));
}

console.log('what meets a rolled member along it, loads on it, and the member of one arc of old');
{
  // a semicircle in plan at 4 m, a column under each end and one under its crown; a beam from the crown; a brace half way
  const { m, out: o } = model((tx) => {
    const r = put(tx, S, runs(bend(R0, 180)), [0, 0, 4000], [0, -1, 0]), b = tx.s.members.find((x) => x.id === r), W = Sp.lineOfMember(b), foot = (p) => tx.addMember({ type: 'column', profile: 'W8x31', material: 'A992', start: [p[0], p[1], 0], end: p });
    const mid = W.at(W.dev / 2).p, q = W.at(W.dev / 4).p, away = W.at(W.dev / 4).u;
    return { r, cols: [foot(b.start), foot(b.end), foot(mid)], beam: tx.addMember({ type: 'beam', profile: 'W12x26', material: 'A992', start: mid, end: [mid[0], mid[1] + 1, mid[2]].map((v, i) => (i === 1 ? 9000 : v)) }), far: tx.addMember({ type: 'beam', profile: 'W12x26', material: 'A992', start: q.map((v, i) => v + away[i] * 3000), end: q }), q, mid };
  });
  const W = Sp.lineOfMember(m.member(o.r)), r = run(m, { cases: only([{ type: 'udl', member: o.r, dir: 'Z', w: -5 }, { type: 'point', member: o.r, dir: 'Z', P: -1e4, a: W.dev / 8 }], 1) }), mm = r.frame.model.members, own = r.frame.parts.get(o.r);
  const node = (p) => { const i = r.frame.nodes.findIndex((n) => Math.hypot(...n.p.map((v, k) => v - p[k])) < 1); return r.frame.nodes[i]?.id; }, ends = new Set(own.flatMap((q) => [mm[q.k].i, mm[q.k].j]));
  ok(ends.has(node(o.mid)) && ends.has(node(o.q)), 'a node of it where the column and the beam meet it'); ok(mm.some((x) => x.from.part === o.far && [x.i, x.j].includes(node(o.q))) && mm.some((x) => x.from.part === o.cols[2] && [x.i, x.j].includes(node(o.mid))), 'and theirs is the same one');
  ok(new Set(own.map((q) => mm[q.k].bent)).size === 3, 'three stretches between its joints'); near(own.at(-1).s1, W.dev, 1e-9, 'its parts are along its true length'); near(own[0].s0 + own.reduce((a, q) => a + q.s1 - q.s0, 0), W.dev, 1e-9, 'with no gap');
  const wSteel = r.frame.model.members.reduce((a, x, k) => a + 7850e-9 * 9.80665 * r.frame.model.sections.find((q) => q.id === x.section).A * (x.arc?.ds ?? r.sol.prep.mem[k].ax.L), 0);
  near(r.R.reacted[2], 5 * W.dev + 1e4 + wSteel, 1e-7, 'line load and own weight by the true length'); near(r.R.reacted[3], -r.R.applied[3], 1e-6, 'moments in balance'); near(r.R.reacted[4], -r.R.applied[4], 1e-6, 'about both axes');
  const L = along(r, o.r, 8), before = L.filter((x) => x.s < W.dev / 8 - 1).at(-1), jump = L.find((x) => x.s > W.dev / 8 + 1).Vz - before.Vz; ok(Math.abs(Math.abs(jump) - 1e4) < 400, 'the point load at its place along the line: the shear jumps by it there: ' + jump);
  ok(!r.frame.lost.length && JSON.stringify(r.frame.warnings) === JSON.stringify([{ code: 'free-end', id: 'm5, m6' }]), 'nothing lost: ' + JSON.stringify([r.frame.lost, r.frame.warnings]));
  // outputs: one row a stretch, no inner nodes, the table along the curve; the picture on the line
  const D = reportData(r.frame.model, r.sol), T = reportTables(D, I18n.t, { model: r.frame.model }), rows = D.sets[0].members.filter((x) => x.ref === (m.member(o.r).name || o.r)); ok(rows.length === 3 && Math.abs(rows.reduce((a, x) => a + x.L, 0) - W.dev) < 1e-6, 'three rows, as long as it is');
  const P = partResults(r.frame.parts, r.sol, 'case:c', r.frame.model).get(o.r).ext, best = Math.max(...L.map((x) => Math.abs(x.My))); near(Math.max(...rows.map((x) => x.ext.My.abs)), P.My.abs, 1e-3, 'the report and the screen agree'); near(P.My.abs, best, 1e-3, 'and are the largest there is');
  ok(T.some((x) => /curv/i.test(x.title) && x.rows.length >= 27) && !T.some((x) => x.rows.some((q) => /^m.*-\d+$/.test(String(q[0])) && q.length === 7)), 'actions along the curve listed, its inner nodes not');
  const g = resultGeometry(r.sol, 'case:c', { mode: 'N' }), g0 = resultGeometry(r.sol, 'case:c', { mode: 'deflected', scale: 1e-9 }), off = []; for (let k = 0; k < g0.lines.length; k += 3) { const p = g0.lines.slice(k, k + 3), h = W.nearest(p); if (p[2] > 3999 && Math.hypot(p[0], p[1] - 0) >= 0 && h.d < 60) off.push(h.d); }
  ok(off.length > 200 && Math.max(...off) < 0.05, 'drawn on the true line: off by ' + Math.max(...off)); ok(g.labels.length <= r.frame.parts.size + 5, 'and not a number for every piece: ' + g.labels.length);
  ok(checkFrame(r.frame.model, { ...r.sol, results: { ...r.sol.results, 'combo:x': r.R } }, { code: 'asce-aisc', grade: 'A992' }).ok === false, 'no combination, no check');
  // the straight check does not judge it
  const a2 = settings({ cases: only([{ type: 'udl', member: o.r, dir: 'Z', w: -5 }], 1), combos: [{ id: 'k', name: 'k', limit: 'strength', clause: 'x', factors: [{ case: 'c', f: 1.4 }] }] }), r2 = A.analyse(m.state, a2), C = checkFrame(r2.frame.model, r2.sol, { code: 'asce-aisc', grade: 'A992' }), its = r2.frame.parts.get(o.r).map((q) => C.members[q.k]);
  ok(C.ok && its.every((x) => x.status === 'not-checked' && x.why === 'curved') && C.counts.notChecked === 3, 'the check of straight members leaves it, and counts it as not checked: ' + C.counts.notChecked);
}
{
  // one arc of curve.js: positions on the chord, sizes by the true length
  const { m, out: id } = model((tx) => tx.addMember({ type: 'beam', profile: S, material: 'A992', start: [0, 0, 3000], end: [8000, 0, 3000], curve: { rise: 1200, axis: 'strong' } })), b = m.member(id), W = Sp.lineOfMember(b), sup = [b.start, b.end].map((at) => ({ at, fix: PIN }));
  ok(A.analysedLength(m.state, id) === W.dev && A.analysedLength(m.state, id, true) === 8000, 'as long as its arc, places on its chord');
  const r = run(m, { supports: [{ at: b.start, fix: FIX }, { at: b.end, fix: FIX }], cases: only([{ type: 'point', member: id, dir: 'Z', P: -1e4, a: 2000 }]) }), L = along(r, id, 6), i = L.findIndex((x, k) => k && Math.abs(x.Vz - L[k - 1].Vz) + Math.abs(x.N - L[k - 1].N) > 3000), p = W.at(L[i].s).p; ok(Math.abs(p[0] - 2000) < 1, 'a load 2 m from its start on the chord is over that place: ' + p[0]);
  const r2 = run(m, { supports: sup.map((x) => ({ ...x, fix: FIX })), cases: only([{ type: 'udl', member: id, dir: 'Z', w: -5 }]) }); near(r2.R.reacted[2], 5 * W.dev, 1e-7, 'a line load is a millimeter of steel'); const r3 = run(m, { supports: sup.map((x) => ({ ...x, fix: FIX })), cases: only([{ type: 'udl', member: id, dir: 'Z', w: -5, a: 0, b: 4000 }]) }); near(r3.R.reacted[2], 2.5 * W.dev, 1e-7, 'half of it, half of the load');
  const r4 = run(m, { supports: sup.map((x) => ({ ...x, fix: FIX })), cases: only([{ type: 'total', members: [id], dir: 'Z', F: -9e3, share: 'length' }, { type: 'point', member: id, dir: 'Z', P: 1, a: 8100 }]) }); near(r4.R.reacted[2], 9e3, 1e-7, 'a total load stays whole'); ok(r4.frame.lost.length === 1 && r4.frame.lost[0].kind === 'beyond' && r4.frame.lost[0].L === 8000, 'a place past its end is said');
}

console.log('how it bends: its own deflection, second order, the file of a frame');
{
  const w = -6, { m, out: id } = model((tx) => put(tx, S, runs({ L: 1500 }, bend(R0, 70, 'strong'), { L: 1500 }), [0, 0, 3000], [1, 0, 0])), b = m.member(id), sup = [{ at: b.start, fix: FIX }], r = run(m, { supports: sup, cases: only([{ type: 'udl', member: id, dir: 'Z', w }]) }), d = partResults(r.frame.parts, r.sol, 'case:c', r.frame.model).get(id).ext.defl, tip = move(r, b.end);
  near(d.value, Math.hypot(...tip.slice(0, 3)), 1e-6, 'a free end: as much as it moves'); near(d.L, Math.hypot(...b.end.map((v, i) => v - b.start[i])), 0.01, 'over its reach');
  const r2 = run(m, { supports: [b.start, b.end].map((at) => ({ at, fix: FIX })), cases: only([{ type: 'udl', member: id, dir: 'Z', w }]) }), s2 = solveFrame(r2.frame.model, { secondOrder: true }), e2 = s2.results['case:c'], x = along(r2, id, 2);
  ok(s2.ok && e2.second.converged && e2.second.amplification >= 1 && e2.second.amplification < 1.05, 'second order settles: ' + e2.second?.amplification); near(e2.reacted[2], r2.R.reacted[2], 1e-6, 'with the same load'); ok(x.length > 60, 'along all of it');
  // the same model through its text; one that lies about its arc
  const text = JSON.parse(JSON.stringify(r2.frame.model)), again = cleanFrame(text); ok(!again.warnings.length && frameHash(again.model) === frameHash(r2.frame.model), 'the frame through its file'); const k = text.members.findIndex((q) => q.arc);
  for (const bad of [{ ds: 1e9 }, { k: 'x' }, { x: [1, 2] }, { n: [0, 0, 1, 1] }, { tau: NaN }, { y: null }, { ds: 9000 }]) { const j = structuredClone(text); Object.assign(j.members[k].arc, bad); const c = cleanFrame(j); ok(c.warnings.some((q) => q.code === 'bad-arc') && !c.model.members[k].arc && solveFrame(c.model).ok, 'a false arc is left out and said: ' + JSON.stringify(bad)); }
  { const arrays = frameArrays(r2.frame.model); near(arrays.cases[0].memberLoads.reduce((a, q) => { const e = r2.sol.prep.mem[q[0] - 1]; return a + q[3] * ((q[6] || e.ax.L) - q[5]); }, 0), w * Sp.lineOfMember(b).dev, 1e-6, 'the CraftScript copy has the whole load'); }
}
{
  // a straight model gives the very same frame as before it could tell a rolled member: nothing of this in it
  const { m } = model((tx) => { tx.addMember({ type: 'column', profile: 'W8x31', material: 'A992', start: [0, 0, 0], end: [0, 0, 4000] }); tx.addMember({ type: 'beam', profile: S, material: 'A992', start: [0, 0, 4000], end: [6000, 0, 4000] }); }), r = A.frameOf(m.state, settings({ cases: only([], 1) }));
  ok(!/arc|bent/.test(JSON.stringify(r.model)) && r.bent.size === 0 && !r.notes.some((n) => /curved/.test(n.key)), 'nothing new in a straight model');
}
console.log('welds: a rolled member is one piece');
{
  const { jointWelds } = await load('frame/frame-members.js'), { m, out: id } = model((tx) => put(tx, S, runs(bend(R0, 90)), [0, 0, 3000], [1, 0, 0])), b = m.member(id);
  const r = run(m, { supports: [b.start, b.end].map((at) => ({ at, fix: FIX })), cases: only([{ type: 'udl', member: id, dir: 'Z', w: -5 }]) }), w = jointWelds(r.frame.model), parts = r.frame.parts.get(id);
  ok(w.length === 2 && w[0].end === 'i' && w[1].end === 'j' && w[1].member === r.frame.model.members[parts.at(-1).k].id, 'welds at its two ends only: ' + w.length);
}

console.log(pass + ' passed, ' + fail + ' failed'); if (fail) process.exit(1);
