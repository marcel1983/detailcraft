/* SPDX-License-Identifier: Apache-2.0 */
/**
 * clash-mesh.js — what a clash rule compares, piece by piece: ours (steel, bolts, anchor rods, footings, concrete, bars) and those of the reference models, each as closed triangles made when
 * it is looked at. No DOM. Millimeters.
 *
 *   ourPieces(state, built, { phases, marks }) → Pieces
 *   refPieces(r, flat) → Pieces                     r: a reference model as it lies (rmod-rec.js); its pieces switched off are left out
 *   Pieces = { n, boxes: Float64Array (6 each), get(i) → piece, is(i, group) → bool }
 *   piece = { key (the same from one day to the next: the seed of its IFC GlobalId, or 'ref:<id>:<its own id>'), group: 'members' | 'plates' | 'stairs' | 'bolts' | 'anchors' | 'footings' | 'concrete' |
 *     'rebar' | 'generic' | 'sheets' | 'trims' | 'gutters' | 'stops' (these four: cover/cover-clash.js) | 'masonry' | 'ref', name, mark, sort (what else tells it apart in a list), ref ({ kind, id } of the model, or { kind: 'refmodel', id, i }), part (its id in built), conn, host, box: { lo, hi }, guid,
 *     formed (the thickness of a plate that is bent, rolled or twisted: the outline around it is not what it is made of), around() (a rolled member: the outline of its section along its bend, curve-part.js),
 *     role (bars, only where bar is laid against bar: clash-rules.js besideBars): 'tie' | 'post' the bars of a column | 'foot' those of a footing | 'bar',
 *     faces (true: a thin sheet, its solid is only its faces), on, slab, sheet (of those of cover/cover-clash.js),
 *     size: [x, y, z, volume], solid() → clash-dist.js S }
 */
import { partSolid, boltSolids, extrude } from './solidview.js';
import { planeTriangulate } from './ifc/geo-tri.js';
import { inchLength } from './bolt-size.js';
import { boltLen } from './bolt-text.js';
import { solids } from './clash.js';
import { rolledSoup } from './curve-mesh.js';
import { rolledAround } from './curve-part.js';
import { rcBuild, barOf } from './rc-detail.js';
import { bodyOf } from './rc/elements.js';
import { bodyOf as wallOf } from './mas/mas-rec.js';   // walls of block and brick
import { masName } from './mas/mas-words.js';
import { confinedClash } from './mas/confined-clash.js';
import { isArc } from './rc/wall-arc.js';
import { tessellate } from './rc/bars.js';
import { BARS, barPolyline } from './rebar.js';
import { guidFor, guidSeed } from './ifc.js';
import { laid, boxOfPiece, shownOf } from './rmod-geo.js';
import { solid } from './clash-dist.js';
import { tidyBody } from './rmod-flat.js';
import { besideBars } from './clash-rules.js';
import { meshOf, nameOf } from './gwall.js';
import { coverPieces } from './cover/cover-clash.js';
import { meshWires } from './rc/mesh.js';
import { t } from './i18n.js';

