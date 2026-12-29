/* SPDX-License-Identifier: Apache-2.0 */
/**
 * send-merge.js — two copies of a model joined (cmp-merge.js) when something of either was sent to production (send-rec.js). No DOM. What the shop has is not changed by the other copy without asking.
 *
 *   joinSendings(S, mine, theirs, ask) → [{ list, was, now }] sendings of theirs that got another number. S: the joined state, whose lists it changes. It asks (cmp-merge.js ask):
 *     'sent'    a piece that one sent was changed by the other: 'sent' as it was sent · 'open' the change stays, in a revision open on that sending. q.pieces: ids, q.marks
 *     'sent2'   both sent the same pieces: 'mine' | 'theirs' whose they are; the other sending keeps its files, and says so (`off`)
 *   One mark that each sent for other pieces stays in both, as its steel may be cut: Problems says it (send-check.js).
 */
import { build } from './build.js';
import { sameThing } from './cmp-diff.js';
import { asmOfBuilt } from './marks.js';
import { membersOf } from './conn-kinds.js';
import { steelOf } from './send-guard.js';
import { frozenIds, onlyRow, live, inSendingOrder, nextNo, saySending } from './send-rec.js';
import { localDay } from './numtext.js';
import { t } from './i18n.js';

const KEPT = new WeakMap(), builtOf = (s) => { let b = KEPT.get(s); if (!b) KEPT.set(s, b = build(s)); return b; }, idsOf = (x) => x.asm.flatMap((r) => r.ids), clone = (x) => structuredClone(x), ownerOf = (id) => String(id).split('.')[0];
const marksOf = (x, ids) => [...new Set(x.asm.filter((r) => r.ids.some((id) => ids.includes(id))).map((r) => r.m))];
const J = (x) => JSON.parse(JSON.stringify(x)), noKg = ({ kg, ...x }) => x, bodyOf = ({ rev, at, by, note, kg, asm, part, sheets, file }) => clone({ rev, at, ...(by ? { by } : {}), ...(note ? { note } : {}), ...(kg ? { kg } : {}), asm, part, sheets, file });

/** The records that make these assemblies, as copy A has them, put into S. wide: with the members at the other end of their joints. */
function putBack(S, A, ids, wide) {
  const b = builtOf(A), asmOf = asmOfBuilt(b), want = new Set(ids), own = { members: new Set(), connections: new Set(), stairs: new Set(), plant: new Set() };
  for (const p of b.parts) if (want.has(asmOf.get(p.id))) { if (p.member) own.members.add(p.member); if (p.conn) own.connections.add(p.conn); if (p.stair) own.stairs.add(p.stair); if (p.plant) own.plant.add(p.plant); }
  const on = (c) => membersOf(c).some((id) => own.members.has(id)), was = new Set((A.connections || []).filter(on).map((c) => c.id)); for (const id of was) own.connections.add(id);
  const first = new Set(own.members);
  if (wide) for (const c of A.connections || []) if (was.has(c.id)) membersOf(c).forEach((id) => own.members.add(id));
  S.connections = S.connections.filter((c) => own.connections.has(c.id) || !membersOf(c).some((id) => first.has(id)));   // a joint made since to one of them
  for (const [k, set] of Object.entries(own)) for (const id of set) { const x = (A[k] || []).find((q) => q.id === id), i = (S[k] || []).findIndex((q) => q.id === id); if (x && i >= 0) S[k][i] = clone(x); else if (x) (S[k] ||= []).push(clone(x)); }
  for (const k of ['welds', 'spotWelds', 'edgeWelds', 'bolts']) {   // a bolt only when it is tied to one of them
    const mine = (w) => [w.on || []].flat().map(ownerOf).some((id) => own.members.has(id) || own.connections.has(id)), back = (A[k] || []).filter(mine), ids = new Set(back.map((w) => w.id)), l = [...(S[k] || []).filter((w) => !mine(w) && !ids.has(w.id)), ...back.map(clone)];
    if (l.length || k === 'bolts') S[k] = l; else delete S[k];
  }
  const has = new Set(S.members.map((m) => m.id)); for (const m of S.members) if (m.attach && !has.has(ownerOf(m.attach))) { delete m.attach; delete m.weld; delete m.role; }
}

