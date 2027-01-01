/* SPDX-License-Identifier: Apache-2.0 */
/**
 * phase-use.js — what is in a phase and what can be put in one, said the same way in the phase list, in Remove and in Properties. No DOM.
 *
 *   phaseCount(state, n)   → how many pieces phase n holds; 0 is a phase that can be removed. Members, footings, stairs, concrete elements,
 *                            bars placed by hand (a set is one), generic walls, walls of block or brick, surfaces of sheets and loose bolts count one each; a rack, platform or form counts through its members, and as one when none is left there
 *   phasedRefs(refs)       → the selected things ({ kind, id }) that have a phase of their own: a connection goes with its main member, and a
 *                            picture or a bar read from a file is in none
 *   samePhase(state, refs) → the one phase they are all in, or null
 *   countKinds(refs)       → { members, footings, stairs, rc, hand?, generic?, masonry?, covers? } for the messages
 */
const KIND = { member: 'members', footing: 'footings', stair: 'stairs', rc: 'rc', rchand: 'hand', gwall: 'generic', masonry: 'masonry', cover: 'covers' };

export function phaseCount(state, n) {
  const here = (list) => (list || []).filter((x) => (x.phase || 1) === n);
  const members = here(state.members), made = new Set(members.filter((m) => m.gen).map((m) => m.gen.split(':')[0]));
  return [members, here(state.footings), here(state.stairs), here(state.rc?.elements), here(state.rc?.placed), here(state.bolts), here(state.genericWalls), here(state.masonry), here(state.covers), here([...(state.plant || []), ...(state.gens || [])]).filter((g) => !made.has(g.id))].reduce((s, l) => s + l.length, 0);
}
export const phasedRefs = (refs) => refs.filter((r) => Object.hasOwn(KIND, r.kind));
export function samePhase(state, refs) {
  const ids = new Set(phasedRefs(refs).map((r) => r.kind + ':' + r.id)), all = new Set();
  for (const [kind, list] of [['member', state.members], ['footing', state.footings], ['stair', state.stairs], ['rc', state.rc?.elements], ['rchand', state.rc?.placed], ['gwall', state.genericWalls], ['masonry', state.masonry], ['cover', state.covers]]) for (const x of list || []) if (ids.has(kind + ':' + x.id)) all.add(x.phase || 1);
  return all.size === 1 ? [...all][0] : null;
}
export function countKinds(refs) { const c = { members: 0, footings: 0, stairs: 0, rc: 0 }; for (const r of phasedRefs(refs)) { const k = KIND[r.kind]; c[k] = (c[k] || 0) + 1; } return c; }
