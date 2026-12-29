/* SPDX-License-Identifier: Apache-2.0 */
/**
 * reserve.js — pieces somebody has reserved for a time in a project of the shop's server: the others see who has them and until when, and cannot change them. No DOM. The server decides (server/reserve.mjs); a window asks the
 * same question before it sends (central-early.js). Nothing of it is in the model or its file. It is neither the lock of a member (lock.js), which is in the model and has no owner and no end, nor what was sent to production.
 *
 *   r = { id: 'rs-<n>', u, by, from, until, note, ids: [key ..], with: [{ u, by } ..], asked: [{ u, by, at, note } ..] }      times in ms; a key is 'members/#m5'
 *     with: people who may change them too, but not lengthen or end it.   asked: who waits for them, in the order of asking
 *   LISTS                      what can be reserved. A joint goes with the pieces it is on: whoever has reserved one of them has the joint, so nobody holds a joint while somebody else holds its beam. A base plate goes with its footing too. A loose bolt tied to a plate goes with it; any other, and loose bars, do not say what they are in: they are nobody's
 *   HOURS, LONGEST             how long; whatever is lengthened or given back and taken again, LONGEST from the first moment is the end
 *   mostOf(n)                  how many of n pieces one person may have reserved. A rack, a platform, a truss or a tank with all it is made of counts as one (thingsOf), so one that is most of the project can still be reserved
 *   isKey(k) · keyOf(list, id)
 *   together(state, keys) → [[key ..] ..]      each piece with what is welded to it (`attach`), and any member of a rack, a platform or a form (truss, portal, spiral stair, tank) with its record and all its members, and the guards and ladders
 *                              on a platform with it: they are one person's or nobody's, since a change of the record writes them all. Keys that are not in the model are left out
 *   seen(keys), pieces(keys)   those a person knows as pieces, and how many: not the record of a rack or a form, unless there is nothing else · isForm(key) · thingsOf(state, keys): as the limit counts them
 *   new Held(list) .list .by (key → r) .set(list) · .patch(set, gone) · .of(key, t) → r that counts at t · .others(u, t) → is there anything u may not change?
 *   mayTouch(r, u)
 *   heldWhy(held, u, ops, now, after, t) → null, or { code: 'reserved', by, until, rs, what } for the first piece of somebody else that the edit changes, or takes something off or puts something on. now, after: the model before
 *                              and after. Notes, drawing issues, the shop's status, grids and settings are not stopped, nor what a change of a neighbor does to a joint between them (server/near.mjs tells the other)
 *   heldAsker(…, each), onWhat(state, list, x)      the same for many edits at once; what a thing is on. each(r, key, thing): every one is told, instead of only the first (server/touch.mjs)
 *   countOn(held, u, ops, state, t, sheets) → [{ by, n }]     how many pieces others have reserved are on the drawings these ops issue or send. sheets: whose pieces a sheet shows (server/sheet-owners.mjs); an issue does not say it
 *   cleanReserve(file, t) → { n, list, last, turns, lost }      strict, from the disk; `last` and `turns` are the server's own (server/reserve.mjs)
 */
import { ownersOf, placedBy, bySheets, askMany, calledAs, plantSteps } from './central-rights.js';
import { split, listAt } from './state-lists.js';

const H = 3600e3, DAY = 24 * H;
export const LISTS = Object.freeze(['members', 'footings', 'stairs', 'plant', 'gens', 'rc/elements']);
export const HOURS = Object.freeze([2, 8, 24, 72, 168, 336]), LONGEST = 14 * DAY, AGAIN = DAY, TURN = 600e3, NOTE = 120, ALL = 10000, ASKS = 20, WITH = 20;
export const mostOf = (n) => Math.min(2000, Math.max(50, Math.floor(n / 4)));
const KEY = /^(?:members|footings|stairs|plant|gens|rc\/elements)\/#[\w.:-]{1,80}$/;
export const isKey = (k) => typeof k === 'string' && KEY.test(k), keyOf = (list, id) => list + '/#' + id;
const at = (k) => { const i = k.indexOf('/#'); return [k.slice(0, i), k.slice(i + 2)]; };

