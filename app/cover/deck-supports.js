/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — sizes and codes only; cover-words.js words them */
/**
 * cover/deck-supports.js — steel deck and the steel under it: which bars are at its level, which way the ribs go, how far each sheet rests, and what somebody has to look at. No DOM. Millimetres. Nothing here says that it carries.
 *
 *   levelsUnder(built, plane, ring) → [{ id, off, a: [u, s], b: [u, s], w, askew }]     every bar whose top is parallel to the deck and that goes on under it for more than 300. off: its top over the underside of the deck      askew: degrees from a right angle to the ribs, 0 to 90
 *   proposeDir(built, el) → { dir, lines, bare }      for a slab: square to the bars at its underside, the way that has its lines of support nearest to each other; of two alike along the shorter side. Asked once, when a deck is made
 *   deckFor(state, built, slabId, choices) → the record of a deck under this slab, for addCover: its direction, its start line, the phase of the slab; null: no such slab        seatFor(made) → how much higher the slab has to be to lie on its beams, or null
 *   deckFacts(state, built, w, { plane, ring, holes, clear, supports, shape, el }) → what a deck says of itself beside the sheets; it is a part of what is made of it (cover-build.js):
 *       { slab, dir, low, above, levels: [{ off, ids }], skew: [ids], treats: [{ hole, treat, note, x?, y?, w, h }], depth, bars, loose }
 *       slab id or null        low    the average width of a low rib, or null        above   the concrete over the deck, null without a slab        levels   the bars that do not touch it, by how much; skew   those that are not square to the ribs
 *       treats   one for each opening of made.clear, hole: which, from 0. treat '' = not given        x, y: of an opening of the slab, in its own axes        bars   are there bars or mesh of its slab in the ribs        loose   the slab it lies under without being tied to it
 *   bearings(made) → [{ key, end: 0 | 1, rest, hang, site }]      of every free end of a sheet: how much of the flange it lies on, and how far it goes past the middle of its last support (negative: it stops before). A joint has its flange checked in lay.js
 *   deckProblems(made) → [{ why, vars, key? }]        deckLines(covers, state) → Map id → problem: the one whose ribs do not go on from those of its neighbour, said of the later one
 *     why: 'deck-in' { n, d, ids } · 'deck-gap' { n, d, ids } · 'deck-skew' { n, ids } · 'deck-bear' { is, min } · 'deck-hang' { len } · 'deck-strip' { w } · 'deck-thin' { is, min } · 'deck-deep' · 'deck-low' · 'deck-bars' · 'deck-loose' { slab } · 'deck-pattern' { p, n } · 'deck-open' { n } · 'deck-line' { other, d }
 *     ids: the first three of n members
 */
import { barsOf, flatOn, supportsOf } from './supports.js';
import { linesOf } from './lay.js';
import { edgeOf, partsOf, within } from './body.js';
import { DECK, slabFace, lowOf, treatOf, startFor, turned, layoutOf, ribsIn, placeOfDeck, alikeDecks, gapOf, offLine } from './deck.js';

