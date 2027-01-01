/* SPDX-License-Identifier: Apache-2.0 */
/**
 * edit-members.js — trim or extend, split and join members, and an array of holes. No DOM. Millimeters.
 *
 *   trimMembers(tx, ids, target, { end, gap, fit, conn })     moves one end of each member along its own line to a target
 *       target { kind: 'member', id, at: 'face' | 'line' }   another member: the first face the member runs into, or its drawn line
 *              { kind: 'level', name } | { kind: 'grid', axis: 'x' | 'y', label }   a level or a grid line's vertical plane
 *              { kind: 'plane', p, n }                       any plane, by a point and its normal
 *       end 'near' (the end nearest the target), 'start' or 'end' · gap: left short of the target, along the member ·
 *       fit: the end is cut along the face, level or grid plane instead of square
 *       conn: a connection on the end that moves: 'stop' (it is not done, and told), 'keep' (it stays when it can still be made there, else not done),
 *             'take' (it is taken off)
 *   splitMembers(tx, ids, at, { gap })                  cuts each member across, square
 *       at { kind: 'distance', x, from: 'start' | 'end' } | { kind: 'equal', n } | { kind: 'point', p } (square to the member) |
 *          { kind: 'member', id } (where the two cross) | a level, grid or plane target as above |
 *          { kind: 'every', len, rest: 'end' | 'start' | 'both' } (pieces of that length, measured on the steel itself and not on the drawn line; rest: where the shorter one goes, split-lengths.js)
 *       gap: opened evenly about each cut; equal pieces stay equal
 *   splitPreview(state, ids, at, { gap })               what a split 'every' would make of each, and the reason of each it would leave; changes nothing
 *   joinMembers(tx, ids)                                makes members that lie end to end in one line one member
 *   foldAlong(tx, id)                                   trades a flat plate's length and width, so that bends run along what was its length
 *   addHoleArray(tx, ids, pattern)                      one rectangular pattern of holes on each member or plate
 *       pattern { face: 'auto' | a face, from: 'start' | 'end' | 'middle', x, y (left out: the middle of the face, faceMiddle), cols, rows, pitch, gauge, d, slot?: { run, a } }
 *   askedGen(state, ids)                                how many of them a rack or platform made (they are detached by these edits: asked first)
 *
 * All run inside model.change, so each is one undo step, is refused whole when it would change something locked, and goes to a live session
 * like any other edit. Each looks at a member first and changes it only when nothing is in doubt; with several members, those that cannot be
 * done are left as they are: → { done: [ids], skipped: [{ id, why }], … }. When none can be done the first reason is thrown.
 *
 * What is on a member stays where it is in the model, on the piece of steel it sits on: holes, copes and end cuts, edge preparations, parts
 * welded to it, connections (at its ends and where others frame into it), spot welds, the welds along a plate's edges and the bolts tied to it, and the frame analysis' loads, end rules and supports.
 * A cope or an end cut goes with its end when a trim moves that end.
 * Camber belongs to the whole beam, so it is never carried over without a word (the results' `camber`): a trim keeps it as it was given; the pieces
 *   of a split keep the curve the steel had, its camber times (piece / beam)²; two beams joined get it back when theirs are one curve, else refused.
 * Shear studs stay at their places on the steel, whatever the length: each piece gets the layout that puts them there (studs.js studsAt). A stud
 *   on steel cut off, or that the cut runs through, goes and is counted (`studs`); an added length has none (`bare`).
 * A plate with an outline of its own is cut at a line across it and never made longer; a bent plate is cut square on one of its flat legs; a built-up beam
 * is cut as one, its three plates together. A formed plate, or a member of one plain arc, is refused.
 * In doubt, so refused: a hole, cope, end cut, connection or welded part that the cut goes through; a
 * connection on the end that would be moved (a base plate follows its column); a joint with something left on it. Holes, and loads, on steel
 * that a trim takes away go with it, and are counted.
 */
import { frame, voffFor, dot, sub, add, mul, len, cutFace, faceCut, sectionBoxAt, endX } from './geom.js';
import { getProfile, holeFaces, holeSpot, isBent } from './profiles.js';
import { planeAt } from './work-plane.js';
import { copeDepthAt } from './cope.js';
import { isPartCut, isEndCut, slotsOf, shapeOfCut, turnPartCut, inSlot } from './part-cuts.js';   // slots in tubes
import { connKind, membersOf, kindHas, kindAsk, mapExtra, endAt as endOf } from './conn-kinds.js';
import { build } from './build.js';
import { lockedIds } from './lock.js';
import { inPolygon, tessellate } from './plate.js';
import { studPlaces, studsAt, studSum, turnPlace, STUD_RIBS, CAMBER_MAX } from './studs.js';
import { bare, lineIn, reseat } from './hand-welds.js';   // welds put in by hand
import { onPlates, putOnPlates } from './edge-carry.js';   // welds along a plate's edges, and the bolts and weld points tied to it
import { isRolled, lookOn, nearestOf, planeOn, touchingAt, piece, joined } from './curve-edit.js';   // members of several runs and helices
import { alongLegs, bentPiece, clipOutline, crosswise, joinBent, joinShaped, legsOf } from './edit-plates.js';   // bent plates and plates with an outline
import { builtupOf } from './builtup.js';
import { joinBuiltup, splitBuiltup, trimBuiltup } from './edit-builtup.js';   // the three plates of a tapered beam as one
import { fillsClash } from './weld-filler.js';
import { everyCuts, cutRing } from './split-lengths.js';
import { joinGroupOf, groupIdOf, putInGroup } from './groups.js';
import { splitReact, joinReact } from './end-force.js';   // the forces given at the ends
import { t } from './i18n.js';

export const MIN_PIECE = 10;        // mm: a shorter piece is a slip of the pointer
export const JOIN_GAP = 50;         // mm between two ends that still are one joint (as a splice's, connections.js findSplices)
export const MAX_PIECES = 100, MAX_HOLES = 2000;   // holes: what a file is read with on one member (model.js)
export const MAX_GAP = 1000;
export const MAX_SPLIT = 2000;      // pieces that one split at every given length makes, of all its members together
const TOL = 1, EPS = 1e-6;
const tidy = (n) => (Math.abs(n - Math.round(n)) < 1e-6 ? Math.round(n) : Math.round(n * 1e6) / 1e6) + 0;
const at = (m, x) => add(m.start, mul(frame(m.start, m.end).x, x)).map(tidy);
const other = (end) => (end === 'start' ? 'end' : 'start');
const mm = (v) => String(Math.round(v * 10) / 10);
const no = (key, fills) => new Error(t('edit.err.' + key, fills));

/** A connection as a refusal names it: "j13 (End plate)". */
const conn = (c) => ({ id: c.id + ' (' + t('app.props.' + connKind(c)) + ')' });

// ---- what is on a member, and where ----

/** Only what the edited members' own ends and holes depend on is built: they, and the members and connections that touch them. */
function builtAround(state, ids) {
  const set = new Set(ids), near = state.connections.filter((c) => membersOf(c).some((id) => set.has(id)));
  const all = near.some((c) => kindHas(c, 'scans'));   // a gusset looks at every member at its joint
  const want = new Set([...ids, ...near.flatMap(membersOf)]);
  return build({ ...state, members: all ? state.members : state.members.filter((m) => want.has(m.id)), connections: all ? state.connections : near, footings: [], stairs: [], bolts: [], plant: [], welds: [] });
}
/** A member as the edits look at it: f its frame, L its line's length, a and b where its steel starts and ends along the line. */
function look(state, built, m) {
  const f = frame(m.start, m.end, m.rotation), prof = getProfile(m.profile, state.profiles), part = built?.byId.get(m.id);
  if (isRolled(m)) { const a = part?.curve.a || 0, o = lookOn(m); return { m, f, prof, part, ...o, a, b: part ? a + part.length : o.L, voff: 0 }; }   // measured along its own line
  if (m.bends && prof) { const voff = voffFor(m.position, prof.depth), legs = legsOf(m, m.bends, prof.t, voff); return { m, f, prof, part, L: f.len, a: 0, b: f.len, along: (p) => alongLegs(legs, p), legs, voff }; }   // measured along the flat plate
  const a = part ? dot(sub(part.frame.o, m.start), f.x) : 0;
  return { m, f, prof, part, L: f.len, a, b: part ? a + part.length : f.len, along: (p) => dot(sub(p, m.start), f.x), voff: prof ? voffFor(m.position, prof.depth) : 0 };
}
/** How far a hole reaches along its part, each way. */
const reach = (h) => Math.max(h.d, h.cone?.D || 0) / 2 + (h.slot ? h.slot.run / 2 * Math.abs(Math.cos(h.slot.a * Math.PI / 180)) : 0);
/** How far across its face a hole reaches, each way. */
const across = (h) => Math.max(h.d, h.cone?.D || 0) / 2 + (h.slot ? h.slot.run / 2 * Math.abs(Math.sin(h.slot.a * Math.PI / 180)) : 0);
/** How far short of the part's longest point its end is at section point (u, v): 0 for a square end, more where it is cut at an angle. */
const shortAt = (part, end, u, v) => (part?.endCuts?.[end] ? (end === 'start' ? endX(part, end, u, v) : part.length - endX(part, end, u, v)) : 0);
/** The least and the most a face (short(u, v)) is back over a hole. */
function shortOver(short, prof, h) { const q = holeSpot(prof, h), r = across(h), all = [-r, 0, r].map((k) => (q.axis === 'u' ? short(q.u, q.v + k) : short(q.u + k, q.v))); return [Math.min(...all), Math.max(...all)]; }
const corners = (prof) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, k]) => [i * prof.width / 2, k * prof.depth / 2]);
/** Where the line of m and the line of o pass nearest each other: { x along m, k along o, off apart } or null when they run the same way. */
function crossing(m, o) {
  const p = frame(m.start, m.end), q = frame(o.start, o.end), w = sub(m.start, o.start), b = dot(p.x, q.x), den = 1 - b * b;
  if (den < 1e-4) return null;
  const d = dot(p.x, w), e = dot(q.x, w), x = (b * e - d) / den, k = (e - b * d) / den;
  return { x, k, off: len(sub(add(m.start, mul(p.x, x)), add(o.start, mul(q.x, k)))) };
}
/** The stretch of member S (look) a connection takes: its joint, its holes in the member and its plates on it, along the line. */
function connRange(state, built, c, S) {
  const id = S.m.id, by = (k) => state.members.find((m) => m.id === k), end = endOf(state, c, id), along = S.along, way = (x) => (S.W ? S.W.at(x).x : S.f.x), meet = (o) => { if (S.legs) throw no('bent-conn', conn(c)); return cross2(o); }, cross2 = (o) => (S.W || isRolled(o) ? nearestOf(S.m, o) : crossing(S.m, o));
  const guests = end ? [] : (kindAsk(c, 'guests', c, id) || []).map((g) => ({ m: by(g.id), end: g.end })).filter((g) => g.m), spot = (g) => (g.end ? along(g.m[g.end]) : meet(g.m)?.x ?? 0);
  const x = end ? (end === 'start' ? 0 : S.L) : guests.length ? spot(guests[0]) : 0, xs = [x];
  for (const { m: guest, end: e } of guests) {   // what frames in sits on one piece, all its width
    const gp = getProfile(guest.profile, state.profiles), at = spot({ m: guest, end: e }), g = frame(guest.start, guest.end, guest.rotation);
    if (gp) { const k = (Math.abs(dot(g.u, way(at))) * gp.width + Math.abs(dot(g.v, way(at))) * gp.depth) / 2; xs.push(at - k, at + k); }
  }
  for (const h of S.part?.holes || []) if (h.conn === c.id) xs.push(S.a + h.x - reach(h), S.a + h.x + reach(h));
  for (const p of built.parts) if (p.conn === c.id && p.attachTo === id) for (const s of [0, p.length]) xs.push(...sectionBoxAt(p.frame, s, p.profile.width, p.profile.depth, p.voff).map(along));
  return { end, x, lo: Math.min(...xs), hi: Math.max(...xs) };
}
/** The stretch a part welded to S takes. */
function weldedRange(state, m, S) {
  const f = frame(m.start, m.end, m.rotation), p = getProfile(m.profile, state.profiles), xs = [0, f.len].flatMap((s) => sectionBoxAt(f, s, p?.width || 0, p?.depth || 0, p ? voffFor(m.position, p.depth) : 0)).map(S.along);
  return { lo: Math.min(...xs), hi: Math.max(...xs) };
}

