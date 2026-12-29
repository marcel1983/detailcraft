/* SPDX-License-Identifier: Apache-2.0 */
/**
 * curve.js — a member rolled to a circular arc, and, by the same names, a part of any rolled member. No DOM. Millimeters.
 *
 * A member keeps its straight line from start to end: that is the arc's chord. `member.curve = { rise, axis }`:
 *   rise  the arc's height at mid-chord (mm), signed: + toward the section's +v (strong axis) or +u (weak axis)
 *   axis  'strong' (rolled in the plane of the web: the depth bends, "easy way" for a channel or angle is the other)
 *         'weak'   (rolled in the plane of the flanges)
 * The rise is kept under half the chord (less than a half circle).
 *
 * A part cut from a curved member gets `part.curve = { R, rise, axis, x0, dev }`:
 *   R    the radius of the member's center line
 *   x0   where the chord's midpoint is along the part (part x)
 *   dev  the part's length measured along the curved center line (the length the mill rolls and the saw cuts)
 * Everything a connection makes stays on the straight part (part x along the chord). The bend is applied where the part is
 * drawn (3D, plans and elevations) and taken off where it is made: straight(part) is the part as cut, before rolling
 * (its length the developed length, its holes and copes measured along the center line) for the shop drawing, the NC
 * file and the cut list.
 * Known limit, said in the help: end connections of an arc given by its rise stay square to the chord.
 *
 * A member of several runs or a helix (curve.kind; curve-line.js, curve-shape.js) gives a part whose x runs ALONG its line: part.length is the developed
 * length, part.curve the stored curve with { a, dev } (where along the member's line the part starts, and its length), and part.frame.bent the same, so
 * geom.js toWorld and toLocal follow the steel by themselves. Every function here takes both. Besides those:
 *   axesAt(c, x)     → { o, ex, eu, ev } the middle of the section at part x and the ways along the line, u and v there, each [x, u, v] in the part's frame
 *   dirAt(part, x)   → { x, u, v } the same directions in the world      along(part, x) → how far along the bar as cut the place x is
 *   runsOf(part)     → [{ a, b, R, axis, side, angle, twist }] what the bender rolls of the part, by its own length; R null: straight
 *   netRuns(part)    → the same between the cuts of its two ends (roll-trim.js netOf): what is left of the piece, by its place along the bar as cut. A helix: whole, as it is rolled
 */

import { frame, toWorld, endX, add, mul } from './geom.js';
import { cleanShape } from './curve-shape.js';
import { netOf, trimsOf } from './roll-trim.js';
import { lineOf, at, bentTo, stations as lineStations, radii } from './curve-line.js';

export const CURVE_AXES = ['strong', 'weak'];

/** A member's curve from untrusted input, or null (straight). The chord check is in model.js (it needs the member's line). */
export function cleanCurve(c) {
  if (!c || typeof c !== 'object') return null;
  if (c.kind) return cleanShape(c);   // several runs, a helix
  const rise = Math.round(Number(c.rise) * 1000) / 1000;
  if (!Number.isFinite(rise) || Math.abs(rise) < 0.5 || Math.abs(rise) > 1e6) return null;
  return { rise, axis: CURVE_AXES.includes(c.axis) ? c.axis : 'strong' };
}

/** The radius of an arc of this chord and rise (both mm, rise > 0). */
export function radiusOf(chord, rise) {
  const s = Math.abs(rise);
  return (chord * chord / 4 + s * s) / (2 * s);
}

/** The rise of an arc of this chord and radius (radius ≥ chord / 2). */
export function riseOf(chord, R) {
  return R - Math.sqrt(Math.max(0, R * R - chord * chord / 4));
}

/** Does the rise fit the chord (less than a half circle)? */
export function riseFits(chord, rise) {
  return Math.abs(rise) < chord / 2 - 1e-6;
}

/** The rise of the arc of this radius over a chord (both mm), less than a half circle; null when the radius is under half the chord. */
export function riseOfRadius(chord, R) {
  const h = chord / 2;
  return R > h + 1e-6 ? R - Math.sqrt(R * R - h * h) : null;
}

