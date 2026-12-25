/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ver-rec.js — versions of the model kept with a name in its own file. No DOM.
 *
 * state.versions = [{ id: 'e<n>', name, note?, by?, date: '2027-01-31 16:05', hash, n: { members, conns, kg }, issue?: true (made when sheets were issued) }]   the oldest first
 *   Absent = none. A model with one is written as file version 12 (model.js VERSION_JOB). What a version holds is a text beside it, once under its hash in Model.refFiles, outside
 *   undo and packed as the files of the backgrounds are (ref-rec.js); the file carries it in `refFiles`.
 * A version is the state without STAY: what is kept of the issues, other people's files, what the shop has done and loaded (prod-rec.js), and the versions themselves. Bringing one back leaves
 * those as they are today.
 *
 *   bodyOf(state) → the text of a version      packVersion(state) → a promise of it, packed      openVersion(text, readModel) → a promise of { state, warnings, cut } (it is read as a file is; cut: it holds more than this app opens, and what is left out would look deleted)
 *   cleanVersion(raw) → record | null            untrusted      readVersions(j, have: Set of hashes, uid) → { list, dropped, lost }
 *   addVersion(tx, rec, chars, store) → id      setVersion(tx, id, { name, note })      removeVersion(tx, id)      versionFiles(state) → hashes      roomOf(state, store) → characters they take
 */
import { packFile, unpackFile, fileHash } from './ref-rec.js';
import { PROD_KEYS } from './prod-rec.js';
import { t } from './i18n.js';

export const MAX_VERSIONS = 100, VERSIONS_ROOM = 20e6, OPEN_MAX = 200e6;   // characters of all of them in the file; bytes one may open to
export const STAY = Object.freeze(['versions', 'issues', 'issuelog', 'keptMarks', 'backgrounds', 'refModels', 'pointClouds', 'pictures', 'topics', 'clashBook', 'clashRules', ...PROD_KEYS, 'plateNests', 'reportFormats', 'barLists', 'sendings', 'copyOf', 'ids', 'regs', 'calcs', 'reasons', 'docinfo', 'name', 'uid', 'seq']);
export const IN_IT = new Set(['keptMarks', 'barLists', 'sendings', 'name', 'uid', 'seq']);   // of those, what a version has all the same: how its pieces and its bars were marked, and what is asked to open it
const HASH = /^cc53-[0-9a-f]{14}$/, line = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, n);
const count = (v) => (Number.isFinite(v) && v >= 0 && v < 1e9 ? Math.round(v) : 0);

export const bodyOf = (state) => JSON.stringify(Object.fromEntries(Object.entries(state).filter(([k]) => IN_IT.has(k) || !STAY.includes(k))));
export const packVersion = (state) => packFile(new TextEncoder().encode(bodyOf(state)));
export async function openVersion(text, readModel) {
  let bytes; try { bytes = await unpackFile(text, OPEN_MAX); } catch { throw new Error(t('ver.err.read')); }
  const { state, warnings, cut } = readModel(new TextDecoder().decode(bytes)); for (const k of STAY) if (!IN_IT.has(k)) delete state[k]; state.issues = []; return { state, warnings, cut };
}
export function cleanVersion(raw) {
  if (!raw || typeof raw !== 'object' || !HASH.test(raw.hash)) return null; const name = line(raw.name, 80), date = String(raw.date ?? ''); if (!name) return null;
  const note = line(raw.note, 500), by = line(raw.by, 80), n = raw.n || {};
  return { name, ...(note ? { note } : {}), ...(by ? { by } : {}), date: /^\d{4}-\d\d-\d\d( \d\d:\d\d)?$/.test(date) ? date : '', hash: raw.hash, n: { members: count(n.members), conns: count(n.conns), kg: Math.round(Math.min(1e9, Math.max(0, Number(n.kg) || 0)) * 10) / 10 }, ...(raw.issue === true ? { issue: true } : {}) };
}
export function readVersions(j, have, uid) {
  const raw = Array.isArray(j.versions) ? j.versions : [], out = []; let dropped = Math.max(0, raw.length - MAX_VERSIONS), lost = 0;
  for (const x of raw.slice(0, MAX_VERSIONS)) { const c = cleanVersion(x); if (!c) dropped++; else if (!have.has(c.hash)) lost++; else out.push({ id: uid(x.id, 'e'), ...c }); }
  return { list: out, dropped, lost };
}
export const versionFiles = (s) => (s.versions || []).map((v) => v.hash);
export const roomOf = (s, store) => [...new Set(versionFiles(s))].reduce((n, h) => n + (store.get(h)?.length || 0), 0);

/** `text`: what packVersion gave. Refused when there is no room: a file with versions must not become slow to save. */
export function addVersion(tx, rec, text, store) {
  const list = tx.s.versions || [], hash = fileHash(text), c = cleanVersion({ ...rec, hash }); if (!c) throw new Error(t('ver.err.name'));
  if (list.length >= MAX_VERSIONS) throw new Error(t('ver.err.many', { max: MAX_VERSIONS })); if (!list.some((v) => v.hash === hash) && roomOf(tx.s, store) + text.length > VERSIONS_ROOM) throw new Error(t('ver.err.room', { mb: VERSIONS_ROOM / 1e6 }));
  const id = tx.nextId('e'); store.put(text); tx.s.versions = [...list, { id, ...c }]; return id;
}
export function setVersion(tx, id, patch) {
  const v = (tx.s.versions || []).find((x) => x.id === id), c = v && cleanVersion({ ...v, ...patch }); if (!v) throw new Error(t('ver.err.gone')); if (!c) throw new Error(t('ver.err.name'));
  tx.s.versions = tx.s.versions.map((x) => (x.id === id ? { id, ...c } : x));
}
export function removeVersion(tx, id) { const l = (tx.s.versions || []).filter((x) => x.id !== id); if (l.length) tx.s.versions = l; else delete tx.s.versions; }
