#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-own-edit.mjs — a connection of the user's while it is edited (app/own-edit.js, own-trial.js, own-picture.js) and pieces made only where
 * something is so (own-def.js `when`): what each change leaves, what it refuses and says, made-up members to try it on, and the picture of it.
 * Run: node bin/test-detailcraft-own-edit.mjs. Exit 0 = pass.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const [M, B, D, E, T, P, A, S] = await Promise.all(['model.js', 'build.js', 'own-def.js', 'own-edit.js', 'own-trial.js', 'own-picture.js', 'own-apart.js', 'own-state.js'].map(load));
await load('conn-all.js');
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra !== '' ? ': ' + String(extra).slice(0, 500) : '')); } };
const same = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), name, JSON.stringify(a) + ' is not ' + JSON.stringify(b));
const clean = (d, name) => { const r = D.cleanOwn(d); ok(!!r.own, name + ' is a good definition', JSON.stringify(r.error)); return r.own; };
const TAB = {
  name: 'My shear plate', place: 'column', face: 'flange', slope: 20,
  nums: [{ key: 'gap', name: 'Gap', v: 12, min: 5, max: 40 }, { key: 'rows', name: 'Rows', v: 3, whole: true, min: 2, max: 8 }, { key: 'step', name: 'Spacing', v: 75 }, { key: 'edge', name: 'Edge', v: 35 }, { key: 't', name: 'Thickness', v: 10 }],
  ends: { beam: ['joint.x', '=gap'] },
  pieces: [{ key: 'p1', name: 'Plate', on: 'support', steel: 'A36', thick: '+y', long: '+z', x: { lo: ['joint.x', 0], size: 110 }, y: { lo: ['beam.yw1', 0], size: '=t' }, z: { mid: ['beam.zm', 0], size: '=(rows-1)*step+2*edge' } }],
  bolts: [{ key: 'b1', axis: 'y', a: { at: [['joint.x', 60]] }, b: { mid: ['p1.zm', 0], n: '=rows', step: '=step' }, d: 20, hole: 22, grade: 'A325', over: 30, through: [{ on: 'p1' }, { on: 'beam' }] }],
  welds: [{ on: ['support', 'p1'], kind: 'fillet', size: 6, both: true, line: [[['joint.x', 0], ['p1.y1', 0], ['p1.z0', 0]], [['joint.x', 0], ['p1.y1', 0], ['p1.z1', 0]]] }],
};
const state = new M.Model().state;

// ---- tried on made-up members, at every sort of place ----
const base = T.sampleBase(state, TAB), at = T.tryAt(base, TAB);
ok(at.ok, 'a beam at a column is made up and the connection is made there', at.why);
same(at.value('=rows*step'), 225, 'a formula worked out there'); same(at.names.get('rows'), 3, 'a number there'); ok(at.names.get('beam_d') > 100, 'a size of the member there');
ok(at.planes.y.includes('beam.yw1') && at.planes.z.includes('support.z1') && at.planes.x.includes('joint.x'), 'the faces there are to follow', JSON.stringify(at.planes));
ok(T.tryAt(T.sampleBase(state, { ...TAB, face: 'web' }), { ...TAB, face: 'web' }).J.face === 'web', 'a web connection is tried at a web');
for (const place of ['girder', 'pair', 'foot', 'top']) {
  const blank = { name: 'x', place, nums: [], pieces: [], bolts: [], welds: [] }, b = T.sampleBase(state, blank), t0 = T.tryAt(b, blank), r = E.addPlate(blank, (p) => t0.planes[p.split('.')[1][0]].includes(p));
  ok(!!t0.J, place + ': the members are made up'); clean(r.own, place + ': an added plate'); const t = T.tryAt(b, r.own); ok(t.ok, place + ': the plate is made', t.why);
}
ok(T.tryAt(T.withSizes(base, TAB, { beam: 'W24x68', support: 'W14x90' }), TAB).ok, 'on other sections');
{ const t = T.tryAt(T.withSizes(base, TAB, { beam: 'W8x10' }), { ...TAB, nums: TAB.nums.map((n) => (n.key === 'rows' ? { ...n, v: 5 } : n)) }); ok(!t.ok && t.why.length > 10, 'too tall for a small beam: said', t.why); }

// ---- the picture ----
for (const view of ['side', 'front', 'top', 'space']) { const p = P.jointPicture(at, { view, piece: 'p1', mark: { axis: 'x', at: 0 } }); ok(p.lines.length > 20 && p.box.every(Number.isFinite) && p.glow.length > 0, view + ': there is a picture', p.lines.length); ok((view === 'side' || view === 'top') === (p.marks.length > 0), view + ': the plane shows as a line only from the side'); }
{ const p = P.jointPicture(at, { view: 'side' }), b = at.built.byId.get('j1.p1'); const g = []; for (let x = p.box[0]; x < p.box[2]; x += 10) for (let y = p.box[1]; y < p.box[3]; y += 10) g.push(p.at(x, y)); ok(!!b && g.includes('p1') && g.includes(null), 'a place of the picture says its piece'); }
ok(P.jointPicture(at, { view: 'side', piece: 'b1' }).glow.length === 3, 'a group of bolts shown in color');

