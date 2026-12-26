/* SPDX-License-Identifier: Apache-2.0 */
/**
 * reserve.mjs — who has which pieces reserved in one open project, and until when (app/reserve.js has the rules). It is in reserve.json beside the model, not in it. One thing after another in the project's thread, so of two
 * who ask for the same piece at the same moment the first has it. Every time is of the server's clock when it is looked at, not counted down: what ended while the server was off has ended when it starts.
 *
 *   const V = new Reserve(room);   V.open()   V.tick()   every few seconds: what has ended is told
 *   V.why(who, ops, now, after)    may this edit go in, also by what it does to a reserved piece through a joint (touch.mjs)? (Room._decide: an edit, a copy that is joined, changes taken back)      V.sort(who, groups) → [{ g, key, why }]   the same for many at once
 *   V.after(who, ops)              the edit is in: what was added to a reserved piece (a member of its rack or truss, a plate welded to it) or made in its place is reserved with it, and who issues a drawing hears who still works on it
 *   V.setPeople(list | null)       [{ id, name, rights, phases … }] who may do what in the project now (projects.mjs); null: not known. Who is off the list, or may not change a piece any more, has it no longer
 *   V.take(who, { ids, hours, note, with, rest })     → { id, n, until, short, left }      throws { code: 'res-taken', more: { taken, takenN, not, rest } } when some are not free; rest: true takes the others
 *   V.longer(who, rs, hours) · V.end(who, rs, why) · V.give(who, rs, ids) · V.share(who, rs, [user id]) · V.ask(who, rs, note) · V.unask(who, rs)
 *   V.others(who) → [r]   V.endFor(who)     going back to a version changes every piece
 *   V.list(who) → what the page of the server shows of them (api-reserve.mjs)
 *   V.says() → { now, all }        for the windows: `warn` { dc: 'res', now, all } or { dc: 'res', now, set, gone }
 *
 * When one ends for which somebody has asked, the first who asked has TURN to reserve it before anybody else, then the next. A person who gives back and reserves again goes on from his first moment (`last`).
 * What is done is said to room.act (acts.mjs writes it).
 */
import { HOURS, LONGEST, AGAIN, TURN, NOTE, ALL, ASKS, WITH, Held, heldWhy, heldAsker, countOn, cleanReserve, isKey, isForm, keyOf, mayTouch, mostOf, pieces, seen, thingsOf, together, word, LISTS } from '../app/reserve.js';
import { limitWhy, limited, askMany } from '../app/central-rights.js';
import { lightCopy } from '../app/central-quick.js';
import { putSteps } from '../app/live.js';
import { listAt } from '../app/state-lists.js';
import { readJson, writeJson } from './disk.mjs';
import { existsSync } from 'node:fs';

const MIN = 60e3, fail = (code, more) => Object.assign(new Error(code), { code, more }), clone = (x) => JSON.parse(JSON.stringify(x));
const asOp = (k) => { const i = k.indexOf('/#'); return [{ o: 'put', path: [...k.slice(0, i).split('/'), k.slice(i + 1), 'name'] }]; };

