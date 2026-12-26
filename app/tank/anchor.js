/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank/anchor.js — the anchor rods of a vertical tank and the chairs that hold its shell to them: the sizes that a person leaves open, and the check of the rod, the top plate, the side plates, the shell over the chair and
 * the welds. No DOM, no language. Millimeters, newtons and MPa inside; the steps are worked out and printed in the unit system of the tank.
 *
 * The method is that of AISI, Steel Plate Engineering Data, Volume 2 (1992), Part VII, equations 7-1 to 7-8, to which API 650, 13th edition, 5.12.7 sends; the pull each anchor takes, what the chair has to hold and the stresses
 * that are allowed are those of API 650, 5.12 and table 5.20. Only that edition is calculated here: with any other standard the same starting sizes are given and `why` says that they were not checked.
 * What is not worked out is said in `open`: the concrete, the embedment, the foundation, the pull of a pressure inside, the plate washer, and how the shell grows.
 *
 *   RODS → [{ d, name, sys, area: root of the thread, mm² }]          rodOf(d) → one of them, or null          GRADES → { [grade]: { fy, fu } } MPa
 *   planChairs(X) → {
 *     n, d, area { root, shank, use }, hole, size { e, a, b, c, f, g, h, j, kt, kf, clip, ws, wt, w, wTop, proj }, free: Set of the sizes that were worked out here,
 *     pulls [{ id 'quake' | 'wind', U, T, P, typed, calc }] (typed: the pull somebody gave takes the place of the one of its own load, never of the other; calc: what the calculation finds for it, or null), lost: the loads that were given and could not be worked out, P, by: the case that sets it, S, Z, Wv, Wh, W,
 *     rows [{ id, v, most | least, ok, kind 'len' | 'stress' | 'force' | 'count' | 'said', ref, own? }], fails: the rows that do not comply, steps [{ id, f, n, v, u, ref }], given: rec.chairs, refs: AREF, why [code], open [id] }
 *     strong: is the yield of the steel of the chairs known (true), known and low ('low') or not (false)      yields: what makes the rod yield, N
 *   X: { sys, code, shop, D (at the middle of the first course), t1, CA, m (what the chair stands on), mCA, Fty (MPa | null), beyond (how far that stands out), fillet (its weld outside), most (the highest a chair can be), U: { quake, wind } (N, null: not known), asked { quake, wind }: was that load given, Fch: yield of the steel of the chairs (MPa | null), C: rec.chairs }
 *   shellStress({ P, e, a, h, t, m, R }) → { Z, S }          topStress({ P, f, c, g, d }) · topNeed({ P, S, f, g, d })          weldLoads({ P, e, a, h }) → { Wv, Wh, W } N/mm
 */
import { IN } from './values.js';
import { rodNut } from '../bolt-size.js';

const r = (clause, page, pdf) => Object.freeze({ clause, page, pdf }), a = (eq, page, pdf) => Object.freeze({ doc: 'aisi', clause: eq, page, pdf });
export const AREF = Object.freeze({
  pull: r('5.12.2', '5-102', 145), count: r('5.12.2', '5-102', 145), apart: r('5.12.3', '5-102', 145), e: r('5.12.4', '5-102', 145), eShop: r('J.3.9.2', 'J-4', 342), rod: r('5.12.5, T:5.20', '5-105, 5-103', 148), least: r('5.12.6', '5-105', 148), method: r('5.12.7', '5-105', 148), shell: r('5.12.10, T:5.20', '5-105, 5-103', 148), chair: r('5.12.13', '5-106', 149), snug: r('5.12.12', '5-106', 149), hooked: r('E.6.2.1.2', 'E-23', 262), grow: r('5.12.11', '5-105', 148), grout: r('E.7.1', 'E-26', 265),
  P: a('P', '49', 55), nut: a('T7-1', '50', 56), top: a('7-1', '49', 55), topNeed: a('7-2', '49', 55), S: a('7-3', '49', 55), Z: a('7-4', '50', 56), high: a('h', '50', 56), side: a('j', '50', 56), over: a('b', '50', 56), W: a('7-5, 7-6, 7-7', '51', 57), w: a('7-8', '51', 57),
});

