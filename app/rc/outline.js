/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — geometry and refusal codes only; the app words them */
/**
 * outline.js — the shape of a concrete wall with a sloped top and of a slab drawn by points, for all that reads it: bars, bodies, drawings, checks. Pure: no DOM, no words. Millimetres.
 *
 *   A wall's `tops`     [start, end] or [start, end, at, peak]   heights over its foot, `at` along it from its start; only on a wall whose top is not level
 *   A slab's `outline`  [[x, y], …]   from the slab's x, y, before its turn, counter-clockwise; only on a slab that is not a rectangle. x, y need not be the middle of it
 *   A ring              [[u, v], …]   either of them in the panel's own coordinates (panelFrame), counter-clockwise. Its edge i goes from corner i to the next one.
 *                                     A wall's: 0 the foot, 1 its end, 2 the top (2 and 3 with a peak, from the end back), the last one its start
 *
 *   shaped(el)  usesShapes(state)     is it one of these · has the model any
 *   slabBox(el)                       → { u0, v0, L, B }     the low corner of a slab's box from its x, y, and its size; of a rectangle -L / 2, -B / 2
 *   cleanTops(tops, length)           → { tops | null, high } | { why: 'tops' | 'top-low' (min) | 'peak-at' (min) | 'peak-low' | 'steep' (max), vars }     null: level. high: the highest point
 *   topsMost(el, tops)                → null, or the most a height over the foot of this wall can be, when one of these is over it
 *   topsOf(el)                        → the tops of any wall; a level one has two alike
 *   topAt(el, u)                      → the height of the wall at u from its start
 *   roofAt(el, u, gap)                → the height that stays `gap` under the top, measured square to each slope; where there are two, the lower
 *   lowestTop(el, u0, u1)  highestTop(el, u0, u1)     of the top between two places
 *   wallRing(tops, U)                 → its ring            ringOf(el) → the ring of a shaped wall or slab, null for any other
 *   cleanOutline(pts)                 → { outline | null, box: [x0, y0, x1, y1] } | { why: 'outline' | 'few' | 'many' (n) | 'edge' (min) | 'crosses' | 'small' (min), vars }     null: a plain rectangle, of that box
 *   nextCorner(pts, p)                → null, or why p cannot be the next corner of an outline still being drawn: { why: 'edge' | 'crosses' | 'many', vars }
 *   ringRuns(ring, dir, q, r, gap, holes)  → [[from, to]]         where a bar along dir ('u' | 'v') at q across it, r half its width, is `gap` or more from every edge, all of its width.
 *                                       gap: mm, or (edge) => mm. holes: [{ ring, gap }] in it, to be kept clear of as well. To 0.001, never past the gap
 *   ringSpans(ring, dir, q)           → [[from, to]]         the concrete itself on that line; where it runs along an edge, what lies just over it (u) or to the right of it (v)
 *   rectInside(ring, [u0, v0, u1, v1], gap)                  is the whole of it inside, `gap` (as in ringRuns) from every edge
 *   innerCorner(ring)                 has it a corner that points inward
 *   ringPoint(ring)                   → [u, v]               a place well inside: its middle of area where that will do
 *   minusLine(tops, s, U)             → [first, second]      the tops of the two parts of a wall U long, divided at s; not cleaned: one that comes out level has two alike
 *
 * The limits are the program's own, not of a code. Each is met by what misses it by no more than MISS, or a part of a good wall could be refused for its rounding.
 */
export const TOP_MIN = 300, PEAK_OFF = 50, STEEP = 60, CORNERS_MOST = 100, EDGE_MIN = 50, BOX_MIN = 300, MISS = 0.01;
const LEVEL = 0.5;            // tops nearer than this to a level or to a straight line are one
export const AT_PEAK = 1;     // a cut this near to the peak is at it
const HAIR = 1e-6;            // what is left over from adding up
const GRADE = Math.tan(STEEP * Math.PI / 180);
const r3 = (v) => Math.round(v * 1000) / 1000 + 0;
const isNum = (v, most) => typeof v === 'number' && Math.abs(v) <= most;   // false for NaN
const between = (a, b, k) => (a === b ? a : a * (1 - k) + b * k);   // to the last digit at 0 and 1, and all along a level top

export const shaped = (el) => (el?.kind === 'wall' && !!el.tops) || (el?.kind === 'slab' && !!el.outline);
export const usesShapes = (state) => !!state?.rc?.elements?.some(shaped);

// ---------------------------------------------------------------- the top of a wall

const lengthOf = (el) => Math.hypot(el.b[0] - el.a[0], el.b[1] - el.a[1]);

