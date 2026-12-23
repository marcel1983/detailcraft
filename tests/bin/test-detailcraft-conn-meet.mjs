#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-conn-meet.mjs — joints side by side (app/conn-meet.js): welds that run past the end of the column or girder, stiffeners and through-plates in a
 * neighbor's steel, bolts through a doubler on the far side of a web; and what the strength check makes of them.
 * Run: node bin/test-detailcraft-conn-meet.mjs. Exit 0 = pass.
 */
import { pathToFileURL } from 'node:url';
import { connKit } from '../lib/conn-kit.mjs';
const K = await connKit('meet'), { L, ok, same, near, model, problems, sound, everywhere } = K, X = await import(pathToFileURL((process.env.DETAILCRAFT_APP || '/work/app') + '/aisc/check.js').href);
const of = (b, id) => b.problems.filter((p) => p.ref === id).map((p) => p.text), beam = (tx, x) => tx.addMember({ type: 'beam', profile: 'W18X50', material: 'A992', position: 'middle', ...x }), col = (tx, x) => tx.addMember({ type: 'column', profile: 'W14X90', material: 'A992', start: [0, 0, 0], end: [0, 0, 5000], ...x });
const check = (m, id, force) => { const b = L.build(m.state), r = X.checkJoint(m.state, m.state.connections.find((c) => c.id === id), b, force); return { b, r, st: r.summary.status }; };

// ---- a part welded to a column or a girder that stops part way
for (const [type, params] of [['clipangle', { colJoin: 1, rows: 4, weld: 6 }], ['tee', { colJoin: 1, rows: 4 }], ['sheartab', { rows: 4, weld: 8 }]]) for (const way of ['start', 'end']) {
  const at = (top) => { const { m, out } = model((tx) => { const c = col(tx, { end: [0, 0, top] }), b = beam(tx, way === 'start' ? { start: [0, 0, 3000], end: [7000, 0, 3000] } : { start: [7000, 0, 3000], end: [0, 0, 3000] }); return tx.addConnection({ type, beam: b, end: way, column: c, params }); }); return { ...check(m, out, { V: 60 }), id: out }; };
  const whole = at(4000), cut = at(3000), name = type + ' at the beam\'s ' + way;
  ok(!of(whole.b, whole.id).some((x) => /past the end/.test(x)), name + ': nothing is said where the column goes on', of(whole.b, whole.id));
  ok(of(cut.b, cut.id).some((x) => /past the end of m1/.test(x)), name + ': said where the column ends in the middle of the weld', of(cut.b, cut.id));
  same(cut.st, 'not-checked', name + ': and never OK');
}
{   // a girder that ends 10 mm past the beam's line; 200 mm past it there is room
  const at = (over) => { const { m, out } = model((tx) => { const g = tx.addMember({ type: 'beam', profile: 'W24X76', material: 'A992', start: [-4000, 0, 3000], end: [over, 0, 3000], position: 'middle' }), b = beam(tx, { start: [0, 0, 3000], end: [0, 6000, 3000] }); return tx.addConnection({ type: 'clipangle', beam: b, end: 'start', column: g, params: { colJoin: 1, rows: 4 } }); }); return { ...check(m, out, { V: 60 }), id: out }; };
  ok(of(at(10).b, at(10).id).some((x) => /past the end/.test(x)), 'girder end: the angle past it is said', of(at(10).b, at(10).id)); same(at(10).st, 'not-checked', 'girder end: not OK'); ok(!of(at(200).b, at(200).id).some((x) => /past the end/.test(x)), 'girder end: nothing said with room');
}
for (const params of [{ flangeJoin: 0, weld: 8, fpWeld: 12 }, { flangeJoin: 1, weld: 8 }]) {   // the top flange plate, or the beam's own flange, over the top of the column
  const at = (top) => { const { m, out } = model((tx) => { const c = col(tx, { end: [0, 0, 3000 + top] }), b = beam(tx, { start: [0, 0, 3000], end: [7000, 0, 3000] }); return tx.addConnection({ type: 'moment', beam: b, end: 'start', column: c, params }); }); return { ...check(m, out, { V: 40 }), id: out }; };
  ok(of(at(100).b, at(100).id).some((x) => /past the end/.test(x)), JSON.stringify(params) + ': the top flange has no column', of(at(100).b, at(100).id)); same(at(100).st, 'not-checked', JSON.stringify(params) + ': not OK'); ok(!of(at(600).b, at(600).id).some((x) => /past the end/.test(x)), JSON.stringify(params) + ': nothing said lower down', of(at(600).b, at(600).id));
}

