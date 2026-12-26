/* SPDX-License-Identifier: Apache-2.0 */
/**
 * requests.mjs — a change that touches a piece somebody has reserved (reserve.mjs, touch.mjs), kept whole and asked to its owner, who lets it in, releases the piece, or says no with a reason. In asks.json beside the model, not in it.
 *
 *   const A = new Requests(room);   A.open()   A.tick()   A.changed()   the reservations are others now
 *   A.look(who, sets) → { to: [{ by, until, n, what, on, onN }], did, didN, asks, free, old, bad: [{ i, code … }] }      what would be asked; nothing is kept. sets: the edits that were put back, each a list of steps. bad: those that are not asked for; code 'late': there was no time to look at them.
 *        old: what becomes of a request of his that waits: 'join' (both are asked for as one), 'take' (this one takes its place, and all of it is in this one), 'lost' (it takes its place, and they do not go together)
 *   A.add(who, { sets, label, note }) → { made: [id], bad, free, old }      one request for each owner, or for each set of owners, not for each piece. The same person asking about the same places again changes the one that waits
 *   A.full(who, id) → { did, didN, need: [{ by, own, on, onN }], same }      all that a request does, also what is too long for the lists; same: false when it is not any more what a yes would be to
 *   A.answer(who, id, { how: 'in' | 'free' | 'no', rev, print, why }) → { state, q? }      throws 'ask-again' when it is not any more what he was shown: it is shown again
 *   A.go(who, id)     the piece is free: the one who asked puts it in       A.drop(who, id)   he takes it back, or puts it out of his list       A.seen(who, [id])
 *   A.whole(who, rs, user, { how, why })     the same answers to who asked for a whole piece (reserve.mjs ask)
 *   A.list(who) → { to: [..], mine: [..], all? }      for his windows (`warn` { dc: 'asks', … }) and for the project's page
 *
 * Who may answer: the owner; who works on it with him, if he may change it himself (not release it); whoever manages the project, in whose part it is. Never the one who asks. The first answer counts.
 * A yes is to what was shown and nothing else: it carries `print`, a sum of what the change does to his pieces, and this is worked out again with the model of that moment before anything goes in. Then the change goes in as the
 * change of the one who asked, through every check of an edit (Room._decide), with only the reservations of those who said yes set aside. What does not fit is not forced in, and both read why.
 */
import crypto from 'node:crypto';
import { existsSync } from 'node:fs';
import { cleanAsks, gather, asSteps, sameKey, targets, covers, follows, makes, reason, over, WAITING, TIMES, BACK, SIZE, ALL, NOTE, DAY, KEEP, FAR } from '../app/reserve-ask.js';
import { mayTouch, pieces, together, seen as shown, word } from '../app/reserve.js';
import { valueAt } from '../app/central-join.js';
import { split } from '../app/state-lists.js';
import { sortOut } from '../app/central-quick.js';
import { taken } from './back-room.mjs';
import { readJson, writeJson } from './disk.mjs';
import { describe } from './naming.mjs';
import { lines } from './touch.mjs';

const fail = (code, more) => Object.assign(new Error(code), { code, more }), clone = (x) => JSON.parse(JSON.stringify(x)), sum = (v) => (v === undefined ? '' : crypto.createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 24));
const SLOW = 8e3, SOON = 25e3, SHOW = 200, FEW = 12, PARTS = 6, LIMIT = Object.freeze({ ms: Infinity, all: 6000, most: 3000, chunk: 3000 }), SHORT = Object.freeze({ most: 8, fields: 24, left: 1e5, deep: true }), ALLOF = Object.freeze({ most: 5000, fields: 500, left: 1e6, deep: true }),  WINDOW = { c: -1, away: null };   // pieces of one owner named to a window; a session of nobody: the rules of an edit hold, without what one window had seen. SLOW: what one question may take, or SOON when the others are answered in between; LIMIT: counted, not timed, so that the same question has the same answer at the yes

