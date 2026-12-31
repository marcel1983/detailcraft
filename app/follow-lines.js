/* SPDX-License-Identifier: Apache-2.0 */
/**
 * follow-lines.js: the steel that goes with its level or grid line when that is moved (the window: follow-lines-ui.js). No DOM. mm.
 *
 *   levelShifts(state, rows) → [{ kind: 'level', key, now, z, d }]      rows: [{ name, z, was? }] as they will be set; was: the name the level has now
 *   gridShifts(state, id, next) → { list: [{ kind: 'grid', grid, axis, key, at, d }], unknown: [label], turned }      id: '' the first grid, else a further one; next: its record as it will be
 *   shiftAt(state, shifts, p, tol) → [dx, dy, dz] of a point, or null
 *   planFollow(state, shifts, { marks, tol, made, without }) → {
 *       whole: [{ v, refs }]      moved as they are, with what is welded to them      stretch: [{ id, start, end, len: [was, now], by, holes }]      feet: [{ id, v }]
 *       detach: [ids], stays: [{ ref, why, said? }], left: { rc, stairs }, moves: [ids of members, welded parts aside], n }
 *       made: pieces of a rack, platform or form go too, let go from it      without: Map id → why, those to leave
 *   applyFollow(tx, plan, { onFail }) inside a change, after the lines are set      onFail(id, error): on a trial only; without it the error is thrown and all of it rolls back
 *   tryFollow(state, change, shifts, o) → { plan, problems: [ref], sent: [{ id, x }] }      on a copy; change(tx) sets the lines; o as planFollow's, and built
 *   newLines(state, plan) → [[a, b]] of what moves, at its new place
 *
 * An END of a member goes when it is on the line or level as it was, within `tol`: both ends alike, the member is moved; else it gets longer, shorter or another slope. So a column that runs
 * through a level without an end there stays, and a beam between two lines stays. Purlins and joists go up or down as much as what they rest on does under them. All is judged on the model before the change, so two levels that trade places move each end once.
 */
import { add, sub, mul, dot, len, norm, dist } from './geom.js';
import { gridsOf, gridPoint, gridLocal, gridWays } from './grids.js';
import { transformRefs, moveXf, plantMoves } from './transform.js';
import { lockedIds } from './lock.js';
import { frozenIds } from './send-rec.js';
import { changedIn } from './send-guard.js';
import { membersOf } from './conn-kinds.js';
import { purlinCrossings } from './purlin.js';
import { getProfile } from './profiles.js';
import { seatAt } from './foot-rec.js';
import { isPartCut } from './part-cuts.js';
import { bindPoints } from './analysis.js';
import { restretch, heldFromEnd, MIN_PIECE } from './edit-members.js';
import { build } from './build.js';
import { tried } from './model.js';

export const ON = 0.5, SHIFT = 0.04;
const R3 = (v) => Math.round(v * 1000) / 1000 + 0, moves = (v) => !!v && v.some((x) => Math.abs(x) >= SHIFT), same = (a, b) => dist(a, b) < 1e-6, NONE = [0, 0, 0];

export function levelShifts(state, rows) {
  const was = new Map(state.levels.map((l) => [l.name, l.z]));
  return rows.filter((r) => was.has(r.was)).map((r) => ({ kind: 'level', key: r.was, now: String(r.name).trim(), z: was.get(r.was), d: R3(Number(r.z) - was.get(r.was)) })).filter((s) => Math.abs(s.d) >= SHIFT);
}

