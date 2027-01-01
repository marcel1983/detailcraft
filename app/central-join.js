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
 *        the parts of a wall or a concrete column that was divided are one group, or one question: one of them alone would stand in the wall that is still whole. Of a wall divided in both, the answer 'mine' takes the project's parts out, also when the project took out the first of them; the bars placed by hand on it go to the part they stand in, whichever wall it is
 *        a generic wall or one of pieces that both changed is one question when its line from one side and its openings from the other are no wall together
 *   settle(groups, check, { limit, first }) → { ops, taken, refused: [{ key, why }] }   the groups that go in together: check(ops) → a reason or null, of these ops all at once. One that does not
 *        fit (its member is gone, it is another phase, …) is left out and named; the others still go in. first(groups) → { stay, refused }: what can be said of each without the whole check (central-quick.js)
 */
import { stepsBetween, holderOf, WALL_SHAPE, MASONRY_SHAPE } from './live.js';
import { geoOf, sOf, alongside, checkGeneric } from './gwall.js';
import { checkMasonry } from './mas/mas-rec.js';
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
    const arc = at[1] === 'elements' && at.length === 4 && lineApart(...[base, mine, theirs].map((s) => look(s, at.slice(0, 3))));
    if ((((at[0] === 'genericWalls' || at[0] === 'masonry') && at.length === 3) || arc) && same(m, b)) continue;   // the copy did not change it: it only came along with the rest of the wall (live.js wholeWalls, wholeArcs)
    if (arc && ['a', 'b', 'rise'].includes(at[3])) {
      if (arc === 'both') { const id = 'both:' + at.slice(0, 3).join('/') + '/rise', w = look(mine, at.slice(0, 3)), { if: made, ...plain } = op; if (clashes.has(id)) clashes.get(id).ops.push(plain); else clash({ id, why: 'both', what: whatIs(at, w), field: 'rise', mine: w.rise ?? null, theirs: look(theirs, at.slice(0, 3)).rise ?? null, ops: [plain] }); continue; }
      op = at[3] === 'rise' ? (({ if: made, ...o }) => o)(op) : { ...op, if: { ...op.if, was: { ...op.if?.was, rise: look(theirs, at.slice(0, 3))?.rise } } };   // looked at here: only one of them changed its curve or its length
    }
    if (op.o === 'add' && t !== undefined) {
      if (at[0] === 'keptMarks' && t.s === m.s) { const ids = [...new Set([...t.ids, ...m.ids])], o = [...new Set([...(t.o || []), ...(m.o || [])])]; into(at, undefined, { o: 'put', path: [...at, 'ids'], v: ids }); if (o.length > (t.o || []).length) into(at, undefined, { o: 'put', path: [...at, 'o'], v: o }); continue; }   // the same form under the same mark, kept in both: of the pieces of both
      clash({ id: 'twice:' + at.join('/'), why: 'twice', what: whatIs(at, m), field: '', mine: null, theirs: null, ops: [{ o: 'del', path: op.path, id: op.id }, op] }); continue;
    }
    if (op.o === 'add' && at[0] === 'welds' && at.length === 2 && op.v.no) { if (nos.has(op.v.no)) { const no = 1 + Math.max(...nos); names.push({ list: 'welds', id: op.id, was: String(op.v.no), now: String(no) }); op = { ...op, v: { ...op.v, no } }; } nos.add(op.v.no); }
    if (op.o === 'del' && !same(t, b)) { clash({ id: 'changed:' + at.join('/'), why: 'changed', what: whatIs(at, b), field: '', mine: null, theirs: null, ops: [op] }); continue; }
    if (op.o !== 'add' && op.o !== 'del' && !same(t, b)) { const q = split(at), item = q.id ? look(theirs, at.slice(0, at.length - q.rest.length)) : null; clash({ id: 'both:' + at.join('/'), why: 'both', what: whatIs(at, item), field: q.rest.join('.'), mine: m ?? null, theirs: t ?? null, ops: [op] }); continue; }
    into(op.path, op.o === 'add' || op.o === 'del' ? op.id : undefined, op);
  }
  for (const [list, shape, check] of BODIES) fitting(mine, theirs, groups, clashes, list, shape, check);
  for (const kind of WALLS) together(base, mine, groups, clashes, kind);
  for (const kind of WALLS) partsOf(base, mine, theirs, groups, clashes, kind);
  for (const kind of HANDS) handsOf(base, mine, theirs, groups, clashes, kind);
  return { groups: [...groups.values()].filter((g) => g.ops.length), clashes: [...clashes.values()], same: alike, names };
}

