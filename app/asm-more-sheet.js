/* SPDX-License-Identifier: Apache-2.0 */
/**
 * asm-more-sheet.js — the second sheet of a shop piece of a stair with turns, landings and storeys that has more notes than its assembly sheet (drawings.js) has room for: the notes, and every piece attached
 * to it with its place, for the marks that stand close on a view of many pieces. No DOM.
 *   notesNo(mark)                                  → the sheet's number
 *   listNo(mark), asmListSheet(kit, G, marks, row) → the same for a part list too long for the assembly sheet
 *   asmNotesSheet(kit, { boxes, low, marks, mark, notes }) → the sheet; boxes = assemblyGeometry's, their points along, across and up from the start of the assembly; up: what the heights are measured from, when it is a flange (one-flange.js) and the third of each point is that
 */
import { t } from './i18n.js';
import { lenText, plateText } from './dim-style.js';
import { listOf, wrapTo } from './stair-sheet-more.js';

export const MORE = ':r3', LIST = ':r4', notesNo = (mark) => 'A-' + mark + ' N', listNo = (mark) => 'A-' + mark + ' L';   // ':r3' as rail-plan.js has ':r2'
export function asmNotesSheet(kit, { boxes, low, marks, mark, notes, up = '' }) {
  const S = kit.sheetBuilder(), { w: W, h: H } = kit.SHEET, x0 = 22, mid = W / 2 + 4; kit.frameOfSheet(S); S.T(t('sheet.asm.more', { mark }), x0, H - 18, 4.2, { bold: true });
  const r = (v) => Math.round(v * 2) / 2, span = (b, i) => { const v = b.pts.map((q) => q[i] - low[i]), a = r(Math.min(...v)), z = r(Math.max(...v)); return (a < 0 ? '−' : '') + lenText(Math.abs(a)) + ' – ' + (z < 0 ? '−' : '') + lenText(Math.abs(z)); };
  const rows = boxes.map((b) => [marks.partMark.get(b.part.id) || '', b.part.role || '', plateText(b.part.profileName), span(b, 0), span(b, 1), span(b, 2), Math.min(...b.pts.map((q) => q[0]))]).sort((a, b) => a[6] - b[6]).map((q) => q.slice(0, 6)), head = [t('sheet.parts.col.part'), t('sheet.st.piece'), t('sheet.parts.col.profile'), t('sheet.asm.more.along'), t('sheet.asm.more.across'), t(up ? 'sheet.heights.up' : 'sheet.asm.more.up')];
  let y = H - 30; const n0 = S.items.length; S.T(t('sheet.asm.more.places'), x0, y, 2.8, { bold: true });
  const fit = Math.floor((y - 5 - 24) / 4), cut = rows.slice(0, fit); listOf(S, x0, y - 5, [head, ...cut], { right: [3, 4, 5], room: mid - x0 - 8 }); S.says('places', cut, n0); if (rows.length > cut.length) S.T(t('sheet.asm.more.rest', { n: rows.length - cut.length }), x0, 18, 2.1);
  const n1 = S.items.length; S.T(t('sheet.notes'), mid, y, 2.8, { bold: true }); y -= 5; const lines = [...notes, up ? t('sheet.heights.places', { from: up }) : t('sheet.asm.more.from')].flatMap((q) => wrapTo(q, W - 16 - mid, 2.1)), step = Math.min(3.8, (y - Math.max(18, kit.TB.h + 16)) / lines.length); for (const l of lines) { S.T(l, mid, y, 2.1); y -= step; } S.says('notes', notes, n1);
  return { id: 'assembly:' + mark + MORE, kind: 'assembly', number: notesNo(mark), title: t('sheet.asm.more.title', { mark }), scale: '—', S, sortKey: 0 };
}
export function asmListSheet(kit, G, marks, row) {
  const S = kit.sheetBuilder(), title = t('sheet.asm.more.list-title', { mark: row.mark }); kit.frameOfSheet(S); S.T(title, 22, kit.SHEET.h - 18, 4.2, { bold: true }); kit.partList(S, G, marks, row, 22, kit.SHEET.h - 32);
  return { id: 'assembly:' + row.mark + LIST, kind: 'assembly', number: listNo(row.mark), title, scale: '—', S, sortKey: 0 };
}
