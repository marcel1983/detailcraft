/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rmod-flat.js — a reference model (another trade's 3D model shown beside the steel) as plain arrays: its pieces, their triangles, edges and words. The readers
 * (rmod-ifc.js, rmod-step.js, rmod-mesh.js) fill one through `flatBuilder`. No DOM: it runs in rmod-worker.js and in Node.
 *
 *   flatBuilder({ limits, until }) → { piece(info), part(pos, idx, { m, rgb }), end(), group(kind, name) → number, note(key, name, n), finish(more) → flat }
 *     piece({ key, name, type, layer, level, system, rows, bad }) starts one; part() adds a body to it (pos: x y z …, idx: triangles; m: a 4 × 4 by columns); end() closes it.
 *   flat = { n, tris, origin [x, y, z], pos Float32Array (from the origin), idx Uint32Array, vs, ts, es Uint32Array(n + 1) (where each piece's vertices, triangles and edges begin),
 *     edges Uint32Array (pairs of vertices: the edges one sees), rgb Uint8Array (3 a vertex), box Float32Array (6 a piece, from the origin), vol Float32Array, closed Uint8Array
 *     (1: a solid, so its inside is known; 0: only faces), bad Uint8Array (1: some of its faces could not be read), names, keys, groups { type, layer, level, system }: [name], of { type … }:
 *     Uint16Array, sets [{ name, rows }], setsOf [[set number]], notes [{ key, name, n }], main [x0 y0 z0 x1 y1 z1] }
 *   RmError(key, fills)        the words are rm.err.<key>
 * Units are the file's own (`unitMm` in `more`: how many mm one is; null when the file does not say).
 */
export class RmError extends Error { constructor(key, fills = {}) { super(key); this.key = key; this.fills = fills; } }
/** No building is farther than this from the zero of its file (mm; the globe's own coordinates in mm are under it): a larger number is a damaged one. */
export const FARTHEST = 1e11;
export const LIMITS = Object.freeze({ bytes: 200e6, pieces: 200000, tris: 4e6, rows: 1.5e6, seconds: 120 });
export const GROUPS = Object.freeze(['type', 'layer', 'level', 'system']);
export const cleanWord = (v, n = 200) => String(v ?? '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, n);

class Grow {
  constructor(T, n = 1024) { this.T = T; this.a = new T(n); this.n = 0; }
  room(k) { if (this.n + k > this.a.length) { const b = new this.T(Math.max(this.n + k, this.a.length * 2)); b.set(this.a.subarray(0, this.n)); this.a = b; } }
  push(v) { if (this.n === this.a.length) this.room(1); this.a[this.n++] = v; }
  done() { return this.a.slice(0, this.n); }
}
const SHARP = Math.cos(25 * Math.PI / 180);

/**
 * One body: the same points put together, its triangles turned the same way, whether it closes, its volume and the edges one sees.
 * → { pos Float64Array, idx, edges, closed, vol } or null when nothing is left
 */
export function tidyBody(pos, idx) {
  let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; const nv = pos.length / 3;
  for (let i = 0; i < pos.length; i++) { const v = pos[i], k = i % 3; if (!Number.isFinite(v)) return null; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
  const size = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]); if (!(size > 0)) return null;
  const inv = 1 / (size * 2e-6), map = new Map(), to = new Int32Array(nv), P = [];
  for (let i = 0; i < nv; i++) {
    const a = Math.round((pos[3 * i] - lo[0]) * inv), b = Math.round((pos[3 * i + 1] - lo[1]) * inv), c = Math.round((pos[3 * i + 2] - lo[2]) * inv);   // each under 2^19
    const k = (a * 1048576 + b) * 8192 + (c >> 7), sub = c & 127, l = map.get(k); let v = -1;
    if (l) for (let q = 0; q < l.length; q += 2) if (l[q] === sub) { v = l[q + 1]; break; }
    if (v < 0) { v = P.length / 3; P.push(pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]); if (l) l.push(sub, v); else map.set(k, [sub, v]); }
    to[i] = v;
  }
  const T = []; for (let i = 0; i + 2 < idx.length; i += 3) { const a = to[idx[i]], b = to[idx[i + 1]], c = to[idx[i + 2]]; if (a !== b && b !== c && a !== c && a !== undefined && b !== undefined && c !== undefined) T.push(a, b, c); }
  if (!T.length) return null;
  const nt = T.length / 3, NV = P.length / 3, first = new Map();   // edge → a triangle that has it, then the next ones
  const nextOf = new Int32Array(T.length).fill(-1), key = (a, b) => (a < b ? a * NV + b : b * NV + a);
  let even = true, mixed = false;
  for (let i = 0; i < T.length; i++) { const a = T[i], b = T[i % 3 === 2 ? i - 2 : i + 1], k = key(a, b), f = first.get(k); if (f !== undefined) nextOf[i] = f; first.set(k, i); }
  const at = (i) => T[i], end = (i) => T[i % 3 === 2 ? i - 2 : i + 1];
  for (const f of first.values()) { let c = 0, s = 0; for (let i = f; i >= 0; i = nextOf[i]) { c++; s += at(i) < end(i) ? 1 : -1; } if (c % 2) even = false; if (s !== 0 && c === 2) mixed = true; }
  if (mixed) {   // some triangles look the other way: turned as their neighbors, piece by piece, and outward
    const done = new Uint8Array(nt), flip = new Uint8Array(nt);
    for (let s = 0; s < nt; s++) {
      if (done[s]) continue; const all = [s]; done[s] = 1;
      for (let q = 0; q < all.length; q++) { const t = all[q]; for (let j = 3 * t; j < 3 * t + 3; j++) { const f = first.get(key(at(j), end(j))), g = nextOf[f]; if (g < 0 || nextOf[g] >= 0) continue; const o = f === j ? g : f, u = (o / 3) | 0; if (done[u]) continue; done[u] = 1; flip[u] = (at(j) === at(o)) ? 1 - flip[t] : flip[t]; all.push(u); } }
      if (volumeOf(P, T, all, flip) < 0) for (const t of all) flip[t] = 1 - flip[t];
    }
    for (let t = 0; t < nt; t++) if (flip[t]) { const x = T[3 * t + 1]; T[3 * t + 1] = T[3 * t + 2]; T[3 * t + 2] = x; }
  }
  // what its faces sum up to: for a closed body the sum of (middle × area normal) is its volume in every direction and nothing across
  const M = [0, 0, 0, 0, 0, 0, 0, 0, 0], S = [0, 0, 0], N = new Float32Array(3 * nt); let area = 0;
  for (let t = 0; t < nt; t++) {
    const a = 3 * T[3 * t], b = 3 * T[3 * t + 1], c = 3 * T[3 * t + 2], x1 = P[b] - P[a], y1 = P[b + 1] - P[a + 1], z1 = P[b + 2] - P[a + 2], x2 = P[c] - P[a], y2 = P[c + 1] - P[a + 1], z2 = P[c + 2] - P[a + 2];
    const n = [(y1 * z2 - z1 * y2) / 2, (z1 * x2 - x1 * z2) / 2, (x1 * y2 - y1 * x2) / 2], l = Math.hypot(n[0], n[1], n[2]), g = [(P[a] + P[b] + P[c]) / 3 - lo[0], (P[a + 1] + P[b + 1] + P[c + 1]) / 3 - lo[1], (P[a + 2] + P[b + 2] + P[c + 2]) / 3 - lo[2]];
    area += l; for (let i = 0; i < 3; i++) { S[i] += n[i]; N[3 * t + i] = l > 0 ? n[i] / l : 0; for (let j = 0; j < 3; j++) M[3 * i + j] += g[i] * n[j]; }
  }
  let vol = (M[0] + M[4] + M[8]) / 3; const slack = area * size * 1e-4, sums = Math.hypot(...S) < area * 1e-3 && Math.max(Math.abs(M[0] - vol), Math.abs(M[4] - vol), Math.abs(M[8] - vol), Math.abs(M[1]), Math.abs(M[2]), Math.abs(M[3]), Math.abs(M[5]), Math.abs(M[6]), Math.abs(M[7])) < slack;
  const closed = (even || sums) && Math.abs(vol) > size * area * 1e-9;
  if (closed && vol < 0) { for (let t = 0; t < nt; t++) { const x = T[3 * t + 1]; T[3 * t + 1] = T[3 * t + 2]; T[3 * t + 2] = x; } vol = -vol; }
  const edges = [], loose = [];
  for (const f of first.values()) { const g = nextOf[f], p = (f / 3) | 0, q = (g / 3) | 0; if (g < 0) loose.push(f); else if (nextOf[g] >= 0 || Math.abs(N[3 * p] * N[3 * q] + N[3 * p + 1] * N[3 * q + 1] + N[3 * p + 2] * N[3 * q + 2]) < SHARP) edges.push(at(f), end(f)); }
  if (closed && loose.length) outer(P, loose.map((i) => ({ a: at(i), b: end(i), n: [0, 1, 2].map((k) => N[3 * ((i / 3) | 0) + k]) })), size, edges); else for (const i of loose) edges.push(at(i), end(i));
  return { pos: P, idx: T, edges, closed: closed ? 1 : 0, vol: closed ? vol : 0 };
}
/** Edges only one triangle has, in a closed body: a face cut in triangles whose corners do not meet (as a cut leaves them). What two triangles of one flat face have on both sides of a line is inside it and is not drawn. */
function outer(P, list, size, edges) {
  const tol = size * 4e-6, lines = new Map(), q = (v, s) => Math.round(v / s);
  for (const e of list) {
    const A = [0, 1, 2].map((k) => P[3 * e.a + k]), B = [0, 1, 2].map((k) => P[3 * e.b + k]), l = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]); let d = B.map((v, k) => (v - A[k]) / l), way = 1; const m = d.findIndex((v) => Math.abs(v) > 1e-3); if (d[m] < 0) { d = d.map((v) => -v); way = -1; }
    const s = A[0] * d[0] + A[1] * d[1] + A[2] * d[2], near = q(e.n[0], 0.02) + ',' + q(e.n[1], 0.02) + ',' + q(e.n[2], 0.02); (lines.get(near) || lines.set(near, []).get(near)).push({ e, d, way, A, s0: way > 0 ? s : s - l, s1: way > 0 ? s + l : s, l });
  }
  for (const L of lines.values()) {
    if (L.length > 4000) { for (const x of L) edges.push(x.e.a, x.e.b); continue; } const used = new Uint8Array(L.length);
    for (let i = 0; i < L.length; i++) {
      if (used[i]) continue; const x = L[i], on = [x]; used[i] = 1;
      for (let j = i + 1; j < L.length; j++) { if (used[j]) continue; const y = L[j], w = y.A.map((v, k) => v - x.A[k]), t = w[0] * x.d[0] + w[1] * x.d[1] + w[2] * x.d[2]; if (Math.hypot(...w.map((v, k) => v - t * x.d[k])) > tol) continue; const c = x.d[0] * y.d[0] + x.d[1] * y.d[1] + x.d[2] * y.d[2]; if (Math.sqrt(Math.max(0, 1 - c * c)) * y.l > tol) continue; used[j] = 1; on.push(y); }
      if (on.length === 1) { edges.push(x.e.a, x.e.b); continue; }
      const ends = on.flatMap((y) => (y.way > 0 ? [[y.s0, y.e.a], [y.s1, y.e.b]] : [[y.s0, y.e.b], [y.s1, y.e.a]])).sort((m, n) => m[0] - n[0]);
      for (let k = 0; k + 1 < ends.length; k++) { const [s0, a] = ends[k], [s1, b] = ends[k + 1]; if (s1 - s0 <= tol || a === b) continue; const mid = (s0 + s1) / 2; let sum = 0; for (const y of on) if (y.s0 < mid && y.s1 > mid) sum += y.way; if (sum) edges.push(a, b); }
    }
  }
}
function volumeOf(P, T, list, flip) { let v = 0; for (const t of list) { const a = 3 * T[3 * t], b = 3 * T[3 * t + 1], c = 3 * T[3 * t + 2], x = P[a] * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1]) - P[a + 1] * (P[b] * P[c + 2] - P[b + 2] * P[c]) + P[a + 2] * (P[b] * P[c + 1] - P[b + 1] * P[c]); v += flip[t] ? -x : x; } return v; }

