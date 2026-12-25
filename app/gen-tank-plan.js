/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-tank-plan.js — how the bottom of a tank is divided, seen from above: the annular plates, and the rows of plates cut to a circle. Only plane geometry, no DOM. Millimeters, angles in radians, the middle of the tank at 0, 0.
 *
 *   inCircle(x0, x1, y0, y1, R) → the rectangle cut to the circle, [[x, y, bulge?]] counter-clockwise, or null when nothing is left of it
 *   ringPlate(Ri, Ro, a0, a1, gap) → one annular plate from a0 to a1, half the gap off each end      ringCount(Ri, Ro, gap, fits, most) → the fewest that go in the sheet, 3 at least, or null
 *   apartTurn(n, m) → degrees to turn n equal joints so that they are as far as they can be from m equal ones that start at 0; jointsApart(n, m, turn) → how far then, degrees
 *   layRows({ R, W, L, gap, rim, clear, least }) → { rows: [{ i, y0, y1, xs [joints], plates: [[x0, x1]] }], width, apart, sliver } or { error: 'small' | 'many' }
 *       R: the bottom's radius; W x L: the most of a plate that the sheet gives; the rows and the plates of a row stand `gap` apart
 *       rim: places where three plates meet stay inside this radius; clear: how far such places have to be from each other; least: the narrowest and shortest plate worth having
 *       onRim: with it, two joints that run out at the edge of the bottom stay so far apart along it, wherever the rows let them (plates lapped on annular plates: API 650 13th ed., 5.1.5.4.2)
 *       all: the rows are chosen all together and not one after the other: slower, for where the quick way leaves something short
 *       apart: the least distance between two of those places, or from one to the rim plus `clear`; under `clear`: it could not be kept. sliver: a plate under `least` that could not be avoided
 *       The rows are laid out from the middle, and one side is the other one turned round by half a turn, so each plate but those in the middle has a twin.
 *   onCircle([x0, x1, y0, y1], r) → [[a0, a1]] the parts of the circle of radius r in a rectangle
 *   shared(p, q) → what two stretches of angles have in common, [[a0, a1]]
 *   arcPath(r, a0, a1, z) → points along a circle, nowhere more than half a millimeter off it
 */
const TAU = 2 * Math.PI, EPS = 1e-6;

/** What a line from p to q has inside the circle: [t0, t1], or null. */
function chordOf(p, q, R) {
  const d = [q[0] - p[0], q[1] - p[1]], a = d[0] ** 2 + d[1] ** 2, b = p[0] * d[0] + p[1] * d[1], c = p[0] ** 2 + p[1] ** 2 - R * R, D = b * b - a * c; if (a < EPS || D <= 0) return null;
  const s = Math.sqrt(D), t0 = Math.max(0, (-b - s) / a), t1 = Math.min(1, (-b + s) / a); return (t1 - t0) * Math.sqrt(a) > 0.01 ? [t0, t1] : null;
}
export function inCircle(x0, x1, y0, y1, R) {
  const C = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], runs = []; if (x1 - x0 < EPS || y1 - y0 < EPS) return null;
  for (let i = 0; i < 4; i++) { const p = C[i], q = C[(i + 1) % 4], t = chordOf(p, q, R); if (t) runs.push(t.map((k) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k])); }
  if (!runs.length) return x0 < 0 && x1 > 0 && y0 < 0 && y1 > 0 ? [[R, 0, 1], [-R, 0, 1]] : null;
  const out = []; runs.forEach(([a, b], i) => {
    const next = runs[(i + 1) % runs.length][0]; out.push(a); if (Math.hypot(next[0] - b[0], next[1] - b[1]) < 0.01) return;
    const a0 = Math.atan2(b[1], b[0]), s = (((Math.atan2(next[1], next[0]) - a0) % TAU) + TAU) % TAU; if (s <= Math.PI - 0.02) { out.push([b[0], b[1], Math.tan(s / 4)]); return; }
    out.push([b[0], b[1], Math.tan(s / 8)], [R * Math.cos(a0 + s / 2), R * Math.sin(a0 + s / 2), Math.tan(s / 8)]);   // half a turn and more: in two arcs
  });
  return out;
}

export function ringPlate(Ri, Ro, a0, a1, gap) {
  const h = gap / 2, o = Math.asin(h / Ro), i = Math.asin(h / Ri), at = (r, a) => [r * Math.cos(a), r * Math.sin(a)];
  return [[...at(Ro, a0 + o), Math.tan((a1 - a0 - 2 * o) / 4)], at(Ro, a1 - o), [...at(Ri, a1 - i), -Math.tan((a1 - a0 - 2 * i) / 4)], at(Ri, a0 + i)];
}
/** Length and width of an annular plate, straight across its ends. */
export const ringBlank = (Ri, Ro, n) => { const h = Math.PI / n; return { l: 2 * Ro * Math.sin(h), w: Ro - Ri * Math.cos(h) }; };
export function ringCount(Ri, Ro, fits, most) { for (let n = 3; n <= most; n++) { const b = ringBlank(Ri, Ro, n); if (fits(b.l, b.w)) return n; } return null; }