export class Reserve {
  constructor(room) { this.R = room; this.S = { n: 0, list: [], last: [], turns: [] }; this.held = new Held(); this.people = null; this.late = false; }
  get file() { return this.R.store.at('reserve.json'); }
  /** → was something in it that could not be read? */
  open() {
    const raw = readJson(this.file), { lost, ...S } = cleanReserve(raw, this.R.now()); this.S = S; this.held.set(S.list); this.tick();
    return !!lost || (raw === null && existsSync(this.file));
  }
  /** Changes a copy, writes it, and only then it counts: `job(S, T)` → what to give back. T: what has to be said after it. force: it has ended whether it can be written or not. */
  _do(job, force = false) {
    const S = clone(this.S), T = { acts: [], says: [], set: new Set(), gone: [] }, r = job(S, T);
    if (!T.set.size && !T.gone.length && !T.dirty) return r;
    try { writeJson(this.file, { v: 1, ...S }); this.late = false; } catch (e) { if (!force) throw ['ENOSPC', 'EDQUOT'].includes(e.code) ? fail('space') : e; this.late = true; }
    const asked = (l) => new Map(l.map((q) => [q.id, q.asked.map((p) => p.u + p.at).join()])), was = asked(this.S.list), now = asked(S.list), who = new Set([...this.S.list, ...S.list].filter((q) => was.get(q.id) !== now.get(q.id)).flatMap((q) => [q.u, ...q.with.map((p) => p.u)]));
    this.S = S; this.held.set(S.list);
    if (T.set.size || T.gone.length) this.R.all({ t: 'warn', b: { dc: 'res', now: this.R.now(), set: S.list.filter((q) => T.set.has(q.id)), gone: T.gone } }, null);
    if (who.size) this.R.asks?._say(who);   // whom somebody asks for a whole piece answers it in the same list
    for (const [u, b] of T.says) this._tell(u, b); for (const a of T.acts) this.R.act?.(a); this.R.asks?.changed();
    return r;
  }
  _tell(u, b) { const m = { at: new Date(this.R.now()).toISOString(), ...b }, to = [...this.R.conns].filter(([, x]) => x.who.id === u); if (to.length) for (const [conn] of to) this.R.send(conn, { t: 'warn', b: m }); else this.R.large.tell(u, m); }
  list(who) {
    this.tick(); const st = this.R.model.state, has = new Map(LISTS.map((l) => [l, new Set((listAt(st, l) || []).map((x) => String(x.id)))])), there = (k) => { const i = k.indexOf('/#'); return has.get(k.slice(0, i)).has(k.slice(i + 2)); }, all = this._count(st);
    return { now: this.R.now(), pieces: all, most: mostOf(all), people: this.people ? [...this.people.values()].filter((p) => p.rights.includes('detail') && p.id !== who.id).map((p) => ({ id: p.id, name: p.name })) : [],
      list: this.S.list.map((r) => { const l = r.ids.filter(there), own = r.u === who.id, over = !own && this._over(who, r); return { id: r.id, by: r.by, mine: own, from: r.from, until: r.until, top: r.until >= r.from + LONGEST, note: r.note, n: pieces(r.ids), gone: pieces(r.ids) - pieces(l), what: this._names(seen(l).slice(0, 12)), with: r.with.map((p) => (own ? p : { by: p.by })), asked: r.asked.map((p) => ({ by: p.by, at: p.at, note: p.note, mine: p.u === who.id })), may: { end: own || over, longer: over || (own && !r.asked.length), ask: !own && !mayTouch(r, who.id) && who.rights.includes('detail') && !r.asked.some((p) => p.u === who.id), unask: r.asked.some((p) => p.u === who.id) } }; }) };
  }
  /** How many pieces there are; the record of a form is none. */
  _count(st) { return LISTS.reduce((n, l) => n + (l === 'gens' ? 0 : listAt(st, l)?.length || 0), 0); }
  says() { return { now: this.R.now(), all: this.S.list }; }
  _get(S, id) { const r = S.list.find((q) => q.id === id); if (!r) throw fail('res-gone'); return r; }

