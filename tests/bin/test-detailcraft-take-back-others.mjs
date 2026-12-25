#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** Changes taken back (server/take-back.mjs, last-word.mjs, back-room.mjs): what somebody else said last is never written over without a question, and nothing comes back into a place that is taken. Made-up people and models only.
 *  Run: node bin/test-detailcraft-take-back-others.mjs */
import { Md, Live, ok, done, who, beam, column, cast, newRoom, go, openAt, K } from '../lib/room-kit.mjs';
const Ana = who('Ana'), Ben = who('Ben'), Leo = who('Leo'), S = (R) => R.model.state, M = (R, id) => S(R).members.find((m) => m.id === id);
const start = (n = 4, more = null) => { const m = new Md.Model(Md.starterState('Shed')); go(m, (tx) => { for (let i = 0; i < n; i++) tx.addMember(beam({ start: [0, i * 2000, 4000], end: [6000, i * 2000, 4000] })); more?.(tx); }); return newRoom(m.toJSON()); };
let now = K.now;
/** An edit as a window makes it; → its number. */
const edit = (R, w, fn) => { const m = openAt(R.fileAt(R.q)), a = JSON.parse(JSON.stringify(m.state)); go(m, (tx) => fn(tx, m.state)); const ops = Live.stepsBetween(a, m.state), no = R._decide(null, ops, [], 0, w); if (no) throw new Error(JSON.stringify(no)); K.now = now += 60e3; const why = R.commit({ c: w.name.charCodeAt(0), n: ++K.n, u: w.id, by: w.name, label: 'x', ops }); if (why) throw new Error(JSON.stringify(why)); return R.q; };
const plan = (R, qs) => R.back.plan(qs, Leo, 'Taken back: {who} ({n})'), yes = (l, v = 'mine') => Object.fromEntries(l.clashes.map((c) => [c.id, v]));
const take = async (R, qs, how = {}) => { K.now = now += 60e3; const l = await plan(R, qs), t = typeof how === 'function' ? how(l) : how, look = R.look(l.id, t, Leo), r = R.join3(l.id, t, R.q, Leo, '', 1e6); return { l, look, r }; };
const sound = (R) => { const t = R.model.toJSON(), r = Md.readModel(t); return !r.warnings.length && !r.cut; }, code = async (f) => { try { await f(); return 'fine'; } catch (e) { return e.code || String(e.stack); } };
const set = (id, o) => (tx) => tx.updateMember(id, o), ids = (l) => l.clashes.map((c) => c.id).join();

