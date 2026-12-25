/* SPDX-License-Identifier: Apache-2.0 */
/**
 * take-back.mjs — the changes of one person, or of one copy that was joined, taken back in an open project (server/room.mjs), while what the others did stays. Nothing here writes: it makes a plan like the
 * one of a copy brought back, and that goes through the same questions, rights and strict reading (room.mjs look, join3).
 *
 *   const B = new TakeBack(room)
 *   B.list(who, { u, from, to, join, most }) → { people: [{ u, name, n }], edits: [{ q, by, at, did, things, join?, undid?, taken? }], more, first, stop }     what may be chosen, the newest first. first: from when on; stop: what ends it: 'whole'
 *        (the project went back to a version), 'gone' (no longer kept), 'span' (too many since). Who does not manage the whole project sees his own
 *   await B.plan(qs, who, label) → { id, … as room.look }       qs: the numbers of the edits; throws { code: 'back-…' }. label: '{who}' and '{n}' are filled in
 *   B.work(P, take, who) → what room.look and room.join3 need      P.back marks such a plan      B.note(P, ops) → { qs, u, join } for the journal and for known-copy.mjs
 *
 * S = the edits chosen, `last` the last of them. base: the model after `last`; mine: the same history without S; theirs: the project now. What differs from base to mine is what S did and nobody wrote over
 * since (central-join.js joinPlan). Beside the clashes of a joining there are two more, for what others did before `last`:
 *   'worked'   S made it, or put it whole, and somebody else changed something in it: with it that work would go. Unless somebody says so, it stays
 *   'used'     something of others stands on what would go (a joint on a member, a member with a profile). It stays, or goes with what is on it; a profile or a phase that is used can only stay
 *   'list'     a record of plant steel, a phase, a kept connection setting: these lists are sent whole, and here they are taken record by record
 * What S said of the shop, of issued drawings, of other people's files and of versions (ver-rec.js STAY) is left as it is, and said. A frame or rack and the members it makes stay or go together.
 */
import crypto from 'node:crypto';
import { Model } from '../app/model.js';
import { stepsBetween, putSteps } from '../app/live.js';
import { joinPlan, settle, valueAt } from '../app/central-join.js';
import { limited } from '../app/central-rights.js';
import { ownerOf } from '../app/hand-welds.js';
import { listAt, split } from '../app/state-lists.js';
import { STAY } from '../app/ver-rec.js';
import { replay } from '../app/prod-state.js';

export const LIMIT = Object.freeze({ picked: 2000, span: 5000, list: 300, breath: 200 });
/** Lists that are sent whole, and the field that names their records. */
const WHOLE = { plant: 'id', phases: 'n', connTemplates: 'id' }, FORMS = new Set(['plant', 'gens']);
/** What can go together with what stands on it. */
const THINGS = new Set(['members', 'connections', 'footings', 'stairs', 'plant', 'gens', 'bolts', 'welds', 'spotWelds']);
/** Of a member or joint: changes nothing of what others put on it. */
const HARMLESS = new Set(['phase', 'locked', 'name', 'note', 'finish', 'color']), STAYS = new Set([...STAY, 'format', 'version', 'formatVersion']);
const PART = { m: 'members', j: 'connections', s: 'stairs', w: 'plant', f: 'footings' };
const flat = (x) => JSON.stringify(x, (_, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]])) : v)), same = (a, b) => a === b || flat(a ?? null) === flat(b ?? null);
const clone = (x) => JSON.parse(JSON.stringify(x)), pathOf = (op) => (op.o === 'add' || op.o === 'del' ? [...op.path, '#' + op.id] : op.path), cut = (key) => { const i = key.indexOf('/#'); return { list: key.slice(0, i), id: key.slice(i + 2) }; };
const fail = (code, more) => { throw Object.assign(new Error(code), { code, more }); };
const byName = (l, f) => new Map((Array.isArray(l) ? l : []).filter((x) => x && typeof x === 'object').map((x) => [String(x[f]), x]));
/** Which records of a list differ: Map name → [before, after]. */
const records = (a, b, f) => { const A = byName(a, f), B = byName(b, f), out = new Map(); for (const k of new Set([...A.keys(), ...B.keys()])) if (!same(A.get(k), B.get(k))) out.set(k, [A.get(k), B.get(k)]); return out; };
/** The list with these records put in it (undefined: taken out), each new one where `order` has it. */
function withRecords(list, put, f, order) {
  const l = (list || []).filter((x) => !(put.has(String(x[f])) && put.get(String(x[f])) === undefined)).map((x) => put.get(String(x[f])) || x), has = new Set(l.map((x) => String(x[f])));
  for (const [k, x] of put) if (x && !has.has(k)) { const i = (order || []).findIndex((y) => String(y?.[f]) === k); l.splice(i < 0 ? l.length : Math.min(i, l.length), 0, x); }
  return l;
}
export const ranges = (list) => { const out = []; for (const n of [...list].sort((a, b) => a - b)) if (out.length && n === out.at(-1)[1] + 1) out.at(-1)[1] = n; else out.push([n, n]); return out; };
export const inRanges = (l) => { const out = new Set(); for (const r of Array.isArray(l) ? l : []) if (Array.isArray(r) && Number.isSafeInteger(r[0]) && Number.isSafeInteger(r[1]) && r[1] - r[0] < 200000) for (let n = r[0]; n <= r[1]; n++) out.add(n); return out; };

