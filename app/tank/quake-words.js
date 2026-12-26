/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank/quake-words.js — what the calculation says of an earthquake (quake.js), in the words of the language file (keys 'gen.tank.quake.'): what was given, why it cannot be used, what does not comply, the notes, and one line for each answer. No DOM.
 *
 *   groundText([kind, figure, figure, figure, site], t) → 'mapped accelerations of ASCE 7: SS = 0.6 g, S1 = 0.25 g, TL = 4 s, soil D'          quakeWhyText(q, t)          groupText(group, t)
 *   quakeNote(n, res, t) · quakeFail(f, res, t) → a sentence          quakePart(part, t) → what it is about
 *   quakeLines(res, t) → [[id, what, answer, good true | false | null]]: base, over, comp, hoop, slide, anchor, wave; or only `free` (and wave) where the standard asks for no design          platesText(ts, t, sys) → what the button puts in
 */
import { QASKS, QKINDS } from './quake-values.js';
import { len, stress, stdName, plateName, small } from './words.js';
import { fig } from './formulas.js';
import { force, moment } from './wind-words.js';

const K = 'gen.tank.quake.';
/* i18n-ignore-start: units and symbols */
const NAME = { ss: ['SS', ' g'], s1: ['S1', ' g'], tl: ['TL', ' s'], sp: ['Sp', ' g'] }, r = (v, n) => { const k = 10 ** n; return (Math.round(v * k) / k).toFixed(n); };
const perLen = (v, sys) => (sys === 'us' ? Math.round(v / 4.4482216152605 * 0.3048) + ' lbf/ft' : r(v / 1000, 2) + ' kN/m');
/* i18n-ignore-end */
const kindName = (k, t) => t('gen.c.tank.quake.kind.' + k);
export const groupText = (g, t) => t('gen.c.tank.quake.group.' + (g ?? 'unsaid'));
export function groundText([kind, ...v], t) { const asks = QASKS[kind] || [], site = v.at(-1); return kindName(kind, t) + ': ' + [...asks.map((k, i) => `${NAME[k][0]} = ${v[i] === null || v[i] === undefined ? '?' : fig(v[i]) + NAME[k][1]}`), t(K + 'soil', { c: site ?? '?' })].join(', '); }   // i18n-ignore: symbols
export function quakeWhyText(q, t) {
  const v = q.vars; if (q.code !== 'kind') return t(K + 'why.' + q.code, v); const list = QKINDS[v.code]; return t(K + (list.length ? 'why.kind' : 'why.old'), { kind: kindName(v.kind, t), was: v.was ? stdName(v.was, t) : '-', std: stdName(v.code, t), list: list.map((k) => kindName(k, t)).join('; ') });
}
/** A height that is asked is rounded up and one that is there down, to a centimetre. */
const height = (mm, sys, asked) => len((asked ? Math.ceil(mm / 10 - 0.05) : Math.floor(mm / 10 + 0.05)) * 10, sys);
/** How far in a plate should reach, up, and the strip that counts, down: so that they never read the same. */
const strip = (q, sys) => ({ L: small(Math.ceil(q.L), sys), most: small(Math.floor(q.most + 0.01), sys) });
export function quakeNote(n, res, t) {
  const v = n.vars, sys = res.v.units, o = { ...v }; if (typeof v.t === 'number') o.t = plateName(v.t, sys); if (typeof v.d === 'number') o.d = small(Math.ceil(v.d), sys); if (typeof v.F === 'number') o.F = force(v.F, sys); if (typeof v.M === 'number') o.M = moment(v.M, sys);
  if (typeof v.V === 'number') o.V = n.code === 'weld' ? perLen(v.V, sys) : force(v.V, sys); if (n.code.startsWith('pull-') && v.a) Object.assign(o, { a: force(v.a, sys), b: force(v.b, sys) }); if (n.code === 'wave-doubt') Object.assign(o, { a: height(v.a, sys, true), b: height(v.b, sys, true) }); if (n.code === 'wave-rec') Object.assign(o, { need: height(v.need, sys, true), have: height(v.have, sys) }); if (n.code === 'anchor-doubt') Object.assign(o, strip(v, sys)); if (n.code === 'rise-half') o.X = len(Math.round(v.X), sys); if (n.code === 'roof-wind' || n.code === 'rest-wind') Object.assign(o, { a: fig(v.a) + ' kg', b: fig(v.b) + ' kg' }); if (n.code === 'rise-wind') Object.assign(o, { a: small(v.a, sys), b: small(v.b, sys) }); return t(K + 'note.' + n.code, o);   // i18n-ignore: unit
}
export const quakePart = (p, t) => t(K + 'part.' + p);
export function quakeFail(f, res, t) {
  const sys = res.v.units, v = f.vars, o = { ...v }; for (const k of ['U', 'each', 'F']) if (typeof v[k] === 'number') o[k] = force(v[k], sys); if (typeof v.J === 'number') o.J = r(v.J, 2);
  if (f.part === 'shell') Object.assign(o, { s: stress(v.s, sys), most: stress(v.most, sys), list: v.list.join(', ') }); if (f.part === 'slide') o.most = force(v.most, sys); if (f.part === 'wave') Object.assign(o, { need: height(v.need, sys, true), have: height(v.have, sys) }); return t(K + 'fail.' + f.code, o);
}
export function quakeLines(res, t) {
  const w = res.quake, sys = res.v.units, out = [], put = (id, text, good) => out.push([id, quakePart(id, t), text, good]), no = t(K + 'unsaid'); if (w.why.length) return [];
  const wave = () => { const q = w.wave; if (!q) return; put('wave', q.ok === null ? t(K + 'wave.doubt', { have: height(q.have, sys), need: height(q.need, sys, true) }) : t(K + 'wave.' + (q.ask === 'must' ? (q.ok ? 'ok' : 'no') : q.ask), { d: height(q.d, sys, true), need: height(q.need, sys, true), have: height(q.have, sys) }), q.ok); };
  if (w.free) { put('free', t(K + 'free'), true); wave(); return out; }
  put('base', t(K + 'base', { V: force(w.base.V, sys), M: moment(w.base.M, sys) }), null);
  const O = w.over; put('over', O.J === null ? no : O.doubt ? t(K + 'over.doubt', { J: r(O.J, 2), ...strip(O.doubt, sys) }) : t(K + 'over.' + (O.ok ? (O.why === 'shell' ? 'shell' : O.lift ? 'lifts' : 'ok') : 'no'), { J: r(O.J, 2) }) + (O.more ? ' ' + t(K + 'over.more', { t: plateName(O.more.t, sys), L: small(Math.ceil(O.more.L), sys) }) : ''), O.ok === null ? null : O.ok && O.why !== 'shell' ? true : w.given.anch === 'yes' ? null : false);   // anchors are needed and were promised: neither a pass of its own nor a fault
  for (const k of ['comp', 'hoop']) { const l = w.courses.filter((c) => c[k].ok !== null), bad = l.filter((c) => !c[k].ok), q = l.length ? l.reduce((a, c) => (c[k].s / c[k].most > a[k].s / a[k].most ? c : a)) : null, part = l.length < w.courses.length; put(k, !q ? no : (bad.length ? t(K + k + '.no', { n: bad.length, list: bad.map((c) => c.n).join(', ') }) + ' ' : part ? t(K + 'some', { n: w.courses.length - l.length, list: w.courses.filter((c) => c[k].ok === null).map((c) => c.n).join(', ') }) + ' ' : '') + t(K + 'worst', { n: q.n, s: stress(q[k].s, sys), most: stress(q[k].most, sys) }), bad.length ? false : part ? null : true); }
  const S = w.slide; put('slide', S.ok === null ? no : S.by ? t(K + 'slide.anchors') : t(K + 'slide.' + (S.ok ? 'ok' : 'no'), { F: force(S.F, sys), most: force(S.most, sys) }), S.ok);
  const A = w.anchors; put('anchor', A ? t(K + (A.typed ? 'anchor.typed' : 'anchor.yes'), { n: A.n, U: force(A.U, sys), each: force(A.each, sys), apart: len(A.apart, sys) }) : O.J === null ? no : t(K + (O.doubt ? 'anchor.doubt' : 'anchor.no')), A ? (A.few || (['lift', 'shell'].includes(O.why) && w.given.anch !== 'yes') ? false : true) : O.ok === null ? null : true);
  wave(); return out;
}
/** '10 8 8 6' in the plates of the unit: what the button writes. */
export const platesText = (ts, sys) => ts.map((x, i) => `${i + 1}: ${plateName(x, sys)}`).join('; ');
