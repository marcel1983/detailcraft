/* SPDX-License-Identifier: Apache-2.0 */
/**
 * clash-fix.js — what a clash check found, read as a person settles it: assembly against assembly, why, and what would clear it.
 * No DOM. Millimeters.
 *
 *   boltClashes(state, built, { tol, phases, whole }) → [clash]   bolts in steel they have no hole in, and heads or nuts in the steel beside their hole.
 *     `whole` = { index, byId, lines }: the model the bolts are in, when `built` is only a part of it.
 *     The clashes of clash.js with kind 'bolt', `bolt` (its index) and `how`: 'hole' | 'small' | 'head'; 'small': its hole is
 *     narrower than the bolt, `depth` the steel in its way on each side, told whatever the tolerance
 *   reviewClashes(state, built, marks, clashes, { tol, gap }) → [group], the gravest first
 *     group = { marks: [a, b], cause, places: [place], count, depth, parts: [[mark, mark]], at, advice }
 *       a group is one kind of meeting: the same two assembly marks, the same part marks, the same cause, at one or more places
 *     place = { asm: [a, b] (main part ids or 'footing:<id>'), clashes, cause, hit }
 *     cause  'end'      a member runs on into another and has no connection at that end
 *            'square'   a sloped member's square end with a plate on it: its corner goes past the plate
 *            'cross'    two braces that cross away from their ends
 *            'joint'    parts of one connection, with each other or with a member it joins: its sizes do not fit there
 *            'member'   two members, 'plate' a plate is in it, 'concrete' a footing, 'bolt' a bolt
 *     fix    null, or what clears it: { kind: 'connect', conn } · { kind: 'shorten', member, end, by } · { kind: 'shift', member, by, vec } · { kind: 'plumb', member, end }
 *     advice the key of what to do by hand when there is no fix
 *   fixOf(review, place) → fix or null      tried when it is asked for, and kept with the place
 *   applyFixes(tx, fixes)                   in one edit
 *
 * A fix is only offered after it was tried on a copy: the two assemblies are clear of each other there, and what was moved meets nothing it did
 * not meet before. A rolled member is not moved or cut back: its curve would be another one. Members with a connection, a plate or a hole at the end in question, or welded to another, are left alone (a square end's plumb cut aside): moving those is a design choice.
 * Strength is not looked at.
 */
import { solids, solidsHeld, seesOf, solidIndex, obbOverlap, overlapOf, intended, depthIn, clashCheck } from './clash.js';
import { findJoints, findBeamEnds, freeBraceEnds } from './connections.js';
import { DEFAULTS_OF, membersOf, kindAsk, newOne } from './conn-kinds.js';
import { build } from './build.js';
import { add, sub, mul, dot, cross, norm, len, dist, toLocal, toWorld, cutFace } from './geom.js';
import { pointInRing } from './geom2d.js';
import { hardware } from './bolt-size.js';
import { slotDir } from './slot.js';
import { formed, turnAt } from './bend.js';
import { dirAt, rolledPoint } from './curve.js';

const END = 600;   // mm: what happens this near a member's end is about its end (at most a quarter of its length)
const MOST = 300;  // mm: an end cut back by more than this is another design, not a clash settled
const up = (v, s) => Math.ceil(v / s - 1e-9) * s;
const endZone = (p) => Math.min(END, p.length / 4);

