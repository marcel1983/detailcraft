/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sheet-dir-ui.js — true north, typed in the window "How the sheets are written" (sheet-gen-ui.js), with a small sign that turns as one types: PN up, as on the plans, and N where true north is.
 *
 *   readNorth(text) → a number from 0 to under 360 to a tenth, null for nothing typed (not known), undefined for what is no such number
 *   northField(value, onchange) → { box, value() as readNorth }   box: the row of the window
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';

export function readNorth(text) {
  const s = String(text ?? '').trim().replace(/°$/, '').trim().replace(',', '.'); if (!s) return null;
  if (!/^\d{1,3}(\.\d*)?$|^\.\d+$/.test(s)) return undefined;
  const n = Number(s); return n < 360 ? Math.round(n * 10) % 3600 / 10 : undefined;
}
const NS = 'http://www.w3.org/2000/svg', svg = (tag, o, ...kids) => { const q = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(o)) q.setAttribute(k, v); q.append(...kids); return q; };
export function northField(value, onchange) {
  const input = el('input', { type: 'text', inputMode: 'decimal', size: 6, id: 'dc-says-north', value: value === undefined ? '' : String(value), dataset: { saysNorth: '' }, oninput: show }), why = el('span', { className: 'dc-note', id: 'dc-says-north-why' }), read = () => readNorth(input.value);
  input.setAttribute('aria-describedby', 'dc-says-north-why');
  const text = (s) => { const q = svg('text', { x: 0, y: -23, 'text-anchor': 'middle', 'font-size': 10, fill: 'currentColor' }); q.textContent = s; return q; }, arrow = svg('g', {}, svg('path', { d: 'M0-20 6 13 0 7-6 13Z', fill: 'currentColor' })), label = text(tr('sheet.dir.n'));
  const sign = svg('svg', { viewBox: '-36 -36 72 72', width: 72, height: 72, 'aria-hidden': 'true', class: 'dc-says-north-sign' }, svg('circle', { r: 16, fill: 'none', stroke: 'currentColor' }), svg('path', { d: 'M0 16V-20M-3-15 0-20 3-15', fill: 'none', stroke: 'currentColor' }), arrow, label, text(tr('sheet.dir.pn')));
  function draw() {
    const n = read(), known = typeof n === 'number', a = known ? n * Math.PI / 180 : 0, near = known && Math.min(n, 360 - n) < 45, pn = sign.lastChild;
    arrow.style.display = label.style.display = known ? '' : 'none'; arrow.setAttribute('transform', 'rotate(' + (known ? n : 0) + ')'); label.setAttribute('x', Math.sin(a) * 28); label.setAttribute('y', 3.5 - Math.cos(a) * 28);
    pn.setAttribute('x', near ? (Math.sin(a) >= 0 ? -13 : 13) : 0); pn.style.display = n === 0 ? 'none' : '';
    input.setAttribute('aria-invalid', String(n === undefined)); why.textContent = tr(n === undefined ? 'says.north.bad' : known ? 'says.north.shown' : 'says.north.none');
  }
  function show() { draw(); onchange(); }
  draw();
  return { box: el('div', { className: 'dc-says-north' }, el('div', {}, el('label', { htmlFor: 'dc-says-north' }, tr('says.north')), ' ', input, ' ', tr('says.north.unit'), el('br'), why), sign), value: read };
}
