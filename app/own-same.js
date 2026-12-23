/* SPDX-License-Identifier: Apache-2.0 */
/**
 * own-same.js — is the steel of two joints the same? What a connection of the user's makes is compared piece by piece with what it was made from, before it
 * may take its place. No DOM. Millimeters.
 *
 *   jointSteel(built, { parts, bolts, members, welds }) → what is compared: part ids, bolts (predicate), member ids, welds (predicate)
 *   sameSteel(a, b, marks?) → [sentence]: what is not the same, [] when all is
 * The same: as many pieces, holes, bolts and welds; every corner within CORNER; every hole within CORNER and HOLE in diameter; the same section, steel, weight,
 * bolt size, length and grade; as much weld of each size between the same pieces; the members stop at the same place with the same cuts. Marks, when given, too.
 */
import { add, sub, mul, dot, len, toWorld, endX } from './geom.js';
import { worldLoops } from './plate.js';
import { holeSpot } from './profiles.js';
import { t } from './i18n.js';

export const CORNER = 0.5, HOLE = 0.05;
const near = (p, q, tol = CORNER) => len(sub(p, q)) <= tol;
/** Every one of a has one of b of its own. */
const paired = (a, b, same) => { if (a.length !== b.length) return false; const left = [...b]; return a.every((x) => { const i = left.findIndex((y) => same(x, y)); if (i < 0) return false; left.splice(i, 1); return true; }); };

function corners(p) {
  if (p.profile.kind === 'PL') return [-1, 1].flatMap((k) => worldLoops(p, k * p.profile.t / 2, 90).flat());
  const l = p.profile.loops[0], at = l.length > 24 ? l.filter((_, i) => i % 4 === 0) : l;
  return ['start', 'end'].flatMap((e) => at.map(([u, v]) => toWorld(p.frame, endX(p, e, u, v), u, v, p.voff || 0)));
}
const holesOf = (p) => p.holes.map((h) => { const s = holeSpot(p.profile, h); return { at: toWorld(p.frame, h.x, s.u, s.v, p.voff || 0), d: h.d, run: h.slot?.run || 0, wall: h.wall ? 1 : 0 }; });
const cope = (c) => [c.kind, c.end, c.side, Math.round(c.length), Math.round(c.depth)].join();

export function jointSteel(built, { parts, bolts, members, welds }) {
  const ids = new Set(parts), one = (id) => built.byId.get(id), list = parts.map(one).filter(Boolean), where = new Map([...list.map((p) => [p.id, corners(p).reduce(add, [0, 0, 0])]), ...members.map((id) => [id, id])]);
  return {
    list: list.map((p) => ({ p, corners: corners(p), holes: holesOf(p) })), members: members.map(one).filter(Boolean).map((p) => ({ p, ends: [p.start, p.end], holes: holesOf(p), cuts: p.cuts.filter((c) => c.kind === 'cope').map(cope).sort().join('|') })),
    bolts: built.bolts.filter(bolts), welds: built.welds.filter((w) => welds(w, ids)).map((w) => ({ w, on: w.between.map((id) => ({ id, member: members.includes(id), at: where.get(id), n: corners(one(id)).length })) })),
  };
}
const sameHole = (a, b) => near(a.at, b.at) && Math.abs(a.d - b.d) <= HOLE && Math.abs(a.run - b.run) <= HOLE && a.wall === b.wall;
function sameBolt(a, b) {
  const d = sub(b.head, a.head), along = dot(d, a.axis);
  return a.kind === b.kind && a.d === b.d && Math.abs(a.length - b.length) < 0.1 && a.grade === b.grade && !!a.shop === !!b.shop && dot(a.axis, b.axis) > 0.9999 && Math.abs(along) <= 3 && len(sub(d, mul(a.axis, along))) <= CORNER;
}
/**
 * As much weld of each size between the same two, in one stretch or several. A piece welded on by hand as part of an assembly (build.js: `member`) only says its
 * size: its length there is the piece's own, and it is named with the assembly's main piece, whichever it stands on. There the size and the piece are what counts.
 */
function sameWelds(a, b, pair) {
  const sum = (l, id) => { const m = new Map(); for (const { w, on } of l) { const ids = on.map((q) => (q.member ? q.id : id(q.id))), k = [w.kind, Math.round((w.size || 0) * 100), !!w.field].join(), key = k + ':' + [...ids].sort().join('|'), g = m.get(key) || { k, ids, length: 0, loose: null }; g.length += w.length; if (w.member && !w.hand) g.loose = ids[1]; m.set(key, g); } return m; };
  const A = sum(a, (id) => pair.get(id)), B = sum(b, (id) => id), left = new Map(B);
  for (const [key, g] of [...A].sort((p, q) => !!p[1].loose - !!q[1].loose)) {
    const hit = left.has(key) ? key : [...left].find(([, h]) => h.k === g.k && (g.loose ? h.ids.includes(g.loose) : h.loose && g.ids.includes(h.loose)))?.[0]; if (!hit) return false;
    const h = left.get(hit); if (!g.loose && !h.loose && Math.abs(g.length - h.length) > Math.max(1, g.length * 0.004)) return false;
    left.delete(hit);
  }
  return !left.size;
}
export function sameSteel(a, b, marks = null) {
  const out = [], name = (p) => (p.name || p.role || p.profileName), pair = new Map(), left = [...b.list];
  if (a.list.length !== b.list.length) out.push(t('own.same.plates', { a: a.list.length, b: b.list.length }));
  for (const x of a.list) {
    const i = left.findIndex((y) => x.p.profile.kind === y.p.profile.kind && x.p.material === y.p.material && (x.p.profile.kind === 'PL' ? Math.abs(x.p.profile.t - y.p.profile.t) < 0.01 : x.p.profileName === y.p.profileName) && Math.abs(x.p.weight - y.p.weight) <= Math.max(0.002, x.p.weight * 1e-3) && paired(x.corners, y.corners, near));
    if (i < 0) { out.push(t('own.same.piece', { part: name(x.p) })); continue; }
    const [y] = left.splice(i, 1); pair.set(x.p.id, y.p.id);
    if (!paired(x.holes, y.holes, sameHole)) out.push(t('own.same.holes', { part: name(x.p) }));
    if (marks && marks[0].partMark.get(x.p.id) !== marks[1].partMark.get(y.p.id)) out.push(t('own.same.piece', { part: name(x.p) + ' ' + marks[0].partMark.get(x.p.id) }));
  }
  for (const x of a.members) {
    const y = b.members.find((q) => q.p.id === x.p.id); if (!y || !x.ends.every((e, i) => near(e, y.ends[i])) || x.cuts !== y.cuts) { out.push(t('own.same.end', { part: name(x.p) })); continue; }
    if (!paired(x.holes, y.holes, sameHole)) out.push(t('own.same.holes', { part: name(x.p) }));
  }
  if (!paired(a.bolts, b.bolts, sameBolt)) out.push(t('own.same.bolts'));
  if (!sameWelds(a.welds, b.welds, pair)) out.push(t('own.same.welds'));
  return [...new Set(out)];
}
