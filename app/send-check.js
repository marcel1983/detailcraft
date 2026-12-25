/* SPDX-License-Identifier: Apache-2.0 */
/**
 * send-check.js — what no longer agrees with what was sent to production (send-rec.js), for the Problems panel. No DOM.
 *   sendProblems({ state, built, marks, by: Map(main part → piece) }, { refFiles, issueCopies }) → [{ id, severity, key, vars, pieces: [ids] }]
 */
import { live, printsOf, saySending } from './send-rec.js';
import { sameNow } from './sent-marks.js';

export function sendProblems({ state, marks, by }, store) {
  const out = [], had = { asm: new Map(), part: new Map() }, some = (l) => { const u = [...new Set(l)]; return u.slice(0, 6).join(', ') + (u.length > 6 ? ' … (' + u.length + ')' : ''); };
  for (const x of live(state)) {
    const twice = new Set(), send = saySending({ ...x, name: '' }), free = new Set(x.open?.ids || []), gone = [], odd = [], ids = [], add = (key, severity, list, pieces = []) => out.push({ id: key + ':' + x.id, severity, key, vars: { send, list: some(list), n: list.length }, pieces });
    if (x.bad) add('bad', 'warning', ['?']);
    for (const r of x.asm) {
      for (const [id, s] of printsOf(r)) if (!free.has(id)) { if (!by.has(id)) gone.push(r.m); else if (marks.asmMark.get(id) !== r.m || marks.print('assembly', id) !== s) { odd.push(r.m); ids.push(id); } }
    }
    // one mark of two sendings: closed by the first of them, or for pieces that are not the same now. Which was first cannot be told of a mark that came in with a revision: then both have to close it
    for (const [of, map, kind, own, main] of [['asm', marks.asmMark, 'assembly', 2, (id) => id], ['part', marks.partMark, 'shop', 1, (id) => marks.asmOf.get(id)]]) for (const r of x[of]) {
      const k = r.m.toLowerCase(), q = had[of].get(k), here = r.ids.find((id) => map.get(id) === r.m), shut = x.eq < own, late = !!x.past?.length && !x.past[0][of].some((b) => b.m === r.m);
      if (q && !twice.has(of + k) && ((q.shut && (shut || (!late && !q.late))) || (here && q.here && !sameNow(marks, kind, here, q.here)))) { twice.add(of + k); out.push({ id: 'twice:' + x.id + ':' + of + ':' + r.m, severity: 'error', key: 'twice', vars: { list: r.m, send, other: saySending({ ...q.x, name: '' }) }, pieces: [...new Set(r.ids.map(main))].filter((id) => by.has(id)) }); }
      if (!q || (!q.shut && shut)) had[of].set(k, { x, here: here || q?.here, shut, late });
    }
    if (gone.length) add('gone', 'error', gone); if (odd.length) add('odd', 'warning', odd, ids);
    if (x.open) { const more = x.open.add.filter((id) => by.has(id)); add('open', 'note', [...new Set([...x.asm.filter((r) => r.ids.some((id) => free.has(id))).map((r) => r.m), ...more.map((id) => marks.asmMark.get(id))])], [...free, ...more].filter((id) => by.has(id))); }
    if ((x.file && !store.refFiles.has(x.file)) || x.sheets.some((s) => !s.copy || !store.issueCopies.has(s.copy))) add('away', 'warning', ['?']);
  }
  return out;
}
