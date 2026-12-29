/* SPDX-License-Identifier: Apache-2.0 */
/**
 * clash.js — clash check between the steel parts and footings (0.4 D15). No DOM. Millimeters.
 *
 *   clashCheck(state, built, { tol = 1, phases = null }) → { clashes: [clash], pairs, checked, ms }
 *   clash = { a, b (refs), aPart, bPart (part ids or 'footing:<id>'), depth (mm, how far one is in the other),
 *             at ([x, y, z] a point inside both), kind: 'steel' | 'concrete', own? (the connection both belong to) }
 *
 * Two solids clash when one reaches more than `tol` into the other; parts that only touch (a plate on a flange, a
 * base plate on its footing) do not. Not reported, because the model means them to meet:
 *   - the members a connection joins with each other (a beam's end at its column), unless its kind keeps them clear of each other, and a plate in a tube whose slot is only a note
 *     on the drawing (an older gusset). A connection's own parts are looked at with each other and with its members like any others: they
 *     are made to touch, so what is more than `tol` in is a size that does not fit. Such a clash has `own`, the connection's id;
 *   - bolts and anchor rods (they pass through holes) and rebar; a round member through a hole that is wide enough for it (a sag rod in a purlin's web, askew too);
 *   - the parts of one stair (0.4 D23: treads welded between its stringers), and of one ladder, guard rail or platform
 *     (plantsteel/plantsteel.js: rungs through its stiles);
 *   - Zs of one section lapped one in the other (nestedZs);
 *   - a base plate's shear lug and a footing (0.4 D20: the lug sits in a grout pocket the concrete is formed with).
 * A rolled member is looked at where its steel is (curve-clash.js), but for the connections of a member rolled to one arc: those are made to the straight line between its ends.
 * A brace or beam that runs into a column with no connection between them is a clash: that joint still needs one.
 * Hidden phases can be left out (`phases` = the phase numbers to check).
 *
 * How: a box round each part (section width × depth along its cut length; footings their concrete box) is tested
 * against every other with the separating-axis test; for boxes that meet, points across one part's section (corners,
 * edge midpoints, points just inside each edge and an inner grid) at stations along the stretch where it can meet the other are tested inside the
 * other's true section (with its copes), and the other way round. depth = the largest distance from such a point
 * to the outside of the other part. The stations can stand on both sides of a thin web or flange, so a pair they find
 * nothing in is looked at again along lines: every line of one part, along it and round its two ends, is followed
 * through the other, and the middle of each stretch inside it is the point.
 */
import { copeDepthAt, copeIn } from './cope.js';
import { slotsOf, inSlot, slotGap, slotPlanes } from './part-cuts.js';   // slots in tubes
import { tessellate, arcStep } from './plate.js';
import { sideLoop } from './bend.js';
import { toLocal, toWorld, clipLoopV, endX } from './geom.js';
import { membersOf, kindHas } from './conn-kinds.js';
import { add3 as add, cross3 as cross, dot3 as dot, scale3 as mul, sub3 as sub } from './geom-vec.js';   // shared helpers (0.11 PERF.74; tools/perf/util-copies.mjs)
import { pointInRing } from './geom2d.js';   // shared helpers (0.11 PERF.74)
import { rolledClash } from './curve-clash.js';   // a rolled member
import { rolledPoint, dirAt } from './curve.js';
import { shellClash } from './shell-solid.js';   // a plate rolled, conical or twisted
import { pedSeat } from './foot-rec.js';


/** What a part belongs to. */
const refOf = (p) => (p.member ? { kind: 'member', id: p.member } : p.stair ? { kind: 'stair', id: p.stair } : { kind: 'conn', id: p.conn });

