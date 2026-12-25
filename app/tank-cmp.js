/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank-cmp.js — what changed in the record of a tank (tank-rec.js) in words, for the comparison of two versions (cmp-words.js). No DOM.
 *
 *   tankWords(change { f 'rec.<field>', a, b }, { pair(label, a, b), val(v), mm(v) }) → [text], or null: the comparison says it its usual way
 */
import { t, has } from './i18n.js';

const F = 'gen.f.tank.', label = (k) => t(F + k).replace(/\s*\((mm|°|kg\/m³|MPa)[^)]*\)\s*$/, '').trim();
const MM = new Set(['dia', 'liquid.ca', 'liquid.level', 'stock.l', 'stock.w', 'stock.trimL', 'stock.trimW', 'stag', 'vj.gap', 'vj.face', 'hj.gap', 'hj.face']);
const listed = (v) => (Array.isArray(v) ? v : []);

export function tankWords(c, { pair, val, mm }) {
  const f = String(c.f || '').replace(/^rec\./, ''); if (f === c.f) return null;   // what is not of its record: the phase, what it made
  const thick = (v) => (v === null || v === undefined ? t('gen.tank.cmp.open') : mm(v)), size = (v) => (typeof v === 'number' ? mm(v) : val(v));
  if (f === 'courses') {
    const A = listed(c.a), B = listed(c.b), out = [], all = (k, L) => (L.length > 1 && L.every((x, i) => x[k] !== undefined && A[i] && B[i] && A[i][k] === A[0][k] && B[i][k] === B[0][k]));
    if (A.length !== B.length) out.push(pair(t('gen.tank.cmp.count'), A.length, B.length));
    for (const [k, say] of [['h', size], ['t', thick], ['mat', val], ['ca', size]]) {
      if (A.length === B.length && all(k, A) && all(k, B)) { if (A[0][k] !== B[0][k]) out.push(pair(t('gen.tank.cmp.all.' + k), say(A[0][k]), say(B[0][k]))); continue; }
      for (let i = 0; i < Math.min(A.length, B.length); i++) if ((A[i]?.[k] ?? null) !== (B[i]?.[k] ?? null)) out.push(pair(t('gen.tank.cmp.' + k, { n: i + 1 }), say(A[i]?.[k]), say(B[i]?.[k])));
    }
    const more = (L, from, key) => L.slice(from).forEach((x, i) => out.push(t(key, { n: from + i + 1, h: size(x?.h), t: thick(x?.t), mat: val(x?.mat) })));
    more(B, A.length, 'gen.tank.cmp.added'); more(A, B.length, 'gen.tank.cmp.gone'); return out;
  }
  if (f === 'steels') { const say = (L) => listed(L).map((s) => `${val(s?.name)} ${val(s?.fy)}/${val(s?.fu)}`).join('; ') || val(null); return [pair(label('steels'), say(c.a), say(c.b))]; }
  if (f === 'stock.ts') { const say = (L) => listed(L).map((x) => mm(x)).join(', ') || t('gen.tank.cmp.usual'); return [pair(label(f), say(c.a), say(c.b))]; }
  if (!has(F + f)) return null;
  const say = (v) => { const k = `gen.c.tank.${f}.${v === null || v === undefined ? 'unsaid' : v}`; return has(k) ? t(k) : MM.has(f) && typeof v === 'number' ? mm(v) : f === 'plates' && v === 0 ? t('gen.tank.cmp.fewest') : val(v); };
  return [pair(label(f), say(c.a), say(c.b))];
}
