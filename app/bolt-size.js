/* SPDX-License-Identifier: Apache-2.0 */
/**
 * bolt-size.js — the bolts whose sizes are known from their own standard: how long one has to be for what it holds, and how big its head, nut and washer are. No DOM, no
 * import but the words of an inch. Millimeters in and out.
 *
 *   boltRow(d, grade) → row or null    null: no standard was read for it (ISO, EN 14399, F3148 …), so nothing here is said of it
 *   boltLength({ d, grade, grip, pack }) → { length, need, add, washer } or null     the length to order. grip: the steel; pack: washers beside the usual one under the nut
 *   leastLength(row, b)                the shortest that still fills the nut
 *   gripMost(row, length)              the least grip for that length: with less, the nut runs onto the shank
 *   bodyLeast(row, length)             the shank without threads at the least, from under the head (0: threaded all along)
 *   boltFault(b) → null | { how: 'short' | 'runs', length, need, washers? }     length: the one that would do; 0 when only one more washer helps
 *   hardware(b) → { head, nut, across, corners, washer, washerOd } in mm         of a bolt made by the rule (b.std); null for the others, which keep their usual proportions
 *   rodNut(d) → { nut, across } or null    heavy hex nut of an anchor rod, inch sizes to 4 in. and metric to M36
 *   inchLength(b) → '2 1/4"' or null       how the length is written: inch bolts of the rule only
 *
 * Where the numbers are from. Values are used and cited; the standards say more than is here.
 *   S  inch A325, A490 and the twist-off F1852, F2280: ASME B18.2.6-2019 Tables 2.1-1, 2.1.9.2-1, 3.1-1, 4.1.1-1, 6.1.1-1; lengths by 1/4 in. (par. 2.1.7). What is added to the
 *      grip: AISC Manual, 16th ed., Table 7-14, with 5/32 in. for each washer (RCSC 2020, commentary to its Table C-2.2). A twist-off bolt's length ends at its groove (par. 6.4)
 *   M  metric A325M, A490M: ASME B18.2.6M-2012, lengths by 5 mm to 100 and by 10 over it (par. 2.1.8). No table gives what to add, so it is worked out here: the highest nut, the
 *      washer at its thickest and what the bolt may be short by
 *   H  A307 in inches: ASME B18.2.1-2010 Tables 2 and 5 and par. 3.7, hex nuts of B18.2.2-2010 Table 4. Worked out too: washer, highest nut, a full thread past it, and what the
 *      bolt may be short by. That standard gives no lengths to buy: 1/4 in. steps are taken as for the others
 */
const IN = 25.4, NEAR = 0.05;   // NEAR: a grip typed to a tenth of a millimeter does not ask for the next length

