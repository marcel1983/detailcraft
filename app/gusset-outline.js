/* SPDX-License-Identifier: Apache-2.0
 * gusset-outline.js — the outline of a plate worked out from what it must hold: a convex outline round the points it needs (bolts with their edge
 * distances, weld ends), clipped by the faces of the members beside it, its corners clipped and its sides set out to a round size. Pure functions of
 * points [x, y], mm, in the plate's own plane; no model and nothing of the page. A connection turns the result into its plate's outline.
 *
 * A half plane is { p, n }: a point of a member's face and the direction out of the member; the plate keeps to the side n points to.
 * Outlines are counterclockwise, without a repeated first point and without points in the middle of a straight side.
 */
const EPS = 1e-6;
const cross2 = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
const unit = (v) => { const l = Math.hypot(v[0], v[1]); return l > EPS ? [v[0] / l, v[1] / l] : null; };
const finite = (p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]);

/** The signed area of an outline, positive counterclockwise. */
export const outlineArea = (l) => l.reduce((s, p, i) => { const q = l[(i + 1) % l.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;

/** An outline without points that repeat or lie on a straight side, counterclockwise. */
export function tidy(l, tol = 1e-4) {
  let out = l.filter(finite).map((p) => [p[0], p[1]]);
  if (outlineArea(out) < 0) out.reverse();
  for (let again = true; again && out.length > 2;) {
    again = false;
    for (let i = 0; i < out.length; i++) {
      const a = out[(i + out.length - 1) % out.length], b = out[i], c = out[(i + 1) % out.length], w = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < tol || (w > tol ? Math.abs(cross2(a, b, c)) / w : 0) < tol) { out.splice(i, 1); again = true; break; }
    }
  }
  return out.length > 2 ? out : [];
}

/** The smallest convex outline round points; [] when they are on one line. Set to 1e-6 first: of three points one over the other, x a hair apart, the middle one in x would drop the farthest. */
export function convex(points) {
  const r6 = (v) => Math.round(v * 1e6) / 1e6, p = points.filter(finite).map((q) => [r6(q[0]), r6(q[1])]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (list) => {
    const out = [];
    for (const q of list) { while (out.length > 1 && cross2(out[out.length - 2], out[out.length - 1], q) <= EPS) out.pop(); out.push(q); }
    return out.slice(0, -1);
  };
  return p.length < 3 ? [] : tidy([...half(p), ...half([...p].reverse())]);
}

/** What a required thing needs round it: a point with `edge` round it as a square along `along` (a bolt), so that a side square to it is at `edge`. */
export function around(p, edge, along = [1, 0]) {
  const d = unit(along) || [1, 0], e = Math.max(0, edge);
  return [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, b]) => [p[0] + e * (a * d[0] - b * d[1]), p[1] + e * (a * d[1] + b * d[0])]);
}

/** An outline cut by half planes; [] when nothing is left. `gap`: kept that far off each face. A half plane can have its own { gap }. */
export function clipFaces(loop, faces, gap = 0) {
  let out = loop;
  for (const f of faces) {
    const n = unit(f.n); if (!n) continue;
    const off = (q) => (q[0] - f.p[0]) * n[0] + (q[1] - f.p[1]) * n[1] - (f.gap ?? gap), next = [];
    out.forEach((a, i) => {
      const b = out[(i + 1) % out.length], da = off(a), db = off(b);
      if (da >= -EPS) next.push(a);
      if ((da > EPS && db < -EPS) || (da < -EPS && db > EPS)) { const k = da / (da - db); next.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); }
    });
    out = next;
    if (out.length < 3) return [];
  }
  return tidy(out);
}

/**
 * The corners nearest to the points `at` cut off, `clip` along each side (a gusset's corner over the weld or fillet of the members it is on).
 * A clip longer than half of a side is refused, so that two clips never meet: { loop, left: [the points whose corner stays] }.
 */
