/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: no words */
/**
 * conn-by.js: what a connection remembers of the rule that made it (conn-rules.js). No DOM.
 *
 *   c.by = { r: the rule's id 'l<n>', p: print, q?: print }     absent on a connection that a person or a form made; file version 65 only when there is one
 *     p   what the connection says of itself as the rule left it: its kind and its settings, not its members, the forces typed for its check, nor how long its bolts are made. Another print now: it was changed by hand.
 *         A setting of newParams that is as it is when it is not said has no part in it: a later version with one more finds the same print
 *     q   the print of what the rule asked for, where that is not the same: a mirror put the plate on the other side
 *
 *   printOf(c)            the print of a connection, or of the row of a new one
 *   isRuled(c)            a rule made it and nobody changed it since
 *   askedOf(c)            the print of what its rule asked for
 *   stamp(c, r, q)        writes c.by
 *   cleanBy(raw)          as it may be kept, or null
 *   sidesOf(c)            the settings that say on which side it is: a new print of the rule leaves them where a mirror put them
 */
import { DEFAULTS_OF, newParams, membersOf, mapExtra, templateFields } from './conn-kinds.js';
import { CHECK_KEYS, PLACE_KEYS } from './connections.js';
import { cleanSlots } from './conn-slots.js';
import { idsHash } from './ids/record.js';

const RULE = /^l\d{1,16}$/, PRINT = /^[0-9a-z]{1,12}$/;
export const ruleIdOk = (id) => typeof id === 'string' && RULE.test(id);
export const cleanBy = (x) => (x && typeof x === 'object' && ruleIdOk(x.r) && typeof x.p === 'string' && PRINT.test(x.p) ? { r: x.r, p: x.p, ...(typeof x.q === 'string' && PRINT.test(x.q) && x.q !== x.p ? { q: x.q } : {}) } : null);
export const usesBy = (s) => s.connections.some((c) => c.by);

const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => [k, sorted(v[k])])) : typeof v === 'number' ? Math.round(v * 100) / 100 + 0 : v);
export function printOf(c) {
  const params = { ...newParams(c.type), ...DEFAULTS_OF[c.type], ...c.params }; cleanSlots(c.type, params);
  for (const [k, d] of Object.entries(newParams(c.type))) if (params[k] === d) delete params[k];
  delete params.boltStd; for (const k of CHECK_KEYS) delete params[k];
  // what is beside the settings: with the place of a member among the joined ones for its number, without the connections and footings it names, and without which own connection it is (the rule says that)
  const list = membersOf(c), extra = c.extra ? { ...(mapExtra(c, { member: (id) => 'm' + (list.indexOf(id) + 1), conn: () => undefined, footing: () => undefined }) || {}) } : {}; delete extra.own; delete extra.footing; delete extra.footingAt;
  const design = templateFields(c).design;
  return idsHash(JSON.stringify(sorted([c.type, params, extra, design || {}]))).replace(/[^0-9a-z]/g, '').slice(-12);
}
export const isRuled = (c) => !!c.by && c.by.p === printOf(c);
export const askedOf = (c) => (c.by ? c.by.q || c.by.p : null);
export function stamp(c, r, q = null) { const p = printOf(c); c.by = { r, p, ...(q && q !== p ? { q } : {}) }; }

const SIDES = new Set(['brSide', 'brTabSide']);
export function sidesOf(c) {
  const p = c.params || {}, out = {};
  for (const k of Object.keys(p)) if (PLACE_KEYS.has(k) || SIDES.has(k) || (k === 'dblSides' && p[k] !== 2)) out[k] = p[k];
  return out;
}
