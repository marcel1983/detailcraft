#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-own-checks.mjs — what a connection of the user's refuses or warns about (app/own-check.js, own-contact.js, own-make.js): holes too small, too
 * large, twice or cut open, bolts that hold one thing or run into steel, copes that leave nothing, welds past the steel, too long or twice, no room for a nut, two
 * things in the same space; how long its welds are; formulas with fractions.
 * Run: node bin/test-detailcraft-own-checks.mjs. Exit 0 = pass.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const [M, B, D, N, E] = await Promise.all(['model.js', 'build.js', 'own-def.js', 'own-num.js', 'own-edit.js'].map(load));
await load('conn-all.js');
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra !== '' ? ': ' + extra : '')); } };
const same = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), name, JSON.stringify(a) + ' is not ' + JSON.stringify(b));
const near = (a, b, name, tol = 0.01) => ok(Math.abs(a - b) <= tol, name, a + ' is not ' + b);

const TAB = {
  name: 'My shear plate', place: 'column', face: 'flange', slope: 20,
  nums: [{ key: 'gap', name: 'Gap', v: 12, min: 5, max: 40 }, { key: 'rows', name: 'Rows', v: 3, whole: true, min: 2, max: 8 }, { key: 'step', name: 'Spacing', v: 75 }, { key: 'edge', name: 'Edge', v: 35 }, { key: 't', name: 'Thickness', v: 10 }],
  ends: { beam: ['joint.x', '=gap'] },
  pieces: [{ key: 'p1', name: 'Plate', on: 'support', steel: 'A36', thick: '+y', long: '+z', x: { lo: ['joint.x', 0], size: 110 }, y: { lo: ['beam.yw1', 0], size: '=t' }, z: { mid: ['beam.zm', 0], size: '=(rows-1)*step+2*edge' } }],
  bolts: [{ key: 'b1', axis: 'y', a: { at: [['joint.x', 60]] }, b: { mid: ['p1.zm', 0], n: '=rows', step: '=step' }, d: 20, hole: 22, grade: 'A325', over: 30, through: [{ on: 'p1' }, { on: 'beam' }] }],
  welds: [{ on: ['support', 'p1'], kind: 'fillet', size: 6, both: true, line: [[['joint.x', 0], ['p1.y1', 0], ['p1.z0', 0]], [['joint.x', 0], ['p1.y1', 0], ['p1.z1', 0]]] }],
};
function base({ beam = 'W12x26', col = 'W10x49', back = false, rise = 0, rot = 0, dir = [1, 0] } = {}) {
  const m = new M.Model(); let ids;
  m.change('x', (tx) => {
    const c = tx.addMember({ type: 'column', profile: col, material: 'A992', start: [0, 0, 0], end: [0, 0, 6000], rotation: rot, position: 'middle' });
    const a = [0, 0, 4000], b = [4000 * dir[0], 4000 * dir[1], 4000 + rise];
    ids = [tx.addMember({ type: 'beam', profile: beam, material: 'A992', start: back ? b : a, end: back ? a : b, rotation: 0, position: 'top' }), c];
  });
  return { m, beam: ids[0], col: ids[1], end: back ? 'end' : 'start' };
}
const put = (x, def = TAB, extra = {}) => { let id; x.m.change('own', (tx) => { const own = tx.putOwn(def); id = tx.addConnection({ type: 'ownend', beam: x.beam, end: x.end, column: x.col, extra: { own, ...extra } }); }); return id; };
const made = (x, id) => { const b = B.build(x.m.state); return { b, p: b.byId.get(id + '.p1'), bolts: b.bolts.filter((q) => q.conn === id), welds: b.welds.filter((q) => q.conn === id), bad: b.problems.filter((q) => q.ref === id) }; };

