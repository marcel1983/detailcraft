/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: nothing here is shown. */
/**
 * pc-laz.js — the points of a compressed LAS file (LAZ), chunk by chunk: point formats 0 to 3 as they are usually packed (version 2, one stream) and 6 to 8 (version 3, in layers). No DOM.
 *
 *   lazItems(record, format, len) → items        the packing its header record says; throws PcError('laz-kind') for one that is not read here
 *   readLaz(src, head, take, tell)               take(view, 0) with each point as LAS writes it (what is not used here, the GPS time and the angles, is left at zero)
 * What is read is checked, as a wrong step in such a stream gives wrong numbers from there on: each stream must end where the file says, and each point must lie in the box the header says.
 * When one does not, nothing of the file is shown (PcError 'laz-check').
 */
import { PcError } from './pc-flat.js';

// ---- the arithmetic decoder and its models ----
const MIN = 0x1000000;
class Dec {
  constructor(b, at, end) { this.b = b; this.p = at; this.end = end; this.len = 0xffffffff; this.v = 0; for (let i = 0; i < 4; i++) this.v = (this.v * 256 + this.byte()); }
  byte() { const p = this.p++; return p < this.end ? this.b[p] : 0; }
  more() { let v = this.v, l = this.len; do { v = ((v << 8) | this.byte()) >>> 0; l = (l << 8) >>> 0; } while (l < MIN); this.v = v; this.len = l; }
  bit(m) { const x = m.prob * (this.len >>> 13), one = this.v >= x; if (one) { this.v -= x; this.len -= x; } else { this.len = x; m.zero++; } if (this.len < MIN) this.more(); if (--m.left === 0) m.update(); return one ? 1 : 0; }
  sym(m) {
    const v = this.v, L = this.len >>> 15, D = m.dist; let s, n, y = this.len;
    if (m.shift) { const dv = Math.floor(v / L), t = dv >>> m.shift; s = m.table[t]; n = m.table[t + 1] + 1; while (n > s + 1) { const k = (s + n) >>> 1; if (D[k] > dv) n = k; else s = k; } }
    else { s = 0; n = m.n; let k = n >>> 1; do { if (L * D[k] > v) n = k; else s = k; } while ((k = (s + n) >>> 1) !== s); }
    const x = D[s] * L; if (s !== m.n - 1) y = D[s + 1] * L; this.v = v - x; this.len = y - x; if (this.len < MIN) { if (!(this.len > 0)) throw new PcError('laz-check'); this.more(); } m.count[s]++; if (--m.left === 0) m.update(); return s;
  }
  bits(n) { if (n > 19) { const a = this.bits(16); return (this.bits(n - 16) * 65536 + a) >>> 0; } this.len >>>= n; const s = Math.floor(this.v / this.len); this.v -= this.len * s; if (this.len < MIN) this.more(); if (s >= 2 ** n) throw new PcError('laz-check'); return s; }
  int() { const a = this.bits(16); return (this.bits(16) * 65536 + a) >>> 0; }
}
class Bit { constructor() { this.zero = 1; this.all = 2; this.prob = 4096; this.cycle = this.left = 4; }
  update() { this.all += this.cycle; if (this.all > 8192) { this.all = (this.all + 1) >>> 1; this.zero = (this.zero + 1) >>> 1; if (this.zero === this.all) this.all++; } this.prob = Math.floor(this.zero * Math.floor(0x80000000 / this.all) / 262144); this.cycle = Math.min(64, (5 * this.cycle) >>> 2); this.left = this.cycle; } }