/** A solid to check: { ref, id, kind, phase, frame {o, x, u, v}, L, loops (section, centered), voff, cuts, box (obb) }. */
export function solids(state, built, phases) {
  const keep = (ph) => !phases || phases.has(ph || 1);
  const out = [];
  for (const p of built.parts) {
    if (!keep(p.phase)) continue;
    const w = p.profile.width, d = p.profile.depth;
    const c = add(p.frame.o, add(mul(p.frame.x, p.length / 2), mul(p.frame.v, p.voff)));
    if (p.shell) {   // shell.js: its pieces between two rulings, all with the part's id
      for (const q of shellClash(p)) out.push({ ref: { kind: 'member', id: p.member }, id: p.id, kind: 'steel', phase: p.phase || 1, conn: null, member: p.member, stair: null, plant: null, ...q });
      continue;
    }
    if (p.curve) {   // likewise: straight pieces that follow its line
      for (const q of rolledClash(p)) out.push({ ref: refOf(p), id: p.id, kind: 'steel', phase: p.phase || 1, conn: null, member: p.member, stair: p.stair || null, plant: null, ...q });
      continue;
    }
    if (p.outline) {   // FX.852: a shaped plate as a prism of its outline through its thickness: (u, v, x) → (x, u, v) stays right-handed
      const o = add(p.frame.o, mul(p.frame.v, p.voff - d / 2));
      out.push({ ref: refOf(p), id: p.id, kind: 'steel', phase: p.phase || 1, conn: p.conn, member: p.member, stair: p.stair || null, plant: p.plant || null,
        frame: { o, x: p.frame.v, u: p.frame.x, v: p.frame.u }, L: d, loops: [p.outline.pts, ...(p.outline.inner || [])].map((l) => tessellate(l, arcStep(l))), voff: 0, cuts: [], depth: w, lug: false,
        box: { c, ax: [p.frame.v, p.frame.x, p.frame.u], h: [d / 2, p.length / 2, w / 2] } });
      continue;
    }
    if (p.bends) {   // a bent plate: its side seen along the bends, as wide as it is
      const loop = sideLoop(p.bends, p.profile.t, p.length).map(([x, v]) => [v, x]), xs = loop.map((q) => q[1]), vs = loop.map((q) => q[0]), at = (a) => [Math.min(...a), Math.max(...a)], [v0, v1] = at(vs), [x0, x1] = at(xs), o = add(p.frame.o, add(mul(p.frame.v, p.voff), mul(p.frame.u, -w / 2)));
      out.push({ ref: p.member ? { kind: 'member', id: p.member } : p.stair ? { kind: 'stair', id: p.stair } : { kind: 'conn', id: p.conn }, id: p.id, kind: 'steel', phase: p.phase || 1, conn: p.conn, member: p.member, stair: p.stair || null, plant: p.plant || null,
        frame: { o, x: p.frame.u, u: p.frame.v, v: p.frame.x }, L: w, loops: [loop], voff: 0, cuts: [], depth: x1 - x0, lug: false,
        box: { c: add(o, add(mul(p.frame.u, w / 2), add(mul(p.frame.v, (v0 + v1) / 2), mul(p.frame.x, (x0 + x1) / 2)))), ax: [p.frame.u, p.frame.v, p.frame.x], h: [w / 2, (v1 - v0) / 2, (x1 - x0) / 2] } });
      continue;
    }
    out.push(straightSolid(p, c));
  }
  for (const f of state.footings) {
    if (!keep(f.phase)) continue;
    const a = (Number(f.rotation) || 0) * Math.PI / 180;
    const x = [Math.cos(a), Math.sin(a), 0], u = [-Math.sin(a), Math.cos(a), 0], v = [0, 0, 1];
    const o = add([f.x, f.y, f.top - f.H / 2], mul(x, -f.L / 2));
    const loop = [[-f.B / 2, -f.H / 2], [f.B / 2, -f.H / 2], [f.B / 2, f.H / 2], [-f.B / 2, f.H / 2]];
    // the footing as a "part" along its length: section B × H (u across, v up)
    out.push({ ref: { kind: 'footing', id: f.id }, id: 'footing:' + f.id, kind: 'concrete', phase: f.phase || 1, frame: { o, x, u, v }, L: f.L, loops: [loop], voff: 0, cuts: [], depth: f.H,
      box: { c: [f.x, f.y, f.top - f.H / 2], ax: [x, u, v], h: [f.L / 2, f.B / 2, f.H / 2] } });
    (f.peds || []).forEach((p, i) => { const s = pedSeat(f, i), z = f.top + p.h / 2;   // a pedestal is a piece of its footing
      out.push({ ...out[out.length - 1], id: 'footing:' + f.id, frame: { o: add([s.x, s.y, z], mul(x, -p.w / 2)), x, u, v }, L: p.w, loops: [[[-p.d / 2, -p.h / 2], [p.d / 2, -p.h / 2], [p.d / 2, p.h / 2], [-p.d / 2, p.h / 2]]], depth: p.h, box: { c: [s.x, s.y, z], ax: [x, u, v], h: [p.w / 2, p.d / 2, p.h / 2] } }); });
  }
  return out;
}

/** A part as the straight prism it is; a rolled one as the bar between its ends, which is what the connections of a member rolled to one arc are made to (curve.js). */
export function straightSolid(p, c = add(p.frame.o, add(mul(p.frame.x, p.length / 2), mul(p.frame.v, p.voff)))) {
  const w = p.profile.width, d = p.profile.depth;
  return { ref: p.member ? { kind: 'member', id: p.member } : p.stair ? { kind: 'stair', id: p.stair } : { kind: 'conn', id: p.conn }, id: p.id, kind: 'steel', phase: p.phase || 1, conn: p.conn, member: p.member, stair: p.stair || null, plant: p.plant || null,
    frame: p.frame, L: p.length, loops: p.profile.loops, voff: p.voff, cuts: p.cuts.filter((k) => k.kind === 'cope'), depth: d, lug: !!p.conn && p.id === p.conn + '.lug', ends: p.endCuts ? { endCuts: p.endCuts, length: p.length } : null,   // ends cut on a plane
    ...(slotsOf(p).length ? { slot: p } : {}),   // the part itself: its slots are read from it
    box: { c, ax: [p.frame.x, p.frame.u, p.frame.v], h: [p.length / 2, w / 2, d / 2] } };
}

