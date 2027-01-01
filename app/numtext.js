/* SPDX-License-Identifier: Apache-2.0 */
/**
 * numtext.js — what a person types into a number box of DetailCraft's panels (0.6 DF.3): a number, a fraction (1/2, 6-1/2,
 * 6 1/2) or arithmetic over them (2*450, 4500/3, (1200-2*25)/2) through lencalc.js (a copy of CadCraft's: never eval,
 * tools/lencalc/sync.mjs). DOM-free; tools/lencalc/test.mjs runs it.
 * A length typed with its unit is read in millimeters: feet and inches (12'-6 1/2", 12'6, 3/4", 6 in, 3 ft 6 in, 2'), or metric
 * (450mm, 45 cm, 1.2 m). A number with no unit is a number, as before: in a length box, millimeters.
 *
 *   readNum(raw) → { ok: true, value } | { ok: false, code, pos, text }   (lencalc.js codes; the panel words them calc.err.*)
 */
import { calc } from './lencalc.js';

const NUM = /^(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?$/i;

/** One number as typed: 12, 12.5, 1/2, 6-1/2, 6 1/2 → its value, else null. */
function one(s) {
  const t = String(s).trim();
  let m;
  if (NUM.test(t)) return +t;
  if ((m = /^(\d+)[- ](\d+)\/(\d+)$/.exec(t)) && +m[3] > 0) return +m[1] + m[2] / m[3];
  if ((m = /^(\d+)\/(\d+)$/.exec(t)) && +m[2] > 0) return m[1] / m[2];
  return null;
}

// a number as one is typed in a length: 6, 6.5, .5, 6 1/2, 6-1/2, 1/2
const NF = String.raw`(?:\d+(?:\.\d*)?|\.\d+)(?:[- ]\d+\/\d+)?|\d+\/\d+`;
const FT = String.raw`(?:'|’|′|ft\.?|feet|foot)`, IN = String.raw`(?:"|”|″|''|in\.?|inch|inches)`;
const IMPERIAL = new RegExp(String.raw`^(?:(${NF})\s*${FT})?\s*-?\s*(?:(${NF})\s*(${IN})?)?$`, 'i');
const METRIC = new RegExp(String.raw`^(${NF})\s*(mm|cm|m)$`, 'i');
const MM = { mm: 1, cm: 10, m: 1000 };

/** One length with its unit, in millimeters: 12'-6 1/2", 12'6, 3/4", 6 in, 2', 450mm, 1.2 m → its value, else null. */
export function lengthMm(s) {
  const t = String(s).trim();
  let m;
  if ((m = METRIC.exec(t))) { const v = one(m[1]); return v === null ? null : Math.round(v * MM[m[2].toLowerCase()] * 1e6) / 1e6; }
  if (!(m = IMPERIAL.exec(t)) || (!m[1] && !m[2])) return null;
  if (!m[1] && !m[3]) return null;          // no foot or inch mark: a plain number, not a length
  const ft = m[1] ? one(m[1]) : 0, inch = m[2] ? one(m[2]) : 0;
  return ft === null || inch === null ? null : Math.round((ft * 12 + inch) * 25.4 * 1e6) / 1e6;
}

/** Every way a foot or an inch mark is typed or pasted (curved quotes, primes, "ft", "feet") as the plain ' and " the calculator knows: 12’-6” and 12ft-6in are lengths, not subtractions. The text keeps its length: a refusal's place stays true. */
const plainMarks = (s) => s.replace(/[‘’‛′´ʹʼ]/g, "'").replace(/[“”‟″ʺ]/g, '"').replace(/(\d)(\s*(?:feet|foot|ft\.?))(?![a-z])/gi, (_, d, w) => d + "'".padStart(w.length));

export function readNum(raw) {
  const s = String(raw ?? '').trim(), r = calc(plainMarks(s), (x) => { const v = one(x); if (v !== null) return { value: v, unit: false }; const L = lengthMm(x); return L === null ? null : { value: L, unit: true }; });
  return r.ok ? { ok: true, value: r.value } : { ...r, text: s.substr(r.pos, r.text.length) };   // the text as it was typed
}

export { localDay } from './local-date.js';   // a day as YYYY-MM-DD by this computer's own clock

/** A box that counts things (bolt rows, bars, plates) takes a whole number: a fraction is refused (code 'count', worded
 *  calc.err.count), never rounded to another count. The box's own limits are its caller's. */
export function readCount(raw) {
  const r = readNum(raw);
  if (!r.ok) return r;
  const n = Math.round(r.value);   // 0.1*30 is 3, give or take the last bit
  return Math.abs(r.value - n) < 1e-9 ? { ok: true, value: n } : { ok: false, code: 'count', pos: 0, text: String(raw).trim() };
}
