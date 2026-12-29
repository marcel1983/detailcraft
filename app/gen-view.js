/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-view.js — the picture in a generator's form: the steel as it would be made, before it is. No DOM. Millimeters.
 *   trial(state, { id, rec, phase, keep, tr, profileOf, feet: with the model's footings }) → { ok, model, made, parts, under: the steel it stands on, problems: [{ text, n, hard }], error? }     made on a copy, never on the model
 *   picture(parts, view, angle) → { shapes: [{ pts: [[x, y]], kind }], box, at(point) → [x, y] }      view: front (along the piece) | side | plan | iso; the furthest first
 */
import { Model } from './model.js';
import { build } from './build.js';
import { putGen } from './gen-make.js';
import { membersOf } from './conn-kinds.js';
import { tagOf } from './gen-kinds.js';
import { startingGrid } from './gen-grid.js';
import { tessellate } from './plate.js';
import { toWorld, dot, cross, endX } from './geom.js';
import { seenLines } from './shell-prims.js';   // a plate rolled, conical or twisted
import { worldMesh } from './shell-mesh.js';

export function trial(state, { id = null, rec, phase = 1, keep = true, tr, profileOf, feet = false }) {
  const alone = (rec.kind !== 'truss' && rec.kind !== 'purlins') || (rec.bear === 'none' && rec.ends !== 'auto'), own = new Set(state.members.filter((m) => id && m.gen && tagOf(m.gen)[0] === id).map((m) => m.id)), some = (l) => (l || []).filter((q) => !alone || (q.on ? q.on.every((p) => own.has(p.split('.')[0])) : membersOf(q).every((p) => own.has(p))));
  const { issues, issueCopies, sheetEdits, annots, userViews, backgrounds, rc, stairs, footings, plant, pictures, notes, ...rest } = state;
  const m = new Model(structuredClone({ ...rest, footings: feet ? footings : [], members: alone ? state.members.filter((q) => own.has(q.id)) : state.members, connections: some(state.connections), welds: some(state.welds), gens: (state.gens || []).filter((g) => g.id === id) }));
  let made; try { made = m.change('trial', (tx) => putGen(tx, { id, rec, phase, keep, tr, profileOf, crowded: !startingGrid(state, (q) => own.has(q.id)), back: !keep })); } catch (e) { return { ok: false, error: e.message, parts: [], problems: [] }; }
  const mine = new Set(m.state.members.filter((q) => q.gen && tagOf(q.gen)[0] === made.id).map((q) => q.id)), b = build(m.state), conns = new Set(m.state.connections.filter((c) => membersOf(c).some((q) => mine.has(q))).map((c) => c.id)), welds = new Set((m.state.welds || []).filter((w) => w.on.some((p) => mine.has(p.split('.')[0]))).map((w) => w.id));
  const told = new Map(); for (const p of b.problems) if (mine.has(p.ref) || conns.has(p.ref) || welds.has(p.ref)) { const q = told.get(p.text) || { text: p.text, n: 0, hard: !!p.hard }; q.n++; told.set(p.text, q); }
  return { ok: true, model: m, made, built: b, parts: b.parts.filter((p) => mine.has(p.member) || conns.has(p.conn)), under: rec.hosts?.length ? b.parts.filter((p) => rec.hosts.includes(p.member)) : [], problems: [...told.values()].sort((x, y) => y.hard - x.hard || y.n - x.n), conns: conns.size };
}

const hull = (pts) => { const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (p.length < 3) return p; const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = (l) => { const h = []; for (const q of l) { while (h.length >= 2 && cr(h[h.length - 2], h[h.length - 1], q) <= 1e-9) h.pop(); h.push(q); } return h.slice(0, -1); }; return [...half(p), ...half(p.reverse())]; };
export function picture(parts, view, angle = 0) {
  const a = angle * Math.PI / 180, X = [Math.cos(a), Math.sin(a), 0], Y = [-Math.sin(a), Math.cos(a), 0], Z = [0, 0, 1], unit = (v) => { const l = Math.hypot(...v); return v.map((q) => q / l); };
  const iso = () => { const f = unit([0, 1, 2].map((i) => -0.55 * X[i] + 0.75 * Y[i] - 0.45 * Z[i])), r = unit(cross(f, Z)); return [r, cross(r, f), f]; }, [R, U, F] = view === 'front' ? [X, Z, Y] : view === 'side' ? [Y, Z, X.map((q) => -q)] : view === 'plan' ? [X, Y, [0, 0, -1]] : iso();   // right, up, into the picture
  const flat = (w) => [dot(w, R), -dot(w, U)], shapes = [];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of parts) {
    if (p.shell) {   // shell.js: its faces toward the reader, and its lines over them
      const m = worldMesh(p), pts = m.P.map(flat); for (const q of pts) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
      for (const f of m.faces) if (dot(f.n, F) < 0) shapes.push({ pts: f.v.map((i) => pts[i]), kind: 'shell', far: f.v.reduce((s, i) => s + dot(m.P[i], F), 0) / f.v.length });
      const seen = seenLines(p, { R, U, N: F.map((v) => -v) }, parts); for (const l of [...seen.lines, ...(seen.full ? [[...seen.hull, seen.hull[0]]] : [])]) shapes.push({ pts: [...l, ...[...l].reverse()].map(([x, y]) => [x, -y]), kind: 'shelledge', far: -Infinity });
      continue;
    }
    const at = (x, u, v) => toWorld(p.frame, x, u, v, p.voff || 0), f = p.frame, plate = p.profile.kind === 'PL', t = p.profile.depth / 2; let pts;
    if (plate && p.outline && Math.abs(dot(f.v, F)) > 0.2) pts = tessellate(p.outline.pts).map(([x, u]) => flat(at(x, u, 0)));
    else { const ring = p.outline ? tessellate(p.outline.pts).flatMap(([x, u]) => [[x, u, -t], [x, u, t]]) : (() => { const w = p.profile.width / 2, d = p.profile.depth / 2; return [[-w, -d], [w, -d], [w, d], [-w, d]].flatMap(([u, v]) => [[endX(p, 'start', u, v), u, v], [endX(p, 'end', u, v), u, v]]); })(); pts = hull(ring.map((q) => flat(at(...q)))); }
    for (const q of pts) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    shapes.push({ pts, kind: p.conn || plate ? 'plate' : p.type || 'beam', far: dot(at(p.length / 2, 0, 0), F) });
  }
  return { shapes: shapes.sort((p, q) => q.far - p.far), box: parts.length ? [x0, y0, x1, y1] : [0, 0, 100, 60], at: flat };
}
