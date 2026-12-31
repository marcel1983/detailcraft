/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — no words here */
/**
 * view-batch.js — the steel parts of one color in the 3D view, any number of them: only those in sight are drawn, equal ones together. Millimeters in the batch, meters outside.
 *
 * A PieceBatch is a BatchedMesh of the drawing library with three things of its own:
 *   · what is in sight is worked out here, from a ball round each part that is kept while the part stays where it is: outside the view, behind a section plane, or smaller
 *     than TINY pixels on the screen is not drawn. Picking uses the same balls and the parts themselves, so a part too small to be drawn can still be picked.
 *   · a browser that can give many draw orders at once (WEBGL_multi_draw) gets them so, as the library does it; one that cannot was given an order for each part, 20,000 of them
 *     in a model of 5,000 members. Here the equal parts, which lie side by side, go in one order with their number (instancing).
 *   · picked parts stay where they are: a twin (pickedTwin) draws them from the same buffers in the picked color.
 * The picture is the same whichever way it is drawn; `plainOrders = true` asks for the library's way (tests, and for telling a drawing fault apart).
 */
import * as THREE from 'three';

const TINY = 0.6;
const M = new THREE.Matrix4(), INV = new THREE.Matrix4(), S = new THREE.Sphere(), EYE = new THREE.Vector3(), RAY = new THREE.Ray(), FR = new THREE.Frustum(), PL = new THREE.Plane(), P = new THREE.Vector3();

/** What a camera sees of something at `matrixWorld`: { planes: [a, b, c, d …] in its own units, sees(x, y, z, r, tiny) }. Section planes (world) cut it further. */
export function sightOf(camera, matrixWorld, height, clip = null) {
  FR.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(matrixWorld), camera.coordinateSystem, camera.reversedDepth);
  const planes = [], put = (p) => planes.push(p.normal.x, p.normal.y, p.normal.z, p.constant);
  for (const p of FR.planes) put(p);
  INV.copy(matrixWorld).invert();
  for (const p of clip || []) put(PL.copy(p).applyMatrix4(INV));
  EYE.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(INV);
  const ex = EYE.x, ey = EYE.y, ez = EYE.z, scale = matrixWorld.getMaxScaleOnAxis(), ortho = camera.isOrthographicCamera ? height * camera.zoom / (camera.top - camera.bottom) * scale : 0, k = height / (2 * Math.tan((camera.fov || 45) * Math.PI / 360));
  const n = planes.length;
  return {
    /** Pixels a length of 1 at that place is on the screen (the nearest point of a ball round it). */
    px: (x, y, z, r = 0) => ortho || k / Math.max(1e-6, Math.sqrt((x - ex) ** 2 + (y - ey) ** 2 + (z - ez) ** 2) - r),
    sees(x, y, z, r, tiny = 0) {
      for (let i = 0; i < n; i += 4) if (planes[i] * x + planes[i + 1] * y + planes[i + 2] * z + planes[i + 3] < -r) return false;
      if (!tiny) return true;
      if (ortho) return 2 * r * ortho >= tiny;
      const d = (x - ex) * (x - ex) + (y - ey) * (y - ey) + (z - ez) * (z - ez), w = 2 * r * k / tiny;
      return d <= w * w;
    },
  };
}

/** Lets a part's place be read by the number within an order as well: only where many orders at once are not known, whose own number is then always the first's. */
function instanced(material) {
  if (material.userData.pieces) return;
  material.userData.pieces = true;
  material.onBeforeCompile = (shader) => { shader.vertexShader = shader.vertexShader.replace('#include <batching_vertex>', THREE.ShaderChunk.batching_vertex.replace('gl_DrawID', '( gl_DrawID + gl_InstanceID )')); };
  material.needsUpdate = true;
}

const probe = new THREE.Mesh(); probe.geometry.boundingBox = new THREE.Box3(); probe.geometry.boundingSphere = new THREE.Sphere();