// ---- a plate through a tube, and a tab on the far wall
for (const profile of ['HSS8X8X3/8', 'HSS8.625X0.322']) for (const flip of [0, 1]) {
  const { m, out } = model((tx) => { const c = tx.addMember({ type: 'column', profile, material: 'A500 Gr C', start: [0, 0, 0], end: [0, 0, 5000] }), a = beam(tx, { profile: 'W16X40', start: [0, 0, 3000], end: [6000, 0, 3000] }), b = beam(tx, { profile: 'W16X40', start: [0, 0, 3000], end: [-6000, 0, 3000] }); return [2, 1].map((tubeWay, i) => tx.addConnection({ type: 'sheartab', beam: [a, b][i], end: 'start', column: c, params: { tubeWay, weld: 8, flip: i ? 0 : flip } })); });
  const b = L.build(m.state), hit = L.clashCheck(m.state, b).clashes.length > 0, told = out.map((id) => of(b, id).some((x) => /tube/.test(x) && /\(5 mm\)/.test(x)));
  same(told, [hit, hit], profile + ' flip ' + flip + ': both joints say it when the plate is in the tab, and only then'); ok(hit === !!flip, profile + ' flip ' + flip + ': they meet on one side only');
}

// ---- column stiffeners in the way of a beam at the web
for (const [type, params] of [['endplate', { cstSides: 2 }], ['moment', { flangeJoin: 1, cstSides: 2, weld: 8 }]]) for (const web of ['sheartab', 'clipangle', 'endplate']) {
  const at = (more, profile = 'W18X50', tab = {}) => { const { m, out } = model((tx) => { const c = col(tx, {}), a = beam(tx, { start: [0, 0, 3000], end: [7000, 0, 3000] }), w = beam(tx, { profile, start: [0, 0, 3000], end: [0, 5000, 3000] }); return [tx.addConnection({ type, beam: a, end: 'start', column: c, params: { ...params, ...more } }), tx.addConnection({ type: web, beam: w, end: 'start', column: c, params: tab })]; }); const b = L.build(m.state); return out.map((id) => of(b, id).some((x) => /same place at the column/.test(x))); };
  same(at({}), [true, true], type + ' and ' + web + ': the stiffener is in the beam, said on both'); same(at({}, 'W10X22'), [false, false], type + ' and ' + web + ': a beam between the stiffeners is clear of them');
  if (web === 'sheartab') same(at({}, 'W18X50', { out: 1 }), [false, false], type + ': a tab that reaches past the column\'s flanges clears it');
}