/** Threads: inch rods with coarse threads, n to the inch, and metric ones, by their pitch. The area at the root: d - 1.3 / n for inch rods, the usual rounding of the sharp thread; d - 1.22687 p for metric ones, the root of ISO threads. */
const root = (d, k) => Math.PI / 4 * (d - k) ** 2, inch = (name, d, n) => Object.freeze({ d: d * IN, name, sys: 'us', n, area: root(d * IN, 1.3 / n * IN) }), metric = (d, p) => Object.freeze({ d, name: 'M' + d, sys: 'si', p, area: root(d, 1.22687 * p) });
export const RODS = Object.freeze([inch('1', 1, 8), inch('1-1/8', 1.125, 7), inch('1-1/4', 1.25, 7), inch('1-3/8', 1.375, 6), inch('1-1/2', 1.5, 6), inch('1-3/4', 1.75, 5), inch('2', 2, 4.5), inch('2-1/4', 2.25, 4.5), inch('2-1/2', 2.5, 4), metric(27, 3), metric(30, 3.5), metric(36, 4), metric(42, 4.5), metric(48, 5), metric(56, 5.5), metric(64, 6)]);
export const rodOf = (d) => RODS.find((q) => Math.abs(q.d - d) < 0.06) || null;
/** Least yield and tensile strength, MPa. */
export const GRADES = Object.freeze({ 'F1554 Gr 36': { fy: 248, fu: 400 }, 'F1554 Gr 55': { fy: 380, fu: 517 }, 'F1554 Gr 105': { fy: 724, fu: 862 }, A36: { fy: 248, fu: 400 } });

const LIMIT = Object.freeze({ fyMost: 380, rod: 0.8, shell: 5 / 6, count: 4, apart: 3000, least: 25, times: 3 });   // API 650, 13th ed.
const PLATE = 25 * 6.894757, WELD = 13.6 * 6.894757, LINE = 9.6 * 6.894757;   // AISI: 25 ksi in the plates, 13.6 ksi on the throat of a fillet, 9.6 kips for an inch of leg and an inch of length; no more for wind or earthquake
const MILD = 36 * 6.894757;   // the steel that those 25 ksi are for; of one that yields before, the same part of its yield. A rule of this program
export const ALLOWED = Object.freeze({ plate: PLATE, weld: WELD });
const ET = 12e-6, NEAR = 10, THREE = 3, OVER = 10, OVER_MOST = 12.7;   // steel, 1/°C; what the rod keeps from the bottom, and the least of API; how far the top plate stands over the sides, and the most
const INCH_PLATES = [1 / 2, 5 / 8, 3 / 4, 7 / 8, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 3].map((v) => Math.round(v * IN * 100) / 100);
/** From the center of a hole to a cut edge, AISC 360-22 table J3.4, by the rod: the model warns of less. */
const free = (d) => (d < 1.27 * IN ? 1.34 : 1.25) * d;
/** The least fillet for the thinner of two plates, AISC 360-22 table J2.4, from 5 mm up. */
const leg = (t) => (t <= 12.75 ? 5 : t <= 19.1 ? 6 : 8);
const plateOver = (t) => INCH_PLATES.find((p) => p >= t - 0.05) ?? Math.ceil(t), up5 = (v) => Math.ceil(v / 5 - 1e-6) * 5;

export function shellStress({ P, e, a: w, h, t, m, R }) {
  const Rt = R * t, Z = 1 / (0.177 / IN * w * m / Math.sqrt(Rt) * (m / t) ** 2 + 1);   // the 0.177 is for inches: the only figure of the method that hangs on the unit
  return { Z, S: P * e / (t * t) * (1.32 * Z / (1.43 * w * h * h / Rt + Math.cbrt(4 * w * h * h)) + 0.031 / Math.sqrt(Rt)) };
}
export const topStress = ({ P, f, c, g, d }) => P / (f * c * c) * (0.375 * g - 0.22 * d), topNeed = ({ P, S = PLATE, f, g, d }) => Math.sqrt(Math.max(0, P / (S * f) * (0.375 * g - 0.22 * d)));
export function weldLoads({ P, e, a: w, h }) { const Wv = P / (w + 2 * h), Wh = P * e / (w * h + 0.667 * h * h); return { Wv, Wh, W: Math.hypot(Wv, Wh) }; }

/** The distance from the hole to the free edge in table 7-1, by the rod; for one that is not there, as it goes on, and never under its own least. */
const edgeOf = (d) => Math.max(d / 2 + IN / 8, ({ 1.5: 7 / 8, 1.75: 1, 2: 9 / 8, 2.25: 5 / 4 }[Math.round(d / IN * 1000) / 1000] ?? 0.5 * d / IN + 0.125) * IN);