const LEVEL = 5, LONG = 300, LOW = 150, CARRY = 150, E = 1e-6, span = (P, k) => { const v = P.map((p) => p[k]); return [Math.min(...v), Math.max(...v)]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => a.map((v, i) => v - b[i]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], r1 = (v) => Math.round(v * 10) / 10 + 0, r3 = (v) => Math.round(v * 1000) / 1000 + 0;

/** How much of the line p to q is inside. */
function inside(ring, p, q) {
  const d = [q[0] - p[0], q[1] - p[1]], at = [0, 1], L = Math.hypot(...d); ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length], e = [b[0] - a[0], b[1] - a[1]], x = d[0] * e[1] - d[1] * e[0]; if (Math.abs(x) < 1e-9) return; const t = ((a[0] - p[0]) * e[1] - (a[1] - p[1]) * e[0]) / x; if (t > 0 && t < 1) at.push(t); });
  at.sort((a, b) => a - b); let sum = 0; for (let i = 1; i < at.length; i++) { const m = (at[i] + at[i - 1]) / 2; if (at[i] - at[i - 1] > 1e-9 && within(ring, p[0] + d[0] * m, p[1] + d[1] * m)) sum += at[i] - at[i - 1]; } return sum * L;
}
export function levelsUnder(built, { o, u, s }, ring) {
  const n = cross(u, s), U = span(ring, 0), S = span(ring, 1), out = [];
  for (const q of barsOf(built)) {
    if (Math.abs(dot(q.x, n)) * q.L > LEVEL) continue; const d = sub(q.a, o), high = dot(d, n); if (high > 4000 || high < -2000) continue; const f = flatOn(q, n); if (!f) continue;
    const c = d.map((v, i) => v + f.c[i]), a = [dot(c, u), dot(c, s)], x = [dot(q.x, u), dot(q.x, s)], b = [a[0] + x[0] * q.L, a[1] + x[1] * q.L], w = f.w; if (Math.max(a[0], b[0]) < U[0] - w || Math.min(a[0], b[0]) > U[1] + w || Math.max(a[1], b[1]) < S[0] - w || Math.min(a[1], b[1]) > S[1] + w) continue;
    if (![0, w / 2 - 1, 1 - w / 2].some((k) => inside(ring, [a[0] - x[1] * k, a[1] + x[0] * k], [b[0] - x[1] * k, b[1] + x[0] * k]) > LONG)) continue;   // a beam at the edge lies with half of its flange under it
    out.push({ id: q.id, off: r3(high + f.h), a, b, w, askew: Math.asin(Math.min(1, Math.abs(x[1]))) * 180 / Math.PI });
  }
  return out;
}
const apart = (p, q) => {   // two lines on paper
  const to = (c, a, b) => { const d = [b[0] - a[0], b[1] - a[1]], l = d[0] * d[0] + d[1] * d[1] || 1, k = Math.max(0, Math.min(1, ((c[0] - a[0]) * d[0] + (c[1] - a[1]) * d[1]) / l)); return Math.hypot(a[0] + d[0] * k - c[0], a[1] + d[1] * k - c[1]); }, side = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  if (side(p.a, p.b, q.a) * side(p.a, p.b, q.b) < 0 && side(q.a, q.b, p.a) * side(q.a, q.b, p.b) < 0) return 0; return Math.min(to(p.a, q.a, q.b), to(p.b, q.a, q.b), to(q.a, p.a, p.b), to(q.b, p.a, p.b));
};

export function proposeDir(built, el) {
  const F = slabFace(el, { deck: { dir: 0 } }); if (!F) return null; const dirs = [], long = (dir) => { const [a, b] = span(slabFace(el, { deck: { dir } }).ring, 1); return b - a; }, sides = [0, 90].sort((a, b) => long(a) - long(b) || a - b);   // in the face of 0 the ribs are the slab's x, and u is its -y
  for (const q of levelsUnder(built, F.plane, F.ring)) { if (Math.abs(q.off) > LEVEL) continue; const dir = turned(Math.atan2(q.a[0] - q.b[0], q.b[1] - q.a[1]) * 180 / Math.PI + 90) % 180; if (!dirs.some((d) => Math.min(Math.abs(d - dir), 180 - Math.abs(d - dir)) < 0.1)) dirs.push(dir); }
  const ways = dirs.sort((a, b) => a - b).map((dir) => { const at = slabFace(el, { deck: { dir } }), L = linesOf(supportsOf(built, at.plane, at.ring)); return { dir: dir < 0.01 || dir > 179.99 ? 0 : Math.abs(dir - 90) < 0.01 ? 90 : dir, lines: L.length, far: L.length > 1 ? (L.at(-1).s - L[0].s) / (L.length - 1) : Infinity, long: long(dir) }; });
  ways.sort((a, b) => (Math.abs(a.far - b.far) <= 1 || a.far === b.far ? b.lines - a.lines || a.long - b.long || a.dir - b.dir : a.far - b.far)); const best = ways.find((q) => q.lines); return best ? { dir: best.dir, lines: best.lines, bare: false } : { dir: sides[0], lines: 0, bare: true };
}
export function deckFor(state, built, slabId, { dir = null, deck = {}, start = null, ...choices } = {}) {
  const el = (state.rc?.elements || []).find((e) => e.id === slabId); if (el?.kind !== 'slab') return null; const F = (d) => slabFace(el, { deck: { dir: d } }), way = dir ?? proposeDir(built, el).dir, at = F(turned(way));
  const w = { ...choices, kind: 'deck', on: { slab: slabId }, deck: { ...deck, dir: turned(way) }, was: { plane: at.plane, outline: choices.outline || at.ring }, phase: el.phase || 1 }; return { ...w, start: start ?? startFor(state, w, built?.covers) };
}

