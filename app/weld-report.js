/* SPDX-License-Identifier: Apache-2.0 */
/**
 * weld-report.js — the weld report worked out: how many meters of each weld, the metal laid down and what to buy for it. No DOM. Millimeters and kilograms, not rounded. The pages and the workbook are
 * weld-report-out.js, the window weld-report-ui.js.
 *
 *   weldReport({ state, built, marks }, filter) → R
 *     filter     { phase: n | null, mark: assembly mark | '', refs: [{ kind, id }] | null (what is picked), place: '' | 'shop' | 'field' }
 *     R.list     one record for each weld taken, in the order of the weld list: { row, mark, asm, parts, kind, dim, of, sizes (text key), thin, thick, runs, length, place, phase, filler, from, process, kg (null: not worked out) }
 *     R.total    { n, mm, kg, none: { n, mm } }     none: the welds whose metal is not worked out, which are in n and in mm and not in kg
 *     R.summary  [{ place, rows: [{ kind, dim, sizes, of, filler, …sums }], …sums }]
 *     R.fillers  [{ name, process, spec, …sums, eff, from, buy }]     buy = kg / (eff / 100)
 *     R.marks    [{ mark, main, pieces, rows: [{ place, kind, dim, sizes, of, filler, …sums, one: { mm, kg } or null }], …sums, one }]     one: a piece's, null when the pieces of the mark differ
 *     R.phases   [{ n, name, shop: sums, field: sums, …sums }]
 *     R.missing  { size: [rec], filler: [rec], metal: [rec], bare: [{ id, mark, asm, holes }], spots }
 *     R.told     [{ code, filler, a?, b?, n, marks }]     what does not go together (weld-filler.js fillerWarnings); R.unread: { n, fillers: [names] } the welds with a filler nothing was checked of
 * Everything is added up from R.list, so the summary, the marks and the phases come to the same.
 */
import { weldRows, weldSource, moreOf } from './weld-list.js';
import { USUAL, processOf, efficiencyOf, fillerWarnings } from './weld-filler.js';

const zero = () => ({ n: 0, mm: 0, kg: 0, none: { n: 0, mm: 0 } });
function put(s, r) { s.n++; s.mm += r.length; if (r.kg === null) { s.none.n++; s.none.mm += r.length; } else s.kg += r.kg; return s; }
const group = (list, keyOf, make) => { const by = new Map(); for (const r of list) { const k = keyOf(r); let g = by.get(k); if (!g) by.set(k, g = { ...make(r), ...zero(), list: [] }); put(g, r); g.list.push(r); } return [...by.values()]; };
const KIND = ['fillet', 'pjp', 'cjp', 'flare', 'plug'], rank = (k) => (KIND.indexOf(k) + 1 || 9), natural = new Intl.Collator('en', { numeric: true }).compare;
const like = (r) => [r.kind, r.sizes, r.filler].join('\u0001'), head = (r) => ({ kind: r.kind, dim: r.dim, sizes: r.sizes, of: r.of, filler: r.filler }), order = (a, b) => rank(a.kind) - rank(b.kind) || (a.dim ?? 1e9) - (b.dim ?? 1e9) || natural(a.filler, b.filler) || natural(a.sizes, b.sizes);
const PLACES = ['shop', 'field'], alike = (l) => l.every((v) => Math.abs(v - l[0]) < 0.5);

/** Which assemblies, joints and welds the things picked stand for. */
function pickedOf({ built, marks }, refs) {
  const asm = new Set(), conn = new Set(), hand = new Set(), of = new Set();
  for (const r of refs) { if (r.kind === 'conn') conn.add(r.id); else if (r.kind === 'weld') hand.add(r.id); else of.add(r.id); }
  for (const p of built.parts) if (of.has(p.id) || (p.member && of.has(p.member)) || (p.stair && of.has(p.stair)) || (p.plant && of.has(p.plant))) asm.add(marks.asmOf.get(p.id));
  return { asm, takes: (w) => (w.hand && hand.has(w.hand)) || (w.conn && conn.has(w.conn)) || w.between.some((id) => asm.has(marks.asmOf.get(id))) };
}

/** What does not go together, of some welds: list [{ weld, kind, filler, mark }] → { told, unread } as in the report. */
export function tellFillers({ state, built }, list) {
  const told = new Map(), unread = { n: 0, fillers: new Set() }, conns = new Map(state.connections.map((c) => [c.id, c]));
  for (const r of list) {
    if (!r.filler) continue; const D = r.weld.conn && conns.get(r.weld.conn)?.design, fexx = D && (D.fexx || D.cases?.length) ? D.fexx || 482.63 : 0;   // what the check of the joint takes when nothing else was said
    const W = fillerWarnings(r.filler, { kind: r.kind, fexx, parts: r.weld.between.map((id) => built.byId.get(id)).map((p) => ({ material: p?.material, t: p?.profile.tf || p?.profile.t || 0 })) });
    if (!W.checked) { unread.n++; unread.fillers.add(r.filler); }
    for (const x of W.list) { const k = [x.code, r.filler, x.a && Math.round(x.a), x.b && Math.round(x.b)].join('|'), q = told.get(k) || told.set(k, { ...x, filler: r.filler, n: 0, marks: new Set() }).get(k); q.n++; if (r.mark) q.marks.add(r.mark); }
  }
  return { told: [...told.values()].map((q) => ({ ...q, marks: [...q.marks].sort(natural) })), unread: { n: unread.n, fillers: [...unread.fillers].sort(natural) } };
}