/** The sizes of a chair for a rod: those typed stay, the rest from the rules. P: what it has to hold, or null when it is not known. */
function sizes(X, rod, P, { h = null, a: w0 = null } = {}) {
  const { C } = X, d = rod.d, Ro = X.D / 2 + X.t1 / 2, hole = d + IN / 4, f0 = edgeOf(d), grow = X.dT ? 500 * ET * X.D / 1000 * X.dT : 0, least = { nut: 0.886 * d + 0.572 * IN, api: (X.shop ? 41 : 54) + d / 2 + grow, bottom: X.beyond + THREE + d / 2 + grow };
  const e = C.e ?? up5(Ro + Math.max(least.nut, X.api ? least.api : 0, X.beyond + NEAR + d / 2 + grow)) - Ro, g = C.g ?? up5(d + IN), high = h ?? C.h ?? X.start;
  let c = C.c, j = C.j; const b = C.b ?? up5(e + Math.max(hole / 2 + f0, free(d) + IN / 8)), f = b - e - hole / 2;
  if (c === null) c = plateOver(Math.max(IN / 2, P === null ? ({ 1.5: 0.734, 1.75: 0.919, 2: 1.025, 2.25: 1.145 }[Math.round(d / IN * 1000) / 1000] ?? 0.5 * d / IN) * IN : topNeed({ P, S: X.plate, f: Math.max(f, 1), g, d })));
  const kt = b - OVER, clip = X.fillet + 4, kf = C.k ?? Math.max(clip + 5, Math.min(kt, X.beyond - 5)), k = (kt + kf) / 2; if (j === null) j = plateOver(Math.max(IN / 2, 0.04 * (high - c), P === null ? 0 : P / (X.plate * k)));
  const w = w0 ?? C.a ?? up5(g + 2 * j + IN), ws = 10 * Math.ceil(Math.max(2 * free(d), hole + 20) / 10 - 1e-6), wt = plateOver(Math.max(d / 3.5, 9.5)), nuts = wt + 2 * (rodNut(d)?.nut ?? d), proj = C.proj ?? up5(wt + 2 * d + (X.code === 'awwa-d100-21' ? 50.8 : 20));
  return { e, a: w, b, c, f, g, h: high, j, kt, kf, k, clip, ws, wt, proj, hole, least: { ...least, proj: Math.ceil(nuts * 10 - 1e-6) / 10 } };
}