/** Of one concrete wall in three states, curved in any of them: did the copy and the project both change what line it is (its length or its rise)? → 'both' | 'one', or '' for a wall that was always straight */
function lineApart(b, m, t) {
  const l = [b, m, t]; if (!l.every((w) => w?.kind === 'wall' && w.a && w.b) || !l.some((w) => w.rise)) return '';
  const q = l.map((w) => [Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), w.rise || 0]), other = (i) => q[i].some((v, k) => Math.abs(v - q[0][k]) > 0.01); return other(1) && other(2) ? 'both' : 'one';
}
/** Is wall w all in the place of wall v: on its line, between its ends, and not in another storey. */
function within(w, v) {
  if (w.rise || v.rise) return withinLine(w, v);
  const x = v.b[0] - v.a[0], y = v.b[1] - v.a[1], l = Math.hypot(x, y); if (!(l > 0) || w.z0 >= v.z1 || w.z1 <= v.z0) return false;
  return [w.a, w.b].every((p) => { const s = ((p[0] - v.a[0]) * x + (p[1] - v.a[1]) * y) / l, n = ((p[1] - v.a[1]) * x - (p[0] - v.a[0]) * y) / l; return s > -1 && s < l + 1 && Math.abs(n) < 1; });
}
/** The same of generic walls, whose line can be an arc. */
function withinLine(w, v) {
  if (w.z0 >= v.z1 || w.z1 <= v.z0 || !w.rise !== !v.rise) return false;
  const { side, ...line } = v, L = geoOf(line).L; return [w.a, w.b].every((p) => { const { s, off } = sOf(line, p); return s > -1 && s < L + 1 && Math.abs(off) < 1; });
}
/** Can w be a part of what was wall v: on its line and in its place, also when it was made longer since. */
function isPart(w, v) { const { side, ...line } = v; return alongside(w, v) && [w.a, w.b].every((p) => Math.abs(sOf(line, p).off) < 1); }
/** The same of a concrete column, whose line goes up. */
const oneSpot = (w, v) => Math.hypot(w.x - v.x, w.y - v.y) < 1, inColumn = (w, v) => oneSpot(w, v) && w.z0 > v.z0 - 1 && w.z1 < v.z1 + 1, overColumn = (w, v) => oneSpot(w, v) && Math.min(w.z1, v.z1) - Math.max(w.z0, v.z0) > 1;
const LINE = { ends: ['a', 'b'], part: isPart, over: alongside, long: (w) => geoOf(w).L }, concrete = (s, kind) => (s.rc?.elements || []).filter((e) => e.kind === kind);
/** shape: what dividing a wall writes of it, or what was made for its length. ends: where it is. part, over: is one a part of the other, does one stand in the other. */
const WALLS = [{ ...LINE, at: 'rc/elements/#', shape: ['a', 'b', 'rise', 'tops', 'z0', 'z1', 'open', 'mesh', 'lapPlan', 'v'], of: (s) => concrete(s, 'wall').filter((e) => e.a && e.b), within }, { ...LINE, at: 'genericWalls/#', shape: WALL_SHAPE, of: (s) => (s.genericWalls || []).filter((w) => w.a && w.b), within: withinLine },
  { at: 'rc/elements/#', ends: ['x', 'y', 'z0', 'z1'], shape: ['x', 'y', 'z0', 'z1', 'top', 'rise', 'crank', 'start', 'lapPlan'], of: (s) => concrete(s, 'column'), within: inColumn, part: overColumn, over: overColumn, long: (w) => w.z1 - w.z0 }];
/** What is of a wall or a column and stands somewhere in it: the bars placed by hand, and the corbels. Does o say that it is of `id`. */
const saysHost = (o, id) => o.o === 'put' && ((o.path[1] === 'placed' && o.path[3] === 'host' && o.v === id) || (o.path[0] === 'corbels' && o.path[2] === 'host' && o.v?.el === id));
const HANDS = [{ of: WALLS[0], list: (s) => s.rc?.placed || [], path: ['rc', 'placed'], on: (x) => x.host, put: (x, id) => id, moved: (g) => g?.ops.some((o) => ['frame', 'set'].includes(o.path[3])), stays: () => true, holder: holderOf },
  { of: WALLS[2], list: (s) => (s.corbels || []).filter((c) => c.host?.el), path: ['corbels'], on: (x) => x.host.el, put: (x, id) => ({ ...x.host, el: id }), moved: (g) => g?.ops.some((o) => o.path[2] === 'h'),
    stays: (...l) => { const [p, ...rest] = l.filter(Boolean).map((x) => JSON.stringify([x.host.z, x.host.face])); return rest.every((q) => q === p); }, holder: (x, list) => list.find((w) => { const z = x.host.z - x.h / 2; return z > w.z0 - 1 && z < w.z1 + 1; }) }];
