/* SPDX-License-Identifier: Apache-2.0 */
/**
 * edit-builtup.js — a tapered welded I-beam (builtup.js) trimmed, split and joined as the one beam it is: its web and its two flanges together,
 * the depth where it is cut worked out from its two ends, the holes of each plate where they are in the model. No DOM. Millimeters.
 *
 *   trimBuiltup(kit, state, built, id, target, o)   the change to make: { run(tx) → { holes, bare }, drop }, for edit-members.js; throws the reason it cannot
 *   splitBuiltup(kit, state, built, id, how, gap, locked)   { run(tx) → [ids of the webs] }
 *   joinBuiltup(tx, kit, aId, bId, locked)          the second one becomes part of the first
 * kit: what edit-members.js looks at a member with { look, reachOf, planTrim, planSplit, stationsOf, sayCut, piecesOf, repoint, no, conn, endOf, MIN_PIECE }.
 */
import { add, sub, mul, dot, len, frame, toWorld } from './geom.js';
import { addBuiltup, builtupOf, updateBuiltup } from './builtup.js';
import { membersOf } from './conn-kinds.js';
import { onPlates, putOnPlates } from './edge-carry.js';
import { joinGroupOf } from './groups.js';

const ROLES = ['web', 'bottom', 'top'], tidy = (n) => Math.round(n * 1e4) / 1e4 + 0, r3 = (n) => Math.round(n * 1000) / 1000 + 0;

function ready(kit, state, id, locked) {
  const B = builtupOf(state, id); if (!B) throw kit.no('builtup');
  for (const r of ROLES) if (locked.has(B[r].id)) throw kit.no('locked');
  const w = (state.welds || []).find((q) => ROLES.some((r) => q.on.includes(B[r].id))); if (w) throw kit.no('hand-weld', { id: w.no || w.id });
  return B;
}
const depthAt = (B, s) => B.spec.d0 + (B.spec.d1 - B.spec.d0) * s / B.spec.L;
/** The sizes of the stretch a → b of it. */
function sizes(kit, B, a, b) {
  const d0 = r3(depthAt(B, a)), d1 = r3(depthAt(B, b)); if (Math.min(d0, d1) < 10 || Math.max(d0, d1) > 5000) throw kit.no('builtup-depth');
  return { ...B.spec, P: add(B.P, mul(B.x, a)).map(r3), d0, d1, L: r3(b - a) };
}
const whole = (kit, state, built, B) => { const own = new Set(ROLES.map((r) => B[r].id)); return Object.fromEntries(ROLES.map((r) => [r, { ...kit.look(state, built, B[r]), own }])); };
/** Holes in the model: { h, p, x, v }, and one of them on the plate m. */
const placed = (m, list) => { const f = frame(m.start, m.end, m.rotation); return list.map((h) => ({ h, p: toWorld(f, h.x, h.y, 0, 0), x: f.x, v: f.v })); };
function seated(m, q) {
  const f = frame(m.start, m.end, m.rotation), d = sub(q.p, f.o), over = dot(f.v, q.v) < 0, { id: _i, ...h } = q.h, k = { ...h, x: tidy(dot(d, f.x)), y: tidy(dot(d, f.u)) };
  if (h.slot && over) k.slot = { ...h.slot, a: (180 - h.slot.a) % 180 };
  if (h.cone && over) k.cone = { ...h.cone, side: h.cone.side === 'far' ? 'near' : 'far' };
  return k;
}
const apart = (e) => Object.assign(e, { join: true });   // another of those selected may fit between
const now = (tx, id) => tx.s.members.find((m) => m.id === id);