export function flatBuilder({ limits = LIMITS, until = Infinity } = {}) {
  const pos = new Grow(Float64Array), idx = new Grow(Uint32Array), edges = new Grow(Uint32Array), rgb = new Grow(Uint8Array), vs = [0], ts = [0], es = [0], box = [], vol = [], closed = [], bad = [], names = [], keys = [], sets = [], setsOf = [], notes = new Map(), used = new Map(), seen = new Map();
  const groups = {}, no = {}, of = {}; for (const g of GROUPS) { groups[g] = []; no[g] = new Map(); of[g] = []; }
  let cur = null, rows = 0, serial = 0;
  const B = {
    get pieces() { return names.length; }, get tris() { return idx.n / 3; },
    tick() { if (Date.now() > until) throw new RmError('slow', { s: limits.seconds }); },
    group(kind, name) { const w = cleanWord(name), had = no[kind].get(w); if (had !== undefined) return had; if (groups[kind].length >= 65000) return 0; no[kind].set(w, groups[kind].length); groups[kind].push(w); return groups[kind].length - 1; },
    /** A set of properties, once however many pieces have it. */
    set(name, list) { const r = list.slice(0, 300).map(([k, v]) => [cleanWord(k, 120), cleanWord(v, 300)]).filter(([k, v]) => k && v !== ''); if (!r.length) return -1; const k = name + '\u0001' + JSON.stringify(r), had = seen.get(k); if (had !== undefined) return had; rows += r.length; if (rows > limits.rows) { if (!notes.has('props|')) B.note('props'); return -1; } sets.push({ name: cleanWord(name, 120), rows: r }); seen.set(k, sets.length - 1); return sets.length - 1; },
    note(key, name = '', n = 1) { const k = key + '|' + name, had = notes.get(k); if (had) had.n += n; else if (notes.size < 400) notes.set(k, { key, name: cleanWord(name, 120), n }); },
    /** Whether a body was left out for numbers no building has. */
    odd() { return [...notes.values()].some((n) => n.key === 'numbers'); },
    piece(info) { if (names.length >= limits.pieces) throw new RmError('pieces', { max: limits.pieces }); cur = { info, v0: pos.n / 3, t0: idx.n / 3, closed: 1, vol: 0, box: [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity], bodies: 0 }; if (!(++serial % 64)) B.tick(); },
    /** One body of the piece begun. Returns false when it has no faces. */
    part(p, i, { m = null, rgb: c = null } = {}) {
      if (i.length / 3 > limits.tris || idx.n / 3 + i.length / 3 > limits.tris) throw new RmError('tris', { max: limits.tris });
      let q = p; if (m) { q = new Float64Array(p.length); const w = m[0] * (m[5] * m[10] - m[6] * m[9]) - m[4] * (m[1] * m[10] - m[2] * m[9]) + m[8] * (m[1] * m[6] - m[2] * m[5]); for (let k = 0; k + 2 < p.length; k += 3) { const x = p[k], y = p[k + 1], z = p[k + 2]; q[k] = m[0] * x + m[4] * y + m[8] * z + m[12]; q[k + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; q[k + 2] = m[2] * x + m[6] * y + m[10] * z + m[14]; } if (w < 0) { i = Array.from(i); for (let k = 0; k + 2 < i.length; k += 3) { const x = i[k + 1]; i[k + 1] = i[k + 2]; i[k + 2] = x; } } }
      for (let k = 0; k < q.length; k++) if (!(Math.abs(q[k]) < FARTHEST)) { B.note('numbers', cur.info.name || cur.info.type || ''); return false; }
      const b = tidyBody(q, i); if (!b) return false; const v0 = pos.n / 3, C = c || [150, 156, 164];
      pos.room(b.pos.length); rgb.room(b.pos.length); for (let k = 0; k < b.pos.length; k++) { const v = b.pos[k], a = k % 3; pos.a[pos.n++] = v; rgb.a[rgb.n++] = C[a]; if (v < cur.box[a]) cur.box[a] = v; if (v > cur.box[a + 3]) cur.box[a + 3] = v; }
      idx.room(b.idx.length); for (const k of b.idx) idx.a[idx.n++] = v0 + k; edges.room(b.edges.length); for (const k of b.edges) edges.a[edges.n++] = v0 + k;
      cur.closed &= b.closed; cur.vol += b.vol; cur.bodies++; return true;
    },
    /** Ends the piece; one with no body is not kept (false). */
    end() {
      const c = cur, f = c.info; cur = null; if (!c.bodies) return false;
      let key = cleanWord(f.key || f.name || f.type || 'piece', 120); const n = (used.get(key) || 0) + 1; used.set(key, n); if (n > 1) key += '~' + n;   // i18n-ignore: not shown
      names.push(cleanWord(f.name)); keys.push(key); vs.push(pos.n / 3); ts.push(idx.n / 3); es.push(edges.n / 2); box.push(...c.box); vol.push(c.vol); closed.push(c.closed); bad.push(f.bad ? 1 : 0); setsOf.push((f.sets || []).filter((x) => x >= 0));
      for (const g of GROUPS) of[g].push(B.group(g, f[g] ?? '')); return true;
    },
    finish(more = {}) {
      const n = names.length; if (!n) throw new RmError(B.odd() ? 'numbers' : 'none');
      const main = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]; for (let i = 0; i < box.length; i++) { const a = i % 6; if (a < 3 ? box[i] < main[a] : box[i] > main[a]) main[a] = box[i]; }
      const origin = [0, 1, 2].map((a) => (main[a] + main[a + 3]) / 2), P = new Float32Array(pos.n); for (let i = 0; i < pos.n; i++) P[i] = pos.a[i] - origin[i % 3];
      return { n, tris: idx.n / 3, origin, pos: P, idx: idx.done(), vs: Uint32Array.from(vs), ts: Uint32Array.from(ts), es: Uint32Array.from(es), edges: edges.done(), rgb: rgb.done(), box: Float32Array.from(box, (v, i) => v - origin[i % 3]), vol: Float32Array.from(vol), closed: Uint8Array.from(closed), bad: Uint8Array.from(bad), names, keys, groups, of: Object.fromEntries(GROUPS.map((g) => [g, Uint16Array.from(of[g])])), sets, setsOf, notes: [...notes.values()], main, ...more };
    },
  };
  return B;
}
/** The arrays a worker hands over without copying them. */
export const buffersOf = (f) => [f.pos, f.idx, f.vs, f.ts, f.es, f.edges, f.rgb, f.box, f.vol, f.closed, f.bad, ...GROUPS.map((g) => f.of[g])].map((a) => a.buffer);

/** The separate bodies of a soup of triangles: lists of triangles that touch by a point. pos: x y z …, idx: triangles; at most `most`, else null. */
export function bodiesOf(pos, idx, most = 20000) {
  const n = pos.length / 3, up = new Int32Array(n).map((_, i) => i), map = new Map(); const root = (i) => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; };
  for (let i = 0; i < n; i++) { const k = pos[3 * i] + ',' + pos[3 * i + 1] + ',' + pos[3 * i + 2], h = map.get(k); if (h === undefined) map.set(k, i); else up[root(i)] = root(h); }
  for (let i = 0; i + 2 < idx.length; i += 3) { const a = root(idx[i]); up[root(idx[i + 1])] = a; up[root(idx[i + 2])] = a; }
  const by = new Map(); for (let i = 0; i + 2 < idx.length; i += 3) { const r = root(idx[i]); let l = by.get(r); if (!l) { if (by.size >= most) return null; by.set(r, l = []); } l.push(idx[i], idx[i + 1], idx[i + 2]); }
  return [...by.values()];
}
