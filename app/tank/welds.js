/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank/welds.js — the welds and laps of a tank's bottom by the standard: the fillets between shell and bottom, the least fillet of any joint, the least lap, and how far apart the places where three plates meet
 * have to be. API 650, 13th ed. 5.1.3.3, 5.1.3.5, 5.1.5.4 to 5.1.5.7, 10th ed. 3.1.3.3, 3.1.3.5, 3.1.5.4 to 3.1.5.7; AWWA D100-21 8.6, 8.7, 8.13, 8.14. Strength of the welds is not in it. No DOM.
 *
 *   footOf(v, S, bottom, ring) → { id: 'foot', need (mm, each side), size (the next one that is welded: whole mm, or sixteenths), most, ref, typed { in, out }, status 'enough' | 'short' | 'over' | 'empty' | 'unsaid' | 'groove', notes }
 *       groove: { leg, depth }, 13th ed.: the plates are so thick that fillets alone may not be used; each side a groove and a fillet, which this program does not make: status 'groove'
 *   leastFillet(v, t) → { mm, size, pair, ref }     t: the thinner plate          filletFits(v, t, size) → is it enough
 *   leastLap(v, t) → { mm, ref }                    three(v) → { mm, ref }
 */
import { IN, REF, isApi, FOOT, FILLET, LAP, THREE } from './values.js';
import { EPS } from './shell.js';

const of = (pair, sys) => (sys === 'us' ? pair[1] * IN : pair[0]), low = (pair) => Math.min(pair[0], pair[1] * IN), high = (pair) => Math.max(pair[0], pair[1] * IN);
/** A fillet as it is ordered: whole millimeters, or sixteenths of an inch. */
const step = (mm, sys) => { const s = sys === 'us' ? IN / 16 : 1; return Math.round(Math.ceil((mm - EPS) / s) * s * 1e4) / 1e4; };

export function footOf(v, S, bottom, ring) {
  const api = isApi(v.code), ref = REF[v.code], sys = v.units, F = FOOT[v.code], c = S.courses[0], t1 = c.typed ?? c.plate, under = v.ring ? ring : bottom, tb = under.typed ?? under.plate, notes = [];
  const P = { id: 'foot', asked: true, steps: [], rows: [], notes, ref: ref.foot, typed: { ...v.foot }, need: null, size: null, most: high(F.most), status: 'unsaid' };
  if (t1 === null || tb === null) return P;
  const thin = Math.min(t1, tb), thick = api && tb > high(F.most) + EPS;   // API's table is for bottoms and annular plates to 12.5 mm
  if (thick) { if (!v.ring) { notes.push({ code: 'foot-thick', vars: { t: high(F.most) }, ref: ref.foot }); return P; } P.ref = ref.footRing; P.most = F.split ? of(F.most, sys) : null; P.need = thin; P.least = thin;
    if (F.split && thin > P.most + EPS) { const leg = tb <= high(F.split.even) + EPS ? Math.min(P.most, step(thin / 2, sys)) : P.most; P.groove = { leg, depth: thin - leg }; P.size = leg; P.status = 'groove'; } }
  else {
    const row = F.rows.find((r) => (r[2] ? t1 <= Math.max(r[0], r[1] * IN) + EPS : t1 < Math.min(r[0], r[1] * IN) - EPS)); if (!row) { notes.push({ code: 'foot-table', vars: {}, ref: ref.foot }); return P; }
    P.need = Math.min(P.most, Math.max(thin, of(row[3], sys))); P.least = Math.min(P.most, Math.max(thin, low(row[3])));   // 5 mm and 3/16 in. are one size of the table
  }
  if (!P.groove) P.size = step(P.need, sys); if (P.most !== null && P.size > P.most + EPS) P.size = Math.round(P.need * 1e4) / 1e4;
  const w = [v.foot.in, v.foot.out]; if (!P.groove) P.status = w.includes(null) ? 'empty' : w.some((x) => x + EPS < P.least) ? 'short' : P.most !== null && w.some((x) => x > P.most + 0.05) ? 'over' : 'enough';
  if (c.high) notes.push({ code: 'foot-passes', vars: {}, ref: ref.passes });
  else if (F.split && Math.max(P.size, w[0] ?? 0, w[1] ?? 0) > of([6, 1 / 4], sys) + EPS) notes.push({ code: 'foot-passes-big', vars: {}, ref: ref.passesBig });
  return P;
}
export function leastFillet(v, t) {
  const sys = v.units, full = t <= high(FILLET) + EPS, mm = full ? t : Math.max(t / 3, of(FILLET, sys)); return { mm, least: full ? t : Math.max(t / 3, low(FILLET)), size: full ? Math.round(t * 1e4) / 1e4 : step(mm, sys), ref: REF[v.code].fillet };
}
export const filletFits = (v, t, size) => size + EPS >= leastFillet(v, t).least;
export const leastLap = (v, t) => ({ mm: Math.min(LAP.times * t, of(LAP.most, v.units)), ref: REF[v.code].lapped });
export const three = (v) => ({ mm: of(THREE[v.code], v.units), ref: REF[v.code].three });
