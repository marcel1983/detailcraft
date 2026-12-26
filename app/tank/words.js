/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank/words.js — the answers of the tank calculation in words, in the units it was made in. Texts are `gen.tank.calc.*` of the language files. No DOM.
 *
 *   thick(mm, sys), small(mm, sys), len(mm, sys), stress(v, sys)      '4.82 mm' | '0.1897 in.'; '12 m' | '39.37 ft'; '160 MPa' | '23200 psi' (a stress is already in the unit of sys)
 *   plateName(mm, sys), angleName(a, b, t, sys)       '1/4 in. (6.35 mm)', '8 mm'
 *   stdName(code, t), refText(ref, code, t)           'API 650, 13th ed. (March 2020, Errata 1), 5.6.3.2, p. 5-20'
 *   problemText(p, t, sys) · noteText(n, t, sys, code) · inWords(t, code) → t in the words of that edition · courseText(course, res, t) · buyText(course, res, t) · pieceText(piece, res, t) · footText(foot, res, t) · verdict(res, t) · openText(o, res, t)
 */
import { IN, PSI } from './values.js';
import { fig } from './formulas.js';
import { RANGE } from './input.js';

const K = 'gen.tank.calc.';
/** A sentence that ends in inches has one full stop, not two. */
const say = (t) => (k, o) => t(k, o).replace(/ in\.\.(?= |$)/g, ' in.');
/* i18n-ignore-start: units and symbols */
export const thick = (mm, sys) => (mm === null || mm === undefined || !Number.isFinite(mm) ? '-' : sys === 'us' ? (mm / IN).toFixed(4) + ' in.' : (mm + 1e-9).toFixed(2) + ' mm');
/** An allowance, without zeros at the end: '1.5 mm', '0 in.' */
export const small = (mm, sys) => (mm === null ? '-' : sys === 'us' ? fig(mm / IN) + ' in.' : fig(mm) + ' mm');
export const len = (mm, sys) => (sys === 'us' ? String(Math.round(mm / 304.8 * 1000) / 1000) + ' ft' : String(Math.round(mm) / 1000) + ' m');
export const stress = (v, sys) => (v === null ? '-' : Number.isFinite(v) ? (sys === 'us' ? Math.round(v) + ' psi' : Math.round(v * 10) / 10 + ' MPa') : '∞');
/** What is short is never shown as 0: under a tenth of a millimetre it gets another figure. */
const lack = (mm, sys) => (sys === 'us' ? fig(mm / IN) + ' in.' : (mm < 0.095 ? mm.toFixed(2) : String(Math.round(mm * 10) / 10)) + ' mm');
const width = (mm, sys) => (sys === 'us' ? (mm / IN).toFixed(2) + ' in.' : Math.round(mm * 10) / 10 + ' mm');
export function plateName(mm, sys) {
  if (mm === null || mm === undefined) return '-';
  for (const d of [1, 2, 4, 8, 16, 32]) { const n = Math.round(mm / IN * d); if (n > 0 && Math.abs(n * IN / d - mm) < 0.02) { const w = Math.floor(n / d), r = n % d, name = [w || '', r ? r + '/' + d : ''].filter(Boolean).join('-') + ' in.'; return sys === 'us' ? name : `${name} (${(mm + 1e-9).toFixed(2)} mm)`; } }
  return sys === 'us' ? `${fig(mm / IN)} in. (${fig(mm)} mm)` : fig(mm) + ' mm';
}
/** '64 x 64 x 6.4 mm', '2-1/2 x 2-1/2 x 1/4 in.' */
export const angleName = (a, b, th, sys) => (sys === 'us' ? [a, b, th].map((x) => plateName(x, sys).replace(/ in\..*$/, '')).join(' x ') + ' in.' : [a, b, th].map(fig).join(' x ') + ' mm');
/* i18n-ignore-end */