const P1 = TAB.pieces[0], B1 = TAB.bolts[0], W1 = TAB.welds[0], nums = (o) => TAB.nums.map((n) => (n.key in o ? { ...n, v: o[n.key], min: undefined, max: undefined } : n));
const run = (def, geo = {}, extra = {}) => { const c = D.cleanOwn(def); if (c.error) return { text: 'not a definition: ' + JSON.stringify(c.error) }; const x = base(geo), r = made(x, put(x, def, extra)); return { ...r, text: r.bad.map((q) => q.text).join(' | '), hard: r.bad.some((q) => q.hard) }; };
/** Not made, and the reason has these words. */
const no = (name, def, has, geo) => { const r = run(def, geo); ok(r.hard && !r.p && !r.bolts?.length && has.test(r.text), name, r.text || 'it was made without a word'); };
/** Made, with a warning that has these words. */
const warn = (name, def, has, geo) => { const r = run(def, geo); ok(!r.hard && !!r.bolts && has.test(r.text), name, r.text || 'nothing was said'); return r; };
const clear = (name, def, geo) => { const r = run(def, geo); ok(!r.text, name + ': nothing to say', r.text); return r; };
const plate = (key, more) => ({ key, name: key === 'p2' ? 'Filler' : key, on: 'support', steel: 'A36', thick: '+y', long: '+z', x: { lo: ['joint.x', 0], size: 110 }, y: { hi: ['beam.yw0', 0], size: 8 }, z: { mid: ['beam.zm', 0], size: 220 }, ...more });

// ---- holes and bolts ----
clear('a good one', TAB);
no('a hole of one piece smaller than the bolt', { ...TAB, bolts: [{ ...B1, through: [{ on: 'p1' }, { on: 'beam', hole: 10 }] }] }, /20 mm bolt does not go through a 10 mm hole/);
no('a hole twice the bolt', { ...TAB, bolts: [{ ...B1, hole: 40 }] }, /40 mm hole is too big for a 20 mm bolt/);
no('that of one piece too', { ...TAB, bolts: [{ ...B1, through: [{ on: 'p1', hole: 60 }, { on: 'beam' }] }] }, /60 mm hole is too big/);
warn('a hole larger than an oversized one', { ...TAB, bolts: [{ ...B1, hole: 32 }] }, /32 mm holes for 20 mm bolts/);
no('bolts through a plate nobody listed', { ...TAB, pieces: [P1, plate('p2')], bolts: [{ ...B1, over: 45 }] }, /run into Filler, which has no hole/);
no('and one in the air between two', { ...TAB, pieces: [P1, plate('p2'), plate('p3', { y: { hi: ['p2.y0', 0], size: 8 } })], bolts: [{ ...B1, through: [{ on: 'p1' }, { on: 'beam' }, { on: 'p3' }] }] }, /run into Filler/);
clear('listed, it is made', { ...TAB, pieces: [P1, plate('p2')], bolts: [{ ...B1, through: [...B1.through, { on: 'p2' }] }], welds: [W1, { on: ['support', 'p2'], kind: 'fillet', size: 6, along: true, both: false }] });
no('bolts that hold one piece', { ...TAB, bolts: [{ ...B1, through: [{ on: 'p1' }] }] }, /hold only one piece/);
no('two walls of one piece are one piece', { ...TAB, bolts: [{ ...B1, axis: 'z', a: { at: [['joint.x', 60]] }, b: { at: [['beam.ym', 50]] }, through: [{ on: 'beam', wall: 2 }] }] }, /hold only one piece/);
no('the same bolt twice', { ...TAB, bolts: [{ ...B1, a: { at: [['joint.x', 60], ['joint.x', 60]] } }] }, /same hole is there twice/);
no('two groups in the same place', { ...TAB, bolts: [B1, { ...B1, key: 'b2' }] }, /same hole is there twice/);
no('a hole an edge cuts', { ...TAB, bolts: [{ ...B1, a: { at: [['p1.x1', -8]] } }] }, /cut open by an edge of Plate/);
no('a slot an edge cuts', { ...TAB, bolts: [{ ...B1, a: { at: [['joint.x', 80]] }, through: [{ on: 'p1', slot: { run: 50, way: 'x' } }, { on: 'beam' }] }] }, /cut open by an edge of Plate/);
warn('a bolt much too long', { ...TAB, bolts: [{ ...B1, over: 3000 }] }, /mm long and hold only/);
{ const RIB = { ...TAB, pieces: [P1, plate('p2', { on: 'p1', name: 'Rib', thick: '+z', long: '+x', x: { lo: ['p1.x0', 0], hi: ['p1.x1', 0] }, y: { lo: ['p1.y1', 0], size: 60 }, z: { lo: ['b1.zm', 12], size: 8 } })], welds: [W1, { on: ['p1', 'p2'], kind: 'fillet', size: 6, along: true, both: true }] }; warn('a rib where the head goes', RIB, /no room for a head or a nut: Rib is in the way/); clear('a rib away from it', { ...RIB, pieces: [P1, { ...RIB.pieces[1], z: { lo: ['b1.zm', 34], size: 8 } }] }); }
no('every condition leaves everything out', { ...TAB, pieces: [{ ...P1, when: [1, '>', 2] }] }, /None of its pieces, bolts or welds is made here/);

