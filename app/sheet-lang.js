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
 *   whereAt(key) → { where, whereKey } for a weld: the text that says where it is, and its key (two texts can be the same words in a language)
 *   whereOf(weld) → where the weld is, likewise: in no language, the name of its key
 *   plainHashes(draw) → Map(sheet id → plain hash): draw() makes the sheets again, in no language
 *   issuedElsewhere(issues, draw) → that Map when some issue is of another language and has a plain hash, else null; null too inside inNoLanguage
 *   issuedHash(hash, id, issues, plain) → { hash, drawnHash? } of a sheet: the hash of its last issue when `plain` (issuedElsewhere's) says it is the same
 *       sheet, with its own as drawn here in drawnHash, which is what a new issue from here keeps (issues.js planIssue); else { hash }
 */
import { t, init, catalog, locale, fillsOf } from './i18n.js';
import { crc32 } from './zip.js';

let plainly = false;
const NAMES = new Map();
/** About as short as a word, so that what has room in a language has it here: a cell, a label. */
const nameOf = (key) => { if (!NAMES.has(key)) NAMES.set(key, 'k' + crc32(new TextEncoder().encode(key)).toString(36).slice(-4)); return NAMES.get(key); };

export function inNoLanguage(fn) {
  if (plainly) return fn();
  const was = catalog(), text = (k) => nameOf(k) + fillsOf(was.strings[k]).map((n) => ' {' + n + '}').join('');
  try {
    plainly = true;
    init({ ...was, strings: new Proxy(was.strings, { get: (s, k) => (typeof k === 'string' && Object.hasOwn(s, k) ? text(k) : undefined) }) });
    return fn();
  } finally { plainly = false; init(was); }
}
export const roleOf = (part) => (plainly ? part.type : part.role);
export const whereAt = (key) => ({ where: t(key), whereKey: key });
export const whereOf = (weld) => (plainly && weld.whereKey ? nameOf(weld.whereKey) : weld.where || '');

/** `earlier`: the sheets among them that are drawn as they were issued (drawings.js asIssued). */
export const plainHashes = (draw) => { const l = inNoLanguage(draw); return Object.assign(new Map(l.map((s) => [s.id, s.hash])), { earlier: new Set(l.filter((s) => s.earlier).map((s) => s.id)) }); };
export function issuedElsewhere(issues, draw) {
  if (plainly) return null;
  const last = new Map((issues || []).map((x) => [x.sheet, x])), here = locale();
  return [...last.values()].some((x) => x.plain && x.lang && x.lang !== here) ? plainHashes(draw) : null;
}
export function issuedHash(hash, id, issues, plain) {
  if (!plain) return { hash };
  const last = (issues || []).findLast((x) => x.sheet === id);
  return last?.plain && last.lang !== locale() && last.plain === plain.get(id) ? { hash: last.hash, drawnHash: hash } : { hash };
}
