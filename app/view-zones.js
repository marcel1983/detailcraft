/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — no words here */
/**
 * view-zones.js — the small things of the 3D view by the hundred thousand: bolts with their heads, nuts and washers, and the dark plugs of the holes. They are kept in cells of
 * the model's space, a mesh for each cell: a cell out of sight is not drawn, a far one has plainer shapes or none, and an edit makes only the cells it touched again. Millimeters.
 *
 *   cellSize(points, each) → mm        cells that hold about `each` of them
 *   new BoltZones({ root, pickables, cell, full, plain, numbers, place, hardware, material })
 *     .set(bolts)                       the bolts there are now; a cell whose bolts are the same numbers as before stays
 *     .look(sight, on, budget) → more?  before a frame: what each cell shows; heads and nuts are made when a cell comes near, for `budget` ms, and the rest at the next frame
 *   new PlugZones({ root, cell, full, plain, material })
 *     .add(rec) · .remove(rec) · .show(rec, on)      rec.holes: the plugs' matrices of one part
 *     .send() to the graphics card · .look(sight)
 */
import * as THREE from 'three';

const GONE = 0.25, PLAIN = 3, NUTS = 1.5;   // pixels a 20 mm bolt is across: under it nothing; under it a plain shape; from it on heads, nuts and washers
const PLUG_GONE = 0.75;                     // pixels a 20 mm hole is across
const D = 20, MANY = 64;   // MANY: over these changes of a cell, all of it is sent

export function cellSize(points, each = 250) {
  if (points.length < each) return 1e9;
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const p of points) for (let i = 0; i < 3; i++) { if (p[i] < lo[i]) lo[i] = p[i]; if (p[i] > hi[i]) hi[i] = p[i]; }
  const vol = [0, 1, 2].reduce((v, i) => v * Math.max(3000, hi[i] - lo[i]), 1);
  return Math.min(60000, Math.max(3000, Math.cbrt(vol * each / points.length)));
}
const keyAt = (x, y, z, c) => Math.floor(x / c) + ',' + Math.floor(y / c) + ',' + Math.floor(z / c);

/** An instanced mesh that is picked by its full shape whatever it is drawn with; `far`: not drawn for being small, still there. */
class Cell extends THREE.InstancedMesh {
  constructor(full, material, n) { super(full, material, n); this.full = full; this.userData.far = false; }
  raycast(ray, hits) { const g = this.geometry; this.geometry = this.full; super.raycast(ray, hits); this.geometry = g; }
}

export class BoltZones {
  constructor(o) { Object.assign(this, o); this.cells = new Map(); }
  *[Symbol.iterator]() { for (const c of this.cells.values()) { yield c.mesh; yield* c.nuts || []; } }
  set(bolts) {
    const { cell, numbers } = this, by = new Map();
    for (const b of bolts) { const k = keyAt(b.head[0], b.head[1], b.head[2], cell), l = by.get(k); if (l) l.push(b); else by.set(k, [b]); }
    for (const [k, c] of this.cells) if (!by.has(k)) { this.drop(c); this.cells.delete(k); }
    for (const [k, list] of by) {
      const old = this.cells.get(k), nums = numbers(list);
      if (old && nums.length === old.nums.length && nums.every((v, i) => v === old.nums[i])) { old.bolts = old.mesh.userData.bolts = list; if (old.nuts) this.rename(old, list); continue; }
      if (old) this.drop(old);
      const mesh = new Cell(this.full, this.material, list.length), m = new THREE.Matrix4();
      list.forEach((b, i) => mesh.setMatrixAt(i, this.place(b, m)));
      mesh.computeBoundingSphere();
      mesh.userData.ref = null; mesh.userData.mat = 'bolt'; mesh.userData.bolts = list;
      this.root.add(mesh); this.pickables.push(mesh);
      this.cells.set(k, { mesh, nums, bolts: list, nuts: null });
    }
  }
  /** The same bolts by number, other objects (what a pick answers with is read from them). */
  rename(c, list) { const to = new Map(c.nutBolts.map((b, i) => [b, list[i]])); for (const m of c.nuts) m.userData.bolts = m.userData.bolts.map((b) => to.get(b) || b); c.nutBolts = list; }
  drop(c) {
    const out = new Set([c.mesh, ...(c.nuts || [])]);
    for (const m of out) { this.root.remove(m); m.dispose(); if (m !== c.mesh) m.geometry.dispose(); }
    for (let i = this.pickables.length - 1; i >= 0 && out.size; i--) if (out.delete(this.pickables[i])) this.pickables.splice(i, 1);
  }
  look(sight, on, budget = 10) {
    const t0 = performance.now();
    let more = false;
    for (const c of this.cells.values()) {
      const s = c.mesh.boundingSphere, px = D * sight.px(s.center.x, s.center.y, s.center.z, s.radius), near = on && px >= NUTS;
      c.mesh.visible = on && px >= GONE; c.mesh.userData.far = on && px < GONE;
      c.mesh.geometry = px < PLAIN ? this.plain : this.full;
      if (near && !c.nuts && sight.sees(s.center.x, s.center.y, s.center.z, s.radius)) {
        if (performance.now() - t0 > budget) { more = true; continue; }
        c.nuts = this.hardware(c.bolts); c.nutBolts = c.bolts;
        for (const m of c.nuts) { m.computeBoundingSphere(); this.root.add(m); this.pickables.push(m); }
      }
      if (c.nuts) for (const m of c.nuts) m.visible = near;
    }
    return more;
  }
  dispose() { for (const c of this.cells.values()) this.drop(c); this.cells.clear(); }
}