/** One axis: a line is known by its label. When each place that had a line still has one, lines were only added or named anew: none moved. */
function axisShifts(was, now, off) {
  const at = new Map(now.map((l) => [l.label, l.at + off]));
  if (was.every((l) => now.some((n) => Math.abs(n.at + off - l.at) < SHIFT))) return { list: [], unknown: [] };
  return { list: was.filter((l) => at.has(l.label)).map((l) => ({ key: l.label, at: l.at, d: R3(at.get(l.label) - l.at) })).filter((s) => Math.abs(s.d) >= SHIFT), unknown: was.filter((l) => !at.has(l.label) && !now.some((n) => Math.abs(n.at + off - l.at) < SHIFT)).map((l) => l.label) };
}
export function gridShifts(state, id, next) {
  const G = gridsOf(state).find((g) => g.id === (id || '')), out = { list: [], unknown: [], turned: false }; if (!G) return out;
  const put = (axis, r, more = {}) => { out.list.push(...r.list.map((s) => ({ kind: 'grid', grid: G.id, axis, ...s, ...more }))); out.unknown.push(...r.unknown); };
  if (G.main) { put('x', axisShifts(G.x, next.x, 0)); put('y', axisShifts(G.y, next.y, 0)); return out; }
  const N = { ...G, ...next, main: false }, turn = (v) => Math.abs(v - 360 * Math.round(v / 360)) < 1e-6;
  if (N.kind !== G.kind) { out.turned = true; return out; }
  if (G.kind === 'radial') {   // the rays keep their ways: the center moves, and the rings
    const ray = new Map(N.x.map((l) => [l.label, l.at + N.turn])); if (G.x.some((l) => ray.has(l.label) && !turn(ray.get(l.label) - l.at - G.turn))) { out.turned = true; return out; }
    const c = [R3(N.at[0] - G.at[0]), R3(N.at[1] - G.at[1])]; put('y', axisShifts(G.y, N.y, 0));
    if (Math.hypot(...c) >= SHIFT) out.list.push({ kind: 'grid', grid: G.id, axis: 'c', key: G.name, at: 0, d: R3(Math.hypot(...c)), c });
    return out;
  }
  if (!turn(N.turn - G.turn) || Math.abs((N.cross ?? 90) - (G.cross ?? 90)) > 1e-6) { out.turned = true; return out; }
  const o = gridLocal(G, gridPoint(N, 0, 0)); put('x', axisShifts(G.x, N.x, o[0])); put('y', axisShifts(G.y, N.y, o[1])); return out;
}

/** Which line of each family of G a point stands on: { x, y } the line or null, far: it is past where they end. */
function linesAt(G, p, tol) {
  const q = gridLocal(G, p), rad = G.kind === 'radial', W = rad ? null : gridWays(G), sin = rad ? 0 : Math.abs(W.U[0] * W.W[1] - W.U[1] * W.W[0]), off = (axis, l) => (rad ? (axis === 'x' ? q[1] * Math.sin(Math.min(90, Math.abs(q[0] - l.at)) * Math.PI / 180) : Math.abs(q[1] - l.at)) : Math.abs(q[axis === 'x' ? 0 : 1] - l.at) * sin);
  const near = (axis) => { let b = null; for (const l of G[axis]) { const d = off(axis, l); if (d < tol && (!b || d < b.d)) b = { l, d }; } return b?.l || null; }, inside = (axis, v) => G[axis].length > 0 && v > G[axis][0].at - tol && v < G[axis].at(-1).at + tol;
  const x = near('x'), y = near('y'); return { x, y, far: !(x && y) && !((x && (rad || inside('y', q[1]))) || (y && inside('x', q[0]))) };
}

export function shiftAt(state, shifts, p, tol = ON) {
  const v = [0, 0, 0], levels = shifts.filter((s) => s.kind === 'level'), lines = shifts.filter((s) => s.kind === 'grid');
  if (levels.length) { let b = null; for (const l of state.levels) { const d = Math.abs(p[2] - l.z); if (d < tol && (!b || d < b.d)) b = { l, d }; } v[2] = (b && levels.find((s) => s.key === b.l.name)?.d) || 0; }
  if (lines.length) {
    const all = gridsOf(state), G = all.find((g) => g.id === lines[0].grid), on = linesAt(G, p, tol), d = (axis) => (on[axis] && lines.find((s) => s.axis === axis && s.key === on[axis].label)?.d) || 0;
    // where the grids of two wings meet: what stands on the other one's lines, past the end of this one's, is the other one's
    if ((on.x || on.y) && !(on.far && all.some((g) => { if (g === G) return false; const o = linesAt(g, p, tol); return (o.x || o.y) && !o.far; }))) {
      if (G.kind === 'radial') { const r = [p[0] - G.at[0], p[1] - G.at[1]], L = Math.hypot(...r) || 1, c = lines.find((s) => s.c)?.c || [0, 0], k = d('y'); v[0] = c[0] + k * r[0] / L; v[1] = c[1] + k * r[1] / L; }
      else { const W = gridWays(G), a = d('x'), b = d('y'); v[0] = a * W.U[0] + b * W.W[0]; v[1] = a * W.U[1] + b * W.W[1]; }
    }
  }
  return moves(v) ? v.map(R3) : null;
}