export function trimBuiltup(kit, state, built, id, target, { end, gap, fit, conn }, locked) {
  const B = ready(kit, state, id, locked), S = whole(kit, state, built, B); if (fit) throw kit.no('fit-builtup');
  const { which, x } = kit.reachOf(state, S.web, target, end), out = which === 'end' ? 1 : -1, s = x - out * gap, s0 = which === 'start' ? s : 0, s1 = which === 'end' ? s : B.spec.L;
  if (s1 - s0 < kit.MIN_PIECE) throw kit.no('trim-short', { min: kit.MIN_PIECE });
  const to = { kind: 'plane', p: add(B.P, mul(B.x, s)), n: B.x }, spec = sizes(kit, B, s0, s1), plans = ROLES.map((r) => kit.planTrim(state, built, S[r], to, which, 0, false, conn === 'take' ? 'take' : 'stop'));
  return { drop: plans.flatMap((p) => p.drop || []), run(tx) {
    const keep = ROLES.map((r, i) => placed(B[r], B[r].holes.filter((h) => plans[i].holes.some((k) => k.id === h.id))));
    for (const r of ROLES) if (B[r].gen) tx.detachMember(B[r].id);
    const was = onPlates(tx, ROLES.map((r) => B[r].id));
    updateBuiltup(tx, tx.s, B.web.id, spec);
    ROLES.forEach((r, i) => { const m = now(tx, B[r].id); if (keep[i].length || plans[i].lost) tx.updateMember(m.id, { holes: keep[i].map((q) => ({ ...seated(m, q), id: q.h.id })), rigid: true }); });
    putOnPlates(tx, was, { to: (id) => id, open: true });
    return { holes: plans.reduce((n, p) => n + p.lost, 0) };
  } };
}

export function splitBuiltup(kit, state, built, id, how, gap, locked) {
  const B = ready(kit, state, id, locked), S = whole(kit, state, built, B), L = B.spec.L, cuts = kit.stationsOf(state, S.web, how, gap); if (cuts.some((x) => x <= 0 || x >= L)) throw kit.no('split-off');
  const runs = kit.piecesOf(L, cuts, gap), spec = runs.map(([a, b]) => sizes(kit, B, a, b)), n = runs.length - 1;
  const own = (Q, s) => dot(sub(add(B.P, mul(B.x, s)), Q.m.start), B.x) / dot(Q.f.x, B.x), plans = kit.sayCut(how, cuts, S.web.a, () => ROLES.map((r) => { const Q = S[r]; return kit.planSplit(state, built, Q, runs.map(([a, b], i) => [i ? own(Q, a) : 0, i < n ? own(Q, b) : Q.L]), locked); }));
  return { run(tx) {
    const holes = ROLES.map((r, k) => { const by = new Map(placed(B[r], B[r].holes).map((q) => [q.h.id, q])); return plans[k].holes.map((l) => l.map((h) => by.get(h.id))); }), was = structuredClone(Object.fromEntries(ROLES.map((r) => [r, B[r]])));
    for (const r of ROLES) if (B[r].gen) tx.detachMember(B[r].id); const tied = onPlates(tx, ROLES.map((r) => B[r].id));
    const made = [Object.fromEntries(ROLES.map((r) => [r, B[r].id]))], edges = (r, i) => (was[r].preps || []).filter((g) => g.edge % 2 === 0 || (g.edge === 3 && i === 0) || (g.edge === 1 && i === n));
    for (let i = 1; i <= n; i++) {
      const N = addBuiltup(tx, { ...spec[i], x: B.x, up: B.up, material: was.web.material, phase: was.web.phase, name: was.web.name }); made.push(N);
      ROLES.forEach((r, k) => {
        const { name, finish, material, noLift, asmAs } = was[r]; tx.updateMember(N[r], { name, material, rigid: true, ...(finish ? { finish } : {}), ...(noLift ? { noLift } : {}), ...(asmAs ? { asmAs } : {}) });
        for (const q of holes[k][i]) tx.addHole(N[r], seated(now(tx, N[r]), q)); for (const { id: _g, ...g } of edges(r, i)) tx.addPrep(N[r], g);
      });
    }
    updateBuiltup(tx, tx.s, B.web.id, spec[0]);
    ROLES.forEach((r, k) => { const m = now(tx, B[r].id); tx.updateMember(m.id, { rigid: true, holes: holes[k][0].map((q) => ({ ...seated(m, q), id: q.h.id })), ...(was[r].preps?.length ? { preps: edges(r, 0) } : {}) }); });
    ROLES.forEach((r, k) => { for (const [c, i] of plans[k].conns) if (i) kit.repoint(tx, c, B[r].id, made[i][r]); for (const [w, i] of plans[k].welded) if (i) { const x = now(tx, w); tx.setAttach([w], made[i].web, x.weld || 0); } });
    const piece = (p) => { const s = dot(sub(p, B.P), B.x); let k = 0, d = Infinity; runs.forEach(([a, b], i) => { const e = Math.max(a - s, s - b, 0); if (e < d) { d = e; k = i; } }); return k; };
    putOnPlates(tx, tied, { to: (on, p) => { const r = ROLES.find((q) => B[q].id === on); return p ? made[piece(p)][r] : made.map((k) => k[r]); } });
    const q = tx.s.weldQc?.asm?.[B.web.id]; if (q) tx.setWeldOverrides(made.slice(1).map((k) => ({ scope: 'asm', id: k.web })), q);
    for (const r of ROLES) joinGroupOf(tx.s, B[r].id, made.map((k) => k[r]));   // each new plate is in the group of the one it was cut off
    return made.map((k) => k.web);
  } };
}

