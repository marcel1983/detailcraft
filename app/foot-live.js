/* SPDX-License-Identifier: Apache-2.0 */
/**
 * foot-live.js — a footing's yield stress (footing.fy, foot-rec.js) in a live session (live.js). No DOM.
 *
 * fy is stored with the first of the keys that need it and gone with the last. Edits are sent key by key, so when one person turns the laps on while another takes
 * the last pedestal away, neither edit says it all. So: no edit takes fy away; one that puts any of the keys goes with the fy it was made with, `d`: only for a
 * footing that has none by then; and after the ops each footing they touch has fy when it needs one, and not when it does not. Everybody comes out with the same.
 *
 *   fyOps(ops, to, from) → ops        the ops from the state `from` to `to`, sent that way (from: null when it is not at hand)
 *   isFyDefault(op) → boolean         an op of that kind: no change of fy, so it stands in nobody's way
 *   fyKept(state, ops) → state        after `ops` were put on it
 */
import { usesMore, FY } from './foot-rec.js';

const KEYS = new Set(['lap', 'upper', 'more', 'peds', 'band']);
const inFooting = (op) => op.o === 'put' && Array.isArray(op.path) && op.path.length === 3 && op.path[0] === 'footings' && op.path[1][0] === '#';
const isFy = (op) => inFooting(op) && op.path[2] === 'fy', idOf = (op) => op.path[1].slice(1);
const fyIn = (state, id) => state?.footings?.find((f) => f.id === id)?.fy;

export const isFyDefault = (op) => !!op.d && isFy(op);

export function fyOps(ops, to, from = null) {
  if (!ops.some(inFooting)) return ops;
  const put = new Set(ops.filter((o) => inFooting(o) && !o.x && KEYS.has(o.path[2])).map(idOf)), said = new Set(), out = [];
  for (const o of ops) {
    if (!isFy(o)) out.push(o);
    else if (!o.x && !(from && put.has(idOf(o)) && fyIn(from, idOf(o)) === undefined)) { out.push(o); said.add(idOf(o)); }   // fy typed anew
  }
  for (const id of put) if (!said.has(id) && fyIn(to, id) !== undefined) out.push({ o: 'put', path: ['footings', '#' + id, 'fy'], v: fyIn(to, id), d: 1 });
  return out;
}

export function fyKept(state, ops) {
  const list = ops.filter(inFooting); if (!list.length || !Array.isArray(state.footings)) return state;
  for (const o of list) {
    const f = state.footings.find((x) => x && x.id === idOf(o)); if (!f) continue;
    if (!usesMore(f)) delete f.fy; else if (f.fy === undefined) f.fy = list.find((q) => isFyDefault(q) && idOf(q) === f.id)?.v ?? FY;
  }
  return state;
}
