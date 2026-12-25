/* SPDX-License-Identifier: Apache-2.0 */
/**
 * reserve.js — pieces somebody has reserved for a time in a project of the shop's server: the others see who has them and until when, and cannot change them. No DOM. The server decides (server/reserve.mjs); a window asks the
 * same question before it sends (central-early.js). Nothing of it is in the model or its file. It is neither the lock of a member (lock.js), which is in the model and has no owner and no end, nor what was sent to production.
 *
 *   r = { id: 'rs-<n>', u, by, from, until, note, ids: [key ..], with: [{ u, by } ..], asked: [{ u, by, at, note } ..] }      times in ms; a key is 'members/#m5'
 *     with: people who may change them too, but not lengthen or end it.   asked: who waits for them, in the order of asking
 *   LISTS                      what can be reserved. A joint goes with the pieces it is on: whoever has reserved one of them has the joint, so nobody holds a joint while somebody else holds its beam
 *   HOURS, LONGEST             how long; whatever is lengthened or given back and taken again, LONGEST from the first moment is the end
 *   mostOf(n)                  how many of n pieces one person may have reserved
 *   isKey(k) · keyOf(list, id)
 *   together(state, keys) → [[key ..] ..]      each piece with what is welded to it (`attach`), and plant steel with its members: they are one person's or nobody's. Keys that are not in the model are left out
 *   new Held(list) .list .by (key → r) .set(list) · .patch(set, gone) · .of(key, t) → r that counts at t · .others(u, t) → is there anything u may not change?
 *   mayTouch(r, u)
 *   heldWhy(held, u, ops, now, after, t) → null, or { code: 'reserved', by, until, rs, what } for the first piece of somebody else that the edit changes, or takes something off or puts something on. now, after: the model before
 *                              and after. Notes, drawing issues, the shop's status, grids and settings are not stopped, nor what a change of a neighbor does to a joint between them (server/near.mjs tells the other)
 *   countOn(held, u, ops, state, t) → [{ by, n }]     how many pieces others have reserved are on the drawings these ops issue or send
 *   cleanReserve(file, t) → { n, list, last, turns, lost }      strict, from the disk; `last` and `turns` are the server's own (server/reserve.mjs)
 */
import { ownersOf, askMany, calledAs, plantSteps } from './central-rights.js';
import { split, listAt } from './state-lists.js';

const H = 3600e3, DAY = 24 * H;
export const LISTS = Object.freeze(['members', 'footings', 'stairs', 'plant', 'rc/elements']);
export const HOURS = Object.freeze([2, 8, 24, 72, 168, 336]), LONGEST = 14 * DAY, AGAIN = DAY, TURN = 600e3, NOTE = 120, ALL = 10000, ASKS = 20, WITH = 20;
export const mostOf = (n) => Math.min(2000, Math.max(50, Math.floor(n / 4)));
const KEY = /^(?:members|footings|stairs|plant|rc\/elements)\/#[\w.:-]{1,80}$/;
export const isKey = (k) => typeof k === 'string' && KEY.test(k), keyOf = (list, id) => list + '/#' + id;
const at = (k) => { const i = k.indexOf('/#'); return [k.slice(0, i), k.slice(i + 2)]; };

export function together(state, keys) {
  const has = new Map(LISTS.map((l) => [l, new Map((listAt(state, l) || []).map((x) => [String(x.id), x]))])), members = has.get('members'), on = new Map(), made = new Map(), seen = new Set(), out = [];
  for (const m of state.members || []) { if (m.attach && m.attach !== m.id) (on.get(m.attach) || on.set(m.attach, []).get(m.attach)).push(m.id); const g = typeof m.gen === 'string' && /^w\d+(?=:)/.exec(m.gen)?.[0]; if (g) (made.get(g) || made.set(g, []).get(g)).push(m.id); }
  for (const k of keys) {
    const [list, id] = at(k); if (seen.has(k) || !has.get(list)?.has(id)) continue;
    const group = [], add = (key) => { if (!seen.has(key)) { seen.add(key); group.push(key); return true; } return false; };
    const steel = (start) => { let top = start; for (let i = 0; i < 50 && members.get(top)?.attach && members.has(members.get(top).attach); i++) top = members.get(top).attach; const wait = [top, start]; for (let i = 0; i < wait.length && i < 1e5; i++) if (add(keyOf('members', wait[i]))) wait.push(...on.get(wait[i]) || []); };
    if (list === 'members') steel(id); else { add(k); if (list === 'plant') for (const m of made.get(id) || []) steel(m); }
    if (group.length) out.push(group);
  }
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
const ON = new Set([...LISTS, 'connections', 'welds', 'spotWelds']);
/** A whole list sent at once, as the things of it that are other. */
const steps = (list, now, after) => { const text = (s) => new Map((listAt(s, list) || []).map((x) => [String(x?.id), JSON.stringify(x)])), a = text(now), b = text(after); return [...new Set([...a.keys(), ...b.keys()])].filter((id) => a.get(id) !== b.get(id)).map((id) => [list, id]); };
export function heldWhy(held, u, ops, now, after, t) {
  if (!held.others(u, t)) return null;
  const things = new Map(), note = (list, id) => { const k = keyOf(list, id); if (!things.has(k)) things.set(k, [list, id]); };
  for (const op of ops) {
    if (op.o === 'g') continue;
    const { list, id } = split(op.path, op.o === 'add' || op.o === 'del' ? op.id : undefined);
    if (id) { if (ON.has(list)) note(list, id); continue; }
    if (op.o === 'ord') continue;   // only their order
    if (list === 'plant') for (const s of plantSteps(now, after)) note('plant', s.path[1].slice(1)); else for (const l of list === 'rc' ? ['rc/elements'] : ON.has(list) ? [list] : []) for (const [q, i] of steps(l, now, after)) note(q, i);
  }
  if (!things.size) return null;
  const find = (state) => { const maps = new Map(); return (list, id) => { let m = maps.get(list); if (!m) maps.set(list, m = new Map((listAt(state, list) || []).map((x) => [String(x?.id), x]))); return m.get(id); }; };
  return askMany(() => {
    for (const state of now === after ? [now] : [now, after]) { const get = find(state); for (const [list, id] of things.values()) { const x = get(list, id); if (x) for (const o of ownersOf(state, list, x)) { const r = o && held.of(keyOf(o.list, o.id), t); if (r && !mayTouch(r, u)) return { code: 'reserved', by: r.by, until: r.until, rs: r.id, what: calledAs(state, o.list, o.x) }; } } }
    return null;
  });
}

export function countOn(held, u, ops, state, t) {
  if (!held.others(u, t)) return []; const out = new Map(), SHOWN = ['issues', 'keptMarks', 'sendings'];
  askMany(() => { for (const op of ops) if (op.o === 'add' && op.path.length === 1 && SHOWN.includes(op.path[0])) for (const o of ownersOf(state, op.path[0], op.v)) { const k = o && keyOf(o.list, o.id), r = o && held.of(k, t); if (r && r.u !== u) (out.get(r.u) || out.set(r.u, { by: r.by, ids: new Set() }).get(r.u)).ids.add(k); } });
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