const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
export class PlugZones {
  constructor(o) { Object.assign(this, o); this.cells = new Map(); this.changed = new Set(); }
  /** Room for the first ones at once, so nothing grows while a model is opened. */
  addAll(some) {
    const recs = [...some];   // gone through twice: the values of a Map can be only once
    const n = new Map();
    for (const r of recs) for (const m of r.holes) { const k = this.key(m); n.set(k, (n.get(k) || 0) + 1); }
    for (const [k, c] of n) this.make(k, c + 16);
    for (const r of recs) this.add(r);
  }
  key(m) { const e = m.elements; return keyAt(e[12], e[13], e[14], this.cell); }
  make(k, room) {
    const mesh = new THREE.InstancedMesh(this.full, this.material, room), c = { mesh, free: [], room };
    mesh.count = 0; mesh.boundingSphere = new THREE.Sphere(); mesh.boundingSphere.makeEmpty();
    this.root.add(mesh); this.cells.set(k, c);
    return c;
  }
  grow(c) {
    const old = c.mesh, mesh = new THREE.InstancedMesh(this.full, this.material, c.room * 2);
    mesh.instanceMatrix.array.set(old.instanceMatrix.array); mesh.count = old.count; mesh.boundingSphere = old.boundingSphere; mesh.visible = old.visible;
    this.root.remove(old); old.dispose(); this.root.add(mesh); c.mesh = mesh; c.room *= 2; c.ranges = null;
  }
  put(c, i, m) { c.mesh.setMatrixAt(i, m); (c.ranges ||= []).push(i); this.changed.add(c); }
  add(r) {
    r.plugs = r.holes.map((m) => {
      const k = this.key(m), c = this.cells.get(k) || this.make(k, 16);
      let i = c.free.pop();
      if (i === undefined) { if (c.mesh.count >= c.room) this.grow(c); i = c.mesh.count++; }
      this.put(c, i, m);
      const e = m.elements; ball.center.set(e[12], e[13], e[14]); ball.radius = 60; c.mesh.boundingSphere.union(ball);
      return [c, i];
    });
  }
  remove(r) { for (const [c, i] of r.plugs || []) { this.put(c, i, ZERO); c.free.push(i); } r.plugs = []; }
  show(r, on) { (r.plugs || []).forEach(([c, i], k) => this.put(c, i, on ? r.holes[k] : ZERO)); }
  send() {
    for (const c of this.changed) {
      const a = c.mesh.instanceMatrix;
      // what an earlier send() left stays until a frame draws the cell: many changes are one range over all of it, never an empty list, which the next range would turn into 'only this'
      if (c.ranges && c.ranges.length + a.updateRanges.length < MANY) for (const i of c.ranges) a.addUpdateRange(i * 16, 16); else { a.clearUpdateRanges(); a.addUpdateRange(0, c.mesh.count * 16); }
      a.needsUpdate = true; c.ranges = null;
    }
    this.changed.clear();
  }
  look(sight) {
    for (const { mesh } of this.cells.values()) {
      const s = mesh.boundingSphere, px = D * sight.px(s.center.x, s.center.y, s.center.z, s.radius);
      mesh.visible = mesh.count > 0 && px >= PLUG_GONE; mesh.geometry = px < PLAIN ? this.plain : this.full;
    }
  }
}
const ball = new THREE.Sphere();

/** A plain bar of four sides that covers on the screen what a round one of diameter 1 does, along +y from 0 to 1 (`ends`: closed). */
export function plainBar(ends = false) {
  const g = new THREE.CylinderGeometry(Math.PI / 4 / Math.SQRT2, Math.PI / 4 / Math.SQRT2, 1, 4, 1, !ends);
  return g;
}