/** Whether another member that an edit points to a different piece is locked: its connection or its weld would change (lock.js). */
const lockedOther = (state, locked, id) => (locked.has(id) ? no('locked-other', { name: state.members.find((m) => m.id === id)?.name || id }) : null);

/** Members these edits do not take: the reason, or null. */
function refusal(m, prof, locked, joining = false) {
  if (!m) return new Error(t('model.err.member-gone'));
  if (locked.has(m.id)) return no('locked');
  if (!prof) return new Error(t('model.err.profile-unknown', { name: m.profile }));
  if (m.curve && !isRolled(m)) return no('curved');
  if (m.role && !m.builtup) return no('builtup');
  if (m.shell) return no('formed');
  if (!joining && m.outline && m.bends) return no('outline-bent');
  return null;
}
/**
 * plan(id) looks at a member, throws the reason it cannot be done, and returns the change to make. What cannot be done is left and told, unless
 * nothing could be. An error of the change itself is not caught: model.change then takes everything back.
 */
function each(ids, plan) {
  const done = [], skipped = [];
  for (const id of [...new Set(ids)]) {
    let change;
    try { change = plan(id); } catch (e) { skipped.push({ id, why: e.message }); continue; }
    change();
    done.push(id);
  }
  if (!done.length) throw Object.assign(new Error(skipped[0]?.why || t('edit.err.none')), { skipped });   // the reasons of all of them, for who asks
  return { done, skipped };
}
export const askedGen = (state, ids) => state.members.filter((m) => m.gen && ids.includes(m.id)).length;
const gapOf = (g) => { const v = Number(g || 0); if (!(v >= 0 && v <= MAX_GAP)) throw no('gap', { max: MAX_GAP }); return v; };

// ---- camber and shear studs (studs.js) ----

/** The curve of a beam cambered c over L, over a length l of it: an arc's rise goes with the square of its length. 0 when it is too small to give. */
const curveOver = (c, L, l) => { const v = Math.round(c * (l / L) ** 2 * 1000) / 1000; return v >= 0.5 ? v : 0; };
/** A joined beam's camber, to the tenth it was given in when it is no farther from one than the pieces' own rounding (off) can take it. */
const wholeCamber = (c, off = 0) => (Math.abs(c - Math.round(c * 10) / 10) <= Math.max(0.02, off) ? Math.round(c * 10) / 10 : Math.round(c * 1000) / 1000);
/** The studs of S as places along its line. None when it has no layout, or one with no room on it. */
const studsOf = (S) => { if (!S.m.studs) return []; const { xs, more } = studPlaces(S.m.studs, S.b - S.a, S.a); return xs.map((x, i) => ({ ...more?.[i], x: S.a + x })); };
const studsIn = (S, places) => studSum(S.m.studs, { xs: places, more: S.m.studs.mode === STUD_RIBS ? places : null });
/** The layout for the studs of S that stand whole on the steel from a to b along its line: { studs (null: none), n (studs that do) }. from: where the line of that piece starts. */
function studsOn(S, places, a, b, from) {
  const s = S.m.studs, half = (q) => ((q.n || s.rows) - 1) / 2 * s.gage * Math.abs(q.k || 0) + s.d / 2, on = places.filter((q) => q.x - half(q) >= a - 0.05 && q.x + half(q) <= b + 0.05);   // a group that leans goes as one
  if (!on.length) return { studs: null, n: 0 };
  const studs = studsAt(s, on.map((q) => q.x - a), b - a, on, a - from);
  if (!studs) throw no('studs-fit');
  return { studs, n: studsIn(S, on) };
}

// ---- the frame analysis' loads (state.analysis; frame/frame-panel.js cleanLoad) ----

/** A line load of a member of length L on the stretch s0 → s1 of it, measured from s0; null when none of it is there. */
function clipLoad(l, L, s0, s1) {
  const lo = l.a ?? 0, hi = Math.max(lo, l.b ?? L), w2 = l.w2 ?? l.w, S = Math.max(lo, s0), E = Math.min(hi, s1);
  if (E - S <= EPS) return null;
  const w = (x) => l.w + (w2 - l.w) * (x - lo) / (hi - lo || 1), { a: _a, b: _b, w2: _w, ...out } = l;
  out.w = tidy(w(S));
  if (Math.abs(w2 - l.w) > 1e-12) out.w2 = tidy(w(E));
  if (S - s0 > EPS || s1 - E > EPS) { out.a = tidy(S - s0); out.b = tidy(E - s0); }
  return out;
}
/** state.analysis changed through fn (a copy), when there is one. */
function withAnalysis(tx, fn) { if (tx.s.analysis) { const A = structuredClone(tx.s.analysis); fn(A); tx.s.analysis = A; } }
/** Replaces the loads of every case: fn(load) → the loads it becomes. */
const mapLoads = (A, fn) => { for (const c of A.cases || []) c.loads = c.loads.flatMap((l) => fn(l)); };
const midOn = (x, id) => x.on?.member === id && x.on.a !== undefined;      // a support in the middle of this member
const bound = (A) => [...(A.supports || []), ...(A.cases || []).flatMap((c) => c.loads)].filter((x) => x.on);

/** A member's start alone moved along its line, which is `by` longer now: its holes, and the slots in its wall, stay where they are in the building. For updateMember. */
export const heldFromEnd = (m, by) => ({ ...(m.holes?.length ? { holes: m.holes.map((h) => ({ ...h, x: tidy(h.x + by) })) } : {}), ...(m.cuts?.some((c) => isPartCut(c) && !c.end) ? { cuts: m.cuts.map((c) => (isPartCut(c) && !c.end ? { ...c, x: tidy(c.x + by) } : c)) } : {}), ...(m.studs?.mode === STUD_RIBS ? { studs: { ...m.studs, at: m.studs.at.map((q) => ({ ...q, x: q.x + by })) } } : {}) });
/** The same for the frame analysis' loads on them and the supports in the middle of them, once they are that long: [{ id, by }], each member once. The settings are copied once for all of them. */
export function restretch(tx, list) {
  if (!list.length || !tx.s.analysis) return; const by = new Map(list.map((q) => [q.id, q.by])), of = new Map();
  for (const m of tx.s.members) if (by.has(m.id)) of.set(m.id, { L: len(sub(m.end, m.start)), by: by.get(m.id) });
  withAnalysis(tx, (A) => {
    for (const x of A.supports || []) { const q = x.on && of.get(x.on.member); if (q && midOn(x, x.on.member)) x.on.a = tidy(Math.min(q.L, Math.max(0, x.on.a + q.by))); }
    mapLoads(A, (l) => {
      const q = of.get(l.member); if (!q) return [l]; const { L, by } = q; if (l.type === 'point') return [{ ...l, a: tidy(Math.min(L, Math.max(0, l.a + by))) }];
      if (l.a === undefined && l.b === undefined && (l.w2 === undefined || l.w2 === l.w)) return [l];   // over the whole member
      const c = clipLoad(l, L - by, -by, L - by); return c ? [c] : [];
    });
  });
}

// ---- targets ----

/** A target that is a plane, as { p, n }; null for a member. */
function planeOf(state, T) {
  if (T.kind === 'plane') { const n = T.n.map(Number), p = T.p.map(Number), l = len(n); if (!(l > 0) || ![...n, ...p].every(Number.isFinite)) throw no('target'); return { p, n: mul(n, 1 / l) }; }
  if (T.kind === 'level') { const l = state.levels.find((x) => x.name === T.name); if (!l) throw no('target'); return { p: [0, 0, l.z], n: [0, 0, 1] }; }
  if (T.kind === 'grid' && T.key) { const P = planeAt(state, T.key); if (!P) throw no('target'); return { p: P.o, n: P.n }; }   // a line of a further grid, or a named plane (work-plane.js)
  if (T.kind === 'grid') { const g = state.grids[T.axis]?.find((x) => x.label === T.label); if (!g) throw no('target'); return T.axis === 'x' ? { p: [g.at, 0, 0], n: [1, 0, 0] } : { p: [0, g.at, 0], n: [0, 1, 0] }; }
  return null;
}
/** On a bent plate each flat leg is looked at as a straight member: fn(leg as look() sees one, 'start' | 'end') → where it is hit, along the leg. The hits on the plate. */
function onLegs(S, end, fn) {
  const out = []; let err = null;
  for (const g of S.legs) for (const w of end === 'near' ? ['start', 'end'] : [end]) {
    const Q = { ...S, legs: null, m: g.m, f: g.f, L: g.hi - g.lo, a: 0, b: g.hi - g.lo, along: (p) => dot(sub(p, g.m.start), g.f.x) };
    try { const r = fn(Q, w), x = r.x + g.lo; if (x < g.lo - (g.first && w === 'start' ? Infinity : 0.01) || x > g.hi + (g.last && w === 'end' ? Infinity : 0.01)) throw no('miss'); out.push({ ...r, x, which: w, leg: g, d: Math.abs(w === 'start' ? x : S.L - x) }); } catch (e) { err ||= e; }
  }
  if (!out.length) throw err;
  return out.sort((p, q) => p.d - q.d)[0];
}
/** Where the line of S meets a plane. */
function meets(S, P, end = 'near') {
  if (S.W) { const q = planeOn(S.m, P, end); if (!q) throw no('miss'); if (q.steep < 0.02) throw no('parallel'); if (S.which) S.which(q.which); return q.x; }
  const nx = dot(P.n, S.f.x);
  if (Math.abs(nx) < 0.02) throw no('parallel');   // about a degree: the end would run away along it
  return dot(P.n, sub(P.p, S.m.start)) / nx;
}
const size = (S) => Math.max(S.prof.width, S.prof.depth);
/** The member a target names, as look() sees it, and where S crosses it. */
function targetMember(state, S, id) {
  const m = state.members.find((x) => x.id === id), prof = m && getProfile(m.profile, state.profiles);
  if (!m || !prof) throw no('target');
  if (m.id === S.m.id) throw no('itself');
  if (m.curve && !isRolled(m)) throw no('target-curved');
  if (S.W || isRolled(m)) {   // where they pass nearest; from there on each is the straight member that touches it
    const Q = look(state, null, m), X = nearestOf(S.m, m), room = (size(S) + size({ prof })) / 2 + 50, k = X.k;
    if (X.off > room) throw no('miss');
    const A = S.W ? touchingAt(S, X.x) : S, B = touchingAt(Q, k); if (Math.abs(dot(A.f.x, B.f.x)) > 0.99995) throw no('parallel');
    return { T: B, X, from: A };
  }
  const T = look(state, null, m), X = crossing(S.m, m);
  if (!X) throw no('parallel');
  const mid = (Q) => { const o = mul(Q.f.v, Q.voff); return { start: add(Q.m.start, o), end: add(Q.m.end, o) }; };
  const room = (size(S) + size(T)) / 2 + 50;   // from middle to middle: touching, with a cleat's room between them
  if (X.k < -room || X.k > T.L + room || crossing(mid(S), mid(T)).off > room) throw no('miss');
  return { T, X };
}
/** The face of T that S runs into, coming from its `from` end: a plane { p, n }. The section's middle runs into it, so a beam finds a column's web between the flanges. */
function faceOf(S, T, from) {
  const way = from === 'start' ? 1 : -1, o = add(S.m[from], mul(S.f.v, S.voff)), d = mul(S.f.x, way), rel = sub(o, add(T.m.start, mul(T.f.v, T.voff)));
  const P = [dot(rel, T.f.u), dot(rel, T.f.v)], D = [dot(d, T.f.u), dot(d, T.f.v)], hits = [];
  for (const loop of T.prof.loops) for (let i = 0; i < loop.length; i++) {
    const A = loop[i], B = loop[(i + 1) % loop.length], ex = B[0] - A[0], ey = B[1] - A[1], den = D[0] * ey - D[1] * ex, l = Math.hypot(ex, ey);
    if (l < 1e-9 || Math.abs(den) < 1e-9 * l) continue;
    const s = ((A[0] - P[0]) * ey - (A[1] - P[1]) * ex) / den, k = ((A[0] - P[0]) * D[1] - (A[1] - P[1]) * D[0]) / den;
    if (k >= -1e-9 && k <= 1 + 1e-9) hits.push({ s, n: add(mul(T.f.u, ey / l), mul(T.f.v, -ex / l)) });
  }
  if (!hits.length) throw no('miss');
  const front = hits.filter((h) => h.s > EPS).sort((a, b) => a.s - b.s)[0];
  if (!front || hits.some((h) => h.s <= EPS)) throw no('behind');   // it starts inside the target, or past it
  const p = add(o, mul(d, front.s)), k = dot(sub(p, T.m.start), T.f.x);
  if (k < -size(S) / 2 - TOL || k > T.L + size(S) / 2 + TOL) throw no('miss');
  return { p, n: front.n };
}

