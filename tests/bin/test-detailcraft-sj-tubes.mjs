#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-sj-tubes.mjs — beams at tube columns (conn-shear.js, and buildShearTab and buildClipAngles of connections.js): a shear tab on the wall, a plate through
 * the tube, one plate for two beams, clip angles; two columns of bolts, extended tabs, seats at a girder. Joints at several angles, mirrored and turned; nothing overlaps, holes in line.
 * Run: node bin/test-detailcraft-sj-tubes.mjs. Exit 0 = pass.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { joints } = await import('../lib/sj-check.mjs');
const X = await joints(load), { ok, same, near, post, M, B, G, K, said, bad, T, Tpl, Q, Tr, Ed, Clip } = X;
const Sh = await load('conn-shear.js');

const TUBES = ['HSS8X8X3/8', 'HSS6X4X1/4', 'HSS8.625X0.322'];

// ---- a tab on the wall ----
for (const tube of TUBES) for (const start of [true, false]) for (const rot of [0, 90, 37]) {
  const round = /X.*X/.test(tube) ? false : true;
  for (const deg of rot === 37 && !round ? [37, 127, 217] : [0, 90, 180, 270, ...(round ? [33] : [])]) {
    const x = post(tube, [[deg, 0]], { rot, start }), b = x.build(), name = [tube, rot, deg, start ? 'start' : 'end'].join(' ');
    same(x.m.connection(x.c[0]).params.tubeWay, 1, name + ': on the wall to begin with');
    bad(b, x.m, name, { welds: 1, bolts: 3 });
  }
}
{ // skewed, sloped and both, on a big square tube
  for (const [deg, rise] of [[12, 0], [-14, 0], [0, 900], [0, -900], [10, 500]]) for (const flip of [0, 1]) { const x = post('HSS8X8X3/8', [[deg, rise, { flip, plumb: rise ? 1 : 0 }]]); bad(x.build(), x.m, 'skew ' + deg + ' slope ' + rise + ' ' + flip, { welds: 1, bolts: 3 }); }
  const off = post('HSS6X4X1/4', [[90, 0]], { colPos: 'middle' }); off.m.change('move', (tx) => tx.updateMember(off.col, { rotation: 0 })); ok(off.build().bolts.length === 3, 'on the narrow face');
  const no = post('HSS6X4X1/4', [[35, 0]]); ok(!no.build().bolts.length && said(no.build(), no.c[0]).some((s) => /flat part/.test(s)), 'off the flat of the wall it is refused, with the reason', said(no.build(), no.c[0]).join());
  const old = post('HSS8X8X3/8', [[0, 0, { tubeWay: 0, boltStd: 0 }]]); ok(!old.build().bolts.length && /The column is a tube/.test(said(old.build(), old.c[0]).join()), 'an older connection there is refused as before, and told what to set');
  ok(post('HSS8X8X3/8', []).m.toJSON() && JSON.parse(old.m.toJSON()).version < M.VERSION_CONN, 'and its file is of the older version'); ok(JSON.parse(post('HSS8X8X3/8', [[0, 0, { boltStd: 0 }]]).m.toJSON()).version === M.VERSION_CONN, 'a new one is of version 8, but for its bolts');
  ok(!('tubeWay' in post('W12x65', [[0]]).m.state.connections[0].params), 'at an I column a new tab has nothing new');
  { const w = K.newOne({ members: [], profiles: [] }, { type: 'sheartab', beam: 'a', end: 'start', column: 'b' }), at = K.newOne({ members: [], profiles: [] }, { type: 'sheartab', beam: 'a', end: 'start', column: 'b', params: { tp: 12 } }); same([w.params.weld, at.params.weld], [7, 8], 'a new tab is welded with five eighths of its plate or more'); }
  ok(said(post('HSS12X12X3/16', [[0]]).build(), 'c1').length + 1 > 0, 'thin'); { const t = post('HSS12X12X3/16', [[0]]); t.m.change('g', (tx) => tx.updateMember(t.col, { material: 'A500 Gr C' })); ok(said(t.build(), t.c[0]).some((s) => /slender/.test(s)), 'a slender wall is said'); t.m.change('g', (tx) => tx.updateMember(t.col, { material: 'steel' })); ok(!said(t.build(), t.c[0]).some((s) => /slender/.test(s)), 'not when its steel is not known'); }
}

