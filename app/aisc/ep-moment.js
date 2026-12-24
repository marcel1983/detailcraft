/* SPDX-License-Identifier: Apache-2.0 */
/**
 * aisc/ep-moment.js — the numbers of bolted end plates that carry a moment and are not prequalified: AISC Design Guide 39 (2023), which replaced Design Guides 4 and 16.
 * No DOM, nothing of the model. N, mm, MPa.
 *
 *   A kind is told by its rows of two bolts at the flange that is pulled: out (over the flange), in (under it), stiff (a plate stiffener over the flange).
 *   kindOf({ out, in, stiff }) → 'f1' 'f2' 'f3' (flush, Tables 5-2, 5-3, 5-6) · 'e11' 'e12' 'e13' (extended, 5-10, 5-12, 5-13) · 'e11s' 'e13s' 'e22s' (stiffened, 5-11, 5-14, 5-16) or null
 *   plateYp(kind, { bp, g, pfi, pfo, pb, de, h }) → Yp      h: each row to the middle of the pushed flange, the outermost first
 *   columnYc({ bcf, g, out, h, c, pb, stiff, pso, psi, top }) → Yc      Appendix A. c: between the two rows beside the beam's flange (extended); stiff: the column has stiffeners there;
 *                                 pso, psi: from the rows beside a stiffener to its faces; top: from the first row to the column's end on that side, when it is near
 *   teeOf(kind, i, …) → { w, b, most } | null (the middle one of three inner rows: it does not pry)
 *   pryRow({ w, b, most, t, fy, d, fnt, dh, Tb }) → { Pq, Q, a, wn, F, over }      Eqs. 3-23 to 3-27. over: F'/(w't) over Fy/√3: from 1 on the plate gives in shear at the bolt
 *   snug(group, d) → the part of Table J3.1 a snug-tight bolt may count (Table 3-3), 0 when it has to be pretensioned
 *   RANGES.flush, .extended      the sizes that were tested, mm (Tables 5-1, 5-9), used with 10 % to each side
 */
import { IN } from './strength.js';

const KINDS = { '0,1': 'f1', '0,2': 'f2', '0,3': 'f3', '1,1': 'e11', '1,2': 'e12', '1,3': 'e13' }, STIFF = { '1,1': 'e11s', '1,3': 'e13s', '2,2': 'e22s' };
export const kindOf = ({ out, in: inn, stiff }) => (stiff && STIFF[out + ',' + inn]) || KINDS[out + ',' + inn] || null;
export const FLUSH = (kind) => kind[0] === 'f';
/** γr of Eq. 5-1: a flush plate reaches its hinge before the frame does. */
export const gammaR = (kind) => (FLUSH(kind) ? 0.8 : 1);

export function plateYp(kind, { bp, g, pfi, pfo = 0, pb = 0, de = 0, h }) {
  const s = Math.sqrt(bp * g) / 2, i = Math.min(pfi, s), o = Math.min(pfo, s), [h1, h2, h3, h4] = h, B = bp / 2, G = 2 / g;
  switch (kind) {
    case 'f1': return B * h1 * (1 / i + 1 / s) + G * h1 * (i + s);
    case 'f2': return B * (h1 / i + h2 / s) + G * (h1 * (i + 0.75 * pb) + h2 * (s + pb / 4)) + g / 2;
    case 'f3': return B * (h1 / i + h3 / s) + G * (h1 * (i + 1.5 * pb) + h3 * (s + pb / 2)) + g / 2;
    case 'e11': return B * (h1 / pfo + h2 * (1 / i + 1 / s) - 0.5) + G * h2 * (s + i);
    case 'e11s': return de <= s ? B * (h1 * (1 / o + 1 / (2 * de)) + h2 * (1 / i + 1 / s)) + G * (h1 * (o + de) + h2 * (i + s)) : B * (h1 * (1 / o + 1 / s) + h2 * (1 / i + 1 / s)) + G * (h1 * (o + s) + h2 * (i + s));   // de > s: 358-22, Table 6.3
    case 'e12': return B * (h1 / pfo + h2 / i + h3 / s - 0.5) + G * (h2 * (i + 0.75 * pb) + h3 * (s + pb / 4)) + g / 2;
    case 'e13': return B * (h1 / pfo + h2 / i + h4 / s - 0.5) + G * (h2 * (i + 1.5 * pb) + h4 * (s + pb / 2)) + g / 2;
    case 'e13s': return de <= s ? B * (h1 * (1 / o + 1 / (2 * de)) + h2 / i + h4 / s) + G * (h1 * (o + de) + h2 * (i + 1.5 * pb) + h4 * (pb / 2 + s)) + g / 2 : NaN;
    case 'e22s': return de <= s ? B * (h1 / (2 * de) + h2 / o + h3 / i + h4 / s) + G * (h1 * (de + 0.75 * pb) + h2 * (o + pb / 4) + h3 * (i + 0.75 * pb) + h4 * (s + pb / 4)) + g
      : B * (h1 / s + h2 / o + h3 / i + h4 / s) + G * (h1 * (s + pb / 4) + h2 * (o + 0.75 * pb) + h3 * (i + pb / 4) + h4 * (s + 0.75 * pb)) + g;   // 358-22, Table 6.4
    default: return NaN;
  }
}