const byOff = (l) => { const by = new Map(); for (const q of l) { const k = Math.round(q.off); (by.get(k) || by.set(k, []).get(k)).push(q.id); } return [...by].map(([off, ids]) => ({ off, ids: [...new Set(ids)] })).sort((a, b) => b.ids.length - a.ids.length || a.off - b.off); };
export function deckFacts(state, built, w, { plane, ring, holes, clear = holes, supports, shape, el = null }) {
  const slab = w.on?.slab ? el : null, held = new Set(supports.flatMap((q) => q.ids)), all = levelsUnder(built, plane, ring), on = all.filter((q) => held.has(q.id)), flat = Math.abs(cross(plane.u, plane.s)[2]) > 0.99995, t = slab?.t ?? null;
  const off = w.on && !slab ? [] : all.filter((q) => !held.has(q.id) && ((t !== null && q.off > LEVEL && q.off < t) || (q.off < -LEVEL && q.off >= -LOW && !on.some((p) => apart(p, q) <= CARRY))));   // what stands on steel or on a form is where that steel is; a girder that carries its beams or joists is lower, and right
  const own = (w.open || []).filter((o) => o.kind !== 'skylight'), treats = clear.map((P, i) => { const k = slab ? holes.indexOf(P) : -1, o = k >= 0 ? el.open[k] : null, [a, b] = span(P, 0), [c, d] = span(P, 1), mine = own[i - (clear.length - own.length)]; return o ? { hole: i, ...treatOf(w, o), x: o.x, y: o.y, w: o.w, h: o.h } : { hole: i, treat: mine?.treat || '', note: '', w: r3(b - a), h: r3(d - c) }; });
  let loose = null; if (!slab && flat) for (const e of state.rc?.elements || []) { if (loose || e.kind !== 'slab' || Math.abs(e.z - e.t - plane.o[2]) > DECK.level) continue; const F = slabFace(e, { deck: { dir: 0 } }), P = ring.map(([a, b]) => { const g = [0, 1, 2].map((i) => plane.o[i] + plane.u[i] * a + plane.s[i] * b), d = sub(g, F.plane.o); return [dot(d, F.plane.u), dot(d, F.plane.s)]; }), m = [0, 1].map((k) => { const [a, b] = span(P, k); return (a + b) / 2; }); if (within(F.ring, ...m) || P.some((p) => within(F.ring, p[0] + (m[0] - p[0]) * 0.01, p[1] + (m[1] - p[1]) * 0.01))) loose = e.id; }
  const depth = shape?.depth ?? null; return { slab: slab ? el.id : null, dir: slab ? w.deck?.dir || 0 : null, low: lowOf(w, shape), above: slab && depth !== null ? r3(t - depth) : null, levels: byOff(off), skew: [...new Set(all.filter((q) => Math.abs(q.off) <= LEVEL && !held.has(q.id) && q.askew > 0 && q.askew < 80 && Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]) * Math.sin(q.askew * Math.PI / 180) > 20).map((q) => q.id))], treats,
    depth: t, bars: !!slab && el.bars !== 'imported' && el.bot?.on !== false && el.cover.bot < depth, loose };
}
/** With no support at all and every beam off by the same. */
export const seatFor = (made) => (made.slab && !made.supports.length && made.levels?.length === 1 ? made.levels[0].off : null);

