/* SPDX-License-Identifier: Apache-2.0 */
/**
 * large.mjs — large deletes in one open project (server/room.mjs): whether an edit is one (app/central-guard.js), the version that is kept before it, and who is told. Also what somebody has to be told who is not in:
 * it waits on the disk, in told.json beside the model.
 *
 *   const G = new Large(room, guard);   G.open()   G.set(guard)   guard: { on, who } or null (nobody turned it on: nothing is asked and nothing is kept, as before there was a question)
 *   G.weigh(who, ops, now, after) → W, or null when the edit has nothing to do with it
 *   G.stop(who, W, big) → why it may not go in, or null: then the version before it is kept already. big: how many deletes the person said yes to
 *   G.done(who, W, ops)             the edit went in
 *   G.tell(user, message)           told when he comes in      G.greet(conn, who)   gives him what waits      G.recentOf(user)   for his windows      G.save()   when the last one leaves
 */
import { cleanGuard, goneIn, judge, changedIn, Recent } from '../app/central-guard.js';
import { readJson, writeJson } from './disk.mjs';

const MOST = 50, DAYS = 14 * 24 * 3600e3, AGAIN = 120e3;   // messages for one person; how long they wait; a version before large changes, and one before smaller deletes that were said yes to: one of each person in two minutes
const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});

export class Large {
  constructor(room, guard) { this.R = room; this.guard = cleanGuard(guard); this.recent = new Map(); this.users = new Map(); this.big = []; this.kept = new Map(); }
  open() {
    const f = obj(readJson(this.R.store.at('told.json'))), t = this.R.now(); this.users.clear(); this.big = [];
    for (const [u, l] of Object.entries(obj(f.users))) if (Array.isArray(l)) this.users.set(u, l.filter((b) => b && ['over', 'taken', 'near', 'res-end', 'res-turn', 'res-asked', 'res-with', 'res-issued'].includes(b.dc)).slice(-MOST));
    for (const b of Array.isArray(f.big) ? f.big.slice(-MOST) : []) if (b && b.dc === 'big' && t - Date.parse(b.at) < DAYS) this.big.push({ ...b, seen: Array.isArray(b.seen) ? b.seen : [] });
    for (const [u, l] of Object.entries(obj(f.recent))) if (Number.isFinite(f.at)) { const r = this._of(u); r.take(l, f.at); r.left(this.R.model.state, t, true); }
  }
  save() {
    const t = this.R.now(), recent = {}; for (const [u, r] of this.recent) if (r.left(this.R.model.state, t, true).length) recent[u] = r.pack(t, true);
    const v = { v: 1, at: t, users: Object.fromEntries([...this.users].filter(([, l]) => l.length)), big: this.big, recent }, none = !Object.keys(v.users).length && !v.big.length && !Object.keys(recent).length;
    if (none && !this.wrote) { if (!readJson(this.R.store.at('told.json'))) return; }
    try { writeJson(this.R.store.at('told.json'), v); this.wrote = true; } catch { /* the disk is full: it is still here while somebody is in */ }
  }
  _of(u) { let r = this.recent.get(u); if (!r) this.recent.set(u, r = new Recent()); return r; }
  set(guard) { this.guard = cleanGuard(guard); }
  get says() { return this.guard?.on ? { on: true, who: this.guard.who } : { on: false, who: 'ask' }; }
  recentOf(u) { const r = this.recent.get(u); if (!r) return []; r.left(this.R.model.state, this.R.now(), true); return r.pack(this.R.now()); }

  weigh(who, ops, now, after) {
    if (!this.guard?.on) return null;
    const g = goneIn(now, after, ops), W = g.gone.length ? judge(g.gone, g.left, this._of(who.id).left(now, this.R.now(), true)) : { large: false, total: 0 };
    return { ...W, gone: g.gone, set: W.large ? null : changedIn(now, after, ops), anew: g.anew };
  }
  stop(who, W, big) {
    if (!W || !this.guard?.on) return null;
    const said = Number.isSafeInteger(big) && big > 0;
    if (W.large) {
      if (this.guard.who === 'manage' && !who.rights.includes('manage')) return { code: 'big-manage', num: W.n, of: W.of };
      if (!said || big < W.total) return { code: 'big', num: W.n, of: W.of, recent: this.recentOf(who.id) };
      return this._keep(who, { what: 'del', n: W.n, of: W.of, g: W.g }) ? null : { code: 'disk' };
    }
    const t = this.R.now();
    if (said && W.gone.length) {   // his window counted more, and said that a version is kept: one from at most two minutes ago is, and the journal has the steps since
      const k = 'del ' + who.id; if (t - (this.kept.get(k) ?? -Infinity) <= AGAIN) return null;
      if (!this._keep(who, { what: 'del', few: true, n: W.n, of: W.of, g: W.g })) return { code: 'disk' };
      this.kept.set(k, t); return null;
    }
    const set = W.set?.large ? W.set : W.anew >= 50 ? { n: W.anew, of: W.anew, g: 'pieces' } : null;
    if (set && t - (this.kept.get(who.id) || 0) > AGAIN && this._keep(who, { what: 'set', n: set.n, of: set.of, g: set.g })) this.kept.set(who.id, t);
    return null;   // the journal has every step in any case
  }
  _keep(who, before) { try { this.R.roll('before', who, { kept: true, before }); return true; } catch { return false; } }
  done(who, W, ops) {
    const t = this.R.now(); if (this.recent.size && ops.some((op) => op.o === 'add' || (op.o === 'put' && op.path.length < 3))) for (const r of this.recent.values()) r.back(this.R.model.state);
    if (!W?.gone.length) return;
    if (W.large) { this._of(who.id).clear(); this.notice(who, W); } else this._of(who.id).add(W.gone, t);   // a yes to one that is not large does not start the count again: many of them would be a large one that nobody hears of
  }
  notice(who, W) {
    const b = { dc: 'big', by: who.name, n: W.n, of: W.of, g: W.g, q: this.R.q - 1, at: new Date(this.R.now()).toISOString() }, seen = new Set([who.id]);
    for (const [conn, x] of this.R.conns) if (x.who.id !== who.id && x.who.rights.includes('manage')) { seen.add(x.who.id); this.R.send(conn, { t: 'warn', b }); }
    this.big = [...this.big, { ...b, seen: [...seen] }].slice(-MOST); this.save();
  }
  tell(u, b) { this.users.set(u, [...this.users.get(u) || [], b].slice(-MOST)); if (this.users.size > 500) this.users.delete(this.users.keys().next().value); this.save(); }
  greet(conn, who) {
    const mine = this.users.get(who.id) || [], old = this.R.now() - DAYS, big = who.rights.includes('manage') ? this.big.filter((b) => !b.seen.includes(who.id)) : [];
    for (const b of mine) this.R.send(conn, { t: 'warn', b }); this.users.delete(who.id);
    for (const { seen, ...b } of big) this.R.send(conn, { t: 'warn', b }); for (const b of big) b.seen.push(who.id);
    const n = this.big.length; this.big = this.big.filter((b) => Date.parse(b.at) > old); if (mine.length || big.length || n !== this.big.length) this.save();
  }
}