/** What stands on what in a state: Map 'members/#m1' → Set of the things that name it. */
function leaning(live, state) {
  const on = new Map(), put = (to, k) => { if (to !== k) (on.get(to) || on.set(to, new Set()).get(to)).add(k); }, own = new Set((state.profiles || []).map((p) => p.name));
  for (const list of ['connections', 'bolts', 'welds', 'spotWelds', 'stairs', 'plant', 'footings', 'gens']) for (const x of state[list] || []) {
    const me = list + '/#' + x.id; for (const t of live.touched([{ o: 'add', path: [list], id: x.id, v: x }])) if (t.m === 'r') put(t.k.slice(2), me);
    for (const p of list === 'welds' ? x.on || [] : list === 'spotWelds' && x.on ? [x.on] : []) { const id = ownerOf(p), l = PART[id?.[0]]; if (l) put(l + '/#' + id, me); }
    if (own.size) { const said = JSON.stringify(x); for (const n of own) if (said.includes(JSON.stringify(n))) put('profiles/#' + n, me); }
  }
  for (const m of state.members || []) { const me = 'members/#' + m.id; if (m.attach) put('members/#' + m.attach, me); if (own.has(m.profile)) put('profiles/#' + m.profile, me); if (m.gen) { const g = String(m.gen).split(':')[0]; put((g[0] === 'w' ? 'plant' : 'gens') + '/#' + g, me); } }
  for (const list of ['members', 'footings', 'stairs', 'plant', 'gens', 'bolts', 'rc/elements', 'rc/loose']) for (const x of listAt(state, list) || []) put('phases/#' + (x.phase || 1), list + '/#' + x.id);
  return on;
}
/** Everything that stands on it, and on that. */
function above(on, key) { const out = new Set(), go = [key]; while (go.length) for (const k of on.get(go.pop()) || []) if (k !== key && !out.has(k)) { out.add(k); go.push(k); } return out; }

export class TakeBack {
  constructor(room) { this.R = room; }

