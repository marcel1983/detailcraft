/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pc-ply.js — PLY, as text or as binary of either order: the points of its element "vertex". No DOM. Faces are not read (said).
 *
 *   plyHead(src) → { form: 'ascii' | 'le' | 'be', at, elements: [{ name, n, props: [{ name, type, list? }] }] }        readPly(src, sink, tell) → { colors, inten, notes, … }
 */
import { PcError, LIMITS } from './pc-flat.js';
import { eachLine } from './pc-text.js';

const TYPES = { char: 'i1', int8: 'i1', uchar: 'u1', uint8: 'u1', short: 'i2', int16: 'i2', ushort: 'u2', uint16: 'u2', int: 'i4', int32: 'i4', uint: 'u4', uint32: 'u4', float: 'f4', float32: 'f4', double: 'f8', float64: 'f8' };
const READ = { i1: (v, o) => v.getInt8(o), u1: (v, o) => v.getUint8(o), i2: (v, o, l) => v.getInt16(o, l), u2: (v, o, l) => v.getUint16(o, l), i4: (v, o, l) => v.getInt32(o, l), u4: (v, o, l) => v.getUint32(o, l), f4: (v, o, l) => v.getFloat32(o, l), f8: (v, o, l) => v.getFloat64(o, l) };
const NAMES = { x: ['x'], y: ['y'], z: ['z'], r: ['red', 'r', 'diffuse_red'], g: ['green', 'g', 'diffuse_green'], b: ['blue', 'b', 'diffuse_blue'], i: ['intensity', 'scalar_intensity', 'reflectance', 'scalar_reflectance'] };

export async function plyHead(src) {
  const b = await src.read(0, Math.min(src.size, LIMITS.line)), s = new TextDecoder('latin1').decode(b), end = /(^|\n)end_header[ \t]*(\r\n|\n|\r)/.exec(s) || /\rend_header[ \t]*\r/.exec(s); if (!/^ply\s/.test(s) || !end) throw new PcError('ply');
  const out = { form: '', at: end.index + end[0].length, elements: [] }; let el = null;
  for (const line of s.slice(0, end.index).split(/\r\n|\n|\r/).slice(1)) {
    const w = line.trim().split(/\s+/); if (w[0] === 'format') out.form = { ascii: 'ascii', binary_little_endian: 'le', binary_big_endian: 'be' }[w[1]] || '';
    else if (w[0] === 'element') { const n = Number(w[2]); if (!Number.isSafeInteger(n) || n < 0 || out.elements.length > 50) throw new PcError('ply'); out.elements.push(el = { name: w[1], n, props: [] }); }
    else if (w[0] === 'property') { if (!el || el.props.length > 200) throw new PcError('ply'); if (w[1] === 'list') { if (!TYPES[w[2]] || !TYPES[w[3]]) throw new PcError('ply'); el.props.push({ name: w[4], list: TYPES[w[2]], type: TYPES[w[3]] }); } else { if (!TYPES[w[1]]) throw new PcError('ply'); el.props.push({ name: w[2], type: TYPES[w[1]] }); } }
  }
  if (!out.form) throw new PcError('ply'); return out;
}
export async function readPly(src, sink, tell) {
  const H = await plyHead(src), k = H.elements.findIndex((e) => e.name === 'vertex'), V = H.elements[k]; if (!V) throw new PcError('ply'); if (V.props.some((p) => p.list) || H.elements.slice(0, k).some((e) => e.n && e.props.some((p) => p.list))) throw new PcError('ply-list');
  const at = {}; for (const [key, names] of Object.entries(NAMES)) at[key] = V.props.findIndex((p) => names.includes(String(p.name).toLowerCase())); if (at.x < 0 || at.y < 0 || at.z < 0 || (H.form === 'ascii' && Math.max(...Object.values(at)) >= 40)) throw new PcError('ply-xyz');
  const colors = at.r >= 0 && at.g >= 0 && at.b >= 0, inten = at.i >= 0, notes = [], faces = H.elements.find((e) => e.name === 'face' && e.n); if (faces) notes.push({ key: 'faces', n: faces.n }); const one = colors && V.props[at.r].type[0] === 'f' ? 255 : 1;   // colors from 0 to 1
  if (H.form === 'ascii') {
    let skip = H.elements.slice(0, k).reduce((s, e) => s + e.n, 0), n = 0; const cols = [at.x, at.y, at.z, colors ? at.r : -1, colors ? at.g : -1, colors ? at.b : -1, at.i], most = V.props.length;
    await eachLine(src, H.at, { sep: 'space', most: Math.min(most, 40) }, (v, c) => { if (skip > 0) { skip--; return true; } if (n >= V.n) return false; n++; sink.add(c > at.x ? v[at.x] : NaN, c > at.y ? v[at.y] : NaN, c > at.z ? v[at.z] : NaN, colors ? v[cols[3]] * one : 0, colors ? v[cols[4]] * one : 0, colors ? v[cols[5]] * one : 0, inten ? v[at.i] : 0); return n < V.n; }, tell);
    if (n < V.n) notes.push({ key: 'cut', n: V.n - n });
  } else {
    const le = H.form === 'le', size = (e) => e.props.reduce((s, p) => s + Number(p.type[1]), 0), len = size(V), from = H.at + H.elements.slice(0, k).reduce((s, e) => s + e.n * size(e), 0), have = Math.max(0, Math.floor((src.size - from) / len)), n = Math.min(V.n, have), step = Math.max(1, Math.floor(4e6 / len)); let o = 0; const off = V.props.map((p) => { const a = o; o += Number(p.type[1]); return a; });
    const f = (i) => { if (i < 0) return () => 0; const r = READ[V.props[i].type], a = off[i]; return (v, q) => r(v, q + a, le); }, X = f(at.x), Y = f(at.y), Z = f(at.z), R = f(colors ? at.r : -1), G = f(colors ? at.g : -1), B = f(colors ? at.b : -1), I = f(at.i); if (n < V.n) notes.push({ key: 'cut', n: V.n - n });
    for (let i = 0; i < n; i += step) { const m = Math.min(step, n - i), b = await src.read(from + i * len, m * len), v = new DataView(b.buffer, b.byteOffset, b.length); if (b.length < m * len) throw new PcError('cut'); for (let j = 0, q = 0; j < m; j++, q += len) sink.add(X(v, q), Y(v, q), Z(v, q), R(v, q) * one, G(v, q) * one, B(v, q) * one, I(v, q)); tell((i + m) / n); }
  }
  return { colors, inten, notes, unitMm: null, unitName: '', version: 'PLY' };
}