  // ---- time and people ----
  tick() {
    const t = this.R.now(), S0 = this.S, turn = S0.turns.some((q) => t >= q.at + (q.told + 1) * TURN || t < q.at - TURN);
    if (!this.late && !turn && !S0.list.some((r) => t >= r.until || r.from > t + TURN) && !S0.last.some((q) => t - q.ended >= AGAIN || q.ended > t + TURN)) return;
    this._do((S, T) => {
      for (const r of [...S.list]) {
        if (r.from > t + TURN) { r.until = Math.min(r.until - r.from, LONGEST) + t; r.from = t; T.set.add(r.id); }   // the clock was wrong and has been put back: it goes on for as long as it was meant to
        if (t >= r.until) this._free(S, T, r, r.ids, { how: 'time', at: r.until });
      }
      for (const q of S.last) if (q.ended > t + TURN) q.ended = t; S.last = S.last.filter((q) => t - q.ended < AGAIN); T.dirty = true;
      for (const q of S.turns) if (t < q.at - TURN) { q.at = t; q.told = 0; }
      this._turns(S, T, t);
    }, true);
  }
  /** Whose turn it is among those who asked: each has TURN, and is told when it comes. */
  _turns(S, T, t) {
    for (const q of S.turns) { const i = Math.floor((t - q.at) / TURN); while (q.told < i && q.told < q.q.length) { q.told++; const p = q.told === i && q.q[i]; if (p) T.says.push([p.u, { dc: 'res-turn', n: pieces(q.ids), until: q.at + (i + 1) * TURN }]); } }
    S.turns = S.turns.filter((q) => q.told < q.q.length);
  }
  _turnOf(S, k, t) { const q = S.turns.find((x) => x.ids.includes(k)); if (!q) return null; const i = Math.max(0, Math.floor((t - q.at) / TURN)), p = q.q[i]; return p ? { ...p, until: q.at + (i + 1) * TURN, q, i } : null; }
  setPeople(list) {
    this.people = Array.isArray(list) ? new Map(list.map((p) => [p.id, p])) : null; if (!this.people) return;
    const may = (u) => !!this.people.get(u)?.rights.includes('detail'), off = (l) => l.some((p) => !may(p.u)), S0 = this.S; if (!S0.list.length && !S0.turns.length) return;
    this._do((S, T) => {
      for (const r of [...S.list]) {
        if (!may(r.u)) { this._free(S, T, r, r.ids, { how: 'off' }); continue; }
        if (off(r.with) || off(r.asked)) { r.with = r.with.filter((p) => may(p.u)); r.asked = r.asked.filter((p) => may(p.u)); T.set.add(r.id); }
        const w = this.people.get(r.u), out = this._notHis(w, r.ids); if (out.length) this._free(S, T, r, [...out, ...together(this.R.model.state, out).flat()], { how: 'limits' });   // half a rack is nobody's
      }
      if (S.turns.some((q) => off(q.q))) { for (const q of S.turns) { const i = q.told, was = q.q[i]?.u; q.q = q.q.filter((p, k) => k < i || may(p.u)); if (q.q[i] && q.q[i].u !== was) T.says.push([q.q[i].u, { dc: 'res-turn', n: pieces(q.ids), until: q.at + (i + 1) * TURN }]); } T.dirty = true; }
      this._turns(S, T, this.R.now());
    }, true);
  }
  /** Those of these pieces he may not change. One that is not in the model just now (deleted, perhaps to come back) is let be, and so is the record of a form whose members are among them: he may change those one by one. */
  _notHis(who, keys) {
    if (!limited(who)) return []; const st = this.R.model.state, has = new Map(LISTS.map((l) => [l, new Set((listAt(st, l) || []).map((x) => String(x.id)))]));
    const all = new Set(keys), inIt = new Set(keys.some(isForm) ? st.members.filter((m) => m.gen && all.has(keyOf('members', m.id))).map((m) => String(m.gen).split(':')[0]) : []);
    return askMany(() => keys.filter((k) => { const i = k.indexOf('/#'); return !(isForm(k) && inIt.has(k.slice(i + 2))) && has.get(k.slice(0, i)).has(k.slice(i + 2)) && limitWhy(who, asOp(k), st, st); }));
  }
  /** Takes these out of a reservation, or ends it. */
  _free(S, T, r, keys, { how, by = null, why = '', at = this.R.now() }) {
    const out = new Set(keys), ids = r.ids.filter((k) => out.has(k)), all = ids.length === r.ids.length, t = this.R.now(); if (!ids.length) return;
    S.last.push({ u: r.u, with: r.with.map((p) => p.u), from: r.from, ended: Math.min(at, t), ids }); S.last = S.last.slice(-500);
    if (r.asked.length) { const q = { at: t, told: 0, q: r.asked, ids }; S.turns = [...S.turns, q].slice(-200); T.says.push([q.q[0].u, { dc: 'res-turn', n: pieces(ids), until: t + TURN }]); }
    if (all) { S.list.splice(S.list.indexOf(r), 1); T.gone.push(r.id); T.set.delete(r.id); } else { r.ids = r.ids.filter((k) => !out.has(k)); T.set.add(r.id); }
    if (by?.id !== r.u && how !== 'off') T.says.push([r.u, { dc: 'res-end', how, n: pieces(ids), ...(by ? { by: by.name } : {}), ...(why ? { why } : {}) }]);
    T.acts.push({ k: 'freed', how, count: pieces(ids), u: by?.id || '', by: by?.name || '', name: r.by, until: r.until, ...(why ? { label: why } : {}) });
  }

