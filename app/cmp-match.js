/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cmp-match.js — which piece of one model is which piece of another. No DOM. Millimeters.
 *
 *   matchModels(A, B, { way = 'auto' | 'ids' | 'place' }) → { way: 'ids' | 'place', shift: [x, y, z] | null, lists: { members, connections, footings, … }, memberOf, connOf }
 *     A, B: states (model.js), A the one from before. lists.<name> = { pairs: [{ a, b, how, turned? }], gone: [a], added: [b] }
 *     how: 'id' the same id · 'place' the same place · 'line' on the same line · 'near' the same piece of steel close by, or one that starts at the same point · 'name' the same name
 *     shift: the whole of B stands that much away from A: it is said once and not of each piece
 *     memberOf, connOf: Map(id in A → id in B)
 *
 * The ids are followed when both are the same model (its own number, `uid`), or when most of the ids both have are the same steel; else, and for what is left over, place and shape decide.
 * `memberCost` says how well two members go together (Infinity: they are not the same piece). The pairs are taken from the best on; equal ones in the order of the model.
 */
import { membersOf, endsOf } from './conn-kinds.js';
import { middleOf as middleOfCover } from './cover/cover-rec.js';

export const TOL = 2, NEAR = 3000;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = (v) => Math.hypot(v[0], v[1], v[2]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], far = (a, b) => len(sub(a, b)), mid = (m) => [0, 1, 2].map((i) => (m.start[i] + m.end[i]) / 2);
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** How far two members are from being one: under 10 at the same ends, under 20 on one line, under 30 close by. [cost, how, turned]. */
export function memberCost(a, b) {
  const d0 = far(a.start, b.start), d1 = far(a.end, b.end), r0 = far(a.start, b.end), r1 = far(a.end, b.start), turned = r0 + r1 < d0 + d1 - 1e-6, e0 = turned ? r0 : d0, e1 = turned ? r1 : d1, kind = a.type !== b.type;
  const unlike = (a.profile !== b.profile ? 4 : 0) + (kind ? 2 : 0) + (a.material !== b.material ? 1 : 0) + ((a.rotation || 0) !== (b.rotation || 0) ? 0.7 : 0) + (a.position !== b.position ? 0.5 : 0) + (a.name !== b.name ? 0.4 : 0) + (turned ? 0.3 : 0) + (same(a.outline, b.outline) && same(a.shell, b.shell) ? 0 : 0.6) + (a.holes?.length !== b.holes?.length ? 0.1 : 0);
  if (e0 <= TOL && e1 <= TOL) return [unlike, 'place', turned];
  if (kind) return [Infinity, '', false];
  const va = sub(a.end, a.start), vb = sub(b.end, b.start), La = len(va), Lb = len(vb); if (La < 1e-6 || Lb < 1e-6) return [Infinity, '', false];
  const cos = Math.abs(dot(va, vb)) / La / Lb, gap = far(mid(a), mid(b)), end = Math.min(e0, e1) <= TOL; if (gap > NEAR && !end) return [Infinity, '', false];
  if (cos > 0.99999) {
    const w = sub(b.start, a.start), x = dot(w, va) / La, off = len(w.map((v, i) => v - va[i] / La * x)), x2 = dot(sub(b.end, a.start), va) / La, over = Math.min(La, Math.max(x, x2)) - Math.max(0, Math.min(x, x2)), lap = over / Math.min(La, Lb);
    if (off <= TOL && lap > 0.5) return [10 + unlike / 2 + Math.min(4, (e0 + e1) / 5000), 'line', turned];
    if (off <= 300 && lap > 0.5 && a.profile !== b.profile && Math.abs(La - Lb) < 0.2 * La) return [25 + off / 100, 'near', turned];
  }
  if (a.profile === b.profile && Math.abs(La - Lb) <= 1 && cos > 0.9994 && gap <= NEAR && same(a.outline, b.outline) && same(a.shell, b.shell)) return [20 + 4 * gap / NEAR + unlike / 10, 'near', turned];
  if (end && a.profile === b.profile && cos > 0.7) return [28 + Math.max(e0, e1) / 1e5 + unlike / 10, 'near', turned];
  return [Infinity, '', false];
}

