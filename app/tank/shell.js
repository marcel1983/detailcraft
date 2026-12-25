/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank/shell.js — the thickness each course of a tank's shell needs, from the liquid, the test with water, corrosion and the least thickness of the standard; whether a typed plate is enough; and the next plate
 * that can be bought. API 650 (10th ed.) 3.6.3.2 and Appendix A, AWWA D100-21 3.7. Wind, earthquake and pressure are not in it. No DOM.
 *
 *   EPS → 0.005 mm: half of the last figure shown; what is short by more is told
 *   midDia(v, t1) → the diameter at the middle of the first course's plate
 *   leastShell(v, D, high) → { mm, ref, pair: [mm, in], other? }     pair: the standard's two figures for the same plate; other: what its other column says when it is not the same row
 *   courseStresses(v, course) → { Sd, St, S (in the unit of the system), tmax, high, notes, why }     why: nothing can be said of it
 *   nextPlate(ts, fits) → mm | null
 *   shellOf(v, D) → [course]        see tank/calc.js
 */
import { IN, PSI, REF, LEAST_SHELL, LEAST_SHOP, APP_A, API_MOST, D100, findSteel, steelKey } from './values.js';
import { shellStep, stressStep } from './formulas.js';

export const EPS = 0.005;
const mmOf = (pair, sys) => (sys === 'us' ? pair[1] * IN : pair[0]);
/** The standard gives 5 mm and 3/16 in. for one and the same plate: with the metric figures a plate of either is taken. With the others 6 mm for 1/4 in. has to be agreed (3.6.1.1, note 3). */
const enoughPair = (t, pair, sys) => t + EPS >= (sys === 'us' ? pair[1] * IN : Math.min(pair[0], pair[1] * IN));

/** A greatest thickness: 25 mm of the metric figures is the 1 in. plate. */
const mostOf = (pair, sys) => (sys === 'us' ? pair[1] * IN : Math.max(pair[0], pair[1] * IN));

/** A stress typed that is the standard's but for its rounding (103.4 MPa for 15 000 psi) is the standard's. */
const over = (x, most) => x > most * 1.001, less = (x, most) => (x < most * 0.999 ? x : most);

export const midDia = (v, t1) => (v.diaAt === 'out' ? v.dia - t1 : v.diaAt === 'in' ? v.dia + t1 : v.dia);

export function leastShell(v, D, high) {
  const rows = v.method === 'shop' ? LEAST_SHOP : LEAST_SHELL[v.code], ref = REF[v.code][v.method === 'shop' ? 'shop' : 'least'];
  const at = (sys) => { const i = sys === 'us' ? 1 : 0, d = D / (sys === 'us' ? 304.8 : 1000), h = high / (sys === 'us' ? 304.8 : 1000), in_ = (x, most, own) => (own ? x <= most + 1e-6 : x < most - 1e-6);
    return rows.find((r) => in_(d, r[i], r[2]) && (!r[4] || h <= r[4][i] + 1e-6)); };
  const pair = at(v.units)[3], other = at(v.units === 'us' ? 'si' : 'us')[3];
  return { mm: mmOf(pair, v.units), ref, pair, ...(other !== pair && Math.abs(other[1] - pair[1]) > 1e-9 ? { other: mmOf(other, v.units === 'us' ? 'si' : 'us') } : {}) };
}

