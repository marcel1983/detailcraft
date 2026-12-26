/* SPDX-License-Identifier: Apache-2.0 */
/**
 * reserve-view.js — pieces others have reserved (reserve.js), in the 3D view: a box of lines around each one in the color of who has it, with that person's letters; one's own have a thin box and no letters. A group of its own
 * beside the steel, so nothing of the steel is painted again: two objects for each person, however many pieces they have.
 *
 *   L = new ReserveLayer(view) ; view.reserveLayer = L       L.set(list, me)   list: [{ u, by, ids, until }] of reserve.js; me: this person's id        L.show(on)
 *   L.sync()   after the model was built again      .clip(planes) .themed()   as the other layers of view3d.js
 *   lookOf(list) → Map u → { color, letters }        the same in every window and list: by the person, not by the order in which they came
 */
import * as THREE from 'three';

const MM = 0.001, OUT = [25, 60], KIND = { members: 'member', footings: 'footing', stairs: 'stair', 'rc/elements': 'rc' };
/** They differ in how light they are too, for who does not tell red from green. */
export const COLORS = Object.freeze(['#d1495b', '#1f77b4', '#e39a00', '#7a3fd0', '#0f8b6d', '#c2459a', '#6b4f2a', '#4b9fd8']);
const letters = (name) => { const w = String(name || '?').trim().split(/\s+/); return ((w[0]?.[0] || '?') + (w.length > 1 ? w.at(-1)[0] : [...(w[0] || '')][1] || '')).toUpperCase(); };
export function lookOf(list) {
  const out = new Map(), used = new Set(), who = new Map(list.map((r) => [r.u, r.by]));
  for (const u of [...who.keys()].sort()) { let h = 0; for (const c of u) h = (h * 31 + c.charCodeAt(0)) >>> 0; let i = h % COLORS.length; for (let k = 0; k < COLORS.length && used.has(i); k++) i = (i + 1) % COLORS.length; used.add(i); out.set(u, { color: COLORS[i], letters: letters(who.get(u)) }); }
  return out;
}
const CORNERS = [0, 1, 2, 3, 4, 5, 6, 7], EDGES = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7];

export class ReserveLayer {
  constructor(view) { this.v = view; this.root = new THREE.Group(); this.root.scale.setScalar(MM); view.scene.add(this.root); this.planes = []; this.list = []; this.me = ''; this.on = true; }
  set(list, me) { this.list = list; this.me = me; this.drawn = null; this.sync(); this.v.render(); }
  show(on) { this.on = on; this.root.visible = on; this.drawn = null; this.sync(); this.v.render(); }
  /** The things of the view the boxes were made from: while they are the same, an edit elsewhere leaves the boxes alone. */
  same() { const l = []; this.other = null; for (const r of this.list) for (const key of r.ids) { const i = key.indexOf('/#'), kind = KIND[key.slice(0, i)]; if (kind) for (const x of this.found(kind + ':' + key.slice(i + 2))) l.push(x); } const was = this.drawn; this.drawn = l; return !!was && was.length === l.length && l.every((x, i) => x === was[i]); }
  /** The boxes of a piece as it is drawn now: [matrix, its own box]. A phase that is not shown has none. */
  boxes(ref) { return this.found(ref).map((r) => { if (r.ent) return [r.basis, r.ent.bbox]; r.updateMatrix(); if (!r.geometry.boundingBox) r.geometry.computeBoundingBox(); return [r.matrix, r.geometry.boundingBox]; }); }
  found(ref) {
    const recs = this.v.recByKey?.get(ref); if (recs?.some((r) => r.p)) return recs.filter((r) => r.p);
    if (!this.other) { this.other = new Map(); for (const m of this.v.pickables || []) { const r = m.userData.ref; if (r && m.geometry && m.userData.mat !== 'bar') { const k = r.kind + ':' + r.id; (this.other.get(k) || this.other.set(k, []).get(k)).push(m); } } }
    return this.other.get(ref) || [];
  }
  sync() {
    if (!this.on || !this.list.length) { this.clear(); this.drawn = null; return; } if (this.same()) return; this.clear(); const looks = lookOf(this.list), of = new Map(), w = new THREE.Vector3();
    for (const r of this.list) { const o = of.get(r.u) || of.set(r.u, { line: [], at: [] }).get(r.u), own = r.u === this.me; for (const key of r.ids) {
      const i = key.indexOf('/#'), kind = KIND[key.slice(0, i)]; if (!kind) continue;   // plant steel is seen by its members
      let first = true; for (const [m, b] of this.boxes(kind + ':' + key.slice(i + 2))) for (const out of own ? OUT.slice(0, 1) : OUT) {
        const c = CORNERS.map((n) => new THREE.Vector3(n & 1 ? b.max.x + out : b.min.x - out, n & 2 ? b.max.y + out : b.min.y - out, n & 4 ? b.max.z + out : b.min.z - out).applyMatrix4(m)); for (const n of EDGES) o.line.push(c[n].x, c[n].y, c[n].z);
        if (first && !own) { b.getCenter(w).applyMatrix4(m); o.at.push(w.x, w.y, w.z); first = false; }
      } } }
    for (const [u, o] of of) {
      const L = looks.get(u); if (o.line.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.line, 3)); const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: L.color, transparent: true, opacity: u === this.me ? 0.5 : 1 })); l.renderOrder = 7; this.root.add(l); }
      if (o.at.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.at, 3)); const p = new THREE.Points(g, new THREE.PointsMaterial({ map: this.badge(L), size: 24 * Math.min(2, this.v.renderer?.getPixelRatio?.() || 1), sizeAttenuation: false, transparent: true, alphaTest: 0.2, depthTest: false })); p.renderOrder = 21; this.root.add(p); }
    }
    this.clip(this.planes);
  }
  badge({ color, letters: s }) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = color; x.beginPath(); x.arc(32, 32, 30, 0, 7); x.fill(); x.strokeStyle = x.fillStyle = '#fff'; x.lineWidth = 3; x.stroke();
    x.font = '700 28px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s, 32, 34, 50); const T = new THREE.CanvasTexture(c); if (THREE.SRGBColorSpace) T.colorSpace = THREE.SRGBColorSpace; return T;
  }
  clear() { this.other = null; for (const o of [...this.root.children]) { this.root.remove(o); o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); } }
  clip(planes) { this.planes = planes; for (const o of this.root.children) { o.material.clippingPlanes = planes; o.material.needsUpdate = true; } }
}
