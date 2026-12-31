/* SPDX-License-Identifier: Apache-2.0 */
/**
 * central-join.js — a copy that was worked on somewhere else, brought back to the project it was taken from (server/). No DOM.
 *
 * `base` is the model as it was when the copy was taken, `mine` the copy as it is now, `theirs` the project as it is now. What only the copy changed goes in; what only the project changed stays;
 * where both changed the same setting to something else, or one changed what the other deleted, a person decides.
 *
 *   joinPlan(base, mine, theirs) → { groups: [{ key, ops }], clashes: [{ id, why, what, field, mine, theirs, ops }], same, names: [{ list, id, was, now }] }
 *        a group: what the copy did to one thing. why: 'both' the same setting · 'gone' the project deleted it · 'changed' the copy deleted it and the project changed it · 'twice' two new things
 *        with one name (a kept mark, a level, a drawing's settings, a joint of the same pieces; what has only the same number was given another one before: cmp-renumber.js) · 'status' the copy and the project both said something of the same pieces in the shop, and it matters who said it last (cmp-made.js): the copy's word for those pieces goes in,
 *        and counts last, or is left out; its other pieces go in anyway. ops: what puts the copy's side in, or null when that cannot be done. what: { list, id, type, profile, name }. same: how many things both did alike
 *        'truck' the same pieces left on a load of the copy and on another one of the project: they go off the list of one of the two. names: loads, lots and bundles of the copy whose name the project has
 *        already: they get another one, and so do nestings of plates that have no sheet cut
 *        the parts of a wall that was divided are one group, or one question: one of them alone would stand in the wall that is still whole. Of a generic wall divided in both, the answer 'mine' takes the project's parts out, also when the project took out the first of them
 *   settle(groups, check, { limit, first }) → { ops, taken, refused: [{ key, why }] }   the groups that go in together: check(ops) → a reason or null, of these ops all at once. One that does not
 *        fit (its member is gone, it is another phase, …) is left out and named; the others still go in. first(groups) → { stay, refused }: what can be said of each without the whole check (central-quick.js)
 */
import { stepsBetween, WALL_SHAPE } from './live.js';
import { geoOf, sOf, alongside } from './gwall.js';
import { fieldOf, split } from './state-lists.js';
import { isFyDefault } from './foot-live.js';
import { disagree } from './cmp-made.js';
import { crossed, leftOn, without, marksOn, freeName, named, mayName } from './load-twice.js';

const same = (a, b) => (a === undefined || b === undefined ? a === b : JSON.stringify(sorted(a)) === JSON.stringify(sorted(b)));
const sorted = (x) => (Array.isArray(x) ? x.map(sorted) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, sorted(x[k])])) : x);
/**
 * What is at a path ('#<id>' is the item of a list), or undefined. `seen` (a Map: list → its items by id, the first of each) is for who asks a lot of states that stay as
 * they are: each list is gone through once.
 */
export function valueAt(state, path, seen = null) {
  const item = (l, field, id) => { let by = seen?.get(l); if (seen && !by) { seen.set(l, by = new Map()); for (const x of l) { const k = String(x?.[field]); if (!by.has(k)) by.set(k, x); } } return by ? by.get(id) : l.find((x) => String(x?.[field]) === id); };
  let v = state;
  for (let i = 0; i < path.length; i++) {
    if (v === undefined || v === null) return undefined;
    v = path[i][0] === '#' ? (Array.isArray(v) ? item(v, fieldOf(path.slice(0, i)), path[i].slice(1)) : undefined) : Object.hasOwn(Object(v), path[i]) ? v[path[i]] : undefined;
  }
  return v;
}
const whatIs = (path, x) => { const { list, id } = split(path); return { list, id, ...(x && typeof x === 'object' ? Object.fromEntries(['type', 'profile', 'name', 'kind', 'title', 'sheet', 'text', 'label'].filter((k) => typeof x[k] === 'string' && x[k]).map((k) => [k, x[k].slice(0, 60)])) : {}) }; };

