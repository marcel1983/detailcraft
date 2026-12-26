/* SPDX-License-Identifier: Apache-2.0 */
/**
 * room-worker.mjs — the worker thread one open project runs in (projects.mjs starts it). What comes from the network is unpacked here, not in the thread that answers everybody.
 *   in   { id, do, args } → { id, ok } | { id, error: { code } }      { conn, who, token, bytes }  a message of a person in the project → { done: conn }
 *   out  { to: conn | null (all), except, bytes }      { drop: conn }      { act }  a line for the history beside the model (acts.mjs)
 */
import { parentPort, workerData } from 'node:worker_threads';
import { pack, unpack } from '../app/live-client.js';
import * as I18n from '../app/i18n.js';
import { Model, starterState } from '../app/model.js';
import { Room } from './room.mjs';
import { Store } from './store.mjs';
import { copyNow, copyRest, modelFiles } from './disk.mjs';
import { copyAll } from './removed.mjs';
import { zonePlan, reachOf } from './zone-list.mjs';
import { lineUp } from '../app/zones.js';

const { dir, id, keep, strings } = workerData;
I18n.init({ strings });
const post = (to, m, except = null) => { const bytes = pack(m); parentPort.postMessage({ to, except, bytes }); };
let room = null;

/** A file that cannot be read: why, in the language of this thread. */
const readable = (text) => { try { new Model().load(text); } catch (e) { throw Object.assign(e, { code: 'unread', say: e.message }); } return true; };
const FULL = new Set(['ENOSPC', 'EDQUOT']);
/** What the thread does; another file adds its own with `Object.assign(DO, part(() => room))`. */
const DO = {
  /** A new project: from a file, or empty. */
  make({ text, name, who }) {
    const m = new Model(starterState(name));
    let warnings = [];
    if (text) { const r = m.load(text); warnings = r.warnings; if (r.cut) throw Object.assign(new Error('cut'), { code: 'cut' }); delete m.state.copyOf; }
    m.state.name = name;
    Store.make(dir, m.toJSON(), { by: who.name, byId: who.id });
    return { warnings };
  },
  open({ guard, zoned = [], people = null }) { room = new Room(new Store(dir, { keep }), { guard, act: (act) => parentPort.postMessage({ act }), send: (c, m) => post(c, m), all: (m, except) => post(null, m, except ?? null), drop: (c) => parentPort.postMessage({ drop: c }) }); const r = room.open(); room.near.people = zoned; room.reserve.setPeople(people); setInterval(() => { try { room.reserve.tick(); room.asks.tick(); } catch (e) { parentPort.postMessage({ trouble: String(e?.stack || e).slice(0, 2000) }); } }, 10e3).unref(); return { ...r, warnings: room.warnings }; },
  leave: ({ conn }) => room.leave(conn),
  who: ({ conn, who }) => room.setWho(conn, who),
  guard: ({ guard }) => room.setGuard(guard),
  people: ({ people }) => { room.reserve.setPeople(people); room.asks.changed(); return true; },
  reserveList: ({ who }) => room.reserve.list(who), reserve: ({ who, ...how }) => room.reserve.take(who, how),
  reserveDo: ({ who, id, what, ...a }) => { const V = room.reserve; return what === 'longer' ? V.longer(who, id, a.hours) : what === 'end' ? V.end(who, id, a.why) : what === 'give' ? V.give(who, id, a.ids) : what === 'with' ? V.share(who, id, a.with) : what === 'unask' ? V.unask(who, id) : V.ask(who, id, a.note); },
  asks: async ({ who, what, id, rs, user, ids, ...a }) => { const A = room.asks; if (what === 'look' || what === 'add') await A.soon(who, a.sets); return what === 'list' ? A.list(who) : what === 'look' ? A.look(who, a.sets) : what === 'add' ? A.add(who, a) : what === 'plan' ? A.plan(who, a.plan, a.on ? a.note : null) : what === 'answer' ? A.answer(who, id, a) : what === 'go' ? A.go(who, id) : what === 'drop' ? A.drop(who, id) : what === 'all' ? A.full(who, id) : what === 'seen' ? A.seen(who, ids) : A.whole(who, rs, user, a); },
  zoned: ({ zoned }) => { room.near.people = zoned; return true; }, zones: ({ zones }) => zonePlan(room.model.state, zones), lineUp: ({ zone }) => lineUp(room.model.state, zone), reach: ({ people }) => reachOf(() => ({ state: room.model.state, q: room.q }), people),
  info: () => ({ q: room.q, people: [...room.conns.values()].map((x) => x.who.name), members: room.model.state.members.length, name: room.model.state.name, phases: room.model.state.phases }),
  versions: () => room.versions(), edits: ({ q }) => room.edits(q),
  keep: ({ who, label }) => room.keep(who, label), letGo: ({ q }) => room.letGo(q), goBack: ({ q, who, all, end }) => room.goBack(q, who, all, end),
  file: ({ q }) => room.fileAt(q ?? room.q), takeCopy: ({ who }) => room.takeCopy(who, id),
  plan: ({ text, q, who }) => { try { return room.plan(text, q, who, id); } catch (e) { throw e.code ? e : Object.assign(e, { code: 'not-model', say: e.message }); } },
  look: ({ plan, take, who }) => room.look(plan, take, who), join: ({ plan, take, q, who, label, big }) => room.join3(plan, take, q, who, label, big),
  takeBackList: ({ who, ...how }) => room.back.list(who, how), takeBack: ({ who, qs, label }) => room.back.plan(qs, who, label),
  history: (how) => room.history.ask(how),
  text: ({ hash }) => room.text(hash), giveText: ({ hash, text }) => room.giveText(hash, text),
  /** Can this folder be a project? Only looked at. */
  sound() {
    const st = new Store(dir); let text = null; for (const f of modelFiles(dir)) { text = st._read(f.q); if (text !== null) break; }
    if (text === null) throw Object.assign(new Error('no sound model file'), { code: 'damaged' });
    return readable(text);
  },
  read: ({ text }) => readable(text),
  copyAll: ({ to, prev }) => copyAll(dir, to, prev),
  copyNow: ({ to }) => copyNow(dir, to), copyRest: ({ to, prev, names }) => copyRest(dir, to, { names, prev }),
  end() { if (!room) return true; for (const c of [...room.conns.keys()]) room.leave(c); room.store.close(); return true; },
};
parentPort.on('message', async (m) => {
  if (m.conn !== undefined && m.bytes) {
    let msg = null;
    try { msg = unpack(m.bytes); } catch { parentPort.postMessage({ drop: m.conn, bad: true }); }
    try { if (msg?.t === 'hello' && !room.conns.has(m.conn)) { if (typeof m.token !== 'string' || msg.b?.proof?.t !== m.token) post(m.conn, { t: 'deny', b: { reason: 'token' } }); else room.join(m.conn, m.who, msg.b); } else if (msg) room.message(m.conn, msg); }
    catch (e) { parentPort.postMessage({ trouble: String(e?.stack || e).slice(0, 2000) }); parentPort.postMessage({ drop: m.conn, bad: true }); }
    parentPort.postMessage({ done: m.conn, size: m.bytes.length });
    return;
  }
  try { parentPort.postMessage({ id: m.id, ok: (await DO[m.do](m.args || {})) ?? null }); }
  catch (e) { parentPort.postMessage({ id: m.id, error: { code: FULL.has(e?.code) ? 'space' : e?.code || 'failed', say: e?.say || '', more: e?.more, trouble: String(e?.stack || e).slice(0, 2000) } }); }
});
