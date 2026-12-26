/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank/input.js — what the calculation of a tank is given, read strictly: a figure out of its range is not moved into it, it is refused by name, and one that is missing is asked for.
 * Never throws. Unknown keys are left out. Lengths in mm, stresses in MPa. No DOM.
 *
 *   RANGE: the least and the most of each kind of figure
 *   readInput(raw) → { v, problems: [{ code, vars }] }     v: null when anything is missing or wrong
 *   raw: {
 *     code 'api650-13' | 'api650-10' | 'awwa-d100-21'      one standard at a time
 *     method 'basic' | 'appA' | 'shop'        API only: the one-foot method, Annex A, Annex J (made in the shop, to 6 m)
 *     units 'si' | 'us'                       which figures of the standard: metric ones, or the ones in feet and pounds; also those of the report
 *     dia, diaAt 'mid' | 'out' | 'in'         as measured at the first course
 *     liquid { G, ca, level, from 'top' | 'overflow' | 'given' }      level above the underside of the shell; 'top': to the top of the shell, and a level typed is not used
 *     courses [{ h, t (empty: to be calculated), mat, ca }]           bottom to top
 *     E                                       joint efficiency: App. A and J 0.85 or 0.70; AWWA to 0.85, empty = 0.85
 *     given { by, doc, Sd, St, s }                                     what the engineer gave
 *     steels [{ name, fy, fu }]               steels the program does not know; for one it knows, lower strengths than the standard's lower its stresses. One steel twice with other strengths is refused
 *     stock { ts [] }                         plates one can buy
 *     bottom { t, ca, kind 'lap' | 'edge' (butt joints, and its edge lapped on annular plates) | 'butt' | 'disc', out, mat }, ring { t, ca, in, out, mat (its yield strength gives the width, 13th ed.) }, top { a, b, t, at 'side' | 'edge', up }      in, out: radii; up: how far an angle at the side stands over the shell
 *     foot { in, out }                        the fillets between shell and bottom; without it they are not looked at
 *     roof { kind 'open' | 'supported' | 'self' }, water 'drinking' | 'other', size, name
 *     quake { kind, a, site, group, ... }     the earthquake somebody gave, as tank/quake.js has it: the same
 *     loads { wind, quake, press, roof }      kept only to say that they were typed and are not used yet
 *     wind { kind, v, unit, ... }             the wind somebody gave, as tank/wind.js has it: what is wrong or missing in it is said there, and does not keep the rest from being calculated
 *   }
 */
import { STANDARDS, isApi, PLATES, APP_A, D100, steelId } from './values.js';

