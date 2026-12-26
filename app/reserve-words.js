/* SPDX-License-Identifier: Apache-2.0 */
/**
 * reserve-words.js — pieces reserved for a time (reserve.js) in the reader's words: for a window of the program and for the pages of the shop's server. No DOM but the language of the page.
 *
 *   until(ms, now) → '17:00', or with the day when it is not today        long(hours) → '2 hours', '7 days'
 *   saysRes(b) → what the server tells about a reservation (`warn` { dc: 'res-…' }), a line for each thing
 *   resErr(e) → why a reservation was not made, lengthened or ended; e: { code, more }       takenLines(more) → 'Beam B12, A/1–2: Ana, until 17:00'
 *   say(key, fills) → t() for a sentence with a time in it
 *   notLines(r) → short, left: what the answer of a new one adds
 */
import { t, has } from './i18n.js';
import { thing, dot } from './central-words.js';

/** t(), for a sentence with a time in it. */
export const say = (k, v) => dot(t(k, v));
const lang = () => globalThis.document?.documentElement.lang || undefined, someone = (s) => String(s || '') || t('live.someone');
export function until(ms, now = Date.now()) {
  const d = new Date(ms), n = new Date(now); if (Number.isNaN(+d)) return '—';
  return d.toLocaleString(lang(), d.toDateString() === n.toDateString() ? { hour: 'numeric', minute: '2-digit' } : { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}
export const long = (h) => (h < 24 ? t('reserve.hours', { n: h }) : t('reserve.days', { n: h / 24 }));
export function saysRes(b) {
  const n = Number(b.n) || 0, by = someone(b.by), at = until(b.until);
  switch (b.dc) {
    case 'res-end': return [say('reserve.told.' + (['time', 'manage', 'limits', 'back', 'longer'].includes(b.how) ? b.how : 'time'), { n, by, until: at, why: b.why ? '“' + b.why + '”' : '—' })];
    case 'res-turn': return [say('reserve.told.turn', { n, until: at })];
    case 'res-asked': return [t('reserve.told.asked', { n, by }) + (b.note ? ' “' + b.note + '”' : '')];
    case 'res-unasked': return [t('reserve.told.unasked', { n, by })];
    case 'res-with': return [say('reserve.told.with', { n, by, until: at })];
    case 'res-issued': return (Array.isArray(b.list) ? b.list.slice(0, 20) : []).map((x) => t('reserve.told.issued', { by: someone(x?.by), n: Number(x?.n) || 0 }));
    default: return [];
  }
}
export const takenLines = (more, now) => (Array.isArray(more?.taken) ? more.taken : []).map((x) => t(x.turn ? 'reserve.taken.turn' : 'reserve.taken.line', { piece: x.what && typeof x.what === 'object' ? thing(x.what) : '—', by: someone(x.by), until: until(x.until, now) }));
export function resErr(e) {
  const m = e?.more || {}, k = 'central.err.' + (e?.code || (e instanceof TypeError ? 'net' : 'failed'));
  if (e?.code === 'res-taken') return [m.takenN ? t('reserve.taken', { n: m.takenN }) : '', m.not ? t('reserve.not', { n: m.not }) : ''].filter(Boolean).join(' ');
  return say(has(k) ? k : 'central.err.failed', { n: m.n ?? 0, most: m.most ?? 0, by: someone(m.by), at: m.at ? until(+new Date(m.at)) : '—', why: m.say || '' });
}
export const notLines = (r) => [r.short ? say('reserve.short', { until: until(r.until) }) : '', r.left ? t('reserve.left', { n: r.left }) : ''].filter(Boolean);
