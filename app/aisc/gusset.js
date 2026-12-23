/* SPDX-License-Identifier: Apache-2.0 */
/**
 * aisc/gusset.js — the part of a gusset a brace's force reaches (Whitmore) and how it buckles (Thornton): AISC Manual, Part 9, and Design Guide 29. No DOM. N, mm.
 *
 *   whitmore({ outline, back, front, half, u }) → { width, full, cut, at }       30° to each side from the first row to the last, not past the plate's own edges.
 *       outline: loops of the plate; back, front: points on the brace's line where the joint starts and ends (front: the row farthest from the brace's member end);
 *       half: from that line to the outer bolt line or weld; u: along the force into the gusset
 *   lengths({ edges, at, u, width }) → { l1, l2, l3, beyond, avg }                    from the Whitmore line to the held edges, at its middle and its two ends
 *   buckling({ t, width, L, K, fy }) → S;   K: 0.5 with two edges held (corner, chevron), 1.2 with one
 *   compact({ t, c, l1, fy }) → is the corner gusset thick enough that it yields before it buckles
 */
import { E } from './strength.js';
import { compression } from './elements.js';

const TAN30 = Math.tan(Math.PI / 6);
/** The spans of the line p + s·n that lie in the loops (even-odd). */
export function chords(loops, p, n) {
  const m = [-n[1], n[0]], hits = [];
  for (const L of loops) for (let i = 0; i < L.length; i++) {
    const a = L[i], b = L[(i + 1) % L.length], A = (a[0] - p[0]) * m[0] + (a[1] - p[1]) * m[1], B = (b[0] - p[0]) * m[0] + (b[1] - p[1]) * m[1];
    if ((A >= 0) === (B >= 0)) continue;
    const k = A / (A - B); hits.push((a[0] + k * (b[0] - a[0]) - p[0]) * n[0] + (a[1] + k * (b[1] - a[1]) - p[1]) * n[1]);
  }
  hits.sort((x, y) => x - y); const out = []; for (let i = 0; i + 1 < hits.length; i += 2) out.push([hits[i], hits[i + 1]]);
  return out;
}
export function whitmore({ outline, back, front, half, u }) {
  const l = Math.abs((front[0] - back[0]) * u[0] + (front[1] - back[1]) * u[1]), w = half + l * TAN30, n = [-u[1], u[0]], full = 2 * w, inner = [front[0] - 1e-3 * u[0], front[1] - 1e-3 * u[1]];
  const span = chords(outline, inner, n).find(([a, b]) => a <= 1e-6 && b >= -1e-6); if (!span) return null;
  const lo = Math.max(-w, span[0]), hi = Math.min(w, span[1]);
  return { width: hi - lo, full, cut: full - (hi - lo), at: front, lo, hi, n, l };
}
export function lengths({ edges, w, u }) {
  const reach = (s) => { const p = [w.at[0] + s * w.n[0], w.at[1] + s * w.n[1]]; let best = null;
    for (const [a, b] of edges) { const A = [(a[0] - p[0]) * u[0] + (a[1] - p[1]) * u[1], (a[0] - p[0]) * w.n[0] + (a[1] - p[1]) * w.n[1]], B = [(b[0] - p[0]) * u[0] + (b[1] - p[1]) * u[1], (b[0] - p[0]) * w.n[0] + (b[1] - p[1]) * w.n[1]];
      if (A[1] * B[1] > 0 || Math.abs(A[1] - B[1]) < 1e-9) continue; const s1 = A[0] + (B[0] - A[0]) * A[1] / (A[1] - B[1]); if (s1 > 0 && (best === null || s1 < best)) best = s1; }
    return best; };
  let l1 = reach(0), beyond = false; const l2 = reach(w.lo), l3 = reach(w.hi);
  if (l1 === null && edges.length === 1) {   // one straight weld, and the brace's line passes beside it: as far as the support's own line
    const [a, b] = edges[0], A = [(a[0] - w.at[0]) * u[0] + (a[1] - w.at[1]) * u[1], (a[0] - w.at[0]) * w.n[0] + (a[1] - w.at[1]) * w.n[1]], B = [(b[0] - w.at[0]) * u[0] + (b[1] - w.at[1]) * u[1], (b[0] - w.at[0]) * w.n[0] + (b[1] - w.at[1]) * w.n[1]];
    if (Math.abs(A[1] - B[1]) > 1e-6) { const s = A[0] + (B[0] - A[0]) * A[1] / (A[1] - B[1]); if (s > 0) { l1 = s; beyond = true; } }
  }
  // a side that meets no held edge counts as nothing in the average of the three (Thornton); the middle is the least that is used
  return { l1, l2, l3, beyond, avg: l1 === null ? null : Math.max(l1, (l1 + (l2 || 0) + (l3 || 0)) / 3) };
}
export const buckling = ({ t, width, L, K, fy }) => compression({ A: width * t, r: t / Math.sqrt(12), Lc: K * L, fy, extra: [['L_w', width, 'mm'], ['K', K, '']] });
export const compact = ({ t, c, l1, fy }) => t >= 1.5 * Math.sqrt(fy * c ** 3 / (E * l1));
