/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: nothing here is shown. */
/**
 * pc-e57.js — E57 (ASTM E2807): the points of every scan of the file, each put by its pose, in meters. No DOM. Bit-packed integers, scaled integers and numbers of single and double precision;
 * coordinates along the axes or by range and angles. Every page is checked against its sum. Pictures are not read; another way of packing is refused.
 *
 *   e57Head(src) → { scans: [{ name, n, at, props, pose }], total, images }        readE57(src, sink, tell) → { colors, inten, notes, … }        crc32c(bytes, from, to)
 */
import { PcError } from './pc-flat.js';
import { readXml, kid, kidsOf, textOf } from './bcf-xml.js';

const T = []; for (let k = 0; k < 8; k++) T.push(new Uint32Array(256));
for (let i = 0; i < 256; i++) { let c = i; for (let j = 0; j < 8; j++) c = c & 1 ? (c >>> 1) ^ 0x82f63b78 : c >>> 1; T[0][i] = c >>> 0; } for (let i = 0; i < 256; i++) for (let k = 1; k < 8; k++) T[k][i] = (T[k - 1][i] >>> 8) ^ T[0][T[k - 1][i] & 255];
export function crc32c(b, from = 0, to = b.length) {
  const [t0, t1, t2, t3, t4, t5, t6, t7] = T; let c = -1, i = from; for (; i + 8 <= to; i += 8) { c ^= b[i] | b[i + 1] << 8 | b[i + 2] << 16 | b[i + 3] << 24; c = t7[c & 255] ^ t6[(c >>> 8) & 255] ^ t5[(c >>> 16) & 255] ^ t4[c >>> 24] ^ t3[b[i + 4]] ^ t2[b[i + 5]] ^ t1[b[i + 6]] ^ t0[b[i + 7]]; }
  for (; i < to; i++) c = t0[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0;
}
const u64 = (v, o) => v.getUint32(o, true) + v.getUint32(o + 4, true) * 4294967296, view = (b) => new DataView(b.buffer, b.byteOffset, b.length);
/** The file without the sums of its pages. Offsets of the file are "physical" (with them), lengths "logical" (without). */
class Pages {
  constructor(src, page) { this.src = src; this.page = page; this.use = page - 4; this.size = Math.floor(src.size / page) * this.use; }
  at(physical) { return Math.floor(physical / this.page) * this.use + Math.min(physical % this.page, this.use); }
  async read(o, len) {
    if (o < 0 || len < 0 || o + len > this.size) throw new PcError('cut'); const { page, use } = this, p0 = Math.floor(o / use), p1 = Math.ceil((o + len) / use), b = await this.src.read(p0 * page, (p1 - p0) * page), n = p1 - p0, out = new Uint8Array(n * use); if (b.length < n * page) throw new PcError('cut');
    for (let i = 0; i < n; i++) { const q = i * page, e = q + use, c = crc32c(b, q, e); if ((b[e] << 24 | b[e + 1] << 16 | b[e + 2] << 8 | b[e + 3]) >>> 0 !== c && (b[e + 3] << 24 | b[e + 2] << 16 | b[e + 1] << 8 | b[e]) >>> 0 !== c) throw new PcError('e57-sum'); out.set(b.subarray(q, e), i * use); }
    return out.subarray(o - p0 * use, o - p0 * use + len);
  }
}
const num = (x, name, d = 0) => { const s = textOf(x, name).trim(); if (!kid(x, name)) return d; const v = s === '' ? 0 : Number(s); if (!Number.isFinite(v)) throw new PcError('e57'); return v; };
const big = (s, d) => { if (s === undefined) return d; if (!/^\s*-?\d{1,20}\s*$/.test(s)) throw new PcError('e57'); return BigInt(s.trim()); };
function propsOf(proto) {
  const out = []; for (const c of proto?.k || []) {
    const a = c.a || {}, name = c.n.slice(c.n.indexOf(':') + 1); if (out.length > 200) throw new PcError('e57');
    if (a.type === 'Structure') { out.push(...propsOf(c)); continue; }
    if (a.type === 'Float') out.push({ name, kind: 'f', bits: a.precision === 'single' ? 32 : 64, hi: Number(a.maximum) || 0 });
    else if (a.type === 'Integer' || a.type === 'ScaledInteger') { const lo = big(a.minimum, -(2n ** 63n)), hi = big(a.maximum, 2n ** 63n - 1n); if (hi < lo || hi - lo >= 2n ** 64n) throw new PcError('e57'); const scaled = a.type === 'ScaledInteger', scale = scaled && a.scale !== undefined ? Number(a.scale) : 1, off = scaled && a.offset !== undefined ? Number(a.offset) : 0; if (!Number.isFinite(scale) || !Number.isFinite(off)) throw new PcError('e57'); out.push({ name, kind: 'i', bits: hi === lo ? 0 : (hi - lo).toString(2).length, lo, min: Number(lo), hi: Number(hi), scale, off }); }
    else throw new PcError('e57-kind');
  } return out;
}
export async function e57Head(src) {
  const h = await src.read(0, 48), v = view(h); if (h.length < 48 || String.fromCharCode(...h.subarray(0, 8)) !== 'ASTM-E57') throw new PcError('e57'); const page = u64(v, 40), len = u64(v, 32); if (v.getUint32(8, true) !== 1 || page < 64 || page > 1048576 || !Number.isInteger(page)) throw new PcError('e57-kind'); if (u64(v, 16) > src.size) throw new PcError('cut');
  const P = new Pages(src, page); if (len > 8e6) throw new PcError('e57-xml'); const xml = await P.read(P.at(u64(v, 24)), len); let end = xml.length; while (end && !xml[end - 1]) end--; let root; try { root = readXml(xml.subarray(0, end)); } catch { throw new PcError('e57-xml'); }
  const scans = kidsOf(kid(root, 'data3D'), 'vectorChild').map((s, i) => {
    const pts = kid(s, 'points'); if (!pts) return null; const a = pts.a || {}, n = Number(a.recordCount || 0), at = Number(a.fileOffset || 0); if (!Number.isSafeInteger(n) || n < 0 || !Number.isSafeInteger(at) || at < 0) throw new PcError('e57');
    const codecs = kid(pts, 'codecs'); for (const c of codecs?.k || []) if (!kid(c, 'bitPackCodec')) throw new PcError('e57-kind');
    const pose = kid(s, 'pose'), r = kid(pose, 'rotation'), t = kid(pose, 'translation'), q = r ? [num(r, 'w', 1), num(r, 'x'), num(r, 'y'), num(r, 'z')] : [1, 0, 0, 0], l = Math.hypot(...q); if (!(l > 0.5 && l < 2)) throw new PcError('e57');
    const [w, x, y, z] = q.map((c) => c / l); return { name: textOf(s, 'name').trim().slice(0, 80) || String(i + 1), n, at, props: propsOf(kid(pts, 'prototype')), R: [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], T: t ? [num(t, 'x'), num(t, 'y'), num(t, 'z')] : [0, 0, 0] };
  }).filter(Boolean);
  if (scans.length > 10000) throw new PcError('e57-xml'); return { P, scans, total: scans.reduce((s, c) => s + c.n, 0), images: kidsOf(kid(root, 'images2D'), 'vectorChild').length };
}
/** One column of a scan: its bits, as they come in packets. */
class Column {
  constructor(p) { this.p = p; this.b = new Uint8Array(1 << 17); this.n = 0; this.bit = 0; this.out = new Float64Array(8192); this.v = view(this.b); }
  push(x) { const drop = this.bit >> 3; if (drop) { this.b.copyWithin(0, drop, this.n); this.n -= drop; this.bit &= 7; } if (this.n + x.length > this.b.length) { const b = new Uint8Array(2 * (this.n + x.length)); b.set(this.b.subarray(0, this.n)); this.b = b; this.v = view(b); } this.b.set(x, this.n); this.n += x.length; }
  get ready() { return this.p.bits ? Math.floor((this.n * 8 - this.bit) / this.p.bits) : Infinity; }
  take(m) {
    const { p, b, v, out } = this, n = p.bits; let q = this.bit;
    if (p.kind === 'f') { if (q & 7) throw new PcError('e57'); q >>= 3; if (n === 32) for (let i = 0; i < m; i++, q += 4) out[i] = v.getFloat32(q, true); else for (let i = 0; i < m; i++, q += 8) out[i] = v.getFloat64(q, true); this.bit = q * 8; return out; }
    if (!n) out.fill(p.min * p.scale + p.off, 0, m); else if (n > 45) for (let i = 0; i < m; i++, q += n) { let w = 0n; for (let j = (q + n - 1) >> 3; j >= q >> 3; j--) w = w * 256n + BigInt(b[j]); w = (w >> BigInt(q & 7)) & ((1n << BigInt(n)) - 1n); out[i] = Number(w + p.lo) * p.scale + p.off; }
    else { const top = 2 ** n, DIV = [1, 2, 4, 8, 16, 32, 64, 128]; for (let i = 0; i < m; i++, q += n) { let w = 0; for (let j = (q + n - 1) >> 3, a = q >> 3; j >= a; j--) w = w * 256 + b[j]; out[i] = (Math.floor(w / DIV[q & 7]) % top + p.min) * p.scale + p.off; } }
    this.bit = q; return out;
  }
}
export async function readE57(src, sink, tell) {
  const H = await e57Head(src), { P } = H; if (!H.scans.length || !H.total) throw new PcError('none'); let colors = false, inten = false, invalid = 0, done = 0, without = 0; const notes = [];
  for (const S of H.scans) {
    if (!S.n) continue; const cols = S.props.map((p) => new Column(p)), by = (n) => cols.find((c) => c.p.name === n), X = by('cartesianX'), Y = by('cartesianY'), Z = by('cartesianZ'), xyz = X && Y && Z, Ra = by('sphericalRange'), Az = by('sphericalAzimuth'), El = by('sphericalElevation'); if (!xyz && !(Ra && Az && El)) { without++; done += S.n; continue; }
    const bad = by(xyz ? 'cartesianInvalidState' : 'sphericalInvalidState'), C = ['colorRed', 'colorGreen', 'colorBlue'].map(by), col = C.every(Boolean), In = by('intensity'), noC = by('isColorInvalid'), K = col ? C.map((c) => (c.p.kind === 'f' ? 255 / (c.p.hi || 1) : c.p.hi > 255 ? 255 / c.p.hi : 1)) : null, used = cols.filter((c) => [X, Y, Z, bad, ...C, In, noC].includes(c) || (!xyz && [Ra, Az, El].includes(c))); colors ||= col; inten ||= !!In;
    const o0 = P.at(S.at), sh = view(await P.read(o0, 32)); if (sh.getUint8(0) !== 1) throw new PcError('e57'); const end = Math.min(P.size, o0 + u64(sh, 8)); let o = P.at(u64(sh, 16)), left = S.n, buf = null, b0 = 0; const [r0, r1, r2, r3, r4, r5, r6, r7, r8] = S.R, [tx, ty, tz] = S.T;
    while (left > 0) {
      if (o + 4 > end) throw new PcError('cut'); if (!buf || (o + 65536 > b0 + buf.length && b0 + buf.length < end)) { b0 = o; buf = await P.read(o, Math.min(2e6, end - o)); } const v = view(buf), q = o - b0, len = v.getUint16(q + 2, true) + 1, type = buf[q]; if (q + len > buf.length || len < 4) throw new PcError('cut'); o += len; if (type === 0 || type === 2) continue; if (type !== 1) throw new PcError('e57');
      const n = v.getUint16(q + 4, true); if (n !== cols.length) throw new PcError('e57'); let at = q + 6 + 2 * n; for (let i = 0; i < n; i++) { const l = v.getUint16(q + 6 + 2 * i, true); if (at + l > q + len) throw new PcError('e57'); if (used.includes(cols[i])) cols[i].push(buf.subarray(at, at + l)); at += l; }
      for (;;) {
        const m = Math.min(8192, left, ...used.map((c) => c.ready)); if (m < 1) break; for (const c of used) c.take(m); const a = xyz ? X.out : Ra.out, b = xyz ? Y.out : Az.out, c = xyz ? Z.out : El.out;
        for (let i = 0; i < m; i++) { if (bad && bad.out[i]) { invalid++; sink.total++; continue; } let x = a[i], y = b[i], z = c[i]; if (!xyz) { const e = Math.cos(z) * x; z = Math.sin(z) * x; x = Math.cos(y) * e; y = Math.sin(y) * e; } else if (x === 0 && y === 0 && z === 0) { sink.zero++; sink.total++; continue; } const hue = col && !(noC && noC.out[i]); sink.add(r0 * x + r1 * y + r2 * z + tx, r3 * x + r4 * y + r5 * z + ty, r6 * x + r7 * y + r8 * z + tz, hue ? C[0].out[i] * K[0] : 0, hue ? C[1].out[i] * K[1] : 0, hue ? C[2].out[i] * K[2] : 0, In ? In.out[i] : 0); }
        left -= m; done += m;
      } tell(done / H.total);
    }
  }
  if (without && without === H.scans.filter((s) => s.n).length) throw new PcError('e57-kind'); if (without) notes.push({ key: 'scans', n: without }); if (invalid) notes.push({ key: 'invalid', n: invalid }); if (H.images) notes.push({ key: 'images', n: H.images });
  return { colors, inten, notes, unitMm: 1000, unitName: 'm', version: 'E57', scans: H.scans.length };
}
