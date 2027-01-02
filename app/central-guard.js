/* SPDX-License-Identifier: Apache-2.0 */
/**
 * central-guard.js — large deletes in a project of the shop's server: what counts as one. No DOM; the window (central-hold.js) and the server (server/large.mjs) count alike, and the server's count holds.
 *
 *   cleanGuard(x) → { on, who: 'ask' | 'manage' }, or null when nobody has said anything yet (a project from before there was a question)       manage: only who manages the project may delete much
 *   limitOf(n)    so many of n may go without a question: a fifth of them, 10 at least, 50 at most
 *   canDelete(ops)     may these ops of the window itself take something out? (so that the rest of its edits cost nothing) The server does not go by it
 *   goneIn(now, after, ops) → { gone, left }     what goes between two states, by comparing every list in a part of the model the ops write in, however they say it: gone [{ k: 'members/m3', g, s, v }], left { pieces, joints } = how many are there afterwards
 *   goneOf(ops, inverse, after) → the same, for a window, which has the way back of an edit and not the state before it
 *        g: 'pieces' (members, footings, stairs, plant steel, generators, concrete, bars) or 'joints' (connections, welds, loose bolts); s: what sort, for the words. A joint or weld whose piece goes too is not counted by
 *        itself. A generator or a joint made again under new numbers is counted once: what comes back for it is taken off
 *   judge(gone, left, before) → { large, n, of, g, pieces: [n, of], joints: [n, of], earlier, sorts: [[s, n]] }       before: what the same person deleted in the last WINDOW and is still missing. n, of: of the kind that is
 *        too many (else of both); earlier: how many of those n were deleted before; total: all that is counted, which is what a person says yes to
 *   changedIn(now, after, ops) → { large, n, of }        how many pieces (or joints) one edit changes, or puts something else under the number of; from half of them on (50 at least, 500 at most) a version is kept before, without a question
 *   Recent     what one person deleted lately: .add(gone, at) · .left(state, at) → those still missing · .back(state) forgets what is there again as it was · .clear() · .pack(at) / .take(list, at) for the way between
 *        server and window
 */
import { membersOf } from './conn-kinds.js';
import { ownerOf } from './hand-welds.js';
import { canonical } from './live-state.js';
import { listAt } from './state-lists.js';

export const WINDOW = 600e3;
const PIECES = ['members', 'footings', 'stairs', 'plant', 'gens', 'rc/elements', 'rc/loose', 'rc/placed', 'genericWalls', 'masonry', 'covers'], JOINTS = ['connections', 'welds', 'edgeWelds', 'bolts'];
const GROUP = Object.freeze(Object.fromEntries([...PIECES.map((l) => [l, 'pieces']), ...JOINTS.map((l) => [l, 'joints'])])), LISTS = Object.keys(GROUP);

export const cleanGuard = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? { on: x.on !== false, who: x.who === undefined || x.who === 'ask' ? 'ask' : 'manage' } : null);
export const limitOf = (n) => Math.max(10, Math.min(50, Math.ceil(n / 5)));
const sortOf = (list, x) => (list === 'members' ? 'm:' + String(x?.type || '').slice(0, 30) : list === 'plant' ? 'plant' : list);
const at = (op) => { const k = op.path.join('/'); return LISTS.filter((l) => l === k || l.startsWith(k + '/')); };   // the lists an op writes whole
export const canDelete = (ops) => ops.some((op) => op.path && ((op.o === 'del' && Object.hasOwn(GROUP, op.path.join('/'))) || (op.o === 'put' && at(op).length > 0)));
const leftIn = (s) => { const n = { pieces: 0, joints: 0 }; for (const l of LISTS) n[GROUP[l]] += listAt(s, l)?.length || 0; return n; };

