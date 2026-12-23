/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rmod-rec.js — another trade's 3D model shown beside the steel: what the model keeps of it, checked, and where its points are. No DOM. Its pieces are read from the file when they are
 * needed (rmod-read.js). It is never steel of the project: no mark, no list, no drawing and no export knows it.
 *
 * state.refModels = [{ id: 'rm-<n>', name, kind: 'ifc' | 'step' | 'obj' | 'stl', mark (refMark of the file's bytes), hash (the file, packed, in Model.refFiles; '' = only linked),
 *   k (mm of the model for one unit read; an IFC or STEP is read in mm), up: 'z' | 'y' (which of its axes goes up), b: [x, y, z] (a point of the file, in the units read), p: [x, y, z]
 *   (where that point lies in the model, mm), q: [x, y, z, w] (how it is turned, a unit quaternion), opacity, hidden, locked, color ('#rrggbb': all of it),
 *   tint: 'type' | 'layer' | 'level' | 'system' (a color for each), tints: [[by, name, '#rrggbb']], off: { type, layer, level, system: [name] } (groups hidden), gone: [key] (pieces hidden),
 *   was: { name, mark, hash, k, up } (the revision before) }]        Absent = none; with one the file is version 11 (model.js) and the sharing number 7.
 *
 *   cleanRefModel(raw) → record without its id | null        untrusted
 *   place3(r) → { at([X, Y, Z]) → mm, back(mm) → [X, Y, Z], M (3 × 3, by rows: how a step in the file's units goes in mm) }
 *   movedTo(r, d), turnedZ(r, about, deg), turnedOn(r, about, axis, deg) → { p, q }
 *   byPoints(r, pairs) → { p, q, off: [mm] } | null          pairs: one to three [point of it (mm, where it lies now), point of ours]; off: by how much the 2nd and 3rd do not meet
 *   angleZ(r) → degrees when it is only turned on the vertical, else null
 */
import { FAR, OPACITY_LEAST } from './ref-rec.js';

export const MAX_REFMODELS = 20, MODEL_KINDS = Object.freeze(['ifc', 'step', 'obj', 'stl']), BY = Object.freeze(['type', 'layer', 'level', 'system']);
export const UNITS = Object.freeze([['mm', 1], ['cm', 10], ['m', 1000], ['in', 25.4], ['ft', 304.8]]);
const HASH = /^cc53-[0-9a-f]{14}$/, MARK = /^f53-[0-9a-f]{14}-\d{1,9}$/, COLOR = /^#[0-9a-f]{6}$/;
const fin = (v) => typeof v === 'number' && Number.isFinite(v);
const word = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, n);
const vec = (v, most) => (Array.isArray(v) && v.length === 3 && v.every((x) => fin(x) && Math.abs(x) <= most) ? v.map((x) => x + 0) : null);
const words = (v, most, long) => (Array.isArray(v) ? [...new Set(v.slice(0, most).filter((x) => typeof x === 'string').map((x) => x.slice(0, long)))].sort() : []);
const okK = (k) => fin(k) && k >= 1e-6 && k <= 1e6;
const fileOf = (raw) => (raw && typeof raw === 'object' && MARK.test(raw.mark) ? { name: word(raw.name, 200), mark: raw.mark, hash: HASH.test(raw.hash) ? raw.hash : '' } : null);

export function cleanRefModel(raw) {
  const f = fileOf(raw); if (!f || !MODEL_KINDS.includes(raw.kind) || !okK(raw.k)) return null;
  const b = vec(raw.b, 1e13), p = vec(raw.p, FAR), q = Array.isArray(raw.q) && raw.q.length === 4 && raw.q.every((x) => fin(x) && Math.abs(x) <= 1.001) ? raw.q : null, l = q && Math.hypot(...q);
  if (!b || !p || !q || Math.abs(l - 1) > 1e-6) return null;
  const out = { name: f.name, kind: raw.kind, mark: f.mark, hash: f.hash, k: raw.k, up: raw.up === 'y' ? 'y' : 'z', b, p, q: q.map((x) => x + 0), opacity: fin(raw.opacity) ? Math.max(OPACITY_LEAST, Math.min(1, raw.opacity)) : 1 };
  for (const w of ['hidden', 'locked']) if (raw[w] === true) out[w] = true;
  if (COLOR.test(raw.color)) out.color = raw.color;
  if (BY.includes(raw.tint)) out.tint = raw.tint;
  const seen = new Set(), tints = (Array.isArray(raw.tints) ? raw.tints.slice(0, 2000) : []).filter((t) => Array.isArray(t) && BY.includes(t[0]) && typeof t[1] === 'string' && COLOR.test(t[2]) && !seen.has(t[0] + '|' + t[1]) && seen.add(t[0] + '|' + t[1])).map((t) => [t[0], t[1].slice(0, 200), t[2]]);
  if (tints.length) out.tints = tints;
  const off = {}; for (const g of BY) { const n = words(raw.off?.[g], 5000, 200); if (n.length) off[g] = n; } if (Object.keys(off).length) out.off = off;
  const gone = words(raw.gone, 20000, 140); if (gone.length) out.gone = gone;
  const w = fileOf(raw.was); if (w) out.was = { ...w, k: okK(raw.was.k) ? raw.was.k : raw.k, up: raw.was.up === 'y' ? 'y' : 'z' };
  return out;
}

// ---- turning ----
const qMul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qUnit = (q) => { const l = Math.hypot(...q) || 1; return q.map((x) => (Math.abs(x / l) < 1e-14 ? 0 : x / l)); };
export function rowsOf([x, y, z, w]) { return [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]].map((r) => r.map((v) => (Math.abs(v) < 1e-15 ? 0 : v))); }
const mul = (R, v) => R.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
const quatOf = (R) => {   // of a turn given as rows
  const t = R[0][0] + R[1][1] + R[2][2]; if (t > 0) { const s = Math.sqrt(t + 1) * 2; return qUnit([(R[2][1] - R[1][2]) / s, (R[0][2] - R[2][0]) / s, (R[1][0] - R[0][1]) / s, s / 4]); }
  const i = R[0][0] >= R[1][1] && R[0][0] >= R[2][2] ? 0 : R[1][1] >= R[2][2] ? 1 : 2, j = (i + 1) % 3, k = (i + 2) % 3, s = Math.sqrt(1 + R[i][i] - R[j][j] - R[k][k]) * 2, q = [0, 0, 0, 0]; q[i] = s / 4; q[j] = (R[j][i] + R[i][j]) / s; q[k] = (R[k][i] + R[i][k]) / s; q[3] = (R[k][j] - R[j][k]) / s; return qUnit(q);
};
export function place3(r) {
  const R = rowsOf(r.q), M = R.map((a) => (r.up === 'y' ? [a[0], a[2], -a[1]] : a).map((v) => v * r.k + 0)), kk = r.k * r.k;   // y up: (x, y, z) of the file is (x, −z, y)
  const at = (P) => { const d = [P[0] - r.b[0], P[1] - r.b[1], P[2] - r.b[2]], m = mul(M, d); return [m[0] + r.p[0], m[1] + r.p[1], m[2] + r.p[2]]; };
  const back = (P) => { const x = P[0] - r.p[0], y = P[1] - r.p[1], z = P[2] - r.p[2]; return [0, 1, 2].map((i) => (M[0][i] * x + M[1][i] * y + M[2][i] * z) / kk + r.b[i]); };
  return { M, at, back };
}
export const movedTo = (r, d) => ({ p: r.p.map((v, i) => v + d[i]) });
export function turnedOn(r, about, axis, deg) {
  const a = deg * Math.PI / 360, l = Math.hypot(...axis), t = qUnit([...axis.map((v) => v / l * Math.sin(a)), Math.cos(a)]), R = rowsOf(t), d = mul(R, r.p.map((v, i) => v - about[i]));
  return { p: d.map((v, i) => v + about[i]), q: qUnit(qMul(t, r.q)) };
}
export const turnedZ = (r, about, deg) => turnedOn(r, about, [0, 0, 1], deg);
export const angleZ = (r) => { if (Math.hypot(r.q[0], r.q[1]) > 1e-9) return null; const d = 2 * Math.atan2(r.q[2], r.q[3]) * 180 / Math.PI, a = Math.round((((d % 360) + 360) % 360) * 1e7) / 1e7; return a >= 360 ? 0 : a; };

const sub = (a, b) => a.map((v, i) => v - b[i]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = (a) => Math.hypot(...a), unit = (a) => { const l = len(a); return a.map((v) => v / l); };
function frame(a, b, c) { const x = sub(b, a); if (len(x) < 1) return null; const u = unit(x), z = cross(u, sub(c, a)); if (len(z) < 1) return null; const n = unit(z); return [u, cross(n, u), n]; }
export function byPoints(r, pairs) {
  const [[a, A]] = pairs; let R = null, t = null;
  if (pairs.length === 1) return { p: r.p.map((v, i) => v + A[i] - a[i]), q: r.q, off: [] };
  if (pairs.length === 2) {   // it stays upright: only its direction in plan is turned
    const d = sub(pairs[1][0], a), D = sub(pairs[1][1], A), l = Math.hypot(d[0], d[1]), L = Math.hypot(D[0], D[1]); if (len(d) < 1 || len(D) < 1) return null;
    if (l < 1e-3 * len(d) || L < 1e-3 * len(D)) return null;   // one over the other: they say nothing of its direction
    const g = Math.atan2(D[1], D[0]) - Math.atan2(d[1], d[0]); t = qUnit([0, 0, Math.sin(g / 2), Math.cos(g / 2)]); R = rowsOf(t);
  } else {
    const f = frame(a, pairs[1][0], pairs[2][0]), F = frame(A, pairs[1][1], pairs[2][1]); if (!f || !F) return null;
    R = [0, 1, 2].map((i) => [0, 1, 2].map((j) => F[0][i] * f[0][j] + F[1][i] * f[1][j] + F[2][i] * f[2][j])); t = quatOf(R); R = rowsOf(t);
  }
  const go = (x) => mul(R, sub(x, a)).map((v, i) => v + A[i]);
  return { p: go(r.p), q: qUnit(qMul(t, r.q)), off: pairs.slice(1).map(([x, X]) => len(sub(go(x), X))) };
}
/** The base point of another reading of the file (its unit k, its axis up) that is the same place as r's: a new revision, or the unit chosen again, lies where the old one lay. */
export function sameBase(r, { k, up }) { const u = r.up === 'y' ? [r.b[0], -r.b[2], r.b[1]] : r.b, m = u.map((v) => v * r.k / k); return up === 'y' ? [m[0], m[2], -m[1]].map((v) => v + 0) : m; }
/** The record of the revision before, lying where r lies. */
export const wasOf = (r) => ({ ...r, ...r.was, b: sameBase(r, r.was) });
