/* SPDX-License-Identifier: Apache-2.0 */
/**
 * aisc-seismic-ui.js — what the panel of the strength check asks and says at a prequalified moment connection (aisc/seismic.js): the frame, the clear span, the shear of the loads
 * between the hinges, the lateral braces and the slab. Lengths and forces in the units of the project.
 *
 *   seismicFields({ conn, d, built, state, set, field, numIn, selectIn, save, t }) → node or null when the connection names none      d: conn.design; save(patch)
 */
import { el } from './ui-util.js';
import { seismicOf } from './conn-seismic.js';
import { seismicName } from './aisc/seismic-words.js';
import { clearSpan } from './aisc/seismic-data.js';
import { show, unitName, toShown, fromShown, typedName } from './aisc/report.js';

const LEN = { us: 25.4, si: 1 }, tidy = (v) => Math.round(v * 1000) / 1000;

export function seismicFields({ conn, d, built, state, set, field, numIn, selectIn, save, t }) {
  if (!seismicOf(conn)) return null;
  const s = d.seis || {}, put = (patch) => save({ seis: { ...s, ...patch } }), k = LEN[set] || 1, u = unitName('mm', set), force = typedName('force', set), grid = el('div', { className: 'dc-props' }), span = s.lc ? null : clearSpan(state, conn, built);
  const len = (key, v, name) => field(t('aisc.f.' + key, { u }), numIn(v === undefined ? NaN : tidy(v / k), (x) => put({ [name]: x > 0 ? x * k : undefined }), { min: 0, empty: true }));
  grid.append(...field(t('aisc.f.frame'), selectIn(['none', 'smf', 'imf'].map((x) => [x, t('aisc.f.frame.' + x)]), s.frame || 'none', (v) => put({ frame: v === 'none' ? undefined : v }))), ...len('lc', s.lc, 'lc'));
  if (span) grid.append(...field('', el('small', { className: 'dc-note', 'data-seis-span': '' }, t('aisc.f.lc.model', { l: show(span.l, 'mm', set) + ' ' + u }))));
  grid.append(...field(t('aisc.f.vg', { u: force }), numIn(s.vg === undefined ? NaN : tidy(toShown(s.vg, 'force', set)), (x) => put({ vg: Number.isFinite(x) && x >= 0 ? fromShown(x, 'force', set) : undefined }), { min: 0, empty: true })), ...len('lb', s.lb, 'lb'),
    ...field(t('aisc.f.slab'), selectIn(['none', '1', '0'].map((x) => [x, t('aisc.f.slab.' + x)]), s.slab === undefined ? 'none' : s.slab ? '1' : '0', (v) => put({ slab: v === 'none' ? undefined : v === '1' }))));
  return el('fieldset', { className: 'dc-aisc-case', 'data-aisc-seismic': seismicOf(conn) }, el('legend', {}, t('aisc.seis.title', { name: seismicName(conn, t) })), el('p', { className: 'dc-note' }, t('aisc.seis.note')), grid);
}
