/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rmod-mesh.js — OBJ and STL files as a reference model (rmod-flat.js). Neither says its unit, so the coordinates stay the file's own (`unitMm` null) and the person chooses. No DOM.
 *
 *   readObj(bytes, { limits, until }) → flat + { kind: 'obj' }     a piece for each object or group (o, g), its material's name as the type; a file with neither is split into its separate bodies
 *   readStl(bytes, { limits, until }) → flat + { kind: 'stl' }     text or binary; split into its separate bodies
 * An OBJ's colors are in another file (.mtl), which is not looked for. Lines, points and curves in it are counted.
 */
import { planeTriangulate } from './ifc/geo-tri.js';
import { flatBuilder, bodiesOf, RmError, LIMITS } from './rmod-flat.js';

/** The lines of a text file, a piece of it at a time, so that a big one is never one string. A line longer than a megabyte is no line of these files. */
function* lines(bytes) {
  const dec = new TextDecoder('utf-8'), STEP = 1 << 22; let rest = '';
  for (let i = 0; i < bytes.length; i += STEP) { const s = rest + dec.decode(bytes.subarray(i, i + STEP), { stream: i + STEP < bytes.length }), l = s.split(/\r\n|\n|\r/); rest = l.pop(); if (rest.length > 1e6) throw new RmError('line'); yield* l; }
  if (rest) yield rest;
}
const convex = (p) => { let sign = 0; const n = [0, 0, 0]; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]); }
  for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], c = p[(i + 2) % p.length], u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - b[k]), s = (u[1] * w[2] - u[2] * w[1]) * n[0] + (u[2] * w[0] - u[0] * w[2]) * n[1] + (u[0] * w[1] - u[1] * w[0]) * n[2]; if (s < 0) return false; sign += s; } return sign > 0; };

export function readObj(bytes, { limits = LIMITS, until = Infinity } = {}) {
  const V = [], B = flatBuilder({ limits, until }), by = new Map(); let o = '', g = '', mat = '', cur = null, tris = 0, other = 0, badFaces = 0, count = 0, buf = '';
  const piece = () => { const k = o + '\u0001' + g; cur = by.get(k); if (!cur) { if (by.size >= limits.pieces) throw new RmError('pieces', { max: limits.pieces }); by.set(k, cur = { o, g, mat, t: [] }); } if (!cur.t.length) cur.mat = mat; };
  for (const raw of lines(bytes)) {
    if (!(++count % 20000)) B.tick(); let s = buf ? buf + raw : raw; buf = ''; if (s.endsWith('\\')) { buf = s.slice(0, -1) + ' '; if (buf.length > 1e6) throw new RmError('line'); continue; }
    s = s.trim(); if (!s || s[0] === '#') continue; const c = s.charCodeAt(0), c1 = s.charCodeAt(1);
    if (c === 118 && (c1 === 32 || c1 === 9)) { const p = s.split(/\s+/); const x = +p[1], y = +p[2], z = +p[3]; if (![x, y, z].every(Number.isFinite)) throw new RmError('obj', { line: count }); V.push(x, y, z); if (V.length > 9 * limits.tris) throw new RmError('tris', { max: limits.tris }); continue; }
    if (c === 102 && (c1 === 32 || c1 === 9)) {
      const n = V.length / 3, f = s.slice(2).trim().split(/\s+/).map((w) => { const i = parseInt(w, 10); return i < 0 ? n + i : i - 1; }); if (f.length < 3 || f.length > 5000 || f.some((i) => !(i >= 0 && i < n))) { badFaces++; continue; }
      if (!cur) piece(); if ((tris += f.length - 2) > limits.tris) throw new RmError('tris', { max: limits.tris });
      if (f.length === 3) { cur.t.push(f[0], f[1], f[2]); continue; } const p = f.map((i) => [V[3 * i], V[3 * i + 1], V[3 * i + 2]]);
      if (convex(p)) for (let i = 1; i + 1 < f.length; i++) cur.t.push(f[0], f[i], f[i + 1]); else for (const i of planeTriangulate([p])) cur.t.push(f[i]);
      continue;
    }
    const m = /^(\w+)\s*(.*)$/.exec(s); if (!m) continue;
    if (m[1] === 'o') { o = m[2]; g = ''; cur = null; } else if (m[1] === 'g') { g = m[2]; cur = null; } else if (m[1] === 'usemtl') mat = m[2]; else if (['l', 'p', 'curv', 'curv2', 'surf'].includes(m[1])) other++;
  }
  if (badFaces && !tris) throw new RmError('obj', { line: 0 });
  const all = [...by.values()].filter((p) => p.t.length), one = all.length === 1 && !all[0].o && !all[0].g;
  for (const p of all) { const own = localOf(V, p.t), list = one ? bodiesOf(own.pos, own.idx) || [own.idx] : [own.idx];
    list.forEach((idx, i) => { B.piece({ name: p.o || p.g || (list.length > 1 ? String(i + 1) : ''), key: (p.o + ' ' + p.g).trim() || String(i + 1), type: p.mat, layer: p.o ? p.g : '' }); const q = list.length > 1 ? localOf(own.pos, idx) : own; B.part(q.pos, q.idx); if (!B.end()) B.note('empty', p.o || p.g); }); }
  if (badFaces) B.note('faces', '', badFaces); if (other) B.note('lines3d', '', other); if (all.some((p) => p.mat)) B.note('mtl');
  return B.finish({ kind: 'obj', version: '', unitMm: null, unitName: '', axes: [] });
}
/** Only the points these triangles use. */
function localOf(V, t) { const to = new Map(), pos = [], idx = new Array(t.length); for (let i = 0; i < t.length; i++) { let k = to.get(t[i]); if (k === undefined) { k = pos.length / 3; to.set(t[i], k); pos.push(V[3 * t[i]], V[3 * t[i] + 1], V[3 * t[i] + 2]); } idx[i] = k; } return { pos, idx }; }

