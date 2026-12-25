/* SPDX-License-Identifier: Apache-2.0 */
/**
 * orep-words.js — own report formats: a list in another language than the page's. The language files lie beside the modules (lang/<locale>.json); one is read when a format asks for it.
 *
 *   loadWords(lang) → Promise<catalog or null>     null: the page's own language, or a file that could not be read (hasWords says which)
 *   hasWords(lang)  → true when the list can be made in it now ('' and the page's language always)
 *   inWords(lang, fn) → fn()'s value, with t() in that language while it runs (fn is not async); in the page's language when its words are not here
 */
import { init, catalog, locale } from './i18n.js';

const KEPT = new Map();
const read = async (loc) => { const r = await fetch(new URL('./lang/' + loc + '.json', import.meta.url).href, { credentials: 'same-origin' }); if (!r.ok) throw new Error(String(r.status)); const j = await r.json(); if (!j || typeof j !== 'object' || j['@locale'] !== loc) throw new Error('not a language file'); return j; };   // i18n-ignore (developers)
export const hasWords = (lang) => !lang || lang === locale() || KEPT.has(lang);
export async function loadWords(lang) {
  if (hasWords(lang)) return KEPT.get(lang) || null;
  try { const en = await read('en'), own = lang === 'en' ? {} : await read(lang); KEPT.set(lang, { locale: lang, chain: lang === 'en' ? ['en'] : [lang, 'en'], strings: { ...en, ...own } }); return KEPT.get(lang); }
  catch { return null; }
}
export function inWords(lang, fn) {
  const c = lang && lang !== locale() ? KEPT.get(lang) : null; if (!c) return fn();
  const was = catalog(); try { init(c); return fn(); } finally { init(was); }
}
