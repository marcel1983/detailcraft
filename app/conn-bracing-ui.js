/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-bracing-ui.js — what the Details panel of a bracing gusset (conn-bracing.js) has beside its settings: each brace's force and own settings, the button
 * that moves a brace's end to the work point, and, on a present brace gusset, the button that makes it one of these.
 *   bracingBlocks(ctx, c) → elements; ctx: { ST, edit, print, field, selectIn, partLabel, kindOf, refresh }
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { readNum } from './numtext.js';
import { PARAM_LABELS, PARAM_CHOICES, PARAM_HELP } from './connections.js';
import { BRACE_KEYS, braceSet, saysFor, withOwn, convertGusset, convertOn, num } from './conn-bracing.js';

const open = new Set();   // the braces whose own settings are shown, "connection:brace"

export function bracingBlocks(ctx, c) {
  const { ST, edit, print, field } = ctx;
  if (c.type === 'gusset') return convertBlock(ctx, c);
  if (c.type !== 'bracing') return [];
  const info = ST.built.infos.get(c.id), out = el('div', { className: 'dc-props dc-block', dataset: { braces: '' } }, el('p', { className: 'dc-sub' }, tr('brac.p.title')));
  const name = ctx.partLabel;   // with where it starts: braces that are the same part have the same mark
  const set = (id, k, v) => edit(tr('brac.undo.own', { what: (k === 'P' ? tr('brac.p.force') : PARAM_LABELS[k] || k).toLowerCase() }), (tx) => tx.setConnFields(c.id, { extra: withOwn(tx.s.connections.find((x) => x.id === c.id), id, { [k]: v }) }));
  /** A box that may stay empty: then the brace has the connection's value, shown gray. */
  const box = (id, k, value, shared, { text = false, signed = false } = {}) => {
    const i = el('input', { type: 'text', className: 'dc-input' + (text ? '' : ' dc-num'), value: value ?? '', placeholder: shared, autocomplete: 'off', spellcheck: false, dataset: { brace: id, own: k } });
    i.addEventListener('change', () => {
      const s = i.value.trim(); if (!s) return void set(id, k, null);
      if (text) return void set(id, k, s);
      const r = readNum(s), bad = !r.ok ? tr('calc.err.' + r.code, { pos: r.pos + 1, text: r.text }) : !signed && r.value < 0 ? tr('app.num.min', { min: '0' }) : '';
      if (bad) { i.setAttribute('aria-invalid', 'true'); print(bad); return; }
      set(id, k, r.value);
    });
    return i;
  };
  for (const b of c.braces) {
    const own = c.extra?.braces?.[b.id] || {}, kind = ctx.kindOf(b.id), all = braceSet(c, b.id), key = c.id + ':' + b.id, one = info?.braces?.find((x) => x.id === b.id);
    out.append(el('p', { className: 'dc-note' }, el('strong', {}, name(b.id)), one ? ' ' + tr('brac.p.line', { a: num(90 - one.angle), s: num(one.s0) }) : ''));
    out.append(...field(tr('brac.p.force'), box(b.id, 'P', own.P, '0', { signed: true })));
    const cases = (c.design?.cases || []).filter((q) => q.braces?.[b.id] !== undefined && Math.abs(q.braces[b.id] - (own.P || 0)) > 5e-4);
    if (cases.length) out.append(el('p', { className: 'dc-note', dataset: { braceCases: b.id } }, tr('brac.p.cases', { list: cases.slice(0, 4).map((q) => (q.name || tr('aisc.case')) + ' ' + num(q.braces[b.id]) + ' kN').join(', ') + (cases.length > 4 ? ' …' : '') })));
    if (one?.moves) out.append(el('div', { className: 'dc-actions' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { braceMove: b.id }, title: tr('brac.p.move.title', { brace: name(b.id), e: num(Math.abs(one.miss)) }), onclick: () => edit(tr('brac.undo.move'), (tx) => tx.updateMember(b.id, { [b.end]: one.moves })) }, tr('brac.p.move'))));
    if (c.braces.length < 2) continue;   // with one brace the settings above are its own
    const keys = BRACE_KEYS.filter((k) => saysFor(kind, all, k)), grid = el('div', { className: 'dc-props' });
    for (const k of keys) {
      const shared = c.params[k], choices = PARAM_CHOICES[k];
      let input;
      if (choices) { input = ctx.selectIn([['', tr('brac.p.same')], ...choices.map((n) => [String(n), tr('app.conn.choice.' + k.toLowerCase() + '.' + n)])], own[k] === undefined ? '' : String(own[k]), (v) => set(b.id, k, v === '' ? null : Number(v))); input.dataset.brace = b.id; input.dataset.own = k; } else input = box(b.id, k, own[k], String(shared), { text: typeof shared === 'string' });
      if (PARAM_HELP[k]) input.title = PARAM_HELP[k];
      grid.append(...field(PARAM_LABELS[k] || k, input));
    }
    const d = el('details', { open: open.has(key) }, el('summary', {}, tr('brac.p.own') + (Object.keys(own).some((k) => k !== 'P') ? ' *' : '')), grid);
    d.style.gridColumn = '1 / -1';
    d.addEventListener('toggle', () => { if (d.open) open.add(key); else open.delete(key); });
    out.append(d);
  }
  out.append(el('p', { className: 'dc-note' }, tr('brac.p.note')));
  return [out];
}

function convertBlock({ ST, edit, print, refresh }, c) {
  return [el('div', { className: 'dc-actions' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { bracConvert: '' }, title: tr('brac.conv.title'), onclick: () => {
    const r = convertGusset(ST.model.state, c);
    if (r.error) { print(r.error); return; }
    const id = edit(tr('brac.conv.undo'), (tx) => convertOn(tx, r));
    if (!id) return;
    ST.sel = { kind: 'conn', id }; refresh();
    print([tr('brac.conv.done', { n: r.remove.length }), r.welds ? tr('brac.conv.welds', { n: r.welds }) : ''].filter(Boolean).join(' '));
  } }, tr('brac.conv.btn')))];
}
