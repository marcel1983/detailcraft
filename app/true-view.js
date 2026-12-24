/* SPDX-License-Identifier: Apache-2.0 */
/**
 * true-view.js — holes, slots, cones and copes with a radius as real cuts in the 3D view, for the parts that are near. Millimeters.
 *
 * From far off a hole is a dark plug, as it always was: it costs next to nothing. Once the view has stood still for a moment, the parts whose holes are
 * large enough on the screen to be seen through get their true shape (step-part.js, the same as the STEP file's), a few milliseconds at a time, and their
 * plugs go. They keep it while the view turns; what is no longer near goes back to plugs at the next stop. A part is worked out once and kept.
 *
 *   new TrueView(view)   .settle()  after every frame that was asked for      .pause() / .resume()  round a change of the model or of the selection
 *                        .on        false: plugs only (Settings)               .stats  { shown, built, ms }
 */
import * as THREE from 'three';
import { partSolid } from './step-part.js';
import { slotDir, slotRing } from './slot.js';
import { holeSpot } from './profiles.js';
import { formed as formedAt } from './bend.js';
import { slotsOf } from './part-cuts.js';

const PX = 6, MOST = 240, KEPT = 1500, QUIET = 220, SLICE = 7, MM = 0.001;

/** Has this part anything that the plain picture does not cut? Rolled members and formed plates keep their plugs. */
const cutsIn = (p) => !p.curve && !p.shell && (p.holes.length > 0 || slotsOf(p).length > 0 || p.cuts.some((c) => c.r > 0));
const sizeOf = (p) => Math.max(0, ...p.holes.map((h) => h.d), ...(slotsOf(p).length || p.cuts.some((c) => c.r > 0) ? [40] : []));