/** The record a member was made by, as a key: 'w1:a.b' → 'plant/#w1', 'z3:T1' → 'gens/#z3'; '' for any other. */
const formOf = (m) => { const g = typeof m?.gen === 'string' && /^([wz])\d+(?=:)/.exec(m.gen); return g ? keyOf(g[1] === 'w' ? 'plant' : 'gens', g[0]) : ''; }, hostOf = (x) => (x?.rec?.host?.plant ? keyOf('plant', x.rec.host.plant) : '');
export const isForm = (k) => /^(?:plant|gens)\//.test(k);
export const seen = (keys) => { const l = keys.filter((k) => !isForm(k)); return l.length ? l : keys; }, pieces = (keys) => seen(keys).length;
export const thingsOf = (state, keys) => { const groups = together(state, keys), had = new Set(groups.flat()); return groups.reduce((n, g) => n + (g.some(isForm) ? 1 : g.length), 0) + keys.filter((k) => !had.has(k)).length; };
export function together(state, keys) {
  const has = new Set(LISTS.flatMap((l) => (listAt(state, l) || []).map((x) => keyOf(l, x.id)))), next = new Map(), seen = new Set(), out = [], put = (a, b) => (next.get(a) || next.set(a, []).get(a)).push(b), tie = (a, b) => { if (b && a !== b) { put(a, b); put(b, a); } };
  for (const m of state.members || []) { const k = keyOf('members', m.id); if (m.attach) tie(k, keyOf('members', m.attach)); tie(k, formOf(m)); }
  for (const x of state.plant || []) tie(keyOf('plant', x.id), hostOf(x));
  for (const k of keys) { if (seen.has(k) || !has.has(k)) continue; const group = [k]; seen.add(k); for (let i = 0; i < group.length; i++) for (const o of next.get(group[i]) || []) if (!seen.has(o)) { seen.add(o); group.push(o); } out.push(group.filter((o) => has.has(o))); }
  return out;
}

export const mayTouch = (r, u) => r.u === u || r.with.some((w) => w.u === u);
export class Held {
  constructor(list = []) { this.set(list); }
  set(list) { this.list = list; this.by = new Map(); for (const r of list) for (const k of r.ids) if (!this.by.has(k)) this.by.set(k, r); return this; }
  patch(set = [], gone = []) { const ids = new Set([...gone, ...set.map((r) => r.id)]); return this.set([...this.list.filter((r) => !ids.has(r.id)), ...set]); }
  of(key, t) { const r = this.by.get(key); return r && t < r.until ? r : null; }
  others(u, t) { return this.list.some((r) => t < r.until && !mayTouch(r, u)); }
}

/** The lists whose things are a piece, or are on one. */
const ON = new Set([...LISTS, 'connections', 'welds', 'spotWelds', 'edgeWelds', 'dappedEnds', 'corbels', 'bolts']);
/** A whole list sent at once, as the things of it that are other. */
const steps = (list, now, after) => { const text = (s) => new Map((listAt(s, list) || []).map((x) => [String(x?.id), JSON.stringify(x)])), a = text(now), b = text(after); return [...new Set([...a.keys(), ...b.keys()])].filter((id) => a.get(id) !== b.get(id)).map((id) => [list, id]); };
/** The keys of what a thing is, or is on: a base plate is on its footing too, a member of a rack or of a truss belongs to it, a guard is on its platform, a bolt is on the plate it is tied to. → [[key, { list, x }] ..] */
export const onWhat = (state, list, x) => (list === 'bolts' ? (x.on ? placedBy(state, 'spotWelds', x) : []) : placedBy(state, list, x)).filter(Boolean).flatMap((o) => [keyOf(o.list, o.id), o.list === 'members' ? formOf(o.x) : o.list === 'plant' ? hostOf(o.x) : ''].filter(Boolean).map((k) => [k, o]));
/** The same question for many edits of the same two states: ask(ops) → as heldWhy. What is looked up for one stays for the next; to be used inside askMany, and only while the states stay as they are. */
export function heldAsker(held, u, now, after, t, each = null) {
  const maps = new Map(), kept = new Map(), once = (k, f) => { if (!kept.has(k)) kept.set(k, f()); return kept.get(k); };
  const get = (state, list, id) => { let of = maps.get(state); if (!of) maps.set(state, of = new Map()); let m = of.get(list); if (!m) of.set(list, m = new Map((listAt(state, list) || []).map((x) => [String(x?.id), x]))); return m.get(id); };
  return (ops) => {
    const things = new Map(), note = (list, id) => { const k = keyOf(list, id); if (!things.has(k)) things.set(k, [list, id]); };
    for (const op of ops) {
      if (op.o === 'g') continue;
      const { list, id } = split(op.path, op.o === 'add' || op.o === 'del' ? op.id : undefined);
      if (id) { if (ON.has(list)) note(list, id); continue; }
      if (op.o === 'ord') continue;   // only their order
      if (list === 'plant') for (const s of once('plant', () => plantSteps(now, after))) note('plant', s.path[1].slice(1)); else for (const l of list === 'rc' ? ['rc/elements'] : ON.has(list) ? [list] : []) for (const [q, i] of once(l, () => steps(l, now, after))) note(q, i);
    }
    for (const state of now === after ? [now] : [now, after]) for (const [list, id] of things.values()) { const x = get(state, list, id); if (x) for (const [k, o] of onWhat(state, list, x)) { const r = held.of(k, t); if (r && !mayTouch(r, u) && each) each(r, k, keyOf(list, id)); else if (r && !mayTouch(r, u)) return { code: 'reserved', by: r.by, until: r.until, rs: r.id, what: calledAs(state, o.list, o.x) }; } }
    return null;
  };
}
export const heldWhy = (held, u, ops, now, after, t) => (held.others(u, t) ? askMany(() => heldAsker(held, u, now, after, t)(ops)) : null);