const inch = (l) => l.map((v) => v * IN);
const rows = (std, d, t) => d.map((D, i) => ({ std, d: D, ...Object.fromEntries(Object.entries(t).map(([k, l]) => [k, l[i]])) }));
const D_IN = [1 / 2, 5 / 8, 3 / 4, 7 / 8, 1, 9 / 8, 5 / 4, 11 / 8, 3 / 2], PITCH_IN = [13, 11, 10, 9, 8, 7, 7, 6, 6].map((n) => IN / n);
const S = rows('S', inch(D_IN), {
  add: inch([11 / 16, 7 / 8, 1, 9 / 8, 5 / 4, 3 / 2, 13 / 8, 7 / 4, 15 / 8]), across: inch([7 / 8, 17 / 16, 5 / 4, 23 / 16, 13 / 8, 29 / 16, 2, 35 / 16, 19 / 8]),
  head: inch([5 / 16, 25 / 64, 15 / 32, 35 / 64, 39 / 64, 11 / 16, 25 / 32, 27 / 32, 15 / 16]), nut: inch([31 / 64, 39 / 64, 47 / 64, 55 / 64, 63 / 64, 71 / 64, 39 / 32, 43 / 32, 47 / 32]),
  thread: inch([1, 5 / 4, 11 / 8, 3 / 2, 7 / 4, 2, 2, 9 / 4, 9 / 4]), run: inch([0.19, 0.22, 0.25, 0.28, 0.31, 0.34, 0.38, 0.44, 0.44]), pitch: PITCH_IN,
  washerOd: inch([1.063, 1.313, 1.469, 1.75, 2, 2.25, 2.5, 2.75, 3]), washerLeast: inch([0.097, 0.122, 0.122, 0.136, 0.136, 0.136, 0.136, 0.136, 0.136]),
}).map((r) => ({ ...r, washer: 5 / 32 * IN }));
const M = rows('M', [12, 16, 20, 22, 24, 27, 30, 36], {
  across: [21, 27, 34, 36, 41, 46, 50, 60], head: [7.95, 10.75, 13.4, 14.9, 15.9, 17.9, 19.75, 23.55], nut: [12.3, 17.1, 20.7, 23.6, 24.2, 27.6, 30.7, 36.6],
  thread: [25, 31, 36, 38, 41, 44, 49, 56], run: [5.2, 6, 7.5, 7.5, 9, 9, 10.5, 12], pitch: [1.75, 2, 2.5, 2.5, 3, 3, 3.5, 4], washerOd: [27, 34, 42, 44, 50, 56, 60, 72],
  washerLeast: [3.1, 3.1, 3.1, 3.4, 3.4, 3.4, 3.4, 3.4], short: [3, 3, 4, 4, 4, 6, 6, 6], shortLong: [4, 6, 6, 6, 6, 6, 6, 6],
}).map((r) => ({ ...r, washer: 4.6 }));
const FAR = Infinity, short3 = [[1, 0.03], [2.5, 0.08], [4, 0.1], [6, 0.1], [FAR, 0.18]], short4 = [[2.5, 0.1], [4, 0.14], [6, 0.16], [FAR, 0.2]], short5 = [[2.5, 0.12], [4, 0.16], [6, 0.18], [FAR, 0.22]];
const H = rows('H', inch(D_IN), {
  across: inch([3 / 4, 15 / 16, 9 / 8, 21 / 16, 3 / 2, 27 / 16, 15 / 8, 33 / 16, 9 / 4]), head: inch([11 / 32, 27 / 64, 1 / 2, 37 / 64, 43 / 64, 3 / 4, 27 / 32, 29 / 32, 1]),
  nut: inch([0.448, 0.559, 0.665, 0.776, 0.887, 0.999, 1.094, 1.206, 1.317]), pitch: PITCH_IN, washerOd: S.map((r) => r.washerOd), washerLeast: S.map((r) => r.washerLeast),
  shorts: [[[1, 0.03], [2.5, 0.06], [4, 0.08], [6, 0.1], [FAR, 0.18]], short3, short3, short4, short4, short5, short5, short5, short5],
}).map((r) => ({ ...r, washer: 0.177 * IN }));
/** Heavy hex nuts over 1 1/2 in., for anchor rods (B18.2.2-2010 Table 10): d, across flats, height, in inches. */
const NUTS = [[13 / 8, 41 / 16, 51 / 32], [7 / 4, 11 / 4, 55 / 32], [15 / 8, 47 / 16, 59 / 32], [2, 25 / 8, 63 / 32], [9 / 4, 7 / 2, 141 / 64], [5 / 2, 31 / 8, 157 / 64], [11 / 4, 17 / 4, 173 / 64], [3, 37 / 8, 189 / 64], [13 / 4, 5, 51 / 16], [7 / 2, 43 / 8, 55 / 16], [15 / 4, 23 / 4, 59 / 16], [4, 49 / 8, 63 / 16]].map((q) => inch(q));

const at = (l, d) => l.find((r) => Math.abs(r.d - d) < 0.06) || null;   // 15.875 is 5/8 and 16 is M16
export function boltRow(d, grade) {
  const g = String(grade || '').toUpperCase();
  if (/\bA307(?!\d)/.test(g)) return at(H, d);
  if (/\bA(325|490)M?(?!\d)/.test(g)) return (/\dM(?![A-Z])/.test(g) ? null : at(S, d)) || at(M, d);
  return /\bF(1852|2280)(?!\d)/.test(g) && d < 1.3 * IN ? at(S, d) : null;
}
/** What the bolt may be short by, at that length. */
const minus = (r, L) => (r.std === 'M' ? (L > 150 + NEAR ? r.shortLong : r.short) : r.std === 'H' ? r.shorts.find(([to]) => L <= to * IN + NEAR)[1] * IN : 0);
const addOf = (r, L) => (r.std === 'S' ? r.add : r.nut + minus(r, L) + (r.std === 'H' ? r.pitch : 0));
/** The next length sold, no shorter than L. */
export const nextLength = (r, L) => (r.std === 'M' ? (L <= 100 + NEAR ? Math.ceil((L - NEAR) / 5) * 5 : Math.ceil((L - NEAR) / 10) * 10) : Math.round(Math.max(1.25, Math.ceil((L - NEAR) / IN * 4) / 4) * IN * 1000) / 1000);

