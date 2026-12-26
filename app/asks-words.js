/* SPDX-License-Identifier: Apache-2.0 */
/**
 * asks-words.js — a change on a reserved piece asked to its owner (reserve-ask.js, server/requests.mjs), in the reader's words: for a window of the program and for the project's page. No DOM but the language of the page.
 *
 *   saysAsk(row) → 'Leo wants to add a joint on column C4, which you have reserved.'      row: as the server gives it (Requests.list)      saysWhole(w): who asks for whole pieces
 *   doesLines(on, all) → a line for each reserved piece, with what is made on it otherwise, and how many of `all` are not there; more(row): there is more than the row has (its whole list: asks/<id>/all)      stateText(row, now) → 'Waiting for Ana …', or her reason word for word      newsText(row) → what is said when it comes in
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
const turn = (x) => (!x.a ? 'new' : !x.b ? 'gone' : x.a === x.b ? 'same' : 'set'), D = 'reserve.req.does.', two = (l, k, f = String) => (Array.isArray(l) ? [t(D + 'to.' + k, { a: f(l[0] ?? '—'), b: f(l[1] ?? '—') })] : []), mm = (v) => (typeof v === 'number' ? String(Math.round(v * 10) / 10) : '—');
const holes = (l) => list(l).filter(Array.isArray).map(([n, d]) => `${n} × ${mm(d)}`).join(' + ') || t('central.join.empty'), bolts = (l) => list(l).filter(Array.isArray).map(([n, d, grade]) => `${n} × ${mm(d)} ${grade}`.trim()).join(' + ') || t('central.join.empty'), xs = (l) => list(l).map(mm).join('; ');
const kindText = (k) => (has('weld.kind.' + k) ? t('weld.kind.' + k) : String(k)), whereText = (w) => (typeof w === 'string' && has(w) ? t(w) : ''), inside = (l) => { const s = l.filter(Boolean).join(', '); return s ? ' (' + s + ')' : ''; };
function line(x) {
  const n = { a: Number(x.a) || 0, b: Number(x.b) || 0 }, k = D + x.k, count = { ...n, n: turn(x) === 'gone' ? n.a : n.b };
  if (x.k === 'hole') { const at = list(x.at), to = list(x.to); return t(k + '.' + turn(x), { ...count, d: typeof x.d === 'number' ? x.d : 0, face: t(has('reserve.req.face.' + x.face) ? 'reserve.req.face.' + x.face : 'reserve.req.face.other') }) + (at.length && to.length ? inside([t(D + 'at.set', { a: xs(at), b: xs(to) })]) : at.length || to.length ? inside([t(D + 'at', { list: xs(at.length ? at : to) })]) : ''); }
  if (x.k === 'plate' && x.set) return t(k + '.is', { n: n.b, size: String(list(x.size)[0] || ''), what: [...(list(x.size)[0] !== list(x.size)[1] ? [t(D + 'to.size', { b: String(list(x.size)[1]) })] : []), ...two(x.mat, 'mat'), ...two(x.holes, 'holes', holes), ...(x.moved ? [t(D + 'moved', { n: x.moved })] : []), ...(x.shape ? [t(D + 'shape')] : [])].join(', ') });
  if (x.k === 'plate') return t(k + '.' + turn(x), { ...count, size: String(x.size || '') }) + inside([x.mat, list(x.holes).length ? t(D + 'holes', { list: holes(x.holes) }) : '']);
  if (x.k === 'weld' && x.set) return t(k + '.is', { n: n.b, where: inside([whereText(x.where)]), what: [...two(x.size, 'size.mm', mm), ...two(x.len, 'len', mm), ...two(x.kind, 'kind', kindText)].join(', ') || t(D + 'shape') });
  if (x.k === 'weld') return t(k + '.' + turn(x), count) + inside([x.kind ? kindText(x.kind) : '', typeof x.size === 'number' ? t(D + 'size', { n: mm(x.size) }) : '', x.len ? t(D + 'len', { n: mm(x.len) }) : '', whereText(x.where)]);
  if (x.k === 'cut') { const s = (l) => list(l).map(mm).join(' × '), both = Array.isArray(list(x.size)[0]); return t(k + '.' + turn(x), count) + (both ? inside([t(D + 'to.size2', { a: s(x.size[0]), b: s(x.size[1]) })]) : list(x.size).length ? inside([t(D + 'size', { n: s(x.size) })]) : ''); }
  if (x.k === 'form') return x.fresh ? t(D + 'fresh') : x.gone ? t(D + 'out') : [...two(x.prof, 'prof'), ...two(x.mat, 'mat'), ...(x.from && x.to ? [t(D + 'length', { from: x.from, to: x.to })] : []), ...(x.place ? [t(D + 'place')] : []), ...(x.shape ? [t(D + 'form')] : [])].join('; ');
  if (x.k === 'bolt') return t(k, { a: bolts(x.was), b: bolts(x.now) });
  return x.k === 'more' ? t('central.did.more', { n: Number(x.n) || 0 }) : t(D + 'unsure');
}
export const doesLines = (on, all = 0) => [...list(on).filter((x) => x?.what).map((x) => of(x.what) + ': ' + list(x.does).filter((d) => d && typeof d === 'object').map(line).join('; ') + '.'), ...(all > list(on).length ? [t('reserve.req.does.rest', { n: all - list(on).length })] : [])];
export const didLines = (row) => [...list(row.did).filter((d) => d?.what && ['add', 'del', 'set'].includes(d.how)).map((d) => did({ ...d, fields: list(d.fields) })), ...(row.didN > list(row.did).length ? [t('central.did.more', { n: row.didN - row.did.length })] : [])];
/** Is there more to it than the row has? */
export const more = (row) => row.didN > list(row.did).length || list(row.did).some((d) => d?.more) || list(row.need).some((d) => d.onN > list(d.on).length || list(d.on).some((x) => list(x.does).some((l) => l?.k === 'more')));
/** Why it does not fit any more. */
export function staleText(row) {
  const what = of(row.what), k = 'central.why.' + row.code; if (row.code === 'taken' || row.code === 'late') return t('reserve.req.stale.' + row.code, { what }); if (row.code === 'gone') return t('reserve.req.stale.gone'); if (row.code === 'changed' || row.code === 'deleted' || row.code === 'exists' || row.code === 'renamed') return t('reserve.req.stale.' + (row.code === 'changed' ? 'changed' : 'deleted'), { what });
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
/** What is not asked for: why, those there was no time for in one line, and how many more. bad: [{ code, what … }] */
export function badLines(bad, most = 20) { const l = list(bad), late = l.filter((b) => b.code === 'late').length, rest = l.filter((b) => b.code !== 'late'); return [...rest.slice(0, most).map(staleText), ...(rest.length > most ? [t('central.did.more', { n: rest.length - most })] : []), ...(late ? [t('reserve.req.late', { n: late })] : [])]; }
/** What became of a request of his that waited already: '' when there was none. */
const OLD = { join: 'reserve.req.old.join', take: 'reserve.req.old.take', lost: 'reserve.req.old.lost' };
export const oldText = (k) => (Object.hasOwn(OLD, k) ? t(OLD[k]) : '');
/** After a copy was joined: what was asked for, and what was not. a: as Requests.joined gives it. */
export function joinedText(a) {
  if (!a) return ''; const no = Number(a.bad) || 0, why = list(a.why).map(staleText), said = [...why, ...(no - (a.late || 0) > why.length ? [t('central.did.more', { n: no - (a.late || 0) - why.length })] : [])].join(' ');
  return [a.failed ? t('reserve.req.join.bad', { why: askErr({ code: a.failed, more: { ...a, bad: a.why } }) }) : a.made ? t('reserve.req.join.done', { n: a.made }) : '', !a.failed && no ? t('reserve.req.join.not', { n: no }) + (said ? ' ' + said : '') : '', a.late ? t('reserve.req.join.late', { n: a.late }) : ''].filter(Boolean).join(' ');
}
export function askErr(e) {
  const m = e?.more || {}; if (e?.code === 'ask-over') return t('central.err.ask-over', { by: someone(m.by) }); if (e?.code === 'ask-again' && m.by) return t('central.err.ask-again.by', { by: String(m.by) });
  if (e?.code === 'ask-back') return t('central.err.ask-back', { n: Number(m.n) || 0 }); if (e?.code === 'ask-fit') return [t('central.err.ask-fit'), ...list(m.bad).slice(0, 3).map(staleText)].join(' '); return resErr(e);
}