/** Plane faces → triangles. */
export function trianglesOf(faces) { const pos = [], idx = []; for (const f of faces) { const b = pos.length / 3, t = planeTriangulate(f.loops); for (const l of f.loops) for (const p of l) pos.push(p[0], p[1], p[2]); for (const i of t) idx.push(b + i); } return { pos, idx }; }
const joined = (list) => { const pos = [], idx = []; for (const s of list) { const t = trianglesOf(s.faces), b = pos.length / 3; for (const v of t.pos) pos.push(v); for (const i of t.idx) idx.push(b + i); } return { pos, idx }; };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => mul(a, 1 / (Math.hypot(...a) || 1));
export const rod = (p, axis, L, r, n = 12) => { const z = unit(axis), u = unit(cross(z, Math.abs(z[2]) > 0.9 ? [0, 1, 0] : [0, 0, 1])), v = cross(z, u), ring = (o) => Array.from({ length: n }, (_, i) => { const a = (i + 0.5) * 2 * Math.PI / n; return add(o, add(mul(u, r * Math.cos(a)), mul(v, r * Math.sin(a)))); }); return extrude([ring(p)], [ring(add(p, mul(z, L)))]); };
/** A bar bent along a line, of n sides: one closed body. */
export function tube(pts, r, n = 8) {
  const P = pts.filter((p, i) => !i || Math.hypot(...p.map((v, k) => v - pts[i - 1][k])) > 1e-6), pos = [], idx = []; if (P.length < 2) return { pos, idx };
  let u = null; P.forEach((p, i) => { const a = i ? unit(add(p, mul(P[i - 1], -1))) : null, b = i + 1 < P.length ? unit(add(P[i + 1], mul(p, -1))) : null, t = unit(a && b ? add(a, b) : a || b); u = u ? unit(add(u, mul(t, -dot(u, t)))) : unit(cross(t, Math.abs(t[2]) > 0.9 ? [0, 1, 0] : [0, 0, 1])); const v = cross(t, u); for (let k = 0; k < n; k++) { const w = k * 2 * Math.PI / n; pos.push(...add(p, add(mul(u, r * Math.cos(w)), mul(v, r * Math.sin(w))))); } });
  for (let i = 0; i + 1 < P.length; i++) for (let k = 0; k < n; k++) { const a = i * n + k, b = i * n + (k + 1) % n; idx.push(a, b, b + n, a, b + n, a + n); } const e = (P.length - 1) * n; for (let k = 1; k + 1 < n; k++) idx.push(0, k + 1, k, e, e + k, e + k + 1); return { pos, idx };
}
const boxOf = (pos) => { const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < pos.length; i++) { const k = i % 3; if (pos[i] < lo[k]) lo[k] = pos[i]; if (pos[i] > hi[k]) hi[k] = pos[i]; } return { lo, hi }; };
/** What a body holds. Its two ends may be drawn the same way round (solidview.js extrude): the faces are turned outward first. */
const volume = ({ pos, idx }) => tidyBody(pos, idx)?.vol || loose({ pos, idx });
const loose = ({ pos: p, idx }) => { let v = 0; for (let i = 0; i < idx.length; i += 3) { const a = 3 * idx[i], b = 3 * idx[i + 1], c = 3 * idx[i + 2]; v += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]); } return Math.abs(v) / 6; };
const obb = ({ c, ax, h }) => { const e = [0, 1, 2].map((k) => Math.abs(ax[0][k]) * h[0] + Math.abs(ax[1][k]) * h[1] + Math.abs(ax[2][k]) * h[2]); return { lo: c.map((v, k) => v - e[k]), hi: c.map((v, k) => v + e[k]) }; };
const boxFaces = ({ o, ex, ey, ez, size: [a, b, c], openings, ring: own }) => { const at = (x, y, z) => add(o, add(mul(ex, x), add(mul(ey, y), mul(ez, z)))), ring = (r, z) => r.map(([x, y]) => at(x, y, z)), rings = [own || [[0, 0], [a, 0], [a, b], [0, b]], ...(openings || []).map(([x0, y0, x1, y1]) => [[x0, y0], [x0, y1], [x1, y1], [x1, y0]])]; return extrude(rings.map((r) => ring(r, 0)), rings.map((r) => ring(r, c))).faces; };

