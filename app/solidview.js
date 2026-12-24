/* SPDX-License-Identifier: Apache-2.0 */
/**
 * solidview.js — a close view of a few parts with hidden lines removed, for detail drawings. No DOM. Millimeters.
 *
 *   partSolid(part) / boltSolids(bolt) → solids      from the built model (build.js)
 *   viewOf(solids, { o, R, U, N, win, near, far, spots }) → { lines: [[a, b]], cut: [[a, b]], breaks: [[a, b]], hidden: [[a, b]], tips, seen, top }
 *     o        the point of the model at (0, 0) of the view; R right, U up, N toward the eye (R × U = N)
 *     win      [x0, x1, y0, y1], what the view shows, mm from o
 *     near     cutting plane, mm from o along N: what stands in front is taken away, and what it cuts goes in `cut`
 *     far      how deep the view looks, mm from o along N (a negative number behind the cut): what is farther is left out, and an edge ends there
 *     spots    [{ p, … }] points of the model (a hole's middle): `seen` has those nothing hides
 *     top      (x, y) → the id of the part one sees there, '' for a bolt, null for nothing
 *     tips     [{ part, p }] for each part that shows: the middle of its longest line, for a mark's leader
 *     behind   id of a part that hides what is wanted (a column's near flange), or a list of them: the edges it covers, its own among them, go in `hidden`
 *     only     id of the one part whose lines are wanted; the others only hide them
 *     step     how far apart an edge is tried for something in front of it, mm (a whole member at 1:50 needs no 5 mm)
 *     lines    the edges that can be seen, [x, y] in the view; breaks: where the window cuts a member short
 *
 * A solid is an extrusion: a ring (and its holes) at one end, the same ring at the other, joined by plane faces. An edge is
 * sampled along its length and each change from seen to hidden is then found by halving, so it ends where it should within
 * a hundredth of a millimeter on paper. Meant for a connection at a time, not for a whole building.
 */
import { add, sub, mul, dot, cross, norm, toWorld, endX } from './geom.js';
import { hardware } from './bolt-size.js';   // the true sizes of a bolt made by the rule
import { worldLoops } from './plate.js';
import { slotDir, slotRing } from './slot.js';
import { rolledPoint, stations as arcStations } from './curve.js';   // a member rolled to an arc
import { formed, breaks as foldBreaks } from './bend.js';   // a plate bent on a press brake
import { copeDepthAt, copeSloped } from './cope.js';
import { slotsOf, shellOf, shapeOfCut } from './part-cuts.js';   // slots in tubes
import { shellView } from './shell-solid.js';   // a plate rolled, conical or twisted

const face = (loops) => {
  const l = loops[0];
  let n = [0, 0, 0];
  for (let i = 1; i + 1 < l.length; i++) n = add(n, cross(sub(l[i], l[0]), sub(l[i + 1], l[0])));
  n = norm(n);
  return { loops, n, d: dot(n, l[0]) };
};

/** Rings a[k][i] → b[k][i] (k = 0 the outline, then its holes) as a solid: faces and edges. `round`: its sides are one curved face. */
export function extrude(a, b, { round = false, ...info } = {}) {
  const ends = [face(a), face(b)], faces = [...ends], edges = [];
  a.forEach((ring, k) => {
    const to = b[k], n = ring.length;
    const sides = ring.map((p, i) => face([[p, ring[(i + 1) % n], to[(i + 1) % n], to[i]]]));
    faces.push(...sides);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, hole = k > 0, before = sides[(i + n - 1) % n], after = sides[i];
      edges.push({ a: ring[i], b: ring[j], f: [ends[0], after], sharp: true, hole }, { a: to[i], b: to[j], f: [ends[1], after], sharp: true, hole },
        { a: ring[i], b: to[i], f: [before, after], sharp: !round && Math.abs(dot(before.n, after.n)) < 0.9, hole });
    }
  });
  return { faces, edges, ends, ...info };
}