// ---- bolts ----
/** The line of every hole of a part, in the world. chord: a member rolled to one arc as its own connections take it, straight between its ends. */
function holeLines(p, chord = false) {
  const d = p.profile.depth;
  if (p.curve?.kind) return p.holes.map((h) => { const D = dirAt(p, h.x), web = h.face === 'web', v = web || h.face === 'plate' ? 0 : (h.face === 'top' ? 1 : -1) * d / 2, [c, s] = h.slot ? slotDir(h) : [0, 0]; return { d: h.d, side: Math.sign(v), ...(h.slot ? { half: h.slot.run / 2, along: add(mul(D.x, c), mul(web ? D.v : D.u, s)) } : {}), c: toWorld(p.frame, h.x, web ? 0 : h.y, web ? h.y : v, p.voff), n: web ? D.u : D.v }; });
  if (p.curve && !chord) return p.holes.map((h) => { const D = dirAt(p, h.x), web = h.face === 'web', v = web || h.face === 'plate' ? 0 : (h.face === 'top' ? 1 : -1) * d / 2, o = rolledPoint(p, h.x, 0, 0), [c, s] = h.slot ? slotDir(h) : [0, 0]; return { d: h.d, side: Math.sign(v), o, up: D.v, ...(h.slot ? { half: h.slot.run / 2, along: add(mul(D.x, c), mul(web ? D.v : D.u, s)) } : {}), c: add(o, add(mul(D.u, web ? 0 : h.y), mul(D.v, web ? h.y : v))), n: web ? D.u : D.v }; });
  const f = p.frame;
  if (p.bends) return p.holes.map((h) => {   // a bent plate: where the bends put the hole, square to the plate there
    const [v, x] = formed(p.bends, 0, h.x), a = turnAt(p.bends, h.x), ex = add(mul(f.x, Math.cos(a)), mul(f.v, Math.sin(a))), [c, s] = h.slot ? slotDir(h) : [0, 0];
    return { d: h.d, side: 0, ...(h.slot ? { half: h.slot.run / 2, along: add(mul(ex, c), mul(f.u, s)) } : {}), c: toWorld(f, x, h.y, v, p.voff), n: add(mul(f.v, Math.cos(a)), mul(f.x, -Math.sin(a))) };
  });
  return p.holes.map((h) => ({ d: h.d, side: p.curve ? 0 : h.face === 'top' ? 1 : h.face === 'bottom' ? -1 : 0, ...(h.slot ? (([c, s]) => ({ half: h.slot.run / 2, along: add(mul(f.x, c), mul(h.face === 'web' ? f.v : f.u, s)) }))(slotDir(h)) : {}), ...(h.face === 'plate' ? { c: toWorld(p.frame, h.x, h.y, 0, p.voff), n: p.frame.v } : h.face === 'web' ? { c: toWorld(p.frame, h.x, 0, h.y, p.voff), n: p.frame.u } : { c: toWorld(p.frame, h.x, h.y, (h.face === 'top' ? 1 : -1) * d / 2, p.voff), n: p.frame.v }) }));
}
/** The diameter of the hole of the part p that the bolt b is in (the largest there), or 0. In a slot it may stand anywhere along the slot's middle line.
 * w: the point asked about, so that the hole of one flange is not taken for the other's. `lines` keeps the hole lines of the parts asked for. */
function inHole(lines, p, b, w = null, chord = false) {
  const key = chord ? p.id + '|chord' : p.id; if (!lines.has(key)) lines.set(key, holeLines(p, chord));
  const v0 = w ? toLocal(p.frame, w, p.voff).v : 0;
  return lines.get(key).reduce((most, h) => {
    const v = w && h.up ? dot(sub(w, h.o), h.up) : v0;
    if (h.d <= most || h.side * v < 0 || Math.abs(dot(h.n, b.axis)) < 0.99) return most;
    const q = sub(b.head, h.c), along = h.along ? Math.max(-h.half, Math.min(h.half, dot(q, h.along))) : 0, r = h.along ? sub(q, mul(h.along, along)) : q;
    return len(sub(r, mul(b.axis, dot(r, b.axis)))) < 3 ? h.d : most;
  }, 0);
}
/** Is it in an opening of a shaped plate's outline (a slot, or a hole a file gives as part of the shape)? q: the plate's solid. */
function inOpening(q, b, z) {
  if (q.loops.length < 2 || Math.abs(dot(q.frame.x, z)) < 0.99) return false;
  const d = sub(b.head, q.frame.o), t = dot(d, q.frame.x) / dot(z, q.frame.x), at = sub(d, mul(z, t));   // where its line meets the face of the plate
  return q.loops.slice(1).some((l) => pointInRing(dot(at, q.frame.u), dot(at, q.frame.v), l));
}
/**
 * Where the steel a loose bolt holds begins and ends along it: { from, to }, from its head; null when it is in no hole. A bolt put in by itself,
 * or read from an IFC file, does not carry its grip, so it is measured in the parts it goes through a hole of: on its line, or round the hole where
 * the line itself is clear of the part (an opening of the outline, a hole at the part's edge). `whole` is the model with every part in it
 * ({ index, byId, lines }): a part that is not shown is still held. `to` is 0 when less than half a diameter of the bolt stands out past the
 * steel: it is threaded into the last part and has no nut.
 */
