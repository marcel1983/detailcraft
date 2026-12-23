/* SPDX-License-Identifier: Apache-2.0 */
/**
 * nc-view.js — an NC file read back, as a picture and a list of what is in it. No DOM (nc-ui.js draws it). Millimeters.
 * It takes only the file's text, never the model: what it shows is what a machine is told. Any DSTV file can be given, so nothing in it is trusted:
 * nc1.js readNc1 limits its size, and a picture has at most VIEW_LIMITS of anything.
 *
 *   viewOf(text) → { header, faces: [{ face, w, outer, inner, holes, marks, sign, bevels }], section, bends, cuts, length, counts, problems, notes }
 *       outer, inner: closed loops [[x, y]] with their arcs drawn out · holes [{ x, y, d, to: [x, y] | null, turn, w, h }] · marks [{ ink, pts }]
 *       sign [{ x, y, h, text }] · bevels [{ a, b, values }] · section: [[z, y] loops] · bends [{ a, b, angle, r }] · cuts [{ at, n }]
 *       problems: what a machine would stumble over: an outline that is not closed, a hole outside the steel, a face with no outline …
 *   against(view, part, has) → problems when the file does not have the holes and the length of the part
 */
import { t } from './i18n.js';
import { readNc1, slotOf } from './nc1.js';
import { bulgeFromRadius, tessellate, inPolygon } from './plate.js';

export const VIEW_LIMITS = Object.freeze({ bytes: 8 * 1024 * 1024, points: 60000, holes: 20000, marks: 2000 });
const fin = (q, n) => q.length >= n && q.slice(0, n).every((v) => Number.isFinite(v) && Math.abs(v) < 1e7);
const ORDER = ['o', 'v', 'u', 'h'];

