#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** The shop's server with the class room's part (live-classroom.js) in every window, as the app has it: it stands between the model and the session also when there is no class. Rights by kind of work and zone, reserved pieces,
 *  who changed what, copies that are joined, and what waits while a new model comes in. A class cannot be held on it. Made-up models. Run: node bin/test-detailcraft-team-class.mjs */
import '../tools/live-crypto/node-hook.mjs';   // the sealing's libraries, as the page's import map has them
import { newRoom, person, who, ok, done, beam, column, cast, go, settle, same, why, Md, app, bring, openAt, K, PID } from '../lib/room-kit.mjs';
const { attachClassroom, wireOp } = await app('live-classroom.js'), { holdLarge } = await app('central-hold.js'), { refuseEarly } = await app('central-early.js'), { Held } = await app('reserve.js'), Z = await app('zones.js');
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, [a, b]);
/** A window as the app makes it (central.js): the class room first, then what asks before a large delete and what refuses early. early: false leaves the refusing to the server. */
async function desk(R, w, early = true) {
  const p = await person(R, w), held = new Held(); p.early = [];
  p.room = attachClassroom(p.c, {}, { ui: false, timers: { set: () => 0, clear() {} }, thumb: async () => null }).api;
  holdLarge(p.c, { model: () => p.m, guard: () => ({ on: true, who: 'ask' }), manages: () => true, why() {}, now: () => K.now, ask: () => ({ done: Promise.resolve(true), close() {} }) });
  p.c.on('warn', (b) => { if (b.dc === 'res') { if (b.all) held.set(b.all); else held.patch(b.set || [], b.gone || []); } }); held.set(R.reserve.says().all);
  if (early) refuseEarly(p.c, { model: () => p.m, me: () => w, held: () => held, user: w.id, now: () => K.now, why: (n, b) => p.early.push(b.code) });
  /** What becomes of an edit: '' it is in. */
  p.tries = async (fn) => { p.says.length = 0; p.early.length = 0; go(p.m, fn); await settle(); return p.early[0] || why(p)?.code || ''; };
  return p;
}
function site() {
  const m = new Md.Model(Md.starterState('Site')), id = {}; go(m, (tx) => {
    id.c = tx.addMember(column(0, 0)); id.b = tx.addMember(beam()); id.far = tx.addMember(beam({ start: [20000, 0, 4000], end: [24000, 0, 4000] })); id.f = tx.addFooting({ x: 0, y: 0 }); id.rc = tx.addRc(cast(3000, 3000));
    id.j = tx.addConnection({ type: 'sheartab', beam: id.b, end: 'start', column: id.c });
  }); return { m, id };
}
const D = (n, o = {}) => ({ ...who(n, ['detail']), ...o }), M = (R, id) => R.model.state.members.find((x) => x.id === id);

for (const early of [true, false]) { // kinds of work, a zone, a reserved piece: with the refusal in the window, and by the server
  const { m, id } = site(), R = newRoom(m.toJSON()), on = early ? ' (in the window)' : ' (by the server)', north = { id: 'zn-1', ...Z.cleanZone({ name: 'North', pts: [[-1000, -1000], [9000, -1000], [9000, 9000], [-1000, 9000]], z: null }).zone, ...{ id: 'zn-1' } };
  const ana = D('Ana'), a = await desk(R, ana, early), j = await desk(R, D('Jo', { kinds: ['joints'] }), early), n = await desk(R, D('Nor', { kinds: null, zones: ['zn-1'], places: [north] }), early), v = await desk(R, who('Vic', []), early);
  eq([await j.tries((tx) => tx.updateMember(id.b, { profile: 'W18X35' })), await j.tries((tx) => tx.updateConnection(id.j, { rows: 4 })), M(R, id.b).profile], ['kind', '', 'W16X31'], 'only joints' + on);
  eq([await n.tries((tx) => tx.updateMember(id.far, { profile: 'W18X35' })), await n.tries((tx) => tx.updateMember(id.b, { profile: 'W18X35' })), M(R, id.far).profile, M(R, id.b).profile], ['zone', '', 'W16X31', 'W18X35'], 'only a zone' + on);
  R.reserve.setPeople([ana, n.who]); R.reserve.take(ana, { ids: ['members/#' + id.b], hours: 2 }); await settle();
  eq([await n.tries((tx) => tx.updateMember(id.b, { profile: 'W21X44' })), await a.tries((tx) => tx.updateMember(id.b, { profile: 'W24X55' })), M(R, id.b).profile], ['reserved', '', 'W24X55'], 'a reserved piece is hers' + on);
  let made = false, said = ''; try { v.m.change('x', () => { made = true; }); } catch (e) { said = e.message; } ok(!made && said, 'who may only look is told before' + on, [made, said]);
  // who changed what: in the window and in the project's history
  eq(a.c.lastEditOf(['e:members/#' + id.b])?.name || [...a.c.lastEdits.keys()], 'Ana', 'the last who changed the beam' + on); eq([n.c.personEdits(a.c.c)?.n, n.c.personEdits(j.c.c)?.n], [1, 1], 'how many each made' + on);
  eq(R.history.find({ piece: 'members/#' + id.b }).rows.map((r) => [r.by, r.did[0].fields[0]?.from, r.did[0].fields[0]?.to]), [['Ana', 'W18X35', 'W24X55'], ['Nor', 'W16X31', 'W18X35']], 'and the history of it' + on);
  a.m.undo(); await settle(); eq([M(R, id.b).profile, [a, j, n, v].every((p) => same(p, R)), a.c.pending.length], ['W18X35', true, 0], 'undone, and all alike' + on);
  // a copy joined while they work
  const copy = openAt(R.takeCopy(ana, PID)); go(copy, (tx) => { tx.updateMember(id.c, { profile: 'W12X53' }); tx.addMember(beam({ start: [0, 5000, 4000], end: [6000, 5000, 4000] })); });
  go(a.m, (tx) => tx.updateFooting(id.f, { L: 2500 })); const r = bring(R, copy.toJSON(), ana); await settle();
  ok(r.r?.done && M(R, id.c).profile === 'W12X53' && R.model.state.members.length === 4 && R.model.state.footings[0].L === 2500 && [a, j, n, v].every((p) => same(p, R)), 'a copy is joined, with an edit on its way' + on, [r.r, R.model.state.members.length, [a, j, n, v].map((p) => same(p, R))]);
  for (const p of [a, j, n, v]) p.end();
}

