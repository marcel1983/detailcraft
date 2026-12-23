/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ref-index.js — finding the lines of a drawing near a place, fast enough for 100,000 of them and more. No DOM. Everything here is in the units of the drawing.
 *
 *   new RefIndex(flat, shown)          shown: Uint8Array, one per layer (1 = on)
 *     .near([x, y], r) → { i, d, t } | null                      the nearest shown line within r: t from 0 at its first end to 1
 *     .snap([x, y], r, { kinds }) → { p: [x, y], kind, i } | null  end, cross, center, middle, then point on the line (the first ones win within r)
 *     .inBox([x0, y0, x1, y1]) → [i …]                            the shown lines wholly in a box
 *     .hits([x, y], r, f)                                         f(i) for every shown line within r
 */
import { CURVE, CENTER, POINT } from './ref-flat.js';

export function nearestOn(xy, i, x, y) {
  const a = xy[4 * i], b = xy[4 * i + 1], dx = xy[4 * i + 2] - a, dy = xy[4 * i + 3] - b, L = dx * dx + dy * dy, t = L > 0 ? Math.max(0, Math.min(1, ((x - a) * dx + (y - b) * dy) / L)) : 0;
  return { t, d: Math.hypot(a + dx * t - x, b + dy * t - y) };
}
export class RefIndex {
  constructor(flat, shown = null) {
    this.f = flat; this.shown = shown || new Uint8Array(flat.layers.length).fill(1);
    const { n, xy, pts } = flat, B = flat.main || [0, 0, 1, 1], w = Math.max(B[2] - B[0], 1e-9), h = Math.max(B[3] - B[1], 1e-9), cells = Math.max(1, Math.min(400000, n + pts.length / 2));
    this.c = Math.max(Math.sqrt(w * h / cells), Math.max(w, h) / 1500); this.x0 = B[0]; this.y0 = B[1]; this.nx = Math.floor(w / this.c) + 1; this.ny = Math.floor(h / this.c) + 1;
    // each line in the cells it goes through, two passes: how many, then which. What is outside the main box is in the cells at its border.
    const N = this.nx * this.ny, count = new Uint32Array(N + 1); let pass = 0, cell = null; const put = (k, i) => { if (!pass) count[k + 1]++; else cell[count[k]++] = i; };
    const run = () => { for (let i = 0; i < n; i++) this._walk(xy[4 * i], xy[4 * i + 1], xy[4 * i + 2], xy[4 * i + 3], (k) => put(k, i)); };
    run(); for (let k = 0; k < N; k++) count[k + 1] += count[k];
    cell = new Uint32Array(count[N]); const start = count.slice(); pass = 1; run(); this.start = start; this.cell = cell;
    const pc = new Uint32Array(N + 1), m = pts.length / 2, at = (j) => this._k(pts[2 * j], pts[2 * j + 1]);
    for (let j = 0; j < m; j++) pc[at(j) + 1]++;
    for (let k = 0; k < N; k++) pc[k + 1] += pc[k];
    this.pstart = pc.slice(); this.pcell = new Uint32Array(m); for (let j = 0; j < m; j++) this.pcell[pc[at(j)]++] = j;
    this.seen = new Uint32Array(n); this.turn = 0;
  }
  _cx(x) { return Math.max(0, Math.min(this.nx - 1, Math.floor((x - this.x0) / this.c))); }
  _cy(y) { return Math.max(0, Math.min(this.ny - 1, Math.floor((y - this.y0) / this.c))); }
  _k(x, y) { return this._cy(y) * this.nx + this._cx(x); }
  _walk(ax, ay, bx, by, f) {
    let i0 = this._cx(ax), i1 = this._cx(bx), j0 = this._cy(ay), j1 = this._cy(by);
    if (i0 > i1) [i0, i1] = [i1, i0]; if (j0 > j1) [j0, j1] = [j1, j0];
    if (i0 === i1 || j0 === j1) { for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) f(j * this.nx + i); return; }
    for (let j = j0; j <= j1; j++) {   // row by row, the part of the line in that row
      const lo = j === 0 ? -Infinity : this.y0 + j * this.c, hi = j === this.ny - 1 ? Infinity : this.y0 + (j + 1) * this.c, t = (y) => (y - ay) / (by - ay), a = Math.max(0, Math.min(1, t(lo))), b = Math.max(0, Math.min(1, t(hi))), e = this.c * 1e-6;
      let p = this._cx(Math.min(ax + (bx - ax) * a, ax + (bx - ax) * b) - e), q = this._cx(Math.max(ax + (bx - ax) * a, ax + (bx - ax) * b) + e);
      for (let i = p; i <= q; i++) f(j * this.nx + i);
    }
  }
  hits([x, y], r, f) {
    const { xy, lay } = this.f, i0 = this._cx(x - r), i1 = this._cx(x + r), j0 = this._cy(y - r), j1 = this._cy(y + r), no = ++this.turn;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * this.nx + i; for (let q = this.start[k]; q < this.start[k + 1]; q++) { const s = this.cell[q]; if (this.seen[s] === no) continue; this.seen[s] = no; if (!this.shown[lay[s]]) continue; const h = nearestOn(xy, s, x, y); if (h.d <= r) f(s, h); } }
  }
  near(p, r) { let best = null; this.hits(p, r, (i, h) => { if (!best || h.d < best.d) best = { i, ...h }; }); return best; }
  snap([x, y], r, { kinds = null } = {}) {
    const { xy, flag, pts, ptLay, ptKind } = this.f, got = {}, may = (k) => !kinds || kinds.includes(k), close = [];
    const see = (kind, px, py, i) => { if (!may(kind)) return; const d = Math.hypot(px - x, py - y); if (d <= r && (!got[kind] || d < got[kind].d)) got[kind] = { p: [px, py], kind, i, d }; };
    this.hits([x, y], r, (i, h) => {
      const a = [xy[4 * i], xy[4 * i + 1]], b = [xy[4 * i + 2], xy[4 * i + 3]];
      if (flag[i] !== CURVE) { see('end', ...a, i); see('end', ...b, i); see('mid', (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, i); }
      see('on', a[0] + (b[0] - a[0]) * h.t, a[1] + (b[1] - a[1]) * h.t, i);
      if (close.length < 40) close.push(i);
    });
    if (may('cross')) for (let i = 0; i < close.length; i++) for (let j = i + 1; j < close.length; j++) { const p = crossOf(xy, close[i], close[j]); if (p) see('cross', p[0], p[1], close[i]); }
    const i0 = this._cx(x - r), i1 = this._cx(x + r), j0 = this._cy(y - r), j1 = this._cy(y + r);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * this.nx + i; for (let q = this.pstart[k]; q < this.pstart[k + 1]; q++) { const s = this.pcell[q]; if (this.shown[ptLay[s]]) see(ptKind[s] === CENTER ? 'center' : ptKind[s] === POINT ? 'point' : 'end', pts[2 * s], pts[2 * s + 1], -1); } }
    // a corner is where two lines end: it wins over a crossing a hair away; then the nearer of the exact points
    let best = null; for (const k of ['end', 'cross', 'center', 'point', 'mid']) { const g = got[k]; if (g && (!best || g.d < best.d - r * 0.15)) best = g; }
    return best || got.on || null;
  }
  inBox([x0, y0, x1, y1]) {
    const { n, xy, lay } = this.f, out = []; if (x0 > x1) [x0, x1] = [x1, x0]; if (y0 > y1) [y0, y1] = [y1, y0];
    for (let i = 0; i < n; i++) { const a = xy[4 * i], b = xy[4 * i + 1], c = xy[4 * i + 2], d = xy[4 * i + 3]; if (this.shown[lay[i]] && a >= x0 && a <= x1 && c >= x0 && c <= x1 && b >= y0 && b <= y1 && d >= y0 && d <= y1) out.push(i); }
    return out;
  }
}
/** Where two lines cross, on both of them; null when they do not or run the same way. */
export function crossOf(xy, i, j) {
  const ax = xy[4 * i], ay = xy[4 * i + 1], bx = xy[4 * i + 2] - ax, by = xy[4 * i + 3] - ay, cx = xy[4 * j], cy = xy[4 * j + 1], dx = xy[4 * j + 2] - cx, dy = xy[4 * j + 3] - cy, D = bx * dy - by * dx;
  if (Math.abs(D) <= 1e-9 * Math.hypot(bx, by) * Math.hypot(dx, dy)) return null;
  const t = ((cx - ax) * dy - (cy - ay) * dx) / D, u = ((cx - ax) * by - (cy - ay) * bx) / D, e = 1e-9;
  return t >= -e && t <= 1 + e && u >= -e && u <= 1 + e ? [ax + bx * t, ay + by * t] : null;
}
