/* SPDX-License-Identifier: Apache-2.0 */
/**
 * fasteners.js — what a bolt list needs besides the bolts: their nuts and washers, and what they weigh; and the weight of the weld metal. No DOM.
 *
 *   fastenerRows(bolts) → [{ item: 'bolt' | 'rod' | 'nut' | 'washer', d, length, grade, count, kg }]
 *     the bolts by kind, diameter, length and grade (marks.js boltList, in its order), then the nuts and the washers by diameter and by
 *     the grade of the bolt they go on. kg = what the row weighs, an estimate, or null where the table below has no such fastener;
 *     a bolt's has its nut in it, so a nut's row says none.
 *   hardwareOf(bolt) → { nuts, washers }   what the model has on a bolt, the same the 3D view draws: one nut and one washer where a
 *     connection or a stair gives it its grip, or an anchor rod its projection over the plate. An anchor rod with a lock nut (a tank's) has two. An anchor rod under a plate washer has no
 *     other (the plate washer is a part of its own, in the parts list). A loose bolt says nothing of what it holds: none.
 *   boltKg(d, length, grade) → kg of one bolt with its nut, or null; washerKg(d, grade) → kg of one washer, or null
 *   weldMetal(weld, built) → { kg, area, length } or null      see below
 *
 * Bolts: AISC Steel Construction Manual, 15th ed., Table 7-18 (p. 7-84), pounds per 100: conventional ASTM F3125 Grade A325 or A490 bolts with
 * A563 nuts, F436 circular washers. The table goes by quarter inches of length; between two rows by proportion, past the last by its
 * "per inch" row. Only its own nine diameters (1/2 to 1 1/2 in.): a metric bolt, another grade, an anchor rod or a bolt shorter than its first
 * row has no estimate.
 */
import { STEEL_DENSITY } from './profiles.js';
import { handMetal } from './hand-welds.js';
import { grooveThick, laidLength } from './weld-thick.js';

const LB = 0.45359237, IN = 25.4;
/** By sixteenths of an inch: the first row's length in inches, then pounds per 100 every 1/4 in.; pounds per 100 for each inch more; 100 washers. */
const TABLE = {
  8: { from: 1, lb: [16.5, 17.8, 19.2, 20.5, 21.9, 23.3, 24.7, 26.1, 27.4, 28.8, 30.2, 31.6, 33, 34.3, 35.7, 37.1, 38.5, 39.9, 41.2, 42.6, 44], more: 5.5, washer: 2.1 },
  10: { from: 1, lb: [29.4, 31.1, 33.1, 35.3, 37.4, 39.8, 41.7, 43.9, 46.1, 48.2, 50.4, 52.5, 54.7, 56.9, 59, 61.2, 63.3, 65.5, 67.7, 69.8, 71.9, 74.1, 76.3, 78.5, 80.6, 82.8, 84.9, 87.1, 89.2], more: 8.6, washer: 3.6 },
  12: { from: 1, lb: [47, 49.6, 52.2, 55.3, 58.4, 61.6, 64.7, 67.8, 70.9, 74, 77.1, 80.2, 83.3, 86.4, 89.5, 92.7, 95.8, 98.9, 102, 105, 108, 111, 114, 118, 121, 124, 127, 130, 133], more: 12.4, washer: 4.8 },
  14: { from: 1.25, lb: [74.4, 78, 81.9, 86.1, 90.3, 94.6, 98.8, 103, 107, 111, 116, 120, 124, 128, 133, 137, 141, 146, 150, 154, 158, 163, 167, 171, 175, 179, 183, 187, 192, 196], more: 16.9, washer: 7 },
  16: { from: 1.25, lb: [104, 109, 114, 119, 124, 130, 135, 141, 146, 151, 157, 162, 168, 173, 179, 184, 190, 196, 201, 207, 212, 218, 223, 229, 234, 240, 246, 251, 257, 262], more: 22.1, washer: 9.4 },
  18: { from: 1.5, lb: [148, 154, 160, 167, 174, 181, 188, 195, 202, 209, 216, 223, 230, 237, 244, 251, 258, 265, 272, 279, 286, 293, 300, 307, 314, 321, 328, 335, 342], more: 28, washer: 11.3 },
  20: { from: 1.5, lb: [197, 205, 212, 220, 229, 237, 246, 255, 263, 272, 280, 289, 298, 306, 315, 324, 332, 341, 349, 358, 367, 375, 384, 392, 401, 410, 418, 427, 435, 444, 453], more: 34.4, washer: 13.8 },
  22: { from: 1.75, lb: [261, 270, 279, 290, 300, 310, 321, 332, 342, 353, 363, 374, 384, 395, 405, 416, 426, 437, 447, 458, 468, 479, 489, 500, 510, 521, 531, 542, 552, 563], more: 42.5, washer: 16.8 },
  24: { from: 1.75, lb: [333, 344, 355, 366, 379, 391, 403, 416, 428, 441, 453, 465, 478, 490, 503, 515, 527, 540, 552, 565, 577, 589, 602, 614, 626, 639, 651, 664, 676, 689], more: 49.7, washer: 20 },
};
/** A diameter in millimeters as whole sixteenths of an inch when it is one (15.875 and not 16), else 0. */
export const sixteenths = (d) => { const n = Math.round(d / IN * 16); return Math.abs(n * IN / 16 - d) < 0.06 ? n : 0; };
const rowOf = (d, grade) => (/\bA(325|490)(?!\d|M)/i.test(String(grade)) ? TABLE[sixteenths(d)] : null);

