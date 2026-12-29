#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-seismic-made.mjs — what conn-weldweb.js, rbs-cut.js, conn-epstiff.js and conn-seismic.js make: the web welded to the column, beam flanges welded at a
 * column's web, radius cuts, stiffened end plates, continuity plates with their own clips and welds, protected zones and demand critical welds: turned, mirrored, saved, undone,
 * copied, out to IFC and back, the NC contour, the marks and the refusals.
 * Run: node bin/test-detailcraft-seismic-made.mjs. Exit 0 = pass.
 */
import { connKit } from '../lib/conn-kit.mjs';
const K = await connKit('seismic-made'), { L, S, ok, same, near, model, problems, sound, everywhere, kept, ifc, sheets } = K;
const Se = await K.load('conn-seismic.js'), Rb = await K.load('rbs-cut.js'), Nf = await K.load('nc-file.js'), Nm = await K.load('nc-machine.js'), Older = await K.load('older-copy.js');
const some = { only: ['turned 217°', 'mirrored aslant'], step: 8 };
const joint = (params = {}, { type = 'moment', col = 'W14x90', beam = 'W18x50', rise = 0, turn = 0, end = 'start', H = 6000, z = 3000, position = 'middle' } = {}) => (tx) => {
  const c = tx.addMember({ type: 'column', profile: col, start: [0, 0, 0], end: [0, 0, H], rotation: turn }), far = [6000, 0, z + 6000 * rise], at = [0, 0, z];
  const b = tx.addMember({ type: 'beam', profile: beam, start: end === 'start' ? at : far, end: end === 'start' ? far : at, position }), j = tx.addConnection({ type, beam: b, end, column: c, params });
  return { c, b, j };
};
const W = { weld: 8, flangeJoin: 1 }, WUF = { ...W, wWeb: 1, tp: 12, width: 140, rows: 3, pitch: 75, eh: 60, tabH: 385, tabSlope: 30, wwSize: 10, barOff: 1, barWeld: 8, holeWay: 1 }, RBS = { ...WUF, rbsC: 40, rbsA: 110, rbsB: 340 };
const EP = { width: 200, gauge: 110, tp: 25, rows: 4, mid: 290, pitch: 110, extTop: 95, extBottom: 95, fJoint: 1, fBevel: 45, boltD: 24, hole: 27, weld: 8 };
for (const [what, params, o] of [
  ['web welded, plate as backing', WUF], ['web filleted', { ...W, wWeb: 2, tp: 10, tabH: 300 }], ['sloped beam, web filleted', { ...W, wWeb: 2, width: 130, eh: 85 }, { rise: 0.2 }], ['web welded, plain holes', { ...WUF, holeWay: 0, holeSlope: 25, tabH: 385 }], ['radius cuts', RBS], ['radius cuts at the far end', RBS, { end: 'end' }],
  ['at the column\'s web', { ...W, cwExt: 76.07 }, { turn: 90, beam: 'W16x36' }], ['at the web, plate filleted', { ...W, wWeb: 2, tabH: 280, barOff: 1, wBottom: 0, cwT: 20, cwExt: 101.07 }, { turn: 90, beam: 'W16x36' }], ['at the web, bottom from below', { ...W, wBottom: 1, cwExt: 76.07 }, { turn: 90, beam: 'W16x36' }],
  ['continuity plates, groove welds, two clips', { ...W, cstSides: 2, cstT: 16, cstClip: 40, cstClipF: 25, cstJoint: 1, cstWeld: 10 }], ['their own fillet at the flanges', { ...W, cstSides: 2, cstT: 16, cstClip: 25, cstWeld: 8, cstWeldF: 12 }],
  ['stiffened end plate', { ...EP, epsT: 12, epsJoint: 1, epReinf: 8 }, { type: 'endplate' }], ['eight rows', { ...EP, tp: 30, rows: 8, mid: 230, pitch: 75, pFlange: 120, extTop: 170, extBottom: 170, epsT: 12, epsL: 300 }, { type: 'endplate', beam: 'W21x62' }],
  ['named prequalified', { ...RBS, preq: 1 }], ['named 4E', { ...EP, mid: 330, epreq: 1 }, { type: 'endplate' }],
]) {
  const { m, out } = everywhere(what, joint(params, o), some), b = L.build(m.state); same(problems(b), [], what + ': nothing to say');
  kept(m, what, Se.usesSeismic(m.connection(out.j)) ? 13 : 8); await ifc(m, what); sheets(m, what);
}
{   // the web weld and its backing
  const { m, out } = model(joint(WUF)), b = L.build(m.state), beam = b.byId.get(out.b), bp = beam.profile, h = L.slotsOf(beam)[0].h, web = bp.d - 2 * bp.tf - 2 * h, z = b.welds.filter((w) => w.kind === 'cjp');
  same(z.map((w) => w.zone).sort(), [-1, 0, 1], 'three groove welds'); near(z.find((w) => w.zone === 0).length, web, 0.01, 'the web\'s: between the holes');
  const p = b.byId.get(out.j + '.plate'); near(p.length, 385, 0.01, 'the plate\'s height'); same(p.outline.pts.length, 6, 'its two sloped corners'); const drop = (140 - 25) * Math.tan(Math.PI / 6); near(L.outlineArea(p.outline), 385 * 140 - 115 * drop, 1, 'and its face');
  const f = b.welds.find((w) => w.whereKey === 'moment.weld.tab-web'); ok(f.length > 385 - 2 * drop && f.length < 385 - 2 * drop + 2 * 115 / Math.cos(Math.PI / 6), 'the fillet: the edge and part of the slopes', f.length);
  ok(b.parts.some((x) => /taken off/.test(x.role)) && b.welds.some((w) => w.whereKey === 'moment.weld.reinf' && w.size === 8), 'the lower bar is listed as taken off, and its fillet');
}
{   // radius cuts: place, weight, marks, NC
  const { m, out } = model(joint(RBS)), b = L.build(m.state), beam = b.byId.get(out.b), all = L.slotsOf(beam).filter((c) => c.kind === 'rbs'); same(all.length, 4, 'four cuts');
  near(all[0].x, 104, 0.01, '110 from the column\'s face, less the 6 of the root'); near(Rb.rbsRadius(all[0]), (4 * 1600 + 340 * 340) / 320, 1e-9, 'R = (4c² + b²) / 8c');
  const R = Rb.rbsRadius(all[0]), th = 2 * Math.asin(170 / R), seg = R * R * (th - Math.sin(th)) / 2, kg = 4 * seg * beam.profile.tf * 7.85e-6, solid = L.netWeight({ ...beam, cuts: beam.cuts.filter((c) => c.kind !== 'rbs') }); near(solid - L.netWeight(beam), kg, 0.02 * kg, 'the segments are off its weight');
  const opt = { ...Nm.NC_DEFAULTS, cuts: true }, F = Nf.ncFile(beam, { order: '1', mark: 'B1', count: 1 }, opt); ok(F.text && F.has.rbs === 1 && F.has.access === 2, 'its NC file', F.why || JSON.stringify(F.has));
  const ak = (face) => { const l = F.text.split('\n'), i = l.findIndex((x, k) => x.trim() === 'AK' && new RegExp('^\\s+' + face).test(l[k + 1])); const o = []; for (let k = i + 1; /^\s/.test(l[k]); k++) o.push(l[k].trim().replace(/^[a-z]\s*/, '').split(/\s+/).map((v) => parseFloat(v))); return o; };
  for (const face of ['o', 'u']) { const q = ak(face), arc = q.filter((r) => Math.abs(r[2]) > 1); same(arc.length, 2, face + ': two arcs'); ok(arc.every((r) => Math.abs(Math.abs(r[2]) - R) < 0.02 && r[2] < 0), face + ': their radius, cut into the flange', JSON.stringify(arc)); ok(q.some((r) => Math.abs(r[0] - 104) < 0.02) && q.some((r) => Math.abs(r[0] - 444) < 0.02), face + ': from 104 to 444'); }
  ok(/radius cut/.test(L.ncRefusal(beam)) || /access/.test(L.ncRefusal(beam)), 'off: refused in words'); same(L.slotNotes(beam).filter((x) => /Reduced section/.test(x)).length, 1, 'said once on its drawing');
  const mk = (p1, p2) => { const { m: q } = model((tx) => { joint(p1)(tx); const c = tx.addMember({ type: 'column', profile: 'W14x90', start: [0, 9000, 0], end: [0, 9000, 6000] }), bb = tx.addMember({ type: 'beam', profile: 'W18x50', start: [6000, 9000, 3000], end: [0, 9000, 3000], position: 'middle' }); tx.addConnection({ type: 'moment', beam: bb, end: 'end', column: c, params: p2 }); }), k = L.markParts(L.build(q.state)); return new Set(q.state.members.filter((x) => x.type === 'beam').map((x) => k.partMark.get(x.id))).size; };
  // one beam has its joint at the start, the other at the end: turned end for end it is the same piece when the plate is at the other side, for the bevel of the web opens away from the plate
  const turned = { ...RBS, flip: 1 }, bare = { ...RBS, wWeb: 0 };
  same([mk(RBS, turned), mk(RBS, RBS), mk(RBS, { ...turned, rbsC: 35 }), mk(RBS, { ...turned, preq: 1 }), mk(bare, bare)], [1, 2, 2, 2, 1], 'marks: alike share, another side of the web\'s bevel, another cut or a protected zone does not');
}
{   // the access hole of AWS D1.8: W18x50, tf 14.48, bevel 45°. Meets the flange 14.48 + 14.48 = 28.96 from its end; its radius of 10 has its middle 20 off the flange, 28.96 + (20 cos 25° - 10) / sin 25° = 48.2, so 50
  const { m, out } = model(joint(WUF)), b = L.build(m.state), beam = b.byId.get(out.b), a = L.slotsOf(beam).find((c) => c.kind === 'access'); same([a.h, a.r, a.length], [30, 10, 60], 'its height, radius and length'); near(a.meet, 28.956, 0.01, 'where it meets the flange'); ok(a.slope < 25 && a.slope > 20, 'its slope', a.slope);
  near((a.h - a.r) * Math.cos(a.slope * Math.PI / 180) - (50 - a.meet) * Math.sin(a.slope * Math.PI / 180), 10, 0.01, 'the line back touches the radius'); const s = L.slotNotes(beam).find((x) => /D1.8/.test(x)); ok(/30 .*50.*R10/.test(s), 'on its drawing', s);
  // its outline: the straight sides, and the sector of the round end
  const th = a.slope * Math.PI / 180, poly = [[0, 0], [a.meet, 0], [50 + 10 * Math.sin(th), 20 - 10 * Math.cos(th)], [50, 20], [50, 30], [0, 30]], sh = Math.abs(poly.reduce((q, p, i) => { const n = poly[(i + 1) % 6]; return q + (p[0] * n[1] - n[0] * p[1]) / 2; }, 0)) + 100 * (Math.PI - th) / 2;
  const got = L.removedVolume({ ...beam, cuts: [a] }) / beam.profile.tw; ok(Math.abs(got - sh) < 0.12 * sh, 'as much as its outline has', got + ' for ' + sh);
}
{   // refusals
  const err = (p, re, o, what) => { const { m, out } = model(joint({ ...W, ...p }, o)), b = L.build(m.state); ok(!b.parts.some((x) => x.conn === out.j) && b.problems.some((x) => x.hard && re.test(x.text)), what, problems(b).join(' / ')); };
  err({ rbsC: 95, rbsA: 100, rbsB: 300 }, /radius cut does not fit/, {}, 'a cut into the web'); err({ rbsC: 30, rbsA: 2, rbsB: 300 }, /radius cut does not fit/, {}, 'a cut on the weld'); err({ rbsC: 30, rbsA: 100, rbsB: 300 }, /level beams/, { rise: 0.1 }, 'on a slope');
  err({}, /level beam/, { turn: 90, rise: 0.1 }, 'at the web on a slope'); err({ cwExt: 0 }, /10 mm/, { turn: 90 }, 'plates that stop at the flange tips'); err({}, /I|column/, { col: 'HSS10X10X1/2' }, 'at a tube');
  const says = (p, re, o, what) => { const l = problems(L.build(model(joint({ ...W, ...p }, o)).m.state)); ok(l.some((x) => re.test(x)), what, l.join(' / ')); };
  says({ ...WUF, tabH: 200 }, /no backing/, {}, 'a plate too low to back the weld'); says({ wWeb: 1 }, /does not reach/, { turn: 90, beam: 'W16x36' }, 'no groove weld at a column\'s web'); says({ ...WUF, wWeb: 2, preq: 2 }, /AISC 358 has|there is none in AISC 358/, { turn: 90, beam: 'W16x36' }, 'none is prequalified at a web'); says({ cwT: 6 }, /6 mm thick/, { turn: 90, beam: 'W16x36' }, 'thin seats');
}
{   // protected zone and demand critical welds
  const { m, out } = model(joint({ ...RBS, preq: 1 })), b = L.build(m.state), beam = b.byId.get(out.b); near(beam.protect.start, 110 + 340 - 6, 0.11, 'to the far end of the cut, on the beam'); same(b.welds.filter((w) => w.dc).length, 3, 'its three groove welds are demand critical');
  same(L.build(model(joint(RBS)).m.state).welds.some((w) => w.dc), false, 'unnamed, none is');
  m.change('plate', (tx) => { tx.addHole(out.b, { face: 'web', x: 300, y: 0, d: 22 }); }); ok(problems(L.build(m.state)).some((x) => /holes that are not/.test(x)), 'a hole in it is said');
  const bp = beam.profile, z = (type, p) => Se.zoneLength({ type, params: { ...p } }, bp);
  near(z('moment', { flangeJoin: 1, preq: 2 }), bp.d, 1e-9, 'welded web: d'); near(z('endplate', { ...L.DEFAULTS_OF.endplate, ...EP, epreq: 1 }), 25 + Math.min(bp.d, 3 * bp.bf), 1e-9, '4E'); near(z('endplate', { ...L.DEFAULTS_OF.endplate, ...EP, epreq: 2, epsL: 170 }), 25 + 170 + Math.min(bp.d / 2, 3 * bp.bf), 1e-9, '4ES');
}
{   // a stub welded on in the shop is one assembly with its column: its welds are shop welds
  const { m, out } = model(joint(W)); m.change('stub', (tx) => tx.updateMember(out.b, { attach: out.c })); const b = L.build(m.state), k = L.markParts(b); same(k.asmOf.get(out.b), out.c, 'the stub is in the column\'s assembly');
}
{   // the copy for 0.10: without what it does not know, and said
  const { m } = model(joint({ ...RBS, preq: 1 })), b = L.build(m.state), old = Older.olderModel(m, { built: b, marks: L.markParts(b) }); same([JSON.parse(old.model.toJSON({ refs: false })).version, old.seismic], [10, 1], 'the copy has the version of its plain settings (VERSION_CONN) and no longer that of a prequalified joint, and one connection lost something');
}
K.done();
