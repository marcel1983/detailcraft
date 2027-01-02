/* SPDX-License-Identifier: Apache-2.0 */
/**
 * zones.js — which pieces are in a zone (zone-shape.js), for the rights of a person in a project of the shop's server (central-rights.js). No DOM. Millimeters.
 *
 *   zone: zone-shape.js (its cleanZone, readZones and ZONES are given on from here)
 *   placeIn(state, list, x) → [[a, b] …]   the lines (in space; a = b for a point) that say where a thing is, or null: it cannot be told. A member: its axis, a bent one along its curve; a plate, a slab: its corners
 *                              and the lines between them; a stair, plant steel, a form: all its pieces. A footing is where its column is though it reaches out further than the edge, but no more than REACH: its corners, each
                              brought in by that much toward its middle, so one of up to 4 m is its middle alone. The same for the section of a member round its axis. `solid` on the list: the corners of a thing that is full between them
 *   covered(zones, place)      is all of it in these zones together? A piece from one into the other is, for who has both
 *   touches(zone, place)       is any of it in the zone? One that lies all round the zone too
 *   lineUp(state, zone) → zone with on and onZ      movedOff(state, zone) → how many of its corners and heights no longer lie on the lines and levels they were on
 */
import { frame, toWorld, voffFor, add, mul, dist } from './geom.js';
import { lineOfMember } from './curve-shape.js';
import { getProfile } from './profiles.js';
import { bodyOf } from './rc/elements.js';
import { placedGroups } from './rc/handbars.js';
import { BARS } from './rebar.js';
import { spotOf, topOf } from './foot-rec.js';
import { stairGeometry } from './stair.js';
import { build as plantBuild } from './plantsteel/plantsteel.js';
import { gridsOf, gridPoint } from './grids.js';
import { cleanZone } from './zone-shape.js';
import { footprint } from './gwall.js';
import { bodyOf as masonryBody } from './mas/mas-rec.js';
import { isArc } from './rc/wall-arc.js';
import { cornersOf as coverCorners } from './cover/cover-rec.js';

export { ZONES, cleanZone, readZones } from './zone-shape.js';
const EPS = 1e-6, REACH = 2000;   // so much further than the edge a footing, or the section of a member, may go on each side of where it stands

