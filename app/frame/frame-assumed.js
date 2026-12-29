/* SPDX-License-Identifier: Apache-2.0 */
/**
 * frame-assumed.js — what an analysis and its checks took for granted, one line for each thing, with the members it is about and the setting that changes it; and
 * the lengths of a member with what holds them, in words. It reads the solved frame and the settings and changes nothing. DOM-free.
 *
 *   assumedOf({ frame, sol, analysis, steel }) → [{ key, vars, parts: [drawn members], change, level, feet? }]
 *       feet: for change 'foot': the columns whose own foot it is, to be selected first; more: some of those supports are not at a foot, and no field changes them
 *       key: words frame.assume.<key>       change: the setting (a name of WHERE), '' when there is none       level: 'warn' for what leaves a result partial
 *       steel: the result of checkFrame, or null while it has not run
 *   WHERE = { change: selector of the field in the panel }
 *   assumedTable(lines, t, nameOf) → a table for the report
 *   heldText(ends, t, nameOf) → 'from the support to P-12'        lengthText(row, t, nameOf, len) → { strong, weak, lb }   (row: one of lengthEnds, frame-held.js)
 *   endsOf(model, parts) → { rigid: [[part, end]], pinned: [..], partly: [..], supports: { fixed: [part], pinned: [part], other: [part], n: { fixed, pinned, other }, at: { fixed: [{ node, feet: [part] }], .. } } }
 */
import { partOf } from './frame-design.js';

export const WHERE = Object.freeze({
  ends: '[data-fa-setting="beamEnds"]', bases: '[data-fa-setting="bases"]', foot: '[data-fa-base]', k: '[data-fa-des="ky"]', braced: '[data-fa-des="braced"]', lb: '[data-fa-des="lb"]',
  second: '[data-fa-second]', support: '[data-fa-supports]', floors: '[data-fa-eq-floors], [data-fa-eq-add]', pieces: '[data-fa-pieces]', code: '[data-fa-des="code"]',
});

/** How each end of each drawn member is joined where it meets another, and how each support holds. */
export function endsOf(model, parts) {
  const out = { rigid: [], pinned: [], partly: [], supports: { fixed: [], pinned: [], other: [], n: { fixed: 0, pinned: 0, other: 0 }, at: { fixed: [], pinned: [], other: [] } } }, at = new Map(), place = new Map(model.nodes.map((q) => [q.id, q]));
  for (const m of model.members) for (const nd of [m.i, m.j]) { if (!at.has(nd)) at.set(nd, new Set()); at.get(nd).add(partOf(m)); }
  const kind = (rel) => (rel.every((v) => !v) ? 'rigid' : rel[4] && rel[5] && !rel[0] && !rel[1] && !rel[2] ? 'pinned' : 'partly');
  for (const [id, list] of parts) {
    if (!list.length) continue;
    const a = model.members[list[0].k], b = model.members[list[list.length - 1].k];
    for (const [end, node, rel] of [['start', a.i, a.rel.i], ['end', b.j, b.rel.j]]) if (at.get(node).size > 1) out[kind(rel)].push([id, end]);
  }
  const feet = new Map();      // node → the columns that have their lower end at it
  for (const [id, l] of parts) if (l.length) { const a = place.get(model.members[l[0].k].i), b = place.get(model.members[l[l.length - 1].k].j), low = (a.z <= b.z ? a : b).id; if (Math.abs(a.z - b.z) > 0.7 * Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)) feet.set(low, [...(feet.get(low) || []), id]); }
  for (const s of model.supports) {
    const f = (i) => !!s.fix[i], all = [0, 1, 2].every(f), k = !all || s.k?.some((v) => v > 0) ? 'other' : f(3) && f(4) ? 'fixed' : !f(3) && !f(4) ? 'pinned' : 'other';
    out.supports.n[k]++; out.supports[k].push(...(at.get(s.node) || [])); out.supports.at[k].push({ node: s.node, feet: feet.get(s.node) || [] });
  }
  return out;
}

