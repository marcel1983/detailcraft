/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — places and codes only; the panels word them */
/**
 * cover/stud-ribs.js — shear studs in the ribs of a steel deck: where the low ribs cross a beam, which of them get studs, and how that compares with the studs a beam has. Pure: no DOM, no words. Millimetres, degrees.
 * Nothing here is asked when a model is built: the places are kept with the beam (studs.js, mode 'ribs') and a deck that changes moves none of them. It is asked to set them out, to compare, and for a person who wants them moved.
 *
 *   deckOver(state, part, { covers, floor }) → ctx | null: no deck and no slab over this beam       part: of build.js        covers: built.covers, only for the joints of the sheets        floor: floorOf(…), for who asks for many beams
 *     ctx = { way: 'perp' | 'parallel' | 'solid', askew, L, from, w, d10, slabs: [{ id, t, x0, x1 }], t, ribs: [{ x, w, k, c, decks, d }], along: [{ deck, off, low, pitch }], split: [{ x, d, w }], lost: { n, d }, line: { d, decks, alike } | null, joints: [{ u, x0, x1, a, b }],
 *             ends: [{ x, free }], cantilever, low, depth, pitch, loose, bare, holes: [[x0, x1]], over }
 *       x is along the beam from the member's start, u across it in the part's own axes. from, L: where its steel starts and how long it is
 *       way      solid: a slab and no deck       t   the least depth of slab over it with its deck        ribs   the places that can have studs: x where the line of the beam crosses the middle of a low rib, or of what the low ribs of both sides have in common; w how wide that is, null: nobody gave it; k how far it leans, mm along for 1 mm across
 *                c  the cosine of askew        split   those where the two sides are not in line        lost   crossings with no low rib on both sides, and how far they are apart
 *       along    the decks whose ribs run with the beam: off, the middle of the flange from the nearest middle of a low rib, in the deck's u       cantilever   one end has a connection and the other has none
 *       bare     how much of the beam has a slab and no deck        over(x, u, r, decks = all) → 'high' when a stud of radius r stands on a high rib of one of them, else null
 *   floorOf(state, covers) → the decks and slabs of a model, made ready
 *   ribChoices(ctx, { ftin }) → what is proposed for a beam with no studs: a record without `at`
 *   ribStuds(ctx, spec) → { studs: a whole record | null, made, ribs, left, want, fit }        ribs: that can have studs, after `every`        left: that can not, for a stud there would not be wholly in concrete, or on a high rib of another deck        fit: false when fewer were made than asked
 *   placesOf(studs, L, from) → [{ x, n, k, u }] of any layout, from the member's start
 *   diffOf(now, next, rows, pitch, gage) → { same, moved, gone, more } in studs; one that leans another way, or is farther to one side, moved
 *   studState(state, built, id, ctx) → { ctx, now, next, diff, left, problems }       next: the record that the same choices give today, and diff, for mode 'ribs' on a deck that crosses; else null. problems: stud-rules.js
 *   misfits(state, built) → [ids] of the beams whose studs in ribs are no longer where the ribs are, and of those that no rib crosses now
 *   adjustStuds(tx, ids, built) → { done, same, none, locked }: [ids] each       putStuds(tx, ids, built, { choices, ftin }) → { done, none, room, locked, ctx: Map }: room: ribs cross it and no place is good. Each beam gets its own places by the same choices. Both inside one model.change
 *   shiftFor(state, built, id) → { ids, by, start: { deck id: number }, others } | null: what puts a low rib over a beam along the ribs. others: how many more beams along them would then have a high rib over them
 */
