/* SPDX-License-Identifier: Apache-2.0 */
/**
 * frame-box.js — what an analysis and its checks leave out, said before any result: the box over the results, the first lines of the report and of the tables. DOM-free.
 * It never says that a frame is good: the holes and the connections are not looked at here, so it is never complete.
 *
 *   boxOf({ frame, sol, steel, concrete, cases, combos, code }) → [{ key, vars, level: 'head' | 'gap' | 'over' | 'none-over' }]     key: words frame.box.<key>
 *     frame, sol      the solved frame ({ model, parts, skipped })        steel, concrete: results of checkFrame and checkRcFrame, or null while they have not run
 *     cases, combos   those of the project       ends: looseEnds of the frame, len: mm → text       stop: why the checks do not run (frame-stop.js), in words
 *   boxTexts(box, t, nameOf) → [text] (names of members put in)           boxTable(box, t, nameOf) → a table for the report
 *   together(steel, concrete) → [row]                                     each drawn member once, from the check it belongs to
 *   unusedCases(cases, combos) → { none: [names], weak: [names] }         loaded cases that no combination has, and those that no strength combination has
 */
import { crossings } from './frame-cross.js';
import { countsOf } from './frame-status.js';
import { useOf } from './frame-made.js';
import { leftSums } from './frame-leave.js';

const loaded = (c) => !!c.selfWeight || c.loads.some((l) => ['w', 'P', 'p', 'w2'].some((k) => l[k]) || (Array.isArray(l.F) ? l.F.some((v) => v) : l.F));
export function unusedCases(cases, combos) {
  const inOne = (list) => new Set(list.flatMap((c) => c.factors.filter((f) => f.f).map((f) => f.case))), any = inOne(combos), strong = inOne(combos.filter((c) => useOf(c) === 'strength'));
  const on = cases.filter(loaded), names = (l) => l.map((c) => c.name || c.id);
  return { none: names(on.filter((c) => !any.has(c.id))), weak: names(on.filter((c) => any.has(c.id) && !strong.has(c.id))) };
}

/** Each drawn member once: the steel check's row, or the concrete one's for a member that is concrete. */
export function together(steel, concrete) {
  if (!steel) return concrete?.drawn || null;
  const rc = new Map((concrete?.drawn || []).map((r) => [r.id, r]));
  return steel.drawn.map((r) => (r.status === 'not-checked' && r.why === 'not-steel' && rc.has(r.id) ? rc.get(r.id) : r));
}

const crossed = new WeakMap();   // a frame's model → its crossings: the panel is drawn again at every touch
const crossOf = (model) => { if (!crossed.has(model)) crossed.set(model, crossings(model)); return crossed.get(model); };

export function boxOf({ ends = [], len = String, stop = '', frame, sol = null, steel = null, concrete = null, cases = frame.model.cases, combos = frame.model.combos }) {
  const out = [], put = (key, vars = {}, level = 'gap') => out.push({ key, vars, level }), rows = together(steel, concrete), out_ = frame.left?.members.length || 0;
  put('head', {}, 'head');
  if (stop) put('stop', { text: stop });
  if (sol?.warnings?.some((w) => w.code === 'second-order-plates')) put('second-not-done');
  if (rows) {
    const n = countsOf(rows);
    put(n.notChecked || out_ ? 'members' : 'members-all', { n: n.checked, of: rows.length + out_, skip: n.notChecked + out_ });      // those left out count among the not checked
    if (n.partial) put('partly', { n: n.partial });
  } else put('no-check', { n: frame.parts.size + out_ });
  if (out_) { put('left', { n: out_, ids: frame.left.members }); if (frame.left.sums.length || frame.left.supports.length) put('left-with', { sums: frame.left.sums, supports: frame.left.supports.length }); }
  if (frame.skipped?.length) put('left-out', { n: frame.skipped.length });
  const lone = unusedCases(cases, combos);
  if (lone.none.length) put('no-combo', { n: lone.none.length, list: lone.none.slice(0, 6).join(', ') + (lone.none.length > 6 ? ' …' : '') });
  if (steel && lone.weak.length) put('no-strength', { n: lone.weak.length, list: lone.weak.slice(0, 6).join(', ') + (lone.weak.length > 6 ? ' …' : '') });
  const x = crossOf(frame.model);
  for (const q of x.slice(0, 5)) put('cross', { a: q.a, b: q.b });
  if (x.length > 5) put('cross-more', { n: x.length - 5 });
  const short = ends.filter((q) => q.gap !== null && q.gap <= 1000);          // one that ends far from everything may be meant to
  if (short.length) put('loose', { n: short.length, d: len(short[0].gap) });
  put('holes'); put('joints');
  if (rows) { const bad = countsOf(rows).failed; if (bad) put('over', { n: bad }, 'over'); else if (countsOf(rows).checked) put('none-over', {}, 'none-over'); }
  return out;
}

const some = (ids, nameOf) => ids.slice(0, 8).map(nameOf).join(', ') + (ids.length > 8 ? ' …' : '');
const withLeft = (q, t) => ({ list: [...leftSums(q, t), ...(q.supports ? [t('frame.leave.n-supports', { n: q.supports })] : [])].join('; ') });
export const boxTexts = (box, t, nameOf = (id) => id) => box.map((q) => t('frame.box.' + q.key, { ...q.vars, ...(q.vars.ids ? { list: some(q.vars.ids, nameOf) } : q.vars.sums ? withLeft(q.vars, t) : {}), ...(q.vars.a ? { a: nameOf(q.vars.a), b: nameOf(q.vars.b) } : {}) }));
export function boxTable(box, t, nameOf) {
  const [title, ...rest] = boxTexts(box, t, nameOf);
  return { title, head: [t('frame.box.col')], numeric: [], rows: rest.map((s) => [s]) };
}
