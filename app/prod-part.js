/* SPDX-License-Identifier: Apache-2.0 */
/**
 * prod-part.js — the model with only some of its pieces in it (a lot, a truck load), for the lists, the NC files and the drawings the app already makes. No DOM.
 *
 *   boltHomes(state, built, pieces) → { of: Map(bolt → piece id), none: how many are held by no piece }      a site bolt goes with the piece that is carried (a beam, a brace), one placed by hand with the lightest it holds, one put in at the shop with the piece that has all it joins
 *   partOf({ state, built, marks }, ids, homes) → { state, built, marks }       marks and numbers stay as they are in the whole job; the counts are those of these pieces
 *   jointsAcross(state, home, want, skip) → [{ id, in: [piece id], out: [piece id] }]   the connections with some of their pieces in `want` and others not; home: Map(part or member → piece id), skip: pieces that do not count as out
 *   sheetsOfPart(part, drawings, shopDrawings) → those of the sheets that show its assemblies and its parts
 *   boltRows(bolts, spare) → [{ item, d, l, g, n, more }]       bolts with their nuts and washers (fasteners.js); more: how many of n are spare
 */
import { kindAsk, membersOf } from './conn-kinds.js';
import { boltedHoles } from './bolt-limits.js';
import { fastenerRows } from './fasteners.js';

const KEPT = new WeakMap();
export function boltHomes(state, built, pieces) {
  const had = KEPT.get(built); if (had) return had;
  const home = new Map(pieces.flatMap((p) => p.parts.map((id) => [id, p]))), conns = new Map(state.connections.map((c) => [c.id, c])), of = new Map(), memo = new Map(), lost = []; let none = 0;
  const light = (list) => list.reduce((a, p) => (!a || p.kg < a.kg || (p.kg === a.kg && p.id < a.id) ? p : a), null);
  const ofConn = (id) => {
    if (memo.has(id)) return memo.get(id);
    const c = conns.get(id), first = c && [...(kindAsk(c, 'carried', state, c) || []).map((q) => q[0]), ...membersOf(c)].map((m) => home.get(m)).find(Boolean); memo.set(id, first || null); return first || null;
  };
  const by = new Map(); for (const p of pieces) for (const id of p.parts) { const q = built.byId.get(id); if (q?.stair) (by.get(q.stair) || by.set(q.stair, new Set()).get(q.stair)).add(p); }
  const inShop = new Map(); if (built.bolts.some((b) => b.shop)) for (const q of boltedHoles(built, (b) => !!b.shop)) { const p = home.get(q.part.id) || null, had = inShop.get(q.bolt); inShop.set(q.bolt, had === undefined || had === p ? p : null); }
  for (const b of built.bolts) { const p = inShop.get(b) || (b.conn ? ofConn(b.conn) : b.stair ? [...(by.get(b.stair) || [])].reduce((a, q) => (!a || q.kg > a.kg ? q : a), null) : null); if (p) of.set(b, p.id); else lost.push(b); }
  if (lost.length) {
    const want = new Set(lost), through = new Map(); for (const q of boltedHoles(built, (b) => want.has(b))) { const p = home.get(q.part.id); if (p) (through.get(q.bolt) || through.set(q.bolt, new Set()).get(q.bolt)).add(p); }
    const tied = new Map((state.bolts || []).filter((b) => b.on).map((b) => [b.id, b.on]));   // one that goes with a plate and is in no hole of it
    for (const b of lost) { const p = light([...(through.get(b) || [])]) || home.get(tied.get(b.loose)); if (p) of.set(b, p.id); else none++; }
  }
  const out = { of, none }; KEPT.set(built, out); return out;
}

export function partOf({ state, built, marks }, ids, homes) {
  const want = new Set(ids), inIt = (id) => want.has(marks.asmOf.get(id)), some = (rows) => rows.map((r) => { const own = r.ids.filter(inIt); return own.length === r.ids.length ? r : { ...r, ids: own, count: own.length }; }).filter((r) => r.count);
  const keep = (map) => (map ? new Map([...map].filter(([id]) => inIt(id))) : map);
  const part = { ...built, parts: built.parts.filter((p) => inIt(p.id)), bolts: built.bolts.filter((b) => want.has(homes.of.get(b))), welds: built.welds.filter((w) => w.between.some(inIt)), studs: keep(built.studs), footings: [], ...(built.forms ? { forms: { ...built.forms, rods: keep(built.forms.rods) } } : {}) };
  return { state: { ...state, footings: [], ...(state.genericWalls ? { genericWalls: undefined } : {}), ...(state.masonry ? { masonry: undefined } : {}), ...(state.covers ? { covers: undefined } : {}), ...(state.spotWelds ? { spotWelds: state.spotWelds.filter((s) => inIt(s.on)) } : {}), ...(state.edgeWelds ? { edgeWelds: state.edgeWelds.filter((w) => inIt(w.on)) } : {}) }, built: part, marks: { ...marks, parts: some(marks.parts), assemblies: some(marks.assemblies), all: marks } };
}

export function jointsAcross(state, home, want, skip = new Set()) {
  return (state.connections || []).map((c) => ({ id: c.id, l: [...new Set([...membersOf(c), ...(kindAsk(c, 'carried', state, c) || []).map((q) => q[0])].map((m) => home.get(m)).filter(Boolean))] }))
    .filter((q) => q.l.some((id) => want.has(id)) && q.l.some((id) => !want.has(id) && !skip.has(id))).map((q) => ({ id: q.id, in: q.l.filter((id) => want.has(id)), out: q.l.filter((id) => !want.has(id)) }));
}

export function sheetsOfPart(part, drawings, shopDrawings) {
  const marks = new Set(part.marks.assemblies.map((a) => a.mark)), parts = new Set(part.marks.parts.map((p) => p.mark));
  return [...drawings.filter((s) => s.kind === 'assembly' && marks.has(asmMarkOf(s))), ...shopDrawings.filter((s) => (s.partMarks || [s.mark]).some((m) => parts.has(m)))];
}
export const asmMarkOf = (s) => s.id.slice('assembly:'.length).replace(/:r\d+$/, '').split('#')[0];

export function boltRows(bolts, spare = 0) {
  return fastenerRows(bolts).map((r) => { const more = Math.max(0, Math.ceil(r.count * spare / 100 - 1e-9)); return { item: r.item, d: r.d, l: r.length, g: r.grade || '', n: r.count + more, more }; });
}
