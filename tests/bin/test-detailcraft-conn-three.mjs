#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-conn-three.mjs — a beam over a column on a cap plate (conn-capplate.js), a joist's seat on a beam (conn-joistseat.js), a clevis on a gusset and a
 * turnbuckle between two bars (conn-tierod.js): their steel at several angles and mirrored, the places they are offered, what is refused and told, the file, IFC, the sheets, the lists.
 * Run: node bin/test-detailcraft-conn-three.mjs [cap|seat|rod]. Exit 0 = pass.
 */
import { connKit } from '../lib/conn-kit.mjs';
const K = await connKit('conn-three'), { L, ok, same, near, model, problems, everywhere, kept, ifc, sheets } = K, only = process.argv[2];
const Cap = await K.load('conn-capplate.js'), Seat = await K.load('conn-joistseat.js'), Rod = await K.load('conn-tierod.js'), Bar = await K.load('rod-section.js');
const An = await K.load('analysis.js'), Aisc = await K.load('aisc/check.js'), Field = await K.load('field-details.js');
const pinnedAt = (m, id) => { const l = An.frameOf(m.state).model.members.filter((q) => q.from.part === id); return [l[0].rel.i, l.at(-1).rel.j].map((r) => r[4] && r[5]); };
const why = (m, id, force) => Aisc.checkJoint(m.state, m.connection(id), L.build(m.state), force).rows.map((r) => r.why).filter(Boolean), detail = (m, type) => { const b = L.build(m.state); return Field.fieldTypes(m.state, b, K.marks(b)).filter((g) => g.as === type); };
const part = (what, fn) => (!only || only === what ? fn() : null), few = { only: ['turned 217°', 'mirrored aslant'], step: 8 };
const put = (tx, c) => tx.addConnection(L.newOne(tx.s, c)), of = (b, id) => b.parts.filter((p) => p.conn === id), says = (m, re, what) => { const p = problems(L.build(m.state)); ok(p.some((x) => re.test(x)), what, p.join(' / ')); };