{ // no class here: the server is the host
  const { m, id } = site(), R = newRoom(m.toJSON()), a = await desk(R, who('Ana')), b = await desk(R, who('Ben'));
  eq([(await a.room.start()).reason, a.room.canStart(), a.room.mode], ['role', false, 'off'], 'nobody can start one'); b.c.setPresence({ cls: { pk: 'ab'.repeat(32), on: 1 } }); await settle(20); ok(a.c.presence.get(b.c.c)?.cls, 'who says that he holds one'); a.room.tick(); eq(a.room.mode, 'off', 'is not believed');
  const h = R.live.hash(); a.says.length = 0; R.message(a.line, { t: 'edit', n: 900, b: { label: '', ops: [wireOp('s1', 's', 'O', new Uint8Array(50), 1)], touched: [], seen: R.q } }); await settle(); eq([why(a)?.code, R.live.hash() === h], ['invalid', true], 'and a sealed edit is refused'); void id; a.end(); b.end();
}

for (const closed of [false, true]) { // work done without a line comes in on a new model: in its order, each once, also when one of them takes something out
  const { m, id } = site(), R = newRoom(m.toJSON()), a = await desk(R, who('Ana')), b = await desk(R, who('Ben')); let sent = [];
  a.off(); go(a.m, (tx) => tx.updateMember(id.b, { profile: 'W18X35' })); go(a.m, (tx) => tx.removeMembers([id.far])); go(a.m, (tx) => tx.updateFooting(id.f, { L: 2500 })); go(b.m, (tx) => tx.updateMember(id.c, { profile: 'W12X53' })); await settle(); R.log.length = 0;
  if (closed) a.c.pending = a.c.pending.map(({ n, label, ops, inverse, touched, kind, seen }) => ({ n, label, ops, inverse, touched, kind, seen, applied: false, sent: false, of: null, looked: true }));   // as they come out of the browser of a window that was closed: whether much is deleted is looked at again, when the model is there
  // the server has let go of what came in meanwhile: she gets the model anew
  const edit = R.edit.bind(R); R.edit = (conn, x, msg) => { if (x.who.name === 'Ana') sent.push([msg.n, msg.b.seen]); return edit(conn, x, msg); }; const q0 = a.c.q; let anew = 0; a.c.on('loaded', () => anew++); await a.on();
  eq([anew, sent.map((x) => x[0] - sent[0][0]), sent.every((x) => x[1] === q0)], [1, [0, 1, 2], true], 'each goes once, in its order, and says what she had seen' + (closed ? ' (a closed window)' : ''));
  eq([M(R, id.b).profile, M(R, id.c).profile, !!M(R, id.far), R.model.state.footings[0].L, a.refused.map((x) => x.reason), a.c.pending.length, same(a, R), same(b, R)], ['W18X35', 'W12X53', false, 2500, [], 0, true, true], 'all of it is in, beside what the other did' + (closed ? ' (a closed window)' : '')); a.end(); b.end();
}
done('team, class room');
