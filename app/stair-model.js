/* SPDX-License-Identifier: Apache-2.0 */
/**
 * stair-model.js: what model.js does for a stair with turns, landings and storeys (gen: 2, steelstair/stair-rec.js) beside keeping it. No DOM.
 *
 *   stairPatch(x, patch)    → the whole record a change makes: the groups (tread, land, hold, fin) are changed field by field, the lists are taken whole; opening, lands, rail or joints: null takes it away; a railing by itself (gen: 3) is changed field by field, its rail taken whole
 *   stairRods(state, st)      the round bars its hangers are made of, put into the model's own sections (rod-section.js) when they are not there
 *   dropPicked(state, gone)   the members its landings are held by and its joints go to, taken off the stairs where gone(id); true when there was one
 *   picksOf(st)             → the ids of those members
 *   mapPicked(st, map)      → the stair with those members under their new ids (a pasted stair); one that did not come along is left out
 *   mainKey(st)             → the part a stair is known by in lists and marks: its first stringer
 *   riseOf(st)              → from its foot to its top
 *   numbered(state, st)     → the stair with a number of its own (no): the one it has when no other has it, else the next free one. Kept in the record, so that its sheets keep their numbers
 *   stairName(state, st)    → what it is called on sheets, in windows and in IFC: 'ST-2', a railing by itself 'RL-1'; a second one of the same number (two people at once, a merge) 'ST-2 (2)'
 */
import { rodSection } from './rod-section.js';
import { mapJoints, jointPicks } from './steelstair/stair-joint-rec.js';

const GROUPS = ['fin', 'tread', 'land', 'hold'];
export function stairPatch(x, patch) {
  if (x.gen === 3) return { ...x, ...patch, gen: 3 };
  const out = x.gen === 2 ? { ...x, ...patch } : { ...patch, gen: 2 };
  if (x.gen === 2) for (const k of GROUPS) if (patch[k]) out[k] = { ...x[k], ...patch[k] };
  for (const k of ['opening', 'lands', 'rail', 'joints']) if (out[k] === null) delete out[k];
  return out;
}
export function stairRods(state, st) {
  if (st.gen !== 2) return;
  for (const h of [st.hold, ...Object.values(st.lands || {}).map((q) => ({ ...st.hold, ...q }))]) {
    const p = h.kind === 'hangers' ? rodSection(h.hanger) : null;
    if (p && !state.profiles.some((q) => q.name.toUpperCase() === p.name.toUpperCase())) state.profiles.push(p);
  }
}
const eachHold = (st, fn) => ({ ...st, hold: fn(st.hold), ...(st.lands ? { lands: Object.fromEntries(Object.entries(st.lands).map(([k, h]) => [k, fn(h)])) } : {}) });
export function dropPicked(state, gone) {
  let n = 0;
  for (const [i, st] of (state.stairs || []).entries()) if (st.gen === 3 && st.on?.some(gone)) { n++; const { on, ...q } = st, left = on.filter((id) => !gone(id)); state.stairs[i] = left.length ? { ...q, on: left } : q; }
  for (const [i, st] of (state.stairs || []).entries()) if (st.gen === 2 && ([st.hold, ...Object.values(st.lands || {})].some((h) => h.on?.some(gone)) || jointPicks(st).some(gone))) { n++; state.stairs[i] = mapJoints(eachHold(st, (h) => (h.on ? { ...h, on: h.on.filter((id) => !gone(id)) } : h)), (id) => (gone(id) ? null : id)); }
  return n > 0;
}
export const picksOf = (st) => (st.gen === 3 ? st.on || [] : st.gen === 2 ? [...[st.hold, ...Object.values(st.lands || {})].flatMap((h) => h.on || []), ...jointPicks(st)] : []);
export const mapPicked = (st, map) => (st.gen === 3 && st.on ? { ...st, on: st.on.map(map).filter(Boolean) } : st.gen === 2 ? mapJoints(eachHold(st, (h) => (h.on ? { ...h, on: h.on.map(map).filter(Boolean) } : h)), map) : st);
export const mainKey = (st) => (st?.gen === 3 ? (st.rail?.at?.e1?.kind === 'wall' ? 're1hand1' : 're1top1') : st?.gen === 2 ? st.sides === 1 ? 'f1stringerC' : 'f1stringerL' : st?.gen ? 'f1stringerL' : 'stringerL');
export const riseOf = (st) => (st.gen === 3 ? 0 : st.gen === 2 ? st.storeys.reduce((a, q) => a + q.rise, 0) : st.rise);
export function numbered(state, st) {
  if (!(st.gen > 1)) return st; const used = new Set((state.stairs || []).filter((q) => q.gen === st.gen).map((q) => q.no)); let no = st.no;
  if (!no || used.has(no)) { no = 1; while (used.has(no)) no++; } return { ...st, no };
}
export function stairName(state, st) {
  const like = (state?.stairs || []).filter((q) => q.gen === st.gen), at = like.findIndex((q) => q.id === st.id), no = st.no || at + 1 || 1, twin = like.slice(0, Math.max(at, 0)).filter((q, i) => (q.no || i + 1) === no).length;
  return (st.gen === 3 ? 'RL-' : 'ST-') + no + (twin ? ` (${twin + 1})` : '');
}
