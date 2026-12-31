/* SPDX-License-Identifier: Apache-2.0 */
/**
 * room.mjs — one open project (server/): the model itself, the order of its edits, and who may make them. It speaks the session protocol of app/live-client.js (which stays as it is) and reads
 * every edit with the app's own strict reader (app/live.js validate). Runs in a worker of its own (room-worker.mjs); no network here, so tests drive it directly.
 *
 *   const R = new Room(store, { send(conn, message), all(message, except), drop(conn), now });   R.open()   drop: end the line of one, who then comes back by himself
 *   R.join(conn, who, hello) · R.message(conn, message) · R.leave(conn) · R.setWho(conn, who)     who: { id, name, rights: [..], phases: [..] | null, kinds, zones, places } (projects.mjs whoIn)
 *   R.keep(who, label) · R.versions() · R.goBack(q, who, all) · R.fileAt(q) · R.takeCopy(who) · R.plan(text, q, who, project) · R.look(id, take, who) · R.join3(id, take, q, who, label, big)
 *   R.history.find(…)     the edits with filters, as far back as the journals go (history.mjs)
 *   R.back.list(who, …) · await R.back.plan(qs, who, label)     changes taken back (take-back.mjs): its plan goes on with R.look and R.join3, as a copy's does
 *   R.reserve.take(who, …)     pieces reserved for a time (reserve.mjs); act(line): what is to be written in the history beside the model (acts.mjs)
 *   R.asks.add(who, …)     a change on a reserved piece, asked to its owner (requests.mjs)
 *   R.text(hash) · R.giveText(hash, text)
 *
 * An edit goes through, in this order: its shape and size; the rules of the session (something it needs was deleted, it exists already, someone changed what it wants back); the person's rights and
 * phases; the app's strict reading of the model as it would be; the member locks. Then it is written on the disk, and only then in the model and to everybody. An edit that is refused goes back to
 * who made it with the reason (`warn` { dc: 'why', … } before the protocol's own `refuse`), and nothing else changes.
 *
 * `done` in the welcome: his edits that are in the snapshot already, so his page need not send them again.
 *
 * Two who set the same thing at the same moment: the later one counts, and the other is told by whom and what it is now (`warn` { dc: 'over', … }); an edit says up to which one its window had seen.
 *
 * Someone who was away (more than AWAY, or whose page was closed) sends what he did meanwhile when he is back: a setting that somebody else changed in that time is not written over, unlike among
 * people who work at the same moment, where the later one wins.
 */
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { Model, readModel } from '../app/model.js';
import { createLive, putSteps, wallInTheWay, ONE_BY_ONE } from '../app/live.js';
import { rightsNeeded, limitWhy, limited, partOf, lockWhy, phasesIn } from '../app/central-rights.js';
import { sortOut } from '../app/central-quick.js';
import { joinPlan, settle, valueAt } from '../app/central-join.js';
import { sameNumbers, apart, numbersOf } from '../app/cmp-renumber.js';
import { build } from '../app/build.js';
import { markParts } from '../app/marks.js';
import { markOpts } from '../app/mark-rules.js';
import { knownCopy, keyOf as aboutOf } from './known-copy.mjs';
import { twins, asOne } from '../app/cmp-twins.js';
import { newWindow } from '../app/copy-clock.js';
import { prodWhy } from '../app/load-twice.js';
import { sentWhy, mayReach } from '../app/send-guard.js';
import { INNER, fieldOf, listAt, split } from '../app/state-lists.js';
import { planWhole } from '../app/ver-back.js';
import { named, stepsLeft } from './store.mjs';
import { TakeBack } from './take-back.mjs';
import { Large } from './large.mjs';
import { History } from './history.mjs';
import { PlantSteel } from './plant-list.mjs';
import { Near } from './near.mjs';
import { SheetOwners } from './sheet-owners.mjs';
import { Reserve } from './reserve.mjs';
import { Touch } from './touch.mjs';
import { Requests } from './requests.mjs';
import { replayer } from './replay.mjs';
import { goneIn } from '../app/central-guard.js';
import { Names, describe, between } from './naming.mjs';
import { sum, room as diskRoom } from './disk.mjs';

export const LIMITS = Object.freeze({ ops: 100000, nodes: 3e6, depth: 40, away: 0, log: 2000, rollEdits: 200, rollBytes: 20e6, rollAge: 1800e3, presence: 8192, text: 48e6, freeDisk: 30e6 });
const CLOSED = new Set(['format', 'version', 'formatVersion', 'seq', 'copyOf']);
const BAD_KEY = new Set(['__proto__', 'constructor', 'prototype']);
const EDITS = 1000, MOST = 500;   // edits in one list; versions with a name
const token = () => crypto.randomBytes(24).toString('base64url');
const say = (s, max) => String(s ?? '').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, ' ').trim().slice(0, max);

/** A plain JSON value of what came over the network, with its size and depth held to a limit; throws. */
export function plain(v, budget = { n: LIMITS.nodes }, depth = 0) {
  if (--budget.n < 0 || depth > LIMITS.depth) throw new Error('too large');
  if (v === null || typeof v === 'string' || typeof v === 'boolean') return v;
  if (typeof v === 'number') { if (!Number.isFinite(v)) throw new Error('not a number'); return v; }
  if (Array.isArray(v)) return v.map((x) => plain(x, budget, depth + 1));
  if (!v || typeof v !== 'object' || ArrayBuffer.isView(v)) throw new Error('not plain');
  const o = {};
  for (const k of Object.keys(v)) { if (BAD_KEY.has(k)) throw new Error('not plain'); o[k] = plain(v[k], budget, depth + 1); }
  return o;
}
/** The ops of an edit, each of a shape the session knows; throws. */
function cleanOps(list) {
  if (!Array.isArray(list) || !list.length || list.length > LIMITS.ops) throw new Error('ops');
  const ops = plain(list), path = (p) => Array.isArray(p) && p.length > 0 && p.length <= 12 && p.every((s) => typeof s === 'string' && s && s.length <= 400) && p[0][0] !== '#' && !CLOSED.has(p[0]) && !(p.length > 2 && p.at(-2)[0] === '#' && p.at(-1) === fieldOf(p.slice(0, -2)));
  for (const op of ops) {
    if (!op || typeof op !== 'object' || Array.isArray(op)) throw new Error('op');
    if (op.o === 'g') { if (op.texts !== undefined && !(Array.isArray(op.texts) && op.texts.every((x) => typeof x === 'string'))) throw new Error('op'); continue; }
    if (!['add', 'del', 'put', 'ord'].includes(op.o) || !path(op.path)) throw new Error('op');
    if ((op.o === 'add' || op.o === 'del') && (typeof op.id !== 'string' || !op.id || op.id.length > 400)) throw new Error('op');
    if (op.o === 'add' && (!op.v || typeof op.v !== 'object' || Array.isArray(op.v) || String(op.v[fieldOf(op.path)]) !== op.id)) throw new Error('op');
    if (op.o === 'ord' && !Array.isArray(op.v)) throw new Error('op');
  }
  if (!ops.some((o) => o.o !== 'g')) throw new Error('ops');
  return ops;
}
/** One step for a whole list would take what others have just put in it. No window of the program sends one, but for a list that has nothing in it yet, and where two things have one name: then there is no other way to say it. */
function wholeList(op, st) {
  const k = op.path.join('/'); if (k === 'rc' || k === 'grids') return true; const inner = Object.hasOwn(INNER, k); if (!inner && !ONE_BY_ONE.has(k)) return false;
  const f = fieldOf(op.path), had = listAt(st, k), twice = (l) => { const n = (Array.isArray(l) ? l : []).map((x) => x?.[f]); return new Set(n).size !== n.length; };
  return (inner || had?.length > 0) && !twice(op.v) && !twice(had);
}
const sameValue = (a, b) => a === b || JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
/** What is known by its name (a grid line, a level) may be there still, under another one. */
const lostOf = (list) => (fieldOf(list) === 'id' ? 'deleted' : 'renamed');
const keyOf = (path, id) => 'e:' + (id === undefined ? path : [...path, '#' + id]).join('/');

