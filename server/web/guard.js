/* SPDX-License-Identifier: Apache-2.0 */
/** guard.js — large deletes in a project (server/web/): asked, only by who manages it, or not asked. A project from before there was a question stays as it was until somebody chooses here. */
import { el, put, t, api, btn, status, tell } from './parts.js';

export function showGuard(box, id, now, changed = () => {}) {
  const set = async (on, who) => { try { const r = await api(`p/${id}/guard`, { on, who }); showGuard(box, id, r.guard, changed); changed(); status(t('central.guard.done')); } catch (e) { tell(e); showGuard(box, id, now, changed); } }, is = !now ? '' : !now.on ? 'off' : now.who;
  const one = (k, on, who) => el('label', { className: 'check' }, el('input', { type: 'radio', name: 'guard', value: k, checked: is === k, onchange: () => set(on, who) }), ' ', t('central.guard.' + k));
  put(box, el('p', {}, t('central.guard.text')), now ? el('div', { className: 'choices', role: 'radiogroup', 'aria-label': t('central.guard') }, one('ask', true, 'ask'), one('manage', true, 'manage'), one('off', false, 'ask'))
    : [el('p', { className: 'warn' }, t('central.guard.new')), el('div', { className: 'foot start' }, btn(t('central.guard.on'), () => set(true, 'ask'), { main: true, key: 'guard-on' }), btn(t('central.guard.not'), () => set(false, 'ask'), { key: 'guard-off' }))]);
}
