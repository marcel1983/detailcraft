/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-boxes.js: a box around each connection in the 3D view, with its plates and bolts in it (view3d.js owns one ConnBoxes).
 * A connection with nothing to draw (a mitre cut plain, flanges welded to a column) has a small box at its node. The box of a
 * selected connection, and of those of a selected member, is drawn strong and over the steel. A double click in a box opens it.
 */
import { pieceKey } from './view-hidden.js';
import * as THREE from 'three';
import { membersOf, endAt } from './conn-kinds.js';

const PAD = 50, BARE = 150;   // mm: around the plates; half the box of a connection without any
const EDGES = [[0, 1], [1, 3], [3, 2], [2, 0], [4, 5], [5, 7], [7, 6], [6, 4], [0, 4], [1, 5], [2, 6], [3, 7]];

/** [{ id, members, min, max }] in mm. partBox(part) → [min, max] of a part in the model, or null for one that is not shown. */
export function connectionBoxes(state, built, partBox) {
  const by = new Map(), grow = (id, min, max) => { const b = by.get(id); if (!b) { by.set(id, [[...min], [...max]]); return; } for (let k = 0; k < 3; k++) { b[0][k] = Math.min(b[0][k], min[k]); b[1][k] = Math.max(b[1][k], max[k]); } };
  for (const p of built.parts) if (p.conn && !p.member && !p.stair) { const b = partBox(p); if (b) grow(p.conn, b[0], b[1]); }
  for (const b of built.bolts) if (b.conn) { const tail = b.head.map((v, k) => v + b.axis[k] * b.length), r = b.d; grow(b.conn, b.head.map((v, k) => Math.min(v, tail[k]) - r), b.head.map((v, k) => Math.max(v, tail[k]) + r)); }
  const members = new Map(state.members.map((m) => [m.id, m])), out = [];
  for (const c of state.connections) {
    const l = membersOf(c).filter((id) => members.has(id)); let b = by.get(c.id), pad = PAD;
    if (!b) { const id = l.find((x) => endAt(state, c, x)), at = id && members.get(id)[endAt(state, c, id)]; if (!at) continue; b = [at, at]; pad = BARE; }
    out.push({ id: c.id, members: l, min: b[0].map((v) => v - pad), max: b[1].map((v) => v + pad) });
  }
  return out;
}

/** Where a ray (o, d) goes into a box: the distance in lengths of d, 0 from inside, or null. */
export function rayBox(o, d, min, max) {
  let lo = 0, hi = Infinity;
  for (let k = 0; k < 3; k++) {
    if (Math.abs(d[k]) < 1e-12) { if (o[k] < min[k] || o[k] > max[k]) return null; continue; }
    const a = (min[k] - o[k]) / d[k], b = (max[k] - o[k]) / d[k]; lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b));
  }
  return lo <= hi ? lo : null;
}
/** The connection whose box is under the pointer: the box nearest to the eye, but none behind the steel the pointer is on (`steel`: how far along the ray that is, or null). */
export function boxUnder(boxes, o, d, steel = null) {
  let best = null;
  for (const b of boxes) { const t = rayBox(o, d, b.min, b.max); if (t === null || (steel !== null && t > steel + 1e-6)) continue; const size = b.max.reduce((s, v, k) => s * (v - b.min[k]), 1); if (!best || t < best.t - 1e-6 || (Math.abs(t - best.t) <= 1e-6 && size < best.size)) best = { id: b.id, t, size }; }
  return best?.id || null;
}

export class ConnBoxes {
  constructor(view, scale) { this.view = view; this.on = true; this.list = []; this.group = new THREE.Group(); this.group.scale.setScalar(scale); view.scene.add(this.group); }
  /** Another model, or other phases shown. */
  sync() {
    const v = this.view, M = new THREE.Matrix4(), W = new THREE.Vector3();
    const partBox = (p) => { if (v.hiddenPhases.has(p.phase || 1) || v.off?.(pieceKey(p))) return null; const f = p.frame, c = v.partEntry(p).bbox.clone(); M.makeBasis(new THREE.Vector3(...f.u), new THREE.Vector3(...f.v), new THREE.Vector3(...f.x)); M.setPosition(W.set(...f.o).addScaledVector(new THREE.Vector3(...f.v), p.voff || 0)); c.applyMatrix4(M); return [c.min.toArray(), c.max.toArray()]; };
    const hidden = new Set(v.hiddenPhases.size ? v.state.members.filter((m) => v.hiddenPhases.has(m.phase || 1)).map((m) => m.id) : []);
    this.list = this.on ? connectionBoxes(v.state, v.built, partBox).filter((b) => !b.members.every((id) => hidden.has(id)) && !v.off?.('conn:' + b.id)) : [];
    this.draw();
  }
  draw() {
    const v = this.view, conns = new Set(), members = new Set(); for (const r of v.selection || []) (r.kind === 'conn' ? conns : r.kind === 'member' ? members : new Set()).add(r.id);
    for (const o of [...this.group.children]) o.geometry.dispose();
    this.group.clear(); if (!this.list.length) return;
    if (!v.mats.connBox) { v.mats.connBox = new THREE.LineBasicMaterial({ color: new THREE.Color(v.colors.pick), transparent: true, opacity: 0.8, clippingPlanes: v.clipPlanes }); v.mats.connBoxOn = new THREE.LineBasicMaterial({ color: new THREE.Color(v.colors.pick), depthTest: false, transparent: true, clippingPlanes: v.clipPlanes }); v.mats.connFill = new THREE.MeshBasicMaterial({ color: new THREE.Color(v.colors.pick), transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide, clippingPlanes: v.clipPlanes }); }
    const lines = (list, mat, order) => {
      if (!list.length) return; const pos = new Float32Array(list.length * 72); let n = 0;
      for (const b of list) for (const e of EDGES) for (const i of e) { pos[n++] = (i & 1 ? b.max : b.min)[0]; pos[n++] = (i & 2 ? b.max : b.min)[1]; pos[n++] = (i & 4 ? b.max : b.min)[2]; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const l = new THREE.LineSegments(g, mat); l.renderOrder = order; this.group.add(l);
    };
    { const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), v.mats.connFill, this.list.length), M = new THREE.Matrix4(); this.list.forEach((b, i) => { M.makeScale(b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]); M.setPosition(...b.min.map((q, k) => (q + b.max[k]) / 2)); im.setMatrixAt(i, M); }); im.renderOrder = 4; this.group.add(im); }   // a tint, so that a box is seen from afar
    const strong = (b) => conns.has(b.id) || b.members.some((id) => members.has(id));
    lines(this.list.filter((b) => !strong(b)), v.mats.connBox, 5); lines(this.list.filter(strong), v.mats.connBoxOn, 18);
  }
  show(on) { if (this.on === on) return; this.on = on; if (this.view.built) { this.sync(); this.view.render(); } }
  /** The connection under a canvas point: its plates or bolts, else its box. */
  under(l, hit, scale) {
    if (hit?.ref?.kind === 'conn') return hit.ref.id;
    if (!this.list.length) return null;
    const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(l.x / l.w * 2 - 1, -(l.y / l.h) * 2 + 1), this.view.camera);
    const o = ray.ray.origin.toArray().map((x) => x / scale), d = ray.ray.direction.toArray(), steel = hit?.point ? hit.point.reduce((s, v, k) => s + (v - o[k]) * d[k], 0) : null;
    return boxUnder(this.list, o, d, steel);
  }
}
