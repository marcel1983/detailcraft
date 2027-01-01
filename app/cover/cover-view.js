/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — no words here */
/**
 * cover/cover-view.js — the sheets of roofs and walls in the 3D view: a layer beside the steel, so that an edit of one makes nothing of the other again.
 * Sheets that are alike are one body put in many places (an instanced mesh), and neighbours are kept together, so what is out of sight is not drawn. Near, a sheet has its ribs; far, it is a flat plate,
 * and from still farther only the edge of the whole surface has a line. Only sheets cut askew or notched have a body of their own: those of one block are one mesh.
 * A skylight sheet has the same body in its own colour, and one sees through it, also when its surface is selected.
 * A deck under a slab lies right under its concrete. A deck that is selected, or only shown, has an arrow along its ribs under it and over it: which way it spans.
 * The trims of a surface (trim-body.js) are one body beside its sheets, made again only when they are others; they are hidden, shown and selected with it. So are its gutters with their downspouts (gutter-body.js), and the pour stops of a deck (stop-body.js); edges of bent plate are pieces of the steel.
 *
 *   view.coverLayer = new CoverLayer(view, MM)
 *     .sync()                  after the view's model: only a surface that was laid again, or is shown or hidden, is made again        .last → { made, kept } of the last time
 *     .show(list)              surfaces that are not in the model yet (cover-build.js makeCover), see-through; [] takes them away
 *     .mark(id, key)           one sheet of a surface stands out, or one of its trims ('t.ridge.1'), pour stops ('t.c1.0'), gutters ('g.eave.1') or downspouts ('d.eave.1.2'); without a key none does
 *     .lit()                   what is selected has its colour        .look(sight)   before a frame        .grow(box)
 *     .pick(ray, planes, only) → { ref, key, p: [mm], distance, soft? } | null      soft: only the edge of one that nothing holds, taken when there is nothing else. Worked out, not looked for among the bodies: the ray meets the plane of the surface, and there is a sheet or there is none
 */
import * as THREE from 'three';
import { foldsOf, fromOf, isPlain, pieceBody, pieceLines, pieceAt, within, blocksOf, edgeOf } from './body.js';
import { trimBody, rayAt } from './trim-body.js';
import { gutterBody, downBody } from './gutter-body.js';
import { stopSection, stopBody } from './stop-body.js';

