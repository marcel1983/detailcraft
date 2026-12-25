#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** Large deletes in a project of the shop's server (app/central-guard.js, central-hold.js; server/large.mjs): what is asked and what is not, the version kept before, who is told, what waits behind the question, undo and redo,
 *  and a client that says what it likes. Made-up models. Run: node bin/test-detailcraft-team-large.mjs */
import path from 'node:path';
import fs from 'node:fs';
import { newRoom, person, who, ok, done, beam, column, go, settle, same, why, K, Md, app, srv, PID, bring, open, TMP } from '../lib/room-kit.mjs';
const G = await app('central-guard.js'), { holdLarge } = await app('central-hold.js'), { Kept, whyText, bigText, offlineUndo } = await app('central.js'), { readJson } = await srv('disk.mjs');
const ON = { on: true, who: 'ask' }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, [a, b]);
/** n pieces: a third columns. */
function hall(n) { const m = new Md.Model(Md.starterState('Hall')); go(m, (tx) => { for (let i = 0; i < n; i++) tx.addMember(i % 3 ? beam({ start: [0, i * 1000, 4000], end: [6000, i * 1000, 4000] }) : column(0, i * 1000)); }); return m; }
const room = (n, guard = ON, limits = {}) => { const R = newRoom(hall(n).toJSON(), limits); R.setGuard(guard); return R; };
const M = (x) => (x.model || x.m || x).state.members, ids = (x, a, b) => M(x).slice(a, b).map((m) => m.id);
/** A window with the question; answers: what he says to each. */
async function window1(R, w, opts) {
  const p = await person(R, w, opts), whys = new Map(); p.asked = []; p.answers = []; p.whys = whys; p.guard = R.large.says; p.rights = w.rights;
  p.c.on('welcome', (b) => { p.guard = b.dc.guard; p.hold?.merge(b.dc.recent); }); p.c.on('warn', (b) => { if (b.dc === 'guard') p.guard = b.guard; if (b.dc === 'why') { whys.set(b.n, b); if (b.code === 'big') p.hold.merge(b.recent); } });
  p.hold = holdLarge(p.c, { model: () => p.m, guard: () => p.guard, manages: () => p.rights.includes('manage'), why: (n, b) => whys.set(n, b), now: () => K.now, ask: (W) => { let ok1; const d = new Promise((r) => { ok1 = r; }); p.asked.push(W); p.say = ok1; if (p.answers.length) ok1(p.answers.shift()); return { done: d, close() { p.shut = true; } }; } }); p.hold.merge(R.large.recentOf(w.id));   // the welcome said so before there was a hold
  return p;
}
const del = (p, list) => go(p.m, (tx) => { tx.removeMembers(list); }, 'Delete');
/** A client made by hand: whatever is in `body` goes on the line. */
let N = 100; const raw = async (p, ops, body = {}) => { const n = p.c.n + ++N; p.says.length = 0; p.R.message(p.line, { t: 'edit', n, b: { label: 'by hand', ops, touched: [], seen: p.R.q, ...body } }); await settle(); const w = why(p); return w && w.n === n ? w : null; };
const dels = (l) => l.map((id) => ({ o: 'del', path: ['members'], id }));

{ // what counts
  eq([4, 40, 120, 250, 260, 2944].map(G.limitOf), [10, 10, 24, 50, 50, 50], 'so many may go');
  eq([G.cleanGuard(undefined), G.cleanGuard({}), G.cleanGuard({ on: false }), G.cleanGuard({ who: 'later' })], [null, { on: true, who: 'ask' }, { on: false, who: 'ask' }, { on: true, who: 'manage' }], 'the setting is read strictly, and what is not known shuts');
  const m = hall(30), a = JSON.parse(JSON.stringify(m.state)), b = JSON.parse(JSON.stringify(a)); b.members.splice(0, 3); const ops = dels(['m1', 'm2', 'm3']);
  const x = G.goneIn(a, b, ops), y = G.goneOf(ops, a.members.slice(0, 3).map((v, at) => ({ o: 'add', path: ['members'], id: v.id, v, at })), b);
  eq([x.gone.map((g) => g.k), x.left], [y.gone.map((g) => g.k), y.left], 'window and server count alike'); eq(x.gone.map((g) => g.s), ['m:column', 'm:beam', 'm:beam'], 'and say what they are');
  // a truss made again under new numbers
  const t = JSON.parse(JSON.stringify(a)); t.gens = [{ id: 'g1' }]; t.members.forEach((q) => { q.gen = 'g1:' + q.id; }); const u = JSON.parse(JSON.stringify(t)); u.members.forEach((q) => { q.id = 'm9' + q.id.slice(1); }); u.members.pop();
  eq(G.goneIn(t, u, [...dels(ids({ m: { state: t } }, 0, 30)), { o: 'add', path: ['members'], id: 'm91', v: {} }]).gone.length, 1, 'a truss made again under new numbers: what goes less what comes');
}

