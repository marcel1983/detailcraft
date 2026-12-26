/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank-cmp.js — what changed in the record of a tank (tank-rec.js) in words, for the comparison of two versions (cmp-words.js). No DOM.
 *
 *   tankWords(change { f 'rec.<field>', a, b }, { pair(label, a, b), val(v), mm(v) }) → [text], or null: the comparison says it its usual way
 */
import { t, has } from './i18n.js';
import { plateName } from './tank/words.js';
import { speedText } from './tank/wind-words.js';
import { groundText } from './tank/quake-words.js';
import { rodName } from './tank/anchor-words.js';
import { openChanges } from './tank/open-words.js';

const F = 'gen.f.tank.', label = (k) => t(F + k).replace(/\s*\((mm|°|kg\/m³|MPa)[^)]*\)\s*$/, '').trim();
const MM = new Set(['dia', 'liquid.level', 'stock.l', 'stock.w', 'stag', 'wind.rise', 'quake.rise']), SMALL = new Set(['liquid.ca', 'stock.trimL', 'stock.trimW', 'vj.gap', 'vj.face', 'hj.gap', 'hj.face']);
const CHAIR_LEN = new Set(['proj', 'embed', 'grout', 'thread', 'threadIn', 'ca', 'e', 'a', 'b', 'c', 'g', 'h', 'j', 'k', 'w', 'wt'].map((k) => 'chairs.' + k));
const thin = (v) => plateName(v, 'si');   // whole millimeters would make 3/16 in. and 5 mm the same
const listed = (v) => (Array.isArray(v) ? v : []);

const PARTS = ['bottom', 'ring', 'foot', 'top', 'rings', 'wind', 'quake', 'chairs', 'roof'], PLATE = new Set(['bottom.t', 'ring.t', 'roof.t']), LONG = new Set(['bottom.beyond', 'bottom.lap', 'bottom.over', 'bottom.sw', 'ring.inside', 'ring.outside', 'bar', 'roof.cap']), LEG = new Set(['foot.in', 'foot.out', 'top.weld', 'rings.weld', 'bottom.ca', 'bottom.gap', 'bottom.st', 'roof.ca', 'roof.over']), ASKED = new Set(['roof.t', 'roof.cap', 'roof.ca', 'bottom.gap', 'bottom.t', 'ring.t', 'bottom.beyond', 'ring.inside', 'ring.outside', 'foot.in', 'foot.out']);

