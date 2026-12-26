/* SPDX-License-Identifier: Apache-2.0 */
/**
 * analysis-held.js — supports in the middle of a member (analysis.js frameOf): where along its line each is, and the point of it. The member is cut there in the calculation only, and
 * only that member: another one that merely passes through the point is not held. No DOM. mm.
 *
 *   isMid(s) → is this support held by a place along its member ({ on: { member, a } }), not by one of its ends?
 *   pointOn(m, a) → [x, y, z] of the place `a` of a drawn member (measured as the place of a load: along its line, or the chord of a member rolled to one arc), or null outside of it
 *   midsOf(supports) → Map(member → [[number of the support, a]])
 *   cutHeld(at, mids, place, reach, L) → { at, own, spots: [[number, s]] }      at: the places along the line where it is cut already, sorted; own: those added for a support alone; a place
 *       within TOL of one that is there, or of an end, is that one
 *   turnHeld, carryHeld, bringHeld: below
 */
import { lineOfMember } from './curve-shape.js';
import { loadPlace, loadReach } from './frame-curve.js';
import { fixOf, kindOf, alongOf } from './frame/frame-supports.js';

const TOL = 2, END = 0.5;      // as SPLIT_TOL and END_TOL of analysis.js
export const isMid = (s) => s.on?.a !== undefined;

export function pointOn(m, a) {
  if (!(a >= 0)) return null;
  if (m.curve) { const W = lineOfMember(m); return a > loadReach(m, W) + END ? null : [...W.at(Math.min(W.dev, loadPlace(m, W)(a))).p]; }
  const L = Math.hypot(...[0, 1, 2].map((i) => m.end[i] - m.start[i])); if (!(L > 0) || a > L + END) return null;
  const f = Math.min(1, a / L); return m.start.map((v, i) => v + (m.end[i] - v) * f);
}

export function midsOf(supports) {
  const out = new Map();
  supports.forEach((s, i) => { if (isMid(s)) { if (!out.has(s.on.member)) out.set(s.on.member, []); out.get(s.on.member).push([i, s.on.a]); } });
  return out;
}

export function cutHeld(at, mids, place, reach, L) {
  const all = [...at], own = new Set(), spots = [];
  for (const [i, a] of mids || []) {
    if (a > reach + END) continue;
    const want = Math.min(L, place(a)); let s = all.reduce((b, v) => (Math.abs(v - want) < Math.abs(b - want) ? v : b), Infinity);
    if (Math.abs(s - want) > TOL) { s = want; all.push(s); own.add(s); }
    spots.push([i, s]);
  }
  return { at: all.sort((p, q) => p - q), own, spots };
}

// ---- the supports go with their member: turned, mirrored, copied ----
const mm = (v) => Math.round(v * 1000) / 1000;
/** Three values that belong to X, Y and Z, after those go to d[0], d[1], d[2]; null when the result is not along X, Y and Z any more. */
function turned3(v, d) {
  const M = [0, 1, 2].map((r) => [0, 1, 2].map((c) => v.reduce((s, x, i) => s + Number(x) * d[i][r] * d[i][c], 0))), top = Math.max(1e-12, ...v.map((x) => Math.abs(Number(x))));
  return [[0, 1], [0, 2], [1, 2]].some(([r, c]) => Math.abs(M[r][c]) > 1e-4 * top) ? null : [0, 1, 2].map((i) => M[i][i]);
}
/**
 * After members were moved, turned or mirrored: the supports on them hold the same way of the member as before (one that slides along X on a beam turned by 90° slides along Y).
 *   supports; d: where X, Y and Z go; was, now: Map(member → { start, end, … }) before and after, for the members that moved; flipped: ids whose start and end changed places
 *   → { supports, askew }      supports: the same list when nothing changed. askew: how many hold directions that are no longer along X, Y or Z: they stay as they were, to be looked at
 */
export function turnHeld(supports, d, was, now, flipped = new Set()) {
  let askew = 0, changed = false;
  const out = supports.map((s) => {
    const m = s.on && now.get(s.on.member), o = m && was.get(s.on.member); if (!m || !o) return s;
    const q = { ...s, fix: [...s.fix] };
    if (flipped.has(m.id)) q.on = isMid(s) ? { member: m.id, a: mm(Math.max(0, reachOf(m) - s.on.a)) } : { member: m.id, end: s.on.end === 'start' ? 'end' : 'start' };
    const kind = kindOf(s.fix, alongOf(o.start, o.end)), a = turned3(s.fix.slice(0, 3), d), b = turned3(s.fix.slice(3), d), k = s.k ? [turned3(s.k.slice(0, 3), d), turned3(s.k.slice(3), d)] : null;
    if (a && b && (!k || k.every(Boolean))) { q.fix = [...a, ...b].map((v) => v > 0.5); if (k) q.k = k.flat().map((v) => (v < 1e-9 ? 0 : Number(v.toPrecision(12)))); }
    else if (!s.k && ['fixed', 'pinned', 'free'].includes(kind)) q.fix = fixOf(kind, alongOf(m.start, m.end));
    else askew++;
    if (JSON.stringify([q.fix, q.on, q.k]) === JSON.stringify([s.fix, s.on, s.k])) return s;
    changed = true; return q;
  });
  return { supports: changed ? out : supports, askew };
}
const reachOf = (m) => (m.curve ? loadReach(m, lineOfMember(m)) : Math.hypot(...[0, 1, 2].map((i) => m.end[i] - m.start[i])));

/** What is said of these members in the analysis, to go with a copy of them: { supports?, leave? }. */
export function carryHeld(analysis, ids) {
  const supports = (analysis?.supports || []).filter((s) => s.on && ids.has(s.on.member)), leave = (analysis?.leave || []).filter((id) => ids.has(id));
  return { ...(supports.length ? { supports } : {}), ...(leave.length ? { leave } : {}) };
}
/** The same put on the copies: to = Map(old id → new id); member(id) → the drawn one. Changes A. */
export function bringHeld(A, clip, to, member) {
  for (const s of clip.supports || []) { const m = to.has(s.on.member) && member(to.get(s.on.member)); if (!m) continue; const at = isMid(s) ? pointOn(m, s.on.a) : [...m[s.on.end]]; A.supports.push({ ...structuredClone(s), at: at || s.at, on: { ...s.on, member: m.id } }); }
  const leave = (clip.leave || []).map((id) => to.get(id)).filter(Boolean); if (leave.length) A.leave = [...new Set([...(A.leave || []), ...leave])];
}
