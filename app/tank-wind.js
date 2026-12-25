/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank-wind.js — the wind somebody gives to a tank: what is kept of it in its record (tank-rec.js, file version 34), what the calculation gets of it (tank/wind.js), and the angles and rings that its answer puts in the form. No DOM.
 *
 *   rec.wind { speed [kind, v, unit], by, doc, imp, exp 'C' | 'D', kzt, rise, plate, frame, bare 'no' | 'yes', n }      only when a wind was given
 *       speed     one value, never taken apart: which kind of speed (WIND_KINDS: each belongs to one standard), its figure and 'kmh' | 'ms' | 'mph'; so two people who change it at once never make one of both. null: not said yet
 *       by, doc   who gave it, and in which document      imp: the importance factor of ASCE 7-05      exp, kzt: exposure and topographic factor of AWWA D100
 *       rise      height of the roof over the shell, mm      plate, frame: kg of the roof plates, and of its framing that rests on the shell      bare: rings by the plates less corrosion      n: anchors, null: the fewest
 *   cleanWind(raw, num, word, text, no) → the same, strictly      usesTankWind(state) → does a tank have one
 *   windFor(rec, profileOf) → as tank/wind.js reads it, or null
 *   windPut(draft, res, profileOf) → { key: value } of the form: the angle at the top and the rings that hold, with a weld that is thick enough; null when there is nothing to put
 *   openWind(rec) · closeWind(draft) · changedKind(draft)      the boxes of the form: a speed typed for one kind is taken out when another kind is chosen
 */
import { CATALOG } from './profiles.js';
import { KINDS, KIND_OF, WIND_KINDS, UNITS } from './tank/wind-values.js';
import { WIND_RANGE, WIND_EXP, WIND_BARE } from './tank/wind.js';
import { leastFillet } from './tank/welds.js';
import { legsOf, ringLegs } from './tank-settle.js';

export const WIND_UNITS = Object.keys(UNITS), WIND_DEFAULTS = Object.freeze({ speed: null, by: '', doc: '', imp: null, exp: 'C', kzt: null, rise: null, plate: null, frame: null, bare: 'no', n: null });
export { WIND_KINDS, WIND_EXP, WIND_BARE, WIND_RANGE };
export const usesTankWind = (state) => (state.gens || []).some((g) => g.kind === 'tank' && g.rec?.wind !== undefined);

export function cleanWind(q, { num, word, text, no }) {
  const s = q.speed, R = WIND_RANGE, n = num(q.n, R.n, null); if (!Array.isArray(s) || s.length !== 3 || !WIND_KINDS.includes(s[0]) || (n !== null && !Number.isInteger(n))) return no(null);
  return { speed: [s[0], num(s[1], R.v, null), word(s[2], WIND_UNITS, null)], by: text(q.by), doc: text(q.doc), imp: num(q.imp, R.imp, null), exp: word(q.exp, WIND_EXP, 'C'), kzt: num(q.kzt, R.kzt, null), rise: num(q.rise, R.rise, null), plate: num(q.plate, R.kg, null), frame: num(q.frame, R.kg, null), bare: word(q.bare, WIND_BARE, 'no'), n };
}

let lists = null;
/** The angles of the catalog as the calculation takes them, of the family the tank has already; else the usual one. */
function anglesFor(rec, profileOf) {
  if (!lists) { lists = new Map(); for (const p of CATALOG.values()) if (p.kind === 'L' && p.massPub) { const a = p.h ?? p.b, b = p.b, l = lists.get(p.source) || lists.set(p.source, []).get(p.source); l.push({ name: p.name, a: Math.min(a, b), b: Math.max(a, b), t: p.t, kg: p.massPub, first: a }); } }
  const now = [rec.rings?.sec, rec.top?.sec].map((s) => s && profileOf(s)?.source).find((s) => lists.has(s)); return lists.get(now || 'aisc') || [];
}
export function windFor(rec, profileOf) {
  if (!rec.wind) return null; const { speed: [kind, v, unit], ...rest } = rec.wind, G = rec.rings && ringLegs(profileOf(rec.rings.sec)), T = rec.top && legsOf(profileOf(rec.top.sec), rec.top.leg === 'up');
  return { kind, v, unit, ...rest, rings: G ? { ...G, at: rec.rings.at, mat: rec.rings.mat } : null, top: T ? { ...T, mat: rec.top.mat, up: rec.top.weld, leg: rec.top.leg } : null, angles: anglesFor(rec, profileOf) };
}

export function windPut(d, res, profileOf) {
  const P = res?.wind?.plan, out = {}; if (!P || (!P.top && !P.rings)) return null; const ts = res.courses.map((c) => c.typed ?? c.plate), big = (now, sec, t) => { const p = profileOf(sec), w = leastFillet(res.v, Math.min(p.t, t)).size; return Math.max(Number(now) || 0, w ?? 0); };
  if (P.top) Object.assign(out, { 'top.sec': P.top, ...(P.leg ? { 'top.leg': P.leg } : {}), 'top.weld': big(d['top.weld'], P.top, ts.at(-1)) }); if (P.rings) Object.assign(out, { 'rings.at': P.rings.at.join(' '), 'rings.sec': P.rings.sec, 'rings.weld': big(d['rings.weld'], P.rings.sec, Math.max(...ts)) });
  return Object.entries(out).some(([k, v]) => String(d[k]) !== String(v)) ? out : null;
}

// ---- the form ----
export const kindsFor = (d) => ['none', ...(KINDS[d.code] || []), ...(d['wind.kind'] !== 'none' && !(KINDS[d.code] || []).includes(d['wind.kind']) ? [d['wind.kind']] : [])];
export function openWind(rec) { const w = rec.wind || WIND_DEFAULTS, [kind, v, unit] = w.speed || ['none', null, null], out = { 'wind.kind': kind, 'wind.was': kind, 'wind.v': v, 'wind.unit': unit ?? 'unsaid' }; for (const k of Object.keys(WIND_DEFAULTS)) if (k !== 'speed') out['wind.' + k] = w[k]; return out; }
export function changedKind(d) { const now = d['wind.kind']; if (now === 'none') return; if (d['wind.was'] !== 'none' && d['wind.was'] !== now) { d['wind.v'] = null; d['wind.unit'] = 'unsaid'; } d['wind.was'] = now; }
export function closeWind(d, num) {
  if (!KIND_OF[d['wind.kind']]) return null; const out = { speed: [d['wind.kind'], num(d['wind.v']), d['wind.unit'] === 'unsaid' ? null : d['wind.unit']] }; for (const k of Object.keys(WIND_DEFAULTS)) if (k !== 'speed') out[k] = num(d['wind.' + k]);
  if (d['wind.kind'] !== 'asce05') out.imp = null; if (d['wind.kind'] !== 'basic') Object.assign(out, { exp: 'C', kzt: null }); else out.bare = 'no'; return out;   // the boxes that are not shown for this kind
}
