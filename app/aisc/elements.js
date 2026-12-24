/* SPDX-License-Identifier: Apache-2.0 */
/**
 * aisc/elements.js — the pieces of a connection and the parts of the members it holds: ANSI/AISC 360-22 J4, F11, E3, and Part 9 of the AISC Manual.
 * No DOM. N, mm, MPa, N·mm.
 *
 *   grossShear, netShear, grossTension, netTension({ A, fy | fu, U }) → S
 *   compression({ A, r, Lc, fy }) → S       J4-6 up to Lc/r = 25, else E3
 *   plateBending({ t, d, Lb, Cb, fy }) → S  F11: a flat bar on edge; netBending({ Znet, fu }) → S (Manual Eq. 9-8)
 *   across(shape, holes, u) → what a force along u meets on a plate of any outline: bolt lines, the rows, the net width behind them (staggered as well)
 *   blockPaths(shape, holes, u, { t, fy, fu, nonuniform }) → [S & { path }] every block shear path that takes all the bolts out (J4-5), the weakest first
 *   coped({ d, tw, bf, tf, top: { c, dc }, bottom, fy }) → S            the web of a coped beam in bending (Manual Eqs. 9-10 to 9-22)
 *   shape: { edges: [[a, b]], shut?, long? } free edges only, in the holes' own plane (shut, long: describe.js shapeOf); holes: [{ x, y, d, slot? }]
 */
import { S, E, IN, RUPTURE, YIELD, SHEAR } from './strength.js';

const HOLE = IN / 16;   // B4.3b: a hole counts 1/16 in. wider than it is
export const netHole = (h) => h.d + HOLE;
export const grossShear = ({ A, fy }) => S('J4-3', 0.6 * fy * A, ...SHEAR, [['F_y', fy, 'MPa'], ['A_{gv}', A, 'mm2']]);
export const netShear = ({ A, fu }) => S('J4-4', 0.6 * fu * A, ...RUPTURE, [['F_u', fu, 'MPa'], ['A_{nv}', A, 'mm2']]);
export const grossTension = ({ A, fy }) => S('J4-1', fy * A, ...YIELD, [['F_y', fy, 'MPa'], ['A_g', A, 'mm2']]);
export const netTension = ({ A, fu, U = 1, eq = 'J4-2' }) => S(eq, fu * A * U, ...RUPTURE, [['F_u', fu, 'MPa'], ['A_n', A, 'mm2'], ['U', U, '']]);

/** The critical stress of a member in compression, E3. */
export function criticalStress(fy, slender) { const Fe = Math.PI ** 2 * E / slender ** 2; return fy / Fe <= 2.25 ? 0.658 ** (fy / Fe) * fy : 0.877 * Fe; }
export function compression({ A, r, Lc, fy, extra = [] }) {
  const s = Lc / r, inputs = [['F_y', fy, 'MPa'], ['A_g', A, 'mm2'], ['L_c', Lc, 'mm'], ['L_c/r', s, ''], ...extra];
  if (s <= 25) return S('J4-6', fy * A, ...YIELD, inputs);
  const F = criticalStress(fy, s); return S(fy / (Math.PI ** 2 * E / s ** 2) <= 2.25 ? 'E3-1, E3-2' : 'E3-1, E3-3', F * A, ...YIELD, [...inputs, ['F_{n}', F, 'MPa']]);
}

export function plateBending({ t, d, Lb = 0, Cb = 1, fy }) {
  const Z = t * d * d / 4, Sx = t * d * d / 6, Mp = Math.min(fy * Z, 1.5 * fy * Sx), k = Lb * d / (t * t), inputs = [['t', t, 'mm'], ['d', d, 'mm'], ['F_y', fy, 'MPa'], ['L_b', Lb, 'mm'], ['C_b', Cb, '']];
  if (k <= 0.08 * E / fy) return S('F11-1', Mp, ...YIELD, inputs);
  if (k <= 1.9 * E / fy) { const M = Math.min(Mp, Cb * (1.52 - 0.274 * k * fy / E) * fy * Sx); return S(M < Mp ? 'F11-3' : 'F11-1', M, ...YIELD, inputs); }
  const M = Math.min(Mp, 1.9 * E * Cb / k * Sx); return S(M < Mp ? 'F11-4' : 'F11-1', M, ...YIELD, inputs);
}
export const netBending = ({ Znet, fu }) => S('M 9-8', fu * Znet, ...RUPTURE, [['F_u', fu, 'MPa'], ['Z_{net}', Znet, 'mm3']]);
/** The plastic modulus of a bar t thick from y = lo to hi, less its holes [{ y, w }] (w the width taken out). */
export function netModulus(t, lo, hi, holes) {
  // its own middle by area, then Σ |y| dA
  const cuts = [[lo, hi, 1], ...holes.map((h) => [Math.max(lo, h.y - h.w / 2), Math.min(hi, h.y + h.w / 2), -1]).filter(([a, b]) => b > a)];
  const under = (y) => cuts.reduce((s, [a, b, k]) => s + k * Math.max(0, Math.min(b, y) - a), 0), all = under(hi);
  let a = lo, b = hi; for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (under(m) < all / 2) a = m; else b = m; }
  const n = (a + b) / 2, mom = (p, q) => (q > p ? (q * q - p * p) / 2 : 0), abs = (p, q) => (q <= n ? mom(n - q, n - p) : p >= n ? mom(p - n, q - n) : mom(0, n - p) + mom(0, q - n));
  return t * cuts.reduce((s, [p, q, k]) => s + k * abs(p, q), 0);
}

