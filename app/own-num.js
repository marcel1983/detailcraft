/* SPDX-License-Identifier: Apache-2.0 */
/**
 * own-num.js — the numbers of a connection the user makes (own-def.js), typed as a number or as a formula. No DOM. Millimeters.
 *
 * A number is a finite number or a text that starts with "=": "=beam_d/2 - 3*edge". The text is worked out by lencalc.js, which reads it itself
 * and never runs anything of it: + − × ÷, brackets, abs round ceil floor, and names. A name is one of the connection's own numbers or a size of
 * a member there (sizesOf), looked up in a Map; there is no other name to reach. Lengths may carry a unit (12mm, 1.5in, 0.5ft).
 *
 *   isNum(v)                 is it a number as the file may hold one?
 *   formulaFault(text, has)  null, or { code, text }: what is wrong with it before any joint is there. has(name) → known?
 *   numbers(nums, set, sizes)  → { get(v) → number, names: Map } or { error: { code, key, … } }: every number worked out, `set` in place of the
 *                            definition's, inside the least and the most they may be
 *   sizesOf(role, part)      [['beam_d', 310] …]: the sizes of a member a formula can name
 * Codes: lencalc.js CALC_ERRORS, and name, circle, chain (more than CHAIN one on another), least, most, whole.
 */
import { calc, namesIn } from './lencalc.js';

export const TEXT_MOST = 120, DEEP = 10, CHAIN = 20, NUM_MOST = 20000;
const UNITS = { '': 1, mm: 1, cm: 10, m: 1000, in: 25.4, '"': 25.4, ft: 304.8, "'": 304.8 };
/** One plain number, its unit if it has one. The decimal sign is the point, in every language: the text is stored. */
function atom(s) {
  const m = /^(\d+(?:\.\d+)?|\.\d+)\s*(mm|cm|m|in|ft|"|')?$/.exec(s.trim());
  return m ? { value: Number(m[1]) * UNITS[m[2] || ''], unit: false } : null;
}
export const isFormula = (v) => typeof v === 'string' && v.startsWith('=');
export const isNum = (v) => (typeof v === 'number' ? Number.isFinite(v) && Math.abs(v) <= NUM_MOST : isFormula(v) && v.length <= TEXT_MOST && !/[\u0000-\u001f\u007f]/.test(v));
// a formula has no fractions as a tape has them (6-1/2, 3/4): each / and − is an operation, so 75/2 and a/75/2 are worked out from left to right as anywhere else
const work = (text, name) => calc(text.length > TEXT_MOST ? text : text.replace(/[-−–/÷]/g, ' $& '), atom, { maxLength: 3 * TEXT_MOST, maxDepth: DEEP, name });

export function formulaFault(text, has) {
  if (!isNum(text)) return { code: 'long', text: '' };
  if (!isFormula(text)) return null;
  const lost = namesIn(text).find((n) => !has(n)); if (lost) return { code: 'name', text: lost };
  const r = work(text, () => ({ value: 1.2345, unit: false }));
  return r.ok || r.code === 'divide' || r.code === 'number' ? null : { code: r.code, text: r.text || '' };   // dividing by zero is seen with the real sizes
}

export function numbers(nums, set, sizes) {
  const byKey = new Map(nums.map((n) => [n.key, n])), out = new Map(sizes), busy = new Set();
  let depth = 0;
  const stop = (code, key, more = {}) => { const e = new Error(code); e.own = { code, key, ...more }; throw e; };
  const value = (v, key) => {
    if (typeof v === 'number') return v;
    const r = work(v, (id) => { const n = named(id, key); return n === undefined ? null : { value: n, unit: false }; });
    if (!r.ok) stop(r.code, key, { text: r.text || '' });
    if (Math.abs(r.value) > NUM_MOST) stop('number', key);
    return r.value;
  };
  function named(id, from) {
    if (out.has(id)) return out.get(id);
    const n = byKey.get(id); if (!n) return undefined;
    if (busy.has(id)) stop('circle', from, { text: id });
    if (++depth > CHAIN) stop('chain', from);
    busy.add(id);
    let v = value(Object.hasOwn(set, id) ? set[id] : n.v, id);
    busy.delete(id); depth--;
    if (n.whole) { if (Math.abs(v - Math.round(v)) > 1e-6) stop('whole', id, { value: v }); v = Math.round(v); }
    if (n.min !== undefined && v < n.min - 1e-6) stop('least', id, { value: v, limit: n.min });
    if (n.max !== undefined && v > n.max + 1e-6) stop('most', id, { value: v, limit: n.max });
    out.set(id, v);
    return v;
  }
  try { for (const n of nums) named(n.key, n.key); } catch (e) { if (e.own) return { error: e.own }; throw e; }
  return { names: out, get: (v, key = '') => value(v, key) };
}

const r4 = (v) => Math.round(v * 1e4) / 1e4;
/** The sizes of a member by the names a formula has for them: beam_d (depth), beam_b (width), beam_tw, beam_tf, beam_t (a tube's or an angle's wall). */
export function sizesOf(role, part) {
  const p = part.profile, out = [['d', p.depth], ['b', p.width]];
  if (p.tw > 0) out.push(['tw', p.tw]); else if (p.t > 0) out.push(['tw', p.t]);
  if (p.tf > 0) out.push(['tf', p.tf]); else if (p.t > 0) out.push(['tf', p.t]);
  if (p.t > 0) out.push(['t', p.t]);
  return out.map(([k, v]) => [role + '_' + k, r4(v)]);
}
export const SIZE_NAMES = ['d', 'b', 'tw', 'tf', 't'];