import { toWorld, dot, sub, cross } from '../geom.js';
import { STUD_KINDS, STUD_RIBS, STUD_HEADS, upOf, cleanStuds, studPlaces, studGroup } from '../studs.js';
import { endsOf } from '../conn-kinds.js';
import { lockedIds } from '../lock.js';
import { shapeOf, shapeWith, shapeProfile } from './shapes.js';
import { DECK, slabFace, lowOf, placeOfDeck, alikeDecks, offLine, lineIn, gapOf } from './deck.js';
import { spansOf, joinSpans, both, lessSpans, long, has } from './spans.js';
import { studRules, inConcrete } from './stud-rules.js';

const LEVEL = 5, LONG = 300, ASKEW = 80, PART = 50, NEAR = 10, E = 1e-6;   // LEVEL and LONG as in deck-supports.js. PART: the least average width of a rib with studs (stud-rules.js NARROW), so the least that two sides must have in common
const BESIDE = 32, WIDE = 120, ASIDE = 38;   // proposals: beside a stiffener in the middle of a wide low rib, and beside a butt joint
const r3 = (v) => Math.round(v * 1000) / 1000 + 0, at3 = ({ o, u, s }, [a, b]) => [0, 1, 2].map((i) => o[i] + u[i] * a + s[i] * b), flat = ({ o, u, s }, p) => { const d = sub(p, o); return [dot(d, u), dot(d, s)]; };
const meets = (A, B, by = 0) => [0, 1, 2].every((i) => A[i][0] <= B[i][1] + by && A[i][1] >= B[i][0] - by), boxOf = (P) => [0, 1, 2].map((i) => { const v = P.map((p) => p[i]); return [Math.min(...v), Math.max(...v)]; });

// ---- the decks ----

/** The middles of the low ribs in one cover of a sheet, from its start line. */
function middles(shape) {
  const W = shape.cover, n = Math.round(W / shape.pitch); if (shape.form === 'deck') return Array.from({ length: Math.max(1, n) }, (_, i) => i * (Math.abs(n * shape.pitch - W) <= 1 ? W / n : shape.pitch));   // its profile begins in the middle of a low rib
  const { pts } = shapeProfile(shape), foot = Math.min(...pts.map((p) => p[1])), q = foot + shape.depth / 4, L = [];
  for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], d = b[1] - a[1], k = Math.abs(d) < E ? null : (q - a[1]) / d, x = (t) => a[0] + (b[0] - a[0]) * t; const s = k === null ? (a[1] <= q ? [0, 1] : null) : d > 0 ? (k > 0 ? [0, Math.min(1, k)] : null) : k < 1 ? [Math.max(0, k), 1] : null; if (s) { const v = s.map(x).sort((m, o) => m - o), lo = Math.max(0, v[0]), hi = Math.min(W, v[1]); if (hi - lo > E) L.push([lo, hi]); } }
  const R = joinSpans(L, 0.5); if (!R.length || long(R) > W - 1) return []; const last = R.at(-1); if (R.length > 1 && R[0][0] < 0.5 && last[1] > W - 0.5) { R[0][0] = last[0] - W; R.pop(); }   // one that goes on in the next sheet
  return R.map(([a, b]) => r3((a + b) / 2)).sort((a, b) => a - b);
}
/** The slab that a deck without one lies under. */
const slabOver = (slabs, P) => slabs.find((e) => Math.abs(e.z0 - P.plane.o[2]) <= DECK.level && Math.abs(cross(P.plane.u, P.plane.s)[2]) > 0.99995 && meets(e.box, boxOf(P.ring.map((p) => at3(P.plane, p))), DECK.level));