export function joinPlan(base, mine, theirs) {
  const seen = new Map(), look = (state, path) => valueAt(state, path, seen);
  const nos = new Set((theirs.welds || []).map((w) => w.no)), groups = new Map(), clashes = new Map(), names = [], trucks = new Map();
  let alike = 0;
  const into = (path, id, op) => { const q = split(path, id), key = q.list + '/' + (q.id && '#' + q.id); (groups.get(key) || groups.set(key, { key, ops: [] }).get(key)).ops.push(op); };
  const clash = (c) => { if (!clashes.has(c.id)) clashes.set(c.id, c); };
  const had = new Set((base.prodLog || []).map((e) => e.id)), logOf = (s) => (s.prodLog || []).filter((e) => !had.has(e.id)), inT = new Set((theirs.prodLog || []).map((e) => e.id)), inM = new Set((mine.prodLog || []).map((e) => e.id));
  const unsure = new Map(disagree(base.prodLog || [], logOf(mine).filter((e) => !inT.has(e.id)), logOf(theirs).filter((e) => !inM.has(e.id))).map((p) => [p.id, p]));
  // pieces that both sent, each on another load
  const had0 = new Map((base.loads || []).map((l) => [l.id, leftOn(l)]));
  for (const q of crossed(mine, theirs)) { const ids = q.ids.filter((id) => !had0.get(q.m.id)?.has(id) && !had0.get(q.t.id)?.has(id)); if (ids.length) (trucks.get(q.m.id) || trucks.set(q.m.id, { load: q.m, on: [] }).get(q.m.id)).on.push({ load: q.t, ids }); }
  for (const x of trucks.values()) x.rest = without(x.load, x.on.flatMap((o) => o.ids));
  const inBase = (l, id) => (base[l] || []).find((x) => x.id === id), taken = (l, id) => (theirs[l] || []).filter((x) => x.id !== id).map((x) => x.name), fresh = (list, id, name) => { const has = new Set(taken(list, id).map((s) => s.toLowerCase())); if (!has.has(String(name).toLowerCase())) return name; const now = freeName(name, [...has]); names.push({ list, id, was: name, now }); return now; };
  for (let op of stepsBetween(base, mine)) {
    if (isFyDefault(op)) {   // a footing's fy goes along with what needs it, wherever that went; it asks for nothing itself
      const own = op.path.slice(0, 2).join('/'); groups.get(own)?.ops.push(op);
      for (const c of clashes.values()) if (c.id.startsWith('both:' + own + '/')) c.ops.push(op);
      continue;
    }
    if (['lots', 'bundles', 'loads', 'plateNests', 'reportFormats'].includes(op.path[0])) {
      if (op.o === 'add' && op.path.length === 1 && !inBase(op.path[0], op.id) && !look(theirs, [op.path[0], '#' + op.id])) op = { ...op, v: mayName(op.path[0], op.v) ? named(op.path[0], op.v, fresh(op.path[0], op.id, op.v.name)) : op.v }; else if (op.o === 'put' && op.path.length === 3 && op.path[2] === 'name') op = { ...op, v: fresh(op.path[0], op.path[1].slice(1), op.v) };
      const x = op.path[0] === 'loads' && trucks.get(op.o === 'add' ? op.id : op.path[1]?.slice(1));
      if (x) {   // it goes in without those pieces, unless a person says that they left on it
        const at = ['loads', '#' + x.load.id], off = x.on.flatMap((o) => { const l = without(o.load, o.ids), p = ['loads', '#' + o.load.id]; return l ? [{ o: 'put', path: [...p, 'items'], v: l.items }, { o: 'put', path: [...p, 'snap'], v: l.snap }] : [{ o: 'del', path: ['loads'], id: o.load.id }]; }), id = 'truck:loads/#' + x.load.id, c = clashes.get(id) || { id, why: 'truck', what: { list: 'loads', id: x.load.id, name: x.load.name, n: x.on.reduce((s, o) => s + o.ids.length, 0) }, field: '', mine: { load: x.load.name, d: x.load.sent?.d || '', marks: marksOn(x.load, x.on.flatMap((o) => o.ids)) }, theirs: x.on.map((o) => ({ load: o.load.name, d: o.load.sent?.d || '' })), ops: off };
        clash(c); const whole = op; if (op.o === 'add') { if (x.rest) { into(op.path, op.id, { ...op, v: { ...x.rest, name: op.v.name } }); c.ops = [...off, { o: 'put', path: [...at, 'items'], v: x.load.items }, { o: 'put', path: [...at, 'snap'], v: x.load.snap }]; } else c.ops = [...off, whole]; continue; }
        if (['snap', 'items'].includes(op.path[2]) && op.path.length === 3) { if (x.rest) { into(op.path, undefined, { ...op, v: x.rest[op.path[2]] }); c.ops = [...c.ops, op]; } else c.ops = [...c.ops, op]; continue; } if (!x.rest && ['sent', 'got'].includes(op.path[2])) { c.ops = [...c.ops, op]; continue; }
      }
    }
    if (op.o === 'add' && op.path.length === 1 && op.path[0] === 'prodLog' && !inT.has(op.id) && [...op.v.ids, ...(op.v.to || [])].some((id) => unsure.has(id))) {
      const rest = op.v.to ? [] : op.v.ids.filter((id) => !unsure.has(id)), e = op.v, own = rest.length && rest.length < e.ids.length; if (own) into(op.path, op.id, { ...op, v: { ...e, ids: rest } });
      clash({ id: 'status:prodLog/#' + op.id, why: 'status', what: { list: 'prodLog', id: op.id, name: e.m, n: own ? e.ids.length - rest.length : e.ids.length }, field: '', mine: { k: e.k, st: e.st }, theirs: unsure.get(e.ids.find((id) => unsure.has(id)) || e.to?.find((id) => unsure.has(id)))?.theirs || [], ops: [own ? { o: 'put', path: ['prodLog', '#' + op.id, 'ids'], v: e.ids } : op] }); continue;
    }
    if (op.o === 'ord' || op.path[0] === 'uid') continue;   // the project keeps its order
    const at = op.o === 'add' || op.o === 'del' ? [...op.path, '#' + op.id] : op.path;
    // is it inside something the project does not have any more?
    const cut = at.findIndex((s, i) => s[0] === '#' && (i < at.length - 1) && look(base, at.slice(0, i + 1)) !== undefined && look(theirs, at.slice(0, i + 1)) === undefined);
    if (cut >= 0) { const p = at.slice(0, cut + 1), x = look(mine, p); clash({ id: 'gone:' + p.join('/'), why: 'gone', what: whatIs(p, x), field: '', mine: null, theirs: null, ops: [{ o: 'add', path: p.slice(0, -1), id: p.at(-1).slice(1), v: x }] }); continue; }
    const t = look(theirs, at), b = look(base, at), m = look(mine, at);
    if (same(t, m)) { alike++; continue; }
    if (at[0] === 'genericWalls' && at.length === 3 && same(m, b)) continue;   // the copy did not change it: it only came along with the rest of the wall (live.js wholeWalls)
    if (op.o === 'add' && t !== undefined) {
      if (at[0] === 'keptMarks' && t.s === m.s) { const ids = [...new Set([...t.ids, ...m.ids])], o = [...new Set([...(t.o || []), ...(m.o || [])])]; into(at, undefined, { o: 'put', path: [...at, 'ids'], v: ids }); if (o.length > (t.o || []).length) into(at, undefined, { o: 'put', path: [...at, 'o'], v: o }); continue; }   // the same form under the same mark, kept in both: of the pieces of both
      clash({ id: 'twice:' + at.join('/'), why: 'twice', what: whatIs(at, m), field: '', mine: null, theirs: null, ops: [{ o: 'del', path: op.path, id: op.id }, op] }); continue;
    }
    if (op.o === 'add' && at[0] === 'welds' && at.length === 2 && op.v.no) { if (nos.has(op.v.no)) { const no = 1 + Math.max(...nos); names.push({ list: 'welds', id: op.id, was: String(op.v.no), now: String(no) }); op = { ...op, v: { ...op.v, no } }; } nos.add(op.v.no); }
    if (op.o === 'del' && !same(t, b)) { clash({ id: 'changed:' + at.join('/'), why: 'changed', what: whatIs(at, b), field: '', mine: null, theirs: null, ops: [op] }); continue; }
    if (op.o !== 'add' && op.o !== 'del' && !same(t, b)) { const q = split(at), item = q.id ? look(theirs, at.slice(0, at.length - q.rest.length)) : null; clash({ id: 'both:' + at.join('/'), why: 'both', what: whatIs(at, item), field: q.rest.join('.'), mine: m ?? null, theirs: t ?? null, ops: [op] }); continue; }
    into(op.path, op.o === 'add' || op.o === 'del' ? op.id : undefined, op);
  }
  for (const kind of WALLS) together(base, mine, groups, clashes, kind);
  partsOf(base, mine, theirs, clashes);
  return { groups: [...groups.values()].filter((g) => g.ops.length), clashes: [...clashes.values()], same: alike, names };
}

