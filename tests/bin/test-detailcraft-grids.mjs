#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-grids.mjs — turned, skewed and radial grids beside the first one (dev/grids.js): their lines and crossings, what is refused,
 * the file, undo, their levels, the names of the lines and of the places.
 *   node bin/test-detailcraft-grids.mjs [--verbose]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const VERBOSE = process.argv.includes('--verbose');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const G = await load('grids.js'), Md = await load('model.js'), P = await load('site-places.js');
const { sampleModel } = await load('sample.js');

let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (extra ? ' — ' + extra : '')); } };
const throws = (fn, re) => { try { fn(); return false; } catch (e) { return re ? re.test(e.message) : true; } };
const near = (a, b, tol = 0.01) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= tol);
const section = (s) => console.log('\n' + s);
const row = (labels, at) => labels.map((label, i) => ({ label, at: at[i] }));
const wing = () => ({ name: 'W', kind: 'rect', at: [20000, 5000], turn: 30, cross: 90, x: row(['11', '12', '13'], [0, 6000, 12000]), y: row(['P', 'Q'], [0, 8000]) });
const tank = () => ({ name: 'R', kind: 'radial', at: [-20000, 0], turn: 0, x: row(['R1', 'R2', 'R3', 'R4'], [0, 90, 180, 270]), y: row(['T', 'U'], [3000, 6000]) });