/** What a plan leaves out, to see whether it is still what somebody was shown. */
const leftOut = (s) => JSON.stringify(s.refused.map((g) => [g.key, typeof g.why === 'string' ? g.why : g.why?.code]).sort((a, b) => (a[0] < b[0] ? -1 : 1)));

/** The model as its file gives it back: how a copy of it reads too, so only what a person changed differs. */
function readBack(model) { const m = new Model(); m.load(model.toJSON()); return m; }

export class Room {
  constructor(store, { send, all, drop = () => {}, now = Date.now, limits = {}, guard = null, act = null }) {
    this.store = store; this.send = send; this.all = all; this.drop = drop; this.now = now; this.L = { ...LIMITS, ...limits };
    this.conns = new Map(); this.session = crypto.randomBytes(8).toString('hex'); this.plans = new Map(); this.large = new Large(this, guard); this.plant = new PlantSteel(this); this.back = new TakeBack(this); this.history = new History(this); this.near = new Near(this); this.sheets = new SheetOwners(); this.act = act; this.reserve = new Reserve(this); this.touch = new Touch(this); this.asks = new Requests(this, cleanOps);
  }

  // ---- the model ----
  open() {
    const { text, edits, q, notes } = this.store.open();
    this.model = new Model();
    this.warnings = this.model.load(text).warnings;
    delete this.model.state.copyOf;
    this.live = createLive(() => this.model);
    this.q = q; this.log = [];                      // the last edits, for who comes back after a moment
    this.writes = new Map();                        // key \0 field → { q, c, by }: who wrote a setting last, since `known`
    this.gone = new Map(); this.structs = new Map();
    this.known = q - edits.length; this.plant.start(this.known);
    const seats = this.store.seats();
    this.seats = new Map(seats.list.filter((s) => Number.isInteger(s?.c) && s.c > 0).map((s) => [s.c, { ...s, n: s.n || 0 }])); this.lastC = edits.reduce((n, e) => Math.max(n, e.c || 0), Math.max(0, seats.last || 0, ...this.seats.keys()));   // a number that could not be written down is still in the edits made with it
    for (const e of edits) {
      if (e.whole !== undefined) { this.model.load(e.whole); this.live = createLive(() => this.model); this.writes.clear(); this.gone.clear(); this.known = e.q; this.log = []; this.plant.start(e.q); continue; }
      this.live.apply(e.ops, 'remote');
      this._note(e);
    }
    this.live.give(this.store.texts());
    this.rolledAt = this.now(); this.since = edits.length; this.bytes = 0; this.large.open(); if (this.reserve.open()) notes.push({ code: 'reserve', at: new Date(this.now()).toISOString() }); if (this.asks.open()) notes.push({ code: 'asks', at: new Date(this.now()).toISOString() });
    if (notes.length) this._tryRoll('auto', { name: '', id: '' });   // mended: a sound file again
    return { q, notes };
  }
  /** What an edit wrote, for the rules of the session. */
  _note(e) {
    this.plant.note(e);
    for (const t of this.live.touched(e.ops)) {
      if (t.m === 'r') continue;
      const w = { q: e.q, c: e.c, by: e.by };
      if (t.m === 'd') this.gone.set(t.k, w); else if (t.m === 'c') { this.gone.delete(t.k); this.structs.set(t.k, w); }
      if (t.m === 'p') this.writes.set(t.k + '\0' + (t.f || ''), w);
      if (t.m === 's') this.structs.set(t.k, w);
    }
    const s = this.seats.get(e.c); if (s) { s.done?.add(e.n); if (e.n > s.n) s.n = e.n; }
    this.log.push(e); if (this.log.length > this.L.log) this.log.splice(0, this.log.length - this.L.log);
    if (this.gone.size > 200000) this.gone.clear();
    if (this.writes.size > 500000) { this.writes.clear(); this.known = e.q; }
  }
  /** Who wrote this setting after edit q, as far back as it takes; { lost: true } when the journal no longer goes back so far. */
  _writtenSince(key, q, mine) {
    if (q === 0) { const w = this.writes.get(key); return w && w.c !== mine ? w : null; }   // the person never saw it written: what is known here will do
    if (q < this.known) {
      const old = this.store.since(q);
      if (!old || old.some((e) => e.whole !== undefined)) return { lost: true };
      const fresh = new Map();
      for (const e of old) { if (e.q > this.known) break; for (const t of this.live.touched(e.ops)) { if (t.m === 'p') fresh.set(t.k + '\0' + (t.f || ''), { q: e.q, c: e.c, by: e.by }); } }
      for (const [k, w] of fresh) if (!this.writes.has(k)) this.writes.set(k, w);
      this.known = q;
    }
    const w = this.writes.get(key);
    return w && w.q > q && w.c !== mine ? w : null;
  }
  /** Who has which number, on the disk; when that is full, with the next edit that goes in: nobody is kept out for it. */
  _seatsSoon() { try { this._saveSeats(); this.seatsLate = false; } catch { this.seatsLate = true; } }
  _saveSeats() { const old = this.now() - 90 * 24 * 3600e3; for (const [c, s] of this.seats) if ((s.at || 0) < old && ![...this.conns.values()].some((x) => x.c === c)) this.seats.delete(c); this.store.saveSeats({ last: this.lastC, list: [...this.seats.values()].map(({ c, h, u, n, at }) => ({ c, h, u, n, at })) }); }

