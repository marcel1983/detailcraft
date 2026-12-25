#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** The history of a project with its filters (server/history.mjs) and what was done beside the model (server/acts.mjs), in Node: five edits counted by hand, thousands of them, damaged and half-written files, a full
 *  disk, people who are gone, odd names and hostile filters. Made-up people and models only. Run: node bin/test-detailcraft-team-history.mjs */
import path from 'node:path';
import fs from 'node:fs';
import { Md, srv, ok, done, who, beam, column, go, newRoom, openAt, bring, TMP, K } from '../lib/room-kit.mjs';
const { Acts, cleanAct } = await srv('acts.mjs'), { merge } = await srv('api-history.mjs'), { BUDGET } = await srv('history.mjs'), D = await srv('disk.mjs'), { logOf } = D;
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, [a, b]), A = who('Ana'), B = who('Ben'), L = who('Leo');
/** All of them, one question after another as the page does. */
const every = (R, f = {}, budget) => { const rows = []; let before = null, r, n = 0; do { r = R.history.find({ ...f, before }, budget); rows.push(...r.rows); if (r.next !== null && before !== null && r.next >= before) { ok(false, 'it goes on', [r.next, before]); break; } before = r.next; n++; } while (!r.done && n < 5000); return { rows, r, n }; };
const count = (R, f) => every(R, f).rows.length, put = (R, w, id, k, v) => R.commit({ c: 1, n: ++K.n, u: w.id, by: w.name, label: 'edit', ops: [{ o: 'put', path: ['members', '#' + id, k], v }] });

