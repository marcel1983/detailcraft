/* SPDX-License-Identifier: Apache-2.0 */
/**
 * send-guard.js — what was sent to production stays as it was sent (send-rec.js). No DOM. Beside lock.js, which compares records: a beam changed next to a sent column can drill the column without
 * touching its record, so here the steel itself is compared: every sent part before the edit and after it, with its holes, cuts, bevels, welds, shop bolts and studs, and what is welded to it.
 *
 *   sendGuard(model) → null when nothing is held; else { check(tx) } to be called when the edit is made: throws, in words, when something held is another thing. Called by Model.change.
 *   steelOf(state, built, mains) → Map(main part → text)     all of its steel as text: two that read alike are the same piece at the same place
 *   changedIn(now, after, cache) → [{ id, x }]     the held pieces that are not as they were in `now`, each with its sending
 *   sentWhy(now, after, cache) → null, or why an edit that came from elsewhere may not go in: { code: 'sent', what (marks), send } · { code: 'twice' … } · { code: 'sendno' }     (live.js, server/room.mjs)
 *   mayReach(ops) → is it to be looked at: does the edit write any list that makes steel, or a sending
 *   sayBroken(list) → the sentence
 * The app builds the model after each edit anyway: that build is taken here (model.made, or model.makeNow(state), detailcraft.js), so an edit is not much slower for it.
 * The model before and after are built by the same program, one after the other: an update of it that makes a joint some other way stops nobody.
 * A joint that leaves the sent steel alone is allowed. Undo and redo go on in their order, as with locks. The changes of a revision are allowed to the pieces it opens.
 */
import { build } from './build.js';
import { asmOfBuilt, markParts } from './marks.js';
import { markOpts } from './mark-rules.js';
import { shopBoltsOf } from './bolt-alike.js';
import { shopStuds } from './studs.js';
import { sameNow } from './sent-marks.js';
import { frozenIds, printsOf, saySending, live } from './send-rec.js';
import { t } from './i18n.js';

const OUT = new Set(['name', 'role', 'ifc', 'weight', 'setback', 'member', 'conn', 'where', 'whereKey', 'ref', 'area', 'mass', 'massFrom', 'label', 'source', 'oneSide', 'laid']);
const plain = (k, v) => (OUT.has(k) ? undefined : typeof v === 'number' ? Math.round(v * 1e4) / 1e4 + 0 : v), text = (v) => JSON.stringify(v, plain);
const partText = (p) => { const { holes, cuts, ...rest } = p, own = (l) => (l || []).map(({ id, ...q }) => text(q)).sort(); return text(rest) + own(holes).join() + '|' + own(cuts).join(); };

export function steelOf(state, built, mains) {
  const asmOf = asmOfBuilt(built), out = new Map([...mains].map((id) => [id, []])), members = new Map((state.members || []).map((m) => [m.id, m]));
  for (const p of built.parts) {
    const l = out.get(asmOf.get(p.id)); if (!l) continue;
    const m = p.member && members.get(p.member); l.push(p.id + ':' + partText(p) + (m ? JSON.stringify({ ...m, locked: undefined }) : ''));
  }
  for (const w of built.welds || []) { const l = out.get(asmOf.get(w.between[0])); if (l && w.between.every((id) => out.get(asmOf.get(id)) === l)) l.push('w' + text(w)); }
  for (const { id, ...w } of state.edgeWelds || []) out.get(asmOf.get(w.on))?.push('e' + text(w));
  const bolts = shopBoltsOf(built, asmOf, true);
  for (const [id, l] of out) { const st = shopStuds(built, id); for (const b of bolts?.get(id) || []) l.push('b' + text(b)); if (st) l.push('s' + text([st.spec, st.side, st.at])); out.set(id, l.sort().join('\n')); }
  return out;
}

/** Those held before the edit and still held by the same sending after it. */
const both = (a, b) => new Map([...a.asm].filter(([id, x]) => b.asm.get(id)?.id === x.id));
/** The same, but for those whose sending says something else now: two copies were joined, and the other one had sent a revision; its steel comes with its record (send-merge.js). */
const kept = (a, b) => { const same = new Map(), as = (x, y) => { if (!same.has(x.id)) same.set(x.id, said(x) === said(y)); return same.get(x.id); }; return new Map([...both(a, b)].filter(([id, x]) => as(x, b.asm.get(id)))); };
const compare = (held, was, is) => [...held].filter(([id]) => was.get(id) !== is.get(id)).map(([id, x]) => ({ id, x }));
export function changedIn(now, after, cache = {}) {
  const held = both(frozenIds(now), frozenIds(after)); if (!held.size) return [];
  const was = steelOf(now, build(now, { cache }), held.keys());
  return compare(held, was, steelOf(after, build(after, { cache }), held.keys()));
}