  // ---- people come and go ----
  _role(who) { return who.rights.length ? 'editor' : 'viewer'; }
  _peers() { return [...this.conns.values()].map((x) => ({ c: x.c, name: x.who.name, role: this._role(x.who), via: '' })); }
  join(conn, who, hello) {
    const b = hello || {}, away = b.proof?.away && typeof b.proof.away === 'object' ? b.proof.away : null;
    if (b.app !== this.live.app || b.schema !== this.live.schema || b.v !== 1) return this.send(conn, { t: 'deny', b: { reason: 'version' } });
    const r = b.resume && typeof b.resume === 'object' ? b.resume : null;
    let seat = null;
    if (r) {
      seat = this.seats.get(r.c);
      if (!seat || typeof r.token !== 'string' || sum(r.token) !== seat.h || seat.u !== who.id) return this.send(conn, { t: 'deny', b: { reason: 'resume' } });
      const other = [...this.conns].find(([, x]) => x.c === seat.c);
      if (other) { if (away?.closed) return this.send(conn, { t: 'deny', b: { reason: 'busy' } }); this.leave(other[0]); this.drop(other[0]); }   // the same page came back before the old line was known to be gone
    }
    let secret = r?.token;
    if (!seat) { secret = token(); seat = { c: ++this.lastC, h: sum(secret), u: who.id, n: 0, at: this.now() }; this.seats.set(seat.c, seat); }
    const gap = r && Number.isSafeInteger(r.q) ? (away?.closed ? Infinity : this.now() - (seat.at || 0)) : 0;
    const x = { c: seat.c, who, seat, refused: seat.refused || (seat.refused = new Map()), away: r && gap >= this.L.away && Number.isSafeInteger(away?.q) && Number.isSafeInteger(away?.n) ? { q: Math.min(away.q, this.q), n: away.n } : null };
    this.conns.set(conn, x); seat.at = this.now(); this._seatsSoon();
    const log = r && !away?.closed && Number.isSafeInteger(r.q) && r.q <= this.q && (r.q === this.q || (this.log.length && this.log[0].q <= r.q + 1)) ? this.log.filter((e) => e.q > r.q) : null;
    this.send(conn, { t: 'welcome', q: this.q, b: { c: seat.c, role: this._role(who), prefix: 'c' + seat.c, token: secret, session: this.session, peers: this._peers().filter((p) => p.c !== seat.c), saved: { q: this.q, hash: '' }, holds: {}, locks: [], catchup: log ? 'log' : 'snapshot', done: !log && r && Number.isSafeInteger(r.n) ? [...this._done(seat)].filter((n) => n >= r.n) : [], dc: { guard: this.large.says, recent: this.large.recentOf(who.id) } } });
    if (log) { for (const e of log) this.send(conn, this._commit(e)); for (const [n, w] of x.refused) if (Number.isSafeInteger(r.n) && n >= r.n) this._refuse(conn, n, w); }
    else this._snapshot(conn);
    this._tell(conn); this.reserve.tick(); this.send(conn, { t: 'warn', b: { dc: 'res', ...this.reserve.says() } }); this.asks.greet(conn, who);
    this.all({ t: 'peer', b: { c: seat.c, name: who.name, role: this._role(who), via: '', state: 'in' } }, conn);
    this.large.greet(conn, who);
    const need = this.live.lacking(); if (need.length) this.send(conn, { t: 'warn', b: { dc: 'need', hashes: need.slice(0, 500) } });
  }
  _tell(conn) { const { who } = this.conns.get(conn); this.send(conn, { t: 'warn', b: { dc: 'rights', rights: who.rights, phases: who.phases, kinds: who.kinds || null, ...(who.zones ? { zones: who.zones, places: who.places || [] } : {}), name: who.name } }); }
  /** Whether large deletes are asked, as the project says from now on. */
  setGuard(guard) { this.large.set(guard); for (const [conn, x] of this.conns) this.send(conn, { t: 'warn', b: { dc: 'guard', guard: this.large.says, recent: this.large.recentOf(x.who.id) } }); }
  setWho(conn, who) { const x = this.conns.get(conn); if (!x) return; x.who = who; this._tell(conn); this.all({ t: 'peer', b: { c: x.c, name: who.name, role: this._role(who), state: 'role' } }); }
  leave(conn) {
    const x = this.conns.get(conn);
    if (!x) return;
    this.conns.delete(conn); x.seat.at = this.now();
    this._seatsSoon();
    this.all({ t: 'peer', b: { c: x.c, name: x.who.name, role: this._role(x.who), state: 'gone' } });
    if (!this.conns.size) this.large.save();
    if (!this.conns.size && this.since) this._tryRoll('auto', x.who);
  }
  _snapshot(conn) {
    if (this._snap?.q !== this.q || this._snap.name !== this.session) { const raw = Buffer.from(this.live.snapshot({ lean: true })), z = raw.length > 65536; this._snap = { q: this.q, name: this.session, enc: z ? 'deflate' : '', data: new Uint8Array(z ? zlib.deflateSync(raw, { level: 3 }) : raw) }; }
    const { data, enc } = this._snap, SIZE = 512 * 1024, of = Math.max(1, Math.ceil(data.length / SIZE));
    for (let i = 0; i < of; i++) this.send(conn, { t: 'snap', q: this.q, b: { i, of, data: data.slice(i * SIZE, (i + 1) * SIZE), enc } });
  }
  _commit(e) { return { t: 'commit', q: e.q, b: { c: e.c, n: e.n, label: e.label, ops: e.ops, touched: this.live.touched(e.ops) } }; }

  // ---- what arrives ----
  message(conn, m) {
    const x = this.conns.get(conn);
    if (!x || !m || typeof m !== 'object') return;
    if (m.t === 'edit') return this.edit(conn, x, m);
    if (m.t === 'presence') return this.presence(conn, x, m.b);
    if (m.t === 'bye') return this.leave(conn);
  }
  presence(conn, x, b) {
    let p;
    try { p = plain(b, { n: 2000 }); if (JSON.stringify(p).length > this.L.presence) return; delete p.ad; } catch { return; }
    x.presence = p;
    if (this._pres) return void this._pres.add(x);
    this._pres = new Set([x]);
    setTimeout(() => { const s = this._pres; this._pres = null; const peers = {}; for (const y of s) peers[y.c] = y.presence; this.all({ t: 'presence', b: { peers } }); }, 40).unref?.();   // the newest of each, a few times a second
  }
  _refuse(conn, n, w) {
    this.send(conn, { t: 'warn', b: { dc: 'why', n, code: w.code, by: w.by || '', phase: w.phase || 0, what: w.what || '', right: w.right || '', ...(w.kind ? { kind: w.kind } : {}), ...(w.zones ? { zones: w.zones } : {}), ...(w.of === 'zones' ? { of: w.of } : {}), ...(w.left ? { left: true } : {}), ...(w.until ? { until: w.until, rs: w.rs } : {}), ...(w.near === true ? { near: true } : {}), ...(w.num ? { num: w.num, of: w.of } : {}), ...(w.recent ? { recent: w.recent } : {}) } });
    this.send(conn, { t: 'refuse', n, b: { n, reason: w.code, by_name: w.by || '' } });
  }
  edit(conn, x, m) {
    const n = m.n;
    if (!Number.isSafeInteger(n) || n < 1) return;
    if (x.refused.has(n)) return this._refuse(conn, n, x.refused.get(n));   // sent again: decided before
    if (n <= x.seat.n) { if (!this._done(x.seat).has(n)) this._no(conn, x, n, { code: 'old' }); return; }   // it is in: the commit is on its way, or `done` in the welcome said so
    let ops, touched = [];
    try { ops = cleanOps(m.b?.ops); touched = Array.isArray(m.b.touched) ? m.b.touched.slice(0, 400000) : []; } catch { return this._no(conn, x, n, { code: 'invalid' }); }
    const seen = {}, why = this._decide(x, ops, touched, n, x.who, { seen: m.b.seen, take: (now, after) => { seen.W = this.large.weigh(x.who, ops, now, after); } }) || this.large.stop(x.who, seen.W, m.b.big);
    if (why) return this._no(conn, x, n, why);
    const over = this._over(x, ops, m.b.seen), near = this.near.before(x.who, ops);
    const why2 = this.commit({ c: x.c, n, u: x.who.id, by: x.who.name, label: say(m.b.label, 200), ops });
    if (why2) return this._no(conn, x, n, why2);
    this.large.done(x.who, seen.W, ops);
    if (over) this._tellOver(over, x.who.name);
    this.near.after(x.who, near); this.reserve.after(x.who, ops);
    const need = ops.some((o) => ['issues', 'pictures', 'backgrounds', 'refModels', 'topics', 'versions', 'ids'].includes(o.path?.[0])) ? this.live.lacking() : [];
    if (need.length) this.send(conn, { t: 'warn', b: { dc: 'need', hashes: need.slice(0, 500) } });
  }
  _no(conn, x, n, w) { x.refused.set(n, w); if (x.refused.size > 5000) x.refused.delete(x.refused.keys().next().value); this._refuse(conn, n, w); }

