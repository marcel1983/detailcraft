/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — lines only, not a word */
/**
 * gwall-plan.js — the generic walls (gwall.js) on the general plans and elevations: one faint line, to say where the work is. No DOM. A project may have its sheets without them (sheetSetup.genericWalls: false).
 * They have no name, mark, dimension or print, make no sheet and make none larger. They are drawn when the rest of the sheet is done, title block aside, and what is known of a sheet
 * (its hash, its clouds) is known before that: so nothing else on it moves for them, and a wall that moves makes no new revision.
 *
 *   showsGeneric(state)                          does this project draw them
 *   genericLines(state, sheet, kit)              adds them to sheet.S, in front of its title block. sheet.gw: { view, z } — how the sheet looks at the model, and its level when it is a plan;
 *                                                prims: the steel on it (view mm). The place of the view on the paper is read from S.views, for a person may have moved it
 *   elevationLines(w, view) → [{ pts, closed, body? }]  one wall as an elevation shows it, view mm; body: the outline of what is full
 *
 * The line gives way: it stops at the steel, at the concrete columns and walls of the plan, at every word and at the circles of the grids, and one wall stops inside another.
 * Plan: cut 1200 over the level where the wall is there, a door or a hole as a gap, a window as a gap with two lines; else its whole outline.
 * Elevation: its outline, the corners and openings that are seen; what of it is in the depth of the elevation.
 * A view ends a little outside its grids and steel. A wall that goes on past it is cut there with a break line; one that is only a little past it, as with one face in and the other out, is drawn whole.
 */
import { geoOf, stations, planLoops, meshOf, topOf } from './gwall.js';
import { bodyOf } from './rc/elements.js';
import { isArc } from './rc/wall-arc.js';

const PEN = { w: 0.13 }, CUT = 1200, ROOM = 4, MOST = 12, BAY = 80;   // mm on the paper. ROOM: round the box of the view, which has 2 already; MOST: past that at most, for a wall drawn whole; BAY: from one zigzag of a long break line to the next
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const boxOf = (pts) => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return { x0, y0, x1, y1 }; };
const meet = (a, b) => a.x0 <= b.x1 && b.x0 <= a.x1 && a.y0 <= b.y1 && b.y0 <= a.y1;
const same = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6;

export const showsGeneric = (state) => !!state.genericWalls?.length && state.sheetSetup?.genericWalls !== false;

/** The part of a line in a box, or null. */
function within(a, b, B) {
  let t0 = 0, t1 = 1;
  for (const [v, d, lo, hi] of [[a[0], b[0] - a[0], B.x0, B.x1], [a[1], b[1] - a[1], B.y0, B.y1]]) {
    if (Math.abs(d) < 1e-12) { if (v < lo || v > hi) return null; continue; }
    const p = (lo - v) / d, q = (hi - v) / d; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q));
  }
  const at = (k) => (k === 0 ? a : k === 1 ? b : [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
  return t1 - t0 > 1e-9 ? [at(t0), at(t1)] : null;
}
/** A line as the pieces of it that are in the box. */
function clipped(pts, closed, B) {
  const b = boxOf(pts); if (!meet(b, B)) return [];
  if (b.x0 >= B.x0 && b.x1 <= B.x1 && b.y0 >= B.y0 && b.y1 <= B.y1) return [{ pts, closed }];
  const out = [], ring = closed ? [...pts, pts[0]] : pts;
  for (let i = 0; i + 1 < ring.length; i++) { const q = within(ring[i], ring[i + 1], B), last = out.at(-1); if (!q) continue; if (last && same(last.pts.at(-1), q[0])) last.pts.push(q[1]); else out.push({ pts: q, closed: false }); }
  return out;
}
/** Where this wall ends on the paper: the box B, further on a side where only a little of it is outside, but not out of the drawing area A. */
function roomFor(b, B, A, t) {
  const more = Math.min(MOST, Math.max(ROOM, t + 2)), low = (v, lo, end) => (v < lo && v >= Math.max(lo - more, Math.min(lo, end)) ? v : lo), high = (v, hi, end) => (v > hi && v <= Math.min(hi + more, Math.max(hi, end)) ? v : hi);
  return { x0: low(b.x0, B.x0, A.x0), y0: low(b.y0, B.y0, A.y0), x1: high(b.x1, B.x1, A.x1), y1: high(b.y1, B.y1, A.y1) };
}
/** Where the sides of a box cut a closed outline: [[p, q]] on its sides. An edge that lies on a side is not cut by it. */
function cuts(ring, B) {
  const out = [];
  for (const [i, at, past] of [[0, B.x0, (v) => v >= B.x0], [0, B.x1, (v) => v > B.x1], [1, B.y0, (v) => v >= B.y0], [1, B.y1, (v) => v > B.y1]]) {
    const j = 1 - i, lo = j ? B.y0 : B.x0, hi = j ? B.y1 : B.x1, on = [], put = (v) => (i ? [v, at] : [at, v]);
    ring.forEach((p, k) => { const q = ring[(k + 1) % ring.length]; if (past(p[i]) !== past(q[i])) on.push(p[j] + (q[j] - p[j]) * (at - p[i]) / (q[i] - p[i])); });
    on.sort((p, q) => p - q); for (let k = 0; k + 1 < on.length; k += 2) { const p = Math.max(lo, on[k]), q = Math.min(hi, on[k + 1]); if (q - p > 0.2) out.push([put(p), put(q)]); }
  }
  return out;
}
/** A break line from a to b, a little past both. */
function broken(a, b) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], P = (s, h = 0) => [a[0] + u[0] * s - u[1] * h, a[1] + u[1] * s + u[0] * h], n = Math.max(1, Math.round(L / BAY));
  return [P(-1), ...Array.from({ length: n }, (_, i) => L * (i + 0.5) / n).flatMap((m) => [P(m - 0.7), P(m - 0.35, 1.4), P(m + 0.35, -1.4), P(m + 0.7)]), P(L + 1)];
}