/** Is wall w all in the place of wall v: on its line, between its ends, and not in another storey. */
function within(w, v) {
  const x = v.b[0] - v.a[0], y = v.b[1] - v.a[1], l = Math.hypot(x, y); if (!(l > 0) || w.z0 >= v.z1 || w.z1 <= v.z0) return false;
  return [w.a, w.b].every((p) => { const s = ((p[0] - v.a[0]) * x + (p[1] - v.a[1]) * y) / l, n = ((p[1] - v.a[1]) * x - (p[0] - v.a[0]) * y) / l; return s > -1 && s < l + 1 && Math.abs(n) < 1; });
}
/** The same of generic walls, whose line can be an arc. */
function withinLine(w, v) {
  if (w.z0 >= v.z1 || w.z1 <= v.z0 || !w.rise !== !v.rise) return false;
  const { side, ...line } = v, L = geoOf(line).L; return [w.a, w.b].every((p) => { const { s, off } = sOf(line, p); return s > -1 && s < L + 1 && Math.abs(off) < 1; });
}
const WALLS = [{ at: 'rc/elements/#', shape: ['a', 'b', 'tops', 'z0', 'z1'], of: (s) => (s.rc?.elements || []).filter((e) => e.kind === 'wall' && e.a && e.b), within }, { at: 'genericWalls/#', shape: WALL_SHAPE, of: (s) => (s.genericWalls || []).filter((w) => w.a && w.b), within: withinLine }];
/** A wall that the copy made shorter or took out, and the walls it put in its place; and the other way round, a wall made longer over those taken out (a division taken back, take-back.mjs). */
function together(base, mine, groups, clashes, { at: AT, shape: SHAPE, of: list, within }) {
  const walls = (s) => new Map(list(s).map((e) => [e.id, e])), was = walls(base), now = walls(mine), deep = AT.split('/').length + 1;
  const parts = (some, others, op) => { const whole = [...others].filter(([id, v]) => { const w = some.get(id); return !w || !within(v, w); }); return !whole.length ? [] : [...some].filter(([id]) => !others.has(id) && groups.get(AT + id)?.ops.some((o) => o.o === op)).map(([id, w]) => [id, whole.find(([, v]) => within(w, v))?.[0]]).filter(([, of]) => of); };
  for (const [id, of] of [...parts(now, was, 'add'), ...parts(was, now, 'del')]) {
    const own = groups.get(AT + of), shape = (o) => o.o === 'put' && o.path.length === deep && SHAPE.includes(o.path[deep - 1]);
    const asked = [...clashes.values()].filter((c) => c.ops && (['gone:', 'changed:'].some((k) => c.id === k + AT + of) || SHAPE.some((k) => c.id === 'both:' + AT + of + '/' + k)));
    if (!asked.length && !own) continue;
    const to = asked[0] || own;
    if (asked.length) {   // one answer for all of its shape: the copy's wall with its parts, or the project's
      for (const c of asked.slice(1)) { to.ops.push(...c.ops); clashes.delete(c.id); }
      if (own) { to.ops.push(...own.ops.filter(shape)); own.ops = own.ops.filter((o) => !shape(o)); }
      to.ops = to.ops.map(({ if: made, ...o }) => o);   // it is said: no more to be looked at
    }
    const part = groups.get(AT + id); to.ops.push(...part.ops); part.ops = [];
    for (const g of groups.values()) if (g.key.startsWith('rc/placed/#')) { const host = g.ops.filter((o) => o.o === 'put' && o.path[3] === 'host' && o.v === id); if (host.length) { to.ops.push(...host); g.ops = g.ops.filter((o) => !host.includes(o)); } }   // bars placed by hand that stand in that part
  }
}