// ---- through the tube ----
for (const tube of TUBES) for (const start of [true, false]) for (const [rot, deg] of [[0, 0], [0, 90], [90, 180], [30, 30], [30, 120], [0, 270]]) {
  const x = post(tube, [[deg, 0, { tubeWay: 2 }]], { rot, start }), b = x.build(), name = 'through ' + [tube, rot, deg, start].join(' ');
  bad(b, x.m, name, { welds: 2, bolts: 3 });
  const col = b.byId.get(x.col), slots = Q.slotsOf(col); same(slots.length, 1, name + ': one slot through both walls'); near(slots[0]?.width, 10 + 3, 1e-6, name + ': as wide as the plate and its gap');
  same(b.byId.get(x.c[0] + '.plate').length > 0, true, name + ': a plate');
}
{
  const x = post('HSS8X8X3/8', [[7, 0, { tubeWay: 2 }]]); ok(/level beam square/.test(said(x.build(), x.c[0]).join()) && !x.build().bolts.length, 'at an angle it is refused');
  const y = post('HSS8X8X3/8', [[0, 0, { tubeWay: 2 }], [90, 0, { tubeWay: 2 }]]); ok(said(y.build(), y.c[1]).some((s) => /already goes through/.test(s)), 'two plates that cross are refused', said(y.build(), y.c[1]).join()); same(y.build().bolts.length, 0, 'both');
  const z = post('HSS8X8X3/8', [[0, 0, { tubeWay: 2 }], [180, 0, { tubeWay: 2 }]]); ok(said(z.build(), z.c[0]).some((s) => /Use Through-plates/.test(s)), 'two of them in line without sharing are refused');
}

// ---- one plate for two beams ----
for (const tube of TUBES) for (const [rot, deg] of [[0, 0], [90, 0], [0, 90], [30, 30]]) for (const flip of [0, 1]) {
  const x = post(tube, [[deg, 0, { flip }], [deg + 180, 0, {}, 'W14x22']], { rot }), name = 'shared ' + [tube, rot, deg, flip].join(' ');
  const plan = Sh.planThrough(x.m.state, new Set([x.col])); same([plan.add.length, plan.set.length, plan.pairs.length], [0, 2, 1], name + ': planned');
  x.m.change('thru', (tx) => Sh.makeThrough(tx, plan));
  const b = x.build(); bad(b, x.m, name, { welds: 2, bolts: 6 });
  same(b.parts.filter((p) => p.conn).length, 1, name + ': one plate'); same(Q.slotsOf(b.byId.get(x.col)).length, 1, name + ': one slot');
  const again = Sh.planThrough(x.m.state, new Set([x.col])); same([again.add.length, again.set.length], [0, 0], name + ': nothing left to do');
}
{
  const x = post('HSS8X8X3/8', [[0, 0, {}, 'W12x26'], [180, 0, {}, 'W16x57']]); x.m.change('t', (tx) => Sh.makeThrough(tx, Sh.planThrough(x.m.state, new Set([x.beams[0]]))));
  ok(said(x.build(), x.c[0]).some((s) => /shim/.test(s)), 'webs of other thicknesses: a shim is asked for', said(x.build(), x.c[0]).join()); bad(x.build(), x.m, 'with a shim', { welds: 2, bolts: 6, shim: true });
  x.m.change('del', (tx) => tx.removeConnections([x.c[0]])); same(x.m.connection(x.c[1]).extra, undefined, 'the plate\'s connection deleted: the other forgets it'); { const b = x.build(); same([b.bolts.length, b.welds.length, b.parts.filter((p) => p.conn).length], [3, 2, 1], 'and has a plate of its own'); } x.m.undo();
  // free ends get their tabs
  const f = post('HSS8X8X3/8', [[0], [180], [90]]); f.m.change('no', (tx) => tx.removeConnections(f.c)); const p = Sh.planThrough(f.m.state, new Set([f.col])); same([p.add.length, p.pairs.length, p.blocked.length], [2, 1, 1], 'free ends: two on one plate, and the one across it left alone');
  // never two plates across each other: in line first, then who is there already; nothing it makes is refused
  for (const order of [[0, 90, 180], [90, 0, 180], [0, 180, 90, 270]]) for (const had of [0, 1]) {
    const y = post('HSS8X8X3/8', order.map((d) => [d])), name = 'crossing ' + order + (had ? ', tabs there' : ''); if (!had) y.m.change('no', (tx) => tx.removeConnections(y.c)); const q = Sh.planThrough(y.m.state, new Set([y.col]));
    same([q.pairs.length, q.blocked.length], [1, order.length - 2], name + ': one plate for two, the rest told'); y.m.change('t', (tx) => Sh.makeThrough(tx, q)); const b = y.build(); ok(!b.problems.some((r) => r.hard), name + ': all that is made can be made', b.problems.map((r) => r.text).join());
    const more = Sh.planThrough(y.m.state, new Set([y.col])); same([more.add.length, more.set.length, more.blocked.length], [0, 0, order.length - 2], name + ': asked again, nothing changes');
  }
  { const y = post('HSS8X8X3/8', [[0], [180], [90, -1200]]), q = Sh.planThrough(y.m.state, new Set([y.col])); if (!q.blocked.length) ok(q.pairs.length === 1, 'another height'); }
  // a template of such a tab on every joint of the column
  const z = post('HSS8X8X3/8', [[0], [90], [270]]), t = Tpl.templateFromConn({ ...z.m.connection(z.c[0]), params: { ...z.m.connection(z.c[0]).params, tubeWay: 2 } }, 'thru'), plan = Tpl.planUse(z.m.state, t, z.c);
  same(plan.set.map((r) => r.params.tubeWay), [2, 1, 1], 'a template of a plate through the tube: one takes it, the others go on the wall'); same(plan.set.map((r) => r.changes.map((h) => h.why).join()), ['', 'sj.why.thru-taken', 'sj.why.thru-taken'], 'and it is said why');
  z.m.change('t', (tx) => { for (const r of plan.set) tx.updateConnection(r.id, r.params); }); ok(!z.build().problems.some((r) => r.hard), 'all three are made');
}