// ---- changes ----
{
  const r = E.dropPiece(TAB, 'p1'); ok(r.own && r.own.pieces.length === 0 && r.own.bolts.length === 0 && r.own.welds.length === 0 && r.welds === 1 && r.bolts === 1, 'a plate goes with its weld and its bolts, and it is said', JSON.stringify(r));
  const two = E.copyPiece(TAB, 'p1', 'Other plate'); clean(two.own, 'a copy'); same([two.key, two.own.welds.length, two.own.welds[1].line[0][1][0]], ['p2', 2, 'p2.y1'], 'a copy has its own weld, on its own sides');
  const tied = E.setAt(two.own, 'pieces', 'p2', { y: { hi: ['p1.y0', 0], size: 8 } }), no = E.dropPiece(tied, 'p1'); ok(!no.own && no.why.includes('Other plate'), 'what follows it is named and it stays', no.why);
  ok(E.dropBolts(E.setAt(two.own, 'pieces', 'p2', { z: { lo: ['b1.z1', 20], size: 50 } }), 'b1').why?.includes('Other plate'), 'bolts that a piece follows stay too');
  const n = E.dropNum(TAB, 'step'); clean(n.own, 'without a number'); same([n.n, n.own.pieces[0].z.size, n.own.bolts[0].b.step], [2, '=(rows-1)*75+2*edge', 75], 'its value is put where it was used');
  same(T.tryAt(base, n.own).built.byId.get('j1.p1').length, at.built.byId.get('j1.p1').length, 'the steel is the same');
  const k = E.renameNum(TAB, 'edge', 'side_edge'); clean(k.own, 'a name changed'); same(k.own.pieces[0].z.size, '=(rows-1)*step+2*side_edge', 'in every formula'); ok(E.renameNum(TAB, 'edge', 'rows').why && E.renameNum(TAB, 'edge', 'Beam d').why && E.renameNum(TAB, 'edge', 'beam_d').why, 'a name that is taken or cannot be read');
  const g = E.addBolts(E.dropBolts(TAB, 'b1').own, 'p1', 'beam'); clean(g.own, 'bolts added'); ok(T.tryAt(base, g.own).built.bolts.length === 2, 'and made', T.tryAt(base, g.own).why);
  const w = E.addWeld(E.dropWeld(TAB, 0).own, 'p1', 'support'); clean(w.own, 'a weld added'); ok(T.tryAt(base, w.own).built.welds.length === 1, 'and made', T.tryAt(base, w.own).why);
}
for (const [s, v] of [['75', 75], ['2*50', 100], ['1.5in', 38.1], ['=rows*2', '=rows*2'], ['rows*2', '=rows*2'], ['beam_d/2', '=beam_d/2'], ['-10', -10]]) same(E.readFormula(s, TAB).v, v, 'typed: ' + s);
for (const [s, has] of [['', 'number'], ['=row*2', 'rows'], ['=(rows', 'bracket'], ['=rows+', 'end'], ['=rows*alert(1)', 'alert'], ['=' + '1+'.repeat(70) + '1', '120']]) { const r = E.readFormula(s, TAB); ok(r.v === undefined && r.why.includes(has), 'refused and said: ' + s, r.why); }
{ const e = D.cleanOwn(E.setAt(TAB, 'pieces', 'p1', { z: { lo: ['p9.z0', 0], size: 5 } })).error; ok(S.ownFault(e, TAB).includes('Plate') && !S.ownFault(e, TAB).includes('pieces.'), 'a fault names the piece', S.ownFault(e, TAB)); }