const RIBS = 2.2, LINES = 5, LIFT = 1.5, OFF = 5, LINE = 2;   // pixels from rib to rib from which the ribs are drawn, and across a sheet from which its edges are; mm that an upper sheet lies over the one it laps, that all are drawn off the steel, which lies in the same plane, and that the lines are over the ribs
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Faces of four corners [u, s, h] as a geometry with flat shades. */
function geometryOf(faces) {
  const pos = new Float32Array(faces.length * 12), nor = new Float32Array(faces.length * 12), idx = new Uint32Array(faces.length * 6);
  faces.forEach((Q, i) => {
    const [a, b, c, d] = Q, dx = b[0] - a[0], dh = b[2] - a[2], l = Math.hypot(dx, dh) || 1;
    Q.forEach((p, k) => { pos.set(p, i * 12 + k * 3); nor.set([-dh / l, 0, dx / l], i * 12 + k * 3); }); idx.set([0, 1, 2, 0, 2, 3].map((k) => k + i * 4), i * 6);
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return g;
}
/** Rectangles [x, y, z] anywhere, with flat shades. */
function platesOf(faces) {
  const pos = new Float32Array(faces.length * 12), nor = new Float32Array(faces.length * 12), idx = new Uint32Array(faces.length * 6);
  faces.forEach((Q, i) => { const [a, b, , d] = Q, n = cross(b.map((v, k) => v - a[k]), d.map((v, k) => v - a[k])), l = Math.hypot(...n) || 1; Q.forEach((p, k) => { pos.set(p, i * 12 + k * 3); nor.set(n.map((v) => v / l), i * 12 + k * 3); }); idx.set([0, 1, 2, 0, 2, 3].map((k) => k + i * 4), i * 6); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return g;
}
const linesOf = (segs) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(segs.flat(2), 3)); return g; };

/** An arrow with two heads along the ribs, in the middle of a deck: under its sheets and over them, for it is looked at from both sides. */
function arrowOf(made, D) {
  const [u0, u1, s0, s1] = [0, 1].flatMap((k) => { const v = made.ring.map((p) => p[k]); return [Math.min(...v), Math.max(...v)]; }), u = (u0 + u1) / 2, l = (s1 - s0) * 0.3, m = (s0 + s1) / 2, h = Math.min(l * 0.3, (u1 - u0) * 0.15, 600);
  return [-10, D + 10].flatMap((z) => [[[u, m - l, z], [u, m + l, z]], ...[-1, 1].flatMap((d) => [-1, 1].map((w) => [[u, m + d * l, z], [u + w * h * 0.5, m + d * (l - h), z]]))]);
}

export class CoverLayer {
  constructor(view, MM) {
    this.view = view; this.MM = MM; this.items = new Map(); this.shown = []; this.marked = null; this.last = { made: 0, kept: 0 };
    this.group = new THREE.Group(); this.group.scale.setScalar(MM); view.scene.add(this.group); this.group.updateMatrixWorld();
  }
  get any() { return this.items.size > 0 || this.shown.length > 0; }

  sync() {
    const v = this.view, now = v.built?.covers || new Map(), seen = new Set(); this.last = { made: 0, kept: 0 };
    for (const [id, made] of now) {
      if (v.hiddenPhases?.has(made.w.phase || 1) || v.off?.('cover:' + id)) continue;
      seen.add(id); const was = this.items.get(id); if (was && was.made.laid === made.laid) { was.made = made; this.trim(was); this.rain(was); this.stop(was); this.last.kept++; continue; }
      if (was) this.drop(was); const it = this.body(made); this.items.set(id, it); this.trim(it); this.rain(it); this.stop(it); this.last.made++;
    }
    for (const [id, it] of this.items) if (!seen.has(id)) { this.drop(it); this.items.delete(id); }
    if (this.marked) this.mark(this.marked.id, this.marked.key); this.lit();
  }
  show(list = []) { for (const it of this.shown) this.drop(it); this.shown = list.map((m) => this.body(m)); this.lit(); this.view.render(); }
  /** The trims that a surface holds: one body, and what of it belongs to which. How high the ribs of the surface beside it are counts too. */
  trim(it) {
    const list = it.made.trims || [], beside = (q) => this.view.built?.covers?.get(q.mate?.id)?.shape?.depth ?? null, text = list.length ? JSON.stringify(list.map((q) => [q.key, q.a, q.b, q.legs, q.turn, q.seat, q.bend, beside(q)])) : ''; if (text === (it.bent?.text || '')) return; this.untrim(it); if (!text) return;
    const by = new Map(list.map((q) => [q.key, trimBody(q, it.D, beside(q))])); it.bent = { text, by, group: this.bodyOf([...by.values()]) };
  }
  bodyOf(all) { const g = new THREE.Group(), body = new THREE.Mesh(platesOf(all.flatMap((b) => b.faces))), edges = new THREE.LineSegments(linesOf(all.flatMap((b) => b.lines))); body.userData.k = 'trim'; edges.userData.k = 'edge'; g.add(body, edges); this.group.add(g); return g; }
  untrim(it, slot = 'bent') { if (!it[slot]) return; this.group.remove(it[slot].group); it[slot].group.traverse((o) => o.geometry?.dispose()); it[slot] = null; }
  /** Its gutters and downspouts, one body too. n: of how many parts of gutter and legs of pipe it is. */
  rain(it) {
    const list = it.made.gutters || [], text = list.length ? JSON.stringify(list.map((g) => [g.key, g.a, g.b, g.form, g.legs, g.w, g.back, g.lip, g.x0, g.top, g.fall, g.slope, g.parts.map((p) => [p.u0, p.u1, p.shut, p.mitre]), g.downs.map((d) => [d.key, d.u, d.pipe, d.legs])])) : ''; if (text === (it.wet?.text || '')) return; this.untrim(it, 'wet'); if (!text) return;
    const all = list.flatMap((g) => [...gutterBody(g).map((b) => [g.key, b]), ...g.downs.flatMap((d) => downBody(g, d).map((b) => [d.key, b]))]), by = new Map(); for (const [k, b] of all) { const q = by.get(k) || { faces: [], lines: [] }; q.faces.push(...b.faces); q.lines.push(...b.lines); by.set(k, q); } if (all.length) it.wet = { text, by, n: all.length, group: this.bodyOf(all.map((q) => q[1])) };
  }
  /** The pour stops at the edges of its slab. One whose overhang nobody knows is a piece in the list and on the plan, so it is here too, with the leg that was said (stop-body.js). */
  stop(it) {
    const list = (it.made.stops || []).filter((q) => q.kind !== 'plate'), text = list.length ? JSON.stringify(list.map((q) => [q.key, q.a, q.b, q.in, q.legs || [q.leg, q.high, q.lip], q.stock, q.miter])) : ''; if (text === (it.stop?.text || '')) return; this.untrim(it, 'stop'); if (!text) return;
    const by = new Map(list.map((q) => [q.key, stopBody(q)])); it.stop = { text, by, group: this.bodyOf([...by.values()]) };
  }
  drop(it) { this.untrim(it); this.untrim(it, 'wet'); this.untrim(it, 'stop'); this.group.remove(it.group); it.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); for (const b of it.blocks) for (const x of b.like) { x.ribs?.dispose(); x.flat.dispose(); } }

  body(made) {
    const { o, u, s } = made.plane, n = cross(u, s), g = new THREE.Group(), M = new THREE.Matrix4().makeBasis(new THREE.Vector3(...u), new THREE.Vector3(...s), new THREE.Vector3(...n)).setPosition(...o.map((v, i) => v + n[i] * (made.slab || made.w?.on?.slab ? 0 : OFF))), D = made.shape?.depth || 0, W = made.shape?.cover || 1000;
    g.matrixAutoUpdate = false; g.matrix.copy(M); this.group.add(g);
    const it = { made, group: g, n, blocks: [], pitch: made.shape?.pitch || W, wide: W, D }, line = (segs, k) => { const l = new THREE.LineSegments(linesOf(segs)); l.userData.k = k; g.add(l); return l; };
    const ring = (P) => P.map((p, i) => [[...p, D + LINE], [...P[(i + 1) % P.length], D + LINE]]); it.edge = line([ring(edgeOf(made)), ...made.holes.map(ring)].flat(), 'edge');
    if (made.kind === 'deck' && made.ring.length) { it.arrow = line(arrowOf(made, D), 'arrow'); it.arrow.renderOrder = 18; }
    if (!made.laid.pieces.length) return it;   // nothing holds it any more, or it has no shape: only its edge
    for (const { pieces, mid, r } of blocksOf(made)) {
      const c = new THREE.Vector3(mid[0], mid[1], D / 2).applyMatrix4(M), b = { mid: c.toArray(), r: r + D, like: [], odd: [], lines: null, made: 0 }, by = new Map(), odd = [];
      for (const p of pieces) { if (!isPlain(p)) { odd.push(p); continue; } const from = fromOf(made, p), k = from.toFixed(1) + '|' + (p.u1 - p.u0).toFixed(1) + (p.sky ? '|sky' : ''), l = by.get(k); if (l) l.push(p); else by.set(k, [p]); }
      for (const list of by.values()) {
        const wide = list[0].u1 - list[0].u0, from = fromOf(made, list[0]), flat = geometryOf([[[0, 0, D / 2], [wide, 0, D / 2], [wide, 1, D / 2], [0, 1, D / 2]]]), mesh = new THREE.InstancedMesh(flat, undefined, list.length), m = new THREE.Matrix4();
        list.forEach((p, i) => mesh.setMatrixAt(i, m.makeScale(1, p.s1 - p.s0, 1).setPosition(p.u0, p.s0, (p.row - 1) * LIFT))); mesh.computeBoundingSphere(); mesh.userData.k = list[0].sky ? 'sky' : 'sheet'; g.add(mesh);
        b.like.push({ mesh, flat, ribs: null, make: () => geometryOf(foldsOf(made.shape, from, wide).map(([x0, h0, x1, h1]) => [[x0, 0, h0], [x1, 0, h1], [x1, 1, h1], [x0, 1, h0]])) });
      }
      const put = (list, ribs) => { const faces = list.flatMap((p) => pieceBody(made, p, ribs).map((Q) => Q.map(([a, q, h]) => [a, q, h + (p.row - 1) * LIFT]))); if (!faces.length) return null; const x = new THREE.Mesh(geometryOf(faces)); x.userData.k = list[0].sky ? 'sky' : 'sheet'; g.add(x); return x; };
      for (const list of [odd.filter((p) => !p.sky), odd.filter((p) => p.sky)]) if (list.length) b.odd.push({ flat: put(list, false), ribs: null, make: () => put(list, true) });
      b.lines = () => line(pieces.flatMap((p) => pieceLines(made, p).map((q) => q.map((e) => [...e, D + LINE + (p.row - 1) * LIFT]))), 'line'); it.blocks.push(b);
    }
    return it;
  }

  /** The colours: what is selected, what is only shown, and the rest. */
  lit() {
    if (this.marked && !(this.view.selection || []).some((r) => r.kind === 'cover' && r.id === this.marked.id)) this.unmark();   // its surface was let go
    const v = this.view, on = new Set((v.selection || []).filter((r) => r.kind === 'cover').map((r) => r.id)), paint = (it, sheet, line, trim = sheet, sky = sheet) => { for (const g of [it.group, it.bent?.group, it.wet?.group, it.stop?.group]) g?.traverse((o) => { const { k } = o.userData; if (k) o.material = k === 'sheet' ? sheet : k === 'sky' ? sky : k === 'trim' ? trim : line; }); if (it.arrow) { it.arrow.material = v.mats.pickLine; it.arrow.visible = line !== v.mats.edge || sheet === v.mats.pick; } };
    for (const [id, it] of this.items) paint(it, on.has(id) ? v.mats.pick : v.mats.cover, on.has(id) && !it.blocks.length ? v.mats.pickLine : v.mats.edge, on.has(id) ? v.mats.pick : v.mats.trim || v.mats.cover, on.has(id) ? v.mats.pickSky || v.mats.pick : v.mats.sky || v.mats.cover);
    for (const it of this.shown) paint(it, v.mats.pickGlass, v.mats.pickLine);
    if (this.spot) { this.spot.children[0].material = v.mats.markFill; this.spot.children[1].material = v.mats.markLine; }
  }
  /** Before a frame: ribs, plates or only the edge. What is made for a near look is kept. */
  look(sight) {
    for (const it of [...this.items.values(), ...this.shown]) for (const b of it.blocks) {
      const [x, y, z] = b.mid, seen = sight.sees(x, y, z, b.r), px = sight.px(x, y, z, b.r), ribs = seen && px * it.pitch >= RIBS, lines = seen && px * it.wide >= LINES;
      for (const q of b.like) { q.mesh.visible = seen; if (ribs) q.ribs ||= q.make(); if (seen) q.mesh.geometry = ribs ? q.ribs : q.flat; }
      for (const q of b.odd) if (q.flat) { if (ribs && !q.ribs) { q.ribs = q.make(); if (q.ribs) q.ribs.material = q.flat.material; } q.flat.visible = seen && !(ribs && q.ribs); if (q.ribs) q.ribs.visible = ribs; }
      if (lines && typeof b.lines === 'function') { b.lines = b.lines(); b.lines.material = it.edge.material; } if (typeof b.lines !== 'function') b.lines.visible = lines;
    }
  }
  /** How the blocks in sight are drawn now (tests). */
  drawn() { const out = { sheets: 0, ribs: 0, meshes: 0, lines: 0 }; for (const it of this.items.values()) for (const b of it.blocks) { for (const q of b.like) if (q.mesh.visible) { out.meshes++; out.sheets += q.mesh.count; if (q.mesh.geometry === q.ribs) out.ribs += q.mesh.count; } for (const q of b.odd) if (q.flat?.visible || q.ribs?.visible) out.meshes++; if (typeof b.lines !== 'function' && b.lines.visible) out.lines++; } return out; }

  unmark() { this.marked = null; if (this.spot) { this.spot.traverse((o) => o.geometry?.dispose()); this.spot.removeFromParent(); this.spot = null; } }
  mark(id, key) {
    this.unmark();
    const it = this.items.get(id), p = key && it?.made.laid.pieces.find((q) => q.key === key), b = key && !p ? it?.bent?.by.get(key) || it?.wet?.by.get(key) || it?.stop?.by.get(key) || null : null; this.marked = p || b ? { id, key } : null;
    if (b) { const g = new THREE.Group(); g.add(new THREE.Mesh(platesOf(b.faces)), new THREE.LineSegments(linesOf(b.lines))); for (const o of g.children) o.renderOrder = 18; this.group.add(g); this.spot = g; }
    if (p) { const h = it.D + 5, faces = pieceBody(it.made, p, false).map((Q) => Q.map(([u, s]) => [u, s, h])), g = new THREE.Group(); g.add(new THREE.Mesh(geometryOf(faces)), new THREE.LineSegments(linesOf(pieceLines(it.made, p).map((q) => q.map((e) => [...e, h]))))); for (const o of g.children) o.renderOrder = 18; it.group.add(g); this.spot = g; }
    this.lit(); this.view.render();
  }
  grow(box) { for (const it of this.items.values()) for (const [u, s] of edgeOf(it.made)) box.expandByPoint(new THREE.Vector3(u, s, 0).applyMatrix4(it.group.matrix)); }

  pick(ray, planes = [], only = null) {
    const MM = this.MM, a = ray.origin, d = ray.direction; let best = null;
    for (const [id, it] of this.items) {
      const ref = { kind: 'cover', id }; if (only && !only(ref, 'cover')) continue;
      const { o, u, s } = it.made.plane, n = it.n, e = [0, 1, 2].map((i) => o[i] + n[i] * it.D / 2), den = d.x * n[0] + d.y * n[1] + d.z * n[2]; if (Math.abs(den) < 1e-6) continue;
      const t = ((e[0] * MM - a.x) * n[0] + (e[1] * MM - a.y) * n[1] + (e[2] * MM - a.z) * n[2]) / den; if (!(t > 0) || (best && !best.soft && t >= best.distance)) continue;
      const w = a.clone().addScaledVector(d, t), soft = !it.blocks.length; if (!planes.every((q) => q.distanceToPoint(w) >= 0)) continue;
      const p = [w.x / MM, w.y / MM, w.z / MM], q = p.map((x, i) => x - o[i]), uq = q[0] * u[0] + q[1] * u[1] + q[2] * u[2], sq = q[0] * s[0] + q[1] * s[1] + q[2] * s[2];
      if (soft) { if (!best && within(edgeOf(it.made), uq, sq)) best = { ref, key: null, p, distance: t, n, soft }; continue; }
      const at = pieceAt(it.made, uq, sq); if (at) best = { ref, key: at.key, p, distance: t, n };
    }
    const o = [a.x / MM, a.y / MM, a.z / MM], v = [d.x, d.y, d.z];   // the trims lie over the sheets and go past them, and so do the gutters
    for (const [id, it] of this.items) {
      const ref = { kind: 'cover', id }; if ((!it.bent && !it.wet && !it.stop) || (only && !only(ref, 'cover'))) continue;
      for (const [key, b] of [...(it.bent?.by || []), ...(it.wet?.by || []), ...(it.stop?.by || [])]) { const h = rayAt(b.faces, o, v), far = h && h.t * MM; if (!h || (best && !best.soft && far >= best.distance) || !planes.every((q) => q.distanceToPoint(a.clone().addScaledVector(d, far)) >= 0)) continue; best = { ref, key, p: o.map((c, i) => c + v[i] * h.t), distance: far, n: h.n }; }
    }
    return best;
  }
}