/** B told from its other end when it runs the other way. */
const turned = (B) => ({ ...B, P: add(B.P, mul(B.x, B.spec.L)), x: mul(B.x, -1), spec: { ...B.spec, d0: B.spec.d1, d1: B.spec.d0 } });
export function joinBuiltup(tx, kit, aId, bId, locked) {
  const st = tx.s, A = ready(kit, st, aId, locked), B0 = ready(kit, st, bId, locked), B = dot(A.x, B0.x) < 0 ? turned(B0) : B0, p = A.spec, q = B.spec; if (A.web.id === B0.web.id) throw kit.no('join-two');
  for (const r of ROLES) {
    const a = A[r], b = B0[r]; if (a.material.toUpperCase() !== b.material.toUpperCase()) throw kit.no('join-material'); if ((a.finish || '').toUpperCase() !== (b.finish || '').toUpperCase()) throw kit.no('join-finish'); if ((a.phase || 1) !== (b.phase || 1)) throw kit.no('join-phase');
    if (a.preps?.length || b.preps?.length) throw kit.no('join-prepped');
  }
  if (['bf', 'tf', 'tw', 'weld'].some((k) => Math.abs((p[k] || 0) - (q[k] || 0)) > 0.01)) throw kit.no('join-profile');
  if (dot(A.x, B.x) < 0.99999 || dot(A.up, B.up) < 0.99999) throw apart(kit.no('join-line'));
  const aFirst = dot(sub(B.P, A.P), A.x) > 0, [F, G] = aFirst ? [A, B] : [B, A], gap = sub(G.P, add(F.P, mul(F.x, F.spec.L)));
  if (len(gap) > 1) throw apart(kit.no('join-line'));
  if (Math.abs(F.spec.d1 - G.spec.d0) > 0.5 || Math.abs((F.spec.d1 - F.spec.d0) / F.spec.L - (G.spec.d1 - G.spec.d0) / G.spec.L) > 1e-3) throw apart(kit.no('join-taper'));
  const mine = new Set(ROLES.map((r) => A[r].id)), theirs = new Set(ROLES.map((r) => B0[r].id));
  for (const c of st.connections) { const on = membersOf(c); if (on.some((k) => theirs.has(k)) || on.some((k) => mine.has(k) && kit.endOf(st, c, k) === (aFirst ? 'end' : 'start')) || (!aFirst && on.some((k) => mine.has(k)))) throw kit.no('join-conn-any', kit.conn(c)); }
  const guests = st.members.filter((m) => m.attach === B0.web.id && !theirs.has(m.id)); for (const m of guests) if (locked.has(m.id)) throw kit.no('locked-other', { name: m.name || m.id });
  const keep = ROLES.map((r) => [...placed(A[r], A[r].holes).map((k) => ({ ...k, id: k.h.id })), ...placed(B0[r], B0[r].holes)]);
  for (const r of ROLES) for (const m of [A[r], B0[r]]) if (m.gen) tx.detachMember(m.id); const tied = onPlates(tx, ROLES.flatMap((r) => [A[r].id, B0[r].id])), into = new Map(ROLES.flatMap((r) => [[A[r].id, A[r].id], [B0[r].id, A[r].id]]));
  for (const m of guests) tx.setAttach([m.id], A.web.id, m.weld || 0);
  updateBuiltup(tx, tx.s, A.web.id, { ...p, P: F.P.map(r3), d0: F.spec.d0, d1: G.spec.d1, L: r3(F.spec.L + G.spec.L) });
  // when the first one begins somewhere else its line runs as before
  ROLES.forEach((r, k) => { const m = now(tx, A[r].id), old = keep[k].filter((h) => h.id); tx.updateMember(m.id, { rigid: true, holes: old.map((h) => ({ ...seated(m, h), id: h.id })) }); for (const h of keep[k]) if (!h.id) tx.addHole(m.id, seated(m, h)); });
  putOnPlates(tx, tied, { to: (on) => into.get(on) });
  tx.removeMembers([B0.top.id, B0.bottom.id, B0.web.id]);
  return A.web.id;
}