{ // five edits by hand
  const m = new Md.Model(Md.starterState('Shed')); go(m, (tx) => { tx.addPhase?.(); for (let i = 0; i < 4; i++) tx.addMember(beam({ start: [0, i * 2000, 4000], end: [6000, i * 2000, 4000], profile: ['W16X31', 'W18X35', 'W12X26', 'W10X22'][i] })); tx.addMember(column(9000, 0)); });
  const [b1, , b3, , c1] = m.state.members.map((x) => x.id), R = newRoom(m.toJSON()), t = (d) => { K.now = Date.parse(`2026-03-0${d}T10:00:00Z`); }; t(1); const away = openAt(R.takeCopy(L, 'ab'.repeat(8)));
  t(2); put(R, A, b1, 'profile', 'W16X36'); t(3); put(R, B, b1, 'material', 'A36'); t(4); R.commit({ c: 1, n: ++K.n, u: A.id, by: 'Ana', label: 'del', ops: [{ o: 'del', path: ['members'], id: b3 }] }); t(5); put(R, B, c1, 'phase', 2);
  t(6); go(away, (tx) => { tx.addMember(beam({ start: [0, 20000, 0], end: [6000, 20000, 0] })); tx.addMember(beam({ start: [0, 22000, 0], end: [6000, 22000, 0] })); }); ok(bring(R, away.toJSON(), L).r?.done, 'a copy with two beams is joined'); const q0 = R.q;
  eq([count(R), count(R, { u: A.id }), count(R, { u: L.id }), count(R, { piece: 'members/#' + b1 }), count(R, { how: 'del' }), count(R, { phase: 2 }), count(R, { from: '2026-03-04T00:00:00Z', to: '2026-03-04T23:00:00Z' }), count(R, { how: 'joined' }), count(R, { how: 'add' }), count(R, { how: 'set' }), count(R, { how: 'back' }), count(R, { how: 'shop' })], [5, 2, 1, 2, 1, 1, 1, 1, 1, 3, 0, 0], 'the filters, each with what a person counts');
  eq([count(R, { phase: 1 }), count(R, { phase: 3 }), count(R, { kind: 'members' }), count(R, { kind: 'joints' }), count(R, { u: A.id, how: 'del' }), count(R, { u: B.id, piece: 'members/#' + b1, how: 'set' })], [5, 0, 5, 0, 1, 1], 'phases before and after, kinds of work, and several filters at once');
  const mark = R._names().marks.get(b1); eq(count(R, { piece: mark.toLowerCase() }), 2, 'by the mark it has now'); { const r = R.history.find({ piece: 'nothing has this' }); eq([r.unknown, r.done, r.rows.length], [true, true, 0], 'a mark nothing has is said'); }
  const got = every(R, { u: A.id }).rows; eq(got[1].did[0].fields, [{ field: 'profile', from: 'W16X31', to: 'W16X36' }], 'from what to what'); ok(got[0].did[0].how === 'del' && got[0].did[0].what.profile === 'W12X26', 'what was deleted is said by its profile', got[0]);
  eq(every(R).r.people.map((p) => p.name).sort(), ['Ana', 'Ben', 'Leo'], 'who wrote in it'); eq(R.q, q0, 'looking changes nothing');
  const plain = R.edits(0).edits.map((e) => [e.q, e.by, e.at, e.did]), mine = every(R).rows.map((e) => [e.q, e.by, e.at, e.did]); eq(mine, plain, 'each row as in the list of changes of a version');
  ok(R.goBack(0, A), 'back'); eq([count(R, { how: 'back' }), every(R).rows[0].whole, count(R, { piece: 'members/#' + b1 })], [1, true, 2], 'the project went back, and what was before is still there');
  ok(put(R, A, b1, 'rotation', 90) === null && every(R, { piece: 'members/#' + b1 }).rows[0].did[0].fields[0].to === 90, 'and it goes on after that');
  // hostile filters
  for (const f of [{ piece: '__proto__' }, { piece: 'members/#__proto__' }, { piece: '../../users.json/#x' }, { piece: '.*(a+)+$' }, { u: '__proto__' }, { how: 'constructor' }, { kind: 'constructor' }, { from: 'x', to: {} }, { before: -5 }, { before: 1e15 }, { before: 0.5 }, { phase: 1e9 }]) { let r; try { r = R.history.find(f); } catch (e) { r = null; ok(false, 'a filter nobody should send', [f, String(e)]); } ok(r && Array.isArray(r.rows), 'answered: ' + JSON.stringify(f)); }
  const f = R.history.find({ u: A.id, full: true, most: 3 }); ok(f.rows.length === 3 && !f.done, 'as many as asked for', [f.rows.length, f.done]);
}
{ // plant steel goes as one list: each rack is a thing
  const R = newRoom(new Md.Model(Md.starterState('Rack')).toJSON()), x = (id, w) => ({ id, kind: 'platform', width: w }), send = (v) => { const ops = [{ o: 'put', path: ['plant'], v }]; const e = { q: R.q + 1, c: 1, n: ++K.n, u: A.id, by: 'Ana', label: 'rack', ops, at: new Date(K.now).toISOString() }; R.store.add(e); R.live.apply(ops, 'remote'); R.q++; };
  send([x('w1', 1)]); send([x('w1', 1), x('w2', 1)]); send([x('w1', 2), x('w2', 1)]); send([x('w1', 2)]);
  eq([count(R, { how: 'add' }), count(R, { how: 'set' }), count(R, { how: 'del' }), count(R, { piece: 'plant/#w1' }), count(R, { piece: 'plant/#w2' }), count(R, { kind: 'stairs' })], [2, 1, 1, 2, 2, 4], 'new, changed and deleted are told apart, rack by rack');
}
{ // many
  const m = new Md.Model(Md.starterState('Many')); go(m, (tx) => { for (let i = 0; i < 30; i++) tx.addMember(beam({ start: [0, i * 2000, 4000], end: [6000, i * 2000, 4000] })); });
  const ids = m.state.members.map((x) => x.id), R = newRoom(m.toJSON()), N = 1500; K.now += 1000; for (let i = 0; i < N; i++) { K.now += 1000; put(R, i % 10 ? A : B, ids[i % 30], 'rotation', i % 2 ? 90 : 0) ?? 0; }
  const all = every(R); eq([all.rows.length, new Set(all.rows.map((r) => r.q)).size, all.rows[0].q, all.rows.at(-1).q, !!all.r.gone], [N, N, N, 1, false], 'fifteen hundred: every one, once, the newest first'); ok(R.store.logs().length >= 7, 'in several journals', R.store.logs().length);
  eq([count(R, { u: B.id }), count(R, { piece: 'members/#' + ids[3] }), every(R, { u: B.id }, 0).rows.length], [150, 50, 150], 'and with filters, also when each question has no time');
  const t = Date.now(), one = R.history.find({ how: 'back' }); ok(Date.now() - t < BUDGET + 600, 'one question does not hold the others up', [Date.now() - t, one.next]);
  // a journal damaged in the middle, and one that is gone
  const logs = R.store.logs(), hurt = logOf(R.dir, logs[2]), b = fs.readFileSync(hurt), nl = [...b.keys()].filter((i) => b[i] === 10); b[nl[50] + 60] ^= 1; b[nl[51] + 60] ^= 1; fs.writeFileSync(hurt, b);
  const cut = every(R), gaps = cut.rows.filter((r) => r.gap), sound = cut.rows.filter((r) => !r.gap); eq([sound.length, gaps.length, gaps[0].gap], [N - 2, 1, 'damaged'], 'a stretch that cannot be read is said, and it goes on'); ok(gaps[0].at < gaps[0].until, 'from when to when', gaps[0]);
  ok(sound.find((r) => r.q === logs[2] + 60).did[0].what.list === 'members', 'what comes after it is still told');
  const some = every(R, { phase: 1, u: A.id }).rows; ok(some.filter((r) => !r.gap).length === N * .9 - 2 || some.some((r) => r.unsure), 'by phase too, or it says that it cannot tell', some.length);
  fs.renameSync(logOf(R.dir, logs[3]), path.join(TMP, 'away.log')); const less = every(R); eq(less.rows.filter((r) => r.gap).map((r) => r.gap), ['gone', 'damaged'], 'a journal that is gone is said'); fs.rmSync(logOf(R.dir, logs[0])); ok(every(R).r.gone === true, 'and where it begins');
  fs.writeFileSync(hurt, 'nonsense\n'.repeat(3)); ok(every(R).rows.some((r) => r.gap === 'damaged'), 'one with nothing sound in it'); fs.appendFileSync(logOf(R.dir, logs.at(-1)), 'abc half a li'); ok(every(R).rows[0].q === N, 'a last line without its end');
  const evil = newRoom(new Md.Model(Md.starterState('Evil')).toJSON()); for (const e of [{ q: 1, u: { a: 1 }, by: ['<b>'], at: 5, ops: [{ o: 'put', path: ['members', '#x', 'y'], v: 1 }] }, { q: 2, ops: [null] }, { q: 3, ops: [{ o: 'del', path: 7 }] }, { q: 4, ops: 'x' }, { q: 5, whole: 7 }]) evil.store.log.add(e); evil.q = 5; const ev = every(evil).rows; ok(ev.length >= 4 && ev.every((r) => r.gap || (typeof r.by === 'string' && typeof r.at === 'string')), 'lines no server writes do not stop it', ev);
}
{ // what was done beside the model
  const dir = path.join(TMP, 'acts'), said = []; fs.mkdirSync(dir); let now = Date.parse('2026-03-01T08:00:00Z'); const mk = (o = {}) => new Acts({ dir, projects: { folder: () => dir }, say: (s) => said.push(s), now: () => now, ...o }), X = mk(), F = path.join(dir, 'acts.log'), step = () => { now += 60e3; };
  let v = 1; X.around('p', { u: 'u1', by: 'Ana', k: 'rights', who: 'u2', name: 'Ben', from: null, to: { rights: ['detail'], phases: [2] } }, () => { v = 2; }); step(); X.after('p', { u: 'u1', by: 'Ana', k: 'keep', label: 'Sent', q: 4 });
  eq(X.list('p').map((a) => [a.n, a.k, a.by]), [[2, 'keep', 'Ana'], [1, 'rights', 'Ana']], 'the newest first'); eq(X.list('p')[1].to, { rights: ['detail'], phases: [2], kinds: null }, 'what he may do now'); ok(v === 2 && X.list('p')[1].at === '2026-03-01T08:00:00.000Z', 'with its hour');
  const size = () => fs.statSync(F).size, was = size(); let threw = ''; try { X.around('p', { k: 'name', name: 'x' }, () => { throw Object.assign(new Error('taken'), { code: 'taken' }); }); } catch (e) { threw = e.code; } eq([threw, size()], ['taken', was], 'what did not happen is not written');
  // a line cut by a power cut: the next one is whole, and the cut one is said
  fs.appendFileSync(F, D.line({ n: 3, k: 'copy' }).slice(0, 30)); step(); const Y = mk(); Y.after('p', { u: 'u1', by: 'Ana', k: 'copy' }); eq(Y.list('p').map((a) => a.k), ['copy', 'lost', 'keep', 'rights'], 'after a cut line'); const n0 = Y.list('p').map((a) => a.n); ok(n0.every((n, i) => !i || n < n0[i - 1]), 'in order', n0);
  const page = []; for (let b = null; ;) { const l = Y.list('p', { before: b, most: 1 }); if (!l.length) break; page.push(l[0].k); b = l[0].n; } eq(page, ['copy', 'lost', 'keep', 'rights'], 'one at a time gives the same');
  // odd lines, by hand
  fs.appendFileSync(F, D.line({ n: 9, at: 'never', by: 'x\u202e<img src=x>\n' + 'y'.repeat(500), k: 'evil', to: 7 }) + D.line([1]) + D.line({ n: 'a', k: 'rights', from: 5, to: { rights: 'all', phases: 'x' }, name: { a: 1 } }) + D.line({ k: '__proto__' })); const odd = Y.list('p').slice(0, 4); ok(odd.every((a) => typeof a.by === 'string' && a.by.length <= 80 && !/[\u202e\n]/.test(a.by) && ['other', 'rights', 'lost'].includes(a.k)), 'what no server writes is shown as nothing it is not', odd); eq(cleanAct({ k: 'user', what: ['admin', 'evil'] }).what, ['admin'], 'only known words');
  // full disk
  const Z = mk(), real = fs.writeSync; let full = true; fs.writeSync = (...a) => { if (full) throw Object.assign(new Error('no room'), { code: 'ENOSPC' }); return real(...a); }; const before = size(); let did = false, code = ''; try { Z.around('p', { k: 'rights', name: 'Eva' }, () => { did = true; }); } catch (e) { code = e.code; } eq([code, did, size()], ['space', false, before], 'on a full disk no right is changed without a line');
  now = Date.parse('2026-03-02T08:00:00Z'); Z.after('p', { u: 'u9', by: 'Leo', k: 'removed', name: 'Shed' }); now += 3600e3; full = false; Z.again(); fs.writeSync = real; const last = Z.list('p')[0]; eq([last.k, last.at], ['removed', '2026-03-02T08:00:00.000Z'], 'what was done already is written when there is room, with the hour it had'); ok(said.length === 1, 'and the log of the server says it once', said);
  eq([Z.list('p', { u: 'u9' }).length, Z.list('p', { kinds: ['keep', 'copy'] }).filter((a) => a.k !== 'lost').length, Z.list('p', { from: '2026-03-02T00:00:00Z' }).filter((a) => a.k !== 'lost').length], [1, 2, 1], 'filters'); ok(Z.people('p').some((p) => p.name === 'Leo'), 'who is there');
  // thousands, several files, and a copy that shares the file
  const big = path.join(TMP, 'big'); fs.mkdirSync(big); const M = new Acts({ dir: big, projects: null, roll: 30000 }), sync = fs.fsyncSync; fs.fsyncSync = () => {}; for (let i = 0; i < 3000; i++) M.after(null, { u: 'u' + i % 7, by: 'P' + i % 7, k: 'signin', from: '10.0.0.' + i % 200 }); fs.fsyncSync = sync;
  const files = fs.readdirSync(big); ok(files.length > 5 && files.every((n) => D.ACTS.test(n)), 'a new file now and then, the old ones stay', files.length); let n = 0, b = null, prev = Infinity, fine = true; const t = Date.now(); for (;;) { const l = M.list(null, { before: b, most: 100 }); if (!l.length) break; for (const a of l) { fine &&= a.n < prev; prev = a.n; n++; } b = l.at(-1).n; } ok(n === 3000 && fine, 'three thousand, each once, in order', n); ok(Date.now() - t < 1500, 'quickly', Date.now() - t);
  const twin = path.join(TMP, 'twin.log'); fs.linkSync(path.join(big, 'acts.log'), twin); const s0 = fs.statSync(twin).size; M.after(null, { k: 'copynow' }); ok(fs.statSync(twin).size === s0 && M.list(null, { most: 1 })[0].k === 'copynow', 'a copy that shares the file stays as it is');
}
{ // the two lists as one
  const r = (q, at) => ({ q, at }), a = (n, at) => ({ n, at }), show = (x) => x.rows.map((y) => y.act?.n ?? 'q' + y.q);
  eq(show(merge({ rows: [r(9, '5'), r(8, '3')], done: false, at: '3' }, [a(4, '6'), a(3, '4'), a(2, '3'), a(1, '1')], 10)), [4, 'q9', 3, 'q8', 2], 'by the hour, and what is older waits'); eq(show(merge({ rows: [r(9, '5')], done: true, at: '5' }, [a(1, '1')], 10)), ['q9', 1], 'until there is nothing more'); eq(show(merge({ rows: [r(9, '5'), r(8, '4')], done: true, at: '4' }, [a(3, '6'), a(2, '4')], 2)), [3, 'q9'], 'as many as asked for');
}
done('team-history');
