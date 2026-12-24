/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — section numbers and symbols */
/**
 * anchor/code.js — what the two editions of ACI 318 chapter 17 say apart, and the sizes of the anchors. No DOM. N, mm, MPa.
 *
 *   EDITIONS                          '19' ACI 318-19, '25' ACI 318-25. Each was read in its own text (the SI figures of both)
 *   cite(ed, section) → eq            'ACI 318 17.6.2.1' or 'ACI 318-25 17.6.2.1' (aisc/strength.js editionOf names the document)
 *   factors(ed, a) → { phi, psi }     a { mode, ductile, post, cat, supN, supV, redundant }: φ, and what 318-25 multiplies the concrete's nominal strength by (ψa)
 *       318-19 Table 17.5.3 · 318-25 Table 21.2.1 and Table 17.5.4.1
 *   mode 'steelN' | 'steelV' | 'breakN' | 'pull' | 'blow' | 'breakV' | 'pry' | 'bar' | 'lug' | 'lugBreak'
 *   threadArea(d) → { A, n | P } | null      Ase,N by the thread: π/4 (d − 0.9743/n)² in inches (UNC), π/4 (d − 0.9382 P)² (ISO coarse)
 *   nutArea(d) → Abrg                 a heavy hex nut or head: across flats 1.5 d + 1/8 in.; the hexagon less the rod
 *   washerArea(d, side, t) → Abrg     a square plate washer on it: no more than its own thickness beyond the nut counts (17.6.2.1.3)
 */
import { IN } from '../aisc/strength.js';

export const EDITIONS = ['19', '25'];
export const cite = (ed, section) => (ed === '25' ? 'ACI 318-25 ' : 'ACI 318 ') + section;

export function factors(ed, { mode, ductile = true, post = false, cat = 1, supN = false, supV = false, redundant = false }) {
  const new25 = ed === '25', k = Math.max(0, Math.min(2, (cat || 1) - 1)), out = (phi, psi = 1) => ({ phi, psi });
  if (mode === 'steelN') return out(ductile ? 0.75 : 0.65);
  if (mode === 'steelV') return out(ductile ? 0.65 : 0.6);
  if (mode === 'bar') return out(new25 ? 0.9 : 0.75);
  if (mode === 'lug') return out(0.65);   // bearing on the lug, 17.11.1.1.4 of both
  if (mode === 'lugBreak') return out(0.65, new25 && !supV ? 0.95 : 1);   // 17.11.1.1.6; by Eq. (17.7.2.1a), which has ψa in 318-25
  if (!new25) {
    if (mode === 'pull') return out(post ? [0.65, 0.55, 0.45][k] : 0.7);
    if (mode === 'pry') return out(0.7);
    if (mode === 'breakV') return out(supV ? 0.75 : 0.7);
    return out(post ? (supN ? [0.75, 0.65, 0.55] : [0.65, 0.55, 0.45])[k] : supN ? 0.75 : 0.7);
  }
  if (mode === 'breakV' || mode === 'pry') return out(0.75, supV ? 1 : 0.95);
  return out(redundant ? 0.75 : 0.65, post ? (supN ? [1, 0.85, 0.75] : [0.85, 0.75, 0.6])[k] : supN ? 1 : 0.95);
}

const UNC = [[0.25, 20], [0.375, 16], [0.5, 13], [0.625, 11], [0.75, 10], [0.875, 9], [1, 8], [1.125, 7], [1.25, 7], [1.375, 6], [1.5, 6], [1.75, 5], [2, 4.5], [2.25, 4.5], [2.5, 4], [2.75, 4], [3, 4], [3.25, 4], [3.5, 4], [3.75, 4], [4, 4]];
const ISO = [[8, 1.25], [10, 1.5], [12, 1.75], [14, 2], [16, 2], [18, 2.5], [20, 2.5], [22, 2.5], [24, 3], [27, 3], [30, 3.5], [33, 3.5], [36, 4], [39, 4], [42, 4.5], [45, 4.5], [48, 5], [52, 5], [56, 5.5], [60, 5.5], [64, 6]];
export function threadArea(d) {
  const u = UNC.find(([s]) => Math.abs(s * IN - d) < 0.11); if (u) return { A: Math.PI / 4 * ((u[0] - 0.9743 / u[1]) * IN) ** 2, n: u[1] };
  const m = ISO.find(([s]) => Math.abs(s - d) < 0.05); return m ? { A: Math.PI / 4 * (m[0] - 0.9382 * m[1]) ** 2, P: m[1] } : null;
}
/** The rods the screen offers and the proposal tries, mm. */
export const ROD_SIZES = [15.9, 19.05, 22.225, 25.4, 28.575, 31.75, 34.925, 38.1, 44.45, 50.8, 57.15, 63.5];
export const ROD_SIZES_M = [16, 20, 24, 30, 36, 42, 48, 56, 64];

const flats = (d) => 1.5 * d + IN / 8;
export const nutHigh = (d) => d;   // a heavy hex nut is about as high as the rod is thick
export const nutArea = (d) => Math.sqrt(3) / 2 * flats(d) ** 2 - Math.PI / 4 * d * d;
export const nutWide = (d) => flats(d);
export function washerArea(d, side, t) { const s = Math.min(side, flats(d) + 2 * t); return Math.max(nutArea(d), s * s - Math.PI / 4 * d * d); }

/** 17.3.1: f'c counts no higher than this. */
export const fcMost = (post) => (post ? 55 : 70);
/** 17.6.1.2, 17.7.1.2: futa counts no higher than 1.9 fya and 860 MPa. */
export const futaOf = (fu, fy) => Math.min(fu, 1.9 * fy, 860);