export function bearings(made) {
  const out = [], edge = edgeOf(made);
  for (const p of made.laid.pieces) {
    const mid = (p.u0 + p.u1) / 2; let ends = [p.s0, p.s1]; if (p.site) { const t = partsOf(edge, made.holes, mid - 0.5, mid + 0.5).find((q) => q.lo[0] < p.s1 && q.hi[0] > p.s0); if (!t) continue; ends = [Math.max(p.s0, (t.lo[0] + t.lo[1]) / 2), Math.min(p.s1, (t.hi[0] + t.hi[1]) / 2)]; }
    const on = made.supports.filter((q) => q.u0 < mid && q.u1 > mid);
    for (const end of [0, 1]) {
      if (p.ends[end] !== 'edge') continue; const q = on.map((b) => ({ d: end ? ends[1] - b.s : b.s - ends[0], w: b.width })).filter((b) => b.d + b.w / 2 > 0.05 && b.d - b.w / 2 < ends[1] - ends[0]).sort((a, b) => a.d - b.d)[0];
      if (q) out.push({ key: p.key, end, rest: r1(Math.min(q.w, q.d + q.w / 2)), hang: r1(q.d), width: q.w, site: !!p.site });
    }
  }
  return out;
}

export function deckProblems(made) {
  const { w, shape, laid, levels, skew } = made, out = [], say = (why, vars = {}, key) => out.push({ why, vars, ...(key ? { key } : {}) }), some = (ids) => ({ n: ids.length, ids: ids.slice(0, 3) });
  for (const q of levels) say(q.off > 0 ? 'deck-in' : 'deck-gap', { d: Math.abs(q.off), ...some(q.ids) });
  if (skew.length) say('deck-skew', some(skew));
  const B = bearings(made), least = made.rules.bearing || DECK.bear, short = B.filter((q) => !q.site && q.rest < q.width && q.rest < least - 0.05).sort((a, b) => a.rest - b.rest)[0]; if (short) say('deck-bear', { is: short.rest, min: least }, short.key);
  const far = new Map(); for (const q of B) if (q.hang > q.width / 2 + 10 && !far.has(Math.round(q.hang))) far.set(Math.round(q.hang), q.key); for (const [len, key] of [...far].sort((a, b) => b[0] - a[0]).slice(0, 5)) say('deck-hang', { len }, key);
  if (laid.columns > 1) { const lo = Math.min(...laid.pieces.map((p) => p.u0)), hi = Math.max(...laid.pieces.map((p) => p.u1)), q = laid.pieces.filter((p) => p.kind !== 'whole' && (p.u0 <= lo + 0.01 || p.u1 >= hi - 0.01) && p.u1 - p.u0 < DECK.strip - E).sort((a, b) => a.u1 - a.u0 - b.u1 + b.u0)[0]; if (q) say('deck-strip', { w: r1(q.u1 - q.u0) }, q.key); }
  if (made.slab) { if (made.above < E) say('deck-deep'); else { if (made.above < DECK.over - E) say('deck-thin', { is: r1(made.above), min: DECK.over }); if (made.low === null) say('deck-low'); } if (made.bars) say('deck-bars'); }
  if (made.loose) say('deck-loose', { slab: made.loose });
  const { pattern, places } = w.deck || {}; if ((pattern || places) && !layoutOf(w, shape)) say('deck-pattern', { p: pattern || places.join(' '), n: ribsIn(shape) });
  const n = made.treats.filter((q) => !q.treat).length; if (n) say('deck-open', { n }); return out;
}
export function deckLines(covers, state) {
  const L = [...covers.values()].filter((m) => m.kind === 'deck' && m.laid.pieces.length).map((m) => placeOfDeck(state, m.w, m)).filter(Boolean), out = new Map();
  for (let j = 1; j < L.length; j++) { let best = null; for (let i = 0; i < j; i++) { if (!alikeDecks(L[j], L[i])) continue; const gap = gapOf(L[j], L[i]); if (gap > DECK.near || (best && gap >= best.gap)) continue; const d = offLine(L[j], L[i]); if (d > DECK.line) best = { gap, d, other: L[i].id }; } if (best) out.set(L[j].id, { why: 'deck-line', vars: { other: best.other, d: r1(best.d) } }); }
  return out;
}