{ // 50 of 260 go, 51 are asked
  const R = room(260), a = await window1(R, who('Ana')), b = await window1(R, who('Ben'), {});
  del(a, ids(a, 0, 50)); await settle(); ok(M(R).length === 210 && !a.asked.length, '50 of 260 go without a question'); K.now += 11 * 60e3;
  const R2 = room(260), c = await window1(R2, who('Ana', ['detail'])), d = await window1(R2, who('Ben')); const h = R2.live.hash();
  del(c, ids(c, 0, 51)); await settle(); ok(c.asked.length === 1 && M(R2).length === 260 && M(c).length === 209, '51 are asked, and nothing left the window yet', [M(R2).length, M(c).length]); eq([c.asked[0].n, c.asked[0].of, c.asked[0].sorts], [51, 260, [['m:beam', 34], ['m:column', 17]]], 'with how many and of what');
  // others go on; he makes another edit behind it
  go(d.m, (tx) => tx.updateMember(M(d)[100].id, { profile: 'W18X35' })); await settle(); ok(M(c).find((x) => x.id === M(d)[100].id).profile === 'W18X35', 'what others do comes in meanwhile'); const q = R2.q;
  go(c.m, (tx) => tx.updateMember(M(c).at(-1).id, { profile: 'W12X26' }), 'Later'); await settle(); ok(R2.q === q && c.c.pending.length === 2, 'a later edit waits behind it');
  c.say(true); await settle(12); ok(M(R2).length === 209 && M(R2).at(-1).profile === 'W12X26' && same(c, R2) && same(d, R2), 'yes: both arrive, in order', [M(R2).length, why(c)]);
  const v = R2.versions().find((x) => x.before); ok(v && v.kept && v.before.n === 51 && v.before.by === 'Ana' && M(open(R2.fileAt(v.q))).length === 260, 'the version before it is kept, with its mark', v);
  const t = d.says.filter((x) => x.dc === 'big'); ok(t.length === 1 && t[0].by === 'Ana' && t[0].n === 51 && !c.says.some((x) => x.dc === 'big'), 'who manages is told, once', t); ok(bigText(t[0]).includes('Ana') && bigText(t[0]).includes('51'), 'in words', bigText(t[0]));
  // undo brings all back without a question, and redo asks again
  c.m.undo(); await settle(); c.m.undo(); await settle(); ok(M(R2).length === 260 && c.asked.length === 1, 'undo brings them back'); c.answers = [false]; c.m.redo(); await settle(12); ok(M(R2).length === 260 && c.asked.length === 2 && same(c, R2), 'redo asks the same way; no'); ok(c.c.redoStack.length === 2, 'and it can still be redone', c.c.redoStack.length);
  c.answers = [true]; c.m.redo(); await settle(12); c.m.redo(); await settle(); ok(M(R2).length === 209 && same(c, R2) && M(R2).at(-1).profile === 'W12X26', 'and now yes');
  void h; void b; for (const x of [a, b, c, d]) x.end();
}