  // ---- what there is to choose ----
  /** The edits one after another up to now, as far back as they may be taken back. */
  _reach() {
    const { store } = this.R; let list = [], stop = 'gone', next = null;
    for (const b of store.logs().reverse()) {
      const l = store.editsOf(b); if (next !== null && (l.length ? l.at(-1).q + 1 !== next : b + 1 !== next)) break;
      const w = l.findLastIndex((e) => e.whole !== undefined); list = [...l.slice(w + 1), ...list]; next = l[0]?.q ?? b + 1; if (w >= 0) { stop = 'whole'; break; }
      if (list.length > LIMIT.span) { list = list.slice(-LIMIT.span); stop = 'span'; break; } if (next === 1) { stop = ''; break; }
    }
    return { list, stop };
  }
  list(who, { u = '', from = '', to = '', join = false, most = LIMIT.list } = {}) {
    const { list, stop } = this._reach(), every = who.rights.includes('manage') && !limited(who), a = Date.parse(from), b = Date.parse(to), people = new Map(), taken = new Map(), undone = new Set();
    for (const e of [...list].reverse()) if (e.undoes && !undone.has(e.q)) for (const q of inRanges(e.undoes.qs)) { undone.add(q); taken.set(q, { by: e.by, at: e.at }); }   // a taking back that was itself taken back does not count
    const isJoin = (e) => e.c === 0 && !e.undoes; let hit = list.filter((e) => (every || e.u === who.id) && (!join || isJoin(e)) && !(Date.parse(e.at) < a) && !(Date.parse(e.at) > b));
    for (const e of hit) { const p = people.get(e.u) || { u: e.u, name: '', n: 0 }; p.name = e.by; p.n++; people.set(e.u, p); }
    if (u) hit = hit.filter((e) => e.u === u); const more = hit.length > most; if (more) hit = hit.slice(-most);
    const first = list.length ? list[0].at : '', told = hit.length ? this.R.told(list.slice(list.indexOf(hit[0])), new Set(hit.map((e) => e.q)), 3e3) : [];
    return { every, people: [...people.values()].sort((x, y) => x.name.localeCompare(y.name)), more, first, stop, edits: told.map((o, i) => { const e = hit[i]; return { ...o, ...(isJoin(e) ? { join: true } : {}), ...(e.undoes ? { undid: true } : {}), ...(taken.has(e.q) ? { taken: taken.get(e.q) } : {}) }; }).reverse() };
  }

  // ---- the plan ----
  _mayAll(P, who) { return P.own === who.id || (who.rights.includes('manage') && !limited(who)); }
  async plan(qs, who, label = '') {
    const R = this.R, S = new Set((Array.isArray(qs) ? qs : []).filter((q) => Number.isSafeInteger(q) && q > 0)), list = [...S].sort((a, b) => a - b); if (!who.rights.length) fail('right');
    if (!list.length) fail('back-none'); if (list.length > LIMIT.picked) fail('back-many', { n: LIMIT.picked }); const first = list[0], last = list.at(-1); if (last > R.q) fail('back-gone'); if (R.q - first >= LIMIT.span) fail('back-span', { n: LIMIT.span });
    const ev = R.store.since(first - 1); if (!ev || ev[0]?.q !== first) fail('back-gone'); const whole = ev.findLast((e) => e.whole !== undefined); if (whole) fail('back-whole', { at: whole.at });
    const picked = ev.filter((e) => S.has(e.q)), P = { back: true, who: who.id, own: picked.every((e) => e.u === picked[0].u) ? picked[0].u : '', from: first - 1, last, S, picked, at: R.now(), ids: new Map(), map: [] }; if (!this._mayAll(P, who)) fail('back-others');
    const names = [...new Set(picked.map((e) => e.by))]; P.names = names; P.users = [...new Set(picked.map((e) => e.u))]; P.label = String(label).replace('{who}', () => names.slice(0, 5).join(', ')).replace('{n}', () => String(picked.length));
    const start = R.modelAt(first - 1); if (!start) fail('back-gone');
    P.start = Object.fromEntries(Object.keys(WHOLE).map((k) => [k, start.state[k]])); const a = clone(start.state), b = clone(start.state); let t = Date.now();
    for (const e of ev) {   // the history as it was, and without what was chosen: what the others wrote stays written
      if (e.q > last) break; if (!Array.isArray(e.ops)) fail('back-gone');
      const own = S.has(e.q), lists = Object.keys(WHOLE).filter((k) => e.ops.some((op) => op.path?.[0] === k)), was = Object.fromEntries(lists.map((k) => [k, a[k]]));
      putSteps(a, clone(e.ops)); const ops = e.ops.filter((op) => op.path && !lists.includes(op.path[0]) && (!own || STAYS.has(op.path[0]))); if (ops.length) putSteps(b, clone(ops));
      if (!own) for (const k of lists) { const f = WHOLE[k], had = byName(b[k], f), put = new Map([...records(was[k], a[k], f)].filter(([id, [x]]) => !x || had.has(id)).map(([id, [, y]]) => [id, y && clone(y)])); b[k] = withRecords(b[k], put, f, a[k]); }   // a record that is there only because of S is not put back by who changed it
      if (Date.now() - t > LIMIT.breath) { await new Promise((ok) => setTimeout(ok)); t = Date.now(); }   // the others are not held up
    }
    if (R.plans.size > 3) R.plans.delete(R.plans.keys().next().value);
    // the model as a file gives it back, so that what only the reader adds is no difference; what S did is worked out before that
    const steps = stepsBetween(a, b).filter((op) => !Object.hasOwn(WHOLE, op.path[0]) && !STAYS.has(op.path[0])), m0 = new Model(); start.state = a; m0.load(start.toJSON()); P.base = clone(m0.state);
    P.mine = new Model(); P.mine.state = putSteps(clone(P.base), clone(steps)); P.recs = Object.fromEntries(Object.keys(WHOLE).map((k) => [k, records(a[k], b[k], WHOLE[k])]).filter(([, r]) => r.size)); P.order = Object.fromEntries(Object.keys(P.recs).map((k) => [k, b[k]]));
    P.moved = new Set(steps.filter((op) => op.o === 'ord').map((op) => op.path.join('/')));
    const id = crypto.randomBytes(8).toString('hex'); R.plans.set(id, P); return { id, ...R.look(id, {}, who) };
  }

