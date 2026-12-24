/* SPDX-License-Identifier: Apache-2.0 */
/**
 * orep-formula.js — own report formats: the sum a computed column does, such as [Weight] * 1.05. No DOM. Read by a small parser of its own: never eval, never Function, nothing but numbers.
 *
 *   sum := term (('+' | '-') term)*      term := one (('*' | '/') one)*      one := number | column | '-' one | '(' sum ')' | round(sum ; decimals) | roundup(sum ; decimals) | min(sum ; …) | max(sum ; …)
 *   A decimal is written with a point, what stands in brackets of a function is parted by a semicolon. A column is {key} as stored, [its name] as typed and shown.
 *
 *   compile(src)            → { ok: true, refs: [keys], run(get) } or { ok: false, code, at, text }     run gives a number, or null where a value is not known or something is divided by zero
 *   typed(src, keyOf)       → { ok: true, src } with {key} for each [name] (keyOf(name) → key or null), or { ok: false, code: 'name', at, text }
 *   shown(src, nameOf)      → the text for people, {key} as [name]
 *   ERRORS                  the codes: empty, long, char, end, paren, extra, function, comma, name, deep, args
 */
export const ERRORS = Object.freeze(['empty', 'long', 'char', 'end', 'paren', 'extra', 'function', 'comma', 'name', 'deep', 'args']);
export const MAX_LONG = 300, MAX_DEEP = 30;
const KEY = /^\{([a-z][\w.-]{0,63})\}/, NUMBER = /^(?:\d+(?:\.\d+)?|\.\d+)/, WORD = /^[\p{L}_][\p{L}\p{N}_]*/u;

const round = (v, d = 0) => { const k = 10 ** d, x = v * k, r = Math.round(Math.abs(x) + 1e-9); return (x < 0 ? -r : r) / k + 0; };
const up = (v, d = 0) => { const k = 10 ** d; return Math.ceil(v * k - 1e-9) / k + 0; };
const FNS = Object.assign(Object.create(null), { round: [1, 2, round], roundup: [1, 2, up], min: [1, 9, Math.min], max: [1, 9, Math.max] });
const places = (d) => Number.isInteger(d) && d >= -6 && d <= 6;

function tokens(src) {
  const out = []; let i = 0;
  while (i < src.length) {
    const rest = src.slice(i), ch = src[i]; let m;
    if (/\s/.test(ch)) { i++; continue; }
    if ((m = NUMBER.exec(rest))) { out.push({ k: 'n', v: Number(m[0]), at: i, text: m[0] }); i += m[0].length; if (src[i] === ',' && /\d/.test(src[i + 1] || '')) return { code: 'comma', at: i, text: ',' }; continue; }
    if ((m = KEY.exec(rest))) { out.push({ k: 'r', v: m[1], at: i, text: m[0] }); i += m[0].length; continue; }
    if ((m = WORD.exec(rest))) { out.push({ k: 'w', v: m[0].toLowerCase(), at: i, text: m[0] }); i += m[0].length; continue; }
    const op = { '×': '*', '·': '*', '÷': '/', '−': '-', '–': '-' }[ch] || ch;
    if ('+-*/();'.includes(op)) { out.push({ k: op, at: i, text: ch }); i++; continue; }
    return { code: ch === ',' ? 'comma' : ch === '[' || ch === '{' ? 'name' : 'char', at: i, text: ch };
  }
  return { list: out };
}

export function compile(src) {
  const s = typeof src === 'string' ? src : ''; if (!s.trim()) return { ok: false, code: 'empty', at: 0, text: '' };
  if (s.length > MAX_LONG) return { ok: false, code: 'long', at: MAX_LONG, text: '' };
  const T = tokens(s); if (T.code) return { ok: false, ...T };
  const L = T.list, refs = new Set(); let i = 0;
  class Stop extends Error { constructor(code, q) { super(code); this.info = { code, at: q ? q.at : s.length, text: q ? q.text : '' }; } }
  const next = () => L[i], take = (k) => { if (L[i]?.k !== k) throw new Stop(L[i] ? (k === ')' ? 'paren' : 'char') : k === ')' ? 'paren' : 'end', L[i]); return L[i++]; };
  function one(deep) {
    if (deep > MAX_DEEP) throw new Stop('deep', next()); const q = next(); if (!q) throw new Stop('end'); i++;
    if (q.k === 'n') return () => q.v;
    if (q.k === 'r') { refs.add(q.v); return (get) => { const v = get(q.v); return typeof v === 'number' && Number.isFinite(v) ? v : null; }; }
    if (q.k === '-') { const a = one(deep + 1); return (get) => { const v = a(get); return v === null ? null : -v; }; }
    if (q.k === '(') { const a = sum(deep + 1); take(')'); return a; }
    if (q.k === 'w') {
      const f = FNS[q.v]; if (!f) throw new Stop('function', q); take('('); const args = [sum(deep + 1)]; while (next()?.k === ';') { i++; args.push(sum(deep + 1)); } take(')');
      if (args.length < f[0] || args.length > f[1]) throw new Stop('args', q);
      const digits = f[1] === 2;
      return (get) => { const v = args.map((a) => a(get)); return v.includes(null) || (digits && v.length > 1 && !places(v[1])) ? null : f[2](...v); };
    }
    throw new Stop('char', q);
  }
  const pair = (inner, ops) => (deep) => { let a = inner(deep); while (next() && ops[next().k]) { const f = ops[L[i++].k], x = a, y = inner(deep); a = (get) => { const p = x(get), q = y(get); return p === null || q === null ? null : f(p, q); }; } return a; };
  const term = pair(one, { '*': (a, b) => a * b, '/': (a, b) => (b === 0 ? null : a / b) }), sum = pair(term, { '+': (a, b) => a + b, '-': (a, b) => a - b });
  try { const f = sum(0); if (i < L.length) throw new Stop('extra', L[i]); return { ok: true, refs: [...refs], run: (get) => { const v = f(get); return v === null || !Number.isFinite(v) ? null : v + 0; } }; }
  catch (e) { if (e instanceof Stop) return { ok: false, ...e.info }; throw e; }
}

export function typed(src, keyOf) {
  let bad = null; const out = String(src ?? '').replace(/\[([^\]]*)\]?/g, (all, name, at) => { const key = all.endsWith(']') ? keyOf(name.trim()) : null; if (!key) bad ||= { ok: false, code: all.endsWith(']') ? 'name' : 'paren', at, text: name.trim() }; return '{' + key + '}'; });
  return bad || { ok: true, src: out.trim() };
}
export const shown = (src, nameOf) => String(src ?? '').replace(/\{([a-z][\w.-]{0,63})\}/g, (_, key) => '[' + nameOf(key) + ']');
