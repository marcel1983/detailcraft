/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cmp-view.js — two versions of the model in the 3D view, by color: what came, what went, what was moved and what is otherwise not the same. A group beside the steel of the open model,
 * which goes faint while it is shown.
 *
 *   new CompareLayer(view) ; view.cmpLayer = it
 *     show({ mode: 'over' | 'side' | 'old', rows, A, B, R })     over: both in one place · side: the version from before beside the model · old: only the version from before, as it was
 *     hide()        mark(row | null)      the picked one        focus(row)      zooms to it
 *     onPick(row)   a click on a colored piece
 *     clip(planes), grow(box), themed()   view3d.js: the cut of the view, the box "Fit" goes by, and new colors
 */
import * as THREE from 'three';

const MM = 0.001, FAINT = 0.13, STEEL = ['column', 'beam', 'brace', 'plate', 'bolt', 'edge', 'hole'];
/** Told apart also by who does not tell red from green: they differ in how light they are. */
export const CMP_COLORS = Object.freeze({ added: '#1f9d55', gone: '#c81e3a', moved: '#e39a00', changed: '#7a3fd0', same: '#a9adb3' });
export const kindOf = (r) => (r.state !== 'changed' ? r.state : r.changes.every((c) => c.cat === 'place' || c.cat === 'mark') ? 'moved' : 'changed');
const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);