/** Members of two pools, the best pairs first. */
function byPlace(PA, PB) {
  const cells = new Map(), ends = new Map(), cell = (p, s) => p.map((v) => Math.floor(v / s)), put = (m, k, j) => (m.get(k) || m.set(k, []).get(k)).push(j), used = new Set();
  PB.forEach((b, j) => { put(cells, cell(mid(b), NEAR).join(), j); for (const e of [b.start, b.end]) put(ends, cell(e, 10).join(), j); });
  const around = (m, p, s, r, out) => { const c0 = p.map((v) => Math.floor((v - r) / s)), c1 = p.map((v) => Math.floor((v + r) / s)); for (let x = c0[0]; x <= c1[0]; x++) for (let y = c0[1]; y <= c1[1]; y++) for (let z = c0[2]; z <= c1[2]; z++) for (const j of m.get(x + ',' + y + ',' + z) || []) out.add(j); };
  const pairs = [], doneA = new Set();
  const run = (wide) => {
    const L = [];
    PA.forEach((a, i) => { if (doneA.has(i)) return; const C = new Set(); around(ends, a.start, 10, TOL, C); around(ends, a.end, 10, TOL, C); if (wide) around(cells, mid(a), NEAR, NEAR, C); for (const j of C) if (!used.has(j)) { const [cost, how, turned] = memberCost(a, PB[j]); if (cost < (wide ? Infinity : 10)) L.push([cost, i, j, how, turned]); } });
    L.sort((p, q) => p[0] - q[0] || p[1] - q[1] || p[2] - q[2]);
    for (const [, i, j, how, turned] of L) if (!doneA.has(i) && !used.has(j)) { doneA.add(i); used.add(j); pairs.push({ a: PA[i], b: PB[j], how, ...(turned ? { turned: true } : {}) }); }
  };
  run(false); if (doneA.size < PA.length && used.size < PB.length) run(true);   // the same ends first: most of a model
  return { pairs, gone: PA.filter((_, i) => !doneA.has(i)), added: PB.filter((_, j) => !used.has(j)) };
}

const moved = (m, d) => ({ ...m, start: m.start.map((v, i) => v + d[i]), end: m.end.map((v, i) => v + d[i]) });
/** The one vector most of the pairs went by, when it is one of the whole model. */
function shiftOf(pairs) {
  if (pairs.length < 3) return null; const n = new Map(); let best = null;
  for (const { a, b } of pairs) { const d = sub(b.start, a.start), e = sub(b.end, a.end); if (far(d, e) > 0.5) continue; const k = d.map((v) => Math.round(v)).join(), q = n.get(k) || n.set(k, { n: 0, d }).get(k); if (++q.n > (best?.n || 0)) best = q; }
  return best && len(best.d) > 0.5 && best.n > 0.6 * pairs.length ? best.d : null;
}
/** The same when no id tells: of the ways that would put the grids or the corners of one on the other, the one that lays most members on each other. */
function findShift(A, B) {
  if (A.members.length < 3 || B.members.length < 3) return null; const low = (S) => S.members.reduce((o, m) => o.map((v, i) => Math.min(v, m.start[i], m.end[i])), [Infinity, Infinity, Infinity]), high = (S) => S.members.reduce((o, m) => o.map((v, i) => Math.max(v, m.start[i], m.end[i])), [-Infinity, -Infinity, -Infinity]);
  const ways = [[0, 0, 0], sub(low(B), low(A)), sub(high(B), high(A))], ga = A.grids, gb = B.grids; if (ga?.x[0] && gb?.x[0] && ga.y[0] && gb.y[0]) for (const z of [0, (B.levels[0]?.z || 0) - (A.levels[0]?.z || 0)]) ways.push([gb.x[0].at - ga.x[0].at, gb.y[0].at - ga.y[0].at, z]);
  const key = (p, q) => [p, q].map((v) => v.map((x) => Math.round(x / 5)).join()).sort().join('|'), have = new Set(B.members.map((m) => key(m.start, m.end))); let best = null, most = 0;
  for (const d of ways) { const n = A.members.reduce((s, m) => s + (have.has(key(m.start.map((v, i) => v + d[i]), m.end.map((v, i) => v + d[i]))) ? 1 : 0), 0); if (n > most + (best ? 0 : -1)) { most = n; best = d; } }
  return best && len(best) > 0.5 && most > 0.3 * Math.min(A.members.length, B.members.length) ? best : null;
}
/** Are the ids both have the same steel? */
function idsHold(A, B) {
  const by = new Map(B.members.map((m) => [m.id, m])); let n = 0, ok = 0;
  for (const a of A.members) { const b = by.get(a.id); if (!b) continue; n++; if (memberCost(a, b)[0] < 20 || (a.profile === b.profile && a.type === b.type && Math.abs(far(a.start, a.end) - far(b.start, b.end)) <= 1)) ok++; }
  return n > 0 && n >= 0.2 * Math.min(A.members.length, B.members.length) && ok >= 0.6 * n;
}

