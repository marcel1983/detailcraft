/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — row ids and reasons */
/**
 * stair-check/concrete.js — the concrete round the anchors of a stair (its feet, posts, wall plates, hangers' plates and railing base plates), to ACI 318 chapter 17 (app/anchor/), and how
 * the plate over them bends when it is pulled. What the concrete is comes from `rec.check.anc` (steelstair/stair-check-rec.js), a record for each kind of place. No DOM. N, mm, MPa.
 *
 *   anchorsOf(G, part, n)  → { pts: [[a, b]], axes: [A, B], embed, d, grade, place 'floor' | 'over' | 'wall' } | null     the n anchors nearest to the part, on the concrete's face: for a wall a is level
 *                            and b up; for a floor a runs along `along` and b across it
 *   concrete(Q, { set, G, seen }, { at, rail, N: [pull of each], V: [a, b] together, both, fix })      the rows; without a record for the place the one row "not checked"
 *   pulled(Q, place, { at, one, size: [a, b], hold: [a, b], t, fy, push, fc })               the plate between what holds it and its anchors; hold < 0: an open section, held at its far side
 */
import { dot, sub, add, mul, norm, cross } from '../geom.js';
import { S, YIELD } from '../aisc/strength.js';
import { bearing } from '../aisc/base.js';
import { webStrip } from '../anchor/base.js';
import { anchorOf, common } from '../anchor/host.js';
import { anchorRows, sizeRows, worse } from '../anchor/group.js';
import { rowMaker } from '../aisc/strength.js';

const UP = [0, 0, 1];
export function anchorsOf(G, part, n, along = null) {
  if (!part || !n) return null; const mid = mul(add(part.start, part.end), 0.5), face = (b) => add(b.head, mul(b.axis, (b.proj || 0) + (b.grip || 0)));
  const list = (G.bolts || []).filter((b) => b.kind === 'ANCHORBOLT').map((b) => ({ b, p: face(b), far: Math.hypot(...sub(face(b), mid)) })).sort((x, y) => x.far - y.far).slice(0, n); if (list.length < n || list[n - 1].far > 1500) return null;
  const k = list[0].b, wall = Math.abs(k.axis[2]) < 0.7, c = mul(list.reduce((s, q) => add(s, q.p), [0, 0, 0]), 1 / n), flat = (v) => v && Math.hypot(v[0], v[1]) > 0.5 && norm([v[0], v[1], 0]), A = wall ? norm(cross(UP, k.axis)) : flat(along) || flat(sub(part.end, part.start)) || [1, 0, 0], B = wall ? UP : cross(UP, A);
  return { pts: list.map((q) => [dot(sub(q.p, c), A), dot(sub(q.p, c), B)]), mid: [dot(sub(mid, c), A), dot(sub(mid, c), B)], axes: [A, B], embed: k.length - (k.proj || 0) - (k.grip || 0), d: k.d, grade: k.grade, place: wall ? 'wall' : k.axis[2] < 0 ? 'floor' : 'over' };
}

export function concrete(Q, cx, { at, rail = false, N, V = [0, 0], both = false, fix = null }) {
  const { set, seen } = cx, open = (why, vars) => { Q.open('anchor', 'concrete', 'ACI 318 17', why, vars); return null; }, place = rail ? 'rail' : at?.place, raw = set.anc?.[place]; if (!raw) return open('breakout');
  if (set.method === 'ASD') return open('aci-asd'); if (!at) return open('anc-long'); if (!raw.ha) return open('aci-depth');
  const grade = set.anchor, a = anchorOf(raw, { d: at.d, embed: at.embed, grade }); if (a.why) return open(a.why, { grade });
  const X = (i, s) => Math.max(...at.pts.map((p) => s * p[i])), e = (i, s) => (raw[i ? 'ey' : 'ex'] ? X(i, s) + raw[i ? 'ey' : 'ex'] : Infinity), host = { from: 'typed', fc: raw.fc || set.fc, edges: { xp: e(0, 1), xm: e(0, -1), yp: e(1, 1), ym: e(1, -1) }, ha: raw.ha, cover: raw.cover || (place === 'floor' ? 75 : 50) }, base = { ...common(raw, host), ...a, stiff: false, grout: false, gone: false, barN: null, barV: null, comp: null }, n = at.pts.length;
  const R0 = rowMaker('LRFD'); sizeRows(R0, { ...base, rods: at.pts.map(([x, y]) => ({ x, y, N: 0, v: [0, 0] })) }); let rows = null, best = null;
  for (const s of both ? [1, -1] : [1]) { const R1 = rowMaker('LRFD'), got = anchorRows(R1, { ...base, rods: at.pts.map(([x, y], i) => ({ x, y, N: N[i], v: [s * V[0] / n, s * V[1] / n] })) }), top = Math.max(0, ...R1.rows.map((r) => r.ratio || 0)); rows = rows ? worse(rows, R1.rows) : R1.rows; if (!best || top > best.top) best = { got, top }; }
  for (const r of [...R0.rows, ...rows]) { const f = /^aci(BreakN|Pull|Blow|Pry|Both)$/.test(r.id) ? fix?.embed : /^aciSteel/.test(r.id) ? fix?.size : null; Q.rows.push({ ...r, vars: { ...(r.vars || {}), fix: f || null } }); }
  const was = seen.get(place), g = best.got; if (!was || best.top > was.top) seen.set(place, { top: best.top, host: { edges: host.edges, ha: host.ha, from: 'typed' }, a: { d: a.d, hef: a.hef, kind: a.kind, wide: a.wide }, turn: 0, plate: at.plate ? { N: at.plate[0], B: at.plate[1], x: at.mid?.[0] || 0, y: at.mid?.[1] || 0 } : null, base: false, boxes: g.boxes, hef: g.h, runs: g.runs, edge: g.edge, rods: g.rods });
  return best;
}

export function pulled(Q, place, { at, one, size, hold, t, fy, push = 0, fc = 0, fix = null }) {
  let mpl = 0, l = 0, left = new Set(at.pts.map((_, i) => i));
  if (one > 0) {
    for (const i of [0, 1]) { const on = at.pts.map((p, k) => [p[i ? 0 : 1], p[i], k]).filter(([, y]) => Math.abs(y) > hold[i] / 2 + 0.5); on.forEach(([, , k]) => left.delete(k)); if (!on.length) continue; const w = webStrip({ pts: on, one, tw: hold[i], N: size[i ? 0 : 1] }); if (w && w.mpl > mpl) ({ mpl, l } = w); }
    if (left.size) { Q.open('bend', place, 'DG1 4.3', 'anc-inside'); return; }
  }
  if (push > 0) { const q = push / (size[0] * size[1]), m = Math.max(0, ...[0, 1].map((i) => (size[i] - hold[i]) / 2)); if (q * m * m / 2 > mpl) { mpl = q * m * m / 2; l = m; } if (fc) Q.add('bearing', 'concrete', bearing({ N: size[0], B: size[1], fc }), push); }
  if (mpl > 0) Q.add('bend', place, S('DG1 4-14', fy * t * t / 4, ...YIELD, [['F_y', fy, 'MPa'], ['t_p', t, 'mm'], ['l', l, 'mm']]), mpl, { unit: 'Nmm/mm', vars: { fix } });
}
