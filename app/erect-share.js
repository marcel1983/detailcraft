/* SPDX-License-Identifier: Apache-2.0 */
/**
 * erect-share.js — two beams on the two sides of one web whose joints share every bolt. No DOM.
 *
 * The first beam up has to be bolted before the second one comes, and the same bolts must come out to take the second: at a column's web, and at a beam's web that
 * lies over a column, OSHA 29 CFR 1926.756(c) wants a bolt that stays, or a seat. Elsewhere nothing is said: the erector sits on the girder.
 *
 *   sharedAll(state, bolts) → [{ a, b }]   the pairs of connections with no bolt of their own (bolts: what build.js has after it has joined the shared ones, `also` the second joint)
 */
const OVER = 1500;   // mm: a column's end no farther under (or over) the beam's line than this carries or continues it there

export function sharedAll(state, bolts) {
  const pairs = new Map(), own = new Set();
  for (const b of bolts) if (b.conn && !b.shop && b.kind === 'BOLT') { if (b.also) pairs.set(b.conn + '|' + b.also, [b.conn, b.also]); else own.add(b.conn); }
  if (!pairs.size) return [];
  const by = new Map(state.members.map((m) => [m.id, m])), conns = new Map(state.connections.map((c) => [c.id, c])), columns = state.members.filter((m) => m.type === 'column');
  return [...pairs.values()].filter(([a, b]) => {
    const c = conns.get(a), d = conns.get(b);
    if (!c?.beam || !d?.beam || c.column !== d.column || own.has(a) || own.has(b)) return false;
    const S = by.get(c.column), P = by.get(c.beam)?.[c.end];
    return !!S && !!P && (S.type === 'column' || columns.some((k) => [k.start, k.end].some((q) => Math.hypot(q[0] - P[0], q[1] - P[1]) < 50 && Math.abs(q[2] - P[2]) < OVER)));
  }).map(([a, b]) => ({ a, b }));
}
