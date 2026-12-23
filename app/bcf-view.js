/* SPDX-License-Identifier: Apache-2.0 */
/**
 * bcf-view.js — the camera of the 3D view (view3d.js) as an issue file has it, and back; the view as a picture. Millimeters.
 *   cameraOf(view) → { k: 'p' | 'o', at, dir, up, fov | h, ratio }        lookFrom(view, cam, near: point | null)      near: what is looked at, to turn about afterwards
 *   pictureBytes(view, max) → Promise of the bytes of a PNG, at most `max` pixels across
 */
const MM = 0.001;
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(...a);

export function cameraOf(view) {
  view.renderNow();
  const c = view.camera, e = c.matrixWorld.elements, at = [c.position.x, c.position.y, c.position.z].map((v) => Math.round(v / MM * 100) / 100), dir = [-e[8], -e[9], -e[10]], up = [e[4], e[5], e[6]], r = view.canvas.getBoundingClientRect(), ratio = Math.round(Math.max(1, r.width) / Math.max(1, r.height) * 1000) / 1000;
  return c.isOrthographicCamera ? { k: 'o', at, dir, up, h: (c.top - c.bottom) / c.zoom / MM, ratio } : { k: 'p', at, dir, up, fov: c.fov, ratio };
}

/** The 3D view stands where the camera of an issue stood. One of another angle is moved along where it looks, so that as much of what is looked at is seen; a parallel one likewise. */
export function lookFrom(view, cam, near = null) {
  const half = (deg) => Math.tan(deg * Math.PI / 360), own = half(view.persp.fov), seen = near ? dot(sub(near, cam.at), cam.dir) : 0;
  let far = seen > 200 ? seen : 6000, at = cam.at, target = at.map((v, i) => v + cam.dir[i] * far);
  if (cam.k === 'o') { far = Math.max(200, cam.h / 2 / own); if (near) { const d = sub(near, cam.at), k = dot(d, cam.dir); target = cam.at.map((v, i) => v + cam.dir[i] * k); } at = target.map((v, i) => v - cam.dir[i] * far); }
  else if (Math.abs(cam.fov - view.persp.fov) > 0.5) { far = far * half(cam.fov) / own; at = target.map((v, i) => v - cam.dir[i] * far); }
  if (Math.abs(cam.dir[2]) > 0.9999) { const u = cam.up, l = len([u[0], u[1]]) || 1; at = [at[0] - u[0] / l * far * 0.002, at[1] - u[1] / l * far * 0.002, at[2]]; }   // straight down: which way is up on the screen is told by where it stands
  view.persp.position.set(...at.map((v) => v * MM)); view.controls.target.set(...target.map((v) => v * MM));
  view.persp.near = Math.max(far * MM / 1000, 0.01); view.persp.far = Math.max(view.persp.far, far * MM * 30); view.persp.updateProjectionMatrix();
  view.controls.update(); view.render(); view.fitted = true;
}

export async function pictureBytes(view, max = 1400) {
  view.renderNow();
  const c = view.canvas, k = Math.min(1, max / Math.max(c.width, c.height)), to = document.createElement('canvas'); to.width = Math.max(1, Math.round(c.width * k)); to.height = Math.max(1, Math.round(c.height * k));
  const x = to.getContext('2d'); x.fillStyle = getComputedStyle(c.parentElement).backgroundColor || '#fff'; x.fillRect(0, 0, to.width, to.height); x.drawImage(c, 0, 0, to.width, to.height);
  const b = await new Promise((done) => to.toBlob(done, 'image/png')); return new Uint8Array(await b.arrayBuffer());
}
