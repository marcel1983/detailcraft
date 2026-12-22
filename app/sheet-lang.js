/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sheet-lang.js — is an issued sheet the same when it is opened in another language? No DOM.
 *
 * A sheet's hash (issues.js) counts its words, and the words push views, lists and marks to other places, so the hash of one drawing is another in each
 * language. An issue therefore also keeps `lang`, the language it was issued in, and `plain`, the hash of the same sheet drawn in no language: every text of the app
 * is a short name for its key with its values after it. In another language the two plain hashes are compared; where they agree the sheet takes the hash
 * it was issued with, and all that asks if it changed (the status, the clouds, the next issue) sees the same sheet. An issue from before this has neither
 * and is compared by its hash alone.
 *
 *   inNoLanguage(fn) → fn()'s value, t() giving those names while it runs (fn is not async)
 *   roleOf(part) → the part's role as a sheet says it: build.js wrote it in the language of the page; in no language, its type
 *   whereOf(weld) → where the weld is, likewise: the name of the text it was written with
 *   plainHashes(draw) → Map(sheet id → plain hash): draw() makes the sheets again, in no language
 *   issuedElsewhere(issues, draw) → that Map when some issue is of another language and has a plain hash, else null; null too inside inNoLanguage
 *   issuedHash(hash, id, issues, plain) → the hash of the sheet's last issue when `plain` (issuedElsewhere's) says it is the same sheet, else `hash`
 */
import { init, catalog, locale, fillsOf } from './i18n.js';
import { crc32 } from './zip.js';

let plainly = false, spelled = {}, places = null;   // spelled: the strings of the language left; places: whereOf's
const NAMES = new Map();
/** About as short as a word, so that what has room in a language has it here: a cell, a label. */
const nameOf = (key) => { if (!NAMES.has(key)) NAMES.set(key, 'k' + crc32(new TextEncoder().encode(key)).toString(36).slice(-4)); return NAMES.get(key); };

export function inNoLanguage(fn) {
  if (plainly) return fn();
  const was = catalog(), text = (k) => nameOf(k) + fillsOf(was.strings[k]).map((n) => ' {' + n + '}').join('');
  try {
    plainly = true; spelled = was.strings;
    init({ ...was, strings: new Proxy(was.strings, { get: (s, k) => (typeof k === 'string' && Object.hasOwn(s, k) ? text(k) : undefined) }) });
    return fn();
  } finally { plainly = false; spelled = {}; places = null; init(was); }
}
export const roleOf = (part) => (plainly ? part.type : part.role);

export function whereOf(weld) {
  const said = weld.where || '';
  if (!plainly) return said;
  places ||= new Map(Object.keys(spelled).filter((k) => /^(conn|build|stair)\.weld\./.test(k)).map((k) => [spelled[k], nameOf(k)]));
  return places.get(said) || said;
}

export const plainHashes = (draw) => new Map(inNoLanguage(draw).map((s) => [s.id, s.hash]));
export function issuedElsewhere(issues, draw) {
  if (plainly) return null;
  const last = new Map((issues || []).map((x) => [x.sheet, x])), here = locale();
  return [...last.values()].some((x) => x.plain && x.lang && x.lang !== here) ? plainHashes(draw) : null;
}
export function issuedHash(hash, id, issues, plain) {
  if (!plain) return hash;
  const last = (issues || []).findLast((x) => x.sheet === id);
  return last?.plain && last.lang !== locale() && last.plain === plain.get(id) ? last.hash : hash;
}