/**
 * solids(), and for each member rolled to one arc that a connection holds the bar between its ends besides (`only`: the Set of those connections; its pieces have `but`, the same Set).
 * Such a connection is made to that bar, as it always was: its plates and bolts are looked at with it, and everything else with the steel where it is. sees(a, b): are these two compared?
 */
export function solidsHeld(state, built, phases) {
  const S = solids(state, built, phases), arcs = built.parts.filter((p) => p.curve && !p.curve.kind && (!phases || phases.has(p.phase || 1))); if (!arcs.length) return S;
  const by = new Map(arcs.map((p) => [p.id, new Set()])); for (const c of state.connections || []) for (const id of membersOf(c)) by.get(id)?.add(c.id);
  for (const q of S) { const set = by.get(q.id); if (set?.size) q.but = set; }
  return [...S, ...arcs.filter((p) => by.get(p.id).size).map((p) => ({ ...straightSolid(p), only: by.get(p.id) }))];
}
export const seesOf = (q, conn) => (q.only ? q.only.has(conn) : !q.but?.has(conn));
const sees = (a, b) => seesOf(a, b.conn) && seesOf(b, a.conn);

/**
 * A grid over the solids' boxes (0.10 PERF.36 / FX.144): `near(p)` gives the solids whose box (grown by `margin`) can hold the point p, in the
 * order of the list, so a loop over them finds the same first hit as a loop over every solid; `pairs()` gives every pair of indices whose
 * boxes share a grid cell, i < j, sorted, a superset of the pairs whose boxes overlap (not of two pieces of one rolled member). Cost is O(solids), not O(solids squared).
 * `first`: only so many of the list to begin with; `grow(n)` puts in the next n, for who does other things in between (constructability.js). Nothing is asked before all are in.
 */
export function solidIndex(S, { cell = 1000, margin = 3, first = S.length } = {}) {
  // 0.11 PERF.36: a cell's key is one number (16 bits a coordinate: +-32,768 cells, 32.7 km at 1 m cells; a model past that only aliases far cells, which adds candidates the box test drops), not a string, and the
  // boxes' reach is worked without arrays: same cells, same lists, about a third of the time and far less garbage at 58,000 solids
  const grid = new Map(), O = 32768, key = (x, y, z) => ((x + O) * 65536 + (y + O)) * 65536 + (z + O);
  let done = 0;
  const put = (i) => {
    const q = S[i], A = q.box.ax, h = q.box.h, c = q.box.c;
    const ex = Math.abs(A[0][0]) * h[0] + Math.abs(A[1][0]) * h[1] + Math.abs(A[2][0]) * h[2] + margin;
    const ey = Math.abs(A[0][1]) * h[0] + Math.abs(A[1][1]) * h[1] + Math.abs(A[2][1]) * h[2] + margin;
    const ez = Math.abs(A[0][2]) * h[0] + Math.abs(A[1][2]) * h[1] + Math.abs(A[2][2]) * h[2] + margin;
    const x0 = Math.floor((c[0] - ex) / cell), x1 = Math.floor((c[0] + ex) / cell);
    const y0 = Math.floor((c[1] - ey) / cell), y1 = Math.floor((c[1] + ey) / cell);
    const z0 = Math.floor((c[2] - ez) / cell), z1 = Math.floor((c[2] + ez) / cell);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
      const k = key(x, y, z);
      const l = grid.get(k);
      if (l) l.push(i); else grid.set(k, [i]);
    }
  };
  const grow = (n) => { for (const to = Math.min(S.length, done + n); done < to; done++) put(done); };
  grow(first);
  const none = [], solidsOf = new Map();   // a cell's solids, mapped once
  const inCell = (k) => { let m = solidsOf.get(k); if (!m) { const l = grid.get(k); m = l ? l.map((i) => S[i]) : none; solidsOf.set(k, m); } return m; };
  return {
    grow,
    near(p) { return inCell(key(Math.floor(p[0] / cell), Math.floor(p[1] / cell), Math.floor(p[2] / cell))); },
    /** The solids whose box can reach the axis-aligned box [lo, hi] (grown by `reach`), once each, in the list's order: what a check that looks `reach` away must see. */
    within(lo, hi, reach = 0) {
      const a = [0, 1, 2].map((k) => Math.floor((lo[k] - reach) / cell)), b = [0, 1, 2].map((k) => Math.floor((hi[k] + reach) / cell));
      const ids = new Set();
      for (let x = a[0]; x <= b[0]; x++) for (let y = a[1]; y <= b[1]; y++) for (let z = a[2]; z <= b[2]; z++) { const l = grid.get(key(x, y, z)); if (l) for (const i of l) ids.add(i); }
      return [...ids].sort((p, q) => p - q).map((i) => S[i]);
    },
    pairs() {
      const seen = new Set(), out = [];
      for (const l of grid.values()) for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) {
        const i = l[a], j = l[b]; if (S[i].open && S[i].id === S[j].id) continue;   // two pieces of one rolled member
        const k = i * S.length + j;   // l is ascending, so i < j
        if (!seen.has(k)) { seen.add(k); out.push([i, j]); }
      }
      return out.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    },
  };
}