// ---- any plate, any pattern
/** From p along u to the first free edge: the distance, or null where none is met. */
export function toEdge(edges, p, u) {
  const n = [-u[1], u[0]]; let best = null;
  for (const [a, b] of edges) {
    const A = [(a[0] - p[0]) * u[0] + (a[1] - p[1]) * u[1], (a[0] - p[0]) * n[0] + (a[1] - p[1]) * n[1]], B = [(b[0] - p[0]) * u[0] + (b[1] - p[1]) * u[1], (b[0] - p[0]) * n[0] + (b[1] - p[1]) * n[1]];
    if (A[1] * B[1] > 0 || Math.abs(A[1] - B[1]) < 1e-9) continue;
    const s = A[0] + (B[0] - A[0]) * A[1] / (A[1] - B[1]);
    if (s > 1e-6 && (best === null || s < best)) best = s;
  }
  return best;
}
const SAME = 1;   // mm: holes in one line
/** The bolt lines along u, from side to side, each with its holes from the back (where the force leaves the group) to the front. */
export function across(shape, holes, u) {
  const L = Math.hypot(...u), d = [u[0] / L, u[1] / L], n = [-d[1], d[0]], q = holes.map((h) => ({ h, s: h.x * d[0] + h.y * d[1], w: h.x * n[0] + h.y * n[1] })).sort((a, b) => a.w - b.w || a.s - b.s), lines = [];
  for (const e of q) { const l = lines[lines.length - 1]; if (l && Math.abs(l.w - e.w) <= SAME) l.q.push(e); else lines.push({ w: e.w, q: [e] }); }
  for (const l of lines) {
    l.q.sort((a, b) => a.s - b.s); const back = l.q[0], front = l.q[l.q.length - 1], e = toEdge(shape.edges, [front.h.x, front.h.y], d);
    // the width a hole takes out along u: a slot in that direction takes its length
    l.gross = e === null ? null : front.s - back.s + e; l.back = back; l.front = front; l.open = e !== null && shape.long > 0 && front.h.x + d[0] * e > 1 && front.h.x + d[0] * e < shape.long - 1;
  }
  // a line of bolts ends in a cope or an access hole and another one meets the flange beside it: the web tears along the flange to that opening. Counted up to the flange, and the tear along it for nothing
  if (shape.shut && lines.some((l) => l.open)) for (const l of lines) if (l.gross === null) { const e = toEdge(shape.shut, [l.front.h.x, l.front.h.y], d); if (e !== null) l.gross = l.front.s - l.back.s + e; }
  const back = Math.min(...lines.map((l) => l.back.s));
  const a = lines[0].back.h, b = lines[lines.length - 1].back.h, left = toEdge(shape.edges, [a.x, a.y], n.map((v) => -v)), right = toEdge(shape.edges, [b.x, b.y], n);
  return { lines, d, n, back, left, right, width: lines[lines.length - 1].w - lines[0].w };
}
/** How much of the plate a hole takes along the direction d (a slot runs its own way). */
const taken = (h, d) => { const run = h.slot?.run || 0; if (!run) return netHole(h); const a = (h.slot.angle || 0) * Math.PI / 180, c = Math.abs(Math.cos(a) * d[0] + Math.sin(a) * d[1]); return netHole(h) + run * c; };
/** The net width of the plate behind the group: the least of every line from side to side through the back holes, with s²/4g for a slanted step. total: its gross width there. */
export function netWidth(A, total) {
  const L = A.lines, m = L.length; let best = Infinity, chain = null;
  for (let mask = 1; mask < 1 << Math.min(m, 12); mask++) {
    const on = L.filter((_, i) => mask >> i & 1); if (!on.some((l) => Math.abs(l.back.s - A.back) <= SAME)) continue;   // it must cut a hole of the last row: the rest have less force
    let w = total; on.forEach((l, i) => { w -= taken(l.back.h, A.n); if (i) { const g = l.w - on[i - 1].w, s = l.back.s - on[i - 1].back.s; if (g > SAME) w += s * s / (4 * g); } });
    if (w < best) { best = w; chain = on.length; }
  }
  return { net: Math.max(0, best), holes: chain };
}
export function blockPaths(shape, holes, u, { t, fy, fu, nonuniform = false }) {
  if (!holes.length) return [];
  const A = across(shape, holes, u), L = A.lines, m = L.length, out = [];
  const shear = (l) => (l.gross === null ? null : { g: l.gross, n: l.gross - l.q.reduce((s, q, i) => s + taken(q.h, A.d) * (i ? 1 : 0.5), 0) }), full = (i, k) => L.slice(i, k + 1).reduce((s, l) => s + taken(l.back.h, A.n), 0);
  /** From line i's back hole to line k's, with s²/4g where they are staggered. */
  const span = (i, k) => { let w = L[k].w - L[i].w; for (let j = i + 1; j <= k; j++) { const s = L[j].back.s - L[j - 1].back.s; w += s * s / (4 * (L[j].w - L[j - 1].w)); } return w; }, half = (i) => full(i, i) / 2;
  const add = (path, sh, ten, lines) => {
    if (sh.some((x) => x === null) || !(ten > -1e-6)) return;
    const Agv = t * sh.reduce((s, x) => s + x.g, 0), Anv = t * Math.max(0, sh.reduce((s, x) => s + x.n, 0)), Ant = t * Math.max(0, ten), Ubs = nonuniform && lines > 1 ? 0.5 : 1;
    const a = 0.6 * fu * Anv, b = 0.6 * fy * Agv;
    out.push(S('J4-5', Math.min(a, b) + Ubs * fu * Ant, ...RUPTURE, [['F_y', fy, 'MPa'], ['F_u', fu, 'MPa'], ['A_{gv}', Agv, 'mm2'], ['A_{nv}', Anv, 'mm2'], ['A_{nt}', Ant, 'mm2'], ['U_{bs}', Ubs, '']], { path }));
  };
  const R = (i) => (A.right === null ? null : span(i, m - 1) + A.right - half(i) - full(i + 1, m - 1)), Lf = (k) => (A.left === null ? null : span(0, k) + A.left - half(k) - full(0, k - 1));
  if (m > 1) add('U', [shear(L[0]), shear(L[m - 1])], span(0, m - 1) - half(0) - half(m - 1) - full(1, m - 2), m);
  if (R(0) !== null) add('L', [shear(L[0])], R(0), m);
  if (Lf(m - 1) !== null) add('L', [shear(L[m - 1])], Lf(m - 1), m);
  for (let i = 0; i + 1 < m; i++) if (Lf(i) !== null && R(i + 1) !== null) add('LL', [shear(L[i]), shear(L[i + 1])], Lf(i) + R(i + 1), 1);   // the two sides tear out, what is between the two lines stays
  return out.sort((a, b) => a.Rn - b.Rn);
}

