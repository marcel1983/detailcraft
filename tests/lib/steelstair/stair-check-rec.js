// SPDX-License-Identifier: Apache-2.0
/**
 * stair-check-rec.js: what a person says for the strength check of a stair (rec.check, one of stair-more.js): loads, method, limits. Host-free. kPa, kN, kN/m, mm, MPa, m/s.
 *
 *   USES                       the loads each use starts with, ASCE 7-22 Table 4.3-1 and 4.5 (`work`: what AISC Design Guide 34, 3.2.3, gives for stairs of a workplace)
 *   checkDefaults(use)         the starting values
 *   useOf(rule)              → the use a rule set of the stair's shape is for: 'work' for the one of industrial work places, else 'public' (loads: ASCE 7-22 Table 4.3-1; the person chooses)
 *   CHECK                      the entry of stair-more.js: { key: 'check', clean }
 *   CHECK_FIELDS               [path, least, most] of every number, for the form and for the check of a file
 *
 * Absent in a stair whose check was never asked for: such a stair is stored as before. `wind`, `seis` and `anc` (the concrete round the anchors, anchor-rec.js) are there only when the person gave them.
 */
import { cleanSites } from './anchor-rec.js';

export const USES = Object.freeze({
  public: { q: 4.79, P: 1.33, qLand: 4.79, PLand: 1.33, gw: 0.73, gP: 0.89 },
  home: { q: 1.92, P: 1.33, qLand: 1.92, PLand: 1.33, gw: 0, gP: 0.89 },
  work: { q: 2.87, P: 4.45, qLand: 2.87, PLand: 4.45, gw: 0, gP: 0.89 },
});
export const METHODS = Object.freeze(['LRFD', 'ASD']), TOPS = Object.freeze(['slide', 'hold']), EXPOSURES = Object.freeze(['B', 'C', 'D']);
export const ANCHORS = Object.freeze(['F1554 Gr 36', 'F1554 Gr 55', 'F1554 Gr 105', 'A36', 'A193 Gr B7']);
export const useOf = (rule) => (rule === 'us-osha-1910' ? 'work' : 'public');
export function checkDefaults(use = 'public') {
  const u = USES[use] || USES.public;
  return { method: 'LRFD', use: USES[use] ? use : 'public', q: u.q, P: u.P, qLand: u.qLand, PLand: u.PLand, add: 0, addLand: 0, finDens: 2300, guardD: 0.29, guard: { P: u.gP, w: u.gw, inf: 0.22 },
    top: 'slide', fc: 21, anchor: 'F1554 Gr 36', fexx: 482.6, dLive: 360, dTotal: 240, dTread: 360, beta: 0.01, rapid: false };
}
export const WIND_DEFAULTS = Object.freeze({ v: 40, exp: 'C', kzt: 1, foot: 0, face: 0.3 });
export const SEIS_DEFAULTS = Object.freeze({ sds: 1, ip: 1.5, rmu: 1.3, car: 1, rpo: 1.5, z: 0, h: 0, dp: 0, ie: 1, slip: 0 });
export const CHECK_FIELDS = Object.freeze([
  ['q', 0, 50], ['P', 0, 100], ['qLand', 0, 50], ['PLand', 0, 100], ['add', 0, 20], ['addLand', 0, 20], ['finDens', 0, 8000], ['guardD', 0, 10], ['guard.P', 0, 50], ['guard.w', 0, 20], ['guard.inf', 0, 10],
  ['fc', 10, 100], ['fexx', 400, 800], ['dLive', 50, 2000], ['dTotal', 50, 2000], ['dTread', 50, 2000], ['beta', 0.002, 0.1],
  ['wind.v', 5, 150], ['wind.kzt', 1, 5], ['wind.foot', 0, 500], ['wind.face', 0, 2], ['seis.sds', 0, 5], ['seis.ip', 1, 1.5], ['seis.rmu', 1, 5], ['seis.car', 1, 4], ['seis.rpo', 1, 3], ['seis.z', 0, 500], ['seis.h', 0, 500], ['seis.dp', 0, 1000], ['seis.ie', 1, 1.5], ['seis.slip', 0, 1000],
]);
const RANGE = new Map(CHECK_FIELDS.map(([k, a, b]) => [k, [a, b]]));
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);
const pick = (list, v, d) => (list.includes(v) ? v : d);
class Bad extends Error {}
/** A number inside its range, or the usual one where nothing is said. A wrong one drops the whole of what was said (Bad): a check must not run on a number nobody gave. */
const num = (v, k, d) => {
  if (v === undefined || v === null || v === '') return d;
  const [lo, hi] = RANGE.get(k), n = typeof v === 'number' || typeof v === 'string' ? Number(v) : NaN;
  if (!(n >= lo && n <= hi)) throw new Bad(k); return n + 0;
};

/** The checked settings, or undefined when they are none or hold a number that can not be: the stair then has no check until one is asked for again. */
export function cleanCheck(v) { try { return read(v); } catch (e) { if (e instanceof Bad) return undefined; throw e; } }
function read(v) {
  const c = obj(v); if (!c) return undefined;
  const use = ['public', 'home', 'work', 'own'].includes(c.use) ? c.use : 'public', d = checkDefaults(use), out = { method: pick(METHODS, c.method, d.method), use }, g = obj(c.guard) || {};
  for (const k of ['q', 'P', 'qLand', 'PLand', 'add', 'addLand', 'finDens', 'guardD']) out[k] = num(c[k], k, d[k]);
  out.guard = { P: num(g.P, 'guard.P', d.guard.P), w: num(g.w, 'guard.w', d.guard.w), inf: num(g.inf, 'guard.inf', d.guard.inf) };
  out.top = pick(TOPS, c.top, d.top); out.anchor = pick(ANCHORS, c.anchor, d.anchor);
  for (const k of ['fc', 'fexx', 'dLive', 'dTotal', 'dTread', 'beta']) out[k] = num(c[k], k, d[k]);
  out.rapid = c.rapid === true;
  const w = obj(c.wind), s = obj(c.seis);
  if (w) { out.wind = { exp: pick(EXPOSURES, w.exp, WIND_DEFAULTS.exp) }; for (const k of ['v', 'kzt', 'foot', 'face']) out.wind[k] = num(w[k], 'wind.' + k, WIND_DEFAULTS[k]); }
  if (s) { out.seis = {}; for (const k of Object.keys(SEIS_DEFAULTS)) out.seis[k] = num(s[k], 'seis.' + k, SEIS_DEFAULTS[k]); }
  const a = cleanSites(c.anc); if (a) out.anc = a;   // the concrete round the anchors, only where it was given
  return out;
}
export const CHECK = Object.freeze({ key: 'check', clean: cleanCheck });