section('a turned and a skewed grid');
{
  const m = sampleModel(), before = m.toJSON(), n0 = Md.nodes(m.state).length;
  const id = m.change('grid', (tx) => tx.putGrid(wing()));
  const s = m.state, W = G.gridsOf(s)[1], c = Math.cos(Math.PI / 6), q = 0.5;
  ok(/^a\d+$/.test(s.moreGrids[0].id) && W.id === s.moreGrids[0].id, 'it has an id of its own letter');
  ok(near(G.gridPoint(W, 6000, 8000), [20000 + 6000 * c - 8000 * q, 5000 + 6000 * q + 8000 * c]), 'a crossing is turned about the grid\'s zero');
  ok(near(G.gridLocal(W, G.gridPoint(W, 1234, -567)), [1234, -567]), 'and back');
  const L = G.lineByKey(s, W.id + ':x:12');
  ok(L.kind === 'line' && near(L.d, [-q, c]) && near(L.a, G.gridPoint(W, 6000, 0)) && near(L.b, G.gridPoint(W, 6000, 8000)), 'a numbered line runs from the first letter to the last');
  ok(G.lineByKey(s, 'x:1').grid === '' && G.lineByKey(s, 'y:A').d[0] === 1 && G.lineByKey(s, 'a99:x:1') === null && G.lineByKey(s, 'x:zz') === null, 'the lines of the first grid keep their keys; an unknown one is none');
  ok(Md.nodes(s).length === n0 + 3 * 2 * s.levels.length && Md.nodes(s).filter((n) => n.grid).length === 6 * s.levels.length, 'its crossings are places on every level');
  const p = Md.pointAt(s, 'Q', '12', s.levels[1].name);
  ok(p && near(p.slice(0, 2), G.gridPoint(W, 6000, 8000)) && /^Q\/12 /.test(Md.nodeName(s, p)), 'and are found and named by their labels', JSON.stringify(p) + Md.nodeName(s, p));
  ok(JSON.parse(m.toJSON()).version === Md.VERSION_GRIDS, 'the file says the version that knows them');
  const back = new Md.Model(); back.load(m.toJSON());
  ok(JSON.stringify(back.state.moreGrids) === JSON.stringify(s.moreGrids), 'and keeps them');
  ok(m.undo() && m.toJSON() === before && !('moreGrids' in m.state), 'one undo step takes it out, and the file is the one it was');
  const k = G.cleanGrid({ ...wing(), turn: 0, cross: 60, at: [0, 0] }).grid, K = { ...k, id: 'a1', pre: '' };
  ok(near(G.gridPoint(K, 0, 1000), [500, 866.025]) && near(G.gridPoint(K, 1000, 0), [1000, 0]) && near(G.gridLocal(K, [500, 866.025]), [0, 1000]), 'a skewed one measures along its lines');
  void id;
}
section('a radial grid');
{
  const m = sampleModel(); m.change('grid', (tx) => tx.putGrid(tank()));
  const s = m.state, R = G.gridsOf(s)[1], lines = G.linesOf(R);
  ok(near(G.gridPoint(R, 90, 3000), [-20000, 3000]) && near(G.gridLocal(R, [-20000, -3000]), [270, 3000]) && near(G.gridLocal(R, [-17000, -1]), [-0.0191, 3000], 0.001), 'rays by degrees, rings by radius; a little before the first ray reads as that');
  ok(lines.filter((l) => l.kind === 'arc').length === 2 && lines.filter((l) => l.kind === 'arc').every((l) => l.full) && lines.find((l) => l.label === 'R2').ray, 'four rays at 90 have whole rings');
  const half = { ...R, x: row(['1', '2', '3'], [0, 30, 60]) };
  ok(G.linesOf(half).filter((l) => l.kind === 'arc').every((l) => !l.full), 'three at 30 have arcs');
  ok(G.straightLines(s).filter((l) => l.grid === R.id).length === 4, 'a ring has no elevation of its own');
}
section('what is refused, and what a file may bring');
{
  const why = (x, levels) => G.cleanGrid(x, levels).why || 'taken';
  ok(why(null) === 'shape' && why({ ...wing(), kind: 'x' }) === 'shape' && why({ ...wing(), name: ' ' }) === 'name' && why({ ...wing(), at: [0] }) === 'zero' && why({ ...wing(), at: [0, 1e9] }) === 'zero' && why({ ...wing(), turn: 'x' }) === 'turn', 'shape, name, zero and angle');
  ok(why({ ...wing(), cross: 10 }) === 'cross' && why({ ...wing(), cross: 170 }) === 'cross' && why({ ...wing(), cross: 20 }) === 'taken', 'lines nearly in one direction');
  ok(why({ ...wing(), x: [] }) === 'empty' && why({ ...wing(), x: row(['1', '1'], [0, 1]) }) === 'twice' && why({ ...wing(), x: row(['1', '2'], [0, 0]) }) === 'same' && why({ ...wing(), x: Array.from({ length: 61 }, (_, i) => ({ label: 'x' + i, at: i * 100 })) }) === 'many', 'no lines, a label twice, two in one place, too many');
  ok(why({ ...tank(), x: row(['1', '2'], [0, 360]) }) === 'round' && why({ ...tank(), y: row(['T'], [0]) }) === 'ring', 'rays that meet again; a ring of no size');
  ok(why({ ...wing(), levels: ['nowhere'] }, ['Base']) === 'levels' && why({ ...wing(), levels: [] }, ['Base']) === 'levels', 'a level there is not');
  const m = sampleModel(); m.change('g', (tx) => tx.putGrid(wing()));
  ok(throws(() => m.change('g', (tx) => tx.putGrid({ ...tank(), name: 'w' })), /already a grid called w/) && m.state.moreGrids.length === 1, 'two grids of one name');
  const j = JSON.parse(m.toJSON()); j.moreGrids = [{ id: '<b>', ...wing(), name: 'A\u0000<i>\n1' }, wing(), wing(), 7, { kind: 'rect' }]; j.gridLevels = ['nowhere'];
  const b = new Md.Model(), r = b.load(JSON.stringify(j));
  ok(b.state.moreGrids.length === 2 && b.state.moreGrids[0].name === 'A <i> 1' && /^a\d+$/.test(b.state.moreGrids[0].id) && !b.state.gridLevels && r.warnings.some((w) => /further grids/.test(w)), 'a bad file: what cannot be used is left out, with a warning', r.warnings.join('|'));
  j.moreGrids = Array.from({ length: 30 }, (_, i) => ({ ...wing(), name: 'G' + i })); b.load(JSON.stringify(j));
  ok(b.state.moreGrids.length === G.GRID_MOST.grids, 'and no more than there may be');
}
section('levels');
{
  const m = sampleModel(), names = m.state.levels.map((l) => l.name);
  m.change('g', (tx) => { tx.putGrid({ ...wing(), levels: [names[1]] }); tx.setGridLevels([names[0]]); });
  ok(Md.nodes(m.state).every((n) => (n.grid ? n.level === names[1] : n.level === names[0])), 'each grid stands on its own levels');
  m.change('l', (tx) => tx.setLevels(m.state.levels.map((l) => ({ ...l, name: l.name + ' new' }))));
  ok(m.state.moreGrids[0].levels[0] === names[1] + ' new' && m.state.gridLevels[0] === names[0] + ' new', 'a level that is named anew keeps its grids');
  ok(throws(() => m.change('l', (tx) => tx.setLevels(m.state.levels.filter((l) => l.name !== names[1] + ' new'))), /Grid W stands only on/) && m.state.levels.length === names.length, 'the last level of a grid is not taken away without a word');
  m.change('g', (tx) => tx.setGridLevels(names.map((n) => n + ' new')));
  ok(!('gridLevels' in m.state), 'on all of them: nothing is kept');
}
section('names of lines and places');
{
  const m = sampleModel(), s0 = m.state;
  m.change('g', (tx) => { tx.putGrid(wing()); tx.putGrid({ ...wing(), name: 'E', at: [60000, 0], x: row(['1', '2'], [0, 5000]), y: row(['S', 'T'], [0, 5000]) }); tx.putGrid(tank()); });
  const [, W, E, R] = G.gridsOf(m.state);
  ok(W.pre === '' && E.pre === 'E-' && R.pre === '', 'a grid whose label another has already says its name before its lines', [W.pre, E.pre, R.pre].join('|'));
  const at = (g, a, b, z = 0) => [...G.gridPoint(g, a, b), z];
  ok(P.placeOf(m.state, at(E, 0, 5000), at(E, 0, 5000, 4000)) === 'E-T/E-1', 'a column there', P.placeOf(m.state, at(E, 0, 5000), at(E, 0, 5000, 4000)));
  ok(P.placeOf(m.state, at(W, 0, 8000, 4000), at(W, 6000, 8000, 4000)) === 'Q/11–12', 'a beam along a turned line', P.placeOf(m.state, at(W, 0, 8000, 4000), at(W, 6000, 8000, 4000)));
  ok(P.placeOf(m.state, at(W, 3000, 8000, 0), at(W, 3000, 8000, 4000)) === 'Q/11+3000', 'a post between two', P.placeOf(m.state, at(W, 3000, 8000, 0), at(W, 3000, 8000, 4000)));
  const place = (a, b) => P.placeOf(m.state, a, b);
  ok(place(at(R, 90, 3000), at(R, 90, 3000, 4000)) === 'T/R2' && place(at(R, 90, 3000), at(R, 90, 6000)) === 'T–U/R2' && place(at(R, 0, 6000), at(R, 90, 6000)) === 'U/R1–R2', 'a post, a beam along a ray and one between two rays', [place(at(R, 90, 3000), at(R, 90, 3000, 4000)), place(at(R, 90, 3000), at(R, 90, 6000)), place(at(R, 0, 6000), at(R, 90, 6000))].join(' | '));
  ok(place([-20000, 0, 0], [-20000, 0, 4000]) === 'center of R', 'the post in the middle');
  const same = s0.members.every((x) => P.placeOf(m.state, x.start, x.end) === P.placeName(x.start, x.end, s0.grids));
  ok(same, 'the pieces of the first grid keep the places they had');
}
section('a column on a turned crossing');
{
  const m = sampleModel(); let r; m.change('g', (tx) => { tx.putGrid(wing()); tx.putGrid(tank()); }); const s = m.state;
  const W = G.gridsOf(s).find((g) => g.name === 'W'), R = G.gridsOf(s).find((g) => g.name === 'R');
  r = G.gridTurnAt(s, [...G.gridPoint(W, 6000, 8000), 0]); ok(r?.name === 'W' && r.turn === 30, 'turned as the wing', JSON.stringify(r));
  r = G.gridTurnAt(s, [...G.gridPoint(R, 270, 6000), 0]); ok(r?.name === 'R' && r.turn === -90, 'on a ray, as the ray', JSON.stringify(r));
  ok(G.gridTurnAt(s, [0, 0, 0]) === null && G.gridTurnAt(s, [...G.gridPoint(W, 6100, 8000), 0]) === null, 'not on the first grid, not off a crossing');
}
section('what is typed');
{
  ok(G.rowOf('1 2,3 4', '6000 2x4500', 'x').map((g) => g.at).join() === '0,6000,10500,15000', 'spacings, and several of one');
  ok(throws(() => G.rowOf('1 2', '0', 'x'), /over 0/) && throws(() => G.rowOf('1 2 3', '6000', 'x'), /\(2\)/) && throws(() => G.rowOf('', '', 'x')), 'zero, too few, none');
  ok(G.ringsOf('A B', '2000 5000')[1].at === 5000 && throws(() => G.ringsOf('A B', '5000 2000'), /smallest/) && throws(() => G.ringsOf('A B', '5000'), /\(2\)/), 'radii');
  ok(G.raysOf('1 2 3', '2x30').map((g) => g.at).join() === '0,30,60' && throws(() => G.raysOf('1 2', '400')), 'angles');
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