  /** Who wrote what, from the first edit of S to now. */
  _trace(P) {
    const own = new Map(), stays = new Map(), inside = new Map(), after = new Map(), firstOf = new Map(), things = new Set(); let left = 0; const lists = { ...P.start };
    for (const e of this.R.store.since(P.from) || []) {
      const S = P.S.has(e.q), quiet = !!e.undoes, w = { by: e.by, u: e.u, q: e.q, quiet }; let ops = e.ops || [];
      if (ops.some((op) => Object.hasOwn(WHOLE, op.path?.[0]))) ops = ops.flatMap((op) => { const k = op.path?.[0]; if (!Object.hasOwn(WHOLE, k)) return [op]; const now = op.x ? [] : op.v, r = records(lists[k], now, WHOLE[k]); lists[k] = now; return [...r].map(([id, [x, y]]) => ({ o: !y ? 'del' : x ? 'rec' : 'add', path: [k], id, v: y })); });
      for (const op of ops) {
        if (!op.path || op.o === 'ord') continue; if (STAYS.has(op.path[0])) { if (S) left++; continue; }
        const rec = op.o === 'rec', path = rec ? [...op.path, '#' + op.id] : pathOf(op), key = path.join('/'), at = split(path), thing = at.id ? at.list + '/#' + at.id : '';
        if (S) { things.add(thing || key); own.set(key, { o: op.o, path, q: e.q, made: own.get(key)?.made || op.o === 'add' }); stays.delete(key); inside.delete(key); if (thing && !firstOf.has(thing)) firstOf.set(thing, e.q); continue; }
        if (thing) after.set(thing, w);
        const o = own.get(key); if (o && !(rec && o.made)) { own.delete(key); if (!quiet) stays.set(key, { ...w, path }); }
        if (!quiet) for (let i = rec ? path.length : 1; i < (rec ? path.length + 1 : path.length); i++) { const k = path.slice(0, i).join('/'), p = own.get(k); if (p && p.o !== 'del' && e.q <= P.last) { const l = inside.get(k) || inside.set(k, []).get(k); if (l.length < 20) l.push({ by: e.by, field: path.slice(i).filter((s) => s[0] !== '#').join('.') }); } }
        if (op.o === 'put' && !at.id) for (const k of own.keys()) if (k.startsWith(key + '/')) { const p = own.get(k); own.delete(k); if (!quiet) stays.set(k, { ...w, path: p.path }); }
      }
    }
    for (const p of own.values()) { const at = split(p.path); if (p.o !== 'put' || !at.id || own.get(at.list + '/#' + at.id)?.o === 'add') continue; const thing = at.list + '/#' + at.id; if (valueAt(P.base, [...at.list.split('/'), '#' + at.id]) === undefined && after.get(thing) && !after.get(thing).quiet) stays.set(thing, { ...after.get(thing), path: [...at.list.split('/'), '#' + at.id], gone: true }); }
    return { stays, inside, after, firstOf, left, things: things.size };
  }