/** Oriented boxes overlap (separating-axis test, 15 axes), allowing `tol` of contact. */
export function obbOverlap(A, B, tol = 0) {
  const T = sub(B.c, A.c);
  const axes = [...A.ax, ...B.ax];
  for (const a of A.ax) for (const b of B.ax) { const c = cross(a, b); if (Math.hypot(...c) > 1e-9) axes.push(c); }
  for (const L of axes) {
    const n = Math.hypot(...L), l = mul(L, 1 / n);
    const ra = A.h.reduce((s, h, i) => s + h * Math.abs(dot(A.ax[i], l)), 0);
    const rb = B.h.reduce((s, h, i) => s + h * Math.abs(dot(B.ax[i], l)), 0);
    if (Math.abs(dot(T, l)) > ra + rb - tol) return false;
  }
  return true;
}

/** [x, y] point in a loop: the shared ray cast (lib/geom2d pointInRing, the same arithmetic; 0.11 PERF.74). */
function inPoly(p, loop) { return pointInRing(p[0], p[1], loop); }
function edgeDist(p, loop) {
  let best = Infinity;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const a = loop[j], b = loop[i], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
    const t = L2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)) : 0;
    best = Math.min(best, Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy));
  }
  return best;
}
/** The section of a solid at station x (copes cut away), as loops. */
export function loopsAt(S, x) {
  let loops = S.loops;
  for (const c of S.cuts) {
    const inCope = c.end === 'start' ? x < c.length : x > S.L - c.length;
    if (!inCope) continue;
    const cd = copeDepthAt(c, c.end === 'start' ? x : S.L - x);   // a cut at an angle: its depth here
    loops = loops.map((l, k) => (k === 0 ? (c.side === 'top' ? clipLoopV(l, S.depth / 2 - cd, true) : clipLoopV(l, -S.depth / 2 + cd, false)) : l)).filter((l) => l && l.length);
  }
  return loops;
}
/** How far a world point is inside solid S (≤ 0: outside). 0.11 PERF.36: the same sums as toLocal, inPoly and edgeDist, without the arrays. */
export function depthIn(S, w) {
  const f = S.frame, o = f.o;
  const d0 = w[0] - o[0], d1 = w[1] - o[1], d2 = w[2] - o[2];
  const x = d0 * f.x[0] + d1 * f.x[1] + d2 * f.x[2];
  if (x <= 0 || x >= S.L) return 0;
  const loops = S.cuts.length ? loopsAt(S, x) : S.loops;
  if (!loops.length) return 0;
  const p = [d0 * f.u[0] + d1 * f.u[1] + d2 * f.u[2], d0 * f.v[0] + d1 * f.v[1] + d2 * f.v[2] - S.voff];
  const x0 = S.ends ? endX(S.ends, 'start', p[0], p[1]) : 0, x1 = S.ends ? endX(S.ends, 'end', p[0], p[1]) : S.L;
  if (x <= x0 || x >= x1) return 0;
  if (!inPoly(p, loops[0])) return 0;
  for (let k = 1; k < loops.length; k++) if (inPoly(p, loops[k])) return 0;
  let best = Math.min(S.open?.start && !S.ends?.endCuts.start ? Infinity : x - x0, S.open?.end && !S.ends?.endCuts.end ? Infinity : x1 - x);   // open: the next piece of a rolled member goes on from there
  for (let k = 0; k < loops.length; k++) { const e = edgeDist(p, loops[k]); if (e < best) best = e; }
  if (S.slot) best = Math.min(best, slotGap(S.slot, x, p[0], p[1]));
  return best;
}
/** How far a ray from p along d runs before it meets an edge of the loops (Infinity if never). */
function rayExit(p, d, loops) {
  let best = Infinity;
  for (const loop of loops) for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const a = loop[j], b = loop[i], e = [b[0] - a[0], b[1] - a[1]];
    const den = d[0] * e[1] - d[1] * e[0];
    if (Math.abs(den) < 1e-12) continue;
    const w = [a[0] - p[0], a[1] - p[1]];
    const t = (w[0] * e[1] - w[1] * e[0]) / den, u = (w[0] * d[1] - w[1] * d[0]) / den;
    if (t > 1e-6 && u >= -1e-9 && u <= 1 + 1e-9) best = Math.min(best, t);
  }
  return best;
}
/** Points across A's section (corners, edge midpoints, an inner grid) at stations over [t0, t1]. */
function samples(A, t0, t1, tol) {
  const sec = sectionPoints(A, tol);
  const pts = [];
  const n = Math.max(2, Math.min(40, Math.ceil((t1 - t0) / 10)));
  for (let k = 0; k <= n; k++) {
    const x = t0 + (t1 - t0) * k / n;
    for (const [u, v] of sec) if (!coped(A, x, v) && !(A.slot && inSlot(A.slot, x, u, v)) && (!A.ends || (x >= endX(A.ends, 'start', u, v) && x <= endX(A.ends, 'end', u, v)))) pts.push(toWorld(A.frame, x, u, v, A.voff));
  }
  if (A.ends) for (const [u, v] of sec) for (const end of ['start', 'end']) { const x = endX(A.ends, end, u, v); if (A.ends.endCuts[end] && x >= t0 && x <= t1 && !coped(A, x, v) && !(A.slot && inSlot(A.slot, x, u, v))) pts.push(toWorld(A.frame, x, u, v, A.voff)); }   // the cut face itself
  return pts;
}
/** The points across A's section that samples() takes at each station; worked once per solid and tolerance (0.11 PERF.36: they were worked per pair). */
function sectionPoints(A, tol) {
  if (A._sec && A._secTol === tol) return A._sec;
  const sec = [];
  const inside = (q) => inPoly(q, A.loops[0]) && !A.loops.slice(1).some((h) => inPoly(q, h));
  const step = tol + 1;                                        // just inside each edge: thin webs and flanges are sampled too
  for (const loop of A.loops) for (let i = 0; i < loop.length; i++) {
    const a = loop[i], b = loop[(i + 1) % loop.length], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    sec.push(a, m);
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 1e-9) continue;
    const n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L];
    for (const sg of [1, -1]) {
      const q = [m[0] + sg * n[0] * step, m[1] + sg * n[1] * step];
      if (!inside(q)) continue;
      sec.push(q);
      // halfway across the material from this edge (the middle of a flange or web)
      const d = [sg * n[0], sg * n[1]], tx = rayExit(m, d, A.loops);
      if (tx > 2 * step) sec.push([m[0] + d[0] * tx / 2, m[1] + d[1] * tx / 2]);
    }
  }
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [u, v] of A.loops[0]) { x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); }
  const N = 7;
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
    const q = [x0 + (x1 - x0) * i / N, y0 + (y1 - y0) * j / N];
    if (inside(q)) sec.push(q);
  }
  A._sec = sec; A._secTol = tol;
  return sec;
}
/** The stretch of A (along its axis) whose box can reach B's box: [t0, t1] or null. */
function reach(A, B) {
  // B's box corners in A's frame; A's x-range clipped to them, padded by A's own half size
  const corners = [];
  for (const sx of [-1, 1]) for (const su of [-1, 1]) for (const sv of [-1, 1]) corners.push(add(B.box.c, add(mul(B.box.ax[0], sx * B.box.h[0]), add(mul(B.box.ax[1], su * B.box.h[1]), mul(B.box.ax[2], sv * B.box.h[2])))));
  const xs = corners.map((c) => dot(sub(c, A.frame.o), A.frame.x));
  const pad = Math.hypot(A.box.h[1], A.box.h[2]);
  const t0 = Math.max(0, Math.min(...xs) - pad), t1 = Math.min(A.L, Math.max(...xs) + pad);
  return t1 > t0 ? [t0, t1] : null;
}

