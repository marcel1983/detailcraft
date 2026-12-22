#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-conn-shape.mjs — what buildShearTab and columnStiffeners (app/connections.js) take and give back. Other kinds of connection are made
 * with them, so their arguments and the fields of what they return stay as they are here: add a field if you must (and add it here), never rename, move or drop one.
 * Run: node bin/test-detailcraft-conn-shape.mjs. Exit 0 = pass.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const [C, G, P] = await Promise.all(['connections.js', 'geom.js', 'profiles.js'].map(load));
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra ? ': ' + extra : '')); } };
const same = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), name, JSON.stringify(a) + ' is not ' + JSON.stringify(b));
const near = (a, b, name) => ok(Math.abs(a - b) < 1e-6, name, a + ' is not ' + b);

/** What a value is made of: numbers, texts and flags by their type, a point as 'point', a list by its first item. */
const shape = (v) => (Array.isArray(v) ? (v.length === 3 && v.every((x) => typeof x === 'number') ? 'point' : v.length ? [shape(v[0])] : []) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, shape(v[k])])) : typeof v);
/** A member as build.js hands it to a generator. */
const draft = (id, profileName, start, end, more = {}) => {
  const m = { id, type: 'beam', profile: profileName, start, end, rotation: 0, position: 'middle', holes: [], cuts: [], ...more }, profile = P.getProfile(profileName, []);
  return { m, profile, frame: G.frame(start, end, m.rotation), voff: G.voffFor(m.position, profile.depth) };
};
const column = (more) => draft('c', 'W14x68', [0, 0, 0], [0, 0, 6000], { type: 'column', ...more });
const beam = (more = {}, end = [5000, 0, 4000]) => draft('b', 'W16x36', [0, 0, 4000], end, { position: 'top', ...more });
const tab = (params = {}, B = beam(), K = column()) => C.buildShearTab({ id: 'j', type: 'sheartab', beam: 'b', end: 'start', column: 'c', params: { ...C.SHEARTAB_DEFAULTS, ...params } }, { parts: new Map([['b', B], ['c', K]]) });

// ---- buildShearTab(conn, { parts }) ----
const PLATE = { attachTo: 'string', end: 'point', key: 'string', material: 'string', position: 'string', profileName: 'string', role: 'string', rotation: 'number', start: 'point' };
const RESULT = {
  bolts: [{ axis: 'point', conn: 'string', d: 'number', grade: 'string', grip: 'number', head: 'point', kind: 'string', length: 'number' }],
  holes: [{ d: 'number', face: 'string', target: 'string', world: 'point' }],
  info: { face: 'string', skew: 'number', slope: 'number' }, plates: [PLATE], problems: [],
  setbacks: [{ by: 'number', end: 'string', member: 'string' }],
  welds: [{ between: ['string'], both: 'boolean', conn: 'string', kind: 'string', length: 'number', size: 'number', where: 'string', whereKey: 'string' }],
};
{
  ok(C.buildShearTab.length === 2, 'buildShearTab(conn, ctx)');
  const r = tab(), p = C.SHEARTAB_DEFAULTS;
  same(shape(r), RESULT, 'a square tab on a flange');
  same([r.plates.length, r.holes.length, r.bolts.length, r.welds.length], [1, 2 * p.rows, p.rows, 1], 'one plate, a bolt a row, a hole for each in the beam and in the plate');
  same([r.plates[0].key, r.plates[0].attachTo, r.setbacks[0].member, r.setbacks[0].end, r.welds[0].between, r.info.face], ['j.plate', 'c', 'b', 'start', ['c', 'j.plate'], 'flange'], 'the plate is j.plate, on the column; the beam is cut back');
  same([...new Set(r.holes.map((h) => h.target + ' ' + h.face))], ['b web', 'j.plate plate'], 'the beam\'s hole first, then the plate\'s');
  near(r.setbacks[0].by, column().profile.d / 2 + p.gap, 'cut back clear of the flange by the gap');
  const L = (p.rows - 1) * p.pitch + 2 * p.edge; near(Math.hypot(...r.plates[0].end.map((v, i) => v - r.plates[0].start[i])), L, 'as long as its bolts need'); near(r.welds[0].length, 2 * L, 'its weld counts both sides');
  same(shape(tab({ slot: 32 })).holes, RESULT.holes, 'slotted, the beam\'s holes are round'); same(shape(tab({ slot: 32 }).holes[1]), { d: 'number', face: 'string', slot: { dir: 'point', run: 'number' }, target: 'string', world: 'point' }, 'and the plate\'s have a slot');
  const s = tab({ out: 1, baseH: 300 }, beam(), column({ rotation: 90 })); ok(s.info.face === 'web', 'turned, the tab is on the web'); same(shape(s.plates[0]), { ...Object.fromEntries(Object.entries({ ...PLATE, outline: { pts: ['point'] } }).sort()) }, 'a shaped plate has an outline');
  const g = tab({ girder: 1 }, draft('b', 'W14x22', [0, 0, 4000], [4000, 0, 4000], { position: 'top' }), draft('c', 'W21x50', [0, -2500, 4000], [0, 2500, 4000], { position: 'top' }));
  same(shape(g), { ...Object.fromEntries(Object.entries({ ...RESULT, cuts: [{ depth: 'number', end: 'string', kind: 'string', length: 'number', member: 'string', side: 'string' }], info: { ...RESULT.info, girder: 'string' } }).sort()), problems: shape(g.problems), info: { face: 'string', girder: 'string', skew: 'number', slope: 'number' } }, 'at a girder: copes and what was done');
  const no = tab({}, beam({}, [200, 5000, 4000])), gone = C.buildShearTab({ id: 'j', beam: 'x', column: 'c', end: 'start', params: {} }, { parts: new Map() });
  ok([no, gone].every((x) => x && (x.plates || JSON.stringify(Object.keys(x)) === '["problems"]') && x.problems.every((q) => typeof q === 'string')) && !gone.plates, 'refused: only problems, as texts');
  const B = beam(), K = column(), was = JSON.stringify([B, K]); tab({ plumb: 1 }, B, K); ok(JSON.stringify([B, K]) === was, 'what it is given is not changed');
}

