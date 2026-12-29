/* SPDX-License-Identifier: Apache-2.0 */
import { t } from './i18n.js';
/**
 * shell-flat.js — what it takes to lay out the flat pattern of a formed plate (shell.js) by hand. No DOM. Millimeters, measured from the lower left corner of the
 * pattern's box, the outside of the plate up.
 *   layoutOf(V) → { rows: [{ n, deg | at, a: [x, y], b: [x, y], len, s: [sA, sB] }], fan: { apex, R0, R1, angle, c0, c1 } | null }
 *        rows   numbered lines across the pattern, straight on the formed plate too: from its start edge (a) to its end edge (b), len long; where to roll or to bend
 *               deg: at which angle round the axis; at: how far along the middle of the pattern
 *        fan    of a part of a right cone not cut by a plane: where its arcs have their center, their radii, the angle between its seams and the two chords
 *   flatPoint(V, [x, y]) → from the lower left corner
 *   formedWords(part, key) → what a cutting file says of it, short lines in capitals: the outside, the radius or the turn, its bevels, and that an approximate pattern is one
 */
const lerp = (a, b, k) => a + (b - a) * k, dist = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]);
export const flatPoint = (V, p) => [p[0], p[1] + V.w / 2];

/** The rulings that get a number: the ends, the ends of flat sides, every quarter turn, and between them no more than about 30 degrees. */
function stations(V) {
  const { rec, R, n } = V, out = new Set([0, n]);
  if (rec.kind === 'cone') {
    const step = rec.to - rec.from > 200 ? 30 : rec.to - rec.from > 80 ? 15 : (rec.to - rec.from) / 6;
    if (step >= 15) R.forEach(({ q: { deg, e } }, i) => { if (e === 0 || e === 1 || ((e === undefined || e === null) && Math.abs(deg / step - Math.round(deg / step)) < 1e-6)) out.add(i); });
    else for (let i = 0; i <= n; i++) { const e = R[i].q.e; if (e === 0 || e === 1 || Math.round(n * Math.round(6 * i / n) / 6) === i) out.add(i); }
  } else for (let i = 1; i < 12; i++) out.add(n * i / 12);
  return [...out].sort((a, b) => a - b);
}
export function layoutOf(V) {
  if (V.rim) return discRows(V);
  const { s0, s1 } = V.edges, A0 = s0.sA, A1 = s1.sA, B0 = s0.sB, B1 = s1.sB, half = V.w / 2; let list = stations(V).filter((s) => (s === 0 || s === V.n) || (s > Math.max(A0, B0) + 1e-6 && s < Math.min(A1, B1) - 1e-6)), run = 0, was = null;
  const rows = list.map((s, i) => {
    const sA = i === 0 ? A0 : i === list.length - 1 ? A1 : s, sB = i === 0 ? B0 : i === list.length - 1 ? B1 : s, a = V.flat(sA, 0), b = V.flat(sB, 1), m = [lerp(a[0], b[0], 0.5), lerp(a[1], b[1], 0.5)]; if (was) run += dist(was, m); was = m; const q = V.R[Math.round(s)].q;
    return { n: i + 1, ...(V.rec.kind === 'cone' ? { deg: (((V.rec.over && (i === 0 || i === list.length - 1) ? (i ? V.rec.to : V.rec.from) : q.deg) % 360) + 360) % 360 } : { at: run }), a: [a[0], a[1] + half], b: [b[0], b[1] + half], len: dist(a, b), s: [sA, sB] };
  });
  // two rows in one place say nothing twice (a line that is at the end and at a quarter)
  list = rows.filter((r, i) => !i || dist(r.a, rows[i - 1].a) > 0.05 || dist(r.b, rows[i - 1].b) > 0.05).map((r, i) => ({ ...r, n: i + 1 }));
  return { rows: list, fan: fanOf(V) };
}
/** A disc: lines from its left side to its right one, evenly, no more than 15 degrees between them; the first and the last are its ends, a point each. */
function discRows(V) {
  const lo = V.edges.s0.sA, hi = V.edges.s1.sA, r = V.rec, deg = (s) => (((r.from + (r.to - r.from) * s / V.n) % 360) + 360) % 360, n = Math.max(6, 2 * Math.ceil((r.to - r.from) * (hi - lo) / V.n / 30)), half = V.w / 2;
  return { rows: Array.from({ length: n + 1 }, (_, i) => { const s = lo + (hi - lo) * i / n, [f, g] = V.rim.at(s), a = V.flat(s, f), b = V.flat(s, g); return { n: i + 1, deg: deg(s), a: [a[0], a[1] + half], b: [b[0], b[1] + half], len: dist(a, b), s: [s, s] }; }), fan: null };
}
function fanOf(V) {
  const r = V.rec; if (r.kind !== 'cone' || r.s0.a !== undefined || r.s1.a !== undefined || r.off || r.cut0 || r.cut1 || Math.abs(r.s0.r - r.s1.r) < 1e-6) return null;
  const [p0, p1] = [V.flat(0, 0), V.flat(0, 1)], [q0, q1] = [V.flat(V.n, 0), V.flat(V.n, 1)], d = [p1[0] - p0[0], p1[1] - p0[1]], e = [q1[0] - q0[0], q1[1] - q0[1]], den = d[0] * e[1] - d[1] * e[0]; if (Math.abs(den) < 1e-9) return null;
  const k = ((q0[0] - p0[0]) * e[1] - (q0[1] - p0[1]) * e[0]) / den, c = [p0[0] + d[0] * k, p0[1] + d[1] * k], w = Math.atan2(den, d[0] * e[0] + d[1] * e[1]) * 180 / Math.PI, { s0, s1 } = V.edges, whole = r.over ? (r.to - r.from) * Math.abs(r.s0.r - r.s1.r) / Math.hypot(r.s0.r - r.s1.r, V.H) : V.lens.a / dist(c, p0) * 180 / Math.PI;   // with laps: between the two lines its edges are parallel to
  return { apex: [c[0], c[1] + V.w / 2], R0: dist(c, p0), R1: dist(c, p1), angle: !r.over && Math.abs(Math.abs(w) - whole) < 1 ? Math.abs(w) : whole, c0: dist(V.flat(s0.sA, 0), V.flat(s1.sA, 0)), c1: dist(V.flat(s0.sB, 1), V.flat(s1.sB, 1)) };
}

export function formedWords(part, key) {
  const V = part.shell, b = [['seam', V.rec.bev], ['start', V.rec.bev0], ['end', V.rec.bev1]].filter(([, q]) => q), same = new Map(), r = (v) => String(Math.round(v * 10) / 10);
  for (const [k, q] of b) { const id = JSON.stringify(q); if (!same.has(id)) same.set(id, { q, at: [] }); same.get(id).at.push(t('shell.nc.' + k)); }
  return [t(key + (V.rec.kind === 'cone' || V.flatWays ? '.roll' : '.twist'), { r: V.roll?.R ? r(V.roll.R) : '-' }), ...[...same.values()].map(({ q, at }) => t('shell.nc.bevel', { a: r(q.a), f: r(q.face), at: at.join('+'), side: t('shell.nc.' + q.side) })), ...(V.err === null ? [t('shell.nc.approx', { e: String(Math.round(V.strain.max * 1e4) / 100), m: r(V.strain.mm) })] : [])];
}
