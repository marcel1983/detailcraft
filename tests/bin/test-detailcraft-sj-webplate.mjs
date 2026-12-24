#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-sj-webplate.mjs — an end plate on the web alone, at columns and at another beam's web, and bent plates for a beam at an angle (conn-webplate.js).
 * Run: node bin/test-detailcraft-sj-webplate.mjs. Exit 0 = pass.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { joints } = await import('../lib/sj-check.mjs');
const X = await joints(load), { ok, same, near, post, girder, said, bad, K, G, Tpl, Drw } = X;
const no = (x, re, name) => { const b = x.build(); ok(re.test(said(b, x.c[0]).join()) && !b.bolts.length && !b.parts.some((q) => q.conn), name, said(b, x.c[0]).join()); };
const says = (x, re, name) => ok(said(x.build(), x.c[0]).some((s) => re.test(s)), name, said(x.build(), x.c[0]).join());

// ---- an end plate on the web ----
const EP = { type: 'endplate' }, W = { epWay: 1, tp: 10, weld: 6, rows: 3 };
for (const start of [true, false]) for (const [rot, deg] of [[0, 90], [0, 270], [0, 0], [90, 90], [30, 120], [30, 30]]) {
  const x = post('W14x90', [[deg, 0, W]], { ...EP, rot, start }), b = x.build(), name = 'plate on the web ' + [rot, deg, start].join(' ');
  bad(b, x.m, name, { bolts: 6, welds: 1 }); same(b.byId.get(x.c[0] + '.plate').attachTo, x.beams[0], name + ': goes with the beam'); near(b.byId.get(x.c[0] + '.plate').length, 226, 1e-6, name + ': as long as its rows');
}
for (const [g, b, dz] of [['W24x76', 'W12x26', 150], ['W24x76', 'W12x26', 0], ['W18x50', 'W18x50', 0], ['W21x62', 'W16x57', 20]]) for (const start of [true, false]) {
  const x = girder(g, b, dz, 'endplate', {}, { start }), r = x.build(), name = 'plate at a girder ' + [g, b, dz, start].join(' '), p = x.m.connection(x.c[0]).params;
  same([p.epWay, p.tp], [1, 10], name + ': on the web to begin with'); bad(r, x.m, name, { bolts: 2 * p.rows, welds: 1 }); ok(!said(r, x.c[0]).length, name + ': nothing to say', said(r, x.c[0]).join());
  same(r.byId.get(x.beams[0]).cuts.filter((q) => q.kind === 'cope').length, dz === 150 ? 0 : g === b ? 2 : 1, name + ': its copes');
}
{ // two beams on one girder, back to back: one set of bolts through both plates
  const x = girder('W24x76', 'W12x26', 0, 'endplate', {}, { far: {} }), b = x.build(), p = x.m.connection(x.c[0]).params; bad(b, x.m, 'two beams, one line of bolts', { bolts: 2 * p.rows, welds: 2 }); near(b.bolts[0].grip, 2 * 10 + 0.44 * 25.4, 0.2, 'the bolts go through both plates and the web');
  no(post('W14x90', [[35, 0, W]], EP), /up to 30/, 'refused past 30 degrees'); no(post('W14x90', [[0, 2500, W]], EP), /slope 30/, 'and on a steep slope'); no(post('W14x90', [[0, 0, { ...W, rows: 5 }]], EP), /Use fewer rows/, 'and longer than the web'); no(post('HSS8X8X3/8', [[0, 0, { ...W, epThru: 0 }]], EP), /right through the tube/, 'and at a tube');
  no(post('W14x90', [[0, 0, { epWay: 0 }]], { ...EP, x: 1 }).m && girder('W24x76', 'W12x26', 0, 'endplate', { epWay: 0 }), /column/, 'an older one at a girder is refused as before');
  says(post('W14x90', [[0, 0, { ...W, gauge: 44 }]], EP), /gauge/i, 'a tight gauge'); says(post('W14x90', [[90, 0, { ...W, width: 120 }]], EP), /from an edge/, 'a narrow plate');
  const y = girder('W24x76', 'W12x26', 0, 'endplate'); y.m.change('no', (tx) => tx.removeConnections(y.c)); same(K.kindOfType('endplate').free(y.m.state, y.beams).length, 1, 'the End plates command finds the end at the girder');
  const z = girder('W24x76', 'W12x26', 0, 'endplate'), plan = Tpl.planUse(z.m.state, Tpl.templateFromConn({ type: 'endplate', params: K.DEFAULTS_OF.endplate }, 'x'), z.c); same(plan.set[0]?.params.epWay, 1, 'a template of a whole end plate goes on the web at a girder', JSON.stringify(plan).slice(0, 200));
  same(Object.keys(post('W14x90', [[0]], EP).m.state.connections[0].params).filter((k) => ['epWay', 'edge', 'ev'].includes(k)), [], 'at a column a new one is as before');
}