export function weldReport(ctx, { phase = null, mark = '', refs = null, place = '' } = {}) {
  const { state, built, marks } = ctx, P = refs && pickedOf(ctx, refs), list = []; let spots = 0;
  for (const row of weldRows(state, built, marks)) {
    const { weld: w, on } = weldSource(row), m = moreOf(row), asm = marks.asmOf.get(on) || '';
    if ((phase !== null && m.phase !== phase) || (mark && row.mark !== mark)) continue;
    if (!w) { if (!P || P.asm.has(asm)) spots++; continue; }
    if ((place && m.field !== place) || (P && !P.takes(w))) continue;
    list.push({ row, weld: w, on, mark: row.mark, asm, parts: row.parts, kind: row.kind, dim: m.dim, of: m.of, sizes: m.parts ? m.parts.map((q) => q.t).join('/') : m.dim === null ? '' : String(Math.round(m.dim * 1000) / 1000), ...(m.parts ? { walls: m.parts.map((q) => q.t) } : {}),
      thin: m.thin, thick: m.thick, runs: m.runs, length: row.length, place: m.field, phase: m.phase, filler: m.filler, from: m.from, process: m.process, kg: typeof row.kg === 'number' ? row.kg : null });
  }
  const total = list.reduce(put, zero());
  const summary = PLACES.flatMap((p) => { const l = list.filter((r) => r.place === p); return l.length ? [{ place: p, rows: group(l, like, head).sort(order), ...l.reduce(put, zero()) }] : []; });
  const fillers = group(list, (r) => r.filler, (r) => ({ name: r.filler, process: processOf(r.filler), spec: USUAL.find((u) => u.name === r.filler)?.spec || '' })).map((g) => { const e = efficiencyOf(state, g.name); return { ...g, eff: e.v, from: e.from, buy: g.kg / (e.v / 100) }; }).sort((a, b) => !a.name - !b.name || natural(a.name, b.name));

  // ---- by assembly mark: each piece of a mark beside the others
  const mains = new Map(); for (const [id, asm] of marks.asmOf) { if (id !== asm) continue; const k = marks.asmMark.get(asm) || '', p = built.byId.get(asm); if ((mark && k !== mark) || !p) continue; if (!mains.has(k)) mains.set(k, []); mains.get(k).push(p); }
  const inPhase = new Set(list.map((r) => r.asm));
  const byMark = group(list, (r) => r.mark, (r) => ({ mark: r.mark })).map((g) => {
    const ids = (mains.get(g.mark) || []).filter((p) => inPhase.has(p.id) || (!P && (phase === null || (p.phase || 1) === phase))).map((p) => p.id), n = ids.length, oneOf = (l) => { const mm = new Map(ids.map((id) => [id, 0])), kg = new Map(mm); for (const r of l) { mm.set(r.asm, (mm.get(r.asm) || 0) + r.length); kg.set(r.asm, (kg.get(r.asm) || 0) + (r.kg || 0)); } return alike([...mm.values()]) && alike([...kg.values()].map((v) => v * 1000)) ? { mm: [...mm.values()][0], kg: [...kg.values()][0] } : null; };
    const rows = PLACES.flatMap((p) => group(g.list.filter((r) => r.place === p), like, (r) => ({ place: p, ...head(r) })).sort(order)).map((q) => ({ ...q, one: oneOf(q.list) }));
    return { ...g, main: built.byId.get(ids[0])?.profileName || '', pieces: n, rows, one: oneOf(g.list) };
  }).sort((a, b) => natural(a.mark, b.mark));

  const names = new Map((state.phases || []).map((p) => [p.n, p.name || '']));
  const phases = group(list, (r) => r.phase, (r) => ({ n0: r.phase })).map((g) => ({ ...g, phase: g.n0, name: names.get(g.n0) || '', ...Object.fromEntries(PLACES.map((p) => [p, g.list.filter((r) => r.place === p).reduce(put, zero())])) })).sort((a, b) => a.phase - b.phase);

  // ---- what is missing, and what does not go together
  const held = new Set(built.welds.flatMap((w) => w.between));
  const bare = place === 'field' ? [] : built.parts.filter((p) => p.attachTo && !held.has(p.id) && (phase === null || (p.phase || 1) === phase) && (!mark || marks.asmMark.get(marks.asmOf.get(p.id)) === mark) && (!P || P.asm.has(marks.asmOf.get(p.id)))).map((p) => ({ id: p.id, mark: marks.partMark.get(p.id) || '', asm: marks.asmMark.get(marks.asmOf.get(p.id)) || '', holes: !!p.holes?.length }));
  const { told, unread } = tellFillers(ctx, list);
  return { filter: { phase, mark, refs, place }, list, total, summary, fillers, marks: byMark, phases,
    missing: { size: list.filter((r) => r.dim === null), filler: list.filter((r) => !r.filler), metal: list.filter((r) => r.kg === null), bare, spots }, told, unread };
}
