/* SPDX-License-Identifier: Apache-2.0 */
/**
 * central-words.js — the names and values of the shop's server (server/naming.mjs) in the reader's language, for its pages (server/web/) and for a window that works on it (central.js).
 *
 *   sayBars(field, value) → what a project says of its bars (rc/bar-settings.js, rc/inner-ties.js) in words, '' for anything else
 *   thing(what) → 'Beam b3 (W16X31), A/1–2' · FIELD(field, list) · ofConcrete(field) → 'width', '' when there is no word · plainly(value, field) · value(json)
 *   mayText({ rights, phases, kinds, zones, places }) → what a person may do      zonesText(names) → 'North, Stair tower'      nearText({ by, n, list }) → a line for each joint that follows (server/near.mjs)
 *   whyMore(b, what, base) → the words for a refusal by zone or because somebody has reserved the piece (reserve.js), or '' for any other (central-rights.js limitWhy)
 *   did(d) → one thing an edit did      fieldsText(fields, list) → 'section: W16X31 → W18X35'
 *   errText(e) → why the server did not do what a window asked for; e: { code, more } with what it answered, or an error of the line
 *   dot(s) → 'until 4:21 p.m.', not 'p.m..'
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
const RC = { L: 'rc.f.len', B: 'rc.f.wid', ties: 'rc.f.tie.bar', stir: 'rc.f.stir.bar', long: 'rc.f.long.bar', skin: 'rc.f.skin.bar', top: 'rc.f.top.bar', bot: 'rc.f.bot.bar', x: 'central.field.at', y: 'central.field.at', a: 'central.field.start', b: 'central.field.end', phase: 'central.field.phase', bend: 'rc.arc.bend' };
/** Of concrete: the words of its form (rc-ui.js), without the unit. What has no word of its own is said by what it is part of. */
export function ofConcrete(f) {
  for (let p = f.replace(/^settings\./, 'set.'); p; p = p.slice(0, Math.max(0, p.lastIndexOf('.')))) { const k = Object.hasOwn(RC, p) ? RC[p] : [p.startsWith('set.') ? 'rc.' + p : 'rc.f.' + p, ...(p.startsWith('set.') ? ['rc.' + p.toLowerCase()] : []), 'central.field.' + p].find(has); if (k) { const w = t(k).replace(/ \([^()]*\)$/, ''); return /^\p{Lu}\p{Ll}/u.test(w) ? w[0].toLowerCase() + w.slice(1) : w; } }
  return '';
}
export const FIELD = (f, list) => (f ? (String(list).startsWith('rc') && !has('central.field.' + f) && ofConcrete(f)) || t(list === 'loads' && TRUCK.includes(f) ? 'central.field.truck' : has('central.field.' + f) ? 'central.field.' + f : 'central.field.other', { field: f }) : '');
const bars = (list) => list.map((n) => String(n)).join(', ');
export function sayBars(f, v) {
  const k = String(f).replace(/^settings\./, ''), o = v && typeof v === 'object' && !Array.isArray(v) ? v : null;
  if (k === 'grade' && o && typeof o.name === 'string') return t('bar2.say.grade', { name: o.name, fy: o.fy });
  if (k === 'sheetGen' && (v === null || v === undefined || v === 2 || v === 3)) return t('bar2.say.gen-' + (v || 1));
  if (k !== String(f) && (typeof v === 'string' || k === 'lambda')) { const w = k === 'lambda' ? v === 1 ? 'normal' : v === 0.75 ? 'light' : '' : v, key = 'rc.' + (k + '.' + w).toLowerCase(); if (w && has(key)) return t(key); }   // a choice of the concrete's settings, as its form says it
  if (k === 'barStock' && o) return Object.entries(o).map(([size, l]) => (size === '*' ? t('bar2.say.every') : size) + ': ' + bars(Array.isArray(l) ? l : [])).join('; ');
  if (k === 'barCut' && o) return t('bar2.say.cut', { kerf: o.kerf ?? 0, extra: o.extra ?? 0, keep: o.keep ?? 0 });
  if (k === 'under' && typeof v === 'boolean') return t('rc.under.' + (v ? 'yes' : 'no'));
  if (k === 'crank' && typeof v === 'boolean') return t('rc.crank.' + (v ? 'yes' : 'no'));
  if (k === 'bend' && (v === 'shop' || v === 'site')) return t('rc.arc.bend.' + v);
  if (k === 'frame' && typeof v === 'string' && has('rc.frame.' + v)) return t('rc.frame.' + v);
  if (k === 'sheet' && (v === 2 || v === 3)) return t(v === 2 ? 'rc.apart.on' : 'rc.apart.beams');
  if ((k === 'hookR' || k === 'hookO') && (v === 'auto' || v === 'one')) return t('bar2.hook.' + v);
  if ((k === 'inner' || k === 'ties.inner.k') && typeof v === 'string' && has('bar2.k.' + v)) return t('bar2.k.' + v);
  if ((k === 'ties.inner.w' || k === 'ties.inner.d') && Array.isArray(v)) return bars(v) || t('central.join.empty');
  return '';
}
export const plainly = (v, f) => sayBars(f, v) || (typeof v === 'string' && f === 'position' && has('app.pos.' + v) ? t('app.pos.' + v) : value(v === null || v === undefined ? null : JSON.stringify(v)));
/** A value as people read it. */
export const value = (s) => { if (s === null) return t('central.join.empty'); let v; try { v = JSON.parse(s); } catch { return s + '…'; } return typeof v === 'string' ? v || t('central.join.empty') : typeof v === 'number' ? v.toLocaleString(document.documentElement.lang, { maximumFractionDigits: 3 }) : typeof v === 'boolean' ? t(v ? 'central.yes' : 'central.no') : Array.isArray(v) && v.every((x) => typeof x === 'number') ? v.map((x) => +x.toFixed(2)).join('; ') : s; };
/** A label of a form inside a sentence: without its unit, and small. */
const inline = (s) => { const w = s.replace(/ \([^()]*\)$/, ''); return /^\p{Lu}\p{Ll}/u.test(w) ? w[0].toLowerCase() + w.slice(1) : w; };
/** A setting that brings the key of its own name (server/values.mjs), or that is inside another: 'cuts (length)'. */
const nameOf = (f, list) => { if (f.word && has(f.word)) return inline(t(f.word)); const s = String(f.field), i = s.indexOf('.'); return i > 0 && !String(list).startsWith('rc') && !has('central.field.' + s) && has('central.field.' + s.slice(0, i)) ? t('central.field.in', { field: t('central.field.' + s.slice(0, i)), part: s.slice(i + 1) }) : FIELD(s, list); };
const chosen = (f, v) => { const k = typeof v === 'number' && String(f.field).startsWith('params.') ? 'app.conn.choice.' + f.field.slice(7).toLowerCase() + '.' + v : ''; return k && has(k) ? inline(t(k)) : f.field === 'type' && typeof v === 'string' && has('app.type.' + v) ? inline(t('app.type.' + v)) : plainly(v, f.field); };
/** Settings that are other now, and one thing an edit did (server/naming.mjs describe). */
export const fieldsText = (l, list) => [...new Set(l.map((f) => { const name = nameOf(f, list); if (f.part) return t('central.did.part.' + (f.part === 'del' ? 'del' : 'add'), { field: name }) + (f.what ? ' (' + f.what + ')' : ''); return 'to' in f && !(list === 'loads' && TRUCK.includes(f.field)) ? t(f.lost ? 'central.did.set.lost' : 'central.did.set', { field: name, from: f.lost ? '' : chosen(f, f.from), to: chosen(f, f.to) }) : name; }))].join('; ');
export const did = (d) => (d.how === 'set' ? (d.fields.length ? t('central.did.of', { what: thing(d.what), did: fieldsText(d.fields, d.what.list) + (d.more ? '; ' + t('central.did.more', { n: d.more }) : '') }) : thing(d.what)) : t('central.did.' + d.how, { what: thing(d.what) }));
export const sortsText = (l) => l.map(([s, n]) => { const k = s.startsWith('m:') ? 'app.type.' + s.slice(2) : 'central.thing.' + s; return `${n} × ${t(has(k) ? k : 'central.thing.members')}`; }).join(', ');
export const kindsText = (l) => (l.length ? l.map((k) => t(has('central.kind.' + k) ? 'central.kind.' + k : 'central.kinds.none')).join(', ') : t('central.kinds.none'));
export const zonesText = (l) => (l?.length ? l.map((s) => '“' + s + '”').join(', ') : t('central.kinds.none'));
/** “p.m.” at the end of a sentence has its period already. */
export const dot = (s) => s.replace(/\.\.(?=\s|$)/g, '.');
const till = (ms) => { const d = new Date(ms); return Number.isNaN(+d) ? '—' : d.toLocaleString(globalThis.document?.documentElement.lang || undefined, { dateStyle: 'medium', timeStyle: 'short' }); };
export const whyMore = (b, what, base = 'central.why') => (b?.code === 'reserved' ? dot(t(base + '.reserved' + (b.near ? '.near' : ''), { what, piece: b.what && typeof b.what === 'object' ? thing(b.what) : '—', by: b.by || t('live.someone'), until: till(b.until) })) : b?.code === 'zone' ? t(base + '.zone' + (!b.zones?.length ? '.none' : b.left ? '.left' : ''), { what, piece: b.what && typeof b.what === 'object' ? thing(b.what) : '—', zones: zonesText(b.zones) }) : b?.code === 'whole' && b.of === 'zones' ? t(base + '.whole.zones', { what }) : '');
export function nearText(b) {
  const by = String(b.by || '') || t('live.someone'), list = (Array.isArray(b.list) ? b.list.slice(0, 20) : []).filter((x) => x?.what && x.on && typeof x.what === 'object' && typeof x.on === 'object'), l = list.map((x) => t(x.res ? 'central.near.res' : 'central.near', { by, what: thing(x.what), on: thing(x.on) }));
  if (b.n > list.length) l.push(t('central.near.rest', { by, n: b.n - list.length })); return l;
}
export const mayText = (p) => t('central.may', { what: p.rights.length ? p.rights.map((r) => t('central.right.' + r)).join(', ') : t('central.right.look') }) + (p.phases ? ' ' + t('central.may.phases', { list: p.phases.join(', ') || '—' }) : '') + (p.kinds ? ' ' + t('central.may.kinds', { list: kindsText(p.kinds) }) : '') + (p.zones ? ' ' + t('central.may.zones', { list: zonesText((p.places || []).map((z) => z.name)) }) : '');
/** Why the server did not do it. What it says of the matter (from where one comes, for example) is in the sentence. */
export function errText(e) {
  const m = e?.more || {}, k = 'central.err.' + (e?.code || (e instanceof TypeError ? 'net' : 'failed'));
  return t(has(k) ? k : 'central.err.failed', { n: m.seconds ?? m.n ?? 0, why: m.say || '', at: m.at ? till(m.at) : '' });
}
