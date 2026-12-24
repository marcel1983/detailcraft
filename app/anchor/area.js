/* SPDX-License-Identifier: Apache-2.0 */
/**
 * anchor/area.js — the areas an anchor group's failure shows on the concrete's surface (ACI 318 17.6.2.1.1 and 17.7.2.1.1). No DOM. mm.
 *
 *   edges      { xp, xm, yp, ym }: from the plan's origin to the concrete's edges towards +x, −x, +y, −y; Infinity: none
 *   unionArea(pts, r, edges) → { area, boxes }     the squares of half side r round each point, together, cut by the edges; boxes: each square as cut
 *   apart(pts, reach) → [[index …]]                groups: two anchors nearer than `reach` in both directions act together, one after the other
 *   runs(ts, r, lo, hi) → length                   the same along one line
 *   gaps(vals) → the greatest distance from one to the next
 *   edgeFrom(pts, edges) → { xp, xm, yp, ym }      from the outermost of the points to each edge
 */
const uniq = (l) => [...l].sort((a, b) => a - b).filter((v, i, s) => !i || v - s[i - 1] > 0.01);

export function unionArea(pts, r, e) {
  const boxes = pts.map((p) => ({ x0: Math.max(p.x - r, -e.xm), x1: Math.min(p.x + r, e.xp), y0: Math.max(p.y - r, -e.ym), y1: Math.min(p.y + r, e.yp) })).filter((b) => b.x1 > b.x0 && b.y1 > b.y0);
  const xs = uniq(boxes.flatMap((b) => [b.x0, b.x1])); let area = 0;
  for (let i = 1; i < xs.length; i++) { const m = (xs[i] + xs[i - 1]) / 2; let up = -Infinity, h = 0; for (const b of boxes.filter((q) => q.x0 < m && q.x1 > m).sort((a, c) => a.y0 - c.y0)) { if (b.y1 <= up) continue; h += b.y1 - Math.max(b.y0, up); up = b.y1; } area += h * (xs[i] - xs[i - 1]); }
  return { area, boxes };
}
export function apart(pts, reach) {
  const left = new Set(pts.keys()), out = [];
  while (left.size) { const g = [left.values().next().value]; left.delete(g[0]); for (let k = 0; k < g.length; k++) for (const j of [...left]) if (Math.abs(pts[j].x - pts[g[k]].x) < reach - 0.01 && Math.abs(pts[j].y - pts[g[k]].y) < reach - 0.01) { g.push(j); left.delete(j); } out.push(g.sort((a, b) => a - b)); }
  return out;
}
export function runs(ts, r, lo, hi) { let up = -Infinity, L = 0; for (const t of [...ts].sort((a, b) => a - b)) { const a = Math.max(t - r, lo, up), b = Math.min(t + r, hi); if (b > a) { L += b - a; up = b; } } return L; }
export const gaps = (vals) => { const l = uniq(vals); return Math.max(0, ...l.slice(1).map((v, i) => v - l[i])); };
export const edgeFrom = (pts, e) => ({ xp: e.xp - Math.max(...pts.map((p) => p.x)), xm: e.xm + Math.min(...pts.map((p) => p.x)), yp: e.yp - Math.max(...pts.map((p) => p.y)), ym: e.ym + Math.min(...pts.map((p) => p.y)) });
