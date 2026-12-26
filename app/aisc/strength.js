/* SPDX-License-Identifier: Apache-2.0 */
/**
 * aisc/strength.js — what every check of app/aisc/ is made of: a nominal strength with its equation and factors, and the row it gives. No DOM, no import
 * but materials.js. N, mm, MPa, N·mm.
 *
 *   S(eq, Rn, phi, omega, inputs, more) → { eq, Rn, phi, omega, inputs, … }     a strength. inputs: [[symbol, value, unit]], unit one of UNITS
 *   available(method, s) → φRn (LRFD) or Rn/Ω (ASD)
 *   rowMaker(method) → { rows, add(id, place, s, required, more), open(id, place, eq, why, vars), geo(id, place, eq, limit, actual, …) }
 *
 * A row is { id, place, limitState, eq, edition, page, inputs, Rn, phi, omega, available, required, ratio, status, note, unit }:
 *   id      the limit state (text aisc.ls.<id>); place: what it is looked at on (a text key of PLACES, with a number or a name when there are several)
 *   eq      an equation's name; EDITION says of which document
 *   status  'ok' | 'fail' | 'not-checked'. Not-checked has a `why` (text aisc.why.<why>) and no ratio. There is no other way to leave a limit state out: what
 *           is not coded, has no grade or is outside a method's limits is added with open().
 */
export { KSI } from './materials.js';
import { KSI } from './materials.js';

export const E = 29000 * KSI, IN = 25.4, KIP = 4448.2216152605;   // MPa, mm, N
export const SPEC = 'ANSI/AISC 360-22', MANUAL = 'AISC Manual, 16th ed.', DG1 = 'AISC Design Guide 1, 3rd ed.', DG29 = 'AISC Design Guide 29', DG33 = 'AISC Design Guide 33', AISC358 = 'ANSI/AISC 358-22', AISC341 = 'ANSI/AISC 341-22', D18 = 'AWS D1.8:2021';
const OTHER = { DG39: 'AISC Design Guide 39', DG24: 'AISC Design Guide 24, 2nd ed.', DG34: 'AISC Design Guide 34', DG11: 'AISC Design Guide 11, 2nd ed.', A7: 'ASCE/SEI 7-22', 'ACI 318': 'ACI 318-19', 'ACI 318-25': 'ACI 318-25' };   // stairs, anchors in concrete
/** Which document an equation is of: J3-1 the Specification, M 9-30 the Manual, DG1 4-58 a design guide, 358 5.7-7 and 341 E3-1 the seismic standards, D1.8 6.11 the welding one. */
export function editionOf(eq) { const s = String(eq); return /^M /.test(s) ? MANUAL : /^DG1 /.test(s) ? DG1 : /^DG29 /.test(s) ? DG29 : /^DG33 /.test(s) ? DG33 : /^358 /.test(s) ? AISC358 : /^341 /.test(s) ? AISC341 : /^D1\.8 /.test(s) ? D18 : OTHER[/^(DG39|DG24|DG34|DG11|A7|ACI 318(?:-25)?) /.exec(s)?.[1]] ?? (/^stat/.test(s) ? '' : SPEC); }
/** An equation as it is printed. */
export const eqText = (eq) => { const s = String(eq).replace(/^stat$/, ''), b = s.replace(/^(?:M|DG1|DG29|DG33|DG39|DG24|DG34|DG11|A7|ACI 318(?:-25)?|358|341|D1\.8) /, ''); return !b ? '' : /^Table /.test(b) ? b : b.includes('-') ? 'Eq. ' + b : (/^M /.test(s) ? 'Part ' : 'Sec. ') + b; };

export const S = (eq, Rn, phi, omega, inputs = [], more = {}) => ({ eq, Rn, phi, omega, inputs, ...more });
export const available = (method, s) => (method === 'ASD' ? s.Rn / s.omega : s.phi * s.Rn);
/** The factors that give the same strength for both methods, for the ones that are not 0.75 / 2.00. */
export const RUPTURE = [0.75, 2], YIELD = [0.9, 1.67], SHEAR = [1, 1.5];
const EPS = 1e-9;

export function rowMaker(method) {
  const rows = [];
  const put = (r) => { rows.push(r); return r; };
  return {
    rows, method,
    /** A strength against what is required (N or N·mm, not under 0). */
    add(id, place, s, required, { note = null, unit = 'N', vars } = {}) {
      const a = available(method, s), need = Math.abs(required);
      if (!Number.isFinite(a) || !Number.isFinite(need)) return this.open(id, place, s.eq, 'number');
      const ratio = need < 1e-6 ? 0 : a > 0 ? need / a : Infinity;
      return put({ id, place, limitState: id, eq: s.eq, edition: editionOf(s.eq), inputs: s.inputs, Rn: s.Rn, phi: s.phi, omega: s.omega, available: a, required: need, ratio, status: ratio > 1 + EPS ? 'fail' : 'ok', note: note ?? s.note ?? null, unit, ...(vars ? { vars } : {}) });
    },
    /** A size or a sum of ratios that must not pass a limit. unit 'mm', 'MPa' or '' (a plain number). `least`: the actual must not be under it. */
    limit(id, place, eq, actual, limit, { unit = '', inputs = [], note = null, least = false, vars } = {}) {
      if (!Number.isFinite(actual) || !Number.isFinite(limit)) return this.open(id, place, eq, 'number');
      const ratio = least ? (actual > 0 ? limit / actual : Infinity) : limit > 0 ? actual / limit : actual > 0 ? Infinity : 0;
      return put({ id, place, limitState: id, eq, edition: editionOf(eq), inputs, Rn: null, phi: null, omega: null, available: limit, required: actual, ratio, status: ratio > 1 + EPS ? 'fail' : 'ok', note, unit, ...(vars ? { vars } : {}), ...(least ? { least: true } : {}) });
    },
    /** Not checked, and why. */
    open(id, place, eq, why, vars = {}) {
      if (rows.some((r) => r.id === id && r.why === why && r.status === 'not-checked' && String(r.place) === String(place) && r.vars.text === vars.text)) return null;
      return put({ id, place, limitState: id, eq: eq || '', edition: eq ? editionOf(eq) : '', inputs: [], Rn: null, phi: null, omega: null, available: null, required: null, ratio: null, status: 'not-checked', note: null, why, vars, unit: '' });
    },
  };
}

/** What a list of rows says: the worst ratio, how many are not checked. ok is true only with every row checked and none over 1. */
/** How the answer is worded: 'main' when something that carries was left without any check and nothing is over (whoever makes the summary says so, `main`); 'partial' when all that was worked out is within 1 and something was not looked at. It is never 'ok' then. */
export const saidStatus = (s) => (s.status !== 'not-checked' ? s.status : s.main ? 'main' : s.done ? 'partial' : s.status);
export function summary(rows) {
  const done = rows.filter((r) => r.status !== 'not-checked'), open = rows.length - done.length, over = done.filter((r) => r.status === 'fail').length;
  const sized = done.filter((r) => r.id !== 'preqCount' || r.status === 'fail');   // what has to be there and is there has no ratio of its own
  const governing = (sized.length ? sized : done).reduce((w, r) => (!w || r.ratio > w.ratio ? r : w), null);
  return { status: over ? 'fail' : open || !done.length ? 'not-checked' : 'ok', ok: !over && !open && done.length > 0, governing, worst: governing ? governing.ratio : null, open, over, done: done.length };
}
