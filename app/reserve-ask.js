/* SPDX-License-Identifier: Apache-2.0 */
/**
 * reserve-ask.js — asking the owner of a reserved piece (reserve.js) to let a change in: how much, how often, what is kept of it and how it is read back. No DOM; the shop's server (server/requests.mjs) and its pages use it.
 *
 *   A request: { id 'rq-5', rev, u, by (who asks), at, label, note, ops, was (what was at each step's place when it was asked), did, didN (what it does, in names), state, need: [{ u, by, keys, n, print, on, yes }], why, end, news: [user id ..], key }
 *     state: 'wait' it waits for an answer · 'free' nobody holds it any more: the one who asked may put it in · 'in' let in · 'no' refused, with `why` · 'stale' it does not fit any more, `code` says why · 'off' taken back by who asked
 *     need: for each owner his pieces that it touches, what it does to them (`on`), a short sum of that (`print`), and the yes that was given to exactly that, or null
 *     news: who has not looked at it since something happened
 *   gather(sets) → ops       edits made one after another as one, each place once      asSteps(ops, state): racks and platforms, which a window sends as one list, piece by piece
 *   makes(ops), follows(ops, ids)      what it makes, and whether another edit is about that      covers(ops, old)   nothing of an older request is lost when this one takes its place
 *   sameKey(ops)             the same for the same change, also when a joint made again has another number      targets(ops)      the places it writes
 *   reason(text) → the text a no carries, or null when it is shorter than WHY[0] or longer than WHY[1]
 *   cleanAsks(file, t, readOps) → { n, list, said, whole, lost }      strictly
 */
import { isKey, word } from './reserve.js';

export const WHY = Object.freeze([3, 300]), NOTE = 300, WAITING = 20, TIMES = 3, BACK = 10, SIZE = 300e3, ALL = 20e6, DAY = 24 * 3600e3, KEEP = 14 * DAY, FAR = 90 * DAY;
export const STATES = Object.freeze(['wait', 'free', 'in', 'no', 'stale', 'off']);
export const over = (q) => q.state !== 'wait' && q.state !== 'free';
const same = (a, b) => a === b || JSON.stringify(a ?? null) === JSON.stringify(b ?? null), at = (op) => [...op.path, ...(op.o === 'add' || op.o === 'del' ? ['#' + op.id] : [])].join('/');
export const reason = (v) => { const s = word(v, 1e6); return typeof v === 'string' && s.length >= WHY[0] && s.length <= WHY[1] ? s : null; };