// ---- trim or extend ----

export function trimMembers(tx, ids, target, { end = 'near', gap = 0, fit = false, conn: onEnd = 'stop' } = {}) {
  ids = asOne(tx.s, ids); const g = gapOf(gap), locked = lockedIds(tx.s), built = builtAround(tx.s, withPlates(tx.s, ids));
  let holes = 0, loads = 0, held = 0, studs = 0, bare = 0, preps = 0;
  const camber = [], kept = [], dropped = [], r = each(ids.filter((id) => !(target.kind === 'member' && id === target.id && ids.length > 1)), (id) => {
    const state = tx.s, m = state.members.find((x) => x.id === id), why = refusal(m, m && getProfile(m.profile, state.profiles), locked);
    if (why) throw why;
    if (m.builtup) { const B = trimBuiltup(KIT, state, built, id, target, { end, gap: g, fit, conn: onEnd }, locked); return () => { drop(B.drop); holes += B.run(tx).holes; }; }
    const S = look(state, built, m), plan = settle(state, S, planTrim(state, built, S, target, end, g, fit, onEnd));
    return () => { drop(plan.drop); kept.push(...plan.keep); applyTrim(S, plan); };
  });
  return { ...r, holes, loads, held, studs, bare, camber, kept, dropped, preps };
  function drop(list) { const now = list.filter((id) => tx.s.connections.some((c) => c.id === id)); if (now.length) { dropped.push(...now); tx.removeConnections(now); } }

  function applyTrim(S, plan) {
    const m = S.m, id = m.id;
    if (m.gen) tx.detachMember(id);
    const was = onPlates(tx, [id]), stay = () => putOnPlates(tx, was, { to: () => id, open: !plan.plate });
    if (plan.plate) { const had = tx.updateMember(id, { ...plan.plate, holes: plan.raw }); preps += had?.lostPreps || 0; holes += plan.lost; stay(); return; }
    tx.updateMember(id, { ...(plan.shape || { start: plan.start, end: plan.end }), holes: plan.holes, ...(plan.cuts ? { cuts: plan.cuts } : {}), ...(plan.studs ? { studs: plan.studs.studs } : {}) });
    stay();
    if (plan.studs) { studs += plan.studs.lost; if (plan.studs.bare) bare++; }
    if (m.camber && Math.abs(plan.s1 - plan.s0 - S.L) > TOL) camber.push({ id, was: m.camber, now: [m.camber] });
    if (plan.cut !== undefined) {
      for (const c of m.cuts.filter((c) => isEndCut(c) && c.end === plan.which)) tx.removeCut(id, c.id);
      if (plan.cut) tx.addCut(id, plan.cut);
    }
    holes += plan.lost;
    withAnalysis(tx, (A) => { if (A.supports) A.supports = A.supports.flatMap((x) => {      // those in the middle of it, as a load at a place
      if (!midOn(x, id)) return [x];
      if (x.on.a < plan.s0 - 0.5 || x.on.a > plan.s1 + 0.5) { held++; return []; } return [{ ...x, on: { member: id, a: tidy(Math.min(Math.max(x.on.a - plan.s0, 0), plan.s1 - plan.s0)) } }];
    }); mapLoads(A, (l) => {
      if (l.member !== id) return [l];
      if (l.type === 'point') { if (l.a < plan.s0 - 0.5 || l.a > plan.s1 + 0.5) { loads++; return []; } return [{ ...l, a: tidy(Math.min(Math.max(l.a - plan.s0, 0), plan.s1 - plan.s0)) }]; }
      if (l.a === undefined && l.b === undefined && (l.w2 === undefined || l.w2 === l.w)) return [l];   // over the whole member, whatever its length
      const c = clipLoad(l, S.L, plan.s0, plan.s1);
      if (!c) loads++;
      return c ? [c] : [];
    }); });
  }
}

/** A stretch of a rolled member; an end cut square to the line between the ends would be cut another way once that line is another. */
function rolledPiece(m, a, b) { if (m.curve.chordCut) throw no('chord-cut'); return piece(m, a, b); }
/** Where a trim leaves a member: { which, s0, s1 (its new line along the old one), start, end, holes, lost, cut? }. Throws the reason it cannot. */
function planTrim(state, built, S, target, end, gap, fit, onEnd = 'stop') {
  const { m, L } = S, hit = reachOf(state, S, target, end), { which, P } = hit, out = which === 'end' ? 1 : -1, drop = [], keep = [];   // out: the way the member runs out of that end
  let { f } = S, { x } = hit, plate = null, line = null;
  let cut;
  if (fit && P) {
    if (S.legs) throw no('fit-bent');
    if (m.type === 'plate' && S.prof.kind !== 'PL') throw no('fit-plate');
    if (S.W) {   // the face as it is seen from the direction the piece has at its new end; its longest point is past that place, where it goes another way again
      const x0 = x; let F, d = 0;
      for (let i = 0; i < 12; i++) { const E = touchingAt(S, x0 + d); f = { ...E.f, o: E.at.p }; const nx = dot(P.n, f.x); if (Math.abs(nx) < 0.02) throw no('parallel'); F = { c: dot(P.n, sub(P.p, E.at.p)) / nx - out * gap, ku: -dot(P.n, f.u) / nx, kv: -dot(P.n, f.v) / nx }; const e = F.c + out * (Math.abs(F.ku) * S.prof.width / 2 + Math.abs(F.kv) * S.prof.depth / 2); d += e; F.c -= e; if (Math.abs(e) < 1e-6) break; }
      x = x0 + d; const c = faceCut(F, which, f, S.prof.width, S.prof.depth, 0);
      if (c === null) throw no('fit-angle');
      cut = c || null;
    } else {
    const nx = dot(P.n, f.x);
    if (Math.abs(nx) < 0.02) throw no('parallel');
    const F = { c: (dot(P.n, sub(P.p, m.start)) - S.voff * dot(P.n, f.v)) / nx - out * gap, ku: -dot(P.n, f.u) / nx, kv: -dot(P.n, f.v) / nx };
    if (m.type === 'plate') { if (Math.abs(F.kv) * S.prof.t > 0.5) throw no('fit-plate'); F.kv = 0; line = { n: [out, -out * F.ku], c: out * F.c }; }   // a plate's end is cut square through it: the slant goes to its outline
    // the square end goes to the cut's longest point, so the cut only takes steel off (geom.js cutFace)
    x = F.c + out * (Math.abs(F.ku) * S.prof.width / 2 + Math.abs(F.kv) * S.prof.depth / 2);
    const c = faceCut(F, which, f, S.prof.width, S.prof.depth, x);
    if (c === null) throw no('fit-angle');
    cut = c || null;
    }
  } else x -= out * gap;
  if (m.type === 'plate' && !S.own && (m.outline || cut)) plate = plateTrim(S, x, out, line);
  const s0 = which === 'start' ? x : 0, s1 = which === 'end' ? x : L;
  if (s1 - s0 < MIN_PIECE) throw no('trim-short', { min: MIN_PIECE });
  // the steel's own ends keep their distance from the line's (a cut set back), but for one cut along a face
  const a = s0 + (cut !== undefined && which === 'start' ? 0 : S.a), b = s1 - (cut !== undefined && which === 'end' ? 0 : L - S.b), moved = Math.abs(which === 'start' ? s0 : s1 - L) > EPS;
  const shorter = which === 'start' ? s0 > EPS : s1 < L - EPS;
  // the end is not at one place across the section when it is cut at an angle: how far it is back at (u, v), from its longest point
  const face = cut ? cutFace(cut, f, S.prof.width, S.prof.depth, which === 'start' ? a : b) : null, short = cut === undefined ? (u, v) => shortAt(S.part, which, u, v) : face ? (u, v) => -out * (face.c + face.ku * u + face.kv * v - (which === 'start' ? a : b)) : () => 0;
  if (corners(S.prof).some(([u, v]) => short(u, v) + shortAt(S.part, other(which), u, v) > b - a)) throw no('trim-cope');
  const back = cut ? Math.max(...corners(S.prof).map(([u, v]) => short(u, v))) : 0, cutting = shorter || !!cut;
  const gone = (r) => (which === 'start' ? r.lo < a + back - 0.5 : r.hi > b - back + 0.5);
  for (const c of state.connections) {
    if (!membersOf(c).includes(m.id)) continue;
    const r = connRange(state, built, c, S);
    if (r.end === which) { if (onEnd === 'take' && !kindHas(c, 'movesWithEnd')) { drop.push(c.id); continue; } if (cut !== undefined) throw no('fit-conn', conn(c)); if (moved && !kindHas(c, 'movesWithEnd')) { if (onEnd !== 'keep' || S.legs || plate) throw no('trim-conn', conn(c)); keep.push(c.id); } continue; }
    if (cutting && gone(r)) throw no('trim-off', conn(c));
  }
  if (cutting) for (const w of state.members) if (w.attach === m.id && !S.own?.has(w.id) && gone(weldedRange(state, w, S))) throw no('trim-welded', { name: w.name || w.id });
  if ((S.legs || plate) && cutting) handFree(state, m);
  const holes = [], raw = [];
  let lost = 0;
  for (const h of m.holes) {
    const p = S.a + h.x, r = reach(h);
    if (cutting) {
      const [least, most] = shortOver(short, S.prof, h), [near, far] = which === 'start' ? [p + r - a, p - r - a] : [b - p + r, b - p - r];   // from the longest point to the hole's two sides
      if (near <= least) { lost++; continue; }
      if (far < most) throw no('trim-hole');
    }
    holes.push({ ...h, x: tidy(p - a) }); raw.push({ ...h });
  }
  for (const c of S.part?.cuts || []) if ((c.kind === 'cope' || isPartCut(c)) && c.length > b - a) throw no('trim-cope');
  let cuts = null;   // a slot in the wall (part-cuts.js) stays where it is, as a hole does; one the cut takes away is gone
  if (m.cuts.some((c) => isPartCut(c) && !c.end)) {
    cuts = m.cuts.flatMap((c) => { if (!isPartCut(c) || c.end) return [c]; const x = tidy(S.a + c.x - a); if (x + c.length / 2 <= 0 || x - c.length / 2 >= b - a) return []; if (x - c.length / 2 < 0 || x + c.length / 2 > b - a) throw no('trim-cope'); return [{ ...c, x }]; });
    lost += m.cuts.length - cuts.length;
  }
  let studs = null;
  if (m.studs && Math.abs(b - a - (S.b - S.a)) > EPS) {
    const places = studsOf(S), on = places.length ? studsOn(S, places, a, b, s0) : null;   // a layout with no room keeps saying so
    if (on) studs = { ...on, lost: studsIn(S, places) - on.n, bare: b - a > S.b - S.a + TOL };
  }
  const also = { which, s0, s1, a, holes, raw, lost, cut, cuts, studs, drop, keep };
  if (S.W || S.legs) return { ...also, shape: S.legs ? bentOf(S, s0, s1) : rolledPiece(m, s0, s1) };
  if (plate) return { ...also, plate };
  return { ...also, start: which === 'start' ? at(m, x) : m.start, end: which === 'end' ? at(m, x) : m.end };
}