{ // no
  const R = room(4), a = await window1(R, who('Ana')), b = await window1(R, who('Ben')); go(R.model, () => {}, 'none');
  const R2 = room(30), c = await window1(R2, who('Ana')), d = await window1(R2, who('Ben')); go(c.m, (tx) => tx.updateMember(M(c)[29].id, { rotation: 90 }), 'Turn'); await settle(); c.m.undo(); await settle(); ok(c.c.redoStack.length === 1, 'something can be redone');
  del(c, ids(c, 0, 10)); await settle(); ok(M(R2).length === 20 && !c.asked.length, '10 of 30 go'); K.now += 11 * 60e3;
  const R3 = room(30), e = await window1(R3, who('Ana')), f = await window1(R3, who('Ben')); go(e.m, (tx) => tx.updateMember(M(e)[29].id, { rotation: 90 }), 'Turn'); await settle(); e.m.undo(); await settle();
  del(e, ids(e, 0, 11)); await settle(); go(f.m, (tx) => tx.updateMember(M(f)[2].id, { profile: 'W21X44' })); go(e.m, (tx) => tx.updateMember(M(e).at(-1).id, { profile: 'W12X26' }), 'Behind'); await settle(); e.say(false); await settle(12);
  ok(M(e).length === 30 && same(e, R3) && M(e)[2].profile === 'W21X44' && M(R3).at(-1).profile === 'W16X31', 'no: all is there, with what Ben did meanwhile', [M(e).length, same(e, R3)]); ok(same(e, R3), 'as on the server');
  eq([...e.whys.values()].map((x) => x.code), ['asked', 'behind'], 'what waited behind it is put back too, and named'); ok(e.c.redoStack.length === 1, 'and what could be redone before still can', e.c.redoStack.length); e.m.redo(); await settle(); ok(M(R3)[29].rotation === 90, 'it is redone');
  // undo during the question is a no, and does not go past it
  del(e, ids(e, 0, 11)); await settle(); const q = R3.q; e.c.undo(); await settle(12); ok(R3.q === q && M(e).length === 30 && M(e)[29].rotation === 90 && e.shut, 'undo during the question is a no to it, and takes nothing else back'); del(e, ids(e, 0, 11)); await settle(); ok(e.c.redo() === false && e.asked.length === 3, 'redo waits'); e.say(false); await settle(); ok(same(e, R3), 'the same again');
  // the undo of a large paste is a large delete
  go(e.m, (tx) => { for (let i = 0; i < 40; i++) tx.addMember(beam({ start: [9000, i * 500, 0], end: [12000, i * 500, 0] })); }, 'Paste'); await settle(); e.answers = [false]; e.m.undo(); await settle(12); ok(M(R3).length === 70 && e.c.undoStack.at(-1).label === 'Paste' && same(e, R3), 'undo of a paste: asked, no, and the step is still there', e.c.undoStack.map((x) => x.label));
  e.answers = [true]; e.m.undo(); await settle(12); ok(M(R3).length === 30 && same(e, R3) && e.c.undoStack.at(-1).label !== 'Paste', 'yes');
  for (const x of [a, b, c, d, e, f]) x.end();
}

{ // many small ones, small models, and time
  const R = room(260), a = await window1(R, who('Ana')), b = await window1(R, who('Ana')); for (let i = 0; i < 5; i++) { del(a, ids(a, 0, 9)); await settle(3); } ok(M(R).length === 215 && !a.asked.length, 'five times 9 go');
  a.answers = [false]; del(a, ids(a, 0, 9)); await settle(12); ok(a.asked.length === 1 && a.asked[0].n === 54 && a.asked[0].of === 260 && a.asked[0].earlier === 45 && M(R).length === 215, 'the sixth is asked: 54 of 260', a.asked[0]);
  // a second window of the same person: the server knows more than it does, and says so
  del(b, ids(b, 0, 9)); await settle(12); eq([b.asked.length, why(b)?.code, why(b)?.num, why(b)?.of, M(R).length, same(b, R)], [0, 'big', 54, 260, 215, true], 'refused, with the number'); b.answers = [false]; del(b, ids(b, 0, 9)); await settle(12); ok(b.asked.length === 1 && b.asked[0].n === 54 && M(R).length === 215, 'and the next time it asks', b.asked.length);
  const b2 = await window1(R, who('Ana')); b2.answers = [false]; del(b2, ids(b2, 0, 9)); await settle(12); ok(b2.asked.length === 1 && M(R).length === 215, 'a window opened later knows at once');
  // what came back does not count
  a.m.undo(); await settle(); a.m.undo(); await settle(); ok(M(R).length === 233, 'two taken back'); del(a, ids(a, 0, 9)); await settle(); ok(a.asked.length === 1 && M(R).length === 224, 'what is there again no longer counts'); K.now += 11 * 60e3; del(a, ids(a, 0, 40)); await settle(); ok(a.asked.length === 1 && M(R).length === 184, 'after ten minutes it starts again');
  a.end(); b.end(); b2.end();
  const S = room(8), s = await window1(S, who('Ana')); s.answers = [false]; del(s, ids(s, 0, 8)); await settle(12); ok(s.asked.length === 1 && M(S).length === 8, 'all 8 of 8 are asked'); del(s, ids(s, 0, 7)); await settle(); ok(M(S).length === 1 && s.asked.length === 1, 'seven are not'); s.answers = [false]; del(s, ids(s, 0, 1)); await settle(12); ok(s.asked.length === 2 && s.asked[1].n === 8 && M(S).length === 1, 'the last one is', s.asked[1]); s.end();
  const Z = room(4), z = await window1(Z, who('Ana')); del(z, ids(z, 0, 4)); await settle(); ok(M(Z).length === 0 && !z.asked.length, '4 of 4 are not worth a question'); z.end();
}

