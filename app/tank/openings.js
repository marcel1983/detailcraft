/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank/openings.js — the sizes of the manholes, nozzles and couplings in the shell of a tank (tank-open.js, gen-tank-open.js), and how far each has to stand from seams, bottom and other openings. No DOM, no language. Millimeters.
 *
 * API 650, 13th edition, March 2020, read in the document itself: tables 5.3a (its formula, 5.7.5.6), 5.4a, 5.5a, 5.6a, 5.7a, 5.8a, figures 5.6, 5.7a, 5.7b, 5.8, 5.10. Only the metric tables are here; a tank in inches gets
 * the same sizes, and that is said. Of any other standard nothing was read: every size has to be typed, none is borrowed from this one, and the result reads "not checked".
 *
 *   SIZES { man, noz, cpl }      the sizes the form offers, by kind: manholes in mm, the rest as NPS          OWN      the figures that can be typed, by kind          bigger(kind, size) → is it over NPS 2
 *   sizeOf(o, { code, t, CA, H, G, Fy, out }) → the sizes of one opening in a shell plate t thick: o as tank-open.js keeps it; H: depth of the liquid, mm; Fy: of the cover and flanges, MPa; both null when not known
 *     { od, tn (neck), bore (its inside), hole (in the shell), pad { d, t, bore } | null, proj (outside of the shell to the face of the flange), flange { od, t, bore, bc, n, hole, raise } | null, cover { t } | null, bolt | null,
 *       weld { neck, pad, back }, low (least height of its center, null: not known), lacks [key: what has to be typed], thin [{ k, v, least }] (typed, and less than the standard asks), need { pad }, by { key: 'typed' } }
 *   gapsFor({ code, method, t, W, padded }) → { v, h, low, open } least distance from the toe of its weld to an upright seam, a level seam, the weld at the bottom, and the weld of another opening; null: not asked, or not read
 */
import { realPlate } from '../gen-kit.js';

export const SIZES = Object.freeze({ man: ['500', '600', '750', '900'], noz: ['1-1/2', '2', '3', '4', '6', '8', '10', '12', '14', '16', '18', '20', '22', '24'], cpl: ['3/4', '1', '1-1/2', '2', '3'] });
export const OWN = Object.freeze({ man: ['od', 'tn', 'pd', 'pt', 'fd', 'ft', 'bc', 'n', 'hole', 'ct', 'w'], noz: ['od', 'tn', 'pd', 'pt', 'fd', 'ft', 'bc', 'n', 'hole', 'w'], cpl: ['od', 'tn', 'pd', 'pt', 'w'] });
const SMALL = new Set(['3/4', '1', '1-1/2', '2']);
export const bigger = (kind, size) => kind === 'man' || !SMALL.has(size);

/** NPS: outside, wall, hole in the pad (small ones: in the shell), pad across, shell to flange face, least height of the center (shells to 12.5 mm). */
const PIPE = { 24: [609.6, 12.7, 613, 1255, 300, 734], 22: [558.8, 12.7, 562, 1155, 275, 684], 20: [508, 12.7, 511, 1055, 275, 634], 18: [457.2, 12.7, 460, 950, 250, 581], 16: [406.4, 12.7, 410, 850, 250, 531], 14: [355.6, 12.7, 359, 750, 250, 481], 12: [323.8, 12.7, 327, 685, 225, 449], 10: [273, 12.7, 276, 585, 225, 399], 8: [219.1, 12.7, 222, 485, 200, 349],
  6: [168.3, 10.97, 171, 400, 200, 306], 4: [114.3, 8.56, 117, 305, 175, 259], 3: [88.9, 7.62, 92, 265, 175, 239], 2: [60.3, 5.54, 63, 0, 150, 175], '1-1/2': [48.3, 5.08, 51, 0, 150, 150] };