export function ourPieces(state, built, { phases = null, marks = null } = {}) {
  const list = [], base = guidSeed(state), keep = (ph) => !phases || phases.has(ph || 1);
  const put = (o, make, box = null) => { let m = null, s = null; const mesh = () => m || (m = make()); const p = { mark: '', sort: '', conn: null, host: null, part: null, ...o, box: box || boxOf(mesh().pos), get guid() { return guidFor(base + (o.seed || o.key)); }, solid: () => s || (s = solid(mesh().pos, mesh().idx, o.faces ? { closed: false } : {})), mesh, get size() { const b = boxOf(mesh().pos); return [...b.hi.map((v, k) => v - b.lo[k]), o.volume ? o.volume(mesh()) : volume(mesh())]; }, forget() { m = s = null; } }; list.push(p); };
  const all = solids(state, built, phases), S = new Map(all.map((s) => [s.id, s])), rolled = new Map();   // a rolled member: the box round its pieces
  for (const s of all) if (s.open) { const b = obb(s.box), had = rolled.get(s.id); if (!had) rolled.set(s.id, b); else for (let k = 0; k < 3; k++) { had.lo[k] = Math.min(had.lo[k], b.lo[k]); had.hi[k] = Math.max(had.hi[k], b.hi[k]); } }
  for (const p of built.parts) {
    const s = S.get(p.id); if (!s) continue; const group = p.stair || p.plant ? 'stairs' : p.member && p.profile.kind !== 'PL' ? 'members' : 'plates', mark = marks?.partMark.get(p.id) || '', asm = marks?.asmMark?.get(marks.asmOf?.get(p.id)) || mark;
    put({ key: 'part' + p.id, group, name: p.profileName || '', mark, sort: asm, ref: s.ref, part: p.id, conn: p.conn || null, stair: p.stair || p.plant || null, member: p.member || null, lug: s.lug, ...(p.bends || p.shell ? { formed: p.profile.t } : {}), ...(p.curve ? { around: () => rolledAround(p) } : {}) }, () => (p.curve ? rolledSoup(p, { sew: false }) : trianglesOf(partSolid(p).faces)), p.curve ? rolled.get(p.id) || null : p.bends || p.shell ? null : obb(s.box));
  }
  const no = new Map();
  for (const b of built.bolts) {
    const by = b.conn || b.loose || b.stair, i = no.get(by) || 0; no.set(by, i + 1); if (!keep(b.phase) || !b.head || !b.axis) continue; const anchor = b.kind === 'ANCHORBOLT';
    put({ key: 'bolt' + by + ':' + i, group: anchor ? 'anchors' : 'bolts', name: `${b.d} × ${b.std && inchLength(b) ? boltLen(b) : Math.round(b.length)} ${b.grade || ''}`.trim(), ref: b.conn ? { kind: 'conn', id: b.conn } : b.stair ? { kind: 'stair', id: b.stair } : { kind: 'bolt', id: b.loose }, conn: b.conn || null, bolt: b }, () => joined(anchor ? [rod(b.head, b.axis, b.length, b.d / 2)] : boltSolids(b)));
  }
  for (const { f, bars } of built.footings || []) {
    if (!keep(f.phase)) continue; const cast = all.filter((s) => s.id === 'footing:' + f.id), s = cast[0], mark = marks?.footingMark?.get(f.id) || '';
    if (s) put({ key: 'footing' + f.id, group: 'footings', name: '', mark, sort: mark, ref: s.ref, part: s.id, host: 'footing' + f.id }, () => { const body = (b) => boxFaces({ o: add(b.c, add(mul(b.ax[0], -b.h[0]), add(mul(b.ax[1], -b.h[1]), mul(b.ax[2], -b.h[2])))), ex: b.ax[0], ey: b.ax[1], ez: b.ax[2], size: b.h.map((v) => 2 * v) }); return cast.length > 1 ? joined(cast.map((q) => body(q.box))) : trianglesOf(body(s.box)); }, cast.map((q) => obb(q.box)).reduce((a, b) => ({ lo: a.lo.map((v, k) => Math.min(v, b.lo[k])), hi: a.hi.map((v, k) => Math.max(v, b.hi[k])) })));
    (bars || []).forEach((g, gi) => g.sets.forEach((set, si) => put({ key: 'bar' + f.id + ':' + gi + ':' + si, group: 'rebar', name: g.bar, mark, sort: mark, ref: { kind: 'footing', id: f.id }, host: 'footing' + f.id, ...(besideBars(state) ? { role: 'foot' } : {}) }, () => tube(barPolyline(g, set), BARS.get(g.bar).db / 2))));
  }
  if (state.rc?.elements?.length || state.rc?.loose?.length || state.rc?.placed?.length) {
    const rb = rcBuild(state), beside = besideBars(state), marked = beside ? new Map([...rb.schedule.byElement.values()].flat().map((q) => [q.group, q.mark])) : null, roleOf = (g) => (/^(tie|stir|cross|hoop|edge-tie)$/.test(g.role) ? 'tie' : g.role === 'long' ? 'post' : 'bar');   // with it each bar says its mark, and what it is
    for (const { el, res } of rb.items) {
      if (!keep(el.phase)) continue; const label = rb.labels.get(el.id) || el.kind, ref = { kind: 'rc', id: el.id };
      const body = bodyOf(el, rb.placed.get(el.id)), whole = el.kind === 'beam' && body.profile, edge = whole && [-el.w / 2, el.w / 2].map((k) => whole.map(([x, z]) => add(el.a, add(mul(body.ex, x), add(mul(body.ez, z), mul(body.ey, k))))));   // a beam with a dapped end: its side, over its width
      put({ key: 'rc' + el.id, group: 'concrete', name: el.kind, mark: label, sort: label, ref, host: 'rc' + el.id }, () => (isArc(el) ? meshOf(el) : trianglesOf(whole ? extrude([edge[0]], [edge[1]]).faces : boxFaces(body))));
      const corbels = new Map(); for (const q of (el.kind === 'column' && body.solids) || []) corbels.set(q.id, [...(corbels.get(q.id) || []), q]);   // each with its pad, a piece of its own as in the IFC file
      for (const [id, l] of corbels) put({ key: 'rccorbel' + el.id + ':' + id, group: 'concrete', name: rb.placed.get(el.id).corbels.find((c) => c.rec.id === id)?.rec.name || '', mark: label, sort: label, ref, host: 'rc' + el.id }, () => joined(l.map((q) => extrude(...[-0.5, 0.5].map((k) => [q.pts.map(([x, y]) => add(q.o, add(mul(q.u, x), add(mul(q.v, y), mul(q.w, q.width * k)))))])))));
      res.groups.forEach((g, gi) => g.polys.forEach((pts, pi) => put({ key: 'rcbar' + el.id + ':' + gi + ':' + pi, group: 'rebar', name: g.bar + (marked?.get(g) ? ' ' + marked.get(g) : ''), mark: label, sort: label, ref, host: 'rc' + el.id, ...(beside ? { role: roleOf(g) } : {}) }, () => tube(tessellate(pts, g.rc, 6, g.arc ? 1 : undefined), (barOf(g.bar)?.db || 10) / 2))));
      for (const L of res.info?.mesh || []) if (L.cells) for (const p of L.pieces) {   // mesh laid by points (rc/mesh-ring.js): one piece for each piece of a sheet, with all its wires. That of a slab by size is not looked at, as before
        put({ key: 'rcmesh' + el.id + ':' + L.key + ':' + p.sheet + ':' + p.part, seed: 'rc' + el.id /* mesh is not in the IFC: its slab is */, group: 'rebar', name: '', mark: p.mark, sort: label, ref, host: 'rc' + el.id, ...(beside ? { role: 'bar' } : {}) }, () => { const pos = [], idx = []; for (const [a, b, d] of meshWires(res.info.frame, L, p)) { const q = tube([a, b], d / 2, 6), n = pos.length / 3; pos.push(...q.pos); for (const i of q.idx) idx.push(n + i); } return { pos, idx }; });
      }
    }
    for (const g of rb.loose) g.polys.forEach((pts, i) => put({ key: 'loose' + g.ids[i], group: 'rebar', name: g.bar, mark: g.mark || g.hostName || '', ref: { kind: 'rcbar', id: g.ids[i] }, host: g.host?.name ? 'host:' + g.host.name : 'loose' }, () => tube(tessellate(pts, g.rc), (barOf(g.bar)?.db || 10) / 2)));
    const no = new Map(), said = new Map((state.rc.placed || []).map((x) => [x.id, x])), marksOf = new Map((rb.schedule.byElement.get('placed') || []).map((q) => [q.group, q.mark]));   // placed by hand; the pieces of a lapped one count on, as in the IFC file
    for (const g of rb.hand) for (const pts of g.polys) { const i = no.get(g.recId) || 0, on = said.get(g.recId)?.host; no.set(g.recId, i + 1); if (keep(g.phase)) put({ key: 'hand' + g.recId + ':' + i, group: 'rebar', name: g.bar, mark: marksOf.get(g) || g.mark, sort: marksOf.get(g) || g.mark, ref: { kind: 'rchand', id: g.recId }, host: on ? 'rc' + on : 'hand' + g.recId, ...(beside ? { role: 'bar' } : {}) }, () => tube(tessellate(pts, g.rc), (barOf(g.bar)?.db || 10) / 2)); }
  }
  for (const w of state.genericWalls || []) if (keep(w.phase)) put({ key: 'gwall' + w.id, group: 'generic', name: nameOf(w, t, state.genericWalls), ref: { kind: 'gwall', id: w.id }, host: 'gwall' + w.id }, () => meshOf(w));   // generic walls (gwall.js)
  const confined = state.masonry?.some((w) => w.way === 'confined') ? (built.rc?.masonry ? built.rc : rcBuild(state)) : null, barMark = confined && new Map([...confined.schedule.byElement.values()].flat().map((q) => [q.group, q.mark]));
  for (const w of state.masonry || []) if (keep(w.phase)) if (w.way === 'confined') confinedClash(w, built.whole?.state.masonry || state.masonry, (confined.masonry || []).find((q) => q.el.id === w.id), { beside: besideBars(state), tube, barOf, markOf: (g) => barMark.get(g) }).forEach((q) => put(...q)); else put({ key: 'masonry' + w.id, group: 'masonry', name: masName(w, state.masonry), ref: { kind: 'masonry', id: w.id }, host: 'masonry' + w.id }, () => meshOf(wallOf(w)));
  coverPieces(state, built, { keep, put, marks: !!marks });
  const boxes = new Float64Array(6 * list.length); list.forEach((p, i) => { boxes.set(p.box.lo, 6 * i); boxes.set(p.box.hi, 6 * i + 3); });
  return { n: list.length, boxes, get: (i) => list[i], is: (i, g) => list[i].group === g || (g === 'steel' && ['members', 'plates', 'stairs'].includes(list[i].group)) || (g === 'sheeting' && ['sheets', 'trims', 'gutters', 'stops'].includes(list[i].group)), list };
}

