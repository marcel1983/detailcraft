/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-base-ui.js — the base plate's own block in the properties panel: the rods and grout holes typed by place, and the footing it stands on;
 * and the command that ties the base plates to the footings under them. Settings with a name are drawn by conn-props-ui.js.
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { allParams } from './conn-kinds.js';
import { placesText, readPlaces, rodPlaces } from './conn-base.js';
import { footingsUnder, settled, freeTies, standsAt, topUnder } from './base-footing.js';

/** The block's nodes for connection c, or [] when it is of another kind. */
export function basePlateBlock({ ST, print, edit, renderProps, field, textIn, selectIn }, c) {
  if (c.type !== 'baseplate') return [];
  const p = allParams(c), e = c.extra || {}, voff = ST.built.byId.get(c.column)?.voff || 0, out = el('div', { className: 'dc-props dc-block', dataset: { basePlate: c.id } }, el('p', { className: 'dc-sub' }, tr('base.ui.places')));
  const put = (extra) => edit(tr('base.undo.places'), (tx) => tx.setConnFields(c.id, { extra: { ...(tx.s.connections.find((x) => x.id === c.id).extra || {}), ...extra } }));
  const places = (key, hole) => {
    const input = textIn(placesText(e[key]), (v) => { const l = readPlaces(v, hole); if (l) put({ [key]: l }); else { print(tr(hole ? 'base.ui.bad-holes' : 'base.ui.bad-rods')); renderProps(); } }, { max: 4000 });
    input.title = tr(hole ? 'base.help.holes' : 'base.help.rods'); input.placeholder = hole ? '200, 0, 60' : '150, 100; 150, -100';
    return input;
  };
  if (p.rodPattern === 4) out.append(...field(tr('base.ui.rods'), places('rods', false)));
  out.append(...field(tr('base.ui.holes'), places('holes', true)));
  if (p.rodPattern === 4 && !e.rods) out.append(el('div', { className: 'dc-actions' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', onclick: () => put({ rods: rodPlaces({ type: 'baseplate', params: { ...c.params, rodPattern: 0 } }).map(([x, y]) => ({ x, y })) }) }, tr('base.ui.four'))));

  const under = footingsUnder(ST.model.state, c, voff), tied = ST.model.state.footings.find((f) => f.id === e.footing), list = tied && !under.includes(tied) ? [tied, ...under] : under;
  const name = (f) => tr('base.ui.footing-name', { mark: ST.marks.footingMark?.get(f.id) || f.id, top: String(topUnder(ST.model.state, c, f, voff)) });
  const pick = selectIn([['', tr(list.length ? 'base.ui.footing-none' : 'base.ui.footing-no')], ...list.map((f) => [f.id, name(f)])], e.footing || '', (v) => put({ footing: v || undefined, footingAt: v ? standsAt(ST.model.state, c, v, voff) : undefined }));
  pick.title = tr('base.help.footing');
  out.append(el('p', { className: 'dc-sub' }, tr('base.ui.concrete')), ...field(tr('base.ui.footing'), pick));
  const to = tied && settled(ST.model.state, c, voff);
  if (to) out.append(el('div', { className: 'dc-actions' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', title: tr('base.ui.settle.title'), dataset: { baseSettle: '' }, onclick: () => {
    if (edit(tr('base.undo.settle'), (tx) => { tx.updateFooting(tied.id, to); tx.setConnFields(c.id, { extra: { ...e, footingAt: tied.peds ? standsAt(tx.s, c, tied.id, voff) : { x: 0, y: 0 } } }); }) !== null) print(tr('base.ui.settled', { mark: ST.marks.footingMark?.get(tied.id) || tied.id }));
  } }, tr('base.ui.settle'))));
  const at = tied && e.footingAt && standsAt(ST.model.state, c, tied.id, voff);
  if (at && Math.hypot(at.x - e.footingAt.x, at.y - e.footingAt.y) > 0.5) out.append(el('div', { className: 'dc-actions' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', title: tr('base.ui.keep.title'), dataset: { baseKeep: '' }, onclick: () => put({ footingAt: at }) }, tr('base.ui.keep'))));
  if (tied) out.append(el('p', { className: 'dc-note' }, tr('base.ui.concrete-note')));
  return [out];
}

/** Ties the selected base plates (their columns too), or all when none is selected, to the one footing under each. */
export function tieBasePlates({ ST, print, edit, selected, refresh }) {
  const picked = selected().filter((r) => r.kind === 'member' || r.kind === 'conn').map((r) => r.id), rows = freeTies(ST.model.state, picked.length ? new Set(picked) : null);
  if (!rows.length) { print(tr('base.tie.none')); return; }
  if (edit(tr('base.undo.tie'), (tx) => { for (const { conn, footing } of rows) tx.setConnFields(conn.id, { extra: { ...(conn.extra || {}), footing, footingAt: standsAt(ST.model.state, conn, footing, ST.built.byId.get(conn.column)?.voff || 0) } }); }) !== null) { refresh(); print(tr('base.tie.done', { n: rows.length })); }
}
