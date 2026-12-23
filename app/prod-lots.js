/* SPDX-License-Identifier: Apache-2.0 */
/**
 * prod-lots.js — the shop's lots: which pieces, by a rule or by hand, and which pieces are in none or in two. No DOM. The records are prod-rec.js's, the pieces prod-state.js's.
 *
 *   byRule(state, pieces, rule) → { ids, bad: [what the rule names that is not in the model any more] }
 *   ruleText(rule, state) → what the rule says, in words
 *   lotsOf(state, pieces) → { of: Map(piece id → [lot]), none: [piece], twice: [{ p, lots }], gone: Map(lot id → [ids]) }
 *   putLot(tx, { id?, name, note?, ids, rule? }) → id · dropLot(tx, id)      refused in words
 */
import { t } from './i18n.js';
import { cleanLot, cleanRule, newId, putList, MAX, word } from './prod-rec.js';

/** The two ends of a range of lines or levels, in mm, the lower one first; null when one of them is not in the model. */
function span(list, pair, at) {
  const v = pair.map((name) => list.find((q) => (q.label ?? q.name) === name)); return v.every(Boolean) ? v.map((q) => q[at]).sort((a, b) => a - b) : null;
}
const ON = 1;   // mm: a piece on the line itself is in
/** 'Lot 3' as it is, and 'East' as 'Lot East': the word is not said twice. */
export const lotName = (name) => (name.toLowerCase().startsWith(t('prod.lot').toLowerCase()) ? name : t('prod.lot') + ' ' + name);
export function byRule(state, list, rule) {
  const r = cleanRule(rule), bad = []; if (!r) return { ids: [], bad };
  const x = r.gx && span(state.grids.x, r.gx, 'at'), y = r.gy && span(state.grids.y, r.gy, 'at'), z = r.lv && span(state.levels, r.lv, 'z');
  for (const [k, v] of [['gx', x], ['gy', y], ['lv', z]]) if (r[k] && !v) bad.push(r[k].join(' – '));
  if (bad.length) return { ids: [], bad };
  const inside = (v, s) => !s || (v >= s[0] - ON && v <= s[1] + ON);
  return { ids: list.filter((p) => (!r.phases || r.phases.includes(p.phase)) && (!r.types || r.types.includes(p.type)) && (!(x || y || z) || (inside(p.at[0], x) && inside(p.at[1], y) && inside(p.at[2], z)))).map((p) => p.id), bad };
}
export function ruleText(rule, state) {
  const r = cleanRule(rule); if (!r) return '';
  const name = (n) => { const p = state.phases.find((q) => q.n === n); return p?.name ? n + ' ' + p.name : String(n); };
  return [r.phases && t('prod.lot.says.phases', { list: r.phases.map(name).join(', ') }), r.types && r.types.map((k) => t('rep.type.' + k)).join(', '), r.gx && t('prod.lot.says.lines', { a: r.gx[0], b: r.gx[1] }), r.gy && t('prod.lot.says.lines', { a: r.gy[0], b: r.gy[1] }), r.lv && t('prod.lot.says.levels', { a: r.lv[0], b: r.lv[1] })].filter(Boolean).join(' · ');
}
export function lotsOf(state, list) {
  const of = new Map(), here = new Set(list.map((p) => p.id)), gone = new Map();
  for (const l of state.lots || []) for (const id of l.ids) { if (here.has(id)) (of.get(id) || of.set(id, []).get(id)).push(l); else (gone.get(l.id) || gone.set(l.id, []).get(l.id)).push(id); }
  return { of, none: list.filter((p) => !of.has(p.id)), twice: list.filter((p) => of.get(p.id)?.length > 1).map((p) => ({ p, lots: of.get(p.id) })), gone };
}
export function putLot(tx, raw) {
  const list = tx.s.lots || [], name = word(raw.name, 60); if (!name) throw new Error(t('prod.lot.err.name'));
  if (list.some((l) => l.id !== raw.id && l.name.toLowerCase() === name.toLowerCase())) throw new Error(t('prod.lot.err.taken', { name }));
  const at = list.findIndex((l) => l.id === raw.id); if (at < 0 && list.length >= MAX.lots) throw new Error(t('prod.err.many', { max: MAX.lots }));
  const lot = cleanLot({ ...raw, name, id: at < 0 ? newId(tx, list, 'lot') : raw.id }); if (!lot) throw new Error(t('prod.err.bad'));
  putList(tx, 'lots', at < 0 ? [...list, lot] : list.map((l, i) => (i === at ? lot : l))); return lot.id;
}
export const dropLot = (tx, id) => putList(tx, 'lots', (tx.s.lots || []).filter((l) => l.id !== id));
