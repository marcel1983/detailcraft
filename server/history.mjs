/* SPDX-License-Identifier: Apache-2.0 */
/**
 * history.mjs — the edits of an open project looked through from the newest back, journal by journal, so there is no last one that is shown while the journals are there (server/room.mjs). It only reads.
 *
 *   const H = new History(room)
 *   await H.ask({ … })    the same as H.find, for a project with people in it: they are answered while the names are made (room.mjs namesSoon), and the names of a first page are good for the older ones
 *   H.find({ u, from, to, how, kind, phase, zone, piece, before, most, full }) → { rows, next, at, done, people, gone?, unknown? }      the newest first
 *        how: 'add' | 'del' | 'set' new, deleted, changed · 'shop' · 'issue' · 'joined' · 'taken' · 'back'; '' all        kind: of work (central-rights.js KINDS)        phase: the one a piece had before the edit or got with it
 *        zone: a zone (app/zones.js) as it is now; a piece counts that was at least partly in it before the edit or is after it, a joint by the pieces it joins
 *        piece: a mark the pieces have now, or a thing as 'members/#m12'; unknown: nothing has that mark        before: only edits with a lower number        full: all things and settings of an edit, for a file
 *        next: the `before` of the next question, or null. One question looks at one journal at least and then stops after BUDGET ms, also without a row: whoever asks goes on. at: the time of the oldest edit it looked at
 *        whole: the project went back to an earlier version; with a filter of things `did` says what that changed in them, and it is no row when that is nothing
 *        A row whose edit comes after some that cannot be read has `lost` in a field instead of what it was before (naming.mjs describe)
 *        gone: there is nothing older although the project has older edits. people: [{ u, name }] who wrote in the journals seen so far
 *   a row: { q, u, by, at, label, did, things (that fit what was asked), others (that do not), join?, let? (who let it in on a reserved piece), undid?, whole?, big? { n, of }, unsure? (it cannot be told whether it fits: what was there before it is not kept) }, or { gap: 'damaged' | 'gone', at (what there is before it), until (after it) }: edits that cannot be read, or that went with an old version (store.mjs prune)
 */
import { stepsBetween } from '../app/live.js';
import { Model } from '../app/model.js';
import { isFyDefault } from '../app/foot-live.js';
import { RIGHT_OF, kindOf, phasesOfAll, zoneIn } from '../app/central-rights.js';
import { valueAt } from '../app/central-join.js';
import { split } from '../app/state-lists.js';
import { describe } from './naming.mjs';
import { replayer } from './replay.mjs';
import { readLines, logOf } from './disk.mjs';

export const BUDGET = 300, HOW = Object.freeze(['add', 'del', 'set', 'shop', 'issue', 'joined', 'taken', 'back']);
const DID = new Set(['add', 'del', 'set']), RIGHT = { shop: 'status', issue: 'issue' };
const NAMED = 300e3, text = (v, n) => String(v ?? '').slice(0, n), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const isEdit = (e) => Number.isSafeInteger(e.q) && e.q > 0 && (Array.isArray(e.ops) || e.whole !== undefined);

/** What a return to an earlier version changed, as the steps of any other edit. Both models as a file gives them back, so that what only its reader adds is no difference. */
function wentBack(m, whole) { const [a, b] = [m.toJSON(), whole].map((text) => { const x = new Model(); x.load(text); return x.state; }); return stepsBetween(a, b).filter((op) => !isFyDefault(op)); }

/** Plant steel is sent as one list: as steps of the records that differ. */
function steps(ops, state) {
  if (!ops.some((op) => op.o === 'put' && op.path?.[0] === 'plant' && op.path.length === 1)) return ops;
  let now = state?.plant;
  return ops.flatMap((op) => {
    if (op.o !== 'put' || op.path?.[0] !== 'plant' || op.path.length !== 1 || !Array.isArray(op.v)) return [op];
    const by = (l) => new Map((Array.isArray(l) ? l : []).filter((x) => x?.id !== undefined).map((x) => [String(x.id), x])), a = by(now), b = by(op.v), out = []; if (!state) return [op]; now = op.v;
    for (const [id, x] of a) if (!b.has(id)) out.push({ o: 'del', path: ['plant'], id });
    for (const [id, y] of b) { const x = a.get(id); if (!x) out.push({ o: 'add', path: ['plant'], id, v: y }); else if (!same(x, y)) for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) if (!same(x[k], y[k])) out.push({ o: 'put', path: ['plant', '#' + id, k], v: y[k], ...(k in y ? {} : { x: true }) }); }
    return out;
  });
}
/** What an edit is about: Map 'list/#id' → { list, id, how, ops }. */
function about(ops) {
  const out = new Map();
  for (const op of ops) {
    if (op.o === 'g' || op.o === 'ord' || !Array.isArray(op.path)) continue;
    const { list, id, rest } = split(op.path, op.o === 'add' || op.o === 'del' ? op.id : undefined), key = list + '/#' + id, whole = !!id && !rest.length && op.o !== 'put';
    let t = out.get(key); if (!t) out.set(key, t = { list, id, how: 'set', ops: [] });
    if (whole) t.how = op.o === 'add' ? (t.how === 'del' ? 'set' : 'add') : 'del';
    t.ops.push(op);
  }
  return out;
}

