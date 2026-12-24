#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-conn-moment.mjs — beam flanges welded to a column (conn-moment.js, access-hole.js), column stiffeners and doublers (conn-stiff.js) with
 * end plates, flange plates and welded flanges: turned, mirrored, sloped, saved, undone, copied,
 * split and joined, out to IFC and back, the refusals, the drawings and the reading language.
 * Run: node bin/test-detailcraft-conn-moment.mjs. Exit 0 = pass.
 */
import { connKit } from '../lib/conn-kit.mjs';
const K = await connKit('conn-moment'), { L, S, ok, same, near, model, problems, sound, everywhere, kept, ifc, sheets } = K;
const tab = { weld: 8 };
/** All the ways round for the plain one, a turn and a slanted mirror for the others. */
const some = (what) => (what === 'welded flanges' ? {} : { only: ['turned 217°', 'mirrored aslant'], step: 8 });
/** A column and a beam to its flange (deg from it: along x), its line `rise` up per mm. */
const joint = (params = {}, { type = 'moment', col = 'W14x90', beam = 'W18x50', rise = 0, turn = 0, end = 'start', H = 6000, z = 3000, position = 'middle' } = {}) => (tx) => {
  const c = tx.addMember({ type: 'column', profile: col, start: [0, 0, 0], end: [0, 0, H], rotation: turn }), far = [4000, 0, z + 4000 * rise], at = [0, 0, z];
  const b = tx.addMember({ type: 'beam', profile: beam, start: end === 'start' ? at : far, end: end === 'start' ? far : at, position }), j = tx.addConnection({ type, beam: b, end, column: c, params });
  return { c, b, j };
};
const says = (m, re, what) => { const p = problems(L.build(m.state)); ok(p.some((x) => re.test(x)), what, p.join(' / ')); };
const W = { ...tab, flangeJoin: 1 };
const holesOf = (p) => L.slotsOf(p).filter((c) => c.kind === 'access');