  /** What this edit writes over that others wrote, and its maker had not seen (`seen`: the last edit his window showed): Map user → Map key → { op, to }. The later one counts, and who loses is told. */
  _over(x, ops, seen) {
    if (!Number.isSafeInteger(seen) || seen >= this.q || !this.log.length) return null;
    const wrote = new Map();
    for (let i = this.log.length - 1; i >= 0 && this.log[i].q > seen; i--) { const e = this.log[i]; if (e.c === x.c || !e.c || e.u === x.who.id) continue; for (const op of e.ops) if (op.path && op.o !== 'ord') { const k = op.o === 'add' || op.o === 'del' ? keyOf(op.path, op.id) : keyOf(op.path); if (!wrote.has(k)) wrote.set(k, { u: e.u, o: op.o }); } }
    if (!wrote.size) return null;
    const out = new Map(), note = (u, k, v) => { let m = out.get(u); if (!m) out.set(u, m = new Map()); if (!m.has(k)) m.set(k, v); };
    for (const op of ops) {
      if (op.o === 'del') { const k = keyOf(op.path, op.id); for (const [w, v] of wrote) if (w.startsWith(k + '/')) note(v.u, k, { op, x: valueAt(this.model.state, [...op.path, '#' + op.id]) }); continue; }
      if (op.o !== 'put') continue;
      const k = keyOf(op.path), w = wrote.get(k); if (w?.o === 'put' && !sameValue(valueAt(this.model.state, op.path), op.x ? undefined : op.v)) note(w.u, k, { op });
    }
    return out.size ? out : null;
  }
  /** The names of things, soon: with marks unless that took long once (a large model). From then on by profile and place. */
  quickNames() { const t0 = Date.now(), N = this.slowNames ? new Names(this.model.state, { marks: false }) : this._names(); if (Date.now() - t0 > 700) this.slowNames = true; return N; }
  _tellOver(over, by) {
    const N = this.quickNames();
    for (const [u, m] of over) {
      const list = [...m.values()].slice(0, 20).map(({ op, x }) => { const at = split(op.path, op.o === 'del' ? op.id : undefined), what = N.of(at.list, at.id, x || valueAt(this.model.state, [...at.list.split('/'), '#' + at.id])), field = at.rest.filter((s) => s[0] !== '#').join('.'), to = op.x ? null : op.v; return op.o === 'del' ? { what: at.rest.length ? N.of(at.list, at.id) : what, how: at.rest.length ? 'set' : 'del', ...(at.rest.length ? { field } : {}) } : { what, how: 'set', field, ...(to === null || typeof to !== 'object' || (Array.isArray(to) && to.length < 7 && to.every((v) => typeof v === 'number')) ? { to: typeof to === 'string' ? to.slice(0, 80) : to } : {}) }; });
      const b = { dc: 'over', by, n: m.size, list }, to = [...this.conns].filter(([, y]) => y.who.id === u);
      if (to.length) for (const [conn] of to) this.send(conn, { t: 'warn', b }); else this.large.tell(u, b);   // the line is cut just now: when he is back
    }
  }

  /** The numbers of this person's edits that are in the model, as far back as the journals go. */
  _done(seat) { if (!seat.done) { seat.done = new Set(); for (const b of this.store.logs()) for (const e of this.store.editsOf(b)) if (e.c === seat.c) seat.done.add(e.n); } return seat.done; }

  /** Why these ops may not go in now, or null. `x` null: nobody's session (a copy brought back), so only what is right for `who`. */
  _decide(x, ops, touched = [], n = 0, who = x.who, { seen, take, held = (now, after) => this.reserve.why(who, ops, now, after) } = {}) {
    const st = this.model.state, has = (path, id) => valueAt(st, id === undefined ? path : [...path, '#' + id]) !== undefined, made = new Set(), away = x?.away && n <= x.away.n ? x.away : null;
    if (x) {
      const base = new Map(); for (const t of touched) if (t && typeof t === 'object' && t.m === 'p' && Number.isSafeInteger(t.r)) base.set(t.k + '\0' + (t.f || ''), t.r);
      for (const op of ops) {
        if (op.o === 'g') continue;
        if (op.o === 'put' && wholeList(op, st)) return { code: 'invalid' };
        if (op.path[0] === 'uid' && st.uid) return { code: 'invalid' };   // the model's own number: files are merged and IFC ids made by it
        if (op.o === 'put' && op.path[0] === 'plant' && op.path.length === 1) { const w = this.plant.why(op.v, seen, x.c); if (w) return w; }
        const inside = op.path.findIndex((s, i) => s[0] === '#' && !made.has(keyOf(op.path.slice(0, i + 1))) && !has(op.path.slice(0, i + 1)));
        if (inside >= 0) return { code: lostOf(op.path.slice(0, inside)), by: this.gone.get(keyOf(op.path.slice(0, inside + 1)))?.by };
        const k = keyOf(op.path, op.id);
        if (op.o === 'add') { if (has(op.path, op.id)) return { code: 'exists' }; made.add(k); }
        else if (op.o === 'del') {
          if (!has(op.path, op.id)) return { code: lostOf(op.path), by: this.gone.get(k)?.by };
          if (away) for (const [w, v] of this._under(k, away.q, x.c)) if (w) return { code: 'changed', by: v.by };
        }
      }
      for (const t of this.live.touched(ops)) {
        if (t.m === 'r' && !made.has(t.k) && this.gone.has(t.k)) return { code: 'deleted', by: this.gone.get(t.k).by };
        if (t.m !== 'p') continue;
        const f = t.k + '\0' + (t.f || ''), r = base.get(f), w = r !== undefined ? this._writtenSince(f, r, x.c) : away ? this._writtenSince(f, away.q, x.c) : null;
        if (w && !(r !== undefined && w.q === r)) return w.lost ? { code: 'old' } : { code: 'changed', by: w.by };
      }
    }
    for (const r of rightsNeeded(ops)) if (!who.rights.includes(r)) return { code: 'right', right: r };
    let why = null;
    const bad = this.live.validate(ops, (after, now) => { why = lockWhy(now, after, who.rights.includes('unlock')) || limitWhy(who, ops, now, after, { sheets: this.sheets.of(now) }) || held(now, after) || prodWhy(ops, now, after) || this._sentWhy(ops, now, after); if (!why) take?.(now, after); return why ? 'refused' : null; });
    if (why || !bad) return why;
    const k = wallInTheWay(ops, st); if (!k) return { code: 'invalid' };
    const el = st.rc?.elements?.find((x) => k === 'rc/elements/#' + x.id), ends = (el && !el.a ? ['x', 'y', 'z0', 'z1'] : ['a', 'b']).map((f) => this.writes.get('e:' + k + '\0' + f)).filter(Boolean).sort((p, q) => q.q - p.q);   // who divided a wall gave it an end
    return { code: 'changed', by: (ends[0] || this.structs.get('e:' + k))?.by };   // a wall would stand in a part made of it
  }
  /** What was sent to production stays as it was sent (app/send-guard.js), also for edits that crossed on the way. */
  _sentWhy(ops, now, after) { if (!now.sendings?.length && !after.sendings?.length || !mayReach(ops)) return null; const w = sentWhy(now, after, this._built ||= {}); return w && { code: w.code, what: w.what, by: w.send }; }
  /** What others wrote inside a thing since edit q. */
  * _under(k, q, mine) { if (this._writtenSince(k, q, mine)?.lost) yield ['lost', { by: '' }]; for (const [w, v] of this.writes) if (v.q > q && v.c !== mine && (w.startsWith(k + '\0') || w.startsWith(k + '/'))) yield [w, v]; }

