/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-size-ui.js — the buttons of the strength check that try sizes (conn-size.js, conn-size-ep.js): a prequalified connection by its rules, an end plate with a moment, and plates for the column when the check asks for them.
 *
 *   sizeButtons({ conn, res, state, edit, print, t, set }) → [button …, note?]      res: checkCases' answer. What changed is written out, setting by setting: in the status line, and
 *                                                                          under the buttons as long as the connection stays as it was left
 */
import { el } from './ui-util.js';
import { seismicOf } from './conn-seismic.js';
import { proposeColumn, sizeSeismic, asksColumn } from './conn-size.js';
import { sizeEnd, sizesEnd } from './conn-size-ep.js';
import { paramLabel, PARAM_CHOICES } from './connections.js';
import { allParams } from './conn-kinds.js';
import { lsText, placeText, whyText, ratioText } from './aisc/report.js';
import { sameThing } from './cmp-diff.js';
import { sizeText } from './dim-style.js';

const PLAIN = new Set(['rows', 'fpRows', 'tabSlope', 'wBevel', 'fBevel', 'fpBevel', 'spRows']);
const shown = (k, v, t) => (PARAM_CHOICES[k] ? t('app.conn.choice.' + k.toLowerCase() + '.' + v) : typeof v === 'number' ? (PLAIN.has(k) ? String(v) : sizeText(Math.round(v * 100) / 100)) : String(v));

let last = null;   // { id, params, said }: the last answer, for its connection

export function sizeButtons({ conn, res, state, edit, print, t, set }) {
  const go = (find, done, over = 'aisc.size.left') => () => {
    const r = find(state, conn); if (r.why) return print(t('aisc.size.why.' + r.why));
    const at = allParams(conn), list = Object.entries(r.params).map(([k, v]) => paramLabel(conn.type, k) + ' ' + shown(k, at[k], t) + ' → ' + shown(k, v, t)), names = [...new Set(r.left.map((q) => lsText(q, t) + ', ' + placeText(q, t) + ' (' + ratioText(q.ratio) + ')'))], left = names.length ? t(over === 'aisc.size.left.end' && at.haunchD > 0 ? over + '-haunch' : over, { list: names.slice(0, 5).join('; ') + (names.length > 5 ? ' …' : '') }) : r.open?.length ? t('aisc.size.open', { list: [...new Set(r.open.map((q) => whyText(q, t, set)))].join(' ') }) : t(done);
    if (!list.length) return print(t('aisc.size.same') + (names.length ? ' ' + left : ''));
    const said = left + ' ' + t('aisc.size.done', { list: list.join('; ') }), was = last; last = { id: conn.id, params: { ...at, ...r.params }, said };   // before the edit: the panel is drawn again by it
    if (edit(t('aisc.size.undo'), (tx) => tx.updateConnection(conn.id, r.params)) === null) last = was; else print(said);
  };
  const button = (key, data, fn) => el('button', { type: 'button', className: 'btn-line btn-sm-dc', [data]: '', title: t('aisc.size.' + key + '.title'), onclick: fn }, t('aisc.size.' + key)), out = [];
  if (seismicOf(conn)) out.push(button('seis', 'data-aisc-size', go(sizeSeismic, 'aisc.size.done.ok')));
  if (sizesEnd(conn, res)) out.push(button('end', 'data-aisc-end', go(sizeEnd, 'aisc.size.done.ok', 'aisc.size.left.end')));
  if (asksColumn(conn, res)) out.push(button('column', 'data-aisc-column', go(proposeColumn, 'aisc.size.done.column')));
  if (last?.id === conn.id && sameThing(last.params, allParams(conn))) out.push(el('p', { className: 'dc-note', dataset: { aiscSized: '' } }, last.said));
  return out;
}
