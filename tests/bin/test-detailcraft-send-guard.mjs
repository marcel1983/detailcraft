/* SPDX-License-Identifier: Apache-2.0 */
/** test-detailcraft-send-guard.mjs — "Send to production": sent steel does not change (send-guard.js), nor does it from elsewhere (sentWhy). */
import * as K from '../tools/detailcraft-test/send-kit.mjs';
const { ok, eq, throws, six, full, rawSend, Md, Sr } = K, G = await K.load('send-guard.js');
const go = (m, fn) => m.change('x', fn), HELD = /sent to production: .*\(Sending 1\).*(open a revision|Add the picked pieces)/;

/** Two columns and a beam between them with an end plate at each end. */
function frame() {
  const m = new Md.Model(Md.emptyState('Frame')), id = {};
  go(m, (tx) => { id.c1 = tx.addMember({ type: 'column', profile: 'W14x90', start: [0, 0, 0], end: [0, 0, 6000] }); id.c2 = tx.addMember({ type: 'column', profile: 'W14x90', start: [8000, 0, 0], end: [8000, 0, 6000] }); id.b = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 4000], end: [8000, 0, 4000] }); });
  go(m, (tx) => { id.j1 = tx.addConnection({ type: 'endplate', beam: id.b, end: 'start', support: id.c1, column: id.c1 }); id.j2 = tx.addConnection({ type: 'endplate', beam: id.b, end: 'end', support: id.c2, column: id.c2 }); });
  return { m, id };
}
{ // members
  const { m, ids } = six(); rawSend(m, ids.slice(0, 3)); const at = m.toJSON(), v = m.version;
  throws(() => go(m, (tx) => tx.updateMember(ids[0], { end: [7000, 0, 3000] })), 'longer', HELD); throws(() => go(m, (tx) => tx.updateMember(ids[1], { material: 'A36' })), 'another steel', HELD);
  throws(() => go(m, (tx) => tx.removeMembers([ids[2]])), 'deleted', HELD); throws(() => go(m, (tx) => tx.addHole(ids[0], { face: 'web', x: 500, y: 0, d: 22 })), 'drilled', HELD); throws(() => go(m, (tx) => tx.updateMember(ids[0], { name: 'Other' })), 'called something else', HELD);
  throws(() => go(m, (tx) => { for (const id of ids) tx.updateMember(id, { material: 'A36' }); }), 'seven at once, three of them sent: none', HELD); throws(() => go(m, (tx) => { const p = tx.addMember({ type: 'plate', profile: 'PL10x100', start: [1000, 0, 3200], end: [1200, 0, 3200] }); tx.setAttach([p], ids[0]); }), 'a plate welded on', HELD);
  eq([m.toJSON(), m.version], [at, v], 'nothing changed'); throws(() => go(m, (tx) => { tx.setLocked([ids[0]], false); tx.updateMember(ids[0], { material: 'A36' }); }), 'unlocking does not open them', HELD);
  go(m, (tx) => tx.setLocked([ids[0]], true)); go(m, (tx) => tx.updateMember(ids[4], { end: [7000, m.member(ids[4]).start[1], 3000] })); ok(m.member(ids[4]).end[0] === 7000, 'the others change'); eq(K.asmQty(full(m)).find((x) => x.startsWith('B1')), 'B1 x3', 'three of B1');
  while (m.canUndo) m.undo(); ok(!m.state.sendings, 'undo is free'); while (m.canRedo) m.redo(); ok(m.state.sendings.length === 1, 'and redo'); throws(() => go(m, (tx) => tx.removeMembers([ids[2]])), 'held again', HELD);
  const o = m.state.sendings[0]; go(m, (tx) => tx.setLocked([ids[0]], false)); go(m, (tx) => Sr.putSendings(tx, [{ ...o, open: { at: '2026-12-26', why: 'x', ids: [ids[0]], add: [] } }])); go(m, (tx) => tx.updateMember(ids[0], { end: [7000, 0, 3000] })); throws(() => go(m, (tx) => tx.updateMember(ids[1], { end: [7000, 1000, 3000] })), 'open: only the piece that was opened', HELD);
}
{ // the columns went, the beam did not: a deeper beam moves the holes in the columns
  const { m, id } = frame(); let c = full(m); ok(c.built.byId.get(id.c1).holes.length > 0, 'the joint drills the column', c.built.problems.map((p) => p.text).join()); rawSend(m, [id.c1, id.c2]);
  throws(() => go(m, (tx) => tx.updateMember(id.b, { profile: 'W21x44' })), 'a deeper beam', HELD); throws(() => go(m, (tx) => tx.removeConnections([id.j1])), 'the joint taken away', HELD); throws(() => go(m, (tx) => tx.removeMembers([id.b])), 'the beam deleted', HELD);
  throws(() => go(m, (tx) => tx.addConnection({ type: 'sheartab', beam: tx.addMember({ type: 'beam', profile: 'W12x26', start: [0, 0, 2000], end: [0, 5000, 2000] }), end: 'start', support: id.c1, column: id.c1 })), 'a new joint welds a plate to it', HELD);
  const n = m.version; go(m, (tx) => tx.addMember({ type: 'beam', profile: 'W12x26', start: [200, 0, 2000], end: [5000, 0, 2000] })); ok(m.version > n, 'a beam beside it, without a joint'); go(m, (tx) => tx.updateMember(id.b, { note: 'x' })); 
}
{ // the beam went, the columns did not
  const { m, id } = frame(); rawSend(m, [id.b]); go(m, (tx) => tx.updateMember(id.c2, { end: [8000, 0, 7000] })); ok(m.member(id.c2).end[2] === 7000, 'a longer column leaves the beam as it was'); throws(() => go(m, (tx) => tx.updateMember(id.c2, { start: [8100, 0, 0], end: [8100, 0, 7000] })), 'a column farther away does not', HELD);
}
{ // from elsewhere
  const { m, ids } = six(), was = structuredClone(m.state); rawSend(m, ids.slice(0, 3)); const now = structuredClone(m.state), W = (after, from = now) => G.sentWhy(from, after)?.code || null, ed = (fn, from = now) => { const s = structuredClone(from); fn(s, s.sendings?.[0]); return s; };
  eq(W(now, was), null, 'a sending comes in'); eq(W(ed((s) => { s.members[0].end[0] = 7000; })), 'sent', 'sent steel changed'); eq(W(ed((s) => { s.members[5].end[0] = 7000; })), null, 'other steel');
  eq(W(ed((s) => { s.members[0].end[0] = 7000; }), was), 'moved', 'sent as it was before somebody changed it'); eq(W(ed((s, x) => { x.asm[0].ids.pop(); })), 'sent', 'a quantity written again'); eq(W(ed((s, x) => { x.name = 'n'; })), null, 'its name may change');
  const more = (o) => ed((s, x) => { s.sendings.push({ ...structuredClone(x), id: 'sn-7', no: 2, ...o }); }); eq(W(more({})), 'twice', 'the same pieces again'); const c = full(m), row = (of, l) => [{ m: 'B1', s: c.marks.print('assembly', ids[3]), ids: l }];
  eq(W(more({ asm: row('asm', [ids[3]]), part: [] })), 'twice', 'a closed mark given again'); eq(W(more({ asm: [{ ...row('asm', [ids[3]])[0], m: c.marks.asmMark.get(ids[3]) }], part: [] })), null, 'with its own mark'); eq(W(more({ no: 1, asm: [{ ...row('asm', [ids[3]])[0], m: 'B9' }], part: [] })), 'sendno', 'a number twice');
  eq(W(ed((s) => { delete s.sendings; })), null, 'taking it away is for who may (central-rights.js)');
}
K.done('send-guard');