// ---------------------------------------------------------------- a plan

function planLines(w, z, tol) {
  const cut = z + CUT, { solid, gaps } = planLoops(w, w.z0 < cut && cut < w.z1 ? cut : null, tol);
  const across = (loop, k) => { const n = loop.length / 2; return loop.slice(0, n).map((p, i) => { const q = loop[2 * n - 1 - i]; return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; }); };
  return { solid, lines: [...solid.map((pts) => ({ pts, closed: true, body: true })), ...gaps.filter((g) => g.kind === 'window').flatMap((g) => [1 / 3, 2 / 3].map((k) => ({ pts: across(g.loop, k), closed: false })))] };
}

/** The concrete columns and walls that a plan shows (rc-plan.js), as what hides. */
function concreteOn(state, view) {
  if (view.kind !== 'plan' || state.sheetSetup?.planConcrete !== true) return [];
  return (state.rc?.elements || []).filter((el) => el.kind === 'column' || el.kind === 'wall').flatMap((el) => {
    const B = bodyOf(el), [a, b, c] = B.size, at = (i, j, k) => [0, 1, 2].map((q) => B.o[q] + B.ex[q] * i + B.ey[q] * j + B.ez[q] * k), hs = [at(0, 0, 0), at(a, b, c)].map((p) => dot(p, view.N));
    if (Math.max(...hs) < view.lo || Math.min(...hs) > view.hi) return [];
    if (isArc(el)) return [planLoops(el).solid[0].map(([x, y]) => [x, y, el.z0]).map((p) => [dot(p, view.R), dot(p, view.U)])];
    return [(el.kind === 'column' ? [at(0, 0, 0), at(a, 0, 0), at(a, b, 0), at(0, b, 0)] : [at(0, 0, 0), at(a, 0, 0), at(a, 0, c), at(0, 0, c)]).map((p) => [dot(p, view.R), dot(p, view.U)])];
  });
}

// ---------------------------------------------------------------- an elevation

