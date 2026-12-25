/* SPDX-License-Identifier: Apache-2.0 */
/**
 * bolt-alike.js — are the bolts put in at the shop the same in pieces that are otherwise equal? No DOM. For marks.js: an assembly comes with those bolts in it, so two that differ
 * in them (kind, diameter, length, grade, tightening) are two pieces and need two marks. Bolts put in on site ship loose and never tell two pieces apart (sheet-bolts.js lists them by place).
 *
 *   boltSpec(b)                         → what is asked of a bolt, as text
 *   shopBoltsOf(built, asmOf)           → Map(main part → [{ k: spec, at }]) the shop bolts each assembly holds by itself, at: where they go through it; null when all the
 *                                         model's are of one kind, so that nothing can differ (most models); all: only when there are none
 *   sameBolts(a, b)                     → are two lists of { k, at: [x, u, v] } the same bolts at the same places
 *   boltClasses(ids, placed)            → [{ ids, text }] the assemblies by their bolts, in the order given; placed(id): its bolts for each way it can lie, [[{ k, at: [x, u, v] }]]
 *   settle({ ids, kept, how, placed })  → { classes, hold } what to do with equal assemblies: hold (one mark for all, as issued) or a mark for each class.
 *                                         A mark already on a drawing whose pieces differ stays on all of them until the project says otherwise (numbering.shopBolts);
 *                                         how 'hold' (mark-rules.js): the same where none of their marks is kept. Marks issued apart stay apart
 *   drawnClass(kept, classes)           → the class of the piece a kept mark's sheet was drawn from
 */
import { boltedHoles } from './bolt-limits.js';

const NEAR = 12;   // mm: closer than any two bolts can be, wider than what a mark's tolerance lets a hole be off
export const boltSpec = (b) => [b.kind, +b.d.toFixed(2), Math.round(b.length * 10) / 10, b.grade || '', b.tight || 0].join('|');

export function shopBoltsOf(built, asmOf, all = false) {
  const kinds = new Set(); for (const b of built.bolts || []) if (b.shop) kinds.add(boltSpec(b));
  if (kinds.size < (all ? 1 : 2)) return null;
  const through = new Map(), out = new Map();
  for (const { part, bolt, at } of boltedHoles(built, (b) => !!b.shop)) { const l = through.get(bolt); if (l) l.push([part, at]); else through.set(bolt, [[part, at]]); }
  for (const [b, l] of through) {
    const home = asmOf.get(l[0][0].id); if (!home || l.some(([p]) => asmOf.get(p.id) !== home)) continue;   // it joins two pieces: neither has it alone
    (out.get(home) || out.set(home, []).get(home)).push({ k: boltSpec(b), at: [0, 1, 2].map((i) => l.reduce((s, q) => s + q[1][i], 0) / l.length) });
  }
  return out;
}

export const sameBolts = (a, b) => {
  if (a.length !== b.length) return false;
  const left = [...b];
  return a.every((p) => { const i = left.findIndex((q) => q.k === p.k && Math.hypot(...p.at.map((v, j) => v - q.at[j])) < NEAR); if (i < 0) return false; left.splice(i, 1); return true; });
};
const textOf = (ways) => ways.map((l) => JSON.stringify(l.map((b) => [b.k, ...b.at.map((v) => Math.round((v + 2.3) / 10) + 0)].join()).sort())).sort()[0];

export function boltClasses(ids, placed) {
  const out = [];
  for (const id of ids) {
    const ways = placed(id), had = out.find((c) => ways.some((l) => sameBolts(l, c.first)));
    if (had) had.ids.push(id); else out.push({ ids: [id], first: ways[0] || [], text: textOf(ways) });
  }
  return out;
}

export const drawnClass = (k, classes) => { const id = k.ids.find((q) => classes.some((c) => c.ids.includes(q))); return classes.find((c) => c.ids.includes(id)) || null; };

export function settle({ ids, kept, how, placed }) {
  const classes = boltClasses(ids, placed), spans = (k) => classes.filter((c) => k.ids.some((id) => c.ids.includes(id))).length > 1, mine = kept.filter((k) => k.id === 'asm:' + k.m && k.ids.some((id) => ids.includes(id)));
  return { classes, hold: classes.length > 1 && how !== 'split' && (mine.some(spans) || (how === 'hold' && !mine.length)) };
}