export class Requests {
  constructor(room, read) { this.R = room; this.read = read; this.S = { n: 0, list: [], said: [] }; this.late = false; }
  get file() { return this.R.store.at('asks.json'); }
  open() { const raw = readJson(this.file), { lost, whole, ...S } = cleanAsks(raw, this.R.now(), this.read); this.S = S; this.changed(true); return !!lost || (raw === null && existsSync(this.file)); }
  /** Changes a copy, writes it, and only then it counts. */
  _do(job, force = false) {
    const list = this.S.list.map((q) => ({ ...q, need: clone(q.need), news: [...q.news], hide: [...q.hide] })), S = { ...this.S, list, said: this.S.said.map((s) => ({ ...s })) }, T = { acts: [], who: new Set() }, r = job(S, T); this._tidy(S);
    try { writeJson(this.file, { v: 1, ...S }); this.late = false; } catch (e) { if (!force) throw ['ENOSPC', 'EDQUOT'].includes(e.code) ? fail('space') : e; this.late = true; }
    this.S = S; for (const a of T.acts) this.R.act?.(a); this._say(T.who); return r;
  }
  _tidy(S) { const t = this.R.now(); S.list = S.list.filter((q) => !over(q) || (t - (q.end?.at || q.at) < KEEP && !(q.hide.includes(q.u) && !q.news.length))); S.said = S.said.filter((s) => t - s.at < KEEP).slice(-5000); }
  _of(q) { return [q.u, ...q.need.flatMap((d) => [d.u, ...(d.yes ? [d.yes.u] : [])]), ...(q.end ? [q.end.u] : []), ...q.news]; }
  /** Each window hears only of what is his. */
  _say(who) { for (const [conn, x] of this.R.conns) if (!who || !who.size || who.has(x.who.id)) this.greet(conn, x.who); }
  greet(conn, who) { this.R.send(conn, { t: 'warn', b: { dc: 'asks', now: this.R.now(), ...this.list(who, false) } }); }
  _who(u) { const P = this.R.reserve.people; return P ? P.get(u) || null : [...this.R.conns.values()].find((x) => x.who.id === u)?.who || this.met?.get(u) || null; }
  _get(S, id) { const q = S.list.find((x) => x.id === id); if (!q) throw fail('ask-gone'); return q; }