/** What of a line a + (b - a)·k is between lo and hi, as [k0, k1], or null. */
function band(a, b, lo, hi) {
  let k0 = 0, k1 = 1;
  if (Math.abs(b - a) < 1e-9) return a > lo + 1e-6 && a < hi - 1e-6 ? [0, 1] : null;   // what only touches it is not in it
  const p = (lo - a) / (b - a), q = (hi - a) / (b - a); k0 = Math.max(k0, Math.min(p, q)); k1 = Math.min(k1, Math.max(p, q));
  return k1 - k0 > 1e-9 ? [k0, k1] : null;
}
/** From where to where along it the wall is in the depth of the view: [[s0, s1]]. A wall is in it with any part of its thickness. */
function rangesIn(w, view, S, G) {
  const at = S.map((s) => { const [x, y] = G.at(s), n = G.N(s), e = Math.abs(n[0] * view.A[0] + n[1] * view.A[1]) * w.t / 2, v = x * view.A[0] + y * view.A[1]; return [v - e, v + e]; }), out = [];
  for (let i = 0; i + 1 < S.length; i++) {
    const p = band(at[i][0], at[i + 1][0], -Infinity, view.hi), q = band(at[i][1], at[i + 1][1], view.lo, Infinity); if (!p || !q) continue;
    const k0 = Math.max(p[0], q[0]), k1 = Math.min(p[1], q[1]); if (k1 - k0 < 1e-9) continue;
    const s0 = S[i] + (S[i + 1] - S[i]) * k0, s1 = S[i] + (S[i + 1] - S[i]) * k1, last = out.at(-1);
    if (last && s0 - last[1] < 1e-6) last[1] = s1; else out.push([s0, s1]);
  }
  return out.filter(([p, q]) => q - p > 1);
}
/** The highest of what the pieces reach over every place along x: points from left to right. */
function skyline(list) {
  const xs = [...new Set(list.flatMap((l) => l.map((p) => p[0])))].sort((a, b) => a - b).filter((x, i, l) => !i || x - l[i - 1] > 1e-6), out = [];
  const over = (l, x) => { let y = -Infinity; for (let i = 0; i < l.length; i++) for (let j = i; j < l.length; j++) { const [a, b] = l[i][0] <= l[j][0] ? [l[i], l[j]] : [l[j], l[i]]; if (a[0] > x + 1e-6 || b[0] < x - 1e-6) continue; const d = b[0] - a[0]; y = Math.max(y, d < 1e-6 ? Math.max(a[1], b[1]) : a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, (x - a[0]) / d))); } return y; };
  const put = (p) => { if (!out.length || !same(out.at(-1), p)) out.push(p); }, wide = list.map((l) => [l, Math.min(...l.map((p) => p[0])), Math.max(...l.map((p) => p[0]))]);
  for (let i = 0; i + 1 < xs.length; i++) {
    const a = xs[i], b = xs[i + 1], m = (a + b) / 2, here = wide.filter((q) => q[1] <= m && q[2] >= m); if (!here.length) continue;
    const top = (x) => Math.max(...here.map((q) => over(q[0], x))); put([a, top(a)]); put([b, top(b)]);
  }
  return out.filter((p, i) => { const a = out[i - 1], b = out[i + 1]; return !a || !b || Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) > 1e-3 * Math.max(1, Math.hypot(b[0] - a[0], b[1] - a[1])); });
}
/** Does something of a closed outline (plan) stand between a point on its edge and who looks from where n goes. */
function covered(p, n, loop) {
  const at = [], q = [-n[1], n[0]], of = ([x, y]) => [(x - p[0]) * n[0] + (y - p[1]) * n[1], (x - p[0]) * q[0] + (y - p[1]) * q[1]];
  for (let i = 0; i < loop.length; i++) { const [u, v] = of(loop[i]), [x, y] = of(loop[(i + 1) % loop.length]); if ((v > 0) !== (y > 0)) at.push(u + (x - u) * v / (v - y)); }
  return at.some((u) => u > 0.5);
}

export function elevationLines(w, view, tol = 1) {
  const P = (p) => [dot(p, view.R), dot(p, view.U)];
  if (Math.abs(view.N[2]) > 1e-4) {   // a plane that leans: every true edge of what is in its depth
    const m = meshOf(w, tol), at = (i) => m.pos.slice(3 * i, 3 * i + 3), out = [];
    for (let i = 0; i < m.edges.length; i += 2) { const a = at(m.edges[i]), b = at(m.edges[i + 1]), k = band(dot(a, view.A), dot(b, view.A), view.lo, view.hi); if (!k) continue; const pts = k.map((f) => P(a.map((v, j) => v + (b[j] - v) * f))); if (!same(pts[0], pts[1])) out.push({ pts, closed: false }); }
    return out;
  }
  const G = geoOf(w), S = stations(w, tol, (w.open || []).flatMap((o) => [o.at, o.at + o.w]), G), h = w.t / 2, out = [], n = [view.N[0], view.N[1]], X = (s, off) => { const [x, y] = G.at(s, off); return x * view.R[0] + y * view.R[1]; };
  for (const [from, to] of rangesIn(w, view, S, G)) {
    if (view.other?.([...G.at(from), w.z0], [...G.at(to), w.z0])) continue;
    const at = [from, ...S.filter((s) => s > from + 1e-3 && s < to - 1e-3), to], tops = at.map((s) => topOf(w, s)), loop = [...at.map((s) => G.at(s, -h)), ...[...at].reverse().map((s) => G.at(s, h))];
    const sky = skyline(at.slice(1).map((s, i) => [[X(at[i], -h), tops[i]], [X(at[i], h), tops[i]], [X(s, -h), tops[i + 1]], [X(s, h), tops[i + 1]]])), x0 = sky[0][0], x1 = sky.at(-1)[0];
    out.push({ pts: [[x0, w.z0], [x1, w.z0], ...sky.reverse()], closed: true, body: true });
    for (const [s, top] of [[from, tops[0]], [to, tops.at(-1)]]) for (const off of [-h, h]) { const x = X(s, off); if (x > x0 + 1 && x < x1 - 1 && !covered(G.at(s, off), n, loop)) out.push({ pts: [[x, w.z0], [x, top]], closed: false }); }
    for (const o of w.open || []) {
      if (o.at < from - 1e-3 || o.at + o.w > to + 1e-3) continue;
      const mid = o.at + o.w / 2, N = G.N(mid), way = N[0] * n[0] + N[1] * n[1], off = Math.sign(way) * h; if (Math.abs(way) <= 0.2 || [o.at, mid, o.at + o.w].some((s) => covered(G.at(s, off), n, loop))) continue;
      const a = X(o.at, off), b = X(o.at + o.w, off), y0 = w.z0 + o.sill, y1 = y0 + o.h; out.push({ pts: [[a, y0], [a, y1], [b, y1], [b, y0]], closed: o.sill > 0 });
    }
  }
  return out;
}

