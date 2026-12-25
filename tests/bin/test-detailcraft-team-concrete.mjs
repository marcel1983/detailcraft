#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** Concrete, grid lines and levels sent, checked and joined one by one (app/state-lists.js, live.js, central-join.js, central-rights.js; server/room.mjs): two people at once, one away, a copy joined, rights by
 *  phase, and a window from before. Run: node bin/test-detailcraft-team-concrete.mjs */
import { Md, Live, app, ok, done, settle, who, beam, cast, newRoom, person, same, why, go, open, openAt, bring, PID, K } from '../lib/room-kit.mjs';
const S = await app('state-lists.js'), { phaseWhy } = await app('central-rights.js');
const base = () => { const m = new Md.Model(Md.starterState('Shed')); go(m, (tx) => { for (let i = 0; i < 4; i++) tx.addRc(cast(i * 3000, 0, { phase: i === 3 ? 2 : 1 })); tx.addMember(beam()); }); return m; };
const W = (m) => m.state.rc?.elements.map((e) => e.w), EL = (m) => m.state.rc.elements;

{ // two at once
  const R = newRoom(base().toJSON()), a = await person(R, who('Ana')), b = await person(R, who('Ben')), [r1, , r3] = EL(R.model).map((e) => e.id);
  a.m.change('a', (tx) => tx.updateRc(r1, { w: 500 })); b.m.change('b', (tx) => tx.updateRc(r3, { w: 700 })); await settle();
  ok(W(R.model).join() === '500,400,700,400' && same(a, R) && same(b, R) && !a.refused.length && !b.refused.length, 'two columns, two people: both stay', W(R.model));
  a.m.change('a', (tx) => tx.addRc(cast(20000, 0))); b.m.change('b', (tx) => tx.addRc(cast(23000, 0))); await settle();
  ok(EL(R.model).length === 6 && same(a, R) && same(b, R), 'each adds one: both there', EL(R.model).length);
  a.m.change('a', (tx) => tx.updateRc(r1, { z1: 4500 })); b.m.change('b', (tx) => tx.updateRc(r1, { cover: 50 })); await settle();
  ok(EL(R.model)[0].z1 === 4500 && EL(R.model)[0].cover === 50 && same(a, R) && same(b, R), 'two settings of one column: both stay', [EL(R.model)[0].z1, EL(R.model)[0].cover]);
  a.m.change('a', (tx) => tx.setRcSettings({ fc: 35 })); b.m.change('b', (tx) => tx.setRcSettings({ fy: 520 })); await settle();
  ok(R.model.state.rc.settings.fc === 35 && R.model.state.rc.settings.fy === 520 && same(a, R) && same(b, R), 'two settings of the concrete: both stay', R.model.state.rc.settings);
  a.m.change('a', (tx) => tx.removeRc([r3])); b.m.change('b', (tx) => tx.updateRc(r3, { w: 800 })); await settle();
  ok(!EL(R.model).some((e) => e.id === r3) && why(b)?.code === 'deleted' && why(b).by === 'Ana' && same(b, R), 'one deletes it, the other changes it: he is told by whom', why(b));
  // grid lines and levels
  const grid = (p, f) => p.m.change('grid', (tx) => { const g = structuredClone(p.m.state.grids); f(g); g.x.sort((x, y) => x.at - y.at); tx.setGrids(g); });
  grid(a, (g) => { g.x[0].label = '1A'; }); grid(b, (g) => { g.x[1].at += 250; }); await settle();
  ok(R.model.state.grids.x[0].label === '1A' && R.model.state.grids.x[1].at === 6250 && same(a, R) && same(b, R), 'one names a line, the other moves one', R.model.state.grids.x);
  grid(a, (g) => g.x.push({ label: '9', at: 3000 })); grid(b, (g) => g.x.push({ label: '8', at: 2000 })); await settle();
  ok(R.model.state.grids.x.map((g) => g.label).join() === '1A,8,9,2,3' && same(a, R) && same(b, R), 'each adds a line: both, in their order', R.model.state.grids.x);
  grid(a, (g) => { g.x.find((q) => q.label === '9').at = 99000; }); grid(b, (g) => { g.x.find((q) => q.label === '8').at = 98000; }); await settle();
  ok(R.model.state.grids.x.map((g) => g.label).join() === '1A,2,3,8,9' && same(a, R) && same(b, R), 'lines moved past others stay in order', R.model.state.grids.x);
  grid(a, (g) => { g.x[1].label = 'P'; }); grid(b, (g) => { g.x[1].label = 'Q'; }); await settle();
  ok(R.model.state.grids.x[1].label !== '2' && R.model.state.grids.x.length === 5 && b.refused.length === 2 && same(a, R) && same(b, R), 'one line named by both: the second is told, there is no line twice', [R.model.state.grids.x, why(b)]);
  const lv = (p, l) => p.m.change('level', (tx) => tx.setLevels([...p.m.state.levels, l])); lv(a, { name: 'Roof', z: 9000 }); lv(b, { name: 'Mid', z: 2000 }); await settle();
  ok(R.model.state.levels.map((l) => l.z).join() === '0,2000,4000,9000' && same(a, R) && same(b, R), 'each adds a level', R.model.state.levels);
  const n = R.model.state.levels.length; a.m.undo(); await settle(); ok(R.model.state.levels.length === n - 1 && !R.model.state.levels.some((l) => l.name === 'Roof') && same(b, R), 'undo takes back his own level only', R.model.state.levels);
  // the last ones gone at once: a model needs a level
  a.m.change('x', (tx) => tx.setLevels([a.m.state.levels[0]])); b.m.change('x', (tx) => tx.setLevels([b.m.state.levels[1]])); await settle();
  ok(R.model.state.levels.length >= 1 && same(a, R) && same(b, R), 'levels taken away by both: one stays', R.model.state.levels);
  // hand made: a whole list at once
  const h = R.live.hash(); R.message(a.line, { t: 'edit', n: ++a.c.n, b: { label: 'x', ops: [{ o: 'put', path: ['rc', 'elements'], v: [] }], touched: [] } }); R.message(a.line, { t: 'edit', n: ++a.c.n, b: { label: 'x', ops: [{ o: 'put', path: ['levels'], v: [{ name: 'x', z: 1 }] }], touched: [] } }); await settle();
  ok(R.live.hash() === h, 'a whole list in one step does not go in');
  const bad = (ops) => { R.message(a.line, { t: 'edit', n: ++a.c.n, b: { label: 'x', ops, touched: [] } }); return R.live.hash() === h; }, id = EL(R.model)[0].id;
  ok(bad([{ o: 'put', path: ['rc', 'elements', '#' + id, 'w'], v: 'wide' }]) && bad([{ o: 'put', path: ['rc', 'elements', '#' + id, 'id'], v: 'r9' }]) && bad([{ o: 'put', path: ['grids', 'x', '#3', 'label'], v: 'Z' }]) && bad([{ o: 'put', path: ['levels', '#Mid', 'z'], v: 'high' }]) && bad([{ o: 'add', path: ['rc', 'elements'], id: 'r99', v: { id: 'r99', kind: 'dome' } }]) && bad([{ o: 'add', path: ['grids', 'x'], id: 'zz', v: { label: 'zz' } }]), 'things no reader of a file would keep are refused one by one');
  a.end(); b.end();
}
{ // the first concrete of a model, by both at once; and the last gone
  const m = new Md.Model(Md.starterState('Empty')), R = newRoom(m.toJSON()), a = await person(R, who('Ana')), b = await person(R, who('Ben'));
  a.m.change('a', (tx) => { tx.addRc(cast(0, 0)); tx.setRcSettings({ fc: 40 }); }); b.m.change('b', (tx) => tx.addRc(cast(3000, 0))); await settle();
  ok(EL(R.model).length === 2 && R.model.state.rc.settings.fc === 40 && same(a, R) && same(b, R), 'both put the first element', [R.model.state.rc, a.refused, b.refused]);
  b.m.undo(); await settle(); ok(EL(R.model).length === 1 && same(a, R) && same(b, R), 'undo of one leaves the other');
  const R2 = newRoom(new Md.Model(Md.starterState('Empty')).toJSON()), c = await person(R2, who('Ana')), was = R2.live.hash(); c.m.change('a', (tx) => tx.addRc(cast(0, 0))); await settle(); c.m.undo(); await settle();
  ok(!R2.model.state.rc && !c.m.state.rc && R2.live.hash() === was, 'the only one taken back: no concrete in the model, as before', R2.model.state.rc);
  for (const p of [a, b, c]) p.end();
}
{ // away, and back
  const R = newRoom(base().toJSON()), a = await person(R, who('Ana')), b = await person(R, who('Ben')), [r1, r2, r3] = EL(R.model).map((e) => e.id);
  b.off(); b.m.change('b', (tx) => tx.updateRc(r3, { w: 700 })); b.m.change('b2', (tx) => tx.addRc(cast(30000, 0))); b.m.change('b3', (tx) => tx.updateRc(r1, { w: 350 })); b.m.change('b4', (tx) => tx.setLevels([...b.m.state.levels, { name: 'Pit', z: -1500 }]));
  a.m.change('a', (tx) => tx.updateRc(r1, { w: 500 })); a.m.change('a2', (tx) => tx.updateRc(r2, { w: 600 })); a.m.change('a3', (tx) => tx.setLevels([...a.m.state.levels, { name: 'Roof', z: 9000 }])); await settle(); K.now += 3 * 864e5; await b.on();
  ok(W(R.model).join() === '500,600,700,400,400' && R.model.state.levels.length === 4 && same(a, R) && same(b, R), 'three days away: his columns are in, and of the one both changed the project keeps its own', [W(R.model), R.model.state.levels]);
  ok(why(b)?.code === 'changed' && why(b).by === 'Ana' && b.refused.length === 1, 'and he is told which one, and by whom', b.refused);
  a.end(); b.end();
}
{ // a copy joined
  const R = newRoom(base().toJSON()), a = await person(R, who('Ana')), text = R.takeCopy(who('Ben'), PID), m = openAt(text), [r1, r2, r3, r4] = EL(m).map((e) => e.id);
  go(m, (tx) => { tx.updateRc(r1, { w: 350 }); tx.updateRc(r3, { w: 700 }); tx.addRc(cast(30000, 0, { name: 'C9' })); const g = structuredClone(m.state.grids); g.y.push({ label: 'C', at: 12000 }); tx.setGrids(g); tx.setLevels([...m.state.levels, { name: 'Pit', z: -1500 }]); tx.setRcSettings({ fy: 520 }); });
  a.m.change('a', (tx) => tx.updateRc(r1, { w: 500 })); a.m.change('a', (tx) => tx.updateRc(r2, { w: 600 })); a.m.change('a', (tx) => tx.setRcSettings({ fc: 35 })); a.m.change('a', (tx) => tx.removeRc([r4])); await settle();
  const { l, r } = bring(R, m.toJSON(), who('Ben')); await settle();
  ok(l.clashes.length === 1 && l.clashes[0].what.list === 'rc/elements' && l.clashes[0].what.word === 'column' && l.clashes[0].field === 'w', 'one column clashes, not the concrete', l.clashes);
  ok(r.done && W(R.model).join() === '500,600,700,400' && R.model.state.levels[0].name === 'Pit' && R.model.state.grids.y.length === 3 && R.model.state.rc.settings.fc === 35 && R.model.state.rc.settings.fy === 520 && same(a, R), 'and the rest goes in beside the work of the others', [W(R.model), l.refused]);
  ok(l.into.some((d) => d.what.list === 'grids/y' && d.what.name === 'C') && l.into.some((d) => d.what.list === 'levels' && d.what.name === 'Pit') && l.into.some((d) => d.what.name === 'C9' && d.how === 'add'), 'the list says each thing', l.into.map((d) => d.what));
  a.end();
}
{ // rights by phase
  const R = newRoom(base().toJSON()), one = await person(R, who('Eva', ['detail'], [1])), [r1, , , r4] = EL(R.model).map((e) => e.id);
  one.m.change('x', (tx) => tx.updateRc(r1, { w: 450 })); one.m.change('y', (tx) => tx.addRc(cast(9000, 9000))); await settle(); ok(W(R.model).join() === '450,400,400,400,400' && !one.refused.length, 'who has phase 1 details its concrete', why(one));
  one.m.change('x', (tx) => tx.updateRc(r4, { w: 450 })); await settle(); ok(why(one)?.code === 'phase' && why(one).phase === 2 && same(one, R), 'not the concrete of phase 2', why(one));
  one.m.change('x', (tx) => tx.updateRc(r1, { phase: 2 })); await settle(); ok(why(one)?.phase === 2 && EL(R.model)[0].phase === 1, 'nor moves one into it');
  one.m.change('x', (tx) => tx.setRcSettings({ fc: 50 })); await settle(); ok(why(one)?.code === 'whole' && same(one, R), 'the settings belong to the whole job', why(one));
  one.m.change('x', (tx) => tx.removeRc([r1, r4])); await settle(); ok(EL(R.model).length === 5 && why(one).code === 'phase', 'nor deletes a piece of another phase among his own');
  one.m.change('x', (tx) => tx.setLevels([...one.m.state.levels, { name: 'X', z: 100 }])); await settle(); ok(why(one)?.code === 'whole', 'levels are of the whole job');
  ok(phaseWhy([1], [{ o: 'ord', path: ['rc', 'elements'], v: [] }], R.model.state, R.model.state)?.code === 'whole' && phaseWhy([1], [{ o: 'put', path: ['rc', 'loose', '#x1', 'mark'], v: 'a' }], R.model.state, R.model.state)?.code === 'whole', 'nor the order of the list, nor loose bars');
  one.end();
}
{ // a window from before: refused, its work kept, and read by the new one
  const R = newRoom(base().toJSON()), a = await person(R, who('Ana')), p = await person(R, who('Ben')); const [r1, r2, r3] = EL(R.model).map((e) => e.id), token = { c: p.c.c, token: p.c.token };
  p.end(); const seen = []; p.R = R; R.lines.set('old', (m) => seen.push(m)); R.join('old', who('Ben'), { v: 1, app: 'detailcraft', schema: 12, name: 'Ben' }); ok(seen[0]?.t === 'deny' && seen[0].b.reason === 'version' && !R.conns.has('old'), 'a window from before is not let in, and told why', seen); R.lines.delete('old');
  // what number 12 wrote: the whole list
  const was = JSON.parse(JSON.stringify(R.model.state)), now = structuredClone(was.rc.elements); now[2].w = 777; now.push({ ...now[0], id: 'r2000009', x: 40000 }); const lev = [...was.levels, { name: 'Old', z: 7000 }];
  const kept = { n: p.c.n + 1, label: 'old', kind: 'do', ops: [{ o: 'g', g: 's1' }, { o: 'put', path: ['rc', 'elements'], v: now }, { o: 'put', path: ['levels'], v: lev }, { o: 'put', path: ['grids', 'x'], v: was.grids.x.slice(1) }], inverse: [{ o: 'g', g: 's1' }, { o: 'put', path: ['rc', 'elements'], v: was.rc.elements }, { o: 'put', path: ['levels'], v: was.levels }, { o: 'put', path: ['grids', 'x'], v: was.grids.x }], touched: [{ k: 'meta:rc/elements', m: 'p', f: 'v' }] };
  a.m.change('a', (tx) => { tx.updateRc(r1, { w: 555 }); tx.setLevels([...a.m.state.levels, { name: 'New', z: 8000 }]); }); await settle();
  const e = Live.newerEdit(kept); ok(e.ops.every((o) => o.o === 'g' || o.path.join('/') !== 'rc/elements' || o.o === 'add') && !e.touched.some((t) => t.k === 'meta:rc/elements'), 'its edit becomes one for each thing', e.ops);
  ok(Live.newerEdit(e) === e || JSON.stringify(Live.newerEdit(e)) === JSON.stringify(e), 'read once more it stays as it is');
  const b = await person(R, who('Ben'), { resume: { ...token, n: kept.n, pending: [{ ...e, applied: false, sent: false, of: null }] }, away: { q: 0, n: kept.n, closed: true } }); await settle(10);
  ok(W(R.model).join() === '555,400,777,400,400' && R.model.state.levels.map((l) => l.name).join() === [...was.levels.map((l) => l.name), 'Old', 'New'].join() && R.model.state.grids.x.length === 2 && same(a, R) && same(b, R), 'and goes in beside what the others did', [W(R.model), R.model.state.levels, b.refused, why(b)]);
  const first = { ops: [{ o: 'put', path: ['rc'], v: { settings: was.rc.settings, elements: [was.rc.elements[0]], loose: [] } }], inverse: [{ o: 'put', path: ['rc'], x: 1 }], touched: [] }, f = Live.newerEdit(first); ok(f.ops.length === 1 && f.ops[0].o === 'add' && f.inverse[0].o === 'del', 'the first concrete of a window from before', f);
  a.end(); b.end();
}
{ // files
  const m = base(), t = m.toJSON(); ok(open(t).toJSON() === t, 'the file is as before'); const s = structuredClone(m.state); s.grids.x.reverse(); S.inOrder(s); ok(s.grids.x[0].label === '1' && S.split(['rc', 'elements', '#r1', 'w']).rest[0] === 'w' && S.split(['rc', 'settings', 'fc']).list === 'rc' && S.split(['members'], 'm1').id === 'm1' && S.split(['levels', '#a/b']).id === 'a/b', 'paths');
  const plain = JSON.parse(JSON.stringify(m.state)), twice = structuredClone(plain); twice.grids.x.push({ label: '1', at: 90000 }); const ops = Live.stepsBetween(plain, twice), x = Live.putSteps(structuredClone(plain), ops); ok(JSON.stringify(x.grids) === JSON.stringify(twice.grids), 'two lines with one name still go as a list', ops);
}
{ // in the Compare tab, what each of two people set in one concrete column is said with its values: without them nobody can choose
  const { compareModels } = await app('cmp-diff.js'), { mountWords } = await app('cmp-words.js'), { build } = await app('build.js'), { markParts } = await app('marks.js'), full = (m) => { const built = build(m.state); return { state: m.state, built, marks: markParts(built) }; };
  const m = base(), n = open(m.toJSON()), r = EL(m)[0].id; go(n, (tx) => tx.updateRc(r, { w: 707, name: 'C9', ties: { ...EL(n)[0].ties, s: 175 } })); const A = full(m), B = full(n), C = compareModels(A, B, { way: 'ids' }), l = mountWords(C, A, B).changes(C.rows.find((q) => q.list === 'rc')).join(' / ');
  ok(/Width: 400 \u2192 707/.test(l) && /C9/.test(l) && /175/.test(l) && !/Other settings/.test(l), 'concrete with its values', l);
}
{ // who loses is told what, and by whom
  const { overText } = await app('central.js'), R = newRoom(base().toJSON()), a = await person(R, who('Ana')), b = await person(R, who('Ben')), m1 = R.model.state.members[0].id, r1 = EL(R.model)[0].id, over = (p) => p.says.filter((x) => x.dc === 'over');
  a.m.change('a', (tx) => tx.updateMember(m1, { profile: 'W18X35' })); b.m.change('b', (tx) => tx.updateMember(m1, { profile: 'W21X44' })); await settle();
  const o = over(a); ok(R.model.state.members[0].profile === 'W21X44' && o.length === 1 && !over(b).length && o[0].by === 'Ben' && o[0].list[0].field === 'profile' && o[0].list[0].to === 'W21X44', 'the first of two is told', [o, over(b)]);
  ok(/^Ben set this at the same moment as you: Beam b1 .*profile.*W21X44/.test(overText(o[0])[0]), 'in words', overText(o[0]));
  a.m.change('a', (tx) => tx.updateMember(m1, { profile: 'W16X31' })); await settle(); b.m.change('b', (tx) => tx.updateMember(m1, { profile: 'W18X35' })); await settle(); ok(over(a).length === 1, 'who changes it later, having seen it, tells nobody');
  a.m.change('a', (tx) => tx.updateMember(m1, { material: 'A36' })); b.m.change('b', (tx) => tx.updateMember(m1, { material: 'A36' })); await settle(); ok(over(a).length === 1, 'nor who sets the same');
  a.m.change('a', (tx) => tx.updateRc(r1, { w: 900 })); b.m.change('b', (tx) => tx.removeRc([r1])); await settle(); ok(over(a).length === 2 && over(a)[1].list[0].how === 'del' && /^Ben deleted Concrete column\b/.test(overText(over(a)[1])[0]), 'and of what is deleted under his hands', overText(over(a)[1] || {}));
  a.m.change('a', (tx) => tx.updateMember(m1, { rotation: 90 })); a.off(); b.m.change('b', (tx) => tx.updateMember(m1, { rotation: 45 })); await settle(); ok(over(a).length === 2, 'gone at that moment'); await a.on(); ok(over(a).length === 3 && over(a)[2].list[0].field === 'rotation' && same(a, R), 'he is told when he is back', over(a)[2]);
  a.m.change('a', (tx) => tx.updateMember(m1, { note: 'x' })); R.message(b.line, { t: 'edit', n: ++b.c.n, b: { label: 'x', seen: 'no', ops: [{ o: 'put', path: ['members', '#' + m1, 'phase'], v: 1 }], touched: [] } }); await settle(); ok(same(a, R), 'a word that is no number is nothing'); a.end(); b.end();
}
done('team-concrete');