export function boltKg(d, length, grade) {
  const r = rowOf(d, grade), at = r ? (length / IN - r.from) * 4 : -1, last = r ? r.lb.length - 1 : 0;
  if (!r || at < -1e-6) return null;
  const i = Math.min(Math.floor(at + 1e-6), last), lb = at >= last ? r.lb[last] + (at - last) / 4 * r.more : r.lb[i] + (at - i) * (r.lb[i + 1] - r.lb[i]);
  return lb * LB / 100;
}
export const washerKg = (d, grade) => { const r = rowOf(d, grade); return r ? r.washer * LB / 100 : null; };

export function hardwareOf(b) {
  const held = b.kind === 'ANCHORBOLT' ? b.proj > 0 : b.grip > 0;
  const below = held && b.level > 0 ? 1 : 0;   // a leveling nut and its washer under the base plate (conn-base.js)
  return { nuts: (held ? (b.lock ? 2 : 1) : 0) + below, washers: (held && !b.plateWasher ? 1 : 0) + below + (b.rounds || 0), ...(b.thick ? { thick: b.thick } : {}) };   // rounds, thick: over a slot or an oversize hole (conn-slots.js)
}

export function fastenerRows(bolts) {
  const rows = { bolt: new Map(), nut: new Map(), washer: new Map(), thick: new Map() };
  const put = (m, key, row, n) => { if (!m.has(key)) m.set(key, { ...row, count: 0, kg: 0 }); const r = m.get(key); r.count += n; return r; };
  const weigh = (r, kg) => { r.kg = kg === null || r.kg === null ? null : r.kg + kg; };
  for (const b of bolts) {
    const h = hardwareOf(b), rod = b.kind === 'ANCHORBOLT';
    weigh(put(rows.bolt, [b.kind, b.d, b.length, b.grade].join('|'), { item: rod ? 'rod' : 'bolt', kind: b.kind, d: b.d, length: b.length, grade: b.grade, ...(b.std ? { std: 1 } : {}) }, 1), rod || !h.nuts ? null : boltKg(b.d, b.length, b.grade));
    if (h.nuts) put(rows.nut, [b.d, b.grade].join('|'), { item: 'nut', d: b.d, length: null, grade: b.grade }, h.nuts).kg = null;
    if (h.washers) weigh(put(rows.washer, [b.d, b.grade].join('|'), { item: 'washer', d: b.d, length: null, grade: b.grade }, h.washers), rod ? null : washerKg(b.d, b.grade));
    if (h.thick) put(rows.thick, [b.d, b.grade].join('|'), { item: 'washer-thick', d: b.d, length: null, grade: b.grade }, h.thick).kg = null;
  }
  const by = (a, b) => a.d - b.d || String(a.grade).localeCompare(String(b.grade));
  return [...[...rows.bolt.values()].sort((a, b) => a.kind.localeCompare(b.kind) || a.d - b.d || a.length - b.length), ...[...rows.nut.values()].sort(by), ...[...rows.washer.values()].sort(by), ...[...rows.thick.values()].sort(by)];
}
/** What the list says under it: the bolts whose weight is not in the table, and those with no nut or washer in the model. */
export const fastenerGaps = (bolts) => ({ unweighed: bolts.filter((b) => b.kind === 'ANCHORBOLT' || !hardwareOf(b).nuts || boltKg(b.d, b.length, b.grade) === null).length, bare: bolts.filter((b) => !hardwareOf(b).nuts).length });

/**
 * The metal a weld lays down, from its size and length in the model: the weld's theoretical cross-section times its length times the steel's
 * density. No reinforcement, no gaps, no spatter or stub ends: what to order is more, by the shop's own factor.
 *   fillet            leg² / 2 for each run (the length already counts both sides where it says so; a part made one assembly with another has what touches, weld-contact.js)
 *   groove, beveled   root · T + T² tan(angle) / 2 (complete penetration, T the beveled edge's thickness), from both faces T² tan(angle) / 4
 *   partial           the same to the depth of its bevel, once or twice
 * null when the model does not say enough: a complete penetration weld with no bevel given, a weld with no size yet, a spot weld.
 */
export function weldMetal(w, built) {
  if (w.hand) { const v = handMetal(w), length = w.length || w.lineLength; return v > 0 ? { area: v / length, length, kg: v * STEEL_DENSITY * 1e-9 } : null; }   // hand-welds.js: both sides are in its length
  const length = laidLength(w, built), g = w.groove, tan = g?.angle > 0 ? Math.tan(g.angle * Math.PI / 180) : 0;
  let area = 0;
  if (w.kind === 'fillet') area = w.size > 0 ? w.size * w.size / 2 : 0;
  else if (w.kind === 'pjp') area = tan && g.depth > 0 ? (g.double ? 2 : 1) * ((g.root || 0) * g.depth + g.depth * g.depth * tan / 2) : 0;
  else if (w.kind === 'cjp' && tan) {
    const L = grooveThick(w, built) || [], sum = L.reduce((s, q) => s + q.length, 0);   // what is welded through: the member's flange or web, or the plate; round a channel each for its length
    for (const { t: T, length: l } of L) area += ((g.root || 0) * T + T * T * tan / (g.double ? 4 : 2)) * l / sum;
  }
  return area > 0 && length > 0 ? { area, length, kg: area * length * STEEL_DENSITY * 1e-9 } : null;
}