{ // by hand
  const R = room(260), a = await person(R, who('Ana', ['detail'])), all = ids(R, 0, 253), h = R.live.hash(); await settle();
  let w = await raw(a, dels(all)); eq([w?.code, w?.num, w?.of, R.live.hash() === h], ['big', 253, 260, true], 'without a yes: refused, the model as it was'); w = await raw(a, dels(all), { big: 252 }); ok(w?.code === 'big', 'a yes to fewer is no yes'); w = await raw(a, dels(all), { big: '253' }); ok(w?.code === 'big', 'nor is a text');
  for (const op of [{ o: 'put', path: ['members'], v: [] }, { o: 'put', path: ['members'], x: 1 }, { o: 'put', path: ['members'], v: M(R).slice(0, 5) }]) { w = await raw(a, [op], { big: 9999 }); ok(w?.code === 'invalid' && R.live.hash() === h, 'nor the whole list at once', w); }
  // slowly, with junk under the old numbers so that it seems to be back
  for (let i = 0; i < 5; i++) await raw(a, dels(ids(R, 0, 10))); ok(M(R).length === 210, '50 gone'); const gone = all.slice(0, 50), put = await raw(a, gone.map((id) => ({ o: 'add', path: ['members'], id, v: { ...M(R)[5], id, start: [0, 0, 9000], end: [10, 0, 9000] } }))); ok(put === null, 'junk in their place', put); w = await raw(a, dels(M(R).filter((m) => m.start[2] !== 9000).slice(0, 5).map((m) => m.id))); ok(w?.code === 'big', 'is not taken for them', w);
  w = await raw(a, dels(ids(R, 0, 253)), { big: 999 }); const v = R.versions().find((x) => x.before); ok(!w && v, 'who says yes himself: a version is there in any case', w); a.end();
  // only who manages
  const Q = room(260, { on: true, who: 'manage' }), b = await window1(Q, who('Ben', ['detail'])), c = await window1(Q, who('Ana')); w = await raw(b, dels(ids(Q, 0, 60)), { big: 60 }); ok(w?.code === 'big-manage' && M(Q).length === 260, 'a yes does not help who may not', w); del(b, ids(b, 0, 60)); await settle(12); ok(!b.asked.length && M(b).length === 260 && [...b.whys.values()].at(-1).code === 'big-manage', 'his window does not even ask'); ok(whyText([...b.whys.values()].at(-1), 'Delete').includes('60 of 260'), 'and says why, with the number', whyText([...b.whys.values()].at(-1), 'Delete')); c.answers = [true]; del(c, ids(c, 0, 60)); await settle(12); ok(M(Q).length === 200, 'who manages is asked, and may'); b.end(); c.end();
  // a project from before: nothing changes
  const O = newRoom(hall(60).toJSON()), o = await window1(O, who('Ana')); del(o, ids(o, 0, 60)); await settle(); ok(M(O).length === 0 && !o.asked.length && !O.versions().some((x) => x.before) && !fs.existsSync(path.join(O.dir, 'told.json')), 'where nobody turned it on all is as before'); o.end();
}