function steelOn(whole, b, z, ring) {
  const tip = add(b.head, mul(z, b.length)), lo = [0, 1, 2].map((k) => Math.min(b.head[k], tip[k])), hi = [0, 1, 2].map((k) => Math.max(b.head[k], tip[k]));
  let from = Infinity, to = 0;
  for (const q of whole.index.within(lo, hi, b.d)) {
    const p = whole.byId.get(q.id); if (!p || q.only || !(inHole(whole.lines, p, b) || (p.outline && inOpening(q, b, z)))) continue;
    for (const points of [(x) => [add(b.head, mul(z, x))], (x) => ring(x, 0.8 * b.d)]) {
      let first = null, last = 0;
      for (let x = 0.5; x < b.length; x++) if (points(x).some((w) => depthIn(q, w) > 0)) { first ??= x - 0.5; last = x + 0.5; }
      if (first !== null) { from = Math.min(from, first); to = Math.max(to, last); break; }
    }
  }
  return from === Infinity ? null : { from, to: b.length - to < b.d / 2 ? 0 : to };
}
export function boltClashes(state, built, { tol = 1, phases = null, whole = null } = {}) {
  const S = solidsHeld({ ...state, footings: [] }, built, phases), index = solidIndex(S), lines = new Map(), out = [];
  const fits = (q, b, w) => inHole(lines, built.byId.get(q.id), b, w, !!q.only);
  const all = whole || (phases && built.bolts.some((b) => b.loose) ? { index: solidIndex(solids({ ...state, footings: [] }, built, null)), byId: built.byId, lines } : { index, byId: built.byId, lines });
  built.bolts.forEach((b, i) => {
    if (b.kind === 'ANCHORBOLT' || (phases && !phases.has(b.phase || 1))) return;
    const z = norm(b.axis), e1 = norm(cross(z, Math.abs(z[2]) > 0.9 ? [0, 1, 0] : [0, 0, 1])), e2 = cross(z, e1), ring = (x, r) => [0, 1, 2, 3, 4, 5, 6, 7].map((k) => add(add(b.head, mul(z, x)), add(mul(e1, r * Math.cos(k * Math.PI / 4)), mul(e2, r * Math.sin(k * Math.PI / 4)))));
    const under = b.pack?.head || 0, past = b.pack?.nut || 0;   // washers over slots (conn-slots.js) lift the head and the nut off the steel
    const shank = []; for (let x = 1 - under; x < b.length - under; x += 4) shank.push(...ring(x, b.d / 2), add(b.head, mul(z, x)));
    const hold = b.loose ? steelOn(all, b, z, ring) : { from: -under, to: b.grip + past };
    const H = hardware(b), caps = hold ? [...ring(hold.from - (H ? H.head / 2 : 0.31 * b.d), H ? H.across / 2 : 0.8 * b.d), ...(hold.to > 0 ? ring(hold.to + (H ? H.washer + H.nut / 2 : 0.45 * b.d), H ? H.across / 2 : 0.8 * b.d) : [])] : [];
    const worst = new Map(), own = new Set();
    const see = (pts, how) => { for (const w of pts) for (const q of index.near(w)) { if ((q.only || q.but) && !seesOf(q, b.conn)) continue; const hole = fits(q, b, how === 'hole' ? w : null); if (how === 'hole' ? hole : !hole) { if (how === 'hole') { own.add(q.id); const over = (b.d - hole) / 2; if (over > 0.05 && !worst.has(q.id) && depthIn(q, w) > 0) worst.set(q.id, { depth: over, at: w, how: 'small' }); } if (how === 'hole') continue; } const d = depthIn(q, w); if (d > tol && d > (worst.get(q.id)?.depth || 0)) worst.set(q.id, { depth: d, at: w, how }); } };
    see(shank, 'hole'); see(caps, 'head');
    const ref = b.conn ? { kind: 'conn', id: b.conn } : b.stair ? { kind: 'stair', id: b.stair } : { kind: 'bolt', id: b.loose }, root = (x) => { let p = built.byId.get(x); while (p?.attachTo && built.byId.has(p.attachTo)) p = built.byId.get(p.attachTo); return p?.id; };
    for (const [id, w] of worst) { const q = built.byId.get(id), held = [...own].filter((x) => x !== id), mate = held.find((x) => root(x) !== root(id)) || held[0] || null;   // what it bolts, of another assembly where there is one
      out.push({ a: ref, b: q.member ? { kind: 'member', id: q.member } : q.conn ? { kind: 'conn', id: q.conn } : { kind: 'stair', id: q.stair }, aPart: mate, bPart: id, bolt: i, how: w.how, depth: Math.round(w.depth * 10) / 10, at: w.at.map((v) => Math.round(v * 10) / 10), kind: 'bolt' }); }
  });
  return out.sort((p, q) => q.depth - p.depth);
}

