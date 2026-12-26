/* SPDX-License-Identifier: Apache-2.0 */
/**
 * asks-words.js — a change on a reserved piece asked to its owner (reserve-ask.js, server/requests.mjs), in the reader's words: for a window of the program and for the project's page. No DOM but the language of the page.
 *
 *   saysAsk(row) → 'Leo wants to add a joint on column C4, which you have reserved.'      row: as the server gives it (Requests.list)      saysWhole(w): who asks for whole pieces
 *   doesLines(on) → a line for each reserved piece, with what is made on it otherwise      stateText(row, now) → 'Waiting for Ana …', or her reason word for word      newsText(row) → what is said when it comes in
 *   didLines(row) → what the change is      REASONS() → the usual ones for a no      askErr(e) → why it could not be asked or answered
 */
import { t, has } from './i18n.js';
import { thing, did, whyMore } from './central-words.js';
import { say, until, resErr } from './reserve-words.js';

const someone = (s) => String(s || '') || t('central.someone'), list = (l) => (Array.isArray(l) ? l : []), of = (w) => (w && typeof w === 'object' && w.list ? thing(w) : '—');
const own = (row) => list(row.need).find((d) => d.own) || list(row.need).find((d) => d.may) || list(row.need)[0];
/** The piece it is about: what is made otherwise, or else what the change names. */
const piece = (row) => { const d = own(row), w = d?.on?.[0]?.what || row.did?.find((x) => x.what?.list === 'members' && list(d?.keys).includes('members/#' + x.what.id))?.what || row.did?.[0]?.what; return of(w); };
export function saysAsk(row) {
  const by = someone(row.by), d = own(row), joint = row.didN === 1 && row.did?.[0]?.how === 'add' && row.did[0].what?.list === 'connections';
  return t('reserve.req.from' + (joint ? '.joint' : '') + (d?.own ? '' : '.of'), { by, piece: piece(row), owner: someone(d?.by) });
}
export const saysWhole = (w) => t('reserve.req.whole' + (w.own ? '' : '.of'), { by: someone(w.by), n: Number(w.n) || 0, owner: someone(w.owner) });
const turn = (x) => (!x.a ? 'new' : !x.b ? 'gone' : x.a === x.b ? 'same' : 'set');
function line(x) {
  const n = { a: Number(x.a) || 0, b: Number(x.b) || 0 }, k = 'reserve.req.does.' + x.k, count = { ...n, n: turn(x) === 'gone' ? n.a : n.b };
  if (x.k === 'hole') return t(k + '.' + turn(x), { ...count, d: typeof x.d === 'number' ? x.d : 0, face: t(has('reserve.req.face.' + x.face) ? 'reserve.req.face.' + x.face : 'reserve.req.face.other') });
  if (x.k === 'plate') return t(k + '.' + turn(x), { ...count, size: String(x.size || '') });
  if (x.k === 'cut' || x.k === 'weld') return t(k + '.' + turn(x), count);
  if (x.k === 'form') return t(x.fresh ? 'reserve.req.does.fresh' : x.gone ? 'reserve.req.does.out' : x.from && x.to ? 'reserve.req.does.length' : 'reserve.req.does.form', { from: x.from || 0, to: x.to || 0 });
  return t('reserve.req.does.unsure');
}
export const doesLines = (on) => list(on).filter((x) => x?.what).map((x) => of(x.what) + ': ' + list(x.does).filter((d) => d && typeof d === 'object').map(line).join('; ') + '.');
export const didLines = (row) => [...list(row.did).filter((d) => d?.what && ['add', 'del', 'set'].includes(d.how)).map((d) => did({ ...d, fields: list(d.fields) })), ...(row.didN > list(row.did).length ? [t('central.did.more', { n: row.didN - row.did.length })] : [])];
/** Why it does not fit any more. */
export function staleText(row) {
  const what = of(row.what), k = 'central.why.' + row.code; if (row.code === 'gone') return t('reserve.req.stale.gone'); if (row.code === 'changed' || row.code === 'deleted' || row.code === 'exists' || row.code === 'renamed') return t('reserve.req.stale.' + (row.code === 'changed' ? 'changed' : 'deleted'), { what });
  return whyMore({ ...row, what: row.what }, t('central.edit')) || t(has(k) ? k : 'central.why.invalid', { what: t('central.edit'), by: '', piece: row.what?.list ? what : row.what?.name || '—', phase: row.what?.phase || 0, n: 0, of: 0, kind: t('central.kind.base'), right: t('central.right.' + (has('central.right.' + row.what?.right) ? row.what.right : 'detail')) });
}
export function stateText(row, now = Date.now()) {
  const by = someone(row.end?.by), all = (l) => l.map((d) => someone(d.by)).join(', '), wait = list(row.need).filter((d) => !d.yes), yes = list(row.need).filter((d) => d.yes), w = row.whole ? '.whole' : '';
  switch (row.state) {
    case 'wait': return [say('reserve.req.is.wait', { by: all(wait), until: wait.length ? until(Math.max(...wait.map((d) => d.until || 0)), now) : '—' }), ...yes.map((d) => t('reserve.req.is.yes', { by: someone(d.yes.by) }))].join(' ');
    case 'in': return w ? t('reserve.req.is.in.whole', { by }) : row.end?.me && row.mine ? t('reserve.req.is.self') : t('reserve.req.is.in', { by: yes.length ? [...new Set(yes.map((d) => someone(d.yes.by)))].join(', ') : by });
    case 'free': return t(w ? 'reserve.req.is.free.whole' : 'reserve.req.is.free');
    case 'no': return say('reserve.req.is.no', { by, why: '“' + row.why + '”' });
    case 'off': return t('reserve.req.is.off', { by: someone(row.by) });
    default: return t('reserve.req.is.stale', { why: staleText(row) });
  }
}
/** To the one who asked: what became of it. To the others: that it is there, or that it is over. */
export const newsText = (row) => (row.mine ? t('reserve.req.news.mine', { what: (row.did?.[0]?.what ? of(row.did[0].what) : t('central.edit')) + (row.didN > 1 ? ' …' : ''), state: stateText(row) }) : row.state === 'wait' ? saysAsk(row) + (row.note ? ' “' + row.note + '”' : '') : t('reserve.req.news.over', { by: someone(row.by), state: stateText(row) }));
export const REASONS = () => ['place', 'issued', 'end'].map((k) => t('reserve.req.why.' + k));
export function askErr(e) {
  const m = e?.more || {}; if (e?.code === 'ask-over') return t('central.err.ask-over', { by: someone(m.by) }); if (e?.code === 'ask-again' && m.by) return t('central.err.ask-again.by', { by: String(m.by) });
  if (e?.code === 'ask-fit') return [t('central.err.ask-fit'), ...list(m.bad).slice(0, 3).map(staleText)].join(' '); return resErr(e);
}
