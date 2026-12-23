/* SPDX-License-Identifier: Apache-2.0 */
/**
 * own-carry.js — the connections of the user's that joints take along to another model: by copy and paste, or from a list or a file. No DOM.
 *
 *   carryOwns(state, conns) → [definition]           what the joints `conns` are made with
 *   bringOwns(tx, list, conns) → Map old id → id     puts them in the model (inside model.change), with what is there already used again:
 *     the same one (what it says is the same) is not added twice; one with a name the model has for something else comes in as "Name (2)". Only those
 *     that `conns` use, when given. A definition the model has no room for throws; one that is not in the list is looked for in the model (a paste in the same model)
 */
import { sameOwn, OWN_MOST } from './own-def.js';

export function carryOwns(state, conns) {
  const ids = new Set(conns.map((c) => c.extra?.own).filter(Boolean));
  return (state.ownConns || []).filter((d) => ids.has(d.id));
}
export function freeName(name, list) {
  const has = new Set(list.map((d) => d.name.toLowerCase())); if (!has.has(name.toLowerCase())) return name;
  for (let n = 2; ; n++) { const end = ' (' + n + ')', v = name.slice(0, OWN_MOST.name - end.length).trim() + end; if (!has.has(v.toLowerCase())) return v; }
}
export const ownOf = (state, c) => (state.ownConns || []).find((d) => d.id === c?.extra?.own) || null;
const plain = ({ name, ...d }) => d;
export function bringOwns(tx, list = [], conns = null) {
  const out = new Map(), used = conns && new Set(conns.map((c) => c.extra?.own).filter(Boolean));
  for (const d of list || []) {
    if (used && !used.has(d.id)) continue;
    const mine = tx.s.ownConns || [], had = mine.find((x) => sameOwn(x, d)) || mine.find((x) => x.uid === d.uid && sameOwn(plain(x), plain(d)));
    out.set(d.id, had ? had.id : tx.putOwn({ ...d, name: freeName(d.name, mine), ...(mine.some((x) => x.uid === d.uid) ? { uid: undefined } : {}) }));
  }
  return out;
}
