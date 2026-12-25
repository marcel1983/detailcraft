/* SPDX-License-Identifier: Apache-2.0 */
/**
 * send-check.js — what no longer agrees with what was sent to production (send-rec.js), for the Problems panel. No DOM.
 *   sendProblems({ state, built, marks, by: Map(main part → piece) }, { refFiles, issueCopies }) → [{ id, severity, key, vars, pieces: [ids] }]
 */
import { live, saySending } from './send-rec.js';

export function sendProblems({ state, marks, by }, store) {
  const out = [], owner = new Map(), some = (l) => { const u = [...new Set(l)]; return u.slice(0, 6).join(', ') + (u.length > 6 ? ' … (' + u.length + ')' : ''); };
  for (const x of live(state)) {
    const send = saySending({ ...x, name: '' }), free = new Set(x.open?.ids || []), gone = [], odd = [], ids = [], add = (key, severity, list, pieces = []) => out.push({ id: key + ':' + x.id, severity, key, vars: { send, list: some(list), n: list.length }, pieces });
    if (x.bad) add('bad', 'warning', ['?']);
    for (const r of x.asm) {
      for (const id of r.ids) if (!free.has(id)) { if (!by.has(id)) gone.push(r.m); else if (marks.asmMark.get(id) !== r.m || marks.print('assembly', id) !== r.s) { odd.push(r.m); ids.push(id); } }
      { const q = owner.get(r.m.toLowerCase()); if (q) out.push({ id: 'twice:' + x.id + ':' + r.m, severity: 'error', key: 'twice', vars: { list: r.m, send, other: saySending({ ...q, name: '' }) }, pieces: r.ids.filter((id) => by.has(id)) }); else if (x.eq < 2) owner.set(r.m.toLowerCase(), x); }
    }
    if (gone.length) add('gone', 'error', gone); if (odd.length) add('odd', 'warning', odd, ids);
    if (x.open) add('open', 'note', [...new Set(x.asm.filter((r) => r.ids.some((id) => free.has(id))).map((r) => r.m))], [...free].filter((id) => by.has(id)));
    if ((x.file && !store.refFiles.has(x.file)) || x.sheets.some((s) => !s.copy || !store.issueCopies.has(s.copy))) add('away', 'warning', ['?']);
  }
  return out;
}
