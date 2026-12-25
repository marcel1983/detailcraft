/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sent-marks.js — the marks of what was sent to production (send-rec.js), for both ways of numbering (marks.js, marks-by-rule.js). No DOM.
 *
 * 1. A sent piece has the mark it was sent with, whatever the rules, the kept marks or the phases say now, and takes no part in the grouping.
 * 2. Every mark any sending ever had, one called off too, is taken, in capitals or not: nobody else gets it.
 * 3. An equal piece that was not sent does not join the mark, unless the sending says so (its `eq`).
 * 4. In a revision, and in a sending called off, a piece that is still as it was keeps its mark. When all the pieces of a mark were changed, and are alike, the mark goes with them; when only
 *    some were, those get another one. A piece added to the revision gets the mark of the pieces it is equal to.
 *
 *   sentMarks(state) → S, or undefined when nothing was sent (markOpts gives it to markParts as `sent`)
 *   pinned(S, of, { ids, print(id), mainOf(id) }) → { at: Map(piece → mark), closed(mark) }      of: 'asm' | 'part'; ids: the pieces there are; print: what one is now (marks.js print)
 *   S.names[of]: Set of all those marks · S.taken[of]: the same in lower case · S.ids[of]: the pieces that were ever sent · S.no: Map(main part → its position number)
 *   freeOf(S, kept) → the kept marks without those of the sendings
 *      where a mark went in several sendings, what the last of them says of equal pieces is what counts
 *   sheetRows(state, marks, id?) → marks for drawing sheets: where a mark is shared with later sendings (`eq`), its row has only the pieces of the sending `id`, and says so (row.sent); without id, those
 *       that were not sent yet, or, when all were, those of the last sending. The same marks when nothing is shared
 *   countText(row) → '3', or '3 (Sending 1)'
 */
import { saySending } from './send-rec.js';

export function sentMarks(state) {
  const all = state.sendings; if (!all?.length) return undefined;
  const S = { asm: [], part: [], taken: { asm: new Set(), part: new Set() }, names: { asm: new Set(), part: new Set() }, no: new Map(), open: new Set(), ids: { asm: new Set(), part: new Set() } };
  // those that hold their pieces first: a piece of a sending called off may have gone with a later one
  for (const x of [...all.filter((q) => !q.void), ...all.filter((q) => q.void)]) {
    const off = new Set(x.off || []), free = x.void ? null : new Set(x.open?.ids || []), add = x.void ? new Set() : new Set(x.open?.add || []);
    for (const of of ['asm', 'part']) {
      const closed = of === 'asm' ? x.eq < 2 : x.eq < 1;
      for (const r of x[of]) { S[of].push({ m: r.m, s: r.s, ids: r.ids, free, add, off, closed }); for (const id of r.ids) S.ids[of].add(id); if (!x.void) S.open[closed ? 'delete' : 'add'](of + ':' + r.m); if (of === 'asm' && r.n && !x.void) r.ids.forEach((id, i) => S.no.set(id, r.n[i])); }
      for (const b of [x, ...(x.past || [])]) for (const r of b[of]) { S.taken[of].add(r.m.toLowerCase()); S.names[of].add(r.m); }
    }
  }
  // a mark that went in two sendings and is closed now: of one called off, its pieces are left behind like any other
  for (const of of ['asm', 'part']) { const held = new Set(S[of].filter((r) => r.free).map((r) => r.m)); S[of] = S[of].filter((r) => r.free || !held.has(r.m) || S.open.has(of + ':' + r.m)); }
  return S;
}

export function pinned(S, of, { ids, print, mainOf }) {
  const at = new Map(), here = new Set(ids), is = new Map(), main = (id) => (of === 'asm' ? id : mainOf(id));
  for (const r of S[of]) {
    const loose = [], held = [];
    for (const id of r.ids) if (here.has(id) && !at.has(id)) (!(r.free === null || r.free.has(main(id))) || print(id) === r.s ? held : loose).push(id);
    if (!held.length && loose.length && loose.every((id) => print(id) === print(loose[0]))) held.push(...loose);
    for (const id of held) at.set(id, r.m);
    if (held.length) is.set(r, print(held[0]));
  }
  for (const [r, form] of is) if (r.add.size) for (const id of here) if (!at.has(id) && r.add.has(main(id)) && print(id) === form) at.set(id, r.m);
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
export const countText = (row) => (row.sent ? row.count + ' (' + row.sent + ')' : row.count);