// ---- a plate for a beam that slopes, meets its support at an angle, or both: its end is cut on the plate ----
/** The beam's end lies on the plate all over: every corner of its section is on the plate's outer face, and nothing of the beam goes past it. */
function endOnPlate(x, b, name) {
  const beam = b.byId.get(x.beams[0]), pl = b.byId.get(x.c[0] + '.plate'), f = pl.frame, P = beam.profile, end = x.m.connection(x.c[0]).end, half = pl.profile.t / 2, out = Math.sign(G.dot(G.sub(G.toWorld(beam.frame, beam.length / 2, 0, 0, beam.voff || 0), f.o), f.v)); let r = 0;
  for (const u of [-1, 1]) for (const v of [-1, 1]) { const uu = u * P.bf / 2, vv = v * P.d / 2, q = G.toWorld(beam.frame, G.endX(beam, end, uu, vv), uu, vv, beam.voff || 0), d = G.sub(q, f.o); r = Math.max(r, Math.abs(out * G.dot(d, f.v) - half)); if (pl.length > P.d) ok(G.dot(d, f.x) > -0.01 && G.dot(d, f.x) < pl.length + 0.01, name + ': the plate is as tall as the beam there'); }
  near(r, 0, 1e-3, name + ': the beam ends on the plate'); ok(Math.abs(f.x[2]) > 0.99999, name + ': the plate is plumb');
}
for (const start of [true, false]) for (const [deg, rise] of [[15, 0], [-30, 0], [0, 700], [0, -900], [20, 800], [-20, 800], [25, -1200], [110, 600]]) {
  const p = Math.abs(deg % 90) ? { ...W, width: 150, gauge: 80 } : W, x = post('W14x90', [[deg, rise, deg === 110 ? { ...W, width: 150, gauge: 80 } : p, 'W16x31']], { ...EP, start }), b = x.build(), name = 'plate on the web, turned and sloped ' + [deg, rise, start].join(' ');
  bad(b, x.m, name, { bolts: 6, welds: 1 }); endOnPlate(x, b, name);
  const y = post('W14x90', [[deg, rise, { width: 260, tp: 20, rows: 4, pitch: 70, gauge: 120, extTop: 30, extBottom: 30 }, 'W16x40']], { ...EP, start }), c = y.build(), whole = 'plate over the end, turned and sloped ' + [deg, rise, start].join(' ');
  bad(c, y.m, whole, { bolts: 8, welds: 1 }); endOnPlate(y, c, whole); if (rise && deg) ok(/both-|NaN/.test(whole) === false && c.infos.get(y.c[0]).slope > 0 && c.infos.get(y.c[0]).skew > 0, whole + ': says both');
}
for (const [deg, rise] of [[20, 0], [0, 200], [15, 200], [-15, -200]]) { const z = 3000 - 120, m = new X.M.Model(), x = { m, c: [], beams: [] }; m.change('x', (tx) => { const a = deg * Math.PI / 180; x.col = tx.addMember({ type: 'beam', profile: 'W24x76', start: [0, -2500, 3000], end: [0, 2500, 3000], position: 'top' }); x.beams.push(tx.addMember({ type: 'beam', profile: 'W12x26', start: [0, 0, z], end: [3500 * Math.cos(a), 3500 * Math.sin(a), z + rise], position: 'top' })); x.c.push(tx.addConnection(K.newOne(tx.s, { type: 'endplate', beam: x.beams[0], end: 'start', column: x.col }))); }); const b = X.B.build(m.state), name = 'plate at a girder, ' + deg + ' ' + rise; bad(b, m, name); endOnPlate(x, b, name); ok(b.bolts.length > 0, name + ': bolted'); }
no(post('W12x65', [[15, 900, { width: 260, fJoint: 1 }]], EP), /fillets/, 'no grooves both ways');