export function planFollow(state, shifts, { marks = null, tol = ON, made = false, without = new Map() } = {}) {
  const out = { whole: [], stretch: [], feet: [], detach: [], stays: [], left: { rc: 0, stairs: 0 }, moves: [], n: 0 }; if (!shifts.length) return out;
  tol = Math.max(ON, tol);
  const by = new Map(state.members.map((m) => [m.id, m])), kids = new Map(), locked = lockedIds(state), sent = frozenIds(state).asm, at = (p) => shiftAt(state, shifts, p, tol) || NONE;
  for (const m of state.members) if (m.attach && by.has(m.attach)) (kids.get(m.attach) || kids.set(m.attach, []).get(m.attach)).push(m);
  const want = new Map(), borne = new Map(), gone = new Set(), stays = (id, why, said) => { want.delete(id); gone.add(id); out.stays.push({ ref: { kind: 'member', id }, why, ...(said ? { said } : {}) }); };
  for (const m of state.members) if (!by.has(m.attach)) { const a = at(m.start), b = at(m.end); if (moves(a) || moves(b)) want.set(m.id, { a, b }); }

  // purlins and joists go up and down with what they rest on: as much as the line of it does where they cross it, so also when a rafter gets another slope
  if ([...want].some(([id, w]) => w.a[2] || w.b[2] || (!same(w.a, w.b) && Math.abs(by.get(id).start[2] - by.get(id).end[2]) > ON))) {
    const on = new Map(), rest = (id, s) => { if (by.has(id) && by.has(s)) (on.get(id) || on.set(id, new Set()).get(id)).add(s); };
    for (const c of purlinCrossings(state)) rest(c.purlin, c.support); for (const c of state.connections) if (c.type === 'joistseat') rest(c.joist, c.support);
    /** The height of the line s→e where the line p→q crosses it in plan, and how far along: null when they run side by side. */
    const cross = (s, e, p, q) => { const d = sub(e, s), g = sub(q, p), n = d[0] * g[1] - d[1] * g[0]; if (Math.abs(n) < 1e-3 * Math.hypot(d[0], d[1]) * Math.hypot(g[0], g[1]) || !n) return null; const k = ((p[0] - s[0]) * g[1] - (p[1] - s[1]) * g[0]) / n; return { k, z: s[2] + k * d[2] }; };
    /** How far a support goes up or down under a purlin; NaN: it is not under it any more. */
    const rise = (m, S) => { const w = want.get(S.id), o = want.get(m.id) || { a: NONE, b: NONE }; if (!w) return 0; const u = cross(S.start, S.end, m.start, m.end), v = cross(add(S.start, w.a), add(S.end, w.b), add(m.start, o.a), add(m.end, o.b)); return !u || !v ? (same(w.a, w.b) ? w.a[2] : NaN) : v.k < Math.min(0, u.k) - 0.02 || v.k > Math.max(1, u.k) + 0.02 ? NaN : v.z - u.z; };
    const lifts = (id, under) => [...under].map((s) => rise(by.get(id), by.get(s))), even = (l) => l.every((z) => Math.abs(z - l[0]) < ON), done = new Set();
    for (let k = 0, more = true; k < 4 && more; k++) {   // one may rest on another
      more = false;
      for (const [id, under] of on) {
        const w = want.get(id); if (done.has(id) || by.has(by.get(id).attach)) continue; if (w && (w.a[2] || w.b[2])) { borne.set(id, under); done.add(id); continue; }   // on the level itself
        const l = lifts(id, under), z = R3(l[0]); if (!even(l) || Math.abs(z) < SHIFT) continue;
        want.set(id, { a: [w?.a[0] || 0, w?.a[1] || 0, z], b: [w?.b[0] || 0, w?.b[1] || 0, z] }); borne.set(id, under); done.add(id); more = true;
      }
    }
    for (const [id, under] of on) if (!done.has(id) && !by.has(by.get(id).attach) && lifts(id, under).some((z) => !(Math.abs(z) < SHIFT))) stays(id, 'supports');
  }

  // what cannot go, and why
  for (const [id, w] of [...want]) {
    const m = by.get(id), own = [m, ...(kids.get(id) || [])];
    if (own.some((q) => locked.has(q.id))) { stays(id, 'locked'); continue; }
    if (own.some((q) => sent.has(marks?.asmOf.get(q.id) || q.id))) { stays(id, 'sent'); continue; }
    if (without.has(id)) { const why = without.get(id); stays(id, why.why || why, why.said); continue; }
    if (same(w.a, w.b)) continue;
    const s = add(m.start, w.a), e = add(m.end, w.b), was = sub(m.end, m.start), is = sub(e, s), d = norm(was), up = (v) => Math.abs(norm(v)[2]) > 0.999999;
    if (m.type === 'plate' || m.curve?.kind || m.bends?.length || m.outline || m.shell || m.builtup || m.role) stays(id, 'shape');
    else if (len(is) < MIN_PIECE || dot(is, was) <= 0 || up(was) !== up(is)) stays(id, 'short');
    else if (kids.has(id) && len(sub(norm(is), d)) > 1e-7) stays(id, 'welded');
  }
  // pieces that a rack, a platform or a form made: with all of its own, alike, or let go from it
  const groups = () => { const g = new Map(); for (const [id, w] of want) if (same(w.a, w.b)) { const k = w.a.join(); const q = g.get(k) || g.set(k, { v: w.a, refs: [] }).get(k); for (const m of [by.get(id), ...(kids.get(id) || [])]) q.refs.push({ kind: 'member', id: m.id }); } return [...g.values()]; };
  const loose = new Set(groups().flatMap((g) => plantMoves(state, g.refs, moveXf(...g.v)).loose)); for (const [id, w] of want) if (!same(w.a, w.b) && by.get(id).gen) loose.add(id);
  for (const id of loose) { const top = by.has(by.get(id).attach) ? by.get(id).attach : id; if (!want.has(top)) continue; if (made) out.detach.push(id); else stays(top, 'made'); }

  // what goes up with its supports stays when one of them does
  for (let again = true; again;) { again = false; for (const [id, under] of borne) if (want.has(id) && [...under].some((q) => gone.has(q))) { stays(id, 'supports'); out.detach = out.detach.filter((q) => q !== id); again = true; } }

  out.whole = groups();
  const depth = (m) => { const p = getProfile(m.profile, state.profiles); return p ? Math.max(p.depth, p.width) : 0; };
  for (const [id, w] of want) {
    out.moves.push(id); if (same(w.a, w.b)) continue;
    const m = by.get(id), start = add(m.start, w.a).map(R3), end = add(m.end, w.b).map(R3), L = dist(m.start, m.end), now = dist(start, end), x = norm(sub(m.end, m.start));
    out.stretch.push({ id, start, end, len: [L, now], by: moves(w.a) && !moves(w.b) ? now - L : 0, holes: !!(m.holes?.length || m.studs || m.cuts?.some(isPartCut)) });
    for (const q of kids.get(id) || []) {   // welded to it near an end: it goes with that end
      const k = dot(sub(mul(add(q.start, q.end), 0.5), m.start), x), end = k < L / 2 ? w.a : w.b, v = Math.min(k, L - k) <= depth(m) ? end : sub(w.a, mul(x, dot(w.a, x))).map(R3); if (!moves(v)) continue;   // away from the ends: only what the whole line moved sideways
      const g = out.whole.find((y) => same(y.v, v)) || out.whole[out.whole.push({ v, refs: [] }) - 1]; g.refs.push({ kind: 'member', id: q.id });
    }
  }

  // footings: with the column whose base plate is tied to it, else by their own place
  const tied = new Map(); for (const c of state.connections) if (c.type === 'baseplate' && c.extra?.footing) (tied.get(c.extra.footing) || tied.set(c.extra.footing, []).get(c.extra.footing)).push(c.column);
  const shafts = state.footings.length ? state.members.filter((m) => m.type === 'column').map((m) => ({ id: m.id, p: m.start[2] <= m.end[2] ? m.start : m.end })) : [];
  /** The columns whose foot is on it, when no base plate says so. */
  const standing = (f) => { const r = (f.rotation || 0) * Math.PI / 180, c = Math.cos(r), s = Math.sin(r); return shafts.filter(({ p }) => { const x = p[0] - f.x, y = p[1] - f.y; return Math.abs(x * c + y * s) <= f.L / 2 && Math.abs(y * c - x * s) <= f.B / 2 && Math.abs(p[2] - seatAt(f, p[0], p[1]).top) < 300; }).map((q) => q.id); };
  for (const f of state.footings) {
    let v = at([f.x, f.y, f.top]); const own = v, cols = tied.get(f.id) || standing(f);
    if (cols.length) { const l = cols.map((id) => { const m = by.get(id), w = want.get(id); return m && w ? (m.start[2] <= m.end[2] ? w.a : w.b) : NONE; }); if (l.some((q) => !same(q, l[0])) || (cols.some((id) => gone.has(id)) && moves(own))) { out.stays.push({ ref: { kind: 'footing', id: f.id }, why: 'supports' }); continue; } v = l[0]; }
    if (moves(v)) out.feet.push({ id: f.id, v });
  }
  for (const f of out.feet) { const g = out.whole.find((y) => same(y.v, f.v)) || out.whole[out.whole.push({ v: f.v, refs: [] }) - 1]; g.refs.push({ kind: 'footing', id: f.id }); }
  const any = (...l) => l.some((p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite) && moves(at(p)));
  for (const e of state.rc?.elements || []) if (any(e.a, e.b, [e.x, e.y, e.z0], [e.x, e.y, e.z1], [e.x, e.y, e.top])) out.left.rc++;
  for (const s of state.stairs || []) if (any([s.x, s.y, s.z])) out.left.stairs++;
  out.n = out.moves.length + out.feet.length; return out;
}