const GID = /^[0-3][0-9A-Za-z_$]{21}$/;
export function refPieces(r, flat) {
  const L = laid(r, flat), shown = shownOf(r, flat), at = []; for (let i = 0; i < flat.n; i++) if (shown[i]) at.push(i);
  const boxes = new Float64Array(6 * at.length), kept = new Map(), k3 = r.k ** 3; at.forEach((i, j) => { const b = boxOfPiece(flat, L, i); boxes.set(b.lo, 6 * j); boxes.set(b.hi, 6 * j + 3); });
  function get(j) {
    const had = kept.get(j); if (had) return had; const i = at[j], T = (g) => flat.groups[g][flat.of[g][i]]; let m = null, s = null;
    const mesh = () => { if (m) return m; const v0 = flat.vs[i], v1 = flat.vs[i + 1], pos = new Float64Array(3 * (v1 - v0)); for (let v = v0; v < v1; v++) { const q = L.at([flat.pos[3 * v], flat.pos[3 * v + 1], flat.pos[3 * v + 2]]); pos.set(q, 3 * (v - v0)); } return (m = { pos, idx: Uint32Array.from(flat.idx.subarray(3 * flat.ts[i], 3 * flat.ts[i + 1]), (v) => v - v0) }); };
    const p = { key: 'ref:' + r.id + ':' + flat.keys[i], group: 'ref', name: flat.names[i], mark: '', sort: T('type') || T('layer') || r.name, ref: { kind: 'refmodel', id: r.id, i }, model: r.name, part: null, conn: null, host: null, box: { lo: [...boxes.subarray(6 * j, 6 * j + 3)], hi: [...boxes.subarray(6 * j + 3, 6 * j + 6)] },
      guid: GID.test(flat.keys[i]) ? flat.keys[i] : '', open: !flat.closed[i], bad: !!flat.bad[i], mesh, solid: () => s || (s = solid(mesh().pos, mesh().idx, { closed: !!flat.closed[i], signed: true })), get size() { const b = boxes.subarray(6 * j, 6 * j + 6); return [b[3] - b[0], b[4] - b[1], b[5] - b[2], flat.vol[i] * k3]; } };
    if (kept.size > 3000) kept.clear(); kept.set(j, p); return p;
  }
  return { n: at.length, boxes, get, off: flat.n - at.length, is(j, g) { if (g === 'ref' || g === 'ref:' + r.id) return true; const m = /^ref:([^:]+):(type|layer|level|system):([\s\S]*)$/.exec(g); return !!m && m[1] === r.id && flat.groups[m[2]][flat.of[m[2]][at[j]]] === m[3]; } };
}