  // ---- what it does now ----
  _values(ops) { const st = this.R.model.state; return ops.map((op) => (op.o === 'ord' ? '' : sum(valueAt(st, op.o === 'add' || op.o === 'del' ? [...op.path, '#' + op.id] : op.path)))); }
  /** Through every check of an edit, but for the reservations: → { why } or { need, W, A }. full: all that it does, not the first of it. A: the model before and after, and what touched what. */
  _check(who, ops, was = null, full = false) {
    if (was) { const now = this._values(ops), i = now.findIndex((v, k) => v !== was[k]); if (i >= 0) return { why: { code: 'changed', what: this._thing(ops[i]) } }; }
    let got = null, W = null, why = null, A = null; try { why = this.R._decide(WINDOW, ops, [], 0, who, { held: (now, after) => { got = this.R.touch.of(who, ops, now, after, LIMIT); A = { now, after, from: got.from }; return null; }, take: (now, after) => { W = this.R.large.weigh(who, ops, now, after); } }); } catch { why = { code: 'invalid' }; }
    if (!why) { const end = taken(this.R.model.state)(ops); if (end) why = { code: 'taken', what: this.R.quickNames().of('connections', end.key.slice(end.key.indexOf('/#') + 2)) }; }   // days may have passed: somebody has put a joint at that end
    if (why) return { why: { ...why, what: why.what && typeof why.what === 'object' ? why.what : why.what || this._thing(ops.find((o) => o.path) || ops[0]) } };
    const by = new Map(); for (const x of got?.list || []) { const d = by.get(x.r.u) || by.set(x.r.u, { u: x.r.u, by: x.r.by, keys: [], prints: [], on: [] }).get(x.r.u); d.keys.push(...x.keys); d.prints.push(x.print); d.on.push(...x.on); }
    const N = by.size ? this.R.quickNames() : null, name = (k) => { const i = k.indexOf('/#'); return N.of(k.slice(0, i), k.slice(i + 2)); };
    return { W, A, need: [...by.values()].sort((a, b) => (a.by + a.u < b.by + b.u ? -1 : 1)).map((d) => ({ u: d.u, by: d.by, keys: d.keys, n: pieces(d.keys), print: sum(d.prints.sort()), on: (full ? d.on : d.on.slice(0, FEW)).map((x) => ({ what: name(x.key), key: x.key, does: lines(x) })), onN: d.on.length, yes: null })) };
  }
  _thing(op) { try { const a = split(op.path, op.id); return this.R.quickNames().of(a.list, a.id, op.o === 'add' ? op.v : undefined); } catch { return null; } }
  _until(d, t = this.R.now()) { const l = d.keys.map((k) => this.R.reserve.held.of(k, t)).filter((r) => r?.u === d.u).map((r) => r.until); return l.length ? Math.max(...l) : 0; }
  /** Each with its place in the list it came in. */
  _sets(sets) { if (!Array.isArray(sets) || !sets.length) throw fail('body'); if (sets.length > 5000) throw fail('ask-large'); const st = this.R.model.state; let left = SIZE * 4; const sized = (l) => { left -= JSON.stringify(l).length; if (left < 0) throw fail('ask-large'); return true; }; return sets.map((l, i) => { let ops; try { ops = asSteps(this.read(l), st); } catch { throw fail('body'); } return { i, ops: ops.filter((o) => o.o !== 'g') }; }).filter((x) => x.ops.length && sized(x.ops)); }
  /** Edits with the same owners go together; what somebody did on one place in many steps is one step. All of them are looked at as one, and only if that cannot go in, in halves: → { bad, list: [{ ops, C }] }. */
  _groups(who, sets) {
    const key = this._askKey(who, sets), had = this.sorted?.find((x) => x.key === key); if (had && this.R.now() - had.at < 300e3) return had.r;   // what he was shown a moment ago is what he asks for now
    const steps = this._sorted(who, this._sets(sets), SLOW); let x = steps.next(); while (!x.done) x = steps.next(); return this._keep(key, x.value);
  }
  _askKey(who, sets) { return sum([who, this.R.q, this.R.reserve.S.list, sets]); }
  _keep(key, r) { for (const g of r.list) delete g.C.A; this.sorted = [{ key, at: this.R.now(), r }, ...(this.sorted || [])].slice(0, 3); return r; }
  /** The long part of `look` and `add`, done before them: after each look at the model the others in the project are answered, and when one of them has changed something it starts again. */
  async soon(who, sets) {
    this._may(who); this.R.reserve.tick(); const rest = () => new Promise((ok) => setImmediate(ok)); if (!Array.isArray(sets) || sets.length < 2) return; await this.R.namesSoon();
    for (let n = 0; n < 3; n++) { const key = this._askKey(who, sets); if (this.sorted?.some((x) => x.key === key)) return; const steps = this._sorted(who, this._sets(sets), SOON); for (;;) { const x = steps.next(); if (x.done) { this._keep(key, x.value); return; } await rest(); if (this._askKey(who, sets) !== key) break; } }
  }
  /** Stops (yield) before each further look at the whole model. */
  * _sorted(who, all, slow) {
    if (!all.length) throw fail('body'); this.R.quickNames(); let took = 0; const check = (l) => { const t0 = performance.now(), C = this._check(who, l); took += performance.now() - t0; return C; }, late = () => took > slow, ops = (l) => gather(l.map((x) => x.ops)), bad = [], no = (x, why) => bad.push({ ...why, i: x.i });
    let good = all, C = check(ops(all));
    if (C.why) {
      good = []; if (all.length === 1) { no(all[0], C.why); return { bad, list: [] }; } let rest = all; C = null;
      try { const s = this.R.model.state, q = sortOut(who, all.map((x) => ({ key: x.i, ops: x.ops, x })), s, { sheets: this.R.sheets.of(s) }), out = new Map(q.refused.map((g) => [g.key, g.why])); rest = all.filter((x) => !out.has(x.i)); for (const x of all) if (out.has(x.i)) no(x, { ...(typeof out.get(x.i) === 'string' ? { code: out.get(x.i) } : out.get(x.i)), what: this._thing(x.ops[0]) }); } catch { rest = all; }   // what his rights leave out in any case, all at once
      const sift = function* (l, known = false) { if (!l.length) return; let D = null; if (!known) { if (late()) return l.forEach((x) => no(x, { code: 'late' })); yield; D = check(ops([...good, ...l])); if (!D.why) { good = [...good, ...l]; C = D; return; } } if (l.length === 1) return no(l[0], D?.why || { code: 'invalid' }); const h = l.length >> 1; yield* sift(l.slice(0, h)); yield* sift(l.slice(h)); };
      yield* sift(rest, rest.length === all.length); bad.sort((a, b) => a.i - b.i); if (!good.length) return { bad, list: [] };
    }
    const one = { bad, list: [{ ops: ops(good), C }] }; if (C.need.length < 2 || good.length < 2) return one;   // the usual: one owner, and one thing after another
    const by = new Map(), put = (k, l) => (by.get(k) || by.set(k, []).get(k)).push(...l), whose = (l) => [...l].sort().join(); this.R.touch.owners(who, good.map((x) => x.ops), C.A.from, C.A.now, C.A.after).forEach((s, n) => put(whose(s), [good[n]]));
    if (by.size < 2 || by.size > PARTS) return one;
    const parts = new Map(); for (const l of by.values()) { if (late()) return one; yield; const D = check(ops(l)); if (D.why) return one; const k = whose(D.need.map((d) => d.u)), had = parts.get(k); if (!had) parts.set(k, { l, C: D }); else { const both = [...had.l, ...l].sort((a, b) => a.i - b.i), E = check(ops(both)); if (E.why) return one; parts.set(k, { l: both, C: E }); } }   // parts that need each other: one request to all of them
    return { bad, list: [...parts.values()].map((p) => ({ ops: ops(p.l), C: p.C })) };
  }
  /** What becomes of the requests of his that wait, for each part: → [{ ops, key, C, olds, old: '' | 'same' | 'join' | 'take' | 'lost' }] */
  _plan(who, list) {
    const mine = this.S.list.filter((q) => q.u === who.id && !over(q) && q.ops.length), used = new Set();
    return list.map((g) => {
      const key = sameKey(g.ops), places = targets(g.ops).join('\n'), free = mine.filter((q) => !used.has(q.id)), out = (o) => { for (const q of o.olds) used.add(q.id); return { ops: g.ops, key, C: g.C, ...o }; }, same = free.find((q) => q.key === key); if (same) return out({ olds: [same], old: 'same' });
      const all = free.filter((q) => covers(g.ops, q.ops)); if (all.length) return out({ olds: all, old: 'take' }); const q = places && free.find((x) => targets(x.ops).join('\n') === places); if (!q) return out({ olds: [], old: '' });
      const ops = gather([q.ops, g.ops]), C = this._check(who, ops); return C.why || JSON.stringify(ops).length > SIZE ? out({ olds: [q], old: 'lost' }) : out({ ops, key: sameKey(ops), C, olds: [q], old: 'join' });   // it asks for something else too: that is not lost
    });
  }
  _may(who) { if (!who.rights.includes('detail')) throw fail('right', { right: 'detail' }); if (!this.R.reserve.people) (this.met ||= new Map()).set(who.id, who); }
  _did(ops, how = SHORT) { try { const d = describe(ops, this.R.model.state, this.R.quickNames(), how); return { did: d.list, didN: d.n }; } catch { return { did: [], didN: 0 }; } }
  look(who, sets) {
    this._may(who); this.R.reserve.tick(); const { bad, list: found } = this._groups(who, sets), list = this._plan(who, found), t = this.R.now(), to = new Map();
    for (const g of list) for (const d of g.C.need) { const x = to.get(d.u) || to.set(d.u, { by: d.by, until: 0, keys: [], on: [], onN: 0 }).get(d.u); x.keys.push(...d.keys); x.on.push(...d.on); x.onN += d.onN; x.until = Math.max(x.until, this._until(d, t)); }
    return { to: [...to.values()].map((x) => { const keys = [...new Set(x.keys)]; return { by: x.by, until: x.until, n: pieces(keys), what: this.R.reserve._names(shown(keys).slice(0, 6)), on: x.on.slice(0, 40), onN: x.onN }; }), ...this._did(gather(list.map((g) => g.ops))), old: this._old(list), asks: list.filter((g) => g.C.need.length).length, free: list.filter((g) => !g.C.need.length).length, bad };
  }
  _old(list) { return ['lost', 'join', 'take'].find((k) => list.some((g) => g.old === k)) || ''; }
  add(who, { sets, label = '', note = '' }) {
    this._may(who); this.R.reserve.tick(); const t = this.R.now(), { bad, list } = this._groups(who, sets), text = word(note, NOTE); if (!list.length) throw fail('ask-fit', { bad });
    const plan = this._plan(who, list).map((g) => {
      const ops = clone(g.ops), size = JSON.stringify(ops).length, { key, olds, C } = g, first = olds[0], had = first?.note || '', said = g.old === 'join' && had && text && had !== text && (had + ' · ' + text).length <= NOTE ? had + ' · ' + text : text || had, about = sum(C.need.map((d) => [d.u, [...d.keys].sort()])); if (size > SIZE) throw fail('ask-large');
      if (C.need.length) {
        const l = this.S.said.filter((s) => s.u === who.id), mine = l.filter((s) => s.key === key), today = (s) => t - s.at < DAY, no = mine.some((s) => s.no); if (g.old === 'same' && had === said) throw fail('ask-twice'); if (no && (!text || mine.some((s) => s.note.toLowerCase() === text.toLowerCase()))) throw fail('ask-note'); if (mine.filter(today).length >= TIMES) throw fail('ask-often', { n: TIMES });
        const back = l.filter((s) => today(s) && s.on === about && (s.off || s.no)).length; if (back >= BACK) throw fail('ask-back', { n: back });   // the same pieces again and again, each time a little otherwise
      }
      return { ops, key, olds, old: first, mode: g.old, C, size, note: said, about };
    });
    const waits = this.S.list.filter((q) => q.u === who.id && !over(q)).length + plan.filter((p) => !p.old).length; if (waits > WAITING) throw fail('ask-many', { most: WAITING });
    if (this.S.list.reduce((n, q) => n + (q.ops.length ? JSON.stringify(q.ops).length : 0), 0) + plan.reduce((n, p) => n + p.size, 0) > ALL) throw fail('ask-full');
    return this._do((S, T) => {
      const made = []; T.who.add(who.id);
      for (const p of plan) {
        const q = { id: p.old?.id || 'rq-' + ++S.n, rev: (p.old?.rev || 0) + 1, u: who.id, by: who.name, at: t, label: word(label, 200), note: p.note, ops: p.ops, was: this._values(p.ops), ...this._did(p.ops), state: p.C.need.length ? 'wait' : 'free', need: p.C.need, why: '', code: '', what: null, end: null, news: p.C.need.map((d) => d.u), hide: [], key: p.key };
        for (const o of p.olds) for (const u of [...this._of(o), ...this._able(o)]) T.who.add(u); if (p.olds.length) { const gone = new Set(p.olds.map((o) => o.id)), i = S.list.findIndex((x) => x.id === q.id), keys = new Set(p.olds.map((o) => o.key)); for (const s of S.said) if (s.u === who.id && keys.has(s.key)) s.off = true; S.list[i] = q; S.list = S.list.filter((x) => x === q || !gone.has(x.id)); } else S.list.push(q);
        S.said.push({ u: who.id, key: p.key, at: t, note: p.note, on: p.about }); made.push(q.id); for (const u of this._able(q)) T.who.add(u);
        if (p.C.need.length) T.acts.push({ k: 'asked', u: who.id, by: who.name, name: p.C.need.map((d) => d.by).join(', '), count: pieces([...new Set(p.C.need.flatMap((d) => d.keys))]), ...(text ? { label: text } : {}) });
      }
      return { made, bad, to: [...new Set(plan.flatMap((p) => p.C.need.map((d) => d.by)))], free: plan.filter((p) => !p.C.need.length).length, old: this._old(plan.map((p) => ({ old: p.mode }))) };
    });
  }
  /** All of it, for who has to answer it, and for who asks. */
  full(who, id) {
    this.R.reserve.tick(); const q = this._get(this.S, id); if (q.u !== who.id && !who.rights.includes('manage') && !this._able(q).has(who.id)) throw fail('right', { right: 'manage' }); if (over(q)) throw fail('ask-over', { state: q.state, by: q.end?.by || q.by });
    const asker = this._who(q.u), C = asker ? this._check(asker, q.ops, q.was, true) : { why: { code: 'gone' } }; if (C.why) return { did: q.did, didN: q.didN, need: [], same: false, why: C.why };
    return { ...this._did(q.ops, ALLOF), need: C.need.map((d) => ({ by: d.by, own: d.u === who.id, on: d.on, onN: d.onN })), same: C.need.length === q.need.length && C.need.every((d) => q.need.some((x) => x.u === d.u && x.print === d.print)) };
  }

