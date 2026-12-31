/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: codes only */
/**
 * view3d-nodes.js: a mark at each place where a connection goes, over the steel, while "Connect all" is open (view3d.js owns one NodeMarks). Each has a sign and a shape beside its color (conn-rules-tell.js signOf),
 * so it can be read without the color. A click on one is told, and does not select what is under it.
 *
 *   show(list | null)      [{ key, member, at: [x, y, z] mm, sign, tone, shape }]; one whose member is hidden is left out
 *   mark(key | null)       the one that is chosen
 *   picture(joint | null)  { parts, bolts } of a connection that is not in the model yet (conn-rules-plan.js jointOf), drawn see-through where it would be
 *   under(l, touch)        the key of the mark at a point of the canvas, or null           onPick(key)      what a click tells
 */
import * as THREE from 'three';

const SIZE = 22, BIG = 30, REACH = 12, TOUCH = 22;   // px
const TONES = { green: 'brace', ochre: 'bolt', blue: 'pick', red: 'bar', line: 'ink2' };   // the colors of the view (view3d.js applyTheme)

function signTexture(sign, shape, color, paper, ring) {
  const S = 96, c = document.createElement('canvas'), m = S / 2; c.width = c.height = S; const g = c.getContext('2d'), hollow = shape === 'ring';
  const path = (r) => { g.beginPath(); if (shape === 'square') g.rect(m - r, m - r, 2 * r, 2 * r); else g.arc(m, m, r, 0, 2 * Math.PI); };
  if (ring) { path(46); g.fillStyle = ring; g.fill(); path(40); g.fillStyle = paper; g.fill(); }
  const r = ring ? 35 : 43; path(r); g.fillStyle = paper; g.fill(); path(r - (hollow ? 7 : 3)); if (hollow) { g.lineWidth = 9; g.strokeStyle = color; g.stroke(); } else { g.fillStyle = color; g.fill(); }
  g.fillStyle = hollow ? color : paper; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 ' + (sign.length > 2 ? 34 : sign.length > 1 ? 44 : 56) + 'px sans-serif'; g.fillText(sign, m, m + 4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class NodeMarks {
  constructor(view, scale) { this.view = view; this.list = []; this.shown = []; this.key = null; this.joint = null; this.onPick = null; this.tex = new Map(); this.group = new THREE.Group(); this.group.scale.setScalar(scale); view.scene.add(this.group); }
  show(list) { if (!list && !this.list.length && !this.joint) return; this.list = list || []; if (!list) { this.key = null; this.joint = null; } this.draw(); this.view.render(); }
  mark(key) { if (this.key === key) return; this.key = key; this.draw(); this.view.render(); }
  picture(joint) { if (!joint && !this.joint) return; this.joint = joint || null; this.draw(); this.view.render(); }
  /** Another model, other phases shown. */
  sync() { if (this.list.length || this.joint) this.draw(); }
  /** Other colors. */
  themed() { for (const t of this.tex.values()) t.dispose(); this.tex.clear(); this.sync(); }
  clip(planes) { this.group.traverse((o) => { if (o.material) { o.material.clippingPlanes = planes; o.material.needsUpdate = true; } }); }
  draw() {
    const v = this.view; for (const o of this.group.children) { if (!o.userData.shared) o.geometry.dispose(); o.material.dispose(); } this.group.clear(); this.shown = [];
    if (!v.state) return; const by = new Map(v.state.members.map((m) => [m.id, m])), C = v.colors, planes = v.clipPlanes, sets = new Map();
    if (this.joint) {
      const M = new THREE.Matrix4(), V = (a) => new THREE.Vector3(...a), glass = () => new THREE.MeshBasicMaterial({ color: new THREE.Color(C.brace), transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide, clippingPlanes: planes }), line = () => new THREE.LineBasicMaterial({ color: new THREE.Color(C.brace), depthTest: false, transparent: true, clippingPlanes: planes });
      const add = (o, order) => { o.renderOrder = order; this.group.add(o); };
      for (const p of this.joint.parts) { const f = p.frame, e = v.partEntry(p); M.makeBasis(V(f.u), V(f.v), V(f.x)); M.setPosition(V(f.o).addScaledVector(V(f.v), p.voff || 0)); const a = new THREE.Mesh(e.geo, glass()), b = new THREE.LineSegments(e.edgesGeo, line()); for (const o of [a, b]) { o.applyMatrix4(M); o.userData.shared = true; } add(a, 20); add(b, 21); }
      if (this.joint.bolts.length) { const pos = []; for (const b of this.joint.bolts) pos.push(...b.head, ...b.head.map((q, k) => q + b.axis[k] * b.length)); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); add(new THREE.LineSegments(g, line()), 21); }
    }
    for (const q of this.list) {
      const m = by.get(q.member); if (!m || v.hiddenPhases.has(m.phase || 1) || v.off?.('member:' + m.id)) continue; this.shown.push(q);
      const on = q.key === this.key, k = [on ? 1 : 0, q.shape, q.tone, q.sign].join('|'); let s = sets.get(k); if (!s) sets.set(k, s = { on, q, pos: [] }); s.pos.push(...q.at);
    }
    for (const [k, s] of [...sets].sort((a, b) => a[1].on - b[1].on)) {
      let map = this.tex.get(k); if (!map) this.tex.set(k, map = signTexture(s.q.sign, s.q.shape, C[TONES[s.q.tone]] || C.ink2, C.sheet2, s.on ? C.pick : ''));
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(s.pos, 3)); const p = new THREE.Points(g, new THREE.PointsMaterial({ map, size: s.on ? BIG : SIZE, sizeAttenuation: false, transparent: true, alphaTest: 0.05, depthTest: false, depthWrite: false, clippingPlanes: planes })); p.renderOrder = s.on ? 31 : 30; p.frustumCulled = false; this.group.add(p);
    }
  }
  under(l, touch = false) {
    if (!this.shown.length || !this.onPick) return null; const to = this.view.screenFn(), planes = this.view.clipPlanes, s = this.group.scale.x, P = new THREE.Vector3(); let best = null, near = touch ? TOUCH : REACH;
    for (const q of this.shown) { const a = to(q.at); if (a.behind) continue; const d = Math.hypot(a.x - l.x, a.y - l.y); if (d > near || planes.some((c) => c.distanceToPoint(P.set(...q.at).multiplyScalar(s)) < 0)) continue; near = d; best = q.key; }
    return best;
  }
}