export function boltLength({ d, grade, grip, pack = 0 }) {
  const r = boltRow(d, grade); if (!r || !(grip > 0)) return null;
  const past = grip + pack + r.washer; let L = 0;
  for (;;) { const need = past + addOf(r, L), up = nextLength(r, need); if (up <= L + 1e-6) return { length: L, need, add: addOf(r, L), washer: r.washer, row: r }; L = up; }   // a longer bolt may be short by more
}
const packOf = (b) => (b.pack ? b.pack.head + b.pack.nut : 0);
export const leastLength = (r, b) => b.grip + packOf(b) + r.washer + r.nut;
const threadOf = (r, L) => (r.std === 'H' ? 2 * r.d + (L > 6 * IN + NEAR ? 0.5 : 0.25) * IN : r.thread);
const runOf = (r) => (r.std === 'H' ? 5 * r.pitch : r.run);
/** M36: B18.2.6M-2012 Table 1 has 56 mm of thread, and its Table 2 a shank that is 5 mm shorter than that gives to 100 mm of length and 10 mm shorter over it. The shorter shank is taken, for what is cut in shear; the nut keeps the 56 mm, which asks for the greater grip. */
const lessBody = (r, L) => (r.std === 'M' && r.d === 36 ? (L > 100 + NEAR ? 10 : 5) : 0);
export function bodyLeast(r, L) { const body = L - threadOf(r, L) - runOf(r) - lessBody(r, L); return body <= (r.std !== 'M' && r.d > IN + NEAR ? 3.5 : 2.5) * r.pitch ? 0 : body; }   // metric: par. 2.1.12, 2.5 pitches in every size
export const gripMost = (r, L) => (bodyLeast(r, L) ? L - threadOf(r, L) : 0);

export function boltFault(b) {
  const r = b.kind === 'BOLT' && b.grip > 0 ? boltRow(b.d, b.grade) : null; if (!r) return null;
  const need = leastLength(r, b), least = gripMost(r, b.length), held = b.grip + packOf(b) + r.washerLeast, would = () => boltLength({ ...b, pack: packOf(b) }).length;
  if (b.length < need - 0.5) return { how: 'short', length: would(), need };
  if (least <= held + 0.5) return null;
  const l = would(), fits = l < b.length - 0.5 && gripMost(r, l) <= held + 0.5;
  return { how: 'runs', length: fits ? l : 0, need: least, washers: Math.max(1, Math.ceil((least - held - 0.5) / r.washerLeast)) };
}

export function rodNut(d) {
  const r = at(S, d) || at(M, d); if (r) return { nut: r.nut, across: r.across };
  const q = NUTS.find((n) => Math.abs(n[0] - d) < 0.06); return q ? { nut: q[2], across: q[1] } : null;
}
const C30 = Math.cos(Math.PI / 6), KEPT = new Map();
export function hardware(b) {
  if (!b.std) return null;
  const rod = b.kind === 'ANCHORBOLT', k = (rod ? 'rod' : b.grade) + '|' + b.d; if (KEPT.has(k)) return KEPT.get(k);
  const r = rod ? at(S, b.d) || at(M, b.d) : boltRow(b.d, b.grade), n = rod ? rodNut(b.d) : r;
  const out = n ? Object.freeze({ head: rod ? 0 : r.head, nut: n.nut, across: n.across, corners: n.across / C30, washer: r?.washer || 0, washerOd: r?.washerOd || 0 }) : null;
  if (KEPT.size > 500) KEPT.clear(); KEPT.set(k, out); return out;
}

/** 57.15 → '2 1/4"'; to 1/16. */
export function inchLength(b) {
  const r = b.std ? boltRow(b.d, b.grade) : null; if (!r || r.std === 'M') return null;
  const n = Math.round(b.length / IN * 16); if (Math.abs(n * IN / 16 - b.length) > 0.3) return null;   // a typed length in whole millimeters: 57 is 2 1/4
  let f = n % 16, q = 16; while (f && f % 2 === 0) { f /= 2; q /= 2; }
  const w = Math.floor(n / 16); return (f ? (w ? w + ' ' : '') + f + '/' + q : String(w)) + '"';
}
