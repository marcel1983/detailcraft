/* SPDX-License-Identifier: Apache-2.0 */
/** door.js — how the server stands towards the outside (administrators, on the state page), and who is signed in where: everybody his own, administrators everybody's (server/web/). The lines come from server/check.mjs. */
import { el, put, t, api, btn, table, dialog, status, tell, when } from './parts.js';

const at = (v, k) => (Number.isFinite(v[k]) ? { [k]: when(v[k]) } : {}), MARK = { good: '✓', see: '!', bad: '✕', dark: '?' };
function row(r) {
  const v = { ...r, ...at(r, 'to'), ...at(r, 'at'), ...at(r, 'last') }, words = (k) => t(k, v).replace(/ {2,}/g, ' '), todo = r.is === 'good' && r.k !== 'from-all' ? '' : words('central.check.' + (r.do || r.k) + '.do');
  return el('tr', { dataset: { check: r.k, is: r.is } }, el('td', {}, el('span', { className: 'mark ' + r.is, 'aria-hidden': 'true' }, MARK[r.is]), ' ', t('central.check.' + r.is)), el('td', {}, words('central.check.' + r.k), todo ? el('p', { className: 'note' }, todo) : null));
}
/** What needs doing first, then the rest. */
const ORDER = ['bad', 'see', 'dark', 'good'];
export async function showDoor(box) {
  const { rows } = await api('door');
  put(box, el('h2', {}, t('central.door.title')), el('p', { className: 'note' }, t('central.door.text')), table([t('central.door.how'), t('central.what')], [...rows].sort((a, b) => ORDER.indexOf(a.is) - ORDER.indexOf(b.is)).map(row), t('central.door.title')));
}

function places(r, whose, again) {
  const from = (p) => p.from || t('central.places.unknown');
  return table([...(whose ? [t('central.name')] : []), t('central.places.from'), t('central.places.since'), t('central.places.seen'), ''], r.list.map((p) => el('tr', { dataset: { place: p.id } }, whose ? el('th', { scope: 'row' }, p.shown === p.name ? p.name : `${p.shown} (${p.name})`) : null, el('td', {}, from(p)), el('td', {}, when(p.made)), el('td', {}, when(p.seen)),
    el('td', {}, p.id === r.here ? t('central.places.here') : btn(t('central.places.out'), async () => { try { const { n } = await api('sessions/out', { id: p.id }); await again(); status(t('central.places.done', { n })); } catch (e) { tell(e); await again().catch(tell); } }, { key: 'out', 'aria-label': t('central.places.out.of', { name: p.shown, from: from(p) }) })))), t('central.places'));
}
export async function showPlaces(box) { const r = await api('sessions/all'); put(box, el('h2', {}, t('central.places')), places(r, true, () => showPlaces(box))); }

/** Everybody's own, in a window. */
export async function myPlaces() {
  const box = el('div', {}), again = async () => { const r = await api('sessions'); put(box, places(r, false, again), r.list.length > 1 ? el('div', { className: 'foot start' }, btn(t('central.places.others'), async () => { try { const { n } = await api('sessions/out', { others: true }); await again(); status(t('central.places.done', { n })); } catch (e) { tell(e); } }, { key: 'others' })) : null); };
  try { await again(); } catch (e) { return tell(e); }
  return dialog({ title: t('central.places.mine'), wide: true, body: [el('p', {}, t('central.places.text')), box] });
}
