/* SPDX-License-Identifier: Apache-2.0 */
/**
 * own-edit-fields.js — the boxes of the editor of the user's connections (own-edit-ui.js): a number or formula, a face to follow and how far from it, where
 * a piece is made only in some joints. Every box shows what it comes to at the joint the connection is tried on.
 *
 *   mountOwnFields(X) → { row, text, choice, tick, num, tie, when, names }      X: { own(), tried(), say(text), set(next), fid(name) }
 *     num(id, v, onSet)              v a number or "=formula"; what cannot be read is refused under the box, in words, and nothing changes
 *     tie(id, axis, T, self, onSet)  the face (of a member, of an earlier piece, of the joint) and the distance past it
 *     names()                        the names a formula can use; pressing one puts it in the box one is typing in
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { readFormula, follow } from './own-edit.js';
import { isFormula, SIZE_NAMES } from './own-num.js';
import { COMPARE, ROLES } from './own-def.js';
import { planeText, roleText } from './own-solve.js';

const show = (v) => (v === null || v === undefined || !Number.isFinite(v) ? '?' : String(Math.round(v * 100) / 100 + 0));
export { show };
export function mountOwnFields(X) {
  const row = (label, box, id) => el('div', { className: 'dc-own-row' }, el('label', { for: id }, label), el('div', { className: 'dc-own-in' }, box));
  function text(id, value, onSet, { max = 40, label = '' } = {}) {
    const i = el('input', { type: 'text', id: X.fid(id), className: 'dc-input', value, maxLength: max, autocomplete: 'off', spellcheck: false, ...(label ? { 'aria-label': label } : {}) });
    i.addEventListener('change', () => { if (i.value.trim()) onSet(i.value.trim()); else { X.say(tr('own.fix.no-name'), true); i.setAttribute('aria-invalid', 'true'); } });
    return i;
  }
  function choice(id, options, value, onSet, label = '') {
    const opt = (l) => l.map((o) => (o.group ? el('optgroup', { label: o.group }, ...opt(o.items)) : el('option', { value: o[0] }, o[1])));
    const s = el('select', { id: X.fid(id), className: 'dc-select', ...(label ? { 'aria-label': label } : {}) }, ...opt(options)); s.value = value;
    if (s.value !== value && value) { s.prepend(el('option', { value }, value)); s.value = value; }
    s.addEventListener('change', () => onSet(s.value)); return s;
  }
  function tick(id, label, on, onSet) {
    const c = el('input', { type: 'checkbox', id: X.fid(id), checked: !!on }); c.addEventListener('change', () => onSet(c.checked));
    return el('label', { className: 'dc-own-tick', for: c.id }, c, ' ', label);
  }
  function num(id, v, onSet, label = '') {
    const i = el('input', { type: 'text', id: X.fid(id), className: 'dc-input dc-num dc-own-n', value: String(v), autocomplete: 'off', autocapitalize: 'off', spellcheck: false, ...(label ? { 'aria-label': label } : {}) }), out = el('span', { className: 'dc-own-is' }), why = el('p', { className: 'dc-own-why', hidden: true });
    if (isFormula(v)) out.textContent = '= ' + show(X.tried()?.value(v));
    i.addEventListener('change', () => {
      if (i.value.trim() === String(v)) { why.hidden = true; i.removeAttribute('aria-invalid'); return; }
      const r = readFormula(i.value, X.own());
      if (r.why) { i.setAttribute('aria-invalid', 'true'); why.textContent = r.why; why.hidden = false; X.say(r.why, true); return; }
      why.hidden = true; i.removeAttribute('aria-invalid'); if (onSet(r.v) === false) i.setAttribute('aria-invalid', 'true');
    });
    return el('span', { className: 'dc-own-num' }, i, out, why);
  }
  /** Every face there is along an axis: the joint's, the members', the pieces made before and the bolts, but not those of the piece itself. */
  function planeOptions(axis, self, now) {
    const own = X.own(), all = X.tried()?.planes[axis] || [], of = (n) => [n, planeText(own, n)], i = own.pieces.findIndex((p) => p.key === self), out = [];
    const mem = all.map(of); if (mem.length) out.push({ group: tr('own.ed.of.members'), items: mem });
    const ps = own.pieces.filter((p, k) => p.key !== self && (i < 0 || k < i)).flatMap((p) => ['0', 'm', '1'].map((c) => of(p.key + '.' + axis + c))); if (ps.length) out.push({ group: tr('own.ed.of.pieces'), items: ps });
    const late = i < 0 ? [] : own.pieces.slice(i + 1).flatMap((p) => ['0', 'm', '1'].map((c) => of(p.key + '.' + axis + c))); if (late.length) out.push({ group: tr('own.ed.of.later'), items: late });
    const gs = own.bolts.filter((g) => g.key !== self && g.axis !== axis).flatMap((g) => ['0', 'm', '1'].map((c) => of(g.key + '.' + axis + c))); if (gs.length) out.push({ group: tr('own.ed.of.bolts'), items: gs });
    if (now && !out.some((g) => g.items.some((x) => x[0] === now))) out.unshift(of(now));
    return out;
  }
  function tie(id, axis, T, self, onSet, label) {
    const s = choice(id + '-p', planeOptions(axis, self, T[0]), T[0], (p) => onSet(follow(X.tried(), T, p)), label), n = num(id + '-n', T[1], (v) => onSet([T[0], v]), tr('own.ed.dist', { what: label }));
    s.addEventListener('focus', () => X.mark(axis, T[0]));
    return el('div', { className: 'dc-own-tie' }, s, el('span', { className: 'dc-own-plus' }, '+'), n);
  }
  function when(id, w, onSet) {
    const on = tick(id + '-w', tr('own.ed.when'), !!w, (v) => onSet(v ? ['=' + ROLES[X.own().place][0] + '_d', '>', Math.round((X.tried()?.names.get(ROLES[X.own().place][0] + '_d') || 300) / 2)] : undefined));
    if (!w) return on;
    return el('div', { className: 'dc-own-when' }, on, el('div', { className: 'dc-own-tie' }, num(id + '-wa', w[0], (v) => onSet([v, w[1], w[2]]), tr('own.ed.when.a')),
      choice(id + '-wo', COMPARE.map((c, i) => [c, tr('own.ed.is.' + i)]), w[1], (v) => onSet([w[0], v, w[2]]), tr('own.ed.when.is')), num(id + '-wb', w[2], (v) => onSet([w[0], w[1], v]), tr('own.ed.when.b'))));
  }
  function names() {
    const own = X.own(), T = X.tried(), put = (name) => { const i = X.box(); if (!i) { X.say(tr('own.ed.names.how')); return; } const v = i.value.trim(), a = i.selectionStart ?? v.length, whole = !v || /^[\d.]+$/.test(v); if (whole) i.value = '=' + name; else { i.value = (i.value.startsWith('=') ? '' : '=') + i.value.slice(0, a) + name + i.value.slice(i.selectionEnd ?? a); } i.focus(); };
    const line = (key, label) => { const b = el('button', { type: 'button', className: 'dc-own-name', dataset: { ownName: key } }, key); b.addEventListener('pointerdown', (e) => e.preventDefault()); b.addEventListener('click', () => put(key)); return el('li', {}, b, ' ', el('span', {}, label), ' ', el('span', { className: 'dc-own-is' }, '= ' + show(T?.names.get(key)))); };
    const d = el('details', { className: 'dc-own-names', open: !!X.open?.has('names') }, el('summary', {}, tr('own.ed.names')), el('p', { className: 'dc-note' }, tr('own.ed.names.note')),
      el('ul', {}, ...own.nums.map((n) => line(n.key, n.name)), ...ROLES[own.place].flatMap((r) => SIZE_NAMES.filter((k) => !T || T.names.has(r + '_' + k)).map((k) => line(r + '_' + k, tr('own.size.' + k, { who: roleText(r) }))))));
    d.addEventListener('toggle', () => { if (d.open) X.open.add('names'); else X.open.delete('names'); });
    return d;
  }
  return { row, text, choice, tick, num, tie, when, names };
}