/** What an edit issues or sends: a new issue, kept mark or sending, or one that was sent and goes out again with a revision. */
const SHOWN = new Set(['issues', 'keptMarks', 'sendings']), AGAIN_SENT = new Set(['asm', 'part', 'rev']);
const goesOut = (ops, state) => { const out = new Map(); for (const op of ops) if (SHOWN.has(op.path?.[0])) { if (op.o === 'add' && op.path.length === 1) out.set(op.path[0] + op.id, [op.path[0], op.v]); else if (op.o === 'put' && op.path[0] === 'sendings' && AGAIN_SENT.has(op.path[2])) { const x = (state.sendings || []).find((q) => '#' + q.id === op.path[1]); if (x) out.set('sendings' + x.id, ['sendings', x]); } } return [...out.values()]; };
export function countOn(held, u, ops, state, t, sheets = null) {
  if (!held.others(u, t)) return []; const list = goesOut(ops, state), out = new Map(); if (!list.length) return [];
  bySheets(sheets && ((...a) => sheets(...a) || []), () => askMany(() => { for (const [l, x] of list) for (const o of ownersOf(state, l, x)) { const k = o && keyOf(o.list, o.id), r = o && held.of(k, t); if (r && r.u !== u) (out.get(r.u) || out.set(r.u, { by: r.by, ids: new Set() }).get(r.u)).ids.add(k); } }));
  return [...out.values()].map(({ by, ids }) => ({ by, n: ids.size }));
}

// ---- from the disk ----
const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : null), arr = (x) => (Array.isArray(x) ? x : []), time = (v) => (Number.isFinite(v) && v > 0 && v < 1e14 ? Math.floor(v) : null);
export const word = (v, max) => (typeof v === 'string' ? v.replace(/[\p{C}\p{Zl}\p{Zp}]/gu, ' ').trim().slice(0, max) : '');
const isUser = (v) => typeof v === 'string' && /^[\w-]{1,40}$/.test(v), people = (l, more = () => ({})) => { const seen = new Set(); return arr(l).filter((p) => obj(p) && isUser(p.u) && !seen.has(p.u) && seen.add(p.u)).map((p) => ({ u: p.u, by: word(p.by, 80), ...more(p) })); };
const asks = (l) => people(l, (p) => ({ at: time(p.at) || 0, note: word(p.note, NOTE) })).slice(0, ASKS);
export function cleanReserve(file, t) {
  const f = obj(file) || {}, taken = new Set(), ids = new Set(), out = { n: 0, list: [], last: [], turns: [], lost: file === null || file === undefined ? 0 : f.v === 1 ? 0 : 1 }; if (f.v !== 1) return out;
  const keys = (l) => arr(l).filter((k) => isKey(k) && !taken.has(k) && taken.add(k));
  for (const x of arr(f.list)) {
    const n = /^rs-([1-9]\d{0,8})$/.exec(x?.id)?.[1], from = time(x?.from), until = time(x?.until); if (!n || ids.has(x.id) || !isUser(x.u) || !from || !until || until <= from || until - from > LONGEST) { out.lost++; continue; }
    const l = keys(x.ids); if (!l.length) { out.lost++; continue; }
    ids.add(x.id); out.n = Math.max(out.n, Number(n)); out.list.push({ id: x.id, u: x.u, by: word(x.by, 80), from, until, note: word(x.note, NOTE), ids: l, with: people(x.with).filter((p) => p.u !== x.u).slice(0, WITH), asked: asks(x.asked).filter((p) => p.u !== x.u) });
  }
  out.n = Math.max(out.n, Number.isSafeInteger(f.n) && f.n > 0 && f.n < 1e9 ? f.n : 0);
  out.last = arr(f.last).filter((q) => obj(q) && isUser(q.u) && time(q.from) && time(q.ended) && t - q.ended < AGAIN).slice(-500).map((q) => ({ u: q.u, with: arr(q.with).filter(isUser).slice(0, WITH), from: time(q.from), ended: time(q.ended), ids: arr(q.ids).filter(isKey) })).filter((q) => q.ids.length);
  out.turns = arr(f.turns).filter((q) => obj(q) && time(q.at)).slice(-200).map((q) => ({ at: time(q.at), told: Number.isInteger(q.told) && q.told >= 0 ? q.told : 0, q: asks(q.q), ids: arr(q.ids).filter(isKey) })).filter((q) => q.q.length && q.ids.length);
  return out;
}
