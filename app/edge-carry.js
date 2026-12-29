/* SPDX-License-Identifier: Apache-2.0 */
/**
 * edge-carry.js — what goes with a plate stays where it is on the steel while the plate is trimmed, split or joined (edit-members.js, edit-builtup.js): the welds along its edges (edge-weld.js), and the
 * loose bolts and weld points tied to it (`on`). No DOM. Millimeters.
 *
 *   const was = onPlates(tx, ids)                     before the edit
 *   putOnPlates(tx, was, { to, open })                after it, and before the members that go are taken out
 *       to(on, p) → the member that has the steel of `on` at p, or without p all those that may have it
 *       open: one end of the plate was moved: a weld along a whole edge, or up to its end, still is
 * A weld that a cut goes through is one on each piece; what was on steel, or on an edge, that is no more goes.
 */
import { cleanEdgeWeld, edgeLength, edgeWeldPath, MAX_EDGE_WELDS } from './edge-weld.js';
import { outlineOf } from './plate.js';
import { bare } from './hand-welds.js';
import { sub, add, mul, dot, len } from './geom.js';

const partOf = (s, id) => { const m = s.members.find((q) => q.id === id), p = m && bare(m, s.profiles); return p ? { ...p, type: m.type } : null; };

export function onPlates(tx, ids) {
  const set = new Set(ids), s = tx.s, parts = new Map(), part = (id) => { if (!parts.has(id)) parts.set(id, partOf(s, id)); return parts.get(id); };
  return {
    bolts: (s.bolts || []).filter((b) => set.has(b.on)).map((b) => ({ id: b.id, on: b.on, head: [...b.head], axis: [...b.axis] })),
    spots: (s.spotWelds || []).filter((w) => set.has(w.on)).map((w) => ({ id: w.id, on: w.on, p: [...w.p] })),
    edges: (s.edgeWelds || []).filter((w) => set.has(w.on)).map((w) => ({ w: { ...w }, line: edgeWeldPath(part(w.on), w)?.pts || null })),
  };
}

/** The place on a line nearest to p: its share of the way from corner to corner (0 to the number of stretches), and how far off it is. */
function nearest(p, line) {
  let at = 0, d = Infinity;
  for (let i = 1; i < line.length; i++) { const v = sub(line[i], line[i - 1]), q = dot(v, v), k = q ? Math.max(0, Math.min(1, dot(sub(p, line[i - 1]), v) / q)) : 0, e = len(sub(p, add(line[i - 1], mul(v, k)))); if (e < d) { d = e; at = i - 1 + k; } }
  return { at, d };
}
/** What of `line` lies along an edge of a plate: { from, to, off } or null. The points of an edge are at even distances on the flat plate (edge-weld.js). */
function along(part, edge, side, line, total) {
  const E = edgeWeldPath(part, { edge, from: 0, length: 0, side })?.pts; if (!E) return null;
  const n = E.length - 1, tol = n > 1 || line.length > 2 ? 2 : 1.2, ends = [];
  for (const p of [line[0], line.at(-1)]) { const q = nearest(p, E); if (q.d <= tol) ends.push(q.at); }
  if (nearest(E[0], line).d <= tol) ends.push(0); if (nearest(E[n], line).d <= tol) ends.push(n);
  const a = Math.min(...ends), b = Math.max(...ends); if (!ends.length || (b - a) * total / n < 1) return null;
  const mid = (a + b) / 2, i = Math.min(n - 1, Math.floor(mid)), off = nearest(add(E[i], mul(sub(E[i + 1], E[i]), mid - i)), line).d;
  return off <= tol ? { from: a * total / n, to: b * total / n, off } : null;
}

export function putOnPlates(tx, was, { to, open = false }) {
  const s = tx.s;
  for (const q of was.bolts) { const b = s.bolts.find((x) => x.id === q.id); if (b) Object.assign(b, { head: q.head, axis: q.axis, on: to(q.on, q.head) }); }
  for (const q of was.spots) { const w = (s.spotWelds || []).find((x) => x.id === q.id); if (w) Object.assign(w, { p: q.p, on: to(q.on, q.p) }); }
  if (!was.edges.length) return;
  const mine = new Set(was.edges.flatMap(({ w }) => [w.on, to(w.on)].flat())), out = (s.edgeWelds || []).filter((w) => !mine.has(w.on)), parts = new Map();
  for (const { w, line } of was.edges) {
    const ids = [to(w.on)].flat(); if (!line || (open && w.edge % 2)) { out.push({ ...w, on: ids[0] }); continue; }   // the edge across the end that moved goes with it
    let first = true;
    for (const id of ids) {
      if (!parts.has(id)) parts.set(id, partOf(s, id)); const part = parts.get(id); if (!part) continue;
      for (let edge = 0; edge < outlineOf(part).pts.length; edge++) {
        const total = edgeLength(part, edge), other = w.side === 'far' ? 'near' : 'far', hits = [w.side, other].map((side) => ({ side, r: along(part, edge, side, line, total) })).filter((q) => q.r).sort((p, q) => p.r.off - q.r.off); if (!hits.length) continue;
        const { side, r } = hits[0], all = open && !w.from && !w.length, end = !w.length && (open || r.to > total - 0.5), c = cleanEdgeWeld({ ...w, on: id, edge, side, from: all ? 0 : r.from, length: end ? 0 : r.to - r.from });
        if (c) { out.push({ id: first ? w.id : tx.nextId('e'), ...c }); first = false; }
      }
    }
  }
  if (out.length) s.edgeWelds = out.slice(0, MAX_EDGE_WELDS); else delete s.edgeWelds;
}
