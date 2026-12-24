/* SPDX-License-Identifier: Apache-2.0 */
/**
 * roll-data.js — the figures a rolled part is made and checked by, whichever way it is rolled: one arc (curve.js), several runs or a helix (curve-line.js). No DOM.
 * Millimeters; angles in degrees. Everything is measured on the built part (build.js), in the world, so nothing here depends on how a drawing shows it.
 *
 *   rollFigures(part, { offsets }) → null for a part that is not rolled, or straight itself, else
 *     { kind: 'flat' one plane · 'space' two planes · 'helix', axis: 'strong' | 'weak' | null (flat: the plane it is bent in), side: 1 | -1 the outside of its net bend,
 *       dev      the length of the bar it is made from, along the center line · net [a, b] where along it the piece is once its ends are trimmed (roll-trim.js); of a helix all that is rolled
 *       trims    the ends to trim (roll-trim.js trimsOf)        chord  between the ends of its center line, as trimmed · rise  the most the center line is off that chord
 *       runs     [{ a, b, L, R, inner, outer, angle, chord, rise, axis, side }] by the distance along it; R null: straight; inner, outer: the radii of its two faces
 *       joints   where one run meets the next (points of tangency), along it
 *       helix    { R, inner, outer, turn, H, pitch (rise per turn), climb, right, plan (its length seen in plan), bar (the radius of the bar itself), twist, perM } or null
 *       views    [{ id: 'rolled' | 'rolled:plan', key: 'side' | 'top' | 'elevation' | 'plan', o, R, U, N }] how each view looks at it: right, up, toward the reader
 *       check    the offsets, below }
 *     `offsets`: how many points are asked for (0: worked out, and the highest point of every bend besides)
 *   check = { mode, face, ends: [world, world] | null, len, from: [a, b], rows }      what a tape and a string can check
 *     mode 'string'  along a line between the corners of the inside face (flat) or the ends of the center line (space): rows { n, x, y, z?, s, p }: x along the line, y off it in the first
 *                    view, + toward the outside of the bend (flat) or up (space); z in the second one, + up; s along the piece; p in the world
 *     mode 'along'   the piece folds back over that line: the same at even lengths along the piece; shut: its ends meet, there is no such line; both: true when some offsets are + and others −
 *     mode 'turn'    a helix: rows { n, s, turn, x, y, z, p }: from its axis in plan, x toward the start, and the height over the start
 *     before: { len, off } ends to trim: that string and the most off it while they are still square
 *     face 'in' the inside face · 'center' the center line; from: how far from each end of the piece the line starts (a cope there), along it
 *   spotOn(part, p) → { s, u, v } of a point of the world: how far along the center line, and where across the section there
 *   placeAlong(part, s) → { p, x, u, v } the point of the center line at the length s from the part's start and the section's directions there
 *   offLine(check, p) → { x, y, z? } of a point of the world, along the check's line and off it as its rows are
 *   pointsFor(length, asked, step) → how many points: odd, so that the middle is one of them
 */
import { rolledPoint, dirAt, netRuns, stations } from './curve.js';
import { netOf, trimsOf } from './roll-trim.js';
import { lineOf } from './curve-line.js';
import { toLocal, endX, add, sub, mul, dot, cross, norm, len } from './geom.js';

const DEG = 180 / Math.PI, STEP = 750;
export const LEAST_POINTS = 5, MOST_POINTS = 21;
export function pointsFor(length, asked = 0, step = STEP) {
  if (asked >= 3) return Math.min(MOST_POINTS, Math.round((asked - 1) / 2) * 2 + 1);
  return 2 * Math.max(2, Math.min(6, Math.round(length / step / 2))) + 1;
}

