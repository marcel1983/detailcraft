/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — sizes and codes only; cover-words.js words them */
/**
 * cover/deck-supports.js — steel deck and the steel under it: which bars are at its level, which way the ribs go, how far each sheet rests, and what somebody has to look at. No DOM. Millimetres. Nothing here says that it carries.
 *
 *   levelsUnder(built, plane, ring) → [{ id, off, a: [u, s], b: [u, s], w, askew, lean? }]     every bar whose top is parallel to the deck, or nearly (supports.js flatOn), and that goes on under it for more than 300. lean: it is not near enough, and its edges are so far off. off: its top over the underside of the deck      askew: degrees from a right angle to the ribs, 0 to 90
 *   proposeDir(built, el) → { dir, lines, bare }      for a slab: square to the bars at its underside, the way that has its lines of support nearest to each other; of two alike along the shorter side. Asked once, when a deck is made
 *   deckFor(state, built, slabId, choices) → the record of a deck under this slab, for addCover: its direction, its start line, the phase of the slab; null: no such slab        seatFor(made) → how much higher the slab has to be to lie on its beams, or null
 *   deckFacts(state, built, w, { plane, ring, holes, clear, supports, shape, el }) → what a deck says of itself beside the sheets; it is a part of what is made of it (cover-build.js):
 *       { slab, dir, low, above, levels: [{ off, ids }], skew: [ids], along: [ids], tilted: [ids], treats: [{ hole, treat, note, x?, y?, w, h, also? }], depth, bars, loose, out }
 *       slab id or null        low    the average width of a low rib, or null        above   the concrete over the deck, null without a slab        levels   the bars that do not touch it, by how much; skew   those that are not square to the ribs        along   those that touch it and go along the ribs: their fasteners are not counted        tilted   those at its height that are not turned to its slope and touch it with one edge only
 *       treats   one for each opening of made.clear, hole: which, from 0. treat '' = not given        x, y: of an opening of the slab, in its own axes        bars   are there bars or mesh of its slab in the ribs        loose   the slab it lies under without being tied to it
 *                also     an opening that a cut goes through is in both parts of a divided deck: the id of the first that has it. What was said at the one is so of the other        out   'all' | millimetres | null: how far a part with an outline of its own goes past its slab
 *   bearings(made) → [{ key, end: 0 | 1, rest, hang, site }]      of every free end of a sheet: how much of the flange it lies on, and how far it goes past the middle of its last support (negative: it stops before). A joint has its flange checked in lay.js
 *   deckProblems(made) → [{ why, vars, key? }]        deckLines(covers, state) → Map id → problem: the one whose ribs do not go on from those of its neighbour, said of the later one
 *   decksTogether(covers, state) → Map id → made, of those that are otherwise because of another deck: the line of their ribs, a slab that has deck under a part of it only, and the fasteners on the line that two of them share, which are one row and not two
 *     why: 'deck-in' { n, d, ids } · 'deck-gap' { n, d, ids } · 'deck-skew' { n, ids } · 'deck-tilt' { n, ids } · 'deck-bear' { is, min } · 'deck-hang' { len } · 'deck-strip' { w } · 'deck-thin' { is, min } · 'deck-deep' · 'deck-low' · 'deck-bars' · 'deck-loose' { slab } · 'deck-pattern' { p, n } · 'deck-open' { n } · 'deck-line' { other, d } · 'deck-off' · 'deck-out' { d } · 'deck-part' · 'deck-bare' { n } (cover-build.js: so many sheets lie on no steel; it takes the place of 'bare' of lay.js)
 *     ids: the first three of n members
 */
import { barsOf, flatOn, leanOf, nearly, supportsOf } from './supports.js';
import { linesOf, areaOf } from './lay.js';
import { countFix } from './fix.js';
import { SPARE } from '../site-bolts.js';
import { edgeOf, partsOf, within } from './body.js';
import { DECK, slabFace, lowOf, treatOf, startFor, turned, layoutOf, ribsIn, startOf, placeOfDeck, alikeDecks, gapOf, offLine } from './deck.js';

