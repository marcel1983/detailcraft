/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank-roof-ui.js — the roof in the tank's form (gen-ui.js): the button that puts one on with usual values, and what is said of the one that would be made: its sizes, what the standard asks of it and what nobody checked.
 *   roofButton(draft, put) → [node]: put(values)          roofBox(P, rec) → node      P: stats.roof (gen-tank-roof.js)
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { offerRoof } from './tank-roof.js';
import { roofLines, roofPart, madeText, askText, okText, weightText } from './tank/roof-words.js';

export function roofButton(draft, put) {
  const v = offerRoof(draft); return v ? [el('div', { className: 'dc-block', dataset: { tankRoofPut: '' } }, el('p', { className: 'dc-note' }, tr('gen.tank.roof.put.note')), el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { tankRoofBtn: '' }, onclick: () => put(v) }, tr('gen.tank.roof.put')))] : [];
}
export function roofBox(P, rec) {
  const sys = rec.units, cell = (v, cls = '') => el('td', cls ? { className: cls } : {}, v), weigh = weightText(P, rec, tr), bad = (r) => (r.ok === false ? 'dc-tank-no' : '');
  return el('div', { dataset: { tankRoof: '' } }, el('dl', { className: 'dc-props dc-block' }, ...roofLines(P, rec, tr).flatMap(([id, k, v]) => [el('dt', { className: 'k' }, k), el('dd', { className: 'v', dataset: { roofOut: id } }, v)])),
    el('div', { className: 'dc-tank-table' }, el('table', { className: 'dc-table', dataset: { tankRoofRows: '' } }, el('thead', {}, el('tr', {}, ...['what', 'made', 'ask', 'result'].map((k) => el('th', { scope: 'col' }, tr('gen.tank.roof.col.' + k))))), el('tbody', {}, ...P.rows.map((r) => el('tr', { dataset: { roofRow: r.id } }, cell(roofPart(r, tr)), cell(madeText(r, sys)), cell(askText(r, sys, tr)), cell(okText(r, tr), bad(r))))))),
    ...(weigh ? [el('p', { className: 'dc-note is-warn', dataset: { roofWeights: '' } }, weigh)] : []));
}
