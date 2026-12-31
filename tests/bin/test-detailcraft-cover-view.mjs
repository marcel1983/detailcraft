#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-cover-view.mjs — the layer of the 3D view with the sheets of roofs and walls (cover/cover-view.js), without a screen: 10,000 sheets in few bodies, only what changed made again, ribs only near,
 * hidden ones away, and what a click finds. Invented examples only.
 *   node bin/test-detailcraft-cover-view.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), VENDOR = pathToFileURL(path.join(ROOT, 'public_html/assets/vendor')).href;
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { return s === 'three' ? { url: '${VENDOR}/three/current/three.module.js', format: 'module', shortCircuit: true } : n(s, c); }`));
const I = await load('i18n.js'); I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
let pass = 0, fail = 0; const ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + JSON.stringify(x).slice(0, 400))); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, [a, b]);
const THREE = await import('three'), { CoverLayer } = await load('cover/cover-view.js'), Cb = await load('cover/cover-build.js'), Md = await load('model.js'), Bu = await load('build.js'), MM = 0.001;

const m = new Md.Model(Md.starterState('S')), cache = new Map(), mats = Object.fromEntries(['pick', 'cover', 'pickLine', 'edge', 'pickGlass', 'markFill', 'markLine'].map((k) => [k, new THREE.Material()])), view = { scene: new THREE.Scene(), mats, selection: [], built: null, hiddenPhases: new Set(), off: null, render() {} }, L = new CoverLayer(view, MM);
const again = () => { view.built = Bu.build(m.state); view.built.covers = Cb.coversMade(m.state, view.built, { cache }); L.sync(); }, ids = []; again(); eq([L.any, L.last.made], [false, 0], 'nothing without sheets');
m.change('many', (tx) => { for (let i = 0; i < 25; i++) ids.push(tx.addCover({ kind: 'roof', shape: 'R101', phase: 1, plane: { o: [0, i * 8000, 5000], u: [1, 0, 0], s: [0, 1, 0] }, outline: [[0, 0], [403200, 0], [403200, 6000], [0, 6000]] })); }); again();
const bodies = () => { let n = 0; L.group.traverse((o) => { if (o.isMesh) n++; }); return n; }; eq([[...view.built.covers.values()].reduce((s, q) => s + q.laid.pieces.length, 0), L.last.made], [10000, 25], '10,000 sheets'); ok(bodies() <= 300, 'in few bodies', bodies());
m.change('one', (tx) => tx.editCover(ids[3], { max: 9000, start: 'right' })); again(); eq(L.last, { made: 1, kept: 24 }, 'one surface is laid again: only that one is made again'); m.change('t', (tx) => tx.editCover(ids[3], { finish: 'plain' })); again(); eq(L.last.made, 0, 'a word about it makes nothing again');

const sight = (px, near = null) => ({ sees: (x, y, z, r) => !near || Math.hypot(x - near[0], y - near[1]) < r + near[2], px: () => px }); L.look(sight(0.001)); let d = L.drawn(); eq([d.sheets, d.ribs, d.lines], [10000, 0, 0], 'far: flat, and no lines'); L.look(sight(0.01)); d = L.drawn(); ok(d.ribs === 0 && d.lines > 0, 'nearer: a line round each sheet', d);
L.look(sight(0.1, [1000, 1000, 3000])); d = L.drawn(); ok(d.ribs > 0 && d.ribs === d.sheets && d.sheets < 200, 'near: ribs, and only what is in sight', d); L.look(sight(0.001)); eq(L.drawn().ribs, 0, 'far again: flat again');

const ray = (p, o = [0, 0, 9000], dir = [0, 0, -1]) => new THREE.Ray(new THREE.Vector3(p[0] * MM, p[1] * MM, o[2] * MM), new THREE.Vector3(...dir)); let h = L.pick(ray([1500, 3000])); eq([h?.ref, h?.key], [{ kind: 'cover', id: ids[0] }, '2.1'], 'a click finds the surface and the sheet'); eq(L.pick(ray([1500, 7000])), null, 'between two surfaces there is none'); eq(L.pick(ray([1500, 3000], [0, 0, 1000])), null, 'nor behind the eye'); eq(L.pick(ray([1500, 3000]), [], () => false), null, 'nor when others are asked for');
eq(L.pick(ray([1500, 3000]), [new THREE.Plane(new THREE.Vector3(0, 0, -1), 1)]), null, 'nor what an elevation cuts away'); m.change('hole', (tx) => tx.editCover(ids[0], { open: [{ kind: 'hole', u: 1000, s: 2500, w: 1000, h: 1000 }] })); again(); eq(L.pick(ray([1500, 3000])), null, 'nor in a hole');
view.selection = [{ kind: 'cover', id: ids[1] }]; L.lit(); const colours = (id) => new Set(L.items.get(id).group.children.filter((o) => o.isMesh).map((o) => o.material)); ok(colours(ids[1]).has(mats.pick) && colours(ids[2]).has(mats.cover), 'what is selected has its colour'); L.mark(ids[1], '5.1'); ok(L.spot && L.marked.key === '5.1', 'one sheet stands out'); view.selection = []; L.lit(); ok(!L.spot && !L.marked, 'until its surface is let go');
view.off = (k) => k === 'cover:' + ids[2]; L.sync(); eq(L.items.has(ids[2]), false, 'a hidden one is not there'); view.off = null; view.hiddenPhases = new Set([1]); L.sync(); eq(L.items.size, 0, 'nor those of a hidden phase'); view.hiddenPhases = new Set(); L.sync();
const made = [...view.built.covers.values()].slice(0, 2); L.show(made); eq(L.shown.length, 2, 'a preview'); L.show([]); eq([L.shown.length, L.group.children.length], [0, 25], 'is taken away whole'); const box = new THREE.Box3(); L.grow(box); ok(Math.abs(box.max.x - 403200) < 1 && Math.abs(box.max.y - 198000) < 1, 'they count for what fills the view', box.max);
const ms = []; for (let i = 0; i < 9; i++) { m.change('one', (tx) => tx.editCover(ids[5], { start: i % 2 ? 'left' : 'right' })); view.built = Bu.build(m.state); const a = performance.now(); view.built.covers = Cb.coversMade(m.state, view.built, { cache }); L.sync(); ms.push(performance.now() - a); } ms.sort((a, b) => a - b); console.log(`  one of 25 surfaces laid and drawn again in ${ms[4].toFixed(1)} ms`); ok(ms[4] < 50, 'in less than 50 ms', ms[4]);
m.change('gone', (tx) => tx.removeCovers(ids)); again(); eq([L.any, L.group.children.length], [false, 0], 'nothing is left when they are deleted');
console.log(`test-detailcraft-cover-view: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