  /** A copy that is brought back: what others' reservations keep out of it is asked for when the rest is joined. note: a text, or null when he does not want that. */
  plan(who, id, note) { const P = this.R.plans.get(id); if (!P || P.who !== who.id || P.back) throw fail('old'); P.ask = typeof note === 'string' ? note : null; return true; }
  /** The changes of a copy that are left out only because a reservation keeps out what they are about: a weld on a new joint. Map group → the owner's name. */
  after({ s, groups = [] }) {
    const steps = (g) => (g.g || groups.find((x) => x.key === g.key))?.ops, out = new Map(), held = s.refused.filter((g) => g.why?.code === 'reserved').map((g) => ({ by: g.why.by, ids: makes(steps(g) || []) })); let left = s.refused.filter((g) => ['deleted', 'renamed', 'invalid'].includes(typeof g.why === 'string' ? g.why : g.why?.code));
    for (let n = -1; n !== out.size;) { n = out.size; left = left.filter((g) => { const l = steps(g), h = Array.isArray(l) && held.find((x) => follows(l, x.ids)); if (h) { out.set(g, h.by); held.push({ by: h.by, ids: makes(l) }); } return !h; }); }
    return out;
  }
  /** → { made, bad, late, why: [the first of them] … } or { failed: code } for the answer to the joining, which is done by then. */
  joined(who, r, label) {
    const { P, s, groups = [] } = r; if (typeof P.ask !== 'string') return null; const after = this.after(r), sets = s.refused.filter((g) => g.why?.code === 'reserved' || after.has(g)).map((g) => (g.g || groups.find((x) => x.key === g.key))?.ops).filter(Array.isArray).map(clone); if (!sets.length) return null;
    const some = (l) => ({ bad: l.length, late: l.filter((b) => b.code === 'late').length, why: l.filter((b) => b.code !== 'late').slice(0, 5) });
    try { const a = this.add(who, { sets, label, note: P.ask }); return { made: a.made.length, ...some(a.bad) }; } catch (e) { return { failed: e.code || 'failed', ...some(e.more?.bad || []), n: e.more?.n, most: e.more?.most }; }
  }

