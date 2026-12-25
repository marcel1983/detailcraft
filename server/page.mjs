/* SPDX-License-Identifier: Apache-2.0 */
/**
 * page.mjs — the app's page in the reader's language, without PHP (server/). devshell/index.html is the page in English, made by devshell/render.php; here its words are put in another language
 * from the same language files: a text or a label that is exactly an English string of the page becomes that string in the language. The page's own order of keys (app/ui.inc) tells two keys with
 * one English text apart. What has no translation stays English.
 *
 *   appPage(lang, meta, title, program) → html      program: its files under the name of this version (program.mjs). With <meta name="dc-central" content=…> (what the app needs to know: the project, never a secret)
 *   strings(lang) → the app's and the shell's texts, English where the language has none          LANGS   the languages there are
 *   pickLang(wanted, accept) → one of LANGS: what was chosen, else what the browser asks for, else English
 *   hashes(html) → the 'sha256-…' of its inline scripts, for the Content-Security-Policy
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const at = (...p) => path.join(ROOT, ...p), read = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return {}; } };
const words = (o) => Object.fromEntries(Object.entries(o).filter(([k, v]) => k && k[0] !== '@' && (typeof v === 'string' || typeof v?.other === 'string')));
const own = (lang) => ({ ...words(read(at('devshell/site/assets/lang/shell', lang + '.json'))), ...words(read(at('app/lang', lang + '.json'))) });
export const LANGS = fs.readdirSync(at('app/lang')).filter((f) => /^[A-Za-z-]{2,10}\.json$/.test(f)).map((f) => f.slice(0, -5));

const cache = new Map();
const once = (key, make) => { if (!cache.has(key)) { if (cache.size > 40) cache.clear(); cache.set(key, make()); } return cache.get(key); };
export const strings = (lang) => once('s:' + lang, () => (LANGS.includes(lang) && lang !== 'en' ? { ...own('en'), ...own(lang) } : own('en')));

export function pickLang(wanted, accept = '') {
  const find = (x) => { const w = String(x || '').trim().toLowerCase(); return LANGS.find((l) => l.toLowerCase() === w) || (/^es-/.test(w) && w !== 'es-es' ? 'es-MX' : w === 'es' ? 'es-MX' : LANGS.find((l) => l.toLowerCase().split('-')[0] === w.split('-')[0])) || null; };
  if (LANGS.includes(wanted)) return wanted;
  for (const a of String(accept).slice(0, 300).split(',')) { const l = a.trim() && find(a.split(';')[0]); if (l) return l; }
  return 'en';
}

const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
const plain = (s) => s.replace(/&(amp|lt|gt|quot|#0*39|apos|nbsp);/g, (_, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' })[e] || "'");
const FILL = /\{\{|\}\}|\{[A-Za-z_]\w*\}/g;

/** The words of a page, from English to `to`. */
export function translate(html, en, to, order = []) {
  const place = new Map();   // key → where the page's source has it
  order.forEach((k, i) => (place.get(k) || place.set(k, []).get(k)).push(i));
  const by = new Map(), fills = [], pieces = new Map();
  for (const [k, v] of Object.entries(en)) {
    if (typeof v !== 'string') continue;
    if (FILL.test(v)) { FILL.lastIndex = 0; if (place.has(k) || k.startsWith('shell.')) { const names = []; const re = '^' + v.split(/(\{[A-Za-z_]\w*\})/).map((s) => { if (!/^\{\w+\}$/.test(s)) return s.replace(/\{\{/g, '{').replace(/\}\}/g, '}').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); names.push(s.slice(1, -1)); return '([^]{1,80}?)'; }).join('') + '$'; const said = v.replace(FILL, '').trim().length; if (said > 2) fills.push({ k, names, words: said, re: new RegExp(re) }); } }
    else (by.get(v) || by.set(v, []).get(v)).push(k);
    FILL.lastIndex = 0;
  }
  fills.sort((a, b) => b.words - a.words);
  // a text with an example or a name set in it is several pieces on the page: each is known by itself
  for (const f of fills) if (typeof to[f.k] === 'string') { const cut = (v) => v.split(/\{[A-Za-z_]\w*\}/), a = cut(en[f.k]), b = cut(to[f.k]); if (a.length === b.length) a.forEach((x, i) => { if (x.trim().length > 12 && !by.has(x.trim()) && b[i].trim()) pieces.set(x.trim(), b[i].trim()); }); }
  let here = 0;
  const near = (keys) => {   // of several keys with this text, the one the page has next
    let best = null, d = Infinity;
    for (const k of keys) for (const i of place.get(k) || []) { const x = i >= here ? i - here : (here - i) * 1.5 + 2; if (x < d) { d = x; best = k; here = i; } }
    return best || keys.find((k) => k.startsWith('shell.')) || keys[0];
  };
  const inner = (s) => { const k = by.get(s)?.find((k) => typeof to[k] === 'string'); return k ? to[k] : s; };
  const word = (raw) => {
    const m = /^(\s*)([^]*?)(\s*)$/.exec(raw), s = plain(m[2]);
    if (!s) return raw;
    const keys = by.get(s);
    if (keys) { const k = near(keys); return typeof to[k] === 'string' && to[k] !== s ? m[1] + escape(to[k]) + m[3] : raw; }
    if (pieces.has(s)) return m[1] + escape(pieces.get(s)) + m[3];
    for (const f of fills) { const g = f.re.exec(s); if (g && typeof to[f.k] === 'string') return m[1] + escape(to[f.k].replace(FILL, (x) => (x === '{{' ? '{' : x === '}}' ? '}' : inner(g[1 + f.names.indexOf(x.slice(1, -1))] ?? x)))) + m[3]; }
    const g = /^([.,;:)\u2013\s]+)(\S[^]*)$/.exec(m[2]); if (g) { const w = word(g[2]); if (w !== g[2]) return m[1] + g[1] + w + m[3]; }   // what goes on after a key or a button
    return raw;
  };
  let key = false;   // inside <kbd>: the name of a key stays
  return html.replace(/<script\b[^]*?<\/script>|<style\b[^]*?<\/style>|<!--[^]*?-->|<[^>]*>|[^<]+/g, (part) => {
    if (part[0] !== '<') return key ? part : word(part);
    key = part.startsWith('<kbd');
    if (/^<(script|style|!)/.test(part)) return part;
    return part.replace(/<input\b[^>]*type="text"/.test(part) ? /(\s(?:title|aria-label|placeholder|value)=")([^"]*)"/g : /(\s(?:title|aria-label|placeholder|alt|label|data-[a-z-]*(?:label|title|text))=")([^"]*)"/g, (_, a, v) => a + word(v) + '"');
  });
}