// ---- the beam: its flanges, its copes, its end ----
no('rows that reach the flange', { ...TAB, nums: nums({ rows: 5, step: 70 }) }, /runs into the flange of the beam|outside the steel of the beam/, { beam: 'W12x26' });
{ const r = warn('a plate taller than the web is high', { ...TAB, pieces: [{ ...P1, z: { mid: ['beam.zm', 0], size: 400 } }] }, /the beam and Plate are in the same space/); ok(!!r.p, 'it is drawn'); }
const cope = (list) => ({ ...TAB, slope: undefined, copes: list });
no('a cope longer than the beam', cope([{ side: 'top', x: ['joint.x', 18000], z: ['beam.z1', -40] }]), /more than the beam, which is [\d.]+ mm/);
no('two copes that meet', cope([{ side: 'top', x: ['joint.x', 100], z: ['beam.zm', -40] }, { side: 'bottom', x: ['joint.x', 100], z: ['beam.zm', 40] }]), /nothing is left of the beam/);
no('a cope through the holes', cope([{ side: 'top', x: ['joint.x', 100], z: ['beam.zm', -40] }]), /outside the steel of the beam|cut open by an edge of the beam/);
clear('a plain cope', cope([{ side: 'top', x: ['joint.x', 40], z: ['beam.z1', -30] }]));
warn('the end of the beam in its support', { ...TAB, ends: { beam: ['joint.x', -5] }, nums: TAB.nums.filter((n) => n.key !== 'gap') }, /the column or beam that holds it are in the same space|are in the same space/);

// ---- welds ----
const w = (o) => ({ ...TAB, welds: [{ on: ['support', 'p1'], kind: 'fillet', size: 6, ...o }] }), line = (a, b) => [a, b].map((v) => [['joint.x', 0], ['p1.y1', 0], v]);
no('a weld line past the plate', w({ both: true, line: line(['p1.z0', -22], ['p1.z1', 22]) }), /goes past the end of the steel/);
no('a little past', w({ both: true, line: line(['p1.z0', -6], ['p1.z1', 0]) }), /goes past the end of the steel/);
no('more weld than there is place for', w({ long: 15000 }), /two pieces touch along \d+ mm at most/);
no('the same weld twice', { ...TAB, welds: [W1, W1] }, /already welded/);
no('a line there and back', w({ line: [...line(['p1.z0', 0], ['p1.z1', 0]), line(['p1.z0', 0], ['p1.z0', 0])[0]] }), /already welded/);
no('both sides, and one of them again', { ...TAB, welds: [W1, { ...W1, both: undefined, line: W1.line.map((q) => [q[0], ['p1.y0', 0], q[2]]) }] }, /already welded/);
clear('a line on each side', { ...TAB, welds: [{ ...W1, both: undefined }, { ...W1, both: undefined, line: W1.line.map((q) => [q[0], ['p1.y0', 0], q[2]]) }] });
warn('legs larger than the plate', w({ size: 40, both: true, along: true }), /40 mm legs on a 10 mm plate/);
{ const len = (def, geo, i = 0) => { const r = run(def, geo); ok(!r.hard && r.welds?.length > i, 'the weld is made', r.text); return r.welds?.[i]?.length; };
  near(len(w({ both: true, along: true })), 440, 'along: both sides of the edge that touches');
  near(len({ ...w({ both: true, along: true }), pieces: [{ ...P1, long: '+x' }] }), 440, 'whichever way the plate is drawn');
  near(len({ ...w({ along: true }), pieces: [{ ...P1, long: '+x' }] }), 220, 'one side');
  near(len({ ...w({ around: true }) }), 2 * (220 + 10), 'all round the edge of a plate');
  const RIB = { ...TAB, pieces: [P1, { key: 'p2', name: 'Seat', on: 'support', steel: 'A36', thick: '+z', long: '+x', x: { lo: ['joint.x', 0], size: 120 }, y: { mid: ['beam.ym', 0], size: 180 }, z: { hi: ['beam.z0', 0], size: 12 } }, { key: 'p3', name: 'Rib', on: 'p2', steel: 'A36', thick: '+y', long: '+z', x: { lo: ['joint.x', 0], size: 90 }, y: { mid: ['beam.ym', 0], size: 10 }, z: { hi: ['p2.z0', 0], size: 200 } }], welds: [{ on: ['support', 'p2'], kind: 'fillet', size: 6, both: true, along: true }, { on: ['p2', 'p3'], kind: 'fillet', size: 6, both: true, along: true }, { on: ['support', 'p3'], kind: 'fillet', size: 6, both: true, along: true }] };
  same(run(RIB).welds?.map((q) => Math.round(q.length)), [360, 180, 400], 'a seat and its rib: what each edge has');
}
{ // a cap on a tube: the tube's outline, once
  const cap = (weld) => ({ name: 'Cap', place: 'top', nums: [], pieces: [{ key: 'p1', name: 'Cap', on: 'column', steel: 'A36', thick: '+x', long: '+z', x: { hi: ['joint.x', 0], size: 16 }, y: { mid: ['column.ym', 0], size: 320 }, z: { mid: ['column.zm', 0], size: 320 } }], bolts: [], welds: [{ kind: 'fillet', size: 6, ...weld }] });
  for (const [n, weld] of [['around', { on: ['p1', 'column'], around: true }], ['named the other way', { on: ['column', 'p1'], around: true }], ['along', { on: ['column', 'p1'], along: true, both: true }]]) {
    const m = new M.Model(); let id, c; m.change('x', (tx) => { c = tx.addMember({ type: 'column', profile: 'HSS8x8x3/8', material: 'A500 Gr B', start: [0, 0, 0], end: [0, 0, 3000], rotation: 0, position: 'middle' }); id = tx.addConnection({ type: 'ownfoot', column: c, end: 'end', extra: { own: tx.putOwn(cap(weld)) } }); });
    const b = B.build(m.state), q = b.welds.find((x) => x.conn === id); ok(!!q, 'cap ' + n + ': it is made', b.problems.map((p) => p.text).join()); near(q?.length, b.byId.get(c).profile.perimeter, 'cap ' + n + ': the tube\'s outline, once', 1);
  }
}

