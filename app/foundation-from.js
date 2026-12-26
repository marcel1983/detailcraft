/* SPDX-License-Identifier: Apache-2.0 */
/**
 * foundation-from.js — where the loads of a footing came from, when they were taken from the analysis (foundation-ui.js), and whether they are still what it gives. The numbers of the
 * footing are never changed by it: it only says. No DOM. Kept beside them, state.foundation.from = { footing id: record }, in files of version 46 (analysis-newer.js usesSaid):
 *
 *   record = { h, o, v, p, q?, service?, strength? }       h: the frame they came from (aisc/stale.js) · o: 1 | 2, its order · v: the loads as they were taken · p: where the footing was
 *     q: its size and the soil, when the worst of several combinations was picked with them · service, strength = { k: the set, n: its name, of: how many it was picked from }
 *   cleanFrom(j, loads) → the records of a file (untrusted) that have loads, or null
 *   takenFrom(soil, result, f, loads, picked) → the record of loads just taken       picked = { service: { k, n, of }, strength }
 *   fromNow(state, id, version?) → null (typed by hand, or taken before this was kept) | { service, strength, old: the analysis has changed or is gone, typed, moved, sized }
 *   fromText(state, rows, t, version?) → [text] for a sheet: rows = [{ f, place }] of the footings drawn on it. However many they are it stays short: from more than MANY different sets
 *       it says from how many, and each thing that is no longer so is said once, with the places it is about
 */
import { frameHash, frameNow, textHash } from './aisc/stale.js';

const HEX = /^[0-9a-f]{8}$/, KINDS = ['service', 'strength'];
const set = (s) => (s && typeof s === 'object' && typeof s.k === 'string' && /^(case|combo):[\w.:-]{1,80}$/.test(s.k) ? { k: s.k, n: (typeof s.n === 'string' ? s.n : s.k).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 120) || s.k, of: Number.isInteger(s.of) && s.of > 1 && s.of < 1e5 ? s.of : 1 } : null);
export function cleanFrom(j, loads) {
  const out = {};
  for (const id of Object.keys(loads)) {
    const r = j && typeof j === 'object' && Object.hasOwn(j, id) ? j[id] : null; if (!r || typeof r !== 'object' || ![r.h, r.v, r.p].every((x) => typeof x === 'string' && HEX.test(x))) continue;
    const c = { h: r.h, o: r.o === 2 ? 2 : 1, v: r.v, p: r.p }; if (typeof r.q === 'string' && HEX.test(r.q)) c.q = r.q;
    for (const k of KINDS) { const s = set(r[k]); if (s) c[k] = s; }
    if (c.service || c.strength) out[id] = c;
  }
  return Object.keys(out).length ? out : null;
}
const SIDES = ['P', 'Vx', 'Vy', 'Mx', 'My'], loadsOf = (loads) => textHash(loads.map((l) => [l.wall || '', l.x || 0, l.y || 0, l.cx || 0, l.cy || 0, l.t || 0, ...KINDS.flatMap((k) => SIDES.map((q) => (l[k] ? l[k][q] || 0 : null)))]));
const placeOf = (f) => textHash([f.x, f.y, f.rotation || 0]), sizeOf = (soil, f) => textHash({ f: [f.L, f.B, f.H, f.concrete || ''], soil: soil || {} });
export function takenFrom(soil, result, f, loads, picked) {
  const r = { h: frameHash(result.frame.model), o: result.sol.secondOrder ? 2 : 1, v: loadsOf(loads), p: placeOf(f) }; if (KINDS.some((k) => picked[k]?.of > 1)) r.q = sizeOf(soil, f);
  for (const k of KINDS) if (picked[k]) r[k] = set(picked[k]); return r;
}
export function fromNow(state, id, version = null) {
  const r = state.foundation?.from?.[id], loads = state.foundation?.loads?.[id], f = state.footings.find((x) => x.id === id); if (!r || !loads?.length || !f) return null;
  return { service: r.service || null, strength: r.strength || null, old: r.h !== frameNow(state, version) || (r.o === 2) !== !!state.analysis?.secondOrder, typed: r.v !== loadsOf(loads), moved: r.p !== placeOf(f), sized: !!r.q && r.q !== sizeOf(state.foundation.soil, f) };
}
/** What is said of one: where from, and what is no longer so. */
export function saysFrom(n, t) {
  const one = (k) => (n[k] ? t('fnd.from.' + k, { name: n[k].n }) + (n[k].of > 1 ? ' ' + t('fnd.from.worst', { n: n[k].of }) : '') : '');
  return { text: t('fnd.from.text', { list: KINDS.map(one).filter(Boolean).join('; ') }), warn: ['old', 'typed', 'moved', 'sized'].filter((k) => n[k]).map((k) => t('fnd.from.' + k)) };
}
const MANY = 2, SOME = 6;
export function fromText(state, rows, t, version = null) {
  const by = new Map(), warn = new Map(), add = (m, text, place) => m.set(text, [...(m.get(text) || []), place]);
  for (const { f, place } of rows) { const q = fromNow(state, f.id, version); if (!q) continue; const s = saysFrom(q, t); add(by, s.text, place); for (const w of s.warn) add(warn, w, place); }
  const named = (all) => ([text, places]) => (places.length < all ? (places.length > SOME + 1 ? t('fnd.from.places', { list: places.slice(0, SOME).join(', '), n: places.length - SOME }) : places.join(', ')) + ': ' : '') + text;
  const from = by.size > MANY ? [named(rows.length)([t('fnd.from.many', { n: by.size }), [...by.values()].flat()])] : [...by].map(named(rows.length));
  const all = [...warn].filter(([, places]) => places.length === rows.length).map(([text]) => text), some = [...warn].filter(([, places]) => places.length < rows.length).map(named(rows.length));
  if (by.size === 1 && [...by.values()][0].length === rows.length) return [[...from, ...all].join(' '), ...some];
  return [...from, ...all, ...some];
}