/** What is really gone: out: list → Map id → thing, come: the same for what is new. */
function sift(out, come, left) {
  const lost = new Set([...out.values()].flatMap((m) => [...m.keys()])), gone = [], again = new Map(), more = (k, n = 1) => again.set(k, (again.get(k) || 0) + n);
  const genOf = (x) => (typeof x?.gen === 'string' ? 'gen:' + x.gen.split(':')[0] : ''), onOf = (x) => 'on:' + x.type + ':' + [...new Set(membersOf(x).filter(Boolean))].sort().join();
  for (const x of come.get('members')?.values() || []) if (genOf(x)) more(genOf(x));
  for (const x of come.get('connections')?.values() || []) more(onOf(x));
  const made = (k) => { const n = again.get(k) || 0; if (n) again.set(k, n - 1); return n > 0; }; let anew = 0;
  for (const [list, m] of out) for (const [id, x] of m) {
    if (list === 'connections' && membersOf(x).some((q) => lost.has(q))) continue;
    if ((list === 'welds' || list === 'edgeWelds') && [x.on || []].flat().some((q) => lost.has(ownerOf(q)))) continue;
    const k = list === 'members' ? genOf(x) : list === 'connections' ? onOf(x) : ''; if (k && made(k)) { anew++; continue; }
    gone.push({ k: list + '/' + id, g: GROUP[list], s: sortOf(list, x), v: x });
  }
  return { gone, left, anew };
}
const mapOf = (l) => new Map((Array.isArray(l) ? l : []).filter((x) => x && typeof x === 'object').map((x) => [String(x.id), x]));
const less = (a, b) => new Map([...a].filter(([k]) => !b.has(k)));

export function goneIn(now, after, ops) {
  const parts = new Set(ops.map((op) => op.path?.[0])), out = new Map(), come = new Map(), same = (a = [], b = []) => a.length === b.length && a.every((x, i) => x?.id === b[i]?.id);
  for (const l of LISTS) if (parts.has(l.split('/')[0]) && !same(listAt(now, l), listAt(after, l))) { const a = mapOf(listAt(now, l)), b = mapOf(listAt(after, l)); out.set(l, less(a, b)); come.set(l, less(b, a)); }
  return sift(out, come, leftIn(after));
}
export function goneOf(ops, inverse, after) {
  const was = new Map(), is = new Map(), into = (m, l, id, x) => (m.get(l) || m.set(l, new Map()).get(l)).set(String(id), x);
  for (const [list, a, b] of [[ops, is, was], [inverse, was, is]]) for (const op of list || []) {
    if (!op.path) continue; const k = op.path.join('/');
    if (op.o === 'add' && Object.hasOwn(GROUP, k)) into(a, k, op.id, op.v);
    else if (op.o === 'put' && op.v !== undefined) for (const l of at(op)) { const v = l === k ? op.v : listAt({ v: op.v }, 'v' + l.slice(k.length)); for (const x of Array.isArray(v) ? v : []) if (x && typeof x === 'object') into(a, l, x.id, x); }
    else if (op.o === 'del' && list === ops && Object.hasOwn(GROUP, k) && !b.get(k)?.has(String(op.id))) into(b, k, op.id, {});   // the way back fills it in
  }
  for (const m of was.values()) for (const [id, x] of m) if (x.id === undefined) m.delete(id);   // it was not there
  const out = new Map(), come = new Map(); for (const l of new Set([...was.keys(), ...is.keys()])) { const a = was.get(l) || new Map(), b = is.get(l) || new Map(); out.set(l, less(a, b)); come.set(l, less(b, a)); }
  return sift(out, come, leftIn(after));
}

export function judge(gone, left, before = []) {
  const all = new Map([...before, ...gone].map((x) => [x.k, x])), now = new Set(gone.map((x) => x.k)), r = { pieces: [0, left.pieces], joints: [0, left.joints] }, sorts = new Map(), here = { pieces: 0, joints: 0 };
  for (const x of all.values()) { r[x.g][0]++; r[x.g][1]++; if (now.has(x.k)) here[x.g]++; }
  const over = ['pieces', 'joints'].filter((g) => here[g] > 0 && (r[g][0] > limitOf(r[g][1]) || (left[g] === 0 && r[g][1] >= 5))), large = over.length > 0, g = over[0] || 'pieces', say = large ? over : ['pieces', 'joints'];
  for (const x of all.values()) if (say.includes(x.g)) sorts.set(x.s, (sorts.get(x.s) || 0) + 1);
  return { large, g, ...(large ? { n: r[g][0], of: r[g][1] } : { n: r.pieces[0] + r.joints[0], of: r.pieces[1] + r.joints[1] }), total: r.pieces[0] + r.joints[0], ...r, earlier: [...all.values()].filter((x) => !now.has(x.k) && (!large || x.g === g)).length, sorts: [...sorts].sort((a, b) => b[1] - a[1]) };
}

