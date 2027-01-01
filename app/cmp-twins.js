/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cmp-twins.js — two copies that both made something new at one place, each under a number of its own: the same column drawn twice, the same joint on it. By number they are two things, and both would
 * go in, one inside the other. No DOM. (The Compare tab asks the same of members: cmp-merge.js.)
 *
 *   twins(base, mine, theirs) → [{ id, to, list, x, y, usual, can }]     new pieces of mine (id) that stand where a new one of theirs (to) stands: a person says whether one counts or both stay
 *        usual: 'theirs' when they are the same in everything, else 'both'      can: which answers there are. One that runs the other way cannot take the place of theirs
 *   asOne(base, mine, theirs, list, fresh, { build }) → { state, steps, of: Map(id → x), moved: [ids] }     mine, where those of `list` are theirs now: what is on them is on the one of the project, and a joint or a
 *        hand weld that both made alike there is one. x: the piece of mine, under the number of theirs. moved: what had to get another number to make room.
 *        steps: Maps old number → new, one after the other
 */
import { memberCost } from './cmp-match.js';
import { renumber, numbersOf, sure } from './cmp-renumber.js';
import { membersOf, kindAsk } from './conn-kinds.js';
import { listAt } from './state-lists.js';

const PIECES = ['members', 'footings', 'stairs', 'rc/elements', 'rc/loose', 'rc/placed'], MADE = ['welds', 'spotWelds', 'edgeWelds', 'bolts', 'dappedEnds', 'corbels'], TOL = 2;
const NOT = new Set(['id', 'no']), flat = (x) => JSON.stringify(x, (k, v) => (NOT.has(k) ? undefined : v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((q) => [q, v[q]])) : v)), same = (a, b) => flat(a) === flat(b);
/** The numbers that say where a footing, a stair, a concrete element or a bar placed by hand (its frame and path first) is. */
const PLACE = ['at', 'pos', 'a', 'b', 'x', 'y', 'z', 'z0', 'z1', 'top', 'turn', 'pts', 'outline'], placeOf = (x) => [...(x.frame?.o ? [...x.frame.o, ...[x.frame.x, x.frame.y].flat().map((v) => v * 1000), ...(x.set?.path || []).flat()] : []), ...PLACE.flatMap((k) => (x[k] === undefined ? [] : [x[k]].flat(3).map(Number))), ...(x.kind === 'wall' ? [x.rise || 0] : [])].filter(Number.isFinite);
const near = (p, q) => p.length > 1 && p.length === q.length && p.every((v, i) => Math.abs(v - q[i]) <= TOL);
/** Things by the place of a point of theirs, found again within a cell. */
function byCell(l, point) { const S = 4 * TOL, m = new Map(), c = (p) => p.map((v) => Math.round(v / S)); for (const x of l) { const p = point(x); if (!p) continue; const k = c(p).join(); (m.get(k) || m.set(k, []).get(k)).push(x); } return (x) => { const p = point(x), out = []; if (!p) return out; const [a, b, d = 0] = c(p); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) out.push(...m.get([a + i, b + j, ...(p.length > 2 ? [d + k] : [])].join()) || []); return p.length > 2 ? out : [...new Set(out)]; }; }

export function twins(base, mine, theirs) {
  const out = [], pair = new Map();
  for (const list of PIECES) {
    const M = listAt(mine, list) || [], T = listAt(theirs, list) || []; if (!M.length || !T.length) continue;
    const had = new Set((listAt(base, list) || []).map((x) => x.id)), there = new Map(T.map((y) => [y.id, y])), here = new Map(M.map((x) => [x.id, x])), steel = list === 'members';
    const cost = (x, y) => (steel ? memberCost(x, y)[0] : x.kind === y.kind && x.type === y.type && near(placeOf(x), placeOf(y)) ? (same(x, y) ? 0 : 1) : Infinity), one = (x) => { const y = there.get(x.id); return y && (sure(x.id) || cost(x, y) < 20); };   // under one number: cmp-renumber.js looks at it
    const N = M.filter((x) => !had.has(x.id) && !one(x)), O = T.filter((y) => !had.has(y.id) && !(here.has(y.id) && one(here.get(y.id)))); if (!N.length || !O.length) continue;
    const find = byCell(O, steel ? (m) => m.start.map((v, i) => v + m.end[i]) : (x) => { const p = placeOf(x); return p.length > 1 ? p.slice(0, 2) : null; }), used = new Set();
    for (const x of N) { let hit = null, best = 10; for (const y of find(x)) if (!used.has(y.id) && !(x.type === 'plate' && !same(x.outline, y.outline))) { const c = cost(x, y); if (c < best) { hit = y; best = c; } } if (!hit) continue; used.add(hit.id); pair.set(x.id, hit.id); out.push({ id: x.id, to: hit.id, list, x, y: hit }); }
  }
  const named = new Set(), back = out.filter((q) => q.list === 'members' && memberCost(q.x, q.y)[2]); if (back.length) { const s = JSON.stringify(Object.entries(mine).filter(([k]) => k !== 'connections').map(([k, v]) => (k === 'members' ? v.map((m) => m.attach || 0) : k === 'rc' || k === 'footings' || k === 'stairs' ? 0 : v))); for (const q of back) if (new RegExp('(?<![A-Za-z0-9])' + q.id + '(?![0-9])').test(s)) named.add(q.id); }
  for (const q of out) {
    const x = q.x.attach && pair.has(q.x.attach) ? { ...q.x, attach: pair.get(q.x.attach) } : q.x, turned = q.list === 'members' && memberCost(q.x, q.y)[2];
    q.can = !turned ? ['theirs', 'mine', 'both'] : named.has(q.id) ? ['both'] : ['theirs', 'both']; q.turned = !!turned; q.usual = same(x, q.y) ? 'theirs' : 'both';
  }
  return out;
}

