#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-weld-sides.mjs — a weld said to be on both sides has the symbol of one on both sides.
 *
 *   node bin/test-detailcraft-weld-sides.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), { weldLook } = await load('drawings.js');
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); } };
{
  const m = new Md.Model(Md.starterState('Plate'));
  m.change('set', (tx) => {
    const col = tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 4000] }), id = tx.addMember({ type: 'plate', profile: 'PL12x120', position: 'middle', start: [-140, 64, 2000], end: [140, 64, 2000], rotation: 0 });
    tx.setAttach([id], col, 6);
  });
  const w = build(m.state).welds;
  ok(w.length === 1 && weldLook(w[0]).both === true, 'a plate welded on by hand: a symbol on both sides', JSON.stringify(w));
  ok(Math.round(w[0].length) === 280, 'its length as it was', String(w[0].length));
}
{   // every weld whose words say both sides is marked so where it is made
  const strings = JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')), src = ['build.js', 'connections.js', 'stair.js'].flatMap((f) => fs.readFileSync(path.join(APP, f), 'utf8').split('\n').map((s, i) => [f + ':' + (i + 1), s]));
  const said = Object.keys(strings).filter((k) => /^(conn|build|stair)\.weld\./.test(k) && /both sides/i.test(strings[k])), bad = src.filter(([, s]) => /welds\.(push|unshift)|\.\.\.f,/.test(s) && said.some((k) => s.includes("t('" + k + "')")) && !/both: true/.test(s));
  ok(said.length >= 6, 'the words are found', said.join()); ok(bad.length === 0, 'none left with one side only', bad.map((b) => b[0]).join());
}
console.log(`weld sides: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
