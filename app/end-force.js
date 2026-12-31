/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: codes only; the words are in the language file (react.*) */
/**
 * end-force.js: the forces the engineer's drawing gives at the ends of a member, typed on the member, so that they are there before it has a connection and stay when it gets another. No DOM.
 *
 *   member.react = { start?: { V?, N?, M? }, end?: { V?, N?, M? }, asd?: true }     kN and kN·m; absent when nothing is given; file version 65 only when some member has it
 *     V over 0 bears down on what holds the end, N over 0 pulls away from it, M over 0 pulls the top: as the load cases of a connection (aisc/solved.js)
 *     asd     service loads, for ASD; without it they are factored: LRFD, or EN 1993
 *
 *   cleanReact(raw) → the above, or null      hostile input: what is no number, is 0 or is out of reach is left out
 *   reactAt(member, end) → { V, N, M } or null when nothing is given there
 *   withForce(react, end, key, value) → react with that one changed, or null
 *   splitReact(react, first, last) → what a piece of a member that was cut has: the start stays with the first piece and the end with the last
 *   joinReact(start, end) → that of two members made one: start and end are [react, its end], the two ends that are left; undefined when they are for two methods
 *   usesReact(state)      does any member have one
 */
export const REACT_KEYS = Object.freeze(['V', 'N', 'M']), REACT_MAX = 1e6;
const one = (v) => (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) >= 1e-3 && Math.abs(v) <= REACT_MAX ? Math.round(v * 1e6) / 1e6 : 0);
export function cleanReact(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null; const out = {};
  for (const e of ['start', 'end']) { const q = Object.hasOwn(raw, e) ? raw[e] : null; if (!q || typeof q !== 'object') continue; const f = {}; for (const k of REACT_KEYS) { const v = Object.hasOwn(q, k) ? one(q[k]) : 0; if (v) f[k] = v; } if (Object.keys(f).length) out[e] = f; }
  if (!out.start && !out.end) return null; if (raw.asd === true) out.asd = true; return out;
}
export const reactAt = (m, end) => { const f = m?.react?.[end === 'end' ? 'end' : 'start']; return f ? { V: f.V || 0, N: f.N || 0, M: f.M || 0 } : null; };
export const withForce = (r, end, key, v) => cleanReact({ ...r, [end]: { ...r?.[end], [key]: v } });
export const splitReact = (r, first, last) => cleanReact({ ...(first ? { start: r?.start } : {}), ...(last ? { end: r?.end } : {}), asd: r?.asd });
export function joinReact([a, ea], [b, eb]) { const s = a?.[ea], e = b?.[eb]; if (s && e && !!a.asd !== !!b.asd) return undefined; return cleanReact({ start: s, end: e, asd: (s ? a : e ? b : null)?.asd }); }
export const usesReact = (s) => s.members.some((m) => m.react);