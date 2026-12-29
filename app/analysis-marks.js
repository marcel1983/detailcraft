/* SPDX-License-Identifier: Apache-2.0 */
/**
 * analysis-marks.js — on the 3D view, over the steel: the members that are left out of the analysis (a dashed magenta line with "not in the analysis"), whenever results or the colours of the
 * checks are shown, and with them the supports of the frame when they are asked for. In a group of its own, as analysis-view.js.
 *
 *   showMarks(view, frame, { supports, name(id) })            clearMarks(view)
 * A support is a small pyramid under its point, on a plate when it is fixed; a slide has a line on each side of it along the way it moves.
 */
import * as THREE from 'three';
import { t } from './i18n.js';

const LEFT = 0xb0008c, BLUE = 0x5b34c4, SIZE = 260;
function group(view) { if (!view._analysisMarks) { view._analysisMarks = new THREE.Group(); view._analysisMarks.scale.setScalar(0.001); view.scene.add(view._analysisMarks); } return view._analysisMarks; }
function lines(g, pts, colour, dashed = false) {
  if (!pts.length) return;
  const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3));
  const l = new THREE.LineSegments(b, dashed ? new THREE.LineDashedMaterial({ color: colour, dashSize: 180, gapSize: 110, depthTest: false, transparent: true }) : new THREE.LineBasicMaterial({ color: colour, depthTest: false, transparent: true }));
  if (dashed) l.computeLineDistances(); l.renderOrder = 13; g.add(l);
}
/** The lines of a support's sign at p. */
export function supportSign(p, fix, size = SIZE) {
  const s = size / 2, z = p[2] - size, c = [[-s, -s], [s, -s], [s, s], [-s, s]].map(([x, y]) => [p[0] + x, p[1] + y, z]), out = c.flatMap((q, i) => [p, q, q, c[(i + 1) % 4]]);
  if (fix.every(Boolean)) out.push(c[0], c[2], c[1], c[3]);
  const slides = [0, 1, 2].filter((k) => !fix[k]); for (const k of slides) for (const side of [-1, 1]) { const o = [p[0], p[1], z - 60], a = [...o], b = [...o]; const w = k === 0 ? 1 : 0; o[w] += side * s; a[w] = b[w] = o[w]; a[k] -= size; b[k] += size; out.push(a, b); }
  return out;
}
export function showMarks(view, frame, { supports = false, name = (id) => id } = {}) {
  if (!view) return; const g = group(view); view.clearGroup(g);
  const at = new Map(frame.model.nodes.map((n) => [n.id, [n.x, n.y, n.z]])), label = (text, p) => { const sp = view.label?.(text, p, 'center', 300); if (sp?.material) { sp.material.depthTest = false; sp.renderOrder = 14; } if (sp) g.add(sp); };
  for (const [i, q] of (frame.left?.lines || []).entries()) {
    // three lines side by side: one alone is a hair on a screen of many dots
    for (const d of [0, 14, -14]) lines(g, q.pts.slice(1).flatMap((p, k) => [q.pts[k], p].map((v) => [v[0], v[1] + d, v[2] + d])), LEFT, true);
    if (i < 100) { const k = q.pts.length >> 1, a = q.pts[k - (q.pts.length > 2 ? 0 : 1)], b = q.pts[k]; label(name(q.id) + ': ' + t('frame.leave.tag3d'), [0, 1, 2].map((d) => (a[d] + b[d]) / 2 + (d === 2 ? 450 : 0))); }
  }
  if (supports) lines(g, frame.model.supports.flatMap((s) => (at.has(s.node) ? supportSign(at.get(s.node), s.fix) : [])), BLUE);
  view.render();
}
export function clearMarks(view) { if (!view?._analysisMarks) return; view.clearGroup(view._analysisMarks); view.render(); }