{ // by hand: ways of saying it that no name of a thing is in
  const R = room(144, { on: true, who: 'manage' }), h0 = R.live.hash(), ana = await person(R, who('Ana')), a = await person(R, who('Mal', ['detail'])), put = (v, ...path) => ({ o: 'put', path, v }), id = M(R)[1].id, got = [];
  const tries = [put(0, 'members', 'length'), put(5, 'members', 'length'), put(0, 'rc', 'elements', 'length'), put(1, 'grids', 'x', 'length'), put(1, 'levels', 'length'), put(0, 'phases', 'length'), put(0, 'members', '#' + id, 'start', 'length'), put(5, 'members', '#' + id, 'start', '0'), put('m900000', 'members', '0', 'id'),
    M(R).map((m, i) => put('m' + (900000 + i), 'members', String(i), 'id')), M(R).map((m, i) => put([1, 1, 1], 'members', String(i), 'end')), { o: 'put', path: ['members', '0'], x: 1 }, { o: 'del', path: ['members', '0', 'holes'], id: 'h1' }, { o: 'add', path: ['members', '0', 'holes'], id: 'h1', v: { id: 'h1' } }, { o: 'ord', path: ['members', '0', 'holes'], v: [] },
    [{ o: 'add', path: ['members'], id: 'm900000', v: { ...M(R)[1], id: 'm900000' } }, put(0, 'members', '#m900000', 'end', 'length')], [put([{ id: 'x1' }], 'zz'), put(0, 'zz', 'length')]];
  for (const o of tries) got.push((await raw(a, [].concat(o), { big: 9999 }))?.code); ok(got.every((x, i) => x === (i === 12 ? 'deleted' : 'invalid')) && R.live.hash() === h0, 'by position or by the length of a list: refused, nothing changed', got);
  { const { intoList } = await app('live-steps.js'); eq([intoList({ plant: [{ id: 'pl-1' }] }, [put(0, 'plant', 'length')]), intoList({ plant: [{ id: 'pl-1', rec: { bays: [1] } }] }, [put({}, 'plant', '#pl-1', 'rec', 'bays', '0')]), intoList({ a: { length: 5, 0: 1 }, plant: [{ id: 'pl-1' }] }, [put(1, 'a', 'length'), put(1, 'a', '0'), put([], 'plant'), put(1, 'plant', '#pl-1', 'rec')])], [true, true, false], 'plant steel too; a thing that has a length of its own is no list'); }
  let w = await raw(a, [put(90, 'members', '#' + id, 'rotation')]); ok(!w && M(R)[1].rotation === 90, 'by its name as always', w);
  // the count goes by the states, whatever the edit says
  const s = JSON.parse(JSON.stringify(R.model.state)), t = { ...s, members: [] }; eq([G.goneIn(s, t, [put(0, 'members', 'length')]).gone.length, G.goneIn(s, t, [put(0, 'levels', 'length')]).gone.length], [144, 0], 'what is gone is counted by comparing');
  // junk under the same numbers in one edit: a change of so many, so a version is there
  const junk = M(R).slice(0, 100).flatMap((m) => [{ o: 'del', path: ['members'], id: m.id }, { o: 'add', path: ['members'], id: m.id, v: { ...m, start: [0, 0, 9000], end: [10, 0, 9000] } }]); w = await raw(a, junk); const v = R.versions().find((x) => x.before); ok((w === null && v?.before.what === 'set' && v.before.n === 100) || w, 'other pieces under 100 numbers: a version from before', [w, v]);
  // a yes to each small one does not start the count again
  for (let i = 0; i < 8; i++) { w = await raw(a, dels(ids(R, 0, 9)), { big: 9 }); if (w) break; } ok(w?.code === 'big-manage' && M(R).length >= 144 - 30, 'nine at a time with a yes to each is no way round', [w, M(R).length]); ana.end(); a.end();
}

{ // a client by hand cannot push out the version from before
  const R = room(400), a = await person(R, who('Mal', ['detail'])), h = R.live.hash(); await raw(a, dels(ids(R, 0, 260)), { big: 260 }); ok(M(R).length === 140 && R.versions().some((x) => x.q === 0 && x.before?.n === 260), 'a large one, and its version');
  const n = R.versions().length; for (let i = 0; i < 60; i++) { K.now += 5e3; await raw(a, dels(ids(R, 0, 1)), { big: 999 }); } const few = R.versions().filter((x) => x.before?.few).length; ok(M(R).length === 80 && few > 0 && few <= 4 && R.versions().length <= n + 12, 'small ones with a yes: at most one version in two minutes', [M(R).length, few, R.versions().length]);
  // truly large ones, changes and small ones, more than are kept
  R.store.keep = 5; const w = who('Mal'), roll = (before) => { K.now += 30e3; R.commit({ c: 0, n: 0, u: w.id, by: 'Mal', label: '', ops: [{ o: 'put', path: ['name'], v: 'n' + ++N }] }); R.roll('before', w, { kept: true, before: { n: 60, of: 140, g: 'pieces', ...before } }); };
  for (let i = 0; i < 40; i++) { roll({ what: 'set' }); roll({ what: 'del', few: true }); } for (let i = 0; i < 45; i++) roll({ what: 'del' });
  const back = R.fileAt(0); ok(back && M(open(back)).length === 400 && R.versions().find((x) => x.q === 0)?.kept, 'the one from before he began is still there'); const l = R.versions().filter((x) => x.before); ok(l.length <= 95, 'and they do not grow without end', l.length); void h; a.end();
}