/** Appendix A. Rows 1, 2, 3 and 4 are Tables A-1, A-2, A-4 and A-5. Near the column's end the lesser of the end's pattern and the inner one counts. */
export function columnYc({ bcf, g, out, h, c = 0, pb = 0, stiff = false, pso = 0, psi = 0, top = Infinity }) {
  const s = Math.sqrt(bcf * g) / 2, B = bcf / 2, G = 2 / g, n = h.length, [h1, h2, h3, h4] = h, hn = h[n - 1], o = Math.min(pso, s), i = Math.min(psi, s), k = out ? c : pb, near = top < s, all = [];
  // the rows' own run between the outermost and the innermost one
  const run = n === 1 ? 0 : n === 2 ? k : n === 3 ? pb + k : 2 * pb + k;
  if (!stiff) {
    if (n === 1) { all.push(B * h1 * 2 / s + 4 * h1 * s / g); if (near) all.push(B * (h1 / s - 0.5) + G * h1 * (s + top) + g / 4); }
    else {
      all.push(B * (h1 + hn) / s + (n === 4 ? G * (h1 * (pb + c / 2 + s) + h2 * (pb / 2 + c / 4) + h3 * (pb / 2 + c / 2) + h4 * s) : G * (h1 * (s + 0.75 * run) + hn * (s + run / 4))) + g / 2);
      if (near) all.push(B * (hn / s - 0.5) + G * (h1 * (top + 0.75 * run) + hn * (s + run / 4)) + 0.75 * g);
    }
  } else if (!out) {   // the stiffener, or the column's cap, is over the first row
    all.push(n === 1 ? B * h1 * (1 / i + 1 / s) + G * h1 * (i + s) : B * (h1 / i + hn / s) + G * (h1 * (i + 0.75 * run) + hn * (s + run / 4)) + g / 2);
  } else if (n === 2) {
    all.push(B * (h1 * (1 / s + 1 / o) + h2 * (1 / i + 1 / s)) + G * (h1 * (s + o) + h2 * (i + s)));
    if (near) all.push(B * (h1 / o + h2 * (1 / i + 1 / s) - 0.5) + G * (h1 * (top + o) + h2 * (s + i)) + g / 4);
  } else if (out === 1) {   // between the first row and the others
    const in3 = n === 3 ? [0.75 * pb, pb / 4] : [1.5 * pb, pb / 2];
    all.push(B * (h1 * (1 / o + 1 / s) + h2 / i + hn / s) + G * (h1 * (o + s) + h2 * (i + in3[0]) + hn * (s + in3[1])) + g / 2);
    if (near) all.push(B * (h1 / o + h2 / i + hn / s - 0.5) + G * (h1 * (o + top) + h2 * (i + in3[0]) + hn * (s + in3[1])) + 0.75 * g);
  } else if (n === 4) {   // two rows to each side of it
    all.push(B * (h1 / s + h2 / o + h3 / i + h4 / s) + G * (h1 * (0.75 * pb + s) + h2 * (pb / 4 + o) + h3 * (0.75 * pb + i) + h4 * (s + pb / 4)) + g);
    if (near) all.push(B * (h2 / o + h3 / i + h4 / s - 0.5) + G * (h1 * (0.75 * pb + top) + h2 * (pb / 4 + o) + h3 * (0.75 * pb + i) + h4 * (s + pb / 4)) + 1.25 * g);
  }
  return all.length ? Math.min(...all) : NaN;
}