/** A generic wall that the project divided, and the copy divided too or gave another length: with the copy's wall, the parts that the project made of it and that would stand in the copy's go out.
 *  The first part has the wall's own id: when the project took that one out, what is asked is whether the wall comes back, and the other parts are still there (a new wall as long as the old one is no part). */
function partsOf(base, mine, theirs, clashes) {
  for (const c of clashes.values()) {
    const [, why, id] = /^(both|gone):genericWalls\/#([^/]+)(?:\/|$)/.exec(c.id) || []; if (!id || !c.ops || (why === 'both' && !c.ops.some((o) => o.o === 'put' && o.path[2] === 'b'))) continue;
    const at = (s, k) => s.genericWalls?.find((w) => w.id === k), was = at(base, id), now = at(mine, id), left = at(theirs, id); if (!was || !now || (why === 'both' ? !left || withinLine(was, left) : left)) continue;
    const own = [now, ...c.ops.filter((o) => o.o === 'add' && o.path[0] === 'genericWalls').map((o) => o.v)];
    for (const w of theirs.genericWalls) if (!at(base, w.id) && !at(mine, w.id) && withinLine(w, was) && (left ? !alongside(w, left) : geoOf(w).L < geoOf(was).L - 1) && own.some((q) => alongside(q, w))) c.ops.unshift({ o: 'del', path: ['genericWalls'], id: w.id });
  }
}

