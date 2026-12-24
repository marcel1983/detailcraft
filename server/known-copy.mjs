/* SPDX-License-Identifier: Apache-2.0 */
/**
 * known-copy.mjs — a copy of a project that is brought back a second time (server/). What it brought the first time is in the project already, some of it under other numbers; without this, that
 * would look like new things once more, or like changes of other people.
 *
 *   knownCopy(base, mine, joins, userId) → { base, mine }     joins: store.joins() of copies made from the same version, the first first
 *        A join is of this copy when most of what it brought is in it: half for the same person, nearly all for another (two people may each have a copy of one version). Then the copy gets the
 *        numbers the project has, and the base what went in, so that only what is newer is left. Of any other join only what is surely the same in this copy counts as there already.
 */
import { Model } from '../app/model.js';
import { createLive } from '../app/live.js';
import { valueAt } from '../app/central-join.js';
import { memberCost } from '../app/cmp-match.js';
import { renumber, sure } from '../app/cmp-renumber.js';
import { build } from '../app/build.js';

const flat = (x) => JSON.stringify(x, (_, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]])) : v)), same = (a, b) => flat(a) === flat(b);
/** Is it the thing that was joined, maybe changed since? A number drawn at random says so by itself; with a small one, two copies may have two things under it. */
function alike(op, a, was) {
  if (!a) return false; if (sure(was) || same(a, op.v)) return true;
  return op.path[0] === 'members' && op.path.length === 1 && memberCost(a, op.v)[0] < 20;
}
const inIt = (state, op, back) => (op.o === 'add' ? alike(op, valueAt(state, [...op.path, '#' + op.id]), back.get(op.id) || op.id) : op.o === 'del' ? valueAt(state, [...op.path, '#' + op.id]) === undefined : op.o === 'put' ? same(valueAt(state, op.path) ?? null, op.x ? null : op.v) : false);

export function knownCopy(base, mine, joins, userId) {
  if (!joins.length) return { base, mine };
  const m = new Model(); m.load(JSON.stringify(base)); m.state = structuredClone(base); const live = createLive(() => m); let any = false;
  for (const j of joins) {
    const map = new Map(Array.isArray(j.map) ? j.map : []), cand = renumber(mine, map, { build }), back = new Map([...map].map(([a, b]) => [b, a])), ops = j.ops.filter((o) => o.o !== 'g' && o.o !== 'ord'), hits = ops.filter((o) => inIt(cand, o, back));
    if (!hits.length) continue;
    if (hits.length / ops.length >= (j.u === userId ? 0.5 : 0.9)) {
      mine = cand; live.apply(structuredClone(ops), 'remote'); any = true;
      for (const n of j.names || []) { const x = valueAt(mine, [n.list, '#' + (map.get(n.id) || n.id)]), k = n.list === 'welds' ? 'no' : 'name'; if (x && String(x[k]) === n.was) { mine = { ...mine, [n.list]: mine[n.list].map((q) => (q === x ? { ...q, [k]: k === 'no' ? Number(n.now) : n.now } : q)) }; } }
    } else { const l = ops.filter((o) => o.o === 'add' ? sure(o.id) && same(valueAt(mine, [...o.path, '#' + o.id]), o.v) : inIt(mine, o, back)); if (l.length) { live.apply(structuredClone(l), 'remote'); any = true; } }
  }
  if (any) base = JSON.parse(JSON.stringify(m.state));
  return { base, mine };
}
