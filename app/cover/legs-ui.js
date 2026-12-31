/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cover/legs-ui.js — the table where a bent sheet is typed leg by leg (legs.js): a sheet with a shape of its own today, and any trim that is a row of legs. It knows nothing of ribs, laps or roofs, and keeps nothing:
 * who uses it holds the legs, and draws the table again after each change.
 *
 *   legsTable({ legs, set, U, id, picked, pick, wrong, many }) → element
 *     legs     [[length, angle], …] in millimetres and degrees (legs.js); null for what is not typed yet
 *     set      (legs) → what to do with the changed ones            U    the boxes and the units (unit-box.js)
 *     picked, pick(n)     the leg that is shown in the drawing      wrong(text, input)     a number that cannot be read
 *     many     true: it has a button to repeat the legs, as the ribs of a sheet do
 */
import { el } from '../ui-util.js';
import { t as tr } from '../i18n.js';
import { LEGS, flipped, reversed, repeated } from './legs.js';

export function legsTable({ legs, set, U, id = 'dc-legs', picked = null, pick = () => {}, wrong = () => {}, many = false }) {
  const whole = legs.length > 0 && legs.every((l) => Number.isFinite(l?.[0]) && Number.isFinite(l?.[1])), full = legs.length >= LEGS.most, put = (i, k, v) => set(legs.map((l, j) => (j === i ? (k ? [l[0], v] : [v, l[1]]) : [...l])));
  const btn = (label, onclick, { off = false, data = {}, cls = 'btn-line', name } = {}) => el('button', { type: 'button', className: cls + ' btn-sm-dc', disabled: off, dataset: data, 'aria-label': name, title: name, onclick }, label), icon = (k) => el('i', { className: 'bi bi-' + k, 'aria-hidden': 'true' });
  const rows = legs.map((l, i) => { const n = i + 1, row = el('tr', { className: n === picked ? 'is-on' : '', dataset: { leg: String(n) } }, el('th', { scope: 'row' }, String(n)),
    el('td', {}, U.box(l[0], (v) => put(i, 0, v), { min: LEGS.min, max: LEGS.max, id: id + '-l' + n, label: tr('legs.len.n', { n }), wrong })), el('td', {}, U.box(l[1], (v) => put(i, 1, v), { kind: 'num', min: -360, max: 360, id: id + '-a' + n, label: tr('legs.ang.n', { n }), wrong })),
    el('td', { className: 'dc-points-acts' }, btn(icon('plus-lg'), () => { set([...legs.slice(0, n), [null, null], ...legs.slice(n)]); pick(n + 1); }, { off: full, data: { legAdd: String(n) }, name: tr('legs.add.after', { n }) }), ' ', btn(icon('x-lg'), () => { pick(null); set(legs.filter((_, j) => j !== i)); }, { data: { legOff: String(n) }, name: tr('legs.remove.n', { n }) })));
    row.addEventListener('focusin', () => pick(n)); return row; });
  const times = el('input', { type: 'text', className: 'dc-input dc-num', value: '2', id: id + '-times', 'aria-label': tr('legs.times'), size: 3 }), most = legs.length ? Math.floor(LEGS.most / legs.length) : 1;
  const again = () => { const n = Number(times.value); if (!Number.isInteger(n) || n < 2 || n > most) { times.setAttribute('aria-invalid', 'true'); wrong(tr('app.num.range', { min: '2', max: String(most) }), times); return; } set(repeated(legs, n)); };
  return el('div', { className: 'dc-legs', dataset: { legs: '' } }, el('p', { className: 'dc-note' }, tr('legs.how')),
    ...(legs.length ? [el('table', { className: 'dc-points' }, el('thead', {}, el('tr', {}, el('th', {}, tr('legs.no')), el('th', {}, U.label(tr('legs.len'))), el('th', {}, tr('legs.ang')), el('th', {}))), el('tbody', {}, ...rows))] : []),
    el('div', { className: 'dc-actions' }, btn(tr('legs.add'), () => { set([...legs, [null, null]]); pick(legs.length + 1); }, { off: full, data: { legMore: '' } }), btn(tr('legs.flip'), () => set(flipped(legs)), { off: !whole, data: { legFlip: '' } }), btn(tr('legs.turn'), () => set(reversed(legs)), { off: !whole, data: { legTurn: '' } }),
      ...(many ? [btn(tr('legs.repeat'), again, { off: !whole || most < 2, data: { legRepeat: '' } }), times, tr('legs.times.after')] : [])));
}
