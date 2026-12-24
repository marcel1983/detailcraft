/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pc-flat.js — the points of a laser scan as they are read: a sink that keeps up to a number of them, whatever the size of the file, and packs them in blocks. No DOM; runs in the worker.
 *
 *   new Sink({ most, crop }) → { add(x, y, z, r, g, b, i), end({ colors, inten }) → flat, total, n }        in the units of the file, double precision
 *     up to `most` every point is kept; past it one for each cube, and the cube grows until they fit. crop: [x0 y0 z0 x1 y1 z1], what lies outside it is only counted
 *   flat = { n, total, inside, spacing (side of the cube; 0 = all are kept), box, main (without the few that lie far off): [6 numbers], pos: Float32Array (3 each, from the origin of its block),
 *     rgb: Uint8Array | null, inten: Uint8Array | null, start: Uint32Array (blocks + 1), origin: Float64Array (3 each), bounds: Float32Array (6 each, from its origin), notes: [{ key, n, name? }] }
 *   In a block the points are in a mixed order, always the same one: the first part of a block is an even sample of it (pc-view.js).
 *   PcError(key, fills): words pc.err.<key>
 */
export class PcError extends Error { constructor(key, fills = {}) { super('point cloud: ' + key); this.name = 'PcError'; this.key = key; this.fills = fills; } }   // i18n-ignore: never shown
/** What a file may have. bytes: of the file; it is never read whole. */
export const LIMITS = Object.freeze({ bytes: 200e9, seconds: 7200, most: 10e6, least: 1e5, xml: 32e6, far: 1e13, line: 65536 });
export const MOST = Object.freeze([1e6, 2e6, 3e6, 5e6, 10e6]), MOST_FIRST = 3e6, BLOCK = 40000;

