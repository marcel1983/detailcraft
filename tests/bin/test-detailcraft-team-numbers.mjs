#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** Copies that gave one number to different new things (app/cmp-renumber.js, central-join.js; server/room.mjs, known-copy.mjs): nothing is lost, a joint stays on its own piece, and the same copy
 *  can be brought back again and again. Run: node bin/test-detailcraft-team-numbers.mjs */
import { Md, app, srv, ok, done, settle, who, beam, column, cast, newRoom, person, same, go, open, openAt, bring, PID } from '../lib/room-kit.mjs';
const Mg = await app('cmp-merge.js'), R0 = await app('cmp-renumber.js'), { mergeUi } = {}, { build } = await app('build.js'), { markParts } = await app('marks.js'), { markOpts } = await app('mark-rules.js'), Book = await app('clash-book.js'), St = await app('prod-state.js');
const job = () => { const m = new Md.Model(Md.starterState('Shed')); go(m, (tx) => { for (const x of [0, 6000]) for (const y of [0, 5000]) tx.addMember(column(x, y)); tx.addMember(beam()); }); return m; };
const full = (m) => { const built = build(m.state), marks = markParts(built, markOpts(m.state)); return { state: m.state, built, marks, pieces: St.piecesOf(m.state, built, marks) }; };
const M = (R) => R.model.state.members, at = (R, y) => M(R).find((m) => m.start[1] === y && m.type === 'beam');
/** A bay: a beam on two columns with its joints, a hand weld, a plate welded on it, holes, a note about it, a kept mark. */
function bay(m, y, profile, o = {}) {
  return go(m, (tx) => {
    const c = [0, 6000].map((x) => tx.addMember(column(x, y, { profile: 'W12X53' }))), b = tx.addMember(beam({ profile, start: [0, y, 4000], end: [6000, y, 4000] }));
    const j = c.map((id, i) => tx.addConnection({ type: 'sheartab', beam: b, end: i ? 'end' : 'start', column: id }));
    const pl = tx.addMember({ type: 'plate', profile: 'PL10x100', material: 'A36', start: [2900, y, 4260], end: [3100, y, 4260], phase: 1, attach: b, weld: 6 });
    tx.addHole(b, { face: 'web', x: 1500, y: 0, d: 22 });
    tx.setSheetRecord('annots', { kind: 'note', sheet: 'assembly:B1', own: b, text: 'see ' + b, view: 'top', anchor: { t: 'part', part: b, mark: 'b1', p: [10, 0, 0], from: 'start', asm: [0, 0, 0] }, off: [5, 5], ...o.note });
    return { b, c, j, pl };
  });
}
{ // the state itself
  const m = job(), x = bay(m, 9000, 'W18X35'); let s = structuredClone(m.state); const new1 = new Map([[x.b, 'm900'], [x.c[0], 'm901'], [x.j[0], 'j902'], [x.pl, 'm903']]);
  s.keptMarks = [{ id: 'part:' + x.b, m: x.b, p: 1, s: 'AA', ids: [x.b, x.c[1]] }]; s.prodLog = [{ id: 'pe-1', k: 'on', st: ['cut'], ids: [x.b], m: x.b, s: 'x', at: 'x' }]; s.loads = [{ id: 'ld-1', name: 'T1', items: [{ id: x.b, x: 1, y: 2 }] }]; s.issues = [{ id: 'assembly:B1|0', sheet: 'assembly:B1', parts: { ['part:' + x.b]: 'AB', ['part:' + x.j[0] + '.p1']: 'CD' } }];
  s.clashBook = [{ id: Book.clashId('r', 'part' + x.b, 'part' + x.c[1]), rule: 'r', a: 'part' + x.b, b: 'part' + x.c[1], an: x.b, bn: 'c' }]; s.clashBook[0].a = 'part' + x.b; s.sheetEdits = [{ id: 'assembly~' + x.b + '|mark|' + x.c[0] + '.w1', sheet: 'assembly:B1', own: x.b, kind: 'mark', key: x.c[0] + '.w1' }];
  const before = JSON.stringify(s), r = R0.renumber(s, new1); ok(JSON.stringify(s) === before, 'the state given stays');
  const b = r.members.find((q) => q.id === 'm900'), pl = r.members.find((q) => q.id === 'm903'); ok(b && pl.attach === 'm900' && r.connections.find((c) => c.id === 'j902').beam === 'm900' && r.connections.find((c) => c.id === 'j902').column === 'm901', 'joints and welded parts follow', r.connections);
  ok(r.annots[0].own === 'm900' && r.annots[0].anchor.part === 'm900' && r.annots[0].text === 'see ' + x.b, 'a note goes with its piece, its words stay', r.annots[0]);
  ok(r.keptMarks[0].id === 'part:' + x.b && r.keptMarks[0].m === x.b && r.keptMarks[0].ids.join() === 'm900,' + x.c[1] && r.prodLog[0].ids[0] === 'm900' && r.prodLog[0].m === x.b && r.loads[0].items[0].id === 'm900', 'marks stay, what they are on follows', [r.keptMarks, r.prodLog]);
  ok(r.issues[0].parts['part:m900'] === 'AB' && r.issues[0].parts['part:j902.p1'] === 'CD' && r.issues[0].sheet === 'assembly:B1', 'issued sheets', r.issues);
  ok(r.clashBook[0].a === 'partm900' && r.clashBook[0].id === Book.clashId('r', 'partm900', 'part' + x.c[1]) && r.sheetEdits[0].id === 'assembly~m900|mark|m901.w1' && r.sheetEdits[0].key === 'm901.w1', 'clashes and changed drawings', [r.clashBook, r.sheetEdits]);
  const p = structuredClone(m.state), q = R0.renumber(p, new1); ok(open(JSON.stringify({ ...JSON.parse(m.toJSON()), ...q })).toJSON().length > 100 && !Md.readModel({ ...JSON.parse(m.toJSON()), ...q }).warnings.length, 'and it is a sound file', Md.readModel({ ...JSON.parse(m.toJSON()), ...q }).warnings);
  ok(R0.renumber(p, new Map()) === p, 'nothing to change: the same');
}
for (const old of [true, false]) { // two copies from one version, both joined; by programs that count on in the file, and by this one
  const R = newRoom(job().toJSON()), a = await person(R, who('Ana')), t1 = R.takeCopy(who('Ben'), PID), m1 = openAt(t1, old), t2 = old ? t1 : R.takeCopy(who('Eva'), PID), m2 = openAt(t2, old), x1 = bay(m1, 9000, 'W18X35'), x2 = bay(m2, 15000, 'W21X44'); if (old) ok(x1.b === x2.b && x1.j[0] === x2.j[0], 'the same numbers in both copies'); else ok(x1.b !== x2.b, 'each window its own numbers');
  const one = bring(R, m1.toJSON(), who('Ben')); await settle(); ok(one.r.done && !one.l.clashes.length && !one.l.refused.length && one.l.numbersN === 0, 'the first goes in', [one.l.clashes, one.l.refused]);
  const two = bring(R, m2.toJSON(), who('Eva')); await settle(); ok(two.r.done && !two.l.clashes.length && !two.l.refused.length && (old ? two.l.numbersN > 5 : two.l.numbersN === 0), 'the second too, whole', [two.l.clashes, two.l.refused, two.l.numbersN]);
  const b1 = at(R, 9000), b2 = at(R, 15000), S = R.model.state; ok(M(R).length === 13 && b1?.profile === 'W18X35' && b2?.profile === 'W21X44' && b1.id !== b2.id && b1.holes.length === 1 && b2.holes.length === 1, 'both bays are there', M(R).map((m) => [m.id, m.start]));
  const y = (id) => S.members.find((m) => m.id === id).start[1]; ok(S.connections.length === 4 && S.connections.every((c) => y(c.beam) === y(c.column)), 'every joint is on its own beam and its own column', S.connections.map((c) => [c.beam, c.column]));
  ok(S.members.filter((m) => m.attach).length === 2 && S.members.filter((m) => m.attach).every((m) => y(m.attach) === m.start[1]) && S.annots.length === 2 && S.annots.every((n) => n.anchor.part === n.own) && new Set(S.annots.map((n) => y(n.own))).size === 2, 'plates and notes too', S.annots); ok(!Md.readModel(R.model.toJSON()).warnings.length && same(a, R), 'sound, and the same in every window');
  // the same copies once more
  const n = R.live.hash(); for (const [m, p] of [[m1, 'Ben'], [m2, 'Eva'], [m2, 'Ana']]) { const x = bring(R, m.toJSON(), who(p)); ok(x.r.done && x.r.things === 0 && !x.l.clashes.length && R.live.hash() === n, 'the same copy again does nothing: ' + p, [x.l.things, x.l.into, x.l.clashes]); }
  // he goes on in it, for days
  a.m.change('a', (tx) => tx.updateMember(b2.id, { material: 'A36' })); await settle(); go(m2, (tx) => { tx.updateMember(x2.b, { profile: 'W24X55' }); tx.removeConnections ? tx.removeConnections([x2.j[1]]) : tx.removeConnection(x2.j[1]); }); const x3 = bay(m2, 21000, 'W10X22');
  const more = bring(R, m2.toJSON(), who('Eva')); await settle(); const now = M(R).find((m) => m.id === b2.id); ok(more.r.done && !more.l.clashes.length && !more.l.refused.length && now.profile === 'W24X55' && now.material === 'A36' && at(R, 9000).profile === 'W18X35' && at(R, 21000)?.profile === 'W10X22' && M(R).length === 17 && R.model.state.connections.length === 5, 'brought back after more work: only what is new', [more.l.clashes, more.l.into.length, now, M(R).length, R.model.state.connections.length]);
  const again = bring(R, m2.toJSON(), who('Eva')); ok(again.r.things === 0, 'and once more, nothing', again.l.into); void x3;
  // the server is started again: the same
  a.end(); await settle(); const R2 = newRoom(null, {}, R.dir), z = bring(R2, m1.toJSON(), who('Ben')); ok(z.r.things === 0 && R2.live.hash() === R.live.hash(), 'also after the server was started again', z.l.into);
}
{ // the project itself used the number meanwhile; one beam modeled by both
  const R = newRoom(job().toJSON()), t = R.takeCopy(who('Ben'), PID), m = openAt(t, true), x = bay(m, 9000, 'W18X35');
  const other = R.model.nextId; void other; R.commit({ c: 7, n: 1, u: 'x', by: 'Ana', label: '', ops: [{ o: 'add', path: ['members'], id: x.b, v: { ...structuredClone(m.state.members.find((q) => q.id === x.b)), holes: [], profile: 'W21X44' } }, { o: 'add', path: ['rc', 'elements'], id: 'r1', v: { id: 'r1', phase: 1, ...(() => { const q = new Md.Model(Md.starterState('x')); go(q, (tx) => tx.addRc(cast(0, 0))); const { id, phase, ...e } = q.state.rc.elements[0]; return e; })() } }] });
  let r = bring(R, m.toJSON(), who('Ben'), {}); void r; const c = r.l.clashes.find((q) => q.why === 'number'); ok(r.l.clashes.length === 1 && c.can.join() === 'theirs,mine,both' && c.take === 'both' && c.by === 'Ana' && c.phase.join() === '1', 'the same beam with other sections: asked, and until then both stay', r.l.clashes);
  ok(!c.was.mark && c.was.profile === 'W18X35' && !!c.what.mark, 'the beam of the copy is not said with the mark of the one in the project', [c.what, c.was]);
  ok(M(R).filter((q) => q.type === 'beam' && q.start[1] === 9000).length === 2 && R.model.state.connections.every((j) => M(R).find((q) => q.id === j.beam).profile === 'W18X35'), 'both are there, the joints on their own', R.model.state.connections);
  for (const take of ['theirs', 'mine']) { const Q = newRoom(job().toJSON()), m2 = openAt(Q.takeCopy(who('Ben'), PID), true), y = bay(m2, 9000, 'W18X35'); Q.commit({ c: 7, n: 1, u: 'x', by: 'Ana', label: '', ops: [{ o: 'add', path: ['members'], id: y.b, v: { ...structuredClone(m2.state.members.find((q) => q.id === y.b)), holes: [], profile: 'W21X44' } }] }); const z = bring(Q, m2.toJSON(), who('Ben'), { ['number:' + y.b]: take }), l = M(Q).filter((q) => q.type === 'beam' && q.start[1] === 9000); ok(z.r.done && l.length === 1 && l[0].profile === (take === 'mine' ? 'W18X35' : 'W21X44') && Q.model.state.connections.length === 2 && Q.model.state.connections.every((j) => j.beam === l[0].id), 'one of them counts: ' + take, [l, z.r]); }
}
{ // a kept mark, a weld's number and a level in both; copies of a third person with an earlier join by the project's journal only
  const s0 = job(); const R = newRoom(s0.toJSON()), m = openAt(R.takeCopy(who('Ben'), PID), true), b = M(R)[4].id; const kept = (ids, s) => [{ id: 'part:b1', m: 'b1', p: 1, s, ids }]; m.state.keptMarks = kept([b], 'AAAAAAAAAAAAAAAA'); go(m, (tx) => { tx.setLevels([...m.state.levels, { name: 'Mid', z: 2000 }]); });
  const w = { type: 'fillet', leg: 6 }; void w; R.commit({ c: 5, n: 1, u: 'x', by: 'Ana', label: '', ops: [{ o: 'add', path: ['levels'], id: 'Mid', v: { name: 'Mid', z: 2500 } }] });
  const l = bring(R, m.toJSON(), who('Ben'), { 'twice:levels/#Mid': 'mine' }); ok(l.l.clashes.length === 1 && l.l.clashes[0].why === 'twice' && l.l.clashes[0].can.length === 2 && R.model.state.levels.filter((q) => q.name === 'Mid').length === 1 && R.model.state.levels.find((q) => q.name === 'Mid').z === 2000 && R.model.state.keptMarks.length === 1, 'a level both made: one of the two', [l.l.clashes, R.model.state.levels]);
  const fs = await import('node:fs'); for (const n of fs.readdirSync(R.dir)) if (n.startsWith('j-')) fs.rmSync(R.dir + '/' + n); const z = bring(R, m.toJSON(), who('Ben')); ok(z.r.things === 0 && !z.l.clashes.length, 'joined before the server kept a note of it: read from the journal', [z.l.into, z.l.clashes]);
}
for (const old of [true, false]) { // the project is put back to before the join, the copy comes again; and forward again
  const R = newRoom(job().toJSON()), m = openAt(R.takeCopy(who('Ben'), PID), old), q0 = R.q; bay(m, 9000, 'W18X35'); bring(R, m.toJSON(), who('Ben')); const q1 = R.keep(who('Ana'), 'joined'), h = R.live.hash(); ok(R.goBack(q0, who('Ana')) && M(R).length === 5, 'put back');
  R.keep(who('Ana'), 'back'); ok(R.goBack(q1, who('Ana')) && R.live.hash() === h && bring(R, m.toJSON(), who('Ben')).r.things === 0, 'forward again: the copy is known'); R.goBack(q0, who('Ana')); const z = bring(R, m.toJSON(), who('Ben')); ok(z.r.done && M(R).length === 9 && R.model.state.connections.length === 2, 'after going back it goes in once more', [z.l.into, M(R).length]);
}
{ // the Compare tab: two copies put together without a server
  for (const old of [true, false]) {
    const text = job().toJSON(), m1 = openAt(text, old), m2 = openAt(text, old), start = open(text).state; bay(m1, 9000, 'W18X35'); bay(m2, 15000, 'W21X44'); go(m1, (tx) => tx.addRc(cast(0, 0))); go(m2, (tx) => tx.addRc(cast(3000, 0))); go(m1, (tx) => tx.setRcSettings({ fc: 35 })); go(m2, (tx) => tx.setRcSettings({ fy: 520 }));
    go(m1, (tx) => { const g = structuredClone(m1.state.grids); g.x.push({ label: '4', at: 20000 }); tx.setGrids(g); }); go(m2, (tx) => { const g = structuredClone(m2.state.grids); g.y[0].at -= 100; tx.setGrids(g); });
    const o = Mg.ownNumbers(start, m1.state, m2.state, { build }), r = Mg.merge3(start, m1.state, o.state), S = r.state, y = (id) => S.members.find((m) => m.id === id).start[1]; ok(!r.asks.length && (old ? o.n > 6 : o.n === 0), 'nothing to ask', [o.n, r.asks.map((q) => [q.key, q.why])]);
    ok(S.members.length === 13 && S.connections.length === 4 && S.connections.every((c) => y(c.beam) === y(c.column)) && S.annots.every((n) => n.own === n.anchor.part) && S.members.filter((m) => m.attach).every((m) => y(m.attach) === m.start[1]), 'both bays with their own joints', S.connections.map((c) => [c.beam, c.column]));
    ok(S.rc.elements.length === 2 && S.rc.settings.fc === 35 && S.rc.settings.fy === 520 && S.grids.x.length === m1.state.grids.x.length && S.grids.y[0].at === m2.state.grids.y[0].at, 'concrete and grid lines too', [S.rc.settings, S.grids]); ok(!Md.readModel({ ...JSON.parse(m1.toJSON()), ...S }).warnings.length, 'a sound file');
  }
  const text = job().toJSON(), m1 = openAt(text, true), m2 = openAt(text, true), start = open(text).state, a = bay(m1, 9000, 'W18X35'), b = bay(m2, 9000, 'W21X44'); const o = Mg.ownNumbers(start, m1.state, m2.state, { build }), r = Mg.merge3(start, m1.state, o.state, new Map()); ok(r.asks.length === 1 && r.asks[0].list === 'members', 'the same bay in both, one beam other: asked once', r.asks.map((q) => [q.key, q.why])); { const p1 = openAt(text, true), p2 = openAt(text, true), one = (m, profile) => go(m, (tx) => { const id = tx.addMember(beam({ profile, start: [0, 9000, 4000], end: [6000, 9000, 4000] })); tx.addHole(id, { face: 'web', x: 900, y: 0, d: 22 }); }); one(p1, 'W18X35'); one(p2, 'W21X44'); const x = Mg.ownNumbers(start, p1.state, p2.state, { build }), z = Mg.merge3(start, p1.state, x.state, new Map()), k = z.asks[0]; ok(z.asks.length === 1 && k.why === 'twice' && k.options.includes('both') && Mg.merge3(start, p1.state, x.state, new Map([[k.key, 'both']])).state.members.length === 7, 'one beam in both: asked by its place, and both may stay', z.asks.map((q) => [q.key, q.why])); } void a; void b;
  const all = (c) => { const k = new Map(); let x; for (let i = 0; i < 6; i++) { x = Mg.merge3(start, m1.state, o.state, k); for (const q of x.asks) if (!q.choice) k.set(q.key, q.options.includes(c) ? c : 'mine'); if (!x.open) break; } return x; };
  for (const c of ['mine', 'theirs']) { const x = all(c), S = x.state; ok(!x.open && S.members.length === 9 && S.connections.length === 2 && S.members.find((m) => m.start[1] === 9000 && m.type === 'beam').profile === (c === 'mine' ? 'W18X35' : 'W21X44'), 'answered ' + c, [S.members.length, S.connections.length, x.asks.map((q) => q.why)]); }
}
done('team-numbers');
