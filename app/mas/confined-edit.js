/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — codes only; the app words them (confined-ui.js) */
/**
 * mas/confined-edit.js — a castillo or a dala put in, moved and taken out of a confined wall, by what its record says (`at`, `off`, `levels` of confined-rec.js). Pure: no DOM, no words. Nothing is changed here: each gives the patch.
 *
 *   putIn(w, walls, kind, v) → { ok, patch, wall, both, back, at }        kind 'k': a castillo with its centre at x = v; 'd': a dala with its underside at z = v. back: one that had been taken out there comes back, at: where; then wall and both are as in takeOut
 *   bring(q, walls) → as putIn: q of takenOf stands there again
 *   takeOut(w, walls, kind, id) → { ok, patch, wall, both }        wall: the one that says it, which is another one for a castillo of another wall; both: [wall id] the others that lose it too
 *   moveTo(w, walls, kind, id, v) → as putIn. On the place of one that was taken out: that is no longer said
 *     or { why, check?, vars? }        why: 'room' (check: what confined.js says of the place) | 'fixed' (it stands where the norm or something else puts it; vars.by: K.why or D.why) | 'gone' | what checkMasonry says
 *   canMove(piece) canTake(piece)      piece: a castillo or a dala of confinedOf
 *   at(C, kind, v, reach) → the castillo (also one of another wall) or dala at that place, or null        takenAt(w, walls, x) → one of takenOf near x, or null
 *   takenOf(w, walls) → [{ x, wall, off, r }] the castillos of w that were taken out, those of a crossing that another wall has too. wall, off: the one that says it, and its number; r: half of what it took of w
 *   onCourse(C, z, but) → underside of a dala with its middle near z, down or up to the top of a course; but: the id of the one that moves, from which no course is counted
 *   kept(w, patch) → the patch, and `conf` when an end or an opening goes elsewhere: what was put in and taken out by hand counts from a, and has to stay where it is. What was taken out beside an opening goes with it, and is forgotten when the opening is gone or needs none there
 */
import { patchMasonry } from './mas-rec.js';
import { confinedOf } from './confined.js';
import { lineOf, lookAt } from './confined-place.js';

const r3 = (v) => Math.round(v * 1000) / 1000 + 0, near = (a, b, d = 1) => Math.abs(a - b) <= d, isConf = (w) => w?.way === 'confined' && !!w.conf, ROOM = { k: 'hand-room', d: 'level-room' }, LIST = { k: 'at', d: 'levels' };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), put = (conf, k, list) => { const { [k]: _, ...c } = conf; return { ...c, ...(list.length ? { [k]: list } : {}) }; };
/** The places that were asked for and have no room. */
const rooms = (C, kind) => C.checks.filter((c) => c.id === ROOM[kind] && c.vars.by);

/** With that conf: is it taken, and has all that was asked for by hand still room? */
function tried(w, walls, kind, conf, more = {}) {
  const r = patchMasonry(w, { conf }); if (!r.ok) return r; const n = { ...r.w, id: w.id, phase: w.phase }, was = rooms(confinedOf(w, walls), kind), now = rooms(confinedOf(n, walls.map((v) => (v.id === w.id ? n : v))), kind), bad = now.find((c) => !was.some((q) => same(q.vars, c.vars)));
  return bad ? { why: 'room', check: bad } : { ok: true, patch: { conf: n.conf }, ...more };
}

