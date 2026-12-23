/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ref-view.js — the backgrounds in the 3D view (view3d.js): each one a group of its own beside the model's scene, so that an edit of the steel does not touch 100,000 lines and an
 * edit of a background does not make the steel again. Plan shows those that lie on its level and Elevation those that stand on its grid line, as the grid crossings do.
 *
 *   new RefLayer(view, store) ; view.refLayer = it
 *     sync(state)                              after every change of the model, the theme or a file that was read
 *     clip(planes), grow(box)                  view3d.js: the cut of the view; the box "Fit" goes by
 *     snap(px, py, most, only, { plane, not, kinds }) → { p, ref, name, kind, d, off? } | null    the point of a background under the pointer. plane: a work plane the point is
 *                                              brought square onto (off: how far it was from it, mm); not: the background left out; kinds: of ref-index.js
 *     near(points, plane) → [[x, y, z]]               view3d.js, dragging: the points of the backgrounds close to these
 *     lineAt({ x, y, w, h }, id, choose) → { r, i } | null    choose(list): which of the lines that run there, one over the other
 *       onPlane(r, l) → [x, y, z]      for the tools
 *     mark(r, lines | null)                    draws lines in the color of what is picked
 *     focus(r, box)                            zooms to a box of the drawing
 *     changed()                                called when a page turned out too heavy to paint and its lines are shown instead
 *     compare = id | ''                        the background shown against the revision before it
 */
import * as THREE from 'three';
import { place, lieOn, layerShown, planeOfGrid } from './ref-rec.js';
import { samePlane } from './ref-places.js';
import { onPlane } from './work-plane.js';
import { dot, sub, dist } from './geom.js';
import { wordsMesh } from './ref-glyphs.js';

