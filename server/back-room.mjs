/* SPDX-License-Identifier: Apache-2.0 */
/**
 * back-room.mjs — is there still room for what comes back when changes are taken back (take-back.mjs)? What was deleted or renamed left its place free, and somebody else may have filled it since. Nothing is
 * put into the model a second time without a question. Nothing here writes. W: a LastWord (last-word.mjs). A group: { key, ops }.
 *
 *   names(groups, clashes, W, { base, mine, theirs }) → { groups, clashes }      grid lines, levels and other things known by their name: the old name and the new one are one thing. When somebody worked on one of
 *        them since, all that changed names together is one question ('names'), and goes back whole or stays whole
 *   room(groups, gone, W, { theirs, answer, busy }) → [clash]      changes `groups`: what is not to come back is taken out of them, and what it takes the place of goes in as deleted
 *        'end'     a joint whose end of a beam (or foot, or splice …) another joint has: only one can stay
 *        'place'   a piece where a new one stands: the program asks the same when two copies made one piece (cmp-twins.js)
 *        gone: a Map of what goes, by its key. answer(clash) → 'theirs' | 'mine' | 'both'
 *   taken(theirs) → (ops) → null or { code: 'end', key }      the same rule once more for all that goes in together
 */
import { putSteps } from '../app/live.js';
import { valueAt } from '../app/central-join.js';
import { listAt, split } from '../app/state-lists.js';
import { twins } from '../app/cmp-twins.js';
import { kindAsk, membersOf } from '../app/conn-kinds.js';
import { NAMED, pathOf } from './last-word.mjs';

const PIECES = ['members', 'footings', 'stairs', 'rc/elements', 'rc/loose', 'rc/placed', 'genericWalls', 'masonry', 'covers'], flat = (x) => JSON.stringify(x ?? null), clone = (x) => JSON.parse(JSON.stringify(x));
const thingOf = (op) => { const at = split(pathOf(op)); return at.id ? at.list + '/#' + at.id : ''; }, own = (list, id) => [...list.split('/'), '#' + id];

