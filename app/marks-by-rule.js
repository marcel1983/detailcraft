/* SPDX-License-Identifier: Apache-2.0 */
/**
 * marks-by-rule.js — how marks.js numbers a model whose project has mark rules (mark-rules.js). No DOM. marks.js hands over how it looks at parts and
 * assemblies, and the lists to fill (partMark, asmMark, partRows, asmRows, forms).
 *
 * 1. A piece with a kept mark that is still as it was keeps it, whatever the rules say now; a piece that is its equal by the rules gets the same.
 * 2. The others are put together by the rules: the same series (its prefix and first number) and equal in all that counts.
 * 3. A kept mark whose pieces were all changed stays with them (kept-marks.js), as without rules.
 * 4. What is left gets the numbers of its series, in the order the rules say, round every mark that is taken. Marks of parts differ in more than upper and lower case,
 *    so do those of assemblies; a part and an assembly only have the very same mark when the part is the assembly's main part and the rules say so (main).
 *
 *   markByRules(what marks.js gives) → byRule: {
 *     kindOf(of, id)    the kind of a piece, 'part' or 'asm' (its main part), as mark-rules.js KINDS
 *     others(of, mark)  the prints of the forms that have the mark beside the first one's
 *     no                Map(main part → its number among those with its mark) or null · posOf(id) → 'B5/2', or its assembly's mark
 *     loc               say where the pieces go on the drawings
 *     mixed             Map('part:' | 'asm:' + mark → { grade | camber | finish: [[what, how many]] }) of marks whose pieces are not all alike in it
 *     asRow(part)       the part with every grade its mark has, for a list or a file that stands for all of them
 *     byGrade(row)      the row of marks.parts as one row for each grade its pieces have
 *     used              Map('part' | 'asm' + '|' + the series' place → { marks, pieces, last (the highest number given), next }) }
 */
import { claimKept, printOf } from './kept-marks.js';
import { KINDS } from './mark-rules.js';
import { drawnClass } from './bolt-alike.js';

const natural = (a, b) => a.localeCompare(b, 'en', { numeric: true });
const group = (m, k, make) => { let v = m.get(k); if (!v) m.set(k, v = make()); return v; };