class Model {
  constructor(n) { this.n = n; this.count = new Uint32Array(n).fill(1); this.dist = new Uint32Array(n); this.shift = 0; this.table = null; this.size = 0; if (n > 16) { let b = 3; while (n > 1 << (b + 2)) b++; this.size = 1 << b; this.shift = 15 - b; this.table = new Uint32Array(this.size + 2); } this.total = 0; this.cycle = n; this.update(); this.left = this.cycle = (n + 6) >>> 1; }
  update() {
    const { n, count, dist, table, size, shift } = this; this.total += this.cycle; if (this.total > 32768) { this.total = 0; for (let i = 0; i < n; i++) this.total += (count[i] = (count[i] + 1) >>> 1); }
    const k = Math.floor(0x80000000 / this.total); let sum = 0, s = 0; for (let i = 0; i < n; i++) { dist[i] = Math.floor(k * sum / 65536); sum += count[i]; if (table) { const w = dist[i] >>> shift; while (s < w) table[++s] = i - 1; } } if (table) { table[0] = 0; while (s <= size) table[++s] = n - 1; }
    this.cycle = Math.min((n + 6) << 3, (5 * this.cycle) >>> 2); this.left = this.cycle;
  }
}
/** Numbers told as what they are off from a guess. */
class Num {
  constructor(bits, contexts = 1) { this.bits = bits; this.range = bits < 32 ? 2 ** bits : 0; this.sizes = Array.from({ length: contexts }, () => new Model(bits + 1)); this.zero = new Bit(); this.fix = [null]; for (let i = 1; i <= bits; i++) this.fix.push(null); this.k = 0; }
  get(d, guess, context = 0) {
    const k = this.k = d.sym(this.sizes[context]); let c; if (!k) c = d.bit(this.zero); else if (k < 32) { const m = (this.fix[k] ||= new Model(1 << Math.min(k, 8))); c = d.sym(m); if (k > 8) c = c * 2 ** (k - 8) + d.bits(k - 8); if (c >= 2 ** (k - 1)) c += 1; else c -= 2 ** k - 1; } else c = -2147483648;
    let r = guess + c; if (this.range) { if (r < 0) r += this.range; else if (r >= this.range) r -= this.range; return r; } return r | 0;
  }
}
/** The middle one of the last few, kept as they come. */
class Mid { constructor() { this.v = [0, 0, 0, 0, 0]; this.high = true; }
  add(x) { const v = this.v; if (this.high) { if (x < v[2]) { v[4] = v[3]; v[3] = v[2]; if (x < v[0]) { v[2] = v[1]; v[1] = v[0]; v[0] = x; } else if (x < v[1]) { v[2] = v[1]; v[1] = x; } else v[2] = x; } else { if (x < v[3]) { v[4] = v[3]; v[3] = x; } else v[4] = x; this.high = false; } }
    else if (v[2] < x) { v[0] = v[1]; v[1] = v[2]; if (v[4] < x) { v[2] = v[3]; v[3] = v[4]; v[4] = x; } else if (v[3] < x) { v[2] = v[3]; v[3] = x; } else v[2] = x; } else { if (v[1] < x) { v[0] = v[1]; v[1] = x; } else v[0] = x; this.high = true; } } }
const models = (n, size) => { const l = new Array(n).fill(null); return (i) => (l[i] ||= new Model(size)); }, fold = (v) => v & 255, clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);