  /** On the disk, in the model, to everybody. → why not, or null. */
  commit({ c, n, u, by, label, ops, undoes, let: let_ }) {   // undoes: which edits it took back (take-back.mjs)      let: who let it in on a reserved piece (requests.mjs)
    const e = { q: this.q + 1, c, n, u, by, label, ops, at: new Date(this.now()).toISOString(), ...(undoes ? { undoes } : {}), ...(let_ ? { let: let_ } : {}) }, before = this.store.log.size;
    if (this.now() - (this._disk?.at || 0) > 10e3) this._disk = { at: this.now(), r: diskRoom(this.store.dir) };
    if (this._disk.r && this._disk.r.free < this.L.freeDisk) return { code: 'disk' };
    try { this.store.add(e); } catch { this._disk = null; return { code: 'disk' }; }
    this.live.apply(ops, 'remote');
    this.q = e.q; this._note(e); this._tidy();
    this.since++; this.bytes += this.store.log.size - before;
    this.all(this._commit(e)); if (this.seatsLate) this._seatsSoon();
    if (this.since >= this.L.rollEdits || this.bytes >= this.L.rollBytes || this.now() - this.rolledAt > this.L.rollAge) this._tryRoll('auto', { name: by, id: u });
    return null;
  }
  /** The model of the server has no undo: its steps and the texts nothing names any more are let go. */
  _tidy() { const m = this.model; if (m.undoStack.length) m.undoStack = []; if ((this.q & 63) === 0) { m.pruneIds(); m.prunePictures(); m.pruneRefFiles(); m.pruneCopies(); } }

  // ---- texts that do not fit in an edit ----
  text(hash) { return this.live.textOf(hash); }
  giveText(hash, text) {
    if (!this.live.lacking().includes(hash)) return !!this.live.textOf(hash);   // nobody asked for it, or it is here already
    if (typeof text !== 'string' || text.length > this.L.text) return false;
    this.live.give([text]);
    if (!this.live.textOf(hash)) return false;   // it is not what the model names
    try { this.store.keepText(hash, text); } catch { /* the disk is full: the next model file has it, and until then who has it is asked again */ }
    this.since++;   // so that the next model file has it, also when nothing else changes
    this.all({ t: 'warn', b: { dc: 'text', hashes: [hash] } });
    return true;
  }