{ // what the question counts: of the pieces, not the joint that went before
  const x = (k, g, s) => ({ k, g, s, v: {} }), now = Array.from({ length: 24 }, (_, i) => x('members/m' + i, 'pieces', 'm:beam')), left = { pieces: 60, joints: 50 }, joints = Array.from({ length: 5 }, (_, i) => x('connections/j' + i, 'joints', 'connections'));
  eq([[24, 0]], [[G.judge(now, left, joints).n, G.judge(now, left, joints).earlier]], 'five joints from before are none of the 24 pieces'); const j = G.judge(now, left, [...joints, x('members/m99', 'pieces', 'm:beam')]); eq([j.n, j.earlier], [25, 1], 'a piece from before is');
}

{ // the disk, the first edit of a new project, changes, prune, told later
  const R = room(60), a = await window1(R, who('Ana')); a.answers = [true]; const roll = R.store.roll.bind(R.store); R.store.roll = (t, q, m) => { if (m.kind === 'before') throw Object.assign(new Error('x'), { code: 'ENOSPC' }); return roll(t, q, m); }; del(a, ids(a, 0, 40)); await settle(12); ok(M(R).length === 60 && [...a.whys.values()].at(-1).code === 'disk' && same(a, R), 'no version, no delete'); R.store.roll = roll;
  a.answers = [true]; del(a, ids(a, 0, 40)); await settle(12); const v = R.versions(); ok(v.length === 1 && v[0].q === 0 && v[0].kind === 'new' && v[0].before.n === 40 && v[0].kept && v[0].now, 'right after the start: the first file gets the mark, and stays', v); a.end(); await settle();
  // nobody who manages was in: the next one is told, also after a restart
  const R2 = newRoom(null, {}, R.dir); R2.setGuard(ON); const ben = await window1(R2, who('Ben')); ok(ben.says.filter((x) => x.dc === 'big').length === 1, 'who manages and was not in is told when he comes', ben.says.map((x) => x.dc)); ben.end(); const again = await window1(R2, who('Ben')); ok(!again.says.some((x) => x.dc === 'big'), 'once'); const eva = await window1(R2, who('Eva', ['detail'])); ok(!eva.says.some((x) => x.dc === 'big'), 'who does not manage is not'); again.end(); eva.end();
  // changes
  const C = room(260), c = await window1(C, who('Ana')); go(c.m, (tx) => { for (const id of ids(c, 0, 129)) tx.updateMember(id, { rotation: 90 }); }); await settle(); ok(!C.versions().some((x) => x.before), '129 of 260 changed: nothing'); go(c.m, (tx) => { for (const id of ids(c, 0, 130)) tx.updateMember(id, { rotation: 180 }); }); await settle(); const m = C.versions().find((x) => x.before); ok(!c.asked.length && m?.before.what === 'set' && m.before.n === 130 && M(open(C.fileAt(m.q)))[0].rotation === 90, '130: no question, and a version', m?.before);
  go(c.m, (tx) => { for (const id of ids(c, 0, 130)) tx.updateMember(id, { rotation: 0 }); }); await settle(); ok(C.versions().filter((x) => x.before).length === 1, 'not one for each of a row of them'); c.end();
  // the newest 30 of them stay
  const P = room(60); P.store.keep = 5; const w = who('Ana'); for (let i = 0; i < 40; i++) { P.commit({ c: 0, n: 0, u: w.id, by: 'Ana', label: '', ops: [{ o: 'put', path: ['name'], v: 'n' + i }] }); P.roll('before', w, { kept: true, before: { what: 'del', n: 1, of: 1, g: 'pieces' } }); } const l = P.versions().filter((x) => x.before && x.kept); ok(l.length >= 31 && l.length <= 37 && P.versions().length <= 38 && l.at(-1).q === 1, 'the newest 30 stay, and the first of the hour, the others go with time', [l.length, P.versions().length]);
  ok(P.letGo(l.at(-1).q) && !P.versions().find((x) => x.q === l.at(-1).q)?.before, 'one can be let go');
}

