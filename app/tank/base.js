/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank/base.js — the bottom, its annular plates and the top angle or ring of a tank: least thickness with the corrosion allowance added, least width, least size, and what a typed one lacks. No DOM.
 *
 *   A piece: { id, asked, steps, least, need (mm, with the allowance), CA, ref, typed, status 'enough' | 'short' | 'over' | 'empty' | 'unsaid' | 'none', short, plate, rows: [{ id, need, has, ok, ref }], notes }
 *   ringOf: id 'ring', or 'zone' when a bottom without laps takes the place of the annular plates (3.5.5); `must`: there has to be one and none was given; `open`: a width could not be compared
 *   For the 13th edition of API 650 the annular plates are in ring13.js.
 *   bottomOf(v, S, D) · ringOf(v, S, D) · topOf(v, S, D)       S: shellOf's answer
 */
import { IN, REF, isApi, LEAST_BOTTOM, LAP_MOST, APP_A, RING_T, RING_W, RING_FREE, TOP_ANGLE, OPEN_ANGLE, CURB } from './values.js';
import { stressStep, ringWidthStep } from './formulas.js';
import { EPS, nextPlate, newer } from './shell.js';
import { three } from './welds.js';
import { ringNow } from './ring13.js';

export const of = (pair, sys) => (sys === 'us' ? pair[1] * IN : pair[0]), least2 = (pair) => Math.min(pair[0], pair[1] * IN);
/** Thickness of a bottom or annular plate: least + allowance. */
export function thick(v, t, least, CA) {
  const need = least + CA, plate = nextPlate(v.stock.ts, (x) => x + EPS >= need), short = t === null ? 0 : Math.max(0, need - t);
  return { least, CA, need, typed: t, plate, noPlate: plate === null ? 'list' : null, status: t === null ? 'empty' : short > EPS ? 'short' : 'enough', short: short > EPS ? short : 0 };
}
/** Appendix A counts the plates under the shell with those it limits (A.1.1). */
export const under = (v, t, notes) => { if (v.method === 'basic') return; const most = v.units === 'us' ? APP_A.tmax[v.code].us * IN : Math.max(APP_A.tmax[v.code].si, APP_A.tmax[v.code].us * IN); if (t !== null && t > most + EPS) notes.push(newer(v) && v.method === 'shop' ? { code: 'shop-thick', vars: { t: most }, ref: REF[v.code].shopThick } : { code: 'appA-base', vars: { t: most }, ref: REF[v.code].appAt, hard: true }); };
/** The allowance of the bottom is asked apart; the shell's is taken, and said, when it is empty. Not in a tank to Annex J: there an allowance without a place is for the shell alone (J.3.7.1, the same in both editions). */
export const allowance = (v, own, notes) => { if (own !== null) return own; if (v.method === 'shop') { if (v.liquid.ca > 0) notes.push({ code: 'ca-shop', vars: { t: v.liquid.ca }, ref: REF[v.code].shopCA }); return 0; } if (v.liquid.ca > 0) notes.push({ code: 'ca-shell', vars: { t: v.liquid.ca }, ref: REF[v.code].corrosion }); return v.liquid.ca; };

/** What goes out past the toe of the outside weld: known when that weld and the edge are. */
export const LAPS = ['lap', 'edge'];   // lapped, or only its edge on the annular plates
export function beyond(v, S, D, edge, need, ref) {
  const c = S.courses[0], t1 = c.typed ?? c.plate; if (newer(v) && v.method !== 'shop') { const w = of(RING_W[v.code].outside, v.units), out = edge === null || t1 === null ? null : edge - D / 2 - t1 / 2; return { id: 'face', need: w, has: out, ok: out === null ? null : out + 0.05 >= w, ref: REF[v.code].beyond }; }   // 5.4.2: from the face of the shell, not from its weld
  const has = v.foot && v.foot.out !== null && edge !== null && t1 !== null ? edge - D / 2 - t1 / 2 - v.foot.out : null;
  return { id: 'beyond', need, has, ok: has === null ? null : has + 0.05 >= need, ref };
}

