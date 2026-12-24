/* SPDX-License-Identifier: Apache-2.0 */
/**
 * curve-check/settings.js — what the user says for the check of rolled members (state.analysis.curved), kept in the model. No DOM. Only there when something was said, so a
 * model without it saves the same file.
 *
 *   curved = { method?: 'ASD', full?: true, members?: { [member id]: { len, start?: true, end?: true, at?: [mm …], feet?: 'pinned' | 'fixed' } } }
 *     full      the forces have the effects of ANSI/AISC 360-22 Chapter C
 *     start, end, at   the places that keep it from moving out of its plane and from twisting, mm along its true line
 *     feet      how the feet of an arch are held in its plane
 *     len       the length of the line these were said for: once the member is another length they are not used (heldOf says 'moved')
 *   cleanCurved(untrusted) → that, or null · usesCurved(state) · withoutCurved(state) → a copy for 0.10, or null when there is nothing to take out
 *   setHeld(curved, id, patch, len) → the settings with one member's changed (null: taken away) · heldOf(curved, id, len) → { held, feet, full, why }
 */
const MOST = 500, ID = /^[^\u0000-\u001f\u007f]{1,40}$/, BAD = new Set(['__proto__', 'constructor', 'prototype']);
const num = (v, lo, hi) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : null);

function cleanOne(q) {
  const len = num(q?.len, 1, 1e7); if (len === null) return null;
  const at = [...new Set((Array.isArray(q.at) ? q.at : []).slice(0, MOST).map((v) => num(v, 0, len)).filter((v) => v !== null).map((v) => Math.round(v * 10) / 10))].filter((v) => v > 1 && v < len - 1).sort((a, b) => a - b);
  const out = { len, ...(q.start === true ? { start: true } : {}), ...(q.end === true ? { end: true } : {}), ...(at.length ? { at } : {}), ...(q.feet === 'pinned' || q.feet === 'fixed' ? { feet: q.feet } : {}) };
  return Object.keys(out).length > 1 ? out : null;
}

export function cleanCurved(c) {
  if (!c || typeof c !== 'object') return null;
  const members = {};
  if (c.members && typeof c.members === 'object' && !Array.isArray(c.members)) for (const id of Object.keys(c.members).slice(0, 20000)) { if (!ID.test(id) || BAD.has(id)) continue; const q = cleanOne(c.members[id]); if (q) members[id] = q; }
  const out = { ...(c.method === 'ASD' ? { method: 'ASD' } : {}), ...(c.full === true ? { full: true } : {}), ...(Object.keys(members).length ? { members } : {}) };
  return Object.keys(out).length ? out : null;
}
export const usesCurved = (state) => !!state.analysis?.curved;
export function withoutCurved(state) { if (!usesCurved(state)) return null; const { curved, ...analysis } = state.analysis; return { ...state, analysis }; }

export function setHeld(curved, id, patch, len) {
  const members = { ...(curved?.members || {}) }, was = members[id], same = was && Math.abs(was.len - len) <= 1 ? was : {}, next = patch && cleanOne({ ...same, ...patch, len });
  if (next) members[id] = next; else delete members[id];
  return cleanCurved({ ...curved, members });
}
export function heldOf(curved, id, len) {
  const q = curved?.members && Object.hasOwn(curved.members, id) ? curved.members[id] : null, full = !!curved?.full;
  if (!q) return { held: null, feet: null, full, why: null };
  if (Math.abs(q.len - len) > 1) return { held: null, feet: null, full, why: 'moved' };
  const held = [...(q.start ? [0] : []), ...(q.at || []), ...(q.end ? [len] : [])];
  return { held: held.length ? held : null, feet: q.feet || null, full, why: null };
}