  // ---- an edit ----
  why(who, ops, now, after) { return heldWhy(this.held, who.id, ops, now, after, this.R.now()) || this.R.touch.why(who, ops, now, after); }
  sort(who, groups) {
    if (!this.held.others(who.id, this.R.now()) || !groups.length) return [];
    try {
      const st = this.R.model.state, ops = groups.flatMap((g) => g.ops), after = putSteps(lightCopy(st, ops), ops), direct = askMany(() => { const ask = heldAsker(this.held, who.id, st, after, this.R.now()); return groups.flatMap((g) => { const why = ask(g.ops); return why ? [{ g, key: g.key, why }] : []; }); });
      const no = new Set(direct.map((x) => x.g)), rest = groups.filter((g) => !no.has(g)), ops2 = rest.flatMap((g) => g.ops); return rest.length ? [...direct, ...this.R.touch.sort(who, rest, st, no.size ? putSteps(lightCopy(st, ops2), ops2) : after)] : direct;
    } catch { return []; }   // it cannot be told this way: the whole check does
  }
  after(who, ops, quiet = false) {
    if (!this.S.list.length) return; this.tick(); const t = this.R.now(), st = this.R.model.state;
    let said = []; try { said = countOn(this.held, who.id, ops, st, t, this.R.sheets.of(st)); } catch { /* it cannot be drawn: without the notice */ } if (said.length && !quiet) this._tell(who.id, { dc: 'res-issued', list: said.slice(0, 20) });
    const add = new Map(), key = (op) => (op.path && LISTS.includes(op.path.join('/')) ? keyOf(op.path.join('/'), op.id) : ''), free = (k) => isKey(k) && !this.held.by.has(k), to = (r, l) => { for (const k of l) if (!add.has(k)) add.set(k, r.id); };
    const made = ops.filter((op) => op.o === 'add').map(key).filter(Boolean), tied = ops.flatMap((op) => (op.o === 'put' && op.path[0] === 'members' && ['attach', 'gen'].includes(op.path[2]) ? ['members/' + op.path[1]] : [])), plant = ops.some((op) => op.path?.[0] === 'plant') ? (st.plant || []).map((x) => keyOf('plant', x.id)) : [];
    if (made.length || tied.length || plant.length) for (const g of together(st, [...made, ...tied, ...plant])) { const l = g.filter(free), r = l.length && g.map((k) => this.held.of(k, t)).find((q) => q && mayTouch(q, who.id)); if (r) to(r, l); }
    const of = made.length && ops.map((op) => op.o === 'del' && this.held.of(key(op), t)).find((r) => r && mayTouch(r, who.id)); if (of) to(of, made.filter(free));   // a piece that was split, or made again
    const room = ALL - this.held.by.size; if (!add.size || room <= 0) return;
    this._do((S, T) => { for (const [k, id] of [...add].slice(0, room)) { this._get(S, id).ids.push(k); T.set.add(id); } }, true);
  }

