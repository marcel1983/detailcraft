/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank/roof.js — the figures of a supported cone roof: where its plates lie on the angle at the top of the shell, how they are divided, and what API 650, 13th ed., 5.10 asks of them. No DOM, no language. Millimeters.
 *
 *   planRoof(q) → { why: [code, fills] } what cannot be made, or
 *       { t, tan, sin, cos, top (upper face of the angle), Rb (radius where the underside of the lowest plates touches it), rm (the same at the middle of the plate), S (length along the slope), n, step, lap, cap { r, tip }, ri (where the petals end),
 *         k, sizes [low, high] of the flat pieces, [[long, wide]], cuts [low, high]: how many pieces a petal has, and the pieces of a petal, [[from, to]] along the slope from its edge, z(r) the underside of the low plates at a radius, up: how much higher the next layer lies, L, w: the largest pattern, rise }
 *       q: { D, ts (of the last course), high, legs { a, b, t }, turn 'out' | 'in', weld (of the angle), sheet { l, w, tl, tw }, gap (of butt joints), roof: rec.roof with t given }
 *   roofRows(P, { v, roof, CA }) → [{ id, v, least | most, ok true | false | null (nobody read it), ref }]      v: tank/input.js
 *   thinRoof(v, CA) → the least plate, mm      SLOPE: the most a roof goes in for 1 of rise
 */
import { shellOf } from '../shell.js';
import { leastLap } from './welds.js';

/** 13th ed., read in its own text: slope and plates of a supported cone roof. */
export const SLOPE = Object.freeze({ run: 16, ref: '5.10.4.1' }), THIN = Object.freeze({ mm: 5, inch: 4.7625, ref: '5.10.2.2' });
const TOE = 3, EDGE = 200, STAGGER = 150, MOST_N = 120, MOST_ROWS = 6, STEEPEST = 4 / 3, NARROW = 20;

export const thinRoof = (v, CA) => (v?.code === 'api650-13' ? (v.units === 'us' ? THIN.inch : THIN.mm) + CA : null);

/** The plates of one petal: like all the others, and centered on its own line. */
export const petalPlate = (P, [d0, d1], more = {}) => ({ kind: 'cone', s0: { r: P.rm - d0 * P.cos }, s1: { r: P.rm - d1 * P.cos }, from: -P.step / 2, to: P.step / 2, over: P.lap / 2, k: 0.5, ...more });
export const petalHeight = (P, [d0, d1]) => (d1 - d0) * P.sin;

export function planRoof({ D, ts, high, legs, turn, weld, sheet, gap, roof, fits }) {
  const no = (code, fills = {}) => ({ why: [code, fills] }), t = roof.t, tan = 1 / roof.run, a = Math.atan(tan), sin = Math.sin(a), cos = Math.cos(a), out = turn === 'out', limit = out ? D / 2 + ts / 2 + legs.b : D / 2 - ts / 2;
  if (roof.run < STEEPEST - 1e-9) return no('steep', { a: a * 180 / Math.PI }); const Rb = Math.floor(limit - t - TOE), top = high + weld, over = roof.over, rm = Rb + t / 2 * sin;
  if (Rb < (out ? D / 2 + ts / 2 : limit - legs.b) + 10) return no('leg', { b: legs.b, need: Math.ceil(t + TOE + 11) });   // so much of the plate has to lie on the angle
  const long = Math.max(sheet.l - sheet.tl, sheet.w - sheet.tw), capFor = (n) => 2 * Math.ceil((over + n * (over + NARROW) / (2 * Math.PI)) / 50) * 50;
  const plan = (n) => {
    const cap = roof.cap ?? Math.max(600, capFor(n)), ri = cap / 2 - over; if (ri * 2 * Math.PI / n < over + NARROW - 1e-6 || ri < over) return { why: ['cap', { d: cap, need: capFor(n) }] }; if (Rb < cap / 2 + EDGE) return { why: ['small', { d: cap }] };
    const S = (rm - ri) / cos, P = { run: roof.run, t, tan, sin, cos, top, Rb, rm, S, n, step: 360 / n, lap: over, ri, cap: { d: cap, r: cap / 2, tip: Math.max(5, Math.ceil(t / 2 + 1)) }, up: t / cos, gap };
    // along the slope: one piece, or as few as go in, the joints of one petal 300 mm from those of the next
    let k = 1; while (k <= MOST_ROWS && (k === 1 ? S : S / k + STAGGER) > long + 1e-6) k++; if (k > MOST_ROWS) return { why: ['long', { s: S, l: long }] };
    const cuts = (s) => { const at = [0, ...Array.from({ length: k - 1 }, (_, i) => S * (i + 1) / k + s * STAGGER), S]; return at.slice(1).map((e, i) => [at[i] + (i ? gap / 2 : 0), e - (i < k - 1 ? gap / 2 : 0)]); };
    P.cuts = [cuts(-1), cuts(1)]; P.k = k; const all = k === 1 ? [P.cuts[0][0]] : P.cuts.flat(), V = all.map((q) => shellOf(petalPlate(P, q), petalHeight(P, q), t)), bad = V.find((q) => q.bad); if (bad) return { why: ['shape', { bad: bad.bad }] };
    P.fit = V.every((q) => fits(q, sheet)); P.sizes = P.cuts.map((l, i) => l.map((_, j) => { const q = k === 1 ? V[0] : V[i * k + j]; return [q.L, q.w]; })); P.L = Math.max(...V.map((q) => q.L)); P.w = Math.max(...V.map((q) => q.w)); if (P.w > 5000) P.fit = false; if (!P.fit) return { why: ['stock', { n, l: P.L, w: P.w, sl: sheet.l, sw: sheet.w }] }; return P;
  };
  if (roof.n && (roof.n < 2 || roof.n % 2)) return no('odd', { n: roof.n });
  let P = null; if (roof.n) P = plan(roof.n); else for (let n = 2; n <= MOST_N; n += 2) { P = plan(n); if (!P.why || P.why[0] !== 'stock') break; } if (P.why) return P;
  P.z = (r) => top + (Rb - r) * tan; P.rise = (Rb - P.cap.tip) * tan; return P;
}

/** What the standard asks of the plates; of another standard, or without one, nobody read it. */
export function roofRows(P, { v, roof, CA }) {
  const api = v?.code === 'api650-13', out = [], put = (id, val, o) => out.push({ id, v: val, ...o, ...(v ? {} : { lacks: 'std' }) });
  put('slope', roof.run, api ? { most: SLOPE.run, ok: roof.run <= SLOPE.run + 1e-6, ref: SLOPE.ref } : { ok: null });
  if (!api) put('t', P.t, { ok: null }); else if (CA === null) put('t', P.t, { least: thinRoof(v, 0), ok: P.t + 0.01 >= THIN.inch ? null : false, ref: THIN.ref, lacks: 'ca' }); else put('t', P.t, { least: thinRoof(v, CA), ok: P.t + 0.01 >= THIN.inch + CA, ref: THIN.ref });
  const l = api ? leastLap(v, P.t) : null; put('lap', P.lap, api ? { least: l.mm, ok: P.lap + 0.05 >= l.mm, ref: '5.1.3.5' } : { ok: null }); return out;
}