function answer(X, n, rod, over = {}) {
  const { C, sys } = X, G = GRADES[C.grade], us = sys === 'us', Fy = Math.min(G.fy, LIMIT.fyMost), shank = Math.PI / 4 * Math.max(0, rod.d - (C.ca ?? 0)) ** 2, use = Math.min(rod.area, shank), Ro = X.D / 2 + X.t1 / 2, rows = [], steps = [];
  // a pull that somebody gives is of one load: the other one stays as it was worked out
  const pulls = []; for (const id of ['quake', 'wind']) { const calc = X.U[id] > 0 ? X.U[id] / n : null; if (C.pull !== null && C.as === id) pulls.push({ id, U: C.pull * 1000 * n, T: C.pull * 1000, typed: true, calc }); else if (calc !== null) pulls.push({ id, U: X.U[id], T: calc, typed: false, calc }); }
  for (const p of pulls) p.P = p.id === 'quake' ? Math.min(G.fy * rod.area, LIMIT.times * p.T) : Math.min(1.5 * p.T, LIMIT.rod * Fy * use);
  const big = X.api ? pulls.reduce((m, p) => (!m || p.P > m.P ? p : m), null) : null, P = big?.P ?? null, Z = sizes(X, rod, P, over), t = X.t1 - X.CA, m = X.m - X.mCA, out = { n, d: rod.d, rod, area: { root: rod.area, shank, use }, hole: Z.hole, size: Z, pulls, P, by: big?.id ?? null, lost: X.lost, strong: X.strong, yields: G.fy * rod.area, Fy, rows, steps, bolt: 2 * (Ro + Z.e), apart: Math.PI * 2 * Ro / n };
  const put = (id, v, lim, kind, ref, more = {}) => rows.push({ id, v, ...lim, ok: v === null ? null : lim.most !== undefined ? v <= lim.most * (1 + 1e-6) + (kind === 'len' ? 0.05 : 0) : v >= lim.least * (1 - 1e-6) - (kind === 'len' ? 0.05 : 0), kind, ref, ...more });
  // units of the steps: mm, N, MPa or in, kip, ksi: the formulas are the same in both
  const L = us ? IN : 1, F = us ? 4448.2216 : 1, uL = us ? 'in.' : 'mm', uF = us ? 'kip' : 'N', uS = us ? 'ksi' : 'MPa', kS = F / (L * L), q = (v, k = us ? 3 : 1) => String(Math.round(v * 10 ** k) / 10 ** k), lq = (v) => q(v / L), fq = (v) => (us ? q(v / F, 2) : q(v, 0)), step = (id, f, num, v, u, ref) => steps.push({ id, f, n: num, v, u, ref }), one = (v) => v / kS;
  if (X.api) {
    put('count', n, { least: LIMIT.count }, 'count', AREF.count); put('apart', out.apart, { most: LIMIT.apart }, 'len', AREF.apart); put('least', rod.d - (C.ca ?? 0), { least: LIMIT.least }, 'len', AREF.least);
    step('root', rod.sys === 'us' ? 'Ar = 0.7854 (d - 1.3 / n)²' : 'Ar = 0.7854 (d - 1.22687 p)²', rod.sys === 'us' ? `0.7854 (${lq(rod.d)} - ${lq(1.3 / rod.n * IN)})²` : `0.7854 (${lq(rod.d)} - ${lq(1.22687 * rod.p)})²`, rod.area / L / L, us ? 'in²' : 'mm²', AREF.rod);
    if (C.ca) step('shank', 'As = 0.7854 (d - CA)²', `0.7854 (${lq(rod.d)} - ${lq(C.ca)})²`, shank / L / L, us ? 'in²' : 'mm²', AREF.least);
    for (const p of pulls) {
      if (!p.typed) step('pull-' + p.id, 'Tb = U / N', `${fq(p.U)} / ${n}`, p.T / F, uF, AREF.pull);
      step('rod-' + p.id, 'ft = Tb / A', `${fq(p.T)} / ${q(use / L / L, us ? 3 : 0)}`, one(p.T / use), uS, AREF.rod); put('rod-' + p.id, p.T / use, { most: LIMIT.rod * Fy }, 'stress', AREF.rod);
      if (p.id === 'quake') step('chair-quake', 'P = min(Fy Ar, 3 Tb)', `min(${q(one(G.fy), us ? 1 : 0)} × ${q(rod.area / L / L, us ? 3 : 0)}, 3 × ${fq(p.T)})`, p.P / F, uF, AREF.chair); else step('chair-wind', 'P = min(1.5 Tb, 0.8 Fy A)', `min(1.5 × ${fq(p.T)}, 0.8 × ${q(one(Fy), us ? 1 : 0)} × ${q(use / L / L, us ? 3 : 0)})`, p.P / F, uF, AREF.P);
    }
  }
  if (X.api) { for (const id of X.lost) rows.push({ id: 'lost-' + id, v: null, ok: null, kind: 'said', ref: AREF.pull }); for (const p of pulls) if (p.typed && p.calc !== null && p.T < 0.995 * p.calc) rows.push({ id: 'less-' + p.id, v: p.T, least: p.calc, ok: null, kind: 'force', ref: AREF.pull }); }
  put('e-nut', Z.e, { least: Z.least.nut }, 'len', AREF.nut); if (X.api) put('e-api', Z.e, { least: Z.least.api }, 'len', X.shop ? AREF.eShop : AREF.e); put('e-bottom', Z.e, { least: Z.least.bottom }, 'len', X.api ? AREF.e : AREF.nut);
  put('edge', Z.f, { least: rod.d / 2 + IN / 8 }, 'len', AREF.nut); put('high', Z.h, { least: X.start }, 'len', AREF.high); put('high-most', Z.h, { most: 3 * Z.a }, 'len', AREF.high); put('wide', Z.a, { least: Z.g + 2 * Z.j + 10 }, 'len', null, { own: true }); put('gap', Z.g, { least: rod.d + IN / 2 }, 'len', null, { own: true }); put('proj', Z.proj, { least: Z.least.proj }, 'len', null, { own: true }); if (C.thread !== null) put('thread', C.thread, { least: Z.proj - Z.wt }, 'len', null, { own: true });
  if (C.end === 'hook' && (X.lost.includes('quake') || pulls.some((p) => p.id === 'quake'))) rows.push({ id: 'hooked', v: null, ok: false, kind: 'said', ref: AREF.hooked });
  put('foot', Z.kf, { most: X.beyond }, 'len', null, { own: true }); put('side', Z.j, { least: Math.max(IN / 2, 0.04 * (Z.h - Z.c)) }, 'len', AREF.side); if (OVER > OVER_MOST) put('over', OVER, { most: OVER_MOST }, 'len', AREF.over);
  if (P !== null) {
    const ft = topStress({ P, f: Math.max(Z.f, 1), c: Z.c, g: Z.g, d: rod.d }), R = X.D / 2, bend = t > 0 ? shellStress({ P, e: Z.e, a: Z.a, h: Z.h, t, m: Math.max(0, m), R }) : { S: Infinity, Z: 1 }, W = weldLoads({ P, e: Z.e, a: Z.a, h: Z.h }), need = W.W / LINE, legs = [6, 8, 10, 12, 14, 16], w = C.w ?? legs.find((s) => s >= Math.max(need, leg(Math.min(X.t1, Z.j))) - 1e-6) ?? 16, jk = P / (Z.j * Z.k);
    Object.assign(out, { S: bend.S, Z: bend.Z, ...W, need }); Object.assign(Z, { w, wTop: C.wt ?? leg(Math.min(Z.c, Z.j)) });
    const plate = (id, v, ref) => (X.strong ? put(id, v, { most: X.plate }, 'stress', ref) : rows.push({ id, v, most: null, ok: null, kind: 'stress', ref }));
    step('top', 'S = P / (f c²) (0.375 g - 0.22 d)', `${fq(P)} / (${lq(Z.f)} × ${lq(Z.c)}²) (0.375 × ${lq(Z.g)} - 0.22 × ${lq(rod.d)})`, one(ft), uS, AREF.top); plate('top', ft, AREF.top);
    step('side', 'S = P / (j k)', `${fq(P)} / (${lq(Z.j)} × ${lq(Z.k)})`, one(jk), uS, AREF.side); plate('side-area', jk, AREF.side);
    if (t > 0) { step('Z', `Z = 1 / (${us ? '0.177' : '0.00697'} a m / √(R t) (m / t)² + 1)`, `1 / (${us ? '0.177' : '0.00697'} × ${lq(Z.a)} × ${lq(m)} / √(${lq(R)} × ${lq(t)}) (${lq(m)} / ${lq(t)})² + 1)`, bend.Z, '', AREF.Z);
      step('S', 'S = P e / t² [1.32 Z / (1.43 a h² / (R t) + (4 a h²)^(1/3)) + 0.031 / √(R t)]', `${fq(P)} × ${lq(Z.e)} / ${lq(t)}² [1.32 × ${q(bend.Z, 3)} / (1.43 × ${lq(Z.a)} × ${lq(Z.h)}² / (${lq(R)} × ${lq(t)}) + (4 × ${lq(Z.a)} × ${lq(Z.h)}²)^(1/3)) + 0.031 / √(${lq(R)} × ${lq(t)})]`, one(bend.S), uS, AREF.S); }
    if (X.Fty === null) rows.push({ id: 'shell', v: bend.S, most: null, ok: null, kind: 'stress', ref: AREF.shell }); else put('shell', bend.S, { most: LIMIT.shell * X.Fty }, 'stress', AREF.shell);
    const uW = us ? 'kip/in.' : 'N/mm', lw = (v) => v / F * L; step('Wv', 'Wv = P / (a + 2 h)', `${fq(P)} / (${lq(Z.a)} + 2 × ${lq(Z.h)})`, lw(W.Wv), uW, AREF.W); step('Wh', 'Wh = P e / (a h + 0.667 h²)', `${fq(P)} × ${lq(Z.e)} / (${lq(Z.a)} × ${lq(Z.h)} + 0.667 × ${lq(Z.h)}²)`, lw(W.Wh), uW, AREF.W); step('W', 'W = √(Wv² + Wh²)', `√(${q(lw(W.Wv), us ? 3 : 1)}² + ${q(lw(W.Wh), us ? 3 : 1)}²)`, lw(W.W), uW, AREF.W);
    step('w', us ? 'w = W / 9.6' : 'w = W / 66.2', `${q(lw(W.W), us ? 3 : 1)} / ${us ? '9.6' : '66.2'}`, need / L, uL, AREF.w); put('weld', w, { least: Math.max(need, 6) }, 'len', AREF.w);
  } else Object.assign(Z, { w: C.w ?? Math.max(6, leg(Math.min(X.t1, Z.j))), wTop: C.wt ?? leg(Math.min(Z.c, Z.j)) });
  out.fails = rows.filter((x) => x.ok === false); return out;
}