/** Where the end of S goes, before the gap: { x, which, P (the plane it stops at; null at a member's line) }. */
function reachOf(state, S, target, end) {
  if (S.legs) return onLegs(S, end, (Q, w) => reachOf(state, Q, target, w));
  let P = planeOf(state, target), X = null, T = null, from = S, x;
  if (P) x = meets(S, P, end); else ({ T, X, from = S } = targetMember(state, S, target.id), x = X.x);
  const which = end === 'start' || end === 'end' ? end : Math.abs(x) < Math.abs(S.L - x) ? 'start' : 'end';
  if (T && target.at !== 'line') { P = faceOf(from, T, other(which)); x = S.W ? meets(S, P, which) : dot(sub(P.p, S.m.start), S.f.x); }   // P.p is on the section's middle line
  return { x, which, P };
}
/** The outline a trim leaves a plate with: cut across at x, or along `line` (edit-plates.js). One with an outline of its own has nothing to be made longer from. */
function plateTrim(S, x, out, line) {
  const { m, L, prof } = S, own = m.outline || rectSpan(Math.min(0, out < 0 ? x : 0), Math.max(L, out > 0 ? x : 0), prof.b), r = clipOutline(own, line || { n: [out, 0], c: out * x });
  if (r.whole && m.outline) throw no('outline-long'); if (r.error) throw no(r.error === 'none' ? 'trim-short' : 'plate-' + r.error, { min: MIN_PIECE });
  return { outline: r.outline };
}
const rectSpan = (a, b, w) => ({ pts: [[a, -w / 2], [b, -w / 2], [b, w / 2], [a, w / 2]] });
function bentOf(S, a, b) { try { return bentPiece(S.m, S.legs, a, b, S.prof.t, S.voff); } catch (e) { throw e.key ? no(e.key) : e; } }
/** A weld put in by hand on a plate whose shape is cut has no sure place after it. */
function handFree(state, m) { const w = (state.welds || []).find((q) => q.on.includes(m.id)); if (w) throw no('hand-weld', { id: w.no || w.id }); }

/** The ids with the plates of a built-up beam as the beam they are: its web, once. And the beam's plates with it. */
const asOne = (state, ids) => [...new Set(ids.map((id) => builtupOf(state, id)?.web.id || id))];
const withPlates = (state, ids) => ids.flatMap((id) => { const B = builtupOf(state, id); return B ? [B.web.id, B.bottom.id, B.top.id] : [id]; });

/** A trim of an end with a connection: the model is built as it would be. One that is kept must say nothing it did not say before; and the steel starts where the model says, with it or without. */
function settle(state, S, plan) {
  if (!plan.keep.length && !plan.drop.length) return plan;
  const { m } = S, next = { ...m, ...(plan.shape || { start: plan.start, end: plan.end }), holes: plan.holes, ...(plan.cuts ? { cuts: plan.cuts } : {}) }, sim = { ...state, connections: state.connections.filter((c) => !plan.drop.includes(c.id)), members: state.members.map((q) => (q.id === m.id ? next : q)) };
  const said = (b) => b.problems.filter((q) => plan.keep.includes(q.ref) || q.ref === m.id).map((q) => (q.ref || '') + q.text), was = new Set(said(builtAround(state, [m.id]))); let b; try { b = builtAround(sim, [m.id]); } catch (e) { if (!plan.keep.length) throw e; throw no('keep-conn', { ...conn(state.connections.find((c) => c.id === plan.keep[0])), why: e.message }); }
  const bad = plan.keep.length && b.problems.find((q) => (plan.keep.includes(q.ref) || q.ref === m.id) && !was.has((q.ref || '') + q.text)); if (bad || (plan.keep.length && !b.byId.get(m.id))) throw no('keep-conn', { ...conn(state.connections.find((c) => c.id === (plan.keep.includes(bad?.ref) ? bad.ref : plan.keep[0]))), why: bad?.text || '' });
  // where the steel starts now is the connection's to say: the holes stay where they are in the model
  const N = look(sim, b, next), d = plan.a - (plan.s0 + N.a), len_ = N.b - N.a, shift = (list, r) => list.map((h) => { const x = tidy(h.x + d); if (x - r(h) < 0 || x + r(h) > len_) throw no('trim-hole'); return { ...h, x }; });
  if (Math.abs(d) < EPS) return plan;
  return { ...plan, holes: shift(plan.holes, reach), ...(plan.cuts || m.cuts.some((c) => isPartCut(c) && !c.end) ? { cuts: (plan.cuts || m.cuts).map((c) => (isPartCut(c) && !c.end ? shift([c], (q) => q.length / 2)[0] : c)) } : {}) };
}

// ---- split ----

/** The stretches a split leaves of a member of length L: [[from, to]]. */
export function piecesOf(L, stations, gap = 0) {
  const s = [...stations].sort((a, b) => a - b), out = [];
  let from = 0;
  for (const x of s) { out.push([from, x - gap / 2]); from = x + gap / 2; }
  out.push([from, L]);
  return out;
}
/** What split-lengths.js answers, as the message that says it. */
export const WHY_NOT = Object.freeze({ len: 'split-len', long: 'split-long', rest: 'split-rest', 'rest-both': 'split-rest-both', many: 'split-many' });
const everyOf = (S, how, gap) => { if (!['end', 'start', 'both'].includes(how.rest ?? 'end')) throw no('target'); return everyCuts(S.a, S.b, { len: how.len, gap, rest: how.rest, least: MIN_PIECE, most: MAX_PIECES }); };   // on the steel: a connection may set it back from the end of the line
function stationsOf(state, S, how, gap) {
  if (how.kind === 'every') { const E = everyOf(S, how, gap); if (E.why) throw Object.assign(no(E.why === 'rest' && !gap ? 'split-rest-bare' : WHY_NOT[E.why], Object.fromEntries(Object.entries(E.vars).map(([k, v]) => [k, mm(v)]))), { long: E.why === 'long' }); return E.cuts; }
  if (how.kind === 'equal') {
    const n = Number(how.n);
    if (!Number.isInteger(n) || n < 2 || n > MAX_PIECES) throw no('pieces', { max: MAX_PIECES });
    const p = (S.L - (n - 1) * gap) / n;
    return Array.from({ length: n - 1 }, (_, i) => (i + 1) * (p + gap) - gap / 2);
  }
  if (how.kind === 'distance') { const x = Number(how.x); if (!Number.isFinite(x)) throw no('split-off'); return [how.from === 'end' ? S.L - x : x]; }
  if (how.kind === 'point') { const p = how.p.map(Number); if (p.length !== 3 || !p.every(Number.isFinite)) throw no('split-off'); return [S.along(p)]; }
  if (S.legs) return [onLegs(S, 'near', (Q) => ({ x: stationsOf(state, Q, how, gap)[0] })).x];
  if (how.kind === 'member') return [targetMember(state, S, how.id).X.x];
  return [meets(S, planeOf(state, how))];
}

/** With pieces of a given length there are many cuts: a refusal says which one it is about, from where the steel begins. planSplit leaves its number on the error. */
function sayCut(how, cuts, from, fn) { try { return fn(); } catch (e) { if (how.kind !== 'every' || !(e.cut >= 0)) throw e; throw no('split-at', { at: mm(cuts[e.cut] - from), why: e.message }); } }
/** Looks at one member and plans its split: { S, plan }, or of a tapered beam { S, own }. Throws the reason it cannot be done; changes nothing. */
function splitOne(state, built, locked, id, how, g) {
  const m = state.members.find((x) => x.id === id), why = refusal(m, m && getProfile(m.profile, state.profiles), locked);
  if (why) throw why; if (m.joist) throw no('joist');
  if (m.builtup) return { S: look(state, built, m), own: splitBuiltup(KIT, state, built, id, how, g, locked) };
  const S = look(state, built, m), cuts = stationsOf(state, S, how, g);
  if (cuts.some((x) => x <= 0 || x >= S.L)) throw no('split-off');
  if (S.W && m.curve.chordCut) throw no('chord-cut');
  return { S, plan: sayCut(how, cuts, S.a, () => planSplit(state, built, S, piecesOf(S.L, cuts, g), locked)) };
}
/** How many pieces a split at every given length would make of those that can be looked at. */
function piecesIn(state, built, locked, ids, how, g) {
  let n = 0;
  for (const m of state.members) if (ids.has(m.id) && !m.joist && !refusal(m, getProfile(m.profile, state.profiles), locked)) n += everyOf(look(state, built, m), how, g).lengths?.length || 0;
  return n;
}

export function splitMembers(tx, ids, how, { gap = 0 } = {}) {
  ids = asOne(tx.s, ids); const g = gapOf(gap), locked = lockedIds(tx.s), built = builtAround(tx.s, withPlates(tx.s, ids)), pieces = [], camber = [];
  let studs = 0;
  if (!['equal', 'every', 'distance', 'point', 'member', 'level', 'grid', 'plane'].includes(how?.kind)) throw no('target');
  if (how.kind === 'every') { const n = piecesIn(tx.s, built, locked, new Set(ids), how, g); if (n > MAX_SPLIT) throw no('split-total', { n, max: MAX_SPLIT }); }
  const r = each(ids.filter((id) => !(how.kind === 'member' && id === how.id && ids.length > 1)), (id) => {
    const { S, plan, own } = splitOne(tx.s, built, locked, id, how, g);
    if (own) return () => { pieces.push(...own.run(tx)); };
    return () => {
      const was = S.m.camber, made = applySplit(tx, S, plan); joinGroupOf(tx.s, id, made);
      pieces.push(...made);
      studs += plan.lost;
      if (plan.camber) camber.push({ id, was, now: plan.camber });
    };
  });
  return { ...r, pieces, studs, camber };
}

/** The place x along S in the model, with the axes of its section there. */
function spotOn(S, x) {
  if (S.W) { const q = S.W.at(x); return { p: q.p, u: q.u, v: q.v }; }
  const g = S.legs && (S.legs.find((l) => x <= l.hi) || S.legs[S.legs.length - 1]), f = g ? g.f : S.f, o = g ? add(g.m.start, mul(f.x, x - g.lo)) : add(S.m.start, mul(f.x, x));
  return { p: add(o, mul(f.v, S.voff)), u: f.u, v: f.v };
}
/**
 * What a split { kind: 'every' } would make of each member: [{ id, total (the length of its steel), lengths (from its start), short (the shortest piece, when it is shorter than the member is deep), start, end (points),
 * rings (the mark of each cut), why (the reason it would be left; '' none), long (it would be left only because it is not longer than one piece), count (how many pieces it adds to those of one split, MAX_SPLIT) }]. It looks at all of them in the model as it is now: where two of them are connected to each other, the split looks at the second after the
 * first one was cut, and what it says counts.
 */
export function splitPreview(state, ids, how, { gap = 0 } = {}) {
  ids = asOne(state, ids); const g = gapOf(gap), locked = lockedIds(state), built = builtAround(state, withPlates(state, ids));
  return ids.map((id) => {
    const out = { id, total: 0, lengths: [], short: 0, start: null, end: null, rings: [], why: '', long: false, count: 0 }, m = state.members.find((x) => x.id === id), prof = m && getProfile(m.profile, state.profiles);
    if (!refusal(m, prof, locked)) { const S = look(state, built, m); Object.assign(out, { count: m.joist ? 0 : everyOf(S, how, g).lengths?.length || 0, total: S.b - S.a, start: spotOn(S, S.a).p, end: spotOn(S, S.b).p }); }
    try {
      const { S } = splitOne(state, built, locked, id, how, g), E = everyOf(S, how, g), least = Math.min(...E.lengths);
      out.lengths = E.lengths; if (least < Math.max(prof.width, prof.depth)) out.short = least;
      out.rings = E.cuts.map((x) => { const q = spotOn(S, x); return cutRing(q.p, q.u, q.v, prof.width, prof.depth); });
    } catch (e) { out.why = e.message; out.long = !!e.long; }
    return out;
  });
}

