/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rmod-view.js — the reference models in the 3D view (view3d.js): a group beside the scene of the steel, so that an edit of one does not make the other again. The triangles of a model
 * share one list of points and are drawn in pieces of up to CHUNK that lie together: what is off the screen is not drawn.
 *
 *   new ModelLayer(view, store) ; view.modelLayer = it
 *     sync()                                     after a change of the model, the theme or a file that was read
 *     clip(planes), grow(box)                    view3d.js: the cut of the view; the box "Fit" goes by (mm)
 *     pick(l) → { id, i, p, n, t, soft } | null     the piece under the pointer; soft: it is see-through, what is behind it goes first
 *     snap(px, py, most, { plane, not, only, kinds }) → { p, ref, name, kind, d, i, off? } | null       a corner, the middle of an edge or an edge of a piece
 *     near(points, plane) → [[x, y, z]]
 *     mark([{ id, i }]), clash([{ pos, idx, L }, color] …)      what is picked; two bodies of a clash
 *     focus(id, [i])                             zooms to those pieces, or to all of it
 *     compare = id | ''                          the model shown against the revision before it
 */
import * as THREE from 'three';
import { laid, hitModel, catchPoint, boxOfPiece, shownOf, geoOf } from './rmod-geo.js';
import { BY, wasOf } from './rmod-rec.js';
import { onPlane } from './work-plane.js';
import { dist } from './geom.js';

const MM = 0.001, CHUNK = 60000, FINE_PX = 14, HEAVY = 250000;
/** Colors told apart from one another; the same name has the same one in every model. */
export const TINTS = Object.freeze(['#3f7fbf', '#c9752d', '#4d9a57', '#b04f5e', '#7f66b3', '#8a7a3c', '#3a9a9a', '#b3609b', '#6b7f8f', '#a08a78', '#5a8f2f', '#c2a02a']);
export function tintOf(r, by, name, i) { const own = r.tints?.find((t) => t[0] === by && t[1] === name); return own ? own[2] : TINTS[i % TINTS.length]; }
const LIN = Uint16Array.from({ length: 256 }, (_, i) => { const c = i / 255; return Math.round(65535 * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); });
const hex = (c) => [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16));
export const CMP = Object.freeze({ news: '#00a050', gone: '#e02040', moved: '#e08a00', shape: '#9040d0' });