export function clipCorners(loop, at, clip) {
  const want = new Map(), left = [];
  for (const c of at) {
    let best = -1, d = Infinity;
    loop.forEach((p, i) => { const k = Math.hypot(p[0] - c[0], p[1] - c[1]); if (k < d - EPS) { d = k; best = i; } });
    const n = loop.length, a = loop[(best + n - 1) % n], p = loop[best], b = loop[(best + 1) % n], size = c[2] ?? clip;
    if (best < 0 || !(size > 0) || Math.min(Math.hypot(a[0] - p[0], a[1] - p[1]), Math.hypot(b[0] - p[0], b[1] - p[1])) < 2 * size - EPS) left.push(c); else want.set(best, size);
  }
  const toward = (p, q, k) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [p[0] + (q[0] - p[0]) * k / l, p[1] + (q[1] - p[1]) * k / l]; };
  return { loop: loop.flatMap((p, i) => { const k = want.get(i), n = loop.length; return k ? [toward(p, loop[(i + n - 1) % n], k), toward(p, loop[(i + 1) % n], k)] : [p]; }), left };
}

/** A size set up to a step (5 mm, 1/8 in as 3.175…); 0 or less: as it is. */
export const stepUp = (v, step) => (step > 0 ? Math.ceil(v / step - 1e-6) * step : v);

/**
 * The sides of an outline moved out until each is a whole number of steps from `from`, measured square to it. Sides on a face of `fixed` stay.
 * A side within `snap` degrees of upright or level is made so. A plate only grows, so all it holds stays inside. null when it cannot be done (a side would run away along its neighbor).
 */
export function roundOut(loop, step, { from = [0, 0], fixed = [], snap = 0 } = {}) {
  if (!(step > 0) || loop.length < 3) return loop;
  const s0 = Math.sin(snap * Math.PI / 180);
  let sides = loop.map((a, i) => {
    const b = loop[(i + 1) % loop.length], d = unit([b[0] - a[0], b[1] - a[1]]), n = [d[1], -d[0]];
    for (const k of [0, 1]) if (n[k] && Math.abs(n[k]) < s0) { n[k] = 0; n[1 - k] = Math.sign(n[1 - k]); }
    const c = Math.max(...loop.map((q) => (q[0] - from[0]) * n[0] + (q[1] - from[1]) * n[1]));
    const held = fixed.some((f) => { const m = unit(f.n); return m && m[0] * n[0] + m[1] * n[1] < -1 + 1e-6 && Math.abs((a[0] - f.p[0]) * m[0] + (a[1] - f.p[1]) * m[1] - (f.gap || 0)) < 1e-3; });
    return { n, c: held ? c : stepUp(c, step), held };
  });
  if (snap) sides = sides.filter((a, i) => { const b = sides[(i + 1) % sides.length]; return !(a.n[0] * b.n[0] + a.n[1] * b.n[1] > 1 - 1e-9); });   // two sides made level are one
  const out = [];
  for (let i = 0; i < sides.length; i++) {   // the corner between a side and the next
    const A = sides[i], B = sides[(i + 1) % sides.length], den = A.n[0] * B.n[1] - A.n[1] * B.n[0];
    if (Math.abs(den) < 1e-3) return null;
    out.push([from[0] + (A.c * B.n[1] - B.c * A.n[1]) / den, from[1] + (A.n[0] * B.c - B.n[0] * A.c) / den]);
  }
  // a short side between two that moved further can be gone: then its corners are the wrong way round
  const whole = out.every((p, i) => { const q = out[(i + out.length - 1) % out.length], n = sides[i].n; return (p[0] - q[0]) * -n[1] + (p[1] - q[1]) * n[0] > -EPS; });
  return whole ? tidy([out[out.length - 1], ...out.slice(0, -1)]) : clipFaces(convexBox(out, loop), sides.map((s) => ({ p: [from[0] + s.c * s.n[0], from[1] + s.c * s.n[1]], n: [-s.n[0], -s.n[1]], gap: 0 })));
}
/**
 * The farthest corner each way of an outline moved out until the plate it is cut from is a whole number of steps too, from `from`: a plate with slanted sides has round
 * sides and still an odd width. A corner goes on along the side that is nearest to that way, so that side keeps its line and what is held stays inside.
 */