export const canMove = (p) => p.why === 'hand' || p.why === 'between' || p.why === 'mid', canTake = (p) => p.along !== undefined || p.of !== undefined || p.why === 'hand';   // every castillo; of the dalas only one put in by hand
export function at(C, kind, v, reach = 0) {
  const near1 = (l, a, b) => l.map((p) => [Math.max(p[a] - v, v - p[b], 0), p]).filter(([d]) => d <= reach).sort((p, q) => p[0] - q[0])[0]?.[1] || null;
  return kind === 'k' ? near1([...C.ks, ...C.shared], 'x0', 'x1') : near1(C.ds.filter((d) => d.opening === undefined), 'z0', 'z1');
}
/** Who says that the castillo at x of w was taken out: w, or the wall that it is shared from, or the one over that. */
function saidBy(w, A, x, seen = new Set()) {
  seen.add(w); const near1 = (w.conf.off || []).filter((v) => Math.abs(v - x) <= w.conf.k.along).sort((a, b) => Math.abs(a - x) - Math.abs(b - x))[0]; if (near1 !== undefined) return { wall: w, off: near1 };
  for (const { v, m, own } of A.near.get(w) || []) if (!own && m.ok && !seen.has(v) && Math.abs(m.x2 - x) <= w.conf.k.along) { const r = saidBy(v, A, on(v, m), seen); if (r) return r; }
  return null;
}
const on = (o, m) => (m.kind === 'line' ? (m.end === 'a' ? o.conf.k.along / 2 : lineOf(o).L - o.conf.k.along / 2) : (m.x0 + m.x1) / 2);   // where on its owner the castillo of a crossing is
export function takenOf(w, walls) {
  const al = w.conf.k.along, out = (w.conf.off || []).map((off) => ({ x: off, wall: w, off, r: 0 })), A = lookAt(walls), lost = confinedOf(w, walls).crossings.filter((c) => !c.own && c.why === 'removed').map((c) => c.with);
  for (const { v, m, own } of A.near.get(w) || []) { const q = !own && lost.includes(v.id) && saidBy(v, A, on(v, m)); if (q && !out.some((p) => p.wall === q.wall && p.off === q.off)) out.push({ x: r3(m.x2), ...q, r: (lineOf(v).across + al) / 2 - 1 }); }
  return out;
}
/** One of this wall near its place; one of a crossing wherever another would stand in it. */
export function takenAt(w, walls, x) { const al = w.conf.k.along, far = (p) => Math.abs(p.x - x); return takenOf(w, walls).filter((p) => far(p) <= Math.max(al / 2, p.r)).sort((a, b) => far(a) - far(b))[0] || null; }
const outOf = (conf, off) => put(conf, 'off', (conf.off || []).filter((x) => x !== off));
/** It stands there already, or was asked for there: nothing would change. */
const there = (w, walls, kind, v, but = null) => { const q = kind === 'k' ? 'x' : 'z', bad = rooms(confinedOf(w, walls), kind).find((c) => near(c.vars[q], v)); return { why: 'room', check: bad || { id: ROOM[kind], status: 'note', vars: { [q]: v, by: kind } } }; };
export function onCourse(C, z, but = null) {
  const { w } = C, h = w.conf.d.h, M = w.piece.h + w.joint, low = C.ds.filter((d) => d.opening === undefined && d.id !== but && d.z1 <= z).at(-1)?.z1 ?? 0; return r3(low + Math.max(1, Math.round((z - h / 2 - low) / M)) * M);
}