export function bottomOf(v, S, D) {
  const api = isApi(v.code), ref = REF[v.code], notes = [], CA = allowance(v, v.bottom.ca, notes), least = of(LEAST_BOTTOM[v.code], v.units), t = v.bottom.t, laps = LAPS.includes(v.bottom.kind);
  const P = { id: 'bottom', asked: true, steps: [], ref: v.method === 'shop' ? ref.shopBottom : ref.bottom, refCA: api ? ref.bottom : ref.corrosionBottom, rows: [], notes, ...thick(v, t, least, CA) };
  if (newer(v) ? !v.ring : !v.foot || !v.ring) P.rows.push(beyond(v, S, D, v.bottom.out, v.units === 'us' ? IN : 25, (v.method === 'shop' && ref.shopBeyond) || ref.beyond));   // annular plates go out under the shell, not the bottom
  if (!v.ring) under(v, t ?? P.plate, notes);
  if (v.method === 'shop' && laps) notes.push({ code: 'shop-lap', vars: {}, ref: ref.shopLap, hard: true });
  if (newer(v) && v.bottom.kind === 'lap') notes.push({ code: 'lap-three', vars: { d: three(v).mm }, ref: ref.three }, { code: 'lap-ends', vars: {}, ref: ref.lapEnds });
  if (!api && laps && (t ?? P.plate ?? 0) > LAP_MOST[1] * IN + EPS) notes.push({ code: v.bottom.kind === 'edge' ? 'lap-most-ring' : 'lap-most', vars: { t: of(LAP_MOST, v.units) }, ref: ref.lap, hard: true });
  return P;
}

export function ringOf(v, S, D) {
  if (newer(v)) return ringNow(v, S, D);
  const api = isApi(v.code), sys = v.units, ref = REF[v.code], notes = [], c = S.courses[0], R = v.ring, W = RING_W[v.code], t1 = c.typed ?? c.plate, i = sys === 'us' ? 1 : 0;
  const P = { id: 'ring', asked: !!R, steps: [], rows: [], notes, status: 'none', need: null, typed: R?.t ?? null, plate: null, ref: api ? ref.ringT : ref.bottom, refCA: api ? ref.ringT : ref.corrosionBottom };
  let stress = null, whole = false; if (api && t1 !== null && c.need !== null) { stress = stressStep('st', { sys, D, H: c.H, G: 1, t: t1, ref: ref.ringT }); P.steps.push(stress); }
  if (api && !R && v.method === 'basic') {   // must there be one? (3.5.1; with the one stress of Appendix A no steel of groups IV to VI is used as such)
    if (c.high === null) notes.push({ code: 'ring-group', vars: {}, ref: ref.ringNeed });
    else if (c.high) {
      const d = t1 === null ? null : stressStep('sd', { sys, D, H: c.H, G: S.G, t: t1, CA: c.CA, ref: ref.ringNeed }), low = d && stress ? [d, stress].filter((s, k) => s.res[1] <= RING_FREE[v.code][sys][k]).length : 0; if (d) P.steps.push(d);   // one of the two is enough: the clause says "or"
      if (low) notes.push({ code: low === 2 ? 'ring-free' : 'ring-free-one', vars: { mat: c.mat }, ref: ref.ringNeed });
      else if (v.bottom.kind === 'butt' || v.bottom.kind === 'disc') { whole = true; P.id = 'zone'; P.typed = v.bottom.t; notes.push({ code: 'ring-whole', vars: { mat: c.mat }, ref: ref.ringWhole }); }
      else { notes.push({ code: 'ring-must', vars: { mat: c.mat }, ref: ref.ringNeed, hard: true }); P.must = true; }
    }
  }
  if (!R && !P.must && !whole) { if (!c.high) P.steps = []; return P; }
  const CA = allowance(v, R?.ca ?? v.bottom.ca, notes); P.CA = CA; let least = null;
  if (!api) least = of(LEAST_BOTTOM[v.code], sys);
  else if (stress) { const T = RING_T[v.code][sys], tn = sys === 'us' ? t1 / IN : t1, row = T.rows.find((r) => tn <= r[0] + (sys === 'us' ? 2e-4 : EPS)), col = T.cols.findIndex((x) => stress.res[1] <= x + 1e-6); if (row && col >= 0) least = row[1 + col] * (sys === 'us' ? IN : 1); }
  if (least === null) { P.status = 'unsaid'; notes.push({ code: stress ? 'ring-table' : 'ring-first', vars: {}, ref: ref.ringT }); }
  else Object.assign(P, thick(v, P.typed, least, CA));
  under(v, P.typed ?? P.plate, notes);
  // widths: inside to the lapped joint of the bottom, or to its own edge; outside the shell
  const tb = P.typed ?? P.plate, by = api && tb ? ringWidthStep({ sys, tb, H: S.level.H0, G: v.liquid.G, k: W.k[sys], ref: ref.ringWide }) : null; if (by) P.steps.push(by);
  // a lapped bottom lies on the annular plates and ends nearer the shell than they do: without the radius of its edge the inner edge of the plates can only show that they are too narrow, never that they are wide enough
  const row = (id, need, has, r) => ({ id, need, has, ok: has === null ? null : has + 0.05 >= need, ref: r }), off = (r) => (r === null || t1 === null ? null : D / 2 - t1 / 2 - r), B = v.bottom, need = Math.max(of(W.inside, sys), by?.mm || 0);
  if (whole) P.rows.push(row('zone', need, null, ref.ringWhole));
  else {
    let has = R && B.kind ? off(LAPS.includes(B.kind) ? B.out : R.in) : null; const most = R ? off(R.in) : null;
    if (R && LAPS.includes(B.kind) && B.out !== null && R.in !== null && B.out <= R.in) notes.push({ code: 'ring-gap', vars: {}, ref: ref.ringWide, hard: true });
    if (has === null && most !== null && most + 0.05 < need) has = most;
    if (R && has === null && B.kind !== 'butt' && B.kind !== 'disc') notes.push({ code: 'ring-edge', vars: {}, ref: ref.ringWide });
    P.rows.push(row('inside', need, has, ref.ringWide));
  }
  const edge = whole ? B.out : R?.out ?? null; P.rows.push(api ? row('outside', of(W.outside, sys), edge === null || t1 === null ? null : edge - (D / 2 + t1 / 2), ref.ringWide) : beyond(v, S, D, edge, of(W.outside, sys), ref.beyond));
  P.whole = whole; P.open = P.rows.some((r) => r.has === null && (r.id === 'inside' || r.id === 'outside'));
  return P;
}