/** What goes to which piece: { runs, holes: [per piece], conns: [[connection, piece, its end or null]], welded: [[id, piece]], preps }. Throws when a cut goes through something. */
function planSplit(state, built, S, runs, locked) {
  const { m, L } = S, n = runs.length - 1, cutOf = (e, i) => Object.assign(e, { cut: i });   // which of the cuts an error is about (sayCut)
  runs.forEach(([a, b], i) => { if ((i === n ? Math.min(b, S.b) : b) - (i ? a : Math.max(a, S.a)) < MIN_PIECE) throw no('split-short', { min: MIN_PIECE }); });
  /** The one piece a stretch of the member lies on. */
  const on = (lo, hi, why) => { const i = runs.findIndex(([a, b], k) => (k === 0 || lo >= a - 0.01) && (k === n || hi <= b + 0.01)); if (i < 0) throw cutOf(why, runs.findIndex(([, b], k) => k < n && hi > b + 0.01 && lo < runs[k + 1][0] - 0.01)); return i; };
  if (S.legs || (m.outline && !S.own)) handFree(state, m);
  const shapes = S.legs ? runs.map(([a, b], i) => { try { return bentOf(S, a, b); } catch (e) { throw cutOf(e, Math.min(i, n - 1)); } }) : null, outlines = m.outline && !S.own ? runs.map(([a, b], i) => { let o = m.outline; for (const line of [...(i ? [{ n: [-1, 0], c: -a }] : []), ...(i < n ? [{ n: [1, 0], c: b }] : [])]) { const r = clipOutline(o, line); if (r.error) throw cutOf(no(r.error === 'none' ? 'split-short' : 'plate-' + r.error, { min: MIN_PIECE }), line.n[0] < 0 ? i - 1 : i); o = r.outline; } return o; }) : null;
  const holes = runs.map(() => []);
  for (const h of m.holes) { const p = S.a + h.x, i = on(p - reach(h), p + reach(h), no('split-hole')); holes[i].push({ ...h, x: tidy(i && !outlines ? p - runs[i][0] : h.x) }); }
  // slots in the wall go with their piece, as holes do
  const slots = runs.map(() => []);
  for (const c of m.cuts) if (isPartCut(c) && !c.end) { const p = S.a + c.x, i = on(p - c.length / 2, p + c.length / 2, no('split-cope')); slots[i].push({ ...c, x: tidy(i ? p - runs[i][0] : c.x) }); }
  // copes made by connections count too: they are cut in the steel
  for (const c of S.part?.cuts || m.cuts) if ((c.kind === 'cope' || (isPartCut(c) && c.end)) && (c.end === 'start' ? S.a + c.length > runs[0][1] : S.b - c.length < runs[n][0])) throw cutOf(no('split-cope'), c.end === 'start' ? 0 : n - 1);
  const slant = (end) => Math.max(...corners(S.prof).map(([u, v]) => shortAt(S.part, end, u, v)));
  if (S.a + slant('start') > runs[0][1] || S.b - slant('end') < runs[n][0]) throw cutOf(no('split-cope'), S.a + slant('start') > runs[0][1] ? 0 : n - 1);
  const conns = [];
  for (const c of state.connections) {
    if (!membersOf(c).includes(m.id)) continue;
    const r = connRange(state, built, c, S), why = no('split-conn', conn(c));
    conns.push([c, r.end ? (on(r.lo, r.hi, why), r.end === 'start' ? 0 : n) : on(r.lo, r.hi, why)]);
    if (r.end && on(r.lo, r.hi, why) !== (r.end === 'start' ? 0 : n)) throw cutOf(why, r.end === 'start' ? 0 : n - 1);
    if (conns.at(-1)[1]) for (const id of membersOf(c)) { const w = lockedOther(state, locked, id); if (w) throw w; }
  }
  const welded = state.members.filter((w) => w.attach === m.id && !S.own?.has(w.id)).map((w) => { const r = weldedRange(state, w, S); return [w.id, on(r.lo, r.hi, no('split-welded', { name: w.name || w.id }))]; });
  for (const [id, i] of welded) { const w = i ? lockedOther(state, locked, id) : null; if (w) throw w; }
  // welds put in by hand: each stays whole, on the piece it is on; one that has no place now stays with the first
  const hand = (state.welds || []).filter((w) => w.on.includes(m.id)).map((w) => {
    const path = lineIn(w, state, new Map([...(built?.byId || [])].filter(([id]) => id !== m.id))), x = path?.map(S.along);
    const i = x ? on(Math.min(...x), Math.max(...x), no('split-weld', { id: w.id })) : 0, far = i ? w.on.find((id) => id !== m.id) : null, l = far && lockedOther(state, locked, far.split('.')[0]);
    if (l) throw l;
    return [w, i, path];
  });
  const places = studsOf(S), studs = places.length ? runs.map(([a, b], i) => studsOn(S, places, i ? a : S.a, i < n ? b : S.b, a)) : null;   // no room for any: each piece says so as the beam did
  return { runs, shapes, outlines, holes, slots, conns, welded, hand, studs: studs?.map((q) => q.studs), lost: studs ? studsIn(S, places) - studs.reduce((s, q) => s + q.n, 0) : 0, camber: m.camber ? runs.map(([a, b]) => curveOver(m.camber, L, b - a)) : null };
}

function applySplit(tx, S, { runs, shapes, outlines, holes, slots, conns, welded, hand, studs, camber }) {
  const m = S.m, id = m.id, n = runs.length - 1, src = structuredClone({ cuts: m.cuts, preps: m.preps || [] }), P = runs.map(([a, b]) => [a > 0 ? at(m, a) : m.start, b < S.L ? at(m, b) : m.end]), shape = (i) => (outlines ? {} : shapes ? shapes[i] : S.W ? rolledPiece(m, ...runs[i]) : { start: P[i][0], end: P[i][1] });
  if (m.gen) tx.detachMember(id); const was = onPlates(tx, [id]);
  const { id: _id, holes: _h, cuts: _c, preps: _p, gen: _g, locked: _l, ...like } = m; const line = runs.map((_, i) => shape(i));
  const made = [id], beam = (i) => ({ ...(camber ? { camber: camber[i] || null } : {}), ...(studs ? { studs: studs[i] } : {}), ...(m.react ? { react: splitReact(m.react, i === 0, i === n) } : {}) });
  // a plate's edges: 0 and 2 along it, 1 across its end, 3 across its start (plate.js rectOutline)
  const edges = (i) => src.preps.filter((g) => g.edge === 0 || g.edge === 2 || (g.edge === 3 && i === 0) || (g.edge === 1 && i === n));
  /** A plate with an outline of its own is given its piece's; its prepared edges go with it, and an edge the cut made has none. */
  const reshape = (nid, i, own = null) => {
    tx.updateMember(nid, { outline: outlines[i], ...(own ? { holes: own } : {}) }); const p = tx.s.members.find((q) => q.id === nid); if (!p.preps?.length || !p.outline) return;
    const x0 = Math.min(...tessellate(outlines[i].pts).map((q) => q[0])), at = [...(i ? [runs[i][0] - x0] : []), ...(i < n ? [runs[i][1] - x0] : [])], l = p.outline.pts;
    tx.updateMember(nid, { preps: p.preps.filter((g) => !at.some((x) => Math.abs(l[g.edge][0] - x) < 0.01 && Math.abs(l[(g.edge + 1) % l.length][0] - x) < 0.01)) });
  };
  for (let i = 1; i <= n; i++) {
    const nid = tx.addMember({ ...like, ...beam(i), ...line[i] });
    for (const h of holes[i]) tx.addHole(nid, h);
    if (i === n) for (const c of src.cuts) if (c.end === 'end') tx.addCut(nid, c);
    for (const c of slots[i]) tx.addCut(nid, c);
    for (const g of outlines ? src.preps : edges(i)) tx.addPrep(nid, g);
    if (outlines) reshape(nid, i);
    made.push(nid);
  }
  if (outlines) reshape(id, 0, holes[0]); else tx.updateMember(id, { ...line[0], ...beam(0), holes: holes[0], cuts: [...src.cuts.filter((c) => c.end && c.end !== 'end'), ...slots[0]], ...(src.preps.length ? { preps: edges(0) } : {}) });
  for (const [c, i] of conns) if (i) repoint(tx, c, id, made[i]);
  for (const [w, i] of welded) if (i) { const x = tx.s.members.find((q) => q.id === w); tx.setAttach([w], made[i], x.weld || 0); }
  tx.putWelds(hand.map(([w, i, path]) => moveWeld(tx, w, id, made[i], path)));
  const pieceAt = (x) => { let best = 0, d = Infinity; runs.forEach(([a, b], i) => { const e = Math.max(a - x, x - b, 0); if (e < d - EPS) { d = e; best = i; } }); return best; };
  putOnPlates(tx, was, { to: (_, p) => (p ? made[pieceAt(S.along(p))] : made) });
  const q = tx.s.weldQc?.asm?.[id];
  if (q) tx.setWeldOverrides(made.slice(1).map((k) => ({ scope: 'asm', id: k })), q);
  withAnalysis(tx, (A) => {
    const last = made[n];
    mapLoads(A, (l) => {
      if (l.type === 'total' && l.members.includes(id)) {
        if (l.share !== 'equal') return [{ ...l, members: [...l.members, ...made.slice(1)] }];   // by length: the pieces carry what the member did
        const rest = l.members.filter((k) => k !== id), k = l.members.length;   // in equal shares: the pieces have the member's one share between them
        return [...(rest.length ? [{ ...l, members: rest, F: l.F * (k - 1) / k }] : []), { ...l, members: [...made], F: l.F / k, share: 'length' }];
      }
      if (l.member !== id) return [l];
      if (l.type === 'point') { const i = pieceAt(l.a), [a, b] = runs[i]; return [{ ...l, member: made[i], a: tidy(Math.min(Math.max(l.a - a, 0), l.a > S.L ? Infinity : b - a)) }]; }
      return runs.flatMap(([a, b], i) => { const c = clipLoad(l, S.L, a, b); return c ? [{ ...c, member: made[i] }] : []; });
    });
    for (const e of A.ends || []) if (e.member === id && e.end === 'end') e.member = last;
    for (const x of bound(A)) if (midOn(x, id)) { const i = pieceAt(x.on.a), [a, b] = runs[i]; x.on = { member: made[i], a: tidy(Math.min(Math.max(x.on.a - a, 0), x.on.a > S.L ? Infinity : b - a)) }; } else if (x.on.member === id && x.on.end === 'end') x.on.member = last;
    if (A.leave?.includes(id)) A.leave = [...new Set([...A.leave, ...made])];
    // where the rule for free ends is a pin, a member cut in two would fold at the cut: the cut ends are held rigid, as the member was
    const rule = m.type === 'beam' ? A.beamEnds : m.type === 'brace' ? A.braces : 'rigid', touch = runs.every(([a], i) => !i || a - runs[i - 1][1] <= TOL);
    if (rule === 'pinned' && touch && A.ends) for (let i = 0; i < n; i++) A.ends.push({ member: made[i], end: 'end', kind: 'rigid' }, { member: made[i + 1], end: 'start', kind: 'rigid' });
    const o = A.design?.overrides;
    if (o?.[id]) for (const k of made.slice(1)) o[k] = { ...o[id] };
  });
  return made;
}
/** A weld put in by hand on member `was`, now on member `id`: at the same place in the model. */
function moveWeld(tx, w, was, id, path) {
  const on = w.on.map((k) => (k === was ? id : k)), m = tx.s.members.find((q) => q.id === id);
  return { ...w, on, at: w.at.part !== was ? w.at : path ? reseat(w, bare(m, tx.s.profiles), path, m) : { ...w.at, part: id } };
}
/** A connection's member `was` is now `id`. */
function repoint(tx, c, was, id) {
  const x = tx.s.connections.find((q) => q.id === c.id);
  const to = (k) => (k === was ? id : k), extra = mapExtra(x, { member: to });
  kindAsk(x, 'mapMembers', x, to);
  if (x.extra) tx.setConnFields(x.id, { extra });
  tx.s.connections = [...tx.s.connections];   // the tables of taken ends are made again (model.js _conTable)
  return x;
}

// ---- join ----