  // ---- versions ----
  roll(kind, who, { label = '', kept = false, before = null } = {}) {   // before: { what: 'del' | 'set', n, of, g } what comes right after it (large.mjs)
    const q = this.store.roll(this.model.toJSON(), this.q, { kind, by: who.name, byId: who.id, label: say(label, 120), kept, ...(before ? { before: { ...before, by: who.name, at: new Date(this.now()).toISOString() } } : {}) });
    this.rolledAt = this.now(); this.since = 0; this.bytes = 0;
    if (!this.live.lacking().length) this.store.dropTexts();
    return q;
  }
  /** The journal has everything a model file would: when one cannot be written it is tried again at the next edit. */
  _tryRoll(kind, who, more) { try { this.roll(kind, who, more); } catch { this.since ||= 1; } }
  keep(who, label) { const here = this.store.meta(this.q); if (!(here && named(here)) && this.store.versions().filter(named).length >= MOST) throw Object.assign(new Error('versions'), { code: 'versions' }); return this.roll('kept', who, { label, kept: true }); }
  letGo(q) { return this.store.letGo(q); }
  versions() { return this.store.versions().map((v) => ({ ...v, now: v.q === this.store.base, edits: v.q === this.store.base ? this.q - v.q : undefined })); }
  /** What was changed after edit q, up to now, the newest first: who, when, which pieces and from what to what. `more`: there is more before them than fits. */
  edits(q) {
    let list = [], more = false;
    for (const b of this.store.logs().reverse()) { const l = this.store.editsOf(b).filter((e) => e.q > q); list = [...l, ...list]; if (list.length > EDITS || b <= q) break; }
    if (list.length > EDITS) { list = list.slice(-EDITS); more = true; }
    if (list.length && list[0].q !== q + 1) more = true;
    return { more, edits: this.told(list).reverse() };
  }
  /** What each of these edits did, one after another without a gap, in the names the pieces have now. only: a Set of the ones to tell. */
  told(list, only = null, most = 8e3) {
    let m = list.length ? this.modelAt(list[0].q - 1) : null; const put = m && replayer(m), N = this._names(), t0 = Date.now();
    return list.map((e) => {
      const o = { q: e.q, by: e.by, label: e.label || '', at: e.at, n: Array.isArray(e.ops) ? e.ops.length : 0, ...(e.undoes ? { undid: true } : {}) }, tell = !only || only.has(e.q);
      if (Date.now() - t0 > most) m = null;   // it would hold up the others: from here on without what was there before
      if (e.whole !== undefined) { if (m) put(e); return tell && { ...o, whole: true }; }
      try { const d = tell && describe(e.ops, m && m.state, N, { most: 6 }); if (m) put(e); return d && { ...o, did: d.list, things: d.n }; } catch { m = null; return tell && o; }
    }).filter(Boolean);
  }
  _names() { if (this._named?.q !== this.q || this._named.live !== this.live) this._named = { q: this.q, live: this.live, N: new Names(readBack(this.model).state) }; return this._named.N; }
  /** The same, with a pause between its three long steps, so that others are answered meanwhile. */
  async namesSoon() {
    const { q, live } = this, rest = () => new Promise((ok) => setImmediate(ok)); if (this._named?.q === q && this._named.live === live) return this._named.N;
    const { state } = readBack(this.model); await rest(); let marks = new Map();
    try { const built = build(state), opts = markOpts(state); await rest(); marks = markParts(built, opts).partMark; } catch { /* without marks: by profile and place */ }
    const N = new Names(state, { marks }); if (this.q === q && this.live === live) this._named = { q, live, N }; await rest(); return N;
  }
  /** The model as it was after edit q (a Model), or null when that moment is no longer kept. */
  modelAt(q) {
    if (q === this.q) return this.model;
    const f = this.store.fileAt(q);
    if (!f) return null;
    const m = new Model(); m.load(f.text);
    f.edits.forEach(replayer(m));
    return m;
  }
  fileAt(q) { const m = this.modelAt(q); return m && m.toJSON(); }
  /** A copy to work on elsewhere: the file with where it comes from, and a version kept so that it can be joined again. */
  takeCopy(who, project) {
    this.roll('copy', who, { label: '', kept: true });
    const m = new Model(); m.load(this.model.toJSON()); m.state.copyOf = { project, q: this.q, w: {} }; m.window = { name: newWindow(), from: m.version };   // its clock starts here
    m.state.seq = Math.max(++this.lastC * 1e6 + 1, ...[...numbersOf(m.state)].map((id) => { const n = Number(/\d+$/.exec(id)[0]); return n < 1e15 && Math.floor(n / 1e6) === this.lastC ? n + 1 : 0; })); this._seatsSoon();   // a range of its own for whoever numbers by the file's counter
    return m.toJSON();
  }
  /** The model as it was after edit q. What happened in the meantime stays as it is, as with a version brought back in the app (ver-rec.js STAY): what the shop has done, the loads, the drawings
   *  issued, the versions, other people's files. `all`: that too goes back. */
  goBack(q, who, all = false, end = false) {   // end: the reservations of others end with it
    const no = (right) => { throw Object.assign(new Error('right'), { code: 'right', more: { right } }); };   // it changes the whole model: more than any single edit
    if (limited(who)) throw Object.assign(new Error('part'), { code: partOf(who) });
    for (const r of ['manage', 'detail', ...(all ? ['issue', 'status'] : [])]) if (!who.rights.includes(r)) no(r);
    const old = q === this.q ? null : this.modelAt(q);
    if (!old) return false;
    const held = this.reserve.others(who); if (held.length && !end) throw Object.assign(new Error('reserved'), { code: 'reserved', more: { list: held.slice(0, 50).map((r) => ({ by: r.by, n: r.ids.length, until: r.until })) } });
    let text;
    if (all) text = old.toJSON();
    else { const m = readBack(this.model); m.state = planWhole(m.state, old.state); text = m.toJSON(); }
    if (!who.rights.includes('unlock') && lockWhy(readBack(this.model).state, readModel(text).state, false)) no('unlock');
    this.roll('auto', who, { label: '' }); if (held.length) this.reserve.endFor(who);
    const e = { q: this.q + 1, c: 0, n: 0, u: who.id, by: who.name, at: new Date(this.now()).toISOString(), whole: text };
    this.store.add(e); try { this.store.addJoin({ q: e.q, back: q, ops: [] }); } catch { /* the disk is full */ }
    this.model.load(text); delete this.model.state.copyOf; this.live = createLive(() => this.model);
    this.q = e.q; this.log = []; this.writes.clear(); this.gone.clear(); this.known = this.q; this._snap = null; this.plans.clear(); this.plant.start(this.q); this.large.recent.clear();
    this._tryRoll('back', who, { label: String(q) });
    for (const c of [...this.conns.keys()]) this.drop(c);   // they come back by themselves and get the model whole
    return true;
  }