export function floorOf(state, covers = null) {
  const slabs = (state.rc?.elements || []).filter((e) => e.kind === 'slab').map((el) => { const F = slabFace(el, { deck: { dir: 0 } }), ring = F.ring.map((p) => at3(F.plane, p)); return { id: el.id, el, t: el.t, z0: F.plane.o[2], ring, holes: F.holes.map((h) => h.map((p) => at3(F.plane, p))), box: boxOf(ring) }; }), decks = [];
  for (const w of state.covers || []) {
    if (w.kind !== 'deck') continue; const made = covers?.get(w.id), shape = made?.shape || shapeWith(shapeOf(w.shape, state.coverShapes), w.wide), P = shape && placeOfDeck(state, w, made); if (!P || !(shape.pitch > 0) || !(shape.depth > 0)) continue;
    const mid = middles(shape), on = w.on?.slab ? slabs.find((e) => e.id === w.on.slab) : null, over = on || (w.on?.slab ? null : slabOver(slabs, P)); if (!mid.length || !over) continue;   // studs need concrete
    const ring = P.ring.map((p) => at3(P.plane, p)), own = (w.open || []).filter((o) => o.kind !== 'skylight').map((o) => [[o.u, o.s], [o.u + o.w, o.s], [o.u + o.w, o.s + o.h], [o.u, o.s + o.h]].map((p) => at3(P.plane, p)));
    decks.push({ id: w.id, w, P, shape, mid, cover: shape.cover, pitch: shape.pitch, depth: shape.depth, low: lowOf(w, shape), slab: over, loose: !on, ring, holes: [...over.holes, ...own], box: boxOf(ring), pieces: made?.laid.pieces || [] });
  }
  return { slabs, decks, held: null };
}
/** The ends of each member that have a connection. */
function heldOf(state, floor) { if (!floor.held) { floor.held = new Map(); for (const c of state.connections || []) for (const [id, end] of endsOf(c)) if (end) (floor.held.get(id) || floor.held.set(id, new Set()).get(id)).add(end); } return floor.held; }

// ---- over one beam ----

