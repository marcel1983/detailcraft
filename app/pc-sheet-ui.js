/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pc-sheet-ui.js — which sheets have a scan behind them, chosen in the tab, and the picture made in the browser (pc-sheet.js).
 *
 *   sheetTicks(K, r) → [node]        useOnSheets(store)
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { sheetsFor, setSheetPoints } from './pc-sheet.js';

export function sheetTicks(K, r) {
  const L = sheetsFor(K.ST.model.state), has = new Set(r.sheets || []), put = (set) => K.change('pc.undo.sheets', r, { sheets: set.size ? [...set] : undefined });
  return [el('p', { className: 'dc-note' }, tr('pc.sheets.note')), el('div', { className: 'dc-bg-acts' }, K.btn(tr('pc.sheets.all'), () => put(new Set(L.map((x) => x[0]))), { link: true, data: { pcSheetsAll: '' } }), K.btn(tr('pc.sheets.none'), () => put(new Set()), { link: true, off: !has.size, data: { pcSheetsNone: '' } })),
    el('div', { className: 'dc-pc-sheets', role: 'group', 'aria-label': tr('pc.sheets') }, ...L.map(([id, say]) => K.check(say, has.has(id), (on) => { const s = new Set(has); if (on) s.add(id); else s.delete(id); put(s); }, { pcSheet: id })))];
}
/** The picture as a JPEG no longer than `room` characters: coarser until it fits. */
function encode(rgba, w, h, room) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').putImageData(new ImageData(rgba, w, h), 0, 0); for (const q of [0.75, 0.6, 0.45, 0.3]) { const s = c.toDataURL('image/jpeg', q); if (s.length <= room) return s; }
  const d = document.createElement('canvas'); for (let k = 0.7; k > 0.1; k *= 0.7) { d.width = Math.max(1, Math.round(w * k)); d.height = Math.max(1, Math.round(h * k)); d.getContext('2d').drawImage(c, 0, 0, d.width, d.height); const s = d.toDataURL('image/jpeg', 0.6); if (s.length <= room) return s; } return null;
}
export const useOnSheets = (store) => setSheetPoints({ flat: (r) => { const e = store.look(r); return e.state === 'ok' ? e.flat : null; }, encode });
