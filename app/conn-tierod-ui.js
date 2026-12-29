/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-tierod-ui.js — the "Tie rod with clevises" window: the selected braces become round bars with a clevis and its gusset at each end, and a turnbuckle where it is asked for
 * (conn-tierod.js makeTieRods). One undo step.
 *
 *   openTieRod({ ST, root, print, edit, refresh, selected, numIn })
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { openDialog } from './notes-dialogs.js';
import { commitBoxes } from './num-box.js';
import { dimStyle } from './dim-style.js';
import { getProfile } from './profiles.js';
import { ROD_SIZES, barText, clevisFor, turnbuckleFor, canBeRod, isRod, makeTieRods } from './conn-tierod.js';

let last = null;   // what was chosen before, in this session

export function openTieRod({ ST, root, print, edit, refresh, selected, numIn }) {
  const ids = selected().filter((r) => r.kind === 'member').map((r) => r.id), list = ids.map((id) => ST.model.member(id)).filter(canBeRod);
  if (!list.length) { print(tr('tierod.ui.none')); return null; }
  const p0 = getProfile(list[0].profile, ST.model.state.profiles), was = isRod(p0) ? p0.D : null, sizes = [...ROD_SIZES.in, ...ROD_SIZES.mm], near = (d) => sizes.reduce((a, b) => (Math.abs(b - d) < Math.abs(a - d) ? b : a));
  const F = { D: was ? near(was) : last?.D || (dimStyle().units === 'ftin' ? 19.05 : 20), pin: last?.pin || 0, turn: last?.turn ?? true, at: last?.at || 1500 };
  const groups = (value, first, on, id) => { const s = el('select', { className: 'dc-select', id, onchange: () => { on(Number(s.value)); said(); } }, first, ...['in', 'mm'].map((k) => el('optgroup', { label: tr('tierod.ui.sizes.' + k) }, ROD_SIZES[k].map((d) => el('option', { value: String(d) }, barText(d)))))); s.value = String(value); return s; };
  const row = (id, label, input, note) => el('div', { className: 'dc-tb-row' }, el('label', { for: id }, label), input, note ? el('p', { className: 'dc-note' }, note) : null);
  const at = numIn(F.at, (v) => { F.at = v; }, { min: 300, max: 100000, id: 'dc-rod-at' }), check = el('input', { type: 'checkbox', className: 'dc-check', id: 'dc-rod-turn', checked: F.turn, onchange: () => { F.turn = check.checked; at.disabled = !F.turn; said(); } }), say = el('ul', { className: 'dc-msgs', dataset: { rodSays: '' }, 'aria-live': 'polite' }), gets = el('p', { role: 'status', dataset: { rodGets: '' } });
  at.disabled = !F.turn;
  const pinOf = () => F.pin || F.D, why = () => (!clevisFor(F.D, pinOf()) ? tr('tierod.err.size', { d: barText(F.D), pin: barText(pinOf()) }).replaceAll(' mm mm', ' mm') : F.turn && !turnbuckleFor(F.D) ? tr('tierod.ui.err.turn', { d: barText(F.D) }) : '');
  function said() { const c = clevisFor(F.D, pinOf()), w = why(); say.replaceChildren(...(w ? [el('li', {}, w)] : [])); gets.textContent = w ? '' : tr('tierod.ui.gets', { no: c.no % 1 ? Math.floor(c.no) + ' 1/2' : String(c.no), pin: barText(pinOf()) }); }
  const body = [el('p', {}, tr('tierod.ui.what', { n: list.length, list: [...new Set(list.map((m) => m.profile))].join(', ') })), row('dc-rod-d', tr('tierod.ui.d'), groups(F.D, null, (v) => { F.D = v; }, 'dc-rod-d')), row('dc-rod-pin', tr('tierod.ui.pin'), groups(F.pin, el('option', { value: '0' }, tr('tierod.ui.pin.same')), (v) => { F.pin = v; }, 'dc-rod-pin')),
    row('dc-rod-turn', tr('tierod.ui.turn'), check), row('dc-rod-at', tr('tierod.ui.at'), at, tr('tierod.ui.at.note')), gets, say, el('p', { className: 'dc-note' }, tr('tierod.ui.note'))];
  const d = openDialog(root, { title: tr('tierod.ui.title'), body, buttons: [[null, tr('note.cancel')], [apply, tr('tierod.ui.go'), true]] }); d.dlg.id = 'dc-rod-dlg'; said();
  function apply() {
    if (!commitBoxes(d.dlg)) return; const w = why(); if (w) { d.tell(w); return; }
    let r = null; try { r = edit(tr('tierod.ui.undo'), (tx) => makeTieRods(tx, list.map((m) => m.id), { D: F.D, pin: pinOf(), at: F.turn ? F.at : 0 })); } catch (e) { d.tell(e.message); return; }
    if (!r) return; last = { ...F }; d.close(true); ST.sel = r.conns.length ? { kind: 'conn', id: r.conns[0] } : { kind: 'member', id: list[0].id }; refresh();
    print(tr('tierod.ui.done', { n: r.bars, c: r.clevises, t: r.turnbuckles }) + (r.open ? ' ' + tr('tierod.ui.open', { n: r.open }) : ''));
  }
  return d;
}