/**
 * The arc through a member's two ends and a third point p (GH.12): { rise, axis, rotation }. The curve keeps its axis (strong or
 * weak); the section is turned about the chord (`rotation`, degrees) only when p is not already in that axis' plane. p may be
 * anywhere along the arc between the ends. { error: 'line' | 'between' | 'half' } when there is no such arc: p on the straight line,
 * not between the ends, or the arc a half circle or more.
 */
export function arcThrough(start, end, rotation, axis, p) {
  const f = frame(start, end, rotation), w = [0, 1, 2].map((i) => p[i] - start[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const px = dot(w, f.x), pu = dot(w, f.u), pv = dot(w, f.v), h = Math.hypot(pu, pv), c = f.len;
  if (!(h >= 0.5)) return { error: 'line' };
  if (!(px > 0 && px < c)) return { error: 'between' };
  const k = ((px - c / 2) ** 2 + h * h - (c / 2) ** 2) / (2 * h);   // the center, from the chord toward p: under 0, on the other side
  if (!(k < -1e-6)) return { error: 'half' };
  const rise = Math.hypot(c / 2, k) + k, weak = axis === 'weak';
  const inPlane = Math.abs(weak ? pv : pu) <= 1;
  const turn = inPlane ? 0 : (weak ? Math.atan2(pv, pu) : Math.atan2(-pu, pv)) * 180 / Math.PI;
  const r3 = (v) => Math.round(v * 1000) / 1000 + 0;
  return { rise: r3((inPlane && (weak ? pu : pv) < 0 ? -1 : 1) * rise), axis: weak ? 'weak' : 'strong', rotation: r3((((rotation || 0) + turn) % 360 + 360) % 360) };
}

/** The length a part is cut to: a rolled one is cut along its center line, longer than the straight line between its ends. */
export const cutLength = (part) => (part.curve ? part.curve.dev : part.length);

/** The angle (rad) of the center line's point over part x (a chord position), from the chord's midpoint. */
function angleAt(c, x) {
  return Math.asin(Math.max(-1, Math.min(1, (x - c.x0) / c.R)));
}

/** The developed length from part x = a to x = b, along the center line. */
export function arcBetween(c, a, b) {
  if (c.kind) return b - a;
  return c.R * (angleAt(c, b) - angleAt(c, a));
}

/**
 * The part's curve, for build.js: member chord L0, the part's start at chord position a, its chord length len.
 */
export function partCurve(curve, L0, a, len) {
  if (!curve || !riseFits(L0, curve.rise)) return null;
  const R = radiusOf(L0, curve.rise), c = { R, rise: curve.rise, axis: curve.axis, x0: L0 / 2 - a };
  c.dev = arcBetween(c, 0, len);
  return c;
}

/**
 * A point of the straight part (u, v across; x along the chord) moved onto the arc → [u, v, x].
 * The center line's point over x keeps its x and is lifted onto the arc; the section turns with it, so a point off
 * the center line moves along the section's turned plane.
 */
export function bendPoint(c, u, v, x) {
  if (c.kind) { const q = bentTo(c, x, u, v); return [q[1], q[2], q[0]]; }
  const k = c.rise >= 0 ? 1 : -1, s = Math.abs(c.rise), th = angleAt(c, x);
  const off = c.axis === 'weak' ? u * k : v * k;   // across, toward the arc's outside
  const along = c.x0 + (c.R + off) * Math.sin(th), up = (c.R + off) * Math.cos(th) - (c.R - s);
  return c.axis === 'weak' ? [up * k, v, along] : [u, up * k, along];
}

/** A point of a rolled part (part x along the chord, u, v across) on its arc, in the world; past an end cut at an angle it is brought back onto the cut. */
export function rolledPoint(part, x, u, v) {
  if (part.curve.kind) return toWorld(part.frame, part.endCuts ? onCut(part, x, u, v) : x, u, v, part.voff || 0);
  const [U, V, X] = bendPoint(part.curve, u, v, onCut(part, x, u, v));
  return toWorld(part.frame, X, U, V, part.voff || 0);
}
/** Part x kept between the part's two ends, where a cut at an angle leaves them at u, v. */
export const onCut = (part, x, u, v) => (part.curve?.kind && clear(part, x) ? x : Math.min(Math.max(x, endX(part, 'start', u, v)), endX(part, 'end', u, v)));
/** Is x so far from both ends that no cut there reaches it? (A trimmed end is worked out point by point: not asked for nothing.) */
function clear(part, x) {
  const w = part.profile.width / 2, h = part.profile.depth / 2, far = (c, L) => (!c ? 0 : c.saddle ? Infinity : Math.abs(L) + (Math.abs(c.ku) * w + Math.abs(c.kv) * h) * 2 + 20), E = part.endCuts || {};
  return x > far(E.start, E.start?.x0) && x < part.length - far(E.end, part.length - (E.end?.x0 || 0));
}

/** The angle (rad) the section is turned at part x: about u (strong axis) or about v (weak axis), as three.js turns. One arc only: axesAt is for all. */
export function turnAt(c, x) {
  const k = c.rise >= 0 ? 1 : -1, th = angleAt(c, x) * k;
  return c.axis === 'weak' ? -th : th;
}

/** Stations along the part (part x) close enough that the arc drawn through them is within ~0.5 mm of the true arc. */
export function stations(c, a, b) {
  if (c.kind) return lineStations(lineOf(c), c.a + a, c.a + b, { err: 0.5, least: 2 }).map((s) => s - c.a);
  const sweep = Math.abs(angleAt(c, b) - angleAt(c, a));
  const n = Math.max(2, Math.min(96, Math.ceil(sweep / (2 * Math.acos(Math.max(0, 1 - 0.5 / c.R))))));
  const out = [];
  for (let i = 0; i <= n; i++) out.push(c.x0 + c.R * Math.sin(angleAt(c, a) + (angleAt(c, b) - angleAt(c, a)) * i / n));
  return out;
}

/**
 * The part as cut before rolling: length = the developed length; holes, copes and end cuts measured along the center line.
 * A straight part, or one already taken as cut, is returned as it is.
 */
export function straight(part) {
  const c = part && part.curve;
  if (!c || part.rolled) return part;
  if (c.kind) return cutStraight(part);
  const sx = (x) => arcBetween(c, 0, x);
  return {
    ...part, length: c.dev, frame: { ...part.frame, len: c.dev },
    holes: part.holes.map((h) => ({ ...h, x: sx(h.x) })),
    cuts: part.cuts.map((q) => (q.kind === 'cope' ? { ...q, length: q.end === 'start' ? sx(q.length) : c.dev - sx(part.length - q.length) } : q)),
    ...(part.endCuts ? { endCuts: { start: part.endCuts.start, end: part.endCuts.end ? { ...part.endCuts.end, x0: part.endCuts.end.x0 + c.dev - part.length } : null } } : {}),
    rolled: rollData(part),
  };
}

/** What the shop needs to roll it: radius, rise and chord of the part itself, rounded to the mm, and the side the outside of the bend is on (+ toward +v, or +u about the weak axis). */
export function rollData(part) {
  const c = part.curve;
  if (!c) return null;
  if (c.kind) return rollOf(part);
  const net = netOf(part), a = angleAt(c, net[0]), b = angleAt(c, net[1]), chord = 2 * c.R * Math.sin((b - a) / 2);
  return { R: Math.round(c.R), chord: Math.round(chord), rise: Math.round(c.R * (1 - Math.cos((b - a) / 2))), dev: Math.round(c.dev), axis: c.axis, side: c.rise < 0 ? -1 : 1 };
}

// ---- several runs, a helix ----

/** The bar a part of runs or a helix is made from: its own length, every place where it is along it. An end trimmed to a plane once it is rolled is square, at its longest point. */
function cutStraight(part) {
  const { bent, ...frame } = part.frame, E = part.endCuts, bar = (c) => (c && c.plane ? null : c || null), start = bar(E?.start), end = bar(E?.end);
  return { ...part, frame, endCuts: start || end ? { start, end } : null, rolled: rollData(part) };
}
export function axesAt(c, x) {
  if (c.kind) { const q = at(lineOf(c), c.a + x); return { o: bentTo(c, x, 0, 0), ex: q.t, eu: q.u, ev: q.v }; }
  const o = bendPoint(c, 0, 0, x), a = turnAt(c, x), s = Math.sin(a), k = Math.cos(a);   // about v (weak): x toward -u or +u; about u (strong): x toward -v or +v
  return { o: [o[2], o[0], o[1]], ...(c.axis === 'weak' ? { ex: [k, s, 0], eu: [-s, k, 0], ev: [0, 0, 1] } : { ex: [k, 0, -s], eu: [0, 1, 0], ev: [s, 0, k] }) };
}
export function dirAt(part, x) {
  const f = part.frame; if (!part.curve || part.rolled) return { x: f.x, u: f.u, v: f.v };
  const A = axesAt(part.curve, x), w = (q) => add(add(mul(f.x, q[0]), mul(f.u, q[1])), mul(f.v, q[2]));
  return { x: w(A.ex), u: w(A.eu), v: w(A.ev) };
}
export const along = (part, x) => (!part.curve || part.rolled || part.curve.kind ? x : arcBetween(part.curve, 0, x));
export function runsOf(part) {
  const c = part.curve; if (!c) return [{ a: 0, b: part.length, R: null, axis: null, side: 0, angle: 0, twist: 0 }];
  if (!c.kind) return [{ a: 0, b: c.dev, R: c.R, axis: c.axis, side: c.rise < 0 ? -1 : 1, angle: c.dev / c.R, twist: 0 }];
  return radii(lineOf(c)).map((g) => ({ ...g, a: Math.max(0, g.a - c.a), b: Math.min(part.length, g.b - c.a) })).filter((g) => g.b - g.a > 0.01).map(({ k, ...g }) => ({ ...g, angle: (g.b - g.a) * k }));
}
export function netRuns(part) {
  const c = part.curve, list = runsOf(part); if (!part.endCuts) return list;
  const [a, b] = netOf(part), s0 = c.kind ? a : arcBetween(c, 0, a), s1 = c.kind ? b : arcBetween(c, 0, b);
  if (c.kind === 'helix') return list;
  const out = list.map((g) => ({ ...g, a: Math.max(g.a, s0), b: Math.min(g.b, s1) })).filter((g) => g.b - g.a > 0.01).map((g) => (g.R ? { ...g, angle: (g.b - g.a) / g.R } : g));
  // past the ends of its member it goes on straight
  const line = (from, to) => ({ a: from, b: to, R: null, axis: null, side: 0, angle: 0, twist: 0 }), one = (k) => out.at(k);
  if (out.length && one(0).a - s0 > 0.5) { if (one(0).R) out.unshift(line(s0, one(0).a)); else out[0] = { ...one(0), a: s0 }; }
  if (out.length && s1 - one(-1).b > 0.5) { if (one(-1).R) out.push(line(one(-1).b, s1)); else out[out.length - 1] = { ...one(-1), b: s1 }; }
  return out;
}
/** rollData for these: R the tightest radius, chord between the part's ends as trimmed, rise the most its line is off that chord; trims: roll-trim.js; the runs, and a helix's figures as it is measured in plan. */
function rollOf(part) {
  const c = part.curve, L = lineOf(c), runs = netRuns(part), whole = c.kind === 'helix' && runs.length, [s0, s1] = whole ? [runs[0].a, runs[0].b] : netOf(part), A = at(L, c.a + s0).p, B = at(L, c.a + s1).p, d = B.map((v, i) => v - A[i]), l = Math.hypot(...d) || 1;
  let rise = 0; for (const s of lineStations(L, c.a + s0, c.a + s1, { err: 0.05 })) { const q = at(L, s).p.map((v, i) => v - A[i]), k = (q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / l; rise = Math.max(rise, Math.sqrt(Math.max(0, q[0] ** 2 + q[1] ** 2 + q[2] ** 2 - k * k))); }
  const bent = runs.filter((r) => r.R), worst = bent.reduce((m, r) => (!m || r.R < m.R ? r : m), null), trims = trimsOf(part), k = whole ? (s1 - s0) / L.dev : 1;
  return {
    kind: c.kind, R: worst ? Math.round(worst.R) : null, chord: Math.round(l), rise: Math.round(rise), dev: Math.round(part.length), axis: worst?.axis || null, side: worst?.side || 1, runs, ...(trims.length ? { trims } : {}),
    ...(c.kind === 'helix' ? { helix: { R: c.R, turn: c.turn * k, H: c.H * k, climb: Math.atan2(Math.abs(c.H), c.R * Math.abs(c.turn) * Math.PI / 180) * 180 / Math.PI, right: c.turn * c.H >= 0, twist: runs[0].twist * (s1 - s0) * 180 / Math.PI } } : {}),
  };
}