export function viewOf(text) {
  if (String(text).length > VIEW_LIMITS.bytes) throw new Error(t('nc.read.too-big'));
  const f = readNc1(String(text)), h = f.header, faces = new Map(), problems = [], notes = [...(f.notes || [])], section = [], bends = [], cuts = [], other = new Set();
  let points = 0, holes = 0, marks = 0, wide = false;
  const face = (k) => { if (!faces.has(k)) faces.set(k, { face: k, outer: [], inner: [], holes: [], marks: [], sign: [], bevels: [] }); return faces.get(k); };
  const say = (key, more = {}) => { const s = t('nc.view.' + key, more); if (!problems.includes(s) && problems.length < 40) problems.push(s); };
  const more = (n) => { points += n; if (points > VIEW_LIMITS.points) { wide = true; return false; } return true; };
  for (const b of f.blocks) {
    if (['AK', 'IK', 'KO', 'PU'].includes(b.type)) {
      const rows = b.rows.filter((r) => fin(r.nums, 2) && !(r.flags || []).some((g) => g === 't' || g === 'w'));   // a notch's own line is not a point of the outline (p. 14)
      if (rows.length < 2 || !more(rows.length)) continue;
      const key = rows.find((r) => r.face)?.face || 'v', pts = rows.map((r) => [r.nums[0], r.nums[1], r.nums[2] || 0, r.nums.slice(3, 7)]), a = pts[0], z = pts.at(-1), closed = Math.hypot(a[0] - z[0], a[1] - z[1]) < 0.02;
      if (!closed && b.type !== 'KO' && b.type !== 'PU') say('open', { block: b.type, face: key });
      const loop = (closed ? pts.slice(0, -1) : pts).map((q, i, l) => { const n = l[(i + 1) % l.length], R = Number.isFinite(q[2]) && (closed || i < l.length - 1) ? q[2] : 0, d = Math.hypot(n[0] - q[0], n[1] - q[1]); if (R && Math.abs(R) < d / 2 - 0.02) say('arc', { x: Math.round(q[0]), y: Math.round(q[1]) }); return R && d > 1e-6 ? [q[0], q[1], bulgeFromRadius(q, n, Math.sign(R) * Math.max(Math.abs(R), d / 2))] : [q[0], q[1]]; });
      const drawn = loop.length > 2 || loop.some((q) => q[2]) ? tessellate(loop) : loop, F = face(key);
      if (!more(drawn.length)) continue;
      if (b.type === 'AK') { F.outer.push(drawn); pts.slice(0, -1).forEach((q, i) => { if (q[3].length >= 2 && q[3][0]) F.bevels.push({ a: [q[0], q[1]], b: [pts[i + 1][0], pts[i + 1][1]], values: q[3] }); }); }
      else if (b.type === 'IK') F.inner.push(drawn);
      else if (++marks <= VIEW_LIMITS.marks) F.marks.push({ ink: b.type, pts: drawn, closed });
    } else if (b.type === 'BO') {
      for (const r of b.rows) {
        if (!fin(r.nums, 3)) { say('hole-bad'); continue; }
        if (++holes > VIEW_LIMITS.holes) { wide = true; break; }
        const [x, y, d] = r.nums, s = slotOf(r), w = s && fin([s.dx, s.dy, s.angle], 3) ? s : null, a = (w?.angle || 0) * Math.PI / 180, turn = w ? [w.dx * Math.cos(a) - w.dy * Math.sin(a), w.dx * Math.sin(a) + w.dy * Math.cos(a)] : null;
        face(r.face || 'v').holes.push({ x, y, d, to: turn ? [x + turn[0], y + turn[1]] : null });
      }
    } else if (b.type === 'SI') for (const r of b.rows) { if (fin(r.nums, 4)) face(r.face || 'v').sign.push({ x: r.nums[0], y: r.nums[1], h: r.nums[3], text: String(r.text ?? '').slice(0, 60) }); }
    else if (b.type === 'PR') { let was = null; for (const r of b.rows) { if (!fin(r.nums, 2) || !more(1)) continue; const p = [r.nums[1], r.nums[0]], l = section.at(-1); if (!l || r.sign !== was || (l.length > 2 && Math.hypot(l[0][0] - l.at(-1)[0], l[0][1] - l.at(-1)[1]) < 0.01)) section.push([p]); else l.push(p); was = r.sign; } }
    else if (b.type === 'KA') { for (const r of b.rows.slice(0, 200)) if (fin(r.nums, 5)) bends.push({ a: r.nums.slice(0, 2), b: r.nums.slice(2, 4), angle: r.nums[4], r: Number.isFinite(r.nums[5]) ? r.nums[5] : 0 }); }
    else if (b.type === 'SC') { for (const r of b.rows.slice(0, 200)) if (fin(r.nums, 6)) cuts.push({ at: r.nums.slice(0, 3), n: r.nums.slice(3, 6) }); }
    else if (b.type !== 'EN') other.add(b.type);
  }
  if (wide) notes.push(t('nc.view.part-only'));
  if (other.size) notes.push(t('nc.view.other', { blocks: [...other].slice(0, 10).join(', ') }));
  const num = (v) => (Number.isFinite(v) ? v : 0), size = { v: num(h.height), h: num(h.height), o: num(h.flangeWidth), u: num(h.flangeWidth) };
  if (section.length) for (const k of ['v', 'o', 'u']) face(k);
  for (const F of faces.values()) {
    const all = [...F.outer.flat(), ...F.holes.map((q) => [q.x, q.y])];
    F.w = F.outer.length ? Math.max(1, ...F.outer.flat().map((q) => q[1])) : Math.max(1, size[F.face], ...all.map((q) => q[1]));
    F.plain = !F.outer.length;   // the outline is the header's length and size
    if (F.plain && num(h.length) > 0) F.outer = [[[0, 0], [h.length, 0], [h.length, F.w], [0, F.w]]];
    for (const q of F.holes) for (const c of [[q.x, q.y], ...(q.to ? [q.to] : [])]) if (!F.outer.some((l) => inPolygon(c, l)) || F.inner.some((l) => inPolygon(c, l))) say('hole-out', { face: F.face, x: Math.round(c[0]), y: Math.round(c[1]) });
    for (const l of F.inner) if (l.some((c) => !F.outer.some((o) => inPolygon(c, o)))) say('inner-out', { face: F.face });
  }
  if (!faces.size) say('nothing');
  const list = [...faces.values()].sort((a, b) => ORDER.indexOf(a.face) - ORDER.indexOf(b.face)), tops = list.filter((F) => !F.plain).flatMap((F) => F.outer.flat().map((q) => q[0]));
  const lo = tops.reduce((a, b) => Math.min(a, b), Infinity), hi = tops.reduce((a, b) => Math.max(a, b), 0), slack = 0.06 + 4 * Math.max(num(h.webThickness), num(h.flangeThickness));   // on a slanted end the steel behind an outline can reach farther
  if (tops.length && (lo < -0.02 || hi > num(h.length) + 0.06 || lo > slack || hi < num(h.length) - slack)) say('length', { l: Math.round(num(h.length) * 10) / 10 });
  const sum = (k) => list.reduce((n, F) => n + F[k].length, 0);
  return { header: h, faces: list, section, bends, cuts, length: num(h.length), problems, notes, counts: { faces: list.length, holes: sum('holes'), slotted: list.reduce((n, F) => n + F.holes.filter((q) => q.to).length, 0), inner: sum('inner'), marks: sum('marks'), sign: sum('sign'), bevels: sum('bevels'), bends: bends.length } };
}

/** How many rows the part's holes make: a tube's side hole goes through two walls. */
const rowsOf = (part) => part.holes.reduce((n, h) => n + (['RHS', 'CHS'].includes(part.profile.kind) && h.face === 'web' && !h.wall ? 2 : 1), 0);
export function against(view, part, has = {}) {
  const want = rowsOf(part), got = view.counts.holes + (has.openings || 0), L = part.curve ? part.curve.dev : part.length, out = [];
  if (want !== got) out.push(t('nc.view.holes', { got, want }));
  if (Math.abs(view.length - (L - (has.shorter || 0))) > 0.06) out.push(t('nc.view.part-length', { got: Math.round(view.length * 10) / 10, want: Math.round(L * 10) / 10 }));
  return out;
}