const gcd = (a, b) => (b ? gcd(b, a % b) : a);
export const apartTurn = (n, m) => 180 / (n * m / gcd(n, m));
export const jointsApart = (n, m, turn) => { const s = 360 / (n * m / gcd(n, m)), r = ((turn % s) + s) % s; return Math.min(r, s - r); };

/** Every way of laying plates no longer than L in a row that is 2c long at its widest, the fewest plates first and then one and two more, moved in steps: [{ xs, ends (the shortest end), n }] by number of plates. */
function ways(c, L, gap, twin) {
  const P = L + gap, from = Math.max(1, Math.ceil((2 * c + gap) / P - 1e-9)), out = [];
  for (let n = from; n <= from + 2; n++) {
    const slack = n * P - gap - 2 * c, tries = n === 1 || twin ? [0] : Array.from({ length: 41 }, (_, k) => (k % 2 ? 1 : -1) * Math.ceil(k / 2) / 40);   // 0 first, then more and more to one side and the other
    const step = n - from ? Math.min(P, (2 * c + gap) / n + (P - (2 * c + gap) / n) / 2) : P, free = n - from ? n * step - gap - 2 * c : slack;
    out.push(tries.map((k) => { const xs = Array.from({ length: n - 1 }, (_, j) => (j - (n - 2) / 2) * step + k * free); return { xs, n, ends: n === 1 ? 2 * c : Math.min(xs[0] + c, c - xs[n - 2]) - gap / 2 }; }));
  }
  return out;
}
/** The best of them by `worth`, with the fewest plates that will do. */
function joints(c, L, gap, least, worth, twin) {
  let best = null; for (const list of ways(c, L, gap, twin)) {
    for (const { xs, ends } of list) {
      const w = worth(xs), low = Math.min(w.apart, w.edge), good = low >= 0 && ends >= least; const score = Math.min(0, low) * 10 + Math.min(0, ends - least) * 10 + Math.min(w.next, L / 2) / L;
      if (!best || score > best.score + 1e-9) best = { xs, score, good, ends, apart: w.apart };
    }
    if (best.good) break;
  }
  return best;
}
/** The rows chosen all together, each with the next one, so that what is short in all of them adds up to the least: rows [{ list: ways, own(xs), pair(xs, xs before) → mm short }] → the ways taken. A plate more counts as 1 mm. */
function together(rows) {
  let last = null; const from = []; for (const r of rows) {
    const cost = r.list.map((w) => r.own(w)), back = r.list.map(() => 0); if (last) r.list.forEach((w, i) => { let low = Infinity; last.list.forEach((q, j) => { if (last.cost[j] >= low) return; const v = last.cost[j] + r.pair(w.xs, q.xs); if (v < low - 1e-9) { low = v; back[i] = j; } }); cost[i] += low; });
    from.push(back); last = { list: r.list, cost };
  }
  let i = last.cost.indexOf(Math.min(...last.cost)); const out = []; for (let k = rows.length - 1; k >= 0; k--) { out[k] = rows[k].list[i]; i = from[k][i]; } return out;
}
export function layRows({ R, W, L, gap, rim, clear, least, onRim = 0, all = false }) {
  if (W < least || L < least) return { error: 'small' };
  let w = W; const M = Math.max(1, Math.ceil((2 * R - W) / (W + gap) - 1e-9) + 1); if (M > 60) return { error: 'many' };
  const outer = (m, q) => R - ((m - 2) / 2 * (q + gap) + gap / 2);   // what is left for the last row
  if (M > 1 && outer(M, w) < least) w = (2 * R - (M - 1) * gap) / M;   // all of them the same, rather than a strip at each side
  const step = w + gap, rows = Array.from({ length: M }, (_, i) => { const y = (i - (M - 1) / 2) * step; return { i, y0: Math.max(-R, i ? y - w / 2 : -R), y1: Math.min(R, i < M - 1 ? y + w / 2 : R) }; });
  // a place where three plates meet: the end of a joint on a seam between two rows
  const seams = (r) => [...(r.i ? [r.y0 - gap / 2] : []), ...(r.i < M - 1 ? [r.y1 + gap / 2] : [])]; let apart = Infinity, sliver = false;
  const wide = (r) => Math.sqrt(Math.max(0, R * R - Math.min(Math.abs(r.y0), Math.abs(r.y1), r.y0 < 0 && r.y1 > 0 ? 0 : Infinity) ** 2));
  // of the joints xs of a row, over what is asked: from the rim, and from the joints beside them; and along the edge of the bottom, which is another measure and never given as the first
  const inside = (r, xs) => { let a = Infinity; for (const x of xs) for (const y of seams(r)) if (Math.hypot(x, y) < R) a = Math.min(a, rim - Math.hypot(x, y)); return a; }, beside = (xs, others) => { let a = Infinity; for (const x of xs) for (const o of others) a = Math.min(a, Math.abs(x - o)); return a; };
  const along = (r, xs) => {
    let e = Infinity; if (!onRim) return e; const at = seams(r).filter((y) => Math.abs(y) < R).flatMap((y) => [Math.asin(y / R), Math.PI - Math.asin(y / R)]);
    const mine = xs.flatMap((x) => { if (Math.abs(x) >= R) return []; const h = Math.sqrt(R * R - x * x), u = Math.acos(x / R); return [...(h > r.y0 && h < r.y1 ? [u] : []), ...(-h > r.y0 && -h < r.y1 ? [-u] : [])]; });
    mine.forEach((u, i) => { for (const w of [...at, ...mine.slice(i + 1)]) { const d = Math.abs(u - w) % TAU; e = Math.min(e, Math.min(d, TAU - d) * R - onRim); } }); return e;
  };
  const turned = (xs) => xs.map((v) => -v + 0).reverse(), half = M >> 1, list = rows.slice(half), own = (r) => M % 2 === 0 && r === rows[half], mid = (r) => M % 2 === 1 && r === rows[half];
  const near = (r, xs, before) => beside(xs, [...(before || []), ...(own(r) ? turned(xs) : [])]), lack = (v) => Math.max(0, -v);
  const chosen = all ? together(list.map((r) => { const least0 = ways(wide(r), L, gap, mid(r)), few = least0[0][0].n; return { list: least0.flat(), own: (w) => lack(inside(r, w.xs)) + lack(near(r, w.xs) - clear) + lack(along(r, w.xs)) + lack(w.ends - least) + w.n - few, pair: (xs, before) => lack(beside(xs, before) - clear) }; })) : null;
  list.forEach((r, i) => {
    const before = i ? list[i - 1].xs : null, worth = (xs) => { const next = near(r, xs, before); return { apart: Math.min(inside(r, xs), next - clear), edge: along(r, xs), next }; }, J = chosen ? { ...chosen[i], apart: worth(chosen[i].xs).apart } : joints(wide(r), L, gap, least, worth, mid(r));
    r.xs = J.xs; apart = Math.min(apart, J.apart + clear); if (J.ends < least) sliver = true; if (!mid(r)) rows[M - 1 - r.i].xs = turned(J.xs);
  });
  for (const r of rows) { const at = [-Infinity, ...r.xs, Infinity]; r.plates = at.slice(1).map((x, j) => [at[j] === -Infinity ? -R - 1 : at[j] + gap / 2, x === Infinity ? R + 1 : x - gap / 2]); }
  return { rows, width: w, apart, sliver: sliver || (M > 1 && outer(M, w) < least - 0.01) };
}

