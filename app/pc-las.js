/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pc-las.js — LAS 1.0 to 1.4 (ASPRS), point formats 0 to 10, and the same compressed (LAZ, formats 0 to 3 and 6 to 8: pc-laz.js). No DOM. The points are read in slices.
 *
 *   lasHead(src) → head     { version, format, laz, count, at (first point), len (bytes of one), scale, off, lo, hi, unitMm, unitName, notes }        throws PcError
 *   readLas(src, sink, tell) → what end() is told { colors, inten, notes } and head's unit
 * A point marked as withheld (deleted by who made the file) or as noise is left out and counted.
 */
import { PcError } from './pc-flat.js';
import { readLaz, lazItems } from './pc-laz.js';

const RGB = { 2: 20, 3: 28, 5: 28, 7: 30, 8: 30, 10: 30 }, LEN = [20, 28, 26, 34, 57, 63, 30, 36, 38, 59, 67];
const f64 = (v, o) => v.getFloat64(o, true), u64 = (v, o) => v.getUint32(o, true) + v.getUint32(o + 4, true) * 4294967296, text = (b) => { let s = ''; for (const c of b) { if (!c) break; s += String.fromCharCode(c); } return s; };
export const SURVEY_FOOT = 1200 / 3937 * 1000;
const EPSG = { 9001: ['m', 1000], 9002: ['ft', 304.8], 9003: ['usft', SURVEY_FOOT], 9102: ['deg', 0] };
const named = (mm) => (Math.abs(mm - 1000) < 1e-6 ? 'm' : Math.abs(mm - 304.8) < 1e-7 ? 'ft' : Math.abs(mm - SURVEY_FOOT) < 1e-5 ? 'usft' : Math.abs(mm - 1) < 1e-9 ? 'mm' : '');
/** The unit of length a coordinate system written as text gives (WKT 1 and 2): that of its axes, not that of its ellipsoid. */
export function wktUnit(s) {
  if (s.length > 200000) return null; const deg = /^\s*(GEOGCS|GEOGCRS|GEODCRS|GEODETICCRS)/i.test(s), first = s.replace(/(BASEGEOGCRS|BASEGEODCRS|GEOGCS)\[/i, (m) => '\u0001' + m); let body = first; const i = first.indexOf('\u0001'); if (i > 0) { let d = 0, j = i; for (; j < first.length; j++) { if (first[j] === '[') d++; else if (first[j] === ']' && --d === 0) break; } body = first.slice(0, i) + first.slice(j + 1); }
  if (deg) return { name: 'deg', mm: 0 }; const cut = body.search(/VERT_?C(S|RS)|VERTICALCRS/i), list = [...(cut > 0 ? body.slice(0, cut) : body).matchAll(/(?:LENGTH)?UNIT\s*\[\s*"([^"]{0,60})"\s*,\s*([\d.eE+-]{1,30})/gi)].filter((m) => !/degree|radian|unity|scale|grad/i.test(m[1])), m = list.at(-1), v = m ? Number(m[2]) * 1000 : NaN;
  return v > 0 && Number.isFinite(v) ? { name: named(v), mm: named(v) === 'ft' ? 304.8 : named(v) === 'usft' ? SURVEY_FOOT : v } : null;
}
export async function lasHead(src) {
  const b = await src.read(0, Math.min(src.size, 375)); if (b.length < 227 || text(b.subarray(0, 4)) !== 'LASF') throw new PcError('las'); const v = new DataView(b.buffer, b.byteOffset, b.length), minor = b[25];
  if (!b[24]) throw new PcError('las'); if (b[24] !== 1 || minor > 4) throw new PcError('las-version', { version: b[24] + '.' + minor }); const size = v.getUint16(94, true), at = v.getUint32(96, true), nv = v.getUint32(100, true), f = b[104], laz = (f & 0xc0) !== 0, format = f & 0x3f, len = v.getUint16(105, true), notes = [];
  if (format > 10 || len < LEN[format] || size < 227 || at < size || at > src.size) throw new PcError('las'); if (format === 4 || format === 5 || format === 9 || format === 10) notes.push({ key: 'waves', n: 1 });
  const scale = [131, 139, 147].map((o) => f64(v, o)), off = [155, 163, 171].map((o) => f64(v, o)), hi = [179, 195, 211].map((o) => f64(v, o)), lo = [187, 203, 219].map((o) => f64(v, o)); if (![...scale, ...off].every(Number.isFinite) || scale.some((s) => !(Math.abs(s) > 1e-12 && Math.abs(s) < 1e6))) throw new PcError('las');
  let count = v.getUint32(107, true); if (minor >= 4 && size >= 375 && b.length >= 375) count = u64(v, 247) || count;
  const out = { version: b[24] + '.' + minor, format, laz, count, at, len, scale, off, lo, hi, unitMm: null, unitName: '', notes, zip: null, wkt: '' };
  // the notes before the points: the unit, and how it is packed
  const most = Math.min(at, size + 4e6), h = await src.read(size, most - size), w = new DataView(h.buffer, h.byteOffset, h.length); let o = 0;
  for (let i = 0; i < nv && i < 5000 && o + 54 <= h.length; i++) {
    const user = text(h.subarray(o + 2, o + 18)), id = w.getUint16(o + 18, true), l = w.getUint16(o + 20, true), d = h.subarray(o + 54, o + 54 + l); if (d.length < l) break;
    if (user === 'laszip encoded' && id === 22204) out.zip = d; if (user === 'LASF_Projection' && id === 2112) out.wkt = new TextDecoder().decode(d).replace(/\u0000[\s\S]*$/, '');
    if (user === 'LASF_Projection' && id === 34735 && l >= 8) { const g = new DataView(d.buffer, d.byteOffset, l), n = Math.min(g.getUint16(6, true), (l - 8) / 8 | 0); let model = 0, unit = null; for (let k = 0; k < n; k++) { const q = 8 + 8 * k, key = g.getUint16(q, true), loc = g.getUint16(q + 2, true), val = g.getUint16(q + 6, true); if (loc) continue; if (key === 1024) model = val; if (key === 3076) unit = EPSG[val] || null; } if (model === 2) unit = EPSG[9102]; if (unit) { out.unitName = unit[0]; out.unitMm = unit[1]; } }
    o += 54 + l;
  }
  if (out.wkt) { const u = wktUnit(out.wkt); if (u) { out.unitName = u.name; out.unitMm = u.mm; } } if (out.unitName === 'deg') throw new PcError('degrees');
  if (laz) out.items = lazItems(out.zip, format, len);
  return out;
}
export async function readLas(src, sink, tell) {
  const H = await lasHead(src), { format, len, scale: S, off: O } = H, notes = [...H.notes], rgbAt = RGB[format] || 0, ten = format < 6; let gone = 0, noise = 0;
  const take = (v, o) => {
    if (ten) { const c = v.getUint8(o + 15); if (c & 0x80) { gone++; return; } if ((c & 0x1f) === 7) { noise++; return; } } else { if (v.getUint8(o + 15) & 4) { gone++; return; } const c = v.getUint8(o + 16); if (c === 7 || c === 18) { noise++; return; } }
    const r = rgbAt ? v.getUint16(o + rgbAt, true) : 0, g = rgbAt ? v.getUint16(o + rgbAt + 2, true) : 0, b = rgbAt ? v.getUint16(o + rgbAt + 4, true) : 0; sink.add(v.getInt32(o, true) * S[0] + O[0], v.getInt32(o + 4, true) * S[1] + O[1], v.getInt32(o + 8, true) * S[2] + O[2], r, g, b, v.getUint16(o + 12, true));
  };
  if (H.laz) await readLaz(src, H, take, tell);
  else {
    const have = Math.floor((src.size - H.at) / len), n = Math.min(H.count, have), step = Math.max(1, Math.floor(4e6 / len)); if (have < H.count) notes.push({ key: 'cut', n: H.count - have });
    for (let i = 0; i < n; i += step) { const m = Math.min(step, n - i), b = await src.read(H.at + i * len, m * len), v = new DataView(b.buffer, b.byteOffset, b.length); if (b.length < m * len) throw new PcError('cut'); for (let k = 0; k < m; k++) take(v, k * len); tell((i + m) / n); }
  }
  if (gone) notes.push({ key: 'withheld', n: gone }); if (noise) notes.push({ key: 'noise', n: noise });
  return { colors: !!rgbAt, inten: true, notes, unitMm: H.unitMm, unitName: H.unitName, version: (H.laz ? 'LAZ ' : 'LAS ') + H.version };
}
