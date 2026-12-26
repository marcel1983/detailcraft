/* SPDX-License-Identifier: Apache-2.0 */
/**
 * weld-filler.js — the filler metal of each weld, as a person said it, and how much of what is bought stays in the weld. No DOM.
 *
 * It is kept in state.weldQc beside the class and the treatment (weld-list.js), as flat keys, at four places looked up in this order: the weld put in by hand (weldQc.weld[id]), the joint
 * (weldQc.conn[id]), the assembly (weldQc.asm[main part id]), the project (weldQc itself).
 *   fill                          for all the welds there
 *   fsf, fsg, fff, ffg            told apart: shop fillet, shop groove, site ("field") fillet, site groove; each goes before `fill` of the same place. A plug weld goes with the fillets
 *   weldQc.fillers                [{ name, eff?, own? }]     own: the project's own, beside the usual ones; eff: an efficiency of its own
 *   weldQc.eff                    the project's efficiency, percent; absent: TYPICAL
 * Nothing is assumed: a weld nobody said anything of has the filler '' ("not set") and is counted.
 *
 *   USUAL                         [{ name, process, spec, checked }]     checked: its strength was read in AWS D1.1/D1.1M:2020, Annex L; false: written as people know it, not checked
 *   strengthOf(name)              the least tensile strength the classification says, MPa; null: not read
 *   processOf(name)               'SMAW' | 'GMAW' | 'FCAW' | 'SAW' | ''      lowHydrogen(name) → true | false | null (not known)
 *   fillerOf(state, ref, w)       { name, from: 'weld'|'conn'|'asm'|'project'|'' }     ref { hand, conn, asm }; w { field, kind }
 *   efficiencyOf(state, name)     { v, from: 'filler'|'project'|'typical' }     readPercent(text) → a number, or undefined when it is not one of 10 to 100 in halves
 *   fillerWarnings(...)           what does not go together, said and never changed: see there
 */
export const CELLS = Object.freeze(['fsf', 'fsg', 'fff', 'ffg']), FILL_KEYS = Object.freeze(['fill', ...CELLS]);
export const TYPICAL = 65, EFF_MIN = 10, EFF_MAX = 100, MAX_FILLERS = 40;
export const KSI = 6.894757;

export const USUAL = Object.freeze([
  ['E6010', 'SMAW', 'AWS A5.1', true], ['E6011', 'SMAW', 'AWS A5.1', true], ['E6013', 'SMAW', 'AWS A5.1', true], ['E7018', 'SMAW', 'AWS A5.1', true], ['E8018-C3', 'SMAW', 'AWS A5.5', true],
  ['ER70S-6', 'GMAW', 'AWS A5.18', true], ['E71T-1C', 'FCAW', 'AWS A5.20', true], ['E71T-1M', 'FCAW', 'AWS A5.20', true], ['E71T-8', 'FCAW', 'AWS A5.20', true], ['F7A2-EM12K', 'SAW', 'AWS A5.17', true],
  ['E308L-16', 'SMAW', 'AWS A5.4', false], ['E309L-16', 'SMAW', 'AWS A5.4', false],
].map(([name, process, spec, checked]) => Object.freeze({ name, process, spec, checked })));

