/* SPDX-License-Identifier: Apache-2.0 */
/**
 * weld-contact.js — how long the weld is of a piece made one assembly with another ("Weld into one assembly", build.js): the length along which the two touch in the model, on the sides that are welded. No DOM. Millimeters.
 *
 *   contactOf(w, built) → { mm, runs, why }
 *     mm     what is laid down, every side of it; 0 when there is none to count
 *     runs   { n, each } or null when only the sum is known
 *     why    '' measured | 'apart': the two do not touch along a line | 'into': one runs into the steel of the other | 'shape': a rolled, bent or formed piece, not measured: mm is twice the length of the piece, as was always said of it
 *   contactGaps(list, built) → { apart, into, shape }     of welds, those of each kind
 *
 * What is taken, the first there is:
 *   1  a slotted tube: the edges of its slots along the other
 *   2  a plate on edge, the piece's or the main one's: every edge that stands on the other, on both faces
 *   3  the end of the main piece on this one (a cap plate): round its section
 *   4  a piece that lies along the other: both sides of that length
 *   5  an end of the piece on the other (a post on a beam): round its section
 *   6  one edge of a plate that leans
 * A cope or a hole of the other is not looked at.
 */
import { add, sub, mul, dot, toWorld, toLocal, endX } from './geom.js';
import { outlineOf, tessellate } from './plate.js';
import { gapTo, touching, edgeLine, lengthOf, walker, TOUCH } from './hand-welds.js';
import { slotsOf, slotEdges } from './part-cuts.js';

const LEAST = 10, NEAR = 3, SUNK = 2;   // mm: a shorter touch is a crossing or a corner; how near is touching (then TOUCH, what a weld put in by hand may have); how deep in the steel is no longer on it
const plate = (p) => p.profile.kind === 'PL', world = (p, q) => toWorld(p.frame, q[0], q[1], q[2], p.voff || 0), sum = (l) => l.reduce((s, [a, b]) => s + b - a, 0);
const shaped = (p) => !!(p.curve || p.shell || p.bends || p.frame.bent);
const merged = (l) => { const out = []; for (const [a, b] of [...l].sort((x, y) => x[0] - y[0])) { const q = out.at(-1); if (q && a <= q[1] + 1) q[1] = Math.max(q[1], b); else out.push([a, b]); } return out; };
const common = (A, B) => A.flatMap(([a, b]) => B.map(([c, d]) => [Math.max(a, c), Math.min(b, d)])).filter(([a, b]) => b > a);
const outer = (p) => (plate(p) ? null : p.profile.loops[0].map((q) => [q[0], q[1]]));

/** The box round a part in its own axes. */
function boxed(p) {
  const P = p.profile; if (!plate(p)) { const l = outer(p), r = (k) => [Math.min(...l.map((q) => q[k])), Math.max(...l.map((q) => q[k]))], c = [0, p.length]; for (const [u, v] of l) { c[0] = Math.min(c[0], endX(p, 'start', u, v)); c[1] = Math.max(c[1], endX(p, 'end', u, v)); } return [c, r(0), r(1)]; }
  const l = tessellate(outlineOf(p).pts, 6), r = (k) => [Math.min(...l.map((q) => q[k])), Math.max(...l.map((q) => q[k]))]; return [r(0), r(1), [-P.t / 2, P.t / 2]];
}