// ---- review ----
const GRAVE = ['concrete', 'member', 'square', 'end', 'joint', 'bolt', 'plate', 'cross'];
const ADVICE = { end: 'clash.do.end', square: 'clash.do.square', cross: 'clash.do.cross', member: 'clash.do.member', plate: 'clash.do.plate', concrete: 'clash.do.concrete', bolt: 'clash.do.bolt', joint: 'clash.do.joint' };

export function reviewClashes(state, built, marks, clashes, { tol = 1, gap = 5 } = {}) {
  const ctx = context(state, built, marks, tol, gap), places = new Map();
  const asmOf = (id) => (id && id.startsWith('footing:') ? id : marks.asmOf.get(id) || id);
  for (const c of clashes) {
    const a = asmOf(c.aPart || c.bPart), b = asmOf(c.bPart), key = [a, b].sort().join('|') + (c.kind === 'bolt' ? '|bolt' : '');
    if (!places.has(key)) places.set(key, { asm: [a, b].sort(), clashes: [] });
    places.get(key).clashes.push(c);
  }
  const groups = new Map(), nameOf = (id) => (id.startsWith('footing:') ? marks.footingMark?.get(id.slice(8)) || '' : marks.asmMark.get(id) || marks.partMark.get(id) || ''), partName = (id) => (id ? (id.startsWith('footing:') ? nameOf(id) : marks.partMark.get(id) || '') : '');
  for (const p of places.values()) {
    const seen = p.clashes.map((c) => ({ c, ...causeOf(ctx, c) })).sort((x, y) => GRAVE.indexOf(x.cause) - GRAVE.indexOf(y.cause) || y.c.depth - x.c.depth);
    p.cause = seen[0].cause; p.hit = seen[0]; p.all = seen;
    const names = p.asm.map(nameOf), flip = names[0].localeCompare(names[1], 'en', { numeric: true }) > 0, pairs = [...new Set(p.clashes.map((c) => JSON.stringify([c.kind === 'bolt' ? '*' : partName(c.aPart), partName(c.bPart)].sort())))].sort();
    const key = JSON.stringify([flip ? names.reverse() : names, p.cause, pairs]);
    if (!groups.has(key)) groups.set(key, { marks: names, cause: p.cause, places: [], count: 0, depth: 0, parts: pairs.map((x) => JSON.parse(x)), at: p.hit.c.at });
    const g = groups.get(key); g.places.push(p); g.count += p.clashes.length; g.depth = Math.max(g.depth, ...p.clashes.map((c) => c.depth));
  }
  const out = [...groups.values()];
  for (const g of out) g.advice = ADVICE[g.cause];
  out.sort((x, y) => GRAVE.indexOf(x.cause) - GRAVE.indexOf(y.cause) || y.depth - x.depth || y.count - x.count);
  out.ctx = ctx;
  return out;
}
export const fixOf = (review, place) => (place.fix !== undefined ? place.fix : (place.fix = fixFor(review.ctx, place)));
/** The fixes of many places, one for each member's end and one for each crossing. */
export function fixesOf(review, places) {
  const out = new Map();
  for (const p of places) { const f = fixOf(review, p); if (f) { const k = f.conn ? JSON.stringify(f.conn) : f.kind === 'shift' ? 'shift:' + f.member : f.member + ':' + f.end; const had = out.get(k); if (!had || (f.by || 0) > (had.by || 0)) out.set(k, f); } }
  return [...out.values()];
}

