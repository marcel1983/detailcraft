/* SPDX-License-Identifier: Apache-2.0 */
/**
 * frame-assumed-panel.js — "What the program assumed" beside the results: each line with Show (its members) and Change (the setting it comes from), and the lengths
 * of a member with what holds them in the table of results. The words and the counting: frame-assumed.js. Used by frame-panel.js.
 *
 *   assumedBlock(ui, lines) → node        ui = { el, t, C, host, head, link, note, nameOf }
 *   lengthCell(ui, list, short) → what the cell of a member's lengths shows: `short`, and with a click what holds each of them
 *   goTo(button, selector, before?) → true when the field was found: it is brought into view and given the focus. before(): what makes the field appear (selecting its columns draws the panel again)
 */
import { WHERE, lengthText } from './frame-assumed.js';

export function goTo(from, selector, before = null) {
  const up = []; for (let at = from; at; at = at.parentNode) up.push(at);
  before?.();
  let found = null; for (const at of up) if (at.isConnected !== false && (found = at.querySelector?.(selector))) break;
  if (!found) return false;
  for (let p = found; p; p = p.parentNode) if (p.tagName === 'DETAILS') p.open = true;
  found.scrollIntoView?.({ block: 'center' }); found.focus?.();
  return true;
}

export function assumedBlock({ el, t, C, host, head, link, note, nameOf }, lines) {
  const show = (ids) => { const on = ids.filter((id) => host.member(id)); if (host.selectMany) host.selectMany(on); else if (on.length) host.select(on[0]); host.print?.(t('frame.assume.shown', { n: on.length, list: on.slice(0, 8).map(nameOf).join(', ') + (on.length > 8 ? ' …' : '') })); };
  const change = (q, from) => {
    if (q.change !== 'foot') { if (!goTo(from, WHERE[q.change])) host.print?.(t('frame.assume.no-field')); return; }
    if (q.more && goTo(from, WHERE.support)) return;      // the list of all of them, where the app has it
    if (q.feet.length && !goTo(from, WHERE.foot, () => show(q.feet))) host.print?.(t('frame.assume.no-field')); else if (q.more) host.print?.(t('frame.assume.no-foot'));
  };
  return el('div', { className: C.block + ' fa-assumed', 'data-fa-assumed': '' }, head(t('frame.assume.h')), note(t('frame.assume.about')),
    el('ul', { className: 'fa-assume' }, ...lines.map((q) => el('li', { className: q.level === 'warn' ? 'fa-warn' : '', 'data-fa-assume': q.key }, el('span', {}, t('frame.assume.' + q.key, q.vars)), ' ',
      q.parts.length ? link(t('frame.assume.show'), () => show(q.parts), { 'data-fa-assume-show': q.key }) : null, q.parts.length && q.change ? ' ' : null,
      q.change ? link(t('frame.assume.change'), (e) => change(q, e.currentTarget || e.target), { 'data-fa-assume-change': q.key }) : null))));
}

export function lengthCell({ el, t, nameOf, len }, list, short) {
  if (!list?.length) return short;
  return el('details', { className: 'fa-held', 'data-fa-held': list[0].id }, el('summary', {}, short),
    ...list.slice(0, 12).flatMap((q) => { const w = lengthText(q, t, nameOf, len); return [el('p', {}, w.strong + ' ' + w.weak + ' ' + w.lb)]; }), list.length > 12 ? el('p', {}, t('frame.held.more', { n: list.length - 12 })) : null);
}