/** Is station x, height v of a part taken away by one of its copes? */
const coped = (S, x, v) => S.cuts.some((c) => (c.end === 'start' ? x < c.length : x > S.L - c.length) && (c.side === 'top' ? v : -v) > S.depth / 2 - copeDepthAt(c, c.end === 'start' ? x : S.L - x));
/** The lines a part is followed along, each two world points: along it over [t0, t1] at the points samples() takes, and round its end faces. */
function linesOf(P, t0, t1, tol) {
  const out = [], x0 = (u, v) => (P.ends ? endX(P.ends, 'start', u, v) : 0), x1 = (u, v) => (P.ends ? endX(P.ends, 'end', u, v) : P.L);
  for (const [u, v] of sectionPoints(P, tol)) {
    const a = Math.max(t0, x0(u, v)), b = Math.min(t1, x1(u, v));
    if (b > a) out.push([toWorld(P.frame, a, u, v, P.voff), toWorld(P.frame, b, u, v, P.voff)]);
  }
  for (const [e, at] of [['start', x0], ['end', x1]]) if (!P.open?.[e] || P.ends?.endCuts[e]) for (const loop of P.loops) {
    const ring = loop.map(([u, v]) => { const x = at(u, v); return x >= t0 - 1e-6 && x <= t1 + 1e-6 ? toWorld(P.frame, x, u, v, P.voff) : null; });
    ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]; if (a && b) out.push([a, b]); });
  }
  return out;
}
/**
 * The line a → b of part P where it is deepest in Q: { depth, at }, or null when no stretch of it goes in by more than tol. The line is cut
 * wherever it can pass a face of Q (its section's edges, its ends, its copes), so each piece is all inside or all outside and its middle tells.
 */
