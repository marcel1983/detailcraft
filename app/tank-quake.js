/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank-quake.js — the earthquake somebody gives to a tank: what is kept of it in its record (tank-rec.js, file version 40), what the calculation gets of it (tank/quake.js), and its boxes in the form. No DOM.
 *
 *   rec.quake { ground [kind, figure, figure, figure, site], group, by, doc, vert 'yes' | 'no', q, roof, snow, rest, rise, anch 'auto' | 'yes', n }      only when an earthquake was given
 *       ground    one value, never taken apart: how it was given (QUAKE_KINDS: each belongs to one standard), its figures in the order of QASKS (null: not said yet, or not one of that kind) and the class of the soil 'A' to 'F' or null;
 *                 so two people who change it at once never make one of both
 *       group     the use of the tank: seismic use group of API 650, risk category of AWWA D100, or null      by, doc: who gave it, and in which document
 *       vert, q   API 650: is the vertical shaking counted; and, with only the peak acceleration, the factor Q of the rule of the place (null: 1)
 *       roof, snow, rest      kg: all of the roof; a tenth of the snow on it; and how much of the roof rests on the shell      rise: height of the roof over the shell, mm      anch: 'yes', it will have anchors anyhow      n: how many, null: the fewest
 *   cleanQuake(raw, { num, word, text, no }) → the same, strictly      usesTankQuake(state) → does a tank have one      quakeFor(rec, profileOf) → as tank/quake.js reads it, or null
 *   openQuake(rec) · closeQuake(draft, num) · changedQuake(draft) · quakeKinds(draft) · groupsFor(draft)      the boxes of the form: what was typed for one kind is taken out when another kind is chosen
 */
import { QUAKE_KINDS, QKINDS, QKIND_OF, QASKS, QGROUPS, SITES } from './tank/quake-values.js';
import { QUAKE_RANGE, QUAKE_VERT, QUAKE_ANCH, QUAKE_GROUPS } from './tank/quake.js';
import { isApi } from './tank/values.js';
import { legsOf, ringLegs } from './tank-settle.js';

export { QUAKE_KINDS, QUAKE_RANGE, QUAKE_VERT, QUAKE_ANCH, QUAKE_GROUPS, SITES };
export const QUAKE_DEFAULTS = Object.freeze({ ground: null, group: null, by: '', doc: '', vert: 'yes', q: null, roof: null, snow: null, rest: null, rise: null, anch: 'auto', n: null });
const FIGURES = ['ss', 's1', 'tl', 'sp'], MOST = 3;
export const usesTankQuake = (state) => (state.gens || []).some((g) => g.kind === 'tank' && g.rec?.quake !== undefined);

export function cleanQuake(q, { num, word, text, no }) {
  const s = q.ground, R = QUAKE_RANGE, n = num(q.n, R.n, null); if (!Array.isArray(s) || s.length !== MOST + 2 || !QUAKE_KINDS.includes(s[0]) || (n !== null && !Number.isInteger(n))) return no(null); const asks = QASKS[s[0]];
  const figures = Array.from({ length: MOST }, (_, i) => (asks[i] ? num(s[i + 1], R[asks[i]], null) : s[i + 1] === null ? null : no(null)));
  return { ground: [s[0], ...figures, word(s[MOST + 1], SITES, null)], group: word(q.group, QUAKE_GROUPS, null), by: text(q.by), doc: text(q.doc), vert: word(q.vert, QUAKE_VERT, 'yes'), q: num(q.q, R.q, null), roof: num(q.roof, R.kg, null), snow: num(q.snow, R.kg, null), rest: num(q.rest, R.kg, null), rise: num(q.rise, R.rise, null), anch: word(q.anch, QUAKE_ANCH, 'auto'), n };
}
export function quakeFor(rec, profileOf) {
  if (!rec.quake) return null; const { ground, ...rest } = rec.quake, high = rec.courses.reduce((a, c) => a + c.h, 0), G = rec.rings && ringLegs(profileOf(rec.rings.sec)), T = rec.top && legsOf(profileOf(rec.top.sec), rec.top.leg === 'up');
  return { kind: ground[0], a: ground.slice(1, 1 + QASKS[ground[0]].length), site: ground[MOST + 1], ...rest, stiff: [...(T ? [{ ...T, z: high }] : []), ...(G ? rec.rings.at.map((z) => ({ ...G, z })) : [])] };
}

// ---- the form ----
export const quakeKinds = (d) => ['none', ...(QKINDS[d.code] || []), ...(d['quake.kind'] !== 'none' && !(QKINDS[d.code] || []).includes(d['quake.kind']) ? [d['quake.kind']] : [])];
const groupsOf = (kind) => Object.keys(QGROUPS[QKIND_OF[kind]] || {});
export const groupsFor = (d) => ['unsaid', ...groupsOf(d['quake.kind'])];
export function openQuake(rec) {
  const w = rec.quake || QUAKE_DEFAULTS, g = w.ground || ['none', null, null, null, null], asks = QASKS[g[0]] || [], out = { 'quake.kind': g[0], 'quake.was': g[0], 'quake.site': g[MOST + 1] ?? 'unsaid', 'quake.group': w.group ?? 'unsaid' }; for (const k of FIGURES) out['quake.' + k] = asks.includes(k) ? g[1 + asks.indexOf(k)] : null;
  for (const k of Object.keys(QUAKE_DEFAULTS)) if (k !== 'ground' && k !== 'group') out['quake.' + k] = w[k]; return out;
}
export function changedQuake(d) {
  const now = d['quake.kind'], was = d['quake.was']; if (now === 'none') return; if (was !== 'none' && was !== now) { for (const k of FIGURES) d['quake.' + k] = null; if (QKIND_OF[was] !== QKIND_OF[now]) Object.assign(d, { 'quake.site': 'unsaid', 'quake.group': 'unsaid' }); } d['quake.was'] = now;
}
export function closeQuake(d, num) {
  const kind = d['quake.kind']; if (!QKIND_OF[kind]) return null; const said = (v) => (v === 'unsaid' ? null : v), asks = QASKS[kind], api = isApi(QKIND_OF[kind]), roofed = ['supported', 'self'].includes(d.cover), out = { ground: [kind, ...Array.from({ length: MOST }, (_, i) => (asks[i] ? num(d['quake.' + asks[i]]) : null)), said(d['quake.site'])], group: groupsOf(kind).includes(d['quake.group']) ? d['quake.group'] : null };
  for (const k of Object.keys(QUAKE_DEFAULTS)) if (!(k in out)) out[k] = num(d['quake.' + k]);
  // the boxes that are not shown for this kind, or for this roof
  if (!api) Object.assign(out, { vert: 'yes', snow: null, rise: null }); if (kind !== 'api-peak') out.q = null; if (!roofed) Object.assign(out, { roof: null, snow: null, rest: null, rise: null }); if (d.cover !== 'supported') out.rest = null; return out;
}