/** The chair raised, and then made wider, until the shell over it holds: as far as 3 a, the seam over it and twice the width it starts with. */
function shaped(X, n, rod) {
  let best = answer(X, n, rod); const { C } = X, shell = (o) => o.rows.find((q) => q.id === 'shell'), bad = (o) => shell(o)?.ok === false; if (!bad(best) || (C.h !== null && C.a !== null)) return best;
  const a0 = best.size.a, wide = C.a !== null ? [C.a] : Array.from({ length: Math.floor(a0 / 10) + 1 }, (_, i) => a0 + 10 * i);
  for (const w of wide) for (let h = C.h ?? best.size.h; h <= Math.min(3 * w, X.most); h += 10) { const o = answer(X, n, rod, { a: w, h }); if (!bad(o)) return o; if (shell(o).v < shell(best).v) best = o; if (C.h !== null) break; }
  return best;
}

export function planChairs(given) {
  const X = { ...given, api: given.code === 'api650-13', CA: given.CA ?? 0, mCA: given.mCA ?? 0, dT: given.C.dT ?? 0 }, { C } = X, loads = X.U.quake > 0 || X.U.wind > 0, why = [], open = [];
  X.lost = ['quake', 'wind'].filter((id) => given.asked?.[id] && X.U[id] === null && !(C.pull !== null && C.as === id)); X.strong = typeof given.Fch !== 'number' ? false : given.Fch < 0.998 * MILD ? 'low' : true; X.plate = X.strong === 'low' ? PLATE * given.Fch / MILD : PLATE;
  X.start = X.m <= 9.55 && (loads || C.pull !== null || X.U.quake !== null || X.U.wind !== null) ? 12 * IN : 6 * IN; X.start = X.start > 200 ? 305 : 155;   // 12 in. and 6 in., to the next 5 mm
  if (X.code === 'none') why.push('std'); else if (!X.api) why.push('edition'); else if (C.pull === null && !loads) why.push(X.lost.length ? 'part' : X.U.quake === null && X.U.wind === null ? 'load' : 'idle');
  const Do = X.D + X.t1, need = Math.max(LIMIT.count, Math.ceil(Math.PI * Do / LIMIT.apart - 1e-9)), first = Math.ceil(need / 4) * 4, list = C.d !== null ? [rodOf(C.d)] : RODS.filter((q) => q.sys === 'us' && q.d - (C.ca ?? 0) >= LIMIT.least), rodOk = (o) => o.rows.every((q) => !q.id.startsWith('rod-') || q.ok);
  // a chair that has to be much higher or wider than it starts asks for more rods: they are looked for before it is taken
  const calm = (o) => o.size.h <= X.start * 1.25 && o.size.a <= 1.25 * (o.size.g + 2 * o.size.j + IN);
  let best = null, plain = null; for (const n of C.n !== null ? [C.n] : Array.from({ length: 12 }, (_, i) => first + 4 * i)) {
    let o = null; for (const rod of list) { o = answer(X, n, rod); if (rodOk(o)) break; } if (why.length && C.d === null) o = answer(X, n, list.find((q) => q.d > 38) || list.at(-1));   // nothing to size it by: the first rod of the table of AISI
    o = shaped(X, n, o.rod); if (!best || o.fails.length < best.fails.length) best = o; if (!o.fails.length && !plain) plain = o; if ((!o.fails.length && calm(o)) || (C.pull !== null && o.pulls.every((p) => p.typed)) || why.length) { if (!o.fails.length) plain = o; break; }
  }
  best = plain || best; if (!best.pulls.length || why.length) best.steps = []; open.push('concrete', ...(X.api ? ['pressure', 'grow', 'washer'] : ['all']));
  return { ...best, why, open, need, given: C, refs: AREF, free: new Set(['n', 'd', 'e', 'a', 'b', 'c', 'g', 'h', 'j', 'k', 'w', 'wt', 'proj'].filter((k) => C[k] === null)) };
}