const once = (list) => [...new Set(list)];
export function assumedOf({ frame, sol = null, analysis, steel = null }) {
  const out = [], model = frame.model, E = endsOf(model, frame.parts), D = steel?.design || null, put = (key, vars, parts, change, level = '') => out.push({ key, vars, parts: once(parts), change, level }), ids = (l) => l.map((q) => q[0]);
  const node = new Map(model.nodes.map((q) => [q.id, q])), ownAt = (id) => { const q = node.get(id); return (analysis.supports || []).some((s) => Math.hypot(s.at[0] - q.x, s.at[1] - q.y, s.at[2] - q.z) <= 5); };
  for (const k of ['rigid', 'pinned', 'partly']) if (E[k].length) put(k, { n: E[k].length }, ids(E[k]), 'ends');
  for (const k of ['fixed', 'pinned', 'other']) if (E.supports.n[k]) {
    // one given at its own point does not follow the rule of the bases
    const own = E.supports.at[k].filter((q) => ownAt(q.node)), feet = own.flatMap((q) => q.feet), given = own.length === E.supports.n[k];
    put('base-' + k, { n: E.supports.n[k] }, E.supports[k], given ? 'foot' : 'bases'); if (given) Object.assign(out[out.length - 1], { feet: once(feet), more: own.some((q) => !q.feet.length) });
  }
  if (!D) put('no-check', {}, [], 'code');
  else {
    const own = Object.keys(D.overrides || {}), lean = steel.members.filter((m) => (m.partial || []).some((w) => w === 'sway' || w === 'sway-second'));
    put('k', { ky: D.ky, kz: D.kz }, [], 'k');
    if (own.length) { const parts = once(own.map((id) => partOf(model.members.find((m) => m.id === id) || { id }))); put('k-own', { n: parts.length }, parts, ''); }   // a split member's values stand at its pieces too
    if (D.braced) put('braced-' + D.braced, {}, [], 'braced');
    if (lean.length) put('sway', { n: once(lean.map((m) => m.part)).length }, lean.map((m) => m.part), 'braced', 'warn');
    put('lengths', {}, [], '');
    put(D.lbRatio === 1 ? 'lb-whole' : 'lb-share', { lb: D.lbRatio }, [], 'lb');
  }
  put(sol ? (sol.secondOrder ? 'second' : 'first') : analysis.secondOrder ? 'second' : 'first', {}, [], 'second');
  const floors = (model.diaphragms || []).length; put(floors ? 'floors' : 'no-floors', { n: floors }, [], 'floors');
  if (analysis.fem) put('pieces', { n: analysis.fem.pieces || 1 }, [], 'pieces');
  return out;
}

export const assumedTable = (lines, t, nameOf = (id) => id) => ({ title: t('frame.assume.h'), head: [t('frame.assume.col'), t('frame.rep.members')], numeric: [],
  rows: lines.map((q) => [t('frame.assume.' + q.key, q.vars), q.parts.slice(0, 12).map(nameOf).join(', ') + (q.parts.length > 12 ? ' ' + t('frame.assume.more', { n: q.parts.length - 12 }) : '')]) });

const holder = (q, t, nameOf) => (q.kind === 'member' ? nameOf(q.id) : t('frame.held.' + q.kind, { name: q.kind === 'end' ? nameOf(q.id) : '' }));
const holders = (list, t, nameOf) => { const w = once(list.map((q) => holder(q, t, nameOf))); return w.slice(0, 3).join(', ') + (w.length > 3 ? ' …' : ''); };
export const heldText = (ends, t, nameOf = (id) => id) => t('frame.held.from-to', { a: holders(ends[0], t, nameOf), b: holders(ends[1], t, nameOf) });
export const lengthText = (row, t, nameOf, len) => ({
  strong: t('frame.held.strong', { L: len(row.Lcy), held: heldText(row.strong, t, nameOf) }), weak: t('frame.held.weak', { L: len(row.Lcz), held: heldText(row.weak, t, nameOf) }), lb: t('frame.held.lb', { L: len(row.lb) }),
});
