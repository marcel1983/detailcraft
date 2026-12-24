/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-meet.js — what only shows when the joints of a model are put side by side. Used by build.js. No DOM. mm.
 *
 *   drillDoublers({ plates, bolts, worldHoles, holeConn, problems })
 *       before the bolts are joined: a doubler plate (conn-stiff.js) on the far side of a column's web gets the holes of the bolts another joint puts through
 *       that web, and those bolts grip it too and are as much longer
 *   weldsHeld(state, { byId, welds }) → [{ ref, text }]
 *       on the finished parts: a plate, an angle, a tee or a beam's flange welded to a member that ends before it does, so a part of the weld has no steel there
 *   pastEnd(c, S, P, B) → { over, all }   one such part, for the strength check too
 *   partsMeet(state, { parts }) → [{ ref, text }]
 *       two joints at one column: the column stiffeners and doublers of one, or its plate through a tube, in a part or in the beam of the other. Said on both.
 *
 * Nothing is moved: what cannot be made is said in words, on the joint it belongs to, and a joint with a problem is never "OK" in the strength check.
 */
import { add, sub, mul, dot, norm, frame, toWorld } from './geom.js';
import { membersOf, isBeamEnd, allParams } from './conn-kinds.js';
import { solids, straightSolid, obbOverlap, overlapOf } from './clash.js';
import { num } from './connections.js';
import { relength } from './bolt-rule.js';
import { hardware } from './bolt-size.js';
import { t } from './i18n.js';

const small = (s) => (/^\p{Lu}\p{Ll}/u.test(s || '') ? s[0].toLowerCase() + s.slice(1) : s || '');   // a part's name in a sentence
const ON = 0.5, NUT = 0.9;   // NUT: half a nut across its corners, by the bolt's diameter

export function drillDoublers({ plates, bolts, worldHoles, holeConn, problems }) {
  for (const p of plates) {
    if (!/\.db\d+$/.test(p.key)) continue;
    const s = p.r.sections[p.i], f = frame(p.start, p.end, p.rotation), T = s.t, W = Math.max(s.width, 0), mid = toWorld(f, f.len / 2, 0, 0), told = new Set();
    bolts.forEach((b, i) => {
      if (!b.conn || b.conn === p.conn || b.kind !== 'BOLT' || !(b.grip > 0)) return;
      const k = dot(b.axis, f.v); if (Math.abs(k) < 0.999) return;
      const s0 = dot(sub(mid, b.head), f.v) / k, at = add(b.head, mul(b.axis, s0)), q = sub(at, f.o), x = dot(q, f.x), y = dot(q, f.u), nut = (hardware(b)?.washerOd || 2 * NUT * b.d) / 2;
      const far = Math.abs(s0 - T / 2 - b.grip) < ON, near = Math.abs(s0 + T / 2) < ON;   // the doubler lies on the last ply, or on the first
      if (!far && !near) return;
      const edge = Math.min(x, f.len - x, W / 2 - Math.abs(y)); if (edge <= -nut) return;
      if (edge < nut && !told.has(b.conn)) { told.add(b.conn); for (const [ref, other] of [[p.conn, b.conn], [b.conn, p.conn]]) problems.push({ ref, text: t(ref === p.conn ? 'stiff.warn.doubler-bolts' : 'stiff.warn.bolts-doubler', { other }) }); }
      if (edge <= 0) return;
      const own = worldHoles.find((h) => h.target === p.attachTo && Math.hypot(...sub(sub(h.world, b.head), mul(b.axis, dot(sub(h.world, b.head), b.axis)))) < ON);
      worldHoles.push({ target: p.key, face: 'plate', world: at, d: own?.d0 ?? own?.d ?? b.d + 2 }); holeConn.push(b.conn);
      bolts[i] = { ...b, grip: b.grip + T, length: Math.ceil((b.length + T) / 5 - 1e-9) * 5, ...(near && !far ? { head: sub(b.head, mul(b.axis, T)) } : {}) }; if (b.std) bolts[i].length = relength(bolts[i]);
    });
  }
}

/** How far a part that is welded to a member runs past an end of it, at the side it is welded with: { over, all: how wide that side is along the member }. c: the beam's connection. */
export function pastEnd(c, S, P, B) {
  if (S.curve) return { over: 0, all: 0 };
  const dir = c.end === 'start' ? B.frame.x : mul(B.frame.x, -1); let pts;
  if (P === B) { const e = c.end === 'start' ? 0 : P.length, h = P.profile.depth / 2; pts = [h, -h].map((v) => toWorld(P.frame, e, 0, v, P.voff || 0)); }
  else { const { box } = P.curve ? straightSolid(P) : solids({ footings: [] }, { parts: [P] })[0], n = box.ax.map((a) => dot(a, dir)), k = n.reduce((m, v, i) => (Math.abs(v) > Math.abs(n[m]) + 1e-9 ? i : m), 0); pts = cornersOf(box, k, -Math.sign(n[k])); }
  const xs = pts.map((q) => dot(sub(q, S.frame.o), S.frame.x)), lo = Math.min(...xs), hi = Math.max(...xs);
  return { over: Math.max(0, -lo, hi - S.length), all: hi - lo };
}

