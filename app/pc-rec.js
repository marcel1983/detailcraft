/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pc-rec.js — a point cloud of a laser scan shown beside the steel: what the model keeps of it, checked. No DOM. Its points are never in the model: they are read from the file (pc-read.js) and kept
 * beside (pc-store.js). It is no steel of the project: no mark, no list and no export knows it, and a sheet shows it only where it is asked for.
 *
 * state.pointClouds = [{ id: 'pc-<n>', name, kind: 'las' | 'ply' | 'text' | 'e57', mark (markOf the file, pc-read.js; its size is its last part), count (points in the file), most (the limit of points kept),
 *   crop: [x0 y0 z0 x1 y1 z1] (the part of the file read, in its units), how (the columns of a text, pc-text.js),
 *   k, up, b, p, q (where it lies: as a reference model, rmod-rec.js), show: 'rgb' | 'int' | 'height' | 'one', color ('#rrggbb', of 'one'), px (size of a point), hidden, locked,
 *   off: [views it is not shown in: '3d', 'plan:<level>', 'elev:<key>'], box: [x0 y0 z0 x1 y1 z1] (mm of the model), boxOff (the box is kept but not used),
 *   slice: { o, u, n, t, name } (only what lies within t/2 of a plane), band (mm shown to each side of a plan or an elevation), sheets: [ids of sheets with it as a background], lines: [{ id, name, a, b, d? }]
 *   (lines taken from it, mm; d: of a round one) }]        Absent = none; with one the file is version 13 (model.js) and the sharing number 9.
 *
 *   cleanCloud(raw) → record without its id | null        untrusted          cloudKey(r) → what tells one reading of a file from another
 *   viewKey(mode, level, plane key) → '3d' | 'plan:…' | 'elev:…'             shownIn(r, key) → bool
 */
import { FAR } from './ref-rec.js';
import { cleanHow } from './pc-text.js';
import { LIMITS } from './pc-flat.js';

export const MAX_CLOUDS = 20, MAX_LINES = 200, CLOUD_KINDS = Object.freeze(['las', 'ply', 'text', 'e57']), SHOWS = Object.freeze(['rgb', 'int', 'height', 'one']), BAND = 500;
const MARK = /^p53-[0-9a-f]{14}-\d{1,12}$/, COLOR = /^#[0-9a-f]{6}$/, LINE = /^l\d{1,9}$/;
const fin = (v) => typeof v === 'number' && Number.isFinite(v), word = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, n);
const vec = (v, most, n = 3) => (Array.isArray(v) && v.length === n && v.every((x) => fin(x) && Math.abs(x) <= most) ? v.map((x) => x + 0) : null), boxOf = (v, most) => { const b = vec(v, most, 6); return b && b[0] < b[3] && b[1] < b[4] && b[2] < b[5] ? b : null; };
const unit = (v) => { const u = vec(v, 1.001); return u && Math.abs(Math.hypot(...u) - 1) < 1e-6 ? u : null; };
export const okK = (k) => fin(k) && k >= 1e-6 && k <= 1e6;

export function cleanCloud(raw) {
  if (!raw || typeof raw !== 'object' || !MARK.test(raw.mark) || !CLOUD_KINDS.includes(raw.kind) || !okK(raw.k)) return null;
  const b = vec(raw.b, LIMITS.far), p = vec(raw.p, FAR), q = vec(raw.q, 1.001, 4); if (!b || !p || !q || Math.abs(Math.hypot(...q) - 1) > 1e-6) return null;
  const how = raw.kind === 'text' ? cleanHow(raw.how) : null; if (raw.kind === 'text' && !how) return null;
  const out = { name: word(raw.name, 200), kind: raw.kind, mark: raw.mark, count: Number.isSafeInteger(raw.count) && raw.count >= 0 ? raw.count : 0, most: Number.isInteger(raw.most) ? Math.max(LIMITS.least, Math.min(LIMITS.most, raw.most)) : 3e6, ...(how ? { how } : {}), k: raw.k, up: raw.up === 'y' ? 'y' : 'z', b, p, q, show: SHOWS.includes(raw.show) ? raw.show : 'height', px: fin(raw.px) ? Math.max(1, Math.min(8, raw.px)) : 2 };
  const crop = boxOf(raw.crop, LIMITS.far); if (crop) out.crop = crop; if (COLOR.test(raw.color)) out.color = raw.color; for (const w of ['hidden', 'locked']) if (raw[w] === true) out[w] = true;
  const names = (v, most) => (Array.isArray(v) ? [...new Set(v.slice(0, most).filter((x) => typeof x === 'string' && x).map((x) => x.slice(0, 120)))].sort() : []), off = names(raw.off, 1000).filter((x) => x === '3d' || /^(plan|elev):./.test(x)); if (off.length) out.off = off;
  const box = boxOf(raw.box, FAR * 10); if (box) { out.box = box; if (raw.boxOff === true) out.boxOff = true; }
  const s = raw.slice, o = s && vec(s.o, FAR), u = s && unit(s.u), n = s && unit(s.n); if (o && u && n && Math.abs(u[0] * n[0] + u[1] * n[1] + u[2] * n[2]) < 1e-6 && fin(s.t) && s.t >= 1 && s.t <= 1e6) out.slice = { o, u, n, t: s.t, name: word(s.name, 80) };
  if (fin(raw.band) && raw.band >= 1 && raw.band <= 1e6 && raw.band !== BAND) out.band = raw.band; const sheets = names(raw.sheets, 2000); if (sheets.length) out.sheets = sheets;
  const seen = new Set(), lines = []; for (const x of Array.isArray(raw.lines) ? raw.lines.slice(0, MAX_LINES) : []) { const a = vec(x?.a, FAR), z = vec(x?.b, FAR); if (!a || !z || Math.hypot(a[0] - z[0], a[1] - z[1], a[2] - z[2]) < 1) continue; let i = LINE.test(x.id) && !seen.has(x.id) ? x.id : ''; for (let j = 1; !i; j++) if (!seen.has('l' + j)) i = 'l' + j; seen.add(i); lines.push({ id: i, name: word(x.name, 80), a, b: z, ...(fin(x.d) && x.d > 0 && x.d < 1e5 ? { d: x.d } : {}) }); }
  if (lines.length) out.lines = lines; return out;
}
export const sizeOf = (r) => Number(/-(\d+)$/.exec(r.mark)?.[1] || 0);
export const cloudKey = (r) => [r.mark, r.most, r.crop ? r.crop.join(',') : '', r.how ? JSON.stringify(r.how) : ''].join('|');
export const viewKey = (mode, level = '', plane = '') => (mode === 'plan' ? 'plan:' + level : mode === 'elevation' ? 'elev:' + plane : '3d');
export const shownIn = (r, key) => !r.hidden && !(r.off || []).includes(key);
export const bandOf = (r) => r.band || BAND;