function context(state, built, marks, tol, gap) {
  const S = solids(state, built, null), skip = intended(state, built), subs = new Map(), ends = new Set();
  for (const p of built.parts) if (p.attachTo) { if (!subs.has(p.attachTo)) subs.set(p.attachTo, []); subs.get(p.attachTo).push(p); }
  for (const c of state.connections) for (const [id, end] of kindAsk(c, 'holds', state, c) || []) ends.add(id + ':' + end);
  const index = solidIndex(S, { margin: tol + 1 });
  return { state, built, marks, tol, gap, S, index, whole: { index, byId: built.byId, lines: new Map() }, skip, subs, ends, joints: null };
}

/** The end of a member a point is at, when the member runs into something there: 'start', 'end' or null. */
function endAt(p, at) { const x = toLocal(p.frame, at, p.voff).x, z = endZone(p); return x < z ? 'start' : x > p.length - z ? 'end' : null; }
/** Is something made at that end: a connection, a hole, a plate on it (also one that runs along the member as far as there)? A member welded to another is held by it. */
function made(ctx, p, end) {
  if (p.attachTo || ctx.ends.has(p.id + ':' + end)) return true;
  const z = endZone(p), near = (x) => (end === 'start' ? x < z : x > p.length - z);
  return p.holes.some((h) => near(h.x)) || (ctx.subs.get(p.id) || []).some((q) => [q.start, q.end].some((w) => near(toLocal(p.frame, w, p.voff).x)));
}
const loose = (p) => p && p.member && (p.type === 'beam' || p.type === 'brace');

function causeOf(ctx, c) {
  if (c.kind === 'bolt') return { cause: 'bolt' };
  if (c.own) return { cause: 'joint' };
  const A = ctx.built.byId.get(c.aPart), B = ctx.built.byId.get(c.bPart);
  if (!A || !B) return { cause: 'concrete' };
  const at = [A, B].map((p) => (loose(p) ? endAt(p, c.at) : null));
  if (A.type === 'brace' && B.type === 'brace' && !at[0] && !at[1]) return { cause: 'cross', pair: [A, B] };
  const order = [[A, at[0], B], [B, at[1], A]].filter((x) => x[1]).sort((x, y) => (x[0].type === 'brace' ? 0 : 1) - (y[0].type === 'brace' ? 0 : 1));
  const free = order.filter((x) => !made(ctx, x[0], x[1]));
  if (free.length) return { cause: 'end', ends: free.map(([p, end]) => ({ p, end })) };
  for (const [p, end, other] of order) if (!p.curve && Math.abs(p.frame.x[2]) > 0.02 && Math.abs(p.frame.x[2]) < 0.9 && other.type === 'column' && (ctx.subs.get(p.id) || []).some((q) => q.profile.kind === 'PL' && Math.abs(dot(q.frame.v, p.frame.x)) < 0.9999 && Math.abs(dot(q.frame.v, p.frame.x)) > 0.7 && Math.abs(toLocal(p.frame, mul(add(q.start, q.end), 0.5), p.voff).x - (end === 'start' ? 0 : p.length)) < 100)) return { cause: 'square', ends: [{ p, end }] };
  return { cause: A.profile.kind === 'PL' || B.profile.kind === 'PL' ? 'plate' : 'member' };
}

