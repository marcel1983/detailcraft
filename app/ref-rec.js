/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ref-rec.js — a drawing laid under the model as a background: what the model keeps of it, checked, and where its points are. No DOM. The lines themselves are read
 * from the file when they are needed (ref-read.js, ref-pdf.js).
 *
 * state.backgrounds = [{ id: 'u<n>', name, kind: 'dxf' | 'dwg' | 'pdf', page (pdf, from 1), sheet (a layout of a DXF or DWG; '' = the model space),
 *   mark (what tells the file: refMark of its bytes), hash (the file itself, packed, in Model.refFiles; '' = only linked: the file is given again when the model opens),
 *   plane: { o, u, v } (mm; u and v unit vectors, u to the right and v up on the drawing), bx, by (a point of the drawing, in its units), x, y (where that point lies on
 *   the plane, mm), rot (degrees, counterclockwise), k (mm of the model for one unit of the drawing; for a PDF the unit is 1 mm of paper), opacity, hidden, locked, gray,
 *   over (drawn over the steel), on, off (layers switched by hand against what the file says, by name), was: { name, mark, hash, page, sheet, k } (the revision before) }]
 *   Absent = none. A model with one is written as file version 10 (model.js VERSION_LARGE); the files are written once each in `refFiles`.
 *
 *   cleanBackground(raw) → record without its id | null          untrusted
 *   readRefFiles(list) → [text]                                   from a file
 *   refMark(bytes) → 'f53-…'     packFile(bytes) → text     unpackFile(text, max) → bytes
 *   place(r) → { at([X, Y]) → [x, y, z], on([X, Y]) → [s, t] on the plane, back([x, y, z]) → [X, Y], n }
 *   movedBy(r, [ds, dt]), turnedAbout(r, [s, t], deg), scaledAbout(r, [s, t], f), linedUp(r, a, A, b, B) → { x, y, rot[, k] }    points on the plane, in mm
 *   planeOfLevel(z), planeOfGrid(axis, at, side), planeOf3(a, b, c)
 *   lieOn(r) → { kind: 'level', z } | { kind: 'grid', axis, at, side } | { kind: 'plane' }
 */
import { idsHash } from './ids/record.js';

export const MAX_BACKGROUNDS = 30;
/** A file kept in the model: its size as text (three quarters of it, packed), and all of them together. */
export const MAX_KEPT = 34e6, MAX_KEPT_ALL = 54e6;
/** How many files are read from a model: those of backgrounds and reference models, and one or more for each issue that came in a file. What they weigh together is limited too. */
export const MAX_FILES = 20000;
export const OPACITY_LEAST = 0.05, FAR = 1e7;
export const KINDS = Object.freeze(['dxf', 'dwg', 'pdf']);
const HASH = /^cc53-[0-9a-f]{14}$/, MARK = /^f53-[0-9a-f]{14}-\d{1,9}$/;
const fin = (v) => typeof v === 'number' && Number.isFinite(v);
const word = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, n);
const names = (v) => (Array.isArray(v) ? [...new Set(v.slice(0, 5000).filter((x) => typeof x === 'string' && x).map((x) => x.slice(0, 255)))].sort() : []);
const vec = (v, most) => (Array.isArray(v) && v.length === 3 && v.every((x) => fin(x) && Math.abs(x) <= most) ? v.map(Number) : null);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const tidy = (x) => (Math.abs(x) < 1e-12 ? 0 : x);

