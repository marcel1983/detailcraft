/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-tank-strip.js — the backing strips under the butt joints of a tank's bottom and annular plates (gen-tank-bottom.js): flat pieces with their own mark and weight, tacked to one of the two plates. No DOM. Millimeters.
 * Under a seam between two rows they go through, end to end, in pieces no longer than the sheet; under a joint in a row they reach from one of those to the next. Their ends follow the edge they stop at.
 *
 *   stripsOf(rows, { R, gap, w, L }) → [{ key, loop, under: [[row, plate], line]… }]      R: how far from the middle they go; under: along which edge of the strip it is tacked to which plate
 *   tackOf(t) → the weld that holds a strip t thick
 */
import { inCircle } from './gen-tank-plan.js';

const SHORT = 20, TACK = { len: 25, pitch: 300 };
const half = (R, y) => Math.sqrt(Math.max(0, R * R - y * y));
/** A tack: small, as the least fillet for the strip. */
export const tackOf = (t) => ({ type: 'fillet', size: t <= 6.4 ? 3 : 5, ...TACK });

/** Where the pieces of a long strip end: none longer than L, and no end within a strip's width of a joint that crosses it. */
function ends(c, L, w, cross) {
  for (let n = Math.max(1, Math.ceil(2 * c / L - 1e-9)); n < 40; n++) for (const move of [0, w, -w, 2 * w, -2 * w, 4 * w, -4 * w]) {
    const at = Array.from({ length: n + 1 }, (_, i) => (i === 0 ? -c : i === n ? c : -c + 2 * c * i / n + move));
    if (at.every((x, i) => !i || (x - at[i - 1] <= L + 1e-6 && x - at[i - 1] > w)) && at.slice(1, -1).every((x) => cross.every((q) => Math.abs(q - x) >= w))) return at;
  }
  return null;
}
export function stripsOf(rows, { R, gap, w, L }) {
  const out = [], M = rows.length;
  for (const r of rows) {
    const q = rows[r.i + 1]; if (q) {
      const y = r.y1 + gap / 2, lo = y - w / 2, hi = y + w / 2, c = half(R, lo < 0 && hi > 0 ? 0 : Math.min(Math.abs(lo), Math.abs(hi))), at = c > SHORT ? ends(c, L, w, [...r.xs, ...q.xs]) : null;
      if (at) for (let k = 0; k + 1 < at.length; k++) {
        const loop = inCircle(at[k], at[k + 1], lo, hi, R); if (!loop) continue; const e = half(R, lo);
        out.push({ key: `VH${r.i + 1}.${k + 1}`, loop, under: r.plates.flatMap((p, j) => { const a = Math.max(p[0], at[k], -e), b = Math.min(p[1], at[k + 1], e); return b - a > 1.2 * TACK.len ? [[[r.i, j], [[a, lo], [b, lo]]]] : []; }) });
      }
    }
    r.xs.forEach((x, j) => {
      const y0 = r.i ? r.y0 - gap / 2 + w / 2 : -R, y1 = r.i < M - 1 ? r.y1 + gap / 2 - w / 2 : R, e = half(R, x - w / 2), a = Math.max(y0, -e), b = Math.min(y1, e), loop = y1 - y0 > SHORT ? inCircle(x - w / 2, x + w / 2, y0, y1, R) : null;
      if (loop) out.push({ key: `VE${r.i + 1}.${j + 1}`, loop, under: b - a > 1.2 * TACK.len ? [[[r.i, j], [[x - w / 2, a], [x - w / 2, b]]]] : [] });
    });
  }
  return out;
}
