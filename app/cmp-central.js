/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cmp-central.js — in a window that works on the shop's server (central.js): the versions that server keeps, listed in the Compare tab, each to compare the open model with. They stay on the
 * server; one is fetched when it is asked for, and read as any file is.
 *
 *   mountServerVersions(ctx) → { panel() → nodes, open(q) compares with the version after edit q, forget() }      ctx: { ST, print, again, run({ kind, name, load }), busy() }
 */
import { el } from './ui-util.js';
import { t as tr, has } from './i18n.js';
import { Model } from './model.js';
import { button } from './ver-ui.js';

const FIRST = 20, MOST = 500;
export function mountServerVersions(ctx) {
  const { ST, print } = ctx, C = () => (ST.central?.active ? ST.central : null); let list = null, all = false, wait = false;
  const when = (at) => { const d = new Date(at); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(document.documentElement.lang || undefined, { dateStyle: 'medium', timeStyle: 'short' }); };
  const what = (v) => [v.kind === 'kept' && v.label ? v.label : tr(has('central.v.' + v.kind) ? 'central.v.' + v.kind : 'central.v.auto', { q: v.label }), ...v.also].join(', ');
  const base = (v) => ({ kind: 'server', name: tr('cmp.server.name', { at: when(v.at), what: what(v) }), load: async () => { const m = new Model(); m.load(await C().read('file/' + v.q)); return m.state; } });
  async function fetchList() {
    if (wait) return; wait = true; ctx.again();
    try { const r = JSON.parse(await C().read('')); list = (Array.isArray(r.versions) ? r.versions : []).filter((v) => Number.isSafeInteger(v?.q) && v.q >= 0).slice(0, MOST).map((v) => ({ q: v.q, at: String(v.at || ''), by: String(v.by || '').slice(0, 80), kind: String(v.kind || ''), label: String(v.label ?? '').slice(0, 120), kept: !!v.kept, also: (Array.isArray(v.also) ? v.also : []).slice(0, 20).map((a) => String(a?.label || '').slice(0, 120)).filter(Boolean) })); }
    catch { print(tr('cmp.server.away')); } finally { wait = false; ctx.again(); }
  }
  async function open(q) { if (!C()) return; if (!list) await fetchList(); const v = list?.find((x) => x.q === q); if (v) ctx.run(base(v)); else print(tr('cmp.server.gone')); }
  function panel() {
    if (!C()) return []; const out = [el('div', { className: 'dc-rep-head' }, el('h3', {}, tr('cmp.server')), button(tr(list ? 'cmp.server.again' : 'cmp.server.show'), () => void fetchList(), { off: wait, data: { cmpServer: '' } }))];
    if (!list) { out.push(el('p', { className: 'dc-note' }, tr('cmp.server.text'))); return out; }
    out.push(el('div', { className: 'dc-cl-scroll' }, el('table', { className: 'dc-table', dataset: { serverVersions: '' } }, el('thead', {}, el('tr', {}, ...['central.when', 'central.who', 'central.v.what', ''].map((k) => el('th', { scope: 'col' }, k ? tr(k) : '')))), el('tbody', {}, ...(all ? list : list.slice(0, FIRST)).map((v) => el('tr', { dataset: { serverVersion: v.q } }, el('td', {}, when(v.at)), el('td', {}, v.by), el('td', { className: 'dc-ver-name' }, what(v)), el('td', {}, button(tr('ver.compare'), () => ctx.run(base(v)), { off: ctx.busy(), data: { cmpServerWith: v.q } }))))))));
    if (!all && list.length > FIRST) out.push(button(tr('cmp.all-rows', { n: list.length }), () => { all = true; ctx.again(); }, { link: true })); return out;
  }
  return { panel, open, forget: () => { list = null; all = false; } };
}
