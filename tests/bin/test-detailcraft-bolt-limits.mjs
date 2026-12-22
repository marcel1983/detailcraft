#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-bolt-limits.mjs — bolt spacing and edge distance to AISC 360-22 J3.4, J3.5 and J3.6 (bolt-limits.js), when they are used and
 * when EN 1993-1-8's are (bolt-code.js): the tables, a plate worked by hand, loose bolts, and every kind of connection. DOM-free.
 *   node bin/test-detailcraft-bolt-limits.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), Bc = await load('bolt-code.js'), Bl = await load('bolt-limits.js'), Pd = await load('problems-detailcraft.js'), St = await load('stair.js');
let pass = 0, fail = 0;
const ok = (c, m, more = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + ' ' + more); } };
const near = (a, b, m, tol = 1e-6) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b}`);
const model = (fn) => { const m = new Md.Model(Md.starterState('Limits')), id = {}; m.change('s', (tx) => fn(tx, id)); return { m, id, now: (code, cache) => { const s = JSON.parse(JSON.stringify(m.state)); if (code) s.analysis = { ...s.analysis, design: { ...s.analysis?.design, code } }; return build(s, cache || {}); } }; };
const said = (b) => b.problems.map((p) => p.text).join(' | ');

{   // the tables
  for (const [d, min] of [[1 / 2, 3 / 4], [5 / 8, 7 / 8], [3 / 4, 1], [7 / 8, 9 / 8], [1, 5 / 4], [9 / 8, 3 / 2], [5 / 4, 13 / 8], [3 / 2, 15 / 8]]) { const r = Bc.minEdge(d * 25.4); near(r.min, min * 25.4, 'Table J3.4, ' + d + ' in.'); ok(r.table === 'J3.4', 'from the inch table'); }
  for (const [d, min] of [[12, 18], [16, 22], [20, 26], [22, 28], [24, 30], [27, 34], [30, 38], [36, 46], [42, 52.5], [14, 22]]) { const r = Bc.minEdge(d); near(r.min, min, 'Table J3.4M, M' + d); ok(r.table === 'J3.4M', 'from the metric table'); }
  ok(Bl.edgeMore(20, 22).round === 0 && Bl.edgeMore(20, 24).round === 2 && Bl.edgeMore(24, 30).round === 3 && Bl.edgeMore(27, 35).round === 3, 'Table J3.5M: oversized');
  near(Bl.edgeMore(19.05, 15 / 16 * 25.4).round, 25.4 / 16, 'Table J3.5: 3/4 in. oversized, 1/16'); near(Bl.edgeMore(25.4, 1.25 * 25.4).round, 25.4 / 8, '1 in.: 1/8');
  ok(Bl.edgeMore(20, 22, 4).slot === 3 && Bl.edgeMore(27, 30, 7).slot === 5 && Bl.edgeMore(20, 22, 28).slot === 15 && Bl.edgeMore(20, 22, 18).slot === 10, 'slots: short, long (0.75 d), and a long one under the maximum by half of what it is under');
}
{   // which code
  const s = (code) => ({ analysis: { design: { code } } });
  ok(Bc.boltCode(s('en'), 'A325') === 'en' && Bc.boltCode(s('asce-aisc'), '8.8') === 'aisc', 'the project\'s code goes first');
  ok(['A325', 'A490', 'A307', 'F1554 Gr 36', 'ASTM F3125'].every((g) => Bc.boltCode({}, g) === 'aisc') && ['8.8', '10.9', '4.6', ''].every((g) => Bc.boltCode({}, g) === 'en') && Bc.boltCode({}, 'A325', '8.8') === 'en', 'with none chosen, the bolt\'s grade says');
}
// a loose plate 300 × 200 × 10 on another, M20 bolts by hand: no connection, the bolts and holes placed one by one
const plates = (at, { grade = 'A325', d = 20, hole = 22, t = 10, slot = null, size = [300, 200] } = {}) => {
  const q = model((tx, id) => { for (const [k, z] of [['a', 0], ['b', t]]) id[k] = tx.addMember({ type: 'plate', profile: `PL${t}x${size[1]}`, start: [0, 0, z], end: [size[0], 0, z], position: 'middle' }); });
  const { frame: f } = q.now().byId.get(q.id.a), up = Math.abs(f.v[2]) > 0.9 ? 1 : 0;
  ok(up, 'the plates lie flat', JSON.stringify(f));
  q.m.change('b', (tx) => { for (const [x, y] of at) { for (const k of ['a', 'b']) tx.addHole(q.id[k], { face: 'plate', x, y, d: hole, ...(slot ? { slot } : {}) }); const c = [0, 1, 2].map((i) => f.o[i] + f.x[i] * x + f.u[i] * y); tx.addBolt({ d, length: 45, grade, head: [c[0], c[1], -t], axis: [0, 0, 1] }); } });
  return q;
};
{
  const good = plates([[50, -40], [50, 40], [125, -40], [125, 40], [200, -40], [200, 40], [260, -60], [260, 60]]).now();
  ok(good.bolts.length === 8 && Bl.boltedHoles(good, () => true).length === 16, 'every loose bolt is found in both plates', String(Bl.boltedHoles(good, () => true).length));
  ok(!said(good), 'a plate that keeps the limits: nothing', said(good));
  const one = (at, o) => said(plates(at, o).now());
  ok(/bolts 50 mm apart, center to center, under 2 2\/3 d = 53\.3 mm \(AISC 360-22 Section J3\.4\)/.test(one([[50, -25], [50, 25]])), '50 < 53.3', one([[50, -25], [50, 25]]));
  ok(/bolts 55 mm apart, center to center; 3 d = 60 mm is preferred/.test(one([[50, -27.5], [50, 27.5]])) && !/preferred|under/.test(one([[50, -30], [50, 30]])), '55: over the minimum, under 3 d; 60: nothing', one([[50, -27.5], [50, 27.5]]));
  ok(/center is 25 mm from an edge, under 26 mm \(AISC 360-22 Section J3\.5, Table J3\.4M\)/.test(one([[25, 0]])) && !/under/.test(one([[26, 0]])), '25 < 26; 26 is enough', one([[25, 0]]));
  ok(/center is 15 mm from an edge, less than the bolt's diameter, 20 mm: not without the engineer of record's approval/.test(one([[15, 0]])), 'under one diameter', one([[15, 0]]));
  ok(/center is 25 mm from an edge, under 25\.4 mm \(AISC 360-22 Section J3\.5, Table J3\.4\)/.test(one([[25, 0]], { d: 19.05, hole: 20.6375 })), 'an inch bolt by the inch table', one([[25, 0]], { d: 19.05, hole: 20.6375 }));
  ok(/oversized or slotted hole is 27 mm from an edge, under 28 mm, 2 mm of it for the hole \(AISC 360-22 Section J3\.5, Tables J3\.4M and J3\.5M\)/.test(one([[27, 0]], { hole: 24 })), 'an oversized hole', one([[27, 0]], { hole: 24 }));
  ok(/slotted hole is 27 mm from an edge, under 29 mm, 3 mm/.test(one([[27, 0]], { slot: { run: 4, a: 0 } })) && !/slotted/.test(one([[27, 0]], { slot: { run: 4, a: 90 } })), 'a slot toward the edge, and one along it', one([[27, 0]], { slot: { run: 4, a: 0 } }));
  ok(/apart|between/.test(one([[60, 0], [130, 0]], { slot: { run: 30, a: 0 } })) && /18 mm of steel between two bolt holes, under one bolt diameter, 20 mm \(AISC 360-22 Section J3\.4\)/.test(one([[60, 0], [130, 0]], { slot: { run: 30, a: 0 } })), 'the clear steel between two slots: 70 − 30 − 22 = 18', one([[60, 0], [130, 0]], { slot: { run: 30, a: 0 } }));
  // J3.6: 12 t from the edge, 24 t between the bolts of a row
  ok(/center is 80 mm from the nearest edge, over 72 mm: 12 times the 6 mm thickness, at most 150 mm \(AISC 360-22 Section J3\.6\)/.test(one([[80, 0]], { t: 6 })) && !said(plates([[70, 0], [230, 0]], { t: 12 }).now()), '80 > 12 × 6', one([[80, 0]], { t: 6 }));
  ok(/bolts in a row are 200 mm apart, over 144 mm: 24 times the thinner part's 6 mm, at most 300 mm \(AISC 360-22 Section J3\.6\(a\)\)/.test(one([[50, 0], [250, 0]], { t: 6 })), '200 > 24 × 6', one([[50, 0], [250, 0]], { t: 6 }));
  // the code decides
  const tight = [[15, 0]];
  ok(!/AISC/.test(one(tight, { grade: '8.8' })) && !/AISC/.test(said(plates(tight).now('en'))) && /AISC/.test(said(plates(tight, { grade: '8.8' }).now('asce-aisc'))), 'an 8.8 bolt or an EN project is not held to AISC; an 8.8 bolt in an AISC project is');
  // under EN a loose bolt is measured on the finished part too: 1.2 d0 to an edge, 1.5 d0 in a slot, 2.2 d0 between centers
  const en = (at, o) => one(at, { grade: '8.8', ...o });
  ok(/center is 26 mm from an edge, under 1\.2 d0 = 26\.4 mm \(EN 1993-1-8 Table 3\.3\)/.test(en([[26, 0]])) && !en([[26.4, 0]]), 'EN, a loose bolt: 26 < 26.4', en([[26, 0]]));
  ok(/bolts 48 mm apart, center to center, under 2\.2 d0 = 48\.4 mm \(EN 1993-1-8 Table 3\.3\)/.test(en([[50, -24], [50, 24]])) && !en([[50, -24.2], [50, 24.2]]), 'EN: 48 < 48.4', en([[50, -24], [50, 24]]));
  ok(/center is 32\.5 mm from an edge, under 1\.5 d0 = 33 mm/.test(en([[37.5, 0]], { slot: { run: 10, a: 0 } })) && !en([[37.5, 0]], { slot: { run: 10, a: 90 } }), 'EN: a slot from the middle of its round end', en([[37.5, 0]], { slot: { run: 10, a: 0 } }));
  // the problems list: the sentence is found back, with the value and the limit, and a preference is a note
  const strings = JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')), rows = (at) => { const q = plates(at); return Pd.dcProblems(q.now(), q.m.state, { strings }); };
  const e = rows([[25, 0]]).find((p) => p.code === 'conn.warn.aisc-edge'); ok(e?.severity === 'warning' && e.found.value === 25 && e.req.op === '>=' && e.req.value === 26 && e.about.length === 1, 'the problems list knows it, with the value, the limit and the part', JSON.stringify(e));
  ok(rows([[50, -27.5], [50, 27.5]]).find((p) => p.code === 'conn.warn.aisc-space3')?.severity === 'note', 'a preference is a note');
  ok(rows([[50, 0], [260, 0], [50, 80], [260, 80]].map(([x, y]) => [x, y - 40])).every((p) => p.code !== 'conn.warn.aisc-space-max'), 'bolts 210 apart in 10 mm plates: under 240');
  { const q = plates([[50, 0], [250, 0]], { t: 6 }), far = Pd.dcProblems(q.now(), q.m.state, { strings }).find((p) => p.code === 'conn.warn.aisc-space-max'); ok(far?.severity === 'warning' && far.found.value === 200 && far.req.value === 144, 'a maximum the code sets is a warning, not a preference', JSON.stringify(far)); }
}
{   // every kind of connection: each of its bolts is found in the holes it goes through, and a tight one is told
  const col = (tx, x, profile = 'W14x90') => tx.addMember({ type: 'column', profile, start: [x, 0, 0], end: [x, 0, 6000] }), beam = (tx, o = {}) => tx.addMember({ type: 'beam', profile: 'W16x36', start: [0, 0, 4500], end: [6000, 0, 4500], position: 'top', ...o });
  const onColumn = (type) => (tx, params) => tx.addConnection({ type, beam: beam(tx), end: 'start', column: col(tx, 0), params });
  const kinds = {
    endplate: [onColumn('endplate'), { pitch: 45 }], sheartab: [onColumn('sheartab'), { pitch: 45 }], moment: [onColumn('moment'), { fpFirst: 20 }],
    clipangle: [onColumn('clipangle'), { pitch: 45 }], seat: [(tx, p) => onColumn('clipangle')(tx, { seat: 1, ...p }), { seatEdge: 20, topG: 95, seatG: 95 }],
    baseplate: [(tx, params) => tx.addConnection({ type: 'baseplate', column: col(tx, 0), params }), { width: 330 }],
    splice: [(tx, params) => tx.addConnection({ type: 'splice', a: beam(tx, { end: [3000, 0, 4500] }), aEnd: 'end', b: beam(tx, { start: [3000, 0, 4500] }), params }), { webPitch: 45 }],
    gusset: [(tx, params) => tx.addConnection({ type: 'gusset', brace: tx.addMember({ type: 'brace', profile: 'L4X4X3/8', start: [0, 0, 500], end: [4000, 0, 3000] }), end: 'start', support: col(tx, 0), params }), { bracePitch: 45, pitch: 45 }],
    purlin: [(tx, params) => tx.addConnection({ type: 'purlin', purlin: tx.addMember({ type: 'beam', profile: 'C8x11.5', start: [3000, -2000, 4500], end: [3000, 2000, 4500], position: 'bottom' }), support: beam(tx), params }), { pitch: 30, gauge: 30 }],
  };
  for (const [name, [fn, tight]] of Object.entries(kinds)) {
    const q = model((tx) => fn(tx, {})), b = q.now(), mine = b.bolts.filter((x) => x.conn), holes = Bl.boltedHoles(b, () => true), through = new Map();
    for (const h of holes) through.set(h.bolt, (through.get(h.bolt) || 0) + 1);
    ok(mine.length > 0 && !b.problems.some((x) => x.hard) && mine.every((x) => (through.get(x) || 0) >= (x.kind === 'ANCHORBOLT' ? 1 : 2)), name + ': every bolt is found in the parts it joins', said(b) + ' ' + mine.length + ' ' + JSON.stringify([...through.values()]));
    const t = model((tx) => fn(tx, tight)), aisc = said(t.now('asce-aisc')), en = said(t.now('en'));
    ok(/AISC 360-22 Section J3\.[45]/.test(aisc) && !/EN 1993|·d0/.test(aisc), name + ': told to AISC', aisc);
    ok(!/AISC/.test(en), name + ': an EN project keeps its own', en);
  }
  const cache = new Map(), q = model((tx) => onColumn('endplate')(tx, { pitch: 45 }));   // the code changes: the kept connection does not keep the other code's words
  ok(/AISC/.test(said(q.now('asce-aisc', { cache }))) && /2\.2·d0/.test(said(q.now('en', { cache }))) && !/2\.2·d0/.test(said(q.now('asce-aisc', { cache }))), 'a cached build follows the code');
}
{   // a stair's bolts
  const { now } = model((tx) => tx.addStair({ ...St.STAIR_DEFAULTS, gen: 1, rise: 3000, stringer: 'PL12x250', endCuts: 'floor', x: 0, y: 0, z: 0 })), b = now('asce-aisc'), bolts = b.bolts.filter((x) => x.stair), seen = new Set(Bl.boltedHoles(b, () => true).map((h) => h.bolt));
  ok(bolts.length > 20 && bolts.every((x) => seen.has(x)), 'a stair\'s bolts are looked at too', bolts.length + ' ' + seen.size);
  ok(!/in a row/.test(said(b)), 'from one tread to the next is not a row: no two parts are held by both', said(b));
  ok(!said(now('en')), 'and an ordinary one keeps the EN limits', said(now('en')));
}
{   // many: 400 connections in well under a second
  const { m, now } = model((tx) => { for (let i = 0; i < 200; i++) { const y = i * 3000, c = tx.addMember({ type: 'column', profile: 'W14x90', start: [0, y, 0], end: [0, y, 6000] }), g = tx.addMember({ type: 'beam', profile: 'W16x36', start: [0, y, 4500], end: [6000, y, 4500], position: 'top' }); tx.addConnection({ type: 'endplate', beam: g, end: 'start', column: c }); tx.addConnection({ type: 'baseplate', column: c }); } });
  const b = now(), t0 = performance.now(); Bl.boltLimits(m.state, b); const ms = performance.now() - t0;
  ok(ms < 700, 'looked at in ' + Math.round(ms) + ' ms: ' + b.bolts.length + ' bolts'); if (process.env.SHOW) console.log(Math.round(ms) + ' ms');
}
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
