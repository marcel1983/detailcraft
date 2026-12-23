/* SPDX-License-Identifier: Apache-2.0 */
/**
 * own-state.js — the connections of the user's a model holds (state.ownConns; own-def.js says what one is), for model.js. No DOM.
 *
 *   readOwns(raw, uid) → { list, dropped }      from a file; uid(id, prefix) gives the ids, as for everything else in it
 *   putOwn(state, raw, id?) → the record        checked; throws a sentence. id: in place of that one (its uid stays, rev one more)
 *   dropOwn(state, id)                          refused while a joint is made with it
 *   agree(state, list?)                         a joint says whether it only adds steel as its definition does; → the ids changed. Throws when an end would be held twice
 *   ownRow(state, row)                          refuses a new joint without a definition of its sort
 *   usesOwn(state)                              does the file need version 9?
 *   ownFault(error, raw?)                       the sentence for what cleanOwn found: where it is, what is wrong and what to do. raw: the definition, for the names in it
 *   formulaWords(fault)                         the sentence for a formula that own-num.js formulaFault refuses
 *   ownsOf(state)                               Map id → definition, for a generator
 */
import { cleanOwn, newUid, placeType, OWN_MOST } from './own-def.js';
import { kindAsk } from './conn-kinds.js';
import { nameAt } from './own-solve.js';
import { t, has } from './i18n.js';

const isOwn = (c) => !!c?.type && (c.type === 'ownend' || c.type === 'ownpair' || c.type === 'ownfoot');
export const ownsOf = (state) => new Map((state.ownConns || []).map((d) => [d.id, d]));
export const usesOwn = (state) => !!state.ownConns?.length || (state.connections || []).some(isOwn);
export const joinedWith = (state, id) => (state.connections || []).filter((c) => isOwn(c) && c.extra?.own === id);
export const formulaWords = (f) => t(has('own.fix.' + f.code) ? 'own.fix.' + f.code : 'own.fix.other', { text: String(f.text || '').slice(0, 40) });
export function ownFault(e, raw = null) {
  const k = 'own.bad.' + e.code; let at = '';
  try { if (raw && e.at) at = nameAt(raw, e.at); } catch { /* a list that is not one: no name */ }
  return t(at && e.at ? 'own.bad.in' : 'own.bad', { why: e.code.startsWith('formula-') ? formulaWords({ code: e.code.slice(8), text: e.text }) : t(has(k) ? k : 'own.bad.other'), at: String(at).slice(0, 40) });
}

export function readOwns(raw, uid) {
  const list = [], names = new Set(); let dropped = 0;
  if (!Array.isArray(raw)) return { list, dropped };
  for (const x of raw.slice(0, OWN_MOST.list)) {
    const r = cleanOwn(x), n = r.own?.name.toLowerCase(); if (!r.own || names.has(n)) { dropped++; continue; }
    const { uid: own, rev, ...rest } = r.own;
    names.add(n); list.push({ id: uid(x.id, 'd'), ...(own ? { uid: own } : {}), ...(rev ? { rev } : {}), ...rest });
  }
  return { list, dropped: dropped + Math.max(0, raw.length - OWN_MOST.list) };
}
export function putOwn(state, raw, id, nextId) {
  const r = cleanOwn(raw); if (r.error) throw new Error(ownFault(r.error, raw));
  const list = state.ownConns || [], was = id ? list.find((d) => d.id === id) : null;
  if (id && !was) throw new Error(t('own.err.gone', { id }));
  if (list.some((d) => d !== was && d.name.toLowerCase() === r.own.name.toLowerCase())) throw new Error(t('own.err.name', { name: r.own.name }));
  if (!was && list.length >= OWN_MOST.list) throw new Error(t('own.err.list', { max: OWN_MOST.list }));
  if (was && placeType(was.place) !== placeType(r.own.place) && joinedWith(state, id).length) throw new Error(t('own.err.sort', { name: was.name }));
  const { uid, rev, ...rest } = r.own, rec = { id: was ? was.id : nextId(), uid: was?.uid || uid || newUid(), rev: was ? (was.rev || 1) + 1 : rev || 1, ...rest };
  state.ownConns = was ? list.map((d) => (d === was ? rec : d)) : [...list, rec];
  if (was) agree(state);
  return rec;
}
export function dropOwn(state, id) {
  const d = (state.ownConns || []).find((x) => x.id === id); if (!d) return;
  const n = joinedWith(state, id).length; if (n) throw new Error(t('own.err.used', { name: d.name, n }));
  state.ownConns = state.ownConns.filter((x) => x !== d); if (!state.ownConns.length) delete state.ownConns;
}
export function agree(state, strict = true) {
  const owns = ownsOf(state), out = [];
  for (const c of state.connections) {
    const d = isOwn(c) && owns.get(c.extra?.own); if (!d || !!c.extra.adds === !!d.adds) continue;
    const { adds, ...x } = c.extra; c.extra = d.adds ? { ...x, adds: 1 } : x; out.push(c.id);
    if (strict && !d.adds) { const mine = new Set(kindAsk(c, 'takes', c)); if (state.connections.some((o) => o !== c && (kindAsk(o, 'takes', o) || []).some((k) => mine.has(k)))) throw new Error(t('own.err.held', { name: d.name })); }
  }
  return out;
}
export function ownRow(state, row) {
  if (!isOwn(row)) return;
  const d = (state.ownConns || []).find((x) => x.id === row.extra?.own);
  if (!d) throw new Error(t('own.err.gone', { id: row.extra?.own || '?' }));
  if (placeType(d.place) !== row.type) throw new Error(t('own.err.place', { name: d.name }));
  const { adds, ...x } = row.extra; row.extra = d.adds ? { ...x, adds: 1 } : x;
}