// ---- a tube column: bolts through it ----
for (const start of [true, false]) for (const [rot, deg, rise, prof] of [[0, 0, 0], [0, 90, 0], [90, 0, 0], [0, 180, 600], [0, 10, 0], [30, 120, 0], [0, 0, 0, 'HSS12X8X3/8'], [0, 90, 0, 'HSS12X8X3/8']]) {
  const x = post(prof || 'HSS8X8X3/8', [[deg, rise, deg % 30 ? { width: 120, gauge: 60 } : {}, 'W12x26']], { ...EP, rot, start }), b = x.build(), name = 'through a tube ' + [prof, rot, deg, rise, start].join(' '), p = x.m.connection(x.c[0]).params, col = b.byId.get(x.col);
  same([p.epWay, p.epThru], [1, 1], name + ': to begin with'); bad(b, x.m, name, { bolts: 2 * p.rows, welds: 1 }); endOnPlate(x, b, name); ok(!said(b, x.c[0]).length, name + ': nothing to say', said(b, x.c[0]).join());
  const n = b.bolts[0].axis, deep = Math.abs(G.dot(n, col.frame.u)) > 0.7 ? col.profile.width : col.profile.depth; near(b.bolts[0].grip, p.tp + deep, 0.01, name + ': both walls'); same(col.holes.length, 2 * p.rows * (Math.abs(G.dot(n, col.frame.u)) > 0.7 ? 1 : 2), name + ': drilled in both walls'); same(JSON.parse(x.m.toJSON()).version, 16, name + ': file version 16');
}
{ const two = (d2, p2 = {}) => post('HSS8X8X3/8', [[0, 0, {}, 'W12x26'], [d2, 0, p2, 'W12x26']], EP), a = two(180), b = a.build(); bad(b, a.m, 'two beams on one tube', { bolts: 6, welds: 2 }); same(b.bolts.filter((q) => q.also).length, 6, 'one set of bolts for both');
  ok(two(90).build().problems.some((q) => /cross/.test(q.text)), 'bolts that cross inside'); ok(!two(90, { ev: 25 }).build().problems.some((q) => /cross/.test(q.text)), 'one plate higher'); says(two(180, { gauge: 90 }), /same bolts|along the web|across/i, 'bolts that do not meet'); no(post('HSS8.625X0.322', [[0, 0, { ...W, epThru: 1 }]], EP), /round tube/, 'not on a round one'); no(post('W14x90', [[0, 0, { ...W, epThru: 1 }]], EP), /rectangular tube/, 'nor on a wide flange'); says(post('HSS8X8X3/8', [[0, 0, { shTight: 3 }]], EP), /pretensioned/, 'snug tight only'); says(post('HSS8X8X3/8', [[0, 0, { width: 200 }]], EP), /flat between/, 'a wide plate');
  const plan = Tpl.planUse(post('HSS8X8X3/8', [[0]], EP).m.state, Tpl.templateFromConn({ type: 'endplate', params: { ...K.DEFAULTS_OF.endplate, ...W } }, 'x'), post('HSS8X8X3/8', [[0]], EP).c); ok(plan, 'a template there'); }