// ---- fixes ----
/** What a solid that takes the place of part `id` meets: Map(part id → depth), what is meant to meet it left out. */
function meets(ctx, q, id) {
  const out = new Map();
  for (const o of around(ctx, q, id)) { const d = overlapOf(q, o, ctx.tol); if (d) out.set(o.id, d); }
  return out;
}
/** The solids whose box it is in. */
function around(ctx, q, id) {
  const r = [0, 1, 2].map((k) => q.box.h.reduce((s, h, i) => s + h * Math.abs(q.box.ax[i][k]), 0));
  return ctx.index.within(q.box.c.map((v, k) => v - r[k]), q.box.c.map((v, k) => v + r[k]), ctx.tol + 1).filter((o) => o.id !== id && !ctx.skip.has(id + '|' + o.id) && obbOverlap(q.box, o.box, ctx.tol));
}
const solidOf = (p) => solids({ footings: [] }, { parts: [p] }, null)[0];
/** The same solid with another stretch or place: its section's test points are worked once. */
function like(q, p) { const n = solidOf(p); if (q._sec) { n._sec = q._sec; n._secTol = q._secTol; } return n; }
/** A part cut back by `by` at one end, or moved by vec. */
const cut = (p, end, by) => ({ ...p, endCuts: null, length: p.length - by, frame: end === 'start' ? { ...p.frame, o: add(p.frame.o, mul(p.frame.x, by)) } : p.frame });
const moved = (p, vec) => ({ ...p, frame: { ...p.frame, o: add(p.frame.o, vec) } });

function fixFor(ctx, place) {
  const { hit } = place;
  return hit.cause === 'square' ? plumb(ctx, place) : hit.cause === 'end' ? connect(ctx, place) || shorten(ctx, place) : hit.cause === 'cross' ? shift(ctx, place) : hit.cause === 'member' ? connect(ctx, place) : null;
}

/** A sloped member's square end cut plumb, if that is all it takes. */
function plumb(ctx, place) {
  const { p, end } = place.hit.ends[0], F = cutFace({ kind: 'plumb', end }, p.frame, p.profile.width, p.profile.depth, end === 'start' ? 0 : p.length);
  if (!F || p.endCuts?.[end] || place.all.some((x) => x.cause !== 'square' || x.ends[0].p !== p || x.ends[0].end !== end)) return null;
  const here = new Set(place.asm.filter((a) => a !== ctx.marks.asmOf.get(p.id))), q = solidOf({ ...p, endCuts: { start: null, end: null, ...p.endCuts, [end]: { x0: F.c, ku: F.ku, kv: F.kv } } });
  return [...meets(ctx, q, p.id)].some(([id, d]) => here.has(ctx.marks.asmOf.get(id)) && endAt(p, d.at) === end) ? null : { kind: 'plumb', member: p.member, end };
}

