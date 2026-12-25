/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-send-stories.mjs — stories by chance: send, change, add an equal piece, delete, move, new joints, revise, call off, undo, redo, renumber everything, other rules, save and open. After every step each
 * sending is what it was: its marks, quantities, sheets and files, its steel in a full build, no other piece has one of its closed marks, and no mark that was sent names two different pieces. 300 were tried when this was written: STORIES=100 FROM=0, 100 and 200; the suite takes 24.
 */
import * as K from '../tools/detailcraft-test/send-kit.mjs';
const { ok, eq, full, send, Sp, Sf, Sr, Md, Mr } = K, G = await K.load('send-guard.js'), Sm = await K.load('sent-marks.js'), Ck = await K.load('send-check.js'), N = Number(process.env.STORIES || 24), FROM = Number(process.env.FROM || 0), tally = {};
const t0 = Date.now(), J = JSON.stringify;
for (let n = FROM + 1; n <= FROM + N; n++) {
  let seed = n * 7919; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }, any = (l) => l[Math.floor(rnd() * l.length)], some = (l, k) => [...l].sort(() => rnd() - 0.5).slice(0, k);
  let m = new Md.Model(Md.emptyState('Story ' + n)); const go = (fn) => { try { m.change('x', fn); return true; } catch (e) { if (!/sent to production/.test(e.message)) throw e; tally.refused = (tally.refused || 0) + 1; return false; } };
  if (n % 3 === 1) go((tx) => { tx.s.numbering = { ...tx.s.numbering, rules: Mr.cleanRules?.({ v: 1, main: n % 2 ? 'asm' : undefined, pos: true }) || { v: 1, pos: true } }; }); if (n % 6 === 1) go((tx) => { tx.s.numbering = { ...tx.s.numbering, rules: { v: 1, pos: true, grade: false } }; }); const P = ['W16x26', 'W12x26', 'W16x26'], L = [6000, 6000, 5000]; let y = 0;
  go((tx) => { for (const x of [0, 8000]) tx.addMember({ type: 'column', profile: 'W14x90', start: [x, 0, 0], end: [x, 0, 6000] }); }); const cols = m.state.members.map((q) => q.id); go((tx) => { for (let i = 0; i < 6; i++) { y += 900; const k = i % 3; tx.addMember({ type: 'beam', profile: P[k], start: [0, y + 2000, 3000], end: [L[k], y + 2000, 3000], ...(n % 6 === 1 && i % 2 ? { material: 'A36' } : {}) }); } });
  const beam = (z, p) => (tx) => { const b = tx.addMember({ type: 'beam', profile: p, start: [0, 0, z], end: [8000, 0, z] }); tx.addConnection({ type: 'endplate', beam: b, end: 'start', support: cols[0], column: cols[0] }); tx.addConnection({ type: 'endplate', beam: b, end: 'end', support: cols[1], column: cols[1] }); }; go(beam(3000, 'W16x26'));
  const kept = new Map(), steel = new Map();   // sending|rev → its words and files as they were when sent; and its steel
  const note = async (x) => { kept.set(x.id + x.rev, J([x.no, x.eq, x.asm, x.part, x.sheets, x.file, m.refFiles.get(x.file)])); const s = G.steelOf(m.state, K.full(m).built, x.asm.flatMap((r) => r.ids)); for (const [id, q] of s) steel.set(x.id + x.rev + id, q); };
  const story = [], check = (c) => {
    for (const x of m.state.sendings || []) {
      for (const b of [x, ...(x.past || [])]) if (kept.get(x.id + b.rev) !== J([x.no, x.eq, b.asm, b.part, b.sheets, b.file, m.refFiles.get(b.file)])) return 'sending ' + x.no + b.rev + ' is not what it was';
      if (x.void) continue; const free = new Set(x.open?.ids || []), s = G.steelOf(m.state, c.built, x.asm.flatMap((r) => r.ids));
      for (const r of x.asm) { const rest = r.ids.filter((id) => !free.has(id)); for (const id of rest) { if (c.marks.asmMark.get(id) !== r.m) return r.m + ' lost its mark: ' + c.marks.asmMark.get(id); if (s.get(id) !== steel.get(x.id + x.rev + id)) return 'steel of ' + r.m; } const row = c.marks.assemblies.find((a) => a.mark === r.m); const with_ = Sr.live(m.state).filter((q) => q.asm.some((b) => b.m === r.m)), sum = with_.reduce((k, q) => k + q.asm.find((b) => b.m === r.m).ids.length, 0), shut = with_.at(-1).eq < 2; if (with_.every((q) => !q.open) && Sm.sheetRows(m.state, c.marks, x.id).assemblies.find((a) => a.mark === r.m).count !== r.ids.length) return 'sheet of ' + r.m; if (with_.every((q) => !q.open) && shut && row?.count !== sum) return r.m + ' x' + row?.count + ' for ' + r.ids.length; if (shut && with_.length === 1 && row) for (const id of row.ids) if (!r.ids.includes(id) && !x.open?.add.includes(id)) return r.m + ' given to ' + id; }
      if (!free.size) for (const r of x.part) { const row = c.marks.parts.find((a) => a.mark === r.m); if (r.ids.some((id) => c.marks.partMark.get(id) !== r.m) || (x.eq < 1 && Sr.live(m.state).filter((q) => q.part.some((b) => b.m === r.m)).length === 1 && row?.count !== r.ids.length)) return r.m + ' x' + row?.count + ' for ' + r.ids.length; { const only = Sm.sheetRows(m.state, c.marks, x.id).parts.find((a) => a.mark === r.m); if (only.count !== r.ids.length) return 'sheet of ' + r.m; } }
    }
    for (const [of, kind, map] of [['asm', 'assembly', c.marks.asmMark], ['part', 'shop', c.marks.partMark]]) { const is = new Map(); for (const x of Sr.live(m.state)) for (const r of x[of]) for (const id of r.ids) { const k = map.get(id); if (!k) continue; if (is.has(k) && !Sm.sameNow(c.marks, kind, id, is.get(k))) return k + ' names two different pieces'; if (!is.has(k)) is.set(k, id); } }
    const wrong = Ck.sendProblems({ ...c, by: new Map(c.pieces.map((p) => [p.id, p])) }, m).filter((q) => q.severity !== 'note'); if (wrong.length) return 'a problem: ' + J(wrong[0]);
    const seen = new Map(); for (const x of Sr.live(m.state)) for (const id of x.open?.add || []) { if (seen.has(id)) return 'waits twice'; seen.set(id, x); } for (const x of Sr.live(m.state)) for (const r of x.asm) for (const id of r.ids) { if (seen.has(id)) return 'sent twice'; seen.set(id, x); } return '';
  };
  let bad = '';
  for (let i = 0; i < 12 && !bad; i++) {
    const c = full(m), all = c.pieces.map((p) => p.id), S = m.state.sendings || [], mem = m.state.members, act = i === 1 ? 'send' : any(['send', 'send', 'longer', 'longer', 'equal', 'equal', 'delete', 'move', 'joint', 'deeper', 'revise', 'revise', 'void', 'undo', 'undo', 'redo', 'renumber', 'rules', 'open', 'colsend']); story.push(act); tally[act] = (tally[act] || 0) + 1;
    try {
      if (act === 'send' || act === 'colsend') { const ids = act === 'send' ? some(all, 1 + Math.floor(rnd() * 5)) : cols; try { await send(m, { ids, eq: any([0, 0, 1, 2]), stage: rnd() < 0.3 }); await note(m.state.sendings.at(-1)); } catch (e) { if (!/already sent|Choose the pieces|open revision of another/.test(e.message)) throw e; story.push('(none)'); } }
      else if (act === 'longer') { const b = any(mem); go((tx) => tx.updateMember(b.id, { end: b.end.map((v, k) => (k === (b.type === 'column' ? 2 : 0) ? v + any([100, 200, 500]) : v)) })); }
      else if (act === 'equal') { const b = any(mem); y += 900; if (b.type !== 'column') go((tx) => tx.addMember({ type: b.type, profile: b.profile, start: [0, y + 2000, 3000], end: [b.end[0] - b.start[0], y + 2000, 3000] })); }
      else if (act === 'delete') go((tx) => tx.removeMembers([any(mem).id])); else if (act === 'move') { const b = any(mem); go((tx) => tx.updateMember(b.id, { start: [b.start[0], b.start[1], b.start[2] + 100], end: [b.end[0], b.end[1], b.end[2] + 100] })); }
      else if (act === 'joint') { if (cols.every((id) => m.member(id))) go(beam(any([1500, 4000, 5000]), any(P))); } else if (act === 'deeper') { const b = mem.filter((q) => q.type === 'beam'); if (b.length) go((tx) => tx.updateMember(any(b).id, { profile: 'W21x44' })); }
      else if (act === 'renumber') go((tx) => tx.setKeptMarks([])); else if (act === 'rules') go((tx) => { tx.s.numbering = { ...tx.s.numbering, beam: any(['V', 'B', 'X']) }; });
      else if (act === 'open') { const j = m.toJSON(), q = new Md.Model(); q.load(j); if (J(q.state.sendings) !== J(m.state.sendings)) bad = 'opened with other sendings'; m = q; } else if (act === 'undo') m.undo(); else if (act === 'redo') m.redo();
      else if (act === 'void') { const x = any(S.filter((q) => !q.void)); if (x && rnd() < 0.5) go((tx) => Sr.putSendings(tx, Sp.voidSending(m.state, x.id, { at: '2026-12-26', why: 'w' }))); }
      else if (act === 'revise') { const x = any(S.filter((q) => !q.void)); if (x) { const ids = x.asm.flatMap((r) => r.ids).filter((id) => all.includes(id)), pick = some(ids, 1 + Math.floor(rnd() * ids.length)), add = rnd() < 0.3 ? some(all.filter((id) => !Sr.live(m.state).some((q) => q.asm.some((r) => r.ids.includes(id)))), 1) : [];
        go((tx) => Sr.putSendings(tx, Sp.openRevision(m.state, x.id, { ids: pick, add, at: '2026-12-26', why: 'w' }))); bad = check(full(m)); const out = rnd() < 0.12; for (const id of pick) if (out) go((tx) => tx.removeMembers([id])); else if (rnd() < 0.7) { const b = m.member(id); if (b) go((tx) => tx.updateMember(id, { end: b.end.map((v, k) => (k === (b.type === 'column' ? 2 : 0) ? v + 300 : v)) })); } if (!bad) bad = check(full(m)); if (!bad && rnd() < 0.8) { await send(m, { id: x.id }); await note(m.state.sendings.find((q) => q.id === x.id)); } } }
    } catch (e) { bad = 'thrown: ' + (e.stack || e).slice(0, 500); }
    if (!bad) bad = check(full(m));
  }
  for (const x of m.state.sendings || []) for (const b of [x, ...(x.past || [])]) await Sf.openParcel(m.refFiles.get(b.file));
  ok(!bad, 'story ' + n + ' (' + story.join(', ') + ')', bad);
}
console.log('what happened: ' + J(tally) + ' in ' + Math.round((Date.now() - t0) / 1000) + ' s'); for (const k of ['refused', 'send', 'revise', 'void', 'undo', 'redo', 'renumber', 'rules', 'open']) if (N >= 100) ok(tally[k] > 20, 'enough of ' + k, tally[k]);
K.done('send-stories');
