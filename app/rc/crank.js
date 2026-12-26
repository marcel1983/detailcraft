/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — codes only; the words are the app's (rc.chk.crank-*) */
/**
 * crank.js — the bars of a column bent into the lap where the column above is narrower (settings.crank; one column that does it or not whatever the project says: its own `crank`). No DOM, no words. mm.
 *
 *   columnsAbove(el, elements) → [column]          those that stand on its top, over its middle: the ones that take its bars as lapped (elements.js startersBelow)
 *   crankOf(el, ctx, { starts, lb, rc, H, foot, top }) → null (no question of it) | { up: id, why: code, vars } (its bars go straight up) | { up: id, shift: [[dx, dy]], low, high, run, most, least, clear }
 *     starts: [[x, y]] where each of its bars comes up, in its own axes, in the order x by x and then y by y (barsRound) · lb, rc: the bar, the radius of its bends · H: its height · foot: where the bars may bend at the
 *     lowest: over the lap at its foot, or over the last lap in its height · top: the upper bend is this far under its top, the project's own figure (settings.crank)
 *     low, high: the two bends, from its foot · run: between them along the column · most, least: how far bars are set in · clear: the least free room of a lapped bar to those beside it
 *     why: 'same' the column above is as wide · 'no' this column was told not to · and what has no answer in the rules: 'face' a face 75 mm or more out of line · 'past' the column above goes out over a face of this
 *       one · 'count' another number of bars · 'turned' the column above is turned · 'two' two columns stand on it · 'file' the bars above were read from a file · 'room' the bend does not fit between
 *       foot and top · 'near' lapped bars would have less than the least free room between them
 *   barsRound(xs, ys) → [[x, y, i, j]]             the bars round a section in the order elements.js places them; i, j: their numbers along the width and along the depth
 *   levelAt(K, z, dt) → { cx, cy, w, h, xs, ys }   the bars where they stand at height z on their way in, for a tie of diameter dt round them: its middle, its sizes between centre lines, the bars of a side from its middle
 *   bendTies(zs, K, { least }) → [z]               the ties with one more at a bend that has none near enough
 *
 * ACI 318-19 and 318-25, 10.7.4.1: the sloping part no steeper than 1 in 6 to the axis of the column, straight along it above and below; 10.7.4.2: a face out of line by 75 mm or more: no bent bars, dowels;
 * 10.7.6.4: ties no more than 150 mm from the bends, for 1.5 times the horizontal part of the force in the sloping bar: that force is not known here. 25.5.1.2 with 25.2.1: the free room between laps and the bars
 * beside them. A lapped bar lies against the one above, toward the middle of the column (as in the laps of elements.js), so a corner bar goes both ways. All bars take the slope length of the one that goes
 * furthest: the bends of a column are at two levels. Where they are is no rule of the code but a custom, so the place is the project's own figure.
 */
export const SLOPE = 6, FACE = 75, NEAR_BEND = 150;
const LEVEL = 1, SAME = 0.5, SQUARE = 0.1, EPS = 1e-6, r1 = (v) => Math.round(v * 10) / 10;

export const columnsAbove = (el, elements) => (elements || []).filter((c) => c.kind === 'column' && c !== el && Math.abs(c.z0 - el.z1) <= LEVEL && Math.hypot(c.x - el.x, c.y - el.y) <= Math.min(c.w, c.d) / 2);

export function barsRound(xs, ys) {
  const out = [], nx = xs.length - 1, ny = ys.length - 1;
  xs.forEach((x, i) => { out.push([x, ys[0], i, 0], [x, ys[ny], i, ny]); });
  for (let j = 1; j < ny; j++) out.push([xs[0], ys[j], 0, j], [xs[nx], ys[j], nx, j]);
  return out;
}
const spread = (m, n) => Array.from({ length: n }, (_, i) => -m + 2 * m * i / (n - 1));