  // ---- the answers ----
  /** What this person may answer for this owner's part: { in, no, free }. */
  _power(who, q, d) {
    if (who.id === q.u) return null; if (who.id === d.u) return { in: true, no: true, free: true };
    const V = this.R.reserve, t = this.R.now(); if (who.rights.includes('manage') && !V._notHis(who, d.keys).length) return { in: true, no: true, free: true };
    const l = d.keys.map((k) => V.held.of(k, t)).filter((r) => r?.u === d.u); return who.rights.includes('detail') && l.length && l.every((r) => mayTouch(r, who.id)) && !V._notHis(who, d.keys).length ? { in: true, no: true, free: false } : null;
  }
  /** Who hears of it as something to answer: the owners and who works with them. */
  _able(q) { const V = this.R.reserve, t = this.R.now(); return new Set(q.need.flatMap((d) => [d.u, ...d.keys.slice(0, 500).flatMap((k) => { const r = V.held.of(k, t); return r?.u === d.u ? r.with.map((p) => p.u) : []; })]).filter((u) => u !== q.u)); }
  answer(who, id, { how, rev, print = '', why = '' }) {
    this.R.reserve.tick(); const q = this._get(this.S, id), t = this.R.now(); if (!['in', 'free', 'no'].includes(how)) throw fail('body');
    if (over(q)) throw fail('ask-over', { state: q.state, by: q.end?.by || q.by }); if (q.state !== 'wait') throw fail('ask-free');
    const can = q.need.filter((d) => this._power(who, q, d)?.[how]).sort((a, b) => !!a.yes - !!b.yes); if (!can.length) throw fail('right', { right: 'manage' });
    if (rev !== q.rev) throw fail('ask-again'); const mine = can.find((d) => d.u === who.id && !d.yes) || can.find((d) => d.print === print) || can[0], me = { u: who.id, by: who.name, at: t };
    if (how === 'no') {
      const text = reason(why); if (!text) throw fail('ask-why');
      this._do((S, T) => { const x = this._get(S, id); for (const u of this._of(x)) T.who.add(u); for (const u of this._able(x)) T.who.add(u); this._over(x, 'no', me); x.why = text; for (const s of S.said) if (s.u === x.u && s.key === x.key) s.no = true; T.acts.push({ k: 'askno', u: who.id, by: who.name, name: x.by, count: pieces(mine.keys), label: text }); }); return { state: 'no' };
    }
    if (mine.yes) throw fail('ask-over', { state: 'in', by: mine.yes.by }); if (typeof print !== 'string' || print !== mine.print) throw fail('ask-again');
    return this._try(q, me, mine.u, how === 'free');
  }
  _over(x, state, me) { x.news = [...new Set([...this._of(x), ...this._able(x)])].filter((u) => u !== me.u && u); x.state = state; x.end = me; x.ops = []; x.was = []; }
  /** A yes was given (or he puts it in himself): all of it again, as the one who asked, with the model of now. */
  _try(q, me, owner = '', free = false) {
    const asker = this._who(q.u), C = asker ? this._check(asker, q.ops, q.was) : { why: { code: 'gone' } }, all = (T, x) => { for (const u of [...this._of(x), ...this._able(x)]) T.who.add(u); };
    if (C.why) { this._do((S, T) => { const x = this._get(S, q.id); all(T, x); this._over(x, 'stale', me); if (x.u !== me.u) x.news = [...new Set([...x.news, x.u])]; x.code = String(C.why.code); x.what = C.why.what && typeof C.why.what === 'object' ? C.why.what : null; if (typeof C.why.what === 'string') x.what = { list: '', id: '', name: C.why.what.slice(0, 80) }; if (C.why.right) x.what = { ...x.what, right: C.why.right }; }); return { state: 'stale', code: C.why.code, what: C.why.what }; }
    const yes = new Map(q.need.filter((d) => d.yes).map((d) => [d.u, d.yes])), was = new Map(q.need.map((d) => [d.u, d.print])); if (owner) yes.set(owner, { ...me, print: was.get(owner), free });
    const need = C.need.map((d) => ({ ...d, yes: yes.get(d.u)?.print === d.print ? yes.get(d.u) : null })), other = need.filter((d) => was.get(d.u) !== d.print), wait = need.filter((d) => !d.yes);
    if (wait.length) {   // somebody else has to say yes too, or it does something else than what was shown: it is asked again
      const anew = other.length > 0; let gone = null; this._do((S, T) => { const x = this._get(S, q.id); all(T, x); x.need = need; x.state = 'wait'; if (anew) { x.rev++; Object.assign(x, this._did(x.ops)); } x.news = [...new Set([...x.news.filter((u) => u !== me.u), ...other.map((d) => d.u)])]; all(T, x); if (owner && need.find((d) => d.u === owner)?.yes) T.acts.push({ k: 'letin', u: me.u, by: me.by, name: x.by, count: pieces(need.find((d) => d.u === owner).keys), how: free ? 'free' : 'in' }); gone = free && need.find((d) => d.u === owner)?.yes ? need.find((d) => d.u === owner).keys : null; });
      if (gone) this._free(owner, gone, me);
      if (owner ? !need.find((d) => d.u === owner)?.yes : true) throw fail('ask-again', { by: wait.map((d) => d.by).join(', ') }); return { state: 'wait', by: wait.map((d) => d.by) };
    }
    const big = this.R.large.stop(asker, C.W, C.W?.total), near = this.R.near.before(asker, q.ops); if (big) return this._stop(q, me, big, all);
    const by = need.filter((d) => d.yes).map((d) => d.yes), let_ = by.length ? { let: { u: by.at(-1).u, by: [...new Set(by.map((y) => y.by))].join(', ') } } : { let: { u: '', by: '' } }, no = this.R.commit({ c: 0, n: 0, u: asker.id, by: asker.name, label: q.label, ops: q.ops, ...let_ }); if (no) throw fail(no.code === 'disk' ? 'space' : no.code);
    this.R.large.done(asker, C.W, q.ops); const at = this.R.q;
    this._do((S, T) => { const x = this._get(S, q.id); all(T, x); x.need = need; this._over(x, 'in', me); x.q = at; T.acts.push({ k: 'letin', u: me.u, by: me.by, name: x.by, count: pieces([...new Set(need.flatMap((d) => d.keys))]), how: me.u === x.u ? 'self' : free ? 'free' : 'in', q: at }); }, true);
    this.R.near.after(asker, near, new Set(need.map((d) => d.u))); for (const d of need) if (d.yes.free) this._free(d.u, d.keys, d.yes); this._welded(q.ops, need); this.R.reserve.after(asker, q.ops); this.changed();
    return { state: 'in', q: at };
  }
  _stop(q, me, w, all) { if (w.code === 'disk') throw fail('space'); this._do((S, T) => { const x = this._get(S, q.id); all(T, x); this._over(x, 'stale', me); x.code = w.code; }); return { state: 'stale', code: w.code }; }
  /** What is touched, with what is welded to it, leaves the reservation of this owner. */
  _free(u, keys, me) { const V = this.R.reserve; for (const r of [...V.S.list]) if (r.u === u) { const l = [...new Set([...keys, ...together(this.R.model.state, keys).flat()])].filter((k) => r.ids.includes(k)); if (l.length) V._do((S, T) => V._free(S, T, V._get(S, r.id), l, { how: me.u === u ? 'own' : 'manage', by: { id: me.u, name: me.by } }), true); } }
  /** A plate or a member let in that hangs on a piece that stays reserved is reserved with it. */
  _welded(ops, need) { for (const d of need) if (!d.yes.free) this.R.reserve.after({ id: d.u, name: d.by, rights: [] }, ops, true); }
  go(who, id) {
    this.R.reserve.tick(); const q = this._get(this.S, id); if (q.u !== who.id) throw fail('right', { right: 'detail' }); this._may(who); if (over(q)) throw fail('ask-over', { state: q.state, by: q.end?.by || '' }); if (q.state !== 'free') throw fail('ask-wait', { by: q.need.map((d) => d.by).join(', ') });
    return this._try(q, { u: who.id, by: who.name, at: this.R.now() });
  }
  /** He needs it no longer; or it is over and he puts it out of his list. */
  drop(who, id) {
    const q = this._get(this.S, id); if (q.u !== who.id && !over(q)) throw fail('right', { right: 'detail' });
    return this._do((S, T) => { const x = this._get(S, id), me = { u: who.id, by: who.name, at: this.R.now() }; for (const u of [...this._of(x), ...this._able(x)]) T.who.add(u); if (!over(x)) { this._over(x, 'off', me); for (const s of S.said) if (s.u === x.u && s.key === x.key) s.off = true; } x.hide = [...new Set([...x.hide, who.id])]; x.news = x.news.filter((u) => u !== who.id); return { state: x.state }; });
  }
  seen(who, ids) { const l = new Set(Array.isArray(ids) ? ids.slice(0, 500) : []); if (!this.S.list.some((q) => l.has(q.id) && q.news.includes(who.id))) return true; this._do((S, T) => { T.who.add(who.id); for (const q of S.list) if (l.has(q.id)) q.news = q.news.filter((u) => u !== who.id); }); return true; }