{ // a window closed while it asked, and one without a line
  const R = room(60), a = await window1(R, who('Ana')), box = new Map(), store = { list: async () => [...box.values()], put: async (r) => { box.set(r.id, JSON.parse(JSON.stringify(r))); }, drop: async (id) => { box.delete(id); } }, k = new Kept(store, { project: PID, user: 'u' }, { wait: (f) => f(), flags: null });
  del(a, ids(a, 0, 40)); await settle(); go(a.m, (tx) => tx.updateMember(M(a).at(-1).id, { rotation: 45 }), 'Behind'); k.note(a.c); await settle(); const rec = [...box.values()][0]; ok(rec.pending.length === 2 && rec.pending[0].big === undefined && Number.isInteger(rec.pending[0].seen), 'kept without an answer'); a.drop(); a.c.leave?.(); await settle();
  const b = await person(R, who('Ana'), {}); b.end(); await settle(); const m2 = { ...rec, resume: 1 }; void m2;
  const c = await (async () => { const p = window1(R, who('Ana'), { resume: { c: rec.c, token: rec.token, n: rec.n, pending: rec.pending.map((x) => ({ ...x, applied: false, sent: false, of: null })) }, away: { q: rec.q, n: rec.n, closed: true } }); return p; })(); await settle(12);
  ok(M(R).length === 60 && (c.asked.length === 1 || why(c)?.code === 'big'), 'the next window does not send it without a yes', [c.asked.length, why(c)?.code]); if (c.asked.length) { eq([c.asked[0].n, c.asked[0].of], [40, 60], 'it asks again, and knows how many'); c.say(true); await settle(12); ok(M(R).length === 20 && M(R).at(-1).rotation === 45 && same(c, R), 'yes: it goes in, and what was behind it', [M(R).length, why(c)]); } c.end();
  // no line: asked at once, sent later
  const S = room(60), d = await window1(S, who('Ana')); const back = offlineUndo(d.m, d.c, () => d.cut); d.off(); await settle(3); back.gone(); d.answers = [true]; del(d, ids(d, 0, 40)); await settle(); ok(d.asked.length === 1 && M(S).length === 60 && d.c.pending[0].big === 40, 'without a line he is asked at once'); await d.on(); await settle(12); ok(M(S).length === 20 && same(d, S), 'and it goes in when the line is there', [M(S).length, d.c.status, why(d)]);
  d.off(); await settle(3); back.gone(); K.now += 11 * 60e3; go(d.m, (tx) => tx.updateMember(M(d)[0].id, { rotation: 10 }), 'Turn'); del(d, ids(d, 0, 10)); d.m.undo(); ok(M(d).length === 20, 'undone while away'); d.answers = [false]; const some = ids(d, 0, 15); del(d, some); await settle(); ok(M(d).length === 20 && d.c.pending.length === 1, 'no, while away: only that is put back', d.c.pending.map((x) => x.label)); await d.on(); await settle(12); ok(M(S)[0].rotation === 10 && M(S).length === 20 && same(d, S), 'and the rest goes in'); d.end();
}

{ // a copy that takes much out
  const R = room(60), ana = who('Ana'), m = open(R.takeCopy(ana, PID)); del({ m }, m.state.members.slice(0, 40).map((x) => x.id)); const l = R.plan(m.toJSON(), undefined, ana, PID); eq([l.gone, l.goneG, l.big], [40, 'pieces', 40], 'the page is told how many go');
  const no = R.join3(l.id, {}, R.q, ana, 'x'); ok(no.again && M(R).length === 60, 'without a yes it is shown again', Object.keys(no)); const yes = R.join3(l.id, {}, R.q, ana, 'x', l.big); ok(yes.done && M(R).length === 20 && R.versions().some((v) => v.before?.n === 40), 'with it, it goes in and the version is marked', yes);
  const Q = room(60, { on: true, who: 'manage' }), eva = who('Eva', ['detail']), c = open(Q.takeCopy(eva, PID)); del({ m: c }, c.state.members.slice(0, 40).map((x) => x.id)); const k = Q.plan(c.toJSON(), undefined, eva, PID); eq(Q.join3(k.id, {}, Q.q, eva, 'x', 99), { failed: 'big-manage' }, 'nor by a copy, who may not');
}
void readJson; void TMP; done('team-large');