export function changedIn(now, after, ops) {
  const seen = { pieces: new Set(), joints: new Set() }, n = { pieces: 0, joints: 0 }, ids = new Map(), had = (l) => { if (!ids.has(l)) ids.set(l, mapOf(listAt(now, l))); return ids.get(l); };
  for (const op of ops) {
    if (!op.path || op.o === 'g') continue;
    const i = op.path.findIndex((s) => s[0] === '#'), l = (i < 0 ? op.path : op.path.slice(0, i)).join('/');
    if (i > 0 && Object.hasOwn(GROUP, l)) seen[GROUP[l]].add(l + '/' + op.path[i].slice(1));
    else if (op.o === 'add' && Object.hasOwn(GROUP, l)) { if (had(l).has(String(op.id))) seen[GROUP[l]].add(l + '/' + op.id); }
    else if (op.o === 'put') for (const q of at(op)) { const a = mapOf(listAt(now, q)); for (const [id, x] of mapOf(listAt(after, q))) if (a.has(id) && JSON.stringify(a.get(id)) !== JSON.stringify(x)) seen[GROUP[q]].add(q + '/' + id); }
  }
  for (const l of LISTS) n[GROUP[l]] += listAt(now, l)?.length || 0;
  const g = ['pieces', 'joints'].find((k) => seen[k].size >= Math.max(50, Math.min(500, Math.ceil(n[k] / 2))));
  return { large: !!g, n: g ? seen[g].size : 0, of: g ? n[g] : 0, g: g || 'pieces' };
}

const thingAt = (state, k) => { const i = k.lastIndexOf('/'); return (listAt(state, k.slice(0, i)) || []).find((x) => String(x?.id) === k.slice(i + 1)); };
export class Recent {
  constructor() { this.list = new Map(); }
  add(gone, t) { for (const x of gone) this.list.set(x.k, { k: x.k, g: x.g, s: x.s, at: t, j: x.v === undefined ? x.j : canonical(x.v) }); if (this.list.size > 5000) for (const k of [...this.list.keys()].slice(0, this.list.size - 5000)) this.list.delete(k); }
  /** `sure`: only what is there again as it was counts as back (the server; whoever puts something else under the old number has not brought it back). */
  left(state, t, sure = false) { for (const [k, x] of this.list) if (t - x.at > WINDOW) this.list.delete(k); if (!sure) this.back(state, () => true); return [...this.list.values()]; }
  back(state, same = (x, y) => x.j === undefined || canonical(y) === x.j) { if (!this.list.size) return; const by = new Map(); for (const [k, x] of this.list) { const i = k.lastIndexOf('/'), l = k.slice(0, i); if (!by.has(l)) by.set(l, this.list.size > 20 ? mapOf(listAt(state, l)) : null); const y = by.get(l) ? by.get(l).get(k.slice(i + 1)) : thingAt(state, k); if (y && same(x, y)) this.list.delete(k); } }
  clear() { this.list.clear(); }
  pack(t, whole = false) { return [...this.list.values()].map((x) => [x.k, x.g, x.s, Math.max(0, t - x.at), ...(whole ? [x.j] : [])]); }
  take(list, t) { for (const x of Array.isArray(list) ? list.slice(0, 5000) : []) if (Array.isArray(x) && typeof x[0] === 'string' && Object.hasOwn(GROUP, x[0].slice(0, x[0].lastIndexOf('/'))) && Number.isFinite(x[3])) this.list.set(x[0], { k: x[0], g: GROUP[x[0].slice(0, x[0].lastIndexOf('/'))], s: String(x[2]).slice(0, 40), at: t - Math.max(0, x[3]), j: typeof x[4] === 'string' ? x[4] : undefined }); }
}