export function cleanTops(tops, length) {
  if (!Array.isArray(tops) || (tops.length !== 2 && tops.length !== 4) || !tops.every((v) => isNum(v, 2e6))) return { why: 'tops', vars: {} };
  const [a, b, at, peak] = tops.map(r3);
  if (Math.min(a, b) < TOP_MIN - MISS) return { why: 'top-low', vars: { min: TOP_MIN } };
  let kept = [a, b];
  if (tops.length === 4) {
    const off = { why: 'peak-at', vars: { min: PEAK_OFF } };
    if (at < 0 || at > length) return off;
    const over = peak - between(a, b, at / length);
    if (Math.abs(over) > LEVEL) {
      if (over < 0) return { why: 'peak-low', vars: {} };
      if (at < PEAK_OFF - MISS || at > length - PEAK_OFF + MISS) return off;
      kept = [a, b, at, peak];
    }
  }
  const runs = kept.length === 4 ? [[a, peak, at], [peak, b, length - at]] : [[a, b, length]];
  if (runs.some(([p, q, l]) => Math.abs(q - p) > GRADE * l + MISS)) return { why: 'steep', vars: { max: STEEP } };
  const high = Math.max(a, b, kept[3] ?? 0);
  return { tops: kept.length === 2 && Math.abs(a - b) <= LEVEL ? null : kept, high };
}

export function topsMost(el, tops) { const most = 1e6 - el.z0; return Array.isArray(tops) && tops.every((v) => typeof v === 'number') && [tops[0], tops[1], tops[3]].some((v) => v > most) ? most : null; }
export const topsOf = (el) => el.tops || [el.z1 - el.z0, el.z1 - el.z0];

/** The straight parts of a top: [from, to, height there, height there]. */
const partsOf = ([a, b, at, peak], U) => (at === undefined ? [[0, U, a, b]] : [[0, at, a, peak], [at, U, peak, b]]);
/** The lower of its lines at u: the top never has a low point, so that is the top itself. Past an end, as at the end. */
function lineAt(tops, U, u, gap) {
  const x = Math.max(0, Math.min(U, u));
  return Math.min(...partsOf(tops, U).map(([p, q, h0, h1]) => between(h0, h1, (x - p) / (q - p)) - (gap ? gap * Math.hypot(1, (h1 - h0) / (q - p)) : 0)));
}
export const topAt = (el, u) => lineAt(topsOf(el), lengthOf(el), u, 0);
export const roofAt = (el, u, gap) => lineAt(topsOf(el), lengthOf(el), u, gap);
export const lowestTop = (el, u0, u1) => Math.min(topAt(el, u0), topAt(el, u1));
export function highestTop(el, u0, u1) {
  const at = el.tops?.[2], ends = Math.max(topAt(el, u0), topAt(el, u1));
  return at > Math.min(u0, u1) && at < Math.max(u0, u1) ? Math.max(ends, el.tops[3]) : ends;
}

export const wallRing = ([a, b, at, peak], U) => [[0, 0], [U, 0], [U, b], ...(at === undefined ? [] : [[at, peak]]), [0, a]];

export function minusLine(tops, s, U) {
  const [a, b, at, peak] = tops;
  if (at !== undefined && Math.abs(s - at) <= AT_PEAK) return [[a, peak], [peak, b]];
  const h = r3(lineAt(tops, U, s, 0));   // once, for both: they meet at one height
  if (at === undefined) return [[a, h], [h, b]];
  return at < s ? [[a, h, at, peak], [h, b]] : [[a, h], [h, b, r3(at - s), peak]];
}

// ---------------------------------------------------------------- the outline of a slab

export function slabBox(el) {
  if (!el.outline) return { u0: -el.L / 2, v0: -el.B / 2, L: el.L, B: el.B };
  const [x0, y0, x1, y1] = boxOf(el.outline);
  return { u0: x0, v0: y0, L: r3(x1 - x0), B: r3(y1 - y0) };
}

export function ringOf(el) {
  if (!shaped(el)) return null;
  if (el.kind === 'wall') return wallRing(el.tops, lengthOf(el));
  const { u0, v0 } = slabBox(el);
  return el.outline.map(([x, y]) => [r3(x - u0), r3(y - v0)]);
}

