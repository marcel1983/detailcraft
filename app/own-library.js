/* SPDX-License-Identifier: Apache-2.0 */
/**
 * own-library.js — the user's own connections kept outside a model: the list on this computer, and the file that goes to another person. No DOM.
 *
 *   { list: [definition], profiles: [custom section] }    the sections of the model that the definitions name go with them
 *   libraryText(lib) → text            the file, and what is kept on the computer
 *   readLibrary(text) → { list, profiles, dropped }      from anybody: size limit, format, version, each definition read by cleanOwn; throws a sentence
 *   readKept(storage) → { list, profiles, newer? }       this computer's; newer: written by a later version, so it is not touched
 *   keep(storage, state, id) → 'added' | 'same' | 'changed'      a model's definition into it: the same one (its uid) is replaced; another of that name gets "(2)"
 *   forget(storage, uid)
 *   compareOwn(def, state) → 'none' | 'same' | 'other'   is it in the model, and as it is here?
 *   takeIn(tx, lib, uids?) → { ids: Map uid → id in the model, left: [sentence] }     inside model.change. One whose section is in the model with other sizes is
 *     left out and said: it would come out different. A definition that the model has changed is not written over: it comes in under another name
 */
import { cleanOwn, sameOwn, OWN_MOST } from './own-def.js';
import { bringOwns, freeName } from './own-carry.js';
import { cleanCustom } from './profiles.js';
import { t } from './i18n.js';

export const OWN_FORMAT = 'detailcraft-own-connections', OWN_VERSION = 1, OWN_FILE_MB = 2, KEPT_KEY = 'detailcraft.own-connections';
const up = (s) => s.trim().toUpperCase(), bare = ({ id, ...d }) => d;
const named = (d) => new Set(d.pieces.filter((p) => p.profile).map((p) => up(p.profile)));
const sizes = (p) => JSON.stringify(Object.entries(p).filter(([k]) => k !== 'name').sort(([a], [b]) => (a < b ? -1 : 1)));

/** One or more of a model's definitions with their sections. */
export function fromModel(state, ids) {
  const list = (state.ownConns || []).filter((d) => ids.includes(d.id)), used = new Set(list.flatMap((d) => [...named(d)]));
  return { list, profiles: state.profiles.filter((p) => used.has(up(p.name))) };
}
export const libraryText = ({ list, profiles }) => JSON.stringify({ format: OWN_FORMAT, version: OWN_VERSION, connections: list.map(bare), ...(profiles?.length ? { profiles } : {}) }, null, 1);

export function readLibrary(text) {
  if (typeof text !== 'string' || text.length > OWN_FILE_MB * 1048576) throw new Error(t('own.lib.big', { max: OWN_FILE_MB }));
  let j; try { j = JSON.parse(text); } catch { throw new Error(t('own.lib.format')); }
  if (!j || j.format !== OWN_FORMAT || !Array.isArray(j.connections)) throw new Error(t('own.lib.format'));
  if (!(Number(j.version) <= OWN_VERSION)) throw Object.assign(new Error(t('own.lib.version')), { newer: true });
  const list = [], profiles = [], names = new Set(), uids = new Set(); let dropped = Math.max(0, j.connections.length - OWN_MOST.list);
  for (const x of j.connections.slice(0, OWN_MOST.list)) { const r = cleanOwn(x), n = r.own?.name.toLowerCase(); if (!r.own || !r.own.uid || names.has(n) || uids.has(r.own.uid)) { dropped++; continue; } names.add(n); uids.add(r.own.uid); list.push(r.own); }
  for (const p of Array.isArray(j.profiles) ? j.profiles.slice(0, 500) : []) { const r = p && typeof p === 'object' ? cleanCustom(p, { saved: true }) : { ok: false }; if (r.ok && !profiles.some((q) => up(q.name) === up(r.profile.name))) profiles.push(r.profile); }
  return { list, profiles, dropped };
}

export function readKept(storage) {
  let text = null; try { text = storage.getItem(KEPT_KEY); } catch { /* a browser that refuses: an empty list */ }
  if (!text) return { list: [], profiles: [] };
  try { return readLibrary(text); } catch (e) { return { list: [], profiles: [], ...(e.newer ? { newer: true } : {}) }; }
}
function write(storage, lib) {
  if (readKept(storage).newer) throw new Error(t('own.lib.store'));
  const used = new Set(lib.list.flatMap((d) => [...named(d)])), text = libraryText({ list: lib.list, profiles: lib.profiles.filter((p) => used.has(up(p.name))) });
  if (text.length > OWN_FILE_MB * 1048576) throw new Error(t('own.lib.big', { max: OWN_FILE_MB }));
  storage.setItem(KEPT_KEY, text);
}
export function keep(storage, state, id) {
  const lib = readKept(storage), got = fromModel(state, [id]), d = got.list[0]; if (!d) throw new Error(t('own.err.gone', { id }));
  for (const p of got.profiles) { const had = lib.profiles.find((q) => up(q.name) === up(p.name)); if (had && sizes(had) !== sizes(p) && lib.list.some((x) => x.uid !== d.uid && named(x).has(up(p.name)))) throw new Error(t('own.lib.profile', { name: p.name, own: d.name })); }
  const i = lib.list.findIndex((x) => x.uid === d.uid), had = lib.list[i], others = lib.list.filter((x) => x !== had);
  const profiles = [...got.profiles, ...lib.profiles.filter((q) => !got.profiles.some((p) => up(p.name) === up(q.name)))], sameSizes = got.profiles.every((p) => lib.profiles.some((q) => up(q.name) === up(p.name) && sizes(q) === sizes(p)));
  if (had && sameOwn(had, d) && sameSizes) return 'same';
  if (!had && lib.list.length >= OWN_MOST.list) throw new Error(t('own.lib.full', { max: OWN_MOST.list }));
  const one = { ...bare(d), name: freeName(d.name, others) };
  write(storage, { list: had ? lib.list.map((x) => (x === had ? one : x)) : [...lib.list, one], profiles }); return had ? 'changed' : 'added';
}
export function forget(storage, uid) { const lib = readKept(storage); write(storage, { ...lib, list: lib.list.filter((d) => d.uid !== uid) }); }

export function compareOwn(def, state) {
  const mine = (state.ownConns || []).find((d) => d.uid === def.uid); return !mine ? 'none' : sameOwn(mine, def) ? 'same' : 'other';
}
export function takeIn(tx, lib, uids = null) {
  const ids = new Map(), left = [];
  for (const d of lib.list) {
    if (uids && !uids.includes(d.uid)) continue;
    const need = lib.profiles.filter((p) => named(d).has(up(p.name))), clash = need.find((p) => tx.s.profiles.some((q) => up(q.name) === up(p.name) && sizes(q) !== sizes(p)));
    if (clash) { left.push(t('own.lib.profile', { name: clash.name, own: d.name })); continue; }
    for (const p of need) if (!tx.s.profiles.some((q) => up(q.name) === up(p.name))) tx.addProfile(p);
    ids.set(d.uid, bringOwns(tx, [{ ...d, id: d.uid }]).get(d.uid));
  }
  return { ids, left };
}