/** The end cut back until it is clear of everything there, if that settles the place. */
function shorten(ctx, place) {
  for (const { p, end } of place.hit.ends) {
    if (p.curve) continue;
    if (place.all.some((x) => !(x.cause === 'end' && x.ends.some((e) => e.p === p && e.end === end)))) continue;
    // only the end's stretch is looked at: cutting it back cannot bring the rest anywhere new
    const max = endZone(p), first = { q: null }, tail = (by) => like(first.q || {}, { ...cut(p, end, by), ...(end === 'start' ? { length: max + 100 - by } : { length: max + 100 - by, frame: { ...p.frame, o: add(p.frame.o, mul(p.frame.x, p.length - max - 100)) } }) }), near = around(ctx, tail(0), p.id);
    first.q = tail(0); for (const o of near) if (overlapOf(first.q, o, ctx.tol)) break;
    const bad = (by) => { const q = tail(by); return near.some((o) => obbOverlap(q.box, o.box, ctx.tol) && overlapOf(q, o, ctx.tol, (w) => endAt(p, w) === end)); };
    let lo = 0, hi = 5;
    while (hi < max && bad(hi)) { lo = hi; hi *= 2; }
    if (hi >= max) { hi = max; if (bad(hi)) continue; }
    while (hi - lo > 3) { const m = (lo + hi) / 2; if (bad(m)) lo = m; else hi = m; }
    const by = up(hi + ctx.gap, 5);
    if (by <= MOST && by < p.length / 2 && !bad(by)) return { kind: 'shorten', member: p.member, end, by };
  }
  return null;
}

/** How many bolts of the model are in a part, or would be in it there. */
const boltsIn = (ctx, p) => { const q = { ...p, start: p.frame.o, end: add(p.frame.o, mul(p.frame.x, p.length)) }; return boltClashes(ctx.state, { parts: [q], byId: new Map([[p.id, q]]), bolts: ctx.built.bolts.filter((b) => { const d = sub(b.head, p.frame.o), x = dot(d, p.frame.x); return x > -200 && x < p.length + 200 && len(sub(d, mul(p.frame.x, x))) < 400; }) }, { tol: ctx.tol, whole: ctx.whole }).length; };

/** One of two crossing braces moved across both, just past the other. Neither may have anything made on it. */
function shift(ctx, place) {
  if (place.clashes.length !== 1) return null;
  const [A, B] = place.hit.pair, n0 = cross(A.frame.x, B.frame.x); if (len(n0) < 0.05) return null;
  const n = norm(n0), half = (p) => Math.abs(dot(p.frame.u, n)) * p.profile.width / 2 + Math.abs(dot(p.frame.v, n)) * p.profile.depth / 2, mid = (p) => add(p.frame.o, mul(p.frame.v, p.voff)), apart = dot(sub(mid(B), mid(A)), n);   // to the middle of their boxes
  for (const [p, off] of [[B, apart], [A, -apart]]) {
    if (!p.member || p.attachTo || A.curve || B.curve || p.holes.length || ctx.subs.has(p.id) || ['start', 'end'].some((e) => ctx.ends.has(p.id + ':' + e))) continue;
    const before = meets(ctx, solidOf(p), p.id), other = p === A ? B : A, w = p.profile.kind === 'CHS' && other.profile.kind === 'CHS' ? (p.profile.D + other.profile.D) / 2 : half(p) + half(other);
    const s0 = off >= 0 ? 1 : -1;
    for (const s of [s0, -s0]) {
      const by = up(w - s * off + 2, 1), vec = mul(n, s * by), after = meets(ctx, solidOf(moved(p, vec)), p.id);
      if (!after.has(other.id) && [...after.keys()].every((id) => before.has(id)) && boltsIn(ctx, moved(p, vec)) <= boltsIn(ctx, p)) return { kind: 'shift', member: p.member, by, vec: vec.map((v) => Math.round(v * 1000) / 1000) };
    }
  }
  return null;
}