/** Section moduli of a web with a flange at the bottom (coped at the top), or without (coped at both): no fillets. */
function copedSection({ hc, tw, bf, tf }) {
  if (!tf) return { Sc: tw * hc * hc / 6, Zc: tw * hc * hc / 4 };
  const hw = hc - tf, A = hw * tw + bf * tf, y = (bf * tf * tf / 2 + hw * tw * (tf + hw / 2)) / A, I = bf * tf ** 3 / 12 + bf * tf * (y - tf / 2) ** 2 + tw * hw ** 3 / 12 + hw * tw * (tf + hw / 2 - y) ** 2;
  const half = A / 2, p = bf * tf >= half ? half / bf : tf + (half - bf * tf) / tw;   // the plastic axis from the bottom
  const Z = p <= tf ? bf * p * p / 2 + bf * (tf - p) ** 2 / 2 + hw * tw * (tf - p + hw / 2) : bf * tf * (p - tf / 2) + tw * (p - tf) ** 2 / 2 + tw * (hc - p) ** 2 / 2;
  return { Sc: I / (hc - y), Zc: Z };
}
/** top, bottom: { c, dc } the cope's length and depth, or null. The connection is near the coped edge and the beam is braced there. */
export function coped({ d, tw, bf, tf, top, bottom, fy }) {
  if (top && bottom) {
    const h = d - top.dc - bottom.dc, Lb = bottom.c >= top.c ? top.c : (top.c + bottom.c) / 2, Cb = Math.max(1.84, (bottom.c >= top.c ? 1 : bottom.c / top.c) * (3 + Math.log(Lb / d)) * (1 - top.dc / d)), s = plateBending({ t: tw, d: h, Lb, Cb, fy });
    return { ...s, inputs: [['h_c', h, 'mm'], ...s.inputs.slice(0, 1), ...s.inputs.slice(2)] };
  }
  const one = top || bottom, c = one.c, hc = d - one.dc, { Sc, Zc } = copedSection({ hc, tw, bf, tf }), lam = hc / tw;
  const k = c / hc <= 1 ? 2.2 * (hc / c) ** 1.65 : 2.2 * hc / c, f = c / d <= 1 ? 2 * c / d : Math.min(3, 1 + c / d), k1 = Math.max(1.61, f * k), lp = 0.475 * Math.sqrt(k1 * E / fy), Mp = fy * Zc, My = fy * Sc;
  const [eq, M] = lam <= lp ? ['M 9-10', Mp] : lam <= 2 * lp ? ['M 9-11', Mp - (Mp - My) * (lam / lp - 1)] : ['M 9-12', 0.903 * E * k1 / lam ** 2 * Sc];
  return S(eq, M, ...YIELD, [['c', c, 'mm'], ['h_c', hc, 'mm'], ['t_w', tw, 'mm'], ['S_c', Sc, 'mm3'], ['Z_c', Zc, 'mm3'], ['k_1', k1, ''], ['\\lambda', lam, ''], ['\\lambda_p', lp, '']]);
}
