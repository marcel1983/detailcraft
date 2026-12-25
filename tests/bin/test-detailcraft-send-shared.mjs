/* SPDX-License-Identifier: Apache-2.0 */
/** test-detailcraft-send-shared.mjs — what was sent to production, with several people (at once: test-detailcraft-send-server.mjs): two copies joined, a version brought back, a copy for 0.10. */
import * as K from '../tools/detailcraft-test/send-kit.mjs';
const { ok, eq, six, full, send, Md } = K, { merge3, carryTexts } = await K.load('cmp-merge.js'), G = await K.load('send-guard.js'), Ck = await K.load('send-check.js'), Old = await K.load('older-copy.js'), Vb = await K.load('ver-back.js');
const go = (m, fn) => m.change('x', fn), copy = (m) => { const n = new Md.Model(); n.load(m.toJSON()); return n; }, longer = (m, id, L) => go(m, (tx) => tx.updateMember(id, { end: [L, m.member(id).start[1], 3000] })), J = (s) => JSON.parse(JSON.stringify(s));
const join = (B, a, b, ch = {}) => merge3(B, J(a.state), J(b.state), new Map(Object.entries(ch)));
{ // one sent, the other changed the same piece
  const { m, ids } = six(), B = J(m.state), a = copy(m), b = copy(m); await send(a, { ids: ids.slice(0, 3) }); longer(b, ids[0], 7000); longer(b, ids[5], 7000);
  const r = join(B, a, b); eq(r.asks.map((q) => [q.why, q.options, q.pieces, q.marks, q.side]), [['sent', ['sent', 'open'], [ids[0]], ['B1'], 'mine']], 'it asks'); const id = r.asks[0].key;
  const s = join(B, a, b, { [id]: 'sent' }); eq([s.open, s.state.members[0].end[0], s.state.members[5].end[0], !!s.state.sendings[0].open], [0, 6000, 7000, false], 'as it was sent; the other change is taken'); const o = join(B, a, b, { [id]: 'open' }); eq([o.open, o.state.members[0].end[0], o.state.sendings[0].open?.ids], [0, 7000, [ids[0]]], 'the change, in a revision');
  const back = join(B, b, a, { [id]: 'sent' }); eq([back.state.members[0].end[0], back.state.sendings.length], [6000, 1], 'the other way round'); eq(carryTexts(b, a, back.state), 0, 'with its files'); ok(b.refFiles.has(a.state.sendings[0].file), 'the parcel is here');
  a.change('join', (tx) => Vb.putState(tx, Vb.checked(o.state, Md.readModel, Md.VERSION_LAST))); eq(a.member(ids[0]).end[0], 7000, 'it can be put in the model'); a.undo(); let why = ''; try { const bad = J(a.state); bad.members[0].end[0] = 7000; a.change('bad', (tx) => Vb.putState(tx, Vb.checked(bad, Md.readModel, Md.VERSION_LAST))); } catch (e) { why = e.message; } ok(/sent to production: B1/.test(why), 'a version that changes sent steel is refused by name', why);
}
{ // deleted there; changed through a neighbour
  const { m, ids } = six(), B = J(m.state), a = copy(m), b = copy(m); await send(a, { ids: ids.slice(0, 3) }); go(b, (tx) => tx.removeMembers([ids[1]])); const r = join(B, a, b), k = r.asks.find((q) => q.why === 'sent'); const s = k ? join(B, a, b, { [k.key]: 'sent' }) : r; ok(s.state.members.some((q) => q.id === ids[1]), 'deleted in the other copy: back, as it was sent', JSON.stringify(r.asks.map((q) => q.why)));
  const f = new Md.Model(Md.emptyState('Frame')); let c, d; go(f, (tx) => { c = tx.addMember({ type: 'column', profile: 'W14x90', start: [0, 0, 0], end: [0, 0, 6000] }); d = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 4000], end: [8000, 0, 4000] }); }); go(f, (tx) => tx.addConnection({ type: 'endplate', beam: d, end: 'start', support: c, column: c })); const FB = J(f.state), x = copy(f), y = copy(f); await send(x, { ids: [c] }); go(y, (tx) => tx.updateMember(d, { profile: 'W21x44' }));
  const q = join(FB, x, y); eq(q.asks.map((z) => z.why), ['sent'], 'a deeper beam changes the sent column: it asks'); const w = join(FB, x, y, { ['sent:' + x.state.sendings[0].id]: 'sent' }); eq([w.state.members[1].profile, !!w.state.sendings[0].open], ['W16x26', false], 'as sent: the beam goes back too'); eq(G.changedIn(x.state, w.state), [], 'the column is what was sent');
}
{ // both sent
  const { m, ids } = six(), B = J(m.state), a = copy(m), b = copy(m); await send(a, { ids: ids.slice(0, 3) }); await send(b, { ids: ids.slice(2, 5) }); const r = join(B, a, b), k = r.asks.find((q) => q.why === 'sent2'); eq([r.asks.map((q) => q.key.split(':')[0]).sort(), k.why, k.pieces], [['issues', 'sent2'], 'sent2', [ids[2]]], 'the same piece in both: whose? (and sheet A-B1 rev A, issued in both, as always)'); eq(r.names.map((q) => [q.was, q.now]), [['Sending 1', 'Sending 2']], 'theirs is the next number');
  for (const c of ['mine', 'theirs']) { const s = join(B, a, b, { [k.key]: c }).state, l = s.sendings, lose = l[c === 'mine' ? 1 : 0]; eq([l.map((x) => x.asm.reduce((n, z) => n + z.ids.length, 0)), lose.off, lose.past.at(-1).asm[0].ids.length, lose.file], [c === 'mine' ? [3, 2] : [2, 3], [ids[2]], 3, (c === 'mine' ? b : a).state.sendings[0].file], c + ': the other keeps its files and what it was'); a.change('join', (tx) => Vb.putState(tx, Vb.checked(s, Md.readModel, Md.VERSION_LAST))); const P = Ck.sendProblems({ ...full(a), by: new Map(full(a).pieces.map((p) => [p.id, p])) }, a); ok(P.some((q) => q.key === 'twice' && q.severity === 'error'), 'B1 went for other pieces in each: a serious problem', JSON.stringify(P)); a.undo(); }
}
{ // versions, 0.10
  const { m, ids } = six(); await send(m, { ids: ids.slice(0, 3) }); const no = Old.olderModel(m, full(m)); ok(/0\.10 would give these marks to other pieces: /.test(no.why), 'no copy where 0.10 would mix the marks', no.why); const n = six(); await send(n.m, { ids: n.ids.slice(0, 6) }); const old = Old.olderModel(n.m, full(n.m)); ok(!old.why && !old.model.state.sendings && old.model.state.keptMarks.some((k) => k.id === 'asm:B1'), 'a copy without the sendings, with their marks', old.why); ok(!/"sendings"/.test(old.model.toJSON()), 'nothing of them in the file'); ok(n.m.state.sendings.length === 1, 'the model keeps them');
}
{ // by chance: a small frame, one sends, the other changes what he likes, joined both ways: what was sent is as it was, or a revision is open on it
  let x = 7; const rnd = (n) => { x = (x * 1103515245 + 12345) % 2147483648; return Math.floor((x / 2147483648) * n); }, bad = []; let asked = 0, opened = 0;
  for (let turn = 0; turn < 40; turn++) {
    const m = new Md.Model(Md.emptyState('Frame')), cols = [], beams = []; go(m, (tx) => { for (let i = 0; i < 3; i++) cols.push(tx.addMember({ type: 'column', profile: 'W14x90', start: [i * 6000, 0, 0], end: [i * 6000, 0, 6000] })); for (let i = 0; i < 2; i++) for (const z of [3000, 5500]) beams.push([tx.addMember({ type: 'beam', profile: 'W16x26', start: [i * 6000, 0, z], end: [i * 6000 + 6000, 0, z] }), i]); });
    go(m, (tx) => { for (const [b, i] of beams) { tx.addConnection({ type: 'endplate', beam: b, end: 'start', support: cols[i], column: cols[i] }); tx.addConnection({ type: 'endplate', beam: b, end: 'end', support: cols[i + 1], column: cols[i + 1] }); } });
    const B = J(m.state), a = copy(m), b = copy(m), all = [...cols, ...beams.map((q) => q[0])], pick = all.filter(() => rnd(2)); await send(a, { ids: pick.length ? pick : [cols[1]] });
    for (let k = 0; k < 1 + rnd(3); k++) try { const [id] = beams[rnd(beams.length)], c = cols[rnd(3)], what = rnd(5); go(b, (tx) => { if (what === 0) tx.updateMember(id, { profile: ['W21x44', 'W12x26'][rnd(2)] }); else if (what === 1) tx.removeMembers([id]); else if (what === 2) tx.updateMember(c, { profile: 'W14x61' }); else if (what === 3) tx.removeMembers([c]); else tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 3000 + turn, 3000], end: [6000, 3000 + turn, 3000] }); }); } catch { /* gone already */ }
    const id = a.state.sendings[0].id, frozen = (r, s) => G.changedIn(a.state, r.state, s).length;
    for (const way of [0, 1]) for (const c of ['sent', 'open']) {
      const r = join(B, way ? b : a, way ? a : b, { ['sent:' + id]: c }), q = r.state.sendings?.[0]; if (r.asks.some((z) => z.why === 'sent')) asked++;
      if (!q || q.id !== id) { bad.push([turn, way, c, 'no sending']); continue; } if (JSON.stringify([q.asm, q.part, q.file]) !== JSON.stringify([a.state.sendings[0].asm, a.state.sendings[0].part, a.state.sendings[0].file])) bad.push([turn, way, c, 'another record']);
      if (q.open) opened++; if (q.open && c === 'sent') bad.push([turn, way, 'open although as sent']);
      const now = full({ state: r.state }), was = full(a), open = new Set(q.open?.ids || []); for (const row of q.asm) for (const p of row.ids) if (!open.has(p) && (now.marks.asmMark.get(p) !== row.m || was.marks.asmMark.get(p) !== row.m)) bad.push([turn, way, c, p, now.marks.asmMark.get(p), row.m]);
      if (c === 'sent' && frozen(r)) bad.push([turn, way, 'steel changed']);
      try { const n = new Md.Model(); n.load(JSON.stringify({ ...JSON.parse(a.toJSON()), ...J(r.state) })); if (n.state.members.length !== r.state.members.length) bad.push([turn, way, c, 'does not open whole']); } catch (e) { bad.push([turn, way, c, e.message]); }
    }
  }
  eq(bad.slice(0, 8), [], '40 joinings by chance, both ways, both answers'); ok(asked > 20 && opened > 10, 'and they asked', [asked, opened]);
}
K.done('send-shared');