export class History {
  constructor(room) { this.R = room; this.folk = new Map(); }

  /** Which things a person means: null every one, a Set of 'list/#id'. */
  _pieces(piece, N) { return !piece ? null : piece.includes('/#') ? new Set([piece]) : N.called(piece); }
  async ask(how) {
    const t = Date.now(); if ((how.before ?? null) === null || !this.named || t - this.named.at > NAMED) this.named = { at: t, N: await this.R.namesSoon() };
    return this.find(how, BUDGET, this.named.N);
  }
  _people(b, list) { const by = new Map(); for (const e of list) by.set(text(e.u, 40), text(e.by, 80)); this.folk.set(b, by); }

  find({ u = '', from = '', to = '', how = '', kind = '', phase = 0, zone = null, piece = '', before = null, most = 100, full = false } = {}, budget = BUDGET, N = this.R._names()) {
    const { store, q: newest } = this.R, t0 = Date.now(), over = () => Date.now() - t0 > budget, a = Date.parse(from), b = Date.parse(to), keys = this._pieces(piece, N), rows = [];
    let hi = before === null ? newest + 1 : Math.min(before, newest + 1), at = '', next = hi;
    const end = (more) => {
      for (const x of store.logs().reverse()) { if (Date.now() - t0 > budget + 150) break; if (!this.folk.has(x)) this._people(x, readLines(logOf(store.dir, x)).filter((y) => y.v && isEdit(y.v)).map((y) => y.v)); }
      const by = new Map(); for (const k of [...this.folk.keys()].sort((x, y) => y - x)) for (const [id, name] of this.folk.get(k)) if (!by.has(id)) by.set(id, name); return { rows, next, at, done: false, people: [...by].map(([id, name]) => ({ u: id, name })), ...more };
    };
    if (keys && !keys.size) return end({ done: true, next: null, unknown: true });
    const logs = store.logs().filter((x) => x + 1 < hi).reverse(), big = new Map(store.versions().filter((v) => v.before?.what === 'del').map((v) => [v.q + 1, { n: Number(v.before.n) || 0, of: Number(v.before.of) || 0 }]));
    const thing = !!(keys || kind || phase || zone || DID.has(how) || RIGHT[how]), light = (e) => (!u || e.u === u) && !(Date.parse(e.at) < a) && !(Date.parse(e.at) > b)
      && (how === 'back' ? e.whole !== undefined : how === 'taken' ? !!e.undoes : how === 'joined' ? e.c === 0 && !e.undoes && !e.let && e.whole === undefined : true);
    const fits = (t) => (!keys || keys.has(t.list + '/#' + t.id)) && (!kind || kindOf(t.list) === kind) && (RIGHT[how] ? RIGHT_OF[t.list.split('/')[0]] === RIGHT[how] : !DID.has(how) || t.how === how);
    for (const base of logs) {
      const lines = readLines(logOf(store.dir, base)), all = lines.filter((x) => x.v && isEdit(x.v)).map((x) => x.v), bad = lines.some((x) => x.bad); this._people(base, all);
      const list = all.filter((e) => e.q < hi), here = []; let was = null;
      if (list.length && list.at(-1).q !== hi - 1) here.push({ gap: lines.at(-1).bad ? 'damaged' : 'gone', at: text(list.at(-1).at, 40), until: at, q: list.at(-1).q + 0.5 });
      for (const e of list) { if (was && e.q !== was.q + 1) here.push({ gap: 'damaged', at: text(was.at, 40), until: text(e.at, 40), q: was.q + 0.5 }); was = e; }
      const hits = new Set(thing ? list.filter(light) : list.filter(light).slice(-(most - rows.length + 1)));   // one more than there is room for, so that it goes on from there
      if (hits.size) {
        const last = Math.max(...[...hits].map((e) => e.q)); let m = null, put = null, prev = -1;
        for (const e of list) {
          if (e.q > last) break;
          if (e.q !== prev + 1) { try { m = this.R.modelAt(e.q - 1); if (m === this.R.model) m = null; put = m && replayer(m); } catch { m = null; } } prev = e.q;   // after a hole the model cannot be told: then without what was there before
          let went = false; const go = () => { went = true; put(e); return m.state; }, row = hits.has(e) && this._row(e, m, go, { fits, thing, phase, zone, full, N });
          if (row?.failed) m = null; try { if (m && !went) go(); } catch { m = null; }
          if (row?.row) here.push(big.has(e.q) ? { ...row.row, big: big.get(e.q) } : row.row);
        }
      }
      here.sort((x, y) => x.q - y.q);
      while (here.length && rows.length < most) { const r = here.pop(); rows.push(r); next = Math.floor(r.q) + (r.gap ? 1 : 0); at = r.at || at; }
      if (here.length) return end();
      if (list.length) { next = hi = list[0].q; at = text(list[0].at, 40); } else if (all.length === 0 && bad) { next = hi = base + 1; rows.push({ gap: 'damaged', at: '', until: at, q: base + 0.5 }); }
      if (rows.length >= most || over()) break;
    }
    const more = store.logs().some((x) => x + 1 < next); if (more) return end();
    return end({ done: true, next: null, ...(next > 1 ? { gone: true } : {}) });
  }