function prism(c, axis, h, r, n, info) {
  const z = norm(axis), e1 = norm(cross(z, Math.abs(z[2]) > 0.9 ? [0, 1, 0] : [0, 0, 1])), e2 = cross(z, e1);
  const ring = (p) => Array.from({ length: n }, (_, i) => { const t = (i + 0.5) * 2 * Math.PI / n; return add(p, add(mul(e1, r * Math.cos(t)), mul(e2, r * Math.sin(t)))); });
  return extrude([ring(c)], [ring(add(c, mul(z, h)))], { round: n > 8, ...info });
}

/** A part as a solid: a plate with its outline and holes, a member with its section, its cut ends and its copes. */
export function partSolid(part) {
  if (part.shell) return shellView(part);
  if (part.curve || part.bends) return formedSolid(part);
  if (part.profile.kind === 'PL') {
    const t = part.profile.t / 2;
    const holes = part.holes.filter((h) => h.face === 'plate').map((h) => (v) => (h.slot ? slotRing([h.x, h.y], h.d / 2, h.slot.run / 2, slotDir(h)) : Array.from({ length: 16 }, (_, i) => { const a = i * Math.PI / 8; return [h.x + h.d / 2 * Math.cos(a), h.y + h.d / 2 * Math.sin(a)]; })).map(([x, y]) => toWorld(part.frame, x, y, v, part.voff || 0)));
    return extrude([...worldLoops(part, -t), ...holes.map((h) => h(-t))], [...worldLoops(part, t), ...holes.map((h) => h(t))], { part, plate: true });
  }
  if (slotsOf(part).length) return slottedSolid(part);
  const copes = (part.cuts || []).filter((c) => c.kind === 'cope' && c.length > 0);
  if (copes.length && part.profile.loops.length === 1 && !part.endCuts) return copedSolid(part, copes);
  const end = (e) => part.profile.loops.map((l) => l.map(([u, v]) => toWorld(part.frame, endX(part, e, u, v), u, v, part.voff || 0)));
  return extrude(end('start'), end('end'), { part });
}

/** A tube with slots (part-cuts.js). */
function slottedSolid(part) {
  const own = slotsOf(part).some((c) => shapeOfCut(c, part).solid), S = shellOf(part), w = (q) => toWorld(part.frame, q[0], q[1], q[2], part.voff || 0), dir = (n, x) => norm(add(mul(part.frame.x, x), add(mul(part.frame.u, n[0]), mul(part.frame.v, n[1]))));
  const sides = S.sides.map((s) => { const l = [...s.lo, ...[...s.hi].reverse()].map(w), n = dir(s.n, 0); if (own && s.cut) return face([l]);   // a cut's own face leans as it was cut
     return { loops: [l], n, d: dot(n, l[0]) }; });
  const caps = S.caps.map((c) => face(c.loops.map((l) => l.map(w)))), of = (i) => (i < 0 ? caps[-1 - i] : sides[i]);
  return { faces: [...sides, ...caps], edges: S.edges.map((e) => ({ a: w(e.a), b: w(e.b), f: e.side.map(of), sharp: e.sharp, hole: false })), ends: caps, part };   // every piece of its ends: its farthest points are among them
}

/**
 * A rolled member (curve.js) or a bent plate (bend.js): its section carried through stations along it, a piece of plane faces
 * between each two. The pieces' rings are edges only at the part's two ends; along it, the edges where the faces turn sharply.
 * Copes are cut out of a rolled one. Holes are not cut (their places are drawn from the part's holes).
 */