export function onCircle([x0, x1, y0, y1], r) {
  const cuts = new Set([0]); for (const x of [x0, x1]) if (Math.abs(x) < r) { const a = Math.acos(x / r); cuts.add(a); cuts.add(TAU - a); } for (const y of [y0, y1]) if (Math.abs(y) < r) { const a = Math.asin(y / r); cuts.add((a + TAU) % TAU); cuts.add(Math.PI - a); }
  const list = [...cuts].sort((a, b) => a - b), out = []; list.forEach((a, i) => {
    const b = i + 1 < list.length ? list[i + 1] : TAU, m = (a + b) / 2, x = r * Math.cos(m), y = r * Math.sin(m); if (b - a < 1e-9 || x < x0 || x > x1 || y < y0 || y > y1) return;
    const p = out[out.length - 1]; if (p && Math.abs(p[1] - a) < 1e-9) p[1] = b; else out.push([a, b]);
  });
  if (out.length > 1 && out[0][0] === 0 && Math.abs(out[out.length - 1][1] - TAU) < 1e-9) { out[0][0] = out.pop()[0] - TAU; }   // it goes on over 0
  return out;
}
/** The stretches two lists of angles share, wherever each of them starts counting. */
export function shared(p, q) { const out = []; for (const k of [-2, -1, 0, 1, 2]) { const a = Math.max(p[0], q[0] + k * TAU), b = Math.min(p[1], q[1] + k * TAU); if (b - a > 1e-9) out.push([a, b]); } return out; }
export function arcPath(r, a0, a1, z) {
  const step = 2 * Math.acos(Math.max(0, 1 - 0.4 / r)), n = Math.max(2, Math.min(150, Math.ceil((a1 - a0) / step))); return Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [r * Math.cos(a), r * Math.sin(a), z]; });
}
