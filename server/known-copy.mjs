/* SPDX-License-Identifier: Apache-2.0 */
/**
 * known-copy.mjs — a copy of a project that is brought back a second time (server/). What it brought the first time is in the project already, some of it under other numbers; without this, that
 * would look like new things once more, or like changes of other people.
 *
 *   knownCopy(base, mine, joins, { user, clock, fresh }) → { base, mine, doubt: [{ q, by, at, keys }] }     joins: store.joins() of copies made from the same version, the first first      fresh(id) → a number nobody has
 *        Which join is of this copy is said by its clock (app/copy-clock.js). When it surely was: the copy gets the numbers the project has, and the base what went in, so that only what is newer is
 *        left, also what was taken out in it. When it surely was another copy, nothing: that both made the same change is no sign.
 *        When nobody can tell (a file of an older program, or two that went apart later) what is surely in the copy counts as there; and what it does not have, or has otherwise, is `doubt`: keys
 *        (keyOf) of what a person has to say, for it may have been taken out in the copy or never have been in it.
 */
import { Model } from '../app/model.js';
import { createLive } from '../app/live.js';
import { valueAt } from '../app/central-join.js';
import { memberCost } from '../app/cmp-match.js';
import { renumber, sure, numbersOf } from '../app/cmp-renumber.js';
import { membersOf } from '../app/conn-kinds.js';
import { relation } from '../app/copy-clock.js';
import { split } from '../app/state-lists.js';
import { build } from '../app/build.js';

const flat = (x) => JSON.stringify(x, (_, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]])) : v)), same = (a, b) => flat(a ?? null) === flat(b ?? null);
const at = (op) => (op.o === 'add' || op.o === 'del' ? [...op.path, '#' + op.id] : op.path);
/** What an op is about: the thing, or the setting. */
export const keyOf = (op) => { const s = split(op.path, op.o === 'add' || op.o === 'del' ? op.id : undefined); return s.id ? s.list + '/#' + s.id : op.path.join('/'); };
/** Is it the thing that was joined, maybe changed since? A number drawn at random says so by itself; with a small one, two copies may have two things under it. */
function alike(op, a, was, lost) {
  if (!a) return false; if (sure(was)) return true;
  if (op.path.length === 1 && op.path[0] === 'members') return memberCost(a, op.v)[0] < 20;
  if (op.path.length === 1 && op.path[0] === 'connections') { const p = membersOf(a).sort(), q = membersOf(op.v).sort(); return a.type === op.v.type && same(p, q) && !p.some((id) => lost.has(id)); }
  return same(a, op.v) && !(lost.size && [...lost].some((id) => JSON.stringify(a).includes('"' + id)));
}
/** The names and weld numbers that were changed when it went in. */
function renamed(state, names, map) {
  for (const n of names || []) { const x = valueAt(state, [n.list, '#' + (map.get(n.id) || n.id)]), k = n.list === 'welds' ? 'no' : 'name'; if (x && String(x[k]) === n.was) state = { ...state, [n.list]: state[n.list].map((q) => (q === x ? { ...q, [k]: k === 'no' ? Number(n.now) : n.now } : q)) }; }
  return state;
}

export function knownCopy(base, mine, joins, { user, clock = null, fresh }) {
  const doubt = []; if (!joins.length) return { base, mine, doubt };
  const m = new Model(); m.load(JSON.stringify(base)); m.state = structuredClone(base); const live = createLive(() => m); let any = false;
  const put = (ops) => { if (ops.length) { live.apply(structuredClone(ops), 'remote'); any = true; } };
  for (const j of joins) {
    const rel = relation(clock, j.w), map = new Map(Array.isArray(j.map) ? j.map : []), ops = j.ops.filter((o) => o.o !== 'g' && o.o !== 'ord'); if (rel === 'other' || !ops.length) continue;
    const cand = renamed(renumber(mine, map, { build }), j.names, map);
    if (rel === 'later') { mine = cand; put([...ops, ...(j.seen || [])]); continue; }
    // nobody can tell: thing by thing
    const back = new Map([...map].map(([a, b]) => [b, a])), lost = new Set(), hits = new Set();
    for (const list of ['members', null]) for (const o of ops) {
      if ((o.path[0] === 'members') !== (list === 'members')) continue; const a = valueAt(cand, at(o));
      if (o.o === 'add') { if (alike(o, a, back.get(o.id) || o.id, lost)) hits.add(o); else if (o.path.length === 1) lost.add(o.id); } else if (o.o === 'del' ? a === undefined : o.o === 'put' && same(a, o.x ? null : o.v)) hits.add(o);
    }
    if (rel === 'unknown' && j.u !== user && hits.size / ops.length < 0.5) { put(ops.filter((o) => (o.o === 'add' ? sure(o.id) && same(valueAt(mine, at(o)), o.v) : hits.has(o)))); continue; }   // another one's, with little in common
    const not = new Set(ops.filter((o) => o.o === 'add' && !hits.has(o)).flatMap((o) => [o.id, ...numbersOf({ [o.path[0]]: [o.v] })])), own = new Map([...map].filter(([, b]) => !not.has(b)));
    mine = renamed(renumber(mine, own, { build }), j.names, own);
    const has = numbersOf(mine), other = [...not].filter((id) => has.has(id) && !sure(id)); if (other.length) mine = renumber(mine, new Map(other.map((id) => [id, fresh(id)])), { build });   // another thing of the copy, under the number of what is not in it
    const keys = new Set(), go = []; const now = m.state;
    for (const o of ops) {
      const a = valueAt(mine, at(o)); if (o.o === 'put' && !hits.has(o) && !same(a, valueAt(now, o.path))) continue;   // a third value: asked as any other setting that both changed
      if (o.o === 'add' ? !same(a, o.v) : !hits.has(o)) keys.add(keyOf(o)); go.push(o);
    }
    put(go); if (keys.size) doubt.push({ q: j.q, by: j.by || '', at: j.at || '', keys });
  }
  if (any) base = JSON.parse(JSON.stringify(m.state));
  return { base, mine, doubt };
}