/** The tee a bolt of row i pulls on (5.1.2): square to the flange when it is beside it, else to the web (or the plate's stiffener). most: to the plate's edge. */
export function teeOf(kind, i, { bp, g, pfi, pfo = 0, pb = 0, de = 0, tw }) {
  const out = FLUSH(kind) ? 0 : Number(kind[1]), inn = Number(kind[FLUSH(kind) ? 1 : 2]), s = Math.sqrt(bp * g) / 2, side = (bp - g) / 2, web = (g - tw) / 2;
  if (i === out - 1) return { w: bp / 2, b: pfo, most: out === 1 ? de : Infinity };
  if (i === out) return { w: bp / 2, b: pfi, most: Infinity };
  if (i < out - 1) return { w: Math.min(de, s) + pb / 2, b: web, most: side };
  if (inn === 3 && i === out + 1) return null;
  return { w: s + pb / 2, b: web, most: side };
}
export const holeAdd = (d) => (d >= IN - 0.01 ? IN / 8 : IN / 16);
export function pryRow({ w, b, most, t, fy, d, fnt, dh = 0, Tb = 0 }) {
  const Pt = fnt * Math.PI * d * d / 4, wn = w - Math.max(d + holeAdd(d), dh), a = Math.min((3.62 * (t / d) ** 3 - 0.085) * IN, most);
  if (!(wn > 0) || !(b > 0)) return null;
  const F = (t * t * fy / 4 * (0.85 * w + 0.8 * wn) + Math.PI * d ** 3 * fnt / 32) / b, over = Math.sqrt(3) * F / (wn * t) / fy;
  if (over >= 1) return { Pq: 0, Pt, Q: Infinity, a, wn, F, over };
  const Q = a > 0 ? wn * t * t / (4 * a) * Math.sqrt(fy * fy - 3 * (F / (wn * t)) ** 2) : Infinity;   // a plate so thin against its bolt has no lever left: only the pretension counts
  return { Pq: Math.min(Pt, Math.max(Pt - Q, Tb, 0)), Pt, Q, a, wn, F, over };
}

const SNUG = [[5 / 8, 0.75], [3 / 4, 0.5], [7 / 8, 0.375], [1, 0.25]];   // Table 3-3, A325: a size between two takes the greater one's
export const snug = (group, d) => (group === '120' ? SNUG.find(([n]) => d <= n * IN + 0.1)?.[1] ?? 0 : 0);

const inch = (o) => Object.fromEntries(Object.entries(o).map(([k, l]) => [k, l.map((v) => v * IN)]));
export const RANGES = {
  flush: inch({ pfi: [21 / 16, 9 / 4], pb: [15 / 8, 7 / 2], g: [9 / 4, 9 / 2], d: [16, 24], bp: [5, 14], tf: [3 / 16, 3 / 4] }),
  extended: inch({ pfi: [1, 5 / 2], pfo: [1, 5 / 2], g: [11 / 4, 7], d: [63 / 4, 72], bp: [5, 41 / 4], tf: [3 / 8, 1] }),
};
/** What is outside them, [[key, value, least, most]]. A deeper beam than the tested ones is of less concern (4.1.2) and is not in the list. */
export function outside(kind, q, d) {
  const R = RANGES[FLUSH(kind) ? 'flush' : 'extended'], bad = [];
  for (const [k, [lo, hi]] of Object.entries(R)) {
    const v = q[k]; if (!(v > 0)) continue; const l = (k === 'd' && kind === 'f1' ? 8 * IN : lo) * 0.9, m = (k === 'd' ? Infinity : kind === 'e12' && k.startsWith('pf') ? 5 * IN : hi) * 1.1;
    if (v < l - 0.05 || v > m + 0.05) bad.push([k, v, l, m]);
  }
  return bad;
}
