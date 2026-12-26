/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank/wind-words.js — what the calculation says of the wind (wind.js), in the words of the language file (keys 'gen.tank.wind.'): the speed, why it cannot be used, what does not comply, the notes, and one line for each answer. No DOM.
 *
 *   modulus(mm³, sys) · force(N, sys) · moment(N m, sys)      with their unit
 *   speedText([kind, v, unit], t) → '190 km/h, gust of 3 seconds'          whyText(q, t)
 *   windNote(n, res, t) · windFail(f, res, t) → a sentence          windPart(part, t) → what it is about
 *   windLines(res, t) → [[id, what, answer, good true | false | null]]: top, rings, overturning, sliding, anchors          putText(plan, t, sys) → what the button puts in
 */
import { IN } from './values.js';
import { KINDS } from './wind-values.js';
import { len, small, thick, stdName } from './words.js';
import { fig } from './formulas.js';
import { LBF } from './stability.js';

const K = 'gen.tank.wind.';
/* i18n-ignore-start: units and symbols */
const r = (v, n) => { const k = 10 ** n; return (Math.round(v * k) / k).toFixed(n); }, some = (v) => (v >= 100 ? 0 : v >= 10 ? 1 : 2), up = (v, n) => { const k = 10 ** n; return (Math.ceil(v * k - 1e-6) / k).toFixed(n); }, down = (v, n) => { const k = 10 ** n; return (Math.floor(v * k + 1e-6) / k).toFixed(n); };
/** What is asked is rounded up and what is there down, so that two figures alike are never told as one short of the other. */
export const modulus = (v, sys, asked = false) => { if (v === null || v === undefined || !Number.isFinite(v)) return '-'; const x = v / (sys === 'us' ? IN ** 3 : 1000), n = sys === 'us' ? 2 : 1; return (asked ? up(x, n) : down(x, n)) + (sys === 'us' ? ' in³' : ' cm³'); };
export const force = (v, sys) => { const x = v / (sys === 'us' ? LBF * 1000 : 1000); return r(x, some(Math.abs(x))) + (sys === 'us' ? ' kip' : ' kN'); };
export const moment = (v, sys) => { const x = v / (sys === 'us' ? LBF * 0.3048 * 1000 : 1000); return r(x, some(Math.abs(x))) + (sys === 'us' ? ' kip-ft' : ' kN m'); };
const UNIT = { kmh: 'km/h', ms: 'm/s', mph: 'mph' };
/* i18n-ignore-end */
const kindName = (k, t) => t('gen.c.tank.wind.kind.' + k);
export const speedText = ([kind, v, unit], t) => [v === null || v === undefined ? t(K + 'no-speed') : fig(v) + ' ' + (UNIT[unit] || t(K + 'no-unit')), kindName(kind, t)].join(', ');
export function whyText(q, t) {
  const v = q.vars; return q.code === 'kind' ? t(K + 'why.kind', { kind: kindName(v.kind, t), was: v.was ? stdName(v.was, t) : '-', std: stdName(v.code, t), list: KINDS[v.code].map((k) => kindName(k, t)).join('; ') }) : t(K + 'why.' + q.code);
}
export function windNote(n, res, t) {
  const v = n.vars, sys = res.v.units, o = { ...v }; for (const k of ['H', 't', 'd', 'far', 'b']) if (typeof v[k] === 'number') o[k] = k === 'H' ? len(v[k], sys) : k === 't' ? thick(v[k], sys) : k === 'b' ? size(v[k], sys) : small(Math.round(v[k]), sys); if (v.unit) o.v = fig(v.v) + ' ' + UNIT[v.unit]; if (typeof v.mu === 'number') o.mu = Number.isFinite(v.mu) ? r(v.mu, 2) : '∞'; if (typeof v.G === 'number') o.G = fig(v.G); return t(K + 'note.' + n.code, o);
}
/** AWWA D100 holds the height there is against the one that may stand free (3.5.3.2), and API the sum of the transposed heights: each has its own sentence. */
const d100 = (res) => res.v.code === 'awwa-d100-21';
const size = (mm, sys) => (sys === 'us' ? small(mm, sys) : fig(Math.round(mm * 10) / 10) + ' mm');   // i18n-ignore: unit
export const windPart = (p, t) => t(K + 'part.' + p);
export function windFail(f, res, t) {
  const sys = res.v.units, v = f.vars, o = {}; for (const [k, x] of Object.entries(v)) o[k] = k === 'need' && f.code !== 'anchor-few' ? modulus(x, sys, true) : k === 'has' ? modulus(x, sys) : ['F', 'U', 'each'].includes(k) ? force(x, sys) : k === 'most' ? (f.part === 'slide' ? force(x, sys) : len(x, sys)) : ['sum', 'z', 'seam', 'deep', 'a'].includes(k) || (k === 'b' && f.code === 'rings-few') ? len(k === 'deep' ? Math.ceil(x / 10) * 10 : x, sys) : ['b', 't', 'leg', 'far'].includes(k) ? size(x, sys) : x;
  return t(K + 'fail.' + f.code + (f.code === 'rings-none' && !v.n ? '.many' : '') + (/^rings-(none|few)$/.test(f.code) && d100(res) ? '.d100' : ''), o);
}
const atText = (list, sys, t) => t(K + 'at', { list: [...list].sort((a, b) => a - b).map((z) => len(z, sys)).join('; ') });
/** The angle of the edge and how it stands there: its section alone does not say it. */
const standing = (sec, long, t) => (long ? t(K + 'long.' + long, { sec }) : sec);
export function putText(plan, t, sys) { return [plan.top ? t(K + 'put.top', { sec: standing(plan.top, plan.long, t) }) : '', plan.rings ? t(K + 'put.rings', { n: plan.rings.at.length, sec: plan.rings.sec, at: atText(plan.rings.at, sys, t) }) : ''].filter(Boolean).join('; '); }