  // ---- who asked for a whole piece ----
  whole(who, rs, u, { how, why = '' }) {
    const V = this.R.reserve; V.tick(); const r = V.S.list.find((x) => x.id === rs), p = r?.asked.find((x) => x.u === u); if (!r) throw fail('res-gone'); if (!p) throw fail('ask-gone');
    const own = r.u === who.id, over_ = !own && V._over(who, r), mate = !own && !over_ && mayTouch(r, who.id) && !V._notHis(who, r.ids).length; if (who.id === u || !(own || over_ || (mate && how === 'no'))) throw fail('right', { right: 'manage' }); if (!['in', 'free', 'no'].includes(how)) throw fail('body');
    const text = how === 'no' ? reason(why) : ''; if (text === null) throw fail('ask-why');
    if (how === 'free') { V.end(who, rs); return { state: 'free' }; }
    if (how === 'in' && r.with.length >= 20) throw fail('ask-full');
    const t = this.R.now(), me = { u: who.id, by: who.name, at: t };
    V._do((S, T) => { const x = V._get(S, rs); x.asked = x.asked.filter((a) => a.u !== u); if (how === 'in') x.with.push({ u, by: p.by }); T.set.add(rs); });
    this._do((S, T) => { for (const y of [u, r.u, who.id]) T.who.add(y); const key = 'whole-' + sum(shown(r.ids).sort()); if (how === 'no') S.said.push({ u, key, at: p.at, note: p.note, no: true });
      S.list.push({ id: 'rq-' + ++S.n, rev: 1, u, by: p.by, at: p.at, label: '', note: p.note, ops: [], was: [], did: V._names(shown(r.ids).slice(0, 6)).map((what) => ({ what, how: 'set', fields: [] })), didN: pieces(r.ids), state: how, need: [{ u: r.u, by: r.by, keys: r.ids, n: pieces(r.ids), print: '', on: [], yes: null }], why: text, code: '', what: null, end: me, news: [u, ...(own ? [] : [r.u])], hide: [], key, whole: true });
      T.acts.push({ k: how === 'no' ? 'askno' : 'letin', u: who.id, by: who.name, name: p.by, count: pieces(r.ids), ...(how === 'no' ? { label: text } : { how: 'with' }) }); }, true);
    return { state: how };
  }
  /** May he ask for this whole piece again? After a no only with a new note, and not more than TIMES a day. */
  mayAsk(who, r, note) { const key = 'whole-' + sum(shown(r.ids).sort()), l = this.S.said.filter((s) => s.u === who.id && s.key === key); if (!l.length) return; const n = word(note, NOTE).toLowerCase(); if (!n || l.some((s) => s.note.toLowerCase() === n)) throw fail('ask-note'); if (l.filter((s) => this.R.now() - s.at < DAY).length >= TIMES) throw fail('ask-often', { n: TIMES }); }