export function gather(sets) {
  const out = [], under = new Map();   // under: what is written at a place or inside it, by the place
  const push = (op, k) => { const i = out.push(op) - 1; for (let n = k.length; n > 0; n = k.lastIndexOf('/', n - 1)) { const p = k.slice(0, n); (under.get(p) || under.set(p, new Set()).get(p)).add(i); } }, drop = (k, which) => { for (const i of under.get(k) || []) if (out[i] && which(out[i], at(out[i]) === k)) out[i] = null; };
  for (let op of sets.flat()) {
    if (op.o === 'g') continue; const k = at(op);   // what a step belongs to in the window's own undo
    if (op.o === 'del') { let made = false; drop(k, (x, here) => { if (here && x.o === 'add') made = true; return !(here && x.o === 'del'); }); if (made) continue; }   // made here and gone again: as before, or deleted if it was there before that
    else if (op.o === 'put') { let was = null; drop(k, (x, here) => { if (here && x.o === 'put') was = x.if; return !here || x.o === 'put'; }); if (was?.was) op = { ...op, if: { ...op.if, was: was.was, known: was.known } };
      if (op.if?.arc) { const on = was?.arc || ['a', 'b'].flatMap((q) => [...under.get(op.path.slice(0, 3).join('/') + '/' + q) || []].map((i) => out[i]?.if?.was)).find(Boolean); const before = (q) => [...under.get(op.path.slice(0, 3).join('/') + '/' + q) || []].some((i) => out[i]), arc = was?.arc ? { ...on } : on ? { ...op.if.arc, a: on.a, b: on.b, rise: on.rise || 0 } : { ...op.if.arc }; if (!was?.arc) for (const q of ['z0', 'z1', 't', 'open']) if (before(q)) delete arc[q];   // set by a step of the same request while the wall was straight: what it was then is not known
        op = { ...op, if: { ...op.if, arc } }; } }   // the first of them was made on what is there now (live.js wallInTheWay)
    else if (op.o === 'ord') drop(k, (x, here) => here && x.o === 'ord');
    push(op, k);
  }
  return out.filter(Boolean);
}
export function asSteps(ops, state) {
  return ops.flatMap((op) => {
    if (op.o !== 'put' || op.path[0] !== 'plant' || op.path.length !== 1 || !Array.isArray(op.v)) return [op];
    const by = (l) => new Map((Array.isArray(l) ? l : []).filter((x) => x?.id !== undefined).map((x) => [String(x.id), x])), a = by(state.plant), b = by(op.v), out = [];
    for (const id of a.keys()) if (!b.has(id)) out.push({ o: 'del', path: ['plant'], id });
    for (const [id, y] of b) { const x = a.get(id); if (!x) out.push({ o: 'add', path: ['plant'], id, v: y }); else for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) if (!same(x[k], y[k])) out.push({ o: 'put', path: ['plant', '#' + id, k], ...(k in y ? { v: y[k] } : { x: true }) }); }
    return out;
  });
}
/** The things these steps make, as other steps name them. */
export const makes = (ops) => new Set(ops.filter((o) => o.o === 'add').map((o) => String(o.id)));
/** Do these steps change, or name, one of those things? Then they are nothing without it. */
export function follows(ops, ids) {
  if (!ids.size) return false; const names = (v) => (typeof v === 'string' ? ids.has(v) || ids.has(v.split('.')[0]) : v && typeof v === 'object' ? (Array.isArray(v) ? v : Object.values(v)).some(names) : false);
  return ops.some((o) => o.path?.some((s) => s[0] === '#' && ids.has(s.slice(1))) || (o.o === 'del' && ids.has(String(o.id))) || (o.o !== 'ord' && names(o.v)));
}
/** Is all that `old` does also in `ops`, or written over by it? */
export function covers(ops, old) {
  const to = new Set(targets(ops)), made = new Set(ops.filter((o) => o.o === 'add').flatMap((o) => ['#' + at(o), sameKey([o])])), new_ = makes(old), inside = (k) => { for (let n = k.length; n > 0; n = k.lastIndexOf('/', n - 1)) if (to.has(k.slice(0, n))) return true; return false; };
  return old.every((o) => (o.o === 'ord' ? true : o.o === 'add' ? made.has('#' + at(o)) || made.has(sameKey([o])) || inside(at(o)) : inside(at(o)) || o.path.some((s) => s[0] === '#' && new_.has(s.slice(1)) && made.has('#' + o.path.slice(0, o.path.indexOf(s) + 1).join('/')))));
}
export const targets = (ops) => [...new Set(ops.filter((o) => o.path && o.o !== 'ord' && o.o !== 'add').map(at))].sort();
export function sameKey(ops) {
  const to = new Map(ops.filter((o) => o.o === 'add').map((o, i) => [o.id, 'new' + i])), put = (v) => (typeof v === 'string' ? to.get(v) || (v[0] === '#' && to.has(v.slice(1)) ? '#' + to.get(v.slice(1)) : v) : Array.isArray(v) ? v.map(put) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, put(v[k])])) : v), s = ops.filter((o) => o.o !== 'ord').map((o) => JSON.stringify(put(o))).sort().join('\n');
  let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  return s.length + '-' + (a >>> 0).toString(36) + (b >>> 0).toString(36);
}