// ---- formulas ----
{
  const val = (v, sizes = [['beam_d', 310], ['beam_tw', 6]]) => { const r = N.numbers([{ key: 'rows', v: 3 }, { key: 'step', v: 75 }, { key: 'gap', v: 12 }, { key: 'a', v }], {}, sizes); return r.error ? r.error.code : Math.round(r.names.get('a') * 1e6) / 1e6; };
  for (const [f, v] of [['=75/2+80', 117.5], ['=(rows-1)*75/2+110', 185], ['=beam_d*1/2', 155], ['=gap*3/4+100', 109], ['=100-75/2', 62.5], ['=6-1/2', 5.5], ['=2*3/4', 1.5], ['=8/2/2', 2], ['=1.5in/2', 19.05], ['=-75/2', -37.5], ['=12−4/2', 10], ['=ceil(75/2)', 38]]) { same(N.formulaFault(f, (n) => ['rows', 'step', 'gap', 'beam_d'].includes(n)), null, 'taken: ' + f); same(val(f), v, 'worked out: ' + f); }
  same(val('=75/0'), 'divide', 'by zero'); ok(!!N.formulaFault('=4 7/16', () => true), 'two numbers side by side are not one');
  const d = { ...TAB, bolts: [{ ...B1, a: { at: [['joint.x', '=step/2+22.5']] } }] }, r = E.dropNum(d, 'step'); ok(!!D.cleanOwn(r.own).own, 'a number put in the place of its name', JSON.stringify(D.cleanOwn(r.own).error)); same(run(r.own).bolts?.map((q) => Math.round(q.head[2])), run(d).bolts?.map((q) => Math.round(q.head[2])), 'the same steel');
  const small = E.dropNum({ ...d, nums: d.nums.map((n) => (n.key === 'step' ? { ...n, v: -0.0000001 } : n)) }, 'step'); same(N.formulaFault(small.own.bolts[0].a.at[0][1], () => true), null, 'a very small number too');
}
console.log('own-checks: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
