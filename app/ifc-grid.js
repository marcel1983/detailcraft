/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ifc-grid.js — the further grids of a model (grids.js) in an IFC file, one IfcGrid each, and turned, skewed and radial IfcGrids read back. No DOM.
 *
 *   writeGrids(state, { w, S, R, seed, storeys, psets })      after the first grid's (ifc.js), so that no id of a file without them moves
 *     .RECTANGULAR. .IRREGULAR. (skew) or .RADIAL.; U the numbered lines or rays, V the lettered lines or rings, in the grid's own place and turn.
 *     Its property set says the grid as the model has it: the first length of each line and the levels, which an IfcGrid cannot say.
 *   readGrid(g, io) → raw grid for cleanGrid, or null        io: { line, ref, val, clsName, coords, apply, M, toMm, own }; null: the first grid's reader takes it
 *     Only what the lines themselves show is believed. `own` (that property) only adds the levels, the name and how the lines were counted, and only while
 *     every line is still where it says.
 */
import { gridsOf, gridPoint, linesOf, levelsFor, cleanGrid } from './grids.js';

const PAD = 1500, OWN = 'detailcraft-grid';

export function writeGrids(state, { w, S, R, seed, storeys, psets }) {
  for (const G of gridsOf(state)) {
    if (G.main) continue;
    const lv = [...levelsFor(G, state)].sort((a, b) => a.z - b.z)[0], st = storeys.find((s) => s.lv.name === lv?.name) || storeys[0], turn = G.turn * Math.PI / 180;
    const local = (p) => { const x = p[0] - G.at[0], y = p[1] - G.at[1]; return [x * Math.cos(turn) + y * Math.sin(turn), -x * Math.sin(turn) + y * Math.cos(turn), 0]; };
    const axis = (l) => {
      let curve;
      if (l.kind === 'line') { const a = l.ray ? G.at : [l.a[0] - l.d[0] * PAD, l.a[1] - l.d[1] * PAD], b = [l.b[0] + l.d[0] * PAD, l.b[1] + l.d[1] * PAD]; curve = w.add('IFCPOLYLINE((' + w.pt(local(a)) + ',' + w.pt(local(b)) + '))'); }
      else {
        const c = w.add('IFCCIRCLE(' + w.add('IFCAXIS2PLACEMENT3D(' + w.pt([0, 0, 0]) + ',$,$)') + ',' + R(l.r) + ')'), at = (a) => w.pt([l.r * Math.cos(a - turn), l.r * Math.sin(a - turn), 0]);
        curve = l.full ? c : w.add('IFCTRIMMEDCURVE(' + c + ',(' + at(l.a0) + '),(' + at(l.a1) + '),.T.,.CARTESIAN.)');
      }
      return w.add('IFCGRIDAXIS(' + S(l.say) + ',' + curve + ',.T.)');
    };
    const lines = linesOf(G), U = lines.filter((l) => l.axis === 'x').map(axis), V = lines.filter((l) => l.axis === 'y').map(axis);
    const lp = w.add('IFCLOCALPLACEMENT(' + st.lp + ',' + w.add('IFCAXIS2PLACEMENT3D(' + w.pt([...G.at, 0]) + ',' + w.dir([0, 0, 1]) + ',' + w.dir([Math.cos(turn), Math.sin(turn), 0]) + ')') + ')');
    const id = w.add('IFCGRID(' + S(seed('grid' + G.id)) + ',$,' + S(G.name) + ',$,$,' + lp + ',$,(' + U.join(',') + '),(' + V.join(',') + '),$,.' + (G.kind === 'radial' ? 'RADIAL' : G.cross === 90 ? 'RECTANGULAR' : 'IRREGULAR') + '.)');
    st.contents.push(id);
    const { id: _i, ...def } = state.moreGrids.find((g) => g.id === G.id);
    psets.push([id, [['Definition', 'IFCTEXT', JSON.stringify({ format: OWN, version: 1, grid: def })]]]);
  }
}