function formedSolid(part) {
  const L = part.length, p = part.profile, vo = part.voff || 0;
  const at = part.curve ? (x, u, v) => rolledPoint(part, x, u, v)
    : (x, u, v) => { const [V, X] = formed(part.bends, v, x); return toWorld(part.frame, X, u, V, vo); };
  const loops = p.kind === 'PL' ? [[[-p.b / 2, -p.t / 2], [p.b / 2, -p.t / 2], [p.b / 2, p.t / 2], [-p.b / 2, p.t / 2]]] : p.loops;
  const copes = part.curve && loops.length === 1 ? (part.cuts || []).filter((c) => c.kind === 'cope' && c.length > 0) : [], span = (c) => (c.end === 'start' ? [0, Math.min(c.length, L / 2)] : [L - Math.min(c.length, L / 2), L]);
  const xs = [...new Set([0, ...(part.curve ? arcStations(part.curve, 0, L) : foldBreaks(part.bends)).filter((x) => x > 0 && x < L), ...copes.flatMap(span), L])].sort((a, b) => a - b);
  // what the copes leave of the section between two stations; a cut at an angle is followed from one to the next
  const left = (x, mid) => copes.reduce((r, c) => { const [a, b] = span(c), top = c.side === 'top' ? 1 : -1; return mid > a && mid < b ? keepSide(r, top * (p.depth / 2 - copeDepthAt(c, c.end === 'start' ? x : L - x)), -top) : r; }, loops[0]);
  const loopsAt = (x, mid) => (copes.length ? [left(x, mid)] : loops);
  const ring = (x, mid) => loopsAt(x, mid).map((l) => l.map(([u, v]) => at(x, u, v)));
  const faces = [], edges = [], ends = [], last = xs.length - 2, mids = xs.slice(1).map((x, i) => (x + xs[i]) / 2), step = (i) => i < 0 || i >= mids.length - 1 ? false : copes.some((c) => span(c).some((x) => Math.abs(x - xs[i + 1]) < 1e-9));   // the section changes after piece i
  for (let i = 0; i <= last; i++) {
    let a = ring(xs[i], mids[i]), b = ring(xs[i + 1], mids[i]);
    if (a[0].length < 3) continue;
    if (a[0].length !== b[0].length) b = loopsAt(xs[i], mids[i]).map((l) => l.map(([u, v]) => at(xs[i + 1], u, v)));   // a cut at an angle that comes to a corner of the section between them
    const s = extrude(a, b), first = i === 0 || step(i - 1), end = i === last || step(i);
    faces.push(...s.faces.slice(2), ...(first ? [s.ends[0]] : []), ...(end ? [s.ends[1]] : []));
    ends.push(...s.ends);
    s.edges.forEach((e, k) => {   // where a cope stops: the edges of what goes on no farther
      const j = k % 3; if (j === 2) { if (e.sharp || part.curve) edges.push(e); return; }   // a rolled tube's rounded corners too: they are its outline
      if (!(j ? end : first)) return;
      const n = j ? i + 1 : i - 1; if (n < 0 || n > last) { edges.push(e); return; }
      const r = loopsAt(xs[j ? i + 1 : i], mids[i])[0], g = Math.floor(k / 3), p0 = r[g], p1 = r[(g + 1) % r.length];
      if (!onRing([(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2], loopsAt(xs[j ? i + 1 : i], mids[n])[0])) edges.push(e);
    });
  }
  return { faces, edges, ends, part, ...(p.kind === 'PL' ? { plate: true } : {}) };
}

/** A ring cut by a level line: what is under v = at (keep -1) or over it (keep 1). */
function keepSide(ring, at, keep) {
  const out = [], inn = (p) => (p[1] - at) * keep >= 0;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length];
    if (inn(a)) out.push(a);
    if (inn(a) !== inn(b)) out.push([a[0] + (b[0] - a[0]) * (at - a[1]) / (b[1] - a[1]), at]);
  });
  return out;
}
/** Is a point of the section on this ring's outline? */
const onRing = (p, r) => r.some((a, i) => { const b = r[(i + 1) % r.length], d = [b[0] - a[0], b[1] - a[1]], q = Math.hypot(...d) || 1, k = ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / q; return k > -0.01 && k < q + 0.01 && Math.abs((p[0] - a[0]) * d[1] - (p[1] - a[1]) * d[0]) / q < 0.01; });
/** A member with copes: its whole section between them, and what each cope leaves of it out to the end. */
function copedSolid(part, copes) {
  const L = part.length, h = part.profile.depth / 2, ring = part.profile.loops[0], at = (x, r) => [r.map(([u, v]) => toWorld(part.frame, x, u, v, part.voff || 0))];
  const faces = [], edges = [], ends = [];
  const stops = (end) => [...new Set(copes.filter((c) => c.end === end).map((c) => Math.min(c.length, L / 2)))].sort((a, b) => a - b);
  // pieces from the start to the end: [x0, x1, ring]; copes of two lengths at one end make two steps
  const left = stops('start'), right = stops('end'), xs = [0, ...left, ...right.map((l) => L - l).reverse(), L];
  const cutV = (c, x) => (c.side === 'top' ? h : -h) - (c.side === 'top' ? 1 : -1) * copeDepthAt(c, c.end === 'start' ? x : L - x);   // a cut at an angle: where it is at x
  const inCope = (c, x) => (c.end === 'start' ? x < c.length : x > L - c.length);
  const rings = xs.slice(1).map((x1, i) => {
    const mid = (xs[i] + x1) / 2;
    return copes.reduce((r, c) => (inCope(c, mid) ? keepSide(r, cutV(c, mid), c.side === 'top' ? -1 : 1) : r), ring);
  });
  // each piece's ring at its two ends: a sloped cut's points slid to where the cut is there
  const slid = (r, i, x) => { const mid = (xs[i] + xs[i + 1]) / 2; let q = r; for (const c of copes) if (copeSloped(c) && inCope(c, mid)) { const v0 = cutV(c, mid), v1 = cutV(c, x); q = q.map((p) => (Math.abs(p[1] - v0) < 1e-6 ? [p[0], v1] : p)); } return q; };
  rings.forEach((r, i) => {
    if (r.length < 3) return;
    const s = extrude(at(xs[i], slid(r, i, xs[i])), at(xs[i + 1], slid(r, i, xs[i + 1]))), n = r.length;
    faces.push(...s.faces);
    ends.push(...s.ends);   // every step: its farthest points are among them
    s.edges.forEach((e, k) => {   // three edges a side: at its start, at its end, along it; where two pieces meet, a side that goes on has no edge
      const j = k % 3, side = Math.floor(k / 3), next = j === 0 ? rings[i - 1] : j === 1 ? rings[i + 1] : null, a = r[side], b = r[(side + 1) % n];
      if (next && onRing([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], next)) return;
      edges.push(e);
    });
  });
  return { faces, edges, ends, part };
}