/** Part x (curve.js) of the place s along the center line. An arc's x runs along its chord. */
function xOf(part, s) {
  const c = part.curve; if (c.kind) return s;
  return c.x0 + c.R * Math.sin(Math.asin(Math.max(-1, Math.min(1, -c.x0 / c.R))) + s / c.R);
}
export function placeAlong(part, s) {
  const x = xOf(part, s), d = dirAt(part, x);
  return { p: rolledPoint({ ...part, endCuts: null }, x, 0, 0), ...d };
}
export function spotOn(part, p) {
  const q = toLocal(part.frame, p, part.voff || 0), c = part.curve;
  if (c.kind) return { s: q.x, u: q.u, v: q.v };
  const k = c.rise < 0 ? -1 : 1, weak = c.axis === 'weak', y = (weak ? q.u : q.v) * k + c.R - Math.abs(c.rise), x = q.x - c.x0, off = (Math.hypot(x, y) - c.R) * k;
  const s = c.R * (Math.atan2(x, y) - Math.asin(Math.max(-1, Math.min(1, -c.x0 / c.R))));
  return weak ? { s, u: off, v: q.v } : { s, u: q.u, v: off };
}

export function rollFigures(part, { offsets = 0 } = {}) {
  const c = part?.curve; if (!c || part.rolled) return null;
  const list = netRuns(part), bent = list.filter((r) => r.R); if (!bent.length) return null;
  const dev = c.kind ? part.length : c.dev, half = (axis) => (axis === 'weak' ? part.profile.width : part.profile.depth) / 2, P = (s) => placeAlong(part, s).p;
  const runs = list.map((r) => { const a = r.angle, R = r.R; return { a: r.a, b: r.b, L: r.b - r.a, R, inner: R ? R - half(r.axis) : null, outer: R ? R + half(r.axis) : null, angle: a * DEG, chord: R ? 2 * R * Math.abs(Math.sin(a / 2)) : r.b - r.a, rise: R ? R * (1 - Math.cos(a / 2)) : 0, axis: R ? r.axis : null, side: R ? r.side : 0 }; });
  const whole = c.kind === 'helix', xn = netOf(part), net = whole ? [list[0].a, list[0].b] : c.kind ? xn : xn.map((x) => spotOn(part, rolledPoint({ ...part, endCuts: null }, x, 0, 0)).s), A = P(net[0]), B = P(net[1]), chord = len(sub(B, A)), shut = chord < Math.max(1, 0.02 * dev), first = placeAlong(part, net[0]);
  const helix = whole ? helixOf(part, c, net, half) : null, flat = !helix && bent.every((r) => r.axis === bent[0].axis), sum = runs.reduce((a, r) => a + r.side * r.angle, 0);
  const D = { kind: helix ? 'helix' : flat ? 'flat' : 'space', axis: flat ? bent[0].axis : null, side: sum < 0 ? -1 : 1, dev, net, trims: trimsOf(part), chord, rise: 0, runs, joints: runs.slice(1).map((r) => r.a), helix: helix?.fig || null };
  const X = shut ? first.x : norm(sub(B, A));
  if (!shut) for (const x of stations(c, ...(c.kind ? net : xn))) { const q = sub(rolledPoint({ ...part, endCuts: null }, x, 0, 0), A), k = dot(q, X); D.rise = Math.max(D.rise, Math.sqrt(Math.max(0, dot(q, q) - k * k))); }
  if (runs.length === 1 && !helix) D.rise = runs[0].rise;
  if (flat) {
    const N = D.axis === 'weak' ? first.v : mul(first.u, -1);   // as the elevation (from −u, the top up) or the flange's view (from above) of the piece as cut
    D.views = [{ id: 'rolled', key: D.axis === 'weak' ? 'top' : 'side', o: A, R: X, U: cross(N, X), N }];
  } else if (helix) {
    const Z = helix.axis, flatX = sub(B, A), h = sub(flatX, mul(Z, dot(flatX, Z))), R = len(h) > 1 ? norm(h) : norm(cross(Z, sub(A, helix.center)));
    D.views = [{ id: 'rolled', key: 'plan', o: A, R, U: cross(Z, R), N: Z }, { id: 'rolled:plan', key: 'elevation', o: A, R, U: Z, N: cross(R, Z) }];
  } else {
    const v = part.frame.v, U = norm(sub(v, mul(X, dot(v, X)))), up = len(U) > 0.5 ? U : norm(sub(first.v, mul(X, dot(first.v, X)))), N = cross(X, up);
    D.views = [{ id: 'rolled', key: 'elevation', o: A, R: X, U: up, N }, { id: 'rolled:plan', key: 'plan', o: A, R: X, U: cross(up, X), N: up }];
  }
  D.check = helix ? turns(part, D, helix, offsets) : checkOf(part, D, offsets);
  return D;
}