/** Whether these bytes are a binary STL: its length is what its count of triangles says. */
export const binaryStl = (b) => b.length >= 84 && 84 + 50 * new DataView(b.buffer, b.byteOffset, b.length).getUint32(80, true) === b.length;
export function readStl(bytes, { limits = LIMITS, until = Infinity } = {}) {
  const B = flatBuilder({ limits, until }), solids = [];
  if (binaryStl(bytes)) {
    const d = new DataView(bytes.buffer, bytes.byteOffset, bytes.length), n = d.getUint32(80, true); if (n > limits.tris) throw new RmError('tris', { max: limits.tris }); if (!n) throw new RmError('none');
    const pos = new Float64Array(9 * n); for (let i = 0; i < n; i++) for (let k = 0; k < 9; k++) pos[9 * i + k] = d.getFloat32(84 + 50 * i + 12 + 4 * k, true); solids.push({ name: '', pos });
  } else {
    let cur = null, count = 0, n = 0, ended = false;
    for (const raw of lines(bytes)) {
      if (!(++count % 20000)) B.tick(); const s = raw.trim(); if (!s) continue; const w = s.split(/\s+/), k = w[0].toLowerCase();
      if (k === 'solid') { solids.push(cur = { name: s.slice(5).trim(), pos: [] }); ended = false; } else if (k === 'vertex') { if (!cur) solids.push(cur = { name: '', pos: [] }); const v = [+w[1], +w[2], +w[3]]; if (!v.every(Number.isFinite)) throw new RmError('stl'); cur.pos.push(...v); if (++n > 3 * limits.tris) throw new RmError('tris', { max: limits.tris }); } else if (k === 'endsolid') { ended = true; if (cur && !cur.name) cur.name = s.slice(8).trim(); }
      if (solids.length > limits.pieces) throw new RmError('pieces', { max: limits.pieces });
    }
    if (!n || n % 3 || !ended) throw new RmError(n ? 'cut' : 'stl');
  }
  for (const s of solids) {
    const n = s.pos.length / 3, idx = Array.from({ length: n }, (_, i) => i), list = bodiesOf(s.pos, idx) || [idx];
    list.forEach((l, i) => { const q = list.length > 1 ? localOf(s.pos, l) : { pos: s.pos, idx: l }; B.piece({ name: (s.name || '') + (list.length > 1 ? (s.name ? ' ' : '') + (i + 1) : ''), key: (s.name || 'solid') + ' ' + (i + 1), type: '', layer: solids.length > 1 ? s.name : '' }); B.part(q.pos, q.idx); if (!B.end()) B.note('empty'); });
  }
  return B.finish({ kind: 'stl', version: '', unitMm: null, unitName: '', axes: [] });
}
