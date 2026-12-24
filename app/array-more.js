/* SPDX-License-Identifier: Apache-2.0 */
/**
 * array-more.js — copies of a selection in two directions at once, or along a member. No DOM. Millimeters, degrees.
 *
 *   gridXfs(n, d, n2, d2)   n copies at a step d, and that whole row again n2 times at a step d2: (n + 1)(n2 + 1) − 1 transforms
 *   pathOf(member)          its line from end to end, straight or rolled: { L, at(s) → { p, h } }, h the heading in plan (rad), null where the line is plumb
 *   pathXfs(path, from, { n, step, turn })   copies one after another along the line, from the place on it nearest `from`: the copy k is k·step on.
 *                           step 0: the n copies are spread evenly to the far end. Under 0 it goes toward the start. turn: each turns in plan with the
 *                           line's heading, and stays upright; without it, every copy stands as the original does
 *                           throws 'path-short' with .most, how many do fit
 */
import { moveXf } from './transform.js';
import { ARRAY_MAX, arrayXfs } from './array.js';
import { frame, sub, add, mul, dot } from './geom.js';
import { lineOfMember } from './curve-shape.js';

const count = (v) => { const k = Number(v); if (!Number.isInteger(k) || k < 1 || k > ARRAY_MAX) throw new Error('bad-count'); return k; };
export function gridXfs(n, d, n2, d2) {
  const a = count(n), b = count(n2); arrayXfs(a, { d }); arrayXfs(b, { d: d2 });
  const D = d.map(Number), E = d2.map(Number), out = [];
  if (Math.hypot(D[1] * E[2] - D[2] * E[1], D[2] * E[0] - D[0] * E[2], D[0] * E[1] - D[1] * E[0]) < 1e-6 * Math.hypot(...D) * Math.hypot(...E)) throw new Error('same-way');
  for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) if (i || j) out.push(moveXf(...[0, 1, 2].map((k) => D[k] * i + E[k] * j)));
  return out;
}

export function pathOf(m) {
  const f = frame(m.start, m.end, m.rotation), headed = (x) => (Math.hypot(x[0], x[1]) > 0.02 ? Math.atan2(x[1], x[0]) : null);
  if (m.curve?.kind) { const W = lineOfMember(m); return { L: W.dev, at: (s) => { const q = W.at(Math.max(0, Math.min(W.dev, s))); return { p: q.p, h: headed(q.x) }; } }; }
  if (!m.curve) return { L: f.len, at: (s) => ({ p: add(m.start, mul(f.x, s)), h: headed(f.x) }) };
  const c = m.curve, k = Math.abs(c.rise), side = c.axis === 'weak' ? f.u : f.v, sg = Math.sign(c.rise) || 1, R = (f.len ** 2 / 4 + k * k) / (2 * k), half = 2 * Math.atan2(2 * k, f.len);   // one arc, by its rise
  return { L: 2 * R * half, at: (s) => { const t = s / R - half, x = [0, 1, 2].map((i) => f.x[i] * Math.cos(t) - side[i] * sg * Math.sin(t)); return { p: add(add(m.start, mul(f.x, f.len / 2 + R * Math.sin(t))), mul(side, sg * (R * Math.cos(t) - (R - k)))), h: headed(x) }; } };
}

/** The place along the line nearest a point: looked for every so often, then closer in. */
export function nearestOn(path, p) {
  const d = (s) => Math.hypot(...sub(path.at(s).p, p)), n = 400; let best = 0;
  for (let i = 1; i <= n; i++) if (d(path.L * i / n) < d(best)) best = path.L * i / n;
  for (let w = path.L / n; w > 1e-4; w /= 2) for (const s of [best - w, best + w]) if (s >= 0 && s <= path.L && d(s) < d(best)) best = s;
  return best;
}
export function pathXfs(path, from, { n, step = 0, turn = true }) {
  const k = count(n), s0 = nearestOn(path, from), by = Number(step); if (!Number.isFinite(by)) throw new Error('bad-step');
  const each = by || (path.L - s0) / k; if (Math.abs(each) < 1) throw Object.assign(new Error('path-short'), { most: 0 });
  const room = each > 0 ? path.L - s0 : s0, most = Math.floor((room + 0.5) / Math.abs(each)); if (most < k) throw Object.assign(new Error('path-short'), { most });
  const A = path.at(s0), out = []; let h = A.h ?? 0, all = 0;
  for (let i = 1; i <= k; i++) {
    const B = path.at(Math.max(0, Math.min(path.L, s0 + each * i))), d = sub(B.p, A.p);
    if (turn && B.h !== null && A.h !== null) { all += Math.atan2(Math.sin(B.h - h), Math.cos(B.h - h)); h = B.h; }
    if (!turn || Math.abs(all) < 1e-7) { out.push(moveXf(...d)); continue; }
    const c = Math.cos(all), s = Math.sin(all), M = [[c, -s, 0], [s, c, 0], [0, 0, 1]];
    out.push({ kind: 'rotate', A: M, t: B.p.map((v, j) => v - dot(M[j], A.p)), det: 1, deg: all * 180 / Math.PI });
  }
  return out;
}