export function deckOver(state, part, { covers = null, floor = null } = {}) {
  const pr = part?.profile, m = part?.member && state.members.find((q) => q.id === part.member); if (!m || !pr || !STUD_KINDS.includes(pr.kind) || part.curve || part.attachTo) return null;
  const f = part.frame, up = upOf(f); if (up.axis !== 'v' || Math.abs(f.v[2]) < 0.5) return null; const F = floor || floorOf(state, covers); if (!F.slabs.length) return null;
  const from = r3(dot(sub(f.o, m.start), f.x)), L = part.length, O = toWorld(f, -from, 0, up.s * pr.depth / 2, part.voff || 0), X = f.x, U = f.u, N = f.v.map((v) => v * up.s), to = (p) => { const d = sub(p, O); return [dot(d, X), dot(d, U)]; }, steel = [[from, from + L]], ends = [from, from + L], tip = ends.map((x) => O.map((v, i) => v + X[i] * x));
  const w = pr.width, box = boxOf(tip).map(([a, b]) => [a - w, b + w]), side = [-w / 4, w / 4], flatTo = (o, n, by) => Math.abs(dot(N, n)) > 0.99 && tip.every((p) => Math.abs(dot(sub(p, o), n)) <= by), on = (Q, by) => meets(Q.box, box, by);
  const here = F.decks.filter((d) => on(d, LEVEL) && flatTo(d.P.plane.o, cross(d.P.plane.u, d.P.plane.s), LEVEL)), S = F.slabs.filter((e) => here.some((d) => d.slab.id === e.id) || (on(e, LEVEL) && flatTo([0, 0, e.z0], [0, 0, 1], LEVEL))).map((e) => { const ring = e.ring.map(to); return { ...e, ring, holes: e.holes.map((h) => h.map(to)), spans: side.map((c) => spansOf(ring, c)) }; }).filter((e) => e.spans.some((l) => long(both(l, steel)) > 0));
  const D = here.filter((d) => S.some((e) => e.id === d.slab.id)).map((d) => {
    const ring = d.ring.map(to), slab = S.find((e) => e.id === d.slab.id), plain = side.map((c, k) => { const l = both(spansOf(ring, c), slab.spans[k]); return long(both(l, steel)) > LONG ? l : []; }), holes = d.holes.map((h) => h.map(to));
    return { ...d, holes, plain, spans: plain.map((l, k) => holes.reduce((q, h) => lessSpans(q, spansOf(h, side[k])), l)), cu: dot(X, d.P.plane.u), cU: dot(U, d.P.plane.u), askew: Math.asin(Math.min(1, Math.abs(dot(X, d.P.plane.s)))) * 180 / Math.PI, k: dot(X, d.P.plane.s) / (dot(U, d.P.plane.s) || E), A: flat(d.P.plane, O)[0] };
  }).filter((d) => d.plain.some((l) => l.length));
  if (!S.length) return null; const cover = joinSpans(S.flatMap((e) => e.spans.flat()), DECK.level), slabs = S.flatMap((e) => both(joinSpans(e.spans.flat()), steel).map(([x0, x1]) => ({ id: e.id, t: e.t, x0: r3(x0), x1: r3(x1) })));
  const perp = D.filter((d) => d.askew <= ASKEW), par = D.filter((d) => d.askew > ASKEW), held = heldOf(state, F).get(m.id), free = ['start', 'end'].map((e) => !held?.has(e)), least = (l) => (l.some((v) => v === null) ? null : Math.min(...l));
  const block = joinSpans(D.flatMap((d) => d.holes).concat(S.flatMap((e) => e.holes)).flatMap((h) => [-NEAR, 0, NEAR].flatMap((c) => spansOf(h, c)))), main = perp.length ? perp : par, G = { S, D, perp, par, cover, block };
  const ctx = { way: perp.length ? 'perp' : par.length ? 'parallel' : 'solid', askew: r3(main[0]?.askew ?? 0), L, from, w, slabs, t: main.length ? Math.min(...main.map((d) => d.slab.t)) : S.length ? Math.min(...S.map((e) => e.t)) : null, ribs: [], along: [], split: [], lost: { n: 0, d: 0 }, line: null, joints: [], ends: ends.map((x, i) => ({ x: r3(x), free: free[i] })), cantilever: free[0] !== free[1], low: main.length ? least(main.map((d) => d.low)) : null, depth: main.length ? Math.max(...main.map((d) => d.depth)) : null, pitch: main[0]?.pitch ?? null, loose: main.some((d) => d.loose), bare: 0, holes: block, over: (x, u, r, of = G.D) => standsOn(of, x, u, r), geo: G };
  if (!D.length) return ctx;
  ctx.bare = r3(long(lessSpans(both(cover, steel), joinSpans(D.flatMap((d) => d.plain.flat())))));
  for (const d of par) { const c = d.A + d.cu * (from + L / 2) - d.P.start, at = nearest(d, c); ctx.along.push({ deck: d.id, off: r3(c - at), low: d.low, pitch: d.pitch }); }
  crossings(ctx, perp, steel[0], block);
  for (const d of perp) for (const p of d.pieces) for (const s of [p.s0, p.s1]) { const [a, b] = [[p.u0, s], [p.u1, s]].map((q) => to(at3(d.P.plane, q))).sort((q, v) => q[0] - v[0]); if (Math.min(Math.abs(a[1]), Math.abs(b[1])) <= w / 2 && b[0] > from && a[0] < from + L) ctx.joints.push({ u: r3((a[1] + b[1]) / 2), x0: r3(a[0]), x1: r3(b[0]), a, b }); }
  return ctx;
}
/** The middle of a low rib that is nearest to c, both from the start line. */
function nearest(d, c) { const k = Math.floor(c / d.cover) * d.cover; let best = null; for (const j of [-d.cover, 0, d.cover]) for (const q of d.mid) { const v = k + j + q; if (best === null || Math.abs(v - c) < Math.abs(best - c)) best = v; } return best; }
/** Is a stud at (x, u) with its side on a high rib of any deck under it? Of a deck whose low rib nobody gave the width of, nothing is known. */
function standsOn(D, x, u, r) {
  for (const d of D) { if (d.low === null || !d.spans.some((l, k) => (k ? u > -r : u < r) && has(l, x))) continue; const c = d.A + d.cu * x + d.cU * u - d.P.start; if (Math.abs(c - nearest(d, c)) + r > d.low / 2 + 0.05) return 'high'; }
  return null;
}
function crossings(ctx, perp, [x0, x1], block) {
  const all = new Map(perp.map((d) => { const c = [x0, x1].map((x) => d.A + d.cu * x - d.P.start).sort((a, b) => a - b), xs = []; for (let k = Math.floor(c[0] / d.cover) - 1; k * d.cover <= c[1] + d.cover; k++) for (const q of d.mid) { const x = (k * d.cover + q - (d.A - d.P.start)) / d.cu; if (x >= x0 - d.pitch / Math.abs(d.cu) && x <= x1 + d.pitch / Math.abs(d.cu)) xs.push(x); } return [d, xs.sort((a, b) => a - b)]; })), seen = new Set(), decks = new Set(); let worst = null;
  const put = (x, rib) => { if (x < x0 - E || x > x1 + E || has(block, x, -NEAR)) return; ctx.ribs.push({ x: r3(x), ...rib }); };
  for (const [A, xs] of all) for (const k of [0, 1]) for (const x of xs) {
    if (!has(A.spans[k], x, NEAR) || seen.has(A.id + x)) continue; const c = Math.abs(A.cu), rib = (d, w, ids) => ({ w: w === null ? null : r3(w), k: Math.round(A.k * 1e4) / 1e4 + 0, c, decks: ids, d: r3(d) }), B = has(A.spans[1 - k], x, NEAR) ? A : perp.find((d) => has(d.spans[1 - k], x, NEAR));
    if (!B || B === A) { seen.add(A.id + x); put(x, rib(0, A.low, [A.id])); continue; }
    if (B.pitch > A.pitch + E || (Math.abs(B.pitch - A.pitch) <= E && k)) continue;   // the two sides together once: from the one with the wider ribs, else from the left
    const near = all.get(B).reduce((b, v) => (b === null || Math.abs(v - x) < Math.abs(b - x) ? v : b), null), [la, lb] = [A.low ?? A.pitch / 3, B.low ?? B.pitch / 3], d = near === null ? Infinity : (near - x) * c, lo = Math.max(-la / 2, d - lb / 2), hi = Math.min(la / 2, d + lb / 2), off = Math.abs(d);
    seen.add(A.id + x); if (off > DECK.line && Number.isFinite(off)) { decks.add(A.id).add(B.id); if (!worst || off > worst.d) worst = { d: off, A, B }; }
    if (!(hi - lo >= PART - E)) { ctx.lost.n++; ctx.lost.d = Math.max(ctx.lost.d, r3(Number.isFinite(off) ? off : 0)); continue; }
    const mid = x + (lo + hi) / 2 / c; if (off > DECK.line) ctx.split.push({ x: r3(mid), d: r3(off), w: r3(hi - lo) }); put(mid, rib(off, A.low === null || B.low === null ? null : hi - lo, [A.id, B.id]));
  }
  ctx.ribs.sort((a, b) => a.x - b.x); ctx.ribs = ctx.ribs.filter((q, i, l) => !i || q.x - l[i - 1].x > NEAR); if (worst) ctx.line = { d: r3(worst.d), decks: [...decks], alike: alikeDecks(worst.A.P, worst.B.P) };
}