function deepestOn(P, Q, a, b, tol) {
  const f = Q.frame, d = sub(b, a), p = toLocal(f, a, Q.voff), dx = dot(d, f.x), du = dot(d, f.u), dv = dot(d, f.v), len = Math.hypot(dx, du, dv);
  if (len <= 2 * tol) return null;                               // too short to have a point tol inside
  // the stretch in Q's box, less tol all round: most lines miss it
  if (!Q._lim) { const us = Q.loops[0].map((q) => q[0]), vs = Q.loops[0].map((q) => q[1]); Q._lim = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)]; }
  let s0 = 0, s1 = 1;
  for (const [p0, dp, lo, hi] of [[p.x, dx, 0, Q.L], [p.u, du, Q._lim[0], Q._lim[1]], [p.v, dv, Q._lim[2], Q._lim[3]]]) {
    if (Math.abs(dp) < 1e-9) { if (p0 < lo + tol || p0 > hi - tol) return null; continue; }
    const q0 = (lo + tol - p0) / dp, q1 = (hi - tol - p0) / dp;
    s0 = Math.max(s0, Math.min(q0, q1)); s1 = Math.min(s1, Math.max(q0, q1));
    if (s1 <= s0) return null;
  }
  const at = [s0, s1], put = (s) => { if (s > s0 && s < s1) at.push(s); };
  for (const loop of Q.loops) for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const g = loop[j], eu = loop[i][0] - g[0], ev = loop[i][1] - g[1], den = du * ev - dv * eu;
    if (Math.abs(den) < 1e-9) continue;
    const wu = g[0] - p.u, wv = g[1] - p.v, k = (wu * dv - wv * du) / den;
    if (k >= -1e-9 && k <= 1 + 1e-9) put((wu * ev - wv * eu) / den);
  }
  if (Q.ends) for (const end of ['start', 'end']) { const g = (s) => p.x + s * dx - endX(Q.ends, end, p.u + s * du, p.v + s * dv), g0 = g(0), g1 = g(1); if (g0 !== g1) put(g0 / (g0 - g1)); }   // a plane; near enough for a saddle
  for (const [S, q, qx, qv] of [[Q, p, dx, dv], ...(P.cuts.length ? [[P, toLocal(P.frame, a, P.voff), dot(d, P.frame.x), dot(d, P.frame.v)]] : [])]) for (const c of S.cuts) {
    if (qx) put(((c.end === 'start' ? c.length : S.L - c.length) - q.x) / qx);
    const slope = (copeIn(c) - c.depth) / c.length, g = (s) => (c.side === 'top' ? 1 : -1) * (q.v + s * qv) - S.depth / 2 + c.depth + slope * (c.end === 'start' ? q.x + s * qx : S.L - q.x - s * qx), g0 = g(0), g1 = g(1);
    if (g0 !== g1) put(g0 / (g0 - g1));
  }
  for (const S of [Q, P]) if (S.slot) {   // where the line can pass a side of a slot
    const q = S === Q ? p : toLocal(S.frame, a, S.voff), D = [dot(d, S.frame.x), dot(d, S.frame.u), dot(d, S.frame.v)];
    for (const { n, at: c } of slotPlanes(S.slot)) { const k = D[0] * n[0] + D[1] * n[1] + D[2] * n[2]; if (Math.abs(k) > 1e-9) put((c - q.x * n[0] - q.u * n[1] - q.v * n[2]) / k); }
  }
  at.sort((x, y) => x - y);
  let best = null;
  for (let i = 1; i < at.length; i++) {
    if ((at[i] - at[i - 1]) * len < 1e-6) continue;
    const w = add(a, mul(d, (at[i] + at[i - 1]) / 2)), depth = depthIn(Q, w);
    if (!(depth > tol) || (best && depth <= best.depth)) continue;
    if (P.cuts.length) { const l = toLocal(P.frame, w, P.voff); if (coped(P, l.x, l.v)) continue; }   // steel a cope took away
    if (P.slot) { const l = toLocal(P.frame, w, P.voff); if (inSlot(P.slot, l.x, l.u, l.v)) continue; }
    best = { depth, at: w };
  }
  return best;
}