export function names(groups, clashes, W, { base, mine, theirs }) {
  for (const list of NAMED.keys()) {
    const sets = new Map(), into = (name) => { const k = W.kin(list, name); if (!k) return null; let s = sets.get(k.names); if (!s) sets.set(k.names, s = { names: k.names, ops: [], cls: [] }); return s; };
    for (const g of groups) for (const op of g.ops) { const at = split(pathOf(op)); if (at.list === list && at.id) into(at.id)?.ops.push(op); }
    for (const c of clashes) if (c.what.list === list && c.what.id) into(c.what.id)?.cls.push(c);
    for (const s of sets.values()) {
      const path = list.split('/'), has = (n) => valueAt(theirs, own(list, n)) !== undefined, heirOf = (n) => { const l = W.kin(list, n)?.line; return l?.now && l.now !== n && has(l.now) ? l.now : null; };
      // it was moved, and somebody gave it another name since: the change is on the thing with its new name
      for (const c of s.cls.filter((x) => x.why === 'gone')) {
        const now = heirOf(c.what.id), a = valueAt(base, own(list, c.what.id)), b = valueAt(mine, own(list, c.what.id)); if (!now || !a || !b) continue; const t = valueAt(theirs, own(list, now)), named = split(path).list && (path[0] === 'grids' ? 'label' : 'name');
        const fresh = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((f) => f !== named && flat(a[f]) !== flat(b[f]) && flat(t[f]) !== flat(b[f])).map((f) => ({ id: 'both:' + [...own(list, now), f].join('/'), why: 'both', what: { list, id: now }, field: f, by: W.others(list + '/#' + now).join(', '), mine: b[f] ?? null, theirs: t[f] ?? null, ops: [{ o: 'put', path: [...own(list, now), f], ...(b[f] === undefined ? { x: 1 } : { v: b[f] }) }] }));
        clashes = clashes.flatMap((x) => (x === c ? fresh : [x])); s.cls = s.cls.flatMap((x) => (x === c ? fresh : [x]));
      }
      // one that several gave names to, one after another, and that was then deleted: it comes back once, with the last name
      const twice = s.ops.filter((o) => { const l = o.o === 'add' && W.kin(list, String(o.id))?.line; return l && l.last !== String(o.id) && s.ops.some((x) => x.o === 'add' && x.id === l.last); }); if (twice.length) { s.ops = s.ops.filter((o) => !twice.includes(o)); groups = groups.map((g) => ({ ...g, ops: g.ops.filter((o) => !twice.includes(o)) })).filter((g) => g.ops.length); }
      const all = [...s.ops, ...s.cls.flatMap((c) => c.ops)]; if (!all.some((o) => o.o === 'add' || o.o === 'del')) continue;
      const goes = new Set(s.ops.filter((o) => o.o === 'del').map((o) => String(o.id))), back = [...new Set(all.filter((o) => o.o === 'add').map((o) => String(o.id)))], heirs = [...new Set(back.map(heirOf).filter((n) => n && !goes.has(n)))], lost = back.map((n) => W.kin(list, n)?.line).filter((l) => l && l.now === null && !l.own && l.by);
      if (!s.cls.length && !heirs.length && !lost.length || s.cls.length === 1 && !s.ops.length && !heirs.length) continue;
      const seen = new Set(), ops = [...heirs.map((id) => ({ o: 'del', path, id })), ...all].filter((o) => { const k = o.o + ' ' + pathOf(o).join('/'); return !seen.has(k) && seen.add(k); }), dels = ops.filter((o) => o.o === 'del'), rest = ops.filter((o) => o.o !== 'del');
      const only = lost.length && !heirs.length && !s.cls.length, id = only ? back[0] : heirs[0] ?? s.cls[0].what.id, by = [...new Set([...lost.map((l) => l.by), ...[...s.names].flatMap((n) => W.others(list + '/#' + n))])].join(', '), was = back.map((n) => [n, W.kin(list, n)?.line?.now ?? [...goes, ...s.cls.map((c) => c.what.id)].find((x) => W.kin(list, x)?.line === W.kin(list, n)?.line)]).filter(([n, m]) => m && m !== n);
      const c = { id: (only ? 'gone:' : 'names:') + list + '/#' + id, why: only ? 'gone' : 'names', what: { list, id }, field: '', by, was, names: s.names, ops: [...dels, ...rest], mine: null, theirs: null }, said = list === 'levels' ? [...s.names].map((n) => JSON.stringify(n)) : [];
      const mineToo = (op) => s.ops.includes(op) || (said.length && ['gridLevels', 'moreGrids'].includes(op.path[0]) && op.v !== undefined && said.some((n) => JSON.stringify(op.v).includes(n)));   // the grids that say which levels they go through
      groups = groups.map((g) => ({ ...g, ops: g.ops.filter((op) => { if (!mineToo(op)) return true; if (!s.ops.includes(op)) c.ops.push(op); return false; }) })).filter((g) => g.ops.length);
      clashes = [...clashes.filter((x) => !s.cls.includes(x)), c];
    }
  }
  return { groups, clashes };
}

/** What a joint takes for itself, and which joint it is: the same kind on the same ends. */
const takes = (c) => { try { return kindAsk(c, 'takes', c) || []; } catch { return []; } }, joint = (c) => { try { return [c.type + '|' + membersOf(c).filter(Boolean).sort().join() + '|' + JSON.stringify(kindAsk(c, 'ends', c) || [])]; } catch { return []; } };
/** Joints that these ops put in, or on another end: as they will be. */
function coming(ops, theirs) {
  const mine = ops.filter((op) => op.path?.[0] === 'connections' && (op.o === 'add' || (op.o === 'put' && !['params', 'design'].includes(op.path[2])))), ids = new Set(mine.map((op) => split(pathOf(op)).id)); if (!ids.size) return [];
  const s = { connections: clone((theirs.connections || []).filter((c) => ids.has(c.id))) }; putSteps(s, clone(mine)); return (s.connections || []).filter((c) => ids.has(c.id));
}
function heldBy(theirs, keys, not) { const m = new Map(); for (const c of theirs.connections || []) if (!not(c.id)) for (const k of keys(c)) (m.get(k) || m.set(k, []).get(k)).push(c.id); return m; }

