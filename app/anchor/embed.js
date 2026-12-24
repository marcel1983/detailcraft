/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — limit state ids, reasons and symbols */
/**
 * anchor/embed.js — a plate cast into concrete with headed studs (conn-embed.js): its shear tab or its weld by the recipes of a shear tab and of a base plate (aisc/kinds.js),
 * the plate bent between its studs and what is welded on it, and the studs in the concrete to ACI 318 chapter 17. No DOM. N, mm, MPa.
 *
 *   spread({ pts, F, x0, x1, y0, y1 }) → [{ N, v: [vx, vy] }]      each stud's pull and shear. pts [[x, y]] from the plate's middle, x to the right and y up as one looks
 *                                       at the plate; F { N (out), Vx, Vy, Mx (pulls at the top), My (pulls at the right), T (turns y towards x) } at the plate's back;
 *                                       x0 … y1: the outline of what is welded on
 *   embedTo(C, D, { F, P, pl, seams }) puts the plate's and the studs' rows
 *
 * How a moment is shared: while every stud stays pulled, as on a stiff plate; else the plate turns about the edge of what is welded on it, where it presses, and each stud is
 * pulled by how far it is from there. The plate also presses farther out, so the arm is never taken longer than it is. Moments both ways are put one on the other.
 *
 * The studs are type B of AWS D1.1: fu 448 MPa (65 ksi) and fy 350 MPa, a ductile steel to ACI 318. Their depth is from the plate's back to the head's bearing side; the plate's thickness is not counted.
 */
import { add, sub, mul, dot, cross } from '../geom.js';
import { S, YIELD, rowMaker } from '../aisc/strength.js';
import { steel } from '../aisc/joints.js';
import { allParams } from '../conn-kinds.js';
import { STUD_HEADS } from '../studs.js';
import { typedHost, common, full } from './host.js';
import { anchorRows, sizeRows } from './group.js';

const FEW = 1, FY = 350, FU = 448;

export function spread({ pts, F, x0, x1, y0, y1 }) {
  const n = pts.length, sum = (f) => pts.reduce((s, p) => s + f(p), 0), Ix = sum((p) => p[0] ** 2), Iy = sum((p) => p[1] ** 2), J = Ix + Iy;
  const even = pts.map(([x, y]) => F.N / n + (Iy ? F.Mx * y / Iy : 0) + (Ix ? F.My * x / Ix : 0)), bare = (!Iy && Math.abs(F.Mx) > 1000) || (!Ix && Math.abs(F.My) > 1000);
  let pull = even, press = false;
  if (bare || Math.min(...even) < -1e-6) {
    press = true; const turn = (M, k, lo, hi) => {   // about the edge that presses; N goes with it where both turn it over
      if (Math.abs(M) < 1) return null; const s = Math.sign(M), at = s > 0 ? lo : hi, arm = pts.map((p) => Math.max(0, s * (p[k] - at))), I = arm.reduce((q, a) => q + a * a, 0); return { need: (N) => Math.abs(M) + N * s * -at, arm, I };
    };
    const a = turn(F.Mx, 1, y0, y1), b = turn(F.My, 0, x0, x1), out = pts.map(() => 0); let N = F.N;
    if ([a, b].some((q) => q && !(q.I > 0))) return null;   // no stud on the side that is pulled
    for (const q of [a, b]) if (q) { const m = q.need(N); N = 0; if (m > 0) q.arm.forEach((r, i) => { out[i] += m * r / q.I; }); }
    if (N > 0) out.forEach((_, i) => { out[i] += N / n; });
    pull = out.map((v, i) => (F.N > FEW ? Math.max(v, even[i], 0) : v));   // pulled and turned: neither picture is counted on alone
  }
  return pts.map(([x, y], i) => ({ N: Math.max(0, pull[i]), v: [F.Vx / n + (J ? F.T * y / J : 0), F.Vy / n - (J ? F.T * x / J : 0)], press }));
}

