/* SPDX-License-Identifier: Apache-2.0 */
/**
 * asm-more-sheet.js — the second sheet of a shop piece of a stair with turns, landings and storeys that has more notes than its assembly sheet (drawings.js) has room for: the notes, and every piece attached
 * to it with its place, for the marks that stand close on a view of many pieces. No DOM.
 *   notesNo(mark)                                  → the sheet's number
 *   listNo(mark), asmListSheet(kit, G, marks, row) → the same for a part list too long for the assembly sheet
 *   asmNotesSheet(kit, { boxes, low, marks, mark, notes }) → the sheets; boxes = assemblyGeometry's, their points along, across and up from the start of the assembly; up: what the heights are measured from, when it is a flange (one-flange.js) and the third of each point is that
 */
import { t } from './i18n.js';
import { lenText, plateText } from './dim-style.js';
import { listOf, wrapTo } from './stair-sheet-more.js';

const LINE = 2.8;
export const MORE = ':r3', LIST = ':r4', notesNo = (mark) => 'A-' + mark + ' N', listNo = (mark) => 'A-' + mark + ' L';   // ':r3' as rail-plan.js has ':r2'
export function asmNotesSheet(kit, { boxes, low, marks, mark, notes, up = '' }) {
  const { w: W, h: H } = kit.SHEET, x0 = 22, mid = W / 2 + 4, y = H - 30, bottom = Math.max(18, kit.TB.h + 16);
  const r = (v) => Math.round(v * 2) / 2, span = (b, i) => { const v = b.pts.map((q) => q[i] - low[i]), a = r(Math.min(...v)), z = r(Math.max(...v)); return (a < 0 ? '−' : '') + lenText(Math.abs(a)) + ' – ' + (z < 0 ? '−' : '') + lenText(Math.abs(z)); };
  const rows = boxes.map((b) => [marks.partMark.get(b.part.id) || '', b.part.role || '', plateText(b.part.profileName), span(b, 0), span(b, 1), span(b, 2), Math.min(...b.pts.map((q) => q[0]))]).sort((a, b) => a[6] - b[6]).map((q) => q.slice(0, 6)), head = [t('sheet.parts.col.part'), t('sheet.st.piece'), t('sheet.parts.col.profile'), t('sheet.asm.more.along'), t('sheet.asm.more.across'), t(up ? 'sheet.heights.up' : 'sheet.asm.more.up')];
  // no line of the notes closer than LINE to the next, and no piece left out: what does not fit goes on to another sheet
  const fit = Math.floor((y - 5 - 24) / 4), most = Math.floor((y - 5 - bottom) / LINE), parts = [], pages = [[]]; for (let i = 0; i < rows.length; i += fit) parts.push(rows.slice(i, i + fit));
  let used = 0; for (const q of [...notes.map((n) => [n, true]), [up ? t('sheet.heights.places', { from: up }) : t('sheet.asm.more.from'), false]]) { const lines = wrapTo(q[0], W - 16 - mid, 2.1); if (used && used + lines.length > most) { pages.push([]); used = 0; } pages[pages.length - 1].push({ note: q[1] ? q[0] : null, lines }); used += lines.length; }
  return Array.from({ length: Math.max(parts.length, pages.length) }, (_, k) => {
    const S = kit.sheetBuilder(), nth = k ? ' (' + (k + 1) + ')' : '', cut = parts[k], said = pages[k]; kit.frameOfSheet(S); S.T(t('sheet.asm.more', { mark }) + nth, x0, H - 18, 4.2, { bold: true });
    if (cut) { const n0 = S.items.length; S.T(t('sheet.asm.more.places'), x0, y, 2.8, { bold: true }); listOf(S, x0, y - 5, [head, ...cut], { right: [3, 4, 5], room: mid - x0 - 8 }); S.says('places', cut, n0); }
    if (said) { const n1 = S.items.length, lines = said.flatMap((q) => q.lines), step = Math.min(3.8, (y - 5 - bottom) / lines.length); S.T(t('sheet.notes'), mid, y, 2.8, { bold: true }); lines.forEach((l, i) => S.T(l, mid, y - 5 - i * step, 2.1)); S.says('notes', said.filter((q) => q.note !== null).map((q) => q.note), n1); }
    return { id: 'assembly:' + mark + MORE + (k ? '.' + (k + 1) : ''), kind: 'assembly', number: notesNo(mark) + (k ? k + 1 : ''), title: t('sheet.asm.more.title', { mark }) + nth, scale: '—', S, sortKey: 0 };
  });
}
/** As many sheets as it takes, two columns on each where they fit. */
export function asmListSheet(kit, G, marks, row) {
  const { w: W, h: H } = kit.SHEET, top = H - 32, fit = Math.max(4, Math.floor((top - 3 - kit.TB.h - 14) / 4.6) - 2), T = kit.partList(kit.sheetBuilder(), G, marks, row, 22, top), two = 2 * T.w + 14 <= W - 22 - 10, out = [];
  for (let i = 0; i < T.all; ) {
    const S = kit.sheetBuilder(), n = out.length + 1, title = t('sheet.asm.more.list-title', { mark: row.mark }) + (n > 1 ? ' (' + n + ')' : ''); kit.frameOfSheet(S); S.T(title, 22, H - 18, 4.2, { bold: true });
    for (let c = 0; c < (two ? 2 : 1) && i < T.all; c++, i += fit) kit.partList(S, G, marks, row, 22 + c * (T.w + 14), top, Infinity, T.all > fit ? [i, i + fit] : null);
    out.push({ id: 'assembly:' + row.mark + LIST + (n > 1 ? '.' + n : ''), kind: 'assembly', number: listNo(row.mark) + (n > 1 ? n : ''), title, scale: '—', S, sortKey: 0 });
  }
  return out;
}
