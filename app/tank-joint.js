/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank-joint.js — the joints a tank's bottom can have (tank-rec.js `bottom`, `ring`), as the standards name them: lapped with one fillet on top, or butt-welded with complete penetration, on a backing strip or
 * without one, in a V, a double V or a square groove. API 650 (10th ed.) 3.1.3.5, 3.1.5.4 to 3.1.5.6; AWWA D100-21 8.6, 8.13. No DOM. Millimeters.
 *
 *   jointOf(B, back, units) → { back 'strip' | 'none', groove, gap, usual (the gap was not typed), bev, face } the butt joint of a bottom's record, with its usual root opening and land when they are not given
 *   weldOf(j) → what Kit.weld takes of it      prepOf(j, t) → the bevel of each edge on a plate t thick (prep.js), or null for a square one
 *   gapFault(j, t, sw) → [code, fills] of what looks wrong with the opening beside the bevel, the strip (sw wide) and the plate, or null      squareFault(j, t) → [code] for edges without a bevel, or null. AWS D1.1:2020 Figure 5.1, pp. 93 to 96
 *   ROOT      least root opening of a square groove, [mm, in], and the usual one over a backing strip (3.1.5.5)
 *   levelsOf(rows, R) → [[level]] how many plates high each plate of a lapped bottom lies when all of them are flat: the rows lie one low, one high, and in a row the plates do the same
 *   lapLines(rows, R) → [{ key, up: [row, plate], on: [row, plate], pts: [[x, y], [x, y]] }]      the fillets of a lapped bottom, along the edge of the upper plate
 */
import { IN } from './tank/values.js';

export const ROOT = Object.freeze([6, 1 / 4]), TOUCHES = 4;   // a joint opened more than this is out of the usual reach of a weld in the model (hand-welds.js)
const r2 = (v) => Math.round(v * 100) / 100;

export function jointOf(B, back, units = 'si') {
  const wide = back === 'strip' || B.groove === 'square'; return { back, groove: B.groove, gap: B.gap ?? (wide ? (units === 'us' ? r2(ROOT[1] * IN) : ROOT[0]) : 2), usual: B.gap === null, bev: B.bev, face: back === 'strip' ? 0 : 2 };
}
export const weldOf = (j) => ({ type: 'cjp', ...(j.groove === 'x' ? { sides: 'both' } : {}), groove: { ...(j.groove === 'square' ? { square: true } : { angle: 2 * j.bev, vee: true }), ...(j.gap ? { root: j.gap } : {}), ...(j.back === 'strip' ? { bar: true } : {}) }, ...(j.gap > TOUCHES ? { reach: j.gap + 1 } : {}) });
export const prepOf = (j, t) => (j.groove === 'square' ? null : { type: j.groove === 'x' ? 'double-v' : 'v', angle: j.bev, land: Math.min(j.face, r2(t / 3)), gap: j.gap });

const TIGHT = [[30, 5], [20, 12]], WIDE = 3, SLACK = 2, STRIP = 9;   // on a strip: least opening by the angle of the whole V (B-U2a, B-U2a-GF; none under 20 degrees); without one, the most of B-U2 and what may be added to it; STRIP: ours, what must stay of the strip under each plate
export function gapFault(j, t, sw) {
  const a = 2 * j.bev, least = TIGHT.find(([q]) => a >= q)?.[1] ?? Infinity;
  if (j.back === 'strip') { if (j.groove !== 'square' && j.gap + 0.25 < least) return ['tank-gap-tight', { a }]; return (sw - j.gap) / 2 < STRIP ? ['tank-strip-narrow', { left: (sw - j.gap) / 2 }] : null; }
  return j.gap > (j.groove === 'square' ? Math.max(t, ROOT[1] * IN) : WIDE) + SLACK + 0.05 ? ['tank-gap-wide', {}] : null;
}
/** Square edges: on a strip opened about as much as the plate is thick, to 10 mm (B-L1a, B-L1a-GF); without one, plates to 1/4 in. (B-L1b). */
export const squareFault = (j, t) => (j.groove !== 'square' ? null : j.back === 'strip' ? (t > 10.05 ? ['square'] : j.gap + 0.5 < t ? ['tank-square-strip'] : null) : t > ROOT[1] * IN + 0.05 ? ['square'] : null);

const over = (p, q, c) => { const a = Math.max(p[0], q[0], -c), b = Math.min(p[1], q[1], c); return b - a > 1 ? [a, b] : null; };
const half = (R, y) => Math.sqrt(Math.max(0, R * R - y * y));
export function levelsOf(rows, R) {
  const L = rows.map((r) => r.plates.map((_, j) => (r.i % 2 ? 0 : j % 2)));
  for (const r of rows) if (r.i % 2) {
    const low = r.plates.map((p) => 1 + Math.max(...[r.i - 1, r.i + 1].filter((k) => rows[k]).flatMap((k) => rows[k].plates.map((q, j) => (over(p, q, half(R, k < r.i ? r.y0 : r.y1)) ? L[k][j] : -1)))));
    r.plates.forEach((_, j) => { L[r.i][j] = j % 2 ? Math.max(low[j], low[j - 1] + 1, (low[j + 1] ?? -1) + 1) : low[j]; });
  }
  return L;
}
export function lapLines(rows, R) {
  const L = levelsOf(rows, R), out = [];
  for (const r of rows) {
    for (let j = 0; j + 1 < r.plates.length; j++) {   // in a row: the end of the upper plate
      const next = L[r.i][j + 1] > L[r.i][j], x = next ? r.plates[j + 1][0] : r.plates[j][1], h = half(R, x), a = Math.max(r.y0, -h), b = Math.min(r.y1, h);
      if (b - a > 1) out.push({ key: `E${r.i + 1}.${j + 1}`, up: [r.i, next ? j + 1 : j], on: [r.i, next ? j : j + 1], pts: [[x, a], [x, b]] });
    }
    if (!(r.i % 2)) continue;
    for (const k of [r.i - 1, r.i + 1]) {   // over the rows beside it: its long edge, on whichever of their plates is on top there
      const q = rows[k]; if (!q) continue; const y = k < r.i ? r.y0 : r.y1, c = half(R, y);
      r.plates.forEach((p, i) => q.plates.forEach((s, m) => {
        const left = q.plates[m - 1], right = q.plates[m + 1], seen = [left && L[k][m - 1] > L[k][m] ? Math.max(s[0], left[1]) : s[0], right && L[k][m + 1] > L[k][m] ? Math.min(s[1], right[0]) : s[1]], z = over(p, seen, c);
        if (z) out.push({ key: `H${Math.min(k, r.i) + 1}.${k < r.i ? m + 1 : i + 1}.${k < r.i ? i + 1 : m + 1}`, up: [r.i, i], on: [k, m], pts: [[z[0], y], [z[1], y]] });
      }));
    }
  }
  return out;
}