await part('cap', async () => {
  const cap = (params = {}, { col = 'W8x31', beam = 'W16x40', turn = 0, up = 0, slope = 0, from = -3000, to = 4000, position = 'top', flip = 0 } = {}) => (tx) => {
    const q = [[from, 0, 5000 + from * slope], [to, 0, 5000 + to * slope]]; if (flip) q.reverse();
    const c = tx.addMember({ type: 'column', profile: col, start: [0, 0, 0], end: [0, 0, 5000 + up], rotation: turn, position: 'middle' }), b = tx.addMember({ type: 'beam', profile: beam, start: q[0], end: q[1], position });
    return { c, b, j: put(tx, { type: 'capplate', column: c, beam: b, params }) };
  };
  for (const [what, params, o] of [['W8 under W16', {}], ['its web across the beam', {}, { turn: 90 }], ['a square tube', {}, { col: 'HSS6x6x3/8' }], ['a pipe, one pair', { cpStiff: 1 }, { col: 'HSS6.625x0.280' }], ['a sloped beam', {}, { slope: 1 / 12, up: 20 }], ['a sloped beam drawn the other way', {}, { slope: 1 / 12, up: 20, flip: 1 }],
    ['two rows, no stiffeners', { cpRows: 2, cpL: 500, cpStiff: 0 }], ['the beam ends over the column', {}, { to: 200 }]]) {
    const { m, out } = everywhere(what, cap(params, o), what === 'W8 under W16' ? {} : few), b = L.build(m.state), my = of(b, out.j); same(problems(b), [], what + ': nothing to say');
    const n = m.connection(out.j).params.cpStiff; same(my.length, 1 + 2 * n, what + ': the plate and its stiffeners'); same(b.bolts.filter((x) => x.conn === out.j).length, 4 * m.connection(out.j).params.cpRows, what + ': its bolts');
    kept(m, what, 56); await ifc(m, what); sheets(m, what);
  }
  const { m, out } = model(cap()), b = L.build(m.state), plate = b.byId.get(out.j + '.plate'), W = L.getProfile('W16x40'), T = m.connection(out.j).params.cpT;
  near(plate.start[2] + T / 2, 5000 - W.d, 0.01, 'the plate is right under the beam'); near(b.byId.get(out.c).end[2], 5000 - W.d - T, 0.01, 'the column is cut under the plate'); same(plate.attachTo, out.c, 'the plate goes with the column'); same(b.byId.get(out.j + '.st1').attachTo, out.b, 'the stiffeners with the beam');
  same(pinnedAt(m, out.c), [false, true], 'in the analysis the column turns freely under the beam'); same(pinnedAt(m, out.b), [false, false], 'and the beam goes on whole'); same(why(m, out.j, { N: -50000 }), ['kind'], 'its strength reads not checked');
  { const g = detail(m, 'capplate'); same(g.length, 1, 'one detail'); ok(Math.abs(g[0].main.U[2]) > 0.99 && Math.abs(g[0].side.N[2]) > 0.99, 'seen from the side and from over the plate'); }
  same(Cap.freeCaps(m.state), [], 'no second one there'); m.change('off', (tx) => tx.removeConnections([out.j])); same(Cap.freeCaps(m.state), [{ column: out.c, beam: out.b }], 'and offered again without it');
  const end = model(cap({}, { to: 110 })); end.m.change('off', (tx) => tx.removeConnections([end.out.j])); same(Cap.freeCaps(end.m.state).length, 0, 'a beam that ends at the column is not offered one'); same(Cap.freeCaps(end.m.state, [end.out.b, end.out.c]).length, 1, 'unless both are picked');
  says(model(cap({}, { up: -500 })).m, /mm longer/, 'a column too short is told by how much'); says(model(cap({}, { up: 900 })).m, /goes on past/, 'one that goes on is refused'); says(model(cap({ cpS: 200 })).m, /between the first rows/, 'a bolt at the column'); says(model(cap({ gauge: 40 })).m, /Gauge 40/, 'a bolt at the web');
  const s = Number(/Put (\d+) mm/.exec(problems(L.build(model(cap({ cpS: 200 })).m.state)).join())?.[1]); same(problems(L.build(model(cap({ cpS: s })).m.state)), [], 'with what it says there is room');
});

