/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sent-marks.js — the marks of what was sent to production (send-rec.js), for both ways of numbering (marks.js, marks-by-rule.js). No DOM.
 *
 * 1. A sent piece has the mark it was sent with, whatever the rules, the kept marks or the phases say now, and takes no part in the grouping.
 * 2. Every mark any sending ever had, one called off too, is taken, in capitals or not: nobody else gets it.
 * 3. An equal piece that was not sent does not join the mark, unless the sending says so (its `eq`).
 * 4. In a revision, and in a sending called off, a piece that is still as it was keeps its mark. When all the pieces of a mark were changed, and are alike, the mark goes with them; when only
 *    some were, those get another one. All of them: of every sending the mark went in, as one mark may not name two different pieces that are both in the shop. A piece added to the revision
 *    gets the mark of the pieces it is equal to.
 *
 *   sentMarks(state) → S, or undefined when nothing was sent (markOpts gives it to markParts as `sent`)
 *   pinned(S, of, { ids, print(id), mainOf(id) }) → { at: Map(piece → mark), closed(mark) }      of: 'asm' | 'part'; ids: the pieces there are; print: what one is now (marks.js print)
 *   S.names[of]: Set of all those marks · S.taken[of]: the same in lower case · S.ids[of]: the pieces that were ever sent · S.no: Map(main part → its position number)
 *   freeOf(S, kept) → the kept marks without those of the sendings
 *      where a mark went in several sendings, it is closed when any of them closes it
 *   sheetRows(state, marks, id?) → marks for drawing sheets: where a mark is shared with later sendings (`eq`), its row has only the pieces of the sending `id`, and says so (row.sent); without id, those
 *       that were not sent yet, or, when all were, those of the last sending. The same marks when nothing is shared
 *   sameNow(marks, kind, a, b) → are two pieces the same now, by the mark rules of the project where it has any     kind: 'assembly' | 'shop'
 *   countText(row) → '3', or '3 (Sending 1)'
 */
import { saySending, printsOf } from './send-rec.js';

export function sentMarks(state) {
  const all = state.sendings; if (!all?.length) return undefined;
  const S = { asm: [], part: [], taken: { asm: new Set(), part: new Set() }, names: { asm: new Set(), part: new Set() }, no: new Map(), open: new Set(), ids: { asm: new Set(), part: new Set() } }, shut = new Set();
  // those that hold their pieces first: a piece of a sending called off may have gone with a later one
  for (const x of [...all.filter((q) => !q.void), ...all.filter((q) => q.void)]) {
    const off = new Set(x.off || []), free = x.void ? null : new Set(x.open?.ids || []), add = x.void ? new Set() : new Set(x.open?.add || []);
    for (const of of ['asm', 'part']) {
      const closed = of === 'asm' ? x.eq < 2 : x.eq < 1;
      for (const r of x[of]) { S[of].push({ m: r.m, was: printsOf(r), ids: r.ids, free, add, off, closed }); for (const id of r.ids) S.ids[of].add(id); if (!x.void) (closed ? shut : S.open).add(of + ':' + r.m); if (of === 'asm' && r.n && !x.void) r.ids.forEach((id, i) => S.no.set(id, r.n[i])); }
      for (const b of [x, ...(x.past || [])]) for (const r of b[of]) { S.taken[of].add(r.m.toLowerCase()); S.names[of].add(r.m); }
    }
  }
  for (const k of shut) S.open.delete(k);
  // a mark that went in two sendings and is closed now: of one called off, its pieces are left behind like any other
  for (const of of ['asm', 'part']) { const held = new Set(S[of].filter((r) => r.free).map((r) => r.m)); S[of] = S[of].filter((r) => r.free || !held.has(r.m) || S.open.has(of + ':' + r.m)); }
  return S;
}

export function pinned(S, of, { ids, print, mainOf }) {
  const at = new Map(), here = new Set(ids), is = new Map(), main = (id) => (of === 'asm' ? id : mainOf(id));
  const by = new Map(), mine = new Set(); for (const r of S[of]) (by.get(r.m) || by.set(r.m, []).get(r.m)).push(r);
  const pin = (r, ids) => { for (const id of ids) at.set(id, r.m); if (ids.length) is.set(r, new Set(ids.map(print))); };
  for (const off of [false, true]) for (const [m, all] of by) {   // those called off last: what the shop has comes first
    const rows = all.filter((r) => (r.free === null) === off).map((r) => { const q = { r, loose: [], held: [] }; for (const id of r.ids) if (here.has(id) && !mine.has(id)) { mine.add(id); (!(off || r.free.has(main(id))) || print(id) === r.was.get(id) ? q.held : q.loose).push(id); } return q; });
    const went = off && all.find((r) => is.has(r)); if (went) { for (const q of rows) pin(q.r, [...q.held, ...q.loose].filter((id) => is.get(went).has(print(id)))); continue; }
    const loose = rows.flatMap((q) => q.loose), follow = !rows.some((q) => q.held.length) && loose.every((id) => print(id) === print(loose[0]));
    for (const q of rows) pin(q.r, follow ? q.loose : q.held);
  }
  for (const [r, form] of is) if (r.add.size) for (const id of here) if (!at.has(id) && r.add.has(main(id)) && form.has(print(id))) at.set(id, r.m);
  return { at, closed: (m) => !S.open.has(of + ':' + m) };
}
export const freeOf = (S, kept) => (kept || []).filter((k) => !(k.id === 'asm:' + k.m ? S.taken.asm : k.id === 'part:' + k.m ? S.taken.part : new Set()).has(k.m.toLowerCase()));

export function sheetRows(state, marks, id = null) {
  if (marks.sheetRows || !state?.sendings?.some((x) => !x.void)) return marks;
  const all = state.sendings.filter((x) => !x.void), mine = id && all.find((x) => x.id === id), name = (x) => saySending({ ...x, name: '' });
  const rows = (of, list) => {
    const by = new Map(); for (const x of all) for (const r of x[of]) by.set(r.m, [...(by.get(r.m) || []), [x, new Set(r.ids)]]);
    return !by.size ? list : list.map((r) => {
      const went = by.get(r.mark); if (!went || (went.length < 2 && (of === 'asm' ? went[0][0].eq < 2 : went[0][0].eq < 1) && (went[0][0].open || r.ids.every((q) => went[0][1].has(q))))) return r;   // nobody else has it
      const own = mine && went.find(([x]) => x.id === id), left = r.ids.filter((q) => !went.some(([, ids]) => ids.has(q))), [x, ids] = own || (left.length ? [null, new Set(left)] : went.at(-1)), here = r.ids.filter((q) => ids.has(q));
      return here.length ? { ...r, ids: here, count: here.length, ...(x ? { sent: name(x) } : {}) } : r;
    });
  };
  return { ...marks, parts: rows('part', marks.parts), assemblies: rows('asm', marks.assemblies), sheetRows: true };
}
export function sameNow(marks, kind, a, b) {
  if (marks.print(kind, a) === marks.print(kind, b)) return true; if (!marks.byRule) return false;
  const x = marks.lies(a, kind === 'shop'), y = marks.lies(b, kind === 'shop'); return !!x && !!y && x.form === y.form;
}
export const countText = (row) => (row.sent ? row.count + ' (' + row.sent + ')' : row.count);