export function crankOf(el, ctx, { starts, lb, rc, H, foot = 0, top = 0 }) {
  const over = columnsAbove(el, ctx.elements); if (!over.length) return null;
  const up = over[0], no = (why, vars = {}) => ({ up: up.id, why, vars });
  const turn = ((up.rot - el.rot) % 90 + 135) % 90 - 45, odd = Math.abs(Math.round((up.rot - el.rot - turn) / 90)) % 2 === 1, [uw, ud] = odd ? [up.d, up.w] : [up.w, up.d];
  const a = (el.rot || 0) * Math.PI / 180, dx = up.x - el.x, dy = up.y - el.y, c = [dx * Math.cos(a) + dy * Math.sin(a), -dx * Math.sin(a) + dy * Math.cos(a)];
  const round = Math.abs(turn) > SQUARE, faces = round ? [] : [(el.w - uw) / 2 + c[0], (el.w - uw) / 2 - c[0], (el.d - ud) / 2 + c[1], (el.d - ud) / 2 - c[1]], most = Math.max(...faces), least = Math.min(...faces);
  if (el.crank !== true && !round && most <= SAME) return least < -SAME ? null : no('same');
  if (el.crank === false) return no('no');
  if (over.length > 1) return no('two', { n: over.length });
  if (round) return no('turned', { deg: r1(Math.abs(turn)) });
  if (up.bars === 'imported') return no('file');
  if (least < -SAME) return no('past', { mm: r1(-least) });
  if (most >= FACE - EPS) return no('face', { mm: r1(most), most: FACE });
  const [nw, nd] = odd ? [up.long.nd, up.long.nw] : [up.long.nw, up.long.nd]; if (nw !== el.long.nw || nd !== el.long.nd) return no('count', { n: 2 * (el.long.nw + el.long.nd - 2), n2: 2 * (nw + nd - 2), nw: el.long.nw, nd: el.long.nd, uw: nw, ud: nd });
  const ub = ctx.bars.get(up.long.bar), ut = ctx.bars.get(up.ties.bar), half = (v) => v / 2 - up.cover - ut.db - ub.db / 2, UX = spread(half(uw), nw), UY = spread(half(ud), nd), touch = (lb.db + ub.db) / 2;
  const upper = barsRound(UX, UY), lapped = upper.map(([x, y]) => { const k = 1 - touch / Math.hypot(x, y); return [x * k, y * k]; });
  const shift = lapped.map(([x, y], n) => [x + c[0] - starts[n][0], y + c[1] - starts[n][1]]), far = shift.map(([x, y]) => Math.hypot(x, y)), furthest = Math.max(...far), run = SLOPE * furthest;
  let clear = Infinity; const apart = (p, q, r) => { clear = Math.min(clear, Math.hypot(p[0] - q[0], p[1] - q[1]) - r); };
  lapped.forEach((p, n) => { upper.forEach((q, m) => { if (m !== n) apart(p, q, touch); }); lapped.forEach((q, m) => { if (m > n) apart(p, q, lb.db); }); });
  const need = Math.max(25, lb.db, ub.db); if (clear < need - EPS) return no('near', { mm: r1(clear), need: r1(need) });
  const past = rc * Math.tan(Math.atan(1 / SLOPE) / 2), high = H - Math.max(top, past), low = high - run;   // an arc begins and ends this far from where its two sides would meet
  if (low - past < foot - EPS) return no('room', { need: Math.ceil(H - low + past), has: Math.floor(Math.max(0, H - foot)), foot: Math.round(foot) });
  return { up: up.id, shift, low, high, run, most: furthest, least: Math.min(...far), clear, need, past, starts, faces, db: lb.db, nw, nd };
}

export function levelAt(K, z, dt) {
  const f = Math.max(0, Math.min(1, (z - dt / 2 - K.low) / K.run)), at = K.starts.map(([x, y], n) => [x + K.shift[n][0] * f, y + K.shift[n][1] * f]), xs = at.map((p) => p[0]), ys = at.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, along = (n) => n * 2, side = (n) => 2 * K.nw + 2 * (n - 1);   // barsRound's order
  return { cx, cy, w: x1 - x0 + K.db + dt, h: y1 - y0 + K.db + dt, at: at.map(([x, y]) => [x - cx, y - cy]),
    xs: Array.from({ length: K.nw }, (_, i) => at[along(i)][0] - cx), ys: Array.from({ length: K.nd }, (_, j) => (j === 0 ? at[0][1] : j === K.nd - 1 ? at[1][1] : at[side(j)][1]) - cy) };
}

export function bendTies(zs, K, { least = 60 } = {}) {
  const out = [...zs];
  for (const [z, lo, hi] of [[K.low, K.low - NEAR_BEND, K.low + K.past], [K.high, K.high - NEAR_BEND, K.high + NEAR_BEND]]) {   // at the lower bend the bars push out against a tie that stands under it; at the upper one they push in
    if (out.some((v) => v >= lo - EPS && v <= hi + EPS)) continue;
    const next = Math.min(Infinity, ...out.filter((v) => v > z)); out.push(Math.max(lo, Math.min(z, next - least)));
  }
  return out.sort((a, b) => a - b);
}