export function joinMembers(tx, ids) {
  const list = asOne(tx.s, ids), grouped = new Map(list.flatMap((id) => { const g = groupIdOf(tx.s, id); return g ? [[id, g]] : []; })), r = joinAll(tx, list);
  if (grouped.size && !grouped.has(r.id)) { const g = [...grouped.values()][0], B = builtupOf(tx.s, r.id); putInGroup(tx.s, g, (B ? [B.web.id, B.bottom.id, B.top.id] : [r.id]).filter((id) => !groupIdOf(tx.s, id))); }   // the piece that stays was in no group: it takes the one of the first of the others that is in one
  return r;
}
function joinAll(tx, list) {
  if (list.length < 2) throw no('join-two');
  // along the first one's line, so that each meets the one before
  const first = tx.s.members.find((m) => m.id === list[0]), x = first && frame(first.start, first.end).x, key = (m) => dot(add(m.start, m.end), x);
  const own = joinPlates(tx, list); if (own) return own;
  const order = list.map((id) => tx.s.members.find((m) => m.id === id));
  if (order.some((m) => !m)) throw new Error(t('model.err.member-gone'));
  order.sort((p, q) => key(p) - key(q) || list.indexOf(p.id) - list.indexOf(q.id));
  let keep = order[0].id, splices = 0;
  const out = new Set(tx.s.analysis?.leave || []), back = order.filter((m) => out.has(m.id)).length;      // joined with one that is in the analysis, a member left out of it is in it again
  const bent = order.filter((m) => m.camber).map((m) => ({ c: m.camber, l: len(sub(m.end, m.start)) })), had = bent.map((q) => q.c);
  if (order.some(isRolled)) {   // there is no one line to put them in order by: each time the one that is nearest to an end of what is joined already
    const ends = (m) => [m.start, m.end], near = (m) => { const K = tx.s.members.find((q) => q.id === keep); return Math.min(...ends(K).flatMap((p) => ends(m).map((q) => len(sub(p, q))))); }, left = order.slice(1);
    while (left.length) { const m = left.reduce((b, q) => (near(q) < near(b) ? q : b)); left.splice(left.indexOf(m), 1); splices += joinTwo(tx, keep, m.id); }
  } else for (const m of order.slice(1)) splices += joinTwo(tx, keep, m.id);
  if (bent.length) {   // worked out once from all the pieces: pair after pair, what each rounding leaves grows with the length
    const m = tx.s.members.find((q) => q.id === keep), k = len(sub(m.end, m.start)) ** 2 / bent.reduce((s, q) => s + q.l ** 2, 0), c = bent.reduce((s, q) => s + q.c, 0) * k;
    tx.updateMember(keep, { camber: wholeCamber(c, 0.0005 * bent.length * k) });
  }
  const now = tx.s.members.find((m) => m.id === keep).camber;
  return { id: keep, joined: order.length, splices, back: tx.s.analysis?.leave?.includes(keep) ? 0 : back, camber: had.length ? [{ id: keep, was: had[0], now: [now] }] : [] };
}

/** Built-up beams, bent plates and plates with an outline: one after another, each time one that meets what is joined already. Null: these are none of them. */
function joinPlates(tx, list) {
  const of = (id) => tx.s.members.find((m) => m.id === id), all = list.map(of), locked = lockedIds(tx.s); if (all.some((m) => !m)) throw new Error(t('model.err.member-gone'));
  const kind = (m) => (m.builtup ? 'builtup' : m.bends ? 'bent' : m.outline ? 'shaped' : '');
  if (!all.some(kind)) return null;
  const K = all.some((m) => kind(m) === 'builtup') ? 'builtup' : all.some((m) => kind(m) === 'bent') ? 'bent' : 'shaped'; if (K === 'builtup' ? all.some((m) => !m.builtup) : all.some((m) => m.type !== 'plate' || m.builtup)) throw no('join-kinds'); if (K === 'bent' && all.some((m) => m.outline)) throw no('join-kinds');
  let keep = list[0]; const left = list.slice(1);
  while (left.length) {
    let done = null, first = null;
    for (const id of left) { try { keep = K === 'builtup' ? joinBuiltup(tx, KIT, keep, id, locked) : joinFlat(tx, keep, id, locked, K); done = id; break; } catch (e) { if (!e.join) throw e; first ||= e; } }
    if (!done) throw first; left.splice(left.indexOf(done), 1);
  }
  return { id: keep, joined: list.length, splices: 0, camber: [] };
}
/** The plate b becomes part of the plate a: strips with bends, or one outline. */
function joinFlat(tx, aId, bId, locked, K) {
  const st = tx.s, [A, B] = [aId, bId].map((id) => { const m = st.members.find((q) => q.id === id), prof = getProfile(m.profile, st.profiles), bad = refusal(m, prof, locked, true); if (bad) throw bad; if (prof.kind !== 'PL') throw no('join-kinds'); if (m.cuts.length) throw no('join-cut'); handFree(st, m); const f = frame(m.start, m.end, m.rotation), voff = voffFor(m.position, prof.depth); return { m, f, prof, t: prof.t, w: prof.b, L: f.len, voff, legs: legsOf(m, m.bends || [], prof.t, voff) }; }), a = A.m, b = B.m;
  if (Math.abs(A.t - B.t) > 0.001 || (K === 'bent' && Math.abs(A.w - B.w) > 0.01)) throw no('join-profile');
  if (a.material.toUpperCase() !== b.material.toUpperCase()) throw no('join-material'); if ((a.finish || '').toUpperCase() !== (b.finish || '').toUpperCase()) throw no('join-finish'); if ((a.phase || 1) !== (b.phase || 1)) throw no('join-phase');
  if ((a.attach || null) !== (b.attach || null) && b.attach !== a.id && a.attach !== b.id) throw no('join-asm');
  if (K === 'shaped' && (a.preps?.length || b.preps?.length)) throw no('join-prepped');
  const c = st.connections.find((q) => membersOf(q).some((id) => id === a.id || id === b.id)); if (c) throw no('join-conn-any', conn(c));
  let J; try { J = K === 'bent' ? joinBent(A, B) : joinShaped(A, B); } catch (e) { throw e.key ? Object.assign(no(e.key), { join: true }) : e; }
  const more = b.holes.map(({ id: _i, ...h }) => J.place(h)); if (a.holes.length + more.length > MAX_HOLES) throw no('holes-max', { max: MAX_HOLES });
  const guests = st.members.filter((w) => w.attach === b.id && w.id !== a.id); for (const w of guests) { const l = lockedOther(st, locked, w.id); if (l) throw l; }
  for (const m of [a, b]) if (m.gen) tx.detachMember(m.id); const was = onPlates(tx, [a.id, b.id]);
  if (a.attach === b.id) tx.setAttach([a.id], b.attach || null, b.weld || 0);
  for (const w of guests) tx.setAttach([w.id], a.id, w.weld || 0);
  if (K === 'bent') { tx.updateMember(a.id, { start: J.start, end: J.end, rotation: J.rotation, bends: J.bends, holes: a.holes.map(J.own), preps: J.preps.map(({ id: _i, ...g }) => g) }); for (const g of tx.s.members.find((m) => m.id === a.id).preps || []) if (!g.id) g.id = tx.nextId('g'); for (const h of more) tx.addHole(a.id, h); }
  else tx.updateMember(a.id, { outline: J.outline, holes: [...a.holes, ...more.map((h) => ({ ...h, id: tx.nextId('h') }))] });
  if (!a.name && b.name) tx.updateMember(a.id, { name: b.name });
  putOnPlates(tx, was, { to: () => a.id });
  tx.removeMembers([b.id]); return a.id;
}
export function foldAlong(tx, id) {
  const m = tx.s.members.find((q) => q.id === id), prof = m && getProfile(m.profile, tx.s.profiles), bad = refusal(m, prof, lockedIds(tx.s), true); if (bad) throw bad;
  if (m.type !== 'plate' || prof.kind !== 'PL' || m.outline || m.bends || m.cuts.length) throw no('fold-flat'); handFree(tx.s, m);
  const c = tx.s.connections.find((q) => membersOf(q).includes(id)); if (c) throw no('join-conn-any', conn(c));
  const L = Math.round(len(sub(m.end, m.start)) * 100) / 100; if (!getProfile('PL' + prof.t + 'x' + L, tx.s.profiles)) throw no('fold-long'); if (m.gen) tx.detachMember(id);
  const was = onPlates(tx, [id]); tx.updateMember(id, crosswise(m, L, prof.b, prof.t)); putOnPlates(tx, was, { to: () => id });
}
const KIT = { look, reachOf, planTrim, planSplit, stationsOf, sayCut, piecesOf, repoint, no, conn, endOf, MIN_PIECE };