// ---- bolts through the column's web and a doubler on its far side
const far = (more = {}, web = {}) => (tx) => { const c = col(tx, { profile: 'W12X65' }), a = beam(tx, { profile: 'W16X26', start: [0, 0, 3000], end: [6000, 0, 3000] }), w = beam(tx, { profile: 'W10X22', start: [0, 0, 3000], end: [0, 5000, 3000] }); return { c, j: tx.addConnection({ type: 'moment', beam: a, end: 'start', column: c, params: { flangeJoin: 1, weld: 8, cstSides: 2, dblT: 10, dblWeld: 6, dblSides: 1, dblExt: 60, ...more } }), w: tx.addConnection({ type: 'clipangle', beam: w, end: 'start', column: c, params: { rows: 2, ...web } }) }; };
{
  const side = [1, 3].map((dblSides) => { const { m, out } = model(far({ dblSides })), b = L.build(m.state); return { m, out, b, near: of(b, out.j).some((x) => /doubler plate is where/.test(x)) }; }), good = side.find((s) => !s.near), { b, out, m } = good, plain = model(far({ dblT: 0 })), b0 = L.build(plain.m.state), web = (q, o) => q.bolts.filter((x) => x.conn === o.w && Math.abs(x.axis[1]) > 0.9);
  ok(side.some((s) => s.near), 'the doubler on the beam\'s own side is still said'); ok(web(b, out).length > 0 && b.byId.get(out.j + '.db1').holes.length === web(b, out).length, 'a hole in the doubler for every bolt through the web', b.byId.get(out.j + '.db1').holes.length + ' of ' + web(b, out).length);
  near(web(b, out)[0].grip - web(b0, plain.out)[0].grip, 10, 0.01, 'the bolts grip the doubler too'); near(web(b, out)[0].length - web(b0, plain.out)[0].length, 10, 0.01, 'and are 10 mm longer');
  same(b.byId.get(out.j + '.db1').holes.map((h) => h.d), b.byId.get(out.c).holes.filter((h) => h.conn === out.w).map((h) => h.d), 'holes of the same size as in the web');
  sound(m, 'doubler on the far side'); const cache = {}; L.build(m.state, { cache }); same(L.build(m.state, { cache }).byId.get(out.j + '.db1').holes, b.byId.get(out.j + '.db1').holes, 'the same from the cache');
  everywhere('doubler on the far side', far(m.state.connections.find((c) => c.id === out.j).params), { only: ['turned 90°', 'mirrored'] });
  const lows = [0, -100, -160, -180, -200, -210, -220, -230, -250, -300].map((dz) => {   // the beam at the web lower and lower, past the doubler's end
    const w = model((tx) => { const o = far({ dblSides: m.state.connections.find((c) => c.id === out.j).params.dblSides })(tx), B = tx.s.connections.find((c) => c.id === o.w).beam; tx.updateMember(B, { start: [0, 0, 3000 + dz], end: [0, 5000, 3000 + dz] }); return o; }), q = L.build(w.m.state), D = q.byId.get(w.out.j + '.db1'), lo = Math.min(D.start[2], D.end[2]), zs = web(q, w.out).map((x) => x.head[2] - lo);
    same(D.holes.length, zs.filter((z) => z > 0).length, dz + ': a hole for each bolt that goes through it'); return [zs.some((z) => Math.abs(z) < 18 - 0.01), of(q, w.out.w).some((x) => /only partly on it/.test(x)), of(q, w.out.j).some((x) => /only partly on it/.test(x))];
  });
  ok(lows.some((x) => x[0]) && lows.some((x) => !x[0]) && lows.every((x) => x[0] === x[1] && x[1] === x[2]), 'a nut half on the end of the doubler is said on both', JSON.stringify(lows));
}
{   // the doubler's weld has words of its own
  const { m, out } = model(far({ dblWeld: 14, dblJoint: 0 })), said = of(L.build(m.state), out.j); ok(said.some((x) => /weld of the doubler plate \(14 mm\)/.test(x)) && !said.some((x) => /stiffener weld/.test(x)), 'a doubler\'s weld is not called a stiffener\'s', said);
}

// ---- the strength check: a tee's welds on a column flange, forces that name no brace, shear lag of a slotted tube
{
  const { m, out } = model((tx) => { const c = col(tx, {}), b = beam(tx, { profile: 'W16X50', start: [0, 0, 3000], end: [7000, 0, 3000] }); return tx.addConnection({ type: 'tee', beam: b, end: 'start', column: c, params: { tee: 'WT5X22.5', rows: 4, colJoin: 1, weld: 6.35 } }); }), { b, r } = check(m, out, { V: 60 }), t = b.byId.get(out + '.tee'), w = r.rows.find((x) => x.id === 'weld' && x.place === 'weld-support');
  ok(!!t && !!w, 'the tee and its welds are checked', r.rows.map((x) => x.id + '@' + x.place + ' ' + (x.why || '')).join()); const l = t.length, e = t.profile.bf / 2, all = 0.75 * 2 * 0.6 * 482.633 * 6.35 * Math.SQRT1_2 * l;
  near(w.available, all / Math.sqrt(1 + 12.96 * (e / l) ** 2), all * 0.001, 'the welds of a tee on a flange take the shear and its turning (Manual Eq. 8-18)');
}
{
  const H = await import(pathToFileURL((process.env.DETAILCRAFT_APP || '/work/app') + '/aisc/hss.js').href), IN = 25.4, t = 0.349 * IN, b = 3 * IN, xb = b - (2 * b * b + t * 6 * IN - 2 * t * t) / (2 * 6 * IN + 4 * b - 4 * t);
  near(H.slotLag({ round: false, t, B: 6 * IN, H: 6 * IN, l: 8 * IN, tp: 0.5 * IN }).xbar, xb, 1e-6, 'Table D3.1 case 5: the wall\'s thickness, not the gusset\'s');
}
K.done();