function boxOf(pts) {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
const areaOf = (pts) => pts.reduce((s, [x, y], i) => { const q = pts[(i + 1) % pts.length]; return s + x * q[1] - q[0] * y; }, 0) / 2;
const turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const far = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** From a point to the line between a and b. */
function toEdge(p, a, b) {
  const x = b[0] - a[0], y = b[1] - a[1], l = x * x + y * y, k = l > 0 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / l)) : 0;
  return Math.hypot(a[0] + x * k - p[0], a[1] + y * k - p[1]);
}
/** Between two edges; 0 where they cross. */
function apart(a, b, c, d) {
  if (turn(a, b, c) > 0 !== turn(a, b, d) > 0 && turn(c, d, a) > 0 !== turn(c, d, b) > 0) return 0;
  return Math.min(toEdge(a, c, d), toEdge(b, c, d), toEdge(c, a, b), toEdge(d, a, b));
}

/** Without the corners that say nothing: the same place twice, or on the way straight from one to the next. One that turns back on itself stays, and is refused. */
function tidy(pts) {
  const out = pts.slice();
  for (let i = 0; i < out.length && out.length > 1;) {
    const n = out.length, a = out[(i + n - 1) % n], p = out[i], b = out[(i + 1) % n];
    const twice = far(p, b) <= MISS, straight = n > 2 && toEdge(p, a, b) <= MISS && far(a, p) > MISS;
    if (twice || straight) { out.splice(twice && i + 1 < n ? i + 1 : i, 1); i = 0; } else i++;   // the first of two alike stays; what is left is looked at again from the start
  }
  return out;
}

export function cleanOutline(pts) {
  if (!Array.isArray(pts) || !pts.every((p) => Array.isArray(p) && p.length === 2 && p.every((v) => isNum(v, 1e5)))) return { why: 'outline', vars: {} };
  const many = { why: 'many', vars: { n: CORNERS_MOST } };
  if (pts.length > 10 * CORNERS_MOST) return many;   // not looked at one by one
  let out = tidy(pts.map((p) => p.map(r3)));
  if (out.length < 3) return { why: 'few', vars: {} };
  if (out.length > CORNERS_MOST) return many;
  if (areaOf(out) < 0) out = [out[0], ...out.slice(1).reverse()];
  const n = out.length, at = (i) => out[i % n];
  if (out.some((p, i) => far(p, at(i + 1)) < EDGE_MIN - MISS)) return { why: 'edge', vars: { min: EDGE_MIN } };
  for (let i = 0; i < n; i++) {
    if (toEdge(at(i + 2), at(i), at(i + 1)) <= MISS || toEdge(at(i), at(i + 1), at(i + 2)) <= MISS) return { why: 'crosses', vars: {} };   // it turns back along itself
    for (let j = i + 2; j < n; j++) if (at(j + 1) !== out[i] && apart(out[i], at(i + 1), out[j], at(j + 1)) <= MISS) return { why: 'crosses', vars: {} };
  }
  const box = boxOf(out);
  if (Math.min(box[2] - box[0], box[3] - box[1]) < BOX_MIN - MISS) return { why: 'small', vars: { min: BOX_MIN } };
  const corner = ([x, y]) => (Math.abs(x - box[0]) <= MISS || Math.abs(x - box[2]) <= MISS) && (Math.abs(y - box[1]) <= MISS || Math.abs(y - box[3]) <= MISS);
  return { outline: n === 4 && out.every(corner) ? null : out, box };
}

export function nextCorner(pts, p) {
  const n = pts.length, q = pts[n - 1], crosses = { why: 'crosses', vars: {} };
  if (!n) return null;
  if (n >= CORNERS_MOST) return { why: 'many', vars: { n: CORNERS_MOST } };
  if (far(q, p) < EDGE_MIN - MISS) return { why: 'edge', vars: { min: EDGE_MIN } };
  if (n > 1 && (toEdge(p, pts[n - 2], q) <= MISS || toEdge(pts[n - 2], q, p) <= MISS)) return crosses;   // back along the side before
  for (let i = 0; i + 2 < n; i++) if (apart(pts[i], pts[i + 1], q, p) <= MISS) return crosses;
  return null;
}

// ---------------------------------------------------------------- places in a ring

const turned = (ring, dir) => (dir === 'v' ? ring.map(([u, v]) => [v, u]) : ring);

/** Where the line at y goes in and out. */
function across(R, y) {
  const xs = [];
  R.forEach((a, i) => { const b = R[(i + 1) % R.length]; if (a[1] > y !== b[1] > y) xs.push(a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])); });
  xs.sort((a, b) => a - b);
  const out = [];
  for (let i = 0; i + 1 < xs.length; i += 2) out.push([xs[i], xs[i + 1]]);
  return out;
}

export const ringSpans = (ring, dir, q) => across(turned(ring, dir), q).filter(([a, b]) => b - a > HAIR);