const S2 = (S) => !!S.W;
/** The two ends of a rolled member and another that are nearest each other: which, how far apart, and the direction and section of each there. */
function meetEnds(A, B) {
  for (const S of [A, B]) { if (S.m.curve?.chordCut) throw no('chord-cut'); if (!S.W && S.voff) throw no('join-middle'); }
  const at2 = (S, e) => { const W = S.W || lookOn(S.m).W, q = W.at(e === 'start' ? 0 : W.dev); return { p: q.p, f: { x: q.x, u: q.u, v: q.v } }; };
  let best = null;
  for (const eA of ['start', 'end']) for (const eB of ['start', 'end']) { const p = at2(A, eA), q = at2(B, eB), d = sub(q.p, p.p), l = len(d); if (!best || l < best.l) best = { eA, eB, l, fA: p.f, fB: q.f, sx: eA === eB ? -1 : 1, apart: l < TOL ? l : dot(d, p.f.x) * (eA === 'end' ? 1 : -1) }; }
  return best;
}
/** b becomes part of a. Returns how many splices between them went. */
function joinTwo(tx, aId, bId) {
  const state = tx.s, locked = lockedIds(state), A0 = state.members.find((m) => m.id === aId), B0 = state.members.find((m) => m.id === bId);
  for (const m of [A0, B0]) { const why = refusal(m, m && getProfile(m.profile, state.profiles), locked, true); if (why) throw why; if (m.joist) throw no('joist'); }
  const built = builtAround(state, [aId, bId]), A = look(state, built, A0), B = look(state, built, B0), a = A.m, b = B.m;
  if (a.type !== b.type || a.profile.toUpperCase() !== b.profile.toUpperCase()) throw no('join-profile');
  if (a.material.toUpperCase() !== b.material.toUpperCase()) throw no('join-material');
  if ((a.finish || '').toUpperCase() !== (b.finish || '').toUpperCase()) throw no('join-finish');
  if ((a.phase || 1) !== (b.phase || 1)) throw no('join-phase');
  const J = S2(A) || S2(B) ? meetEnds(A, B) : null, sx = J ? J.sx : Math.sign(dot(A.f.x, B.f.x)), along = (p) => dot(sub(p, a.start), A.f.x), off = (p) => len(sub(sub(p, a.start), mul(A.f.x, along(p))));
  let eA = J?.eA || null, eB = J?.eB || null, apart = J ? J.apart : Infinity;
  if (!J) {
    if (Math.abs(dot(A.f.x, B.f.x)) < 0.9999 || off(b.start) > TOL || off(b.end) > TOL) throw no('join-line');
    for (const p of ['start', 'end']) for (const q of ['start', 'end']) {
      const out = p === 'end' ? 1 : -1, d = out * (along(b[q]) - along(a[p])), beyond = out * (along(b[other(q)]) - along(b[q]));
      if (beyond > 0 && Math.abs(d) < Math.abs(apart)) [eA, eB, apart] = [p, q, d];
    }
  }
  if (!eA || apart > JOIN_GAP || apart < -TOL) throw no('join-apart', { max: JOIN_GAP });
  const { su, sv } = J ? sameSection({ ...A, f: J.fA }, { ...B, f: J.fB }) : sameSection(A, B), R = J ? joined(a, b, eA, eB, su, sv) : null;
  if (R?.why) throw no(R.why);
  if ((a.attach || null) !== (b.attach || null) && b.attach !== a.id && a.attach !== b.id) throw no('join-asm');
  // the joint itself: only the splice between the two may be there
  const splices = [], moves = [];
  for (const c of state.connections) {
    const mine = membersOf(c), hasA = mine.includes(a.id), hasB = mine.includes(b.id);
    if (hasA && hasB) { if (!kindHas(c, 'joins')) throw no('join-conn', conn(c)); splices.push(c.id); continue; }
    if (hasA && endOf(state, c, a.id) === eA) throw no('join-conn', conn(c));
    if (!hasB) continue;
    const e = endOf(state, c, b.id);
    if (e === eB) throw no('join-conn', conn(c));
    const then = structuredClone(c), has = new Set(state.connections.flatMap((x) => (x === c ? [] : kindAsk(x, 'takes', x) || [])));
    kindAsk(then, 'mapMembers', then, (k) => (k === b.id ? a.id : k)); if (e) kindAsk(then, 'setEnd', then, a.id, eA);
    if ((kindAsk(then, 'takes', then) || []).some((k) => has.has(k))) throw no('join-conn', conn(c));   // both pieces have the same one on them
    for (const id of mine) { const w = lockedOther(state, locked, id); if (w) throw w; }
    moves.push([c, e]);
  }
  for (const [S, e] of [[A, eA], [B, eB]]) if (S.m.cuts.some((c) => c.end === e)) throw no('join-cut');
  const start = eA === 'end' ? a.start : b[other(eB)], end = eA === 'end' ? b[other(eB)] : a.end, zero = J ? 0 : along(start), L = J ? A.L + B.L + R.gap : along(end) - zero, b0 = J && (eA === 'end' ? A.L + R.gap : 0);
  const shiftA = J ? (eA === 'end' ? 0 : B.L + R.gap) : -zero, fromB = J ? 0 : along(b.start) - zero, toB = J ? (x) => b0 + (sx > 0 ? x : B.L - x) : (x) => fromB + sx * x;   // a place along b, along the joined line. Worked out now: `along` reads the line of a, which is another one once a is changed
  const newA = eA === 'end' ? A.a : eB === 'end' ? B.a : B.L - B.b;     // how far the steel starts behind the line, as at that end now
  const holes = a.holes.map((h) => ({ ...h, x: tidy(shiftA + A.a + h.x - newA) }));
  const turnA = (s) => (s.a === undefined ? s : { ...s, a: (180 - s.a) % 180 });
  for (const h of b.holes) {
    const k = { ...h, x: tidy(toB(B.a + h.x) - newA) }, across = h.face === 'web' ? sv : su, through = h.face === 'web' ? su : sv;
    k.y = tidy(across * h.y);
    if (through < 0) { if (h.face === 'top' || h.face === 'bottom') k.face = h.face === 'top' ? 'bottom' : 'top'; if (h.wall) k.wall = -h.wall; if (h.cone) k.cone = { ...h.cone, side: h.cone.side === 'far' ? 'near' : 'far' }; }
    if (h.slot && sx * across < 0) k.slot = turnA(h.slot);
    holes.push(k);
  }
  if (holes.length > MAX_HOLES) throw no('holes-max', { max: MAX_HOLES });
  const cutsB = b.cuts.map((c) => {
    if (c.kind === 'saddle' && (sx < 0 || su < 0)) throw no('join-saddle');
    if (isPartCut(c)) { const k = turnPartCut(c, { L: B.b - B.a, rev: sx < 0, fu: su < 0, fv: sv < 0 }); return k.end ? { ...k, end: eA } : { ...k, x: tidy(toB(B.a + c.x) - newA) }; }
    const k = { ...c, end: eA };
    if (c.side && sv < 0) k.side = c.side === 'top' ? 'bottom' : 'top';
    if (c.kind === 'skew') { k.web = sv * c.web || 0; k.flange = su * c.flange || 0; }
    return k;
  });
  const preps = joinPreps(a, b, eA, eB, su, sv), weldedOn = state.members.filter((w) => w.attach === b.id && w.id !== a.id).map((w) => [w.id, w.weld || 0]);
  for (const [id] of weldedOn) { const w = lockedOther(state, locked, id); if (w) throw w; }
  const qa = state.weldQc?.asm?.[a.id], qb = state.weldQc?.asm?.[b.id];   // what is said of their welds: one of them may say nothing, but not the opposite
  if (qa && qb && (Object.keys(qb).some((k) => qa[k] && qb[k] && qa[k] !== qb[k]) || fillsClash(qa, qb))) throw no('join-weld');
  const beam = {};
  if (a.camber || b.camber) {   // one curve, or it is not said which the joined beam has; a piece too short to have a camber of its own agrees with any
    const [S, T] = (a.camber || 0) * B.L ** 2 >= (b.camber || 0) * A.L ** 2 ? [A, B] : [B, A], c = S.m.camber * (L / S.L) ** 2;
    if (Math.abs(S.m.camber * (T.L / S.L) ** 2 - (T.m.camber || 0)) > (T.m.camber ? 0.15 : 0.5) || c > CAMBER_MAX) throw no('join-camber');
    beam.camber = wholeCamber(c);
  }
  if (a.studs || b.studs) {
    const same = (s) => [s.d, s.length, s.rows, s.gage, s.where, s.slab, !!s.clear].join();
    if (a.studs && b.studs && (same(a.studs) !== same(b.studs) || (a.studs.mode === STUD_RIBS) !== (b.studs.mode === STUD_RIBS))) throw no('join-studs');
    const all = [...studsOf(A).map((q) => ({ ...q, x: shiftA + q.x - newA })), ...studsOf(B).map((q) => ({ ...turnPlace(q, sx, su), x: toB(q.x) - newA }))].sort((p, q) => p.x - q.x), xs = all.map((q) => q.x), steel = L - newA - (eA === 'end' ? (eB === 'end' ? B.a : B.L - B.b) : A.L - A.b);
    if (xs.length && !(beam.studs = studsAt(a.studs && b.studs && a.studs.mode !== b.studs.mode ? { ...a.studs, mode: 'zones' } : a.studs || b.studs, xs, steel, all, newA))) throw no('studs-fit');
    if (!xs.length) beam.studs = a.studs || b.studs; else if (a.studs?.want && b.studs?.want && beam.studs.mode === STUD_RIBS) beam.studs.want = a.studs.want + b.studs.want;
  }
  if (a.react || b.react) { const A1 = [a.react, other(eA)], B1 = [b.react, other(eB)], r = eA === 'end' ? joinReact(A1, B1) : joinReact(B1, A1); if (r === undefined) throw no('join-react'); beam.react = r; }   // of the two ends that are left
  const ends = (m) => ({ id: m.id, start: [...m.start], end: [...m.end] }), loadsOf = joinLoads(state.analysis, ends(a), ends(b), A.L, B.L, shiftA, toB, L, apart, { x: sx, y: su, z: sv });

  const between = (w) => w.on.includes(a.id) && w.on.includes(b.id), hand = (state.welds || []).filter((w) => w.on.some((id) => id === a.id || id === b.id)), lines = new Map(hand.map((w) => [w.id, lineIn(w, state)]));
  for (const w of hand) if (w.on.includes(b.id) && !between(w)) { const l = lockedOther(state, locked, w.on.find((id) => id !== b.id).split('.')[0]); if (l) throw l; }

  // nothing is in doubt: change it
  for (const m of [a, b]) if (m.gen) tx.detachMember(m.id);
  const name = a.name || b.name, was = onPlates(tx, [a.id, b.id]);
  if (a.attach === b.id) { const m = b.attach || null; tx.setAttach([a.id], m, m ? b.weld || 0 : 0); }
  for (const [w, size_] of weldedOn) tx.setAttach([w], a.id, size_);
  tx.updateMember(a.id, { ...(R ? { start: R.start, end: R.end, rotation: R.rotation, curve: R.curve, position: 'middle' } : { start, end }), name, ...beam, holes: holes.slice(0, a.holes.length), ...(a.cuts.some((c) => isPartCut(c) && !c.end) ? { cuts: a.cuts.map((c) => (isPartCut(c) && !c.end ? { ...c, x: tidy(shiftA + A.a + c.x - newA) } : c)) } : {}), ...(preps ? { preps } : {}) });
  for (const h of holes.slice(a.holes.length)) tx.addHole(a.id, h);
  for (const c of cutsB) tx.addCut(a.id, c);
  if (preps) for (const g of a.preps || []) if (!g.id) g.id = tx.nextId('g');
  tx.removeConnections(splices);
  for (const [c, e] of moves) { const x = repoint(tx, c, b.id, a.id); if (e) kindAsk(x, 'setEnd', x, a.id, eA); }
  putOnPlates(tx, was, { to: () => a.id });
  tx.removeWelds(hand.filter(between).map((w) => w.id));   // the joint itself is gone
  tx.putWelds(hand.filter((w) => !between(w)).map((w) => moveWeld(tx, w, w.on.includes(b.id) ? b.id : a.id, a.id, lines.get(w.id))));
  tx.removeMembers([b.id]);
  if (loadsOf) withAnalysis(tx, loadsOf);
  if (qb) tx.setWeldOverride('asm', a.id, { ...qb, ...Object.fromEntries(Object.entries(qa || {}).filter(([, v]) => v)) });
  if (qb) tx.setWeldOverride('asm', b.id, Object.fromEntries(Object.keys(qb).map((k) => [k, ''])));
  return splices.length;
}

/** Is b's section the same steel as a's, on the same line? → how b's u and v run in a's (±1). An I-shape drawn from the other end is; a channel is not until it is turned. */
function sameSection(A, B) {
  const su = Math.round(dot(A.f.u, B.f.u)), sv = Math.round(dot(A.f.v, B.f.v)), all = (S, U, V) => S.prof.loops.flatMap((l) => l.map(([u, v]) => { const w = add(mul(S.f.u, u), mul(S.f.v, v + S.voff)); return [dot(w, U), dot(w, V)]; }));
  if (!su || !sv || Math.abs(dot(A.f.v, B.f.v)) < 0.9999) throw no('join-turned');
  const P = all(A, A.f.u, A.f.v), Q = all(B, A.f.u, A.f.v);
  if (P.length !== Q.length || !Q.every((q) => P.some((p) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.5))) throw no('join-turned');
  return { su, sv };
}
/** The edge preparations of two plates made one: the long edges must agree, the edges at the joint are gone. Undefined when there are none. */
function joinPreps(a, b, eA, eB, su, sv) {
  if (!a.preps?.length && !b.preps?.length) return undefined;
  const turned = (b.preps || []).map((g) => ({ ...g, edge: g.edge === 0 || g.edge === 2 ? (su < 0 ? 2 - g.edge : g.edge) : g.edge, side: sv < 0 ? (g.side === 'far' ? 'near' : 'far') : g.side }));
  const long = (list, e) => { const g = list.find((q) => q.edge === e); return g ? [g.type, g.angle, g.land, g.gap, g.side].join() : ''; }, edge = (end) => (end === 'end' ? 1 : 3);
  for (const e of [0, 2]) if (long(a.preps || [], e) !== long(turned, e)) throw no('join-preps');
  const { ...far } = turned.find((g) => g.edge === edge(other(eB))) || {};
  delete far.id;
  return [...(a.preps || []).filter((g) => g.edge !== edge(eA)), ...(far.type ? [{ ...far, edge: edge(eA) }] : [])];
}
/** The change to the frame analysis when b is joined to a, or null without one. Throws when a total load names only one of the two. */
function joinLoads(analysis, a, b, LA, LB, shiftA, toB, L, apart, sign) {
  if (!analysis) return null;
  for (const c of analysis.cases || []) for (const l of c.loads) if (l.type === 'total' && l.members.includes(a.id) !== l.members.includes(b.id)) throw no('join-total');
  return (An) => {
    const joint = shiftA ? shiftA : LA;   // where a ends at the joint, on the joined line
    mapLoads(An, (l) => {
      if (l.type === 'total' && l.members.includes(b.id)) {
        const rest = l.members.filter((k) => k !== b.id), n = l.members.length;
        if (l.share !== 'equal') return [{ ...l, members: rest }];
        const others = rest.filter((k) => k !== a.id);   // the two shares stay on the joined member
        return [...(others.length ? [{ ...l, members: others, F: l.F * (n - 2) / n }] : []), { ...l, members: [a.id], F: l.F * 2 / n }];
      }
      if (l.member !== a.id && l.member !== b.id) return [l];
      const onB = l.member === b.id, k = onB ? sign[l.dir] ?? 1 : 1, place = onB ? toB : (x) => shiftA + x;   // a member's own axes turn with it
      if (l.type === 'point') return [{ ...l, member: a.id, P: k * l.P, a: tidy(Math.max(0, place(l.a))) }];
      const from = place(l.a ?? 0), to = place(l.b ?? (onB ? LB : LA)), w = k * l.w, w2 = k * (l.w2 ?? l.w), [lo, hi, p, q] = from <= to ? [from, to, w, w2] : [to, from, w2, w];
      return [{ ...l, member: a.id, a: tidy(Math.max(0, lo)), b: tidy(hi), w: p, w2: q }];
    });
    // a load that ran on over the joint is one again
    const meets_ = (x) => x >= Math.min(joint, joint - apart) - TOL && x <= Math.max(joint, joint + apart) + TOL;
    for (const c of An.cases || []) {
      const mine = c.loads.filter((l) => l.type === 'udl' && l.member === a.id);
      for (const l of mine) {
        if (!c.loads.includes(l)) continue;
        const slope = (l.w2 - l.w) / (l.b - l.a);
        const nxt = mine.find((q) => q !== l && c.loads.includes(q) && q.dir === l.dir && meets_(l.b) && meets_(q.a) && q.a >= l.b - TOL && Math.abs(q.w - l.w2 - slope * (q.a - l.b)) < 1e-4 && Math.abs((q.w2 - q.w) / (q.b - q.a) - slope) < 1e-6);
        if (nxt) { l.b = nxt.b; l.w2 = nxt.w2; c.loads.splice(c.loads.indexOf(nxt), 1); }
      }
      for (const l of mine) { if (Math.abs(l.w2 - l.w) < 1e-12) delete l.w2; if (l.a < 0.01 && l.b > L - 0.01) { delete l.a; delete l.b; } }
    }
    const eA = shiftA ? 'start' : 'end', eB = Math.abs(toB(0) - joint) <= Math.abs(toB(LB) - joint) ? 'start' : 'end';
    An.ends = (An.ends || []).filter((e) => !(e.member === a.id && e.end === eA) && !(e.member === b.id && e.end === eB));
    for (const e of An.ends) if (e.member === b.id) { e.member = a.id; e.end = eA; }
    for (const x of bound(An)) {
      const m = x.on.member === a.id ? a : x.on.member === b.id ? b : null;
      if (!m) continue;
      if (x.on.a !== undefined) { x.on = { member: a.id, a: tidy(Math.max(0, m === b ? toB(x.on.a) : shiftA + x.on.a)) }; continue; }
      if (x.fix && x.on.end === (m === a ? eA : eB) && (x.k || x.fix.some(Boolean))) { x.at = [...m[x.on.end]]; x.on = { member: a.id, a: tidy(m === a ? joint : toB(eB === 'start' ? 0 : LB)) }; continue; }      // a support at the joint is in the middle of the joined one now
      if (x.on.end === (m === a ? eA : eB)) { x.at = [...m[x.on.end]]; delete x.on; } else if (m === b) x.on = { member: a.id, end: eA };   // one at the joint stays at that place
    }
    if (An.leave) { const both = An.leave.includes(a.id) && An.leave.includes(b.id); An.leave = An.leave.filter((k) => k !== b.id && (both || k !== a.id)); if (!An.leave.length) delete An.leave; }      // out only when both were
    const o = An.design?.overrides;
    if (o?.[b.id]) { o[a.id] = { ...o[b.id], ...o[a.id] }; delete o[b.id]; }
  };
}

