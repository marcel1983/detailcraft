/* SPDX-License-Identifier: Apache-2.0 */
/**
 * aisc/solved.js — the forces of a connection from a solved frame, as the AISC check reads them (kinds.js), and every connection against its combinations. No DOM.
 *
 *   combosFor(frame, sol, method) → [combo]     LRFD: the strength combinations; ASD: the ones of ASCE 7 2.4 the loads panel makes ("ASD …"). Never one for the other; overstrength ones are left out
 *   placeOf(state, conn) → [member id, 'start'|'end'] | null       whose end carries the joint; a purlin that runs over it has none
 *   forcesOf(state, frame, sol, combo, place, D) → { V, N, M, H, Mz, T } in kN and kN·m, or null      N > 0 pulls, V > 0 bears down on the support, M > 0 pulls the top
 *   forcesAt(frame, sol, combo, place, { up, away, u }) → the same, with the directions of that end given
 *   solvedCases(state, conn, built, frame, sol, method) → { cases, of, why }     every combination as a case, the same forces once; why 'not-in-analysis' | 'left-out' | 'no-combos' when none
 *   checkSolved(state, conn, built, frame, sol) → { why } | checkCases' answer
 */
import { dot, cross, mul, add } from '../geom.js';
import { endsOf, endAt, membersOf } from '../conn-kinds.js';
import { leftIn } from '../analysis-left.js';      // with one of its members left out, what is left of its forces says nothing
import { memberAxes } from '../frame/frame-model.js';
import { describe } from './describe.js';
import { endOfMember } from './kinds.js';
import { checkCases } from './check.js';
import { idle } from './joints.js';
import { frameHash } from './stale.js';

const r4 = (v) => { const q = Math.round(v * 1e4) / 1e4; return q === 0 ? 0 : q; };

/** Why the combinations of a method may not be used, { code } of frame/frame-stop.js, or null. */
export const stopFor = (frame, method) => (method === 'ASD' ? frame.model.stopAsd : frame.model.stop) || null;
export function combosFor(frame, sol, method) {
  const has = (c) => !!sol?.results?.['combo:' + c.id];
  if (stopFor(frame, method)) return [];                    // frame/frame-stop.js: they are not the forces the joint has
  return frame.model.combos.filter((c) => has(c) && (method === 'ASD' ? !c.limit && c.use !== 'none' && /^ASD\b/.test(c.name) && !/Ω/.test(c.name) : c.limit === 'strength' && !/^EN\b/.test(c.clause || '')));
}

export function placeOf(state, conn) {
  if (conn.braces?.length) return [conn.braces[0].id, conn.braces[0].end];
  const [first] = endsOf(conn); if (first?.[1]) return first;
  const id = conn.column && state.members.some((m) => m.id === conn.column) ? conn.column : null, end = id && endAt(state, conn, id);
  return end ? [id, end] : null;
}

export const forcesOf = (state, frame, sol, combo, [id, which], D) => forcesAt(frame, sol, combo, [id, which], endOfMember(D, id, which));
export function forcesAt(frame, sol, combo, [id, which], m) {
  const list = frame.parts.get(id), R = sol.results['combo:' + combo.id]; if (!list?.length || !R || !m) return null;
  const { k } = which === 'start' ? list[0] : list.at(-1), e = R.ends.subarray(12 * k + (which === 'start' ? 0 : 6), 12 * k + (which === 'start' ? 6 : 12)), a = memberAxes(frame.model, frame.model.members[k]);
  // what the end puts on the joint is the opposite of what the joint puts on the end
  const world = (i) => mul(add(add(mul(a.ex, e[i]), mul(a.ey, e[i + 1])), mul(a.ez, e[i + 2])), -1), F = world(0), Q = world(3);
  return { V: r4(-dot(F, m.up) / 1e3), N: r4(dot(F, m.away) / 1e3), M: r4(dot(Q, cross(m.up, m.away)) / 1e6), H: r4(dot(F, m.u) / 1e3), Mz: r4(dot(Q, m.up) / 1e6), T: r4(dot(Q, m.away) / 1e6) };
}

/** A gusset with braces: what each brace pulls with (kN), when all of them are in the frame. */
function braceForces(state, frame, sol, combo, conn, D) {
  const own = conn.braces.map((b) => [b.id, forcesOf(state, frame, sol, combo, [b.id, b.end], D)?.N]);
  return own.every(([, v]) => v !== undefined) ? { braces: Object.fromEntries(own) } : null;
}

export function solvedCases(state, conn, built, frame, sol, method) {
  const at = placeOf(state, conn), combos = combosFor(frame, sol, method); if (!at || !frame.parts.get(at[0])?.length || leftIn(frame, membersOf(conn))) return { cases: [], of: 0, why: leftIn(frame, membersOf(conn)) ? 'left-out' : 'not-in-analysis' };
  if (!combos.length) return { cases: [], of: 0, why: stopFor(frame, method)?.code || 'no-combos' };
  const D = describe(state, conn, built), seen = new Set(), cases = [];
  for (const cb of combos) {
    const f = conn.braces?.length ? braceForces(state, frame, sol, cb, conn, D) : forcesOf(state, frame, sol, cb, at, D); if (!f) continue; const key = JSON.stringify(f); if (seen.has(key)) continue; seen.add(key);
    cases.push({ name: cb.name || cb.id, ...Object.fromEntries(Object.entries(f).filter(([k, v]) => v !== 0 || k === 'V')) });
  }
  const real = cases.filter((c) => !idle(c)), h = real.length ? frameHash(frame.model) : ''; if (real.length) return { cases: real.map((c) => ({ ...c, src: { h, m: method === 'ASD' ? 'ASD' : 'LRFD' } })), of: combos.length, why: null };   // a combination that leaves the joint alone asks nothing of it
  return cases.length ? { cases, of: combos.length, why: null } : { cases, of: 0, why: 'not-in-analysis' };
}

/** The cases a connection keeps of them: at most `max`. When there are more: the worst one of every limit state, then the ones that use the joint most. */
export function worstCases(state, conn, built, cases, max = 50) {
  if (cases.length <= max) return cases;
  const r = checkCases(state, conn, built, cases), keep = new Set(r.rows.filter((q) => q.ratio !== null).sort((a, b) => b.ratio - a.ratio).map((q) => q.case));
  const use = r.cases.map((c, i) => [i, c.rows.reduce((s, q) => s + (q.ratio === null ? 0 : Math.min(q.ratio, 1e3)), 0)]).sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  for (const [i] of use) keep.add(i);
  return [...keep].slice(0, max).sort((a, b) => a - b).map((i) => cases[i]);
}

export function checkSolved(state, conn, built, frame, sol) {
  const s = solvedCases(state, conn, built, frame, sol, conn.design?.method || 'LRFD');
  return s.why ? { why: s.why } : checkCases(state, conn, built, s.cases.map(({ src, ...c }) => c));   // they are of this very frame
}