export function courseStresses(v, c) {
  const us = v.units === 'us', i = us ? 1 : 0, known = findSteel(c.mat), own = v.steels.find((s) => steelKey(s.name) === steelKey(c.mat)), notes = [], u = (mpa) => (us ? mpa / PSI : mpa), g = v.given, name = c.mat;
  if (v.code === 'awwa-d100-21') {
    const lim = D100.s[v.units], std = known?.d100 || null, fy = own?.fy ?? null;
    if (fy !== null && u(fy) < D100.fy[v.units] - (us ? 270 : 1.85)) return { notes, why: 'steel-weak', name };   // 30 000 psi is 206.8 MPa and is printed as 205 by others
    if (!std && fy === null && g.s === null) return { notes, why: 'steel-unknown', name };
    if (!std) notes.push({ code: 'steel-unlisted', vars: { name }, ref: REF[v.code].steel });
    let s = lim, by = 'std'; if (g.s !== null) { if (over(u(g.s), lim)) notes.push({ code: 'stress-over', vars: { S: u(g.s), most: lim }, ref: REF[v.code].stress }); else { s = less(u(g.s), lim); by = 'given'; } }
    return { S: s, by, ref: REF[v.code].stress, tmax: std?.tmax || null, tmaxRef: REF[v.code].tmax, killed: std?.killed || null, notes };
  }
  const std = known?.api || null; if (!std) notes.push({ code: 'steel-unlisted', vars: { name }, ref: REF[v.code].steel });
  const tmax = std ? std.tmax : API_MOST, tmaxRef = std ? REF[v.code].tmax : REF[v.code].most;
  if (v.method !== 'basic') {   // one stress for every steel of section 2
    if (!std && !own) return { notes, why: 'steel-unknown', name };
    return { S: APP_A.S[v.units], by: 'std', ref: REF[v.code].appA, tmax, tmaxRef, high: std ? std.high : null, notes };
  }
  const rule = std ? { Sd: std.Sd[i], St: std.St[i], by: 'std' } : own ? { Sd: u(Math.min(own.fy * 2 / 3, own.fu * 2 / 5)), St: u(Math.min(own.fy * 3 / 4, own.fu * 3 / 7)), by: 'rule' } : null, out = { tmax, tmaxRef, high: std ? std.high : null, notes, by: rule?.by || 'given' };
  if (!rule && (g.Sd === null || g.St === null)) return { notes, why: 'steel-unknown', name };
  for (const k of ['Sd', 'St']) {   // what the engineer gives may be less than the standard's, never more
    const typed = g[k] === null ? null : u(g[k]); out[k] = rule ? rule[k] : typed;
    if (typed !== null && rule) { if (over(typed, rule[k])) notes.push({ code: 'stress-over', vars: { S: typed, most: rule[k] }, ref: REF[v.code][k === 'Sd' ? 'stress' : 'test'] }); else { out[k] = less(typed, rule[k]); out.by = 'given'; } }
  }
  if (!rule) notes.push({ code: 'stress-given', vars: { name }, ref: null });
  return out;
}

export const nextPlate = (ts, fits) => ts.find(fits) ?? null;