// ---- the items of a point ----
/** Three colors of 16 bits, byte by byte, as they differ from those of the point before. */
class Rgb {
  constructor(first) { this.last = first; this.used = new Model(128); this.m = models(6, 256); }
  get(d) {
    const s = d.sym(this.used), L = this.last, m = (i) => d.sym(this.m(i)), [r, g, b] = L, r0 = s & 1 ? fold(m(0) + (r & 255)) : r & 255, r1 = s & 2 ? fold(m(1) + (r >> 8)) : r >> 8; if (!(s & 64)) { const v = r1 << 8 | r0; return (this.last = [v, v, v]); }
    let q = r0 - (r & 255); const g0 = s & 4 ? fold(m(2) + clamp(q + (g & 255))) : g & 255; let b0 = b & 255; if (s & 16) { const c = m(4); q = Math.trunc((q + g0 - (g & 255)) / 2); b0 = fold(c + clamp(q + (b & 255))); }
    q = r1 - (r >> 8); const g1 = s & 8 ? fold(m(3) + clamp(q + (g >> 8))) : g >> 8; let b1 = b >> 8; if (s & 32) { const c = m(5); q = Math.trunc((q + g1 - (g >> 8)) / 2); b1 = fold(c + clamp(q + (b >> 8))); }
    return (this.last = [r1 << 8 | r0, g1 << 8 | g0, b1 << 8 | b0]);
  }
}
const MAP10 = ['fedcba98', 'e0136aa9', 'd1247bba', 'c3458ccb', 'b6789ddc', 'aabcdeed', '9abcdefe', '89abcdef'].map((r) => [...r].map((c) => parseInt(c, 16)));
class Point10 {
  constructor(v) { this.x = v.getInt32(0, true); this.y = v.getInt32(4, true); this.z = v.getInt32(8, true); this.i = v.getUint16(12, true); this.bits = v.getUint8(14); this.cls = v.getUint8(15); this.ang = v.getUint8(16); this.user = v.getUint8(17); this.src = v.getUint16(18, true);
    this.what = new Model(64); this.nI = new Num(16, 4); this.nS = new Num(16); this.mBits = models(256, 256); this.mCls = models(256, 256); this.mAng = models(2, 256); this.mUser = models(256, 256); this.dx = new Num(32, 2); this.dy = new Num(32, 22); this.dz = new Num(32, 20); this.mx = Array.from({ length: 16 }, () => new Mid()); this.my = Array.from({ length: 16 }, () => new Mid()); this.li = new Array(16).fill(0); this.lz = new Array(8).fill(0); }
  get(d) {
    const w = d.sym(this.what); if (w & 32) this.bits = d.sym(this.mBits(this.bits)); const r = this.bits & 7, n = (this.bits >> 3) & 7, m = MAP10[n][r], l = Math.abs(n - r), one = n === 1 ? 1 : 0;
    if (w) { if (w & 16) { this.i = this.nI.get(d, this.li[m], m < 3 ? m : 3); this.li[m] = this.i; } else this.i = this.li[m]; if (w & 8) this.cls = d.sym(this.mCls(this.cls)); if (w & 4) this.ang = fold(d.sym(this.mAng((this.bits >> 6) & 1)) + this.ang); if (w & 2) this.user = d.sym(this.mUser(this.user)); if (w & 1) this.src = this.nS.get(d, this.src); }
    let q = this.dx.get(d, this.mx[m].v[2], one); this.x = (this.x + q) | 0; this.mx[m].add(q); let k = this.dx.k; q = this.dy.get(d, this.my[m].v[2], one + (k < 20 ? k & ~1 : 20)); this.y = (this.y + q) | 0; this.my[m].add(q);
    k = (this.dx.k + this.dy.k) >> 1; this.z = this.lz[l] = this.dz.get(d, this.lz[l], one + (k < 18 ? k & ~1 : 18));
  }
  put(v) { v.setInt32(0, this.x, true); v.setInt32(4, this.y, true); v.setInt32(8, this.z, true); v.setUint16(12, this.i, true); v.setUint8(14, this.bits); v.setUint8(15, this.cls); }
}
/** The GPS time: not used, but in one stream with the rest, so each step of it must be taken. Its value as two halves, as the numbers go over 32 bits. */
class Gps {
  constructor(v, o) { this.at = 0; this.next = 0; this.t = [0n, 0n, 0n, 0n]; this.t[0] = v.getBigInt64(o, true); this.diff = [0, 0, 0, 0]; this.odd = [0, 0, 0, 0]; this.multi = new Model(516); this.zero = new Model(6); this.n = new Num(32, 9); }
  whole(d) { this.next = (this.next + 1) & 3; const hi = this.n.get(d, Number(BigInt.asIntN(32, this.t[this.at] >> 32n)), 8); this.t[this.next] = BigInt.asIntN(64, (BigInt(hi) << 32n) | BigInt(d.int())); this.at = this.next; this.diff[this.at] = 0; this.odd[this.at] = 0; }
  get(d) {
    for (let turn = 0; turn < 8; turn++) {   // to another of the four series, at most a few times
      const a = this.at, D = this.diff, plus = (v) => { this.t[a] = BigInt.asIntN(64, this.t[a] + BigInt(v)); };
      if (D[a] === 0) { const m = d.sym(this.zero); if (m === 0) return; if (m === 1) { D[a] = this.n.get(d, 0, 0); plus(D[a]); this.odd[a] = 0; return; } if (m === 2) { this.whole(d); return; } this.at = (a + m - 2) & 3; continue; }
      const m = d.sym(this.multi); if (m === 1) { plus(this.n.get(d, D[a], 1)); this.odd[a] = 0; return; }
      if (m < 511) {
        let g; const far = () => { if (++this.odd[a] > 3) { D[a] = g; this.odd[a] = 0; } }, by = (k) => Math.imul(k, D[a]);
        if (m === 0) { g = this.n.get(d, 0, 7); far(); } else if (m < 500) g = this.n.get(d, by(m), m < 10 ? 2 : 3); else if (m === 500) { g = this.n.get(d, by(500), 4); far(); } else { const k = 500 - m; if (k > -10) g = this.n.get(d, by(k), 5); else { g = this.n.get(d, by(-10), 6); far(); } }
        plus(g); return;
      }
      if (m === 511) return; if (m === 512) { this.whole(d); return; } this.at = (a + m - 512) & 3;
    }
    throw new PcError('laz-check');
  }
}
class Extra { constructor(b) { this.last = [...b]; this.m = b.map ? Array.from(b, () => new Model(256)) : []; } get(d) { for (let i = 0; i < this.m.length; i++) this.last[i] = fold(this.last[i] + d.sym(this.m[i])); } }