const MM = 0.001, DASHES = 400000, rgbOf = (c) => new THREE.Color(c);
/** What a pointer point snaps to: how far away on the screen. */
const PX = 14;
export class RefLayer {
  constructor(view, store) {
    this.v = view; this.store = store; this.root = new THREE.Group(); this.root.scale.setScalar(MM); view.scene.add(this.root); this.items = new Map(); this.compare = ''; this.marked = null; this.planes = []; this.left = new Map();
  }
  list() { return this.v.state?.backgrounds || []; }
  /** Whether a background is seen in the view as it is now. */
  seen(r) {
    if (r.hidden) return false; const v = this.v, L = lieOn(r);
    if (v.mode === 'plan' && v.modeOpts.level) return L.kind === 'level' && Math.abs(L.z - v.modeOpts.level.z) < 0.5;
    if (v.mode === 'elevation' && (v.modeOpts.plane || v.modeOpts.grid)) return samePlane(r.plane, v.modeOpts.plane || planeOfGrid('y', v.modeOpts.grid.at));
    return true;
  }
  sync() {
    const keep = new Set(), c = this.v.colors, dark = rgbOf(c.bg).getHSL({}).l < 0.4;
    for (const r of this.list()) {
      const e = r.hidden ? null : this.store.look(r); if (!e || e.state !== 'ok') continue;
      keep.add(r.id); const cmp = this.compare === r.id ? this.store.compare(r) : null, flat = e.flat;
      const key = [r.mark, r.page || 0, r.sheet || '', !!r.gray, c.ink, c.grid, dark, r.bx, r.by, cmp?.diff ? 'cmp' : '', flat.layers.map((l) => (layerShown(r, l) ? 1 : 0)).join('')].join('|');
      let it = this.items.get(r.id);
      if (!it || it.key !== key) { if (it) this.drop(r.id); it = this.make(r, e, cmp?.diff ? cmp : null, dark); it.key = key; this.items.set(r.id, it); this.root.add(it.g); }
      const P = place(r), { u, v } = r.plane, k = r.k, ax = u.map((x, i) => k * (P.c * x + P.s * v[i])), ay = u.map((x, i) => k * (-P.s * x + P.c * v[i])), o = P.out([r.x, r.y]).map((x, i) => x - P.n[i] * 1);   // 1 mm behind its plane: the grid line and the steel on it stay in front
      it.g.matrixAutoUpdate = false; it.g.matrix.set(ax[0], ay[0], P.n[0] * k, o[0], ax[1], ay[1], P.n[1] * k, o[1], ax[2], ay[2], P.n[2] * k, o[2], 0, 0, 0, 1); it.g.updateMatrixWorld(true);
      it.g.traverse((m) => { if (!m.material) return; m.material.opacity = Math.min(1, r.opacity * (m.userData.dim || 1)); m.material.depthTest = !r.over && !m.userData.front; m.renderOrder = m.userData.front ? 6 : r.over ? 5 : -1; });
    }
    for (const id of [...this.items.keys()]) if (!keep.has(id)) this.drop(id);
    this.modes();
  }
  modes() { for (const r of this.list()) { const it = this.items.get(r.id); if (it) it.g.visible = this.seen(r); } this.clip(this.planes); }
  drop(id) { const it = this.items.get(id); this.items.delete(id); if (!it) return; it.dead = true; this.root.remove(it.g); it.g.traverse((o) => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } }); }
  clip(planes) { this.planes = planes; this.root.traverse((o) => { if (o.material) { o.material.clippingPlanes = planes; o.material.needsUpdate = true; } }); this.v.render(); }
  grow(box) { for (const r of this.list()) { const f = this.items.get(r.id) && this.seen(r) ? this.store.look(r).flat : null, b = f?.main; if (!b) continue; const P = place(r); for (const q of [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]]) box.expandByPoint(new THREE.Vector3(...P.at(q))); } }

  // ---- making one ----
  segs(r, flat, pick, color, { dim = 1, front = false, dash = true } = {}) {
    const { xy, lay } = flat, pos = [], col = []; let extra = 0, phase = 0, ex = NaN, ey = NaN;
    const put = (x1, y1, x2, y2, c) => { pos.push(x1 - r.bx, y1 - r.by, 0, x2 - r.bx, y2 - r.by, 0); col.push(c.r, c.g, c.b, c.r, c.g, c.b); };
    for (let i = 0; i < flat.n; i++) {
      if (!pick(i, lay[i])) continue; const a = xy[4 * i], b = xy[4 * i + 1], x = xy[4 * i + 2], y = xy[4 * i + 3], c = color(i), D = dash ? flat.dash[i] : 0;
      if (!(D > 0) || extra > DASHES) { put(a, b, x, y, c); continue; }
      const L = Math.hypot(x - a, y - b); if (a !== ex || b !== ey) phase = 0; ex = x; ey = y; if (L / D > 300) { put(a, b, x, y, c); continue; }
      for (let s = -phase; s < L; s += D) { const p = Math.max(0, s) / L, q = Math.min(L, s + 0.65 * D) / L; if (q > p) { put(a + (x - a) * p, b + (y - b) * p, a + (x - a) * q, b + (y - b) * q, c); extra++; } }
      phase = (phase + L) % D;
    }
    if (!pos.length) return null;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const l = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false })); l.userData = { dim, front }; l.frustumCulled = true; return l;
  }
  /** The same lines as wide see-through bands, as if gone over with a marker: what changed is found at a glance. */
  bands(r, flat, pick, color, wide) {
    const pos = [], idx = []; for (let i = 0; i < flat.n; i++) { if (!pick(i)) continue; const q = flat.xy, a = q[4 * i] - r.bx, b = q[4 * i + 1] - r.by, x = q[4 * i + 2] - r.bx, y = q[4 * i + 3] - r.by, L = Math.hypot(x - a, y - b) || 1, u = -(y - b) / L * wide, v = (x - a) / L * wide, n = pos.length / 3; pos.push(a + u, b + v, 0, a - u, b - v, 0, x - u, y - v, 0, x + u, y + v, 0); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); }
    if (!pos.length) return null; const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, depthWrite: false })); m.userData = { dim: 0.45, front: true }; return m;
  }
  make(r, e, cmp, dark) {
    const g = new THREE.Group(), flat = e.flat, C = this.v.colors, ink = rgbOf(r.gray ? C.grid : C.ink), it = { g, dead: false }, shown = flat.layers.map((l) => layerShown(r, l)), memo = new Map(), faint = rgbOf(C.grid);
    const tint = (v) => { if (r.gray || v < 0) return ink; let c = memo.get(v); if (!c) { c = new THREE.Color().setHex(v); const y = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; if (!dark && y > 0.18) c.multiplyScalar(0.18 / y); if (dark && y < 0.22) c.lerp(new THREE.Color(1, 1, 1), (0.22 - y) / (1 - y)); memo.set(v, c); } return c; };   // yellow on white paper, or dark blue on a dark sheet, would not be seen
    const add = (o) => { if (o) g.add(o); };
    const red = rgbOf(dark ? '#ff6b6b' : '#c00020'), green = rgbOf(dark ? '#39d98a' : '#00803c'), at = (t) => Math.round(t.x * 1e3) + ',' + Math.round(t.y * 1e3), news = new Set(cmp?.diff.words.filter((w) => w.now !== null).map(at)), isNew = (t) => news.has(at(t));
    if (flat.raster) { void this.paint(r, e, it, cmp ? 0.35 : 1, dark, shown); const w = cmp && wordsMesh(THREE, flat.texts.filter(isNew), () => [green.r, green.g, green.b], [r.bx, r.by]); if (w) { w.mesh.userData = { dim: 9, front: true }; add(w.mesh); } }
    else {
      add(this.segs(r, flat, (i, l) => shown[l] && !cmp?.diff.added[i], cmp ? () => faint : (i) => tint(flat.rgb[i]), { dim: cmp ? 0.8 : 1 }));
      const w = wordsMesh(THREE, flat.texts.filter((t) => shown[t.lay]), (t) => { const c = cmp ? (isNew(t) ? green : faint) : tint(t.rgb); return [c.r, c.g, c.b]; }, [r.bx, r.by]); if (w) { w.mesh.userData.dim = 1; add(w.mesh); } this.left.set(r.id, w?.left || 0);
      const { pts, ptLay, ptKind } = flat, P = []; for (let j = 0; j < ptKind.length; j++) if (ptKind[j] === 2 && shown[ptLay[j]]) P.push(pts[2 * j] - r.bx, pts[2 * j + 1] - r.by, 0);
      if (P.length) { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); add(new THREE.Points(q, new THREE.PointsMaterial({ color: ink, size: 3, sizeAttenuation: false, transparent: true, depthWrite: false }))); }
    }
    if (cmp) {
      const s = r.was.k / r.k, B = flat.main || flat.box || cmp.was.main || [0, 0, 1, 1], wide = Math.max(B[2] - B[0], B[3] - B[1]) / 500;
      const was = s === 1 ? cmp.was : { ...cmp.was, xy: cmp.was.xy.map((v) => v * s) };
      add(this.bands(r, was, (i) => cmp.diff.gone[i], red, wide)); add(this.bands(r, flat, (i) => cmp.diff.added[i], green, wide)); const lost = new Set(cmp.diff.words.filter((w) => w.now === null).map(at)), w = wordsMesh(THREE, was.texts.map((t) => (s === 1 ? t : { ...t, x: t.x * s, y: t.y * s, ux: t.ux * s, uy: t.uy * s, vx: t.vx * s, vy: t.vy * s })).filter((t) => lost.has(at(t))), () => [red.r, red.g, red.b], [r.bx, r.by]); if (w) { w.mesh.userData = { dim: 9, front: true }; add(w.mesh); }
      add(this.segs(r, was, (i) => cmp.diff.gone[i], () => red, { front: true, dash: false, dim: 9 })); add(this.segs(r, flat, (i) => cmp.diff.added[i], () => green, { front: true, dash: false, dim: 9 }));
    }
    return it;
  }
  /** The page of a PDF: painted away from the frame, put in when it is there. */
  async paint(r, e, it, dim, dark, shown) {
    try {
      const { paintOrLines } = await import('./ref-pdf.js'), flat = e.flat, ink = rgbOf(r.gray ? this.v.colors.grid : this.v.colors.ink).convertLinearToSRGB(), on = (n) => { const i = flat.layers.findIndex((l) => l.name === n); return i < 0 || !!shown[i]; };
      const small = Math.min(this.v.renderer.capabilities.maxTextureSize, matchMedia('(pointer: coarse)').matches ? 3072 : 6000), c = await paintOrLines(e.bytes, flat, { page: r.page || 1, on, long: small, ink: [ink.r, ink.g, ink.b].map((x) => Math.round(x * 255)), gray: !!r.gray });
      if (it.dead) return;
      if (!c) { this.drop(r.id); this.sync(); this.changed?.(); return; }   // too heavy to paint: its lines, and the panel says so
      const [w, h] = flat.paper, map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; map.minFilter = THREE.LinearMipmapLinearFilter;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true, side: THREE.DoubleSide, depthWrite: false })); m.position.set(w / 2 - r.bx, h / 2 - r.by, 0); m.userData.dim = dim; it.g.add(m);
      const E = [[0, 0], [w, 0], [w, h], [0, h]].flatMap(([a, b]) => [a - r.bx, b - r.by, 0]), q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(E, 3)); it.g.add(new THREE.LineLoop(q, new THREE.LineBasicMaterial({ color: this.v.colors.grid, transparent: true, depthWrite: false })));
      this.sync();
    } catch { it.failed = true; }   // the panel says why: the same file is read there
  }

  // ---- points of it ----
  /** With a work plane: the point of the background that falls on it under the pointer, going square to it. */
  planeAt(r, l, plane = null) {
    const P = place(r); if (!plane) { const p = this.v.rayPlane(l, P.n, r.plane.o); return p && { P, p, on: P.back(p) }; }
    const q = this.v.rayPlane(l, plane.n, plane.o), k = dot(plane.n, P.n); if (!q || Math.abs(k) < 0.05) return null;   // one that stands square to the work plane is only a line on it
    const d = dot(sub(r.plane.o, q), P.n) / k, p = q.map((x, i) => x + plane.n[i] * d); return { P, p, on: P.back(p) };
  }
  onPlane(r, l) { return this.planeAt(r, l)?.p || null; }
  /** Drawing units for one pixel of the screen there. */
  unit(r, P, on, toScreen) { const a = toScreen(P.at(on)), q = 1000 / r.k, b = toScreen(P.at([on[0] + q, on[1]])), c = toScreen(P.at([on[0], on[1] + q])), d = Math.max(Math.hypot(b.x - a.x, b.y - a.y), Math.hypot(c.x - a.x, c.y - a.y)); return d > 1e-9 ? q / d : Infinity; }
  each(l, f, plane = null) { const S0 = this.v.screenFn(), S = plane ? (p) => S0(onPlane(plane, p)) : S0; for (const r of this.list()) { if (!this.items.has(r.id) || !this.seen(r)) continue; const h = this.planeAt(r, l, plane), ix = h && this.store.index(r); if (!ix) continue; const u = this.unit(r, h.P, h.on, S); if (Number.isFinite(u)) f(r, h, ix, u, S); } }
  snap(px, py, most = PX, only = null, { plane = null, not = null, kinds = null } = {}) {
    const c = this.v.canvas.getBoundingClientRect(); let best = null;
    this.each({ x: px, y: py, w: c.width, h: c.height }, (r, h, ix, u, S) => { if ((only && r.id !== only) || r.id === not) return; const s = ix.snap(h.on, most * u, { kinds }); if (!s) return; const p0 = h.P.at(s.p), p = plane ? onPlane(plane, p0) : p0, far = plane ? dist(p, p0) : 0, q = S(p), d = Math.hypot(q.x - px, q.y - py); if (!best || d < best.d - 0.5) best = { p: p.map((x) => Math.round(x * 1000) / 1000 + 0), ref: r.id, name: r.name, kind: s.kind, d, ...(far > 0.5 ? { off: far } : {}) }; }, plane);
    return best;
  }
  near(points, plane = null) { const S = this.v.screenFn(), out = []; for (const p of points.slice(0, 40)) { const q = S(p); if (q.behind) continue; const s = this.snap(q.x, q.y, 18, null, { plane }); if (s && s.kind !== 'on') out.push(s.p); } return out; }
  lineAt(l, only = null, choose = (list) => list[0]) { let best = null; this.each(l, (r, h, ix, u) => { if (only && r.id !== only) return; const n = ix.near(h.on, PX * u); if (!n || (best && n.d / u >= best.d)) return; const all = [n.i]; ix.hits(h.on, n.d + u, (i) => { if (!all.includes(i) && all.length < 50) all.push(i); }); best = { r, i: choose(all), d: n.d / u }; }); return best; }
  mark(r, lines) {
    if (this.marked) { this.root.remove(this.marked); this.marked.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); this.marked = null; }
    const f = r && lines?.length ? this.store.look(r).flat : null;
    if (f) {   // wide bands: a line of the same color as the mark is still seen to be chosen
      const set = new Set(lines), it = this.items.get(r.id), B = f.main || f.box || [0, 0, 1, 1], m = this.bands(r, f, (i) => set.has(i), this.v.colors.pick, Math.max(B[2] - B[0], B[3] - B[1]) / 450); if (it && m) { m.material.opacity = 0.5; m.material.depthTest = false; m.renderOrder = 19; this.marked = new THREE.Group(); this.marked.matrixAutoUpdate = false; this.marked.matrix.copy(it.g.matrix); this.marked.add(m); this.root.add(this.marked); this.marked.updateMatrixWorld(true); }
    }
    this.v.render();
  }
  focus(r, b) { const P = place(r), c = P.at([(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]); this.v.focusPoint(c, Math.max(1500, 1.6 * r.k * Math.max(b[2] - b[0], b[3] - b[1])));
    if (this.v.mode === '3d') return; const o = this.v.ortho, q = [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]].map(P.at), flat = this.v.mode === 'plan', size = (d) => { const l = q.map((p) => dot(p, d)); return Math.max(...l) - Math.min(...l); };
    o.zoom = Math.min((o.right - o.left) / (1.15 * MM * Math.max(1500, size(flat ? [1, 0, 0] : r.plane.u))), (o.top - o.bottom) / (1.15 * MM * Math.max(1500, size(flat ? [0, 1, 0] : r.plane.v)))); o.updateProjectionMatrix(); this.v.controls.update(); this.v.render(); }
}
/** What a tool shows while it waits for a click: points, and lines between them. */
RefLayer.prototype.cursor = function (points = [], line = false) {
  if (this.cur) { this.root.remove(this.cur); this.cur.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); this.cur = null; }
  if (points.length) {
    const g = this.cur = new THREE.Group(), v = points.map((p) => new THREE.Vector3(...p)), color = this.v.colors.pick, geo = () => new THREE.BufferGeometry().setFromPoints(v);
    g.add(new THREE.Points(geo(), new THREE.PointsMaterial({ color, size: 11, sizeAttenuation: false, depthTest: false, transparent: true }))); if (line) g.add(new THREE[line === 'box' ? 'LineLoop' : 'Line'](geo(), new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true }))); for (const o of g.children) o.renderOrder = 21; this.root.add(g);
  }
  this.v.render();
};