/** One look at two parts with one idea of near. */
function look(a, b, tol) {
  const B = new Map([[a, boxed(a)], [b, boxed(b)]]), S = { into: false };
  /** Is a point SUNK or more under the surface of a part, whichever way out is taken? */
  const sunk = (p, w) => gapTo(p, w) === 0 && [p.frame.v, p.frame.u, p.frame.x].every((d) => [SUNK, -SUNK].every((s) => gapTo(p, add(w, mul(d, s))) === 0));
  /** The part of a straight line that is by the box of a part: [from, to] or null. */
  const beside = (p, [s, e], near) => {
    const f = (w) => { const l = toLocal(p.frame, w, p.voff || 0); return [l.x, l.u, l.v]; }, A = f(s), D = f(e).map((v, i) => v - A[i]); let k0 = 0, k1 = 1;
    for (const [i, [lo, hi]] of B.get(p).entries()) { const l = lo - near, h = hi + near; if (Math.abs(D[i]) < 1e-9) { if (A[i] < l || A[i] > h) return null; continue; } const q = [(l - A[i]) / D[i], (h - A[i]) / D[i]].sort((x, y) => x - y); k0 = Math.max(k0, q[0]); k1 = Math.min(k1, q[1]); }
    return k1 > k0 ? [k0, k1] : null;
  };
  /** touching() of a straight line of a whole part, with no more looks than its shape asks for: a section is the same all along it, and a line meets a plate of four sides once. */
  const straight = (part, q, near) => {
    const L = lengthOf(part), d = sub(part[1], part[0]), at = (s) => add(part[0], mul(d, s / L)), is = (s) => gapTo(q, at(s)) <= near;
    const edge = (x, y) => { const was = is(x); for (let i = 0; i < 12; i++) { const m = (x + y) / 2; if (is(m) === was) x = m; else y = m; } return (x + y) / 2; };
    const f = [q.frame.u, q.frame.v].every((n) => Math.abs(dot(d, n)) < 1e-6 * L), n = !plate(q) && f && !q.endCuts ? 2 : plate(q) && outlineOf(q).pts.length <= 4 && !outlineOf(q).inner?.length ? 8 : Math.max(4, Math.min(400, Math.ceil(L / Math.max(4, Math.min(8, L / 40)))));
    const out = []; let from = null, was = false; for (let i = 0; i <= n; i++) { const s = L * i / n, now = is(s); if (now && !was) from = i ? edge(L * (i - 1) / n, s) : 0; if (!now && was) out.push([from, edge(L * (i - 1) / n, s)]); was = now; } if (was) out.push([from, L]); return out;
  };
  /** The stretches of a line (world) on part q. own: the part the line is of, when some of it may not be there; known(from, to): is that stretch counted already. What only passes through the steel is no touch, and is kept in mind (into). */
  const on = (line, q, near = tol, own = null, known = null) => {
    let part = line, from = 0; const flat = line.length === 2; if (flat) { const L = lengthOf(line), k = beside(q, line, near + 1); if (!k || (k[1] - k[0]) * L < LEAST) return []; const d = sub(line[1], line[0]); part = [add(line[0], mul(d, k[0])), add(line[0], mul(d, k[1]))]; from = k[0] * L; }
    const at = walker(part), all = lengthOf(part), inside = ([s, e], n) => Array.from({ length: n }, (_, i) => at(s + (e - s) * (0.05 + 0.9 * i / (n - 1)))), reach = (d) => (flat && !own && !slotsOf(q).length ? straight(part, q, d) : touching(part, q, d, own));
    return reach(near).filter(([s, e]) => e - s >= LEAST).flatMap((r) => {
      if (known?.(r[0] + from, r[1] + from)) return [];
      const w = inside(r, Math.max(15, Math.min(60, Math.ceil((r[1] - r[0]) / 4)))); if (w.filter((c) => sunk(q, c)).length > 0.08 * w.length) { S.into = true; return []; }
      const close = r[0] <= 0 && r[1] >= all - 1e-6 && !flat ? near : Math.min(near, Math.max(...inside(r, 9).map((w) => gapTo(q, w))) + 0.3);   // where it leaves the steel, not `near` past it
      return common(close < near ? reach(close) : [r], [r]).filter(([s, e]) => e - s >= LEAST).map(([s, e]) => [s + from, e + from]);
    });
  };
  const found = (l, sides = 1) => { const mm = sum(l) * sides; return mm >= LEAST ? { mm, runs: l.length === 1 || l.every(([s, e]) => Math.abs(e - s - (l[0][1] - l[0][0])) < 0.5) ? { n: l.length * sides, each: l[0][1] - l[0][0] } : null, why: '' } : null; };

  const slots = (p, q) => (slotsOf(p).length ? found(slotEdges(p).flatMap((l) => on(l.map((c) => world(p, c)), q))) : null);
  const edges = (p, q) => { const o = outlineOf(p), h = p.profile.t / 2, near = Math.min(tol, 0.45 * p.profile.t); return [o.pts, ...(o.inner || [])].flatMap((loop) => loop.map((_, i) => [h, -h].map((v) => on(edgeLine(loop, i).map(([x, u]) => world(p, [x, u, v])), q, near)))); };
  const standing = (p, q) => (plate(p) ? found(edges(p, q).flatMap(([f, g]) => common(f, g)).filter(([s, e]) => e - s >= LEAST), 2) : null);
  const leaning = (p, q) => (plate(p) ? found(edges(p, q).flat(1)) : null);
  /** Round the ends of a section that stand on q; flat: both ways across the section, so a flange that only lies there is not an end. */
  const ends = (p, q, flat) => {
    if (plate(p)) return null; const loop = outer(p), all = [];
    for (const end of ['start', 'end']) {
      const ring = [...loop, loop[0]].map(([u, v]) => world(p, [endX(p, end, u, v), u, v])), l = on(ring, q, tol, slotsOf(p).length ? p : null); if (!l.length) continue;
      if (flat) { const at = walker(ring), w = l.flatMap(([s, e]) => [0, 0.25, 0.5, 0.75, 1].map((k) => toLocal(p.frame, at(s + (e - s) * k), p.voff || 0))), wide = (k) => Math.max(...w.map((c) => c[k])) - Math.min(...w.map((c) => c[k])); if (wide('u') < 2 * LEAST || wide('v') < 2 * LEAST) continue; }
      all.push(...l);
    }
    return found(all);
  };
  /** How much of p, along it, lies on q. */
  const along = (p, q) => {
    const h = plate(p) ? p.profile.t / 2 : 0, box = B.get(p), shape = plate(p) && p.outline, loop = plate(p) ? [[box[1][0], -h], [box[1][1], -h], [box[1][1], h], [box[1][0], h]] : outer(p); let have = [];
    const full = () => sum(have) > box[0][1] - box[0][0] - 1;
    const round = lengthOf([...loop, loop[0]]);
    for (const pass of [1, 2]) {   // a few lines first; then many when none touched, some when one did
      if (pass === 2 && !have.length && S.into) break; const step = pass === 1 ? Infinity : have.length ? Math.max(4, round / 40) : 4;
      for (let i = 0; i < loop.length && !full(); i++) {
        const s = loop[i], e = loop[(i + 1) % loop.length], n = Math.max(2, Math.min(400, Math.ceil(Math.hypot(e[0] - s[0], e[1] - s[1]) / step)));
        for (let k = 0; k < n && !full(); k++) {
          const u = s[0] + (e[0] - s[0]) * k / n, v = s[1] + (e[1] - s[1]) * k / n, x0 = plate(p) ? box[0][0] : endX(p, 'start', u, v), x1 = plate(p) ? box[0][1] : endX(p, 'end', u, v); if (x1 - x0 < LEAST) continue;
          const l = on([world(p, [x0, u, v]), world(p, [x1, u, v])], q, tol, shape || slotsOf(p).length ? p : null, (f, t) => have.some(([c, d]) => f + x0 > c - tol - 1 && t + x0 < d + tol + 1)); if (l.length) have = merged([...have, ...l.map(([f, t]) => [f + x0, t + x0])]);
        }
      }
    }
    return found(have, 2);
  };

  S.got = slots(b, a) || slots(a, b) || standing(b, a) || standing(a, b) || ends(a, b, true) || along(b, a) || (S.into ? null : ends(b, a) || leaning(b, a) || leaning(a, b));
  return S;
}

const HAD = new WeakMap();
export function contactOf(w, built) {
  const [a, b] = w.between.map((id) => built.byId.get(id)), was = a && b && HAD.get(b); if (was && was.a === a) return was.r;
  let r = null;
  if (!a || !b || shaped(a) || shaped(b)) r = { mm: 2 * w.length, runs: { n: 2, each: w.length }, why: 'shape' };
  else { let into = false; for (const tol of [NEAR, TOUCH]) { const S = look(a, b, tol); into ||= S.into; if ((r = S.got) || into) break; } r ||= { mm: 0, runs: null, why: into ? 'into' : 'apart' }; }
  if (b) HAD.set(b, { a, r }); return r;
}
export function contactGaps(list, built) { const out = { apart: [], into: [], shape: [] }; for (const w of list) if (w.member) { const { why } = contactOf(w, built); if (why) out[why].push(w); } return out; }
