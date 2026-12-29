/* SPDX-License-Identifier: Apache-2.0 */
/**
 * touch.mjs — what an edit does to the pieces others have reserved (app/reserve.js), so that their owners are asked before it goes in (asks.mjs). Two ways to touch one: the edit writes the piece or something on it (heldAsker), or it
 * changes a neighbor, a joint, a section or a joint's definition so that what is made on the reserved piece comes out otherwise: its length, holes, cuts, the plates welded to it, its welds. That is not guessed: the pieces round what
 * changed are built before and after (app/build.js) and the reserved ones compared. A bolt that gets longer through the neighbor is not made on the piece. What cannot be told for sure counts as touched.
 *
 *   const T = new Touch(room)
 *   T.why(who, ops, now, after) → null, or why it does not go in now: { code: 'reserved', by, until, rs, what, near: true when it is only what is made on it }
 *   T.of(who, ops, now, after, limit) → { list: [{ r, keys: [key ..], print, on: [{ key, gone: [item], come: [item], unsure?, bolts? }] }], from, most: the first of them as `why` says it }       r: of reserve.js. One entry for each reservation touched
 *        print: a short sum of all it does to those pieces; another one means that it does something else to them now. limit: as of `made`
 *   T.owners(who, sets, from, now, after) → [Set of users]      whose pieces each of these edits, done together, touches; one too many rather than one too few
 *   T.sort(who, groups, now, after) → [{ g, key, why }]       those of many changes that alter what is made on a reserved piece (a copy that is joined); the direct ones are said by Reserve.sort before
 *   made(now, after, ops, held, { most, ms, all, chunk, clock }) → { on: Map key → { gone, come, unsure }, from: Map key → Set of nodes }      held(key) → is it to be compared. ms, all: the time, or how many members, for all of it. chunk: changed members that are looked at together; more of them are halved when there is too much round them       the core, for tests: nothing of rooms or people in it
 *   lines(on)      the same in few facts (made-lines.mjs)
 */
import crypto from 'node:crypto';
import { build } from '../app/build.js';
import { heldAsker, keyOf, mayTouch } from '../app/reserve.js';
import { askMany, calledAs } from '../app/central-rights.js';
import { listedMembers, mapExtra } from '../app/conn-kinds.js';
import { split, listAt } from '../app/state-lists.js';
import { lines } from './made-lines.mjs';
export { lines };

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
  return { ...s, members: s.members.filter((m) => has('m' + m.id)), connections: (s.connections || []).filter((c) => ids.has(c.id)), footings: (s.footings || []).filter((f) => has('f' + f.id)), stairs: (s.stairs || []).filter((q) => has('s' + q.id)), welds: (s.welds || []).filter(own), bolts: [], plant: [], gens: [], rc: undefined, spotWelds: [], edgeWelds: [], dappedEnds: [], corbels: [] };
}
const name = (v) => String(v ?? '').slice(0, 40), tally = (l, f) => { const m = new Map(); for (const x of l) { const v = f(x), k = JSON.stringify(v), e = m.get(k) || m.set(k, [0, ...v]).get(k); e[0]++; } return [...m.values()].sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1)).slice(0, 12); };
/** What is made on each of these pieces, and the bolts of its joints: Map key → [item]. An item: { k, s: its text, … what is said of it }. */
function madeOn(built, keys, conns) {
  const out = new Map([...keys].map((k) => [k, []])), put = (k, x) => out.get(k)?.push(x), root = new Map();
  const of = (id, n = 0) => { if (root.has(id)) return root.get(id); const p = built.byId.get(id), r = !p || n > 8 ? '' : p.member ? 'members/#' + p.member : p.attachTo ? of(p.attachTo, n + 1) : ''; root.set(id, r); return r; };
  for (const p of built.parts) {
    const k = of(p.id); if (!out.has(k)) continue; const { holes = [], cuts = [], ...rest } = p;
    if (p.member) { const { profile, profileName, material, length, start, end, frame, voff, setback, position, rotation, ...more } = rest; put(k, { k: 'form', s: text(rest), len: Math.round(length || 0), prof: name(profileName), mat: name(material), place: text([start, end, frame, voff, setback, position, rotation]), shape: text(more) }); for (const h of holes) { const { id, ...q } = h; put(k, { k: 'hole', s: text(q), face: String(h.face || ''), d: h.d, x: h.x }); } for (const c of cuts) put(k, { k: 'cut', s: text(c), where: [c.kind, c.end, c.side, c.edge].map((v) => v || '').join('|'), size: [c.length, c.depth].filter(Number.isFinite).map((v) => Math.round(v * 10) / 10) }); }
    else put(k, { k: 'plate', s: text(p), id: p.id, size: `${name(p.profileName)}${p.length ? ' × ' + Math.round(p.length) : ''}`, mat: name(p.material), holes: tally(holes, (h) => [h.d]), at: p.start });
  }
  for (const w of built.welds || []) for (const k of new Set((w.between || []).map((id) => of(id)))) put(k, { k: 'weld', s: text({ ...w, between: undefined }), conn: w.conn || '', where: String(w.whereKey || ''), kind: String(w.kind || ''), size: w.size ?? null, len: Math.round(w.length || 0) });
  for (const f of built.footings || []) if (out.has('footings/#' + f.id)) put('footings/#' + f.id, { k: 'form', s: text(f), shape: text(f) });
  const on = new Map(); for (const c of conns) for (const id of listedMembers(c)) (on.get(c.id) || on.set(c.id, []).get(c.id)).push('members/#' + id); const through = new Map(); for (const b of built.bolts || []) for (const k of on.get(b.conn) || []) if (out.has(k)) (through.get(k) || through.set(k, []).get(k)).push(b);
  return { on: out, bolts: (k) => tally(through.get(k) || [], (b) => [b.d, name(b.grade)]) };
}
/** What is in one list and not in the other, each as often as it is there. */
const less = (a, b) => { const n = new Map(); for (const x of b) n.set(x.k + x.s, (n.get(x.k + x.s) || 0) + 1); return a.filter((x) => { const k = x.k + x.s, c = n.get(k) || 0; if (c) n.set(k, c - 1); return !c; }); };

