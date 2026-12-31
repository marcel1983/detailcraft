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
{ // one divides a concrete wall while another divides it, gives it other ends, or takes an older step back: concrete never stands twice in one place, and what does not go in is put back whole
  const { alongside } = await app('gwall.js'), J = JSON.stringify, WALL = (o = {}) => ({ kind: 'wall', phase: 1, a: [0, 0], b: [6000, 0], z0: 0, z1: 3000, t: 200, ...o }), BAR = (u, host) => ({ bar: '#5', shape: 'S', dims: { A: 500 }, frame: { o: [u, 0, 1000], x: [0, 0, 1], y: [0, 1, 0] }, host });
  const walls = (x) => EL(x.model || x.m).filter((e) => e.kind === 'wall'), spans = (x) => J(walls(x).map((w) => [w.a[0], w.b[0]]).sort((p, q) => p[0] - q[0] || p[1] - q[1])), twice = (x) => walls(x).some((w, i, l) => l.some((v, k) => k < i && alongside(w, v)));
  const hands = (x) => (x.model || x.m).state.rc.placed || [], astray = (x) => hands(x).filter((b) => { const w = walls(x).find((e) => e.id === b.host), u = b.frame.o[0]; return !w || u < w.a[0] || u > w.b[0]; }).map((b) => b.id);
  const first = (m) => m.state.rc.elements[0].id, last = (m) => m.state.rc.elements.at(-1).id, cut = (s) => (tx, m) => tx.splitRc(first(m), s), set = (patch) => (tx, m) => tx.updateRc(first(m), patch), bar = (u) => (tx, m) => tx.addPlaced(BAR(u, walls({ m }).find((w) => w.a[0] <= u && u <= w.b[0]).id));
  /** steps: [who, what] one after another, or [[who, what], [who, what]] at the same moment. no: who is told that a step of his did not go in; by: with whose name. */
  const run = async (what, steps, want, { o = {}, no = null, by = null, bars = [1000, 4500], drawn = false } = {}) => {
    const m0 = new Md.Model(Md.starterState('Hall')); go(m0, (tx) => { const id = tx.addRc(WALL(o)); for (const u of bars) tx.addPlaced(BAR(u, id)); });
    const R = newRoom(m0.toJSON()), P = { A: await person(R, who('Ana')), B: await person(R, who('Ben')) }, skipped = { A: 0, B: 0 }; for (const k of 'AB') P[k].c.on('undo-skipped', () => { skipped[k]++; });
    for (const s of steps) { for (const [p, fn] of Array.isArray(s[0]) ? s : [s]) if (typeof fn === 'string') P[p].m[fn](); else P[p].m.change('x', (tx) => fn(tx, P[p].m)); await settle(3); }
    await settle(); ok(spans(R) === J(want), what, [spans(R), P.A.refused, P.B.refused]); ok((drawn || !twice(R)) && !astray(R).length, what + ': nothing twice, each bar in the wall it is of', [spans(R), astray(R), hands(R).map((b) => [b.frame.o[0], b.host])]); ok(same(P.A, R) && same(P.B, R), what + ': all have the same');
    const told = [...'AB'].filter((k) => P[k].refused.length + skipped[k]).join(''); ok(told === (no || ''), what + ': who is told', [told, P.A.refused, P.B.refused]); if (by) ok(why(P[no])?.code === 'changed' && why(P[no]).by === by, what + ': why, and who', why(P[no])); P.A.end(); P.B.end(); return R;
  };
  const halves = [[0, 2000], [2000, 6000]], shorter = set({ b: [5000, 0] }), slope = { tops: [3000, 4000] };
  for (const [name, o] of [['', {}], ['sloped, ', slope]]) {
    for (const s of [1500, 3000]) await run(name + 'both divide it, the second at ' + s, [[['A', cut(2000)], ['B', cut(s)]]], halves, { o, no: 'B', by: 'Ana' });
    await run(name + 'one divides it, the other makes it shorter', [[['A', cut(2000)], ['B', shorter]]], halves, { o, no: 'B', by: 'Ana' });
    await run(name + 'one makes it shorter, the other divides it', [[['A', shorter], ['B', cut(2000)]]], [[0, 5000]], { o, no: 'B', by: 'Ana' });
    await run(name + 'one divides it, the other moves it along', [[['A', cut(2000)], ['B', set({ a: [500, 0], b: [6500, 0] })]]], halves, { o, no: 'B', by: 'Ana' });
    await run(name + 'an undo of a wall put in its place, when that was divided', [['A', (tx, m) => { tx.removeRc([first(m)]); tx.addRc(WALL(o)); }], ['B', cut(2000)], ['A', 'undo']], halves, { o, no: 'A', bars: [] });
    await run(name + 'the same with the undo on its way', [['A', (tx, m) => { tx.removeRc([first(m)]); tx.addRc(WALL(o)); }], [['B', cut(2000)], ['A', 'undo']]], halves, { o, no: 'A', by: 'Ben', bars: [] });
    await run(name + 'divided alone, back and there again', [['A', cut(2000)], ['A', bar(5000)], ['A', 'undo'], ['A', 'undo'], ['A', 'redo'], ['A', 'redo'], ['A', 'undo'], ['A', 'undo'], ['A', 'redo']], halves, { o });
  }
  await run('one moves its start, the other takes his division back', [['A', cut(2000)], ['B', set({ a: [-500, 0] })], ['A', 'undo']], [[-500, 6000]], {});
  await run('divided, and a part of it divided again, then the first undone', [['A', cut(2000)], ['B', (tx, m) => tx.splitRc(last(m), 2000)], ['A', 'undo']], [[0, 2000], [2000, 4000], [4000, 6000]], { no: 'A', bars: [] });
  await run('taken out, then a redo of it after another put it back in two', [['A', cut(2000)], ['A', 'undo'], ['B', cut(3000)], ['A', 'redo']], [[0, 3000], [3000, 6000]], { no: 'A' });
  { // what does not touch the other's change goes in as before
    const R = await run('a name and a cover while another divides it', [[['A', cut(2000)], ['B', set({ name: 'W7' })]], [['A', set({ cover: 50 })], ['B', set({ name: 'W8' })]]], halves), w = EL(R.model)[0]; ok(w.name === 'W8' && w.cover === 50, 'both are there', [w.name, w.cover]);
    const Q = await run('an opening in the part that stays', [[['A', cut(3000)], ['B', set({ open: [{ at: 800, sill: 900, w: 900, h: 900 }] })]]], [[0, 3000], [3000, 6000]]); ok(EL(Q.model)[0].open.length === 1, 'it is there');
    await run('two give it another length, nobody divides it: the last one holds', [[['A', shorter], ['B', set({ b: [4600, 0] })]]], [[0, 4600]], { bars: [1000] }); await run('each moves another end', [[['A', set({ a: [-500, 0] })], ['B', set({ b: [7000, 0] })]]], [[-500, 7000]]);
  }
  // bars placed by hand
  await run('a bar in the part that stays, while another divides it', [[['A', cut(2000)], ['B', bar(700)]]], halves); await run('a bar in the other part: put back', [[['A', cut(2000)], ['B', bar(3300)]]], halves, { no: 'B', by: 'Ana' });
  await run('the bar first: the division is put back', [[['A', bar(3300)], ['B', cut(2000)]]], [[0, 6000]], { no: 'B', by: 'Ana' }); await run('a division taken back when somebody put a bar in its second part', [['A', cut(2000)], ['B', bar(3300)], ['A', 'undo']], halves, { no: 'A' });
  { const [A, B] = [WALL({ a: [6000, 0], b: [6000, 5000] }), WALL({ a: [3000, 0], b: [3000, 4000] })], m0 = new Md.Model(Md.starterState('Hall')); go(m0, (tx) => tx.addRc(WALL())); const R = newRoom(m0.toJSON()), a = await person(R, who('Ana')), b = await person(R, who('Ben'));   // walls drawn on purpose in or on another
    a.m.change('x', (tx) => tx.addRc(A)); b.m.change('x', (tx) => tx.addRc(B)); a.m.change('x', (tx) => tx.addRc(WALL({ z0: 3000, z1: 6000 }))); b.m.change('x', (tx) => tx.addRc(WALL({ a: [1000, 0], b: [4000, 0], t: 300 }))); await settle(); b.m.change('x', (tx) => tx.updateRc(b.m.state.rc.elements.find((e) => e.t === 300).id, { b: [4500, 0] })); await settle(); for (const [p, k] of [[a, 'undo'], [a, 'redo'], [b, 'undo'], [b, 'undo'], [b, 'redo']]) { p.m[k](); await settle(); }
    ok(walls(R).length === 5 && !a.refused.length && !b.refused.length && same(a, R) && same(b, R), 'a corner, a T, one on another and one over another: all go in, there and back', [walls(R).length, a.refused, b.refused]); a.end(); b.end(); }
  { // several edits put together in one request (reserve-ask.js)
    const { gather } = await app('reserve-ask.js'), m = new Md.Model(Md.starterState('Hall')); go(m, (tx) => tx.addRc(WALL())); const text = m.toJSON(), states = [JSON.parse(J(m.state))]; for (const f of [shorter, set({ b: [4800, 0] }), cut(2000)]) { m.change('x', (tx) => f(tx, m)); states.push(JSON.parse(J(m.state))); }
    const h = open(text), H = Live.createLive(() => h), ops = gather(states.slice(1).map((s, i) => Live.stepsBetween(states[i], s))); ok(H.validate(ops) === null, 'made shorter twice and divided, as one', H.validate(ops)); H.apply(ops, 'remote'); ok(spans({ m: h }) === J([[0, 2000], [2000, 4800]]), 'and all of it is there', spans({ m: h }));
    for (const bad of [null, 5, [], { was: 1 }, { was: { a: [0], b: null }, known: 3 }, { beside: [null] }, { on: { a: 'x' } }]) { const k = open(text), K1 = Live.createLive(() => k), o = Live.stepsBetween(states[0], states[1]).map((q) => ('if' in q ? { ...q, if: bad } : q)); ok([null, 'invalid'].includes(K1.validate(o)), 'what cannot be read there breaks nothing', bad); }
  }
  // a copy brought back
  const DOORS = [700, 3700, 5000].map((at) => ({ at, sill: 900, w: 500, h: 900 })), back = async (what, mine, theirs, take, want, asked = 1) => {
    const m0 = new Md.Model(Md.starterState('Hall')); go(m0, (tx) => { const id = tx.addRc(WALL({ open: DOORS })); for (const u of [400, 2700, 5800]) tx.addPlaced(BAR(u, id)); });
    const R = newRoom(m0.toJSON()), a = await person(R, who('Ana')), m = openAt(R.takeCopy(who('Ben'), PID)); for (const f of [mine].flat()) go(m, (tx) => f(tx, m)); for (const f of [theirs].flat()) a.m.change('x', (tx) => f(tx, a.m)); await settle(3);
    const { l, r } = bring(R, m.toJSON(), who('Ben'), (q) => Object.fromEntries(q.clashes.map((c) => [c.id, take]))); await settle(3); const doors = walls(R).flatMap((w) => w.open.map((o) => Math.round(w.a[0] + o.at))).sort((p, q) => p - q);
    ok(r.done && l.clashes.length === asked && spans(R) === J(want), what + ', ' + take, [l.clashes.map((c) => c.id), spans(R)]); ok(!twice(R) && !astray(R).length && hands(R).length === 3 + (what.includes('bar') ? 1 : 0), what + ', ' + take + ': nothing twice, each bar in the wall it is of', [spans(R), hands(R).map((b) => [b.frame.o[0], b.host])]); ok(J(doors) === '[700,3700,5000]', what + ', ' + take + ': no opening is lost', doors); ok(same(a, R), what + ', ' + take + ': the same in the window'); a.end();
  };
  for (const [take, want] of [['mine', [[0, 3000], [3000, 6000]]], ['theirs', halves]]) await back('both divided', cut(3000), cut(2000), take, want);
  for (const [take, want] of [['mine', halves], ['theirs', [[0, 4400], [4400, 6000]]]]) await back('both divided, the other way', cut(2000), cut(4400), take, want);
  await back('longer here, divided there', set({ b: [6300, 0] }), cut(3000), 'mine', [[0, 6300]]); await back('longer here, divided there', set({ b: [6300, 0] }), cut(3000), 'theirs', [[0, 3000], [3000, 6000]]);
  const long = (tx, m) => tx.updateRc(last(m), { b: [6300, 0] }); await back('divided at one place, the rest longer here', [cut(2000), long], cut(2000), 'mine', [[0, 2000], [2000, 6300]]); await back('divided at one place, the rest longer here', [cut(2000), long], cut(2000), 'theirs', halves);
  { const m0 = new Md.Model(Md.starterState('Hall')); go(m0, (tx) => tx.addRc(WALL())); const R = newRoom(m0.toJSON()), a = await person(R, who('Ana')), m = openAt(R.takeCopy(who('Ben'), PID)); go(m, (tx) => cut(2000)(tx, m)); go(m, (tx) => tx.removeRc([first(m)])); a.m.change('x', (tx) => bar(3300)(tx, a.m)); await settle(3);   // the copy keeps only the second part
    const { r } = bring(R, m.toJSON(), who('Ben'), {}); await settle(3); ok(r.done && spans(R) === J([[2000, 6000]]) && hands(R).length === 1 && !astray(R).length && same(a, R), 'divided here and the first part taken out, a bar there: it is of the part that is left', [spans(R), hands(R)]); a.end(); }
  await back('divided here, a bar there', cut(2000), bar(3300), 'theirs', halves, 0); await back('a bar here, divided there', bar(3300), cut(2000), 'theirs', halves, 0);
  // nobody divided it: what somebody drew over it on purpose stops neither an undo nor an ordinary step
  const over = WALL({ a: [4000, 0], b: [7000, 0], t: 300 }), along = [[0, 6000], [4000, 7000]];
  await run('made shorter, another draws a wall over its old end, the undo goes in', [['A', shorter], ['B', (tx) => tx.addRc(over)], ['A', 'undo'], ['A', 'redo'], ['A', 'undo']], along, { bars: [], drawn: true });
  await run('moved along, the same', [['A', set({ a: [400, 0], b: [6400, 0] })], ['B', (tx) => tx.addRc(over)], ['A', 'undo']], along, { bars: [], drawn: true });
  await run('taken out, another draws a new one in its place and divides it: the undo does not put the old one over it', [['A', (tx, m) => { tx.addRc(WALL({ a: [0, 9000], b: [6000, 9000] })); tx.removeRc([first(m)]); }], ['B', (tx) => tx.addRc(WALL())], ['B', (tx, m) => tx.splitRc(last(m), 2000)], ['A', 'undo']], [[0, 2000], [0, 6000], [2000, 6000]], { no: 'A', bars: [] });
  await run('two overlap, one is divided, the move of the other is undone', [['A', (tx) => tx.addRc(over)], ['A', set({ a: [-400, 0], b: [5600, 0] })], ['B', (tx, m) => tx.splitRc(last(m), 1500)], ['A', 'undo']], [[0, 6000], [4000, 5500], [5500, 7000]], { bars: [], drawn: true });
  await run('two give it other ends, one drew over it just before', [[['A', (tx) => tx.addRc(over)], ['A', set({ b: [6500, 0] })], ['B', set({ a: [400, 0], b: [6400, 0] })]]], [[400, 6400], [4000, 7000]], { bars: [], drawn: true });
  // a copy brought back whose second part is no longer as it was divided; walls of concrete and generic ones
  for (const gen of [false, true]) {
    const list = (s) => (gen ? s.genericWalls : s.rc?.elements) || [], f = { cut: (tx, m) => (gen ? tx.splitGeneric(list(m.state)[0].id, 2000) : tx.splitRc(list(m.state)[0].id, 2000)), put: (i, p) => (tx, m) => (gen ? tx.updateGeneric(list(m.state).at(i).id, p) : tx.updateRc(list(m.state).at(i).id, p)) }, first1 = (p) => f.put(0, p), last1 = (p) => f.put(-1, p);
    const join = async (what, mine, theirs, take, want, also = () => true) => {
      const name = (gen ? 'generic, ' : '') + what + ', ' + take, m0 = new Md.Model(Md.starterState('Hall')), { kind, ...rest } = WALL({ open: [700, 5000].map((at) => ({ at, sill: 900, w: 500, h: 900, ...(gen ? { kind: 'window' } : {}) })) }); go(m0, (tx) => (gen ? tx.addGeneric({ type: 'existing', ...rest }) : tx.addRc({ kind, ...rest })));
      const R = newRoom(m0.toJSON()), a = await person(R, who('Ana')), m = openAt(R.takeCopy(who('Ben'), PID)); for (const g of mine) go(m, (tx) => g(tx, m)); for (const g of theirs) a.m.change('x', (tx) => g(tx, a.m)); await settle(3);
      let l = R.plan(m.toJSON(), null, who('Ben'), PID), say = {}; const id = l.id; for (let i = 0; i < 2; i++) { say = Object.fromEntries(l.clashes.map((c) => [c.id, take])); l = R.look(id, say, who('Ben')); } R.join3(id, say, R.q, who('Ben'), 'joined'); await settle(3);
      const got = list(R.model.state).map((w) => [w.a[0], w.b[0]]).sort((p, q) => p[0] - q[0]); ok(J(got) === J(want) && also(list(R.model.state), l), name, [got, l.clashes.map((c) => c.id), l.refused]); ok(same(a, R), name + ': the same in the window'); a.end();
    };
    const whole = [[0, 6500]], longer = [[0, 2000], [2000, 6300]];
    await join('divided and the rest longer, the wall longer there', [f.cut, last1({ b: [6300, 0] })], [first1({ b: [6500, 0] })], 'mine', longer); await join('divided and the rest longer, the wall longer there', [f.cut, last1({ b: [6300, 0] })], [first1({ b: [6500, 0] })], 'theirs', whole);
    if (!gen) await join('divided and the rest longer, the wall higher there: all of it is refused and named', [f.cut, last1({ b: [6300, 0] })], [first1({ z1: 3300 })], 'mine', [[0, 6000]], (_, l) => l.refused.length === 1);
    for (const take of ['mine', 'theirs']) {
      await join('divided at one place, the first named here, the rest higher there', [f.cut, first1({ name: 'M1' })], [f.cut, last1({ z1: 3300 })], take, halves, (w) => w.find((x) => x.a[0] === 0).name === 'M1' && w.find((x) => x.a[0] === 2000).z1 === (take === 'mine' ? 3000 : 3300));
      await join('divided at one place, an opening gone here, the rest higher here', [f.cut, first1({ open: [] }), last1({ z1: 3300 })], [f.cut], take, halves, (w) => (w.find((x) => x.a[0] === 0).open || []).length === (take === 'mine' ? 0 : 1));
      await join('made thicker and divided, divided there', [first1({ t: 300 }), f.cut], [f.cut], take, halves);
    }
  }
}
{ // the same of a concrete column divided at a height, with its corbels
  const Cb = await app('corbel.js'), J = JSON.stringify, id = (m, i = 0) => EL(m).at(i).id, corbel = (name, z, i = 0) => (tx, m) => { tx.s.corbels = Cb.cleanCorbels([...(tx.s.corbels || []), { id: name, name: 'C', h: 400, h1: 200, proj: 200, host: { el: id(m, i), face: 0, z } }]); };
  const cut = (z, i = 0) => (tx, m) => tx.splitColumn(id(m, i), [z]), set = (p, i = 0) => (tx, m) => tx.updateRc(id(m, i), p), tall = (s) => J(s.rc.elements.map((e) => [e.z0, e.z1]).sort((p, q) => p[0] - q[0]));
  const seated = (s) => s.corbels.every((c) => { const e = s.rc.elements.find((x) => x.id === c.host?.el), z = c.host?.z - c.h / 2; return e && z > e.z0 && z < e.z1; }), start = () => { const m = new Md.Model(Md.starterState('Hall')); go(m, (tx) => tx.addRc(cast(0, 0, { z1: 9000 }))); go(m, (tx) => corbel('cb1', 8000)(tx, m)); return m; };
  const halves = [[0, 3000], [3000, 9000]], live = async (what, steps, want, no = null, n = 1) => {
    const R = newRoom(start().toJSON()), P = { A: await person(R, who('Ana')), B: await person(R, who('Ben')) }, skipped = { A: 0, B: 0 }; for (const k of 'AB') P[k].c.on('undo-skipped', () => { skipped[k]++; });
    for (const s of steps) { for (const [p, f] of Array.isArray(s[0]) ? s : [s]) if (typeof f === 'string') P[p].m[f](); else P[p].m.change('x', (tx) => { f(tx, P[p].m); return true; }); await settle(3); }
    const s = R.model.state; ok(tall(s) === J(want) && s.corbels.length === n && seated(s), 'a column: ' + what, [tall(s), s.corbels]); ok(same(P.A, R) && same(P.B, R) && [...'AB'].filter((k) => P[k].refused.length + skipped[k]).join('') === (no || ''), 'a column: ' + what + ': all the same, and who is told', [P.A.refused, P.B.refused, skipped]); if (no === 'B') ok(why(P.B)?.by === 'Ana', 'a column: ' + what + ': by whom', why(P.B)); P.A.end(); P.B.end(); };
  await live('both divide it', [[['A', cut(3000)], ['B', cut(5000)]]], halves, 'B'); await live('divided, made shorter', [[['A', cut(3000)], ['B', set({ z1: 8500 })]]], halves, 'B'); await live('made shorter, divided', [[['A', set({ z1: 8500 })], ['B', cut(3000)]]], [[0, 8500]], 'B');
  await live('alone, back and there again', [['A', cut(3000)], ['A', 'undo'], ['A', 'redo'], ['A', 'undo'], ['A', 'redo']], halves); await live('another width at that moment', [[['A', cut(3000)], ['B', set({ w: 500 })]]], halves);
  await live('a corbel on the part that stays', [[['A', cut(3000)], ['B', corbel('cb2', 2000)]]], halves, null, 2); await live('a corbel on the other part: put back', [[['A', cut(3000)], ['B', corbel('cb2', 6000)]]], halves, 'B'); await live('that corbel first', [[['A', corbel('cb2', 6000)], ['B', cut(3000)]]], [[0, 9000]], 'B', 2);
  await live('a division undone when somebody put a corbel on its second part', [['A', cut(3000)], ['B', corbel('cb2', 6000, -1)], ['A', 'undo']], halves, 'A', 2);
  const join = async (what, mine, theirs, take, want, n = 1) => { const R = newRoom(start().toJSON()), a = await person(R, who('Ana')), m = openAt(R.takeCopy(who('Ben'), PID)); for (const f of mine) go(m, (tx) => f(tx, m)); for (const f of theirs) a.m.change('x', (tx) => { f(tx, a.m); return true; }); await settle(3); const { l, r } = bring(R, m.toJSON(), who('Ben'), (q) => Object.fromEntries(q.clashes.map((c) => [c.id, take]))); await settle(3);
    const s = R.model.state; ok(r.done && tall(s) === J(want) && s.corbels.length === n && seated(s) && same(a, R), 'a column in a copy: ' + what + ', ' + take, [tall(s), s.corbels, l.clashes.map((c) => c.id), r.refused]); a.end(); };
  for (const [take, one, two, three] of [['mine', halves, [[0, 3000], [3000, 9500]], halves], ['theirs', [[0, 5000], [5000, 9000]], halves, [[0, 8500]]]]) {
    await join('both divided', [cut(3000)], [cut(5000)], take, one); await join('at one height, the rest higher here', [cut(3000), set({ z1: 9500 }, -1)], [cut(3000)], take, two); await join('divided here, shorter there', [cut(3000)], [set({ z1: 8500 })], take, three);
    await join('divided here, a corbel there', [cut(3000)], [corbel('cb2', 6000)], take, halves, 2); await join('a corbel here, divided there', [corbel('cb2', 6000)], [cut(3000)], take, halves, 2);
  }
}
done('team-concrete');