export function joinSendings(S, mine, theirs, ask) {
  const names = []; if (!S.sendings?.length) return names;
  // whose steel each was sent from: of one that is in both, revised in one of them, the copy its record was taken from
  const inOf = (M, x) => (M.sendings || []).find((q) => q.id === x.id), from = new Map(S.sendings.map((x) => { const m = inOf(mine, x), y = inOf(theirs, x); return [x.id, m && (!y || sameThing(m, x)) ? mine : y ? theirs : mine]; })), shared = new Set(S.sendings.filter((x) => inOf(mine, x) && inOf(theirs, x)).map((x) => x.id)), at = (x) => S.sendings.findIndex((q) => q.id === x.id);
  // two that got the same number: theirs is the next one
  for (const x of S.sendings) if (from.get(x.id) === theirs && !shared.has(x.id) && S.sendings.some((q) => q !== x && q.no === x.no && inOf(mine, q))) { const was = saySending(x); x.no = nextNo(S.sendings); names.push({ list: 'sendings', was, now: saySending(x) }); }
  // the same pieces sent in both
  const l = live(S); for (const x of l) for (const y of l) if (from.get(x.id) === mine && from.get(y.id) === theirs) {
    const has = new Set(idsOf(y)), both = idsOf(x).filter((id) => has.has(id)); if (!both.length) continue;
    const c = ask({ key: 'sent2:' + x.id + ':' + y.id, why: 'sent2', list: 'sendings', id: x.id, other: y.id, a: null, m: x, t: y, options: ['mine', 'theirs'], pieces: both, marks: marksOf(x, both) }), lose = c === 'theirs' ? x : y, b = builtOf(from.get(lose.id)), asmOf = asmOfBuilt(b), off = new Set(both);
    const cut = (rows, main) => rows.map((r) => J(onlyRow(r, (id) => !off.has(main(id))))).filter((r) => r.ids.length);

    S.sendings[at(lose)] = { ...noKg(lose), asm: cut(lose.asm, (id) => id), part: cut(lose.part, (id) => asmOf.get(id)), past: [...(lose.past || []), { ...bodyOf(lose), why: t('mrg.sent2.said', { n: both.length }) }], off: [...new Set([...(lose.off || []), ...both])] };
  }
  // a piece that waits in the revision of one and went out with another sending is that one's; nor does one wait in two
  const waits = new Set(); for (const x of live(S)) if (x.open?.add?.length) { const gone = new Set(live(S).flatMap((q) => (q === x ? [] : idsOf(q)))), add = x.open.add.filter((id) => !gone.has(id) && !waits.has(id)); for (const id of add) waits.add(id); if (add.length < x.open.add.length) S.sendings[at(x)] = { ...x, open: { ...x.open, add } }; }
  // what one sent, changed by the other
  const diff = () => { const now = build(S), out = []; for (const x of live(S)) { const A = from.get(x.id); if (!A) continue; const ids = idsOf(x).filter((id) => frozenIds(S).asm.get(id)?.id === x.id && !(A.sendings.find((q) => q.id === x.id)?.open?.ids || []).includes(id)), was = steelOf(A, builtOf(A), ids), is = steelOf(S, now, ids), bad = ids.filter((id) => was.get(id) !== is.get(id)); if (bad.length) out.push({ x, A, ids: bad }); } return out; };
  const said = new Map();
  for (const q of diff()) { const c = ask({ key: 'sent:' + q.x.id, why: 'sent', list: 'sendings', id: q.x.id, a: null, m: q.x, t: q.x, side: q.A === mine ? 'mine' : 'theirs', options: ['sent', 'open'], pieces: q.ids, marks: marksOf(q.x, q.ids) }); said.set(q.x.id, c || 'sent'); if (c === 'open') reopen(q); else putBack(S, q.A, q.ids, false); }
  if (said.size) { for (const q of diff()) if (said.get(q.x.id) !== 'open') putBack(S, q.A, q.ids, true); for (const q of diff()) reopen(q); }   // what cannot be put back any other way is not hidden: a revision is open on it
  function reopen(q) { const i = at(q.x), x = S.sendings[i]; S.sendings[i] = { ...x, open: { at: x.open?.at || localDay(), by: x.open?.by || '', why: x.open?.why || t('mrg.sent.why'), ids: [...new Set([...(x.open?.ids || []), ...q.ids])], add: x.open?.add || [] } }; }
  inSendingOrder(S.sendings); return names;
}