/** One of takenOf stands there again. */
export const bring = (q, walls) => ({ ...tried(q.wall, walls, 'k', outOf(q.wall.conf, q.off)), back: true, at: q.x, wall: q.wall, both: backTo(q, walls) });
export function putIn(w, walls, kind, v) {
  if (kind === 'k') { const q = takenAt(w, walls, v); if (q) return bring(q, walls); }
  const C = confinedOf(w, walls), stand = kind === 'k' ? [...C.ks, ...C.shared].map((k) => k.x) : C.ds.filter((d) => d.opening === undefined).map((d) => d.z0); if ([...stand, ...(w.conf[LIST[kind]] || [])].some((x) => near(x, v))) return there(w, walls, kind, v);
  return tried(w, walls, kind, put(w.conf, LIST[kind], [...(w.conf[LIST[kind]] || []), r3(v)]));
}
/** The other walls that get it back. */
const backTo = ({ wall, off }, walls) => { const n = { ...wall, conf: outOf(wall.conf, off) }, had = new Set(confinedOf(wall, walls).crossings.filter((c) => c.done).map((c) => c.with)); return confinedOf(n, walls.map((v) => (v.id === wall.id ? n : v))).crossings.filter((c) => c.own && c.done && !had.has(c.with)).map((c) => c.with); };
const without = (w, kind, v) => { const k = LIST[kind], l = w.conf[k] || [], i = l.findIndex((x) => near(x, v)); return i < 0 ? null : put(w.conf, k, l.filter((_, j) => j !== i)); };
export function takeOut(w, walls, kind, id) {
  const C = confinedOf(w, walls);
  if (kind === 'd') { const d = C.ds.find((q) => q.id === id); if (!d) return { why: 'gone' }; const conf = d.why === 'hand' && without(w, kind, d.z0); return conf ? { ok: true, patch: { conf }, wall: w, both: [] } : { why: 'fixed', vars: { by: d.why } }; }
  const s = C.shared.find((q) => q.id === id), v = s && walls.find((q) => q.id === s.of); if (s) return v ? takeOut(v, walls, kind, s.k) : { why: 'gone' };
  const k = C.ks.find((q) => q.id === id); if (!k) return { why: 'gone' }; if (k.why === 'hand') { const conf = without(w, kind, k.x); return conf ? { ok: true, patch: { conf }, wall: w, both: [...k.with] } : { why: 'gone' }; }
  return { ...tried(w, walls, kind, put(w.conf, 'off', [...(w.conf.off || []), k.x])), wall: w, both: [...k.with] };
}
export function moveTo(w, walls, kind, id, v) {
  const C = confinedOf(w, walls), p = (kind === 'k' ? C.ks : C.ds).find((q) => q.id === id); if (!p) return { why: 'gone' }; if (!canMove(p)) return { why: 'fixed', vars: { by: p.why } };
  const conf = p.why === 'hand' ? without(w, kind, kind === 'k' ? p.x : p.z0) : w.conf; if (!conf) return { why: 'gone' }; if ((conf[LIST[kind]] || []).some((x) => near(x, v))) return there(w, walls, kind, v);
  const go = (c) => tried(w, walls, kind, put(c, LIST[kind], [...(c[LIST[kind]] || []), r3(v)])), q = kind === 'k' && takenAt(w, walls, v); if (!q || q.wall !== w) return go(conf);
  const c = outOf(conf, q.off), r = go(c); return r.ok ? r : { ...tried(w, walls, kind, c), back: true, at: q.x };   // where the norm wants one it is that one that stands there again
}

export function kept(w, patch) {
  if (!isConf(w) || patch.conf !== undefined || !(w.conf.at || w.conf.off) || !['a', 'b', 'open'].some((k) => patch[k] !== undefined)) return patch;
  const r = patchMasonry(w, patch); if (!r.ok) return patch;
  const n = r.w, L0 = lineOf(w).L, L1 = lineOf(n).L, al = w.conf.k.along, moved = !same(w.a, n.a) && same(w.b, n.b) ? L1 - L0 : 0, was = w.open || [], now = n.open || [];
  const framed = (v) => confinedOf(v, [v]).openings.map((q) => q.framed), F0 = patch.open === undefined ? [] : framed(w), F1 = patch.open === undefined ? [] : framed({ ...n, id: w.id }), to = (i) => (was.length === now.length ? i : now.findIndex((q) => same(q, was[i])));
  /** null: it is beside none; NaN: beside one that is gone, or that has no castillos now. */
  const jamb = (x) => { let out = null; for (const [i, o] of was.entries()) for (const [v, f] of [[o.at - al / 2, (q) => q.at - al / 2], [o.at + o.w + al / 2, (q) => q.at + q.w + al / 2]]) { if (!near(x, v, 2)) continue; const j = to(i); if (j >= 0 && !(F0[i] && !F1[j])) return f(now[j]); if (F0[i]) out = NaN; } return out; };
  const go = (x) => x + moved, off = (w.conf.off || []).map((x) => (x <= al ? x : x >= L0 - al ? x + L1 - L0 : jamb(x) ?? go(x))).filter((x) => !Number.isNaN(x)).map(r3), at2 = (w.conf.at || []).map(go).map(r3), conf = put(put(w.conf, 'at', at2), 'off', off);
  return same(conf, w.conf) ? patch : { ...patch, conf };
}