/** The pairs a connection holds together: Set of "idA|idB" (part ids, both ways). A part is not moved because of them (clash-fix.js); clashCheck leaves out only those of two members. */
export function intended(state, built) {
  const ok = new Set();
  const pair = (a, b) => { ok.add(a + '|' + b); ok.add(b + '|' + a); };
  // 0.11 PERF.36: the parts of each connection grouped once (it was a filter over every part per connection: connections x parts, 8 s at 28,500)
  const byConn = new Map();
  for (const p of built.parts) if (p.conn) { const l = byConn.get(p.conn); if (l) l.push(p); else byConn.set(p.conn, [p]); }
  for (const c of state.connections) {
    const ids = membersOf(c);
    if (!kindHas(c, 'clear')) for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) pair(ids[i], ids[j]);
    for (const p of byConn.get(c.id) || []) for (const id of ids) pair(p.id, id);
  }
  // FX.852: the parts of one welded assembly (a built-up member, an imported one) are meant to meet
  const welded = new Map();
  for (const p of built.parts) if (p.member && p.attachTo) { const l = welded.get(p.attachTo); if (l) l.push(p.id); else welded.set(p.attachTo, [p.attachTo, p.id]); }
  for (const l of welded.values()) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) pair(l[i], l[j]);
  for (const [a, b] of nestedZs(built)) pair(a, b);
  return ok;
}

/** Zs of one section lapped one in the other: the same way round, a thickness out and a thickness up. Their lips would meet; thin steel gives way that much when they are bolted together. */
export function nestedZs(built) {
  const at = new Map(), out = [], CELL = 50;
  for (const p of built.parts) {
    if (p.profile?.kind !== 'Z' || p.curve || !p.frame) continue;
    const f = p.frame, s = [f.x, f.u].map((d) => (d.find((c) => Math.abs(c) > 1e-6) < 0 ? -1 : 1)), v = f.v, o = add(f.o, mul(f.v, p.voff || 0)), y = [dot(o, f.u) * s[1], dot(o, v)];   // half round about any of its axes but its own it is another shape
    const same = [p.profile.name, ...mul(f.x, s[0]), ...mul(f.u, s[1]), ...v].map((c) => (typeof c === 'number' ? (Math.round(c * 1e3) + 0) : c)).join(), x = [dot(o, f.x) * s[0], dot(add(o, mul(f.x, p.length)), f.x) * s[0]].sort((a, b) => a - b), t = p.profile.tw;
    const q = { id: p.id, y, x, t, way: s[1] }, c = y.map((k) => Math.floor(k / CELL));
    for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) for (const r of at.get([same, c[0] + i, c[1] + j].join('|')) || []) {
      const du = (q.y[0] - r.y[0]) * q.way, dv = q.y[1] - r.y[1], near = (k) => Math.abs(Math.abs(k) - t) < 0.3 * t;
      if (near(du) && near(dv) && du * dv > 0 && Math.min(q.x[1], r.x[1]) - Math.max(q.x[0], r.x[0]) > 0) out.push([q.id, r.id]);
    }
    const k = [same, ...c].join('|'), l = at.get(k); if (l) l.push(q); else at.set(k, [q]);
  }
  return out;
}

/** How far two solids are in each other: { depth, at } at the deepest point found, or null when it is no more than tol. stop(point): enough, when it is true. */
export function overlapOf(A, B, tol = 1, stop = null) {
  let best = null;
  for (const [P, Q] of [[A, B], [B, A]]) {
    const r = reach(P, Q);
    if (!r) continue;
    for (const w of samples(P, r[0], r[1], tol)) {
      const d = depthIn(Q, w);
      if (d > tol && (!best || d > best.depth)) best = { depth: d, at: w };
      if (stop && d > tol && stop(w)) return { depth: d, at: w };
    }
  }
  if (stop) best = null; else if (best) return best;
  for (const [P, Q] of [[A, B], [B, A]]) {
    const r = reach(P, Q);
    if (!r) continue;
    for (const [a, b] of linesOf(P, r[0], r[1], tol)) {
      const d = deepestOn(P, Q, a, b, tol);
      if (!d || (best && d.depth <= best.depth)) continue;
      if (stop) { if (stop(d.at)) return d; } else best = d;
    }
  }
  return best;
}

/** The plates in a tube that has no slot in the model because its connection only says so on the drawing: "tube|plate", both ways. */
function slotNotes(built) {
  const out = new Set();
  for (const w of built.welds) if ((w.slot || w.whereKey === 'conn.weld.knife') && !w.between.some((id) => { const p = built.byId.get(id); return p && slotsOf(p).length; })) { out.add(w.between[0] + '|' + w.between[1]); out.add(w.between[1] + '|' + w.between[0]); }
  return out;
}