/** The true solid as triangles in the part's (u, v, x), round walls shaded round. */
export function trueGeometry(part) {
  const { S, facets } = partSolid({ ...part, preps: null, endBevels: null }), pos = [], nor = [];
  for (const f of facets) {
    const s = S.list[f.s], round = s.k === 'cyl' ? (p) => { const w = [0, 1, 2].map((i) => p[i] - s.o[i]), k = w[0] * s.a[0] + w[1] * s.a[1] + w[2] * s.a[2], r = w.map((v, i) => v - k * s.a[i]), l = Math.hypot(...r) || 1, g = r[0] * f.n[0] + r[1] * f.n[1] + r[2] * f.n[2] < 0 ? -1 : 1; return r.map((v) => g * v / l); } : () => f.n;
    for (let i = 1; i + 1 < f.v.length; i++) for (const q of [f.v[0], f.v[i], f.v[i + 1]]) { const n = round(q); pos.push(q[1], q[2], q[0]); nor.push(n[1], n[2], n[0]); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g;
}
/** The rims of its holes on both faces of the steel, as line pieces in (u, v, x). */
export function rims(part) {
  const out = [], p = part.profile;
  for (const h of part.holes) {
    const s = holeSpot(p, h), ring = h.slot ? slotRing([h.x, h.y], h.d / 2, h.slot.run / 2, slotDir(h)) : Array.from({ length: 20 }, (_, i) => [h.x + h.d / 2 * Math.cos(i * Math.PI / 10), h.y + h.d / 2 * Math.sin(i * Math.PI / 10)]);
    for (const w of [-s.t / 2, s.t / 2]) ring.forEach((a, i) => {
      for (const [x, y] of [a, ring[(i + 1) % ring.length]]) { if (part.bends) { const [v, along] = formedAt(part.bends, w, x); out.push(y, v, along); } else if (s.axis === 'u') out.push(p.kind === 'CHS' ? Math.sign(s.u + w) * Math.sqrt(Math.max(0, (Math.abs(s.u + w)) ** 2 - y * y)) : s.u + w, y, x); else out.push(y, s.v + w, x); }
    });
  }
  return new Float32Array(out);
}

export class TrueView {
  constructor(view) { this.v = view; this.on = true; this.shown = new Map(); this.made = new Map(); this.queue = []; this.group = new THREE.Group(); this.group.scale.setScalar(MM); view.scene.add(this.group); this.stats = { shown: 0, built: 0, ms: 0 }; this.at = ''; }

  key(p) { return this.v.partKey(p) + '|h' + JSON.stringify(p.holes.map(({ id: _i, conn: _c, ...h }) => h)); }
  place() { const c = this.v.camera, e = c.matrixWorld.elements; return [...e.map((x) => Math.round(x * 1e4)), c.zoom || 1, this.v.mode].join(); }

  /** A frame was drawn. When the camera has moved, wait for it to stand still again. */
  settle() {
    if (!this.on || !this.v.inc || (typeof document !== 'undefined' && document.hidden)) return;
    const at = this.place(); if (at === this.at && !this.dirty) return;
    this.at = at; this.dirty = false; this.queue = []; clearTimeout(this.timer); this.timer = setTimeout(() => this.choose(), QUIET);
  }
  /** What is near enough, the largest on the screen first. */
  near() {
    const v = this.v, c = v.camera, H = v.renderer.domElement.clientHeight || 600, eye = c.position.clone().divideScalar(MM), scale = c.isOrthographicCamera ? H * c.zoom / (c.top - c.bottom) * MM : 0, k = H / (2 * Math.tan((c.fov || 45) * Math.PI / 360)), list = [];
    const fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse).scale(new THREE.Vector3(MM, MM, MM)));
    for (const r of v.inc.parts.values()) {
      if (r.trueSize === undefined) r.trueSize = cutsIn(r.p) ? sizeOf(r.p) : 0;
      if (!r.trueSize) continue;
      const px = r.trueSize * (scale || k / Math.max(1, r.wbox.distanceToPoint(eye))); if (px < PX || !fr.intersectsBox(r.wbox)) continue;
      list.push([px, r]);
    }
    return list.sort((a, b) => b[0] - a[0]).slice(0, MOST).map((q) => q[1]);
  }
  choose() {
    if (!this.on || !this.v.inc) return;
    const want = this.near(), set = new Set(want); let changed = false;
    for (const r of [...this.shown.keys()]) if (!set.has(r)) { this.drop(r); changed = true; }
    this.queue = want.filter((r) => !this.shown.has(r)); if (changed) this.flush(); this.work();
  }
  work() {
    if (!this.queue.length || !this.v.inc) return;
    const t0 = performance.now(); let n = 0;
    while (this.queue.length && (n === 0 || performance.now() - t0 < SLICE)) { this.put(this.queue.shift()); n++; }
    this.stats.ms += performance.now() - t0; this.flush();
    if (this.queue.length) this.timer = setTimeout(() => this.work(), 12);
  }
  /** Everything there is to do, at once: for a picture that is saved, and for tests. */
  finish() { if (!this.on || !this.v.inc) return; clearTimeout(this.timer); this.choose(); clearTimeout(this.timer); while (this.queue.length) this.put(this.queue.shift()); this.flush(); this.at = this.place(); }
  entry(p) {
    const key = this.key(p); let e = this.made.get(key);
    if (e === undefined) {
      if (this.made.size >= KEPT) { const used = new Set([...this.shown.values()].map((q) => q.e)); for (const [k, q] of this.made) if (!used.has(q)) { q?.geo.dispose(); q?.line.dispose(); this.made.delete(k); } }
      try { const line = new THREE.BufferGeometry(); line.setAttribute('position', new THREE.BufferAttribute(rims(p), 3)); e = { geo: trueGeometry(p), line }; } catch { e = null; }   // what cannot be worked out keeps its plugs
      this.made.set(key, e); this.stats.built++;
    }
    return e;
  }
  put(r) {
    const v = this.v; if (!v.inc?.parts.has(r.p) || this.shown.has(r)) return;
    const e = this.entry(r.p); if (!e) return;
    const picked = v.batchHidden.includes(r), m = new THREE.Mesh(e.geo, picked ? v.mats.pick : v.mats[r.matKey]), l = new THREE.LineSegments(e.line, v.mats.edge);
    for (const o of [m, l]) { o.matrixAutoUpdate = false; o.matrix.copy(r.basis); this.group.add(o); }
    m.userData.ref = r.ref; m.userData.mat = r.matKey;
    let own = null;
    if (picked) { own = v.selMeshes.find((q) => q.userData.rec === r); if (own) { own.visible = false; } } else r.bm.setVisibleAt(r.iid, false);
    v.pickables.push(m); this.shown.set(r, { m, l, e, own, picked }); this.plugs(r, false);
  }
  drop(r) {
    const s = this.shown.get(r), v = this.v; if (!s) return;
    this.group.remove(s.m, s.l); this.shown.delete(r); const i = v.pickables.indexOf(s.m); if (i >= 0) v.pickables.splice(i, 1);
    if (!v.inc?.parts.has(r.p)) return;
    if (s.own) s.own.visible = true; if (!s.picked) r.bm.setVisibleAt(r.iid, true); this.plugs(r, true);
  }
  plugs(r, on) {
    const im = this.v.inc.holeMesh; if (!im || !r.holes.length) return;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0); r.holes.forEach((mx, i) => im.setMatrixAt(r.holeOff + i, on ? mx : zero)); (this.moved ||= []).push([r.holeOff * 16, r.holes.length * 16]);
  }
  /** The plugs that changed, to the graphics card. */
  send() { const im = this.v.inc?.holeMesh; if (this.moved && im) { for (const [a, n] of this.moved) im.instanceMatrix.addUpdateRange(a, n); im.instanceMatrix.needsUpdate = true; } this.moved = null; }
  flush() {
    this.send(); this.stats.shown = this.shown.size; this.at = this.place(); this.v.render();
  }
  /** Before the model or the selection changes: every part as the batches have it. What is worked out stays. */
  pause() { clearTimeout(this.timer); this.queue = []; this.held = [...this.shown.keys()]; for (const r of this.held) this.drop(r); this.send(); }
  /** After it: those that are still there at once, the others when the view is still. */
  resume() { const v = this.v; if (!this.on || !v.inc) { this.held = null; return; } for (const q of this.held || []) { const r = v.inc.parts.get(q.p); if (r && this.made.has(this.key(r.p))) this.put(r); } this.held = null; this.send(); this.dirty = true; }
  turn(on) { if (this.on === on) return; if (!on) { this.pause(); this.held = null; } this.on = on; this.dirty = true; this.v.render(); }
}