/** F: the force on the plate at P (model axes). seams: the lines of the weld on the plate, and `half` of what is welded there. */
export function embedTo(C, D, { F, P, M = [0, 0, 0], pl, seams }) {
  const R = C.R, anc = D.design.anc, p = allParams(D.conn), st = D.built.studs?.get(pl.id), part = pl.part; if (!st) return R.open('anchorConcrete', 'studs', '', 'not-built');
  const f = part.frame, n = mul(f.v, -1), up = f.x, right = cross(up, n), T = pl.prof.t, mid = add(add(f.o, mul(f.x, part.length / 2)), mul(f.v, T / 2)), pt = (q) => { const r = sub(q, mid); return [dot(r, right), dot(r, up)]; };   // mid: the middle of the plate's back
  const pts = st.at.map((a) => pt(add(add(f.o, mul(f.x, a.x)), mul(f.u, a.u)))), m = add(cross(sub(P, mid), F), M), load = { N: dot(F, n), Vx: dot(F, right), Vy: dot(F, up), Mx: dot(m, right), My: -dot(m, up), T: -dot(m, n) };
  const lines = seams.lines.map((l) => l.map(pt)), xs = lines.flat().map((q) => q[0]), ys = lines.flat().map((q) => q[1]), box = { x0: Math.min(...xs) - seams.half, x1: Math.max(...xs) + seams.half, y0: Math.min(...ys) - (seams.end || 0), y1: Math.max(...ys) + (seams.end || 0) };
  const at = spread({ pts, F: load, ...box }), any = [load.N, load.Vx, load.Vy].some((v) => Math.abs(v) > FEW) || [load.Mx, load.My].some((v) => Math.abs(v) > 1000);
  if (any && !at) R.open('anchorConcrete', 'studs', '', 'embed-forces');
  if (any && at) { C.say('embed-press'); if (load.N < -FEW) R.open('concreteBearing', 'concrete', 'J8-1', 'embed-push'); bend(); }
  concrete();

  // the plate: each pulled stud bends it to the nearest line of the weld, over what a 45° spread gives, no more than its share between its neighbors and to the edge
  function bend() {
    const s = steel(C, pl.id, 'embed'); if (!s) return; let worst = null; const W = pl.prof.b / 2, H = part.length / 2;
    pts.forEach(([x, y], i) => {
      const N = at[i].N; if (N <= FEW) return; let q = null;
      for (const [a, b] of lines) { const d = [b[0] - a[0], b[1] - a[1]], L2 = d[0] ** 2 + d[1] ** 2 || 1, k = Math.max(0, Math.min(1, ((x - a[0]) * d[0] + (y - a[1]) * d[1]) / L2)), c = [x - a[0] - k * d[0], y - a[1] - k * d[1]], l = Math.hypot(...c); if (!q || l < q.l) q = { l, c }; }
      const arm = q.l - seams.half; if (arm <= 0) return; const k = Math.abs(q.c[0]) >= Math.abs(q.c[1]) ? 1 : 0, mine = [x, y][k], edge = k ? H : W, side = (s2) => { let r = Math.min(arm, edge - s2 * mine); pts.forEach((o, j) => { if (j !== i && at[j].N > FEW && s2 * (o[k] - mine) > 0.5 && Math.sign(o[1 - k]) === Math.sign([x, y][1 - k])) r = Math.min(r, s2 * (o[k] - mine) / 2); }); return Math.max(0, r); };
      const b = side(1) + side(-1), Mn = s.fy * b * T * T / 4, r = N * arm / (Mn || 1e-9); if (!worst || r > worst.r) worst = { r, Mn, b, arm, N };
    });
    if (worst) R.add('plateBending', 'embed', S('F11-1', worst.Mn, ...YIELD, [['F_y', s.fy, 'MPa'], ['t', T, 'mm'], ['b_{eff}', worst.b, 'mm'], ['\\ell', worst.arm, 'mm'], ['T', worst.N, 'N']]), worst.N * worst.arm, { unit: 'Nmm', note: 'worst-stud' });
  }

  function concrete() {
    if (!anc) { R.open('anchorConcrete', 'studs', '', 'aci'); return; } if (C.method === 'ASD') { R.open('anchorConcrete', 'studs', '', 'aci-asd'); return; }
    const h = typedHost(anc, null, 50), d = st.spec.d, head = STUD_HEADS[d]; if (h.why) { R.open('anchorConcrete', 'studs', '', h.why); return; }
    const barN = anc.barN && full(anc.barN, ['bar', 'legs', 'at', 'top', 'deep', 'fy']), barV = anc.barV && full(anc.barV, ['bar', 'legs', 'long', 'fy']); if ((anc.barN && !barN) || (anc.barV && !barV)) R.open('aciBarN', 'concrete', 'ACI 318 17.5.2.1', 'aci-bar-said');
    const one = { kind: 'stud', d, hef: st.spec.length - head.T, below: head.T + T, wide: head.D, Ase: Math.PI / 4 * d * d, Abrg: Math.PI / 4 * (head.D ** 2 - d * d), eh: 0, fya: FY, fu: FU, ductile: true, post: null }, inp = { ...common(anc, h), ...one, stiff: T >= Math.max(9.5, d / 2), grout: false, gone: false, barN, barV, comp: null }, rods = pts.map(([x, y], i) => ({ x, y, N: any && at ? at[i].N : 0, v: any && at ? at[i].v : [0, 0] }));
    C.say('aci-confirm'); C.say('embed-studs'); if (inp.stiff && any && at && h.none.length < 4) C.say('embed-coef'); C.say('aci-typed'); if (h.none.length) C.say('embed-no-edge'); if (!anc.un) C.say('aci-cracked'); if (!h.saidCover) C.say('aci-cover', { mm: { c: h.cover } }); if (anc.barN || anc.barV) C.say('aci-bars'); if (anc.seis) C.say('aci-seis-confirm');
    const R1 = rowMaker('LRFD'); sizeRows(R1, { ...inp, rods });
    const got = any && at ? anchorRows(R1, { ...inp, rods }) : null; R.rows.push(...R1.rows.map((r) => ({ ...r, ...(r.place === 'anchors' ? { place: 'studs' } : {}), ...(r.note === 'worst-bolt' ? { note: 'worst-stud' } : /^aci-(edge|both)-/.test(r.note || '') ? { note: r.note + '-w' } : {}) })));
    C.anchor = { host: { edges: h.edges, ha: h.ha, from: 'typed' }, a: { d, hef: one.hef, kind: 'stud', wide: head.D }, turn: 0, plate: { N: pl.prof.b, B: part.length }, wall: true, ...(got ? { boxes: got.boxes, hef: got.h, runs: got.runs, edge: got.edge, rods: got.rods, top: Math.max(0, ...R1.rows.map((q) => q.ratio || 0)) } : {}) };
  }
}
export const embedMiddle = (part) => add(add(part.frame.o, mul(part.frame.x, part.length / 2)), mul(part.frame.v, -part.profile.t / 2));   // on the face of the concrete
