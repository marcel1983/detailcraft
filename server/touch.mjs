/* SPDX-License-Identifier: Apache-2.0 */
/**
 * touch.mjs — what an edit does to the pieces others have reserved (app/reserve.js), so that their owners are asked before it goes in (asks.mjs). Two ways to touch one: the edit writes the piece or something on it (heldAsker), or it
 * changes a neighbor, a joint, a section or a joint's definition so that what is made on the reserved piece comes out otherwise: its length, holes, cuts, the plates welded to it, its welds. That is not guessed: the pieces round what
 * changed are built before and after (app/build.js) and the reserved ones compared. A bolt that gets longer through the neighbor is not made on the piece. What cannot be told for sure counts as touched.
 *
 *   const T = new Touch(room)
 *   T.why(who, ops, now, after) → null, or why it does not go in now: { code: 'reserved', by, until, rs, what, near: true when it is only what is made on it }
 *   T.of(who, ops, now, after) → { list: [{ r, keys: [key ..], print, on: [{ key, gone: [item], come: [item], unsure? }] }], most: the first of them as `why` says it }       r: of reserve.js. One entry for each reservation touched
 *        print: a short sum of all it does to those pieces; another one means that it does something else to them now
 *   T.sort(who, groups, now, after) → [{ g, key, why }]       those of many changes that alter what is made on a reserved piece (a copy that is joined); the direct ones are said by Reserve.sort before
 *   made(now, after, ops, held, { most, ms, clock }) → { on: Map key → { gone, come, unsure }, from: Map key → Set of nodes }      held(key) → is it to be compared       the core, for tests: nothing of rooms or people in it
 *   lines(on) → [{ k: 'hole' | 'plate' | 'cut' | 'weld' | 'form' | 'unsure', a, b, … }]       the same in few words: how many before and after
 */
import crypto from 'node:crypto';
import { build } from '../app/build.js';
import { heldAsker, keyOf, mayTouch } from '../app/reserve.js';
import { askMany, calledAs } from '../app/central-rights.js';
import { listedMembers, mapExtra } from '../app/conn-kinds.js';
import { split, listAt } from '../app/state-lists.js';

/** Of a member: changes nothing that is made on another piece. */
const QUIET = new Set(['name', 'locked', 'note', 'color', 'finish']);
const CHUNK = 120, MARGIN = 400, MOST = 1200, MS = 6000;   // members changed that are looked at together; mm round a piece in which another may be cut to it; members built at once; for all of one edit
const OUT = new Set(['id', 'name', 'role', 'ifc', 'weight', 'member', 'conn', 'where', 'whereKey', 'ref', 'area', 'mass', 'massFrom', 'label', 'source', 'stair']);
const text = (v) => JSON.stringify(v, (k, x) => (OUT.has(k) ? undefined : typeof x === 'number' ? Math.round(x * 1e4) / 1e4 + 0 : x)), sum = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 24);
const same = (a, b) => a === b || JSON.stringify(a ?? null) === JSON.stringify(b ?? null), code = (s) => s.analysis?.design?.code || '';