export class PieceBatch extends THREE.BatchedMesh {
  constructor(count, vertices, indices, material) {
    super(count, vertices, indices, material);
    this.sortObjects = false; this.frustumCulled = false;   // its own look at what is in sight, below
    this.balls = new Float64Array(count * 4);   // x, y, z, radius of each part
    this.marks = new Uint8Array(count);         // 0 drawn here · 1 picked: drawn by the twin
    this.inOrder = null;                        // the parts, equal ones together
    this.runs = [];
    this.twin = null; this.nPicked = 0;
  }
  addInstance(gid) { this.inOrder = null; const id = super.addInstance(gid); this.setPicked(id, false); return id; }
  deleteInstance(id) { this.inOrder = null; this.setPicked(id, false); return super.deleteInstance(id); }
  setMatrixAt(id, m) {
    super.setMatrixAt(id, m);
    this.getBoundingSphereAt(this._instanceInfo[id].geometryIndex, S).applyMatrix4(m);
    this.balls.set([S.center.x, S.center.y, S.center.z, S.radius], id * 4);
    return this;
  }
  setPicked(id, on) {
    if (!!this.marks[id] === !!on) return;
    this.marks[id] = on ? 1 : 0; this.nPicked += on ? 1 : -1;
    if (this.twin) this.twin.visible = this.nPicked > 0;
  }
  /** What draws the picked ones: the same buffers, another color. It is not picked itself: this batch is, whatever color a part has. */
  pickedTwin(material) { return (this.twin = new Twin(this, material)); }
  order() {
    if (this.inOrder) return this.inOrder;
    const I = this._instanceInfo, ids = [];
    for (let i = 0; i < I.length; i++) if (I[i].active) ids.push(i);
    ids.sort((a, b) => I[a].geometryIndex - I[b].geometryIndex || a - b);
    return (this.inOrder = Int32Array.from(ids));
  }
  /** Before a frame: the parts in sight that `to` draws (`mark`), as orders. */
  fill(to, mark, renderer, camera, material) {
    const many = to.plainOrders || renderer.extensions.has('WEBGL_multi_draw') || (material.transparent && !material.forceSinglePass);   // a see-through material drawn in two turns goes the library's own way
    if (!renderer.extensions.has('WEBGL_multi_draw')) instanced(material);
    const I = this._instanceInfo, G = this._geometryInfo, B = this.balls, ids = this.order(), pic = to._indirectTexture, at = pic.image.data, runs = to.runs;
    const sight = sightOf(camera, this.matrixWorld, renderer.domElement.clientHeight || renderer.domElement.height || 600, renderer.localClippingEnabled ? material.clippingPlanes : null);
    const bytes = this.geometry.index ? this.geometry.index.array.BYTES_PER_ELEMENT : 1;
    let n = 0, moved = false, last = -1;
    runs.length = 0;
    for (let k = 0; k < ids.length; k++) {
      const id = ids[k], q = I[id], b = id * 4;
      if (!q.visible || this.marks[id] !== mark || !sight.sees(B[b], B[b + 1], B[b + 2], B[b + 3], mark ? 0 : TINY)) continue;
      if (at[n] !== id) { at[n] = id; moved = true; }
      const g = G[q.geometryIndex];
      if (many) { to._multiDrawStarts[n] = g.start * bytes; to._multiDrawCounts[n] = g.count; }
      else if (q.geometryIndex === last) runs[runs.length - 1].n++;
      else { runs.push({ first: n, n: 1, start: g.start, count: g.count }); last = q.geometryIndex; }
      n++;
    }
    if (n && (moved || !pic.version)) pic.needsUpdate = true;   // never sent yet: the card has nothing, also when the first part in sight is number 0 as the empty list says
    to._multiDrawCount = many ? n : 0; to.inSight = n;
  }
  onBeforeRender(renderer, scene, camera, geometry, material) { this.fill(this, 0, renderer, camera, material); }
  onAfterRender(renderer, scene, camera, geometry, material) { drawRuns(this, renderer, geometry, material); }

  raycast(raycaster, hits) {
    const I = this._instanceInfo, G = this._geometryInfo, B = this.balls, found = [];
    RAY.copy(raycaster.ray).applyMatrix4(INV.copy(this.matrixWorld).invert());
    RAY.direction.normalize();
    probe.material = this.material; probe.geometry.index = this.geometry.index; probe.geometry.attributes = this.geometry.attributes;
    for (let id = 0; id < I.length; id++) {
      const q = I[id], b = id * 4;
      if (!q.visible || !q.active) continue;
      const r = B[b + 3] + 1;   // a millimeter more than it is: the part itself says
      if (RAY.distanceSqToPoint(P.set(B[b], B[b + 1], B[b + 2])) > r * r) continue;
      probe.geometry.setDrawRange(G[q.geometryIndex].start, G[q.geometryIndex].count);
      this.getMatrixAt(id, probe.matrixWorld).premultiply(this.matrixWorld);
      this.getBoundingBoxAt(q.geometryIndex, probe.geometry.boundingBox); this.getBoundingSphereAt(q.geometryIndex, probe.geometry.boundingSphere);
      probe.raycast(raycaster, found);
      for (const h of found) { h.object = this; h.batchId = id; hits.push(h); }
      found.length = 0;
    }
    probe.geometry.index = null; probe.geometry.attributes = {};
  }
}

/** The runs of equal parts, each in one order. The library has the program, the buffers and the uniforms of this batch set (it just drew it, with nothing in it). */
function drawRuns(mesh, renderer, geometry, material) {
  if (!mesh.runs.length) return;
  const gl = renderer.getContext(), u = renderer.properties.get(material).currentProgram.getUniforms(), ix = geometry.index, type = ix && (ix.array.BYTES_PER_ELEMENT === 4 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT);
  for (const r of mesh.runs) {
    u.setValue(gl, '_gl_DrawID', r.first);
    if (ix) gl.drawElementsInstanced(gl.TRIANGLES, r.count, type, r.start * ix.array.BYTES_PER_ELEMENT, r.n);
    else gl.drawArraysInstanced(gl.TRIANGLES, r.start, r.count, r.n);
    renderer.info.update(r.count, gl.TRIANGLES, r.n);
  }
}

class Twin extends THREE.BatchedMesh {
  constructor(of, material) {
    super(of.maxInstanceCount, 1, 1, material);
    this.of = of; this.runs = []; this.sortObjects = false; this.frustumCulled = false; this.visible = of.nPicked > 0;
    this.geometry = of.geometry; this._matricesTexture.dispose(); this._matricesTexture = of._matricesTexture;
  }
  onBeforeRender(renderer, scene, camera, geometry, material) { this.of.fill(this, 1, renderer, camera, material); }
  onAfterRender(renderer, scene, camera, geometry, material) { drawRuns(this, renderer, geometry, material); }
  raycast() {}
  dispose() { this.dispatchEvent({ type: 'dispose' }); this._indirectTexture.dispose(); return this; }   // the rest is the batch's own
}