/** The keys the page's source uses, in its order. */
const order = () => once('order', () => ['app/ui.inc', 'app/settings.inc'].flatMap((f) => { try { return [...fs.readFileSync(at(f), 'utf8').matchAll(/'([a-z0-9]+(?:[._-][a-z0-9]+)+)'/g)].map((m) => m[1]); } catch { return []; } }));

const json = (v) => JSON.stringify(v).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
function body(lang, prog) {
  if (prog) return once('p:' + prog.id + lang, () => prog.dress(body(lang)));
  return once('p:' + lang, () => {
    let html = fs.readFileSync(at('devshell/index.html'), 'utf8');
    const to = strings(lang), catalog = (h) => h.replace(/(<script type="application\/json" id="cc-lang">)[^]*?(<\/script>)/, (_, a, b) => a + json({ locale: lang, chain: lang === 'en' ? ['en'] : [lang, 'en'], strings: to }) + b);
    if (lang === 'en') return catalog(html);   // the words as they are now, not as when the page was made
    html = translate(html, own('en'), to, order());
    html = html.replace(/<html lang="en"[^>]*>/, `<html lang="${lang}"${/^(ar|dv|fa|he|ps|ur)$/.test(lang) ? ' dir="rtl"' : ''}>`);
    html = catalog(html);
    return html.replace(/(<select[^>]*id="shell-lang"[^]*?<\/select>)/, (s) => s.replace(/ selected(="[^"]*")?/g, '').replace(`value="${lang}"`, `value="${lang}" selected`));
  });
}
export function appPage(lang, meta, title, prog = null) {
  const m = `<meta name="dc-central" content="${escape(JSON.stringify(meta))}">`;
  const l = LANGS.includes(lang) ? lang : 'en', all = strings(l);
  return body(l, prog).replace(/(<span class="app-bar-area">)[^<]*/, (_, x) => x + escape(title)).replace(escape(all['page.left.model.note']), () => escape(all['central.note.page'])).replace(/<title>[^]*?<\/title>/, () => `<title>DetailCraft</title>\n  ${m}`);
}
export const hashes = (html) => [...html.matchAll(/<script(?![^>]*\ssrc=)([^>]*)>([^]*?)<\/script>/g)].filter((m) => !/type="application\/json"/.test(m[1])).map((m) => `'sha256-${crypto.createHash('sha256').update(m[2]).digest('base64')}'`);
export { escape };