/** What hangs together in a state: who names whom, and where each member is. */
class Web {
  constructor(state) {
    this.state = state; this.on = new Map(); this.links = []; const put = (n, l) => (this.on.get(n) || this.on.set(n, []).get(n)).push(l), link = (kind, x, nodes) => { const l = { kind, x, nodes: [...new Set(nodes)] }; this.links.push(l); for (const n of l.nodes) put(n, l); };
    const conns = new Map((state.connections || []).map((c) => [c.id, c]));
    for (const c of conns.values()) {
      const nodes = listedMembers(c).map((id) => 'm' + id);
      if (c.extra) try { mapExtra(c, { member: (id) => { nodes.push('m' + id); return id; }, footing: (id) => { nodes.push('f' + id); return id; }, conn: (id) => { const o = conns.get(id); if (o) nodes.push(...listedMembers(o).map((q) => 'm' + q)); return id; } }); } catch { /* it is read by those it lists */ }
      link('c', c, nodes);
    }
    for (const m of state.members || []) if (m.attach) link('a', m, ['m' + m.id, 'm' + m.attach]);
    for (const s of state.stairs || []) { const feet = (s.gen?.feet || []).map((f) => f?.on).filter((x) => typeof x === 'string'); if (feet.length) link('s', s, ['s' + s.id, ...feet.map((id) => 'm' + id)]); }
    this.box = (state.members || []).filter((m) => Array.isArray(m.start) && Array.isArray(m.end)).map((m) => ({ n: 'm' + m.id, a: [0, 1, 2].map((i) => Math.min(m.start[i], m.end[i]) - MARGIN), b: [0, 1, 2].map((i) => Math.max(m.start[i], m.end[i]) + MARGIN), long: m }));
    this.at = new Map(this.box.map((q) => [q.n, q])); this.known = new Set([...(state.members || []).map((m) => 'm' + m.id), ...(state.footings || []).map((f) => 'f' + f.id), ...(state.stairs || []).map((s) => 's' + s.id)]);
  }
  round(nodes) { const out = new Set(); for (const n of nodes) for (const l of this.on.get(n) || []) for (const o of l.nodes) out.add(o); return out; }
  near(nodes) { const out = new Set(), l = [...nodes].map((n) => this.at.get(n)).filter(Boolean); if (l.length) for (const q of this.box) if (l.some((p) => p !== q && [0, 1, 2].every((i) => p.a[i] <= q.b[i] && q.a[i] <= p.b[i]) && apart(p.long, q.long) < MARGIN * 2)) out.add(q.n); return out; }
}
/** How far two lines in space are from each other; near enough for asking who may be cut to whom. */
function apart(p, q) {
  const s = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], u = s(p.end, p.start), v = s(q.end, q.start), w = s(p.start, q.start), a = dot(u, u) || 1, b = dot(u, v), c = dot(v, v) || 1, d = dot(u, w), e = dot(v, w), D = a * c - b * b, hold = (x) => Math.max(0, Math.min(1, x));
  let x = D > 1e-6 * a * c ? hold((b * e - c * d) / D) : 0; const y = hold((b * x + e) / c); x = hold((b * y - d) / a); return Math.hypot(...w.map((k, i) => k + x * u[i] - y * v[i]));
}

/** The nodes an edit changes: by the things it writes, in both states. */
function started(now, after, ops) {
  const out = new Set(), conn = (id) => { for (const s of [now, after]) { const c = (s.connections || []).find((x) => x.id === id); if (c) for (const n of listedMembers(c)) out.add('m' + n); } }, by = (list) => (s) => new Map((listAt(s, list) || []).map((x) => [String(x?.id ?? x?.name), x]));
  const whole = (list) => { const [a, b] = [now, after].map(by(list)); return [...new Set([...a.keys(), ...b.keys()])].filter((k) => !same(a.get(k), b.get(k))); }, note = (list, id) => { if (list === 'members') out.add('m' + id); else if (list === 'footings') out.add('f' + id); else if (list === 'stairs') out.add('s' + id); else if (list === 'connections') conn(id); };
  const all = (s, f) => { for (const m of s.members || []) if (f(m)) out.add('m' + m.id); };
  for (const op of ops) {
    if (!op.path || op.o === 'ord') continue; const { list, id, rest } = split(op.path, op.o === 'add' || op.o === 'del' ? op.id : undefined);
    if (list === 'members' && id && QUIET.has(rest[0])) continue;
    if (['members', 'footings', 'stairs', 'connections'].includes(list)) { if (id) note(list, id); else for (const k of whole(list)) note(list, k); }
    else if (list === 'profiles') { const [a, b] = [now, after].map(by('profiles')); for (const n of id ? [id] : whole('profiles')) if (!same(a.get(n), b.get(n))) for (const s of [now, after]) all(s, (m) => m.profile === n); }
    else if (list === 'ownConns') { for (const n of id ? [id] : whole('ownConns')) for (const s of [now, after]) for (const c of s.connections || []) if (c.extra?.own === n) for (const k of listedMembers(c)) out.add('m' + k); }
    else if (list.split('/')[0] === 'analysis' && code(now) !== code(after)) all(after, () => true);
  }
  return out;
}