const LEVEL = 5, LONG = 300, LOW = 150, CARRY = 150, OUT = 100, E = 1e-6, span = (P, k) => { const v = P.map((p) => p[k]); return [Math.min(...v), Math.max(...v)]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => a.map((v, i) => v - b[i]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], r1 = (v) => Math.round(v * 10) / 10 + 0, r3 = (v) => Math.round(v * 1000) / 1000 + 0;

/** How much of the line p to q is inside. */
function inside(ring, p, q) {
  const d = [q[0] - p[0], q[1] - p[1]], at = [0, 1], L = Math.hypot(...d); ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length], e = [b[0] - a[0], b[1] - a[1]], x = d[0] * e[1] - d[1] * e[0]; if (Math.abs(x) < 1e-9) return; const t = ((a[0] - p[0]) * e[1] - (a[1] - p[1]) * e[0]) / x; if (t > 0 && t < 1) at.push(t); });
  at.sort((a, b) => a - b); let sum = 0; for (let i = 1; i < at.length; i++) { const m = (at[i] + at[i - 1]) / 2; if (at[i] - at[i - 1] > 1e-9 && within(ring, p[0] + d[0] * m, p[1] + d[1] * m)) sum += at[i] - at[i - 1]; } return sum * L;
}
export function levelsUnder(built, { o, u, s }, ring) {
  const n = cross(u, s), U = span(ring, 0), S = span(ring, 1), out = [];
  for (const q of barsOf(built)) {
    if (Math.abs(dot(q.x, n)) * q.L > LEVEL) continue; const d = sub(q.a, o), high = dot(d, n); if (high > 4000 || high < -2000) continue; const f = flatOn(q, n, true), g = f || nearly(q, n); if (!g) continue;
    const c = d.map((v, i) => v + g.c[i]), a = [dot(c, u), dot(c, s)], x = [dot(q.x, u), dot(q.x, s)], b = [a[0] + x[0] * q.L, a[1] + x[1] * q.L], w = g.w; if (Math.max(a[0], b[0]) < U[0] - w || Math.min(a[0], b[0]) > U[1] + w || Math.max(a[1], b[1]) < S[0] - w || Math.min(a[1], b[1]) > S[1] + w) continue;
    if (![0, w / 2 - 1, 1 - w / 2].some((k) => inside(ring, [a[0] - x[1] * k, a[1] + x[0] * k], [b[0] - x[1] * k, b[1] + x[0] * k]) > LONG)) continue;   // a beam at the edge lies with half of its flange under it
    out.push({ id: q.id, off: r3(dot(c, n)), a, b, w, askew: Math.asin(Math.min(1, Math.abs(x[1]))) * 180 / Math.PI, ...(f ? {} : { lean: leanOf(g, n) }) });
  }
  return out;
}
const apart = (p, q) => {   // two lines on paper
  const to = (c, a, b) => { const d = [b[0] - a[0], b[1] - a[1]], l = d[0] * d[0] + d[1] * d[1] || 1, k = Math.max(0, Math.min(1, ((c[0] - a[0]) * d[0] + (c[1] - a[1]) * d[1]) / l)); return Math.hypot(a[0] + d[0] * k - c[0], a[1] + d[1] * k - c[1]); }, side = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  if (side(p.a, p.b, q.a) * side(p.a, p.b, q.b) < 0 && side(q.a, q.b, p.a) * side(q.a, q.b, p.b) < 0) return 0; return Math.min(to(p.a, q.a, q.b), to(p.b, q.a, q.b), to(q.a, p.a, p.b), to(q.b, p.a, p.b));
};

export function proposeDir(built, el) {
  const F = slabFace(el, { deck: { dir: 0 } }); if (!F) return null; const dirs = [], long = (dir) => { const [a, b] = span(slabFace(el, { deck: { dir } }).ring, 1); return b - a; }, sides = [0, 90].sort((a, b) => long(a) - long(b) || a - b);   // in the face of 0 the ribs are the slab's x, and u is its -y
  for (const q of levelsUnder(built, F.plane, F.ring)) { if (q.lean || Math.abs(q.off) > LEVEL) continue; const dir = turned(Math.atan2(q.a[0] - q.b[0], q.b[1] - q.a[1]) * 180 / Math.PI + 90) % 180; if (!dirs.some((d) => Math.min(Math.abs(d - dir), 180 - Math.abs(d - dir)) < 0.1)) dirs.push(dir); }
  const ways = dirs.sort((a, b) => a - b).map((dir) => { const at = slabFace(el, { deck: { dir } }), L = linesOf(supportsOf(built, at.plane, at.ring, { apart: true })); return { dir: dir < 0.01 || dir > 179.99 ? 0 : Math.abs(dir - 90) < 0.01 ? 90 : dir, lines: L.length, far: L.length > 1 ? (L.at(-1).s - L[0].s) / (L.length - 1) : Infinity, long: long(dir) }; });
  ways.sort((a, b) => (Math.abs(a.far - b.far) <= 1 || a.far === b.far ? b.lines - a.lines || a.long - b.long || a.dir - b.dir : a.far - b.far)); const best = ways.find((q) => q.lines); return best ? { dir: best.dir, lines: best.lines, bare: false } : { dir: sides[0], lines: 0, bare: true };
}
export function deckFor(state, built, slabId, { dir = null, deck = {}, start = null, ...choices } = {}) {
  const el = (state.rc?.elements || []).find((e) => e.id === slabId); if (el?.kind !== 'slab') return null; const F = (d) => slabFace(el, { deck: { dir: d } }), way = dir ?? proposeDir(built, el).dir, at = F(turned(way));
  const w = { ...choices, kind: 'deck', on: { slab: slabId }, deck: { ...deck, dir: turned(way) }, was: { plane: at.plane, outline: choices.outline || at.ring }, phase: el.phase || 1 }; return { ...w, start: start ?? startFor(state, w, built?.covers) };
}