export class CompareLayer {
  constructor(view) {
    this.v = view; this.root = new THREE.Group(); this.root.scale.setScalar(MM); view.scene.add(this.root); this.planes = []; this.on = null; this.box = new THREE.Box3(); this.onPick = null; let down = null;
    view.canvas.addEventListener('pointerdown', (e) => { down = e.button === 0 ? [e.clientX, e.clientY] : null; }, true);
    view.canvas.addEventListener('pointerup', (e) => { if (!down || !this.on || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4) return; const r = this.pick(e); if (r) setTimeout(() => this.onPick?.(r), 0); }, true);
  }
  partsOf(S, r, id) { const l = r.list, m = this.index?.get(S); if (!m || !id) return []; return m.get((l === 'members' ? 'm' : l === 'connections' ? 'c' : 'o') + id) || []; }
  indexOf(S) { const m = new Map(), put = (k, p) => (m.get(k) || m.set(k, []).get(k)).push(p); for (const p of S.built.parts) put(p.member ? 'm' + p.member : p.conn ? 'c' + p.conn : 'o' + String(p.id).split('.')[0], p); return m; }
  show(o) {
    this.clear(); this.on = o; this.index = new Map([[o.A, this.indexOf(o.A)], [o.B, this.indexOf(o.B)]].filter(([s]) => s)); const { mode, rows, A, B } = o; this.fade(true);
    if (mode === 'old') { this.body(A.built.parts.map((p) => ({ p })), CMP_COLORS.same, 1, [0, 0, 0]); this.done(); return; }
    const old = new Map(), now = new Map(), put = (m, k, l, r) => { for (const p of l) (m.get(k) || m.set(k, []).get(k)).push({ p, r }); }, of = new Map(); for (const r of rows) { const k = kindOf(r); for (const p of this.partsOf(A, r, r.was)) of.set(p.id, [r, k]); if (r.state !== 'gone') put(now, k, this.partsOf(B, r, r.id), r); if (r.state !== 'added') put(old, k, this.partsOf(A, r, r.was), r); }
    let d = [0, 0, 0]; if (mode === 'side') { const b = new THREE.Box3(); for (const S of [A, B]) for (const p of S.built.parts) { b.expandByPoint(v3(p.start)); b.expandByPoint(v3(p.end)); } const s = b.getSize(new THREE.Vector3()); d = s.x <= s.y ? [-(s.x * 1.15 + 3000), 0, 0] : [0, s.y * 1.15 + 3000, 0]; }   // along its short side, so both are near each other
    this.shift = d; for (const [k, l] of now) this.body(l, CMP_COLORS[k], 0.95, [0, 0, 0]);
    if (mode === 'side') { for (const [k, l] of old) this.body(l, CMP_COLORS[k], 0.95, d); this.body(A.built.parts.filter((p) => !of.has(p.id)).map((p) => ({ p })), CMP_COLORS.same, 0.35, d); }
    else { if (old.has('gone')) this.body(old.get('gone'), CMP_COLORS.gone, 0.55, d); for (const k of ['moved', 'changed']) if (old.has(k)) this.edges(old.get(k).filter(({ p, r }) => this.other(p, r)), CMP_COLORS[k], d); }
    this.done();
  }
  /** Does the piece from before stand or look otherwise than now? Its edges are drawn only then. */
  other(p, r) { return r.changes.some((c) => ['place', 'section', 'length', 'turn', 'cuts', 'joint'].includes(c.cat)) || !p; }
  done() { this.clip(this.planes); if (this.marked) this.mark(this.marked); this.v.render(); }
  basis(p, d) { const f = p.frame, m = new THREE.Matrix4().makeBasis(v3(f.u), v3(f.v), v3(f.x)); m.setPosition(v3(f.o).addScaledVector(v3(f.v), p.voff || 0).add(v3(d))); return m; }
  body(list, color, opacity, d) {
    if (!list.length) return; const geos = new Map(); let nv = 0, ni = 0; for (const x of list) { const e = x.e = this.v.partEntry(x.p); if (!geos.has(e.geo)) { geos.set(e.geo, -1); nv += e.geo.attributes.position.count; ni += e.geo.index ? e.geo.index.count : 0; } }
    const mat = new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide, transparent: opacity < 1, opacity, depthWrite: opacity > 0.9, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), bm = new THREE.BatchedMesh(list.length, nv, Math.max(1, ni), mat); bm.sortObjects = false; bm.frustumCulled = false; bm.renderOrder = opacity > 0.9 ? 3 : 5; const rows = [];
    for (const x of list) { let g = geos.get(x.e.geo); if (g < 0) { g = bm.addGeometry(x.e.geo); geos.set(x.e.geo, g); } const i = bm.addInstance(g), m = this.basis(x.p, d); bm.setMatrixAt(i, m); rows[i] = x.r || null; this.box.union(x.e.bbox.clone().applyMatrix4(m)); }
    bm.userData.rows = rows; this.root.add(bm); this.edges(list, null, d, opacity > 0.9 ? 0.55 : 0.3);
  }
  edges(list, color, d, opacity = 0.95) {
    let n = 0; for (const x of list) n += (x.e ||= this.v.partEntry(x.p)).edges.length; if (!n) return; const a = new Float32Array(n), w = new THREE.Vector3(); let k = 0;
    for (const x of list) { const e = x.e.edges, m = this.basis(x.p, d); for (let i = 0; i < e.length; i += 3) { w.set(e[i], e[i + 1], e[i + 2]).applyMatrix4(m); a[k++] = w.x; a[k++] = w.y; a[k++] = w.z; } if (color) this.box.union(x.e.bbox.clone().applyMatrix4(m)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: color || this.v.colors.ink, transparent: true, opacity })); l.renderOrder = 6; l.frustumCulled = false; this.root.add(l);
  }
  /** The steel of the open model goes faint, or as it was. */
  fade(on) {
    this.v.canvas.closest('.dc-stage')?.classList.toggle('is-comparing', on);   // the problem signs would cover the colors
    const M = this.v.mats; if (on) { const hide = this.on?.mode === 'old'; this.was ||= new Map(); for (const k of STEEL) { const m = M[k]; if (!m) continue; if (!this.was.has(m)) this.was.set(m, { transparent: m.transparent, opacity: m.opacity, depthWrite: m.depthWrite, visible: m.visible, tint: m.color?.getHex() }); Object.assign(m, { transparent: true, opacity: FAINT, depthWrite: false, visible: !hide && !['bolt', 'hole'].includes(k), needsUpdate: true }); if (k !== 'edge') m.color?.set(CMP_COLORS.same); } }
    else if (this.was) { for (const [m, { tint, ...s }] of this.was) { Object.assign(m, s, { needsUpdate: true }); if (tint !== undefined) m.color.setHex(tint); } this.was = null; }
  }
  themed() { if (this.on) { this.was = null; const o = this.on; this.show(o); } }
  clear() { const free = (o) => { if (o.isBatchedMesh) o.dispose(); else o.geometry?.dispose(); o.material?.dispose(); }; for (const o of [...this.root.children]) { this.root.remove(o); free(o); } this.pickMesh = null; this.box.makeEmpty(); this.fade(false); }
  hide() { if (!this.on) return; this.clear(); this.on = null; this.marked = null; this.v.render(); }
  mark(r) {
    this.marked = r; if (this.pickMesh) { this.root.remove(this.pickMesh); this.pickMesh.traverse((o) => o.material?.dispose()); this.pickMesh = null; } if (!r || !this.on) { this.v.render(); return; }
    const g = this.pickMesh = new THREE.Group(), add = (p, d) => { const e = this.v.partEntry(p), m = new THREE.Mesh(e.geo, new THREE.MeshBasicMaterial({ color: this.v.colors.pick, transparent: true, opacity: 0.35, depthTest: false, depthWrite: false, side: THREE.DoubleSide, clippingPlanes: this.planes })), l = new THREE.LineSegments(e.edgesGeo, new THREE.LineBasicMaterial({ color: this.v.colors.pick, depthTest: false, transparent: true, clippingPlanes: this.planes })); for (const o of [m, l]) { o.applyMatrix4(this.basis(p, d)); o.renderOrder = 20; g.add(o); } };
    for (const p of this.partsOf(this.on.B, r, r.state === 'gone' ? null : r.id)) add(p, [0, 0, 0]); if (r.state === 'gone' || this.on.mode === 'side') for (const p of this.partsOf(this.on.A, r, r.was)) add(p, this.on.mode === 'side' ? this.shift : [0, 0, 0]); this.root.add(g); this.v.render();
  }
  focus(r) { const l = [...this.partsOf(this.on?.B, r, r.state === 'gone' ? null : r.id), ...this.partsOf(this.on?.A, r, r.was)], b = new THREE.Box3(); for (const p of l) { b.expandByPoint(v3(p.start)); b.expandByPoint(v3(p.end)); } if (b.isEmpty()) { if (r.at) this.v.focusPoint(r.at, 4000); return; } const c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()).length(); this.v.focusPoint([c.x, c.y, c.z], Math.max(1500, s * 1.6)); }
  pick(e) {
    const c = this.v.canvas.getBoundingClientRect(), R = new THREE.Raycaster(); R.setFromCamera(new THREE.Vector2((e.clientX - c.left) / c.width * 2 - 1, -((e.clientY - c.top) / c.height) * 2 + 1), this.v.camera); let best = null;
    for (const m of this.root.children) if (m.isBatchedMesh) for (const h of R.intersectObject(m, false)) { const r = m.userData.rows[h.batchId ?? h.instanceId]; if (r && (!best || h.distance < best.d) && this.planes.every((p) => p.distanceToPoint(h.point) >= 0)) best = { d: h.distance, r }; } return best?.r || null;
  }
  clip(planes) { this.planes = planes; this.root.traverse((o) => { if (o.material) { o.material.clippingPlanes = planes; o.material.needsUpdate = true; } }); }
  grow(box) { if (this.on && !this.box.isEmpty()) box.union(this.box); }
}
