/* SPDX-License-Identifier: Apache-2.0 */
/**
 * long-list.js — a list of any length on the page: its lines are made a page at a time, the next when its end comes near on the screen or its button is pressed.
 *
 *   longList(box, items, line(item, i) → node, { page: 100 }) → [box, button?]   box: the empty <ul>, <tbody> … the lines go in
 */
import { el } from './ui-util.js';
import { t } from './i18n.js';

export function longList(box, items, line, { page = 100 } = {}) {
  let made = 0, watch = null;
  const more = el('button', { type: 'button', className: 'dc-linkbtn', dataset: { listMore: '' } });
  const next = (focus = false) => {
    const at = made, to = Math.min(items.length, made + page);
    for (; made < to; made++) box.append(line(items[made], made));
    if (made < items.length) more.textContent = t('list.more', { n: Math.min(page, items.length - made), left: items.length - made });
    else { watch?.disconnect(); more.remove(); }
    if (focus) box.children[at]?.querySelector('button, a, input')?.focus({ preventScroll: true });
  };
  next();
  if (made >= items.length) return [box];
  more.addEventListener('click', () => next(true));
  if (typeof IntersectionObserver === 'function') { watch = new IntersectionObserver((l) => { if (l.some((q) => q.isIntersecting)) next(); }, { rootMargin: '300px' }); watch.observe(more); }
  return [box, more];
}