await part('seat', async () => {
  const TOP = 6000, seat = (params = {}, { chord = '2L2x2x3/16x1/2', beam = 'W16x31', deep = 64, from = -2500, to = 2500, rot = 180, ang = 90, b2 = 'beam' } = {}) => (tx) => {
    const P = L.getProfile(chord), h = P.depth, c = Math.cos((ang - 90) * Math.PI / 180), s = Math.sin((ang - 90) * Math.PI / 180), z = TOP + deep - h / 2;
    const g = tx.addMember({ type: 'beam', profile: beam, start: [0, -3000, TOP], end: [0, 3000, TOP], position: 'top' }), j = tx.addMember({ type: b2, profile: chord, start: [from * c, from * s, z], end: [to * c, to * s, z], position: 'middle', rotation: rot });
    return { g, j, c: put(tx, { type: 'joistseat', joist: j, support: g, params }) };
  };
  for (const [what, params, o] of [['a K joist, welded', {}, { from: 0 }], ['bolted', { jsJoin: 0 }, { from: 0 }], ['it goes over the beam', {}], ['over it, bolted', { jsJoin: 0 }], ['drawn the other way', { jsJoin: 0 }, { from: 2500, to: 0 }], ['an LH joist', { jsJoin: 0 }, { chord: '2L4x4x3/8x1/2', deep: 127, beam: 'W21x62', from: -90 }],
    ['long legs back to back', {}, { chord: '2L3x2x1/4x1/2LLBB', deep: 90, from: 0 }], ['short legs back to back', {}, { chord: '2L3x2x1/4x1/2SLBB', deep: 76, from: 0 }], ['a tube', {}, { chord: 'HSS3x3x1/4', deep: 89, from: 0 }], ['a tee', {}, { chord: 'WT4x9', deep: 140, from: -90, rot: 0, beam: 'W21x62' }], ['at an angle', {}, { ang: 70 }]]) {
    const { m, out } = everywhere(what, seat(params, o), what === 'bolted' ? {} : few), b = L.build(m.state), my = of(b, out.c); same(problems(b), [], what + ': nothing to say'); same(my.length, 2, what + ': two angles'); ok(my.every((p) => [out.j, out.j + '.2'].includes(p.attachTo)), what + ': they go with the joist');
    kept(m, what, 56); await ifc(m, what); sheets(m, what);
  }
  { const q = model(seat({}, { from: 0 })), b = L.build(q.m.state), k = K.marks(b), D = await K.load('drawings.js'), row = k.assemblies.find((r) => r.ids.includes(q.out.j)), n = b.byId.get(q.out.j).profile.loops[0].length;
    const angles = D.assemblySheet(b, k, row, 0).S.items.filter((i) => i.closed && i.pts?.length === n && n > 4); same(angles.length, 6, 'the end views show the angles as angles: both of the chord at each end, and the two of the seat at its own', angles.length); }
  const { m, out } = model(seat({}, { from: 0 })); same(Seat.freeSeats(m.state), [], 'no second one'); m.change('off', (tx) => tx.removeConnections([out.c])); same(Seat.freeSeats(m.state).map((q) => [q.joist, q.support]), [[out.j, out.g]], 'offered again without it');
  says(model(seat({}, { rot: 0 })).m, /flat legs/, 'its legs under it'); says(model(seat({}, { deep: 45 })).m, /no room for a seat|does not reach|mm above/, 'a chord on the beam'); says(model(seat({ jsWeldL: 30 }, { from: 0 })).m, /5\.7-1/, 'a short weld'); says(model(seat({}, { from: 40 })).m, /5\.4-1/, 'little on the beam'); says(model(seat({ jsAngle: 'L4x4x1/4' }, { from: 0 })).m, /runs into/, 'an angle too tall');
  says(model(seat({ jsJoin: 0 }, { beam: 'HSS8x6x3/8', from: 0 })).m, /closed tube/, 'no bolts in a tube');
  // which joist a seat is of: by its name, else by its depth and slope
  const S = Seat.seatSeries, inch = (v) => v * 25.4;
  same([64, 76, 89, 127, 178, 191].map((d) => S(d)), ['k', 'k', 'k', 'lh', 'big', 'big'], 'seats of 2-1/2, 3, 3-1/2, 5, 7 and 7-1/2 in.'); same([S(127, 0, '18K4'), S(102, 0, '24K280/160'), S(64, 0, '32LH06'), S(191, 0, '52DLH17'), S(127, 0, '60DLH18'), S(127, 0, '32LH250/125'), S(191, 0, '32LH250/125')], ['k', 'k', 'lh', 'lh', 'big', 'lh', 'big'], 'a name says it, whatever the depth');
  same([[0.375, 3.5], [1, 3.5], [2, 4], [3, 4.5], [4, 4.5]].map(([x, d]) => [S(inch(d), x / 12), S(inch(5 * Math.hypot(1, x / 12)), x / 12)].join()), Array(5).fill('k,lh'), 'the K seats of SJI for each slope, as deep as they are made, and the least of LH');
  for (const x of [1, 2, 3, 4]) same([S(inch(0.5 + 2.5 * Math.hypot(1, x / 12) + 2 * x / 12), x / 12), S(inch(5 * Math.hypot(1, x / 12)), x / 12), S(inch(0.5 + 5 * Math.hypot(1, x / 12) + 3 * x / 12), x / 12)], ['k', 'lh', 'lh'], x + ' in 12: a K seat over the middle of the beam, and LH ones');
  { const q = model(seat({}, { chord: '2L6x6x1/2x3/4', deep: 191, beam: 'W21x111', from: 0 })), P = q.m.connection(q.out.c).params; same([P.jsL >= 153, P.jsWeldL >= 102, P.jsWeld, P.boltD], [true, true, 6, 19.05], 'a seat of 191 mm starts with what chords 18 to 25 take', JSON.stringify(P)); same(problems(L.build(q.m.state)), [], 'with nothing to say');
    says(model(seat({ jsL: 120 }, { chord: '2L6x6x1/2x3/4', deep: 191, beam: 'W21x111', from: 0 })).m, /152\.4 mm or more/, '120 mm on the beam is little for it'); says(model(seat({ jsWeldL: 65 }, { chord: '2L6x6x1/2x3/4', deep: 191, beam: 'W21x111', from: 0 })).m, /101\.6 mm or more/, 'and 65 mm of weld'); }
});

