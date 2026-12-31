#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-autopilot.mjs — connection autopilot (0.8 round 2, EG.73): which joint gets which connection, sizes by hand, the end shear's bolt
 * count (AISC 360-16 J3.6 numbers), the upgrade to an end plate, joints left for the person, one undo step, nothing added twice; girders, beams
 * over columns, sections no tab is for, splices only where nothing holds the ends, bolts that no longer fit, and a frame of 1,000 members.
 *   node bin/test-autopilot.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Model, starterState } = await load('model.js'), { build } = await load('build.js'), A = await load('autopilot.js'), { sampleModel } = await load('sample.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } };
const near = (a, b, e = 0.01) => Math.abs(a - b) <= e;

// bolt strength by hand: 20 mm A325-N: 0.75 × 372 × 314.16 mm² = 87.65 kN
ok(near(A.boltShearKN(20, 'A325'), 87.65, 0.05), 'bolt: 20 mm A325 = 87.65 kN (' + A.boltShearKN(20) + ')');
ok(near(A.boltShearKN(20, 'A490'), 107.7, 0.1), 'bolt: 20 mm A490 = 107.7 kN');
ok(A.boltFor(200) === 16 && A.boltFor(300) === 20 && A.boltFor(600) === 22 && A.boltFor(900) === 24, 'bolt diameter by depth');

// a model made by hand: two columns, three beams (one into a column web, one skew), a brace
const m = new Model(starterState());
const col = (x, y) => m.change('c', (tx) => tx.addMember({ type: 'column', profile: 'W10x49', start: [x, y, 0], end: [x, y, 4000] }));
const c1 = col(0, 0), c2 = col(6000, 0);
const b1 = m.change('b', (tx) => tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 4000], end: [6000, 0, 4000] }));
const p0 = A.propose(m.state, {});
const types = p0.items.map((i) => i.conn.type).sort().join();
ok(p0.counts.baseplate === 2, 'a base plate under each column');
ok(p0.counts.sheartab === 2 && !p0.counts.endplate, 'both beam ends: shear tabs by default (' + types + ')');
ok(p0.items.every((i) => i.conn.params && i.rule), 'every item carries its parameters and its rule');
// moment beams → end plates
const p1 = A.propose(m.state, { moment: [b1] });
ok(p1.counts.endplate === 2 && !p1.counts.sheartab, 'a moment beam gets end plates at both ends');
// the base plate by hand: W10x49: d 253, bf 254 → 253+150=403 → 425; 254+150 → 425
const bp = p0.items.find((i) => i.conn.type === 'baseplate').conn.params;
ok(bp.length === 425 && bp.width === 425 && bp.tp === 25 && bp.sx === 325, 'base plate 425 × 425, rods 325 apart (' + bp.length + '×' + bp.width + ')');
// end shear sizes the tab: W16x26 d≈400; 200 kN → ceil(200/ (20mm bolt 87.65)) = 3 rows
const p2 = A.propose(m.state, { reactionKN: 200 });
const st = p2.items.find((i) => i.conn.type === 'sheartab').conn.params;
ok(st.boltD === 20 && st.rows === 3, '200 kN end shear: 3 bolts of 20 mm (' + st.rows + ')');
const p3 = A.propose(m.state, { uniformKNm: 40 });   // 40 × 6 / 2 = 120 kN → 2 bolts
ok(p3.items.find((i) => i.conn.type === 'sheartab').vars.kn === 120, 'uniform 40 kN/m on 6 m: 120 kN each end');
// too much shear: a flange-face joint upgrades to an end plate, else it is left
const p4 = A.propose(m.state, { reactionKN: 450 });
ok(p4.items.some((i) => i.rule === 'upgrade' && i.conn.type === 'endplate'), '450 kN does not fit in a W16 web: end plate chosen (' + p4.items.map((i) => i.rule).join() + ')');
const p5 = A.propose(m.state, { reactionKN: 5000 });
ok(p5.left.some((l) => l.code === 'no-fit') && p5.left.length === 2, '5000 kN: left for the person, both ends');
const pr = A.autopilotProblems(p5);
ok(pr.length === 2 && pr[0].severity === 'note' && pr[0].source.name === 'detailcraft.autopilot' && /bolts/.test(pr[0].text), 'left joints speak Problems');
// apply: one undo step, and nothing twice
const before = m.undoStack.length;
m.change('Autopilot', (tx) => A.apply(tx, p0));
ok(m.state.connections.length === 4 && m.undoStack.length === before + 1, 'applied: 4 connections in one undo step');
ok(build(m.state).problems.filter((p) => p.hard).length === 0, 'the built model has no hard problems');
ok(A.propose(m.state, {}).items.length === 0, 'run again: nothing left to add');
m.undo();
ok(m.state.connections.length === 0, 'one undo takes them all back');
// the sample frame
const sm = sampleModel();
const ps = A.propose(sm.state, {});
ok(ps.items.length >= 0 && ps.items.every((i) => ['sheartab', 'endplate', 'baseplate', 'splice', 'gusset', 'mitre', 'capplate'].includes(i.conn.type)), 'the sample frame: ' + ps.items.length + ' proposals');
const m2 = new Model(sm.state);
m2.change('auto', (tx) => A.apply(tx, A.propose(m2.state, {})));
ok(A.propose(m2.state, {}).items.length === 0, 'the sample frame, applied: nothing left');
// ---- each joint gets a connection that can be made there, or is listed with its reason ----
const beam = (profile, start, end, o = {}) => ({ type: 'beam', profile, start, end, ...o }), column = (profile, x, y, z0, z1) => ({ type: 'column', profile, start: [x, y, z0], end: [x, y, z1] });
const made = (...list) => { const q = new Model(starterState()); q.change('m', (tx) => { for (const x of list) tx.addMember(x); }); return q; };
const kinds = (p) => p.items.map((i) => i.conn.type + ' ' + i.about).sort().join(), codes = (p) => p.left.map((l) => l.code + ' ' + l.about.map((a) => a.id).join('>')).sort().join();
const whole = (q, p, what) => {   // added as they are: all of them stand, and a second run has nothing more to add
  q.change('auto', (tx) => A.apply(tx, p)); const hard = build(q.state).problems.filter((x) => x.hard), again = A.propose(q.state);
  ok(!hard.length && !again.items.length && codes(again) === codes(p), what + ': all can be made, nothing twice, the same left (' + hard.map((x) => x.text).join() + ' / ' + kinds(again) + ' / ' + codes(again) + ')');
};
const G = beam('W18x35', [0, 0, 4000], [8000, 0, 4000]);
{ // 1: a beam end on a girder
  const q = made(G, beam('W12x26', [4000, 0, 4000], [4000, 6000, 4000]), beam('W12x26', [4000, -6000, 4000], [4000, 0, 4000])), p = A.propose(q.state);
  ok(kinds(p) === 'sheartab m2,sheartab m3' && !p.left.length, 'girder: a shear tab each side, no splice through it (' + kinds(p) + ' / ' + codes(p) + ')');
  ok(p.free.length === 4, 'the four ends that meet nothing are counted apart (' + p.free.length + ')'); whole(q, p, 'girder');
  const s = A.propose(made(beam('W12x26', [0, 0, 4000], [8000, 0, 4000]), beam('W24x68', [4000, 0, 4000], [4000, 6000, 4000])).state, { reactionKN: 400 });
  ok(!s.items.length && codes(s) === 'no-girder m2>m1' && s.left[0].vars.max < s.left[0].vars.need, 'a girder too shallow for the bolts: listed, with how many fit (' + codes(s) + ')');
  const mo = A.propose(made(G, beam('W12x26', [4000, 0, 4000], [4000, 6000, 4000])).state, { moment: ['m2'] });
  ok(kinds(mo) === 'sheartab m2' && codes(mo) === 'moment-girder m2>m1', 'a moment beam at a girder: a shear tab, and it is said');
  const k = A.propose(made(G, beam('W12x26', [4000, 0, 4000], [7000, 1900, 4000])).state);
  ok(!k.items.length && codes(k) === 'cannot m2>m1' && k.left[0].vars.why, 'a skew whose holes miss the beam: listed with the reason');
  const w = A.propose(made(G, beam('C10x15.3', [4000, -3000, 4254], [4000, 3000, 4254])).state);
  ok(!w.items.length && codes(w) === 'over m2>m1', 'a purlin over a rafter with no cleat: listed');
}
{ // 2: beams on both sides of a column
  const q = made(column('W12x50', 6000, 0, 0, 4000), beam('W16x26', [0, 0, 3500], [6000, 0, 3500]), beam('W16x26', [6000, 0, 3500], [12000, 0, 3500])), p = A.propose(q.state);
  ok(kinds(p) === 'baseplate m1,sheartab m2,sheartab m3', 'both sides of a column: two tabs, no splice (' + kinds(p) + ')'); whole(q, p, 'column between');
  ok(kinds(A.propose(made(beam('W16x26', [0, 0, 4000], [6000, 0, 4000]), beam('W16x26', [6000, 0, 4000], [12000, 0, 4000])).state)) === 'splice m1', 'nothing between them: a splice');
  ok(codes(A.propose(made(column('W12x50', 0, 0, 0, 4000), column('W12x40', 0, 0, 4000, 8000)).state)) === 'sizes m1>m2', 'two sizes in line: listed');
  const o = made(column('W12x50', 6000, 0, 0, 4000), beam('W16x26', [0, 0, 3500], [6000, 0, 3500]), beam('W16x26', [6000, 0, 3500], [12000, 0, 3500])); o.change('s', (tx) => tx.addConnection({ type: 'splice', a: 'm2', aEnd: 'end', b: 'm3' }));
  const was = JSON.stringify(o.state.connections), r = A.propose(o.state);
  ok(kinds(r) === 'baseplate m1' && codes(r) === 'spliced m2>m1,spliced m3>m1' && JSON.stringify(o.state.connections) === was, 'a splice that is there already stays, and both beams are listed (' + codes(r) + ')');
}
{ // 3: sections no shear tab is for
  for (const profile of ['HSS8x4x1/4', 'L4x4x1/4']) { const q = made(column('W10x49', 0, 0, 0, 4000), beam(profile, [0, 0, 3500], [6000, 0, 3500])), p = A.propose(q.state); ok(kinds(p) === 'baseplate m1' && codes(p) === 'no-kind m2>m1', profile + ': no tab, listed (' + kinds(p) + ' / ' + codes(p) + ')'); whole(q, p, profile); }
  ok(kinds(A.propose(made(column('W10x49', 0, 0, 0, 4000), beam('C10x20', [0, 0, 3500], [6000, 0, 3500])).state)) === 'baseplate m1,sheartab m2', 'a channel keeps its shear tab');
}
{ // 4: a beam over a column
  const C = column('W10x49', 4000, 0, 0, 4000), q = made(C, G), p = A.propose(q.state);
  ok(kinds(p) === 'baseplate m1,capplate m1' && !p.left.length, 'over a column: a cap plate (' + kinds(p) + ')'); whole(q, p, 'over a column');
  const h = made(C, G, beam('W12x26', [4000, 0, 4000], [4000, 5000, 4000])), r = A.propose(h.state);
  ok(kinds(r) === 'baseplate m1,sheartab m3' && codes(r) === 'cap-held m1>m2', 'another beam at the head of the column: no cap plate, listed (' + kinds(r) + ' / ' + codes(r) + ')'); whole(h, r, 'head held');
  ok(kinds(A.propose(made(C, G, beam('W12x26', [4000, 0, 3000], [4000, 5000, 3000])).state)) === 'baseplate m1,capplate m1,sheartab m3', 'a beam lower on the column does not stop it');
}
{ // 5: another profile after the connection was made
  const q = made(column('W10x49', 0, 0, 0, 4000), beam('W24x68', [0, 0, 3500], [6000, 0, 3500])); q.change('auto', (tx) => A.apply(tx, A.propose(q.state)));
  const was = JSON.stringify(q.state.connections); ok(!A.propose(q.state).tight.length, 'four bolts fit a W24');
  q.change('p', (tx) => tx.updateMember('m2', { profile: 'W10x22' }));
  const p = A.propose(q.state), x = p.tight[0], pr = A.autopilotProblems(p)[0];   // W10x22: 225.6 mm between fillets, a tab of 4 at 75 and 45 at the ends = 315; (225.6 - 90) / 75 = 1.8, so 2
  ok(p.tight.length === 1 && x.vars.rows === 4 && x.vars.fit === 2 && x.vars.l === 315, 'a W10 takes 2: ' + JSON.stringify(x));
  ok(pr.code === 'auto.web-rows' && pr.severity === 'warning' && pr.about[0].kind === 'conn' && !p.items.length && JSON.stringify(q.state.connections) === was, 'a warning on the connection, and the connection as it was');
  q.change('r', (tx) => tx.updateConnection(x.conn, { rows: x.vars.fit })); ok(!A.propose(q.state).tight.length, 'with the bolts it says, nothing more to say');
}
{ // 6: one piece that may not change does not stop the others
  const F = [column('W10x49', 0, 0, 0, 4000), column('W10x49', 6000, 0, 0, 4000), beam('W16x26', [0, 0, 3500], [6000, 0, 3500])];
  const q = made(...F); q.change('l', (tx) => tx.setLocked(['m1'], true)); const p = A.propose(q.state);
  ok(kinds(p) === 'baseplate m2,sheartab m3' && codes(p) === 'locked m1>m3,locked-one m1', 'a locked column: listed at both its places (' + kinds(p) + ' / ' + codes(p) + ')'); whole(q, p, 'one locked'); ok(A.autopilotProblems(p, { labelOf: (id) => 'P' + id })[0].about.map((a) => a.label).join() === 'Pm1,Pm3', 'in Problems each piece has its own mark');
  const n = made(...F); n.change('l', (tx) => tx.setLocked(['m1', 'm2', 'm3'], true)); ok(!A.propose(n.state).items.length, 'all of them locked: nothing');
  const { rawSend, Md } = await import('../tools/detailcraft-test/send-kit.mjs'), r = new Md.Model(Md.emptyState('F')); r.change('m', (tx) => { for (const x of F) tx.addMember(x); }); const ids = r.state.members.map((x) => x.id); rawSend(r, [ids[2]]);
  const s = A.propose(r.state); ok(kinds(s) === 'baseplate ' + ids[0] + ',baseplate ' + ids[1] && s.left.length === 2 && s.left.every((l) => l.code === 'sent' && l.vars.send), 'a beam sent to production: listed at both ends (' + kinds(s) + ' / ' + codes(s) + ')'); whole(r, s, 'one sent');
}
{ // 7: miters, when they are asked for
  const eave = [column('W12x50', 0, 0, 0, 5000), column('W12x50', 12000, 0, 0, 5000), beam('W16x26', [0, 0, 5000], [6000, 0, 6000]), beam('W16x26', [6000, 0, 6000], [12000, 0, 5000])], two = { mitres: true };
  const q = made(...eave), p = A.propose(q.state, two); ok(kinds(p) === 'baseplate m1,baseplate m2,mitre m3,sheartab m3,sheartab m4' && !p.left.length, 'a portal frame: a miter at the ridge, tabs at the eaves (' + kinds(p) + ')');
  const steps = q.undoStack.length; q.change('a', (tx) => A.apply(tx, p)); ok(!A.propose(q.state, two).items.length, 'a second run puts none where a tab is'); q.undo(); ok(!q.state.connections.length && q.undoStack.length === steps, 'and one undo takes all back');
  const three = made(beam('W12x26', [0, 0, 4000], [5000, 0, 3000]), beam('W12x26', [0, 0, 4000], [-5000, 0, 3000]), beam('W12x26', [0, 0, 4000], [5000, 0, 6000])), r = A.propose(three.state, two);
  ok(r.items.length === 1, 'three ends in one point: one miter, not two on one end (' + r.items.map((i) => i.conn.a + '-' + i.conn.b).join() + ')'); three.change('a', (tx) => A.apply(tx, r)); ok(three.state.connections.length === 1 && !A.propose(three.state, two).items.length, 'and it can be added');
}
{ // 8: a steep beam: at its upper end the holes would be open to the end of the web
  const q = made(column('W12x50', 0, 0, 0, 7000), column('W12x50', 6000, 0, 0, 7000), beam('W12x26', [0, 0, 3500], [6000, 0, 4500])), p = A.propose(q.state);
  ok(kinds(p) === 'baseplate m1,baseplate m2,sheartab m3' && codes(p) === 'cannot m3>m2', 'listed at that end (' + kinds(p) + ' / ' + codes(p) + ')'); whole(q, p, 'steep');
}
{ // a frame of 1,000 members: 48 columns of five storeys, beams on their lines, two beams a bay on the girders
  const q = made(...[1, 2, 3, 4, 5].flatMap((l) => Array.from({ length: 48 }, (_, n) => [Math.floor(n / 6), n % 6]).flatMap(([i, j]) => { const x = i * 8000, y = j * 8000, z = l * 4000; return [
    { type: 'column', profile: 'W12x50', start: [x, y, z - 4000], end: [x, y, z] }, ...(i < 7 ? [beam('W18x35', [x, y, z], [x + 8000, y, z])] : []), ...(j < 5 ? [beam('W16x26', [x, y, z], [x, y + 8000, z])] : []),
    ...(i < 7 && j < 5 ? [1, 2].map((k) => beam('W12x26', [x + k * 2667, y, z], [x + k * 2667, y + 8000, z])) : [])]; })).flat());
  ok(q.state.members.length === 1000 || q.state.members.length === 1005, 'members: ' + q.state.members.length);
  const t0 = performance.now(), p = A.propose(q.state), ms = performance.now() - t0, columns = new Set(q.state.members.filter((x) => x.type === 'column').map((x) => x.id)), beams = q.state.members.length - columns.size;
  ok(p.counts.baseplate === 48 && p.counts.splice === 192 && p.items.filter((i) => i.conn.type === 'splice').every((i) => columns.has(i.conn.a) && columns.has(i.conn.b)), 'splices in columns only: ' + JSON.stringify(p.counts));
  ok(p.counts.sheartab === beams * 2 && !p.left.length && !p.free.length, 'both ends of each beam: ' + p.counts.sheartab + ' of ' + beams * 2);
  ok(ms < 3000, 'in ' + Math.round(ms) + ' ms');
  whole(q, p, 'the large frame');
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