  /** One edit, and whether it is what was asked. `m` is the model as it was before it, or null; go(): the state with it. */
  _row(e, m, go, { fits, thing, phase, zone, full, N }) {
    const o = { q: e.q, u: text(e.u, 40), by: text(e.by, 80), at: text(e.at, 40), label: text(e.label, 200), ...(e.undoes ? { undid: true } : e.whole === undefined && e.let ? { let: text(e.let.by, 200) } : e.whole === undefined && e.c === 0 ? { join: true } : {}) };
    const whole = e.whole !== undefined; if (whole) { o.whole = true; if (!thing) return { row: { ...o, did: [], things: 0, others: 0 } }; if (!m) return { row: { ...o, did: [], things: 0, others: 0, unsure: true } }; }
    try {
      const state = m?.state || {}, ops = steps(whole ? wentBack(m, e.whole) : e.ops, m?.state), all = [...about(ops).values()]; let mine = thing ? all.filter(fits) : all;
      if (thing && !mine.length) return { row: null }; if ((phase || zone) && !m) return { row: { ...o, did: [], things: 0, others: 0, unsure: true } };
      const own = (t) => [...t.list.split('/'), '#' + t.id], look = (s) => { const l = mine.map((t) => [t.list, valueAt(s, own(t))]), P = phase && phasesOfAll(s, l), Z = zone && zoneIn(s, zone, l); return l.map((_, i) => (!P || P[i].includes(phase)) && (!Z || Z[i])); }; let was = null, told = null;
      const tell = (l) => describe(l.flatMap((t) => t.ops), m && state, N, full ? { most: 2000, fields: 40, left: 1e5 } : { most: 6 });
      if (phase || zone) {   // what a piece had before is said before it is changed; which ones, after
        was = look(state); const said = new Map(mine.map((t, i) => [t, i]));
        const sure = mine.filter((t) => was[said.get(t)]), next = mine.filter((t) => !sure.includes(t)), given = new Map(next.map((t) => [t, tell([t])]).slice(0, 5000));
        const first = tell(sure), after = go(), L = next.map((t) => [t.list, valueAt(after, own(t)) || t.ops.find((x) => x.o === 'add')?.v]), P = phase && phasesOfAll(after, L), Z = zone && zoneIn(after, zone, L), late = next.filter((t, i) => (!P || P[i].includes(phase) || t.ops.some((x) => x.o === 'put' && x.path.at(-1) === 'phase' && x.v === phase)) && (!Z || Z[i]));
        mine = [...sure, ...late]; if (!mine.length) return { row: null };
        told = { list: [...first.list, ...late.flatMap((t) => given.get(t)?.list || [])].slice(0, full ? 2000 : 6), n: mine.length };
      } else told = tell(mine);
      return { row: { ...o, did: told.list, things: told.n, others: all.length - mine.length } };
    } catch { return { row: { ...o, did: [], things: 0, others: 0, ...(thing ? { unsure: true } : {}) }, failed: true }; }
  }
}