export function markByRules(C) {
  const { R, sent, pins, lateLast, allKept, built, kept, phased, ph, pre0, isMain, mt, fam, alike, ownSig, formOfPart, formOfAsm, formByParts, newRow, bySize, partRow, asmRow, forms, partMark, asmMark, partRows, asmRows, byBolts, unlike: boltsDiffer } = C;
  const S_ASM = sent?.names.asm || [], S_PART = sent?.names.part || [];   // every mark that was sent, once
  const { parts, byId } = built, at = new Map(parts.map((p, i) => [p.id, i])), kindOf = (of, id) => (of === 'part' ? mt : fam)(byId.get(id));
  const mine = { part: kept.filter((k) => k.id === 'part:' + k.m), asm: kept.filter((k) => k.id === 'asm:' + k.m) };
  /** Piece → the kept mark it had and still is as it was; is(p) → the prints of what it is. */
  const heldBy = (of, is) => {
    const out = new Map(pins?.[of].at);   // sent to production: its mark, whatever it is now
    for (const k of mine[of]) { const was = new Set([k.s, ...(k.o || [])]); for (const id of k.ids) { const p = byId.get(id); if (p && !out.has(id) && (of === 'part' || isMain(p)) && kindOf(of, id) === (k.f || kindOf(of, id)) && is(p).some((s) => was.has(s))) out.set(id, k.m); } }
    return out;
  };
  /** The mark kept for pieces that are equal by the rules: the first of them. */
  const homes = (held, base, of) => { const out = new Map(); for (const [id, m] of held) { if (pins?.[of].at.has(id) && (pins[of].closed(m) || (of === 'part' && R.main && isMain(byId.get(id)) && pins.asm.closed(pins.asm.at.get(id))))) continue; const b = base.get(id), had = out.get(b); if (!had || natural(m, had) < 0) out.set(b, m); } return out; };
  const claims = (of, rows, prints) => {
    if (!mine[of].length) return;
    const gone = new Set(rows.filter((g) => g.mark).map((g) => g.mark)), as = new Map(rows.filter((g) => !g.mark).map((g) => [{ prints: prints(g), ids: g.ids, phase: g.first.phase || 1, letters: R.letters(of, g.kind), kind: g.kind }, g]));
    for (const [q, m] of claimKept([...as.keys()], mine[of].filter((k) => !gone.has(k.m)), of, { phased }).marks) as.get(q).mark = m;
  };
  /** What is equal to a sent piece and was not sent gets its number after all the others. */
  const last = (of, rows) => (pins ? lateLast(of, rows) : rows);
  const inOrder = (rows) => { if (R.order) for (const g of rows) g.spot = g.ids.map((id) => R.spot(byId.get(id))).reduce((a, b) => (R.cmp(b, a) < 0 ? b : a)); return rows.sort((a, b) => ph(a.first) - ph(b.first) || a.ser.i - b.ser.i || (R.order ? R.cmp(a.spot, b.spot) : 0) || (a.tie && b.tie ? natural(a.tie, b.tie) : 0) || bySize(a, b)); };   // tie: assemblies of one series go by their main parts' marks
  const counts = new Map(), used = new Map();
  /** The next number of the row's series that nobody has. taken: in lower case; not: as written. */
  const give = (of, g, taken, not) => {
    const key = of + '|' + ph(g.first) + '|' + g.ser.key, pre = pre0(g.first) + g.ser.pre; let n = counts.get(key) ?? g.ser.start - 1, m;
    do m = pre + R.num(++n); while (taken.has(m.toLowerCase()) || not.has(m));
    counts.set(key, n); g.n = n;
    return m;
  };
  const count = (of, g) => { const u = group(used, of + '|' + g.ser.i, () => ({ marks: 0, pieces: 0, last: 0, ser: g.ser })); u.marks++; u.pieces += g.ids.length; u.last = Math.max(u.last, g.n || 0); };
  const listed = (rows) => rows.sort((a, b) => ph(a.first) - ph(b.first) || a.ser.i - b.ser.i || natural(a.mark, b.mark));

  // ---- parts ----
  const held = heldBy('part', (p) => [printOf(ownSig.get(p.id))]), base = new Map(), sers = new Map(), key = new Map();
  for (const p of parts) { const s = R.series('part', p, mt(p)); sers.set(p.id, s); base.set(p.id, [ph(p), s.key, formOfPart(alike(p))].join('|')); }
  const home = homes(held, base, 'part'), groups = new Map();
  for (const p of parts) {
    const m = held.get(p.id), k = m || home.get(base.get(p.id)), own = R.main && isMain(p) && !m;   // own: it takes its assembly's mark, further down
    key.set(p.id, k ? 'K|' + k : base.get(p.id));
    group(groups, (own ? 'M|' : '') + key.get(p.id), () => ({ ...newRow(p, formOfPart(alike(p))), ser: sers.get(p.id), kind: mt(p), own, mark: own ? null : k || null })).ids.push(p.id);
  }
  const rows = [...groups.values()], prints = (g) => [...new Set(g.ids.map((id) => printOf(ownSig.get(id))))];
  claims('part', rows, prints);
  const taken = new Set([...mine.part.map((k) => k.m.toLowerCase()), ...(sent?.taken.part || [])]), keptAsm = new Set([...mine.asm.map((k) => k.m), ...S_ASM]);
  for (const g of last('part', inOrder(rows))) {
    if (!g.mark && g.own) continue;
    if (!g.mark) g.mark = give('part', g, taken, keptAsm);
    taken.add(g.mark.toLowerCase());
    for (const id of g.ids) partMark.set(id, g.mark);
  }

  // ---- assemblies: their parts called by their marks, or, a main part that is still without one, by what it is ----
  const name = (id) => partMark.get(id) ?? key.get(id), mains = parts.filter(isMain);
  const heldAsm = heldBy('asm', (p) => { const f = formOfAsm(p, (id) => partMark.get(id) ?? ''); return [printOf(formByParts(p)), printOf(f.best), printOf(f.plain)]; });
  const abase = new Map(), asers = new Map(), agroups = new Map();
  for (const p of mains) { const s = R.series('asm', p, fam(p)); asers.set(p.id, s); abase.set(p.id, [ph(p), s.key, fam(p), formOfAsm(p, name, alike).best].join('|')); }
  const together = [];
  if (byBolts) {   // equal by the rules with other bolts put in at the shop: a mark each, or one as issued (bolt-alike.js)
    const same = new Map(); for (const p of mains) group(same, abase.get(p.id), () => []).push(p.id);
    for (const ids of same.values()) {
      const q = byBolts(ids, name, alike); if (!q || q.classes.length < 2) continue;
      if (q.hold) { together.push(q.classes); continue; }
      for (const c of q.classes) for (const id of c.ids) abase.set(id, abase.get(id) + '|bolts ' + c.text);
      for (const k of mine.asm) { const c = drawnClass(k, q.classes); if (c) for (const id of ids) if (heldAsm.get(id) === k.m && !c.ids.includes(id)) heldAsm.delete(id); }
    }
  }
  const ahome = homes(heldAsm, abase, 'asm');
  for (const p of mains) {
    const m = heldAsm.get(p.id) || ahome.get(abase.get(p.id));
    group(agroups, m ? 'K|' + m : abase.get(p.id), () => ({ ...newRow(p, abase.get(p.id)), mtype: fam(p), main: p, ser: asers.get(p.id), kind: fam(p), mark: m || null })).ids.push(p.id);
  }
  const arows = [...agroups.values()];
  claims('asm', arows, (g) => [...new Set(g.ids.flatMap((id) => { const p = byId.get(id), f = formOfAsm(p, (q) => partMark.get(q) ?? ''); return [printOf(formByParts(p)), printOf(f.best), printOf(f.plain)]; }))]);
  const partNames = new Set([...partMark.values(), ...mine.part.map((k) => k.m), ...S_PART]), atTaken = new Set([...keptAsm, ...(sent?.taken.asm || [])].map((m) => m.toLowerCase()));
  const both = R.main ? new Set([...partNames].map((m) => m.toLowerCase())) : null;   // then a main part gets it too: it may not be a part's in any case
  for (const g of arows) { const k = KINDS.indexOf(g.kind), m = partMark.get(g.main.id); if (m) g.tie = k + ' ' + m; }
  for (const g of last('asm', inOrder(arows))) {
    const m = R.main && !g.mark ? g.ids.map((id) => partMark.get(id)).find(Boolean) : null;
    if (m && !atTaken.has(m.toLowerCase())) g.mark = m;
    if (!g.mark) g.mark = give('asm', g, both ? { has: (x) => both.has(x) || atTaken.has(x) } : atTaken, partNames);
    atTaken.add(g.mark.toLowerCase());
    for (const id of g.ids) asmMark.set(id, g.mark);
  }

  for (const classes of together) for (const m of new Set(classes.flatMap((c) => c.ids.map((id) => asmMark.get(id))))) { const own = classes.map((c) => ({ ids: c.ids.filter((id) => asmMark.get(id) === m) })).filter((c) => c.ids.length); if (own.length > 1) boltsDiffer.push({ mark: m, classes: own }); }

  // ---- main parts with their assembly's mark ----
  let all = rows.filter((g) => g.mark);
  if (R.main) {
    const by = new Map(all.map((g) => [g.mark, g])), low = new Set([...by.keys()].map((m) => m.toLowerCase()));
    for (const a of listed(arows)) {
      const open = a.ids.filter((id) => !partMark.has(id)); if (!open.length) continue;
      const m0 = a.ids.map((id) => partMark.get(id)).find(Boolean), clash = !m0 && low.has(a.mark.toLowerCase()), p = byId.get(open[0]);   // clash: another part was issued with the assembly's kept mark
      const g = by.get(m0) || { ...newRow(p, formOfPart(alike(p))), ser: a.ser, kind: mt(p), mark: null, first: p };
      if (!by.has(m0)) { g.mark = clash ? give('part', { ...g, ser: sers.get(p.id) }, taken, new Set([...keptAsm, ...asmMark.values()])) : a.mark; by.set(g.mark, g); low.add(g.mark.toLowerCase()); taken.add(g.mark.toLowerCase()); all.push(g); }
      for (const id of open) { g.ids.push(id); partMark.set(id, g.mark); }
    }
  }

  // ---- the lists ----
  // a mark kept from rules that were looser can hold unlike pieces under any rules, also where everything counts now: they are always looked at. Said alike: as marks.js partSig compares them
  const mixed = new Map(), rowOf = new Map(), alikeSaid = (v) => (typeof v === 'string' ? v.toUpperCase().replace(/\s+/g, ' ') : v), tally = (ids, of) => { const m = new Map(); for (const id of ids) { const v = of(byId.get(id)), k = alikeSaid(v), had = m.get(k); if (had) had[1]++; else m.set(k, [v, 1]); } return [...m.values()].sort((a, b) => b[1] - a[1] || natural(String(a[0]), String(b[0]))); };
  const unlike = (g) => { const out = {}; for (const [k, of] of [['grade', (p) => p.material], ['camber', (p) => Math.round((p.camber?.c || 0) * 10) / 10], ['finish', (p) => p.finish || '']]) { const t = tally(g.ids, of); if (t.length > 1) out[k] = t; } return Object.keys(out).length ? out : null; };
  const inBuild = (g) => { g.ids.sort((a, b) => at.get(a) - at.get(b)); g.first = byId.get(g.ids[0]); };
  for (const g of listed(all)) {
    inBuild(g);
    const p = g.first, m = unlike(g);
    Object.assign(g, { weight: p.weight, material: m?.grade ? m.grade.map((q) => q[0]).join(' / ') : p.material, camber: p.camber?.c || 0 });
    if (m) mixed.set('part:' + g.mark, m);
    forms.set('part:' + g.mark, ownSig.get(p.id));
    const row = partRow(g); partRows.push(row); count('part', g);
    if (m?.grade) for (const id of g.ids) rowOf.set(id, row);
  }
  const no = R.pos ? new Map() : null;
  for (const g of listed(arows)) {
    inBuild(g); g.main = g.first;
    forms.set('asm:' + g.mark, formByParts(g.main));
    const m = unlike(g); if (m) mixed.set('asm:' + g.mark, m);
    asmRows.push(asmRow(g, partMark.get(g.main.id))); count('asm', g);
    if (!no) continue;
    const k = (allKept || kept).find((q) => q.id === 'asm:' + g.mark && q.n), had = new Map([...(k ? k.ids.map((id, i) => [id, k.n[i]]) : []), ...g.ids.filter((id) => sent?.no.has(id)).map((id) => [id, sent.no.get(id)])]), here = g.ids.filter((id) => had.has(id)); let n = Math.max(0, ...had.values());
    for (const id of here) no.set(id, had.get(id));
    for (const id of g.ids.filter((q) => !had.has(q)).sort((a, b) => R.bySpot(byId.get(a), byId.get(b)) || at.get(a) - at.get(b))) no.set(id, ++n);
  }
  const rowAt = { part: new Map(partRows.map((r) => [r.mark, r])), asm: new Map(asmRows.map((r) => [r.mark, r])) };
  const others = (of, mark) => { const row = rowAt[of]?.get(mark); if (!row) return []; const [, ...more] = new Set(row.ids.map((id) => (of === 'part' ? ownSig.get(id) : formByParts(byId.get(id))))); return more.map(printOf); };
  const posOf = (id) => { const m = asmMark.get(id); return m && no?.has(id) ? m + '/' + no.get(id) : m; };
  return { kindOf, others, no, posOf, loc: R.loc, mixed, used, byGrade: (row) => { const m = mixed.get('part:' + row.mark)?.grade; return m ? m.map(([material, count]) => ({ ...row, material, count, ids: row.ids.filter((id) => alikeSaid(byId.get(id).material) === alikeSaid(material)) })) : [row]; }, asRow: (p) => { const r = rowOf.get(p.id); return r ? { ...p, material: r.material } : p; } };
}
