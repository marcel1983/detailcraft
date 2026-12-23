#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-hand-weld-mirror.mjs — a weld put in by hand on a connection's plate stays on it when the members are mirrored: the plate is made anew, on the same
 * face of the web, so it is not the image of the old one. DOM-free, made-up models.
 *   node bin/test-detailcraft-hand-weld-mirror.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const APP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), H = await load('hand-welds.js'), X = await load('transform.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } };
const R = Math.PI / 180;

function joint(deg, { type = 'sheartab', from = 0, to = null, sides = 'both', params = {} } = {}) {
  const m = new Md.Model(Md.starterState('Made up')), o = {}, d = [Math.cos(deg * R), Math.sin(deg * R)];
  m.change('a', (tx) => {
    o.col = tx.addMember({ type: 'column', profile: 'W10X49', rotation: deg, start: [500, 300, 0], end: [500, 300, 4000] });
    o.beam = tx.addMember({ type: 'beam', profile: 'W12X26', start: [500, 300, 3000], end: [500 + 4000 * d[0], 300 + 4000 * d[1], 3000] });
  });
  m.change('c', (tx) => { o.conn = tx.addConnection({ type, beam: o.beam, end: 'start', column: o.col, params }); });
  const b = build(m.state), pl = b.byId.get(o.conn + '.plate'), s = pl && H.seams(pl, b.byId.get(o.col), { memberOf: (id) => m.member(id) }).find((q) => q.at.part === pl.id && q.at.kind === 'edge' && q.at.v > 0);
  if (s) m.change('w', (tx) => { o.y = tx.addWeld({ on: [o.col, pl.id], at: { ...s.at, from, to }, type: 'fillet', size: 6, sides }); });
  return { m, ...o, seam: s };
}
const hand = (g) => { const b = build(g.m.state); return { w: b.welds.find((x) => x.hand === g.y), told: b.problems.filter((p) => p.ref === g.y).map((p) => p.text), part: b.byId.get(g.conn + '.plate') }; };
const refs = (g) => [g.col, g.beam].map((id) => ({ kind: 'member', id }));

for (const type of ['sheartab', 'endplate']) for (const deg of [0, 90, 30, 217]) for (const sides of ['both', 'near', 'far']) for (const [name, xf] of [['x', X.mirrorXf([0, 0], [0, 1])], ['y', X.mirrorXf([0, 0], [1, 0])], ['slanted', X.mirrorXf([0, 0], [3, 1])]]) {
  const say = `${type} at ${deg}, ${sides}, mirrored in ${name}: `;
  const g = joint(deg, { type, sides, from: 20, to: 150 }), a = hand(g); if (!g.y) { ok(type === 'endplate', say + 'no edge to weld'); continue; }
  ok(a.w, say + 'before');
  g.m.change('mir', (tx) => X.transformRefs(tx, g.m.state, refs(g), xf));
  const b = hand(g); ok(b.w && b.told.join() === a.told.join(), say + 'it keeps its edge: ' + b.told.join('; ')); if (!b.w) continue;
  ok(Math.abs(b.w.length - a.w.length) < 0.01, say + 'and its length');
  ok(b.w.path.every((p) => H.gapTo(b.part, p) < 0.01), say + 'it is on the plate');
  const z = (w) => w.path.map((p) => Math.round(p[2] * 100) / 100).sort((p, q) => p - q).join(); ok(z(a.w) === z(b.w), say + 'at the same height ' + z(a.w) + ' ' + z(b.w));
  g.m.change('back', (tx) => X.transformRefs(tx, g.m.state, refs(g), xf)); const c = hand(g); ok(c.w && c.w.path.every((p, i) => a.w.path.some((q) => Math.hypot(...q.map((v, k) => v - p[k])) < 0.05)), say + 'and back where it was');
  g.m.undo(); g.m.undo(); ok(JSON.stringify(hand(g).w.path) === JSON.stringify(a.w.path), say + 'undo');
}
console.log(`test-detailcraft-hand-weld-mirror: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