/** A bolt through its grip: head, shank and nut (a hexagon 1.6 d across its flats), drawn at their usual size, not a standard's; one whose length is its standard's (bolt-rule.js) at its true sizes, with its washer. */
export function boltSolids(b) {
  const z = norm(b.axis), r = 0.8 * b.d / Math.cos(Math.PI / 6), info = { bolt: b };
  const from = b.pack?.head ? add(b.head, mul(z, -b.pack.head)) : b.head, H = hardware(b);
  if (H) {
    const rod = b.kind === 'ANCHORBOLT', at = b.grip + (b.pack?.nut || 0), w = rod ? 0 : H.washer, c = H.corners / 2;
    return [prism(from, mul(z, -1), H.head || H.nut, c, 6, info), prism(from, z, b.length, b.d / 2, 16, info), prism(add(b.head, mul(z, at + w)), z, H.nut, c, 6, info), ...(w ? [prism(add(b.head, mul(z, at)), z, w, H.washerOd / 2, 16, info)] : [])];
  }
  return [prism(from, mul(z, -1), 0.62 * b.d, r, 6, info), prism(from, z, b.length, b.d / 2, 16, info), prism(add(b.head, mul(z, b.grip + (b.pack?.nut || 0))), z, 0.9 * b.d, r, 6, info)];
}