/** A helix's figures for this part of it, its axis and a point of it, in the world. */
function helixOf(part, c, net, half) {
  const f = part.frame, L = lineOf(c), g = L.segs[0], w = (q) => add(add(mul(f.x, q[0]), mul(f.u, q[1])), mul(f.v, q[2])), axis = norm(w(g.B.axis)), a = placeAlong(part, net[0]), dev = net[1] - net[0], k = dev / L.dev;
  const out = mul(c.axis === 'weak' ? a.u : a.v, c.side), center = sub(a.p, mul(out, c.R)), turn = c.turn * k, H = c.H * k, h = half(c.axis), bar = 1 / g.k;
  return { axis, center, fig: { R: c.R, inner: c.R - h, outer: c.R + h, turn, H, pitch: Math.abs(H) * 360 / Math.abs(turn), climb: Math.atan2(Math.abs(c.H), c.R * Math.abs(c.turn) / DEG) * DEG, right: c.turn * c.H >= 0, plan: c.R * Math.abs(turn) / DEG, bar, twist: Math.abs(g.tau) * dev * DEG, perM: Math.abs(g.tau) * 1000 * DEG } };
}
function turns(part, D, h, asked) {
  const { turn } = D.helix, a = Math.abs(turn), n = asked >= 3 ? pointsFor(0, asked) : 2 * Math.max(2, Math.min(6, Math.round(a / 60))) + 1, e = norm(sub(D.views[0].o, h.center)), y = cross(h.axis, e), rows = [];
  for (let i = 0; i < n; i++) { const s = D.net[0] + (D.net[1] - D.net[0]) * i / (n - 1), p = placeAlong(part, s).p, q = sub(p, h.center); rows.push({ n: i + 1, s, turn: a * i / (n - 1), x: dot(q, e), y: dot(q, y), z: dot(sub(p, D.views[0].o), h.axis), p }); }
  return { mode: 'turn', face: 'center', ends: null, len: D.dev, from: [0, 0], center: h.center, rows, both: false };
}

