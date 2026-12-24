/* SPDX-License-Identifier: Apache-2.0 */
/**
 * load-twice.js — a piece leaves once. What two people sent at the same time, or two copies of one model, can say otherwise: found here, for the loads view, the merge (cmp-merge.js), a copy
 * brought back (central-join.js) and the shop's server (server/room.mjs). No DOM.
 *
 *   leftOn(load) → Set of the pieces that left on a load that was sent and did arrive (those that did not come may go again)
 *   twiceSent(state) → [{ a, b, ids }]     pairs of sent loads with pieces of both, in the order of the list
 *   crossed(M, T) → [{ m, t, ids }]        what is on a load sent in M and on another one sent in T, and neither of them alone says so
 *   without(load, ids) → the load without those pieces, as if they had not left on it; null when nothing is left
 *   marksOn(load, ids) → their marks       freeName(name, taken) → 'name (2)', a name nobody has
 *   named(list, x, now) → the record with that name; the remnants of a nesting have it in theirs. mayName(list, x): not a nesting with a sheet that is cut, whose name is on the steel
 *   prodWhy(ops, now, after) → null, or { code: 'truck', what, by } | { code: 'name', what } | { code: 'bundle', what, by } for what an edit would do that the program itself refuses to a single person
 */
import { word } from './prod-rec.js';

const NAMED = ['lots', 'bundles', 'loads', 'plateNests'];
const rowsOf = (l) => (l.snap ? l.snap.rows.flatMap((r) => r.of || [r]) : []);
export const leftOn = (l) => { const miss = new Set(l.got?.miss || []); return new Set(rowsOf(l).map((r) => r.id).filter((id) => !miss.has(id))); };
const sent = (s) => (s.loads || []).filter((l) => l.snap);

export function twiceSent(state) {
  const by = new Map(), out = new Map(), list = sent(state), at = new Map(list.map((l, i) => [l, i]));
  for (const b of list) for (const id of leftOn(b)) { for (const a of by.get(id) || []) { const k = at.get(a) + ' ' + at.get(b); (out.get(k) || out.set(k, { a, b, ids: [] }).get(k)).ids.push(id); } (by.get(id) || by.set(id, []).get(id)).push(b); }
  return [...out.values()];
}
export function crossed(M, T) {
  const out = [], T1 = sent(T).map((t) => [t, leftOn(t)]), of = (s) => new Map((s.loads || []).map((l) => [l.id, leftOn(l)])), inM = of(M), inT = of(T);
  for (const m of sent(M)) { const has = inM.get(m.id); for (const [t, ids] of T1) { if (t.id === m.id) continue; const both = [...has].filter((id) => ids.has(id) && !inM.get(t.id)?.has(id) && !inT.get(m.id)?.has(id)); if (both.length) out.push({ m, t, ids: both }); } }
  return out;
}
export function without(load, ids) {
  const go = new Set(ids), r2 = (v) => Math.round(v * 100) / 100, rows = [], away = new Set();
  for (const r of load.snap?.rows || []) {
    if (!r.of) { if (go.has(r.id)) away.add(r.id); else rows.push(r); continue; }
    const of = r.of.filter((q) => !go.has(q.id)); if (!of.length) { away.add(r.id); continue; } rows.push(of.length === r.of.length ? r : { ...r, of, kg: Math.max(0, r2(r.kg - r.of.filter((q) => go.has(q.id)).reduce((s, q) => s + q.kg, 0))) });
  }
  if (!rows.length) return null; const { cg, ...snap } = load.snap, miss = load.got?.miss?.filter((id) => !go.has(id)), got = load.got && (({ miss: _, ...g }) => g)(load.got); void cg;   // where its weight was is not known any more
  return { ...load, items: load.items.filter((q) => !away.has(q.id)), snap: { ...snap, rows }, ...(got ? { got: { ...got, ...(miss?.length ? { miss } : {}) } } : {}) };
}
export const marksOn = (load, ids) => { const want = new Set(ids); return rowsOf(load).filter((r) => want.has(r.id)).map((r) => r.pos || r.m); };
export const mayName = (list, x) => list !== 'plateNests' || !(x.sheets || []).some((s) => s.cut);
export function named(list, x, now) {
  if (list !== 'plateNests') return { ...x, name: now };
  return { ...x, name: now, sheets: x.sheets.map((s) => (s.left ? { ...s, left: s.left.map((r) => (r.name.startsWith(x.name + '-') ? { ...r, name: word(now + r.name.slice(x.name.length), 60) } : r)) } : s)) };
}
export function freeName(name, taken) { const has = new Set([...taken].map((s) => s.toLowerCase())); let i = 2, out; do { const end = ` (${i++})`; out = word(name, 60 - end.length) + end; } while (has.has(out.toLowerCase())); return out; }

/** Names of a list that more than one record has. */
const shared = (list) => { const n = new Map(); for (const x of list || []) { const k = String(x?.name).toLowerCase(); n.set(k, (n.get(k) || 0) + 1); } return n; };
export function prodWhy(ops, now, after) {
  const wrote = new Set(ops.map((o) => o.path?.[0])); if (!NAMED.some((k) => wrote.has(k))) return null;
  if (wrote.has('loads')) { const had = new Map(twiceSent(now).map((q) => [q.a.id + ' ' + q.b.id, new Set(q.ids)])); for (const q of twiceSent(after)) { const id = q.ids.find((x) => !had.get(q.a.id + ' ' + q.b.id)?.has(x)); if (id === undefined) continue; const old = now.loads?.find((l) => l.id === q.a.id && l.snap && leftOn(l).has(id)) ? q.a : q.b; return { code: 'truck', what: marksOn(old, [id])[0] || '', by: old.name }; } }
  if (wrote.has('bundles')) { const of = (s) => { const m = new Map(); for (const b of s.bundles || []) for (const id of b.ids || []) (m.get(id) || m.set(id, []).get(id)).push(b); return m; }, had = of(now); for (const [id, l] of of(after)) if (l.length > 1 && l.length > (had.get(id)?.length || 0)) return { code: 'bundle', what: '', by: (had.get(id)?.[0] || l[0]).name }; }
  for (const k of NAMED) if (wrote.has(k)) { const had = shared(now[k]); for (const [name, n] of shared(after[k])) if (n > 1 && n > (had.get(name) || 0) && after[k].some((x) => String(x.name).toLowerCase() === name && mayName(k, x) && now[k]?.find((q) => q.id === x.id)?.name !== x.name)) return { code: 'name', what: after[k].find((x) => String(x.name).toLowerCase() === name).name }; }
  return null;
}
