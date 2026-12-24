/* SPDX-License-Identifier: Apache-2.0 */
/**
 * aisc/describe.js — a connection as built, in plain geometry for the checks: its parts with their steel, its bolts with every ply they go through, its welds as
 * lines. It knows no kind of connection, so a new kind is described without a change here. No DOM. mm, MPa.
 *
 *   describe(state, conn, built) → {
 *     conn, type, kind, info, params, design,
 *     parts   Map part id → { id, part, own (true: the connection's), prof, name, mat (aisc/materials.js: { ok, fy, fu, … } | { ok: false, reason }) }
 *     groups  [{ ids: [part id …] in the bolts' order, plies: [{ id, t }], n, e1, e2 (axes: along the bolts and across), c (middle), pts: [[x, y]], bolts: [{ bolt, at, d, grade, plies: [{ part, h, face, t }] }], anchor, shared (true: another connection's plate is on these bolts too; it is not among the plies) }]
 *             bolts that go through the same parts in the same order
 *     welds   [{ weld, kind, size, a, b (part ids), hand, lines: [[p, q]] (world, one per side of the plate … see weldLinesOf), sides, known (false: where it runs is not worked out) }]
 *     outline(part)  a plate's loops, arcs in steps · plain(part)  is it a plain rectangle
 *     bad     texts: everything the model itself says is wrong with the connection, a warning as much as an error, and the errors of its members; preferred: what is allowed but not advised; far: of bad, bolts of a row farther apart than J3.6(a); asides: what is for a member's own design
 *   }
 *   shapeOf(ply | part, face)      { edges, holes } of a part's face, in the holes' own plane (bolts.js clear, elements.js blockPaths)
 *   onFace(part, face, v)          a world vector in that plane, and offFace the point → [x, y]
 *   chord(part, face, p, u)        the steel across the part through p along u: { a, b, width } or null
 *   loadAt(group | { c, n, e1, e2 }, { F, P, M }) → { Fx, Fy, Fz, Mz, Mx, My }   a force F at P and a moment M, at the middle of a group, in its own axes (n: +Fz)
 */
import { add, sub, mul, dot, cross, norm, len, toWorld, toLocal } from '../geom.js';
import { freeEdges, boltedHoles, onlyPreferred, farApart } from '../bolt-limits.js';
import { seams } from '../hand-welds.js';
import { kindOfType } from '../conn-kinds.js';
import { materialOf } from './materials.js';
import { outlineOf, tessellate, isRectangle } from '../plate.js';
import { chords } from './gusset.js';

const productOf = (prof, own) => (prof.kind === 'PL' ? 'plate' : prof.kind === 'RHS' ? 'hss-rect' : prof.kind === 'CHS' ? (/^PIPE/i.test(prof.name) ? 'pipe' : 'hss-round') : 'shape');
const thickOf = (k) => k.tf || k.t || k.tw || 0;

