/* SPDX-License-Identifier: Apache-2.0 */
/**
 * state-lists.js — the lists of a model that lie inside something else, or whose things are named by another field than `id`: concrete elements, loose bars and bars placed by hand, saved mesh sheets, grid lines, levels,
 * profiles. The live sharing, the shop's server and the joining of copies all go by these, so each of those things is sent, checked and joined by itself. No DOM.
 *
 *   INNER                     { list: field }      a list is said by its path: 'rc/elements', 'grids/x', 'levels'
 *   fieldOf(path)             the field that names the things of the list at this path
 *   split(path, id) → { list, id, rest }      what an op (live-state.js) is about: the list, the thing in it ('' = the list or the setting itself) and the path inside the thing
 *   listAt(state, list)       that list, or undefined
 *   withRc(s) → rc            the concrete as it is compared: a model without any has the usual settings and nothing in it, so that two people may both put the first element
 *   inOrder(s)                puts grid lines, levels and the lists of bars sent back in order, as the reader of a file does
 *   tidyRc(s)                 what an edit left of the concrete, as the model keeps it (model.js dropRcIfEmpty)
 */
import { sentOrder } from './bar-list-rec.js';
import { inSendingOrder } from './send-rec.js';
import { cleanSettingsRc } from './rc-detail.js';

export const INNER = Object.freeze({ 'rc/elements': 'id', 'rc/loose': 'id', 'rc/placed': 'id', 'rc/meshTypes': 'name', 'grids/x': 'label', 'grids/y': 'label', levels: 'name' });
export const fieldOf = (path) => { const k = path.join('/'); return Object.hasOwn(INNER, k) ? INNER[k] : k === 'profiles' ? 'name' : path.length === 3 && path[0] === 'covers' && ['trims', 'drains'].includes(path[2]) ? 'edge' : 'id'; };   // the trims and the gutters of a surface of sheets: one for each of its edges

export function split(path, id) {
  const n = Object.hasOwn(INNER, path[0] + '/' + path[1]) ? 2 : 1, list = path.slice(0, n).join('/'), own = path[n];
  if (typeof own === 'string' && own[0] === '#') return { list, id: own.slice(1), rest: path.slice(n + 1) };
  return path.length === n && id !== undefined ? { list, id: String(id), rest: [] } : { list: n === 2 && path.length === 2 ? list : path[0], id: '', rest: path.slice(1) };
}
export const listAt = (state, list) => { let v = state; for (const k of list.split('/')) v = v?.[k]; return Array.isArray(v) ? v : undefined; };

const usual = () => cleanSettingsRc({});
export const withRc = (s) => ({ ...s.rc, settings: s.rc?.settings || usual(), elements: s.rc?.elements || [], loose: s.rc?.loose || [], meshTypes: s.rc?.meshTypes || [], placed: s.rc?.placed || [] });
export function tidyRc(s) {
  const r = s.rc; if (!r) return;
  r.settings = { ...usual(), ...r.settings }; r.elements ||= []; r.loose ||= [];
  if (!r.meshTypes?.length) delete r.meshTypes; if (!r.placed?.length) delete r.placed;
  if (!r.elements.length && !r.loose.length && !r.placed && !r.touched) delete s.rc;
}
const sort = (l, k) => { if (Array.isArray(l) && l.some((x, i) => i && l[i - 1][k] > x[k])) l.sort((a, b) => a[k] - b[k]); };
export function inOrder(s) { sort(s.grids?.x, 'at'); sort(s.grids?.y, 'at'); sort(s.levels, 'z'); if (Array.isArray(s.barLists)) sentOrder(s.barLists); if (Array.isArray(s.sendings)) inSendingOrder(s.sendings); }