const cornersOf = ({ c, ax, h }, k, s) => [1, -1].flatMap((i) => [1, -1].map((j) => { const [a, b] = [0, 1, 2].filter((q) => q !== k); return add(c, add(mul(ax[k], s * h[k]), add(mul(ax[a], i * h[a]), mul(ax[b], j * h[b])))); }));

export function weldsHeld(state, { byId, welds }) {
  const out = [], conns = new Map(state.connections.filter(isBeamEnd).map((c) => [c.id, c])), worst = new Map();
  for (const w of welds) {
    const c = w.conn && conns.get(w.conn); if (!c || w.hand || !w.between.includes(c.column)) continue;
    const S = byId.get(c.column), P = byId.get(w.between.find((id) => id !== c.column)), B = byId.get(c.beam); if (!S || !P || !B || /\.(cs|db)\d+$/.test(P.id)) continue;
    const { over, all } = pastEnd(c, S, P, B), key = c.id + '|' + P.id;
    if (over > ON && !(worst.get(key)?.over >= over)) worst.set(key, { c, P, over, all, beam: P === B });
  }
  const said = new Set();
  for (const { c, P, over, all, beam } of worst.values()) {
    const e = num(Math.min(over, all)), key = c.id + (P.role || '') + e; if (said.has(key)) continue; said.add(key);
    out.push({ ref: c.id, text: t(beam ? 'conn.warn.weld-off-beam' : 'conn.warn.weld-off', { part: small(P.role), id: P.id, member: c.column, e }) });
  }
  return out;
}

export function partsMeet(state, { parts }) {
  const out = [], at = new Map(), stiffened = (c) => { const p = allParams(c); return p.cstSides > 0 || p.dblT > 0 || p.wTube === 2; }, through = (c) => c.type === 'sheartab' && allParams(c).tubeWay === 2, moving = state.connections.filter((c) => isBeamEnd(c) && (stiffened(c) || through(c)));
  if (!moving.length) return out;
  const holds = new Set(moving.map((c) => c.column)); for (const c of state.connections) for (const id of membersOf(c)) if (holds.has(id)) (at.get(id) || at.set(id, []).get(id)).push(c);
  const wanted = new Set([...at.values()].flat().map((c) => c.id)), beams = new Map(), by = new Map(), solid = new Map();
  for (const p of parts) { if (p.conn && wanted.has(p.conn)) (by.get(p.conn) || by.set(p.conn, []).get(p.conn)).push(p); if (p.member) beams.set(p.member, p); }
  const of = (p) => { let s = solid.get(p.id); if (!s) solid.set(p.id, s = p.curve && !p.curve.kind ? [straightSolid(p)] : solids({ footings: [] }, { parts: [p] })); return s; }, mine = (p) => /\.(cs|db|rg)\d+$/.test(p.id), done = new Set();
  for (const c of moving) {   // two plates round one tube have no edge in each other: that they stand at one height is enough
    const thru = through(c), own = (by.get(c.id) || []).filter((p) => (thru ? true : mine(p)));
    for (const o of at.get(c.column)) {
      if (o.id === c.id || o.extra?.shareWith === c.id || c.extra?.shareWith === o.id || done.has(o.id + '|' + c.id)) continue;
      if (thru && through(o)) continue;   // two plates through one tube: said by the joints themselves (connections.js crossing)
      const beam = isBeamEnd(o) ? beams.get(o.beam) : null, theirs = [...(by.get(o.id) || []).filter((p) => thru || !mine(p) || /\.rg\d$/.test(p.id)), ...(beam ? [beam] : [])]; let worst = null;
      for (const a of own) for (const b of theirs) {
        if (/\.db\d+$/.test(a.id) && beam) continue;   // a beam's plates on a doubler: said where the doubler is made
        for (const A of of(a)) for (const B of of(b)) { if (!obbOverlap(A.box, B.box, 1)) continue; const r = /\.rg\d$/.test(a.id) && /\.rg\d$/.test(b.id) ? { depth: Math.min(a.profile.t, b.profile.t) } : overlapOf(A, B, 1); if (r && !(worst?.d >= r.depth)) worst = { a, b, d: r.depth }; }
      }
      if (!worst) continue; done.add(c.id + '|' + o.id);
      const d = num(Math.round(worst.d * 10) / 10), name = (p) => (p.member ? t('conn.meet.beam', { id: p.member }) : small(p.role)), v = { d, part: name(worst.a), theirs: name(worst.b) };
      out.push({ ref: c.id, text: t(thru ? 'sj.warn.thru-far' : 'stiff.warn.meet', { ...v, other: o.id }) }, { ref: o.id, text: t(thru ? 'sj.warn.far-thru' : 'stiff.warn.meet-other', { ...v, other: c.id }) });
    }
  }
  return out;
}