export function windLines(res, t) {
  const w = res.wind, sys = res.v.units, out = [], put = (id, text, good) => out.push([id, windPart(id, t), text, good]), no = t(K + 'unsaid'), all = (l) => l.filter(Boolean).join(' '); if (w.why.length) return [];
  const T = w.top; if (T) put('top', T.need === null ? no : all([t(K + (T.has === null ? 'top.none' : T.ok ? 'top.ok' : 'top.short'), { need: modulus(T.need, sys, true), has: modulus(T.has, sys) }), T.ok ? '' : T.picks.filter((q) => q.name).map((q) => t(K + 'pick.' + q.at, { sec: standing(q.name, q.long, t), d: small(res.level.high - (q.z ?? 0), sys) })).join(' ') || t(K + 'pick.none')]), T.ok);
  const S = w.shell, n = S.at.length; put('rings', all([t(K + (S.need ? 'shell.need' : 'shell.free') + (d100(res) ? '.d100' : ''), { most: len(S.most, sys), sum: len(S.sum, sys) }), S.need && n ? t(K + 'shell.at', { n, at: atText(S.at, sys, t), z: modulus(Math.max(...S.need3.map((x) => x ?? 0)), sys, true) }) : '', S.need && n && S.pick && !(S.ok && w.rings.length && w.rings.every((q) => q.ok && q.near === null)) ? t(K + 'pick.rings', { sec: S.pick }) : '', S.need && w.rings.length ? t(K + (S.ok && w.rings.every((q) => q.ok && q.near === null) ? 'shell.have' : 'shell.not'), { n: w.rings.length }) : '', !S.need && w.rings.length ? t(K + 'shell.spare') : '']), !S.need || (S.ok && w.rings.every((q) => q.ok !== false && q.near === null)) ? (S.fine ? true : null) : false);
  const O = w.over; put('over', O.ok === null ? no : t(K + (O.ok ? 'over.ok' : 'over.no'), { M: moment(O.M, sys) }), O.ok === false && w.given.made ? null : O.ok); const L = w.slide; put('slide', L.ok === null ? no : L.ok ? t(K + 'slide.ok', { F: force(L.F, sys), most: force(L.most, sys) }) : t(K + 'slide.no', { F: force(L.F, sys), most: force(L.most, sys) }), L.ok);
  const A = w.anchors; put('anchor', O.ok === null ? no : !A || !A.asked ? t(K + 'anchor.no') : t(K + (A.typed ? 'anchor.typed' : 'anchor.yes'), { n: A.n, U: force(A.U, sys), each: force(A.each, sys), apart: len(A.apart, sys) }), O.ok === null ? null : !A?.asked || !!w.given.made);
  return out;
}