export function tankWords(c, { pair, val, mm }) {
  const f = String(c.f || '').replace(/^rec\./, ''); if (f === c.f) return null;   // what is not of its record: the phase, what it made
  const thick = (v) => (v === null || v === undefined ? t('gen.tank.cmp.open') : typeof v === 'number' ? thin(v) : val(v)), size = (v) => (typeof v === 'number' ? mm(v) : val(v)), small = (v) => (typeof v === 'number' ? thin(v) : val(v));
  if (f === 'courses') {
    const A = listed(c.a), B = listed(c.b), out = [], all = (k, L) => (L.length > 1 && L.every((x, i) => x[k] !== undefined && A[i] && B[i] && A[i][k] === A[0][k] && B[i][k] === B[0][k]));
    if (A.length !== B.length) out.push(pair(t('gen.tank.cmp.count'), A.length, B.length));
    for (const [k, say] of [['h', size], ['t', thick], ['mat', val], ['ca', small]]) {
      if (A.length === B.length && all(k, A) && all(k, B)) { if (A[0][k] !== B[0][k]) out.push(pair(t('gen.tank.cmp.all.' + k), say(A[0][k]), say(B[0][k]))); continue; }
      for (let i = 0; i < Math.min(A.length, B.length); i++) if ((A[i]?.[k] ?? null) !== (B[i]?.[k] ?? null)) out.push(pair(t('gen.tank.cmp.' + k, { n: i + 1 }), say(A[i]?.[k]), say(B[i]?.[k])));
    }
    const more = (L, from, key) => L.slice(from).forEach((x, i) => out.push(t(key, { n: from + i + 1, h: size(x?.h), t: thick(x?.t), mat: val(x?.mat) })));
    more(B, A.length, 'gen.tank.cmp.added'); more(A, B.length, 'gen.tank.cmp.gone'); return out;
  }
  if (f === 'steels') { const say = (L) => listed(L).map((s) => `${val(s?.name)} ${val(s?.fy)}/${val(s?.fu)}`).join('; ') || val(null); return [pair(label('steels'), say(c.a), say(c.b))]; }
  if (f === 'stock.ts') { const say = (L) => listed(L).map((x) => small(x)).join(', ') || t('gen.tank.cmp.usual'); return [pair(label(f), say(c.a), say(c.b))]; }
  if (f === 'open' || f.startsWith('open.')) { const k = f.slice(5); if (k && k !== 'list' && (c.a ?? c.b) !== undefined && (c.a === undefined || c.b === undefined || c.a === null || c.b === null)) return []; const of = (v) => (k ? (k === 'list' ? { list: v } : { list: [], [k]: v }) : v); return openChanges(of(c.a), of(c.b), { t, pair, size }); }
  if (PARTS.includes(f)) {   // a part that came or went, or one with several changes: each of its fields
    const A = c.a || {}, B = c.b || {}, one = (k) => tankWords({ f: `rec.${f}.${k}`, a: A[k], b: B[k] }, { pair, val, mm }) || []; if (f === 'ring' && (!c.a || !c.b)) return [pair(label('ringOn'), t('gen.c.tank.ringOn.' + (c.a ? 'yes' : 'no')), t('gen.c.tank.ringOn.' + (c.b ? 'yes' : 'no'))), ...(c.b ? Object.keys(B).flatMap(one) : [])];
    if (f === 'chairs' && (!c.a || !c.b)) return [pair(label('chairs.on'), t('gen.c.tank.chairs.on.' + (c.a ? 'yes' : 'no')), t('gen.c.tank.chairs.on.' + (c.b ? 'yes' : 'no'))), ...(c.b ? Object.keys(B).filter((k) => B[k] !== null && B[k] !== '').flatMap(one) : [])];
    if (f === 'roof' && (!c.a || !c.b)) return [pair(label('roof.on'), t('gen.c.tank.roof.on.' + (c.a ? 'yes' : 'no')), t('gen.c.tank.roof.on.' + (c.b ? 'yes' : 'no'))), ...(c.b ? Object.keys(B).filter((k) => B[k] !== null).flatMap(one) : [])];
    if (f === 'roof') return [...new Set([...Object.keys(A), ...Object.keys(B)])].flatMap((k) => (JSON.stringify(A[k]) === JSON.stringify(B[k]) ? [] : one(k)));
    return Object.keys(c.b ? B : f === 'rings' ? { at: 1 } : f === 'foot' ? {} : f === 'wind' ? { speed: 1 } : f === 'quake' ? { ground: 1 } : f === 'chairs' ? { n: 1 } : { [f === 'top' ? 'turn' : 'kind']: 1 }).flatMap((k) => (JSON.stringify(A[k]) === JSON.stringify(B[k]) ? [] : one(k)));
  }
  if (f === 'wind.speed') { const say = (v) => (Array.isArray(v) ? speedText(v, t) : t('gen.tank.cmp.none')); return [pair(t('gen.tank.wind.rep.speed'), say(c.a), say(c.b))]; }
  if (f === 'quake.ground') { const say = (v) => (Array.isArray(v) ? groundText(v, t) : t('gen.tank.cmp.none')); return [pair(t('gen.tank.quake.rep.ground'), say(c.a), say(c.b))]; }
  if (f === 'chairs.d') { const say = (v) => (typeof v === 'number' ? rodName(v) : t('gen.c.tank.chairs.d.auto')); return [pair(label(f), say(c.a), say(c.b))]; }
  if (CHAIR_LEN.has(f)) { const say = (v) => (v === null || v === undefined ? t('gen.tank.cmp.open') : small(v)); return [pair(label(f), say(c.a), say(c.b))]; }
  if (f === 'roof.n') { const say = (v) => (v ? String(v) : t('gen.tank.cmp.fewest')); return [pair(label(f), say(c.a), say(c.b))]; }
  if (f === 'roof.frame' || f === 'roof.loads') {   // what carries it, and its loads
    const A = c.a || {}, B = c.b || {}, frame = f === 'roof.frame', on = (v) => t('gen.c.tank.raf.on.' + (v ? 'yes' : 'no')), keys = [...new Set([...Object.keys(A), ...Object.keys(B)])].filter((k) => (A[k] ?? null) !== (B[k] ?? null)), one = (k) => tankWords({ f: `rec.${f}.${k}`, a: A[k], b: B[k] }, { pair, val, mm }) || [];
    return frame && (!c.a || !c.b) ? [pair(label('raf.on'), on(c.a), on(c.b)), ...(c.b ? keys.flatMap(one) : [])] : keys.flatMap(one);
  }
  if (/^roof\.(frame|loads)\./.test(f)) {
    const k = f.split('.')[2], load = f.startsWith('roof.loads.'), size0 = new Set(['d', 'clip', 'crown', 'load', 'wear']), say = (v) => (v === null || v === undefined ? (load ? t('gen.tank.calc.not-given') : t('gen.tank.cmp.usual-size')) : load ? v + ' kPa' : k === 'n' ? (v ? String(v) : t('gen.tank.cmp.by-spacing')) : k === 'at' ? v + '°' : size0.has(k) ? small(v) : val(v));   // i18n-ignore: units
    return [pair(t(F + (load ? 'rload.' : 'raf.') + k).replace(/\s*\([^)]*\)/, ''), say(c.a), say(c.b))];
  }
  if (f === 'rings.at') { const say = (L) => listed(L).map(size).join(', ') || t('gen.tank.cmp.none'); return [pair(label(f), say(c.a), say(c.b))]; }
  if (PLATE.has(f) || LONG.has(f) || LEG.has(f)) { const say = (v) => (v === null || v === undefined ? (ASKED.has(f) && v === null ? t('gen.tank.cmp.open') : val(null)) : LONG.has(f) ? size(v) : small(v)); return [pair(label(f), say(c.a), say(c.b))]; }
  if (f === 'bottom.kind' || f === 'top.turn') { const say = (v) => t(`gen.c.tank.${f}.${v ?? 'none'}`); return [pair(label(f), say(c.a), say(c.b))]; }
  if (!has(F + f)) return null;
  const say = (v) => { const k = `gen.c.tank.${f}.${v === null || v === undefined ? 'unsaid' : v}`; return has(k) ? t(k) : MM.has(f) ? size(v) : SMALL.has(f) ? small(v) : f === 'plates' && v === 0 ? t('gen.tank.cmp.fewest') : val(v); };
  const name = f === 'stag' ? label('stagAt') : /^[vh]j\./.test(f) ? t('gen.g.tank-' + f.slice(0, 2)) + ', ' + label(f).replace(/^./u, (q) => q.toLowerCase()) : label(f); return [pair(name, say(c.a), say(c.b))];
}