export function made(now, after, ops, held, { most = MOST, ms = MS, all = Infinity, chunk = CHUNK, clock = () => performance.now() } = {}) {
  let load = 0;
  const on = new Map(), from = new Map(), start = started(now, after, ops); if (!start.size) return { on, from };
  const A = new Web(now), B = new Web(after), t0 = clock(), first = [...start], both = (f) => new Set([...f(A), ...f(B)]);
  const step = (part) => {
    const go = new Set(part), near = both((w) => w.near(go)), side = both((w) => w.round(go)), look = new Set([...go, ...side, ...near]), keys = new Set([...look].map(keyFor).filter((k) => k && held(k))); if (!keys.size) return;
    const beside = new Map(), about = (g) => beside.get(g) || beside.set(g, both((w) => new Set([...w.round([g]), ...w.near([g])]))).get(g);
    const ring = both((w) => w.round(look)), nodes = new Set([...look, ...ring]), hit = (k, x) => { const had = on.get(k); on.set(k, had ? { gone: had.gone.length ? had.gone : x.gone, come: had.come.length ? had.come : x.come, ...(had.bolts || x.bolts ? { bolts: had.bolts || x.bolts } : {}), ...(had.unsure || x.unsure ? { unsure: true } : {}) } : x); const n = nodeOf(k), s = from.get(k) || from.set(k, new Set()).get(k); for (const g of go) if (g === n || about(g).has(n)) s.add(g); };
    if (nodes.size > most && part.length > CHUNK) { step(part.slice(0, part.length >> 1)); step(part.slice(part.length >> 1)); return; }
    load += nodes.size; if (nodes.size > most || load > all || clock() - t0 > ms) { for (const k of keys) hit(k, { gone: [], come: [], unsure: true }); return; }
    try { const [a, b] = [A, B].map((w) => { const s = piece(w, nodes); return madeOn(build(s), keys, s.connections); }); for (const k of keys) { const gone = less(a.on.get(k), b.on.get(k)), come = less(b.on.get(k), a.on.get(k)); if (gone.length || come.length) { const l = [a, b].map((m) => m.bolts(k)); hit(k, { gone, come, ...(same(l[0], l[1]) ? {} : { bolts: l }) }); } } }
    catch { for (const k of keys) hit(k, { gone: [], come: [], unsure: true }); }
  };
  for (let i = 0; i < first.length; i += chunk) step(first.slice(i, i + chunk));
  return { on, from };
}

