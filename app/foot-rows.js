/* SPDX-License-Identifier: Apache-2.0 */
/**
 * foot-rows.js — where the bars of a footing's bottom mat stand: evenly, or with the short bars closer together in a band under the column
 * (footing.band, foot-rec.js). No DOM. mm.
 *
 * ACI 318-19 13.3.3.3 (the same in 318-25), for a rectangular footing under one column: of the bars across the long side, the share 2 / (β + 1), β the
 * long side over the short one, stands evenly in a band as wide as the short side, centered on the column or pedestal; the rest evenly outside it.
 * As many bars as the spacing typed gives are shared out, rounded up in each part. Outside the band they are no more than 3 H or 450 mm apart (7.7.2.3).
 *
 *   bandOf(f) → { why: 'square' | 'many' } or { along ('x'|'y': the way its bars run), at (its middle on the long side, from the footing's), wide, share }
 *              under more than one column the clause does not apply; with no pedestal or starters the band is in the middle of the footing
 *   rowsOf(f, along) → { offs: [place of each bar], zones: [{ n, s, from }], n, spacing (the least), band }     zones: one, or up to three with the band
 *              and band: null | { zone (which of them it is), x0, x1, …bandOf }
 */
import { BARS, layout } from './rebar.js';

export function bandOf(f) {
  if (Math.abs(f.L - f.B) < 1) return { why: 'square' };
  const k = f.L > f.B ? 0 : 1, wide = Math.min(f.L, f.B), long = Math.max(f.L, f.B), spots = [];
  for (const p of [...(f.peds || []), ...(f.starters.on ? [{ x: 0, y: 0 }] : []), ...(f.more || [])]) if (!spots.some((q) => Math.hypot(q[0] - p.x, q[1] - p.y) < 1)) spots.push([p.x, p.y]);
  if (spots.length > 1) return { why: 'many' };
  return { along: k ? 'x' : 'y', at: spots.length ? spots[0][k] : 0, wide, share: 2 / (long / wide + 1) };
}

export function rowsOf(f, along) {
  const c = f.mat.cover, [name, s, across] = along === 'x' ? [f.mat.barX, f.mat.sX, f.B] : [f.mat.barY, f.mat.sY, f.L], db = BARS.get(name).db, lay = layout(across - 2 * c - db, s), first = -across / 2 + c + db / 2, last = -first;
  const band = f.band ? bandOf(f) : null;
  if (!band || band.why || band.along !== along) return { offs: Array.from({ length: lay.n }, (_, i) => first + i * lay.spacing), zones: [{ n: lay.n, s: lay.spacing, from: 0 }], n: lay.n, spacing: lay.spacing, band: null };
  const n = Math.max(2, Math.ceil(band.share * lay.n - 1e-9)), x0 = band.at - band.wide / 2, x1 = band.at + band.wide / 2, pitch = band.wide / n;
  let lo = Math.max(x0 + pitch / 2, first), hi = Math.min(x1 - pitch / 2, last);
  if (lo - first < pitch * 0.75) lo = first; if (last - hi < pitch * 0.75) hi = last;   // no room for a bar beside the band
  const left = lo - first, right = last - hi, rest = Math.max(0, lay.n - n), most = Math.min(3 * f.H, 450), part = (w) => (w > 0 ? Math.max(1, Math.ceil(rest * w / (left + right) - 1e-9), Math.ceil(w / most - 1e-9)) : 0), a = part(left), b = part(right), sb = (hi - lo) / (n - 1);
  const offs = [...Array.from({ length: a }, (_, i) => first + left * i / a), ...Array.from({ length: n }, (_, i) => lo + i * sb), ...Array.from({ length: b }, (_, i) => hi + right * (i + 1) / b)];
  const zones = [{ n: a, s: a ? left / a : 0 }, { n, s: sb }, { n: b, s: b ? right / b : 0 }].filter((z) => z.n); let from = 0; for (const z of zones) { z.from = from; from += z.n; }
  return { offs, zones, n: offs.length, spacing: Math.min(...zones.map((z) => z.s)), band: { ...band, zone: a ? 1 : 0, x0, x1 } };
}
/** Which part a bar is in. */
export const zoneOf = (rows, i) => rows.zones.findIndex((z) => i < z.from + z.n);