// ---- setting out ----

/** What nobody gave is proposed: 19 mm, the least height that is 38.1 over the deck and four diameters, one in every rib, welded through the deck on site. */
export function ribChoices(ctx, { ftin = false } = {}) {
  const d = 19, step = ftin ? 12.7 : 5, length = r3(Math.ceil((Math.max(ctx.depth + 38.1, 4 * d) - 0.05) / step) * step), two = ctx.joints.some((j, i) => Math.abs(j.u) < 1.5 * (d + 3.2) && ctx.joints.some((q, n) => n > i && Math.abs(q.u - j.u) < 20 && q.x1 > j.x0 && q.x0 < j.x1));
  const wide = ctx.depth >= 50 && ctx.low !== null && ctx.low >= WIDE && !ctx.cantilever, aside = two && ctx.w / 2 - ASIDE - d / 2 >= d + 3 ? ASIDE : 0;
  return { d, length, rows: 1, gage: 0, mode: STUD_RIBS, every: 1, off: wide ? BESIDE : 0, toward: 'ends', aside, e1: 75, e2: 75, where: 'field', slab: 'perp' };
}
/** How many in each of R ribs for a wanted number: first one in each, then the second from both ends toward the middle in turn, and the third. This is a custom and no rule. */
function shareOf(R, want, rows) {
  const n = Array(R).fill(0); if (want < R) { for (let i = 0; i < want; i++) n[want === 1 ? (R - 1) >> 1 : Math.round(i * (R - 1) / (want - 1))] = 1; return n; }
  let left = Math.min(want, R * rows); for (let lap = 1; lap <= rows; lap++) for (let i = 0; i < Math.ceil(R / 2) && left; i++) for (const j of new Set([i, R - 1 - i])) if (left) { n[j]++; left--; } return n;
}
export function ribStuds(ctx, spec) {
  const s = { ...ribChoices(ctx), ...spec, mode: STUD_RIBS }, rows = Number(s.rows) || 1, d = Number(s.d), gage = rows > 1 ? Number(s.gage) || Math.max(76, 4 * d) : 0, off = Number(s.off) || 0, aside = Number(s.aside) || 0, want = Number(s.want) || 0, mid = ctx.from + ctx.L / 2;
  const good = (q, n, u) => studGroup({ gage }, { n, k: q.k, u }).every((g) => { const p = { x: q.x + q.k * u + g.dx, u: g.u }; return inConcrete(ctx.geo, p, d / 2) && ctx.over(p.x, p.u, d / 2) === null; }), sides = aside ? [aside, -aside, 0] : [0];
  const lo = ctx.from + Number(s.e1) - E, hi = ctx.from + ctx.L - Number(s.e2) + E, all = ctx.ribs.map((q) => {
    const way = s.toward === 'start' ? -1 : s.toward === 'end' ? 1 : q.x > mid + 0.01 ? 1 : -1, by = q.w === null ? off : Math.min(off, Math.max(0, (q.w / 2 - d / 2) / q.c));   // beside the middle, and never out of the low rib
    return { x: q.x + way * by, k: q.k, half: (rows - 1) / 2 * gage * Math.abs(q.k) };
  }).filter((q) => q.x - q.half >= lo && q.x + q.half <= hi), safe = all.filter((q) => (rows > 1 ? good(q, rows, 0) : sides.some((u) => good(q, 1, u)))), left = all.length - safe.length, P = safe.filter((_, i) => i % (Number(s.every) || 1) === 0); if (!P.length) return { studs: null, made: 0, ribs: 0, left, want, fit: !want };
  const n = want ? shareOf(P.length, want, rows) : P.map(() => rows); let turn = 0;
  const at = P.flatMap((q, i) => { if (!n[i]) return []; const by = turn % 2 ? -aside : aside, u = n[i] === 1 && aside ? (turn++, [by, -by, 0].find((v) => good(q, 1, v)) ?? 0) : 0; return [{ x: q.x + q.k * u, n: n[i], k: q.k, u }]; }), studs = cleanStuds({ ...s, rows, gage, want: want || undefined, at }), made = studs ? n.reduce((a, b) => a + b, 0) : 0;
  return { studs, made, ribs: P.length, left, want, fit: !want || made === want };
}