// ---- where a thing is ----
const pt = (p) => (Array.isArray(p) && p.length === 3 && p.every(Number.isFinite) ? p : null);
/** What is left of [lo, hi], which goes round 0, when each side is brought in by REACH. */
const brought = (lo, hi) => [Math.min(0, lo + REACH), Math.max(0, hi - REACH)];
const ends = ([a, b]) => (a === b ? [a] : [a, b]);
/** The lines between corners: of a few each to each; of many round the edge and to the middle, so that no hole between two zones is stepped over. */
const web = (P) => Object.assign(lines(P), { solid: P });
function lines(P) {
  if (P.length <= 8) return P.flatMap((a, i) => P.slice(i + 1).map((b) => [a, b]));
  const mid = P.reduce((s, p) => add(s, mul(p, 1 / P.length)), [0, 0, 0]); return P.flatMap((a, i) => [[a, P[(i + 1) % P.length]], [a, mid]]);
}
/** A flat plate from its line and its section: a shaped one by its corners, with a round edge by the rectangle it was cut from. */
function plate(q, name, profiles) {
  const f = frame(q.start, q.end, q.rotation || 0), o = q.outline?.pts, w = getProfile(name, profiles)?.width; if (!(f.len > 0)) return null;
  const at = Array.isArray(o) && !o.some((p) => p[2]) ? o : w > 0 ? [[0, -w / 2], [f.len, -w / 2], [f.len, w / 2], [0, w / 2]] : null; return at && web(at.map((p) => toWorld(f, p[0], p[1], 0)));
}
/** A rolled, conical or twisted plate: its edges, on circles round its axis. */
function shell(m) {
  const f = frame(m.start, m.end, m.rotation || 0), s = m.shell, H = f.len, R = Math.PI / 180, arc = (r, z, off = [0, 0], a = s.from ?? 0, b = s.to ?? 360) => { const k = Math.min(200, Math.max(8, Math.ceil(Math.abs(b - a) / 15))); return Array.from({ length: k + 1 }, (_, i) => { const w = (a + (b - a) * i / k) * R, h = typeof z === 'function' ? z(i / k) : z; return toWorld(f, h, off[0] + r * Math.cos(w), off[1] + r * Math.sin(w)); }); };
  const run = (P) => P.slice(1).map((p, i) => [P[i], p]), of = (q) => (q.a ? Math.hypot(q.a, q.b) / 2 : q.r);
  if (s.kind === 'cone') return [...run(arc(of(s.s0), 0)), ...run(arc(of(s.s1), H, s.off || [0, 0])), [m.start, m.end]];
  if (s.kind === 'twist') return [...run(arc(s.w / 2, 0, [0, 0], 0, 360)), ...run(arc(s.w / 2, H, [0, 0], 0, 360))];
  if (s.kind === 'helix') return [s.r0, s.r1].flatMap((r) => [0, s.h || 0].flatMap((h) => run(arc(r, (t) => H * t + h))));
  if (s.kind === 'warp') return web([s.e0, s.e0.map((v) => -v)].map((e) => toWorld(f, e[2], e[0], e[1])).concat([s.e1, s.e1.map((v) => -v)].map((e) => toWorld(f, H + e[2], e[0], e[1]))));
  return null;
}
function steel(q, name, profiles) {   // a member, or a piece of a stair or of plant steel
  if (!pt(q.start) || !pt(q.end)) return null;
  if (q.shell) return shell(q);
  if (q.type === 'plate' && !q.curve) return plate(q, name, profiles);
  const s = getProfile(name, profiles), o = voffFor(q.position, s?.depth || 0), off = ends(brought(-(s?.width || 0) / 2, (s?.width || 0) / 2)).flatMap((u) => ends(brought(o - (s?.depth || 0) / 2, o + (s?.depth || 0) / 2)).map((v) => [u, v])), at = (p, f, [u, v]) => (u || v ? add(p, add(mul(f.u, u), mul(f.v, v))) : p);
  if (q.curve) { const L = lineOfMember(q), k = Math.min(2000, Math.max(8, Math.ceil(L.dev / 500))), P = Array.from({ length: k + 1 }, (_, i) => L.at(L.dev * i / k)); return off.flatMap((c) => P.slice(1).map((p, i) => [at(P[i].p, P[i], c), at(p.p, p, c)])); }
  const f = frame(q.start, q.end, q.rotation || 0); return off.map((c) => [at(q.start, f, c), at(q.end, f, c)]);
}
/** A footing with its pedestals and the starters of further columns. */
function footing(x) {
  const on = [{ x: 0, y: 0, w: x.L, d: x.B }, ...(x.peds || []), ...(x.more || [])], side = (k, w) => ends(brought(Math.min(...on.map((p) => p[k] - (p[w] || 0) / 2)), Math.max(...on.map((p) => p[k] + (p[w] || 0) / 2))));
  const P = side('x', 'w').flatMap((a) => side('y', 'd').flatMap((b) => ends(brought(-x.H || 0, topOf(x) - x.top)).map((h) => [...spotOf(x, a, b), x.top + h]))); return P.length > 1 ? web(P) : [[P[0], P[0]]];
}
function all(list) { const out = []; for (const x of list) { if (!x) return null; for (const s of x) out.push(s); } return out.length ? out : null; }
const FOUND = {
  members: (s, x) => steel(x, x.profile, s.profiles),
  footings: (s, x) => footing(x),
  stairs: (s, x) => all(stairGeometry(x, (n) => getProfile(n, s.profiles)).parts.map((p) => steel(p, p.profileName, s.profiles))),
  plant: (s, x) => { const rec = s.plant || [], lookup = (id) => rec.find((q) => q.id === id) || null; lookup.all = () => rec.map((q) => ({ id: q.id, kind: q.kind, rec: q.rec })); const g = plantBuild(x.rec, { profileOf: (n) => getProfile(n, s.profiles), lookup, id: x.id }); return all([...g.members.map((p) => steel(p, p.profile, s.profiles)), ...g.parts.map((p) => steel(p, p.profileName, s.profiles))]); },
  gens: (s, x) => all((s.members || []).filter((m) => typeof m.gen === 'string' && m.gen.startsWith(x.id + ':')).map((m) => steel(m, m.profile, s.profiles))),
  bolts: (s, x) => [[x.head, add(x.head, mul(x.axis, x.length || 0))]],
  'rc/elements': (s, x) => { if (isArc(x)) return FOUND.genericWalls(s, x); const b = bodyOf(x), at = (i, j, k) => add(add(add(b.o, mul(b.ex, i * b.size[0])), mul(b.ey, j * b.size[1])), mul(b.ez, k * b.size[2])); return web([0, 1].flatMap((i) => [0, 1].flatMap((j) => [0, 1].map((k) => at(i, j, k))))); },
  genericWalls: (s, x) => web([x.z0, x.z1].flatMap((z) => footprint(x).map(([a, b]) => [a, b, z]))),
  masonry: (s, x) => web([x.z0, x.z1].flatMap((z) => footprint(masonryBody(x)).map(([a, b]) => [a, b, z]))),
  covers: (s, x) => { const P = coverCorners(x); return P.length ? P.map((p, i) => [p, P[(i + 1) % P.length]]) : null; },
  'rc/placed': (s, x) => all(placedGroups([x], BARS).flatMap((g) => g.polys.map((l) => l.slice(1).map((p, i) => [l[i], p])))),
  'rc/loose': (s, x) => (x.pts.length > 1 ? x.pts.slice(1).map((p, i) => [x.pts[i], p]) : [[x.pts[0], x.pts[0]]]),
};
export function placeIn(state, list, x) {
  try { const p = Object.hasOwn(FOUND, list) && x ? FOUND[list](state, x) : null; return p?.length && p.every(([a, b]) => pt(a) && pt(b)) ? p : null; } catch { return null; }
}

