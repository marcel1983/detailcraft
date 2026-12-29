/* SPDX-License-Identifier: Apache-2.0 */
/**
 * analysis-view.js — frame analysis results on DetailCraft's 3D view (0.6 LC.4): the deflected shape, or an action's
 * diagram beside each member (frame/frame-draw.js: filled, coloured by size, the largest value of each member labelled).
 * Its own THREE.Group added to the view's scene (view3d.js is not changed; setModel never clears it), drawn over the
 * steel (no depth test) so it shows through the parts.
 *
 *   showResults(view, frame, sol, setKey, { mode, scale, labels }) → { max, scale }
 *   clearResults(view)
 *   showUtilisation(view, frame, Map(drawn member id → utilisation | null), { states, of })   members as coloured bars (0.7 SU.878), with a key over the view.
 *                       states (frame-status.js stateByPart): one checked only in part is hatched, one not checked is gray; of 'break': the key of what breaks first
 *   clearUtilisation(view)
 */
import * as THREE from 'three';
import { resultGeometry } from './frame/frame-draw.js';
import { KN, KNM } from './frame/frame-report.js';
import { utilRamp, utilKeyRows } from './frame/frame-design.js';
import { el } from './ui-util.js';
import { t } from './i18n.js';

const MM = 0.001;

function groupOf(view) {
  if (!view._analysis) {
    view._analysis = new THREE.Group();
    view._analysis.scale.setScalar(MM);
    view._analysis.renderOrder = 10;
    view.scene.add(view._analysis);
  }
  return view._analysis;
}

export function clearResults(view) {
  if (!view?._analysis) return;
  view.clearGroup(view._analysis);
  view.render();
}

export function showResults(view, frame, sol, setKey, { mode = 'deflected', scale = 0, labels = true } = {}) {
  if (!view) return { max: 0, scale: 0 };
  const g = groupOf(view);
  view.clearGroup(g);
  const geo = resultGeometry(sol, setKey, { mode, scale });
  if (geo.tris.length) {
    const b = new THREE.BufferGeometry();
    b.setAttribute('position', new THREE.Float32BufferAttribute(geo.tris, 3));
    b.setAttribute('color', new THREE.Float32BufferAttribute(geo.triColors, 3));
    const mesh = new THREE.Mesh(b, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthTest: false, depthWrite: false }));
    mesh.renderOrder = 10;
    g.add(mesh);
  }
  if (geo.lines.length) {
    const b = new THREE.BufferGeometry();
    b.setAttribute('position', new THREE.Float32BufferAttribute(geo.lines, 3));
    b.setAttribute('color', new THREE.Float32BufferAttribute(geo.lineColors, 3));
    const line = new THREE.LineSegments(b, new THREE.LineBasicMaterial({ vertexColors: true, depthTest: false, transparent: true }));
    line.renderOrder = 11;
    g.add(line);
  }
  if (labels && geo.labels.length <= 300 && typeof view.label === 'function') {
    for (const l of geo.labels) {
      const sp = view.label(l.text ?? (l.unit === 'kN' ? KN(l.value) : KNM(l.value)), l.p, 'center', 300);
      if (sp?.material) { sp.material.depthTest = false; sp.renderOrder = 12; }
      if (sp) g.add(sp);
    }
  }
  view.render();
  return { max: geo.max, scale: geo.scale };
}

/** The design check's utilisation on the model: each analysed piece as a bar coloured by frame-design.js utilRamp (gray = not checked, hatched = checked in part). */
export function showUtilisation(view, frame, map, { states = null, of = '' } = {}) {
  if (!view) return;
  const g = utilGroup(view);
  view.clearGroup(g);
  const nodes = new Map(frame.model.nodes.map((n) => [n.id, n]));
  for (const [id, list] of frame.parts) {
    const u = map.get(id);
    const [r, gr, b] = utilRamp(u ?? NaN);
    const part = states?.get(id)?.status === 'partial';
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(r, gr, b), transparent: true, opacity: part ? 0.95 : 0.8, depthTest: false, depthWrite: false, ...(part ? { map: hatch() } : {}) });
    for (const q of list) {
      const m = frame.model.members[q.k], a = nodes.get(m.i), c = nodes.get(m.j);
      if (!a || !c) continue;
      const A = new THREE.Vector3(a.x, a.y, a.z), B = new THREE.Vector3(c.x, c.y, c.z), len = A.distanceTo(B);
      const shape = new THREE.CylinderGeometry(35, 35, len, 8, 1);
      if (part) { const uv = shape.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * len / 260); }   // the bands are the same size on every member
      const bar = new THREE.Mesh(shape, mat);
      bar.position.copy(A).add(B).multiplyScalar(0.5);
      bar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
      bar.renderOrder = 9;
      g.add(bar);
    }
  }
  showKey(view, [...utilKeyRows(of), ...(frame.left?.members.length ? [{ key: 'frame.leave.key', rgb: [176, 0, 140], dashed: true }] : [])]);
  view.render();
}
/** Slanted bands, white and dark: over the member's own colour. */
let bands = null;
function hatch() {
  if (bands) return bands;
  const n = 32, px = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = (x + y) % n < n / 2 ? 255 : 45; px.set([v, v, v, 255], 4 * (y * n + x)); }
  bands = new THREE.DataTexture(px, n, n); bands.wrapS = bands.wrapT = THREE.RepeatWrapping; bands.magFilter = THREE.LinearFilter; bands.needsUpdate = true;
  bands.userData = { kept: true };                             // view3d.js clearGroup leaves it: every hatched member shares it
  return bands;
}
/** The key of the colours, over the view's corner; null takes it away. */
function showKey(view, rows) {
  view._utilKey?.remove(); view._utilKey = null;
  const box = view.canvas?.parentElement; if (!rows || !box) return;
  view._utilKey = el('ul', { className: 'fa-key dc-utilkey', 'data-util-key': '' }, ...rows.map((q) => el('li', {}, el('span', { className: 'fa-swatch' + (q.hatched ? ' is-partial' : q.dashed ? ' is-left' : ''), style: '--fa-util:rgb(' + q.rgb.join(',') + ')' }), t(q.key))));
  box.append(view._utilKey);
}
export function clearUtilisation(view) {
  if (view) showKey(view, null);
  if (!view?._analysisUtil) return;
  view.clearGroup(view._analysisUtil);
  view.render();
}
function utilGroup(view) {
  if (!view._analysisUtil) {
    view._analysisUtil = new THREE.Group();
    view._analysisUtil.scale.setScalar(MM);
    view.scene.add(view._analysisUtil);
  }
  return view._analysisUtil;
}
