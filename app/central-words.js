/* SPDX-License-Identifier: Apache-2.0 */
/**
 * central-words.js — the names and values of the shop's server (server/naming.mjs) in the reader's language, for its pages (server/web/) and for a window that works on it (central.js).
 *
 *   thing(what) → 'Beam b3 (W16X31), A/1–2' · FIELD(field, list) · ofConcrete(field) → 'width', '' when there is no word · plainly(value, field) · value(json)
 *   sortsText([[sort, n]]) → '180 × Beam, 60 × Column' (central-guard.js judge)      kindsText(kinds) → 'members, joints'
 */
import { t, has } from './i18n.js';

/** What a thing of the model is called: 'Beam b3 (W16X31), A/1–2'. */
export const thing = (w) => {
  const k = 'central.thing.' + w.list, kind = w.list === 'members' && has('app.type.' + w.type) ? t('app.type.' + w.type) : t(has(k) ? k : 'central.thing.other'), key = w.word && [...(w.list === 'rc/elements' ? ['rc.kind.' + w.word] : []), 'sheet.field.' + w.word, 'app.props.' + w.word].find(has), many = w.n && ['prodLog', 'lots', 'bundles', 'loads'].includes(w.list) ? t('central.things.n', { n: w.n }) : '';
  const name = w.name || w.title || '', from = w.list === 'members' ? '' : w.profile || (key ? '' : w.kind) || w.text || '', known = w.mark || name || key || w.place;
  return [[key ? t(key) : kind, name && String(name).toLowerCase().startsWith(kind.toLowerCase() + ' ') ? String(name).slice(kind.length + 1) : name || from, w.mark, w.list === 'members' && w.profile ? `(${w.profile})` : '', known || from || !w.id ? '' : `(${w.id})`].filter(Boolean).join(' '), w.place, many, w.stages?.map((s) => s.name || (has('prod.stage.' + s.id) ? t('prod.stage.' + s.id) : s.id)).join(', ')].filter(Boolean).join(', ');
};
export const TRUCK = ['L', 'W', 'H', 'kg', 'over', 'gap', 'wood', 'offA', 'offL', 'kind'];   // of a load: said as one thing
/** What a setting of it is called, and its value. */
const RC = { L: 'rc.f.len', B: 'rc.f.wid', ties: 'rc.f.tie.bar', stir: 'rc.f.stir.bar', long: 'rc.f.long.bar', skin: 'rc.f.skin.bar', top: 'rc.f.top.bar', bot: 'rc.f.bot.bar', x: 'central.field.at', y: 'central.field.at', a: 'central.field.start', b: 'central.field.end', phase: 'central.field.phase' };
/** Of concrete: the words of its form (rc-ui.js), without the unit. What has no word of its own is said by what it is part of. */
export function ofConcrete(f) {
  for (let p = f.replace(/^settings\./, 'set.'); p; p = p.slice(0, Math.max(0, p.lastIndexOf('.')))) { const k = Object.hasOwn(RC, p) ? RC[p] : [p.startsWith('set.') ? 'rc.' + p : 'rc.f.' + p, 'central.field.' + p].find(has); if (k) { const w = t(k).replace(/ \([^()]*\)$/, ''); return /^\p{Lu}\p{Ll}/u.test(w) ? w[0].toLowerCase() + w.slice(1) : w; } }
  return '';
}
export const FIELD = (f, list) => (f ? (String(list).startsWith('rc') && !has('central.field.' + f) && ofConcrete(f)) || t(list === 'loads' && TRUCK.includes(f) ? 'central.field.truck' : has('central.field.' + f) ? 'central.field.' + f : 'central.field.other', { field: f }) : '');
export const plainly = (v, f) => (typeof v === 'string' && f === 'position' && has('app.pos.' + v) ? t('app.pos.' + v) : value(v === null || v === undefined ? null : JSON.stringify(v)));
/** A value as people read it. */
export const value = (s) => { if (s === null) return t('central.join.empty'); let v; try { v = JSON.parse(s); } catch { return s + '…'; } return typeof v === 'string' ? v || t('central.join.empty') : typeof v === 'number' ? v.toLocaleString(document.documentElement.lang, { maximumFractionDigits: 3 }) : typeof v === 'boolean' ? t(v ? 'central.yes' : 'central.no') : Array.isArray(v) && v.every((x) => typeof x === 'number') ? v.map((x) => +x.toFixed(2)).join('; ') : s; };
export const sortsText = (l) => l.map(([s, n]) => { const k = s.startsWith('m:') ? 'app.type.' + s.slice(2) : 'central.thing.' + s; return `${n} × ${t(has(k) ? k : 'central.thing.members')}`; }).join(', ');
export const kindsText = (l) => (l.length ? l.map((k) => t(has('central.kind.' + k) ? 'central.kind.' + k : 'central.kinds.none')).join(', ') : t('central.kinds.none'));