export const stdName = (code, t) => t(K + 'std.' + code);
/** What the 13th edition calls or says otherwise: its own words are under the same name with `.v13` behind it. The texts of the 10th stay as they were. */
const V13 = new Set(['ref.A', 'method.basic', 'method.appA', 'method.shop', 'step.ta', 'fail.appA-limit', 'buy.appA-limit', 'prob.E-appA', 'prob.dia-api', 'prob.dia-shop', 'note.g-appA', 'note.appA-base', 'note.steel-weak-A', 'note.shop-lap', 'note.shop-roof', 'note.ring-table', 'cf.shop', 'cf.appA']);
/** t, in the words of that edition. */
export const inWords = (t, code) => (code === 'api650-13' ? (k, o) => t(k.startsWith(K) && V13.has(k.slice(K.length)) ? k + '.v13' : k, o) : t);
const clause = (c, t) => String(c).split(', ').map((p) => (/^[TAF]:/.test(p) ? t(K + 'ref.' + p[0], { n: p.slice(2) }) : p)).join(', ');
export const refText = (ref, code, t) => (ref ? t(K + (ref.page ? 'ref' : 'ref.nopage'), { std: stdName(code, t), clause: clause(ref.clause, inWords(t, code)), page: ref.page }) : '');

/** Words for what a value is: 'the height of course 2'. */
const what = (p, t) => { const w = t(K + 'in.' + p.what), n = p.n ? t(K + 'in.at', { n: p.n }) : p.name ? `(${p.name})` : ''; return n ? w + ' ' + n : w; };
const LEN = new Set(['H', 'free', 'D']), THICK = new Set(['t', 'least', 'far', 'd']);
function fills(vars, sys) {
  const o = { ...vars }; for (const [k, v] of Object.entries(o)) if (typeof v === 'number') o[k] = LEN.has(k) ? len(v, sys) : THICK.has(k) ? (k === 'far' || k === 'd' ? width(v, sys) : thick(v, sys)) : k === 'S' ? stress(v, sys) : fig(v);
  return o;
}
export function problemText(p, t, sys = 'si') {
  t = say(inWords(t, p.std));
  const v = p.vars || {}; if (p.code === 'need' || p.code === 'word') return t(K + 'prob.' + p.code, { what: what(v, t) });
  if (p.code === 'range') { const u = { dia: 'mm', h: 'mm', t: 'mm', ca: 'mm', level: 'mm', leg: 'mm', up: 'mm', weld: 'mm', R: 'mm', S: 'MPa', F: 'MPa' }[v.range] || '', [a, b] = RANGE[v.range], us = sys === 'us' && u, k = us === 'mm' ? (v.range === 'dia' || v.range === 'h' || v.range === 'level' ? 304.8 : IN) : PSI, n = (x, up) => (us ? (up ? Math.ceil(x / k * 100 - 1e-9) : Math.floor(x / k * 100 + 1e-9)) / 100 : x);
    return t(K + 'prob.range', { what: what(v, t), from: n(a, true), to: [n(b, false), us ? (k === 304.8 ? 'ft' : k === IN ? 'in' : 'psi') : u].filter(Boolean).join(' ') }); }
  return t(K + 'prob.' + p.code, { ...fills(v, sys), ...(['level-over', 'dia-api', 'dia-shop', 'high'].includes(p.code) ? { most: len(v.most, sys), ...(v.h ? { h: len(v.h, sys) } : {}) } : {}) });
}
export function noteText(n, t, sys, code = '') {
  t = say(inWords(t, code));
  const o = fills(n.vars || {}, sys); if (n.vars?.leg) o.size = angleName(n.vars.leg, n.vars.leg, n.vars.t, sys); if (n.code === 'size') o.size = String(n.vars.size).replace(/^api12d-10:/, 'API 12D, '); if (n.code === 'stress-over') o.most = stress(n.vars.most, sys); if (n.code === 'ring-high') o.most = len(n.vars.most, sys); if (n.code === 'least-other') o.most = thick(n.vars.most, sys);
  return t(K + 'note.' + n.code, o);
}
const failText = (f, sys, t) => (f.over !== undefined ? t(K + 'fail.' + f.by, { v: lack(f.over, sys) }) : t(K + 'fail.short', { v: lack(f.short, sys), by: t(K + 'by.' + f.by) }));
export function courseText(c, res, t) {
  t = inWords(t, res.v.code);
  if (c.status === 'enough') return t(K + 'st.enough.' + (c.test !== null ? 'test' : 'plain'));
  if (c.status === 'empty' || c.status === 'unsaid') return t(K + 'st.' + c.status);
  return c.fails.map((f) => failText(f, res.v.units, t)).join('; ');
}
export function buyText(c, res, t) {
  t = inWords(t, res.v.code);
  const sys = res.v.units; if (c.status === 'unsaid') return '-';
  if (c.plate === null) return t(K + 'buy.' + c.noPlate, { v: thick(c.plateNeed ?? c.need, sys), most: c.most ? thick(c.most.mm, sys) : '' });
  return plateName(c.plate, sys) + (c.plateBy === 'above' || c.plateBy === 'dia' ? ' ' + t(K + 'buy.' + c.plateBy) : '');
}
export function pieceText(p, res, t) {
  t = say(t);
  const sys = res.v.units;
  if (p.id === 'top') { if (p.status === 'short') return t(K + 'top.short', { size: angleName(p.angle.leg, p.angle.leg, p.angle.t, sys) }); return t(K + 'top.' + p.status); }
  if (p.status === 'short') return t(K + 'fail.short', { v: lack(p.short, sys), by: t(K + 'by.least') });
  return t(K + 'pc.' + p.status);
}
/** The fillets between shell and bottom: '8 mm each side at least'. */
export function footText(p, res, t) {
  const sys = res.v.units; if (p.status === 'unsaid') return t(K + 'pc.unsaid'); if (p.status === 'empty') return t(K + 'foot.empty', { v: thick(p.need, sys) });
  return t(K + 'foot.' + p.status, { v: thick(p.need, sys), most: p.most === null ? '' : small(p.most, sys), ...(p.groove ? { leg: small(p.groove.leg, sys), depth: small(p.groove.depth, sys) } : {}) });
}
/** Was all of the wind looked at: then it is not named among what is left. */
const windDone = (res) => !!res.wind && !res.open?.some((o) => o.id.startsWith('wind-'));
/** And all of an earthquake: what the program never does of one, `quake-rest`, stays named in the list. */
const quakeDone = (res) => !!res.quake && !res.quake.why.length;
export function verdict(res, t) {
  const s = res.summary, some = (k) => (s[k].length ? t(K + 'sum.' + k, { n: s[k].length, list: s[k].join(', ') }) : ''), all = !s.short.length && !s.unsaid.length && !s.empty.length;
  return [all ? t(K + 'sum.enough') : some('short'), s.pieces ? t(K + 'sum.pieces') : '', s.baseOpen ? t(K + 'sum.base-open') : '', some('unsaid'), some('empty'), s.wind ? t(K + 'sum.wind') : '', s.quake ? t(K + 'sum.quake') : '', s.chairs ? t(K + 'sum.chairs') : '', s.openings ? t(K + 'sum.openings') : '', s.roof ? t(K + 'sum.roof') : '', t(K + 'sum.open' + (windDone(res) ? '-wind' : '') + (quakeDone(res) ? '-quake' : ''))].filter(Boolean).join(' ');
}
export const openText = (o, res, t) => t(K + 'open.' + o.id) + (o.typed ? ' ' + t(K + 'open.typed') : '');
export const rowText = (r, res, t) => { t = say(t); const sys = res.v.units; return t(K + 'row.' + r.id + (r.id === 'beyond' && r.has !== null ? '.has' : ''), { v: width(r.need, sys) }) + (r.has === null ? (r.id === 'inside' || r.id === 'outside' || r.id === 'face' ? ' ' + t(K + 'row.none') : '') : ' ' + (r.free ? t(K + 'row.free' + (r.free === 'quake' ? '-quake' : ''), { v: width(r.has, sys) }) : r.ok === null ? t(K + 'row.blind', { v: width(r.has, sys) }) : t(K + (r.ok ? 'row.ok' : 'row.no'), { v: width(r.has, sys) }))); };
