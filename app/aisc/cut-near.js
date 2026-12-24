/* SPDX-License-Identifier: Apache-2.0 */
/**
 * aisc/cut-near.js — a notch, an opening or another cut of block-cut.js in a piece, close to one of its connections. No strength check counts what such a cut takes, so none may read as
 * a pass there. No DOM. mm.
 *
 *   cutsNear(D) → [{ id, name }]     D: describe.js; the pieces that have such a cut between the connection's bolts and plates, or nearer to them than the piece is deep
 *   cutsNearIn(built, conn)      the same from the built model alone, by the connection's plates and the ends it is on
 */
import { carved, isCarve } from '../block-cut.js';
import { shapeOfCut } from '../part-cuts.js';
import { endsOf, membersOf } from '../conn-kinds.js';
import { toLocal } from '../geom.js';

export function cutsNear(D) {
  const out = [], own = [...D.parts.values()].filter((p) => p.own).flatMap((p) => [p.part.start, p.part.end]);
  for (const { id, part, prof, own: mine } of D.parts.values()) {
    if (mine || !part.member || !part.frame || part.curve || !carved(part)) continue;
    const L = part.length, near = (p) => Math.max(0, Math.min(L, toLocal(part.frame, p, part.voff || 0).x)), at = own.map(near);
    for (const [m, end] of endsOf(D.conn)) if (m === id) at.push(end === 'end' ? L : 0);
    for (const g of D.groups) for (const b of g.bolts) if (b.plies.some((q) => q.id === id)) at.push(near(b.at));
    for (const w of D.welds) if (w.a === id || w.b === id) for (const l of w.lines || []) at.push(...l.map(near));
    if (!at.length) continue;
    const deep = Math.max(prof.depth || 0, prof.width || 0), lo = Math.min(...at) - deep, hi = Math.max(...at) + deep;
    if (part.cuts.some((c) => { if (!isCarve(c)) return false; const s = shapeOfCut(c, part); return s.x1 > lo && s.x0 < hi; })) out.push({ id, name: prof.name });
  }
  return out;
}
export function cutsNearIn(built, conn) {
  const ids = new Set(membersOf(conn)); if (![...ids].some((id) => { const p = built.byId.get(id); return p && carved(p); })) return [];
  const parts = new Map(built.parts.filter((p) => p.conn === conn.id || ids.has(p.id)).map((part) => [part.id, { id: part.id, part, prof: part.profile, own: part.conn === conn.id }])); return cutsNear({ conn, parts, groups: [], welds: [] });
}