/** seen: a Map kept by who describes the same joint many times with other sizes (conn-size.js): the lines of a weld between two pieces that are as before are not looked for again. */
export function describe(state, conn, built, { seen = null } = {}) {
  const also = conn.extra?.shareWith || null, ours = (id) => id === conn.id || (also !== null && id === also);   // a plate that another connection of the pair makes for both (a through-plate): its plate and its welds are this one's too
  const parts = new Map(), put = (id) => {
    if (parts.has(id)) return parts.get(id);
    const part = built.byId.get(id); if (!part) return null;
    const prof = part.profile, p = { id, part, prof, own: ours(part.conn), name: prof.name, member: part.member || null, formed: !!(part.curve || part.bends?.list?.length || part.bends?.length), mat: materialOf(part.material, { product: productOf(prof), thickness: thickOf(prof) }) };
    parts.set(id, p); return p;
  };
  for (const p of built.parts) if (ours(p.conn)) put(p.id);
  const mine = built.bolts.filter((b) => b.conn === conn.id || b.also === conn.id), list = new Map(mine.map((b) => [b, []])), set = new Set(mine);
  if (mine.length) for (const q of boltedHoles(built, (b) => set.has(b))) { const s = dot(sub(q.at, q.bolt.head), q.bolt.axis); put(q.part.id); list.get(q.bolt).push({ id: q.part.id, part: q.part, h: q.h, face: q.h.face, t: q.t, s, at: q.at }); }
  const groups = new Map();
  for (const [bolt, through] of list) {
    const plies = through.filter((q) => !q.part.conn || ours(q.part.conn)), shared = plies.length < through.length;
    plies.sort((a, b) => a.s - b.s); const key = plies.map((q) => q.id + ':' + q.face + (q.h.wall || '')).join('|') + '/' + bolt.d + bolt.grade;
    // the same parts from the other side are the same joint
    const back = plies.slice().reverse().map((q) => q.id + ':' + q.face + (q.h.wall || '')).join('|') + '/' + bolt.d + bolt.grade, g = groups.get(key) || groups.get(back);
    const at = plies.length ? plies.reduce((s, q) => add(s, mul(q.at, 1 / plies.length)), [0, 0, 0]) : bolt.head, row = { bolt, at, d: bolt.d, grade: bolt.grade, plies: g && !groups.get(key) ? plies.slice().reverse() : plies };
    if (shared) (g || row).shared = true;
    if (g) g.bolts.push(row); else groups.set(key, { ids: plies.map((q) => q.id), shared: false, bolts: [row], anchor: bolt.kind === 'ANCHORBOLT', d: bolt.d, grade: bolt.grade });
  }
  for (const g of groups.values()) {
    g.shared ||= g.bolts.some((b) => b.shared);
    const b0 = g.bolts[0]; g.n = norm(b0.bolt.axis); if (dot(g.n, b0.plies.length > 1 ? sub(b0.plies[b0.plies.length - 1].at, b0.plies[0].at) : g.n) < 0) g.n = mul(g.n, -1);
    const q = b0.plies[0], f = q?.part.frame; g.e1 = f ? norm(sub(f.x, mul(g.n, dot(f.x, g.n)))) : norm(Math.abs(g.n[2]) < 0.9 ? cross(g.n, [0, 0, 1]) : [1, 0, 0]); g.e2 = cross(g.n, g.e1);
    g.c = mul(g.bolts.reduce((s, b) => add(s, b.at), [0, 0, 0]), 1 / g.bolts.length); g.pts = g.bolts.map((b) => { const r = sub(b.at, g.c); return [dot(r, g.e1), dot(r, g.e2)]; });
    g.plies = b0.plies.map((p) => ({ id: p.id, t: p.t, face: p.face }));
  }
  const memberOf = (id) => state.members.find((m) => m.id === id) || null, welds = [];
  for (const w of built.welds) {
    const mineW = ours(w.conn), hand = w.hand && w.between.some((id) => parts.get(id)?.own); if (!mineW && !hand) continue;
    const a = put(w.between[0]), b = put(w.between[1]); if (!a || !b) continue;
    welds.push({ weld: w, kind: w.kind, size: w.size || 0, a: a.id, b: b.id, hand: !!w.hand, ...(seen ? once(seen, w, a.part, b.part, () => weldLinesOf(w, a.part, b.part, memberOf)) : weldLinesOf(w, a.part, b.part, memberOf)) });
  }
  const ids = kindIds(conn); for (const id of ids) put(id);
  return { state, conn, type: conn.type, kind: kindOfType(conn.type), info: built.infos?.get?.(conn.id) || {}, params: conn.params || {}, design: conn.design || {}, built, parts, groups: [...groups.values()], welds, outline: (part) => { const o = outlineOf(part); return [o.pts, ...(o.inner || [])].map((l) => tessellate(l, 3)); }, plain: (part) => isRectangle(outlineOf(part), part.length, part.profile.b), bad: [...new Set((built.problems || []).filter((p) => (p.ref === conn.id && !onlyPreferred(p) && !p.aside) || (p.hard && ids.includes(p.ref))).map((p) => p.text))], far: (built.problems || []).filter((p) => p.ref === conn.id && farApart(p)).map((p) => p.text), asides: (built.problems || []).filter((p) => p.ref === conn.id && p.aside).map((p) => p.text), preferred: (built.problems || []).filter((p) => p.ref === conn.id && onlyPreferred(p)).map((p) => p.text) };
}
function once(seen, w, a, b, find) { const of = (p) => ({ ...p, profile: p.profile.name, holes: 0 }), key = JSON.stringify([w.kind, w.length, w.both, w.path, of(a), of(b)]); if (!seen.has(key)) seen.set(key, find()); return seen.get(key); }
const kindIds = (c) => [...(kindOfType(c.type)?.ids || []).map((k) => c[k]), ...(c.braces || []).map((b) => b.id)].filter(Boolean);

/**
 * A weld's lines in the model. By hand: its own path. A connection's: the edges of the plate that touch the other part, which must come to the length the weld is
 * listed with (within 5 % or 10 mm); otherwise known is false, and what needs its lines is not checked. sides: how many fillets run beside each line.
 */