  work(P, take, who) {
    const R = this.R; if (!this._mayAll(P, who)) fail('back-others');
    if (P.now?.q !== R.q) { const m = new Model(); m.load(R.model.toJSON()); P.now = { q: R.q, state: m.state, T: this._trace(P) }; P.now.plan = joinPlan(P.base, P.mine.state, m.state); }
    const { state: theirs, T, plan: raw } = P.now, get = (s, key) => { const { list, id } = cut(key); return Object.hasOwn(WHOLE, list) ? byName(s[list], WHOLE[list]).get(id) : valueAt(s, [...list.split('/'), '#' + id]); };
    const whatOf = (key) => { const { list, id } = cut(key); return { list, id, ...(list === 'phases' ? { name: [id, get(theirs, key)?.name || get(P.base, key)?.name].filter(Boolean).join(' ') } : {}) }; };
    let groups = raw.groups.map((g) => ({ key: g.key, ops: [...g.ops] })), clashes = raw.clashes.map((c) => ({ ...c }));
    // what S made and others worked on since
    for (const g of groups) g.ops = g.ops.filter((op) => { const path = pathOf(op), key = path.join('/'), w = op.o !== 'add' && T.inside.get(key); if (!w) return true; const at = split(path); clashes.push({ id: 'worked:' + key, why: 'worked', what: { list: at.list, id: at.id }, field: at.rest.filter((s) => s[0] !== '#').join('.'), by: [...new Set(w.map((x) => x.by))].join(', '), did: [...new Set(w.map((x) => x.field).filter(Boolean))].slice(0, 6).map((field) => ({ field })), ops: [op], mine: null, theirs: null }); return false; });
    // the lists that are sent whole, record by record
    const recs = new Map();
    for (const [k, r] of Object.entries(P.recs)) { const base = byName(P.base[k], WHOLE[k]), now = byName(theirs[k], WHOLE[k]); for (const [id, [, m]] of r) { const key = k + '/#' + id, t = now.get(id), b = base.get(id), w = T.inside.get(key); if (same(t, m)) continue; if (same(t, b) && !w) recs.set(key, m); else clashes.push({ id: 'list:' + key, why: 'list', what: whatOf(key), field: '', by: w ? [...new Set(w.map((x) => x.by))].join(', ') : T.after.get(key)?.by || '', del: m === undefined, gone: t === undefined, rec: [key, m], ops: [], mine: null, theirs: null }); } }
    // a frame or a rack and the members it makes
    const formOf = (id) => String([theirs, P.base, P.mine.state].map((s) => get(s, 'members/#' + id)?.gen).find(Boolean) || '').split(':')[0], asked = new Map(); for (const c of clashes) if (FORMS.has(c.what.list) && c.what.id && !asked.has(c.what.id)) asked.set(c.what.id, c);
    if (asked.size) for (const g of groups) if (g.key.startsWith('members/#')) { const c = asked.get(formOf(cut(g.key).id)); if (c) { (c.also ||= []).push(...g.ops); c.what.n = (c.what.n || 0) + 1; g.ops = []; } }
    groups = groups.filter((g) => g.ops.length);
    const say = (c) => (take[c.id] === 'mine' ? 'mine' : 'theirs'), chosen = clashes.filter((c) => say(c) === 'mine'); for (const c of chosen) { if (c.rec) recs.set(...c.rec); const ops = [...c.ops, ...(c.also || [])]; if (ops.length) groups.push({ key: 'clash:' + c.id, ops }); }
    // what would go and is stood on by what stays
    const gone = new Map(), extra = []; for (const g of groups) for (const op of g.ops) if (op.o === 'del' && split(op.path, op.id).rest.length === 0 && !g.ops.some((o) => o.o === 'add' && o.id === op.id)) gone.set(op.path.join('/') + '/#' + op.id, g); for (const [k, x] of recs) if (x === undefined) gone.set(k, null);
    const listOps = () => Object.keys(WHOLE).map((k) => { const put = new Map([...recs].filter(([key]) => cut(key).list === k).map(([key, x]) => [cut(key).id, x])); if (!put.size) return null; const v = withRecords(theirs[k], put, WHOLE[k], P.order[k]); return same(v, theirs[k] || []) ? null : { o: 'put', path: [k], ...(v.length || P.base[k] !== undefined ? { v } : { x: 1 }) }; }).filter(Boolean);
    let on = null; const index = () => { if (on) return on; const s = clone(theirs), ops = groups.flatMap((g) => g.ops).filter((op) => !(op.o === 'del' && split(op.path, op.id).rest.length === 0)); putSteps(s, clone(ops)); on = leaning(R.live, s); on.state = s; return on; };
    const used = new Map(), stay = (key) => { const g = gone.get(key); gone.delete(key); recs.delete(key); if (g) g.ops = g.ops.filter((op) => !(op.o === 'del' && op.path.join('/') + '/#' + op.id === key)); };
    for (let go = gone.size > 0; go;) { go = false; for (const key of [...gone.keys()]) {
      const g = gone.get(key), by = gone.has(key) ? [...index().get(key) || []].filter((k) => !gone.has(k)) : []; if (!by.length) continue; go = true;
      const on = above(index(), key), all = [...on].filter((k) => !gone.has(k)), { list, id } = cut(key), form = FORMS.has(list), can = THINGS.has(list) && all.every((k) => THINGS.has(cut(k).list) && cut(k).list !== 'plant') ? ['theirs', 'mine'] : ['theirs'];
      const c = { id: 'used:' + key, why: 'used', what: whatOf(key), field: '', by: [...new Set(all.map((k) => T.after.get(k)?.by).filter(Boolean))].slice(0, 5).join(', '), on: all, ops: [], can, mine: null, theirs: null }; used.set(key, c);
      if (can.length < 2 || take[c.id] !== 'mine') { stay(key); if (form) for (const k of on) if (gone.has(k)) stay(k); continue; }   // a rack stays with all that S put in it: half of one is no rack
      const ops = all.map((k) => ({ o: 'del', path: cut(k).list.split('/'), id: cut(k).id })); if (g) { stay(key); ops.push({ o: 'del', path: list.split('/'), id }); }
      for (const k of [key, ...all]) gone.set(k, null); extra.push({ key: 'clash:' + c.id, ops, form: g ? '' : key });
    } }
    clashes.push(...used.values()); const lists = listOps(); for (const op of lists) { const with1 = extra.filter((x) => x.form && cut(x.form).list === op.path[0]); groups.push({ key: op.path[0] + '/', ops: [...with1.flatMap((x) => x.ops), op] }); for (const x of with1) x.ops = []; }
    groups = [...groups, ...extra].filter((g) => g.ops.length);
    const s = settle(groups, (ops) => { try { return R._decide(null, clone(ops), [], 0, who); } catch { return { code: 'invalid' }; } });
    if (s.refused.some((r) => r.why?.code === 'invalid')) this._lacks(s, groups, theirs);
    for (const c of clashes) { c.can ||= ['theirs', 'mine']; c.take = c.can.includes('mine') ? say(c) : 'theirs'; }
    return { P, plan: { groups, clashes, same: raw.same, names: raw.names }, s, numbers: [], undo: this._told(P, T, s.ops, theirs, index, gone) };
  }
  /** Of what does not fit: is it because what it stood on is no longer there? */
  _lacks(s, groups, theirs) {
    const after = putSteps(clone(theirs), clone(s.ops)), by = new Map(groups.map((g) => [g.key, g]));
    for (const r of s.refused) if (r.why?.code === 'invalid') for (const t of this.R.live.touched(by.get(r.key)?.ops || [])) if (t.m === 'r' && valueAt(after, t.k.slice(2).split('/')) === undefined) { r.why = { code: 'needs', key: t.k.slice(2) }; break; }
  }
  /** What a person has to know before he says yes. */
  _told(P, T, ops, theirs, index, gone) {
    const beside = [], seen = new Set(), pieces = new Set(), HAS = 200;
    for (const op of ops) {
      if (!op.path) continue; const at = split(op.path, op.o === 'add' || op.o === 'del' ? op.id : undefined); if (!at.id) continue; const key = at.list + '/#' + at.id; if (at.list === 'members') pieces.add(at.id);
      if ((op.o === 'add' || op.o === 'del') && !at.rest.length && op.path.length === at.list.split('/').length || HARMLESS.has(at.rest[0]) || !(THINGS.has(at.list) || at.list === 'profiles' || at.list === 'ownConns')) continue;
      for (const k of index().get(key) || []) { const w = T.after.get(k); if (!w || w.quiet || w.q < (T.firstOf.get(key) || 0) || gone.has(k) || cut(k).list === 'phases') continue; const id = key + '\0' + k; if (seen.has(id)) continue; seen.add(id); beside.push({ key: k, on: key, by: w.by }); }
    }
    const done = theirs.prodLog?.length ? replay(theirs.prodLog) : null, drawn = (theirs.issues || []).filter((x) => Object.keys(x.parts || {}).some((k) => pieces.has(ownerOf(k.slice(k.indexOf(':') + 1))))).length;
    return { picked: P.picked.length, who: P.names.slice(0, 10), from: P.picked[0].at, to: P.picked.at(-1).at, left: T.left, order: P.moved.size, stays: [...T.stays].slice(0, HAS).map(([, w]) => ({ path: w.path, by: w.by, gone: !!w.gone })), staysN: T.stays.size, beside: beside.slice(0, HAS), besideN: beside.length, made: done ? [...pieces].filter((id) => done.get(id)?.st.size).length : 0, drawn };
  }

