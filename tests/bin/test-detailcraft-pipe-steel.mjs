#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-pipe-steel.mjs — the steel a tube is checked with when its material is not a tube steel. No browser, invented models only.
 *   node bin/test-detailcraft-pipe-steel.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const { init } = await load('i18n.js');
init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const AN = await load('analysis.js');
const FD = await load('frame/frame-design.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
/** Each block on its own: one that throws is one failure, the others still run. */
const part = async (name, fn) => { try { await fn(); } catch (e) { fail++; console.log(`FAIL ${name} threw: ${e.stack.split('\n').slice(0, 2).join(' | ')}`); } };

const mem = (id, type, profile, start, end, o = {}) => ({ id, name: id, type, profile, start, end, rotation: 0, material: 'A992', ...o });
const st = (members, o = {}) => ({ name: 't', members, connections: [], profiles: [], plates: [], ...o });
/** One dead case (no own weight) with these loads: 1.0 D for strength and for service. */
const only = (loads, o = {}) => AN.cleanAnalysis({ ...AN.ANALYSIS_DEFAULTS(), cases: [{ id: 'D', name: 'Dead', kind: 'dead', selfWeight: 0, loads }], combos: [{ id: 'S', name: 'S', limit: 'strength', factors: [{ case: 'D', f: 1 }] }, { id: 'V', name: 'V', limit: 'service', factors: [{ case: 'D', f: 1 }] }], ...o });
const US = { code: 'asce-aisc', grade: 'A992' }, PINS = { bases: 'pinned', beamEnds: 'pinned' };
/** A bay 4 m wide and 3 m high with one brace, 300 kN across at the top: the brace takes 300 / 0.8 = 375 kN, pulled or pushed. */
function brace(profile, material, way, design = US) {
  const bay = [mem('a', 'column', 'W12X50', [0, 0, 0], [0, 0, 3000]), mem('b', 'column', 'W12X50', [4000, 0, 0], [4000, 0, 3000]), mem('g', 'beam', 'W12X50', [0, 0, 3000], [4000, 0, 3000])];
  // the columns are held out of the plane at the top
  const supports = [0, 4000].map((x) => ({ at: [x, 0, 3000], fix: [0, 1, 0, 0, 0, 0].map(Boolean) }));
  const r = AN.analyse(st([...bay, mem('d', 'brace', profile, [0, 0, 0], [4000, 0, 3000], { material })]), only([{ type: 'node', at: [0, 0, 3000], F: [way * 300e3, 0, 0, 0, 0, 0] }], { ...PINS, supports }));
  return FD.checkFrame(r.frame.model, r.sol, design).members.find((m) => m.id === 'd');
}
/** A53 Gr B: 35 ksi, 240 MPa as AISC rounds it. */
const a53 = (m) => Math.abs(m.fy - 240) < 2;
const row = (m, id) => m.sets[0].checks.find((c) => c.id === id);

await part('the steel of a tube whose material is not a tube steel', () => {
  // Pipe4STD: A 2.96 in2 = 1910 mm2 (design wall). A column starts in A992, 345 MPa; pipe is A53 Gr B: 0.9 * 240 * 1910 = 412 kN: 375 / 412 = 0.91, not 0.63
  const m = brace('Pipe4STD', 'A992', 1), asked = (mat, design, sec = 'Pipe4STD') => brace(sec, mat, 1, design || US);
  ok(a53(m) && m.grade === 'A53 Gr B', 'a Pipe in A992 is checked as A53 Gr B: ' + m.grade + ' ' + m.fy); near(m.util, 0.91, 0.01, 'pulled');
  const said = asked('A53 Gr B'); ok(a53(said) && said.fy === m.fy, 'one that says A53 Gr B has the same numbers'); ok(a53(asked('A36')), 'A36 is stronger than A53 too');
  ok(asked('A500 Gr C').fy === 315, 'a Pipe that names a tube steel keeps it');
  ok(a53(asked('Steel', { code: 'asce-aisc', grade: 'A500 Gr C' })), 'the grade of the project says nothing about a Pipe');
  ok(a53(asked('A992', { ...US, overrides: { d: { grade: 'A913 Gr 65' } } })), 'nor does a steel no pipe is made of, given to the member');
  const hss = asked('A992', US, 'HSS6.625X0.280'); ok(hss.fy === 315 && hss.grade === 'A500 Gr C', 'a round HSS in A992: ' + hss.grade + ' ' + hss.fy);
  ok(asked('A913 Gr 65', US, 'HSS6X6X1/4').fy === 345 && asked('A36', US, 'HSS6X6X1/4').fy === 250, 'a square one: never more than A500 Gr C, and no more than what is named');
  const en = asked('Steel', { code: 'en', grade: 'S355' }); ok(en.status === 'not-checked' && en.why === 'grade-other', 'to EN 1993 a Pipe of no named steel has no figure: ' + en.status);
});

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
