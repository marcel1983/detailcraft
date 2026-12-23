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
  no(post('W14x90', [[20, 0, W]], EP), /square to its support/, 'refused at an angle'); no(post('W14x90', [[0, 500, W]], EP), /level beam/, 'and on a slope'); no(post('W14x90', [[0, 0, { ...W, rows: 5 }]], EP), /Use fewer rows/, 'and longer than the web'); no(post('HSS8X8X3/8', [[0, 0, W]], EP), /I-shapes/, 'and at a tube');
  no(post('W14x90', [[0, 0, { epWay: 0 }]], { ...EP, x: 1 }).m && girder('W24x76', 'W12x26', 0, 'endplate', { epWay: 0 }), /column/, 'an older one at a girder is refused as before');
  says(post('W14x90', [[0, 0, { ...W, gauge: 44 }]], EP), /gauge/i, 'a tight gauge'); says(post('W14x90', [[90, 0, { ...W, width: 120 }]], EP), /from an edge/, 'a narrow plate');
  const y = girder('W24x76', 'W12x26', 0, 'endplate'); y.m.change('no', (tx) => tx.removeConnections(y.c)); same(K.kindOfType('endplate').free(y.m.state, y.beams).length, 1, 'the End plates command finds the end at the girder');
  const z = girder('W24x76', 'W12x26', 0, 'endplate'), plan = Tpl.planUse(z.m.state, Tpl.templateFromConn({ type: 'endplate', params: K.DEFAULTS_OF.endplate }, 'x'), z.c); same(plan.set[0]?.params.epWay, 1, 'a template of a whole end plate goes on the web at a girder', JSON.stringify(plan).slice(0, 200));
  same(Object.keys(post('W14x90', [[0]], EP).m.state.connections[0].params).filter((k) => ['epWay', 'edge', 'ev'].includes(k)), [], 'at a column a new one is as before');
}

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
await X.rounds('bent plates', () => girder('W24x76', 'W12x26', 150, 'clipangle', {}, { deg: 25 }));
await X.rounds('bent plate welded', () => girder('W24x76', 'W12x26', 0, 'clipangle', { sides: 1, colJoin: 2, bentCut: 1, rows: 2 }, { deg: -35 }));
X.end();