/** The connection the joint has none of, made on a copy of what is around it. */
function connect(ctx, place) {
  const { state, tol } = ctx, ids = new Set(place.clashes.flatMap((c) => [c.aPart, c.bPart]).map((id) => ctx.built.byId.get(id)?.member).filter(Boolean));
  for (const a of place.asm) ids.add(a);
  ctx.joints ||= { column: findJoints(state), any: findBeamEnds(state), brace: freeBraceEnds(state) };
  const conn = [...ctx.joints.column, ...ctx.joints.any].filter((j) => ids.has(j.beam) && ids.has(j.column) && !ctx.ends.has(j.beam + ':' + j.end) && !made(ctx, ctx.built.byId.get(j.beam), j.end)).map((j) => ({ type: 'sheartab', beam: j.beam, end: j.end, column: j.column }))[0]
    || ctx.joints.brace.filter((j) => ids.has(j.brace) && ids.has(j.support) && gussetable(ctx.built.byId.get(j.brace)) && !made(ctx, ctx.built.byId.get(j.brace), j.end)).map((j) => ({ type: 'gusset', brace: j.brace, end: j.end, support: j.support }))[0];
  if (!conn) return null;
  const m = state.members.find((x) => x.id === (conn.beam || conn.brace)), at = m[conn.end], near = new Set();
  for (const s of ctx.index.within(at.map((v) => v - 1500), at.map((v) => v + 1500))) if (s.member) near.add(s.member);
  for (const id of membersOf(conn)) near.add(id);
  for (const x of state.members) if (x.attach && near.has(x.id)) near.add(x.attach);
  const few = { ...state, members: state.members.filter((x) => near.has(x.id)), connections: state.connections.filter((c) => membersOf(c).every((id) => near.has(id))), bolts: [], stairs: [], footings: state.footings.filter((f) => Math.hypot(f.x - at[0], f.y - at[1]) < 3000) };
  const model = { ...few, connections: [...few.connections, { ...conn, id: 'try', params: { ...DEFAULTS_OF[conn.type] } }] }, was = build(few), now = build(model);
  if (now.problems.some((x) => x.ref === 'try' && x.hard)) return null;
  const key = (c) => [c.aPart, c.bPart].sort().join('|'), base = new Set(clashCheck(few, was, { tol }).clashes.map(key)), left = clashCheck(model, now, { tol }).clashes, side = (id) => (id.startsWith('footing:') ? id : ctx.marks.asmOf.get(id));
  if (left.some((c) => !base.has(key(c)) || place.asm.every((a) => [side(c.aPart), side(c.bPart)].includes(a)))) return null;
  const bolts = (st, bt) => boltClashes(st, bt, { tol }).length;   // nor may its bolts be in the way of anything, or anything in theirs
  if (bolts(model, now) > bolts(few, was)) return null;
  return { kind: 'connect', conn };
}
/** A gusset joins angles, flats and tubes; a solid rod drawn as a thick tube needs an end of its own. */
const gussetable = (p) => ['L', 'PL', 'RHS'].includes(p.profile.kind) || (p.profile.kind === 'CHS' && p.profile.D > 60);

export function applyFixes(tx, fixes) {
  for (const f of fixes) {
    if (f.kind === 'connect') { tx.addConnection(newOne(tx.s, f.conn)); continue; }
    const m = tx.s.members.find((x) => x.id === f.member); if (!m) continue;
    if (m.gen) tx.detachMember(m.id);   // a member a plant steel record made: the record would put it back at its next change
    if (f.kind === 'plumb') tx.addCut(f.member, { kind: 'plumb', end: f.end });
    else if (f.kind === 'shift') tx.updateMember(f.member, { start: add(m.start, f.vec), end: add(m.end, f.vec) });
    // holes are kept from the start of the member: they stay where they are when it moves
    else { const o = f.end === 'start' ? 'end' : 'start', d = norm(sub(m[o], m[f.end])); tx.updateMember(f.member, { [f.end]: add(m[f.end], mul(d, f.by)), ...(f.end === 'start' && m.holes.length ? { holes: m.holes.map((h) => ({ ...h, x: h.x - f.by })) } : {}) }); }
  }
}