const deg = (a) => a * 180 / Math.PI, near = (v, by) => { const r = Math.round(v / by) * by; return Math.abs(v - r) < 1e-4 ? +r.toFixed(6) : v; };
/** An axis curve in the plan (model mm): { a, b } its ends, or { c, r }; null for any other curve. */
function curveOf(cv, io) {
  const { line, ref, val, clsName, coords, apply, M, toMm } = io, world = (p) => apply(M, p).map((v) => v * toMm), kind = cv && clsName(cv);
  if (kind === 'IfcPolyline') { const pts = (cv.Points || []).map((p) => world(coords(ref(p)))); if (pts.length < 2 || pts.length > 2000) return null; const [a, b] = [pts[0], pts[pts.length - 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); return L > 1 && pts.every((p) => Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / L < 1) ? { a, b } : null; }
  const c = kind === 'IfcTrimmedCurve' ? line(ref(cv.BasisCurve)) : cv;
  if (!c || clsName(c) !== 'IfcCircle') return null;
  const at = line(ref(c.Position)), o = at && coords(ref(at.Location)), r = Number(val(c.Radius)) * toMm;
  return o && o.every(Number.isFinite) && r > 1 ? { c: world(o.length > 2 ? o : [...o, 0]), r } : null;
}
export function readGrid(g, io) {
  const { line, ref, val, cleanText, own } = io, count = (g.UAxes || []).length + (g.VAxes || []).length;
  if ((g.WAxes || []).length || !(g.UAxes || []).length || !(g.VAxes || []).length || count > 400) return null;
  const read = (list) => list.map((a) => { const ax = line(ref(a)), q = ax && curveOf(line(ref(ax.AxisCurve)), io); return q && { ...q, label: cleanText(val(ax.AxisTag) || '', 8) || '?' }; });
  let U = read(g.UAxes), V = read(g.VAxes); if (U.includes(null) || V.includes(null)) return null;
  const mine = own?.format === OWN && own.grid && typeof own.grid === 'object' ? own.grid : null, name = cleanText(mine?.name || val(g.Name) || '', 8);
  if (U.some((q) => q.r)) [U, V] = [V, U];
  if (U.some((q) => q.r)) return null;
  const way = (q) => [(q.b[0] - q.a[0]) / Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]), (q.b[1] - q.a[1]) / Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1])];
  let raw;
  if (V.every((q) => q.r)) {
    const c = V[0].c; if (V.some((q) => Math.hypot(q.c[0] - c[0], q.c[1] - c[1]) > 1)) return null;
    const rays = [];
    for (const q of U) { const d = way(q), t = (c[0] - q.a[0]) * d[0] + (c[1] - q.a[1]) * d[1]; if (Math.hypot(q.a[0] + d[0] * t - c[0], q.a[1] + d[1] * t - c[1]) > 1) return null; const m = [(q.a[0] + q.b[0]) / 2 - c[0], (q.a[1] + q.b[1]) / 2 - c[1]], out = Math.hypot(...m) > 1 ? m : d; rays.push({ label: q.label, at: deg(Math.atan2(out[1], out[0])) }); }   // which way from the center: where its middle is
    // from the ray after the widest opening, counter-clockwise
    rays.sort((a, b) => a.at - b.at); let k = 0, open = -1; rays.forEach((q, i) => { const gap = i ? q.at - rays[i - 1].at : q.at + 360 - rays[rays.length - 1].at; if (gap > open + 0.001) { open = gap; k = i; } });
    const turn = near(rays[k].at, 0.5), row = [...rays.slice(k), ...rays.slice(0, k)].map((q) => ({ label: q.label, at: near(((q.at - turn) % 360 + 360) % 360, 0.5) }));
    raw = { kind: 'radial', at: c.slice(0, 2).map((v) => near(v, 0.1)), turn, x: row.map((q, i) => (i ? q : { ...q, at: 0 })), y: V.map((q) => ({ label: q.label, at: near(q.r, 0.1) })) };
  } else {
    if (V.some((q) => q.r)) return null;
    const u = way(V[0]); let v = way(U[0]); if (u[0] * v[1] - u[1] * v[0] < 0) v = [-v[0], -v[1]];
    const D = u[0] * v[1] - u[1] * v[0]; if (D < 0.3 || U.some((q) => { const d = way(q); return Math.abs(d[0] * v[1] - d[1] * v[0]) > 2e-4; }) || V.some((q) => { const d = way(q); return Math.abs(d[0] * u[1] - d[1] * u[0]) > 2e-4; })) return null;
    const square = (d) => Math.abs(d[0]) > 0.9999 || Math.abs(d[1]) > 0.9999; if (!mine && square(u) && square(v)) return null;   // square to the model: lines of the first grid, as ever
    const cross = (p, q) => { const w = [q[0] - p[0], q[1] - p[1]]; return [(w[0] * v[1] - w[1] * v[0]) / D, (u[0] * w[1] - u[1] * w[0]) / D]; }, o0 = U[0].a;
    const s = U.map((q) => ({ label: q.label, at: cross(o0, q.a)[0] })).sort((a, b) => a.at - b.at), t = V.map((q) => ({ label: q.label, at: cross(o0, q.a)[1] })).sort((a, b) => a.at - b.at);
    const at = [0, 1].map((i) => o0[i] + u[i] * s[0].at + v[i] * t[0].at), a = deg(Math.atan2(u[1], u[0]));
    raw = { kind: 'rect', at: at.map((n) => near(n, 0.1)), turn: near(a, 0.5), cross: near(deg(Math.atan2(v[1], v[0])) - a + (Math.atan2(v[1], v[0]) < Math.atan2(u[1], u[0]) ? 360 : 0), 0.5), x: s.map((q) => ({ label: q.label, at: near(q.at - s[0].at, 0.1) })), y: t.map((q) => ({ label: q.label, at: near(q.at - t[0].at, 0.1) })) };
  }
  for (const row of [raw.x, raw.y]) for (const [i, q] of row.entries()) for (let k = 2, was = q.label; row.slice(0, i).some((o) => o.label === q.label); k++) q.label = was.slice(0, 6) + "'" + k;
  raw.name = name;
  const back = mine && cleanGrid(mine).grid;
  if (back && back.kind === raw.kind && back.x.length === raw.x.length && back.y.length === raw.y.length && same(back, raw)) return { ...mine, name };
  return raw;
}
/** Every crossing of the one is a crossing of the other. */
function same(a, b) {
  const pts = (G) => G.x.flatMap((x) => G.y.map((y) => gridPoint(G, x.at, y.at))), q = pts(b); if (q.length > 4000) return false;
  return pts(a).every((p) => q.some((r) => Math.hypot(r[0] - p[0], r[1] - p[1]) < 1));
}
