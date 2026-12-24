/* SPDX-License-Identifier: Apache-2.0 */
/**
 * shell-prims.js — formed plates (shell.js) as lines on a sheet. No DOM. Millimeters.
 *   seenLines(part, { R, U, N }, behind) → { lines: [[[x, y] …]], hull, full, depth }
 *        what one sees of it, looked at against N, right R and up U; the formed plates of `behind` may stand before it.
 *        full: the plate goes round, so its outline is `hull` and hides what is behind it
 *   twistEnds(part, { R, U, N })   a twisted plate looked at along its axis
 *   shellPrims(built, part, view, P, tag, STYLE) → prims for a plan or an elevation (drawings.js gaContent)
 */
import { viewOf, partSolid } from './solidview.js';
import { worldMesh } from './shell-mesh.js';
import { dot } from './geom.js';
import { hull } from './nc1.js';

const goesRound = (r) => r.kind === 'cone' && r.to - r.from > 355;
/** Short pieces of line joined where they meet, so that a curve is one line. */
export function joined(list, tol = 0.02) {
  const key = (p) => Math.round(p[0] / tol) + ',' + Math.round(p[1] / tol), at = new Map(), used = new Set(), out = [];
  list.forEach((l, i) => { for (const p of [l[0], l[l.length - 1]]) { const k = key(p); (at.get(k) || at.set(k, []).get(k)).push(i); } });
  const next = (p, from) => { const c = (at.get(key(p)) || []).filter((i) => i !== from); return c.length === 1 && !used.has(c[0]) ? c[0] : null; };
  list.forEach((l, i) => {
    if (used.has(i)) return; used.add(i); let run = [...l];
    for (const back of [false, true]) { if (back) run.reverse(); for (let from = i; ;) { const p = run[run.length - 1], j = next(p, from); if (j === null) break; used.add(j); const q = list[j]; run.push(...(key(q[0]) === key(p) ? q.slice(1) : [...q].reverse().slice(1))); from = j; } }
    out.push(run);
  });
  return out;
}
export function seenLines(part, { R, U, N }, behind = []) {
  const m = worldMesh(part), at = (p) => [dot(p, R), dot(p, U)], flat = m.P.map(at), d = m.P.map((p) => dot(p, N)), xs = flat.map((p) => p[0]), ys = flat.map((p) => p[1]), win = [Math.min(...xs) - 1, Math.max(...xs) + 1, Math.min(...ys) - 1, Math.max(...ys) + 1], big = Math.max(win[1] - win[0], win[3] - win[2]);
  const near = behind.filter((q) => q !== part && q.shell && worldMesh(q).P.some((p) => { const [x, y] = at(p); return x > win[0] && x < win[1] && y > win[2] && y < win[3]; }));
  const got = viewOf([partSolid(part), ...near.map(partSolid)], { o: [0, 0, 0], R, U, N, win, step: Math.max(5, big / 60), only: part.id }), full = goesRound(part.shell.rec), ring = hull(flat);
  const rim = (p) => ring.some((a, i) => { const b = ring[(i + 1) % ring.length], x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y); return l > 1e-9 && Math.abs((p[0] - a[0]) * y - (p[1] - a[1]) * x) / l < 0.3; });
  return { lines: joined(full ? got.lines.filter(([a, b]) => !(rim(a) && rim(b) && rim([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]))) : got.lines), hull: ring, full, depth: [Math.min(...d), Math.max(...d)] };
}
/**
 * A twisted plate looked at along its axis, against N: every line of its surface would lie on the next, so only its two ends and the way its corners go between them.
 * → { lines, dashed: the far end, label: { p: a point of that way, out: which way is out there, deg }, full: false }; the lines as seenLines gives them
 */
export function twistEnds(part, { R, U, N }) {
  const { rec, H, t } = part.shell, f = part.shellFrame, dir = (a, b) => [a * dot(f.u, R) + b * dot(f.v, R), a * dot(f.u, U) + b * dot(f.v, U)], at = (deg, a, b, s) => { const c = Math.cos(deg * Math.PI / 180), q = Math.sin(deg * Math.PI / 180), p = [0, 1, 2].map((i) => f.o[i] + f.x[i] * H * s), d = dir(a * c - b * q, a * q + b * c); return [dot(p, R) + d[0], dot(p, U) + d[1]]; };
  const end = (s) => { const l = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, b]) => at(rec.turn * s, a * rec.w / 2, b * t / 2, s)); return [...l, l[0]]; }, near = dot(f.x, N) > 0 ? 1 : 0, sweep = Math.max(-360, Math.min(360, rec.turn)), n = Math.max(2, Math.ceil(Math.abs(sweep) / 3));
  const way = (k) => Array.from({ length: n + 1 }, (_, i) => at(sweep * i / n, k * rec.w / 2, 0, 0));
  return { lines: [end(near), way(1), way(-1)], dashed: [end(1 - near)], hull: [], full: false, label: { p: at(sweep / 2, rec.w / 2, 0, 0), out: dir(Math.cos(sweep * Math.PI / 360), Math.sin(sweep * Math.PI / 360)), deg: Math.abs(rec.turn) } };
}
const KEPT = new WeakMap();
export function shellPrims(built, part, view, P, tag, STYLE) {
  const m = worldMesh(part), ends = [part.shellFrame.o, part.shellFrame.o.map((v, i) => v + part.shellFrame.x[i] * part.shell.H)]; if (view.other?.(...ends)) return [];
  const s = m.P.map((p) => dot(p, view.A)); if (Math.max(...s) < view.lo || Math.min(...s) > view.hi) return [];
  let all = KEPT.get(part); if (!all) KEPT.set(part, (all = new Map())); const key = [view.R, view.U, view.N].join(); let q = all.get(key); if (!q) all.set(key, (q = seenLines(part, view, built.parts.filter((p) => p.shell))));
  const [a, b] = ends.map(P), words = { part, tag, ...(Math.hypot(a[0] - b[0], a[1] - b[1]) > 1 ? { along: [a, b] } : {}) }, out = [];
  if (q.full) out.push({ kind: 'loop', pts: q.hull, style: STYLE.outline, ...words, depth: q.depth });
  q.lines.forEach((pts, i) => out.push({ kind: 'line', pts, style: STYLE.outline, ...(i || q.full ? { owner: part.id } : words), depth: q.depth }));
  return out;
}
