/* SPDX-License-Identifier: Apache-2.0 */
/**
 * report-short.js — the report that an engineer can review: what went in, whole, and what came out, in the order it is looked at. Short, or Full with the forces of every member too.
 * The report the program always gave (frame-report.js reportTables) is not changed by it. DOM-free. No word here says that something is approved: what is within its capacity says so
 * only of the checks that were made.
 *
 *   reviewTables(o) → tables for frame-pdf.js with fit: true
 *     o = { frame, sol, analysis, steel, concrete, box, assumed, notes, nameOf, t, full, room, more, others, about }
 *       box: the table of boxTable; assumed: lines of assumedOf; notes: [text] what else was said of the model; room: pageRoom(paper)
 *       others: [{ name, failed }] checks that ran and whose tables only the full one has; more: those tables; about: { program, date }
 *   balanceTable(sol, t) → the loads against the reactions, case by case        reactionTables(model, sol, t) → the largest and smallest of each reaction, by what the combination is for
 *   unchecked(rows, names, t) → [[reason, members]]          plainStates(tables, t) → the same tables with the states of the members in words that approve nothing
 *   closing(t) → the line at the foot of every page
 */
import { leftTables } from './frame-leave.js';
import { KN, KNM, reportTables, reportData } from './frame-report.js';
import { assumedTable } from './frame-assumed.js';
import { designTables, deflRows, partDeflection, jointsOf } from './frame-design.js';
import { resultText } from './frame-status.js';
import { RC_WORDS } from './frame-concrete.js';
import { useOf } from './frame-made.js';
import { namer, pictures, materialTables, jointTable, memberTables, loadTables, comboTable, num } from './report-inputs.js';

const pc = (v) => (v === null || v === undefined || !Number.isFinite(v) ? '' : (Math.round(v * 1000) / 10).toFixed(1) + ' %');
export const closing = (t) => t('frame.short.closing');
const say = (text) => ({ title: '', head: [''], numeric: [], rows: [[text]] });

/** The sums of the forces, and whether they agree within 1 in 1,000 of the largest of them (or 1 N). */
export function balanceTable(sol, t) {
  const sets = Object.entries(sol.results).filter(([, R]) => R.kind === 'case' || R.kind === undefined);
  /* i18n-ignore-start: symbols and units */
  return { title: t('frame.short.balance'), head: [t('frame.rep.case'), ...['X', 'Y', 'Z'].map((d) => t('frame.short.sum-loads', { dir: d }) + ' (kN)'), ...['X', 'Y', 'Z'].map((d) => t('frame.short.sum-reactions', { dir: d }) + ' (kN)'), ''], numeric: [1, 2, 3, 4, 5, 6],
    rows: sets.map(([, R]) => { const a = [0, 1, 2].map((k) => R.applied[k]), r = [0, 1, 2].map((k) => R.reacted[k]), top = Math.max(...a.map(Math.abs), ...r.map(Math.abs)), off = Math.max(...a.map((v, k) => Math.abs(v + r[k]))); return [R.name, ...a.map(KN), ...r.map(KN), t(off <= Math.max(1, top * 1e-3) ? 'frame.short.agree' : 'frame.short.differ', { d: num(off / 1000, 3) })]; }) };
  /* i18n-ignore-end */
}

export function reactionTables(model, sol, t) {
  const kinds = [['strength', []], ['service', []], ['asd', []], ['none', []]], at = new Map(kinds), idx = sol.prep.idx;
  model.combos.forEach((c, i) => { const R = sol.results['combo:' + c.id]; if (R) (at.get(useOf(c)) || at.get('none')).push({ R, tag: 'K' + (i + 1) }); });
  if (!model.combos.length) at.get('none').push(...Object.values(sol.results).map((R) => ({ R, tag: R.name })));
  /* i18n-ignore-start: symbols and units */
  return kinds.filter(([, l]) => l.length).map(([kind, sets]) => ({ title: t('frame.short.reactions', { of: t(model.combos.length ? 'frame.short.for-' + kind : 'frame.short.for-cases') }), head: [t('frame.short.joint'), '', 'Fx (kN)', 'Fy (kN)', 'Fz (kN)', 'Mx (kN·m)', 'My (kN·m)', 'Mz (kN·m)'], numeric: [2, 3, 4, 5, 6, 7], keep: 2,
    rows: model.supports.flatMap((s) => {
      const k = idx.get(s.node), vals = [0, 1, 2, 3, 4, 5].map((d) => { let hi = null, lo = null; for (const { R, tag } of sets) { const v = R.reactions[6 * k + d]; if (!hi || v > hi.v) hi = { v, tag }; if (!lo || v < lo.v) lo = { v, tag }; } return [hi, lo]; });
      return [0, 1].map((e) => [e ? '' : s.node, t(e ? 'frame.short.least' : 'frame.short.most'), ...vals.map((v, d) => { const w = (d < 3 ? KN : KNM)(v[e].v); return /^0\.0*$/.test(w) ? w : w + ' ' + v[e].tag; })]);
    }) }));
  /* i18n-ignore-end */
}