export function weldLinesOf(w, a, b, memberOf = () => null) {
  const pairs = (path) => path.slice(1).map((p, i) => [path[i], p]);
  if (w.hand) { const sides = w.both && !w.pathFar ? 2 : 1, on = [w.path, ...(w.pathFar ? [w.pathFar] : [])].filter(Boolean); return { lines: on.flatMap(pairs), sides, known: !(w.pitch > 0) && on.length > 0 }; }
  const plate = b.profile.kind === 'PL' ? b : a.profile.kind === 'PL' ? a : null; if (!plate) return { lines: [], sides: 1, known: false };
  const other = plate === b ? a : b, all = seams(plate, other, { memberOf }).filter((s) => s.at.part === plate.id && s.at.kind === 'edge' && s.at.edge >= 0 && s.at.v > 0);
  const off = mul(plate.frame.v, -plate.profile.t / 2), lines = all.flatMap((s) => pairs(s.path).map((q) => q.map((p) => add(p, off)))), sum = lines.reduce((s, [p, q]) => s + len(sub(q, p)), 0);
  const sides = w.both || w.kind === 'fillet' ? 2 : 1;
  for (const n of [sides, 1, 2]) if (sum > 0 && Math.abs(sum * n - w.length) <= Math.max(10, 0.05 * w.length)) return { lines, sides: n, known: true };
  return { lines, sides, known: false };
}

const planeAxis = (part, face) => (face === 'web' ? part.frame.v : part.frame.u);
export const onFace = (part, face, v) => [dot(v, part.frame.x), dot(v, planeAxis(part, face))];
export const atFace = (part, face, p) => { const l = toLocal(part.frame, p, part.voff || 0); return [l.x, face === 'web' ? l.v : l.u]; };
/** A part's face as its holes see it. welded: lines (world) along which an edge is held by a weld, so it is not free. shut: where a web meets its flanges; long: the piece's length. */
export function shapeOf(part, face, welded = []) {
  const k = part.profile;
  const flat = welded.map((l) => l.map((p) => atFace(part, face, p))), on = (p) => flat.some(([a, b]) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, s = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L; return s > -2 && s < L + 2 && Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / L < 2; });
  return { edges: freeEdges(part, face).filter(([a, b]) => !on([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])), holes: part.holes.filter((h) => h.face === face).map((h) => (h.slot ? { ...h, slot: { run: h.slot.run, angle: h.slot.a || 0 } } : h)), ...(face === 'web' && k.tf > 0 ? { shut: [1, -1].map((s) => [[-1, s * (k.d / 2 - k.tf)], [part.length + 1, s * (k.d / 2 - k.tf)]]), long: part.length } : {}) };
}
/** The steel of a part's face through p along u: a plate by its outline, a web or a flange by its edges (a closed edge, such as a web's at its flange, is taken where the section ends). */
export function chord(part, face, p, u) {
  const L = Math.hypot(...u), d = [u[0] / L, u[1] / L], k = part.profile, h = face === 'web' ? (k.depth ?? k.d) / 2 : (k.kind === 'PL' ? k.b : k.width) / 2;
  const loops = k.kind === 'PL' && part.outline ? null : [[[0, -h], [part.length, -h], [part.length, h], [0, h]]];
  const span = chords(loops || plateLoops(part), p, d).find(([a, b]) => a <= 1e-6 && b >= -1e-6); if (!span) return null;
  return { a: span[0], b: span[1], width: span[1] - span[0], d };
}
function plateLoops(part) { const e = freeEdges(part, 'plate'), out = []; let cur = []; for (const [a, b] of e) { cur.push(a); if (Math.hypot(b[0] - cur[0][0], b[1] - cur[0][1]) < 1e-6) { out.push(cur); cur = []; } } return out; }

export function loadAt(g, { F, P, M = [0, 0, 0] }) {
  const m = add(cross(sub(P, g.c), F), M);
  return { Fx: dot(F, g.e1), Fy: dot(F, g.e2), Fz: dot(F, g.n), Mx: dot(m, g.e1), My: dot(m, g.e2), Mz: dot(m, g.n) };
}
/** The middle and the axes of welds, for loadAt and weldgroup.js: lines in the plane of the joint. n: square to that plane. Null when they are not in one plane. */
export function weldPlane(lines, n) {
  const N = norm(n), L = lines.reduce((s, [p, q]) => s + len(sub(q, p)), 0); if (!(L > 0)) return null;
  const c = mul(lines.reduce((s, [p, q]) => add(s, mul(add(p, q), len(sub(q, p)) / 2)), [0, 0, 0]), 1 / L), d0 = sub(lines[0][1], lines[0][0]), e1 = norm(sub(d0, mul(N, dot(d0, N)))), e2 = cross(N, e1);
  if (lines.some((l) => l.some((p) => Math.abs(dot(sub(p, c), N)) > 3))) return null;
  return { n: N, c, e1, e2, flat: lines.map((l) => l.map((p) => { const r = sub(p, c); return [dot(r, e1), dot(r, e2)]; })) };
}