// ---- columns of bolts, an extended tab ----
for (const [col, deg] of [['W12x65', 0], ['W12x65', 90], ['HSS8X8X3/8', 0], ['HSS8.625X0.322', 20]]) for (const p of [{ webCols: 2 }, { webCols: 2, webStag: 1 }, { tabExt: 60 }, { webCols: 2, webStag: 1, tabExt: 40, flip: 1 }]) {
  const x = post(col, [[deg, 0, p]]), n = p.webCols ? (p.webStag ? 5 : 6) : 3, b = x.build(); bad(b, x.m, col + ' ' + JSON.stringify(p), { welds: 1, bolts: n });
  const base = post(col, [[deg]]).build(), at = (g, y) => g.byId.get(y.beams[0]).start; near(G.len(G.sub(at(b, x), at(base, x))), p.tabExt || 0, 0.01, col + ': the beam stops farther out by the extension');
}
{ const x = post('HSS8.625X0.322', [[15, 600, { webCols: 2 }]]); bad(x.build(), x.m, 'two columns on a skewed and sloped beam', { welds: 1, bolts: 6 }); }

// ---- clip angles ----
for (const [tube, rot, deg] of [['HSS12X12X1/2', 0, 0], ['HSS12X12X1/2', 0, 90], ['HSS12X12X1/2', 30, 120], ['HSS12X12X1/2', 90, 180]]) for (const p of [{}, { colJoin: 2 }, { sides: 1 }, { webWeld: 1 }]) for (const start of [true, false]) {
  const x = post(tube, [[deg, 0, p]], { type: 'clipangle', rot, start }), two = p.sides !== 1, b = x.build(), name = 'angles ' + [tube, rot, deg].join(' ') + JSON.stringify(p);
  same(x.m.connection(x.c[0]).params.colJoin, p.colJoin ?? 1, name + ': welded to begin with'); bad(b, x.m, name, { welds: (two ? 2 : 1) * (p.webWeld ? 2 : 1), bolts: p.webWeld ? 0 : 3 });
  if (p.colJoin === 2) ok(b.bolts.every((q) => !q.shop), name + ': the web is bolted on site');
}
{
  const x = post('HSS6X4X1/4', [[0]], { type: 'clipangle' }); ok(/flat for/.test(said(x.build(), x.c[0]).join()), 'angles wider than the flat of the wall are refused', said(x.build(), x.c[0]).join());
  for (const [tube, beam, angle] of [['HSS8X8X1/4', 'W12x26', 'L4x3x3/8'], ['HSS8X8X3/8', 'W12x26', 'L3-1/2x2-1/2x3/8'], ['HSS8X8X3/8', 'W18x50', 'L3-1/2x2-1/2x3/8'], ['HSS8X8X1/2', 'W16x31', 'L3-1/2x2-1/2x3/8'], ['HSS10X10X3/8', 'W16x31', 'L4x3-1/2x3/8'], ['HSS12X12X3/8', 'W16x31', 'L4x4x3/8']]) {
    const q = post(tube, [[0, 0, {}, beam]], { type: 'clipangle' }), at = q.m.connection(q.c[0]).params; same(at.angle, angle, tube + ' and ' + beam + ': new angles that lie on the flat of the wall with their welds'); same(said(q.build(), q.c[0]), [], tube + ' and ' + beam + ': nothing to say'); ok(q.build().parts.filter((p) => p.conn === q.c[0]).length === 2, 'both are there'); bad(q.build(), q.m, tube + ' and ' + beam, {});
  }
  { const q = post('HSS8X8X3/8', [[0, 0, { angle: 'L4x4x3/8' }]], { type: 'clipangle' }); same(q.m.connection(q.c[0]).params.angle, 'L4x4x3/8', 'an angle that was asked for stays'); ok(/flat for/.test(said(q.build(), q.c[0]).join()), 'and it is said that it does not fit'); }
  for (const [side, t, flat] of [[8, 0.233, 6.875], [8, 0.349, 6.313], [8, 0.465, 5.75], [10, 0.174, 9.156], [6, 0.233, 4.875]]) near(Sh.tubeFlat({ t: t * 25.4 }, side * 25.4) / 25.4, flat, 0.01, 'the workable flat of a side of ' + side + ' in. with ' + t + ' in. of wall, as listed by a tube mill');
  const r = post('HSS8.625X0.322', [[0]], { type: 'clipangle' }); ok(/round column/.test(said(r.build(), r.c[0]).join()), 'and on a round column');
  const o = post('HSS12X12X1/2', [[0, 0, { colJoin: 0 }]], { type: 'clipangle' }); ok(/no way in for the nuts/.test(said(o.build(), o.c[0]).join()), 'and bolts into a closed tube');
  const w = post('W12x65', [[0, 0, { webCols: 2, webLeg: 0 }]], { type: 'clipangle' }); ok(said(w.build(), w.c[0]).some((s) => /two columns of bolts need/.test(s)), 'two columns do not fit on the leg of these angles', said(w.build(), w.c[0]).join());
  const c = post('W12x65', [[0, 0, { colJoin: 1 }]], { type: 'clipangle' }); bad(c.build(), c.m, 'welded to a flange', { welds: 2, bolts: 3 });
}