export function roundBox(loop, step, { from = [0, 0] } = {}) {
  let out = loop.map((p) => [p[0], p[1]]), moved = false;
  for (let turn = 0; turn < 4 && step > 0 && out.length > 2; turn++) {
    let still = true;
    for (const [k, w] of [[1, 1], [1, -1], [0, 1], [0, -1]]) {
      const reach = Math.max(...out.map((p) => w * (p[k] - from[k]))), more = stepUp(reach, step) - reach, far = out.map((p, i) => i).filter((i) => w * (out[i][k] - from[k]) > reach - 1e-4);
      if (more < 1e-4 || far.length > 1) continue;   // round, or a side as a whole: that one was set by roundOut, or is on a face
      const i = far[0], n = out.length, p = out[i], ways = [out[(i + n - 1) % n], out[(i + 1) % n]].map((q) => unit([p[0] - q[0], p[1] - q[1]])).filter((d) => d && w * d[k] > 0.2).sort((c, d) => w * d[k] - w * c[k]);
      if (!ways.length) continue;
      const go = more / (w * ways[0][k]);
      out[i] = [p[0] + ways[0][0] * go, p[1] + ways[0][1] * go]; still = false; moved = true;
    }
    if (still) break;
  }
  return moved ? convex(out) : loop;
}
/** A box well round some points, to cut an outline from. */
function convexBox(...lists) {
  const all = lists.flat(), xs = all.map((p) => p[0]), ys = all.map((p) => p[1]), m = 1e3, x0 = Math.min(...xs) - m, x1 = Math.max(...xs) + m, y0 = Math.min(...ys) - m, y1 = Math.max(...ys) + m;
  return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
}

/** The smallest distance from a point inside a convex outline to its sides; negative outside. */
export const roomIn = (loop, p) => Math.min(...loop.map((a, i) => { const b = loop[(i + 1) % loop.length], d = unit([b[0] - a[0], b[1] - a[1]]); return d[0] * (p[1] - a[1]) - d[1] * (p[0] - a[0]); }));

/**
 * All of it: { need: [points], bolts: [{ p, edge, along? }], faces: [{ p, n, gap? }], corners: [[x, y, clip?]], clip, step, snap, from (where its round sizes start; the first corner) } →
 * { loop, area, left, short } or { error }. error: 'few' (no outline round what is given) or 'none' (the faces leave nothing). left: corners not
 * clipped, their sides too short; short: the bolts the faces leave without their edge distance, [{ p, edge, has }], for the caller to say.
 */
export function gussetOutline({ need = [], bolts = [], faces = [], corners = [], clip = 0, step = 0, snap = 0, from = null }) {
  const raw = convex([...need, ...bolts.flatMap((b) => around(b.p, b.edge, b.along))]);
  if (!raw.length) return { error: 'few' };
  let loop = clipFaces(raw, faces);
  if (!loop.length) return { error: 'none' };
  if (step > 0) loop = clipFaces(roundOut(loop, step, { from: from || corners[0] || [0, 0], fixed: faces, snap }) || loop, faces);
  if (step > 0) loop = roundBox(loop, step, { from: from || corners[0] || [0, 0] });
  const cut = clipCorners(loop, corners, clip);
  loop = cut.loop;
  const short = bolts.map((b) => ({ p: b.p, edge: b.edge, has: roomIn(loop, b.p) })).filter((b) => b.has < b.edge - 0.01);
  return { loop, area: outlineArea(loop), left: clip > 0 ? cut.left : [], short };
}