// ---- comparing ----

export function placesOf(s, L, from = 0) { const { xs, more } = studPlaces(s, L, from); return xs.map((x, i) => ({ n: s.rows, k: 0, u: 0, ...more?.[i], x: r3(x + from) })); }
export function diffOf(now, next, rows, pitch, gage = 0) {
  const out = { same: 0, moved: 0, gone: 0, more: 0 }, N = (q) => q.n || rows, tip = (q) => (N(q) - 1) / 2 * gage + Math.abs(q.u || 0), stays = (a, b) => Math.abs(b.x - a.x) <= NEAR && Math.abs((b.u || 0) - (a.u || 0)) <= NEAR && Math.abs((b.k || 0) - (a.k || 0)) * Math.max(tip(a), tip(b)) <= NEAR, used = new Set(), left = [], pair = (a, b, as) => { const n = Math.min(N(a), N(b)); out[as] += n; out.gone += N(a) - n; out.more += N(b) - n; used.add(b); };
  let j = 0; for (const a of now) { while (j < next.length && next[j].x < a.x - NEAR) j++; const b = next[j]; if (b && stays(a, b) && !used.has(b)) pair(a, b, 'same'); else left.push(a); }
  const pairs = []; let k = 0; for (const a of left) { while (k < next.length && next[k].x < a.x - pitch / 2 - 1) k++; for (let i = k; i < next.length && next[i].x <= a.x + pitch / 2 + 1; i++) if (!used.has(next[i])) pairs.push({ a, b: next[i], d: Math.abs(next[i].x - a.x) }); }
  const done = new Set(); for (const q of pairs.sort((p, v) => p.d - v.d)) if (!done.has(q.a) && !used.has(q.b)) { done.add(q.a); pair(q.a, q.b, 'moved'); }
  for (const a of left) if (!done.has(a)) out.gone += N(a); for (const b of next) if (!used.has(b)) out.more += N(b); return out;
}
export const differs = (d) => !!d && d.moved + d.gone + d.more > 0;

