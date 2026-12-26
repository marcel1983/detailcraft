/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank-open-table.js — the sizes of the openings of a tank by family, to choose one and put it in (tank-open-ui.js): what the standard gives each size, for the plate of the first course. Only where the standard was read.
 *   openFamilies(d, add, plate) → <details>, or null for a standard without a table here      d: the draft of the form; add(kind, size): put one in; plate() → the thickness of the first course as the form works it out, for when none was typed, or null
 *   familyRows(kind, { t, ca }) → { keys, rows [{ size, cells }] } figures in mm, '-' where that family has none
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { fig } from './tank/formulas.js';
import { SIZES, sizeOf } from './tank/openings.js';
import { OPEN_KINDS } from './tank-open.js';
import { kindName } from './tank/open-words.js';

const U = 'gen.tank.openui.', PLATE = 8, first = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const COLS = { od: (S) => S.od, tn: (S) => S.tn, hole: (S) => S.hole, pd: (S) => S.pad?.d, proj: (S) => S.proj, fd: (S) => S.flange?.od, bc: (S) => S.flange?.bc, n: (S) => S.flange?.n, bh: (S) => S.flange?.hole, low: (S) => S.low };
const NONE = { cpl: ['fd', 'bc', 'n', 'bh', 'tn', 'proj'], man: ['proj'], noz: [] };   // the projection of a manhole hangs on its flange, and a coupling is bought

export function familyRows(kind, { t = PLATE, ca = 0 } = {}) {
  const keys = Object.keys(COLS).filter((k) => !NONE[kind].includes(k)); return { keys, rows: SIZES[kind].map((size) => { const S = sizeOf({ kind, size, pad: 'auto', proj: null }, { code: 'api650-13', t, CA: ca }); return { size, cells: keys.map((k) => { const v = COLS[k](S); return v === null || v === undefined ? '-' : fig(v); }) }; }) };
}

const OPEN = new WeakSet();   // the lists whose table is open
export function openFamilies(d, add, plate = () => null) {
  if (d.code !== 'api650-13') return null; const typed = Number(/^\s*(?:\d+\s*x\s*)?(\d+(?:\.\d+)?)/i.exec(d.thicks || '')?.[1]), ca = Number(d['liquid.ca']) || 0, key = d.openings, box = el('details', { className: 'dc-fold', open: OPEN.has(key), dataset: { openFamilies: '' } }, el('summary', {}, tr(U + 'families')));
  const fill = () => { if (box.dataset.full) return; box.dataset.full = '1'; const known = typed > 0 ? typed : plate(), t = known > 0 ? known : PLATE;   // '8 6 6' or '4x8': the first course
    box.append(el('p', { className: 'dc-note' }, [tr(U + 'families.note', { t: fig(t) }), ...(ca > 0 ? [tr(U + 'families.ca', { ca: fig(ca) })] : []), ...(known > 0 ? [] : [tr(U + 'families.guess')])].join(' ')), ...OPEN_KINDS.flatMap((kind) => { const { keys, rows } = familyRows(kind, { t, ca }), name = tr(U + 'kind.' + kind); return [el('h4', { className: 'dc-sub' }, name), el('div', { className: 'dc-tank-table' }, el('table', { className: 'dc-table', 'aria-label': name }, el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, tr(U + 'size')), el('th', { scope: 'col' }, tr(U + 'add')), ...keys.map((k) => el('th', { scope: 'col' }, tr(U + 'fam.' + k))))),
    el('tbody', {}, ...rows.map((r) => { const what = kindName({ kind, size: r.size }, tr); return el('tr', {}, el('th', { scope: 'row' }, first(what)), el('td', {}, el('button', { type: 'button', className: 'btn-line btn-sm-dc', 'aria-label': tr(U + 'add') + ': ' + what, dataset: { openPick: kind + '.' + r.size }, onclick: () => add(kind, r.size) }, '+')), ...r.cells.map((v) => el('td', {}, v))); }))))]; }), el('p', { className: 'dc-note' }, tr(U + 'families.not'))); };
  if (OPEN.has(key)) fill(); box.addEventListener('toggle', () => { if (box.open) { OPEN.add(key); fill(); } else OPEN.delete(key); }); return box;
}
