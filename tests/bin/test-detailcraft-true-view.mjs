#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-true-view.mjs — holes as real cuts in the 3D view (true-view.js), without a screen: which parts are near enough, the true shape has the
 * volume the weight says, a part's plugs go and come back, and a change of the model or of the selection leaves nothing behind.
 * Run: node bin/test-detailcraft-true-view.mjs. Exit 0 = pass.
 */
import fs from 'node:fs';
import path from 'node:path';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const VENDOR = pathToFileURL(path.join(ROOT, 'public_html/assets/vendor')).href;
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { if (s === 'three') return { url: '${VENDOR}/three/current/three.module.js', format: 'module', shortCircuit: true }; if (s.startsWith('three/addons/')) return { url: '${VENDOR}/three/current/' + s.slice(6), format: 'module', shortCircuit: true }; return n(s, c); }`), import.meta.url);
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), THREE = await import('three');
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const [TV, M, B, Net, P, V3, K] = await Promise.all(['true-view.js', 'model.js', 'build.js', 'net-weight.js', 'profiles.js', 'view3d.js', 'block-cut.js'].map(load));
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra !== '' ? ': ' + extra : '')); } };
const near = (a, b, tol, name) => ok(Math.abs(a - b) <= tol, name, a + ' is not ' + b);

const m = new M.Model(); let ids = [];
m.change('x', (tx) => {
  const beam = (y, x0 = 0) => tx.addMember({ type: 'beam', profile: 'W16x36', start: [x0, y, 0], end: [x0 + 3000, y, 0] }), web = (id, n = 3) => { for (let i = 0; i < n; i++) tx.addHole(id, { face: 'web', x: 60, y: -75 + 75 * i, d: 22 }); };
  ids = [beam(0), beam(1000), beam(400000), beam(2000), beam(3000)]; web(ids[0]); web(ids[2]); tx.addHole(ids[1], { face: 'top', x: 100, y: 40, d: 22, slot: { run: 30, a: 0 } });
  tx.addCut(ids[3], { kind: 'cope', end: 'start', side: 'top', length: 100, depth: 40, r: 13 }); tx.addCut(ids[4], K.blockOf({ form: 'opening', look: 'u', x: 300, y: 200, length: 100, width: 80, r: 10 }, P.getProfile('W16x36')).cut);
  const pl = tx.addMember({ type: 'plate', profile: 'PL12x200', start: [0, 5000, 0], end: [300, 5000, 0] }); tx.addHole(pl, { face: 'plate', x: 60, y: 30, d: 22 }); ids.push(pl);
});
const built = B.build(m.state), part = (i) => built.byId.get(ids[i]);
for (const [i, name] of [[0, 'holes in a web'], [1, 'a slotted hole in a flange'], [3, 'a cope with a radius'], [4, 'an opening'], [5, 'a plate']]) {
  const g = TV.trueGeometry(part(i)), a = g.attributes.position.array; let v = 0; const open = [0, 0, 0];
  for (let k = 0; k < a.length; k += 9) { const [p, q, r] = [0, 3, 6].map((j) => [a[k + j], a[k + j + 1], a[k + j + 2]]), e = q.map((x, j) => x - p[j]), f = r.map((x, j) => x - p[j]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; v += (p[0] * n[0] + p[1] * n[1] + p[2] * n[2]) / 6; n.forEach((x, j) => { open[j] += x; }); }
  const kg = v * P.STEEL_DENSITY * 1e-9, net = Net.netWeight(part(i)); near(kg, net, net * 0.012 + 0.02, name + ': the shape weighs what the lists say'); ok(Math.max(...open.map(Math.abs)) < 1, name + ': closed', open.join()); ok([...g.attributes.normal.array].every(Number.isFinite), name + ': every point has its light');
}
ok(TV.rims(part(0)).length === 3 * 2 * 20 * 2 * 3, 'a rim on each side of each hole', TV.rims(part(0)).length);

// the layer itself, over a view of plain pieces
const Z = await load('view-zones.js'), plugs = new Z.PlugZones({ root: new THREE.Group(), cell: 1e9, full: new THREE.BufferGeometry(), plain: new THREE.BufferGeometry(), material: new THREE.Material() }), parts = new Map(), hidden = new Set();
for (const p of built.parts) {
  const f = p.frame, basis = new THREE.Matrix4().makeBasis(new THREE.Vector3(...f.u), new THREE.Vector3(...f.v), new THREE.Vector3(...f.x)).setPosition(...f.o), holes = p.holes.map(() => basis.clone()), r = { p, basis, holes, matKey: 'beam', ref: { kind: 'member', id: p.member }, iid: p.id, bm: { setVisibleAt: (id, on) => { if (on) hidden.delete(id); else hidden.add(id); } }, wbox: new THREE.Box3().setFromPoints([0, p.length].flatMap((x) => [-200, 200].flatMap((u) => [-200, 200].map((v) => new THREE.Vector3(u, v, x).applyMatrix4(basis))))) };
  plugs.add(r); parts.set(p, r);
}
const cells = () => [...plugs.cells.values()], array = () => cells().map((c) => [...c.mesh.instanceMatrix.array].join()).join('|');
const view = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(45, 1.5, 0.01, 1000), renderer: { domElement: { clientHeight: 800 } }, inc: { parts, plugs }, mats: { beam: new THREE.MeshBasicMaterial(), pick: new THREE.MeshBasicMaterial(), edge: new THREE.LineBasicMaterial() }, pickables: [], selMeshes: [], mode: '3d', drawn: 0, render() { this.drawn++; }, partKey: V3.View3D.prototype.partKey };
const T = new TV.TrueView(view), before = array();
const eye = (x, y, z, to) => { view.camera.position.set(x, y, z); view.camera.lookAt(...to); view.camera.updateMatrixWorld(); view.camera.updateProjectionMatrix(); };
eye(0, -2.2, 0.6, [0, 1, 0]); T.finish();
ok(T.shown.size >= 3 && [...T.shown.keys()].some((r) => r.p === part(0)) && ![...T.shown.keys()].some((r) => r.p === part(2)), 'the near ones, not the one far off', [...T.shown.keys()].map((r) => ids.indexOf(r.p.member)).join()); ok(hidden.has(part(0).id) && !hidden.has(part(2).id), 'their plain pieces are not drawn twice');
ok(view.pickables.length === T.shown.size && view.pickables.every((q) => q.userData.ref.id), 'and can be picked'); ok(((a) => a[0] === 0 && a[5] === 0)(cells()[0].mesh.instanceMatrix.array), 'no plug where there is a hole');
const n = T.shown.size, made = T.stats.built; T.pause(); ok(!hidden.size && !view.pickables.length && array() === before && !T.group.children.length, 'before a change: all as it was'); T.resume(); ok(T.shown.size === n && T.stats.built === made, 'and after it, without working anything out again');
T.pause(); view.inc = { parts: new Map([...parts].slice(1)), plugs }; T.resume(); ok(T.shown.size === n - 1, 'one that went is not drawn'); T.pause(); view.inc = { parts, plugs }; T.resume();
eye(0, -300, 0.6, [0, 1, 0]); T.finish(); ok(T.shown.size === 0 && !hidden.size && array() === before, 'from far off: plugs again', T.shown.size);
eye(0, -2.2, 0.6, [0, 1, 0]); T.turn(false); T.finish(); ok(T.shown.size === 0, 'turned off: plugs only'); T.turn(true); T.finish(); ok(T.shown.size === n, 'and on');
clearTimeout(T.timer);
{   // a slot in a rolled beam or a folded plate runs along the piece there: its end plugs are where round holes at its two ends would be
  const q = new M.Model(), id = {}, slot = { run: 60, a: 0 };
  q.change('x', (tx) => {
    for (const axis of ['strong', 'weak']) { id[axis] = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 3000], end: [6000, 0, 3000], curve: { rise: 1000, axis } }); tx.addHole(id[axis], { face: axis === 'strong' ? 'web' : 'top', x: 400, y: axis === 'strong' ? 0 : 40, d: 22, slot }); }
    id.fold = tx.addMember({ type: 'plate', profile: 'PL10x200', position: 'middle', start: [0, 3000, 0], end: [600, 3000, 0], bends: [{ at: 200, angle: 60, r: 12 }] }); tx.addHole(id.fold, { face: 'plate', x: 420, y: 30, d: 22, slot });
  });
  const b = B.build(q.state), mid = (x) => new THREE.Vector3().setFromMatrixPosition(x);
  for (const [k, w] of Object.entries(id)) {
    const p = b.byId.get(w), h = p.holes[0], l = V3.holePlugs(p, h), c = p.curve, to = (dx) => (c ? c.x0 + c.R * Math.sin(Math.asin((h.x - c.x0) / c.R) + dx / c.R) : h.x + dx), at = (dx) => mid(V3.holePlugs(p, { ...h, x: to(dx), slot: undefined })[0]);   // dx along the steel: a rolled part's x is on its chord
    ok(l.length > 5, k + ': a row of plugs', l.length); near(mid(l[0]).distanceTo(at(-30)), 0, 0.4, k + ': its first plug'); near(mid(l.at(-1)).distanceTo(at(30)), 0, 0.4, k + ': its last plug');
  }
}
console.log((fail ? 'FAIL ' : 'ok ') + pass + ' checks' + (fail ? ', ' + fail + ' failed' : ''));
process.exit(fail ? 1 : 0);