const kept = new WeakMap();
/** What belongs to a built model is asked by the panel, the list of problems and the plan. */
function notesOf(state, built) { const key = built.covers || built; let q = kept.get(key); if (!q || q.covers !== state.covers || q.parts !== built.parts) kept.set(key, q = { covers: state.covers, parts: built.parts, floor: floorOf(state, built.covers), by: new Map() }); return q; }
export function studState(state, built, id, ctx = undefined) {
  const part = built.byId.get(id), m = state.members.find((q) => q.id === id), s = m?.studs || null, K = ctx === undefined && notesOf(state, built), had = K && K.by.get(id); if (had && had.s === s) return had.q;
  const C = ctx === undefined ? (part ? deckOver(state, part, { floor: K.floor }) : null) : ctx, now = s && part ? placesOf(s, part.length, C?.from ?? r3(dot(sub(part.frame.o, m.start), part.frame.x))) : [], ribs = s?.mode === STUD_RIBS && C?.way === 'perp', set = ribs ? ribStuds(C, s) : null, next = set && set.studs;
  const diff = ribs ? diffOf(now, next?.at || [], s.rows, C.pitch / Math.max(0.17, ...C.ribs.slice(0, 1).map((r) => r.c)), s.gage) : null, q = { ctx: C, now, next, diff, left: set ? set.left : 0, problems: s && part ? studRules(C, part, s, now, state, diff) : [] }; K?.by.set(id, { s, q }); return q;
}
export const misfits = (state, built) => state.members.filter((m) => { if (m.studs?.mode !== STUD_RIBS || !built.byId.has(m.id)) return false; const { diff } = studState(state, built, m.id); return !diff || differs(diff); }).map((m) => m.id);

