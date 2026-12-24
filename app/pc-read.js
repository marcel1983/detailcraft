/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pc-read.js — a file of a laser scan, whatever its kind → its points (pc-flat.js). No DOM; runs in the worker. The file is read in slices.
 *
 *   srcOf(file or bytes) → { size, read(offset, length) → Promise<bytes> }        kindOf(first bytes, name) → 'las' | 'ply' | 'e57' | 'text' | a word of pc.err (what cannot be read)
 *   markOf(src) → 'p53-<14 figures>-<size>'     from the size and pieces spread over the file: a file of many gigabytes is told apart at once (all of it is looked at up to 8 MB)
 *   headOf(src, name) → { kind, version, count, unitMm, unitName, text: { lines, how } | null, mark }
 *   readCloud(src, { name, how, most, crop }, tell) → flat with { kind, version, unitMm, unitName, colors, inten, mark }        throws PcError
 */
import { PcError, LIMITS, Sink, MOST_FIRST } from './pc-flat.js';
import { lasHead, readLas } from './pc-las.js';
import { plyHead, readPly } from './pc-ply.js';
import { textHead, readText } from './pc-text.js';
import { e57Head, readE57 } from './pc-e57.js';

export function srcOf(f) {
  if (f instanceof Uint8Array) return { size: f.length, read: async (o, l) => f.subarray(o, o + l) };
  return { size: f.size, read: async (o, l) => { try { return new Uint8Array(await f.slice(o, Math.min(f.size, o + l)).arrayBuffer()); } catch { throw new PcError('gone'); } } };
}
export function kindOf(b, name = '') {
  const s = String.fromCharCode(...b.subarray(0, 8)), ext = /\.([a-z0-9]+)$/i.exec(name)?.[1].toLowerCase() || ''; if (s.startsWith('LASF')) return 'las'; if (s === 'ASTM-E57') return 'e57'; if (/^ply\s/.test(s)) return 'ply'; if (['ptx'].includes(ext)) return 'ptx';
  if (['rcp', 'rcs', 'pod', 'fls', 'lsproj', 'dp', 'zfs', 'ptg', 'ptb', 'rwp', 'lgs', 'pcd', 'copc'].includes(ext)) return 'maker'; if (b[0] === 0x50 && b[1] === 0x4b) return 'zip'; return b.includes(0) ? 'kind' : 'text';
}
export async function markOf(src) {
  let a = 0xdeadbeef ^ (src.size | 0), b = 0x41c6ce57 ^ Math.floor(src.size / 4294967296); const eat = (x) => { for (let i = 0; i < x.length; i++) { a = Math.imul(a ^ x[i], 2654435761); b = Math.imul(b ^ x[i], 1597334677); } };
  if (src.size <= 8e6) eat(await src.read(0, src.size)); else { const big = 262144, n = 254, step = Math.floor((src.size - 2 * big) / n); eat(await src.read(0, big)); for (let i = 0; i < n; i++) eat(await src.read(big + i * step, 4096)); eat(await src.read(src.size - big, big)); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return 'p53-' + (4294967296 * (2097151 & b) + (a >>> 0)).toString(16).padStart(14, '0') + '-' + src.size;
}
export async function headOf(src, name = '') {
  if (!src.size) throw new PcError('empty'); if (src.size > LIMITS.bytes) throw new PcError('big', { max: LIMITS.bytes / 1e9 }); const kind = kindOf(await src.read(0, 4096), name), out = { kind, version: '', count: 0, unitMm: null, unitName: '', text: null, scans: 0 };
  if (kind === 'las') { const h = await lasHead(src); Object.assign(out, { version: (h.laz ? 'LAZ ' : 'LAS ') + h.version, count: h.count, unitMm: h.unitMm, unitName: h.unitName }); if (!h.count) throw new PcError('none'); }
  else if (kind === 'ply') { const h = await plyHead(src); out.version = 'PLY'; out.count = h.elements.find((e) => e.name === 'vertex')?.n || 0; if (!out.count) throw new PcError('none'); }
  else if (kind === 'e57') { const h = await e57Head(src); Object.assign(out, { version: 'E57', count: h.total, unitMm: 1000, unitName: 'm', scans: h.scans.length }); if (!h.total) throw new PcError('none'); }
  else if (kind === 'text') { const h = await textHead(src); if (h.ptx) throw new PcError('ptx'); out.text = { lines: h.lines.slice(0, 40).map((l) => l.slice(0, 400)), how: h.how }; }
  else throw new PcError(kind);
  out.mark = await markOf(src); return out;
}
export async function readCloud(src, { name = '', how = null, most = MOST_FIRST, crop = null } = {}, tell = () => {}) {
  if (!src.size) throw new PcError('empty'); if (src.size > LIMITS.bytes) throw new PcError('big', { max: LIMITS.bytes / 1e9 }); const kind = kindOf(await src.read(0, 4096), name), sink = new Sink({ most, crop }), say = (part) => tell({ part: Math.min(1, part), n: sink.total, kept: sink.n }); let r;
  if (kind === 'las') r = await readLas(src, sink, say); else if (kind === 'ply') r = await readPly(src, sink, say); else if (kind === 'e57') r = await readE57(src, sink, say);
  else if (kind === 'text') { if (!how) { const h = await textHead(src); if (h.ptx) throw new PcError('ptx'); how = h.how; } r = await readText(src, how, sink, say); } else throw new PcError(kind);
  const flat = sink.end(r); return Object.assign(flat, { kind, version: r.version, unitMm: r.unitMm, unitName: r.unitName, scans: r.scans || 0, mark: await markOf(src) });
}