const inside = (x, y, loops) => {
  let r = false;
  for (const l of loops) for (let i = 0, j = l.length - 1; i < l.length; j = i++) if ((l[i][1] > y) !== (l[j][1] > y) && x < (l[j][0] - l[i][0]) * (y - l[i][1]) / (l[j][1] - l[i][1]) + l[i][0]) r = !r;
  return r;
};
/** The part of a → b inside the window: [t0, t1] or null. */
function within(a, b, [x0, x1, y0, y1]) {
  let s = 0, e = 1;
  for (const [k, lo, hi] of [[0, x0, x1], [1, y0, y1]]) {
    const d = b[k] - a[k];
    if (Math.abs(d) < 1e-9) { if (a[k] < lo || a[k] > hi) return null; continue; }
    const p = (lo - a[k]) / d, q = (hi - a[k]) / d;
    s = Math.max(s, Math.min(p, q)); e = Math.min(e, Math.max(p, q));
  }
  return e - s > 1e-9 ? [s, e] : null;
}
const at = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

/** Lines on paper (the depth is dropped), those that lie on each other made one: a box's back edge behind its front one. */
function merge(lines) {
  const by = new Map();
  for (const [p, q] of lines) {
    let d = [q[0] - p[0], q[1] - p[1]];
    const L = Math.hypot(...d);
    if (L < 1e-6) continue;
    d = d.map((v) => v / L);
    if (d[0] < -1e-6 || (Math.abs(d[0]) <= 1e-6 && d[1] < 0)) d = d.map((v) => -v);
    const off = d[0] * p[1] - d[1] * p[0], k = [d[0], d[1]].map((v) => Math.round(v * 2000) + 0).join() + '|' + Math.round(off * 5), s = [p, q].map((c) => c[0] * d[0] + c[1] * d[1]).sort((a, b) => a - b);
    if (!by.has(k)) by.set(k, { d, off, runs: [] });
    by.get(k).runs.push(s);
  }
  const out = [];
  for (const { d, off, runs } of by.values()) {
    const at = (s) => [d[0] * s - d[1] * off, d[1] * s + d[0] * off];
    let run = null;
    for (const s of runs.sort((a, b) => a[0] - b[0])) { if (run && s[0] <= run[1] + 0.05) run[1] = Math.max(run[1], s[1]); else { if (run) out.push(run.map(at)); run = [...s]; } }
    if (run) out.push(run.map(at));
  }
  return out;
}

/** What is left of a line where none of the others lies on it. */
function without([p, q], others) {
  const L = Math.hypot(q[0] - p[0], q[1] - p[1]), d = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], s = (c) => (c[0] - p[0]) * d[0] + (c[1] - p[1]) * d[1], off = (c) => Math.abs((c[0] - p[0]) * d[1] - (c[1] - p[1]) * d[0]);
  let left = [[0, L]];
  for (const [a, b] of others) {
    if (off(a) > 1 || off(b) > 1) continue;
    const [lo, hi] = [s(a), s(b)].sort((x, y) => x - y);
    left = left.flatMap(([x, y]) => [[x, Math.min(y, lo)], [Math.max(x, hi), y]].filter(([u, v]) => v - u > 0.5));
  }
  return left.map((r) => r.map((k) => [p[0] + d[0] * k, p[1] + d[1] * k]));
}

/** Faces by the cells of the window they reach, so a point is tried only against those over it: covers(x, y) → [face]. */
function facesAt(faces, win) {
  if (faces.length < 60) return () => faces;
  const n = Math.min(64, Math.ceil(Math.sqrt(faces.length))), kx = n / (win[1] - win[0] || 1), ky = n / (win[3] - win[2] || 1), at = (v, lo, k) => Math.max(0, Math.min(n - 1, Math.floor((v - lo) * k)));
  const cells = Array.from({ length: n * n }, () => []);
  for (const f of faces) { const i1 = at(f.x1, win[0], kx), j1 = at(f.y1, win[2], ky); for (let j = at(f.y0, win[2], ky); j <= j1; j++) for (let i = at(f.x0, win[0], kx); i <= i1; i++) cells[j * n + i].push(f); }
  return (x, y) => cells[at(y, win[2], ky) * n + at(x, win[0], kx)];
}