// ---- columnStiffeners(conn, p, B, C, beamTop, problems) ----
{
  ok(C.columnStiffeners.length === 6, 'columnStiffeners(conn, p, B, C, beamTop, problems)');
  const K = column(), B = draft('b', 'W16x36', [0, 0, 4000], [0, 5000, 4000], { position: 'top' }), p = { ...C.ENDPLATE_DEFAULTS, cstSides: 2 }, problems = [], r = C.columnStiffeners({ id: 'j', column: 'c' }, p, B, K, 4000, problems);
  same(shape(r), { plates: [Object.fromEntries(Object.entries({ ...PLATE, outline: { pts: [['number']] } }).sort())], welds: RESULT.welds }, 'plates and welds, no more');
  same(r.plates.map((x) => x.key), ['j.cs1', 'j.cs2', 'j.cs3', 'j.cs4'], 'cs1 and cs2 at the top flange, cs3 and cs4 at the bottom one');
  ok(r.plates.every((x) => x.attachTo === 'c') && r.welds.length === 4 && r.welds.every((w, i) => w.between.join() === 'c,' + r.plates[i].key) && !problems.length, 'on the column, a weld row each');
  const b = B.profile; near(r.plates[0].start[2], 4000 - b.tf / 2, 'at the middle of the top flange'); near(r.plates[2].start[2], 4000 - b.d + b.tf / 2, 'and of the bottom one');
  same(C.columnStiffeners({ id: 'j', column: 'c' }, { ...p, cstSides: 1 }, B, K, 4000, []).plates.map((x) => x.key), ['j.cs1', 'j.cs3'], 'one side: the odd ones');
  ok(!('outline' in C.columnStiffeners({ id: 'j', column: 'c' }, { ...p, cstClip: 0 }, B, K, 4000, []).plates[0]), 'no clip, no outline');
  const list = [], off = C.columnStiffeners({ id: 'j', column: 'c' }, { ...p, cstWidth: 999 }, B, K, 9000, list);
  ok(list.length === 3 && list.every((q) => typeof q === 'string') && !off.plates.length && Array.isArray(off.welds), 'what does not fit is told in the list it is given');
}
console.log(`conn-shape: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
