/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — codes only; the app words them (confined-ui.js) */
/**
 * mas/confined-edit.js — a castillo or a dala put in, moved and taken out of a confined wall, by what its record says (`at`, `off`, `levels` of confined-rec.js). Pure: no DOM, no words. Nothing is changed here: each gives the patch.
 *
 *   putIn(w, walls, kind, v) → { ok, patch, back }        kind 'k': a castillo with its centre at x = v; 'd': a dala with its underside at z = v. back: one that had been taken out there comes back
 *   takeOut(w, walls, kind, id) → { ok, patch, wall, both }        wall: the one that says it, which is another one for a castillo of another wall; both: [wall id] the others that lose it too
 *   moveTo(w, walls, kind, id, v) → as putIn
 *     or { why, check?, vars? }        why: 'room' (check: what confined.js says of the place) | 'fixed' (it stands where the norm or something else puts it; vars.by: K.why or D.why) | 'gone' | what checkMasonry says
 *   canMove(piece) canTake(piece)      piece: a castillo or a dala of confinedOf
 *   at(C, kind, v, reach) → the castillo (also one of another wall) or dala at that place, or null        takenAt(w, x) → the number in `off` near x, or null
 *   onCourse(C, z, but) → underside of a dala with its middle near z, down or up to the top of a course; but: the id of the one that moves, from which no course is counted
 *   kept(w, patch) → the patch, and `conf` when an end or an opening goes elsewhere: what was put in and taken out by hand counts from a, and has to stay where it is
 */
import { patchMasonry } from './mas-rec.js';
import { confinedOf } from './confined.js';
import { lineOf } from './confined-place.js';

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
export function takenAt(w, x) { const al = w.conf.k.along; return (w.conf.off || []).filter((v) => Math.abs(v - x) <= al / 2).sort((a, b) => Math.abs(a - x) - Math.abs(b - x))[0] ?? null; }
export function onCourse(C, z, but = null) {
  const { w } = C, h = w.conf.d.h, M = w.piece.h + w.joint, low = C.ds.filter((d) => d.opening === undefined && d.id !== but && d.z1 <= z).at(-1)?.z1 ?? 0; return r3(low + Math.max(1, Math.round((z - h / 2 - low) / M)) * M);
}

export function putIn(w, walls, kind, v) {
  if (kind === 'k') { const off = takenAt(w, v); if (off !== null) return tried(w, walls, kind, put(w.conf, 'off', w.conf.off.filter((x) => x !== off)), { back: true }); }
  return tried(w, walls, kind, put(w.conf, LIST[kind], [...(w.conf[LIST[kind]] || []), r3(v)]));
}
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
  const conf = p.why === 'hand' ? without(w, kind, kind === 'k' ? p.x : p.z0) : w.conf; return conf ? tried(w, walls, kind, put(conf, LIST[kind], [...(conf[LIST[kind]] || []), r3(v)])) : { why: 'gone' };
}

export function kept(w, patch) {
  if (!isConf(w) || patch.conf !== undefined || !(w.conf.at || w.conf.off) || !['a', 'b', 'open'].some((k) => patch[k] !== undefined)) return patch;
  const r = patchMasonry(w, patch); if (!r.ok) return patch;
  const n = r.w, L0 = lineOf(w).L, L1 = lineOf(n).L, al = w.conf.k.along, moved = !same(w.a, n.a) && same(w.b, n.b) ? L1 - L0 : 0, was = w.open || [], now = n.open || [];
  const jamb = (x) => { if (was.length !== now.length) return null; for (const [i, o] of was.entries()) { const q = now[i]; if (near(x, o.at - al / 2, 2)) return q.at - al / 2; if (near(x, o.at + o.w + al / 2, 2)) return q.at + q.w + al / 2; } return null; };
  const go = (x) => x + moved, off = (w.conf.off || []).map((x) => (x <= al ? x : x >= L0 - al ? x + L1 - L0 : jamb(x) ?? go(x))).map(r3), at2 = (w.conf.at || []).map(go).map(r3), conf = put(put(w.conf, 'at', at2), 'off', off);
  return same(conf, w.conf) ? patch : { ...patch, conf };
}