export function viewOf(solids, { o, R, U, N, win, near = Infinity, far = -Infinity, step = 5, behind = null, spots = [], only = null }) {
  const P = (p) => { const q = sub(p, o); return [dot(q, R), dot(q, U), dot(q, N)]; };
  const lines = [], cut = [], breaks = [], under = [], tips = [];
  const list = solids.map((s) => {
    const faces = new Map(s.faces.map((f) => {
      const loops = f.loops.map((l) => l.map(P)), n = [dot(f.n, R), dot(f.n, U), dot(f.n, N)], c = (k) => loops[0].map((p) => p[k]);
      return [f, { loops, n, d: f.d - dot(f.n, o), x0: Math.min(...c(0)), x1: Math.max(...c(0)), y0: Math.min(...c(1)), y1: Math.max(...c(1)), z0: Math.min(...c(2)), z1: Math.max(...c(2)) }];
    }));
    return { s, faces };
  });
  const covers = list.flatMap((q) => [...q.faces.values()]).filter((f) => Math.abs(f.n[2]) > 0.02 && f.x1 > win[0] && f.x0 < win[1] && f.y1 > win[2] && f.y0 < win[3]);
  const whose = new Map(list.flatMap((q) => [...q.faces.values()].map((f) => [f, q.s])));
  const own = behind ? new Set(list.filter((q) => q.s.part && [].concat(behind).includes(q.s.part.id)).flatMap((q) => [...q.faces.values()])) : null, fronts = own ? covers.filter((f) => own.has(f)) : [];
  const over = facesAt(covers, win);
  const covered = (x, y, z, by = over(x, y)) => by.some((f) => {
    if (f.z1 < z || x < f.x0 || x > f.x1 || y < f.y0 || y > f.y1) return false;
    const d = (f.d - f.n[0] * x - f.n[1] * y) / f.n[2];
    return d > z + 0.5 && d < near - 1e-6 && inside(x, y, f.loops);
  });
  /** The part one sees at a place of the view: its id, '' for a bolt, null for nothing. */
  const top = (x, y) => {
    let best = null, z = -Infinity;
    const under = new Map();   // solid → its faces there before the cut: an odd count is a cut through it
    for (const f of over(x, y)) {
      if (x < f.x0 || x > f.x1 || y < f.y0 || y > f.y1) continue;
      const d = (f.d - f.n[0] * x - f.n[1] * y) / f.n[2];
      if (d >= near - 1e-6 || !inside(x, y, f.loops)) continue;
      const s = whose.get(f);
      under.set(s, (under.get(s) || 0) + 1);
      if (d > z) { z = d; best = s; }
    }
    return best && (z > far || under.get(best) % 2) ? best.part?.id || '' : null;
  };
  const trace = (a, b, out, by = null) => {   // by: the faces that must hide it, for a hidden line
    const t = within(a, b, win);
    if (!t) return;
    let [s0, s1] = t;
    if (a[2] > near - 1e-6 && b[2] > near - 1e-6) return;
    if (a[2] > near || b[2] > near) { const k = (near - a[2]) / (b[2] - a[2]); if (a[2] > near) s0 = Math.max(s0, k); else s1 = Math.min(s1, k); }
    if (a[2] < far && b[2] < far) return;
    if (a[2] < far || b[2] < far) { const k = (far - a[2]) / (b[2] - a[2]); if (a[2] < far) s0 = Math.max(s0, k); else s1 = Math.min(s1, k); }
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), long = L * (s1 - s0);
    if (long < 0.5) return;
    const nx = -(b[1] - a[1]) / L * 0.25, ny = (b[0] - a[0]) / L * 0.25;   // seen when either side of the line is
    const seen = (k) => { const q = at(a, b, k); if (by) return covered(q[0] + nx, q[1] + ny, q[2], by) && covered(q[0] - nx, q[1] - ny, q[2], by); return !covered(q[0] + nx, q[1] + ny, q[2]) || !covered(q[0] - nx, q[1] - ny, q[2]); };
    const n = Math.max(2, Math.ceil(long / step));
    let from = null, was = null, k0 = s0;
    for (let i = 0; i < n; i++) {
      const k = s0 + (s1 - s0) * (i + 0.5) / n, now = seen(k);
      if (was === null) { if (now) from = s0; }
      else if (now !== was) {
        let p = k0, q = k;
        for (let j = 0; j < 8; j++) { const m = (p + q) / 2; if (seen(m) === was) p = m; else q = m; }
        if (now) from = q; else { out.push([at(a, b, from), at(a, b, p)]); from = null; }
      }
      was = now; k0 = k;
    }
    if (from !== null) out.push([at(a, b, from), at(a, b, s1)]);
  };
  for (const { s, faces } of list) {
    if (only && s.part?.id !== only) continue;
    const own = [], ownCut = [];
    for (const e of s.edges) {
      const [f, g] = e.f.map((q) => faces.get(q).n[2]);
      if (!e.sharp && (f > 1e-6) === (g > 1e-6)) continue;   // a smooth edge shows only as an outline
      trace(P(e.a), P(e.b), own);
      if (fronts.length && s.part && !e.hole) trace(P(e.a), P(e.b), under, fronts);
    }
    const fs = [...faces.values()];
    if (fs.some((f) => f.z1 > near) && fs.some((f) => f.z0 < near)) for (const f of fs) {
      if (Math.abs(f.n[2]) > 0.9999) continue;
      const X = [];
      for (const l of f.loops) l.forEach((a, i) => { const b = l[(i + 1) % l.length]; if ((a[2] > near) !== (b[2] > near)) X.push(at(a, b, (near - a[2]) / (b[2] - a[2]))); });
      X.sort((p, q) => (q[0] - p[0]) * f.n[1] + (p[1] - q[1]) * f.n[0]);
      for (let i = 0; i + 1 < X.length; i += 2) { const t = within(X[i], X[i + 1], win); if (t) ownCut.push([at(X[i], X[i + 1], t[0]), at(X[i], X[i + 1], t[1])]); }
    }
    lines.push(...own); cut.push(...ownCut);
    if (s.part) { const size = ([p, q]) => Math.hypot(q[0] - p[0], q[1] - p[1]), top = [...own, ...ownCut].reduce((m, l) => (!m || size(l) > size(m) ? l : m), null); if (top) tips.push({ part: s.part, p: [(top[0][0] + top[1][0]) / 2, (top[0][1] + top[1][1]) / 2] }); }
    if (!s.part || s.plate) continue;
    const least = (l, w) => l.reduce((m, v) => Math.min(m, w(v)), Infinity), most = (l, w) => l.reduce((m, v) => Math.max(m, w(v)), -Infinity);   // not spread: a long helix has more faces than a call takes
    const ext = [least(fs, (f) => f.x0), most(fs, (f) => f.x1), least(fs, (f) => f.y0), most(fs, (f) => f.y1)];
    [0, 1, 2, 3].forEach((i) => {
      if (i % 2 ? ext[i] < win[i] + 1 : ext[i] > win[i] - 1) return;
      const k = i < 2 ? 0 : 1, on = [...own, ...ownCut].flat().filter((p) => Math.abs(p[k] - win[i]) < 0.5).map((p) => p[1 - k]);
      if (on.length < 2) return;
      const lo = least(on, Number), hi = most(on, Number);
      if (hi - lo > 8) breaks.push(k ? [[lo, win[i]], [hi, win[i]]] : [[win[i], lo], [win[i], hi]]);
    });
  }
  const shown = merge(lines);
  const seen = spots.filter((q) => { const [x, y, z] = P(q.p); return x > win[0] && x < win[1] && y > win[2] && y < win[3] && z < near && z > far && !covered(x, y, z); });
  return { lines: shown, cut: merge(cut), breaks, hidden: merge(under).flatMap((l) => without(l, shown)), tips, seen, top };
}