/** Every reason why something was not checked, with the members it is about. */
export function unchecked(rows, names, t) {
  const by = new Map(), put = (code, id, pre, tq) => { const key = pre + code; if (!by.has(key)) by.set(key, { code, pre, ids: [] }); by.get(key).ids.push(names(id) + (code === 'torsion' && tq ? ' (' + num(Math.abs(tq) / 1e6, 2) + ' kN·m)' : '')); };      // i18n-ignore: a unit
  for (const r of rows) for (const code of new Set([...(r.status === 'not-checked' ? [r.why] : []), ...(r.partial || [])])) put(code, r.id, r.words || 'frame.des.why.', r.torsion);
  return [...by.values()].sort((a, b) => b.ids.length - a.ids.length).map((q) => [q.code === 'torsion' ? t('frame.short.torsion') : t(q.pre + q.code, { t: '' }), String(q.ids.length), q.ids.join(', ')]);
}

/** The tables of the checks say what a member may be called on the screen; here it is said of the checks alone, in letters that the font of a PDF has. */
export function plainStates(tables, t) {
  const by = new Map(); for (const k of ['ok', 'partial', 'fail', 'not-checked']) by.set(t('frame.des.st.' + k), t('frame.short.st.' + k));
  return tables.map((tb) => ({ ...tb, rows: tb.rows.map((r) => r.map((c) => by.get(c) ?? (typeof c === 'string' ? c.replace(/P-Δ/g, 'P-Delta').replace(/P-δ/g, 'P-delta') : c))) }));
}

function moved(model, sol, steel, names, t) {
  const joints = jointsOf(model), sets = Object.entries(sol.results), combos = sets.filter(([k]) => k.startsWith('combo:')), on = combos.length ? combos : sets, at = new Map(model.nodes.map((q) => [q.id, q]));
  /* i18n-ignore-start: symbols and units */
  const rows = on.map(([, R]) => { let best = { d: -1 }; model.nodes.forEach((nd, k) => { const u = [0, 1, 2].map((a) => R.u[6 * k + a]), d = Math.hypot(...u); if (d > best.d) best = { d, u, nd: nd.id }; }); const q = at.get(best.nd); return [R.name, best.nd + ' (' + [q.x, q.y, q.z].map((v) => num(v, 0)).join(', ') + ')', ...best.u.map((v) => v.toFixed(2)), best.d.toFixed(2)]; });
  const T = [{ title: t('frame.short.moved'), head: [t('frame.short.set'), t('frame.short.joint'), 'ux (mm)', 'uy (mm)', 'uz (mm)', t('frame.short.total-move') + ' (mm)'], numeric: [2, 3, 4, 5], rows: rows.sort((a, b) => b[5] - a[5]).slice(0, 12) }];
  const size = Math.max(...[0, 1, 2].map((a) => { const v = model.nodes.map((q) => [q.x, q.y, q.z][a]); return Math.max(...v) - Math.min(...v); })), far = rows[0]; if (Number(far?.[5]) > size / 50) T.push(say(t('frame.short.moved-much', { d: far[5], id: far[1], set: far[0] })));      // so far that forces worked out on the frame as drawn are not those of it
  if (rows.length > 12) T.push(say(t('frame.short.moved-more', { n: 12, of: rows.length })));
  const judged = steel ? deflRows(steel).filter((m) => m.defl.set) : [];
  if (judged.length) { const l = judged.sort((a, b) => b.defl.ratio - a.defl.ratio), over = l.filter((m) => m.defl.ratio > 1).length; T.push({ title: t('frame.short.bent', { lim: [...new Set(l.map((m) => m.defl.limit))].join(', L/') }), head: [t('frame.rep.member'), t('frame.des.defl') + ' (mm)', t('frame.des.limit') + ' (mm)', t('frame.short.of-limit'), t('frame.short.set')], numeric: [1, 2, 3], rows: l.slice(0, Math.max(10, over)).map((m) => [names(m.defl.part), m.defl.value.toFixed(2), (m.defl.L / m.defl.limit).toFixed(2), pc(m.defl.ratio), m.defl.name || '']) }); }
  else {
    const pieces = joints.pieces, worst = [...pieces].map(([p, list]) => { let b = { r: 0 }; for (const [k, R] of on) { const d = partDeflection(sol, k, list, joints), r = d.value / d.L; if (r > b.r) b = { r, v: d.value, L: d.L, set: R.name }; } return { p, ...b }; }).filter((q) => q.r > 1e-7).sort((a, b) => b.r - a.r).slice(0, 10);
    if (worst.length) T.push({ title: t('frame.short.bent-plain'), head: [t('frame.rep.member'), t('frame.des.defl') + ' (mm)', '', t('frame.short.set')], numeric: [1], rows: worst.map((q) => [names(q.p), q.v.toFixed(2), 'L/' + Math.round(1 / q.r), q.set]) });
  }
  for (const [, R] of on) if (R.second?.sway) { const w = on.map(([, q]) => q).filter((q) => q.second?.sway).sort((a, b) => b.second.sway.ratio - a.second.sway.ratio)[0]; T.push(say(t('frame.short.sway', { a: w.second.sway.ratio.toFixed(3), z: num(w.second.sway.z, 0), dir: w.second.sway.dir, set: w.name }))); break; }
  /* i18n-ignore-end */
  return T;
}