{ // the same value again is a word too
  const R = start(), a = edit(R, Ana, set('m1', { profile: 'W18X35' })); edit(R, Ben, set('m1', { profile: 'W21X44' })); edit(R, Ben, set('m1', { profile: 'W18X35' }));
  let { l } = await take(R, [a]); ok(M(R, 'm1').profile === 'W18X35' && l.things === 0, 'what Ben set last stays, though it is what Ana had set', l.into); ok(ids(l) === 'both:members/#m1/profile' && l.clashes[0].by === 'Ben' && l.clashes[0].take === 'theirs' && JSON.parse(l.clashes[0].theirs) === 'W18X35' && JSON.parse(l.clashes[0].mine) === 'W16X31', 'and is a question', l.clashes); ok(l.undo.staysN === 0, 'which is not listed a second time', l.undo.stays);
  const k = await take(R, [a], yes); ok(M(R, 'm1').profile === 'W16X31' && !k.look.undo.staysN, 'said so, it goes back, and is not said to stay', k.look.undo.stays);
  // Ben's own change was taken back: then it is Ana's word again
  const b = edit(R, Ana, set('m2', { profile: 'W18X35' })), c = edit(R, Ben, set('m2', { profile: 'W21X44' })); await take(R, [c]); ok(M(R, 'm2').profile === 'W18X35', 'Ben’s goes back'); ({ l } = await take(R, [b])); ok(!l.clashes.length && M(R, 'm2').profile === 'W16X31', 'what was itself taken back asks nothing', l.clashes);
}
{ // deleted, taken back, deleted by somebody else
  const R = start(), a = edit(R, Ana, (tx) => tx.removeMembers(['m4'])); await take(R, [a]); ok(M(R, 'm4'), 'it is there again'); edit(R, Ben, (tx) => tx.removeMembers(['m4'])); const { l } = await take(R, [a]); ok(!M(R, 'm4') && ids(l) === 'gone:members/#m4' && l.clashes[0].by === 'Ben', 'what Ben deleted himself stays deleted, and is a question', l.clashes); await take(R, [a], yes); ok(M(R, 'm4') && sound(R), 'said so, it comes back');
}
{ // worked on and put back as it was; a phase; the settings of the concrete
  const R = start(); let id; const a = edit(R, Ana, (tx) => { id = tx.addMember(beam({ start: [0, 9000, 0], end: [3000, 9000, 0] })); }); edit(R, Ben, set(id, { rotation: 90 })); edit(R, Ben, set(id, { rotation: 0 })); let { l } = await take(R, [a]); ok(M(R, id) && ids(l) === 'worked:members/#' + id && l.clashes[0].did[0].field === 'rotation', 'a new piece Ben turned, and turned back, stays', l.clashes);
  const p = edit(R, Ana, (tx) => tx.addPhase('North')), r = edit(R, Ana, (tx) => tx.renamePhase(2, 'East')); void p; edit(R, Ben, (tx) => tx.renamePhase(2, 'West')); edit(R, Ben, (tx) => tx.renamePhase(2, 'East')); ({ l } = await take(R, [r])); ok(S(R).phases.find((x) => x.n === 2).name === 'East' && l.clashes[0]?.why === 'list' && l.clashes[0].by === 'Ben', 'so does the name of a phase', [l.clashes, S(R).phases]);
}
for (const more of [0, 1, 2]) {
  const R = start(), q = [edit(R, Ana, (tx) => tx.setRcSettings({ fy: 520 }))]; edit(R, Ben, (tx) => tx.setRcSettings({ fc: 35 })); if (more === 1) q.push(edit(R, Ana, set('m1', { rotation: 90 }))); if (more < 2) edit(R, Ben, (tx) => tx.addRc(cast(0, 0)));
  const { l } = await take(R, q), s = S(R).rc?.settings; ok(s?.fc === 35 && s.fy === 420 && !l.clashes.length && sound(R), 'Ben’s f’c stays, Ana’s fy goes back (' + more + ')', [s, l.into]);
}
{ // a joint where somebody has put another one
  const cols = (tx) => { tx.addMember(column(0, 0)); tx.addMember(column(6000, 0)); tx.addConnection({ type: 'endplate', beam: 'm1', end: 'start', column: 'm2' }); }, ends = (R) => S(R).connections.map((c) => [c.type, c.end].join(' ')).join();
  for (const type of ['endplate', 'sheartab']) {
    const R = start(1, cols), j = S(R).connections[0].id, a = edit(R, Ana, (tx) => tx.removeConnections([j])); edit(R, Ben, (tx) => tx.addConnection({ type, beam: 'm1', end: 'start', column: 'm2' })); const b = S(R).connections[0].id;
    const { l } = await take(R, [a]); ok(ends(R) === type + ' start' && S(R).connections[0].id === b, 'one joint at one end: Ben’s', ends(R)); ok(ids(l) === 'end:connections/#' + j && l.clashes[0].by === 'Ben' && l.clashes[0].on[0].id === b && l.clashes[0].can.join() === 'theirs,mine', 'and a question', l.clashes);
    const y = await take(R, [a], yes); ok(S(R).connections.length === 1 && S(R).connections[0].id === j && y.r.done && sound(R), 'said so, the old one comes and Ben’s goes', ends(R));
  }
  { const R = start(1, cols), j = S(R).connections[0].id, a = edit(R, Ana, (tx, s) => { s.connections[0].end = 'end'; s.connections[0].column = 'm3'; }); edit(R, Ben, (tx) => tx.addConnection({ type: 'sheartab', beam: 'm1', end: 'start', column: 'm2' })); const { l } = await take(R, [a]); ok(ends(R) === 'endplate end,sheartab start' && ids(l) === 'end:connections/#' + j, 'one that was put on the other end does not come back on Ben’s', [ends(R), l.clashes, l.refused]); }
  { const R = start(1, cols), j = S(R).connections[0].id, q = [edit(R, Ana, (tx) => tx.removeConnections([j]))]; edit(R, Ben, (tx) => tx.addConnection({ type: 'sheartab', beam: 'm1', end: 'start', column: 'm2' })); const b = S(R).connections[0].id; q.push(edit(R, Ana, (tx) => tx.removeConnections([b]))); const { l } = await take(R, q); ok(ends(R) === 'sheartab start' && l.clashes[0]?.why === 'end', 'two deleted from one end one after another: only the newest comes back', [ends(R), l.clashes]); await take(R, q.slice(0, 1)); }
  { // Ben's joint cannot go, his beam is locked: then the old one does not come either
    const R = start(1, cols), j = S(R).connections[0].id, a = edit(R, Ana, (tx) => tx.removeConnections([j])); edit(R, Ben, (tx) => tx.addConnection({ type: 'sheartab', beam: 'm1', end: 'start', column: 'm2' })); const b = S(R).connections[0].id; edit(R, Ben, (tx) => tx.setLocked(['m1'], true)); const { look } = await take(R, [a], yes); ok(S(R).connections.length === 1, 'never two, whatever is refused', [look.refused, ends(R), b]); }
}
{ // a piece where somebody has modeled it anew
  const R = start(), a = edit(R, Ana, (tx) => tx.removeMembers(['m4'])); edit(R, Ben, (tx) => tx.addMember(beam({ profile: 'W18X35', start: [0, 6000, 4000], end: [6000, 6000, 4000] }))); const b = S(R).members.at(-1).id, at = () => S(R).members.filter((m) => m.start[1] === 6000).map((m) => m.id).join();
  let { l } = await take(R, [a]); ok(at() === b && ids(l) === 'place:members/#m4' && l.clashes[0].by === 'Ben' && l.clashes[0].usual === 'theirs' && l.clashes[0].can.join() === 'theirs,mine,both', 'Ben’s new beam stays, the old one is not put into it', [at(), l.clashes]);
  await take(R, [a], (x) => yes(x, 'both')); ok(at().split(',').length === 2, 'said so, both'); ({ l } = await take(R, [R.q])); ok(at() === b, 'and back', l.clashes); await take(R, [a], yes); ok(at() === 'm4' && sound(R), 'or the old one instead', at());
}
{ // what is known by its name, and got another one
  const X = (f) => (tx, s) => { const g = structuredClone(s.grids); f(g.x); tx.setGrids(g); }, Z = (f) => (tx, s) => { const l = structuredClone(s.levels); f(l); tx.setLevels(l); }, x = (R) => S(R).grids.x.map((g) => g.label + '@' + g.at).join(), z = (R) => S(R).levels.map((g) => g.name + '@' + g.z).join(), t0 = '1@0,2@6000,3@12000';
  const name = (from, to) => X((g) => { g.find((q) => q.label === from).label = to; }), move = (n, at) => X((g) => { g.find((q) => q.label === n).at = at; });
  { const R = start(1); ok(x(R) === t0, 'the grid of a new model', x(R)); const a = edit(R, Ana, name('2', 'K')); await take(R, [a]); ok(x(R) === t0, 'alone it goes back', x(R)); }
  for (const more of [false, true]) { const R = start(1), q = [edit(R, Ana, name('2', 'K'))]; edit(R, Ben, move('K', 6500)); if (more) q.push(edit(R, Ana, set('m1', { rotation: 90 }))); const { l } = await take(R, q); ok(x(R) === '1@0,K@6500,3@12000', 'the line Ben moved is there once', x(R)); ok(ids(l) === 'names:grids/x/#K' && l.clashes[0].by === 'Ben' && JSON.stringify(l.clashes[0].was) === '[["2","K"]]', 'one question for both names', l.clashes); await take(R, q, yes); ok(x(R) === t0 && sound(R), 'said so, it is line 2 again', x(R)); }
  for (const more of [false, true]) { const R = start(1), q = [edit(R, Ana, name('2', 'K'))]; edit(R, Ben, name('K', 'M')); if (more) q.push(edit(R, Ana, set('m1', { rotation: 90 }))); const { l } = await take(R, q); ok(x(R) === '1@0,M@6000,3@12000' && ids(l) === 'names:grids/x/#M', 'Ben gave it another name yet: there once', [x(R), l.clashes]); await take(R, q, yes); ok(x(R) === t0, 'said so, line 2', x(R)); }
  { const R = start(1), a = edit(R, Ana, name('2', 'K')); edit(R, Ben, X((g) => g.splice(1, 1))); const { l } = await take(R, [a]); ok(x(R) === '1@0,3@12000' && l.clashes[0]?.why === 'gone' && l.clashes[0].by === 'Ben', 'Ben deleted it: it does not come back under its old name', [x(R), l.clashes]); await take(R, [a], yes); ok(x(R) === t0, 'said so, it does', x(R)); }
  { const R = start(1), a = edit(R, Ana, move('2', 6100)); edit(R, Ben, name('2', 'K')); const { l } = await take(R, [a]); ok(x(R) === '1@0,K@6100,3@12000' && ids(l) === 'both:grids/x/#K/at', 'moved by Ana, renamed by Ben: a question about line K', [x(R), l.clashes]); await take(R, [a], yes); ok(x(R) === '1@0,K@6000,3@12000', 'said so, K goes back to where it was', x(R)); }
  { const R = start(1), a = edit(R, Ana, X((g) => g.forEach((q, i) => { q.label = String(i + 2); }))); edit(R, Ben, move('4', 12500)); const { l } = await take(R, [a]); ok(x(R) === '2@0,3@6000,4@12500' && l.clashes.length === 1, 'all numbered anew: whole or not at all', [x(R), l.clashes]); await take(R, [a], yes); ok(x(R) === t0, 'said so, all', x(R)); }
  { const R = start(1), a = edit(R, Ana, name('2', 'K')); edit(R, Ben, X((g) => g.push({ label: '2', at: 15000 }))); const { l } = await take(R, [a]); ok(x(R) === '1@0,K@6000,3@12000,2@15000' && l.clashes.length === 1, 'the old name is on another line now: neither is lost', [x(R), l.clashes]); }
  { const R = start(1), a = edit(R, Ana, Z((l) => { l[1].name = 'Roof'; })), was = z(R).split(',')[0]; edit(R, Ben, Z((l) => { l[1].z = 4200; })); const { l } = await take(R, [a]); ok(z(R) === was + ',Roof@4200' && ids(l) === 'names:levels/#Roof', 'a level is there once', [z(R), l.clashes]); await take(R, [a], yes); ok(z(R) === was + ',Level 2@4000' && sound(R), 'said so, as it was', z(R)); }
}
{ // it went back to a version while the plan was worked out
  const R = start(), qs = []; for (let i = 0; i < 40; i++) qs.push(edit(R, Ana, set('m' + (1 + i % 4), { rotation: 90 * ((i >> 2) % 2) + 45 }))); const real = Date.now; let n = 0; Date.now = () => real() + 1000 * n++; const p = code(() => plan(R, qs)); await null; Date.now = real; R.goBack(0, Leo); edit(R, Ben, set('m1', { profile: 'W21X44' })); ok(await p === 'back-whole' && !R.plans.size, 'the plan is let go', [await p, R.plans.size]); ok(M(R, 'm1').profile === 'W21X44', 'and Ben’s work stays');
}
{ // what is marked as taken back
  const R = start(), a = edit(R, Ana, set('m1', { profile: 'W18X35' })); edit(R, Ben, set('m1', { profile: 'W21X44' })); const b = edit(R, Ana, set('m2', { profile: 'W18X35' })), c = edit(R, Ana, (tx) => { tx.updateMember('m3', { profile: 'W18X35' }); tx.updateMember('m4', { profile: 'W18X35' }); }); edit(R, Ben, set('m3', { profile: 'W12X26' })); edit(R, Ben, set('m3', { profile: 'W18X35' }));
  await take(R, [a, b, c]); const u = R.q, mark = (q) => R.back.list(Leo).edits.find((e) => e.q === q).taken; ok(!mark(a) && mark(b) && !mark(b).part && mark(c)?.part === true, 'only what went back, and what went back in part', [mark(a), mark(b), mark(c)]); await take(R, [u]); ok(!mark(b) && !mark(c) && mark(u), 'and no more once that was taken back', [mark(b), mark(c), mark(u)]);
}
{ // why it cannot go back
  const R = start(2, (tx) => tx.addProfile({ name: 'OWN', kind: 'I', d: 300, bf: 150, tf: 10, tw: 7, r: 8 })), n = S(R).profiles[0].name; edit(R, Ben, set('m1', { profile: n })); const a = edit(R, Ana, set('m1', { profile: 'W18X35' })); edit(R, Ben, (tx) => tx.removeProfile(n)); const l = await plan(R, [a]); ok(l.refused[0]?.code === 'needs' && l.refused[0].needs.name === n, 'the profile is no longer there: named', l.refused);
}
done('test-detailcraft-take-back-others');