const byOff = (l) => { const by = new Map(); for (const q of l) { const k = Math.round(q.off); (by.get(k) || by.set(k, []).get(k)).push(q.id); } return [...by].map(([off, ids]) => ({ off, ids: [...new Set(ids)] })).sort((a, b) => b.ids.length - a.ids.length || a.off - b.off); };
export function deckFacts(state, built, w, { plane, ring, holes, clear = holes, supports, shape, el = null, whole = null }) {
  const slab = w.on?.slab ? el : null, held = new Set(supports.flatMap((q) => q.ids)), under = levelsUnder(built, plane, ring), all = under.filter((q) => !q.lean), on = all.filter((q) => held.has(q.id)), flat = Math.abs(cross(plane.u, plane.s)[2]) > 0.99995, t = slab?.t ?? null;
  const off = w.on && !slab ? [] : all.filter((q) => !held.has(q.id) && ((t !== null && q.off > LEVEL && q.off < t) || (q.off < -LEVEL && q.off >= -LOW && !on.some((p) => apart(p, q) <= CARRY))));   // what stands on steel or on a form is where that steel is; a girder that carries its beams or joists is lower, and right
  const own = (w.open || []).filter((o) => o.kind !== 'skylight'), treats = clear.map((P, i) => { const k = slab ? holes.indexOf(P) : -1, o = k >= 0 ? el.open[k] : null, [a, b] = span(P, 0), [c, d] = span(P, 1), mine = own[i - (clear.length - own.length)]; return o ? { hole: i, ...inParts(state, w, el, o, k), x: o.x, y: o.y, w: o.w, h: o.h } : { hole: i, treat: mine?.treat || '', note: mine?.note || '', w: r3(b - a), h: r3(d - c) }; });
  let loose = null; if (!slab && flat) for (const e of state.rc?.elements || []) { if (loose || e.kind !== 'slab' || Math.abs(e.z - e.t - plane.o[2]) > DECK.level) continue; const F = slabFace(e, { deck: { dir: 0 } }), P = ring.map(([a, b]) => { const g = [0, 1, 2].map((i) => plane.o[i] + plane.u[i] * a + plane.s[i] * b), d = sub(g, F.plane.o); return [dot(d, F.plane.u), dot(d, F.plane.s)]; }), m = [0, 1].map((k) => { const [a, b] = span(P, k); return (a + b) / 2; }); if (within(F.ring, ...m) || P.some((p) => within(F.ring, p[0] + (m[0] - p[0]) * 0.01, p[1] + (m[1] - p[1]) * 0.01))) loose = e.id; }
  const depth = shape?.depth ?? null; return { slab: slab ? el.id : null, dir: slab ? w.deck?.dir || 0 : null, low: lowOf(w, shape), above: slab && depth !== null ? r3(t - depth) : null, levels: byOff(off), skew: [...new Set(all.filter((q) => Math.abs(q.off) <= LEVEL && !held.has(q.id) && q.askew > 0 && q.askew < 80 && Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]) * Math.sin(q.askew * Math.PI / 180) > 20).map((q) => q.id))],
    along: [...new Set(all.filter((q) => Math.abs(q.off) <= LEVEL && !held.has(q.id) && q.askew >= 80).map((q) => q.id))], tilted: [...new Set(under.filter((q) => q.lean && Math.abs(q.off) <= LEVEL + q.lean && q.askew < 80 && !held.has(q.id)).map((q) => q.id))], treats,
    depth: t, bars: !!slab && el.bars !== 'imported' && el.bot?.on !== false && el.cover.bot < depth, loose, out: slab && w.outline && whole ? outOf(ring, whole) : null };
}
const meets = (P, Q) => [0, 1].every((k) => { const a = span(P, k), b = span(Q, k); return a[1] > b[0] && a[0] < b[1]; });
/** What is done at an opening of the slab: what this part says, else another part that has it too. */
function inParts(state, w, el, o, k) {
  const own = treatOf(w, o), L = (state.covers || []).filter((x) => x.kind === 'deck' && x.on?.slab === el.id && x.outline); if (!w.outline || L.length < 2) return own; const at = L.findIndex((x) => x.id === w.id), held = (x) => meets(slabFace(el, x).holes[k], x.outline), first = L.slice(0, Math.max(0, at)).find(held);
  const said = own.treat || own.note ? own : L.filter((x) => x.id !== w.id && held(x)).map((x) => treatOf(x, o)).find((q) => q.treat || q.note) || own; return { ...said, ...(first ? { also: first.id } : {}) };
}
function outOf(P, ring) {
  const far = (p) => (within(ring, ...p) ? 0 : Math.min(...ring.map((a, i) => { const b = ring[(i + 1) % ring.length], d = [b[0] - a[0], b[1] - a[1]], k = Math.max(0, Math.min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / (d[0] * d[0] + d[1] * d[1] || 1))); return Math.hypot(a[0] + d[0] * k - p[0], a[1] + d[1] * k - p[1]); }))), F = P.map(far), m = [0, 1].map((k) => { const [a, b] = span(P, k); return (a + b) / 2; });
  if (!meets(P, ring) || (F.every((d) => d > 0) && !ring.some((p) => within(P, ...p)) && !within(ring, ...m))) return 'all'; const d = Math.max(...F); return d > OUT ? r1(d) : null;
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
  if (skew.length) say('deck-skew', some(skew)); if (made.tilted.length) say('deck-tilt', some(made.tilted));
  const B = bearings(made), least = made.rules.bearing || DECK.bear, short = B.filter((q) => !q.site && q.rest < q.width && q.rest < least - 0.05).sort((a, b) => a.rest - b.rest)[0]; if (short) say('deck-bear', { is: short.rest, min: least }, short.key);
  const far = new Map(); for (const q of B) if (q.hang > q.width / 2 + 10 && !far.has(Math.round(q.hang))) far.set(Math.round(q.hang), q.key); for (const [len, key] of [...far].sort((a, b) => b[0] - a[0]).slice(0, 5)) say('deck-hang', { len }, key);
  if (laid.columns > 1) { const lo = Math.min(...laid.pieces.map((p) => p.u0)), hi = Math.max(...laid.pieces.map((p) => p.u1)), q = laid.pieces.filter((p) => p.kind !== 'whole' && (p.u0 <= lo + 0.01 || p.u1 >= hi - 0.01) && p.u1 - p.u0 < DECK.strip - E).sort((a, b) => a.u1 - a.u0 - b.u1 + b.u0)[0]; if (q) say('deck-strip', { w: r1(q.u1 - q.u0) }, q.key); }
  if (made.slab) { if (made.above < E) say('deck-deep'); else { if (made.above < DECK.over - E) say('deck-thin', { is: r1(made.above), min: DECK.over }); if (made.low === null) say('deck-low'); } if (made.bars) say('deck-bars'); }
  if (made.loose) say('deck-loose', { slab: made.loose }); if (made.out) say('deck-out', { d: made.out });
  const { pattern, places } = w.deck || {}; if ((pattern || places) && !layoutOf(w, shape)) say('deck-pattern', { p: pattern || places.join(' '), n: ribsIn(shape) });
  const n = made.treats.filter((q) => !q.treat && !q.also).length; if (n) say('deck-open', { n }); return out;
}
/** The fasteners on a line between two sheets of two decks are one row, and the lap there is a lap as any other: what both have of it together less what each has by itself. */
function shared(A, B) {
  const P = A.plane, Q = B.plane, same = (k) => dot(P[k], Q[k]) > 0.9999999, n = cross(P.u, P.s), d = sub(Q.o, P.o), W = A.shape?.cover, layout = (m) => JSON.stringify([m.w.shape, m.shape.cover, layoutOf(m.w, m.shape), m.w.deck?.sideEvery ?? null, m.w.deck?.support || '', m.w.deck?.side || '']);
  if (!same('u') || !same('s') || Math.abs(dot(d, n)) > LEVEL || !(W > 0) || A.shape.form === 'seam' || layout(A) !== layout(B)) return null; const du = dot(d, P.u), ds = dot(d, P.s), move = (p) => ({ ...p, u0: p.u0 + du, u1: p.u1 + du, s0: p.s0 + ds, s1: p.s1 + ds, notches: p.notches.map((h) => ({ ...h, u0: h.u0 + du, u1: h.u1 + du, s0: h.s0 + ds, s1: h.s1 + ds })) });
  const from = startOf(A.w, edgeOf(A)), onLine = (u) => Math.abs(u - from - Math.round((u - from) / W) * W) <= DECK.line, near = (p, q) => p.s0 < q.s1 && q.s0 < p.s1, L = B.laid.pieces.map(move), sum = { support: 0, side: 0, laps: 0 };
  const S = [...A.supports], lines = S.map((q) => q.s); for (const q of B.supports) { const s = q.s + ds; S.push({ ...q, s: lines.find((v) => Math.abs(v - s) <= 3) ?? s, u0: q.u0 + du, u1: q.u1 + du }); }
  const count = (...C) => countFix({ laid: { pieces: C.flatMap((l, i) => l.map((p) => ({ ...p, col: i + 1 }))) }, supports: S, shape: A.shape, ends: A.rules.ends, lap: A.rules.lap, deck: { ...A.w.deck, pattern: layoutOf(A.w, A.shape), from } });
  for (const [left, right] of [[A.laid.pieces, L], [L, A.laid.pieces]]) for (const u of new Set(left.map((p) => p.u1).filter(onLine))) {
    const a = left.filter((p) => Math.abs(p.u1 - u) < 0.01), b = right.filter((q) => Math.abs(q.u0 - u) < 1 && a.some((p) => near(p, q))); if (!b.length) continue;
    const all = count(a, b), one = count(a), two = count(b); if (all.support) sum.support += all.support.n - one.support.n - two.support.n; if (all.side) { sum.side += all.side.n - one.side.n - two.side.n; sum.laps += all.side.laps; }
  }
  return sum.support || sum.side || sum.laps ? sum : null;
}
export function decksTogether(covers, state) {
  const L = [...covers.values()].filter((m) => m.kind === 'deck'), out = new Map(), now = (m) => out.get(m.id) || m; if (L.length < 1) return out; const say = (m, p) => out.set(m.id, { ...now(m), problems: [...now(m).problems, p] });
  for (const [id, p] of deckLines(covers, state)) say(covers.get(id), p);
  const by = new Map(); for (const m of L) if (m.slab && m.w.outline && m.laid.pieces.length) (by.get(m.slab) || by.set(m.slab, []).get(m.slab)).push(m);
  for (const [slab, l] of by) { const e = state.rc?.elements.find((q) => q.id === slab), full = e && areaOf(slabFace(e, l[0].w).ring); if (full && !l.some((m) => m.out) && full - l.reduce((n, m) => n + areaOf(m.ring), 0) > Math.max(1e5, full * 0.005)) say(l[0], { why: 'deck-part', vars: {} }); }
  const fixed = L.filter((m) => m.fix?.support || m.fix?.side), box = new Map(fixed.map((m) => [m.id, [0, 1, 2].map((i) => { const v = edgeOf(m).map(([a, b]) => m.plane.o[i] + m.plane.u[i] * a + m.plane.s[i] * b); return [Math.min(...v), Math.max(...v)]; })]));
  for (let j = 1; j < fixed.length; j++) for (let i = 0; i < j; i++) {
    const A = fixed[i], B = fixed[j], b = box.get(B.id); if (box.get(A.id).some((q, k) => q[1] < b[k][0] - LEVEL || q[0] > b[k][1] + LEVEL)) continue; const d = shared(A, B); if (!d) continue;
    const m = now(B), plus = (q, n, more) => (q ? { ...q, n: q.n + n, more: Math.ceil((q.n + n) * SPARE / 100 - 1e-9), ...more } : q), support = plus(m.fix.support, d.support), side = plus(m.fix.side, d.side, { laps: (m.fix.side?.laps || 0) + d.laps }); out.set(B.id, { ...m, fix: { ...m.fix, support, side, total: support && side ? support.n + side.n : null } });
  }
  return out;
}
export function deckLines(covers, state) {
  const L = [...covers.values()].filter((m) => m.kind === 'deck' && m.laid.pieces.length).map((m) => placeOfDeck(state, m.w, m)).filter(Boolean), out = new Map();
  for (let j = 1; j < L.length; j++) { let best = null; for (let i = 0; i < j; i++) { if (!alikeDecks(L[j], L[i])) continue; const gap = gapOf(L[j], L[i]); if (gap > DECK.near || (best && gap >= best.gap)) continue; const d = offLine(L[j], L[i]); if (d > DECK.line) best = { gap, d, other: L[i].id }; } if (best) out.set(L[j].id, { why: 'deck-line', vars: { other: best.other, d: r1(best.d) } }); }
  return out;
}