function fileOf(raw) {
  if (!raw || typeof raw !== 'object' || !MARK.test(raw.mark)) return null;
  const page = Number(raw.page), o = { name: word(raw.name, 200), mark: raw.mark, hash: HASH.test(raw.hash) ? raw.hash : '' };
  if (Number.isInteger(page) && page >= 1 && page <= 100000) o.page = page;
  const sheet = String(raw.sheet ?? '').slice(0, 255); if (sheet) o.sheet = sheet;
  return o;
}
export function cleanBackground(raw) {
  const f = fileOf(raw);
  if (!f || !KINDS.includes(raw.kind)) return null;
  const P = raw.plane || {}, o = vec(P.o, FAR), u = vec(P.u, 1.001), v = vec(P.v, 1.001);
  if (!o || !u || !v || Math.abs(dot(u, u) - 1) > 1e-6 || Math.abs(dot(v, v) - 1) > 1e-6 || Math.abs(dot(u, v)) > 1e-6) return null;
  const { bx, by, x, y, k } = raw;
  if (![bx, by].every((n) => fin(n) && Math.abs(n) <= 1e13) || ![x, y].every((n) => fin(n) && Math.abs(n) <= FAR) || !fin(k) || !(k > 1e-9 && k <= 1e9)) return null;
  const out = { name: f.name, kind: raw.kind, mark: f.mark, hash: f.hash, plane: { o, u, v }, bx, by, x, y, rot: fin(raw.rot) ? turnOf(raw.rot) : 0, k,
    opacity: fin(raw.opacity) ? Math.max(OPACITY_LEAST, Math.min(1, raw.opacity)) : 1 };
  if (raw.kind === 'pdf') out.page = f.page || 1; else if (f.sheet) out.sheet = f.sheet;
  for (const q of ['hidden', 'locked', 'gray', 'over']) if (raw[q] === true) out[q] = true;
  const on = names(raw.on), off = names(raw.off).filter((n) => !on.includes(n));
  if (on.length) out.on = on;
  if (off.length) out.off = off;
  const w = fileOf(raw.was);
  if (w) { const wk = raw.was.k; out.was = { name: w.name, mark: w.mark, hash: w.hash, ...(raw.kind === 'pdf' ? { page: w.page || 1 } : w.sheet ? { sheet: w.sheet } : {}), k: fin(wk) && wk > 1e-9 && wk <= 1e9 ? wk : k }; }
  return out;
}
const turnOf = (d) => { const r = ((d % 360) + 360) % 360; return Math.abs(r - 360) < 1e-9 ? 0 : tidy(Math.round(r * 1e9) / 1e9); };

const B64 = /^[A-Za-z0-9+/]+={0,2}$/;
/** Whether a text can be a packed file: what it is made of and its size; what is in it is checked by who reads it. */
export const packedText = (x) => typeof x === 'string' && x.length > 0 && x.length <= MAX_KEPT && B64.test(x);
export function readRefFiles(list) {
  const out = []; let all = 0;
  for (const x of (Array.isArray(list) ? list : []).slice(0, MAX_FILES)) if (packedText(x) && all + x.length <= MAX_KEPT_ALL * 2) { out.push(x); all += x.length; }
  return out;
}

/** A mark of a file's bytes: the same file has the same one (53 bits and its length). It tells one file from another; it is no proof against somebody who wants two alike. */
export function refMark(bytes) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < bytes.length; i++) { const c = bytes[i]; a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return 'f53-' + (4294967296 * (2097151 & b) + (a >>> 0)).toString(16).padStart(14, '0') + '-' + bytes.length;
}
const through = async (bytes, stream, max = Infinity) => {
  const r = new Blob([bytes]).stream().pipeThrough(stream).getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > max) { r.cancel().catch(() => {}); throw new Error('too long'); } parts.push(value); }   // i18n-ignore (never shown)
  const out = new Uint8Array(n); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out;
};
export async function packFile(bytes) {
  const z = await through(bytes, new CompressionStream('deflate-raw')); let s = '';
  for (let i = 0; i < z.length; i += 0x6000) s += btoa(String.fromCharCode.apply(null, z.subarray(i, i + 0x6000)));   // 0x6000 is a whole number of threes: the pieces join
  return s;
}
/** The file again; it stops at `max` bytes, however small the text was. */
export async function unpackFile(text, max) {
  const s = atob(text), z = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) z[i] = s.charCodeAt(i);
  return through(z, new DecompressionStream('deflate-raw'), max);
}
export const fileHash = (text) => idsHash(text);