const KEY = { m: 'members', f: 'footings' }, keyFor = (n) => (KEY[n[0]] ? keyOf(KEY[n[0]], n.slice(1)) : ''), nodeOf = (k) => (k.startsWith('members/#') ? 'm' + k.slice(9) : k.startsWith('footings/#') ? 'f' + k.slice(10) : '');
/** The part of a state with these pieces and all that is between them. */
function piece(web, nodes) {
  const s = web.state, has = (n) => nodes.has(n), links = web.links.filter((l) => l.nodes.every((n) => has(n) || !web.known.has(n)) && l.nodes.some(has)), ids = new Set(links.filter((l) => l.kind === 'c').map((l) => l.x.id));
  const own = (w) => (Array.isArray(w.on) ? w.on : []).every((p) => { const id = String(p).split('.')[0]; return has('m' + id) || ids.has(id); });
  return { ...s, members: s.members.filter((m) => has('m' + m.id)), connections: (s.connections || []).filter((c) => ids.has(c.id)), footings: (s.footings || []).filter((f) => has('f' + f.id)), stairs: (s.stairs || []).filter((q) => has('s' + q.id)), welds: (s.welds || []).filter(own), bolts: [], plant: [], gens: [], rc: undefined, spotWelds: [] };
}
/** What is made on each of these pieces: Map key → [item]. An item: { k, s: its text, … what is said of it }. */
function madeOn(built, keys) {
  const out = new Map([...keys].map((k) => [k, []])), put = (k, x) => out.get(k)?.push(x), root = new Map();
  const of = (id, n = 0) => { if (root.has(id)) return root.get(id); const p = built.byId.get(id), r = !p || n > 8 ? '' : p.member ? 'members/#' + p.member : p.attachTo ? of(p.attachTo, n + 1) : ''; root.set(id, r); return r; };
  for (const p of built.parts) {
    const k = of(p.id); if (!out.has(k)) continue; const { holes = [], cuts = [], ...rest } = p;
    if (p.member) { put(k, { k: 'form', s: text(rest), len: Math.round(p.length || 0) }); for (const h of holes) { const { id, ...q } = h; put(k, { k: 'hole', s: text(q), face: String(h.face || ''), d: h.d }); } for (const c of cuts) put(k, { k: 'cut', s: text(c) }); }
    else put(k, { k: 'plate', s: text(p), size: `${String(p.profileName || '').slice(0, 40)}${p.length ? ' × ' + Math.round(p.length) : ''}`, n: holes.length });
  }
  for (const w of built.welds || []) for (const k of new Set((w.between || []).map((id) => of(id)))) put(k, { k: 'weld', s: text({ ...w, between: undefined }) });
  for (const f of built.footings || []) if (out.has('footings/#' + f.id)) put('footings/#' + f.id, { k: 'form', s: text(f) });
  return out;
}
/** What is in one list and not in the other, each as often as it is there. */
const less = (a, b) => { const n = new Map(); for (const x of b) n.set(x.k + x.s, (n.get(x.k + x.s) || 0) + 1); return a.filter((x) => { const k = x.k + x.s, c = n.get(k) || 0; if (c) n.set(k, c - 1); return !c; }); };

export function made(now, after, ops, held, { most = MOST, ms = MS, clock = () => performance.now() } = {}) {
  const on = new Map(), from = new Map(), start = started(now, after, ops); if (!start.size) return { on, from };
  const A = new Web(now), B = new Web(after), t0 = clock(), first = [...start], both = (f) => new Set([...f(A), ...f(B)]);
  for (let i = 0; i < first.length; i += CHUNK) {
    const go = new Set(first.slice(i, i + CHUNK)), near = both((w) => w.near(go)), side = both((w) => w.round(go)), look = new Set([...go, ...side, ...near]), keys = new Set([...look].map(keyFor).filter((k) => k && held(k))); if (!keys.size) continue;
    const beside = new Map(), about = (g) => beside.get(g) || beside.set(g, both((w) => new Set([...w.round([g]), ...w.near([g])]))).get(g);
    const ring = both((w) => w.round(look)), nodes = new Set([...look, ...ring]), hit = (k, x) => { const had = on.get(k); on.set(k, had ? { gone: had.gone.length ? had.gone : x.gone, come: had.come.length ? had.come : x.come, ...(had.unsure || x.unsure ? { unsure: true } : {}) } : x); const n = nodeOf(k), s = from.get(k) || from.set(k, new Set()).get(k); for (const g of go) if (g === n || about(g).has(n)) s.add(g); };
    if (nodes.size > most || clock() - t0 > ms) { for (const k of keys) hit(k, { gone: [], come: [], unsure: true }); continue; }
    try { const [a, b] = [A, B].map((w) => madeOn(build(piece(w, nodes)), keys)); for (const k of keys) { const gone = less(a.get(k), b.get(k)), come = less(b.get(k), a.get(k)); if (gone.length || come.length) hit(k, { gone, come }); } }
    catch { for (const k of keys) hit(k, { gone: [], come: [], unsure: true }); }
  }
  return { on, from };
}