  // ---- what a person asks for ----
  _may(who) { if (!who.rights.includes('detail')) throw fail('right', { right: 'detail' }); }
  /** Whoever manages the project ends or lengthens one of somebody else, when all of it is in his part. */
  _over(who, r) { return who.rights.includes('manage') && !this._notHis(who, r.ids).length; }
  _names(keys) { const N = this.R.quickNames(); return keys.map((k) => { const i = k.indexOf('/#'); return N.of(k.slice(0, i), k.slice(i + 2)); }); }
  take(who, { ids, hours, note = '', with: mates = [], rest = false }) {
    this._may(who); this.tick(); const t = this.R.now(), st = this.R.model.state, S0 = this.S; if (!HOURS.includes(hours)) throw fail('body');
    const groups = together(st, [...new Set((Array.isArray(ids) ? ids : []).slice(0, ALL).filter(isKey))]), free = [], taken = []; let not = 0, his = 0;
    if (!groups.length) throw fail('res-none');
    const inPart = limited(who) ? new Set(this._notHis(who, groups.flat())) : new Set();
    for (const g of groups) {
      const fresh = g.filter((k) => this.held.of(k, t)?.u !== who.id); if (!fresh.length) { his++; continue; }
      const other = fresh.find((k) => this.held.of(k, t)), wait = !other && fresh.map((k) => [k, this._turnOf(S0, k, t)]).find(([, q]) => q && q.u !== who.id);
      if (other) { const r = this.held.of(other, t); taken.push({ k: g[0], by: r.by, until: r.until, rs: r.id }); } else if (wait) taken.push({ k: g[0], by: wait[1].by, until: wait[1].until, turn: true }); else if (g.some((k) => inPart.has(k))) not++; else free.push(...fresh);
    }
    if ((taken.length || not) && (!rest || !free.length)) { const l = taken.slice(0, 20), N = this._names(l.map((x) => x.k)); throw fail('res-taken', { taken: l.map((x, i) => ({ what: N[i], by: x.by, until: x.until, ...(x.rs ? { rs: x.rs } : {}), ...(x.turn ? { turn: true } : {}) })), takenN: taken.length, not, rest: groups.length - taken.length - not - his }); }
    if (!free.length) throw fail('res-yours');
    const own = S0.list.filter((r) => r.u === who.id).flatMap((r) => r.ids), mine = thingsOf(st, [...own, ...free]), most = mostOf(this._count(st));
    if (mine > most) throw fail('res-many', { n: mine, most }); if (this.held.by.size + free.length > ALL) throw fail('res-full');
    const now = new Set(free), before = S0.last.filter((q) => (q.u === who.id || q.with.includes(who.id)) && t - q.ended < AGAIN && q.ids.some((k) => now.has(k))), from = Math.min(t, ...before.map((q) => q.from)), until = Math.min(t + hours * 3600e3, from + LONGEST);
    if (until - t < 5 * MIN) throw fail('res-rest', { at: new Date(Math.max(...before.map((q) => q.ended)) + AGAIN).toISOString() });
    return this._do((S, T) => {
      const asked = []; for (const q of S.turns) if (q.ids.some((k) => now.has(k))) { const i = Math.max(0, Math.floor((t - q.at) / TURN)); for (const p of q.q.slice(i)) if (p.u !== who.id && !asked.some((a) => a.u === p.u)) asked.push(p); q.ids = q.ids.filter((k) => !now.has(k)); }
      S.turns = S.turns.filter((q) => q.ids.length); for (const q of S.last) q.ids = q.ids.filter((k) => !now.has(k)); S.last = S.last.filter((q) => q.ids.length);
      const r = { id: 'rs-' + ++S.n, u: who.id, by: who.name, from, until, note: word(note, NOTE), ids: free, with: this._mates(who, mates), asked: asked.slice(0, ASKS) }; S.list.push(r); T.set.add(r.id);
      T.acts.push({ k: 'reserve', u: who.id, by: who.name, count: pieces(free), until, ...(r.note ? { label: r.note } : {}) });
      return { id: r.id, n: pieces(free), until, short: until < t + hours * 3600e3, left: taken.length + not };
    });
  }
  _mates(who, l) { return [...new Set(Array.isArray(l) ? l : [])].filter((u) => typeof u === 'string' && u !== who.id && this.people?.get(u)?.rights.includes('detail')).slice(0, WITH).map((u) => ({ u, by: this.people.get(u).name })); }
  longer(who, id, hours) {
    this.tick(); if (!HOURS.includes(hours)) throw fail('body'); const t = this.R.now(), r0 = this._get(this.S, id), over = this._over(who, r0); if (r0.u !== who.id && !over) throw fail('right', { right: 'manage' });
    if (r0.asked.length && !over) throw fail('res-asked', { by: r0.asked[0].by });
    const until = Math.min(t + hours * 3600e3, r0.from + LONGEST); if (until <= r0.until) throw fail(r0.until >= r0.from + LONGEST ? 'res-top' : 'res-less');
    return this._do((S, T) => { this._get(S, id).until = until; T.set.add(id); T.acts.push({ k: 'relonger', u: who.id, by: who.name, name: r0.by, count: pieces(r0.ids), until }); if (r0.u !== who.id) T.says.push([r0.u, { dc: 'res-end', how: 'longer', n: pieces(r0.ids), by: who.name, until }]); return { until, short: until < t + hours * 3600e3 }; });
  }
  end(who, id, why = '') { return this.give(who, id, null, why); }
  give(who, id, ids, why = '') {
    this.tick(); const r0 = this._get(this.S, id), own = r0.u === who.id; if (!own && !this._over(who, r0)) throw fail('right', { right: 'manage' });
    const keys = ids === null ? r0.ids : [...new Set([...(Array.isArray(ids) ? ids : []).filter(isKey), ...together(this.R.model.state, (Array.isArray(ids) ? ids : []).filter(isKey)).flat()])].filter((k) => r0.ids.includes(k)); if (!keys.length) throw fail('res-none');
    return this._do((S, T) => { this._free(S, T, this._get(S, id), keys, { how: own ? 'own' : 'manage', by: who, why: own ? '' : word(why, NOTE) }); return { n: pieces(keys) }; });
  }
  share(who, id, l) { this.tick(); const r0 = this._get(this.S, id); if (r0.u !== who.id) throw fail('right', { right: 'detail' }); return this._do((S, T) => { const r = this._get(S, id), was = new Set(r.with.map((p) => p.u)); r.with = this._mates(who, l); r.asked = r.asked.filter((p) => !mayTouch(r, p.u)); T.set.add(id); for (const p of r.with) if (!was.has(p.u)) T.says.push([p.u, { dc: 'res-with', by: who.name, n: pieces(r.ids), until: r.until }]); return { with: r.with }; }); }
  ask(who, id, note = '') {
    this._may(who); this.tick(); const r0 = this._get(this.S, id); if (mayTouch(r0, who.id)) throw fail('res-yours'); if (r0.asked.some((p) => p.u === who.id)) throw fail('res-twice'); if (r0.asked.length >= ASKS) throw fail('res-full'); this.R.asks?.mayAsk(who, r0, note);
    const p = { u: who.id, by: who.name, at: this.R.now(), note: word(note, NOTE) }; return this._do((S, T) => { this._get(S, id).asked.push(p); T.set.add(id); T.says.push([r0.u, { dc: 'res-asked', by: p.by, n: pieces(r0.ids), note: p.note }]); return { until: r0.until }; });
  }
  /** He needs it no longer. */
  unask(who, id) { this.tick(); const r0 = this._get(this.S, id); if (!r0.asked.some((p) => p.u === who.id)) throw fail('res-unasked'); return this._do((S, T) => { const r = this._get(S, id); r.asked = r.asked.filter((p) => p.u !== who.id); T.set.add(id); T.says.push([r.u, { dc: 'res-unasked', by: who.name, n: pieces(r.ids) }]); return { until: r.until }; }); }
  others(who) { this.tick(); return this.S.list.filter((r) => r.u !== who.id); }
  endFor(who) { if (!this.others(who).length) return; this._do((S, T) => { for (const r of [...S.list]) if (r.u !== who.id) this._free(S, T, r, r.ids, { how: 'back', by: who }); }); }
}