/** The six kinds a return is told apart by: the only one, the first and the last of two, and of more the first, one between and the last. */
const kind14 = (n, r) => (n === 0 || r === 0 || r > n ? [0, 1, 2, 3, 4, 5, 3, 4, 4, 5, 5, 5, 5, 5, 5, 5][Math.max(n, r)] : n === 1 ? 0 : n === 2 ? r : r === 1 ? 3 : r === n ? 5 : 4);
class Point14 {   // one for each channel of the scanner
  constructor(o) { this.o = { ...o }; this.what = new Array(8).fill(null).map(() => new Model(128)); this.chan = new Model(3); this.mN = models(16, 16); this.same = new Model(13); this.mR = models(16, 16); this.dx = new Num(32, 2); this.dy = new Num(32, 22); this.dz = new Num(32, 20); this.mCls = models(64, 256); this.mFlag = models(64, 64); this.nI = new Num(16, 4); this.li = new Array(8).fill(o.i); this.mx = Array.from({ length: 12 }, () => new Mid()); this.my = Array.from({ length: 12 }, () => new Mid()); this.lz = new Array(8).fill(o.z); this.rgb = null; }
}
function chunk14(b, n, H, take, rec, out) {
  const v = new DataView(b.buffer, b.byteOffset, b.length), color = H.items.rgb, first = H.items.first; let at = first; if (b.length < first + 4) throw new PcError('laz-check'); if (v.getUint32(at, true) !== n) throw new PcError('laz-check'); at += 4; const nL = 9 + (H.format === 6 ? 0 : H.format === 7 ? 1 : 2) + H.items.extra, sizes = []; if (b.length < at + 4 * nL) throw new PcError('laz-check'); for (let i = 0; i < nL; i++) { sizes.push(v.getUint32(at, true)); at += 4; }
  const layer = sizes.map((s) => { const d = s ? [at, at + s] : null; at += s; return d; }); if (at > b.length) throw new PcError('laz-check'); const D = (i) => (layer[i] ? new Dec(b, ...layer[i]) : null), xy = D(0), dz = D(1), dc = D(2), df = D(3), di = D(4), dr = color ? D(9) : null; if (!xy) throw new PcError('laz-check');
  const q = v.getUint8(14), f = v.getUint8(15), o = { x: v.getInt32(0, true), y: v.getInt32(4, true), z: v.getInt32(8, true), i: v.getUint16(12, true), r: q & 15, n: q >> 4, flags: (f & 15) | ((f >> 6) & 1) << 4 | (f >> 7) << 5, cls: v.getUint8(16), gps: 0 }, ctx = [null, null, null, null]; let c = (f >> 4) & 3; ctx[c] = new Point14(o); const rgb0 = color ? [v.getUint16(30, true), v.getUint16(32, true), v.getUint16(34, true)] : null; let rgb = rgb0; if (color) ctx[c].rgb = new Rgb(rgb0);
  const put = (p) => { rec.setInt32(0, p.x, true); rec.setInt32(4, p.y, true); rec.setInt32(8, p.z, true); rec.setUint16(12, p.i, true); rec.setUint8(15, p.flags & 15); rec.setUint8(16, p.cls); if (color) for (let k = 0; k < 3; k++) rec.setUint16(30 + 2 * k, rgb[k], true); out(p); take(rec, 0); }; put(ctx[c].o);
  for (let j = 1; j < n; j++) {
    let C = ctx[c], p = C.o; const w = xy.sym(C.what[(p.r === 1 ? 1 : 0) + (p.r >= p.n ? 2 : 0) + (p.gps ? 4 : 0)]); if (w & 64) { const to = (c + xy.sym(C.chan) + 1) & 3; if (!ctx[to]) { ctx[to] = new Point14(p); if (color) ctx[to].rgb = new Rgb(C.rgb.last); } c = to; C = ctx[c]; p = C.o; }
    const gps = w & 16 ? 1 : 0, r0 = p.r; if (w & 4) p.n = xy.sym(C.mN(p.n)); const how = w & 3; if (how === 1) p.r = (r0 + 1) & 15; else if (how === 2) p.r = (r0 + 15) & 15; else if (how === 3) p.r = gps ? xy.sym(C.mR(r0)) : (r0 + xy.sym(C.same) + 2) & 15;
    const m = 2 * kind14(p.n, p.r) + gps, l = Math.min(7, Math.abs(p.n - p.r)), cpr = (p.r === 1 ? 2 : 0) + (p.r >= p.n ? 1 : 0), one = p.n === 1 ? 1 : 0; let g = C.dx.get(xy, C.mx[m].v[2], one); p.x = (p.x + g) | 0; C.mx[m].add(g); let k = C.dx.k; g = C.dy.get(xy, C.my[m].v[2], one + (k < 20 ? k & ~1 : 20)); p.y = (p.y + g) | 0; C.my[m].add(g);
    if (dz) { k = (C.dx.k + C.dy.k) >> 1; p.z = C.lz[l] = C.dz.get(dz, C.lz[l], one + (k < 18 ? k & ~1 : 18)); } if (dc) p.cls = dc.sym(C.mCls(((p.cls & 31) << 1) + (cpr === 3 ? 1 : 0))); if (df) p.flags = df.sym(C.mFlag(p.flags)); if (di) { const s = (cpr << 1) | gps; p.i = C.li[s] = C.nI.get(di, C.li[s], cpr); } p.gps = gps;
    if (color) rgb = dr ? C.rgb.get(dr) : C.rgb.last; put(p);
  }
  for (const [d, i] of [[xy, 0], [dz, 1], [dc, 2], [df, 3], [di, 4], [dr, 9]]) if (d && !ended(d, sizes[i])) throw new PcError('laz-check');
}
/** A stream read to its end leaves at most a few bytes, those its writer closes it with, and does not go past them by more than those it looks ahead. */
const ended = (d, size) => d.p <= d.end + 4 && d.p >= d.end - Math.min(size, 8);
function chunk10(b, n, H, take, rec, out) {
  const v = new DataView(b.buffer, b.byteOffset, b.length), { gps, rgb, first, extra } = H.items; if (b.length < first) throw new PcError('laz-check'); for (let i = 0; i < 20; i++) rec.setUint8(i, b[i]); const p = new Point10(v), g = gps ? new Gps(v, 20) : null, c = 20 + (gps ? 8 : 0), color = rgb ? new Rgb([v.getUint16(c, true), v.getUint16(c + 2, true), v.getUint16(c + 4, true)]) : null, e = extra ? new Extra(b.subarray(first - extra, first)) : null;
  const put = () => { p.put(rec); if (color) for (let k = 0; k < 3; k++) rec.setUint16(c + 2 * k, color.last[k], true); out(p); take(rec, 0); }; put(); if (n < 2) return; const d = new Dec(b, first, b.length);
  for (let j = 1; j < n; j++) { p.get(d); if (g) g.get(d); if (color) color.get(d); if (e) e.get(d); put(); } if (!ended(d, b.length - first)) throw new PcError('laz-check');
}