// ---- an array of holes ----

/** The room a hole has across a face: [least, most] of its edges' y, and what it must stay clear of in the middle (a web's thickness). */
function faceRoom(p, face) {
  if (face === 'plate') return { lo: -p.b / 2, hi: p.b / 2, mid: 0 };
  const half = (face === 'web' ? p.depth : p.width) / 2;
  if (p.kind === 'I') return face === 'web' ? { lo: -half + p.tf, hi: half - p.tf, mid: 0 } : { lo: -half, hi: half, mid: p.tw / 2 };
  if (p.kind === 'C') return face === 'web' ? { lo: -half + p.tf, hi: half - p.tf, mid: 0 } : { lo: -half + p.tw, hi: half, mid: 0 };
  if (p.kind === 'T') return face === 'web' ? { lo: -half, hi: half - p.tf, mid: 0 } : { lo: -half, hi: half, mid: p.tw / 2 };   // web: the stem, down to its tip
  if (isBent(p)) {   // the flats, clear of the bends
    const bend = p.t + p.ri, lip = p.c > 0 ? bend : 0;
    if (face === 'web') return { lo: -half + bend, hi: half - bend, mid: 0 };
    if (p.kind === 'LC') return { lo: -half + bend, hi: half - lip, mid: 0 };
    return face === 'top' ? { lo: -half + lip, hi: p.t / 2 - bend, mid: 0 } : { lo: bend - p.t / 2, hi: half - lip, mid: 0 };   // a Z's top flange runs to -u, its bottom one to +u
  }
  if (p.kind === 'L') return { lo: -half + p.t, hi: half, mid: 0 };
  return { lo: -half, hi: half, mid: 0 };
}
/** The middle of a face in a hole's y: 0, but on a Z's flanges, which run from the web to one side only (0 is the web's middle there). */
export function faceMiddle(prof, face) { if (prof?.kind !== 'Z' || (face !== 'top' && face !== 'bottom')) return 0; const r = faceRoom(prof, face); const y = (r.lo + r.hi) / 2; return Math.sign(y) * Math.round(Math.abs(y) * 10) / 10; }
/** The places of a pattern on a part of length L: [{ x, y }], columns along it, rows across, centered on y. */
export function holePlaces(p, L) {
  const w = (p.cols - 1) * p.pitch, x0 = p.from === 'end' ? L - p.x - w : p.from === 'middle' ? L / 2 + p.x - w / 2 : p.x, out = [];
  for (let i = 0; i < p.cols; i++) for (let k = 0; k < p.rows; k++) out.push({ x: tidy(x0 + i * p.pitch), y: tidy(p.y + (k - (p.rows - 1) / 2) * p.gauge) });
  return out;
}
/** Is all of a hole on the part's steel, clear of its copes and of an end cut at an angle? */
function onSteel(part, prof, h) {
  const r = reach(h);
  for (const end of ['start', 'end']) {
    const e = end === 'start' ? h.x - r : part.length - h.x - r;   // from the square end to the hole's near side
    if (e < shortOver((u, v) => shortAt(part, end, u, v), prof, h)[1]) return false;
    if (slotsOf(part).length) { const at = holeSpot(prof, h); if ((!h.wall || h.wall * at.u >= 0) && [[0, 0], [r, 0], [-r, 0]].some(([k]) => inSlot(part, h.x + k, h.face === 'web' ? (h.wall || 1) * prof.width / 2.02 : at.u, h.face === 'web' ? at.v : (h.face === 'top' ? 1 : -1) * prof.depth / 2.02))) return false; }
    for (const c of part.cuts || []) {
      if (c.kind !== 'cope' || c.end !== end || e >= c.length) continue;
      if (h.face !== 'web') { if (h.face === c.side) return false; continue; }
      const deep = Math.max(copeDepthAt(c, Math.max(0, e)), copeDepthAt(c, Math.min(c.length, e + 2 * r)));
      if ((c.side === 'top' ? prof.depth / 2 - h.y : prof.depth / 2 + h.y) - across(h) < deep) return false;
    }
  }
  return true;
}
/** Do two holes of one face run into each other? Each is a line (a slot's, or a point) with its radius round it. */
function touching(g, h) {
  const line = (q) => { const a = (q.slot?.a || 0) * Math.PI / 180, k = (q.slot?.run || 0) / 2; return [[q.x - k * Math.cos(a), q.y - k * Math.sin(a)], [q.x + k * Math.cos(a), q.y + k * Math.sin(a)]]; };
  const [a, b] = line(g), [c, d] = line(h), side = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return true;
  const off = (p, [q, r]) => { const v = [r[0] - q[0], r[1] - q[1]], l = v[0] ** 2 + v[1] ** 2, k = l ? Math.max(0, Math.min(1, ((p[0] - q[0]) * v[0] + (p[1] - q[1]) * v[1]) / l)) : 0; return Math.hypot(p[0] - q[0] - k * v[0], p[1] - q[1] - k * v[1]); };
  return Math.min(off(a, [c, d]), off(b, [c, d]), off(c, [a, b]), off(d, [a, b])) < (Math.max(g.d, g.cone?.D || 0) + h.d) / 2 - 1e-6;
}
export function addHoleArray(tx, ids, pattern) {
  const num = (k, d) => { const v = Number(pattern[k] ?? d); if (!Number.isFinite(v)) throw no('holes-values'); return v; };
  const p = { face: pattern.face || 'auto', from: pattern.from || 'start', x: num('x', 100), y: pattern.y === undefined || pattern.y === null ? null : num('y'), cols: num('cols', 1), rows: num('rows', 1), pitch: num('pitch', 0), gauge: num('gauge', 0), d: num('d', 22) };
  const slot = pattern.slot && Number(pattern.slot.run) > 0 ? { run: Number(pattern.slot.run), a: Number(pattern.slot.a) || 0 } : null, h0 = { d: p.d, slot }, along = reach(h0), wide = across(h0);
  if (![p.cols, p.rows].every((n) => Number.isInteger(n) && n >= 1) || p.cols * p.rows > MAX_HOLES) throw no('holes-count', { max: MAX_HOLES });
  if (!(p.d > 0 && p.d <= 200)) throw no('holes-values');
  if ((p.cols > 1 && p.pitch <= 2 * along) || (p.rows > 1 && p.gauge <= 2 * wide)) throw no('holes-pitch');
  const locked = lockedIds(tx.s), built = builtAround(tx.s, ids);
  let holes = 0, there = 0;
  const r = each(ids, (id) => {
    const m = tx.s.members.find((x) => x.id === id), prof = m && getProfile(m.profile, tx.s.profiles);
    if (!m) throw new Error(t('model.err.member-gone'));
    if (locked.has(id)) throw no('locked');
    if (m.shell) throw no('formed');
    const faces = holeFaces(prof), face = p.face === 'auto' ? faces[0] : p.face;
    if (!face || !faces.includes(face)) throw no('holes-face');
    const part = built.byId.get(id), L = part?.length ?? len(sub(m.end, m.start)), room = faceRoom(prof, face), loops = m.outline ? [m.outline.pts, ...(m.outline.inner || [])].map((l) => tessellate(l)) : null;
    const round = (q) => Array.from({ length: 16 }, (_, i) => [q.x + along * Math.cos(i * Math.PI / 8), q.y + wide * Math.sin(i * Math.PI / 8)]);
    const places = holePlaces(p.y === null ? { ...p, y: faceMiddle(prof, face) } : p, L);
    for (const q of places) {
      if (q.x - along < 0 || q.x + along > L || q.y - wide < room.lo || q.y + wide > room.hi || (room.mid && Math.abs(q.y) - wide < room.mid)) throw no('holes-off');
      if (part && !onSteel(part, prof, { ...h0, face, ...q })) throw no('holes-off');
      if (loops && !round(q).every((c) => inPolygon(c, loops[0]) && !loops.slice(1).some((l) => inPolygon(c, l)))) throw no('holes-off');
    }
    const same = (h, q) => h.face === face && Math.abs(h.x - q.x) < 0.5 && Math.abs(h.y - q.y) < 0.5 && Math.abs(h.d - p.d) < 0.05 && Math.abs((h.slot?.run || 0) - (slot?.run || 0)) < 0.05 && (!slot || Math.abs(Math.sin((h.slot.a - slot.a) * Math.PI / 180)) < 0.01) && !h.wall;
    const free = places.filter((q) => !m.holes.some((h) => same(h, q)));   // asked for twice: one hole
    for (const h of part?.holes || m.holes) if (h.face === face && free.some((q) => touching(h, { ...h0, ...q }))) throw no('holes-over');   // a connection's holes too
    if (!free.length) throw no('holes-there');
    if (m.holes.length + free.length > MAX_HOLES) throw no('holes-max', { max: MAX_HOLES });
    return () => {
      for (const q of free) tx.addHole(id, { face, x: q.x, y: q.y, d: p.d, ...(slot ? { slot } : {}) });
      holes += free.length; there += places.length - free.length;
    };
  });
  return { ...r, holes, there };
}

/** The end cut a fit makes, for the tests: the plane it lies on, back from the member. */
export const cutPlane = (cut, m, prof) => cutFace(cut, frame(m.start, m.end, m.rotation), prof.width, prof.depth, cut.end === 'start' ? 0 : len(sub(m.end, m.start)));
