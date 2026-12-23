#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-conn-beamplate.mjs — moment plates that join two beams over the girder between them (conn-beamplate.js): bolted and welded, a plate on each
 * side below or one under the girder; turned, mirrored, saved, split, out to IFC and back, the refusals, the drawings, the analysis.
 * Run: node bin/test-detailcraft-conn-beamplate.mjs. Exit 0 = pass.
 */
import { connKit } from '../lib/conn-kit.mjs';
const K = await connKit('conn-beamplate'), { L, ok, same, model, problems, everywhere, kept, ifc, sheets } = K;
const says = (m, re, what) => { const p = problems(L.build(m.state)); ok(p.some((x) => re.test(x)), what, p.join(' / ')); };
const some = (what) => (what.startsWith('bolted,') ? {} : { only: ['turned 217°', 'mirrored aslant'], step: 8 });
// ---- plates over a girder ----
const over = (params = {}, { g = 'W24x76', a = 'W18x50', b = 'W18x50', drop = 0, dropB = 0, web = { girder: 1, weld: 6 }, ends = ['end', 'start'] } = {}) => (tx) => {
  const P = (n) => L.getProfile(n).d, gi = tx.addMember({ type: 'beam', profile: g, start: [0, -3000, 3000], end: [0, 3000, 3000], position: 'middle' }), z = (n, d) => 3000 + P(g) / 2 - P(n) / 2 - d;
  const mk = (n, sg, end, d) => { const q = [[sg * 5000, 0, z(n, d)], [0, 0, z(n, d)]]; if (end === 'start') q.reverse(); return tx.addMember({ type: 'beam', profile: n, start: q[0], end: q[1], position: 'middle' }); }, m1 = mk(a, -1, ends[0], drop), m2 = mk(b, 1, ends[1], drop + dropB);
  if (web) for (const [m, end] of [[m1, ends[0]], [m2, ends[1]]]) tx.addConnection({ type: 'sheartab', beam: m, end, column: gi, params: web });
  return { gi, m1, m2, j: web ? tx.addConnection({ type: 'beamplate', a: m1, aEnd: ends[0], b: m2, bEnd: ends[1], girder: gi, params: { fpWeld: 8, ...params } }) : null };
};
for (const [what, params, o] of [
  ['bolted, a plate on each side below', {}], ['the beams the other way round', {}, { ends: ['start', 'end'] }], ['two sizes of beam', { fpGauge: 90 }, { b: 'W16x40' }], ['welded on site', { plJoin: 1, fpW: 150, plW2: 220 }],
  ['one plate under, beams as deep as the girder', { plBottom: 2 }, { g: 'W18x50' }], ['welded, one under', { plJoin: 1, plBottom: 2, plW2: 220 }, { g: 'W18x50' }], ['only on top, clear of the girder', { plBottom: 0 }, { drop: -12, web: { weld: 6, ev: 0, girder: 1 } }], ['tabs that reach out', { fpFirst: 50 }, { web: { weld: 6, girder: 0 } }],
]) {
  const { m, out } = everywhere(what, over(params, o), some(what)), b = L.build(m.state), p = problems(b).filter((x) => !/above the girder/.test(x)); same(p, [], what + ': nothing to say');
  same(b.parts.filter((x) => x.conn === out.j).length, 1 + (params.plBottom === 0 ? 0 : params.plBottom === 2 ? 1 : 2), what + ': its plates'); kept(m, what); await ifc(m, what); sheets(m, what);
}
{
  const { m, out } = model(over()), b = L.build(m.state), j = m.connection(out.j); same([L.mainOf(j), L.membersOf(j).length, L.endsOf(j)], [out.gi, 3, [[out.m1, 'end'], [out.m2, 'start']]], 'what it joins');
  same(b.bolts.filter((x) => x.conn === out.j).length, 24, 'six bolts at each beam\'s flange'); same(L.freeBeamPlates(m.state), [], 'no second one'); m.change('off', (tx) => tx.removeConnections ? tx.removeConnections([out.j]) : tx.removeConnection(out.j)); same(L.freeBeamPlates(m.state).length, 1, 'taken away, there is a place'); m.undo();
  let e = null; try { m.change('twice', (tx) => tx.addConnection({ type: 'beamplate', a: out.m2, aEnd: 'start', b: out.m1, bEnd: 'end', girder: out.gi })); } catch (x) { e = x; } ok(e, 'two at one place are refused');
  const none = (o, p, re, what) => { const r = model(over(p, o)), q = L.build(r.m.state); ok(!q.parts.some((x) => x.conn === r.out.j) && problems(q).some((x) => re.test(x)), what, problems(q).join(' / ')); };
  none({ drop: 40 }, {}, /above the beams/, 'beams under the girder\'s top'); none({ dropB: -20 }, {}, /tops are 20/, 'tops at two heights'); none({}, { plBottom: 2 }, /reaches .* below/, 'one under a deeper girder'); none({ g: 'W18x50' }, {}, /bottom flange/, 'no room over the girder\'s flange'); none({ g: 'W18x50', b: 'W16x40' }, { plBottom: 2 }, /undersides/, 'undersides at two heights');
  const r = model(over()); r.m.change('no tab', (tx) => tx.removeConnections ? tx.removeConnections([r.m.state.connections[0].id]) : tx.removeConnection(r.m.state.connections[0].id)); says(r.m, /no working connection/, 'without the web\'s own connection'); same(L.freeBeamPlates(model(over({}, { web: null })).m.state), [], 'none offered there either');
  says(model(over({ plJoin: 1, fpW: 190 })).m, /for the fillets/, 'a plate as wide as the flange has no room for a fillet');
  const s = m.change('split', (tx) => L.splitMembers(tx, [out.m2], { kind: 'distance', x: 2500 })); same(m.connection(out.j).b, s.pieces[0], 'a beam split: the plates stay with the piece at the girder'); m.undo(); m.change('gone', (tx) => tx.removeMembers([out.m1])); ok(!m.connection(out.j), 'a beam deleted: the plates go');
}
// ---- the bolts of the lower plates go in, and the site weld says where it is ----
{
  const tight = model(over({}, { g: 'W18x76', a: 'W16x40', b: 'W16x40', web: { girder: 1, weld: 8 } })); says(tight.m, /cannot be put in: there are 22.6 mm/, 'no room for a bolt over the girder\'s flange, either way');
  const first = Number(/Start the bolts (\d+) mm/.exec(problems(L.build(tight.m.state)).join())?.[1]); tight.m.change('out', (tx) => tx.updateConnection(tight.out.j, { fpFirst: first })); ok(!problems(L.build(tight.m.state)).some((x) => /put in/.test(x)), 'started where it says, they go in', String(first));
  const low = (g, a) => { const { m, out } = everywhere(g + ' with ' + a, over({}, { g, a, b: a, web: { girder: 1, weld: 6 } }), { only: ['turned 217°'], step: 8 }), b = L.build(m.state); return { p: problems(b), bolts: b.bolts.filter((x) => x.conn === out.j && x.head[2] < 3000 + L.getProfile(g).d / 2 - 100) }; };
  const from = low('W21x62', 'W18x50'); same(from.p.filter((x) => /put in/.test(x)), [], 'W21x62: they go in from above'); ok(from.bolts.length === 12 && from.bolts.every((b) => b.axis[2] === -1), 'their heads on the beam\'s flange'); { const { m } = model(over({}, { g: 'W21x62', web: { girder: 1, weld: 6 } })), f = sheets(m, 'bolts from above').sheets.find((x) => x.kind === 'field'); same(f.dims.filter((d) => Math.abs(d.value - 75) < 0.6).length >= 4 && !f.dims.some((d) => Math.abs(d.value - 25) < 0.6), true, 'the top view has the top plate\'s bolts only'); } ok(low('W24x76', 'W18x50').bolts.every((b) => b.axis[2] === 1), 'with room below, from below as ever');
  for (const [what, plates, lap, re] of [['welded', { plW2: 220 }, 200, [/two sides of 200 mm and the plate's end, 150 mm; 550 mm in all/, /two sides of 200 mm, 400 mm in all/]], ['a longer lap', { plW2: 220, plLap: 260 }, 260, [/two sides of 260 mm/]], ['one under', { plBottom: 2, plW2: 220 }, 200, [/two sides of 200 mm, 400/]]]) {
    const { m } = model(over({ plJoin: 1, fpW: 150, ...plates }, what === 'one under' ? { g: 'W18x50' } : {})), set = sheets(m, 'site weld, ' + what), f = set.sheets.filter((x) => x.kind === 'field'), text = f.flatMap((x) => x.items.filter((i) => i.k === 'text').map((i) => i.s)).join('\n'); for (const r of re) ok(r.test(text), what + ': the detail says the weld\'s length', text);
    ok(f.some((x) => x.dims.filter((d) => Math.abs(d.value - lap) < 0.6).length >= 4), what + ': and its place is dimensioned, above and below', JSON.stringify(f.map((x) => x.dims.map((d) => d.value))));
  }
}
K.done();
