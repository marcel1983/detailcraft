#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-help-figures.mjs — the figures and limits the help pages give are the app's own: what each shape can do (the table in
 * Profile catalog), the slope limits of end plates and shear tabs, the depth of tabs and clip angles, the mark prefixes, and the splice of
 * two sizes. When one of these fails, change the help page named in the message too. DOM-free, invented models only.
 *   node bin/test-detailcraft-help-figures.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), Pr = await load('profiles.js'), Cn = await load('connections.js'), Nc = await load('nc1.js'), Sh = await load('shop.js'), Mk = await load('marks.js'), { build } = await load('build.js'), { sampleModel } = await load('sample.js'), { COPE_KINDS } = await load('cope.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const model = () => new Md.Model(Md.emptyState('Figures'));

// profile-catalog: What each shape can do. [profile, faces, copes, NC when plain, NC with a hole, NC with an end cut at an angle]
for (const [profile, faces, copes, hole, skew] of [
  ['W16x26', 3, true, true, true], ['C10x15.3', 3, true, true, false], ['HSS6x4x1/4', 3, true, true, false],
  ['HSS6.625x0.280', 3, false, false, false], ['L6x4x1/2', 2, false, true, false], ['PL12x200', 1, false, true, false],
]) {
  const type = profile.startsWith('PL') ? 'plate' : 'beam', at = 'profile-catalog, ' + profile + ': ';
  const make = (edit) => { const m = model(); let id; m.change('M', (tx) => { id = tx.addMember({ type, profile, start: [0, 0, 0], end: [3000, 0, 0] }); }); if (edit) m.change('E', (tx) => edit(tx, id)); return build(m.state).byId.get(id); };
  const f = Pr.holeFaces(Pr.getProfile(profile));
  ok(f.length === faces, at + 'hole faces ' + f.join());
  const plain = make();
  ok(!Nc.ncRefusal(plain) && !Sh.shopRefusal(plain), at + 'plain, it gets an NC file and a shop drawing');
  const drilled = make((tx, id) => tx.addHole(id, { face: f[0], x: 500, y: 0, d: 22 }));
  ok(drilled.holes.length === 1 && !Nc.ncRefusal(drilled) === hole, at + 'NC file with a hole');
  ok(COPE_KINDS.includes(Pr.getProfile(profile).kind) === copes, at + 'copes');
  ok(!Nc.ncRefusal(make((tx, id) => tx.addCut(id, { kind: 'skew', end: 'start', web: 15, flange: 0, back: 0 }))) === skew, at + 'NC file with an end cut at an angle');
}

// end-plates: a slope up to 30°. shear-tabs: up to 60°. Their depth: (rows − 1) × pitch + 2 × the edge
const joint = (type, deg) => {
  const m = model(), a = deg * Math.PI / 180; let c, b;
  m.change('M', (tx) => { c = tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 8000] }); b = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 3000], end: [4000 * Math.cos(a), 0, 3000 + 4000 * Math.sin(a)] }); });
  const id = m.change('C', (tx) => tx.addConnection({ type, beam: b, end: 'start', column: c }));
  return { p: m.state.connections.find((x) => x.id === id).params, parts: build(m.state).parts.filter((x) => x.conn) };
};
for (const [type, last, over] of [['endplate', 29.9, 31], ['sheartab', 59.9, 61]]) {
  ok(joint(type, last).parts.length > 0, `${type}: built at ${last}°`);
  ok(joint(type, over).parts.length === 0, `${type}: refused at ${over}°`);
}
for (const type of ['sheartab', 'clipangle']) {
  const { p, parts } = joint(type, 0), need = (p.rows - 1) * p.pitch + 2 * p.edge;
  ok(need > 0 && parts.some((x) => Math.abs(x.length - need) < 0.01), `${type}: ${need} deep, parts ${parts.map((x) => x.length).join()}`);
}

// splices: the button joins equal profiles only, and the splice stays when one of them is then changed
{
  const m = model(); let a, b;
  m.change('M', (tx) => { a = tx.addMember({ type: 'column', profile: 'W14x90', start: [0, 0, 4000], end: [0, 0, 8000] }); b = tx.addMember({ type: 'column', profile: 'W14x90', start: [0, 0, 0], end: [0, 0, 4000] }); });
  const [j] = Cn.freeSplices(m.state, [a, b]);
  ok(!!j, 'splices: equal profiles are found');
  m.change('P', (tx) => tx.updateMember(b, { profile: 'W14x132' }));
  ok(Cn.freeSplices(m.state, [a, b]).length === 1 && Cn.freeSplices(m.state, [a]).length === 0, 'splices: two sizes are found when both pieces are picked, and not with one');
  m.change('P', (tx) => tx.updateMember(b, { profile: 'W14x90' }));
  m.change('S', (tx) => tx.addConnection({ type: 'splice', a: j.a, aEnd: j.aEnd, b: j.b }));
  const n = build(m.state).parts.length;
  m.change('P', (tx) => tx.updateMember(b, { profile: 'W14x132' }));
  const two = build(m.state);
  ok(m.state.connections.length === 1 && two.parts.length > n && !two.problems.some((x) => x.hard), 'splices: the splice stays and gets its fillers');
}

// sample-model: six part marks, each with an NC file
{
  const sample = sampleModel(), b = build(sample.state || sample), marks = Mk.markParts(b), firsts = new Map(b.parts.map((x) => [marks.partMark.get(x.id), x]));
  ok(firsts.size === 6 && [...firsts.values()].every((x) => !Nc.ncRefusal(x)), 'sample-model: marks ' + [...firsts.keys()].join());
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