const FIRST = ['phases', 'profiles', 'grids/x', 'grids/y', 'levels', 'ownConns', 'moreGrids', 'workPlanes', 'gens', 'plant', 'members', 'footings', 'stairs', 'connections', 'bolts', 'welds', 'edgeWelds', 'rc/elements', 'genericWalls', 'dappedEnds', 'corbels'];
/** What others stand on goes in first, and out last. */
const rank = (g) => { const i = FIRST.indexOf(g.key.replace(/\/(#.*)?$/, '')), at = i < 0 ? FIRST.length : i; return g.ops.some((o) => o.o === 'del' && o.path.length === 1) ? 1000 - at : at; };

export function settle(list, check, { limit = 600, first = null } = {}) {
  const { stay: groups, refused: early } = first ? first(list) : { stay: list, refused: [] }, taken = [], refused = [...early];
  let ops = [], left = limit;
  const go = (list) => {
    if (!list.length) return;
    if (left-- <= 0) { refused.push(...list.map((g) => ({ key: g.key, why: 'many' }))); return; }
    const next = [...ops, ...list.flatMap((g) => g.ops)], why = check(next);
    if (!why) { ops = next; taken.push(...list); return; }
    if (list.length === 1) { refused.push({ key: list[0].key, why }); return; }
    const half = list.length >> 1;
    go(list.slice(0, half)); go(list.slice(half));
  };
  go([...groups].sort((a, b) => rank(a) - rank(b)));
  return { ops, taken, refused };
}