export function applyFollow(tx, plan, { onFail = null } = {}) {
  if (tx.s.analysis?.supports && tx.s.analysis.cases) tx.s.analysis = bindPoints(tx.s, tx.s.analysis);   // its supports and loads are of the member ends they stand at, so they go too
  for (const id of plan.detach) tx.detachMember(id);
  for (const g of plan.whole) if (g.refs.length) transformRefs(tx, tx.s, g.refs, moveXf(...g.v));
  const now = new Map(plan.stretch.length ? tx.s.members.map((m) => [m.id, m]) : []), done = [];
  for (const q of plan.stretch) {
    const m = now.get(q.id);
    try { tx.updateMember(q.id, { start: q.start, end: q.end, ...(q.by ? heldFromEnd(m, q.by) : {}) }); done.push(q); } catch (e) { if (!onFail) throw e; onFail(q.id, e); }
  }
  restretch(tx, done);   // the loads on all of them at once
  return { moved: plan.n };
}

export function tryFollow(state, change, shifts, o = {}) {
  const without = new Map(o.without || []); let plan, after, sent = [];
  for (let k = 0; k < 8; k++) {
    plan = planFollow(state, shifts, { ...o, without }); const failed = [];
    after = tried(state, (tx) => { change(tx); applyFollow(tx, plan, { onFail: (id, e) => failed.push([id, { why: 'said', said: e.message || String(e) }]) }); });
    if (failed.length) { for (const [id, why] of failed) without.set(id, why); sent = []; continue; }
    sent = changedIn(state, after); if (!sent.length) break;
    // a piece sent to production would change with what is joined to it: that stays too
    const asm = new Set(sent.map((q) => q.id)), held = new Set(state.members.filter((m) => asm.has(o.marks?.asmOf.get(m.id) || m.id)).map((m) => m.id)), go = new Set(plan.moves), out = state.connections.map(membersOf).filter((l) => l.some((id) => held.has(id))).flat().filter((id) => go.has(id) && !without.has(id));
    if (!out.length) break; for (const id of out) without.set(id, 'beside-sent');
  }
  const count = (l) => { const m = new Map(); for (const p of l) if (p.ref) m.set(p.ref, (m.get(p.ref) || 0) + 1); return m; }, was = count((o.built || build(state)).problems), is = count(build(after).problems);
  return { plan, sent, problems: [...is].filter(([ref, n]) => n > (was.get(ref) || 0)).map(([ref]) => ref) };
}

export function newLines(state, plan) {
  const by = new Map(state.members.map((m) => [m.id, m]));
  return [...plan.whole.flatMap((g) => g.refs.filter((r) => r.kind === 'member').map((r) => by.get(r.id)).filter(Boolean).map((m) => [add(m.start, g.v), add(m.end, g.v)])), ...plan.stretch.map((q) => [q.start, q.end])];
}