/** Couplings: outside, hole in the pad or the shell, pad, least height; and the outside of the pipe that goes in, which leaves the wall. */
const COUPLING = { 3: [108, 111.1, 285, 245, 88.9], 2: [76.2, 79.4, 0, 175, 60.3], '1-1/2': [63.5, 66.7, 0, 150, 48.3], 1: [44.5, 47.6, 0, 150, 33.4], '3/4': [35, 38.1, 0, 150, 26.7] };
/** Flanges, NPS: thick, outside, bolt circle, bolts, their holes, bore over the outside of the pipe. */
const FLANGE = { 24: [48, 815, 750, 20, 33, 4.8], 22: [46, 750, 692, 20, 33, 4.8], 20: [43, 700, 635, 20, 30, 4.8], 18: [40, 635, 577, 16, 30, 4.8], 16: [36, 595, 540, 16, 27, 4.8], 14: [35, 535, 476, 12, 27, 4.8], 12: [32, 485, 432, 12, 25, 3.2], 10: [30, 405, 362, 12, 25, 3.2], 8: [28, 345, 298, 8, 23, 3.2], 6: [25, 280, 241, 8, 23, 2.4], 4: [24, 230, 190, 8, 19, 1.6], 3: [24, 190, 152, 4, 19, 1.6], 2: [20, 150, 121, 4, 19, 1.6], '1-1/2': [17, 125, 98, 4, 16, 1.6] };
/** Manholes: the pipe size whose pad they take, bolt circle, cover across, bolts, least height of the center. */
const MANHOLE = { 500: [20, 667, 730, 28, 750], 600: [24, 768, 832, 28, 750], 750: [30, 921, 984, 42, 900], 900: [36, 1073, 1137, 42, 1050] }, WIDE = { 30: [762, 765, 1545], 36: [914.4, 918, 1850] };
/** The neck of a manhole by the shell: [shell to, wall for 500, 600, 750, 900]. */
const NECK = [[5, 5, 5, 5, 5], [6, 6, 6, 6, 6], [8, 6, 6, 8, 8], [19, 6, 6, 8, 10], [21, 8, 6, 8, 10], [22, 10, 8, 8, 10], [27, 11, 11, 11, 11], [28, 13, 13, 13, 13], [30, 14, 14, 14, 14], [32, 16, 14, 14, 14], [33, 16, 16, 16, 16], [35, 17, 16, 16, 16], [36, 17, 17, 17, 17], [38, 20, 20, 20, 20], [41, 21, 21, 21, 21], [45, 22, 22, 22, 22]];
/** Fillet A by the shell: over NPS 2, and to NPS 2. */
const FILLET_A = [[11, 6, 6], [14, 6, 8], [20, 8, 8], [24, 10, 8], [28, 11, 8], [33, 13, 8], [40, 14, 8], [45, 16, 8]];
const row = (rows, t) => rows.find((r) => t <= r[0] + 0.05) || null;   // a thickness between two rows takes the thicker one (5.7.1.4)
const up = (v, k) => Math.ceil(v / k - 1e-9) * k;
export const MAN_BOLT = 19.05, MAN_HOLE = 23, GASKET = 3, TELLTALE = 6;

/** The cover of a manhole by the depth of liquid (5.7.5.6): { cover, flange }, both with the corrosion allowance. */
export function coverOf(Db, { H, G, Fy, CA = 0 }) {
  if (![H, G, Fy].every((v) => v > 0)) return null; const tc = Math.max(8, Db * Math.sqrt(0.3 * 0.00981 * (H / 1000) * Math.max(1, G) / (0.5 * Math.min(205, Fy))) + CA); return { cover: tc, flange: Math.max(6, tc - 3) };
}

