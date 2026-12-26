#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** Joining many changes at once (app/live-state.js finds an item by a map instead of reading the list): every result is, byte by byte, that of the plain way (tests/lib/live-state-plain.mjs), on random models, with sound ops and with
 *  ones nobody should send; and a very large copy goes in well within the time the server gives it. Run: node bin/test-detailcraft-team-quick.mjs */
import { app, Md, newRoom, openAt, go, beam, column, who, T, ok, done, PID } from '../lib/room-kit.mjs';
import { stateCore as plainCore } from '../lib/live-state-plain.mjs';
const { stateCore } = await app('live-state.js');

// ---- random ones; the same numbers every time
let seed = 20261225; const rnd = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return Math.floor((seed / 0x80000000) * n); }, one = (l) => l[rnd(l.length)], J = JSON.stringify, copy = (v) => JSON.parse(J(v));
const cfg = { lists: { members: 'id', 'members/*/holes': 'id', connections: 'id', profiles: 'name', 'grids/x': 'label', nums: 'no' }, atomic: { 'members/*': { line: ['start', 'end'], odd: ['id', 'w'] } }, personal: ['seq', 'members/*/mine'], deeper: ['rc/settings'],
  refs: (op) => (op.path[0] === 'connections' && op.v?.on ? [].concat(op.v.on).map((id) => 'e:members/#' + id) : []) };
const A = stateCore(cfg), B = plainCore(cfg), both = (f, ...a) => { const run = (C) => { const x = copy(a); let r, e = ''; try { r = f(C, ...x); } catch (y) { e = y.constructor.name; } return J([r ?? null, e, x]); }; return [run(A), run(B)]; };
const member = (id) => ({ id, w: rnd(9), start: [rnd(9), 0], end: [rnd(9), 1], mine: rnd(5), holes: Array.from({ length: one([0, 0, 3, 14]) }, (_, i) => ({ id: 'h' + i, d: rnd(30) })), deep: { a: { b: rnd(4) } } });
function model(n, bad) {
  const m = { seq: rnd(99), name: 'x', members: Array.from({ length: n }, (_, i) => member('m' + i)), connections: Array.from({ length: n >> 1 }, (_, i) => ({ id: 'c' + i, on: ['m' + rnd(n + 2), 'm' + rnd(n + 2)] })), profiles: Array.from({ length: 12 }, (_, i) => ({ name: 'P' + i, d: i })), grids: { x: Array.from({ length: 15 }, (_, i) => ({ label: String(i), at: i * 6 })) }, nums: Array.from({ length: 20 }, (_, i) => ({ no: i, v: rnd(5) })), rc: { settings: { a: 1, b: { c: 2 } } } };
  if (bad) for (let i = 0; i < 3; i++) { const l = one([m.members, m.connections, m.nums, m.grids.x]), k = rnd(6); if (k === 0 && l[0]) l.splice(rnd(l.length), 0, copy(one(l))); else if (k === 1) l.push({ v: 1 }); else if (k === 2) l.push(null); else if (k === 3) m.nums.push({ no: String(rnd(20)), v: 'text' }); else if (k === 4) l.splice(rnd(l.length + 1), 0, 'x', { id: null }); else m.members.push({ ...member('m' + rnd(n)) }); }
  return m;
}
const ids = (n) => one([() => 'm' + rnd(n + 6), () => 'c' + rnd(n), () => rnd(24), () => String(rnd(24)), () => 'P' + rnd(14), () => 'h' + rnd(16)])();
function wild(n) {   // sound or not
  const list = one([['members'], ['members'], ['connections'], ['profiles'], ['grids', 'x'], ['nums'], ['members', '#m' + rnd(n + 2), 'holes'], ['none'], ['members', '#gone', 'holes']]), id = list[0] === 'members' && list.length === 1 && rnd(9) ? 'm' + rnd(n + 6) : ids(n), at = [...list, '#' + id], f = one(['w', 'start', 'holes', 'id', 'no', 'name', 'd', 'v', 'label', 'on', 'deep']);
  const val = () => one([() => rnd(9), () => [rnd(9)], () => ids(n), () => null, () => ({ b: rnd(3) }), () => [{ id: 'h' + rnd(5) }, { id: 'h' + rnd(20), d: 3 }]])();
  switch (rnd(12)) {
    case 0: case 1: return { o: 'add', path: list, id, v: one([{ ...member(id) }, { id, no: id, name: id, label: id, on: ['m1', 'm' + rnd(n)] }, rnd(5) ? { id, w: 1 } : one([null, 3, { id: ids(n) }, {}])]), at: one([undefined, rnd(n + 3), 0, 1e6]) };
    case 2: case 3: return { o: 'del', path: list, id };
    case 4: case 5: case 6: return rnd(6) ? { o: 'put', path: [...at, f], v: val() } : { o: 'put', path: [...at, f], x: 1 };
    case 7: return { o: 'atom', path: [...at, one(['line', 'line', 'odd', 'none'])], v: one([{ start: [1, 2], end: [rnd(9)] }, { start: [3] }, { id: ids(n), w: 2 }, {}]) };
    case 8: return { o: 'ord', path: list, v: Array.from({ length: rnd(n + 4) }, () => ids(n)) };
    case 9: return one([{ o: 'put', path: list, v: [{ id: 'm1' }, { id: 'm2', w: 4 }, { id: 'm1', w: 5 }] }, { o: 'put', path: ['members', String(rnd(n)), 'id'], v: ids(n) }, { o: 'put', path: ['members', String(rnd(n + 2))], v: member(ids(n)) }, { o: 'put', path: ['members', 'length'], v: rnd(n) }, { o: 'put', path: ['members'], x: 1 }, { o: 'put', path: ['name'], v: 'y' }, { o: 'put', path: ['rc', 'settings', 'b', 'c'], v: 5 }]);
    case 10: return { o: 'put', path: [...at, 'deep', 'a', 'b'], v: rnd(9) };
    default: return { o: 'g', texts: [] };
  }
}
let odd = 0, first = null, ran = 0; const see = (r, what, x) => { ran++; if (r[0] !== r[1]) { odd++; first ||= { what, x, quick: r[0].slice(0, 300), plain: r[1].slice(0, 300) }; } };
for (let k = 0; k < 1500; k++) {
  const n = one([0, 3, 7, 9, 12, 40]), a = model(n, k % 3 === 0), ops = Array.from({ length: one([1, 5, 30, 90]) }, () => wild(n));
  see(both((C, m, o) => C.apply(m, o), a, ops), 'apply', k); see(both((C, m, o) => C.invert(m, o), a, ops), 'invert', k); see(both((C, o) => C.touched(o), ops), 'touched', k);
  const b = model(n, k % 5 === 0); see(both((C, x, y) => C.diff(x, y), a, b), 'diff', k); see(both((C, x, y) => { const d = C.diff(x, y), i = C.invert(x, d); C.apply(x, d); const s = J(x); C.apply(x, i); return [s, x]; }, a, b), 'there and back', k);
  for (const p of [['members', '#m1'], ['nums', '#3', 'v'], ['grids', 'x', '#2'], []]) see(both((C, m, q) => [C.get(m, q) ?? null, C.idsOf(m, q)], a, p), 'get', k);
}
ok(!odd, `${ran} results are those of the plain way`, { odd, first });
{ const a = model(40, false), b = model(40, false), C = A, x = copy(a); C.apply(x, C.diff(a, b)); for (const m of [x, b]) { delete m.seq; for (const y of m.members) delete y.mine; } ok(J(x) === J(b), 'and what is sent makes the other one'); }