/** Things of a list by id, then by what `keys` say (the first that finds one wins), each key once. */
function pairUp(la, lb, ids, keys) {
  const pairs = [], ua = new Set(), ub = new Set(), take = (a, b, how) => { pairs.push({ a, b, how }); ua.add(a); ub.add(b); };
  if (ids) { const by = new Map(lb.map((x) => [x.id, x])); for (const a of la) { const b = a.id !== undefined && by.get(a.id); if (b && !ub.has(b)) take(a, b, 'id'); } }
  for (const [ka, kb, how] of keys) { const by = new Map(); for (const b of lb) if (!ub.has(b)) { const k = kb(b); if (k !== null) (by.get(k) || by.set(k, []).get(k)).push(b); } for (const a of la) if (!ua.has(a)) { const l = by.get(ka(a)); if (l?.length) take(a, l.shift(), how); } }
  return { pairs, gone: la.filter((x) => !ua.has(x)), added: lb.filter((x) => !ub.has(x)) };
}
const both = (f, how) => [f, f, how], bare = ({ id, ...x }) => JSON.stringify(x);
const spot = (d = [0, 0, 0]) => { const f = (s) => (x) => { const p = x.at && Array.isArray(x.at) ? x.at : Array.isArray(x.pos) ? x.pos : Number.isFinite(x.x) ? [x.x, x.y || 0, x.z ?? x.top ?? 0] : null; return p && p.every(Number.isFinite) ? p.slice(0, 2).map((v, i) => Math.round((v + s * d[i]) / 20)).join() : null; }; return [f(1), f(0), 'place']; };

