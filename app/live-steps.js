/* SPDX-License-Identifier: Apache-2.0 */
/**
 * live-steps.js — an edit that arrives (live.js validate) goes into a list only by the name of a thing ('#m3'). A step by position ('0') or on the list's own 'length' would change or empty a list without
 * anything that looks at the names seeing it: who may do it, whether much is deleted, whether somebody else was there before. No window of the program sends one. No DOM.
 *
 *   intoList(state, ops) → does a path go into an array by anything but a name, in the state or in what an op before it puts there?
 */
import { fieldOf } from './state-lists.js';

export function intoList(state, ops) {
  const put = new Map(), byName = new Map();   // what the ops before this one put, by its path; the things of each list by their name
  const named = (l, path, id) => { let m = byName.get(l); if (!m) { const f = fieldOf(path); byName.set(l, m = new Map()); for (const x of l) if (x && typeof x === 'object' && !m.has(String(x[f]))) m.set(String(x[f]), x); } return m.get(id); };
  for (const op of ops) {
    if (!Array.isArray(op.path)) continue;
    let cur = state, key = '';
    for (let i = 0; i < op.path.length; i++) {
      const s = op.path[i], list = Array.isArray(cur);
      if (list && s[0] !== '#') return true;
      key += '\0' + s;
      cur = put.has(key) ? put.get(key) : list ? named(cur, op.path.slice(0, i), s.slice(1)) : cur && typeof cur === 'object' && Object.hasOwn(cur, s) ? cur[s] : undefined;
    }
    if (op.v && typeof op.v === 'object' && op.o !== 'ord') put.set(op.o === 'add' ? key + '\0#' + op.id : key, op.v);
  }
  return false;
}