/** The walls whose openings go along their line: what is said of their shape, and who reads it. */
const BODIES = [['genericWalls', WALL_SHAPE, checkGeneric], ['masonry', [...MASONRY_SHAPE, 'conf'], checkMasonry]];
/** One side made such a wall shorter and the other moved a door of it: each is right by itself, and both together may be no wall. Then it is one question: the wall as the copy has it, whole, or as the project has it. */
function fitting(mine, theirs, groups, clashes, list, shape, check) {
  const now = new Map((theirs[list] || []).map((w) => [w.id, w])), says = (o, id) => o.o === 'put' && o.path.length === 3 && o.path[0] === list && o.path[1] === '#' + id && shape.includes(o.path[2]);
  for (const w of mine[list] || []) {
    const t = now.get(w.id), at = list + '/#', own = groups.get(at + w.id)?.ops.filter((o) => says(o, w.id)) || [], asked = [...clashes.values()].filter((c) => c.ops && shape.some((k) => c.id === 'both:' + at + w.id + '/' + k)), first = own[0]; if (!t || (!own.length && !asked.length)) continue;
    const put = (x, ops) => { const q = { ...x }; for (const o of ops) if (o.x) delete q[o.path[2]]; else q[o.path[2]] = o.v; return q; }, one = put(t, own), both = put(one, asked.flatMap((c) => c.ops).filter((o) => says(o, w.id))); if (check(one).ok && check(both).ok) continue;
    if (!asked.length) { const k = first.path[2], id = 'both:' + first.path.join('/'); clashes.set(id, { id, why: 'both', what: whatIs(first.path, t), field: k, mine: w[k] ?? null, theirs: t[k] ?? null, ops: [] }); }
    const c = oneAnswer(w.id, groups, clashes, { at, shape }); c.ops = [...c.ops.filter((o) => !says(o, w.id)), ...shape.filter((k) => k !== 'conf' || w.conf || t.conf).map((k) => ({ o: 'put', path: [list, '#' + w.id, k], ...(w[k] === undefined ? { x: 1 } : { v: w[k] }) }))];
  }
}
/** What is asked about the shape of a wall, as one question: the copy's wall with its parts, or the project's. Its group when nothing is asked. */
function oneAnswer(of, groups, clashes, { at: AT, shape: SHAPE }) {
  const deep = AT.split('/').length + 1, own = groups.get(AT + of), shape = (o) => o.o === 'put' && o.path.length === deep && SHAPE.includes(o.path[deep - 1]);
  const asked = [...clashes.values()].filter((c) => c.ops && (['gone:', 'changed:'].some((k) => c.id === k + AT + of) || SHAPE.some((k) => c.id === 'both:' + AT + of + '/' + k))), to = asked[0]; if (!to) return own;
  for (const c of asked.slice(1)) { to.ops.push(...c.ops); clashes.delete(c.id); }
  if (own) { to.ops.push(...own.ops.filter(shape)); own.ops = own.ops.filter((o) => !shape(o)); }
  to.ops = to.ops.map(({ if: made, ...o }) => o);   // it is said: no more to be looked at
  return to;
}
/** A wall that the copy made shorter or took out, and the walls it put in its place, also when one of them is longer than that by now; and the other way round, a wall made longer over those taken out (a division taken back, take-back.mjs). */
function together(base, mine, groups, clashes, { at: AT, shape: SHAPE, of: list, within, part: isPart }) {
  const walls = (s) => new Map(list(s).map((e) => [e.id, e])), was = walls(base), now = walls(mine);
  const parts = (some, others, op) => { const whole = [...others].filter(([id, v]) => { const w = some.get(id); return !w || !within(v, w); }); return !whole.length ? [] : [...some].filter(([id]) => !others.has(id) && groups.get(AT + id)?.ops.some((o) => o.o === op)).map(([id, w]) => [id, (whole.find(([, v]) => within(w, v)) || (op === 'add' && whole.find(([, v]) => isPart(w, v))))?.[0]]).filter(([, of]) => of); };
  for (const [id, of] of [...parts(now, was, 'add'), ...parts(was, now, 'del')]) {
    const to = oneAnswer(of, groups, clashes, { at: AT, shape: SHAPE }); if (!to) continue;
    const part = groups.get(AT + id); to.ops.push(...part.ops); part.ops = [];
    for (const g of groups.values()) if (g.key.startsWith('rc/placed/#') || g.key.startsWith('corbels/#')) { const host = g.ops.filter((o) => saysHost(o, id)); if (host.length) { to.ops.push(...host); g.ops = g.ops.filter((o) => !host.includes(o)); } }   // what stands in that part
  }
}