/** What the edge a-b keeps from a strip along x, r to each side of y: all that is nearer to it than g. It has no hollow, so it is one stretch, and its two ends are where the round
 *  ends of what surrounds the edge are widest, or where its border goes out of the strip. */
function shut(a, b, y, r, g) {
  if (Math.max(a[1], b[1]) + g <= y - r || Math.min(a[1], b[1]) - g >= y + r) return null;
  let lo = Infinity, hi = -Infinity;
  const put = (x) => { if (x < lo) lo = x; if (x > hi) hi = x; }, sides = [y - r, y + r], l = far(a, b), n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
  for (const [px, py] of [a, b]) {
    if (Math.abs(py - y) <= r) { put(px - g); put(px + g); }
    for (const s of sides) { const d = Math.abs(s - py); if (d < g) { const w = Math.sqrt(g * g - d * d); put(px - w); put(px + w); } }
  }
  for (const k of [-g, g]) {
    const p = [a[0] + n[0] * k, a[1] + n[1] * k], q = [b[0] + n[0] * k, b[1] + n[1] * k];
    for (const s of sides) if (p[1] !== q[1] && (p[1] - s) * (q[1] - s) <= 0) put(p[0] + (q[0] - p[0]) * (s - p[1]) / (q[1] - p[1]));
    if (p[1] === q[1] && Math.abs(p[1] - y) < r) { put(p[0]); put(q[0]); }
  }
  return hi > lo ? [lo, hi] : null;
}

export function ringRuns(ring, dir, q, r, gap, holes = []) {
  const R = turned(ring, dir), half = Math.max(0, r - HAIR);   // a bar that just keeps the gap keeps it
  let out = across(R, q);
  const less = (s) => { if (s) out = out.flatMap(([a, b]) => (s[1] <= a || s[0] >= b ? [[a, b]] : [[a, s[0]], [s[1], b]].filter(([c, d]) => d > c))); };
  const clear = (H, g) => { const of = typeof g === 'function' ? g : () => g; for (let i = 0; i < H.length && out.length; i++) less(shut(H[i], H[(i + 1) % H.length], q, half, Math.max(0, of(i)))); };
  clear(R, gap);
  for (const h of holes) { const H = turned(h.ring, dir); across(H, q).forEach(less); clear(H, h.gap); }   // what is inside it, and what is near its edges
  return out.map(([a, b]) => [Math.ceil(a * 1000 - 1e-3) / 1000 + 0, Math.floor(b * 1000 + 1e-3) / 1000 + 0]).filter(([a, b]) => b > a);   // inward; a millionth of a mm is not a step
}

const holds = (ring, [u, v]) => across(ring, v).some(([a, b]) => u > a && u < b);

export function rectInside(ring, rect, gap) {
  const of = typeof gap === 'function' ? gap : () => gap, [u0, v0, u1, v1] = [rect[0] + MISS, rect[1] + MISS, rect[2] - MISS, rect[3] - MISS], box = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  if (!(u1 > u0 && v1 > v0) || !holds(ring, box[0])) return false;
  return ring.every((a, i) => {
    const b = ring[(i + 1) % ring.length], d = Math.min(...box.map((p, k) => apart(a, b, p, box[(k + 1) % 4])));
    return d > 0 && d >= of(i) - HAIR && !(a[0] > u0 && a[0] < u1 && a[1] > v0 && a[1] < v1);   // the last: an edge all inside the rectangle
  });
}

export const innerCorner = (ring) => ring.some((a, i) => turn(a, ring[(i + 1) % ring.length], ring[(i + 2) % ring.length]) < 0);

export function ringPoint(ring) {
  const A = areaOf(ring), c = [0, 1].map((k) => ring.reduce((s, p, i) => { const q = ring[(i + 1) % ring.length]; return s + (p[k] + q[k]) * (p[0] * q[1] - q[0] * p[1]); }, 0) / (6 * A));
  const room = (p) => Math.min(...ring.map((a, i) => toEdge(p, a, ring[(i + 1) % ring.length])));
  let best = null, most = 0;
  for (const dir of ['u', 'v']) {   // halfway between every two corners next to one another in height, the middle of each stretch of concrete
    const k = dir === 'u' ? 1 : 0, at = [...new Set(ring.map((p) => p[k]))].sort((a, b) => a - b);
    for (let i = 1; i < at.length; i++) { const q = (at[i - 1] + at[i]) / 2; for (const [a, b] of ringSpans(ring, dir, q)) { const p = dir === 'u' ? [(a + b) / 2, q] : [q, (a + b) / 2], d = room(p); if (d > most + HAIR) { most = d; best = p; } } }
  }
  return holds(ring, c) && room(c) >= most / 2 ? c : best;
}
