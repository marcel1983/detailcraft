/* SPDX-License-Identifier: Apache-2.0 */
/** people.js — who may sign in (server/web/, administrators only): add a person, a new password, an administrator, no more access. A person is never deleted, so the history keeps its names. */
import { S, el, t, api, btn, field, check, table, dialog, status, tell, when } from './parts.js';

/** A first password that can be read out: four groups without letters that look alike. Made in this browser. */
function suggest() { const a = 'abcdefghjkmnpqrstuvwxyz23456789', b = new Uint32Array(16); crypto.getRandomValues(b); return [...b].map((x, i) => (i && i % 4 === 0 ? '-' : '') + a[x % a.length]).join(''); }
const first = (value = suggest()) => el('input', { type: 'text', required: true, maxLength: 200, autocomplete: 'off', spellcheck: false, value });

export async function showPeople(box) {
  const { users } = await api('users'), again = () => showPeople(box);
  const change = async (u, patch) => { try { await api('users/' + u.id, patch); await again(); } catch (e) { tell(e); await again(); } };
  box.replaceChildren(el('div', { className: 'head' }, el('h1', {}, t('central.people.title')), btn(t('central.people.add'), async () => {
    const name = el('input', { type: 'text', required: true, maxLength: 40, autocomplete: 'off', spellcheck: false }), shown = el('input', { type: 'text', maxLength: 60, autocomplete: 'off' }), pass = first(), admin = el('input', { type: 'checkbox' });
    const ok = await dialog({ title: t('central.people.add'), ok: t('central.people.add.do'), body: [field(t('central.name'), name, t('central.people.name.note')), field(t('central.people.shown'), shown, t('central.people.shown.note')), field(t('central.people.first'), pass, t('central.people.first.note')), el('label', { className: 'check' }, admin, ' ', t('central.people.admin.long'))], submit: () => api('users', { name: name.value, shown: shown.value || name.value, password: pass.value, admin: admin.checked }) });
    if (ok) { await again(); status(t('central.people.added', { name: ok.user.name })); }
  }, { main: true, key: 'add' })), el('p', {}, t('central.people.text')),
  table([t('central.name'), t('central.people.shown'), t('central.people.admin'), t('central.people.may-in'), t('central.people.since'), t('central.people.password')], users.map((u) => el('tr', { className: u.off ? 'off' : '' }, el('th', { scope: 'row' }, u.name), el('td', {}, u.shown),
    el('td', {}, check('', u.admin, (e) => change(u, { admin: e.target.checked }), { 'aria-label': t('central.people.admin.of', { name: u.name }) })), el('td', {}, check('', !u.off, (e) => change(u, { off: !e.target.checked }), { 'aria-label': t('central.people.may-in.of', { name: u.name }), disabled: u.id === S.user.id })), el('td', {}, when(u.made)),
    el('td', {}, u.id === S.user.id ? t('central.people.you') : btn(t('central.people.new-password'), async () => { const p = first(), ok = await dialog({ title: t('central.people.new-password.of', { name: u.name }), ok: t('central.password.do'), body: [field(t('central.people.first'), p, t('central.people.first.note')), el('p', { className: 'note' }, t('central.people.new-password.note'))], submit: () => api('users/' + u.id, { password: p.value }) }); if (ok) status(t('central.password.done')); }, { 'aria-label': t('central.people.new-password.of', { name: u.name }) }), u.mustChange ? el('p', { className: 'note' }, t('central.people.must')) : null))), t('central.people.title')));
}