const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : null), arr = (v) => (Array.isArray(v) ? v : []), num = (v, most = 1e9) => (Number.isSafeInteger(v) && v >= 0 && v <= most ? v : 0), time = (v) => (Number.isFinite(v) && v > 0 && v < 8e15 ? Math.round(v) : 0), user = (v) => (typeof v === 'string' && /^[\w-]{1,40}$/.test(v) ? v : ''), hash = (v) => (typeof v === 'string' && /^[\w-]{0,64}$/.test(v) ? v : ''), users = (l) => [...new Set(arr(l).filter(user))].slice(0, 100);
/** A name of a thing or what is done to it, as naming.mjs says it: small and flat, texts and numbers. */
const plain = (v, depth = 0) => (typeof v === 'string' ? word(v, 120) : typeof v === 'number' ? (Number.isFinite(v) ? v : null) : typeof v === 'boolean' || v === null ? v : depth > 4 ? null : Array.isArray(v) ? v.slice(0, 60).map((x) => plain(x, depth + 1)) : obj(v) ? Object.fromEntries(Object.keys(v).filter((k) => /^[\w.]{1,40}$/.test(k) && k !== '__proto__' && k !== 'constructor').slice(0, 24).map((k) => [k, plain(v[k], depth + 1)])) : null);
const who = (v) => (obj(v) && user(v.u) ? { u: v.u, by: word(v.by, 80), at: time(v.at) } : null);
export function cleanAsks(file, t, readOps) {
  const f = obj(file), out = { n: 0, list: [], said: [], whole: [], lost: file === null || file === undefined ? 0 : f?.v === 1 ? 0 : 1 }, ids = new Set(); if (f?.v !== 1) return out;
  for (const q of arr(f.list)) {
    const n = Number(/^rq-([1-9]\d{0,8})$/.exec(q?.id)?.[1] || 0), state = STATES.includes(q?.state) ? q.state : ''; let ops = null; try { ops = state && !over(q) ? readOps(q.ops) : []; } catch { /* it is lost */ }
    const need = arr(q?.need).filter((d) => obj(d) && user(d.u) && arr(d.keys).some(isKey)).map((d) => ({ u: d.u, by: word(d.by, 80), keys: arr(d.keys).filter(isKey), n: num(d.n), print: hash(d.print), on: arr(plain(arr(d.on).slice(0, 40), 0)).filter(obj), onN: Math.max(num(d.onN), Math.min(arr(d.on).length, 40)), yes: who(d.yes) && hash(d.yes.print) ? { ...who(d.yes), print: hash(d.yes.print), free: d.yes.free === true } : null }));
    if (!n || !state || ids.has(q.id) || !user(q.u) || !time(q.at) || !ops || (state === 'wait' && !need.length) || (state === 'no' && !reason(q.why)) || (!over(q) && (arr(q.was).length !== ops.length || !q.was.every((x) => typeof x === 'string' && hash(x) === x)))) { out.lost++; continue; }
    ids.add(q.id); out.n = Math.max(out.n, n);
    out.list.push({ id: q.id, rev: num(q.rev) || 1, u: q.u, by: word(q.by, 80), at: Math.min(time(q.at), t), label: word(q.label, 200), note: word(q.note, NOTE), ops, was: over(q) ? [] : q.was, did: arr(plain(arr(q.did).slice(0, 12), 0)).filter(obj), didN: num(q.didN), state, need, why: state === 'no' ? reason(q.why) : '', code: hash(q.code), what: obj(plain(q.what)), end: who(q.end), news: users(q.news), hide: users(q.hide), key: word(q.key, 80), ...(q.whole === true ? { whole: true } : {}), ...(num(q.q) ? { q: q.q } : {}) });
  }
  out.n = Math.max(out.n, num(f.n)); out.said = arr(f.said).filter((s) => obj(s) && user(s.u) && word(s.key, 80) && time(s.at) && t - s.at < KEEP).slice(-5000).map((s) => ({ u: s.u, key: word(s.key, 80), at: Math.min(time(s.at), t), note: word(s.note, NOTE), ...(hash(s.on) ? { on: s.on } : {}), ...(s.no === true ? { no: true } : {}), ...(s.off === true ? { off: true } : {}) }));
  return out;
}
