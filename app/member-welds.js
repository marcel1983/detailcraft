/* SPDX-License-Identifier: Apache-2.0 */
/**
 * member-welds.js — the welds of a part, for the symbols on its own drawing. No DOM.
 *
 *   shopWelds(part, { weldsOf, byId, marks, ways, state }) → [{ w, other, mark }]: each weld, the part it joins to and that one's mark. weldsOf: Map part id → its
 *       welds; ways: how the pieces of this mark are welded (shop.js weldWays). A plate's only: a member's are on its assembly's drawing.
 *   drawMemberWelds(S, part, { ex, ey, fy, info }) → how many are not drawn, for the note. Called for every part that is not a plate, once its views are drawn:
 *       ex(x), ey(v) the elevation, fy(u) the flange's plan (null when the sheet has none), info.welds what shopWelds gave. S as drawings.js sheetBuilder:
 *       S.inView('part' | 'flange', …), S.mark('weld', weldId(w), tip, …). It draws none yet: state.sheetSetup.memberWelds is not read.
 */
export function shopWelds(part, { weldsOf, byId, marks }) {
  if (part.profile.kind !== 'PL') return [];
  return (weldsOf.get(part.id) || []).map((w) => { const o = w.between.find((x) => x !== part.id); return { w, other: byId.get(o), mark: marks.partMark.get(o) || '' }; });
}
export function drawMemberWelds(S, part, o) { return 0; }