// ---- only where something is so ----
const IF = (() => { const d = structuredClone(TAB); d.pieces.push({ key: 'p2', name: 'Stiffener', on: 'support', when: ['=beam_d', '>', 350], steel: 'A36', thick: '+z', long: '+x', x: { lo: ['joint.x', 0], size: 80 }, y: { lo: ['p1.y1', 0], size: 40 }, z: { lo: ['p1.z0', 0], size: 8 } }); d.welds.push({ on: ['support', 'p2'], kind: 'fillet', size: 6, both: true, long: 40 }); d.welds.unshift({ on: ['p1', 'p2'], kind: 'fillet', size: 5, line: [[['joint.x', 0], ['p1.y1', 0], ['p2.z1', 0]], [['joint.x', 80], ['p1.y1', 0], ['p2.z1', 0]]] }); return d; })();
clean(IF, 'one with a condition');
{
  const small = T.tryAt(base, IF), big = T.tryAt(T.withSizes(base, IF, { beam: 'W16x36' }), IF);
  ok(small.ok && big.ok, 'it is made on both', small.why + big.why); ok(!small.built.byId.get('j1.p2') && !!big.built.byId.get('j1.p2'), 'the piece only on the deep beam');
  same([small.built.welds.length, big.built.welds.length], [1, 3], 'nor welds to a piece that is not there'); same(small.built.infos.get('j1').welds, [1], 'which welds those are');
  same(small.says, [], 'and nothing is said of them');
  const none = T.tryAt(base, { ...TAB, pieces: [{ ...TAB.pieces[0], when: [1, '>', 2] }] }); same([none.built.bolts.length, none.built.byId.get('m1').holes.length, none.built.welds.length], [0, 0, 0], 'bolts that would hold one thing are not made, nor their holes');
  ok(!T.tryAt(base, { ...IF, pieces: IF.pieces.map((p) => (p.when ? { ...p, when: ['=1/(rows-3)', '>', 1] } : p)) }).ok, 'a condition that cannot be worked out stops it');
  for (const bad of [['=nope', '>', 1], ['1', '>', 1], [1, 'like', 1], [1, '>'], '1>2']) ok(!!D.cleanOwn({ ...TAB, pieces: [{ ...TAB.pieces[0], when: bad }] }).error, 'a condition that is not one: ' + JSON.stringify(bad));
  for (const [t, beam] of [['small', 'W12x26'], ['deep', 'W16x36']]) {
    const m = new M.Model(); let id; m.change('x', (tx) => { const c = tx.addMember({ type: 'column', profile: 'W10x49', material: 'A992', start: [0, 0, 0], end: [0, 0, 6000], rotation: 0, position: 'middle' }), b = tx.addMember({ type: 'beam', profile: beam, material: 'A992', start: [0, 0, 4000], end: [4000, 0, 4000], rotation: 0, position: 'top' }); id = tx.addConnection({ type: 'ownend', beam: b, end: 'start', column: c, extra: { own: tx.putOwn(IF) } }); });
    const a = B.build(m.state), n = a.parts.length; if (t === 'small') ok(A.planApart(m.state, id).ok, 'taken apart where a piece is not made', A.planApart(m.state, id).why); same(n, t === 'small' ? 3 : 4, t + ': the parts');
    same(M.Model.fromJSON ? M.Model.fromJSON(JSON.parse(JSON.stringify(m.toJSON ? m.toJSON() : m.state))).state.ownConns : m.state.ownConns, m.state.ownConns, 'kept in the file');
  }
}
// ---- in a model opened again the numbers of new things are long (history/ids.js) ----
{
  const m = new M.Model({ ...new M.Model().state, seq: 9007199254000000 }); let own, c; m.change('x', (tx) => { own = tx.putOwn(TAB); const a = tx.addMember({ type: 'column', profile: 'W10x49', material: 'A992', start: [0, 0, 0], end: [0, 0, 6000], rotation: 0, position: 'middle' }), b = tx.addMember({ type: 'beam', profile: 'W12x26', material: 'A992', start: [0, 0, 4000], end: [4000, 0, 4000], rotation: 0, position: 'top' }); c = tx.addConnection({ type: 'ownend', beam: b, end: 'start', column: a, extra: { own } }); });
  ok(own.length === 17, 'a long id', own); same(m.connection(c)?.extra?.own, own, 'a joint keeps a connection whose id is long'); ok(B.build(m.state).byId.has(c + '.p1'), 'and it is built');
}
{ const two = E.copyPiece(TAB, 'p1', 'Other plate').own, r = T.tryAt(base, two); ok(r.says.some((x) => x.includes('Other plate')), 'two pieces in the same space are said', JSON.stringify([r.why, r.says])); same(at.says, [], 'a good one has nothing to say'); }
{ const two = E.addPlate(TAB, () => true), t0 = T.tryAt(base, two.own), r = E.layAlong(two.own, t0, two.key, 'z'), c = clean(r.own, 'a plate laid flat'), p = T.tryAt(base, c).built.byId.get('j1.' + two.key); same([p.profile.t, Math.abs(p.frame.v[2])], [10, 1], 'its thickness is up and down'); ok(E.layAlong(TAB, at, 'p1', 'z').why, 'not while bolts go through it the old way'); }
// ---- numbers nothing uses ----
{ const d = { ...TAB, nums: [...TAB.nums, { key: 'spare', name: 'Spare', v: 1 }, { key: 'half', name: 'Half', v: '=spare/2' }] }; same(E.unused(d), ['spare', 'half'], 'numbers nothing uses are found'); same(E.withoutSpare(d, new Set(['half'])).nums.length, TAB.nums.length + 1, 'and only those asked for are left out'); same(E.withoutSpare(TAB, new Set(['gap'])), TAB, 'one in use stays'); }
same([E.readFormula('12,5', TAB).why.includes('12.5'), E.readFormula('12.5', TAB).v], [true, 12.5], 'a decimal comma is said, not guessed');
same(P.bestSide(at).yaw === 35 || P.bestSide(at).yaw === -35, true, 'the side with the pieces');

console.log((fail ? 'FAILED ' : 'ok ') + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
