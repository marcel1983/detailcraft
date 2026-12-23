/* SPDX-License-Identifier: Apache-2.0 */
/**
 * own-props-ui.js — what the properties panel has for joints made with a connection of the user's (conn-own.js): the numbers that may be changed joint by
 * joint, which side it is on, and what can be done with it.
 *   mountOwnProps(ctx) → { block(conns) → elements }      conns: one joint, or several made with the same connection
 *   ctx: { ST, print, edit, field, selectIn, openEditor(o), openList(id), apart(id), from(conn) }
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { ownOf } from './own-carry.js';
import { readNum } from './numtext.js';
import { numbers, sizesOf } from './own-num.js';
import { errorText } from './own-solve.js';
import { jointFrame } from './own-frame.js';
import { draftsOf } from './own-drafts.js';
import { ownsOf, joinedWith } from './own-state.js';
import { titleOf } from './own-trial.js';
import { show } from './own-edit-fields.js';

export function mountOwnProps(ctx) {
  const { ST, print, edit, field, selectIn } = ctx;
  const btn = (key, onclick, data, fills = {}) => el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { [data]: '' }, onclick }, tr(key, fills));
  /** The numbers of joint c with `set` in place of its own: { names } or { error }. */
  function worked(c, own, set) {
    const parts = draftsOf(ST.model.state, new Set([c.beam, c.column, c.a, c.b].filter(Boolean))), J = jointFrame(own.place, c, parts, own), sizes = J.error ? [] : Object.entries(J.roles).flatMap(([r, P]) => sizesOf(r, P)), N = numbers(own.nums, set, sizes);
    return N.error ? { error: J.error ? '' : errorText(own, { at: 'nums.' + N.error.key, num: true, ...N.error }) } : { names: N.names };
  }
  function block(conns) {
    const c = conns[0], own = ownOf(ST.model.state, c); if (!own || conns.some((x) => x.extra?.own !== own.id)) return [];
    const box = el('div', { className: 'dc-props dc-block', dataset: { ownNums: '' } }, el('p', { className: 'dc-sub' }, tr(conns.length > 1 ? 'own.p.nums.many' : 'own.p.nums'))), can = own.nums.filter((n) => !n.hide), here = worked(c, own, c.extra.set || {});
    const put = (key, v) => {
      const next = conns.map((x) => { const { set, ...rest } = x.extra, s = { ...(set || {}) }; if (v === null) delete s[key]; else s[key] = v; return { x, s, extra: { ...rest, ...(Object.keys(s).length ? { set: s } : {}) } }; });
      for (const q of next) { const w = worked(q.x, own, q.s); if (w.error) return w.error; }
      const name = own.nums.find((n) => n.key === key).name, done = edit(tr('own.undo.num', { name }), (tx) => { for (const q of next) tx.setConnFields(q.x.id, { extra: q.extra }); }); if (done === null) return null;   // refused, and said by edit(): the box goes back
      { const bad = conns.map((x) => ST.built.problems.find((p) => p.ref === x.id && p.hard)).filter(Boolean); print(bad.length ? tr('own.p.bad', { n: bad.length, why: bad[0].text }) : tr('own.p.done', { name, n: conns.length })); }
      return '';
    };
    for (const n of can) {
      const vals = conns.map((x) => x.extra.set?.[n.key]), same = vals.every((v) => v === vals[0]), def = here.names?.get(n.key), i = el('input', { type: 'text', className: 'dc-input dc-num', value: same && vals[0] !== undefined ? String(vals[0]) : '', placeholder: same ? show(c.extra.set?.[n.key] === undefined ? def : typeof n.v === 'number' ? n.v : null) : tr('many.varies'), autocomplete: 'off', spellcheck: false, dataset: { ownSet: n.key }, title: tr('own.p.empty') });
      i.addEventListener('change', () => {
        const s = i.value.trim(); let why = '';
        if (!s) why = put(n.key, null); else { const r = readNum(s); why = r.ok ? put(n.key, Math.round(r.value * 1e4) / 1e4) : /^(char|length|extra|number)$/.test(r.code) ? tr('own.fix.length', { text: s.slice(0, 40) }) : tr('calc.err.' + r.code, { pos: r.pos + 1, text: r.text }); }
        if (why === null) { i.value = same && vals[0] !== undefined ? String(vals[0]) : ''; return; }
        if (why) { i.setAttribute('aria-invalid', 'true'); print(why); let p = i.parentElement.querySelector('.dc-own-why'); if (!p) { p = el('p', { className: 'dc-own-why span' }); i.after(p); } p.textContent = why; } else { i.removeAttribute('aria-invalid'); i.parentElement?.querySelector('.dc-own-why')?.remove(); }
      });
      box.append(...field(n.name + (vals.some((v) => v !== undefined) ? ' *' : ''), i));
    }
    box.append(el('p', { className: 'dc-note' }, tr(can.length ? 'own.p.nums.note' : 'own.p.nums.none')));
    const sides = own.place === 'foot' || own.place === 'top' ? [0, 1, 2, 3] : [0, 1], now = conns.every((x) => (x.extra.side || 0) === (c.extra.side || 0)) ? String(c.extra.side || 0) : '';
    box.append(...field(tr('own.side'), selectIn([...(now ? [] : [['', tr('many.varies')]]), ...sides.map((s) => [String(s), tr('own.side.' + s)])], now, (v) => { if (v !== '') edit(tr('own.undo.side'), (tx) => { for (const x of conns) { const { side, ...rest } = x.extra; tx.setConnFields(x.id, { extra: { ...rest, ...(Number(v) ? { side: Number(v) } : {}) } }); } }); })));
    const n = joinedWith(ST.model.state, own.id).length;
    return [box, el('div', { className: 'dc-actions' }, btn('own.p.change', () => ctx.openEditor({ own: ownsOf(ST.model.state).get(own.id), id: own.id, conn: c.id }), 'ownPanelChange', { n }), btn('own.p.put', () => ctx.openList(own.id), 'ownPanelPut'), ...(conns.length === 1 ? [btn('own.apart', () => ctx.apart(c.id), 'ownPanelApart')] : [])), el('p', { className: 'dc-note' }, tr('own.strength'))];
  }
  const line = (c) => { const own = ownOf(ST.model.state, c); return own ? [[tr('own.p.name'), own.name + (titleOf(own) ? ' (' + titleOf(own) + ')' : '')]] : []; };
  return { block, line };
}
