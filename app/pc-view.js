/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pc-view.js — the point clouds in the 3D view (view3d.js): a group beside the scene of the steel. The points of a cloud are one list in the memory of the graphics card, drawn in blocks that lie
 * together. For each picture there is a number of points to spend: a block gets of it by how large it is on the screen, and as the points of a block are in a mixed order its first ones are an even
 * sample of it. While the view is turned the number follows how fast the pictures come, and on a slow computer the picture at rest
 * has no more than it draws in about half a second.
 *
 *   new CloudLayer(view, store); view.cloudLayer = it
 *     sync(), clip(planes), modes(), grow(box), detail(), focus(id)
 *     point(l, { only, tol }) → { id, name, p, i, t } | null        the point under the pointer (pc-geo.js pickPoint)
 *     snap(px, py, most, { plane, kinds }) → as ModelLayer.snap; kind 'pt', or 'end' and 'mid' of a line taken from a cloud
 *     show({ pts, plane, line, link } | null)       what a tool found: points, a plane as a square, a line, two points joined
 *     tell(id → { d: Float32Array, tol } | null)    the colors of the difference from the steel (pc-dev.js)
 *     most: how many points at rest; drawn: how many in the last picture; view key: which view this is (pc-rec.js viewKey)
 */
import * as THREE from 'three';
import { laidCloud, limitOf, pickPoint } from './pc-geo.js';
import { shownIn, viewKey, bandOf } from './pc-rec.js';
import { paint } from './pc-paint.js';
import { onPlane, levelPlane } from './work-plane.js';

