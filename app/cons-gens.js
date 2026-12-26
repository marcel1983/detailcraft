/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cons-gens.js — the room for the wrench at the bolts no connection made: those of a frame or another generator, of a stair, and the ones put in by hand. No DOM.
 *
 *   looseJoints({ state, built, marks }) → a generator that stops once in between; what it returns:
 *     { joints: [{ key, pieces, joined, place, bolts, about }], out: [bolt] }
 *     joints  those of bolt-joints.js that have no connection. bolts: a loose bolt has no grip in what is built, so it comes as a copy whose grip goes from its head to the far face of the last
 *             piece it goes through (a head off the steel counts); `built` stays as it is. about: the first bolt and the pieces it joins, for Problems
 *     out     the loose bolts through one piece or none: where their nut goes is not known, so they are not looked at. With those of the joints they are all of them
 *   alikeLines(found) → the same, one line for those that are alike: { ...the first, n, all, k: how many joints, free: the least, where: in words }
 *     found: [{ joint, side?, part, n, free, ... }]; alike: the same marks, the same side, the same mark in the way
 */
import { t } from './i18n.js';
import { boltedHoles } from './bolt-limits.js';
import { jointPlaces, levelText } from './site-bolts.js';

const own = (b) => b.kind === 'BOLT' && !b.conn && b.head && b.axis;
export const someLoose = (built) => built.bolts.some(own);

export function* looseJoints({ state, built, marks }) {
  const plies = new Map();   // bolt → { parts, far }
  const some = { ...built, bolts: built.bolts.filter(own) }, holes = boltedHoles(some, own); yield;
  for (const { part, bolt, along, t: thick } of holes) { const q = plies.get(bolt) || { parts: new Set(), far: 0 }; q.parts.add(part.id); q.far = Math.max(q.far, along + thick / 2); plies.set(bolt, q); }
  const joints = [], out = [], members = new Set(state.members.map((m) => m.id));
  for (const g of jointPlaces({ state, built: some, marks }, holes).list) {
    const bolts = [];
    for (const b of g.bolts) { const q = plies.get(b); if (b.grip > 0) bolts.push(b); else if (q?.parts.size > 1) bolts.push({ ...b, grip: q.far }); else out.push(b); }
    if (!bolts.length) continue;
    const b = bolts[0], ref = b.loose ? { kind: 'bolt', id: b.loose } : b.stair ? { kind: 'stair', id: b.stair } : null;
    joints.push({ key: g.key, pieces: g.pieces, joined: g.joined, place: g.place + ', ' + (g.level ?? t('sbolt.high', { z: levelText(g) }).toLowerCase()), bolts, about: [ref, ...g.pieces.filter((id) => members.has(id)).slice(0, 2).map((id) => ({ kind: 'member', id }))].filter(Boolean) });
  }
  return { joints, out };
}

const SHOWN = 3;
export function alikeLines(found, markOf) {
  const by = new Map();
  for (const f of found) {
    const mark = f.part ? markOf(f.part) : '', key = [f.joint.joined, f.joint.bolts[0].d, f.side || '', mark].join('|'), had = by.get(key);
    if (!had) by.set(key, { ...f, mark, all: f.joint.bolts.length, places: [f.joint.place], keys: new Set([f.joint.key]) });
    else { had.n += f.n; had.free = Math.min(had.free, f.free); if (!had.keys.has(f.joint.key)) { had.keys.add(f.joint.key); had.places.push(f.joint.place); had.all += f.joint.bolts.length; } }
  }
  return [...by.values()].map((l) => { const at = [...new Set(l.places)], k = l.keys.size; return { ...l, k, where: at.slice(0, SHOWN).join('; ') + (at.length > SHOWN ? '; …' : '') }; });
}
