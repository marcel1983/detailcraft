/* SPDX-License-Identifier: Apache-2.0 */
/** test-detailcraft-send-marks.mjs — "Send to production": the record (send-rec.js) in the file and in undo, and the marks of what was sent (sent-marks.js), by hand. */
import * as K from '../tools/detailcraft-test/send-kit.mjs';
const { ok, eq, throws, six, full, asmQty, partQty, rawSend, Md, Sr } = K;
const go = (m, fn) => m.change('x', fn), open = (m) => { const n = new Md.Model(); n.load(m.toJSON()); return n; }, beam = (y, L = 6000, more = {}) => ({ type: 'beam', profile: 'W16x26', start: [0, y, 3000], end: [L, y, 3000], ...more });
const marks = (m) => { const c = full(m); return [asmQty(c).join(' '), partQty(c).join(' ')]; };

{ // six of 6 m and one of 5 m, three sent
  const { m, ids } = six(), before = m.toJSON(); eq(marks(m), ['B1 x6 B2 x1', 'b1 x6 b2 x1'], 'before');
  ok(JSON.parse(before).version < Md.VERSION_SENT, 'nothing sent: the file is as before');
  const rec = rawSend(m, ids.slice(0, 3)); eq(marks(m), ['B1 x3 B2 x1 B3 x3', 'b1 x3 b2 x1 b3 x3'], 'three sent');
  eq(JSON.parse(m.toJSON()).version, Md.VERSION_SENT, 'the file says so'); ok(Object.entries(Md).every(([k, v]) => !/^VERSION_/.test(k) || v <= Md.VERSION_SENT || k === 'VERSION_LAST' || k === 'VERSION_HAT' || k === 'VERSION_DRAIN' || k === 'VERSION_DECK' || k === 'VERSION_EDGE' || k === 'VERSION_LAY' || k === 'VERSION_CONFINED' || k === 'VERSION_MASONRY' || k === 'VERSION_ARC' || k === 'VERSION_RULED' || k === 'VERSION_COVER' || k === 'VERSION_PROFILE' || k === 'VERSION_SEAM' || k === 'VERSION_TRIM' || k === 'VERSION_WINDOW' || k === 'VERSION_SKY' || k === 'VERSION_GENERIC' || k === 'VERSION_GROUPS' || k === 'VERSION_BARS3' || k === 'VERSION_WIND' || k === 'VERSION_BARS4' || k === 'VERSION_FILLER' || k === 'VERSION_QUAKE' || k === 'VERSION_ANCHOR' || k === 'VERSION_BARS5' || k === 'VERSION_FRAME' || k === 'VERSION_BARS6' || k === 'VERSION_SAID' || k === 'VERSION_SITE' || k === 'VERSION_OPEN' || k === 'VERSION_BARS7' || k === 'VERSION_ROOF' || k === 'VERSION_BARS8' || k === 'VERSION_HELD' || k === 'VERSION_PURLINS' || k === 'VERSION_HAND' || k === 'VERSION_JOINED' || k === 'VERSION_ENDWALLS' || k === 'VERSION_TRUSSES' || k === 'VERSION_LONG' || k === 'VERSION_JOISTS' || k === 'VERSION_SLOPED') && Md.VERSION_SENT === 30, 'and its number is the highest but for those of later parts: a build that knows the other things but not this one refuses the file, it does not drop what was sent'); for (const v of [25, 27]) throws(() => open({ toJSON: () => JSON.stringify({ ...JSON.parse(m.toJSON()), version: v }) }), 'a file ' + v + ' is refused'); eq(open(m).state.sendings, m.state.sendings, 'read back the same'); eq(marks(open(m)), marks(m), 'and with the same marks');
  m.undo(); m.undo(); eq(m.toJSON(), before, 'undone'); eq(marks(m)[0], 'B1 x6 B2 x1', 'and the marks'); m.redo(); m.redo(); eq(marks(m)[0], 'B1 x3 B2 x1 B3 x3', 'redone');
  go(m, (tx) => tx.addMember(beam(20000))); eq(marks(m)[0], 'B1 x3 B2 x1 B3 x4', 'an equal one more');
  go(m, (tx) => { tx.removeMembers([ids[3], ids[4]]); }); eq(marks(m)[0], 'B1 x3 B2 x1 B3 x2', 'two of the others deleted');
  go(m, (tx) => { delete tx.s.keptMarks; tx.s.numbering = { perPhase: true, scheme: { asm: { beam: 'V' }, part: { beam: 'v' } } }; }); eq(marks(m)[0], 'B1 x3 V1 x1 V2 x2', 'another prefix: what was sent keeps its marks');
}
{ // the other two ways
  const a = six(); rawSend(a.m, a.ids.slice(0, 3), { eq: 1 }); eq(marks(a.m), ['B1 x3 B2 x1 B3 x3', 'b1 x6 b2 x1'], 'parts keep theirs');
  const b = six(); rawSend(b.m, b.ids.slice(0, 3), { eq: 2 }); eq(marks(b.m), ['B1 x6 B2 x1', 'b1 x6 b2 x1'], 'the same mark'); go(b.m, (tx) => tx.addMember(beam(20000))); eq(marks(b.m)[0], 'B1 x7 B2 x1', 'one more joins');
}
{ // a revision
  const { m, ids } = six(), rec = rawSend(m, ids.slice(0, 3)), set = (o) => go(m, (tx) => Sr.putSendings(tx, [{ ...m.state.sendings[0], ...o }])), long = (id, L = 6500) => go(m, (tx) => tx.updateMember(id, { end: [L, m.member(id).start[1], 3000] }));
  set({ open: { at: '2026-12-26', why: 'x', ids: ids.slice(0, 3), add: [] } }); eq(marks(m)[0], 'B1 x3 B2 x1 B3 x3', 'opened: nothing changes');
  long(ids[0]); eq(marks(m)[0], 'B1 x2 B2 x1 B3 x3 B4 x1', 'one longer: another mark'); long(ids[1]); long(ids[2]); eq(marks(m)[0], 'B1 x3 B2 x1 B3 x3', 'all three: the mark goes with them');
  long(ids[2], 7000); ok(!marks(m)[0].includes('B1 '), 'changed in two ways: none of them has it', marks(m)[0]); m.undo();
  const id = go(m, (tx) => tx.addMember(beam(30000, 6500))); ok(marks(m)[0].includes('B1 x3'), 'an equal one beside it', marks(m)[0]); set({ open: { ...m.state.sendings[0].open, add: [id] } }); ok(marks(m)[0].includes('B1 x4'), 'added to the revision: the sent mark', marks(m)[0]);
}
{ // called off: nobody gets the marks, its pieces keep them
  const { m, ids } = six(); rawSend(m, ids.slice(0, 3), { void: { at: '2026-12-26', why: 'mistake' } }); eq(marks(m)[0], 'B1 x3 B2 x1 B3 x3', 'called off');
  const l = m.state.sendings; go(m, (tx) => Sr.putSendings(tx, [...l, { ...l[0], id: 'sn-9', no: 2, void: undefined, asm: [{ ...l[0].asm[0], ids: ids.slice(0, 2) }], part: [{ ...l[0].part[0], ids: ids.slice(0, 2) }] }])); eq(marks(m)[0], 'B1 x2 B2 x1 B3 x4', 'two of them sent again: the third is left behind');
}
for (const rules of [{ v: 1, main: 'asm', pos: true }, { v: 1, pad: 3 }]) for (const shop of [false, true]) { // mark rules, position numbers, two phases
  const { m, ids } = six(); go(m, (tx) => { tx.s.numbering = { perPhase: true, rules: { ...rules } }; if (shop) { tx.addPhase?.(); if (!tx.s.phases.some((p) => p.n === 2)) tx.s.phases = [...tx.s.phases, { n: 2, name: 'Two' }]; for (const id of ids.slice(4)) tx.updateMember(id, { phase: 2 }); } });
  const was = full(m), no = was.marks.byRule?.no && new Map(was.marks.byRule.no), said = JSON.stringify([rules, shop]);
  const rec = rawSend(m, ids.slice(0, 3)); let c = full(m); eq([...new Set(ids.slice(0, 3).map((id) => c.marks.asmMark.get(id)))], [rec.asm[0].m], said + ' sent keep theirs'); eq(c.marks.assemblies.find((a) => a.mark === rec.asm[0].m).count, 3, said + ' three');
  eq(c.marks.asmMark.get(ids[6]), was.marks.asmMark.get(ids[6]), said + ' the 5 m one keeps its mark');
  ok(!ids.slice(3).some((id) => c.marks.asmMark.get(id) === rec.asm[0].m || c.marks.partMark.get(id) === rec.part[0].m), said + ' nobody else has it');
  if (no) { go(m, (tx) => { tx.s.numbering = { ...tx.s.numbering, rules: { ...rules, order: 'level' } }; delete tx.s.keptMarks; }); c = full(m); eq(ids.slice(0, 3).map((id) => c.marks.byRule.no.get(id)), ids.slice(0, 3).map((id) => no.get(id)), said + ' and their numbers'); }
  if (rules.main) ok(ids.every((id) => c.marks.partMark.get(id) === c.marks.asmMark.get(id)), said + ' one mark for part and assembly', partQty(c).join() + ' / ' + asmQty(c).join());
  go(m, (tx) => { delete tx.s.numbering; }); c = full(m); eq(c.marks.asmMark.get(ids[0]), rec.asm[0].m, said + ' rules taken away: still');
}
{ // a damaged file
  const { m, ids } = six(); rawSend(m, ids.slice(0, 3)); const j = JSON.parse(m.toJSON()), odd = (fn) => { const q = structuredClone(j); fn(q.sendings, q); const n = new Md.Model(), r = n.load(JSON.stringify(q)); return { s: n.state.sendings, w: r.warnings }; };
  let o = odd((l) => l[0].asm.push({ m: '<b>', s: 'x', ids: [1] })); eq([o.s[0].asm.length, o.s[0].bad, o.w.length], [1, true, 1], 'a row that cannot be read is left out, and said');
  o = odd((l) => l.push({ ...structuredClone(l[0]), id: 'sn-2', no: 2 })); eq([o.s[1].asm, o.s[1].off, o.w.length], [[], ids.slice(0, 3), 1], 'in two sendings: the first has it');
  for (const x of ['a', {}, 7, [null, 3, []]]) { o = odd((l, q) => { q.sendings = x; }); ok(!o.s && o.w.length, 'not a list of sendings ' + JSON.stringify(x), o.w); }
  o = odd((l) => { l[0].file = 'cc53-00000000000000'; }); ok(o.s[0].file && o.w.length === 1, 'a parcel that is not there is said', o.w);
  o = odd((l) => { l[0].asm[0].ids.push('__proto__'); l[0].no = 'x'; l[0].at = '2026-02-31'; l[0].eq = 9; l[0].sheets = [{ id: 'assembly:B1', no: 'A-01', rev: 'A', copy: '<x>' }, null]; }); eq([o.s[0].asm, o.s[0].no, o.s[0].at, o.s[0].eq, o.s[0].sheets.length], [[], 0, '', 0, 1], 'nonsense in the fields');
  const cr = K.Sr.cleanSending(j.sendings[0]).rec; eq({ id: 'sn-1', ...cr }, j.sendings[0], 'cleaning a sound one changes nothing');
}
throws(() => { const n = new Md.Model(); const j = JSON.parse(six().m.toJSON()); j.version = Md.VERSION_LAST + 1; n.load(JSON.stringify(j)); }, 'a newer file is refused');
K.done('send-marks');