/** A wall that the project divided, and the copy divided too or gave another length: with the copy's wall, the parts that the project made of it and that would stand in the copy's go out.
 *  The first part has the wall's own id: when the project took that one out, what is asked is whether the wall comes back, and the other parts are still there (a new wall as long as the old one is no part). */
function partsOf(base, mine, theirs, groups, clashes, { at: AT, shape, ends, of: list, within, part: isPart, over, long }) {
  const isEnd = (o) => o.o === 'put' && ends.includes(o.path.at(-1)), at = (s, k) => list(s).find((w) => w.id === k);
  for (const c of [...clashes.values()]) {
    const why = ['both', 'gone', 'changed'].find((k) => c.id.startsWith(k + ':' + AT)), id = why && c.id.slice(why.length + 1 + AT.length).split('/')[0]; if (!id || !clashes.has(c.id) || !c.ops || (why === 'both' && !c.ops.some(isEnd))) continue;
    const was = at(base, id), now = at(mine, id), left = at(theirs, id); if (!was || (why === 'changed' ? !left : !now || (why === 'gone' && left)) || (left && within(was, left))) continue;
    const parts = list(theirs).filter((w) => !at(base, w.id) && !at(mine, w.id) && isPart(w, was) && (left ? !over(w, left) : long(w) < long(was) - 1)); if (!parts.length) continue;
    const to = oneAnswer(id, groups, clashes, { at: AT, shape }), own = [...(now ? [now] : []), ...to.ops.filter((o) => o.o === 'add' && o.path.join('/') + '/#' === AT).map((o) => o.v)];
    if (left && now) for (const k of shape) { const path = [...(AT + id).split('/'), k]; if (!same(now[k], left[k]) && !to.ops.some((o) => o.path.join('/') === path.join('/'))) to.ops.push({ o: 'put', path, ...(now[k] === undefined ? { x: 1 } : { v: now[k] }) }); }   // the openings and bars too: some went to the project's parts
    for (const w of parts) if (own.some((q) => over(q, w))) to.ops.unshift({ o: 'del', path: AT.split('/').slice(0, -1), id: w.id });
  }
  // both divided it at one place, so nothing is asked of where its first part ends; but what became of the rest is not the same. What the copy did to the first part goes its own way
  const list0 = AT.split('/').slice(0, -1).join('/'), isAdd = (o, id) => o.o === 'add' && o.id === id && o.path.join('/') === list0, all = () => [...groups.values(), ...clashes.values()].filter((g) => g.ops), out = new Set(all().flatMap((g) => g.ops).filter((o) => o.o === 'del' && o.path.join('/') === list0).map((o) => o.id));
  const from = (id) => all().find((g) => g.ops.some((o) => isAdd(o, id))), take = (id) => { const g = from(id), its = (o) => isAdd(o, id) || saysHost(o, id), l = g.ops.filter(its); g.ops = g.ops.filter((o) => !its(o)); return l; };
  for (const was of list(base)) {
    if ([mine, theirs].some((s) => { const w = at(s, was.id); return w && within(was, w); })) continue;
    const [ours, stay] = [mine, theirs].map((s, i) => list(s).filter((w) => !at(base, w.id) && !at(i ? mine : theirs, w.id) && isPart(w, was) && (i ? !out.has(w.id) : from(w.id)))), go = stay.filter((w) => ours.some((q) => over(q, w))); if (!go.length) continue;
    const q = ours.find((w) => over(w, go[0])), k = shape.find((k) => !same(q[k], go[0][k])) || ends.at(-1), ops = ours.flatMap((w) => take(w.id)), key = AT + go[0].id + '/' + k;
    clashes.set('both:' + key, { id: 'both:' + key, why: 'both', what: whatIs((AT + go[0].id).split('/'), go[0]), field: k, mine: q[k] ?? null, theirs: go[0][k] ?? null, ops: [...go.map((w) => ({ o: 'del', path: AT.split('/').slice(0, -1), id: w.id })), ...ops] });
  }
}
/** The bars placed by hand on a concrete wall, or the corbels on a column, that was divided in the copy or in the project: each goes to the part it stands in, of the copy's wall or of the project's, whichever it will be. */
function handsOf(base, mine, theirs, groups, clashes, { of: { at: AT, of: list, shape, ends, within, part: isPart }, list: all, path: P, on: hostOf, put: said1, moved, stays, holder }) {
  const KEY = P.join('/') + '/#', n = P.length, with1 = (x, id) => ({ ...x, host: said1(x, id) }), bars = (s) => new Map(all(s).map((x) => [x.id, x])), O = bars(base), M = bars(mine), T = bars(theirs); if (!M.size && !T.size) return;
  const had = new Set(list(base).map((w) => w.id)), left = new Set(list(theirs).map((w) => w.id)), isHost = (o) => o.o === 'put' && o.path.length === n + 2 && o.path[n + 1] === 'host' && P.every((k, i) => o.path[i] === k), put = (id, v) => ({ o: 'put', path: [...P, '#' + id, 'host'], v: said1(T.get(id), v) });
  for (const was of list(base)) {
    const [ours, stay] = [mine, theirs].map((s) => list(s).filter((w) => w.id === was.id || (!had.has(w.id) && isPart(w, was)))), whole = (l) => l.length === 1 && l[0].id === was.id && within(was, l[0]); if (whole(ours) && whole(stay)) continue;
    const about = ['gone:', 'changed:', ...shape.map((k) => 'both:' + k)].map((k) => (k.startsWith('both:') ? 'both:' + AT + was.id + '/' + k.slice(5) : k + AT + was.id));
    const asked = [...clashes.values()].find((c) => c.ops?.some((o) => (about.includes(c.id) && (o.o !== 'put' || ends.includes(o.path.at(-1)))) || (o.o === 'add' && ours.some((w) => w.id === o.id && w.id !== was.id))));
    const own = !asked && [was, ...ours].map((w) => groups.get(AT + w.id)).find((g) => g?.ops.some((o) => o.o === 'add' || (o.o === 'put' && ends.includes(o.path.at(-1)))));
    const out = new Set((asked?.ops || []).filter((o) => o.o === 'del').map((o) => o.id)), then = [...ours, ...stay.filter((w) => w.id !== was.id && !out.has(w.id))], family = new Set([...ours, ...stay].map((w) => w.id));
    for (const id of new Set([...T.keys(), ...M.keys()])) {
      const g = groups.get(KEY + id), hosted = (x) => x && hostOf(x), back = !T.has(id) && clashes.get('gone:' + KEY + id)?.ops.find((o) => o.o === 'add');
      if (back && hosted(O.get(id)) === was.id && !holder(back.v, then)) { const to = holder(back.v, stay); if (to) back.v = with1(back.v, to.id); }   // the copy has no part any more where it stands
      const add = g?.ops.find((o) => o.o === 'add'), x = add || moved(g) ? M.get(id) : T.get(id), on = hosted(T.get(id)); if (!x || !(family.has(hostOf(x)) || family.has(on) || (hosted(O.get(id)) === was.id && !left.has(on))) || !stays(O.get(id), M.get(id), T.get(id))) continue;
      const here = holder(x, then)?.id, there = holder(x, stay)?.id, said = g?.ops.filter(isHost) || [], gone = g?.ops.some((o) => o.o === 'del');
      if (own) {   // the copy's wall goes in unless it is refused: with it goes what it says of its bars, and those that the project has put on it since
        if (said.length) { own.ops.push(...said); g.ops = g.ops.filter((o) => !isHost(o)); }
        if (here) clashes.delete('both:' + KEY + id + '/host');
        if (here && T.has(id) && here !== on && !own.ops.some((o) => isHost(o) && o.path[n] === '#' + id)) own.ops.push(put(id, here)); continue;
      }
      let now = on; if (add && there) { g.ops[g.ops.indexOf(add)] = { ...add, v: with1(add.v, there) }; now = there; } else if (there && T.has(id)) { if (g) g.ops = g.ops.filter((o) => !isHost(o)); clashes.delete('both:' + KEY + id + '/host'); if (g && !gone && on !== there) { g.ops.push(put(id, there)); now = there; } }
      if (asked) { const to = here || was.id; clashes.delete('both:' + KEY + id + '/host'); asked.ops = asked.ops.filter((o) => !(isHost(o) && o.path[n] === '#' + id)); if (!gone && now !== to) asked.ops.push(put(id, to)); }
    }
  }
}

const FIRST = ['phases', 'profiles', 'grids/x', 'grids/y', 'levels', 'ownConns', 'coverShapes', 'trimShapes', 'moreGrids', 'workPlanes', 'gens', 'plant', 'members', 'footings', 'stairs', 'connections', 'bolts', 'welds', 'edgeWelds', 'rc/elements', 'genericWalls', 'masonry', 'covers', 'dappedEnds', 'corbels'];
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