export function shellOf(v, D) {
  const api = v.code === 'api650-10', ref = REF[v.code], sys = v.units, high = v.courses.reduce((a, c) => a + c.h, 0), level = levelOf(v, high), least = leastShell(v, D, high), G = Math.max(v.liquid.G, api && v.method === 'basic' ? 0 : 1);
  let z = 0; const out = v.courses.map((c, i) => {
    const q = courseStresses(v, c), H = level.H0 - z, CA = c.ca ?? v.liquid.ca, C = { n: i + 1, z, h: c.h, H, mat: c.mat, CA, typed: c.t, least, notes: [...q.notes], steps: [], Sd: q.Sd ?? q.S ?? null, St: q.St ?? null, by: q.by ?? null, high: q.high ?? null }; z += c.h;
    if (q.why) return { ...C, why: q.why, notes: [{ code: q.why, vars: { name: q.name }, ref: ref.steel }, ...C.notes] };
    if (!api) C.steps.push(shellStep('tw', { sys, D, H, G, S: q.S, E: v.E, CA, ref: ref.shell }));
    else if (v.method !== 'basic') C.steps.push(shellStep('ta', { sys, D, H, G, S: q.S, E: v.E, CA, ref: ref.appA }));
    else C.steps.push(shellStep('td', { sys, D, H, G, S: q.Sd, CA, ref: ref.shell }), shellStep('tt', { sys, D, H, G: 1, S: q.St, ref: ref.shell }));
    C.design = C.steps[0].mm; C.test = C.steps[1]?.mm ?? null;
    // the thickest plate that may be used: of the steel, and of Appendix A
    const lim = [[q.tmax, q.tmaxRef, 'steel-limit'], ...(api && v.method !== 'basic' ? [[[APP_A.tmax.si, APP_A.tmax.us], ref.appAt, 'appA-limit']] : [])].filter(([p]) => p).map(([p, r, code]) => ({ mm: mostOf(p, sys), ref: r, code })).sort((a, b) => a.mm - b.mm)[0] || null;
    C.most = lim; C.killed = q.killed ? Math.min(q.killed[0], q.killed[1] * IN) : null; return C;
  });
  // what governs, what fits, and the plate to buy: from the top down, for API asks that no course be thinner than the one above (3.6.1.5)
  for (let i = out.length - 1; i >= 0; i--) {
    const c = out[i], above = api ? out[i + 1] : null; if (c.why) { c.status = 'unsaid'; c.need = null; c.plate = null; continue; }
    const calc = Math.max(c.design, c.test ?? 0); c.need = Math.max(calc, least.mm); c.governs = least.mm >= calc ? 'least' : (c.test ?? -1) > c.design ? 'test' : 'design';
    const fits = (t) => t + EPS >= calc && enoughPair(t, least.pair, sys), under = above ? Math.max(above.plate || 0, above.typed || 0) : 0, own = nextPlate(v.stock.ts, fits);
    c.plate = own === null ? null : nextPlate(v.stock.ts, (t) => fits(t) && t + EPS >= under); c.plateBy = own !== null && c.plate !== own ? 'above' : c.governs; c.plateNeed = Math.max(c.need, under);
    if (c.plate === null || (c.most && c.plate > c.most.mm + EPS)) { c.plate = null; c.noPlate = c.most && c.plateNeed > c.most.mm + EPS ? c.most.code : 'list'; } else c.noPlate = null;
    c.fails = []; const t = c.typed;
    if (t !== null) {
      if (c.steps.length && t + EPS < c.design) c.fails.push({ by: 'design', short: c.design - t, ref: c.steps[0].ref });
      if (c.test !== null && t + EPS < c.test) c.fails.push({ by: 'test', short: c.test - t, ref: c.steps[1].ref });
      if (!enoughPair(t, least.pair, sys)) c.fails.push({ by: 'least', short: least.mm - t, ref: least.ref });
      if (api && v.method === 'basic' && sys === 'us' && least.pair[0] === 6 && t + EPS >= 6 && t + EPS < least.mm) c.notes.push({ code: 'six', vars: {}, ref: least.ref });
      if (above?.typed && t + EPS < above.typed) c.fails.push({ by: 'above', short: above.typed - t, ref: ref.above });
      if (c.most && t > c.most.mm + EPS) c.fails.push({ by: c.most.code, over: t - c.most.mm, ref: c.most.ref });
    }
    c.status = t === null ? 'empty' : !c.fails.length ? 'enough' : c.fails.every((f) => f.over !== undefined) ? 'over' : 'short';
    c.short = Math.max(0, ...c.fails.filter((f) => f.by !== 'above' && f.short).map((f) => f.short));
    const plate = t ?? c.plate; if (plate !== null && plate < least.mm - EPS && c.status !== 'short') c.notes.push({ code: 'pair', vars: { t: plate, least: least.mm }, ref: least.ref });
    if (c.killed && plate !== null && plate > c.killed + EPS) c.notes.push({ code: 'killed', vars: { t: c.killed }, ref: ref.tmax });
    if (api && v.method === 'basic' && plate) { const net = plate - c.CA; c.stress = { t: plate, d: stressStep('sd', { sys, D, H: c.H, G, t: net, ref: ref.stress }), t0: stressStep('st', { sys, D, H: c.H, G: 1, t: plate, ref: ref.test }) }; }
  }
  return { courses: out, level, least, high, G };
}

/** How high the liquid is taken: to the top of the shell with an angle that stands on it, unless there is an overflow or the engineer gives another level (API 3.6.3.2; AWWA 1.2, 10.3). */
export function levelOf(v, high) {
  const rise = v.top?.at === 'edge' ? v.top.a : 0, top = high + rise; return { H0: v.liquid.from === 'top' ? top : v.liquid.level, top, rise, high, from: v.liquid.from, over: v.liquid.from !== 'top' && v.liquid.level > top + EPS, unused: v.liquid.from === 'top' && v.liquid.level !== null && Math.abs(v.liquid.level - top) > EPS ? v.liquid.level : null };
}