// ---------------------------------------------------------------- on the sheet

export function genericLines(state, sheet, kit) {
  const { S, gw } = sheet, frame = gw && S.views.find((v) => v.id === sheet.kind); if (!frame || !showsGeneric(state)) return 0;
  const { view, z, prims } = gw, M = ([x, y]) => [frame.ax + frame.bx * x, frame.ay + frame.by * y], tol = 0.05 / Math.abs(frame.bx || 1), B = { x0: frame.box.x0 - ROOM, y0: frame.box.y0 - ROOM, x1: frame.box.x1 + ROOM, y1: frame.box.y1 + ROOM };
  const walls = sheet.kind === 'plan' ? state.genericWalls.filter((w) => w.z1 > view.lo + 1 && w.z0 < view.hi - 1).map((w) => ({ t: w.t, ...planLines(w, z, tol) })) : state.genericWalls.map((w) => ({ t: w.t, solid: [], lines: elevationLines(w, view, tol) }));   // a wall that ends where the plan begins is of the storey below
  const hides = (poly, of = null) => ({ poly, box: boxOf(poly), of }), square = (b) => [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]];
  const over = [
    ...prims.filter((p) => p.kind === 'loop' && p.part).map((p) => hides(p.pts.map(M))), ...concreteOn(state, view).map((l) => hides(l.map(M))), ...walls.flatMap((w) => w.solid.map((l) => hides(l.map(M), w))),
    ...S.items.flatMap((it) => (it.k === 'text' ? [hides(square(kit.textBox(it.s, it.x, it.y, it.h, it)))] : it.rl === 'bubble' && it.k === 'circle' ? [hides(Array.from({ length: 24 }, (_, i) => [it.c[0] + it.r * Math.cos(i * Math.PI / 12), it.c[1] + it.r * Math.sin(i * Math.PI / 12)]))] : [])),
  ].filter((o) => meet(o.box, { x0: B.x0 - MOST - 2, y0: B.y0 - MOST - 2, x1: B.x1 + MOST + 2, y1: B.y1 + MOST + 2 }));
  const from = S.items.length;
  S.inView(sheet.kind, () => S.as('generic', () => {
    for (const w of walls) {
      const lines = w.lines.map((l) => ({ ...l, pts: l.pts.map(M) })), all = boxOf(lines.flatMap((l) => l.pts)); if (!meet(all, B)) continue;
      const F = roomFor(all, B, kit.area(), w.t * Math.abs(frame.bx || 1));
      for (const { pts, closed } of lines.flatMap((l) => [...clipped(l.pts, l.closed, F), ...(l.body ? cuts(l.pts, F).map(([a, b]) => ({ pts: broken(a, b), closed: false })) : [])])) draw(w, pts, closed);
    }
  }));
  function draw(w, pts, closed) {
    const box = boxOf(pts), front = over.filter((o) => o.of !== w && meet(o.box, box)).map((o) => o.poly), runs = front.length ? kit.runsBehind(pts, closed, front) : null;
    if (!runs || runs.every((r) => !r.hidden)) S.P(pts, { ...PEN, closed }); else for (const r of runs) if (!r.hidden) S.P(r.pts, PEN);
  }
  const made = S.items.splice(from), at = S.cad.titleAt ?? S.items.length; S.items.splice(at, 0, ...made); if (S.cad.titleAt !== undefined) S.cad.titleAt += made.length;
  return made.length;
}