/** Does the round member R go through a hole of the part P that has room for it? */
function throughHole(built, R, P) {
  const r = built.byId.get(R.id), p = built.byId.get(P.id); if (r?.profile?.kind !== 'CHS' || !p?.holes?.length) return false;
  if (r.curve || p.curve) return p.holes.some((h) => {   // the round one's straight piece, and the hole where the steel is
    if (h.slot || !(h.d > r.profile.D)) return false; const web = h.face === 'web', D = p.curve ? dirAt(p, h.x) : p.frame, n = web ? D.u : D.v, y = h.face === 'top' ? p.profile.depth / 2 : h.face === 'bottom' ? -p.profile.depth / 2 : 0;
    const k = dot(R.frame.x, n); if (Math.abs(k) < 0.98) return false;
    const c = p.curve ? rolledPoint(p, h.x, web ? 0 : h.y, web ? h.y : y) : toWorld(p.frame, h.x, web ? 0 : h.y, web ? h.y : y, p.voff || 0), q = sub(c, add(R.frame.o, mul(R.frame.v, R.voff || 0))), s = dot(q, n) / k;
    return s > -50 && s < R.L + 50 && Math.hypot(...sub(q, mul(R.frame.x, s))) <= (h.d - r.profile.D) / 2 + 0.3;
  });
  const o = toLocal(p.frame, add(r.frame.o, mul(r.frame.v, r.voff)), p.voff), d = [dot(r.frame.x, p.frame.x), dot(r.frame.x, p.frame.u), dot(r.frame.x, p.frame.v)];
  return p.holes.some((h) => {
    if (h.slot || !(h.d > r.profile.D)) return false;
    const web = h.face === 'web', n = web ? d[1] : d[2], c = Math.abs(n), D = r.profile.D; if (c < 0.7) return false;
    const wide = c < 0.98 ? D / c + (p.profile.tw ?? p.profile.t ?? 0) * Math.sqrt(1 - c * c) / c : D; if (h.d < wide) return false;   // askew it takes more room
    const y = web ? (p.profile.kind === 'C' || p.profile.kind === 'LC' ? (p.profile.tw - p.profile.width) / 2 : 0) : h.face === 'top' ? p.profile.depth / 2 : h.face === 'bottom' ? -p.profile.depth / 2 : 0, s = (y - (web ? o.u : o.v)) / n;
    return Math.hypot(o.x + d[0] * s - h.x, (web ? o.v + d[2] * s : o.u + d[1] * s) - h.y) <= (h.d - wide) / 2 + 0.3;
  });
}

export function clashCheck(state, built, { tol = 1, phases = null } = {}) {
  const t0 = Date.now();
  const S = solidsHeld(state, built, phases);
  const skip = intended(state, built);
  const noted = slotNotes(built), held = new Map(state.connections.map((c) => [c.id, new Set(membersOf(c))]));
  const clashes = [], shells = new Set([...built.parts.filter((p) => p.shell || p.curve).map((p) => p.id), ...state.footings.filter((f) => f.peds).map((f) => 'footing:' + f.id)]), deepest = new Map();
  let pairs = 0;
  for (const [i, j] of solidIndex(S, { margin: tol + 1 }).pairs()) {
    const A = S[i], B = S[j];
    if (A.kind === 'concrete' && B.kind === 'concrete') continue;
    if (A.id === B.id) continue;                                 // two pieces of one formed plate or rolled member
    if ((A.but || A.only || B.but || B.only) && !sees(A, B)) continue;
    if (skip.has(A.id + '|' + B.id) && !(A.conn || B.conn)) continue;   // two members a connection joins, or welded together
    if (noted.has(A.id + '|' + B.id)) continue;
    if (A.stair && A.stair === B.stair) continue;                // the stringers and treads of one stair (welded together)
    if (A.plant && A.plant === B.plant) continue;                // the rungs and stiles of one ladder, the rails and posts of one guard rail
    if ((A.kind === 'concrete' && B.lug) || (B.kind === 'concrete' && A.lug)) continue;
    if (!obbOverlap(A.box, B.box, tol)) continue;
    if (A.member && B.member && (throughHole(built, A, B) || throughHole(built, B, A))) continue;
    pairs++;
    const best = overlapOf(A, B, tol);
    const own = best && (A.conn && A.conn === B.conn ? A.conn : A.conn && held.get(A.conn)?.has(B.id) ? A.conn : B.conn && held.get(B.conn)?.has(A.id) ? B.conn : null);
    if (best && (shells.has(A.id) || shells.has(B.id))) { const k = [A.id, B.id].sort().join('|'), had = deepest.get(k); if (had) { if (best.depth > had.depth) { had.depth = Math.round(best.depth * 10) / 10; had.at = best.at.map((v) => Math.round(v * 10) / 10); } continue; } }   // once for a pair, at its deepest
    if (best) clashes.push({ a: A.ref, b: B.ref, aPart: A.id, bPart: B.id, depth: Math.round(best.depth * 10) / 10, at: best.at.map((v) => Math.round(v * 10) / 10), kind: A.kind === 'concrete' || B.kind === 'concrete' ? 'concrete' : 'steel', ...(own ? { own } : {}) });
    if (best && (shells.has(A.id) || shells.has(B.id))) deepest.set([A.id, B.id].sort().join('|'), clashes[clashes.length - 1]);
  }
  clashes.sort((a, b) => b.depth - a.depth);
  return { clashes, pairs, checked: new Set(S.map((q) => q.id)).size, ms: Date.now() - t0 };
}