const flip = (e) => (e === 'start' ? 'end' : 'start');
export function asOne(base, mine, theirs, list, fresh, { build = null } = {}) {
  const map = new Map(list.map((q) => [q.id, q.to])), of = new Map(), moved = [], steps = []; let state = mine;
  const turnTo = (m) => { steps.push(room(m)); state = renumber(state, m, { build }); };
  const room = (m) => { const has = numbersOf(state); for (const to of [...m.values()]) if (has.has(to) && !m.has(to)) { m.set(to, fresh(to)); moved.push(to); } return m; };
  if (map.size) {
    const turned = new Set(list.filter((q) => q.turned).map((q) => q.id));
    if (turned.size) state = { ...state, connections: state.connections.map((c) => { const ends = (kindAsk(c, 'ends', c) || []).filter(([id]) => turned.has(id)); if (!ends.length) return c; const n = structuredClone(c); for (const [id, e] of ends) kindAsk(n, 'setEnd', n, id, flip(e)); return n; }) };
    turnTo(map);
    const by = new Map(list.map((q) => [q.to, q.y])), put = (l) => l?.map((x) => (by.has(x.id) ? (of.set(x.id, x), by.get(x.id)) : x));
    const rc = list.some((q) => q.list.startsWith('rc/')); state = { ...state, members: put(state.members), footings: put(state.footings), ...(state.stairs ? { stairs: put(state.stairs) } : {}), ...(rc ? { rc: { ...state.rc, elements: put(state.rc.elements), loose: put(state.rc.loose), ...(state.rc.placed ? { placed: put(state.rc.placed) } : {}) } } : {}) };
  }
  // a joint both made at one place: one of them counts (central-join.js asks when they are not alike)
  const also = new Map(), pairUp = (k, fits) => { const had = new Set((base[k] || []).map((c) => c.id)), there = new Map((theirs[k] || []).map((c) => [c.id, c])), here = new Set((state[k] || []).map((c) => c.id)), N = (state[k] || []).filter((c) => !had.has(c.id) && !there.has(c.id)), used = new Set(), find = fits((theirs[k] || []).filter((c) => !had.has(c.id) && !here.has(c.id))); for (const c of N) { const d = find(c).find((q) => !used.has(q.id)); if (d) { used.add(d.id); also.set(c.id, d.id); } } };
  const index = (l, keys) => { const m = new Map(); for (const x of l) for (const k of keys(x)) (m.get(k) || m.set(k, []).get(k)).push(x); return (x) => keys(x).flatMap((k) => m.get(k) || []); };
  const joint = (c) => [c.type + '|' + membersOf(c).filter(Boolean).sort().join() + '|' + JSON.stringify(kindAsk(c, 'ends', c) || []), ...(kindAsk(c, 'takes', c) || [])];
  if (state.connections?.length && theirs.connections?.length) pairUp('connections', (l) => index(l, joint));
  if (also.size) { turnTo(new Map(also)); also.clear(); }
  for (const k of MADE) if (state[k]?.length && theirs[k]?.length) pairUp(k, (l) => index(l, (x) => (/^(dappedEnds|corbels)$/.test(k) && !x.host ? [] : [flat(x)])));
  if (also.size) { turnTo(new Map(also)); for (const k of MADE) if (state[k]) { const to = new Set(also.values()), by = new Map((theirs[k] || []).map((x) => [x.id, x])); state = { ...state, [k]: state[k].map((x) => (to.has(x.id) ? by.get(x.id) : x)) }; } }
  return { state, steps, of, moved };
}