// ---- the file ----
const TYPES = { 0: 'extra', 6: 'point', 7: 'gps', 8: 'rgb', 10: 'point14', 11: 'rgb14', 12: 'nir14', 14: 'extra14' };
export function lazItems(rec, format, len) {
  if (!rec || rec.length < 34) throw new PcError('laz'); const v = new DataView(rec.buffer, rec.byteOffset, rec.length), how = v.getUint16(0, true), n = v.getUint16(32, true), out = { how, chunk: v.getUint32(12, true), gps: false, rgb: false, extra: 0, first: 0 }, seen = []; if (v.getUint16(2, true) !== 0 || rec.length < 34 + 6 * n || n < 1 || n > 8) throw new PcError('laz-kind');
  for (let i = 0; i < n; i++) { const t = v.getUint16(34 + 6 * i, true), size = v.getUint16(36 + 6 * i, true), ver = v.getUint16(38 + 6 * i, true), k = TYPES[t]; if (!k || ver !== (how === 3 ? 3 : 2)) { if (!(k && how === 3 && ver === 4)) throw new PcError('laz-kind'); } out.first += size; seen.push(k); if (k === 'gps') out.gps = true; if (k === 'rgb' || k === 'rgb14' || k === 'nir14') out.rgb = true; if (k === 'extra' || k === 'extra14') out.extra = size; }
  const want = { 0: 'point', 1: 'point,gps', 2: 'point,rgb', 3: 'point,gps,rgb', 6: 'point14', 7: 'point14,rgb14', 8: 'point14,nir14' }[format]; if (!want || seen.filter((k) => !k.startsWith('extra')).join() !== want || how !== (format < 6 ? 2 : 3) || out.first !== len || !(out.chunk > 0)) throw new PcError('laz-kind');
  return out;
}
export async function readLaz(src, H, take, tell) {
  const get = async (o, l) => { const b = await src.read(o, l); if (b.length < l) throw new PcError('cut'); return b; }, big = (b, o = 0) => { const v = new DataView(b.buffer, b.byteOffset, b.length); return v.getUint32(o, true) + v.getInt32(o + 4, true) * 4294967296; };
  let tab = big(await get(H.at, 8)); if (tab < 0) tab = big(await get(src.size - 8, 8)); const from = H.at + 8; if (!(tab >= from && tab + 8 <= src.size)) throw new PcError('cut');
  const h = await get(tab, 8), nC = new DataView(h.buffer, h.byteOffset, 8).getUint32(4, true), any = H.items.chunk === 0xffffffff; if (nC < 1 || nC > 2e7 || (!any && Math.ceil(H.count / H.items.chunk) > nC)) throw new PcError('laz-check');
  const tb = await src.read(tab + 8, Math.min(src.size - tab - 8, 16 * nC + 64)), d = new Dec(tb, 0, tb.length), num = new Num(32, 2), rec = new DataView(new ArrayBuffer(Math.max(64, H.len))); let at = from, left = H.count, size = 0, count = 0; const sizes = [], counts = [];
  for (let i = 0; i < nC; i++) { if (any) counts.push(count = num.get(d, count, 0)); sizes.push(size = num.get(d, size, 1)); if (d.p > d.end + 8) throw new PcError('laz-check'); }
  const lo = H.lo.map((v, k) => Math.round((v - H.off[k]) / H.scale[k])), hi = H.hi.map((v, k) => Math.round((v - H.off[k]) / H.scale[k])), sane = [...lo, ...hi].every(Number.isFinite), L = lo.map((v, k) => Math.min(v, hi[k]) - 1), U = hi.map((v, k) => Math.max(v, lo[k]) + 1);
  const out = (p) => { if (sane && (p.x < L[0] || p.x > U[0] || p.y < L[1] || p.y > U[1] || p.z < L[2] || p.z > U[2])) throw new PcError('laz-check'); }; if (!sane) throw new PcError('laz-check');
  for (let i = 0; i < nC && left > 0; i++) { const n = Math.min(left, any ? counts[i] : H.items.chunk), s = sizes[i]; if (!(n > 0 && s > 0) || at + s > tab) throw new PcError('laz-check'); if (s > 256e6 || n > 50e6) throw new PcError('laz-kind'); const b = await get(at, s); (H.format < 6 ? chunk10 : chunk14)(b, n, H, take, rec, out); at += s; left -= n; tell(1 - left / H.count); }
  if (left > 0) throw new PcError('cut');
}
