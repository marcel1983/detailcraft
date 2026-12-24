/* SPDX-License-Identifier: Apache-2.0
 * joint-frame.mjs — a made-up frame that uses, at least once, each thing that came with file version 16: slotted and oversize holes, tightening and washers, end plates at an angle and
 * through a tube, a haunch on a sloped and skewed beam, splices of two sizes and welded right through, a welded miter, beam flanges on a tube, a gusset for two braces, anchors in concrete,
 * an embedded plate, cuts of any shape, a tube on a rectangular tube with the hole under it, a stair with its concrete.
 *
 *   jointFrame(load) → { m, id }      id: { <name>: member, connection or stair }
 */
const RAD = Math.PI / 180;
export async function jointFrame(load) {
  const [Md, K, Br, P, Bc, Sf, Rec, Jn, Rr, Ck, Pr] = await Promise.all(['model.js', 'conn-kinds.js', 'conn-bracing.js', 'profiles.js', 'block-cut.js', 'saddle-fit.js', 'steelstair/stair-rec.js', 'steelstair/stair-joint-rec.js', 'steelstair/rail-rec.js', 'steelstair/stair-check-rec.js', 'steelstair/stair-make.js'].map(load));
  const m = new Md.Model(Md.starterState('Made-up frame')), id = {}, W = { material: 'A992' }, HS = { material: 'A500 Gr. C' }, i34 = { boltD: 19.05, hole: 20.6375 };
  const cases = (...l) => ({ method: 'LRFD', thread: 'N', fexx: 482.633, cases: l.map((f, i) => ({ name: 'C' + (i + 1), ...f })) });
  m.change('the frame', (tx) => {
    const col = (x, y, profile, o = W, top = 5000) => tx.addMember({ type: 'column', profile, ...o, start: [x, y, 0], end: [x, y, top] }), beam = (a, b, profile, o = W) => tx.addMember({ type: 'beam', profile, ...o, start: a, end: b, position: 'middle' }), join = (row, design) => { const { extra, ...r } = row, c = tx.addConnection(K.newOne(tx.s, { ...r })); if (design || extra) tx.setConnFields(c, { ...(extra ? { extra } : {}), ...(design ? { design } : {}) }); return c; };
    // a moment end plate with slots across, pretensioned
    id.c1 = col(0, 0, 'W14x90'); id.b1 = beam([0, 0, 3000], [6000, 0, 3000], 'W18x50'); id.slotEp = join({ type: 'endplate', beam: id.b1, end: 'start', column: id.c1, params: { ...i34, tp: 25, width: 220, gauge: 140, rows: 4, pitch: 80, mid: 180, weld: 8, plateGrade: 'A572 Gr 50', shKind: 2, shDir: 1, shTight: 2 } }, cases({ M: 90, V: 60 }));
    // the other end: slots at 45 degrees in a tab's place, over a tube with bolts through it
    id.c2 = col(6000, 0, 'HSS10x10x1/2', HS); id.thru = join({ type: 'endplate', beam: id.b1, end: 'end', column: id.c2, params: { epWay: 1, epThru: 1, shTight: 1 } }, cases({ V: 60 }));
    // a beam that slopes and is skewed in plan, its haunch
    id.c3 = col(0, 4000, 'W14x90'); { const a = 8 * RAD; id.b3 = beam([0, 4000, 3000], [5000 * Math.cos(a), 4000 + 5000 * Math.sin(a), 3700], 'W16x40'); } id.haunch = join({ type: 'endplate', beam: id.b3, end: 'start', column: id.c3, params: { weld: 8, tp: 25, width: 260, gauge: 170, rows: 2, mid: 0, pitch: 300, extTop: 20, extBottom: 20, haunchD: 250, haunchL: 500, haunchTw: 10, haunchTf: 14, hnTurn: 1 } });
    // flanges on a tube's wall, and on a plate round another tube
    for (const [k, y, w] of [['ring', 8000, 2], ['wall', 10500, 1]]) { id['c' + k] = col(0, y, 'HSS12x12x1/2', HS); id['b' + k] = beam([0, y, 3000], [4000, y, 3000], 'W16x57'); id[k] = join({ type: 'moment', beam: id['b' + k], end: 'start', column: id['c' + k], params: { flangeJoin: 1, wTube: w, weld: 6 } }, cases({ M: 60, V: 40 })); }
    // splices: two sizes with the web welded, a tube on its ring, two channels, flange plates with long slots
    id.s1 = beam([0, 14000, 3000], [3000, 14000, 3000], 'W14x90'); id.s2 = beam([3000, 14000, 3000], [6000, 14000, 3000], 'W14x120'); id.step = join({ type: 'splice', a: id.s1, aEnd: 'end', b: id.s2, params: { spWay: 3, spStep: 1, spWeb: 1 } });
    id.t1 = beam([0, 15500, 3000], [3000, 15500, 3000], 'HSS8X8X3/8', HS); id.t2 = beam([3000, 15500, 3000], [6000, 15500, 3000], 'HSS8X8X3/8', HS); id.tube = join({ type: 'splice', a: id.t1, aEnd: 'end', b: id.t2, params: { spWay: 3, barT: 5 } });
    id.u1 = beam([0, 17000, 3000], [3000, 17000, 3000], 'C10x20', { material: 'A36' }); id.u2 = beam([3000, 17000, 3000], [6000, 17000, 3000], 'C10x20', { material: 'A36' }); id.chan = join({ type: 'splice', a: id.u1, aEnd: 'end', b: id.u2, params: {} });
    id.v1 = beam([0, 18500, 3000], [3000, 18500, 3000], 'W14x90'); id.v2 = beam([3000, 18500, 3000], [6000, 18500, 3000], 'W14x90'); id.long = join({ type: 'splice', a: id.v1, aEnd: 'end', b: id.v2, params: { shfKind: 3, shTight: 3, flangeEdge: 45 } }, { ...cases({ M: 60, V: 40 }), slip: { class: 'B', ns: 1 } });
    // a miter welded right through, its stiffeners in line
    id.m1 = tx.addMember({ type: 'column', profile: 'W16x40', ...W, start: [0, 21000, 0], end: [0, 21000, 3500] }); id.m2 = beam([0, 21000, 3500], [4000, 21000, 4200], 'W16x40'); id.mitre = join({ type: 'mitre', a: id.m1, aEnd: 'end', b: id.m2, bEnd: 'start', params: { plates: 0, mWeld: 1, mBevel: 45, stiffs: 2, stiffWay: 1, stiffT: 12, mGap: 2, weld: 8 } });
    // two braces in one corner, on a column whose base plate has slots and its concrete
    id.c4 = col(0, 25000, 'W12x65'); id.b4 = beam([0, 25000, 3000], [5000, 25000, 3000], 'W16x40'); join({ type: 'sheartab', beam: id.b4, end: 'start', column: id.c4, params: { weld: 6 } }); id.br = [30, 62].map((a) => tx.addMember({ type: 'brace', profile: 'HSS4x4x1/4', ...HS, start: [0, 25000, 3000], end: [3000 * Math.sin(a * RAD), 25000, 3000 + 3000 * Math.cos(a * RAD)] }));
    id.foot = tx.addFooting({ x: 0, y: 25000, top: -40, L: 2000, B: 1600, H: 700, rotation: 0, concrete: '4000 psi', mat: { barX: '#5', sX: 250, barY: '#5', sY: 250, cover: 75, hooks: true }, starters: { on: false, bar: '#6', nx: 2, ny: 2, sx: 250, sy: 250, projection: 600, hook: true }, ties: { on: false, bar: '#3', count: 0, spacing: 0 } });
    id.base = join({ type: 'baseplate', column: id.c4, params: { length: 600, width: 540, tp: 32, sx: 440, sy: 400, rodD: 25.4, hole: 46, embed: 450, grout: 40, projection: 120, grade: 'F1554 Gr 36', washers: 1, washerSize: 110, washerT: 12, washerWeld: 6, shbL: 80 }, extra: { footing: id.foot } }, { ...cases({ N: 60, V: 40 }), anc: { shear: 'rods' } });
    // a beam on a plate cast in a wall
    id.b5 = beam([9000, 0, 3000], [13000, 0, 3000], 'W12x26'); id.embed = join({ type: 'embed', beam: id.b5, end: 'start', params: {} }, { ...cases({ V: 40 }), anc: { from: 'typed', fc: 28, ha: 300, cover: 40, edges: { yp: 900, ym: 900 } } });
    // cuts of any shape: an opening and a notch in a beam, a corner off a channel, a slanted flat cut on an angle, slots by hand
    const cut = (k, f) => { const mm = tx.s.members.find((q) => q.id === id[k]), r = Bc.blockOf(f, P.getProfile(mm.profile, tx.s.profiles)); if (!r.cut) throw new Error(k + ' ' + r.error); tx.addCut(id[k], r.cut); };
    id.k1 = beam([9000, 4000, 3000], [13000, 4000, 3000], 'W16x36'); cut('k1', { form: 'opening', look: 'u', x: 2000, y: 200, length: 200, width: 120, r: 15 }); cut('k1', { form: 'notch', end: 'start', look: 'u', edge: 'high', length: 120, depth: 60, r: 12 }); tx.addHole(id.k1, { face: 'web', x: 1000, y: 0, d: 22, slot: { run: 30, a: 0 } });
    id.k2 = beam([9000, 5500, 3000], [12000, 5500, 3000], 'C8x11.5', { material: 'A36' }); cut('k2', { form: 'corner', end: 'end', look: 'v', edge: 'low', along: 90, across: 25 });
    id.k3 = beam([9000, 7000, 3000], [12000, 7000, 3000], 'L4X4X1/4', { material: 'A36' }); cut('k3', { form: 'plane', end: 'start', web: 20, flange: 0, reach: 30 });
    // a round tube on a rectangular one
    id.r1 = beam([9000, 9000, 1000], [12000, 9000, 1000], 'HSS8x6x1/4', HS); id.r2 = tx.addMember({ type: 'brace', profile: 'HSS3.500x0.250', ...HS, start: [10500, 9000, 1000], end: [11300, 9000, 2200], position: 'middle' });
    // a stair on the ground with its concrete
    id.stair = tx.addStair({ ...Rec.defaults2(), x: 16000, y: 0, storeys: [{ rise: 3400 }], hold: { ...Rec.defaults2().hold, kind: 'posts' }, joints: { ...Jn.defaultJoints(), head: 'conc' }, rail: Rr.railDefaults(), check: { ...Ck.checkDefaults(), anc: { floor: { ha: 250, ex: 300, ey: 150 }, wall: { ha: 250, ex: 300, ey: 90 }, over: { ha: 250, ex: 300, ey: 150 } } } });
  });
  for (const row of Br.findBraceNodes(m.state)) if (row.column === id.c4) id.gusset = m.change('the gusset', (tx) => tx.addConnection(K.newOne(tx.s, { ...row, params: { brTo: 0 } })));
  { const f = Sf.tubeAt(m.state, m.member(id.r2), 'start', ['RHS']); if (!f?.cut) throw new Error('no saddle ' + JSON.stringify(f)); m.change('the tube', (tx) => { tx.addCut(id.r2, f.cut); }); const B = (await load('build.js')).build(m.state).byId, h = Sf.boreUnder(B.get(id.r2), B.get(id.r1), 'start'); if (!h.cut) throw new Error('no hole ' + JSON.stringify(h)); m.change('the hole under it', (tx) => { tx.addCut(id.r1, h.cut); }); }
  void Pr; return { m, id };
}
