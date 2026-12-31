/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-hat-ui.js — the block of a plate on a column (conn-hatplate.js) in the properties panel that takes its slope from a beam or a plane: once, as the top of a wall is
 * trimmed to one (rc-place-ui.js). The settings with a name are drawn by conn-props-ui.js.
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { paramLabel } from './connections.js';
import { hatFrom } from './conn-hatplate.js';
import { beamUnder } from './rc-place.js';
import { planeIn, planeOf, planeChoices } from './plane-list.js';

/** The block's nodes for connection c, or [] when it is of another kind. */
export function hatSlopeBlock({ ST, print, edit, field, selectIn, awaitMember, mm, r1 }, c) {
  if (c.type !== 'hatplate') return [];
  const model = ST.model, note = tr('hatplate.from.fixed'); let plane = planeIn(ST);
  /** q: { P } or { why }, as beamUnder and planeOf give it. */
  const take = (q, beam = false) => {
    const now = ST.model === model && model.connection(c.id); if (!now) { print(tr('conn.err.part-missing')); return; }   // it was deleted, or another file opened, while a click was awaited
    const r = q.P ? hatFrom(model.state, now.column, q.P, now.params.hpUnit) : { why: [q.why === 'gone' ? 'conn.err.part-missing' : 'rc.draw.err.' + q.why] };
    if (r.why) { print(tr(...r.why)); return; }
    if (edit(tr('app.undo.change', { what: paramLabel('hatplate', 'hpMode').toLowerCase() }), (tx) => tx.updateConnection(c.id, r.params)) === null) return;
    print(tr('hatplate.from.done', { s: r1(r.params.hpSlope), unit: r.params.hpUnit === 1 ? ' %' : '°', d: mm(r.params.hpBack) }) + ' ' + (beam ? note : ''));
  };
  const go = el('button', { type: 'button', className: 'btn-line btn-sm-dc', disabled: !plane, dataset: { hatPlane: '' }, onclick: () => { if (plane) take(planeOf(ST, plane)); } }, tr('rc.draw.trim.use'));
  return [el('div', { className: 'dc-props dc-block', dataset: { hatFrom: c.id } }, el('p', { className: 'dc-sub' }, tr('hatplate.from.title')),
    ...field(tr('rc.draw.trim.plane'), selectIn(planeChoices(ST, mm), plane, (v) => { plane = v; go.disabled = !v; })),
    el('div', { className: 'dc-actions' }, go, el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { hatBeam: '' }, onclick: () => awaitMember([c.column], (id) => take(beamUnder(model.state, ST.built, { kind: 'member', id }), true)) }, tr('hatplate.from.beam'))),
    el('p', { className: 'dc-note' }, note))];
}