/** The string between the corners of the inside face, and the offsets from it. */
function checkOf(part, D, asked) {
  const flat = D.kind === 'flat', V = D.views[0], W = D.views[1], weak = D.axis === 'weak', half = flat ? (weak ? part.profile.width : part.profile.depth) / 2 : 0, q = flat ? -D.side * half : 0, u = weak ? q : 0, v = weak ? 0 : q;
  // where that face starts and stops: past a cope, and on a cut at an angle
  const E = part.length, gone = (end) => Math.max(0, ...(part.cuts || []).filter((c) => c.kind === 'cope' && c.end === end && (weak || !flat ? false : (c.side === 'top') === q > 0)).map((c) => Math.min(c.length, E / 3)));
  const c0 = gone('start'), c1 = gone('end'), x0 = c0 || endX(part, 'start', u, v), x1 = c1 ? E - c1 : endX(part, 'end', u, v), bare = { ...part, endCuts: null }, at = (x) => rolledPoint(bare, x, u, v), sOf = (x) => spotOn(part, rolledPoint(bare, x, 0, 0)).s;
  const s0 = sOf(x0), s1 = sOf(x1), A = at(x0), B = at(x1), l = len(sub(B, A)), shut = l < Math.max(1, 0.02 * D.dev), X = shut ? V.R : norm(sub(B, A)), Y = mul(norm(cross(V.N, X)), flat ? D.side : 1), Z = W ? W.U : null;
  const N = 400, pt = (s) => (s <= s0 + 1e-9 ? A : s >= s1 - 1e-9 ? B : rolledPoint(bare, xOf(part, s), u, v)), xAt = (s) => dot(sub(pt(s), A), X);
  let folds = shut, was = 0; const xs = []; for (let i = 0; i <= N; i++) { const s = s0 + (s1 - s0) * i / N, x = xAt(s); if (i && x < was - 1e-6) folds = true; was = x; xs.push([s, x]); }
  const n = pointsFor(folds ? s1 - s0 : l, asked), rows = [];
  for (let i = 0; i < n; i++) {
    let s = s0 + (s1 - s0) * i / (n - 1);
    if (!folds && i && i < n - 1) { const want = l * i / (n - 1), k = xs.findIndex((q) => q[1] >= want); let [a] = xs[Math.max(0, k - 1)], [b] = xs[k]; for (let j = 0; j < 40; j++) { const m = (a + b) / 2; if (xAt(m) < want) a = m; else b = m; } s = (a + b) / 2; }
    const p = pt(s), d = sub(p, A); rows.push({ n: i + 1, x: dot(d, X), y: dot(d, Y), ...(Z ? { z: dot(d, Z) } : {}), s, p });
  }
  // the highest point of every bend: even places can miss it, and a wrong radius would not be seen
  if (!folds && !asked && D.runs.length > 1) {
    const off = (s, k) => dot(sub(pt(s), A), k);
    for (const k of Z ? [Y, Z] : [Y]) for (let i = 1; i < N; i++) {
      const [a, m, b] = [xs[i - 1][0], xs[i][0], xs[i + 1][0]], up = off(m, k) - off(a, k), on = off(b, k) - off(m, k); if (!(up * on <= 0 && Math.abs(up - on) > 1e-9)) continue;
      let lo = a, hi = b; const w = up > on ? 1 : -1; for (let j = 0; j < 60; j++) { const p = lo + (hi - lo) / 3, q = hi - (hi - lo) / 3; if (off(p, k) * w < off(q, k) * w) lo = p; else hi = q; }
      const s = (lo + hi) / 2, x = xAt(s), row = { n: 0, x, y: off(s, Y), ...(Z ? { z: off(s, Z) } : {}), s, p: pt(s), crest: true }, near = rows.findIndex((r, j) => Math.abs(r.x - x) < (r.crest || !j || j === rows.length - 1 ? 0.03 : 0.25) * l / (n - 1));
      if (near < 0) rows.push(row); else if (near && near < rows.length - 1 && !rows[near].crest) rows[near] = row; else continue;
      rows.sort((p, q) => p.x - q.x);
    }
    rows.forEach((r, i) => { r.n = i + 1; delete r.crest; });
  }
  const squareString = () => { const q0 = rolledPoint(bare, 0, u, v), q1 = rolledPoint(bare, E, u, v), d = sub(q1, q0), m = len(d), e = mul(d, 1 / m); let most = 0; for (const x of stations(part.curve, 0, E)) { const w = sub(rolledPoint(bare, x, u, v), q0), k = dot(w, e); most = Math.max(most, Math.sqrt(Math.max(0, dot(w, w) - k * k))); } return { len: m, off: most }; };
  const signs = (k) => rows.some((r) => r[k] > 0.5) && rows.some((r) => r[k] < -0.5);
  return { mode: folds ? 'along' : 'string', face: flat ? 'in' : 'center', ends: [A, B], len: l, shut, from: [c0 ? s0 : 0, c1 ? D.dev - s1 : 0], X, Y, Z, rows, both: signs('y') || (!!Z && signs('z')), ...(D.trims.length && !folds && !c0 && !c1 ? { before: squareString() } : {}) };
}
export function offLine(check, p) {
  if (!check.ends) return null;
  const d = sub(p, check.ends[0]);
  return { x: dot(d, check.X), y: dot(d, check.Y), ...(check.Z ? { z: dot(d, check.Z) } : {}) };
}
