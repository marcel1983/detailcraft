/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sheet-finish.js — what happens to a sheet between drawing its views and its title block, the same for every kind of sheet. No DOM.
 *
 *   finishSheet(sheet, ctx) → sheet, with `adjust` (dim-adjust.js) and `hash`. The order of its steps is in sheet-context.js: the edits know
 *       the drawn items by their position, so nothing may be taken away before applyEdits, and nothing may be added to the drawing after the hash.
 *       The clouds and the title block follow in drawings.js makeSet and shop.js shopDrawing.
 *   shiftView(sheet, id, [dx, dy]) → true when the sheet has that view: moves all that belongs to it (items by their `vw`, the regions of the
 *       clouds, the points and boxes of the dimensions, its welds and marks, its frame), so that dimensions, notes and clouds follow it
 *   orphan(sheet, list, id, why) → says that a record of `list` ('annots', 'sheetEdits', 'userViews') has nothing to hold on to: sheet.orphans.
 *       An orphan is not drawn, so it is in no file and in no hash
 */
import { applyEdits } from './dim-adjust.js';
import { contentHash } from './issues.js';
import { issuedHash } from './sheet-lang.js';
import { drawUserViews } from './user-views.js';
import { moveMarks, moveViews, frameOf } from './sheet-moves.js';
import { drawAnnots } from './annotations.js';
import { cloudBackground } from './pc-sheet.js';

/** The list `a` with the contents of `b`: the sheet builder's functions keep writing to it. */
const refill = (a, b) => { if (a === b) return; a.length = 0; for (const x of b) a.push(x); };

export function finishSheet(sheet, ctx) {
  const S = sheet.S;
  drawUserViews(sheet, ctx);
  const ed = applyEdits(S, S.track.groups, ctx.recs.dimEdits.get(sheet.id) || [], S.track.frames, frameOf(sheet));
  refill(S.items, ed.items); refill(S.dims, ed.dims);
  sheet.adjust = ed.adjust;
  moveMarks(sheet, ctx);
  moveViews(sheet, ctx);
  drawAnnots(sheet, ctx);
  const after = cloudBackground(sheet, ctx);   // a laser scan behind it: before the hash, what it cannot show after it
  Object.assign(sheet, issuedHash(contentHash(S.items), sheet.id, ctx.info?.issues || ctx.state?.issues, ctx.plain));
  after?.();
  return sheet;
}

export const orphan = (sheet, list, id, why) => { sheet.S.orphans.push({ list, id, why }); };

export function shiftView(sheet, id, [dx, dy]) {
  const S = sheet.S, here = S.views.find((v) => v.id === id), pt = (p) => [p[0] + dx, p[1] + dy];
  if (!here && !S.items.some((it) => it.vw === id)) return false;
  const box = (b) => ({ ...b, x0: b.x0 + dx, x1: b.x1 + dx, y0: b.y0 + dy, y1: b.y1 + dy });
  const frame = (f) => { f.ax += dx; f.ay += dy; f.box = box(f.box); };
  S.items.forEach((it, i) => {
    if (it.vw !== id) return;
    const q = it.k === 'circle' ? { ...it, c: pt(it.c) } : it.k === 'path' ? { ...it, pts: it.pts.map(pt) } : { ...it, x: it.x + dx, y: it.y + dy };
    if (it.dimRec) { const d = it.dimRec.dir === 'h' ? dy : dx, from = it.dimRec.from; q.dimRec = { ...it.dimRec, from: it.dimRec.dir === 'a' ? from.map(([x, y]) => [x + dx, y + dy]) : Array.isArray(from) ? from.map((v) => v + d) : from + d }; }   // where its extension lines start (dwgout.js)
    S.items[i] = q;
  });
  S.regions.forEach((g, i) => { if (g.vw === id) S.regions[i] = box(g); });
  for (const w of S.welds) if (w.vw === id) { w.x += dx; w.y += dy; }
  for (const m of S.marks) if (m.view === id) m.tip = pt(m.tip);
  for (const f of S.track.frames) if (f.view === id) frame(f);
  if (here) frame(here);
  for (const g of sheet.adjust?.groups || []) if (g.vw === id) { g.box = box(g.box); if (g.at) g.at = g.at.map((v) => v + (g.dir === 'h' ? dx : dy)); }
  for (const s of sheet.adjust?.snaps || []) if (s.view === id) s.p = pt(s.p);
  return true;
}