// ---- bent plates ----
const CA = { type: 'clipangle' };
/** Every bolt of a bent plate goes square through it, where the brake puts the hole. */
function formedHoles(b, name) { for (const p of b.parts.filter((q) => q.bends)) for (const h of p.holes) { const w = Drw.holeGeom(p, h); ok(b.bolts.some((q) => { const d = G.sub(w.c, q.head); return Math.abs(G.dot(w.axis, q.axis)) > 0.99999 && G.len(G.sub(d, G.mul(q.axis, G.dot(d, q.axis)))) < 0.05; }), name + ': a hole on the bent plate is in line with its bolt', w.c.map((v) => v.toFixed(2)).join()); } }
for (const start of [true, false]) for (const deg of [8, -15, 22, 30, -40, 45]) for (const p of [{}, { bentCut: 1 }, { sides: 1 }, { sides: 1, bentSide: 1 }, { colJoin: 1 }, { webWeld: 1 }, { colJoin: 2, sides: 1 }]) {
  const x = girder('W24x76', 'W12x26', 150, 'clipangle', p, { deg, start }), b = x.build(), two = p.sides !== 1 ? 2 : 1, name = 'bent plates ' + [deg, start].join(' ') + JSON.stringify(p);
  same(x.m.connection(x.c[0]).params.caSkew, 1, name + ': bent plates to begin with');
  bad(b, x.m, name, { bolts: (p.webWeld ? 0 : 3) + (p.colJoin ? 0 : 3 * two), welds: (p.colJoin ? two : 0) + (p.webWeld ? two : 0) }); formedHoles(b, name);
  const bent = b.parts.filter((q) => q.bends), turn = bent.map((q) => Math.abs(q.bends.list[0].angle)).sort((m, n) => m - n), a = Math.abs(deg); same(bent.length, two, name + ': plates');
  if (two === 2) { near(turn[0], 90 - a, 0.01, name + ': one bent less than square'); near(turn[1], 90 + a, 0.01, name + ': the other more'); }
}
for (const [rot, deg] of [[0, 12], [0, 100], [0, 190], [90, 80], [30, 45], [30, 135]]) { const x = post('W14x90', [[deg]], { ...CA, rot }), b = x.build(); bad(b, x.m, 'bent plates at a column ' + rot + ' ' + deg, { bolts: 9 }); formedHoles(b, 'at a column ' + deg); }
{ const x = girder('W24x76', 'W12x26', 0, 'clipangle', { rows: 2 }, { deg: 25 }), b = x.build(); bad(b, x.m, 'bent plates and a coped beam', { bolts: 6 }); same(b.byId.get(x.beams[0]).cuts.filter((q) => q.kind === 'cope').length, 1, 'its cope'); }
{ const x = girder('W24x76', 'W12x26', 150, 'clipangle', { webCols: 2 }, { deg: 25 }); bad(x.build(), x.m, 'two columns of bolts on bent plates', { bolts: 12 }); formedHoles(x.build(), 'two columns');
  no(girder('W24x76', 'W12x26', 150, 'clipangle', { caSkew: 1 }, { deg: 50 }), /up to 45/, 'refused past 45°'); no(girder('W24x76', 'W12x26', 150, 'clipangle', { caSkew: 0 }, { deg: 20 }), /square to the support/, 'and rolled angles at an angle, as before');
  same(girder('W24x76', 'W12x26', 150, 'clipangle').m.state.connections[0].params.caSkew, undefined, 'square: angles, as before');
  says(girder('W24x76', 'W12x26', 150, 'clipangle', { bentR: 5 }, { deg: 20 }), /bent cold/, 'a sharp bend'); says(girder('W24x76', 'W12x26', 150, 'clipangle', { gCol: 40 }, { deg: 20 }), /starts to bend/, 'a bolt in the bend'); says(girder('W24x76', 'W12x26', 150, 'clipangle', { gWeb: 60 }, { deg: 40 }), /Beam: a bolt hole/, 'bolts at the beam\'s end');
  const y = girder('W24x76', 'W12x26', 150, 'clipangle', {}, { deg: 20 }), plan = Tpl.planUse(y.m.state, Tpl.templateFromConn({ type: 'clipangle', params: K.DEFAULTS_OF.clipangle }, 'x'), y.c); same(plan.set[0]?.params.caSkew, 1, 'a template of angles is bent there');
}
await X.rounds('plates on the web', () => girder('W24x76', 'W12x26', 0, 'endplate', {}, { far: {} }));
await X.rounds('a plate both ways', () => post('W14x90', [[20, 800, { ...W, width: 150, gauge: 80 }, 'W16x31']], EP));
await X.rounds('a whole plate both ways', () => post('W14x90', [[20, 800, { width: 260, tp: 20, rows: 4, pitch: 70, gauge: 120 }, 'W16x40']], EP));
await X.rounds('through a tube', () => post('HSS8X8X3/8', [[0, 0, {}, 'W12x26'], [180, 0, {}, 'W12x26']], EP));
await X.rounds('bent plates', () => girder('W24x76', 'W12x26', 150, 'clipangle', {}, { deg: 25 }));
await X.rounds('bent plate welded', () => girder('W24x76', 'W12x26', 0, 'clipangle', { sides: 1, colJoin: 2, bentCut: 1, rows: 2 }, { deg: -35 }));
X.end();