  // ---- time and people ----
  /** Reservations ended, or are others: who need not be asked any more is not; when nobody is left it is free, and the one who asked is told. */
  changed(quiet = false) {
    const V = this.R.reserve, t = this.R.now(), P = V.people, left = this.S.list.filter((q) => q.state === 'wait').map((q) => [q.id, q.need.filter((d) => d.keys.some((k) => { const r = V.held.of(k, t); return r?.u === d.u && !mayTouch(r, q.u); }))]).filter(([id, l]) => { const q = this.S.list.find((x) => x.id === id); return l.length !== q.need.length || !l.some((d) => !d.yes); }), gone = P ? this.S.list.filter((q) => !P.has(q.u)) : [], far = this.S.list.filter((q) => q.state === 'free' && t - q.at > FAR);
    if (!left.length && !gone.length && !far.length) return;
    this._do((S, T) => {
      for (const q of gone) for (const u of [...this._of(q), ...this._able(q)]) T.who.add(u); S.list = S.list.filter((q) => !gone.some((g) => g.id === q.id) && !far.some((g) => g.id === q.id));
      for (const [id, need] of left) { const q = S.list.find((x) => x.id === id); if (!q) continue; for (const u of [...this._of(q), ...this._able(q)]) T.who.add(u); q.need = need; if (!need.some((d) => !d.yes)) { q.state = 'free'; q.news = [...new Set([...q.news.filter((u) => need.some((d) => d.u === u)), q.u])]; } }
    }, true);
  }
  tick() { const t = this.R.now(); if (this.late || this.S.list.some((q) => over(q) && t - (q.end?.at || q.at) >= KEEP)) this._do(() => {}, true); this.changed(); }