// ---- seats at a girder ----
{
  const m = new M.Model(); let c; const at = (g, b, dz, params = {}) => { const m = new M.Model(); let c; m.change('x', (tx) => { const G1 = tx.addMember({ type: 'beam', profile: g, start: [0, -2000, 3000], end: [0, 2000, 3000], position: 'top' }), b1 = tx.addMember({ type: 'beam', profile: b, start: [0, 0, 3000 - dz], end: [3000, 0, 3000 - dz], position: 'top' }); c = tx.addConnection({ type: 'clipangle', beam: b1, end: 'start', column: G1, params: { seat: 1, ...params } }); }); return { m, c, b: B.build(m.state) }; };
  const y = at('W24x76', 'W10x22', 150); bad(y.b, y.m, 'a seat at a girder', { bolts: null, welds: null }); ok(y.b.bolts.length >= 4, 'seat and top angle bolted', y.b.bolts.length);
  const hit = at('W24x76', 'W10x22', 0); ok(/keeps its flanges/.test(said(hit.b, hit.c).join()), 'level with the girder\'s top it is refused', said(hit.b, hit.c).join());
  const low = at('W14x22', 'W10x22', 60); ok(/clear height/.test(said(low.b, low.c).join()), 'and where the seat has no room');
}

// ---- edits, files, IFC, sheets, languages ----
const cases = {
  wall: () => post('HSS8X8X3/8', [[0, 0, { webCols: 2, webStag: 1 }], [90]], { start: true }), round: () => post('HSS8.625X0.322', [[25, 0, { tabExt: 30 }], [160, 400, { plumb: 1 }]]),
  shared: () => { const x = post('HSS6X4X1/4', [[0], [180, 0, {}, 'W14x22']]); x.m.change('t', (tx) => Sh.makeThrough(tx, Sh.planThrough(x.m.state, new Set([x.col])))); return x; },
  sharedRound: () => { const x = post('HSS8.625X0.322', [[40], [220]]); x.m.change('t', (tx) => Sh.makeThrough(tx, Sh.planThrough(x.m.state, new Set([x.col])))); return x; },
  angles: () => post('HSS12X12X1/2', [[0], [90, 0, { colJoin: 2, sides: 1 }]], { type: 'clipangle' }),
};
for (const [name, make] of Object.entries(cases)) await X.rounds(name, make);

// ---- templates ----
{
  const x = post('HSS8X8X3/8', [[0]]), y = post('W12x65', [[0]]), tpl = Tpl.templateFromConn(y.m.state.connections[0], 'plain'), plan = Tpl.planUse(x.m.state, tpl, x.c); same([plan.set[0]?.params.tubeWay, plan.set[0]?.changes[0]?.key], [1, 'tubeWay'], 'a template from an I column at a tube: on the wall, and listed');
  const back = Tpl.planUse(y.m.state, Tpl.templateFromConn({ ...x.m.state.connections[0], extra: { shareWith: 'c9' } }, 'tube'), y.c); same([back.set[0]?.params.tubeWay, back.set[0]?.fields?.extra], [0, undefined], 'and the other way; the pair is not in it');
}
X.end();