export function matchModels(A, B, { way = 'auto' } = {}) {
  const ids = way === 'ids' || (way === 'auto' && ((!!A.uid && A.uid === B.uid) || idsHold(A, B))), lists = {}; let shift = null, members;
  if (ids) {
    const by = new Map(B.members.map((m) => [m.id, m])), used = new Set(), first = []; for (const a of A.members) { const b = by.get(a.id); if (b) { used.add(b.id); first.push({ a, b, how: 'id' }); } }
    shift = shiftOf(first); const d = shift || [0, 0, 0], inA = new Set(first.map((p) => p.a)), at = (m) => (shift ? moved(m, d) : m), back = new Map(), left = A.members.filter((a) => !inA.has(a)).map((a) => { const m = at(a); back.set(m, a); return m; }), rest = byPlace(left, B.members.filter((b) => !used.has(b.id)));
    for (const p of first) { const [, , turned] = memberCost(at(p.a), p.b); if (turned && far(at(p.a).start, p.b.end) <= TOL && far(at(p.a).end, p.b.start) <= TOL) p.turned = true; }
    members = { pairs: [...first, ...rest.pairs.map((p) => ({ ...p, a: back.get(p.a) }))], gone: rest.gone.map((m) => back.get(m)), added: rest.added };
  } else {
    shift = findShift(A, B); const back = new Map(), PA = shift ? A.members.map((a) => { const m = moved(a, shift); back.set(m, a); return m; }) : A.members, r = byPlace(PA, B.members), was = (m) => back.get(m) || m;
    members = { pairs: r.pairs.map((p) => ({ ...p, a: was(p.a) })), gone: r.gone.map(was), added: r.added };
  }
  lists.members = members;
  const memberOf = new Map(members.pairs.map((p) => [p.a.id, p.b.id])), turned = new Set(members.pairs.filter((p) => p.turned).map((p) => p.a.id)), other = (e) => (e === 'start' ? 'end' : 'start');
  // a joint: what it joins and at which ends; then the same place with another kind of joint
  const joins = (c, map) => [...new Set(membersOf(c))].map((id) => (map ? memberOf.get(id) || '-' + id : id)).sort().join('+') + '|' + endsOf(c).map(([id, e]) => (map ? (memberOf.get(id) || '-') + ':' + (turned.has(id) ? other(e) : e) : id + ':' + e)).sort().join('+'), held = (c, map) => { const e = endsOf(c)[0]; return e ? (map ? (memberOf.get(e[0]) || '-' + e[0]) + ':' + (turned.has(e[0]) ? other(e[1]) : e[1]) : e[0] + ':' + e[1]) : null; };
  lists.connections = pairUp(A.connections, B.connections, ids, [[(c) => c.type + '|' + joins(c, true), (c) => c.type + '|' + joins(c), 'place'], [(c) => joins(c, true), (c) => joins(c), 'place'], [(c) => held(c, true), (c) => held(c), 'place']]);
  const connOf = new Map(lists.connections.pairs.map((p) => [p.a.id, p.b.id])), here = spot(shift || undefined), on = (id) => { const [o, ...r] = String(id).split('.'), n = memberOf.get(o) || connOf.get(o) || o; return [n, ...r].join('.'); };
  for (const k of ['footings', 'stairs', 'bolts']) lists[k] = pairUp(A[k] || [], B[k] || [], ids, [both(bare, 'place'), here]);
  for (const k of ['plant', 'gens']) lists[k] = pairUp(A[k] || [], B[k] || [], ids, [both(bare, 'place'), both((x) => x.kind + '|' + (x.rec?.name || ''), 'name')]);
  lists.welds = pairUp(A.welds || [], B.welds || [], ids, [[(w) => w.on.map(on).sort().join() + w.type, (w) => [...w.on].sort().join() + w.type, 'place']]);
  lists.rc = pairUp(A.rc?.elements || [], B.rc?.elements || [], ids, [both(bare, 'place'), both((x) => (x.kind || '') + '|' + (x.name || x.mark || ''), 'name')]);
  { const line = (d) => (w) => [...w.a, ...w.b, w.z0].map((v, i) => Math.round((v + (d ? shift?.[i === 4 ? 2 : i % 2] || 0 : 0)) / 20)).join();   // generic walls, and those of block or brick: by the line they stand on
    for (const k of ['genericWalls', 'masonry']) lists[k] = pairUp(A[k] || [], B[k] || [], ids, [both(({ no, ...w }) => bare(w), 'place'), [line(true), line(false), 'place'], both(line(false), 'place')]); }
  { const bareW = ({ id, no, was, ...w }) => JSON.stringify(w), at = (d) => (w) => { const p = middleOfCover(w); return p && w.kind + '|' + p.map((v, i) => Math.round((v + (d ? shift?.[i] || 0 : 0)) / 20)).join(); };   // surfaces of sheets: by the place of their middle
    lists.covers = pairUp(A.covers || [], B.covers || [], ids, [both(bareW, 'place'), [at(true), at(false), 'place'], both(at(false), 'place'), both((w) => w.name || null, 'name')]); }
  const axis = (s) => ['x', 'y'].flatMap((w) => (s.grids?.[w] || []).map((g) => ({ ...g, axis: w }))), at = (d) => (g) => g.axis + '|' + Math.round(g.at + (d ? (shift?.[g.axis === 'x' ? 0 : 1] || 0) : 0)), high = (d) => (l) => String(Math.round(l.z + (d ? shift?.[2] || 0 : 0)));
  lists.grids = pairUp(axis(A), axis(B), false, [both((g) => g.axis + '|' + g.label, 'name'), [at(true), at(false), 'place']]); lists.levels = pairUp(A.levels, B.levels, false, [both((l) => l.name, 'name'), [high(true), high(false), 'place']]);
  for (const [k, name] of [['moreGrids', (x) => x.name || x.label || null], ['workPlanes', (x) => x.name || null], ['ownConns', (x) => x.name || null], ['groups', (x) => x.name || null], ['coverShapes', (x) => x.name || null], ['trimShapes', (x) => x.name || null]]) lists[k] = pairUp(A[k] || [], B[k] || [], ids, [both(name, 'name'), both(bare, 'place')]);
  lists.profiles = pairUp(A.profiles || [], B.profiles || [], false, [both((x) => x.name.toUpperCase(), 'name')]); lists.phases = pairUp(A.phases || [], B.phases || [], false, [both((x) => x.n, 'name')]);
  return { way: ids ? 'ids' : 'place', shift, lists, memberOf, connOf, turned };
}
