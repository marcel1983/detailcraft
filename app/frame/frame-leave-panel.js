/* SPDX-License-Identifier: Apache-2.0 */
/**
 * frame-leave-panel.js — leaving members out of the analysis and bringing them back, on the page: one button and one list, used by the block of the analytical model (frame-analytical-panel.js)
 * and by the first step of the panel. What is said of them: frame-leave.js.
 *
 *   leaveButton(ui, ids, label?) → the button that leaves these members out            leftTable(ui, [{ gid, name }]) → node: who is out, each with "Bring back"
 *   leaveBlock(ui, frame) → node of the first step       ui = { el, t, C, host, head, btn, link, note, table, change, nameOf }
 */
import { leftSums } from './frame-leave.js';

const leave = (ui, ids) => { const r = ui.change(ui.t('frame.ui.am-undo-leave'), (x) => { x.leave = [...new Set([...(x.leave || []), ...ids])]; }); return r; };
const back = (ui, ids) => ui.change(ui.t('frame.ui.am-undo-leave'), (x) => { x.leave = (x.leave || []).filter((g) => !ids.includes(g)); });
export const leaveButton = (ui, ids, label = ui.t('frame.ui.am-leave'), attrs = { 'data-fa-am-leave': '' }) => ui.btn(label, () => leave(ui, ids), { disabled: !ids.length, ...attrs });
export const leftTable = (ui, list) => ui.table([ui.t('frame.ui.col-member'), ''], [], list.map((m) => ui.el('tr', { 'data-fa-am-leftrow': '' },
  ui.el('td', {}, ui.link(m.name, () => ui.host.select(m.gid))), ui.el('td', {}, ui.link(ui.t('frame.ui.am-bring-back'), () => back(ui, [m.gid]), { 'data-fa-am-back': '', 'aria-label': ui.t('frame.ui.am-bring-back') + ' · ' + m.name })))));

export function leaveBlock(ui, frame) {
  const { el, t, C, host, head, link, note, nameOf } = ui, left = frame?.left, out = left?.members || [], ids = host.selection().filter((id) => host.member(id) && !out.includes(id));
  return el('div', { className: C.block + ' fa-leave', 'data-fa-leave': String(out.length) }, head(t('frame.leave.h')), note(t('frame.leave.about')),
    el('div', { className: 'fa-row' }, leaveButton(ui, ids), out.length > 1 ? link(t('frame.leave.all-back'), () => back(ui, out), { 'data-fa-leave-all-back': '' }) : null),
    ids.length ? null : note(t('frame.leave.pick')),
    out.length ? leftTable(ui, out.map((gid) => ({ gid, name: nameOf(gid) }))) : null,
    left?.supports.length ? note(t('frame.leave.supports', { n: left.supports.length }), { className: C.note + ' fa-warn' }) : null,
    left?.sums.length ? el('div', { className: C.note + ' fa-warn', 'data-fa-leave-sums': '' }, t('frame.leave.with') + ':', el('ul', {}, ...leftSums(left, t).map((s) => el('li', {}, s)))) : null,
    left?.gone.length ? el('p', { className: C.note + ' fa-warn', 'data-fa-leave-gone': String(left.gone.length) }, t('frame.leave.gone', { n: left.gone.length, list: left.gone.slice(0, 6).join(', ') + (left.gone.length > 6 ? ' …' : '') }) + ' ', link(t('frame.leave.forget'), () => back(ui, left.gone), { 'data-fa-leave-forget': '' })) : null);
}
