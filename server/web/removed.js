/* SPDX-License-Identifier: Apache-2.0 */
/** removed.js — the projects taken off the server (server/web/, administrators only), under the list of the others: when, by whom, and the way back. Nothing here deletes one. */
import { el, put, t, api, btn, field, table, dialog, status, when, size } from './parts.js';

export async function showRemoved(box, again) {
  const { removed, dir } = await api('removed');
  if (!removed.length) return put(box);
  async function back(x) {
    const name = el('input', { type: 'text', required: true, maxLength: 80, autocomplete: 'off', value: x.name });
    const r = await dialog({ title: t('central.off.title'), ok: t('central.off.do'), body: [el('p', {}, t('central.off.back.text')), field(t('central.new.name'), name)], submit: async (say) => {
      say(t('central.wait'));
      try { const done = await api('removed/' + x.key, { name: name.value }); say(''); return done; }
      catch (e) { if (e.code === 'taken') { say(t('central.off.taken')); name.focus(); return false; } if (e.code === 'damaged') { say(t('central.off.damaged')); return false; } throw e; }
    } });
    if (!r) return;
    await again(); status(t('central.off.done', { name: r.name }));
    if (!r.known) await dialog({ title: r.name, body: [el('p', { className: 'warn' }, t('central.off.unknown'))] });
  }
  put(box, el('section', { className: 'card', dataset: { part: 'removed' } }, el('h2', {}, t('central.off', { n: removed.length })), el('p', {}, t('central.off.text')),
    table([t('central.project'), t('central.off.when'), t('central.who'), t('central.size'), t('central.v.do')], removed.map((x) => el('tr', {}, el('th', { scope: 'row' }, x.name || x.key), el('td', {}, when(x.at)), el('td', {}, x.by || '—'), el('td', { className: 'num' }, size(x.bytes)), el('td', { className: 'acts' }, btn(t('central.off.back'), () => back(x), { 'aria-label': t('central.off.back.of', { name: x.name || x.key }) })))), t('central.off', { n: removed.length })),
    el('p', { className: 'note' }, t('central.off.room', { dir }))));
}