export function sizeOf(o, { code, t, CA = 0, H = null, G = null, Fy = null, out = null }) {
  const api = code === 'api650-13', own = o.own || {}, by = {}, lacks = [], thin = [], man = o.kind === 'man', cpl = o.kind === 'cpl', big = bigger(o.kind, o.size), M = api && man ? MANHOLE[o.size] : null, P = !api ? null : man ? (WIDE[M[0]] ? [WIDE[M[0]][0], 0, WIDE[M[0]][1], WIDE[M[0]][2], 0, 0] : PIPE[M[0]]) : cpl ? null : PIPE[o.size], C = api && cpl ? COUPLING[o.size] : null, F = api && o.kind === 'noz' ? FLANGE[o.size] : null;
  /** What was typed; else what the table gives; else it is asked for. least: typed under the table is told. */
  const take = (k, said, least = false) => { const v = own[k]; if (v !== undefined && v !== null) { by[k] = 'typed'; if (least && said !== null && said !== undefined && v < said - 0.05) thin.push({ k, v, least: said }); return v; } if (said === null || said === undefined) { lacks.push(k); return null; } return said; };
  const wall = !api ? null : man ? ((r) => (r ? realPlate(r[1 + SIZES.man.indexOf(o.size)] + CA) : null))(row(NECK, t)) : cpl ? Math.round((C[0] - C[4]) / 2 * 100) / 100 : P[1];
  const od = take('od', api ? (cpl ? C[0] : P[0]) : null), tn = take('tn', wall, true), A = ((r) => (api && r ? r[big ? 1 : 2] : null))(row(FILLET_A, t)), neck = take('w', A, true), padded = o.pad !== 'no' && (big || own.pd !== undefined), need = { pad: api && big };
  const pad = padded ? { d: take('pd', api ? (cpl ? C[2] : P[3]) || null : null, true), t: take('pt', api ? t : null, true), bore: od === null ? null : by.od || !api ? od + 3 : cpl ? C[1] : P[2] } : null;
  const hole = od === null ? null : pad ? up(od + 13, 1) : by.od || !api ? od + 3 : cpl ? C[1] : P[2];
  let flange = null, cover = null; if (!cpl) {
    const c = M ? coverOf(M[1], { H, G, Fy, CA }) : null, ct = man ? take('ct', c && realPlate(c.cover), true) : null, ft = take('ft', man ? c && realPlate(c.flange) : F?.[0], true), fd = take('fd', man ? M?.[2] : F?.[1]), bc = take('bc', man ? M?.[1] : F?.[2]), n = take('n', man ? M?.[3] : F?.[3], true), bolt = take('hole', man ? (api ? MAN_HOLE : null) : F?.[4]);
    if (man && c) for (const [k, v, least] of [['ct', ct, c.cover], ['ft', ft, c.flange]]) { const i = thin.findIndex((q) => q.k === k); if (i >= 0) thin.splice(i, 1); if (v < least - 0.05) thin.push({ k, v, least }); }   // against the figure itself, not against the plate one can buy
    flange = { od: fd, t: ft, bore: od === null ? null : od + (F && !by.od ? F[5] : man ? 2 : 3), bc, n, hole: bolt, back: man || tn === null ? 0 : tn }; if (man) cover = { t: ct, bolt: bolt === null ? null : bolt >= 23 ? MAN_BOLT : Math.max(12, bolt - 3) };
  }
  const pt = pad?.t ?? 0, base = cpl ? 40 : man ? (flange.t === null ? null : up(pt + 125 + flange.t, 5)) : P?.[4] ?? null; let proj = out;
  if (proj === null) { if (base === null) { if (!man) lacks.push('proj'); } else proj = base; } else if (api && base !== null && !cpl && proj < base - 0.05) thin.push({ k: 'proj', v: proj, least: man ? pt + 125 + (flange.t ?? 0) : base });
  if (man && thin.at(-1)?.k === 'proj' && proj >= thin.at(-1).least - 0.05) thin.pop();
  const B = pad && pad.t !== null ? Math.min(40, Math.round(Math.min(t, pad.t) * 10) / 10) : 0;
  return { od, tn, bore: od === null || tn === null ? null : od - 2 * tn, hole, pad, proj, flange, cover, weld: { neck, pad: B, back: tn === null ? null : man ? 6 : Math.ceil(1.4 * tn - 1e-9) }, low: !api ? null : man ? M[4] : cpl ? C[3] : P[5], lacks: [...new Set(lacks)], thin, need, by };
}

export function gapsFor({ code, method, t, W, padded }) {
  if (code !== 'api650-13') return { v: null, h: null, low: null, open: null, ref: '' }; if (method === 'shop') return { v: null, h: null, low: null, open: 2.5 * t, ref: 'J.3.6' };
  if (t <= 13 + 0.05) return { v: 150, h: 75, low: 75, open: 75, ref: '5.7.3.2, 5.7.3.3' }; const far = Math.max(8 * W, 250); return { v: far, h: far, low: padded ? far : 75, open: Math.max(8 * W, 150), ref: '5.7.3.1, 5.7.3.3' };
}
/** Two pads nearer than this to each other are one pad for both (5.7.2.9), which is not made here. */
export const padsApart = (W) => Math.max(8 * W, 150);