await part('rod', async () => {
  const rod = (params = {}, { d = 19.05, col = 'W10x49', turn = 0, two = 1, tb = {} } = {}) => (tx) => {
    const q = Bar.rodSection(Bar.rodName(d).name); tx.addProfile(q); const A = [0, 0, 300], B = [0, 6000, 4300], M = A.map((v, i) => v + (B[i] - v) * 0.3);
    const c1 = tx.addMember({ type: 'column', profile: col, start: [0, 0, 0], end: [0, 0, 5000], rotation: turn }), c2 = tx.addMember({ type: 'column', profile: col, start: [0, 6000, 0], end: [0, 6000, 5000], rotation: turn });
    const r1 = tx.addMember({ type: 'brace', profile: q.name, start: A, end: two ? M : B }), r2 = two ? tx.addMember({ type: 'brace', profile: q.name, start: M, end: B }) : r1, P = { clevis: 1, ...params };
    return { c1, c2, r1, r2, g1: put(tx, { type: 'gusset', brace: r1, end: 'start', support: c1, params: P }), g2: put(tx, { type: 'gusset', brace: r2, end: 'end', support: c2, params: P }), t: two ? put(tx, { type: 'turnbuckle', a: r1, aEnd: 'end', b: r2, bEnd: 'start', params: tb }) : null };
  };
  for (const [what, params, o] of [['a 3/4 in. bar', {}], ['at the flange', {}, { turn: 90 }], ['one bar, no turnbuckle', {}, { two: 0 }], ['a 1-1/4 in. bar', { boltD: 31.75, hole: 33.3, tp: 20, braceEdge: 60 }, { d: 31.75 }], ['M16', { boltD: 16, hole: 18 }, { d: 16 }]]) {
    const { m, out } = everywhere(what, rod(params, o), what === 'a 3/4 in. bar' ? { step: 2 } : { ...few, step: 3 }), b = L.build(m.state); same(problems(b), [], what + ': nothing to say'); kept(m, what, 56); await ifc(m, what); sheets(m, what);
    const k = K.marks(b), list = k.parts.filter((p) => /CLEVIS|TURNBUCKLE/.test(p.profile)); same(list.map((p) => p.ids.length).sort(), o?.two === 0 ? [2] : [1, 2], what + ': each bought piece is one in the lists', JSON.stringify(list));
    ok(!k.parts.some((p) => p.ids.some((id) => b.byId.get(id).within)), what + ': its jaws and sides are not pieces of their own'); same(b.bolts.filter((x) => x.conn === out.g1).length, 1, what + ': one pin');
  }
  const { m, out } = model(rod()), b = L.build(m.state), r1 = b.byId.get(out.r1), r2 = b.byId.get(out.r2), cl = Rod.clevisFor(19.05, 20), full = L.len(L.sub([0, 6000, 4300], [0, 0, 300]));
  same(cl.no, 2.5, 'the clevis for a 3/4 in. bar and a 20 mm pin'); near(L.len(L.sub(r2.start, r1.end)), 75, 0.05, 'the bars stop 75 mm apart in the turnbuckle'); near(b.byId.get(out.g1 + '.clevis').weight, 2.5 * 0.45359237, 1e-6, 'the clevis weighs what the table says'); ok(r1.length + r2.length + 75 < full, 'the bars are cut to the clevises'); same([r1.threads.end.left, r2.threads.start.left, r1.threads.start.left], [undefined, true, undefined], 'one left hand thread, at the turnbuckle');
  { const k = K.marks(b), E = await K.load('end-cut.js'); same(new Set([out.r1, out.r2].map((id) => k.partMark.get(id))).size, 2, 'two marks'); ok(/LEFT HAND/.test(E.endCutNotes(r2).join()) && E.endCutNotes(r2).length === 2, 'its drawing says so', E.endCutNotes(r2).join(' / ')); }
  same([pinnedAt(m, out.r1), pinnedAt(m, out.r2)], [[true, false], [false, true]], 'in the analysis the two bars are one, pinned at the gussets'); ok(!An.analyse(m.state, m.state.analysis).sol.error, 'and nothing there can move by itself');
  ok(why(m, out.g1, { N: 20000 }).includes('clevis'), 'the strength of a clevis reads not checked', why(m, out.g1, { N: 20000 }).join()); same(detail(m, 'turnbuckle').length, 1, 'the turnbuckle has its detail');
  { const k = K.marks(b), rows = k.assemblies.filter((x) => x.members.some((q) => [out.r1, out.r2].some((id) => k.partMark.get(id) === q))), one = (p) => (p.within ? 0 : p.weight);
    same(rows.length, 2, 'two assemblies'); near(rows.reduce((n, x) => n + x.weight, 0), b.parts.filter((p) => [out.r1, out.r2].includes(k.asmOf.get(p.id))).reduce((n, p) => n + one(p), 0), 0.05, 'each weighs with what is bought for it, once'); same(rows.reduce((n, x) => n + x.members.length, 0), 5, 'two bars, two clevises and a turnbuckle'); }
  says(model(rod({ clNo: 20 })).m, /Number 2-1\/2 fits/, 'a clevis too small'); says(model(rod({}, { d: 120, two: 0 })).m, /No clevis takes/, 'a bar too thick'); says(model(rod({}, { tb: { tbGap: 150 } })).m, /hardly reach/, 'the bars out of the turnbuckle');
  const q = model((tx) => { const c1 = tx.addMember({ type: 'column', profile: 'W10x49', start: [0, 0, 0], end: [0, 0, 5000] }), c2 = tx.addMember({ type: 'column', profile: 'W10x49', start: [0, 6000, 0], end: [0, 6000, 5000] }), r = tx.addMember({ type: 'brace', profile: 'L3x3x1/4', start: [0, 6000, 4300], end: [0, 0, 300] }); return { c1, c2, r }; });
  const made = q.m.change('rod', (tx) => Rod.makeTieRods(tx, [q.out.r], { D: 19.05, pin: 19.05, at: 1500 })), qb = L.build(q.m.state); same([made.bars, made.clevises, made.turnbuckles, made.open], [1, 2, 1, 0], 'an angle brace made a tie rod in one go'); same(problems(qb), [], 'with nothing to say');
  const tb = qb.parts.find((p) => p.profile && /TURNBUCKLE/.test(p.profileName) && !p.within); near(L.len(L.sub(tb.start, [0, 0, 300])), 1500, 150, 'the turnbuckle within reach of the lower end'); q.m.undo(); same(q.m.state.connections.length + q.m.state.profiles.length, 0, 'and undone in one step');
  m.change('off', (tx) => tx.removeConnections([out.t])); same((await K.load('conn-kinds.js')).kindOfType('turnbuckle').free(m.state, null).length, 1, 'a turnbuckle offered where two bars meet');
});
K.done();