export function topOf(v, S, D) {
  const api = isApi(v.code), sys = v.units, i = sys === 'us' ? 1 : 0, ref = REF[v.code], T = v.top, notes = [], P = { id: 'top', asked: !!T, kind: v.roof, steps: [], rows: [], notes, status: 'unsaid', angle: null, typed: T, ref: null };
  const d = D / (sys === 'us' ? 304.8 : 1000), want = (leg, t, r) => { P.angle = { leg: of(leg, sys), t: of(t, sys) }; P.ref = r; if (!T) { P.status = 'empty'; return; } const a = Math.min(T.a, T.b), s1 = least2(leg) - a, s2 = least2(t) - T.t; P.short = Math.max(0, s1, s2); P.shortLeg = Math.max(0, s1); P.shortT = Math.max(0, s2); P.status = P.short > EPS ? 'short' : 'enough'; };
  if (v.roof === null) { notes.push({ code: 'roof-ask', vars: {}, ref: null }); return P; }
  if (v.roof === 'open') {
    if (!T) notes.push({ code: 'open-none', vars: {}, ref: api ? ref.openTop : ref.topAngle, hard: true });
    if (api) { want(OPEN_ANGLE[v.code][0], OPEN_ANGLE[v.code][1], ref.openAngle); const t1 = S.courses.at(-1), t = t1.typed ?? t1.plate, C = t === null ? null : t <= 3 / 16 * IN + 0.3 ? CURB[v.code].thin : CURB[v.code].thick; if (C) notes.push({ code: 'curb', vars: { far: of(CURB[v.code].far, sys), leg: of(C[0], sys), t: of(C[1], sys) }, ref: ref.curb }); }
    notes.push({ code: 'open-wind', vars: {}, ref: api ? ref.openWind : ref.topAngle }); if (P.status === 'enough') P.status = 'wind';
    if (!api && v.water === 'drinking') notes.push({ code: 'roof-must', vars: {}, ref: ref.roof, hard: true });
    return P;
  }
  if (!api) { notes.push({ code: 'top-none', vars: {}, ref: null }); return P; }
  if (v.roof === 'self') { notes.push({ code: 'top-self', vars: {}, ref: ref.angle }); return P; }
  if (v.method === 'shop') { notes.push({ code: 'shop-roof', vars: {}, ref: ref.shopRoof, ...(newer(v) ? {} : { hard: true }) }); return P; }
  const r = TOP_ANGLE[v.code].find((x) => d <= x[i] + 1e-6); want(r[2], r[3], ref.angle); return P;
}