  // ---- a copy brought back ----
  plan(text, q, who, project) {
    const got = readModel(text), from = got.state.copyOf?.project === project ? got.state.copyOf.q : null, at = Number.isSafeInteger(q) ? q : from, clock = at === from ? got.state.copyOf?.w || null : null;
    if (at === null) return { need: 'version', other: !!got.state.copyOf };
    const base = this.modelAt(at);
    if (!base) return { need: 'version', old: true };
    const m = new Model(); m.load(text); delete m.state.copyOf;
    const id = crypto.randomBytes(8).toString('hex'), b0 = readBack(base).state; delete b0.copyOf;
    const since = this.store.since(at) || [], whole = since.findLast((e) => e.whole !== undefined)?.q || 0, here = since.filter((e) => e.q > whole), un = this.store.undone(here), joins = this.store.joins(at, here), seen = new Set(joins.map((j) => j.q)); for (const e of here) if (e.c === 0 && !e.undoes && !e.let && Array.isArray(e.ops) && !seen.has(e.q)) { const ops = un.has(e.q) ? stepsLeft(e.ops, un.get(e.q)) : e.ops; if (ops.length) joins.push({ q: e.q, u: e.u, by: e.by, at: e.at, ops }); }   // joined before there was a note of it; what was taken back since is not in
    const P = { who: who.id, from: at, clock, raw: m, mine: m, at: this.now(), ids: new Map() }, k = knownCopy(b0, m.state, joins.sort((x, y) => x.q - y.q), { user: who.id, clock, fresh: (n) => this._fresh(P, n) }); m.state = k.mine; P.base = k.base; P.doubt = k.doubt; P.has = null;
    if (this.plans.size > 3) this.plans.delete(this.plans.keys().next().value);
    this.plans.set(id, P);
    return { id, ...this.look(id, {}, who) };
  }
  /** A number nobody has, for a thing of this copy: the same one each time it is asked. */
  _fresh(P, n, why = '') {
    const k = why + n; if (P.ids.has(k)) return P.ids.get(k);
    if (!P.next) { P.next = ++this.lastC * 1e6; this._seatsSoon(); } if (P.has?.q !== this.q) P.has = { q: this.q, ids: new Set([...numbersOf(this.model.state), ...numbersOf(P.raw.state)]) };
    for (;;) { const now = /^[a-z]+-?/.exec(n)[0] + ++P.next; if (!P.has.ids.has(now)) { P.ids.set(k, now); return now; } }
  }
  /** What the plan would do now. take: { clash id: 'mine' | 'theirs' | 'both' }. New things of the copy with the number of another new thing here get a number of their own, the same one each time it is asked. */
  _work(id, take, who) {
    const P = this.plans.get(id);
    if (!P || P.who !== who.id || this.now() - P.at > 3600e3) return null;
    if (P.back) return this.back.work(P, take, who);
    if (P.now?.q !== this.q) P.now = { q: this.q, state: readBack(this.model).state };
    const theirs = P.now.state, pairs = P.now.pairs ||= twins(P.base, P.raw.state, theirs), byOwner = new Map(pairs.map((t) => [t.id, t]));
    const place = (t) => { const v = take['place:' + t.id]; if (t.can.includes(v)) return v; const own = t.x.attach && byOwner.get(t.x.attach); return own && place(own) === 'both' ? 'both' : t.usual; }, one = pairs.filter((t) => place(t) !== 'both'), oneKey = one.map((t) => t.id).join();   // both made it at one place, each with a number of its own; a plate goes with the piece it is on
    if (P.now.one?.key !== oneKey) { const r = asOne(P.base, P.raw.state, theirs, one, (n) => this._fresh(P, n, 'room:'), { build }); for (const x of r.of.values()) for (const k of ['holes', 'cuts', 'preps']) if (x[k]) x[k] = x[k].map((h) => (P.now.numbers ||= numbersOf(theirs)).has(h.id) ? { ...h, id: this._fresh(P, h.id, 'in:' + x.id) } : h); P.now.one = { key: oneKey, ...r, two: sameNumbers(P.base, r.state, theirs) }; }
    const copy = P.now.one.state, two = P.now.one.two, unsure = two.unsure.filter((u) => u.list !== 'connections' && !u.list.includes('/#')), way = (u) => (['mine', 'theirs'].includes(take['number:' + u.id]) ? take['number:' + u.id] : 'both');
    const give = [...two.other, ...unsure.filter((u) => way(u) === 'both')].flatMap((u) => [u.id, ...(u.parts || [])]), key = this.q + '|' + oneKey + '|' + give.join();
    if (P.key !== key) {
      const r = give.length ? apart(P.base, copy, theirs, give, (n) => this._fresh(P, n), { build }) : { state: copy, map: new Map() }, steps = [...P.now.one.steps, r.map];
      const m = new Model(); m.load(P.raw.toJSON()); m.state = r.state; for (const s of ['idsTexts', 'pictureSrcs', 'refFiles', 'issueCopies']) m[s] = P.raw[s]; const raw = numbersOf(P.raw.state); P.map = [...new Set(steps.flatMap((s) => [...s.keys()]))].map((a) => [a, steps.reduce((b, s) => s.get(b) || b, a)]).filter(([a, b]) => a !== b && raw.has(a));
      P.mine = m; P.key = key;
    }
    const plan = joinPlan(P.base, P.mine.state, theirs), asked = new Set(unsure.map((u) => 'twice:' + u.list + '/#' + u.id));
    plan.clashes = [...unsure.map((u) => { const path = u.list.split('/'); return { id: 'number:' + u.id, why: 'number', what: { list: u.list, id: u.id }, field: '', mine: null, theirs: null, x: u.x, y: u.y, ops: [{ o: 'del', path, id: u.id }, { o: 'add', path, id: u.id, v: u.x }], can: ['theirs', 'mine', 'both'], take: way(u) }; }), ...plan.clashes.filter((c) => !asked.has(c.id))];
    plan.clashes.unshift(...pairs.map((t) => { const x = P.now.one.of.get(t.to) || t.x, path = t.list.split('/'), own = t.x.attach && byOwner.get(t.x.attach); return { id: 'place:' + t.id, why: 'number', what: { list: t.list, id: t.to }, field: '', mine: null, theirs: null, x, y: t.y, ops: [{ o: 'del', path, id: t.to }, { o: 'add', path, id: t.to, v: x }], can: t.can, usual: own && place(own) === 'both' ? 'both' : t.usual, take: place(t) }; }));
    // what a file of which nobody can say whether it was joined before does not have, or has otherwise: one question for each of those joins
    for (const D of P.doubt) { const own = [], rest = []; for (const g of plan.groups) { const mine = g.ops.filter((o) => D.keys.has(aboutOf(o))), other = g.ops.filter((o) => !D.keys.has(aboutOf(o))); if (mine.length) own.push({ key: g.key, ops: mine }); if (other.length) rest.push({ key: g.key, ops: other }); } plan.groups = rest; if (own.length) plan.clashes.unshift({ id: 'lacks:' + D.q, why: 'lacks', what: { list: '', id: '', n: own.length }, by: D.by, day: D.at, field: '', mine: null, theirs: null, groups: own, ops: own.flatMap((g) => g.ops) }); }
    const mine = plan.clashes.filter((c) => take[c.id] === 'mine' && c.ops), groups = [...plan.groups, ...mine.flatMap((c) => c.groups || [{ key: 'clash:' + c.id, ops: c.ops }])];
    const s = settle(groups, (ops) => { try { return this._decide(null, plain(ops), [], 0, who); } catch { return { code: 'invalid' }; } }, { first: (l) => this.sorted(who, l) });
    return { P, plan, s, groups, numbers: two.other };
  }
  /** Those of many groups that cannot go in in any case, each told quickly by itself. */
  sorted(who, l) { const a = sortOut(who, l, this.model.state, { sheets: this.sheets.of(this.model.state) }), b = this.reserve.sort(who, a.stay), no = new Set(b.map((x) => x.g)); return { stay: a.stay.filter((g) => !no.has(g)), refused: [...a.refused, ...b] }; }
  /** What the joining would take out, as for an edit of one person (large.mjs); null when nothing is asked in this project. `gone` in any case. */
  _goes(r, who) { if (!r.s.ops.some((o) => o.o === 'del' || o.path?.[0] === 'plant')) return { W: null, n: 0 }; const now = this.model.state, after = putSteps(JSON.parse(JSON.stringify(now)), plain(r.s.ops)), g = goneIn(now, after, r.s.ops), n = g.gone.filter((x) => x.g === 'pieces').length; return { W: this.large.weigh(who, r.s.ops, now, after), n: n || g.gone.length, g: n ? 'pieces' : 'joints', of: g.left[n ? 'pieces' : 'joints'] + (n || g.gone.length) }; }
  /** Who changed what since the copy was taken, as far as the journals say: for the list of what both changed. */
  _since(P) {
    if (P.who2?.q === this.q) return P.who2;
    const item = new Map(), field = new Map(); for (const e of this.store.since(P.from) || this.log.filter((x) => x.q > P.from)) if (!P.S?.has(e.q)) for (const op of e.ops || []) if (op.path) { const at = split(op.path, op.id), k = at.list + '/#' + at.id; item.set(k, e.by); field.set(op.path.join('/'), e.by); }
    return (P.who2 = { q: this.q, item, field });
  }
  look(id, take, who) {
    const r = this._work(id, take, who);
    if (!r) return null;
    r.P.shown = leftOut(r.s); const N = this._names(), state = r.P.back ? r.P.now.state : this.model.state, own = (list, id) => [...list.split('/'), '#' + id], thing = (list, id) => N.of(list, id, [state, r.P.mine.state, r.P.base].map((x) => valueAt(x, own(list, id))).find(Boolean));
    const what = (c) => { if (c.why === 'lacks') return c.what; const w = { ...c.what, ...(c.what.id ? thing(c.what.list, c.what.id) : {}) }; return c.what.n ? { ...w, n: c.what.n } : w; }, two = (c, a, b) => between(valueAt(a, own(c.what.list, c.what.id)), valueAt(b, own(c.what.list, c.what.id)));
    const byId = new Map(r.plan.clashes.map((c) => ['clash:' + c.id, c])), name = (key) => { const c = byId.get(key), i = key.indexOf('/#'); return c ? what(c) : i < 0 ? thing(key.replace(/\/$/, ''), '') : thing(key.slice(0, i), key.slice(i + 2)); };
    const key = (k) => { const i = k.indexOf('/#'); return thing(k.slice(0, i), k.slice(i + 2)); }, undo = r.undo && { ...r.undo, stays: r.undo.stays.map((w) => { const at = split(w.path); return { what: at.id ? thing(at.list, at.id) : { list: at.list, id: '' }, field: at.rest.filter((x) => x[0] !== '#').join('.'), by: w.by, gone: w.gone }; }), beside: r.undo.beside.map((w) => ({ what: key(w.key), on: key(w.on), by: w.by })) };
    const other = (c) => (['used', 'end', 'place'].includes(c.why) ? { on: c.on.slice(0, 8).map(key), onN: c.on.length, only: c.only } : c.why === 'names' ? { was: c.was.slice(0, 8), did: valueAt(r.P.base, own(c.what.list, c.what.id)) ? two(c, r.P.base, state) : [] } : c.why === 'worked' ? { did: c.did } : c.why === 'list' ? { del: c.del, gone: c.gone } : c.why === 'lacks' ? { day: c.day, list: describe(c.ops, state, N, { most: 8 }).list } : c.why === 'gone' ? { did: two(c, r.P.base, r.P.mine.state) } : c.why === 'changed' ? { did: two(c, r.P.base, state) } : c.why === 'twice' ? { was: N.of(c.what.list, c.what.id, valueAt(r.P.mine.state, own(c.what.list, c.what.id))), did: two(c, state, r.P.mine.state).filter((f) => !/^m\d+$/.test(f.to)) } : c.why === 'number' ? { was: N.of(c.what.list, c.what.id, { ...c.x, id: '' }), did: between(c.y, c.x) } : {}), into = describe(r.s.ops, state, N, { most: 300 });
    const G = this._goes(r, who), S = this._since(r.P), after = r.P.back ? new Map() : this.asks.after(r), by = (c) => S.field.get(c.id.slice(c.id.indexOf(':') + 1)) || S.item.get(c.what.list + '/#' + c.what.id) || '', phase = (c) => (c.what.id ? phasesIn(state, c.what.list, valueAt(state, own(c.what.list, c.what.id)) || valueAt(r.P.base, own(c.what.list, c.what.id))) : []);
    const short = (v) => (v === null || v === undefined ? null : JSON.stringify(v).slice(0, 200));
    const numbers = r.numbers.map((u) => { const now = r.P.ids.get(u.id), at = u.list.replace(/#([a-z]+-?\d+)/, (w, id) => '#' + (r.P.ids.get(id) || id)).split('/'); return at.length > 2 ? thing(at[0], at[1].slice(1)) : N.of(u.list, now, valueAt(r.P.mine.state, [...at, '#' + now])); });
    return { ...(undo ? { undo } : {}), q: this.q, things: r.s.taken.length, gone: G.n, goneG: G.g, goneOf: G.of || 0, big: G.W?.large ? G.W.total : 0, into: into.list, intoN: into.n, same: r.plan.same, stages: [...(r.P.mine.state.prodStages || []), ...(this.model.state.prodStages || [])].filter((s) => s.name).map((s) => [s.id, s.name]), clashes: r.plan.clashes.slice(0, 2000).map((c) => ({ id: c.id, why: c.why, what: what(c), by: c.by || by(c), usual: c.usual || (c.can?.includes('both') ? 'both' : 'theirs'), phase: phase(c), ...other(c), field: c.field, mine: short(c.mine), theirs: short(c.theirs), can: c.can || ['theirs', ...(c.ops ? ['mine'] : [])], take: c.take || (take[c.id] === 'mine' ? 'mine' : 'theirs') })), more: Math.max(0, r.plan.clashes.length - 2000), names: r.plan.names, numbers: numbers.slice(0, 40), numbersN: numbers.length, phases: (this.model.state.phases || []).map((p) => [p.n, p.name]), refused: r.s.refused.slice(0, 2000).map((g) => ({ ...(after.has(g) ? { code: 'after', by: after.get(g) } : typeof g.why === 'string' ? { code: g.why } : { ...g.why, piece: g.why.what || '', ...(g.why.key ? { needs: key(g.why.key) } : {}) }), what: name(g.key) })) };
  }
  /** Joins it. q: the state the person looked at; when somebody changed something since, the plan is shown again instead. */
  join3(id, take, q, who, label = '', big = 0) {   // big: how many deletes he was shown and said yes to
    if (q !== this.q) { const l = this.look(id, take, who); return l && { again: true, ...l }; }
    const r = this._work(id, take, who);
    if (!r) return null;
    if (r.P.shown !== leftOut(r.s)) { const l = this.look(id, take, who); return l && { again: true, ...l }; }   // no edit came in, but somebody reserved a piece, or gave one back, or his rights are others: not everything he was shown goes in now
    if (!r.s.ops.length) { this.plans.delete(id); return { done: true, things: 0, asked: this.asks.joined(who, r, label) }; }
    const { W } = this._goes(r, who), stop = this.large.stop(who, W, big);
    if (stop) { if (stop.code !== 'big') return { failed: stop.code }; const l = this.look(id, take, who); return l && { again: true, ...l }; }
    const undoes = r.P.back ? this.back.note(r.P, r.s.ops) : null;
    if (undoes && !W?.large) { try { this.roll('before', who, { kept: true, before: { what: 'back', n: r.s.taken.length, of: r.s.taken.length, g: 'pieces' } }); } catch { return { failed: 'disk' }; } } else if (!W?.large) this.roll('auto', who);
    const why = this.commit({ c: 0, n: 0, u: who.id, by: who.name, label: say(undoes ? r.P.label : label, 200), ops: plain(r.s.ops), undoes });
    if (!why) { this.large.done(who, W, r.s.ops); this.near.after(who, this.near.before(who, r.s.ops)); this.reserve.after(who, r.s.ops); }
    if (undoes && !why) return this._tookBack(r, who, undoes, id);
    if (!why) try { const map = new Map(r.P.map); this.store.addJoin({ q: this.q, from: r.P.from, u: who.id, by: who.name, at: new Date(this.now()).toISOString(), w: r.P.clock || undefined, map: [...map], names: r.plan.names, seen: r.plan.clashes.filter((c) => c.id.startsWith('place:') && c.take === 'theirs').map((c) => c.ops[1]), ops: r.s.ops }); } catch { /* the disk is full: the journal says what went in, without the numbers */ }
    if (why) return { failed: why.code };
    this.live.give(this.live.lacking().map((h) => { const t = createLive(() => r.P.mine).textOf(h); try { if (t) this.store.keepText(h, t); } catch { /* the next model file has it */ } return t; }).filter(Boolean));
    this._tryRoll('joined', who);
    this.plans.delete(id);
    return { done: true, things: r.s.taken.length, asked: this.asks.joined(who, r, label) };
  }
  /** After changes were taken back: a version of its own, and those whose changes they were are told, now or when they come in. */
  _tookBack(r, who, undoes, id) {
    if (undoes.join) try { this.store.addJoin({ q: this.q, undoes: undoes.join, ops: [] }); } catch { /* the disk is full: the journal says it too */ }
    this._tryRoll('taken', who, { label: r.P.names.join(', ') }); this.plans.delete(id);
    const b = { dc: 'taken', by: who.name, n: r.s.taken.length, at: new Date(this.now()).toISOString() };
    for (const u of r.P.users) if (u !== who.id) { const to = [...this.conns].filter(([, x]) => x.who.id === u); if (to.length) for (const [conn] of to) this.send(conn, { t: 'warn', b }); else this.large.tell(u, b); }
    return { done: true, things: r.s.taken.length };
  }
}