const beamsOf = (tx, ids, out) => { const locked = lockedIds(tx.s); return [...new Set(ids)].map((id) => tx.s.members.find((m) => m.id === id)).filter((m) => { if (m && locked.has(m.id)) { out.locked.push(m.id); return false; } return !!m; }); };
/** Where no rib is left for them the studs stay: nothing is taken off without somebody asking for that. */
export function adjustStuds(tx, ids, built) {
  const out = { done: [], same: [], none: [], locked: [] };
  for (const m of beamsOf(tx, ids, out)) { const q = m.studs?.mode === STUD_RIBS ? studState(tx.s, built, m.id) : null; if (!q?.next) out.none.push(m.id); else if (!differs(q.diff)) out.same.push(m.id); else { tx.updateMember(m.id, { studs: q.next }); out.done.push(m.id); } }
  return out;
}
/** choices: of the record of another beam, or a part of it; what it does not say is proposed. Of a beam with studs of another mode the diameter, height and where are kept. */
export function putStuds(tx, ids, built, { choices = null, ftin = false } = {}) {
  const out = { done: [], none: [], room: [], locked: [], ctx: new Map() }, { at: _, ...rest } = choices || {}, floor = notesOf(tx.s, built).floor;
  for (const m of beamsOf(tx, ids, out)) {
    const part = built.byId.get(m.id), C = m.type === 'beam' && !m.curve && part ? deckOver(tx.s, part, { floor }) : null; out.ctx.set(m.id, C); if (C?.way !== 'perp') { out.none.push(m.id); continue; }
    const { d, length, where, clear } = m.studs || {}, was = m.studs ? { d, length, where, ...(clear ? { clear } : {}) } : {}, r = ribStuds(C, { ...ribChoices(C, { ftin }), ...was, ...rest }); if (!r.studs) { out.room.push(m.id); continue; } tx.updateMember(m.id, { studs: r.studs }); out.done.push(m.id);
  }
  return out;
}

// ---- a beam along the ribs ----

/** Are their ribs in line? The sheets may begin some ribs on: those of one cover are all alike. */
function inLine(a, b) { const n = Math.round(a.cover / a.pitch); if (!(n >= 1) || Math.abs(n * a.pitch - a.cover) > 1) return offLine(a, b) <= DECK.line; const P = a.cover / n, d = (((lineIn(a, b) - a.start) % P) + P) % P; return Math.min(d, P - d) <= DECK.line; }
export function shiftFor(state, built, id) {
  const part = built.byId.get(id), floor = floorOf(state, built.covers), C = part ? deckOver(state, part, { floor }) : null, A = C?.along.filter((q) => Math.abs(q.off) > DECK.line) || []; if (!A.length) return null;
  const all = floor.decks, start = {}, go = new Map(A.map((q) => [all.find((d) => d.id === q.deck), q.off])), todo = [...go.keys()];
  while (todo.length) { const a = todo.pop(), by = go.get(a); for (const b of all) if (!go.has(b) && alikeDecks(a.P, b.P) && gapOf(a.P, b.P) <= DECK.near && inLine(a.P, b.P)) { go.set(b, by * Math.sign(dot(a.P.plane.u, b.P.plane.u))); todo.push(b); } }   // what is on one line with it stays on one line
  for (const [d, by] of go) start[d.id] = r3(d.P.start + by); const then = floorOf({ ...state, covers: state.covers.map((w) => (w.id in start ? { ...w, start: start[w.id] } : w)) }, built.covers); let others = 0;
  for (const p of built.parts) { if (!p.member || p.member === id || p.type !== 'beam' || !STUD_KINDS.includes(p.profile?.kind)) continue; const q = deckOver(state, p, { floor: then }); if (!q?.along.some((a) => a.deck in start)) continue; const m = state.members.find((x) => x.id === p.member), s = m.studs || { d: 19, rows: 1, gage: 0 }, r = s.d / 2, us = s.mode ? studGroup(s, { n: s.rows }).map((g) => g.u) : [0]; if (q.along.some((a) => a.deck in start && a.low !== null && us.some((u) => Math.abs(a.off) + Math.abs(u) + r > a.low / 2 + 0.05))) others++; }
  return { ids: Object.keys(start), by: A[0].off, start, others };
}