export class ModelLayer {
  constructor(view, store) {
    this.v = view; this.store = store; this.root = new THREE.Group(); this.root.scale.setScalar(MM); view.scene.add(this.root); this.items = new Map(); this.compare = ''; this.planes = []; this.over = new THREE.Group(); this.root.add(this.over); this.quiet = 0;
    const rest = () => { clearTimeout(this.quiet); this.quiet = setTimeout(() => this.lines(true), 220); }, busy = () => { if (this.heavy()) { this.lines(false); rest(); } };   // the edges of a big model wait while the view is turned
    let down = false; view.canvas.addEventListener('pointerdown', () => { down = true; }, true); view.canvas.addEventListener('wheel', busy, { passive: true, capture: true });
    view.canvas.addEventListener('pointermove', () => { if (down) busy(); }, true); for (const e of ['pointerup', 'pointercancel']) globalThis.addEventListener?.(e, () => { down = false; }, true);
  }
  list() { return this.v.state?.refModels || []; }
  heavy() { let n = 0; for (const it of this.items.values()) n += it.edges; return n > HEAVY; }
  lines(on) { if (this.linesOff === !on) return; this.linesOff = !on; if (this.items.size) this.v.render(); }
  /** Before each picture: the edges of a group are drawn only where its pieces are big enough on the screen to tell them from their edges; from far off they would only make it black. */
  detail() {
    if (!this.items.size) return; const c = this.v.camera, H = this.v.canvas.clientHeight || 600, e = c.position, p = new THREE.Vector3(), flat = c.isOrthographicCamera, k = flat ? H * c.zoom / (c.top - c.bottom) : H / (2 * Math.tan(c.fov * Math.PI / 360));
    for (const it of this.items.values()) for (const q of it.parts) { if (!q.m.visible) { q.l.visible = false; continue; } p.copy(e); it.g.worldToLocal(p); const d = flat ? 1 : Math.max(0.05, q.l.geometry.boundingBox.distanceToPoint(p) * MM * it.scale); q.l.visible = !this.linesOff && q.size * it.scale * MM * k / d > FINE_PX; }
  }
  /** What a record shows now: { r, flat, L, shown } | null. */
  live(r) { const it = this.items.get(r.id); return it && !r.hidden ? it : null; }
  sync() {
    const keep = new Set(), C = this.v.colors;
    for (const r of this.list()) {
      const e = r.hidden ? null : this.store.look(r); if (!e || e.state !== 'ok') continue; keep.add(r.id);
      const cmp = this.compare === r.id && r.was ? this.store.compare(r) : null, d = cmp?.state === 'ok' ? cmp : null, flat = e.flat;
      const key = [r.mark, d ? r.was.mark : '', C.ink].join('|'), vis = JSON.stringify([r.off || 0, r.gone || 0]), paint = JSON.stringify([r.color || 0, r.tint || 0, r.tints || 0, d ? 1 : 0]);
      let it = this.items.get(r.id); if (!it || it.key !== key) { if (it) this.drop(r.id); it = this.make(flat); it.key = key; this.items.set(r.id, it); this.root.add(it.g); if (d) this.ghosts(it, r, d); }
      it.r = r; it.L = laid(r, flat); it.scale = it.L.k; this.put(it.g, it.L); if (it.gone) this.put(it.gone.g, laid(wasOf(r), it.gone.flat));
      if (it.vis !== vis) { it.vis = vis; it.shown = shownOf(r, flat); this.fill(it); } if (it.paint !== paint) { it.paint = paint; this.color(it, r, d); }
      const op = d ? Math.min(r.opacity, 0.9) : r.opacity; it.mat.opacity = op; it.mat.transparent = op < 0.995; it.mat.needsUpdate = true; it.ink.opacity = 0.35 * op + 0.05;
    }
    for (const id of [...this.items.keys()]) if (!keep.has(id)) this.drop(id);
    if (this.marks?.length) this.mark(this.marks); this.clip(this.planes);
  }
  put(g, L) { const { M, o } = L; g.matrixAutoUpdate = false; g.matrix.set(M[0][0], M[0][1], M[0][2], o[0], M[1][0], M[1][1], M[1][2], o[1], M[2][0], M[2][1], M[2][2], o[2], 0, 0, 0, 1); g.updateMatrixWorld(true); }
  drop(id) { const it = this.items.get(id); this.items.delete(id); if (it) { this.root.remove(it.g); if (it.gone) { this.root.remove(it.gone.g); free(it.gone.g); } free(it.g); } }
  make(flat) {
    const g = new THREE.Group(), pos = new THREE.BufferAttribute(flat.pos, 3), col = new THREE.BufferAttribute(new Uint16Array(flat.pos.length), 3, true);
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2 }), order = geoOf(flat).tree.order, parts = [], ink = new THREE.LineBasicMaterial({ color: this.v.colors.ink, transparent: true, opacity: 0.4, depthWrite: false });
    for (let i = 0; i < order.length;) {   // in the order of the tree: pieces that lie together
      let j = i, t = 0; while (j < order.length && (j === i || t + flat.ts[order[j] + 1] - flat.ts[order[j]] <= CHUNK)) { t += flat.ts[order[j] + 1] - flat.ts[order[j]]; j++; }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', pos); geo.setAttribute('color', col); geo.setIndex(new THREE.BufferAttribute(new Uint32Array(3 * t), 1)); const m = new THREE.Mesh(geo, mat); m.renderOrder = 1; g.add(m);
      const lg = new THREE.BufferGeometry(), list = order.subarray(i, j); let e = 0, size = 0; for (const p of list) { e += flat.es[p + 1] - flat.es[p]; const B = flat.box; size += Math.hypot(B[6 * p + 3] - B[6 * p], B[6 * p + 4] - B[6 * p + 1], B[6 * p + 5] - B[6 * p + 2]) / list.length; } lg.setAttribute('position', pos); lg.setIndex(new THREE.BufferAttribute(new Uint32Array(2 * e), 1)); const l = new THREE.LineSegments(lg, ink); l.renderOrder = 2; g.add(l); parts.push({ m, l, size, list }); i = j;
    }
    return { g, flat, mat, parts, ink, scale: 1, edges: flat.edges.length / 2, col };
  }
  /** Which triangles and edges are drawn: those of the pieces shown. */
  fill(it) {
    const { flat, shown } = it, B = flat.box, sphere = (geo, list) => { const b = new THREE.Box3(); for (const i of list) if (shown[i]) { b.expandByPoint(new THREE.Vector3(B[6 * i], B[6 * i + 1], B[6 * i + 2])); b.expandByPoint(new THREE.Vector3(B[6 * i + 3], B[6 * i + 4], B[6 * i + 5])); } geo.boundingBox = b; geo.boundingSphere = b.isEmpty() ? new THREE.Sphere() : b.getBoundingSphere(new THREE.Sphere()); };
    for (const p of it.parts) { const ix = p.m.geometry.index; let n = 0; for (const i of p.list) if (shown[i]) { const s = flat.idx.subarray(3 * flat.ts[i], 3 * flat.ts[i + 1]); ix.array.set(s, n); n += s.length; } p.m.geometry.setDrawRange(0, n); p.m.visible = n > 0; ix.needsUpdate = true; sphere(p.m.geometry, p.list); }
    for (const p of it.parts) { const ix = p.l.geometry.index; let n = 0; for (const i of p.list) if (shown[i]) { const s = flat.edges.subarray(2 * flat.es[i], 2 * flat.es[i + 1]); ix.array.set(s, n); n += s.length; } p.l.geometry.setDrawRange(0, n); ix.needsUpdate = true; p.l.geometry.boundingBox = p.m.geometry.boundingBox; p.l.geometry.boundingSphere = p.m.geometry.boundingSphere; }
  }
  color(it, r, d) {
    const { flat } = it, a = it.col.array, by = BY.includes(r.tint) ? r.tint : '', table = by ? flat.groups[by].map((n, i) => hex(tintOf(r, by, n, i))) : null, all = r.color ? hex(r.color) : null, C = Object.fromEntries(Object.entries(CMP).map(([k, c]) => [k, hex(c)])), gray = [176, 180, 186];
    const own = !table && r.tints?.length ? BY.map((g) => flat.groups[g].map((n) => { const t = r.tints.find((x) => x[0] === g && x[1] === n); return t ? hex(t[2]) : null; })) : null;
    for (let i = 0; i < flat.n; i++) {
      let c = d ? (d.news.has(i) ? C.news : d.shape.has(i) ? C.shape : d.moved.has(i) ? C.moved : gray) : table ? table[flat.of[by][i]] : all; if (!d && own) for (let g = 0; g < BY.length; g++) c = own[g][flat.of[BY[g]][i]] || c;
      for (let v = flat.vs[i]; v < flat.vs[i + 1]; v++) for (let k = 0; k < 3; k++) a[3 * v + k] = LIN[c ? c[k] : flat.rgb[3 * v + k]];
    }
    it.col.needsUpdate = true;
  }
  /** The pieces that are not in this revision, in red, where they were. */
  ghosts(it, r, d) { const was = this.store.look(r.was).flat, list = [...d.gone]; if (!was || !list.length) return; const g = this.body(was, list, CMP.gone, 0.75); it.gone = { g, flat: was }; this.root.add(g); }
  body(flat, list, color, opacity, front = false) {
    let n = 0; for (const i of list) n += 3 * (flat.ts[i + 1] - flat.ts[i]); const idx = new Uint32Array(n); n = 0; for (const i of list) { const s = flat.idx.subarray(3 * flat.ts[i], 3 * flat.ts[i + 1]); idx.set(s, n); n += s.length; }
    return solidOf(flat.pos, idx, color, opacity, front);
  }
  clip(planes) { this.planes = planes; this.root.traverse((o) => { if (o.material) { o.material.clippingPlanes = planes; o.material.needsUpdate = true; } }); this.v.render(); }
  grow(box) { for (const r of this.list()) { const it = this.live(r); if (!it) continue; const m = it.flat.main, o = it.flat.origin; for (let c = 0; c < 8; c++) box.expandByPoint(new THREE.Vector3(...it.L.at([m[c & 1 ? 3 : 0] - o[0], m[c & 2 ? 4 : 1] - o[1], m[c & 4 ? 5 : 2] - o[2]]))); } }

  // ---- finding ----
  ray(l) { const R = new THREE.Raycaster(); R.setFromCamera(new THREE.Vector2(l.x / l.w * 2 - 1, -(l.y / l.h) * 2 + 1), this.v.camera); return { o: R.ray.origin.toArray().map((v) => v / MM), d: R.ray.direction.toArray() }; }
  cuts() { return this.planes.map((p) => ({ n: p.normal.toArray(), d: p.constant / MM })); }
  each(f) { for (const r of this.list()) { const it = this.live(r); if (it) f(r, it); } }
  pick(l) {
    if (!this.items.size) return null; const { o, d } = this.ray(l), planes = this.cuts(); let best = null;
    this.each((r, it) => { const soft = r.opacity < 0.95, h = hitModel(it.flat, it.L, o, d, { shown: it.shown, planes }); if (h && (!best || (soft !== best.soft ? best.soft : h.t < best.t))) best = { id: r.id, i: h.i, p: h.p, n: h.n, t: h.t, soft }; });
    return best;
  }
  /** mm for one pixel of the screen, `t` mm away along the ray. */
  unit(o, d, t) { const c = this.v.camera, h = this.v.canvas.getBoundingClientRect().height || 1; return (c.isOrthographicCamera ? (c.top - c.bottom) / c.zoom : 2 * t * MM * Math.tan(c.fov * Math.PI / 360)) / h / MM; }
  snap(px, py, most = 14, { plane = null, not = null, only = null, kinds = null } = {}) {
    if (!this.items.size) return null; const c = this.v.canvas.getBoundingClientRect(), { o, d } = this.ray({ x: px, y: py, w: c.width, h: c.height }), S0 = this.v.screenFn(), planes = this.cuts(), aim = this.v.controls.target, t0 = Math.max(100, (aim.x / MM - o[0]) * d[0] + (aim.y / MM - o[1]) * d[1] + (aim.z / MM - o[2]) * d[2]); let best = null;
    this.each((r, it) => {
      if (r.id === not || (only && r.id !== only)) return; const hit = hitModel(it.flat, it.L, o, d, { shown: it.shown, planes }), wide = Math.min(2000, Math.max(1, most * this.unit(o, d, hit ? hit.t : t0)));
      const s = catchPoint(it.flat, it.L, o, d, S0, px, py, { shown: it.shown, most, wide, planes, kinds }); if (!s) return;
      const p = plane ? onPlane(plane, s.p) : s.p, off = plane ? dist(p, s.p) : 0, q = S0(p), e = Math.hypot(q.x - px, q.y - py); if (plane && e > most) return; if (!best || e < best.d - 0.5) best = { p: p.map((x) => Math.round(x * 1000) / 1000 + 0), ref: r.id, name: r.name, kind: s.kind, d: e, i: s.i, ...(off > 0.5 ? { off } : {}) };
    });
    return best;
  }
  near(points, plane = null) { if (!this.items.size) return []; const S = this.v.screenFn(), out = []; for (const p of points.slice(0, 12)) { const q = S(p); if (q.behind) continue; const s = this.snap(q.x, q.y, 18, { plane }); if (s && s.kind !== 'on') out.push(s.p); } return out; }

  // ---- showing ----
  mark(list) {
    this.marks = list; wipe(this, 'markG'); const by = new Map(); for (const m of list) (by.get(m.id) || by.set(m.id, []).get(m.id)).push(m.i);
    for (const [id, l] of by) { const it = this.items.get(id); if (!it || it.r.hidden) continue; const g = this.body(it.flat, l.filter((i) => i < it.flat.n && it.shown[i]).slice(0, 20000), this.v.colors.pick, 0.6); this.put(g, it.L); (this.markG ||= new THREE.Group()).add(g); }
    if (this.markG) this.over.add(this.markG); this.clip(this.planes);
  }
  /** Bodies shown over everything: the two of a clash. bodies: [{ pos (mm), idx }, color]. */
  clash(bodies) { wipe(this, 'clashG'); if (bodies?.length) { this.clashG = new THREE.Group(); for (const [b, color] of bodies) { const o = b.pos.slice(0, 3), P = new Float32Array(b.pos.length); for (let i = 0; i < P.length; i++) P[i] = b.pos[i] - o[i % 3]; const g = solidOf(P, Uint32Array.from(b.idx), color, 0.55, true); g.position.set(...o); this.clashG.add(g); } this.over.add(this.clashG); } this.clip(this.planes); }
  /** Points and lines of a tool that waits for clicks. */
  cursor(points = [], line = false) {
    wipe(this, 'cur'); if (points.length) { const o = points[0], v = points.map((p) => new THREE.Vector3(p[0] - o[0], p[1] - o[1], p[2] - o[2])), geo = () => new THREE.BufferGeometry().setFromPoints(v), color = this.v.colors.pick, g = this.cur = new THREE.Group(); g.position.set(...o); g.add(new THREE.Points(geo(), new THREE.PointsMaterial({ color, size: 11, sizeAttenuation: false, depthTest: false, transparent: true }))); if (line) g.add(new THREE[line === 'pairs' ? 'LineSegments' : 'Line'](geo(), new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true }))); for (const x of g.children) x.renderOrder = 21; this.over.add(g); }
    this.v.render();
  }
  boxOf(id, list) { const it = this.items.get(id); if (!it) return null; const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; const more = (b) => { for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], b.lo[a]); hi[a] = Math.max(hi[a], b.hi[a]); } }; if (list) for (const i of list) more(boxOfPiece(it.flat, it.L, i)); else { const b = new THREE.Box3(), keep = this.list; this.list = () => [it.r]; this.grow(b); this.list = keep; if (b.isEmpty()) return null; more({ lo: b.min.toArray(), hi: b.max.toArray() }); } return { lo, hi }; }
  focus(id, list = null) { const b = this.boxOf(id, list); if (!b) return; const s = Math.hypot(...b.hi.map((v, a) => v - b.lo[a])); this.v.focusPoint(b.lo.map((v, a) => (v + b.hi[a]) / 2), Math.max(1500, s * (list ? 2 : 1.15))); }
}
function solidOf(pos, idx, color, opacity, front) { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(new THREE.BufferAttribute(idx, 1)); const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color, flatShading: true, side: THREE.DoubleSide, transparent: true, opacity, depthTest: !front, depthWrite: false })); m.renderOrder = front ? 18 : 4; m.frustumCulled = false; const g = new THREE.Group(); g.add(m); return g; }
function free(g) { g.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); }
function wipe(L, k) { if (L[k]) { L.over.remove(L[k]); free(L[k]); L[k] = null; } }
