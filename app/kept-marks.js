/* SPDX-License-Identifier: Apache-2.0 */
/**
 * kept-marks.js — marks that no longer change, because a drawing that shows them was issued. No DOM.
 *
 * The model stores them: state.keptMarks = [{ id, m, p, s, ids }]
 *   id   'part:b1' | 'asm:B1' | 'foot:F1' | 'cover:RS1' (what the mark names, and the mark; the last is a sheet of a roof or a wall, cover/marks.js);  m the mark;  p the phase it was kept in
 *   s    a fingerprint of the piece's form (marks.js), so the same piece gets the same mark wherever it stands
 *   f    the kind of piece (mark-rules.js KINDS), n: the position numbers of ids, B5/1 …, o: the other forms the mark was given to: only where the project has mark rules
 *   ids  the parts (an assembly's main parts, the footings) that had the mark
 *
 *   claimKept(groups, kept, kind, { phased }) → { marks: Map(group → mark), taken: Set(marks) }
 *     groups  [{ print, old, ids, phase, letters }], each a kind of piece that needs one mark; old: the print of an assembly's form without
 *             its welds, which a mark was kept by before they counted (null = the same); several where the main repository kept it by forms of its own (marks.js)
 *             prints: every form in the group, where the rules count several as one; kind: what it is, for a kept mark that says it (f)
 *     1. A group with the form a mark was kept for has that mark.
 *     2. A mark whose form is gone from the model stays with the parts that had it, when they were all changed: that is a
 *        revision of the same drawing. When they became different pieces, the largest group keeps it.
 *     Any other group takes a number nobody has: `taken` has every kept mark, also those of pieces that are gone.
 *   keptFrom(marks, footings, sheets) → the records for what these sheets show (drawings.js sheets; null = the whole model)
 */
import { crc32 } from './zip.js';
import { RULE_MARK_RE } from './numbering.js';
import { KINDS } from './mark-rules.js';
import { placesForm } from './foot-rec.js';

const hex = (s) => crc32(new TextEncoder().encode(s)).toString(16).toUpperCase().padStart(8, '0');
/** 16 hex digits for a form: short in the file, and two forms by chance alike are as good as impossible. */
export const printOf = (form) => hex(form) + hex('mark ' + [...form].reverse().join(''));
/** Is this a mark with these letters? The letters may end in a digit themselves (a scheme's prefix), so they are not read off the mark. */
const hasLetters = (mark, letters) => { const m = mark.replace(/^\d+-/, ''); return (Array.isArray(letters) ? letters : [letters]).some((l) => m.startsWith(l) && /^\d+$/.test(m.slice(l.length))); };
/** May a piece of this group have the mark: is it still the same kind of piece? */
const fits = (k, g) => (k.f && g.kind ? k.f === g.kind : hasLetters(k.m, g.letters));

export function claimKept(groups, kept, kind, { phased = false } = {}) {
  const marks = new Map(), list = (kept || []).filter((k) => k.id === kind + ':' + k.m), taken = new Set(list.map((k) => k.m));
  if (!list.length) return { marks, taken };
  const of = new Map();   // part id → its group
  for (const g of groups) for (const id of g.ids) of.set(id, g);
  const shared = (k) => { const n = new Map(); for (const id of k.ids) { const g = of.get(id); if (g && fits(k, g)) n.set(g, (n.get(g) || 0) + 1); } return n; };
  const by = new Map();
  for (const g of groups) for (const s of [...(g.prints || [g.print]), ...[].concat(g.old || [])]) (by.get(s) || by.set(s, []).get(s)).push(g);
  let left = list.map((k) => [k, shared(k)]);
  const drawn = (k, g) => (of.get(k.ids[0]) === g ? 1 : 0);   // the piece its sheet was drawn from, where as many went each way
  for (const old of [false, true]) left = left.filter(([k, n]) => {   // the whole form first, then the one of a mark kept before welds counted
    const g = (by.get(k.s) || []).filter((x) => (x.prints ? x.prints.includes(k.s) : x.print === k.s) !== old && !marks.has(x) && fits(k, x) && (!phased || x.phase === k.p || n.has(x)))
      .sort((a, b) => (n.get(b) || 0) - (n.get(a) || 0) || drawn(k, b) - drawn(k, a) || a.phase - b.phase)[0];
    if (g) marks.set(g, k.m);
    return !g;
  });
  const pairs = left.flatMap(([k, n]) => [...n].map(([g, c]) => ({ k, g, c }))).sort((a, b) => b.c - a.c || drawn(b.k, b.g) - drawn(a.k, a.g) || a.k.m.localeCompare(b.k.m, 'en', { numeric: true }));
  const done = new Set();
  for (const { k, g } of pairs) if (!done.has(k) && !marks.has(g)) { marks.set(g, k.m); done.add(k); }
  return { marks, taken };
}