export class Sink {
  constructor({ most = MOST_FIRST, crop = null } = {}) {
    this.most = most; this.crop = crop; this.n = 0; this.total = 0; this.inside = 0; this.bad = 0; this.zero = 0; this.g = 0; this.maxC = 0; this.maxI = -Infinity; this.minI = Infinity; this.table = null; this.mask = 0;
    this.lo = [Infinity, Infinity, Infinity]; this.hi = [-Infinity, -Infinity, -Infinity]; this.room(Math.min(most, 262144));
  }
  room(n) {
    const more = (a, T, k) => { const b = new T(k * n); if (a) b.set(a); return b; };
    this.x = more(this.x, Float64Array, 1); this.y = more(this.y, Float64Array, 1); this.z = more(this.z, Float64Array, 1); this.c = more(this.c, Uint16Array, 3); this.i = more(this.i, Float32Array, 1); this.size = n;
  }
  add(x, y, z, r, g, b, i) {
    this.total++; const far = LIMITS.far;
    if (!(x < far && x > -far && y < far && y > -far && z < far && z > -far)) { this.bad++; return; }
    if (x === 0 && y === 0 && z === 0) { this.zero++; return; }   // how a scanner writes that nothing came back
    const q = this.crop; if (q && (x < q[0] || y < q[1] || z < q[2] || x > q[3] || y > q[4] || z > q[5])) return;
    const lo = this.lo, hi = this.hi; if (x < lo[0]) lo[0] = x; if (y < lo[1]) lo[1] = y; if (z < lo[2]) lo[2] = z; if (x > hi[0]) hi[0] = x; if (y > hi[1]) hi[1] = y; if (z > hi[2]) hi[2] = z;
    this.inside++;
    if (this.n >= this.size) { if (this.size < this.most) this.room(Math.min(this.most, this.size * 2)); else this.thin(); }
    const n = this.n; if (this.g) { const s = this.slot(x, y, z); if (this.table[s] >= 0) return; this.table[s] = n; }
    this.x[n] = x; this.y[n] = y; this.z[n] = z; if (r > this.maxC) this.maxC = r; if (g > this.maxC) this.maxC = g; if (b > this.maxC) this.maxC = b; const k = 3 * n; this.c[k] = r; this.c[k + 1] = g; this.c[k + 2] = b;
    this.i[n] = i; if (i < this.minI) this.minI = i; if (i > this.maxI) this.maxI = i; this.n = n + 1;
  }
  /** Where the cube of a point is in the table: the point that holds it, or an empty place. */
  slot(x, y, z) {
    const g = this.g, X = Math.floor(x / g), Y = Math.floor(y / g), Z = Math.floor(z / g); let h = Math.imul(X | 0, 73856093) ^ Math.imul(Y | 0, 19349663) ^ Math.imul(Z | 0, 83492791); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h ^= h >>> 13; h &= this.mask;
    for (;; h = (h + 1) & this.mask) { const j = this.table[h]; if (j < 0 || (Math.floor(this.x[j] / g) === X && Math.floor(this.y[j] / g) === Y && Math.floor(this.z[j] / g) === Z)) return h; }
  }
  /** How many cubes of side g hold the points; keep: only the first of each stays. */
  cubes(g, keep) {
    this.g = g; this.table.fill(-1); let w = 0, c = 0;
    for (let j = 0; j < this.n; j++) {
      const s = this.slot(this.x[j], this.y[j], this.z[j]); if (this.table[s] >= 0) continue; c++; if (!keep) { this.table[s] = j; continue; }
      if (w !== j) { this.x[w] = this.x[j]; this.y[w] = this.y[j]; this.z[w] = this.z[j]; this.i[w] = this.i[j]; const a = 3 * w, b = 3 * j; this.c[a] = this.c[b]; this.c[a + 1] = this.c[b + 1]; this.c[a + 2] = this.c[b + 2]; } this.table[s] = w++;
    }
    if (keep) this.n = w; return c;
  }
  thin() {
    if (!this.table) { let s = 1; while (s < 2 * this.most) s *= 2; this.table = new Int32Array(s); this.mask = s - 1; }
    const want = 0.7 * this.most, m = mainBox(this), d = Math.hypot(m[3] - m[0], m[4] - m[1], m[5] - m[2]); let g = this.g;
    if (!g) { g = Math.max(d, 1e-9 * Math.max(...m.map(Math.abs)), 1e-9) / Math.sqrt(this.most) / 8; for (let k = 0; k < 40 && this.cubes(g, false) < 0.3 * this.most; k++) g /= 2; }   // points in a line or a few heaps need a smaller cube than a building
    else g *= 1.26;
    for (let k = 0; k < 200; k++) { const c = this.cubes(g, false); if (c <= want) break; g *= c > 0.98 * this.n ? 2 : Math.max(1.12, Math.sqrt(c / want)); }
    this.cubes(g, true);
  }
  end({ colors = false, inten = false, notes = [] } = {}) {
    const { n } = this; if (!n) throw new PcError(this.crop && this.total > this.bad + this.zero ? 'none-in-box' : 'none');
    this.table = null; const order = new Uint32Array(n); for (let i = 0; i < n; i++) order[i] = i; const starts = [], X = [this.x, this.y, this.z], todo = [[0, n]];
    while (todo.length) {
      const [s, e] = todo.pop(); if (e - s <= BLOCK) { starts.push(s); continue; }
      let ax = 0, wide = -1, mid = 0; for (let a = 0; a < 3; a++) { const V = X[a]; let lo = Infinity, hi = -Infinity, sum = 0; for (let q = s; q < e; q++) { const v = V[order[q]]; if (v < lo) lo = v; if (v > hi) hi = v; sum += v; } if (hi - lo > wide) { wide = hi - lo; ax = a; mid = sum / (e - s); } }
      const V = X[ax]; let i = s, j = e - 1; while (i <= j) { if (V[order[i]] < mid) i++; else { const t = order[i]; order[i] = order[j]; order[j--] = t; } }
      if (i - s < (e - s) / 64 || e - i < (e - s) / 64) i = (s + e) >> 1; todo.push([i, e], [s, i]);
    }
    starts.sort((a, b) => a - b); const B = starts.length, start = new Uint32Array(B + 1); starts.forEach((s, i) => { start[i] = s; }); start[B] = n;
    let seed = 0x9e3779b9; const rnd = (m) => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) % m; };
    const pos = new Float32Array(3 * n), rgb = colors && this.maxC > 0 ? new Uint8Array(3 * n) : null, inn = inten && this.maxI > this.minI ? new Uint8Array(n) : null, origin = new Float64Array(3 * B), bounds = new Float32Array(6 * B), wide = this.maxC > 255 ? 8 : 0, [i0, i1] = inn ? middling(this.i, n) : [0, 1];
    for (let b = 0; b < B; b++) {
      const s = start[b], e = start[b + 1]; for (let q = e - 1; q > s; q--) { const r = s + rnd(q - s + 1), t = order[q]; order[q] = order[r]; order[r] = t; }
      const o = [0, 0, 0]; for (let a = 0; a < 3; a++) { const V = X[a]; let lo = Infinity, hi = -Infinity; for (let q = s; q < e; q++) { const v = V[order[q]]; if (v < lo) lo = v; if (v > hi) hi = v; } o[a] = origin[3 * b + a] = (lo + hi) / 2; bounds[6 * b + a] = lo - o[a]; bounds[6 * b + a + 3] = hi - o[a]; }
      for (let q = s; q < e; q++) { const j = order[q], k = 3 * q; pos[k] = this.x[j] - o[0]; pos[k + 1] = this.y[j] - o[1]; pos[k + 2] = this.z[j] - o[2]; if (rgb) for (let c = 0; c < 3; c++) rgb[k + c] = this.c[3 * j + c] >> wide; if (inn) inn[q] = Math.max(0, Math.min(255, Math.round((this.i[j] - i0) / (i1 - i0) * 255))); }
    }
    const said = [...notes]; if (this.bad) said.push({ key: 'bad', n: this.bad }); if (this.zero) said.push({ key: 'zero', n: this.zero }); const main = mainBox(this);
    this.x = this.y = this.z = this.c = this.i = null;
    return { n, total: this.total, inside: this.inside, spacing: this.g, box: [...this.lo, ...this.hi], main, pos, rgb, inten: inn, start, origin, bounds, notes: said };
  }
}
/** The box of nearly all: without the few points that lie far off, as those of a window or a bird. */
function mainBox(S) {
  const out = [0, 0, 0, 0, 0, 0], step = Math.max(1, Math.floor(S.n / 100000)); [S.x, S.y, S.z].forEach((V, a) => { const l = []; for (let i = 0; i < S.n; i += step) l.push(V[i]); const q = Float64Array.from(l).sort(), at = (f) => q[Math.min(q.length - 1, Math.floor(f * q.length))], lo = at(0.002), hi = at(0.998), pad = 0.05 * (hi - lo); out[a] = Math.max(S.lo[a], lo - pad); out[a + 3] = Math.min(S.hi[a], hi + pad); }); return out;
}
function middling(v, n) { const step = Math.max(1, Math.floor(n / 100000)), l = []; for (let i = 0; i < n; i += step) l.push(v[i]); const q = Float64Array.from(l).sort(), a = q[Math.floor(0.01 * q.length)], b = q[Math.min(q.length - 1, Math.floor(0.99 * q.length))]; return b > a ? [a, b] : [q[0], q[q.length - 1] > q[0] ? q[q.length - 1] : q[0] + 1]; }
export const buffersOf = (f) => ['pos', 'rgb', 'inten', 'start', 'origin', 'bounds'].map((k) => f[k]?.buffer).filter(Boolean);