export function place(r) {
  const a = r.rot * Math.PI / 180, q = r.rot % 90 === 0 ? [[1, 0], [0, 1], [-1, 0], [0, -1]][r.rot / 90 % 4] : [Math.cos(a), Math.sin(a)], [c, s] = q, { o, u, v } = r.plane, n = cross(u, v);
  const on = ([X, Y]) => { const p = (X - r.bx) * r.k, w = (Y - r.by) * r.k; return [r.x + c * p - s * w, r.y + s * p + c * w]; };
  const out = ([p, w]) => [0, 1, 2].map((i) => o[i] + u[i] * p + v[i] * w);
  const flat = (P) => { const d = [P[0] - o[0], P[1] - o[1], P[2] - o[2]]; return [dot(d, u), dot(d, v)]; };
  const in_ = ([p, w]) => { const x = (p - r.x) / r.k, y = (w - r.y) / r.k; return [r.bx + c * x + s * y, r.by - s * x + c * y]; };
  return { on, out, flat, in: in_, at: (P) => out(on(P)), back: (P) => in_(flat(P)), n, c, s };
}
export const movedBy = (r, [a, b]) => ({ x: r.x + a, y: r.y + b });
export function turnedAbout(r, [s, t], deg) { const a = deg * Math.PI / 180, c = Math.cos(a), q = Math.sin(a), x = r.x - s, y = r.y - t; return { x: s + c * x - q * y, y: t + q * x + c * y, rot: turnOf(r.rot + deg) }; }
export const scaledAbout = (r, [s, t], f) => ({ x: s + (r.x - s) * f, y: t + (r.y - t) * f, k: r.k * f });
/** Moved and turned so that a comes onto A and b toward B; the size stays. null when either pair is one point. */
export function linedUp(r, a, A, b, B) {
  const d = [b[0] - a[0], b[1] - a[1]], D = [B[0] - A[0], B[1] - A[1]];
  if (Math.hypot(...d) < 1e-6 || Math.hypot(...D) < 1e-6) return null;
  const t = turnedAbout(r, a, (Math.atan2(D[1], D[0]) - Math.atan2(d[1], d[0])) * 180 / Math.PI);
  return { x: t.x + A[0] - a[0], y: t.y + A[1] - a[1], rot: t.rot };
}

export const planeOfLevel = (z) => ({ o: [0, 0, z], u: [1, 0, 0], v: [0, 1, 0] });
/** Upright on a grid line: axis 'y' = a line at one y (lettered), 'x' = at one x. side 0: seen as Elevation shows it (looking north, or looking west); 1: from behind. */
export const planeOfGrid = (axis, at, side = 0) => (axis === 'y' ? { o: [0, at, 0], u: [side ? -1 : 1, 0, 0], v: [0, 0, 1] } : { o: [at, 0, 0], u: [0, side ? -1 : 1, 0], v: [0, 0, 1] });
/** Through three points: a is the origin, a → b to the right, c on the upper side. null when they are on one line. */
export function planeOf3(a, b, c) {
  const x = b.map((p, i) => p - a[i]), y = c.map((p, i) => p - a[i]), l = Math.hypot(...x); if (l < 1) return null;
  const u = x.map((p) => p / l), h = dot(y, u), w = y.map((p, i) => p - h * u[i]), m = Math.hypot(...w); if (m < 1) return null;
  return { o: [...a], u: u.map(tidy), v: w.map((p) => tidy(p / m)) };
}
export function lieOn(r) {
  const { o, u, v } = r.plane, n = cross(u, v);
  if (n[2] > 1 - 1e-9) return { kind: 'level', z: o[2] };
  if (Math.abs(v[2] - 1) < 1e-9 && Math.abs(Math.abs(n[1]) - 1) < 1e-9) return { kind: 'grid', axis: 'y', at: o[1], side: n[1] > 0 ? 1 : 0 };
  if (Math.abs(v[2] - 1) < 1e-9 && Math.abs(Math.abs(n[0]) - 1) < 1e-9) return { kind: 'grid', axis: 'x', at: o[0], side: n[0] > 0 ? 0 : 1 };
  return { kind: 'plane' };
}
/** The layers shown: what the file says, with what was switched by hand. */
export const layerShown = (r, l) => (r.on?.includes(l.name) ? true : r.off?.includes(l.name) ? false : !l.off);