export const RANGE = Object.freeze({ dia: [1000, 100000], h: [300, 3500], t: [3, 50], G: [0.5, 2], ca: [0, 10], level: [1, 60000], S: [50, 400], F: [100, 1000], E: [0.3, 1], leg: [20, 300], up: [0, 100], weld: [1, 50], R: [100, 60000] });
const MOST = { courses: 20, ts: 40, steels: 20 }, HIGH = 60000;
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const empty = (v) => v === undefined || v === null || v === '';
/** A text without control characters, at most n letters. */
export const text = (v, n = 40) => (typeof v === 'string' || typeof v === 'number' ? String(v).replace(/[\u0000-\u001f\u007f\u2028\u2029\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, n) : '');
const pick = (v, list) => (list.includes(v) ? v : null);

export function readInput(raw) {
  const q = obj(raw), problems = [], std = q.code === 'api650-13' ? { std: q.code } : {}, bad = (code, vars = {}) => { problems.push({ code, vars, ...std }); return null; };   // std: its words are of that edition (words.js)
  /** A figure: null when empty (asked for when `must`), refused when it is none or out of its range. */
  const num = (v, range, what, { must = false, vars = {} } = {}) => {
    if (empty(v)) return must ? bad('need', { what, ...vars }) : null;
    const x = typeof v === 'number' ? v : typeof v === 'string' && /^\s*-?\d+([.]\d+)?\s*$/.test(v) ? Number(v) : NaN, [lo, hi] = RANGE[range];
    return Number.isFinite(x) && x >= lo - 1e-9 && x <= hi + 1e-9 ? x : bad('range', { what, range, from: lo, to: hi, ...vars });
  };
  const word = (v, list, what, usual = null) => (empty(v) ? usual ?? bad('need', { what }) : pick(v, list) ?? bad('word', { what }));

  const code = empty(q.code) || q.code === 'none' ? bad('standard') : pick(q.code, Object.keys(STANDARDS)) ?? bad('standard-unknown');
  const api = isApi(code), method = api ? word(q.method, ['basic', 'appA', 'shop'], 'method', 'basic') : 'basic', units = word(q.units, ['si', 'us'], 'units', 'si');
  const dia = num(q.dia, 'dia', 'dia', { must: true }), diaAt = word(q.diaAt, ['mid', 'out', 'in'], 'diaAt', 'mid');

  const L = obj(q.liquid), from = word(L.from, ['top', 'overflow', 'given'], 'from', 'top');
  const liquid = { G: num(L.G, 'G', 'G', { must: true }), ca: num(L.ca, 'ca', 'ca', { must: true }), level: num(L.level, 'level', 'level', { must: from === 'overflow' || from === 'given' }), from };

  const list = Array.isArray(q.courses) ? q.courses : [];
  if (!list.length) bad('need', { what: 'courses' }); if (list.length > MOST.courses) bad('courses', { n: list.length, most: MOST.courses });
  const courses = list.slice(0, MOST.courses).map((c, i) => { const o = obj(c), vars = { n: i + 1 }; return { h: num(o.h, 'h', 'h', { must: true, vars }), t: num(o.t, 't', 't', { vars }), mat: text(o.mat), ca: num(o.ca, 'ca', 'ca', { vars }) }; });
  courses.forEach((c, i) => { if (!c.mat) bad('need', { what: 'mat', n: i + 1 }); });
  const high = courses.reduce((a, c) => a + (c.h || 0), 0); if (high > HIGH) bad('high', { h: high, most: HIGH });

  let E = num(q.E, 'E', 'E');
  if (api && method !== 'basic') { if (empty(q.E)) bad('need', { what: 'E-appA' }); else if (E !== null && !APP_A.E.some((e) => Math.abs(e - E) < 1e-9)) E = bad('E-appA'); }
  if (code === 'awwa-d100-21') { if (E !== null && E > D100.E + 1e-9) E = bad('E-d100', { most: D100.E }); else if (E === null && empty(q.E)) E = D100.E; }

  const g = obj(q.given), given = { by: text(g.by, 80), doc: text(g.doc, 80), Sd: num(g.Sd, 'S', 'Sd'), St: num(g.St, 'S', 'St'), s: num(g.s, 'S', 's') };
  if (Array.isArray(q.steels) && q.steels.length > MOST.steels) bad('steels', { n: q.steels.length, most: MOST.steels });
  const steels = (Array.isArray(q.steels) ? q.steels : []).slice(0, MOST.steels).map((s) => { const o = obj(s), name = text(o.name), vars = { name }; return { name, fy: num(o.fy, 'F', 'fy', { must: true, vars }), fu: num(o.fu, 'F', 'fu', { must: true, vars }) }; });
  for (const s of steels) { if (!s.name) bad('need', { what: 'steel-name' }); else if (s.fy !== null && s.fu !== null && s.fu <= s.fy) bad('fu', { name: s.name }); }
  steels.forEach((s, i) => { if (s.name && steels.findIndex((q) => q.name && steelId(q.name) === steelId(s.name) && (q.fy !== s.fy || q.fu !== s.fu)) > i) bad('steel-twice', { name: s.name }); });

  const st = obj(q.stock).ts, typed = Array.isArray(st) && st.length > 0;
  if (typed && st.length > MOST.ts) bad('plates', { n: st.length, most: MOST.ts });
  const ts = [...new Set(typed ? st.slice(0, MOST.ts).map((t) => num(t, 't', 'stock', { must: true })).filter((t) => t !== null) : PLATES)].sort((a, b) => a - b);

  const B = obj(q.bottom), bottom = { t: num(B.t, 't', 'bottom.t'), ca: num(B.ca, 'ca', 'bottom.ca'), kind: empty(B.kind) ? null : word(B.kind, ['lap', 'edge', 'butt', 'disc'], 'bottom.kind'), out: num(B.out, 'R', 'bottom.out'), mat: text(B.mat) };
  const R = q.ring && typeof q.ring === 'object' ? obj(q.ring) : null, ring = R && { t: num(R.t, 't', 'ring.t'), ca: num(R.ca, 'ca', 'ring.ca'), in: num(R.in, 'R', 'ring.in'), out: num(R.out, 'R', 'ring.out'), mat: text(R.mat) };
  const T = q.top && typeof q.top === 'object' ? obj(q.top) : null, top = T && { a: num(T.a, 'leg', 'top.a', { must: true }), b: num(T.b, 'leg', 'top.b', { must: true }), t: num(T.t, 't', 'top.t', { must: true }), at: word(T.at, ['side', 'edge'], 'top.at', 'side'), up: num(T.up, 'up', 'top.up') ?? 0 };
  const F = q.foot && typeof q.foot === 'object' ? obj(q.foot) : null, foot = F && { in: num(F.in, 'weld', 'foot.in'), out: num(F.out, 'weld', 'foot.out') };
  const roof = empty(obj(q.roof).kind) ? null : word(obj(q.roof).kind, ['open', 'supported', 'self'], 'roof.kind');
  const loads = Object.fromEntries(['wind', 'quake', 'press', 'roof'].map((k) => { const o = obj(q.loads)[k]; return [k, !!o && (typeof o !== 'object' || Object.values(o).some((x) => !empty(x) && x !== 0))]; }));
  const v = { code, method, units, dia, diaAt, liquid, courses, E, given, steels, stock: { ts, typed }, bottom, ring, top, ...(foot ? { foot } : {}), roof, water: empty(q.water) ? null : word(q.water, ['drinking', 'other'], 'water'), size: text(q.size), name: text(q.name, 80), loads, ...(q.wind && typeof q.wind === 'object' && !Array.isArray(q.wind) ? { wind: q.wind } : {}), ...(q.quake && typeof q.quake === 'object' && !Array.isArray(q.quake) ? { quake: q.quake } : {}) };
  return { v: problems.length ? null : v, problems };
}