export function keptFrom(marks, footings, sheets = null) {
  let parts = null, feet = null;
  if (sheets) {
    const asm = new Set(), byMark = new Map(marks.assemblies.map((a) => [a.mark, a]));
    feet = new Set(); parts = new Set();
    for (const sh of sheets) {
      for (const key of Object.keys(sh.prints || {})) {
        if (key.startsWith('note:')) continue;   // a person's note: no mark
        const id = key.slice(key.indexOf(':') + 1);
        if (key.startsWith('footing:')) feet.add(marks.footingMark?.get(id)); else asm.add(marks.asmMark.get(marks.asmOf.get(id)));
      }
      for (const m of sh.partMarks || []) parts.add(m);   // a part drawing keeps its own part's mark (shop.js)
      for (const d of sh.field || []) for (const p of d.places) for (const m of [p.a, p.b]) if (byMark.has(m)) asm.add(m);   // a detail names the other places it stands for
      for (const m of sh.partMarks || []) parts.add(m);   // a part drawing keeps its own part's mark (shop.js)
    }
    for (const m of asm) if (byMark.has(m)) for (const q of byMark.get(m).members) parts.add(q);
    parts.asm = asm;
  }
  const by = marks.byRule, rec = (kind, m, p, form, ids) => ({ id: kind + ':' + m, m, p, s: printOf(form), ids: [...ids], ...(by && kind !== 'foot' ? { f: by.kindOf(kind, ids[0]) } : {}), ...(by?.no && kind === 'asm' ? { n: ids.map((id) => by.no.get(id)) } : {}), ...(by?.others(kind, m).length ? { o: by.others(kind, m) } : {}) });
  const out = [];
  for (const r of marks.parts) if (!parts || parts.has(r.mark)) out.push(rec('part', r.mark, r.phase || 1, marks.forms.get('part:' + r.mark), r.ids));
  for (const r of marks.assemblies) if (!parts || parts.asm.has(r.mark)) out.push(rec('asm', r.mark, r.phase || 1, marks.forms.get('asm:' + r.mark), r.ids));
  const f = new Map();
  for (const x of footings || []) { const m = marks.footingMark?.get(x.id); if (m && (!feet || feet.has(m))) (f.get(m) || f.set(m, []).get(m)).push(x); }
  for (const [m, list] of f) out.push(rec('foot', m, list[0].phase || 1, footingForm(list[0], marks.footingPits?.get(list[0].id)), list.map((x) => x.id)));
  return out;
}

/** What makes two footings the same. pits: what its shear lug pockets are (base-footing.js pocketForms); none says nothing. */
export const footingForm = (f, pits = '') => JSON.stringify([f.L, f.B, f.H, f.concrete, f.mat, f.starters, ...placesForm(f), ...(pits ? [pits] : [])]);

/** A record from a file, or null. */
export function cleanKept(x) {
  if (!x || typeof x !== 'object') return null;
  const m = String(x.m || ''), id = String(x.id || '');
  if (!RULE_MARK_RE.test(m) || !['part:', 'asm:', 'foot:', 'cover:'].some((k) => id === k + m) || !/^[0-9A-F]{16}$/.test(String(x.s))) return null;
  const p = Number(x.p), o = (Array.isArray(x.o) ? x.o : []).slice(0, 500).filter((q) => typeof q === 'string' && /^[0-9A-F]{16}$/.test(q));
  const no = Array.isArray(x.n) ? x.n : null, ids = (Array.isArray(x.ids) ? x.ids : []).slice(0, 20000).map((i, k) => [String(i), no && Number(no[k])]).filter(([i]) => /^[\w.:-]{1,80}$/.test(i)), numbered = no && no.length === x.ids?.length && ids.every(([, n]) => Number.isInteger(n) && n >= 1 && n <= 99999);
  return { id, m, p: Number.isInteger(p) && p >= 1 && p <= 999 ? p : 1, s: x.s, ids: ids.map(([i]) => i), ...(KINDS.includes(x.f) ? { f: x.f } : {}), ...(numbered ? { n: ids.map(([, n]) => n) } : {}), ...(o.length ? { o } : {}) };
}