export function lines(x) {
  if (x.unsure) return [{ k: 'unsure' }]; const out = [], n = (l, k) => l.filter((q) => q.k === k).length, by = (f) => { const m = new Map(); for (const [i, l] of [x.gone, x.come].entries()) for (const q of l) { const k = f(q); if (k !== null) { const e = m.get(k) || m.set(k, { q, a: 0, b: 0 }).get(k); e[i ? 'b' : 'a']++; } } return [...m.values()]; };
  for (const { q, a, b } of by((h) => (h.k === 'hole' ? h.face + '|' + h.d : null))) out.push({ k: 'hole', face: q.face, d: q.d, a, b });
  for (const { q, a, b } of by((p) => (p.k === 'plate' ? p.size : null))) out.push({ k: 'plate', size: q.size, a, b });
  for (const k of ['cut', 'weld']) if (n(x.gone, k) || n(x.come, k)) out.push({ k, a: n(x.gone, k), b: n(x.come, k) });
  const a = x.gone.find((q) => q.k === 'form'), b = x.come.find((q) => q.k === 'form'); if (a || b) out.push({ k: 'form', ...(a?.len && b?.len && a.len !== b.len ? { from: a.len, to: b.len } : {}), ...(!a ? { fresh: true } : !b ? { gone: true } : {}) });
  return out.slice(0, 20);
}

export class Touch {
  constructor(room) { this.R = room; }
  get held() { return this.R.reserve.held; }
  _others(who) { const t = this.R.now(), H = this.held; return (k) => { const r = H.of(k, t); return !!r && !mayTouch(r, who.id); }; }
  why(who, ops, now, after) {
    const t = this.R.now(); if (!this.held.others(who.id, t)) return null; const { on } = made(now, after, ops, this._others(who)), k = on.keys().next().value; return k ? this._says(k, now, after) : null;
  }
  _says(k, now, after) { const r = this.held.of(k, this.R.now()), [list, id] = k.split('/#'), at = (s) => (listAt(s, list) || []).find((x) => x.id === id), x = at(now), y = x || at(after); return { code: 'reserved', by: r.by, until: r.until, rs: r.id, what: y ? calledAs(x ? now : after, list, y) : { list, id }, near: true }; }
  of(who, ops, now, after) {
    const t = this.R.now(), H = this.held, by = new Map(), put = (k, x = null) => { const r = H.of(k, t); if (!r || mayTouch(r, who.id)) return; const e = by.get(r.id) || by.set(r.id, { r, keys: new Set(), on: [], own: [] }).get(r.id); e.keys.add(k); if (x) e.on.push({ key: k, ...x }); return e; };
    if (!H.others(who.id, t)) return { list: [], most: null };
    const most = askMany(() => { heldAsker(H, who.id, now, after, t, (r, k, x) => put(k)?.own.push(x))(ops); return heldAsker(H, who.id, now, after, t)(ops); }), { on } = made(now, after, ops, this._others(who)); for (const [k, x] of on) put(k, x);
    const things = (l) => [...new Set(l)].sort().map((key) => { const [list, id] = key.split('/#'), [a, b] = [now, after].map((s) => (listAt(s, list) || []).find((x) => x.id === id)), k = a && b ? Object.keys({ ...a, ...b }).filter((f) => !same(a[f], b[f])) : null; return [key, k ? k.sort().map((f) => [f, a[f] ?? null, b[f] ?? null]) : [a ?? null, b ?? null]]; });
    const list = [...by.values()].map((e) => ({ r: e.r, keys: [...e.keys].sort(), on: e.on, print: sum(JSON.stringify([e.r.u, [...e.keys].sort(), things(e.own), e.on.map((x) => [x.key, x.gone.map((q) => q.k + q.s).sort(), x.come.map((q) => q.k + q.s).sort(), ...(x.unsure ? [this._round(ops, now, after)] : [])]).sort((a, b) => (a[0] < b[0] ? -1 : 1))])) }));
    return { list, most: most || (on.size ? this._says([...on.keys()].find((k) => H.of(k, t)), now, after) : null) };
  }
  /** When it cannot be told what it does: all that is near what it changes, so that another model than the one the owner was shown is seen. */
  _round(ops, now, after) { return [now, after].map((s) => { const w = new Web(s), go = started(now, after, ops), l = new Set([...go, ...w.round(go)]); return sum(JSON.stringify([s.members.filter((m) => l.has('m' + m.id)), (s.connections || []).filter((c) => listedMembers(c).some((id) => l.has('m' + id)))])); }); }
  sort(who, groups, now, after) {
    const { on, from } = made(now, after, groups.flatMap((g) => g.ops), this._others(who)); if (!on.size) return []; const bad = new Map(); for (const [k, s] of from) for (const n of s) if (!bad.has(n)) bad.set(n, k);
    return groups.flatMap((g) => { const n = [...started(now, after, g.ops)].find((x) => bad.has(x)); return n ? [{ g, key: g.key, why: this._says(bad.get(n), now, after) }] : []; });
  }
}