  // ---- what is shown ----
  _row(who, q, manage) {
    const t = this.R.now(), V = this.R.reserve, mine = q.u === who.id;
    return { id: q.id, rev: q.rev, by: q.by, at: q.at, mine, label: q.label, note: q.note, state: q.state, did: q.did, didN: q.didN, why: q.why, code: q.code, what: q.what, end: q.end && { by: q.end.by, at: q.end.at, me: q.end.u === who.id }, news: q.news.includes(who.id), ...(q.whole ? { whole: true } : {}), ...(q.q ? { q: q.q } : {}),
      need: q.need.map((d) => { const all = q.state === 'wait' ? this._power(who, q, d) : null, can = all && d.yes ? { in: false, no: true, free: false } : all; return { by: d.by, own: d.u === who.id, until: q.state === 'wait' ? this._until(d, t) : 0, n: d.n, keys: d.keys.slice(0, SHOW), on: d.on, onN: d.onN, yes: d.yes ? { by: d.yes.by, free: !!d.yes.free } : null, ...(can && (manage || d.u === who.id || !who.rights.includes('manage') || this._able(q).has(who.id)) ? { may: can, print: d.print, free: this._frees(d) } : {}) }; }) };
  }
  /** How many pieces leave when he releases it. */
  _frees(d) { const V = this.R.reserve, all = new Set([...d.keys, ...together(this.R.model.state, d.keys).flat()]); return pieces([...all].filter((k) => V.held.of(k, this.R.now())?.u === d.u)); }
  list(who, page = true) {
    const V = this.R.reserve, L = this.S.list, not = (q) => !q.hide.includes(who.id), mine = L.filter((q) => q.u === who.id && not(q)), to = L.filter((q) => q.u !== who.id && not(q) && (q.state === 'wait' ? this._able(q).has(who.id) && q.need.some((d) => this._power(who, q, d)) : q.news.includes(who.id))), rows = (l) => l.sort((a, b) => b.at - a.at).slice(0, 100).map((q) => this._row(who, q, page));
    const whole = V.S.list.flatMap((r) => (r.u === who.id || (page && V._over(who, r)) || mayTouch(r, who.id) ? r.asked.filter((p) => p.u !== who.id).map((p) => ({ id: r.id, u: p.u, by: p.by, at: p.at, note: p.note, owner: r.by, own: r.u === who.id, until: r.until, n: pieces(r.ids), keys: r.ids.slice(0, SHOW), may: { in: r.u === who.id || V._over(who, r), free: r.u === who.id || V._over(who, r), no: true } })) : [])).slice(0, 100);
    const has = new Set([...mine, ...to].map((q) => q.id));
    return { to: rows(to), mine: rows(mine), whole, ...(page ? { all: who.rights.includes('manage') ? rows(L.filter((q) => !has.has(q.id) && q.state === 'wait')) : [] } : {}) };
  }
}