const text = (v) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f\u2028\u2029]/g, '').trim().slice(0, 40).trim() : '');
export const cleanFiller = text;
/** The keys of one place, from an untrusted value. */
export function cleanFill(v) { const out = {}; for (const k of FILL_KEYS) { const s = text(v?.[k]); if (s) out[k] = s; } return out; }
export const goodPercent = (v) => typeof v === 'number' && v >= EFF_MIN && v <= EFF_MAX && Number.isInteger(v * 2);
export function readPercent(s) { const v = String(s ?? '').trim().replace(/\s*%$/, '').replace(',', '.'); return /^\d{1,3}(\.\d+)?$/.test(v) && goodPercent(Number(v)) ? Number(v) : undefined; }
export function cleanFillers(list) {
  const out = [], had = new Set();
  for (const x of Array.isArray(list) ? list : []) { const name = text(x?.name); if (!name || had.has(name) || out.length >= MAX_FILLERS) continue; const q = { name, ...(goodPercent(x.eff) ? { eff: x.eff } : {}), ...(x.own === true && !USUAL.some((u) => u.name === name) ? { own: true } : {}) }; if (q.eff || q.own) { had.add(name); out.push(q); } }
  return out;
}
/** Does the record say anything of the filler: such a file is of VERSION_FILLER (model.js). */
export const usesFiller = (state) => { const q = state?.weldQc; if (!q) return false; const any = (o) => !!o && FILL_KEYS.some((k) => o[k]); return any(q) || !!q.fillers || q.eff !== undefined || !!q.weld || ['conn', 'asm'].some((k) => Object.values(q[k] || {}).some(any)); };
/** The state without it, the given one untouched; null when it has none (older-copy.js). */
export function withoutFiller(state) {
  if (!usesFiller(state)) return null;
  const bare = (o) => Object.fromEntries(Object.entries(o).filter(([k]) => !FILL_KEYS.includes(k))), { fillers, eff, weld, ...q } = bare(state.weldQc), out = { ...state };
  for (const k of ['conn', 'asm']) if (q[k]) { const l = Object.entries(q[k]).map(([id, v]) => [id, bare(v)]).filter(([, v]) => Object.keys(v).length); if (l.length) q[k] = Object.fromEntries(l); else delete q[k]; }
  if (Object.keys(q).length) out.weldQc = q; else delete out.weldQc; return out;
}
export const cellOf = (w) => (w.field ? 'f' : 's') + (w.kind === 'fillet' || w.kind === 'plug' ? 'f' : 'g');
const at = (o, cell) => (o && (o['f' + cell] || o.fill)) || '';
export function fillerOf(state, ref, w) {
  const q = state.weldQc; if (!q) return { name: '', from: '' }; const cell = cellOf(w);
  for (const [from, o] of [['weld', ref.hand && q.weld?.[ref.hand]], ['conn', ref.conn && q.conn?.[ref.conn]], ['asm', ref.asm && q.asm?.[ref.asm]], ['project', q]]) { const name = at(o, cell); if (name) return { name, from }; }
  return { name: '', from: '' };
}
/** Do two places say two different things of one kind of weld (two members about to be joined, edit-members.js). */
export const fillsClash = (a, b) => ['sf', 'sg', 'ff', 'fg'].some((c) => { const p = at(a, c), q = at(b, c); return p && q && p !== q; });
/** The names to choose from: the usual ones, then the project's own. */
export const fillerNames = (state) => [...USUAL.map((u) => u.name), ...(state.weldQc?.fillers || []).filter((x) => x.own).map((x) => x.name)];
export function efficiencyOf(state, name) {
  const own = name && state.weldQc?.fillers?.find((x) => x.name === name)?.eff; if (own) return { v: own, from: 'filler' };
  const p = state.weldQc?.eff; return p ? { v: p, from: 'project' } : { v: TYPICAL, from: 'typical' };
}

