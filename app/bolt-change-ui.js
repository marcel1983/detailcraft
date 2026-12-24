/* SPDX-License-Identifier: Apache-2.0 */
/**
 * bolt-change-ui.js — the "Bolt lengths by the standard" window: every bolt whose length would change, from what to what and how many, before anything is changed
 * (bolt-change.js). One undo step.
 *
 *   mountBoltLengths({ ST, root, edit, print, restoreFocus }) → { open() }
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { sizeText } from './dim-style.js';
import { boltLen } from './bolt-text.js';
import { connTitle } from './conn-names.js';
import { stairName } from './stair-model.js';
import { planLengths, applyLengths } from './bolt-change.js';

const SHOWN = 300, PLACES = 3;

export function mountBoltLengths({ ST, root, edit, print, restoreFocus }) {
  let dlg = null, F = null, at = null;

  const nameOf = (id) => { const s = ST.model.state, c = ST.model.connection(id), x = c ? null : (s.stairs || []).find((q) => q.id === id), g = c || x ? null : (s.gens || []).find((q) => q.id === id); return c ? connTitle(s, ST.marks, c) : x ? stairName(s, x) : g ? tr('gen.kind.' + g.kind) : id; };

  function open() {
    if (dlg) return;
    F = { view: el('div', { className: 'dc-boltlen-view', 'aria-live': 'polite' }), say: el('span', { className: 'dc-note', role: 'status' }), go: el('button', { type: 'button', className: 'btn-plot btn-sm-dc', dataset: { boltlen: 'apply' }, onclick: apply }, tr('bolt.dlg.apply')) };
    dlg = el('dialog', { className: 'dc-dialog dc-boltlen', 'aria-labelledby': 'dc-boltlen-h' }, el('div', { className: 'dc-dlg' },
      el('div', { className: 'dc-dlg-head dlg-head-cc' }, el('h2', { className: 'dc-h', id: 'dc-boltlen-h' }, tr('input.cmd.connect.boltlengths')), el('button', { type: 'button', className: 'dc-x', 'aria-label': tr('page.dlg.close'), onclick: () => dlg.close() }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))),
      F.view,
      el('div', { className: 'dc-dlg-foot dlg-foot-cc' }, F.say, el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { boltlen: 'cancel' }, onclick: () => dlg.close() }, tr('app.ask.cancel')), F.go)));
    dlg.addEventListener('close', () => { dlg.remove(); dlg = null; F = null; restoreFocus(); });
    show(); root.append(dlg); ST.lastFocus = document.activeElement; dlg.showModal();
  }

  function show() {
    const p = planLengths(ST.model.state, ST.built), note = (key, n) => (n ? [el('p', { className: 'dc-note' }, tr('bolt.dlg.' + key, { n }))] : []), any = p.conns.length + p.stairs.length + p.forms.length > 0;
    at = { m: ST.model, v: ST.model.version, p }; F.go.disabled = !any;
    F.view.replaceChildren(el('p', {}, tr('bolt.dlg.what')), el('p', { dataset: { boltlenCount: String(p.n) } }, el('b', {}, p.n ? tr('bolt.dlg.count', { n: p.n }) : tr(any ? 'bolt.dlg.same' : 'bolt.dlg.nothing'))),
      ...(p.rows.length ? [el('div', { className: 'dc-boltlen-scroll', tabIndex: 0, role: 'region', 'aria-label': tr('bolt.menu') }, el('table', { className: 'dc-table' },
        el('thead', {}, el('tr', {}, ...['bolt', 'from', 'to', 'n', 'at'].map((k) => el('th', { scope: 'col' }, tr('bolt.dlg.col.' + k))))),
        el('tbody', {}, ...p.rows.slice(0, SHOWN).map((r) => el('tr', {}, el('td', {}, sizeText(r.d) + ' ' + r.grade), el('td', {}, sizeText(r.from)), el('td', {}, el('b', {}, boltLen({ d: r.d, grade: r.grade, length: r.to, std: 1 }))), el('td', { className: 'n' }, String(r.n)),
          el('td', {}, r.at.slice(0, PLACES).map(nameOf).join('; ') + (r.at.length > PLACES ? ' … (' + r.at.length + ')' : ''))))))),
        ...note('more', Math.max(0, p.rows.length - SHOWN))] : []),
      ...note('typed', p.typed), ...note('none', p.none), ...note('loose', p.loose), ...(any ? [el('p', { className: 'dc-note' }, tr('bolt.dlg.drawings'))] : []));
  }

  function apply() {
    if (at.m !== ST.model || at.v !== ST.model.version) { show(); F.say.textContent = tr('mrule.moved'); return; }   // a colleague's edit came in
    const p = at.p; if (edit(tr('input.cmd.connect.boltlengths'), (tx) => { applyLengths(tx, p); return true; }) === null) return;
    dlg.close(); print(tr('bolt.dlg.done', { n: p.n }));
  }
  return { open };
}