// ---- as it was ----
{
  const { m, out } = model(joint(tab)), { m: n } = model(joint({ ...tab, flangeJoin: 0, cstSides: 0 }));
  same(Object.keys(m.connection(out.j).params).filter((k) => /^(w[A-Z]|bar|hole[A-Z]|flangeJoin|cst|dbl)/.test(k)), [], 'flange plates have none of the new settings'); same(JSON.parse(n.toJSON()).version, JSON.parse(m.toJSON()).version, 'nor has their file');
}
// ---- the welded flanges ----
for (const [what, params, o] of [
  ['welded flanges', W], ['bottom one from below', { ...W, wBottom: 1, wRoot: 10, wBevel: 30, barWeld: 6 }], ['at the beam\'s other end', W, { end: 'end' }], ['back gouged, no bars', { ...W, wBack: 0 }], ['left to the WPS', { ...W, wBevel: 0 }],
  ['sloped up', { ...W, width: 130, eh: 85 }, { rise: 0.2, position: 'top' }], ['sloped down, from below', { ...W, wBottom: 1, width: 130, eh: 85 }, { rise: -0.3 }],
  ['with stiffeners and a doubler between them', { ...W, cstSides: 2, cstT: 16, cstClip: 25, cstWeld: 8, dblT: 10, dblSides: 1 }],
  ['with a doubler past the beam on both sides', { ...W, cstSides: 2, cstT: 16, cstClip: 25, cstWeld: 8, dblT: 12, dblSides: 2, dblExt: 80, dblWeld: 8 }],
  ['short stiffeners at the top', { ...W, cstSides: 2, cstAt: 1, cstLen: 180, cstT: 16, cstClip: 25, cstWeld: 8 }],
]) {
  const { m, out } = everywhere(what, joint(params, o), some(what)), b = L.build(m.state), beam = b.byId.get(out.b), z = b.welds.filter((w) => w.kind === 'cjp' && w.between.includes(out.b));
  same(problems(b), [], what + ': nothing to say'); same(holesOf(beam).map((c) => c.flange).sort(), ['bottom', 'top'], what + ': a hole at each flange'); same(z.length, 2, what + ': two groove welds');
  same(b.parts.filter((p) => /Backing/.test(p.role)).length, params.wBack === 0 || params.wBevel === 0 ? 0 : 2, what + ': its bars');
  kept(m, what); await ifc(m, what); sheets(m, what);
}
{   // where the bars are, the gap, the hole
  const { m, out } = model(joint(W)), b = L.build(m.state), beam = b.byId.get(out.b), cp = b.byId.get(out.c).profile, bp = beam.profile, [t1, t2] = ['.bar1', '.bar2'].map((k) => b.byId.get(out.j + k));
  near(beam.start[0], cp.d / 2 + 6, 0.01, 'the beam stands off by the root'); near(t1.start[2], 3000 + bp.d / 2 - bp.tf - 5, 0.01, 'the top bar under the top flange'); near(t2.start[2], 3000 - bp.d / 2 - 5, 0.01, 'the lower one under the bottom flange'); near(t1.length, bp.bf + 50, 0.01, 'its length: the flange and 25 mm each side');
  const h = holesOf(beam)[0]; near(h.h, 25, 0.01, 'the hole: 25 high'); near(h.length - L.runOut(h), Math.ceil((bp.tf + 38) / 5) * 5, 0.01, 'straight past the bevel and 38 mm');
  const from = L.netWeight(beam), solid = L.netWeight({ ...beam, cuts: [], holes: beam.holes }); ok(from < solid - 0.1 && from > solid - 1.5, 'the holes are off its weight', from + ' ' + solid);
  same(beam.endBevels.start.up, true, 'both bevels open up'); same(L.build(model(joint({ ...W, wBottom: 1 })).m.state).byId.get(out.b).endBevels.start.up, undefined, 'or each outward');
  ok(/access hole/.test(L.ncRefusal(beam)), 'no NC file, and why', L.ncRefusal(beam)); ok(!/access hole/.test(L.ncRefusal(b.byId.get(out.c)) || ''), 'the column has its file');
  ok(L.slotNotes(beam).length === 2 && L.slotNotes(beam).every((x) => /access hole/.test(x)), 'the part drawing says the holes', L.slotNotes(beam).join('/'));
  // equal pieces and unequal ones: a beam with the same ends is one mark, one welded from below another
  const two = (p2, o2) => { const q = model((tx) => { joint(W)(tx); }).m; q.change('b', (tx) => { const c = tx.addMember({ type: 'column', profile: 'W14x90', start: [0, 9000, 0], end: [0, 9000, 6000] }), s = [0, 9000, 3000], e = [4000, 9000, 3000], bb = tx.addMember({ type: 'beam', profile: 'W18x50', start: o2 ? e : s, end: o2 ? s : e, position: 'middle' }); tx.addConnection({ type: 'moment', beam: bb, end: o2 ? 'end' : 'start', column: c, params: p2 }); }); const k = L.markParts(L.build(q.state)); return q.state.members.filter((x) => x.type === 'beam').map((x) => k.partMark.get(x.id)); };
  const [a1, a2] = two(W), [b1, b2] = two(W, true), [c1, c2] = two({ ...W, wBottom: 1 }), [d1, d2] = two({ ...W, holeH: 30 }); ok(a1 === a2 && b1 === b2 && c1 !== c2 && d1 !== d2, 'part marks: equal ones share, others do not', [a1, a2, b1, b2, c1, c2, d1, d2].join());
}
// refused and warned
{
  const err = (p, re, o, what) => { const { m, out } = model(joint({ ...W, ...p }, o)); const b = L.build(m.state); ok(!b.parts.some((x) => x.conn === out.j) && b.problems.some((x) => x.hard && re.test(x.text)), what, problems(b).join(' / ')); };
  err({}, /column's web/, { turn: 90, rise: 0.1 }, 'at a column\'s web, on a slope'); err({}, /I|column/, { col: 'HSS10X10X1/2' }, 'at a tube'); err({ holeH: 215 }, /do not fit/, {}, 'holes as high as the beam'); err({ holeH: 25, holeR: 30 }, /radius/, {}, 'a radius over the height'); err({}, /30°/, { rise: 0.7 }, 'too steep');
  const warn = (p, re, o, what) => says(model(joint({ ...W, ...p }, o)).m, re, what);
  warn({ holeH: 15, barT: 8 }, /J1\.6 asks for 19/, {}, 'a low hole'); warn({ holeL: 30 }, /keep it to AISC/, {}, 'a short one'); warn({ holeR: 5 }, /radius is 5/, {}, 'a sharp one'); warn({ barT: 25, holeH: 25 }, /does not go through/, {}, 'a bar too thick'); warn({ barW: 80 }, /straight for/, {}, 'a bar too wide');
  warn({ rows: 5, pitch: 80 }, /between the access holes/, {}, 'the web plate too high'); warn({}, /wider than the column/, { beam: 'W18x106', col: 'W8x31' }, 'a beam wider than its column'); warn({ cstSides: 2, cstT: 5, cstWeld: 5, cstClip: 25 }, /J10\.8/, {}, 'thin stiffeners'); warn({ cstSides: 2, cstLen: 100, cstT: 16, cstClip: 25 }, /half the column/, {}, 'short stiffeners');
  warn({ dblT: 10 }, /needs full stiffeners/, {}, 'a doubler with nothing to stop at'); warn({ dblT: 10, dblExt: 60 }, /end of the column/, { z: 5900 }, 'a doubler past the column\'s top');
}
// ---- the column's own, with the other kinds ----
for (const [what, params, o] of [
  ['an end plate with a doubler and stiffeners', { cstSides: 2, cstT: 16, cstClip: 25, cstWeld: 8, dblT: 10, dblExt: 60, width: 200 }, { type: 'endplate' }],
  ['an end plate on a slope, stiffened at the bottom', { cstSides: 2, cstAt: 2, cstT: 16, cstClip: 25, width: 200 }, { type: 'endplate', rise: 0.15 }],
  ['flange plates with stiffeners', { ...tab, fpWeld: 10, cstSides: 2, cstT: 20, cstClip: 25, cstWeld: 8 }],
  ['flange plates with a doubler', { ...tab, fpWeld: 10, cstSides: 2, cstT: 20, cstClip: 25, cstWeld: 8, dblT: 10, dblJoint: 0, dblWeld: 8, dblExt: 50 }],
]) { const { m } = everywhere(what, joint(params, o), some(what)); kept(m, what); await ifc(m, what); sheets(m, what); const p = problems(L.build(m.state)); ok(!p.some((x) => /stiffener|oubler/.test(x)), what + ': nothing to say of the column', p.join(' / ')); }
{   // two beams on one column, one deeper: each its own levels, both said when they meet
  const both = (p2, beam2, p1 = {}) => model((tx) => { const r = joint({ ...W, cstSides: 2, cstT: 16, cstClip: 25, ...p1 })(tx), b2 = tx.addMember({ type: 'beam', profile: beam2, start: [0, 0, 3000 + (L.getProfile('W18x50').d - L.getProfile(beam2).d) / 2], end: [-4000, 0, 3000 + (L.getProfile('W18x50').d - L.getProfile(beam2).d) / 2], position: 'middle' }); tx.addConnection({ type: 'moment', beam: b2, end: 'start', column: r.c, params: { ...W, ...p2 } }); }).m;
  same(problems(sound(both({ cstSides: 2, cstAt: 2, cstT: 16, cstClip: 25 }, 'W24x68'), 'two depths, the tops level')), [], 'the deeper beam\'s bottom has its own stiffeners'); says(both({ cstSides: 2, cstT: 16, cstClip: 25 }, 'W24x68'), /are where those of/, 'twice at the top: said'); says(both({ dblT: 10, dblExt: 50 }, 'W18x50', { dblT: 10, dblExt: 50 }), /oubler plate is where that of/, 'two doublers at one place: said');
}
// ---- the doubler: its side, its welds, a beam on the column's web beside it ----
{
  const D = { ...W, cstSides: 2, cstT: 16, cstClip: 25, cstWeld: 8, dblT: 12 }, at = (m, out) => { const b = L.build(m.state), C = b.byId.get(out.c), d = b.parts.filter((p) => p.id.startsWith(out.j + '.db')); return d.map((p) => Math.sign((p.start[0] - C.start[0]) * C.frame.u[0] + (p.start[1] - C.start[1]) * C.frame.u[1])).sort().join(); };
  for (const [dblSides, want] of [[1, '1'], [3, '-1'], [2, '-1,1']]) for (const type of ['moment', 'endplate']) for (const dblExt of [0, 60]) { const { m, out } = model(joint({ ...D, ...(type === 'endplate' ? { width: 200 } : {}), dblSides, dblExt }, type === 'endplate' ? { type } : {})), b = sound(m, 'doubler ' + [dblSides, type, dblExt]); same(at(m, out), want, 'the side asked for'); same(problems(b).filter((x) => /oubler/.test(x)), [], 'nothing to say of it'); }
  {   // a mirror: the doubler where its image is
    const { m, out } = model(joint({ ...D, dblSides: 1 })), y = (q) => L.build(q.state).byId.get(out.j + '.db1').start[1], was = y(m); m.change('mirror', (tx) => L.transformRefs(tx, m.state, m.state.members.map((x) => ({ kind: 'member', id: x.id })), L.mirrorXf([0, 0, 0], [1000, 0, 0]))); near(y(m), -was, 0.01, 'mirrored, it is on the mirrored side'); sound(m, 'doubler mirrored');
  }
  for (const type of ['sheartab', 'clipangle', 'endplate']) for (const sg of [1, -1]) for (const dblSides of [1, 3, 2]) {
    const { m, out } = model(joint({ ...D, dblExt: 60, dblSides })); m.change('web beam', (tx) => { const b2 = tx.addMember({ type: 'beam', profile: 'W12x26', start: [0, 0, 3000], end: [0, sg * 3000, 3000], position: 'middle' }); tx.addConnection({ type, beam: b2, end: 'start', column: out.c, params: {} }); });
    const b = L.build(m.state), u = Math.sign(b.byId.get(out.c).frame.u[1]) * sg, hit = dblSides === 2 || (dblSides === 1 ? u > 0 : u < 0); same(problems(b).some((x) => /doubler plate is where the plates of/.test(x)), hit, type + ' at the web, ' + (hit ? 'inside the doubler: said' : 'clear of it') + ' ' + [sg, dblSides]);
    if (hit && type === 'sheartab') { m.change('pad', (tx) => tx.updateConnection(m.state.connections[1].id, { pad: 12 })); ok(!problems(L.build(m.state)).some((x) => /doubler plate is where/.test(x)), 'standing on it: right'); }
  }
  const len = (p) => { const { m, out } = model(joint({ ...W, cstSides: 2, cstT: 16, cstClip: 25, cstWeld: 8, dblT: 10, dblSides: 1, ...p })), b = L.build(m.state), of = b.welds.filter((w) => w.between.includes(out.j + '.db1')), d = b.byId.get(out.j + '.db1'); return { web: of.filter((w) => w.between.includes(out.c) && w.kind === 'fillet').reduce((s, w) => s + w.length, 0), stiff: of.filter((w) => w.whereKey === 'stiff.weld.doubler-stiffener').reduce((s, w) => s + w.length, 0), round: of.some((w) => w.allRound), L: d.length, b: d.profile.b, p: problems(b) }; };
  { const q = len({ dblJoint: 0 }); near(q.web, 2 * q.L, 0.2, 'between the stiffeners: its long edges to the web'); near(q.stiff, 2 * q.b, 0.2, 'each end once, to its stiffener'); ok(!q.round, 'and not all round'); const r = len({ dblJoint: 0, dblExt: 60 }); near(r.web, 2 * (r.L + r.b), 0.2, 'past the beam: all round'); ok(r.round && !r.stiff, 'and only that'); }
  for (const p of [{ dblJoint: 1 }, { dblJoint: 0 }, { dblJoint: 1, dblExt: 60 }]) ok(len({ dblT: 6, dblWeld: 20, ...p }).p.some((x) => /20/.test(x) && /6/.test(x)), 'a fillet larger than the doubler is said', JSON.stringify(p));
}
// ---- what goes with a copy, a split, a change of language ----
{
  const p = { ...W, cstSides: 2, cstT: 16, cstClip: 25, dblT: 10, dblSides: 1 }, { m, out } = model(joint(p));
  const clip = L.copyClip(m.state, [out.b, out.c].map((id) => ({ kind: 'member', id }))).clip; m.change('paste', (tx) => L.pasteInto(tx, L.readClip(JSON.stringify(clip)), [0, 8000, 0]));
  same(m.state.connections[1].params, m.state.connections[0].params, 'a copy has the same settings'); const k = L.markParts(L.build(m.state)), bs = m.state.members.filter((x) => x.type === 'beam').map((x) => k.asmMark.get(x.id)); same(bs[0], bs[1], 'and the copy is the same assembly');
  const s = m.change('split', (tx) => L.splitMembers(tx, [out.b], { kind: 'distance', x: 2000 })); same(m.connection(out.j).beam, s.pieces[0], 'split: with the piece at the column'); m.change('join', (tx) => L.joinMembers(tx, s.pieces)); same(problems(L.build(m.state)), [], 'joined again');
  m.change('turn off', (tx) => tx.updateConnection(out.j, { flangeJoin: 0, fpWeld: 8 })); ok(!holesOf(L.build(m.state).byId.get(m.connection(out.j).beam)).length, 'back to plates: no holes'); m.undo(); same(holesOf(L.build(m.state).byId.get(m.connection(out.j).beam)).length, 2, 'undone');
  const prints = (l) => { K.lang(l); const b = L.build(m.state), mk = L.markParts(b); mk.footingMark = new Map(); const r = JSON.stringify([[...mk.partMark], [...mk.asmMark]]); K.lang('en'); return r; }; same(prints('es-MX'), prints('en'), 'the same marks in another language');
  for (const l of ['es-MX', 'es-ES', 'is']) { K.lang(l); sheets(m, 'in ' + l); } K.lang('en');
}
K.done();