  /** What the journal says of it: the edits, and of each joined copy which of its steps are still in the project ([from, to] of their places). */
  note(P, ops) {
    const R = this.R, after = putSteps(clone(R.model.state), clone(ops)), join = {}, touched = new Set(ops.filter((op) => op.path && op.o !== 'ord').map((op) => pathOf(op).join('/'))), un = R.store.undone(R.store.since(P.from) || []);
    const hit = (path) => { for (let i = 1; i <= path.length; i++) if (touched.has(path.slice(0, i).join('/'))) return true; const k = path.join('/') + '/'; for (const t of touched) if (t.startsWith(k)) return true; return false; };
    const holds = (op, path) => { const v = Object.hasOwn(WHOLE, op.path[0]) ? after[op.path[0]] : valueAt(after, path); return op.o === 'add' ? v !== undefined : op.o === 'del' ? v === undefined : same(v, op.x ? null : op.v); };
    for (const J of new Set(P.picked.flatMap((e) => (e.undoes ? Object.keys(e.undoes.join || {}).map(Number) : e.c === 0 ? [e.q] : [])))) {
      const all = R.store.opsOfJoin(J); if (!all) continue; const had = un.has(J) ? inRanges(un.get(J)) : null;
      join[J] = ranges(all.map((op, i) => i).filter((i) => { const op = all[i]; if (!op.path || op.o === 'ord') return false; const path = pathOf(op), is = holds(op, path); return !had || had.has(i) ? is || !hit(path) : is; }));
    }
    return { qs: ranges(P.S), u: P.users, ...(Object.keys(join).length ? { join } : {}) };
  }
}
