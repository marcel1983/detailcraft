/* SPDX-License-Identifier: Apache-2.0 */
/** rights.js — the people of a project and what each may do in it (server/web/): the rights, the phases and the kinds of work. The server decides; what the page does not say of a person stays as it was. */
import { S, el, put, t, api, btn, table, dialog, status, tell } from './parts.js';
import { kindsText } from '/assets/apps/detailcraft/dev/central-words.js';

const RIGHTS = ['detail', 'issue', 'status', 'unlock', 'manage'], KINDS = ['members', 'joints', 'concrete', 'stairs', 'sheets', 'base'];
export async function showRights(box, id, me) {
  const { people, phases } = await api(`p/${id}/people`), names = phases?.length > 1 ? phases : null;
  const set = async (u, rights) => { try { await api(`p/${id}/people`, { user: u.id, rights }); status(t('central.rights.done', { name: u.shown })); } catch (e) { tell(e); } await showRights(box, id, me); };
  const mine = { phases: me.phases, kinds: me.kinds };   // who has only a part of the project gives only that
  const row = (u) => {
    if (u.admin) return el('tr', {}, el('th', { scope: 'row' }, u.shown), el('td', { colSpan: 8 }, t('central.rights.admin')));
    if (u.rights?.newer) return el('tr', {}, el('th', { scope: 'row' }, u.shown), el('td', { colSpan: 8 }, t('central.rights.newer') + ' ', btn(t('central.rights.off'), () => set(u, null))));
    const r = u.rights, self = u.id === S.user.id, tick = (on, label, f, off = false) => el('td', {}, el('input', { type: 'checkbox', checked: on, disabled: off || self, 'aria-label': `${u.shown}: ${label}`, onchange: (e) => f(e.target.checked) }));
    const some = r ? r.phases : null, pick = el('input', { type: 'text', value: some ? some.join(' ') : '', placeholder: t('central.rights.all'), disabled: !r || self, 'aria-label': `${u.shown}: ${t('central.rights.phases')}`, size: 8, onchange: (e) => { const l = e.target.value.trim() ? e.target.value.split(/[\s,;]+/).filter(Boolean).map(Number) : null; if (l && l.some((n) => !Number.isInteger(n) || n < 1 || n > 999)) { status(t('central.rights.phases.bad'), true); e.target.focus(); return; } set(u, { ...r, phases: l }); } });
    return el('tr', {}, el('th', { scope: 'row' }, u.shown), tick(!!r, t('central.right.look'), (on) => set(u, on ? { rights: [], ...mine } : null)), ...RIGHTS.map((k) => tick(!!r?.rights.includes(k), t('central.right.' + k), (on) => set(u, { ...r, rights: on ? [...r.rights, k] : r.rights.filter((x) => x !== k) }), !r)), el('td', {}, pick), el('td', {}, btn(r?.kinds ? kindsText(r.kinds) : t('central.kinds.all'), () => kinds(u), { disabled: !r || self, className: 'quiet', 'aria-label': t('central.kinds.of', { name: u.shown, list: r?.kinds ? kindsText(r.kinds) : t('central.kinds.all') }) })));
  };
  /** Six ticks, each with what it lets through: that a joint cuts the members it is on is said, not hidden. */
  async function kinds(u) {
    const has = u.rights.kinds, ticks = KINDS.map((k) => el('input', { type: 'checkbox', value: k, checked: !has || has.includes(k), disabled: !!me.kinds && !me.kinds.includes(k) && !(!has || has.includes(k)) }));
    const ok = await dialog({ title: t('central.kinds.title', { name: u.shown }), ok: t('central.kinds.do'), body: [el('p', {}, t('central.kinds.text')), ...KINDS.map((k, i) => el('div', { className: 'kind' }, el('label', { className: 'check' }, ticks[i], ' ', el('strong', {}, t('central.kind.' + k))), el('p', { className: 'note' }, t(`central.kinds.${k}.text`)))), el('p', { className: 'note' }, t('central.kinds.free'))],
      submit: async () => { const l = ticks.filter((x) => x.checked).map((x) => x.value); await api(`p/${id}/people`, { user: u.id, rights: { ...u.rights, kinds: l.length === KINDS.length ? null : l } }); return true; } });
    if (ok) { await showRights(box, id, me); status(t('central.rights.done', { name: u.shown })); }
  }
  put(box, el('p', {}, t('central.rights.text')), table([t('central.name'), t('central.right.look'), ...RIGHTS.map((k) => t('central.right.' + k)), t('central.rights.phases'), t('central.kinds')], people.map(row), t('central.rights')), el('p', { className: 'note' }, t('central.rights.phases.text') + (names ? ' ' + names.map((n) => `${n.n} = ${n.name}`).join(', ') : '')));
}