// ---- a very large copy
{
  const text = (() => { const m = new Md.Model(Md.starterState('own')); go(m, (tx) => { for (let i = 0; i < 20000; i++) { const x = (i % 200) * 7000, y = Math.floor(i / 200) * 7000; tx.addMember(i % 4 ? beam({ start: [x, y, 4000], end: [x + 6000, y, 4000] }) : column(x, y)); } }); return m.toJSON(); })();
  const R = newRoom(text), ana = who('Ana'), q = R.q, k = openAt(R.takeCopy(ana)), had = k.state.members.map((x) => x.id);
  const gone = []; go(k, (tx) => { for (let i = 0; i < 15000; i++) { if (i % 10 === 0) tx.addMember(beam({ start: [(i % 200) * 7000, 900000 + i * 300, 0], end: [(i % 200) * 7000 + 5000, 900000 + i * 300, 0] })); else if (i % 10 === 1) gone.push(had[i]); else tx.updateMember(had[i], { profile: 'W18X35' }); } tx.removeMembers(gone); });
  const file = k.toJSON(), t = performance.now(), l = R.plan(file, q, ana, PID), r = R.join3(l.id, {}, R.q, ana, 'joined', 1e9), ms = Math.round(performance.now() - t), at = new Map(R.model.state.members.map((x) => [x.id, x]));
  ok(l.things === 15000 && !l.clashes.length && r?.done && at.size === 20000 && !at.has(had[1]) && at.get(had[2]).profile === 'W18X35' && at.get(had[15001]).profile === 'W16X31', '15,000 changes in 20,000 pieces go in', [l.things, r, at.size]); console.log(`joined in ${(ms / 1000).toFixed(1)} s`); ok(ms < 60000, 'and in time, also on a busy computer', ms);
}
void T; done('quick');