export function room(groups, gone, W, { theirs, answer, busy = () => false }) {
  const out = [], drop = (key) => { for (const g of groups) g.ops = g.ops.filter((op) => !op.path || thingOf(op) !== key); }, bring = (key, list, over) => {   // over: what it takes the place of
    const g = groups.find((x) => x.ops.some((op) => thingOf(op) === key)); if (!g) return; const dels = []; for (const id of over) { const k = list + '/#' + id; if (valueAt(theirs, own(list, id)) === undefined) drop(k); else if (!gone.has(k)) dels.push({ o: 'del', path: list.split('/'), id }); }
    if (!dels.length) return; const mine = g.ops.filter((op) => thingOf(op) === key); g.ops = g.ops.filter((op) => thingOf(op) !== key); const n = { key, ops: [...dels, ...mine], whole: true }; groups.push(n); for (const d of dels) gone.set(list + '/#' + d.id, n);
  };
  // pieces
  const adds = groups.flatMap((g) => g.ops.filter((op) => op.o === 'add' && PIECES.includes(op.path.join('/')) && !op.v.gen)), put = (get) => { const s = { rc: {} }; for (const l of PIECES) { const at = l.split('/'); (at.length > 1 ? s.rc : s)[at.at(-1)] = get(l); } return s; };
  if (adds.length) {
    const fresh = (l) => (listAt(theirs, l) || []).filter((x) => W.made.has(l + '/#' + x.id) && !gone.has(l + '/#' + x.id)), pairs = twins({}, put((l) => adds.filter((op) => op.path.join('/') === l).map((op) => op.v)), put(fresh));
    for (const p of pairs) { const key = p.list + '/#' + p.id, c = { id: 'place:' + key, why: 'place', what: { list: p.list, id: p.id }, field: '', by: W.made.get(p.list + '/#' + p.to)?.by || '', on: [p.list + '/#' + p.to], ops: [], can: ['theirs', 'mine', 'both'], usual: 'theirs', mine: null, theirs: null }; out.push(c); const v = answer(c); if (v === 'mine') bring(key, p.list, [p.to]); else if (v !== 'both') drop(key); }
  }
  // joints
  const list = coming(groups.flatMap((g) => g.ops), theirs), ids = new Set(list.map((c) => c.id)); if (!list.length) return out;
  const hard = heldBy(theirs, takes, (id) => ids.has(id) || gone.has('connections/#' + id)), soft = heldBy(theirs, joint, (id) => ids.has(id) || gone.has('connections/#' + id)), add = (m, k, id) => (m.get(k) || m.set(k, []).get(k)).push(id);
  for (const x of list.sort((a, b) => W.rank('connections/#' + b.id) - W.rank('connections/#' + a.id))) {   // the newest is there already for the others
    const key = 'connections/#' + x.id; if (busy(key)) continue; const over = new Set(takes(x).flatMap((k) => hard.get(k) || [])), like = new Set(joint(x).flatMap((k) => soft.get(k) || [])), on = [...new Set([...over, ...like])]; let stays = true;
    if (on.length) { const c = { id: 'end:' + key, why: 'end', what: { list: 'connections', id: x.id }, field: '', by: [...new Set(on.map((id) => W.made.get('connections/#' + id)?.by || W.others('connections/#' + id)[0]).filter(Boolean))].join(', '), on: on.map((id) => 'connections/#' + id), only: over.size > 0, ops: [], can: over.size ? ['theirs', 'mine'] : ['theirs', 'mine', 'both'], usual: 'theirs', mine: null, theirs: null }; out.push(c); const v = c.can.includes(answer(c)) ? answer(c) : 'theirs'; if (v === 'mine') bring(key, 'connections', on); else if (v !== 'both') { drop(key); stays = false; } }
    if (stays) { for (const k of takes(x)) { hard.set(k, []); add(hard, k, x.id); } for (const k of joint(x)) add(soft, k, x.id); }
  }
  return out;
}

export function taken(theirs) {
  let all = null;
  return (ops) => {
    const list = coming(ops, theirs); if (!list.length) return null; all ||= heldBy(theirs, takes, () => false);
    const off = new Set(ops.filter((op) => op.o === 'del' && op.path.join() === 'connections').map((op) => op.id)), now = new Map(theirs.connections?.map((c) => [c.id, c])), here = new Map(list.map((c) => [c.id, c])), at = new Map();
    for (const c of list) { const had = new Set(now.has(c.id) ? takes(now.get(c.id)) : []); for (const k of takes(c)) { const o = at.get(k) || (had.has(k) ? null : (all.get(k) || []).find((id) => id !== c.id && !off.has(id) && !here.has(id))); if (o) return { code: 'end', key: 'connections/#' + o }; at.set(k, c.id); } }
    return null;
  };
}