const KEPT = new WeakMap();   // model → { cache, v, state, steel }: the steel as the last edit left it
export function sendGuard(model) {
  const s = model.state; if (!s.sendings?.length) return null;
  const before = frozenIds(s); if (!before.asm.size) return null;
  const k = KEPT.get(model) || KEPT.set(model, { cache: {} }).get(model), key = [...before.asm.keys()].join();
  if (k.v !== model.version || k.state !== s || k.key !== key) Object.assign(k, { v: model.version, state: s, key, steel: steelOf(s, build(s, { cache: k.cache }), before.asm.keys()) });
  return {
    check(tx) {
      if (tx.steel === false) { k.v = model.version + 1; return; }   // only drawings: the steel is as it was
      const held = kept(before, frozenIds(s)), is = steelOf(s, (model.made || model.makeNow?.(s))?.built || build(s, { cache: k.cache }), held.keys()), bad = compare(held, k.steel, is);
      if (bad.length) { k.v = -1; throw new Error(sayBroken(bad)); }
      const all = frozenIds(s).asm; if ([...all.keys()].join() === key) k.v = model.version + 1; else k.v = -1;
    },
  };
}
export function sayBroken(list) {
  const by = new Map(); for (const { id, x } of list) { const m = x.asm.find((r) => r.ids.includes(id))?.m || '?'; (by.get(x) || by.set(x, new Set()).get(x)).add(m); }
  const some = (l) => l.slice(0, 8).join(', ') + (l.length > 8 ? ' …' : '');
  return t([...by.keys()].every((x) => x.open) ? 'send.err.held-open' : 'send.err.held', { marks: some([...new Set([...by.values()].flatMap((q) => [...q]))]), send: some([...by.keys()].map(saySending)) });
}

/** The lists an edit can change sent steel with, or the sendings. */
const REACH = new Set(['members', 'connections', 'stairs', 'plant', 'gens', 'bolts', 'welds', 'spotWelds', 'edgeWelds', 'profiles', 'ownConns', 'sendings']);
export const mayReach = (ops) => ops.some((o) => REACH.has(o.path?.[0]));
const said = (x) => JSON.stringify([x.no, x.eq, x.rev, x.at, x.asm, x.part, x.sheets, x.file, x.past || []]);
export function sentWhy(now, after, cache = {}) {
  if (!now.sendings?.length && !after.sendings?.length) return null;
  const was = new Map((now.sendings || []).map((x) => [x.id, x])), nos = new Set(), held = new Map();
  const fresh = [], goes = (x) => (!x || x.void ? [] : [...x.asm.flatMap((r) => r.ids), ...(x.open?.add || [])]);   // its pieces, and those that wait in its open revision
  for (const x of after.sendings || []) {
    const a = was.get(x.id), what = x.asm.map((r) => r.m).slice(0, 8).join(', '), send = saySending(x);
    if (!a || said(a) !== said(x)) fresh.push(x);
    if (nos.has(x.no) && !(a && a.no === x.no && [...was.values()].filter((q) => q.no === x.no).length > 1)) return { code: 'sendno', what, send };
    nos.add(x.no);
    if (a && !a.open && said(a) !== said(x)) return { code: 'sent', what, send };   // what was sent is not written again
    if (a?.open && !x.void) { const has = new Set(goes(x)), free = new Set(a.open.ids), r = a.asm.find((q) => q.ids.some((id) => !free.has(id) && !has.has(id))); if (r) return { code: 'sent', what: r.m, send }; }   // a revision takes back what it opened, nothing else
    const had = new Set(goes(a)); for (const id of goes(x)) { const o = held.get(id), isNew = !had.has(id); if (o && (isNew || o.isNew)) return { code: 'twice', what: x.asm.find((r) => r.ids.includes(id))?.m || o.x.asm.find((r) => r.ids.includes(id))?.m || '?', send: saySending(isNew ? o.x : x) }; held.set(id, { x, isNew }); }
  }
  // a closed mark goes to nobody else; what a sending had already stays its own in a revision
  const own = (x, of) => new Set([was.get(x.id), ...(was.get(x.id)?.past || [])].filter(Boolean).flatMap((b) => b[of].map((r) => r.m)));
  for (const x of fresh) for (const of of ['asm', 'part']) for (const r of x[of].filter((r) => !own(x, of).has(r.m))) for (const q of after.sendings) if (q !== x && [q, ...(q.past || [])].some((b) => b[of].some((y) => y.m.toLowerCase() === r.m.toLowerCase()))) {
    const shut = (z) => (of === 'asm' ? z.eq < 2 : z.eq < 1);
    if (shut(q.no > x.no && fresh.includes(q) ? x : q) && !(q.void && r.ids.some((id) => q[of].some((y) => y.ids.includes(id))))) return { code: 'twice', what: r.m, send: saySending(q) };
  }
  const bad = changedIn(now, after, cache);
  if (bad.length) return { code: 'sent', what: [...new Set(bad.map((q) => q.x.asm.find((r) => r.ids.includes(q.id))?.m || '?'))].slice(0, 8).join(', '), send: saySending(bad[0].x) };
  if (fresh.some((x) => !x.void)) {   // its pieces are what the one who sent them saw: a colleague's change may have come in first
    const built = build(after, { cache }), marks = markParts(built, markOpts(after));
    for (const x of fresh) if (!x.void) for (const [of, kind] of [['asm', 'assembly'], ['part', 'shop']]) for (const r of x[of]) if ([...printsOf(r)].some(([id, s]) => marks.print(kind, id) !== s)) return { code: 'moved', what: r.m, send: saySending(x) };
    // nor does one that others may have go out for another piece
    const at = { asm: marks.asmMark, part: marks.partMark }; for (const x of fresh) if (!x.void) for (const [of, kind] of [['asm', 'assembly'], ['part', 'shop']]) for (const r of x[of].filter((r) => !own(x, of).has(r.m))) for (const q of live(after)) if (q !== x) for (const y of q[of]) if (y.m === r.m && y.ids.some((id) => at[of].get(id) === y.m && !sameNow(marks, kind, id, r.ids[0]))) return { code: 'twice', what: r.m, send: saySending(q) };
  }
  return null;
}
export const holdsAny = (s) => live(s).length > 0;
