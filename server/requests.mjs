/* SPDX-License-Identifier: Apache-2.0 */
/**
 * requests.mjs — a change that touches a piece somebody has reserved (reserve.mjs, touch.mjs), kept whole and asked to its owner, who lets it in, releases the piece, or says no with a reason. In asks.json beside the model, not in it.
 *
 *   const A = new Requests(room);   A.open()   A.tick()   A.changed()   the reservations are others now
 *   A.look(who, sets) → { to: [{ by, until, n, what, on }], did, didN, none, bad: [{ i, code … }] }        what would be asked; nothing is kept. sets: the edits that were put back, each a list of steps
 *   A.add(who, { sets, label, note }) → { made: [id], bad, free }      one request for each owner, or for each set of owners, not for each piece. The same person asking about the same places again changes the one that waits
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
import { cleanAsks, gather, asSteps, sameKey, targets, reason, over, WAITING, TIMES, SIZE, ALL, NOTE, DAY, KEEP, FAR } from '../app/reserve-ask.js';
import { mayTouch, pieces, together, seen as shown, word } from '../app/reserve.js';
import { valueAt } from '../app/central-join.js';
import { split } from '../app/state-lists.js';
import { readJson, writeJson } from './disk.mjs';
import { describe } from './naming.mjs';
import { lines } from './touch.mjs';

const fail = (code, more) => Object.assign(new Error(code), { code, more }), clone = (x) => JSON.parse(JSON.stringify(x)), sum = (v) => (v === undefined ? '' : crypto.createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 24));
const SLOW = 20e3, SHOW = 200, WINDOW = { c: -1, away: null };   // pieces of one owner named to a window; a session of nobody: the rules of an edit hold, without what one window had seen

export class Requests {
  constructor(room, read) { this.R = room; this.read = read; this.S = { n: 0, list: [], said: [] }; this.late = false; }
  get file() { return this.R.store.at('asks.json'); }
  open() { const raw = readJson(this.file), { lost, whole, ...S } = cleanAsks(raw, this.R.now(), this.read); this.S = S; this.changed(true); return !!lost || (raw === null && existsSync(this.file)); }
  /** Changes a copy, writes it, and only then it counts. */
  _do(job, force = false) {
    const list = this.S.list.map((q) => ({ ...q, need: clone(q.need), news: [...q.news], hide: [...q.hide] })), S = { ...this.S, list, said: [...this.S.said] }, T = { acts: [], who: new Set() }, r = job(S, T); this._tidy(S);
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
  /** Through every check of an edit, but for the reservations: → { why } or { need, W }. */
  _check(who, ops, was = null) {
    if (was) { const now = this._values(ops), i = now.findIndex((v, k) => v !== was[k]); if (i >= 0) return { why: { code: 'changed', what: this._thing(ops[i]) } }; }
    let got = null, W = null, why = null; try { why = this.R._decide(WINDOW, ops, [], 0, who, { held: (now, after) => { got = this.R.touch.of(who, ops, now, after); return null; }, take: (now, after) => { W = this.R.large.weigh(who, ops, now, after); } }); } catch { why = { code: 'invalid' }; }
    if (why) return { why: { ...why, what: why.what && typeof why.what === 'object' ? why.what : why.what || this._thing(ops.find((o) => o.path) || ops[0]) } };
    const by = new Map(); for (const x of got?.list || []) { const d = by.get(x.r.u) || by.set(x.r.u, { u: x.r.u, by: x.r.by, keys: [], prints: [], on: [] }).get(x.r.u); d.keys.push(...x.keys); d.prints.push(x.print); d.on.push(...x.on); }
    const N = by.size ? this.R.quickNames() : null, name = (k) => { const i = k.indexOf('/#'); return N.of(k.slice(0, i), k.slice(i + 2)); };
    return { W, need: [...by.values()].sort((a, b) => (a.by + a.u < b.by + b.u ? -1 : 1)).map((d) => ({ u: d.u, by: d.by, keys: d.keys, n: pieces(d.keys), print: sum(d.prints.sort()), on: d.on.slice(0, 12).map((x) => ({ what: name(x.key), key: x.key, does: lines(x) })), yes: null })) };
  }
  _thing(op) { try { const a = split(op.path, op.id); return this.R.quickNames().of(a.list, a.id, op.o === 'add' ? op.v : undefined); } catch { return null; } }
  _until(d, t = this.R.now()) { const l = d.keys.map((k) => this.R.reserve.held.of(k, t)).filter((r) => r?.u === d.u).map((r) => r.until); return l.length ? Math.max(...l) : 0; }
  _sets(sets) { if (!Array.isArray(sets) || !sets.length || sets.length > 5000) throw fail('body'); const st = this.R.model.state; let left = SIZE * 4; const sized = (l) => { left -= JSON.stringify(l).length; if (left < 0) throw fail('ask-large'); return true; }; return sets.map((l) => { let ops; try { ops = asSteps(this.read(l), st); } catch { throw fail('body'); } return ops.filter((o) => o.o !== 'g'); }).filter((l) => l.length && sized(l)); }
  /** Edits with the same owners go together; what somebody did on one place in many steps is one step. */
  _groups(who, sets) {
    const bad = [], by = new Map(), all = this._sets(sets); if (!all.length) throw fail('body');
    const one = gather(all), whole = all.length > 1 ? this._check(who, one) : null; if (whole && !whole.why && whole.need.length < 2) return { bad, list: [{ ops: one, C: whole }] };   // the usual: one owner, and one thing after another
    if (whole && !whole.why && all.length > 200) return { bad, list: [{ ops: one, C: whole }] };   // hundreds of changes of a copy: one request to all of them
    const t0 = performance.now();   // and the thread has others to answer
    all.forEach((ops, i) => { if (performance.now() - t0 > SLOW) return bad.push({ i, code: 'invalid' }); const C = this._check(who, ops); if (C.why) return bad.push({ i, ...C.why }); const k = C.need.map((d) => d.u).sort().join(); (by.get(k) || by.set(k, []).get(k)).push({ i, ops, C }); });
    const list = []; for (const l of by.values()) { if (l.length === 1) { list.push(l[0]); continue; } const ops = gather(l.map((x) => x.ops)), C = this._check(who, ops); if (!C.why) list.push({ ops, C }); else list.push(...l); }
    return { bad, list };
  }
  _may(who) { if (!who.rights.includes('detail')) throw fail('right', { right: 'detail' }); if (!this.R.reserve.people) (this.met ||= new Map()).set(who.id, who); }
  _did(ops) { try { const d = describe(ops, this.R.model.state, this.R.quickNames(), { most: 8 }); return { did: d.list, didN: d.n }; } catch { return { did: [], didN: 0 }; } }
  look(who, sets) {
    this._may(who); this.R.reserve.tick(); const { bad, list } = this._groups(who, sets), t = this.R.now(), to = new Map();
    for (const g of list) for (const d of g.C.need) { const x = to.get(d.u) || to.set(d.u, { by: d.by, until: 0, keys: [], on: [] }).get(d.u); x.keys.push(...d.keys); x.on.push(...d.on); x.until = Math.max(x.until, this._until(d, t)); }
    return { to: [...to.values()].map((x) => { const keys = [...new Set(x.keys)]; return { by: x.by, until: x.until, n: pieces(keys), what: this.R.reserve._names(shown(keys).slice(0, 6)), on: x.on.slice(0, 12) }; }), ...this._did(gather(list.map((g) => g.ops))), asks: list.filter((g) => g.C.need.length).length, free: list.filter((g) => !g.C.need.length).length, bad };
  }
  add(who, { sets, label = '', note = '' }) {
    this._may(who); this.R.reserve.tick(); const t = this.R.now(), { bad, list } = this._groups(who, sets), text = word(note, NOTE); if (!list.length) throw fail('ask-fit', { bad });
    const plan = list.map((g) => {
      const ops = clone(g.ops), size = JSON.stringify(ops).length; if (size > SIZE) throw fail('ask-large'); const key = sameKey(ops), places = targets(ops).join('\n'), old = this.S.list.find((q) => q.u === who.id && !over(q) && (q.key === key || (places && targets(q.ops).join('\n') === places)));
      if (g.C.need.length) { const said = this.S.said.filter((s) => s.u === who.id && s.key === key), day = said.filter((s) => t - s.at < DAY), no = said.some((s) => s.no); if (old?.key === key && old.note === text) throw fail('ask-twice'); if (no && (!text || said.some((s) => s.note.toLowerCase() === text.toLowerCase()))) throw fail('ask-note'); if (day.length >= TIMES) throw fail('ask-often', { n: TIMES }); }
      return { ops, key, old, C: g.C, size };
    });
    const waits = this.S.list.filter((q) => q.u === who.id && !over(q)).length + plan.filter((p) => !p.old).length; if (waits > WAITING) throw fail('ask-many', { most: WAITING });
    if (this.S.list.reduce((n, q) => n + (q.ops.length ? JSON.stringify(q.ops).length : 0), 0) + plan.reduce((n, p) => n + p.size, 0) > ALL) throw fail('ask-full');
    return this._do((S, T) => {
      const made = []; T.who.add(who.id);
      for (const p of plan) {
        const q = { id: p.old?.id || 'rq-' + ++S.n, rev: (p.old?.rev || 0) + 1, u: who.id, by: who.name, at: t, label: word(label, 200), note: text, ops: p.ops, was: this._values(p.ops), ...this._did(p.ops), state: p.C.need.length ? 'wait' : 'free', need: p.C.need, why: '', code: '', what: null, end: null, news: p.C.need.map((d) => d.u), hide: [], key: p.key };
        const i = S.list.findIndex((x) => x.id === q.id); if (i >= 0) { for (const u of this._of(S.list[i])) T.who.add(u); S.list[i] = q; } else S.list.push(q);
        S.said.push({ u: who.id, key: p.key, at: t, note: text }); made.push(q.id); for (const u of this._able(q)) T.who.add(u);
        if (p.C.need.length) T.acts.push({ k: 'asked', u: who.id, by: who.name, name: p.C.need.map((d) => d.by).join(', '), count: pieces([...new Set(p.C.need.flatMap((d) => d.keys))]), ...(text ? { label: text } : {}) });
      }
      return { made, bad, to: [...new Set(plan.flatMap((p) => p.C.need.map((d) => d.by)))], free: plan.filter((p) => !p.C.need.length).length };
    });
  }

  /** A copy that is brought back: what others' reservations keep out of it is asked for when the rest is joined. note: a text, or null when he does not want that. */
  plan(who, id, note) { const P = this.R.plans.get(id); if (!P || P.who !== who.id || P.back) throw fail('old'); P.ask = typeof note === 'string' ? note : null; return true; }
  /** → { made, bad … } or { failed: code } for the answer to the joining, which is done by then. */
  joined(who, { P, s, groups = [] }, label) {
    const sets = typeof P.ask === 'string' ? s.refused.filter((g) => g.why?.code === 'reserved').map((g) => (g.g || groups.find((x) => x.key === g.key))?.ops).filter(Array.isArray).map(clone) : []; if (!sets.length) return null;
    try { const r = this.add(who, { sets, label, note: P.ask }); return { made: r.made.length, bad: r.bad.length }; } catch (e) { return { failed: e.code || 'failed', bad: (e.more?.bad || []).slice(0, 3), n: e.more?.n, most: e.more?.most }; }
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
    const can = q.need.filter((d) => this._power(who, q, d)?.[how]); if (!can.length) throw fail('right', { right: 'manage' });
    if (rev !== q.rev) throw fail('ask-again'); const mine = can.find((d) => d.u === who.id) || can.find((d) => d.print === print) || can[0], me = { u: who.id, by: who.name, at: t };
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
    return this._do((S, T) => { const x = this._get(S, id), me = { u: who.id, by: who.name, at: this.R.now() }; for (const u of [...this._of(x), ...this._able(x)]) T.who.add(u); if (!over(x)) this._over(x, 'off', me); x.hide = [...new Set([...x.hide, who.id])]; x.news = x.news.filter((u) => u !== who.id); return { state: x.state }; });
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
      need: q.need.map((d) => { const can = q.state === 'wait' && !d.yes ? this._power(who, q, d) : null; return { by: d.by, own: d.u === who.id, until: q.state === 'wait' ? this._until(d, t) : 0, n: d.n, keys: d.keys.slice(0, SHOW), on: d.on, yes: d.yes ? { by: d.yes.by, free: !!d.yes.free } : null, ...(can && (manage || d.u === who.id || !who.rights.includes('manage') || this._able(q).has(who.id)) ? { may: can, print: d.print, free: this._frees(d) } : {}) }; }) };
  }
  /** How many pieces leave when he releases it. */
  _frees(d) { const V = this.R.reserve, all = new Set([...d.keys, ...together(this.R.model.state, d.keys).flat()]); return pieces([...all].filter((k) => V.held.of(k, this.R.now())?.u === d.u)); }
  list(who, page = true) {
    const V = this.R.reserve, L = this.S.list, not = (q) => !q.hide.includes(who.id), mine = L.filter((q) => q.u === who.id && not(q)), to = L.filter((q) => q.u !== who.id && not(q) && (q.state === 'wait' ? this._able(q).has(who.id) && q.need.some((d) => !d.yes && this._power(who, q, d)) : q.news.includes(who.id))), rows = (l) => l.sort((a, b) => b.at - a.at).slice(0, 100).map((q) => this._row(who, q, page));
    const whole = V.S.list.flatMap((r) => (r.u === who.id || (page && V._over(who, r)) || mayTouch(r, who.id) ? r.asked.filter((p) => p.u !== who.id).map((p) => ({ id: r.id, u: p.u, by: p.by, at: p.at, note: p.note, owner: r.by, own: r.u === who.id, until: r.until, n: pieces(r.ids), keys: r.ids.slice(0, SHOW), may: { in: r.u === who.id || V._over(who, r), free: r.u === who.id || V._over(who, r), no: true } })) : [])).slice(0, 100);
    const has = new Set([...mine, ...to].map((q) => q.id));
    return { to: rows(to), mine: rows(mine), whole, ...(page ? { all: who.rights.includes('manage') ? rows(L.filter((q) => !has.has(q.id) && q.state === 'wait')) : [] } : {}) };
  }
}
