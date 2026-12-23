/* SPDX-License-Identifier: Apache-2.0 */
/**
 * splice-nc.js — NC1 files for the pieces of spliced members (the cut list's shop splices, nest-splice.js). No DOM. Millimeters.
 *
 *   splicePieces(res, taken) → [{ code, profile, material, length, count, of: [{ mark, seg, segs, at, count }] }]
 *       the different pieces to saw, numbered TR-01 on over the whole job, by profile and then the longest first; pieces of one
 *       profile, material and length share a number, whatever member they go to. `taken`: marks in use, never given to a piece
 *   memberSplices(res, marks, gap) → { gap, of: Map mark → [{ at: [mm from its start], count, total, pieces: [code], cuts: [mm] }] }
 *       for the assembly drawings: how the members of each mark are spliced, the ones alike together; total = members with the mark
 *   spliceNc(res, built, marks, { order }) → { files: [{ name, data }], pieces, skipped: [codes] }
 *   spliceTable(pieces) → rows for a CSV: what each piece is and which members it goes to
 *
 * A piece's file only saws it, square and without holes: the member is drilled, coped and cut to its end angles once it is joined
 * and straight, from the file of its own mark, so the holes on both sides of the weld line up.
 */
import { straight } from './curve.js';
import { ncRefusal, writeNc1 } from './nc1.js';
import { lenText } from './dim-style.js';
import { t } from './i18n.js';

export function splicePieces(res, taken = []) {
  const by = new Map();
  for (const g of res.groups) for (const b of g.bars) for (const c of b.cuts) {
    if (!c.of) continue;
    const length = Math.round(c.length * 10) / 10, k = [g.profile, g.material, length].join('|');
    if (!by.has(k)) by.set(k, { profile: g.profile, material: g.material, length, count: 0, uses: new Map() });
    const p = by.get(k), at = Math.round(c.at * 10) / 10, u = [c.mark, c.seg, at].join('|');
    p.count++;
    if (p.uses.has(u)) p.uses.get(u).count++; else p.uses.set(u, { mark: c.mark, seg: c.seg, segs: c.segs, at, count: 1 });
  }
  const used = new Set([...taken].map((m) => String(m).toUpperCase()));
  let n = 0;
  return [...by.values()].sort((a, b) => a.profile.localeCompare(b.profile, 'en', { numeric: true }) || a.material.localeCompare(b.material, 'en') || b.length - a.length).map(({ uses, ...p }) => {
    let code;
    do code = 'TR-' + String(++n).padStart(2, '0'); while (used.has(code));
    return { code, ...p, of: [...uses.values()].sort((a, b) => a.mark.localeCompare(b.mark, 'en', { numeric: true }) || a.seg - b.seg || a.at - b.at) };
  });
}

const takenMarks = (marks) => [...marks.parts, ...marks.assemblies].map((r) => r.mark);

export function memberSplices(res, marks, gap = 0) {
  const code = new Map(splicePieces(res, takenMarks(marks)).map((p) => [[p.profile, p.material, p.length].join('|'), p.code])), members = new Map(), of = new Map();
  res.groups.forEach((g, i) => g.bars.forEach((b) => b.cuts.forEach((c) => { if (c.of) { const k = i + '|' + c.of; (members.get(k) || members.set(k, []).get(k)).push({ ...c, g }); } })));
  for (const segs of members.values()) {
    segs.sort((a, b) => a.seg - b.seg);
    const mark = segs[0].mark, cuts = segs.map((c) => Math.round(c.length * 10) / 10), at = segs.slice(1).map((c) => Math.round(c.at * 10) / 10), list = of.get(mark) || of.set(mark, []).get(mark), same = list.find((q) => q.at.join() === at.join());
    if (same) same.count++; else list.push({ at, count: 1, total: marks.parts.find((r) => r.mark === mark)?.count || 1, cuts, pieces: segs.map((c, i) => code.get([c.g.profile, c.g.material, cuts[i]].join('|'))) });
  }
  for (const list of of.values()) list.sort((a, b) => b.count - a.count || a.at[0] - b.at[0]);
  return { gap, of };
}

export function spliceNc(res, built, marks, { order = '', write = (part, info) => (ncRefusal(part) ? null : writeNc1(part, info)) } = {}) {
  const pieces = splicePieces(res, takenMarks(marks)), files = [], skipped = [];
  const row = new Map(marks.parts.map((r) => [r.mark, r]));
  for (const p of pieces) {
    const { rolled, curve, bends, outline, ...bar } = straight(built.byId.get(row.get(p.of[0].mark).ids[0]));
    const part = { ...bar, length: p.length, holes: [], cuts: [], endCuts: null, preps: [], endBevels: null };
    const data = write(part, { order, mark: p.code, count: p.count, phase: String(part.phase || 1) });
    if (!data) { skipped.push(p.code); continue; }
    files.push({ name: p.code + '.nc1', data });
  }
  return { files, pieces, skipped };
}

export function spliceTable(pieces) {
  return [['piece', 'profile', 'material', 'length', 'count', 'goes'].map((k) => t('nest.tr.' + k)),
    ...pieces.map((p) => [p.code, p.profile, p.material, lenText(p.length), String(p.count), p.of.map((u) => t('nest.tr.use', { n: u.count, mark: u.mark, seg: u.seg, segs: u.segs })).join('; ')])];
}