const MM = 0.001, V = THREE.Vector3;
export class CloudLayer {
  constructor(view, store) {
    this.v = view; this.store = store; this.root = new THREE.Group(); this.root.scale.setScalar(MM); this.over = new THREE.Group(); this.root.add(this.over); view.scene.add(this.root); this.items = new Map(); this.planes = []; this.dev = null; this.most = 4e6; this.move = 1.5e6; this.rest = Infinity; this.moving = false; this.last = 0; this.drawn = 0;
    let quiet = 0, down = false; const rest = () => { clearTimeout(quiet); quiet = setTimeout(() => { this.moving = false; this.last = 0; if (this.items.size) view.render(); }, 250); }, busy = () => { if (this.items.size) { this.moving = true; rest(); } };
    view.canvas.addEventListener('pointerdown', () => { down = true; }, true); view.canvas.addEventListener('wheel', busy, { passive: true, capture: true }); view.canvas.addEventListener('pointermove', () => { if (down) busy(); }, true); for (const e of ['pointerup', 'pointercancel']) globalThis.addEventListener?.(e, () => { down = false; }, true);
  }
  list() { return this.v.state?.pointClouds || []; }
  /** Which view this is, and the plane a plan or an elevation is seen on. */
  where() { const v = this.v, o = v.modeOpts || {}; if (v.mode === 'plan' && o.level) return { key: viewKey('plan', o.level.name), P: levelPlane(o.level) }; if (v.mode === 'elevation' && (o.grid || o.plane)) return o.grid ? { key: viewKey('elevation', '', o.key || 'y:' + o.grid.label), P: { o: [0, o.grid.at, 0], u: [1, 0, 0], v: [0, 0, 1], n: [0, -1, 0] } } : { key: viewKey('elevation', '', o.key || 'own'), P: o.plane }; return { key: '3d', P: null }; }
  live(r) { const it = this.items.get(r.id); return it && shownIn(r, this.where().key) ? it : null; }
  sync() {
    const keep = new Set(); for (const r of this.list()) {
      const e = r.hidden && !this.items.has(r.id) ? null : this.store.look(r); if (!e || e.state !== 'ok') continue; keep.add(r.id); let it = this.items.get(r.id); if (!it || it.flat !== e.flat) { if (it) this.drop(r.id); it = this.make(e.flat); this.items.set(r.id, it); this.root.add(it.g); }
      it.r = r; const C = laidCloud(r, e.flat); if (it.C !== C) { it.C = C; it.tint = ''; const M = C.M; it.blocks.forEach((p, q) => { p.matrix.set(M[0][0], M[0][1], M[0][2], C.org[3 * q], M[1][0], M[1][1], M[1][2], C.org[3 * q + 1], M[2][0], M[2][1], M[2][2], C.org[3 * q + 2], 0, 0, 0, 1); }); it.g.updateMatrixWorld(true); }
      const dev = this.dev?.get(r.id) || null, tint = JSON.stringify([r.show, r.color, r.box && !r.boxOff ? r.box : 0, dev?.tol || 0]); if (it.tint !== tint || it.dev !== dev) { it.tint = tint; it.dev = dev; it.col.array = paint(r, C, dev); it.col.needsUpdate = true; } it.mat.size = r.px;
    }
    for (const id of [...this.items.keys()]) if (!keep.has(id)) this.drop(id); this.lines(); this.modes();
  }
  make(flat) {
    const g = new THREE.Group(), pos = new THREE.BufferAttribute(flat.pos, 3), col = new THREE.BufferAttribute(new Uint8Array(3 * flat.n), 3, true), mat = new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: true, toneMapped: false }); mat.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n vColor.rgb = pow( vColor.rgb, vec3( 2.2 ) );'); };
    const blocks = []; for (let q = 0; q < flat.start.length - 1; q++) { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', pos); geo.setAttribute('color', col); geo.setDrawRange(flat.start[q], 0); const p = new THREE.Points(geo, mat); p.matrixAutoUpdate = false; p.frustumCulled = false; p.renderOrder = 0; g.add(p); blocks.push(p); } return { g, flat, mat, col, blocks, tint: '', C: null };
  }
  drop(id) { const it = this.items.get(id); this.items.delete(id); if (it) { this.root.remove(it.g); for (const b of it.blocks) b.geometry.dispose(); it.mat.dispose(); } }
  clip(planes) { this.planes = planes; this.modes(); }
  /** The cuts: in a plan or an elevation the band to each side of it, in place of the cut of the steel; then the slice and the box of each cloud. */
  modes() {
    const { key, P } = this.where(), half = (n, d) => new THREE.Plane(new V(...n), d * MM), band = (o, n, h) => { const c = n[0] * o[0] + n[1] * o[1] + n[2] * o[2]; return [half(n, h - c), half(n.map((v) => -v), h + c)]; };
    for (const it of this.items.values()) { const r = it.r, L = P ? band(P.o, P.n, bandOf(r)) : [...this.planes]; if (r.slice) L.push(...band(r.slice.o, r.slice.n, r.slice.t / 2)); if (r.box && !r.boxOff) for (let a = 0; a < 3; a++) { const n = [0, 0, 0]; n[a] = 1; L.push(half(n, -r.box[a]), half(n.map((v) => -v), r.box[a + 3])); } const had = it.mat.clippingPlanes?.length ?? -1; it.mat.clippingPlanes = L; if (had !== L.length) it.mat.needsUpdate = true; it.limit = limitOf(r, P); it.g.visible = shownIn(r, key); }
    this.v.render();
  }
  /** Before each picture: how many points of each block. */
  detail() {
    if (!this.items.size) return; const c = this.v.camera; c.updateMatrixWorld(); const flat = c.isOrthographicCamera, H = this.v.canvas.clientHeight || 600, F = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)), k = flat ? H * c.zoom / (c.top - c.bottom) : H / (2 * Math.tan(c.fov * Math.PI / 360)), B = new THREE.Box3(), list = []; let sum = 0;
    if (this.moving) { const now = performance.now(), dt = now - this.last; if (this.last && dt < 3000) { this.rest = dt > 45 ? Math.max(300000, 600 * this.drawn / dt) : dt < 22 ? Infinity : this.rest; this.move = Math.max(100000, Math.min(this.most, this.move * (dt > 45 ? Math.max(0.25, 40 / dt) : dt < 22 ? 1.15 : 1))); } this.last = now; }
    for (const it of this.items.values()) if (it.g.visible) { const X = it.C.boxes; it.blocks.forEach((p, q) => { const lo = X.subarray(6 * q, 6 * q + 3), hi = X.subarray(6 * q + 3, 6 * q + 6); B.min.set(lo[0] * MM, lo[1] * MM, lo[2] * MM); B.max.set(hi[0] * MM, hi[1] * MM, hi[2] * MM); p.visible = F.intersectsBox(B) && !it.limit?.miss(lo, hi); if (!p.visible) return; const d = flat ? 1 : Math.max(0.3, B.distanceToPoint(c.position)), s = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) * MM * k / d, n = it.flat.start[q + 1] - it.flat.start[q], w = Math.min(s * s, 4e6); list.push({ p, n, w, s: it.flat.start[q] }); sum += w; }); }
    let left = this.moving ? this.move : Math.min(this.most, this.rest); const whole = list.reduce((s, x) => s + x.n, 0); this.drawn = 0; list.sort((a, b) => a.n / a.w - b.n / b.w);   // a block that gets more than it has leaves the rest to the others
    for (const x of list) { const m = whole <= left ? x.n : Math.min(x.n, Math.ceil(left * x.w / sum)); left -= m; sum -= x.w; x.p.geometry.setDrawRange(x.s, m); this.drawn += m; if (m >= x.n) continue; }
  }
  grow(box) { for (const r of this.list()) { const it = this.live(r); if (!it) continue; const L = r.box && !r.boxOff ? r.box : null, m = it.flat.main; if (L) { box.expandByPoint(new V(L[0], L[1], L[2])); box.expandByPoint(new V(L[3], L[4], L[5])); continue; } const o = it.flat.origin, C = it.C; for (let c = 0; c < 8; c++) box.expandByPoint(new V(...[0, 1, 2].map((a) => { let v = C.org[a]; for (let j = 0; j < 3; j++) v += C.M[a][j] * (m[c >> j & 1 ? j + 3 : j] - o[j]); return v; }))); } }

  // ---- finding ----
  ray(l) { const R = new THREE.Raycaster(); R.setFromCamera(new THREE.Vector2(l.x / l.w * 2 - 1, -(l.y / l.h) * 2 + 1), this.v.camera); return { o: R.ray.origin.toArray().map((v) => v / MM), d: R.ray.direction.toArray() }; }
  /** mm for one pixel, t mm away. */
  unit() { const c = this.v.camera, h = this.v.canvas.getBoundingClientRect().height || 1; return c.isOrthographicCamera ? () => (c.top - c.bottom) / c.zoom / h / MM : (t) => 2 * t * Math.tan(c.fov * Math.PI / 360) / h; }
  cut(it) { if (this.where().P || !this.planes.length) return it.limit; const L = this.planes.map((p) => [...p.normal.toArray(), p.constant / MM]), own = it.limit; return { in: (x, y, z) => (!own || own.in(x, y, z)) && L.every((p) => p[0] * x + p[1] * y + p[2] * z + p[3] >= 0), miss: (lo, hi) => !!own?.miss(lo, hi) }; }
  point(l, { only = null, tol = 5 } = {}) {
    if (!this.items.size) return null; const { o, d } = this.ray(l), u = this.unit(); let best = null;
    for (const r of this.list()) { const it = this.live(r); if (!it || (only && r.id !== only)) continue; const h = pickPoint(it.C, o, d, { tol: (t) => Math.max(0.5, tol * u(t)), limit: this.cut(it), far: 1e9 }); if (h && (!best || h.t < best.t)) best = { id: r.id, name: r.name, ...h }; } return best;
  }
  snap(px, py, most = 14, { plane = null, only = null, not = null, kinds = null, points = true } = {}) {
    if (!this.items.size && !this.list().some((r) => r.lines)) return null; const b = this.v.canvas.getBoundingClientRect(), S = this.v.screenFn(), key = this.where().key; let best = null; const keep = (r, p0, kind) => { const p = plane ? onPlane(plane, p0) : p0, s = S(p); if (s.behind) return; const e = Math.hypot(s.x - px, s.y - py), off = plane ? Math.hypot(p[0] - p0[0], p[1] - p0[1], p[2] - p0[2]) : 0; if (e <= most && (!best || e < best.d)) best = { p: p.map((x) => Math.round(x * 1000) / 1000 + 0), ref: r.id, name: r.name, kind, d: e, ...(off > 0.5 ? { off } : {}) }; };
    for (const r of this.list()) { if ((only && r.id !== only) || r.id === not || !shownIn(r, key)) continue; for (const l of r.lines || []) { if (!kinds || kinds.includes('end')) { keep(r, l.a, 'end'); keep(r, l.b, 'end'); } if (!kinds || kinds.includes('mid')) keep(r, l.a.map((v, i) => (v + l.b[i]) / 2), 'mid'); } }
    if (best || !points) return best; const h = this.point({ x: px, y: py, w: b.width, h: b.height }, { only, tol: Math.min(most, 8) }); if (!h || h.id === not) return null; keep({ id: h.id, name: h.name }, h.p, 'pt'); return best;
  }

  // ---- showing ----
  tell(m) { this.dev = m; this.sync(); }
  lines() { wipe(this, 'lineG'); const key = this.where().key, v = [], color = new THREE.Color('#d01884'); for (const r of this.list()) if (r.lines && shownIn(r, key)) for (const l of r.lines) v.push(l.a, l.b); if (!v.length) return; this.lineG = thread(v, color, 'LineSegments', 0.9); this.over.add(this.lineG); }
  show(o) {
    wipe(this, 'shown'); if (o) {
      const g = this.shown = new THREE.Group(), color = this.v.colors.pick; if (o.pts?.length) { const c = o.at || [0, 0, 0], geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(o.pts), 3)); const p = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#e0009a', size: 3, sizeAttenuation: false, depthTest: false, transparent: true })); p.position.set(...c); p.renderOrder = 19; p.frustumCulled = false; g.add(p); }
      if (o.plane) { const { o: c, u, n, r } = o.plane, w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]], q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => c.map((v, i) => v + r * (a * u[i] + b * w[i]))); g.add(thread([...q, q[0]], color, 'Line', 1)); }
      if (o.line) g.add(thread(o.line, color, 'Line', 1)); if (o.link) { g.add(thread(o.link, color, 'Line', 1)); const p = new THREE.Points(new THREE.BufferGeometry().setFromPoints(o.link.map((q) => new V(...q.map((v, i) => v - o.link[0][i])))), new THREE.PointsMaterial({ color, size: 9, sizeAttenuation: false, depthTest: false, transparent: true })); p.position.set(...o.link[0]); p.renderOrder = 21; p.frustumCulled = false; g.add(p); } this.over.add(g);
    } this.v.render();
  }
  focus(id) { const it = this.items.get(id); if (!it) return; const b = new THREE.Box3(), all = this.list; this.list = () => [{ ...it.r, off: undefined, hidden: undefined }]; this.grow(b); this.list = all; if (b.isEmpty()) return; const s = b.getSize(new V()).length(), c = b.getCenter(new V()); this.v.focusPoint(c.toArray(), Math.max(1500, s * 1.1)); }
}
function thread(pts, color, kind, opacity) { const o = pts[0], g = new THREE[kind](new THREE.BufferGeometry().setFromPoints(pts.map((p) => new V(p[0] - o[0], p[1] - o[1], p[2] - o[2]))), new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true, opacity })); g.position.set(...o); g.renderOrder = 20; g.frustumCulled = false; return g; }
function wipe(L, k) { if (L[k]) { L.over.remove(L[k]); L[k].traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); L[k] = null; } }