// ---- what a classification says ----
const SI = new Set([43, 49, 55, 57, 62, 69, 76, 83]);   // the same in MPa / 10, as the metric specifications write it
const mpa = (n) => (SI.has(n) ? n * 10 : n >= 60 && n <= 140 && n % 10 === 0 ? n * KSI : null), tens = (n) => (SI.has(n) ? n * 10 : n >= 6 && n <= 14 ? n * 10 * KSI : null);
/** → { form, n } of a name written as AWS writes them, else null. */
function read(name) {
  const s = String(name || '').toUpperCase().replace(/^AWS\s*/, '').replace(/\s+/g, ''); let m;
  if ((m = /^E-?(\d{2,3})(\d)(\d)(?=$|[-A-Z])(?!T)(?!L)/.exec(s)) && mpa(Number(m[1])) && /^[012]$/.test(m[2])) return { form: 'SMAW', mpa: mpa(Number(m[1])), last: m[2] + m[3] };
  if (/^E3\d\d[A-Z]*-1[5-8]$/.test(s)) return { form: 'SMAW', mpa: null };
  if ((m = /^ER?-?(\d{2,3})[SC]-/.exec(s)) && mpa(Number(m[1]))) return { form: 'GMAW', mpa: mpa(Number(m[1])) };
  if ((m = /^E(\d{1,2})[01]T\d*-/.exec(s) || /^E(\d{1,2})[01]T\d/.exec(s)) && tens(Number(m[1]))) return { form: 'FCAW', mpa: tens(Number(m[1])) };
  if ((m = /^F(\d{1,2})[AP]\d*-/.exec(s)) && tens(Number(m[1]))) return { form: 'SAW', mpa: tens(Number(m[1])) };
  return null;
}
export const strengthOf = (name) => read(name)?.mpa ?? null;
export const processOf = (name) => USUAL.find((u) => u.name === name)?.process || read(name)?.form || '';
export const lowHydrogen = (name) => { const r = read(name); return !r?.mpa ? null : r.form !== 'SMAW' ? true : ['15', '16', '18', '28', '48'].includes(r.last); };

// ---- against the steel and the design ----
const INCH34 = 19.06;
/** What AISC 360-22, the user note to J2.6, and AWS D1.1/D1.1M:2020, Table 5.3 (its groups I and II) match with a steel: { ksi: [the levels], low: must a covered electrode be of low hydrogen }; null: the steel is in neither. */
export function matchOf(material, t = 0) {
  const s = String(material || '').toUpperCase().replace(/^ASTM\s*/, '').replace(/\s+/g, ' ');
  if (/^A36\b/.test(s)) return t > INCH34 ? { ksi: [70], low: true } : { ksi: [60, 70], low: false };
  if (/^A500\b/.test(s)) return { ksi: [60, 70], low: false };
  if (/^(A992|A572 GR\.? ?5[05]|A588|A913 GR\.? ?50)\b/.test(s)) return { ksi: [70], low: true };
  return null;
}
const lvl = (v) => Math.round(v / KSI / 10) * 10;
/**
 * What is said of one weld with a filler: [{ code, … }]
 *   fexx    the filler is less strong than the one its joint was calculated with          (a, b: MPa)
 *   under   less than what matches: a complete penetration weld takes a matching one (360-22 Table J2.5)
 *   over    more than one strength level above what matches: Table J2.5 lets it be one
 *   low     a covered electrode that is not of low hydrogen on a steel these tables pair only with one that is
 * parts: [{ material, t }] of the two sides. Nothing is said of a filler or a steel that cannot be read: they are counted as not checked by the caller (checked → false).
 */
export function fillerWarnings(name, { kind, parts = [], fexx = 0 }) {
  const f = strengthOf(name), out = []; if (!f) return { checked: false, list: out };
  if (fexx > 0 && f < fexx - 12) out.push({ code: 'fexx', a: f, b: fexx });
  const M = parts.map((p) => matchOf(p.material, p.t)); if (!M.length || M.some((m) => !m)) return { checked: false, list: out };
  const low = lowHydrogen(name), min = Math.min(...M.map((m) => m.ksi[0])), top = Math.max(...M.map((m) => m.ksi[0])), most = Math.max(...M.map((m) => m.ksi.at(-1))), have = lvl(f);
  const least = low ? min : top;   // two steels: what matches the stronger one, or the weaker one with low hydrogen (user note to J2.6)
  if (kind === 'cjp' && have < least) out.push({ code: 'under', a: have, b: least });
  if (have > most + 10) out.push({ code: 'over', a: have, b: most });
  if (low === false && M.some((m) => m.low) && processOf(name) === 'SMAW') out.push({ code: 'low' });
  return { checked: true, list: out };
}