export class Touch {
  constructor(room) { this.R = room; }
  get held() { return this.R.reserve.held; }
  _others(who) { const t = this.R.now(), H = this.held; return (k) => { const r = H.of(k, t); return !!r && !mayTouch(r, who.id); }; }
  why(who, ops, now, after) {
    const t = this.R.now(); if (!this.held.others(who.id, t)) return null; const { on } = made(now, after, ops, this._others(who)), k = on.keys().next().value; return k ? this._says(k, now, after) : null;
  }
  _says(k, now, after) { const r = this.held.of(k, this.R.now()), [list, id] = k.split('/#'), at = (s) => (listAt(s, list) || []).find((x) => x.id === id), x = at(now), y = x || at(after); return { code: 'reserved', by: r.by, until: r.until, rs: r.id, what: y ? calledAs(x ? now : after, list, y) : { list, id }, near: true }; }
  of(who, ops, now, after, limit) {
    const t = this.R.now(), H = this.held, by = new Map(), put = (k, x = null) => { const r = H.of(k, t); if (!r || mayTouch(r, who.id)) return; const e = by.get(r.id) || by.set(r.id, { r, keys: new Set(), on: [], own: [] }).get(r.id); e.keys.add(k); if (x) e.on.push({ key: k, ...x }); return e; };
    if (!H.others(who.id, t)) return { list: [], from: new Map(), most: null };
    const most = askMany(() => { heldAsker(H, who.id, now, after, t, (r, k, x) => put(k)?.own.push(x))(ops); return heldAsker(H, who.id, now, after, t)(ops); }), { on, from } = made(now, after, ops, this._others(who), limit); for (const [k, x] of on) put(k, x);
    const things = (l) => [...new Set(l)].sort().map((key) => { const [list, id] = key.split('/#'), [a, b] = [now, after].map((s) => (listAt(s, list) || []).find((x) => x.id === id)), k = a && b ? Object.keys({ ...a, ...b }).filter((f) => !same(a[f], b[f])) : null; return [key, k ? k.sort().map((f) => [f, a[f] ?? null, b[f] ?? null]) : [a ?? null, b ?? null]]; });
    const list = [...by.values()].map((e) => ({ r: e.r, keys: [...e.keys].sort(), on: e.on, print: sum(JSON.stringify([e.r.u, [...e.keys].sort(), things(e.own), e.on.map((x) => [x.key, x.gone.map((q) => q.k + q.s).sort(), x.come.map((q) => q.k + q.s).sort(), ...(x.bolts ? [x.bolts] : []), ...(x.unsure ? [this._round(ops, now, after)] : [])]).sort((a, b) => (a[0] < b[0] ? -1 : 1))])) }));
    return { list, from, most: most || (on.size ? this._says([...on.keys()].find((k) => H.of(k, t)), now, after) : null) };
  }
  owners(who, sets, from, now, after) {
    const t = this.R.now(), H = this.held, by = new Map(); for (const [k, s] of from) { const r = H.of(k, t); if (r) for (const n of s) (by.get(n) || by.set(n, new Set()).get(n)).add(r.u); }
    return askMany(() => { let own; const ask = heldAsker(H, who.id, now, after, t, (r) => own.add(r.u)); return sets.map((ops) => { own = new Set(); ask(ops); for (const n of started(now, after, ops)) for (const u of by.get(n) || []) own.add(u); return own; }); });
  }
  /** When it cannot be told what it does: all that is near what it changes, so that another model than the one the owner was shown is seen. */
  _round(ops, now, after) { return [now, after].map((s) => { const w = new Web(s), go = started(now, after, ops), l = new Set([...go, ...w.round(go)]); return sum(JSON.stringify([s.members.filter((m) => l.has('m' + m.id)), (s.connections || []).filter((c) => listedMembers(c).some((id) => l.has('m' + id)))])); }); }
  sort(who, groups, now, after) {
    const { on, from } = made(now, after, groups.flatMap((g) => g.ops), this._others(who)); if (!on.size) return []; const bad = new Map(); for (const [k, s] of from) for (const n of s) if (!bad.has(n)) bad.set(n, k);
    return groups.flatMap((g) => { const n = [...started(now, after, g.ops)].find((x) => bad.has(x)); return n ? [{ g, key: g.key, why: this._says(bad.get(n), now, after) }] : []; });
  }
}