/** The ten members that are used most, and all that are over. */
function mostUsed(rows, names, t) {
  const on = rows.filter((r) => r.util !== null).sort((a, b) => b.util - a.util), n = Math.max(10, on.filter((r) => r.status === 'fail').length), of = (r) => (r.sets || []).find((s) => s.set === r.set)?.name || '';
  return { title: t('frame.short.used'), head: [t('frame.rep.member'), t('frame.rep.section'), t('frame.des.util'), t('frame.des.state'), t('frame.des.governs'), t('frame.des.set')], numeric: [2], rows: on.slice(0, n).map((r) => [names(r.id), r.section || '', pc(r.util), t('frame.short.st.' + r.status), resultText({ ...r, partial: [] }, t, r.checks ? { check: r.checks, why: r.words } : undefined), of(r)]) };
}

export function reviewTables(o) {
  const { frame, sol, analysis, steel = null, concrete = null, box, assumed, notes = [], nameOf, t, full = false, room, more = [], others = [], about } = o, model = frame.model;
  const ids = new Set([...frame.parts.keys(), ...(frame.left?.members || []), ...analysis.cases.flatMap((c) => c.loads.flatMap((l) => l.members || (l.member ? [l.member] : [])))]), names = namer(ids, nameOf), ctx = { frame, analysis, steel, names, t }, T = [];
  T.push({ ...box, single: true });
  if (others.length) T.push({ title: t('frame.short.others'), head: [''], numeric: [], rows: others.map((q) => [t(q.failed ? 'frame.short.other-failed' : 'frame.short.other', { name: q.name, n: q.failed || 0 }) + (full ? '' : ' ' + t('frame.short.other-where'))]) });
  T.push(...pictures(ctx, room, room.h - (box.rows.length + 3 + (others.length ? others.length + 2 : 0)) * 4.2 - 4), assumedTable(assumed, t, names));
  if (notes.length) T.push({ title: t('frame.short.notes'), head: [''], numeric: [], rows: notes.map((s) => [s]) });
  T.push(...materialTables(ctx), jointTable(ctx), ...memberTables(ctx));
  const floors = model.diaphragms || []; if (floors.length) T.push({ title: t('frame.short.floors'), head: [t('frame.eq.floor'), 'Z (mm)', t('frame.short.joints')], numeric: [1], rows: floors.map((d) => [d.name || d.id, num(model.nodes.find((q) => q.id === d.nodes?.[0])?.z ?? 0, 1), (d.nodes || []).join(', ')]) });      // i18n-ignore: a unit
  T.push(...loadTables(ctx), comboTable(ctx), balanceTable(sol, t), ...reactionTables(model, sol, t), say(t('frame.short.signs')));
  // a concrete member has its own check; the steel one says no more of it than that it is not steel
  const rc = new Map((concrete?.drawn || []).map((r) => [r.id, { ...r, words: RC_WORDS.why, checks: RC_WORDS.check }])), rows = steel ? steel.drawn.map((r) => (r.why === 'not-steel' && rc.has(r.id) ? rc.get(r.id) : r)) : [...rc.values()];
  if (rows.length) {
    T.push(mostUsed(rows, names, t));
    const left = [...(frame.left?.members.length ? [[t('frame.leave.reason'), String(frame.left.members.length), frame.left.members.map(names).join(', ')]] : []), ...unchecked(rows, names, t)]; T.push({ title: t('frame.short.left'), head: [t('frame.short.reason'), t('frame.short.how-many'), t('frame.rep.members')], numeric: [1], rows: [...left, [t('frame.box.holes'), '', t('frame.short.all')], [t('frame.box.joints'), '', t('frame.short.all')]] });
  } else T.push(say(t('frame.short.no-strength-run')));
  T.push(...leftTables(frame.left, t, names));
  if (frame.skipped?.length) T.push({ title: t('frame.short.skipped'), head: [''], numeric: [], rows: [[frame.skipped.map((q) => names(q.id)).join(', ')]] });
  T.push(...moved(model, sol, steel, names, t));
  if (full) {
    const data = reportData(model, sol), first = t('frame.rep.reactions', { set: data.sets[0]?.name }), all = reportTables(data, t, { model }), k = all.findIndex((q) => q.title === first);
    T.push(...plainStates([...all.slice(Math.max(0, k)), ...(steel ? designTables(steel, t) : []), ...more], t));
  }
  T.push({ title: t('frame.short.made'), head: [''], numeric: [], rows: [[t('frame.short.made-text', about)], [t(sol.secondOrder ? 'frame.rep.method-text-second' : 'frame.rep.method-text')], [t('frame.rep.units-text')], [closing(t)]] });
  return T;
}