// ---- in a zone or not ----
const SIDES = new WeakMap();
/** The half spaces a zone is, each [nx, ny, nz, d]: inside where n · p ≤ d. */
function sides(Z) {
  let l = SIDES.get(Z); if (l) return l;
  l = Z.pts.map((a, i) => { const b = Z.pts[(i + 1) % Z.pts.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(b[1] - a[1]) / L, (a[0] - b[0]) / L]; return [n[0], n[1], 0, n[0] * a[0] + n[1] * a[1] + Z.edge]; });
  if (Z.z) l.push([0, 0, -1, Z.edge - Z.z[0]], [0, 0, 1, Z.z[1] + Z.edge]); SIDES.set(Z, l); return l;
}
/** The stretch [t0, t1] of the line a to b that is in the zone, or null. */
function stretch(Z, a, b) {
  let lo = 0, hi = 1;
  for (const [x, y, z, d] of sides(Z)) { const p = x * a[0] + y * a[1] + z * a[2] - d, q = x * b[0] + y * b[1] + z * b[2] - d; if (p > EPS && q > EPS) return null; if (p > EPS) lo = Math.max(lo, p / (p - q)); else if (q > EPS) hi = Math.min(hi, p / (p - q)); if (lo > hi) return null; }
  return [lo, hi];
}
export function covered(zones, place) {
  if (!place?.length || !zones?.length) return false;
  return place.every(([a, b]) => {
    const tol = dist(a, b) > 1 ? 0.01 / dist(a, b) : 1, l = []; for (const Z of zones) { const s = stretch(Z, a, b); if (s && s[0] <= tol && s[1] >= 1 - tol) return true; if (s) l.push(s); }
    let to = 0; for (const [p, q] of l.sort((u, v) => u[0] - v[0])) { if (p > to + tol) return false; to = Math.max(to, q); } return l.length > 0 && to >= 1 - tol;
  });
}
export const touches = (Z, place) => !!place && (place.some(([a, b]) => stretch(Z, a, b)) || (!!place.solid && round(Z, place.solid)));
/** Does something full between its corners P lie all round the zone, so that none of its lines comes in? Then the middle of the zone is between lines on every side of it. */
function round(Z, P) {
  const c = [0, 1].map((k) => Z.pts.reduce((t, p) => t + p[k], 0) / Z.pts.length), w = P.map((p) => Math.atan2(p[1] - c[1], p[0] - c[0])).sort((a, b) => a - b), gap = Math.max(w[0] + 2 * Math.PI - w.at(-1), ...w.slice(1).map((a, i) => a - w[i]));
  return gap < Math.PI && (!Z.z || (Math.min(...P.map((p) => p[2])) <= Z.z[1] + Z.edge && Math.max(...P.map((p) => p[2])) >= Z.z[0] - Z.edge));
}

// ---- the lines it was made on ----
const crossing = (G, a, b) => { const x = G?.x.find((g) => g.label === a), y = G?.y.find((g) => g.label === b); return x && y ? gridPoint(G, x.at, y.at) : null; };
export function lineUp(state, zone) {
  const all = gridsOf(state), on = zone.pts.map((p) => { for (const G of all) for (const x of G.x) for (const y of G.y) { const q = gridPoint(G, x.at, y.at); if (Math.hypot(q[0] - p[0], q[1] - p[1]) <= 1) return [G.id || '', x.label, y.label]; } return null; });
  const onZ = zone.z?.map((v) => state.levels.find((l) => Math.abs(l.z - v) <= 1)?.name ?? null), { on: _, onZ: __, ...rest } = zone;
  return cleanZone({ ...rest, on, ...(onZ ? { onZ } : {}) }).zone;
}
export function movedOff(state, zone) {
  const all = gridsOf(state); let n = 0;
  zone.on?.forEach((o, i) => { if (!o) return; const q = crossing(all.find((G) => (G.id || '') === o[0]), o[1], o[2]), p = zone.pts[i]; if (!q || Math.hypot(q[0] - p[0], q[1] - p[1]) > 1.5) n++; });
  zone.onZ?.forEach((o, i) => { if (o === null) return; const l = state.levels.find((q) => q.name === o); if (!l || Math.abs(l.z - zone.z[i]) > 1.5) n++; });
  return n;
}
