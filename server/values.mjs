/* SPDX-License-Identifier: Apache-2.0 */
/**
 * values.mjs — every setting that an edit changes in one thing, one by one, with its value before and after: for somebody who has to say yes to it (requests.mjs), where naming.mjs describe gives the few that fit in a line of a
 * history. A joint's measures come as one piece of the file; here each is told by itself, by the name its form has.
 *
 *   settings(op, before, x) → [{ field, from, to, word? } or { field, part: 'add' | 'del', what }]      op: a step in x, a thing of the list `before` has it in (a state). word: a key of the language files, when the field has a name of its own there. part: one of several in it comes or goes (a hole, a bar), what: its figures
 *   all(list, a, b, x) → the same for a thing that is put in the place of another
 */
import { valueAt } from '../app/central-join.js';
import { split } from '../app/state-lists.js';
import { allParams, laterParams } from '../app/conn-kinds.js';
import { paramKey } from '../app/connections.js';
import { fieldKey } from '../app/cmp-words.js';

const DEEP = 6, LONG = 120, obj = (v) => v && typeof v === 'object' && !Array.isArray(v), text = (v) => JSON.stringify(v ?? null), same = (a, b) => a === b || text(a) === text(b);
/** A value small enough to be read in a line, or undefined. */
const small = (v) => (v === undefined || v === null ? null : typeof v === 'string' ? (v.length > LONG ? v.slice(0, LONG - 1) + '…' : v) : typeof v !== 'object' ? v : Array.isArray(v) && v.length <= 6 && v.every((x) => typeof x === 'number' || typeof x === 'string') ? v : undefined);
/** One of several that comes or goes, with all its figures in one text. */
const part = (field, v, how) => ({ field, part: how, what: whole(v) || '' }), whole = (v) => (obj(v) ? Object.entries(v).filter(([k, x]) => k !== 'id' && small(x) !== undefined && x !== null && x !== '').map(([k, x]) => k + ' ' + (Array.isArray(x) ? x.join('; ') : x)).join(', ').slice(0, LONG) : small(v) ?? null);
function leaves(field, a, b, put, deep = 0) {
  if (same(a, b)) return; const from = small(a), to = small(b); if (from !== undefined && to !== undefined && !(from === to && typeof from === 'string')) return put({ field, from, to });
  if (deep < DEEP) {
    if ((obj(a) || a === undefined || a === null) && (obj(b) || b === undefined || b === null)) { for (const k of new Set([...Object.keys(a || {}), ...Object.keys(b || {})])) leaves(field ? field + '.' + k : k, a?.[k], b?.[k], put, deep + 1); return; }
    if (Array.isArray(a ?? []) && Array.isArray(b ?? []) && [...a || [], ...b || []].every(obj)) {   // things in it with a number of their own, or by their order
      const by = (l) => new Map((l || []).map((x, i) => [String(x.id ?? i), x])), A = by(a), B = by(b); for (const k of new Set([...A.keys(), ...B.keys()])) if (A.has(k) && B.has(k)) leaves(field, A.get(k), B.get(k), put, deep + 1); else put(part(field, A.get(k) ?? B.get(k), A.has(k) ? 'del' : 'add')); return;
    }
  }
  put({ field });
}
function named(list, x, f) {
  const word = list === 'connections' && f.field.startsWith('params.') ? paramKey(x?.type, f.field.slice(7)) : list === 'rc/elements' && x?.kind === 'wall' && f.field === 'rise' ? 'cmp.f.rise' : fieldKey(list, f.field); if (word) f.word = word; if (list === 'members' && f.part) f.what = '';   // of a member it is said by what is made
 
  if (list === 'connections' && f.field.startsWith('params.') && x) for (const k of ['from', 'to']) if (f[k] === null) f[k] = small({ ...laterParams(x.type), ...allParams({ type: x.type }) }[f.field.slice(7)]) ?? null;   // what it is when the file does not say it
  return f;
}
export const all = (list, a, b, x) => { const out = []; leaves('', a, b, (f) => { if (f.field && f.field !== 'id') out.push(named(list, x, f)); }); return out; };
export function settings(op, before, x) {
  const { list, rest } = split(op.path, op.o === 'add' || op.o === 'del' ? op.id : undefined), field = rest.filter((s) => s[0] !== '#').join('.'), out = [], put = (f) => out.push(named(list, x, f));
  if (op.o === 'put') leaves(field, valueAt(before, op.path), op.x ? undefined : op.v, put); else if (op.o !== 'ord') put(part(field, op.o === 'add' ? op.v : valueAt(before, [...op.path, '#' + op.id]), op.o));
  return out;
}
