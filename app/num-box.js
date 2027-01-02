/* SPDX-License-Identifier: Apache-2.0 */
/**
 * num-box.js — the number boxes of DetailCraft's panels, and the forms made of them.
 *
 *   numBox(print, value, onSet, o) → <input>   reads a number, a length with its unit or arithmetic (numtext.js). What it cannot read, or a number
 *       outside o.min … o.max, is said with print, the box is marked aria-invalid and onSet is not called. o.id = the box's id.
 *       o.count: the box counts things: a fraction is refused, never rounded (readCount).
 *       o.plain: a number without a unit, as a percentage: what cannot be read is refused without a word about lengths
 *       o.empty: the box may be left empty (no number): it shows nothing for a value that is none, and gives onSet NaN
 *   numSaid(wrong, key, name, value, onSet, o) → the same, for a window with a list of messages: wrong(key, input, what was typed, the reason with the box's name)
 *   rangeProblem(v, o) → null | { key, fills }   the message for a number outside o.min … o.max
 *   commitBoxes(form, selector?) → boolean   call when a form is sent: every box takes what is typed in it. false when one is refused (it gets
 *       the focus and the reason is already said): do nothing then. Boxes that are off or not shown are left out
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { readNum, readCount } from './numtext.js';

const show = (v) => String(Math.round(v * 1000) / 1000);

export function rangeProblem(v, o = {}) {
  const lo = Number.isFinite(o.min) ? o.min : null, hi = Number.isFinite(o.max) ? o.max : null;
  if (!((lo !== null && v < lo) || (hi !== null && v > hi))) return null;
  if (lo !== null && hi !== null) return { key: 'app.num.range', fills: { min: show(lo), max: show(hi) } };
  return lo !== null ? { key: 'app.num.min', fills: { min: show(lo) } } : { key: 'app.num.max', fills: { max: show(hi) } };
}

export function numBox(print, value, onSet, o = {}) {
  const i = el('input', { type: 'text', className: 'dc-input dc-num', value: o.empty && !Number.isFinite(value) ? '' : show(value), id: o.id, autocomplete: 'off', spellcheck: false });
  const refuse = (text) => { i.setAttribute('aria-invalid', 'true'); print(text); };
  i.addEventListener('change', () => {
    if (i.value.trim() === '' && o.empty) { i.removeAttribute('aria-invalid'); return onSet(NaN); }   // a box that may be left empty: no number
    if (i.value.trim() === '') return refuse(tr('app.num.bad'));
    const r = (o.count ? readCount : readNum)(i.value);
    if (!r.ok && o.plain) return refuse(tr('app.num.bad'));
    if (!r.ok) return refuse(tr('calc.err.' + r.code, { pos: r.pos + 1, text: r.text }));
    const out = rangeProblem(r.value, o);
    if (out) return refuse(tr(out.key, out.fills));
    i.removeAttribute('aria-invalid');
    onSet(r.value);
  });
  return i;
}

export function numSaid(wrong, key, name, value, onSet, o = {}) { const i = numBox((why) => wrong(key, i, i.value, `${name}: ${why}`), value, onSet, o); return i; }

const hidden = (i, form) => { for (let n = i; n && n !== form; n = n.parentElement) if (n.style?.display === 'none' || n.hidden) return true; return false; };
export function commitBoxes(form, selector = 'input') {
  for (const i of form.querySelectorAll(selector)) {
    if (i.disabled || hidden(i, form)) continue;
    i.dispatchEvent(new Event('change'));
    if (i.getAttribute('aria-invalid') === 'true') {
      for (let d = i.closest?.('details'); d; d = d.parentElement?.closest('details')) d.open = true;   // a box inside a closed part takes no focus
      i.focus();
      return false;
    }
  }
  return true;
}
