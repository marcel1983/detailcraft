#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-joints-meet.mjs — different connections at one node: beam connection, gussets and stiffeners at a column; tab and gusset at a tube; base plate and brace gusset.
 * What fits does not overlap, what overlaps is said by one of the joints it belongs to, no bolt is listed twice, and it is the same turned in plan and mirrored.
 * Run: node bin/test-detailcraft-joints-meet.mjs. Exit 0 = pass.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
await load('conn-all.js');
const [M, B, G, K, Br, Cl] = await Promise.all(['model.js', 'build.js', 'geom.js', 'conn-kinds.js', 'conn-bracing.js', 'clash.js'].map(load));
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra !== '' ? ': ' + extra : '')); } };

/** A column with a beam on each side, braces above and below them, and what joins them. foot: a base plate, with braces down to it. */
export function node({ col = 'W14x90', rot = 0, beam = 'W18x50', conn = 'sheartab', params = {}, sides = [1, -1], up = [1, -1], brace = 'HSS4x4x1/4', gusset = {}, foot = null, footSides = [1, -1], yaw = 0, hand = 1 } = {}) {
  const m = new M.Model(M.starterState('node')), a = yaw * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), at = (x, z) => [1000 + hand * x * c, 500 + hand * x * s, z], reach = 2800, ids = m.change('make', (tx) => {
    const column = tx.addMember({ type: 'column', profile: col, start: at(0, 0), end: at(0, 9000), rotation: rot + yaw }), beams = sides.map((k) => tx.addMember({ type: 'beam', profile: beam, start: at(0, 4600), end: at(k * 6000, 4600), position: 'middle' }));
    const joints = conn ? beams.map((b) => tx.addConnection({ type: conn, beam: b, end: 'start', column, params })) : [];
    for (const k of sides) for (const v of up) tx.addMember({ type: 'brace', profile: brace, start: at(0, 4600), end: at(k * reach, 4600 + v * reach), position: 'middle' });
    const base = foot && tx.addConnection({ type: 'baseplate', column, params: foot }); if (foot) for (const k of footSides) tx.addMember({ type: 'brace', profile: brace, start: at(0, 0), end: at(k * reach * 0.6, reach * 0.6), position: 'middle' });
    return { column, beams, joints, base };
  });
  ids.gussets = m.change('gussets', (tx) => Br.findBraceNodes(m.state).map((q) => tx.addConnection(K.newOne(tx.s, { ...q, params: gusset }))));
  const b = B.build(m.state);
  return { m, b, ids, said: (id) => b.problems.filter((p) => p.ref === id).map((p) => p.text), clashes: Cl.clashCheck(m.state, b).clashes };
}
/** Bolts that stand in one place. */
const twice = (b) => { const seen = new Set(); return b.bolts.filter((q) => { const k = G.add(q.head, G.mul(G.norm(q.axis), q.grip / 2)).map(Math.round).join(); return seen.has(k) || !seen.add(k); }).length; };
/** Overlaps that neither of the joints of the two parts speaks of. */
const unsaid = (n) => n.clashes.filter((q) => { const of = [q.aPart, q.bPart].map((id) => n.b.byId.get(id)?.conn).filter(Boolean); return !of.some((id) => n.said(id).length); });
const show = (q) => q.map((x) => `${x.aPart} | ${x.bPart} ${x.depth.toFixed(1)}`).join(', ');

// ---- what fits together ----
const FITS = {
  'shear tabs': {}, 'shear tabs at the web': { rot: 90 }, 'end plates': { conn: 'endplate' }, 'clip angles': { conn: 'clipangle' }, 'clip angles at the web': { conn: 'clipangle', rot: 90 }, tees: { conn: 'tee' },
  'end plate and stiffeners': { conn: 'endplate', params: { cstSides: 2 }, sides: [1] }, 'welded flanges, a larger clip': { conn: 'moment', params: { flangeJoin: 1 }, gusset: { brClip: 40 } }, 'welded flanges, stiffeners and a doubler': { conn: 'moment', params: { flangeJoin: 1, dblT: 8, cstSides: 2 }, sides: [1], gusset: { brClip: 40 } },
  'gusset with angles': { gusset: { brTo: 1 } }, 'gusset with a tab': { gusset: { brTo: 2 } }, 'gusset with an end plate': { conn: 'endplate', gusset: { brTo: 3 } }, 'gusset to the beam only': { gusset: { brTo: 4 } }, 'clip angles and gusset with angles': { conn: 'clipangle', gusset: { brTo: 1 } },
  'tabs on a tube': { col: 'HSS10x10x1/2', params: { tubeWay: 1 } }, 'tab on a tube, gusset with a tab': { col: 'HSS10x10x1/2', params: { tubeWay: 1 }, gusset: { brTo: 2 } }, 'plate through a tube': { col: 'HSS10x10x1/2', params: { tubeWay: 2 }, sides: [1] }, 'tabs on a round tube': { col: 'HSS8.625x0.322', params: { tubeWay: 1 } },
  'gussets on a base plate': { foot: { width: 900, length: 900 } }, 'gussets on a base plate, web side': { foot: { width: 900, length: 900 }, rot: 90 }, 'gussets on a base plate, tube': { foot: { width: 900, length: 900 }, col: 'HSS10x10x1/2', params: { tubeWay: 1 } },
};
for (const [name, o] of Object.entries(FITS)) {
  const first = node(o), count = (n) => [n.b.parts.length, n.b.bolts.length, n.b.welds.length].join(), sides = (o.sides || [1, 1]).length, want = sides * 2 + (o.foot ? 2 : 0);
  for (const [k, more] of [['as drawn', {}], ['turned', { yaw: 37 }], ['mirrored', { yaw: 90, hand: -1 }]]) {
    const n = k === 'as drawn' ? first : node({ ...o, ...more }), at = name + ', ' + k;
    ok(!n.b.problems.some((p) => p.hard), at + ': all is built', n.b.problems.filter((p) => p.hard).map((p) => p.text).join(' | ')); ok(n.ids.gussets.length === want && n.ids.gussets.every((id) => n.b.byId.has(id + '.gusset')), at + ': its gussets', n.ids.gussets.length);
    ok(!n.clashes.length, at + ': nothing overlaps', show(n.clashes)); ok(!twice(n.b), at + ': no bolt is there twice', twice(n.b)); ok(count(n) === count(first), at + ': the same parts', count(n));
  }
}

// ---- what does not fit is said ----
const SAID = {
  'flange plates under the gussets': [{ conn: 'moment' }, /runs into a part of another connection: (Top|Bottom) flange plate/], 'a backing bar in the corner': [{ conn: 'moment', params: { flangeJoin: 1 } }, /Backing bar.* larger corner clip/], 'an end plate past the flanges': [{ conn: 'endplate', params: { extTop: 90, extBottom: 90 } }, /: End plate/],
  'the same, a gusset with an end plate': [{ conn: 'endplate', params: { extTop: 90, extBottom: 90 }, gusset: { brTo: 3 } }, /: End plate/], 'the same, a gusset with angles': [{ conn: 'endplate', params: { extTop: 90, extBottom: 90 }, gusset: { brTo: 1 } }, /: End plate/], 'a thick one, a gusset off the column': [{ conn: 'endplate', params: { tp: 40, extTop: 90, extBottom: 90 }, gusset: { brTo: 4 } }, /: End plate/],
  'a haunch': [{ conn: 'endplate', params: { haunchD: 200 }, sides: [1] }, /: (End plate|Haunch)/], 'a seat': [{ conn: 'clipangle', params: { seat: 1 } }, /: Seat angle/], 'a long tab on a tube': [{ col: 'HSS10x10x1/2', params: { tubeWay: 1, rows: 7 }, sides: [1] }, /: Shear tab/],
  'stiffeners of two end plates': [{ conn: 'endplate', params: { cstSides: 2 } }, /turn off one of the two/], 'stiffeners of two welded beams': [{ conn: 'moment', params: { flangeJoin: 1, cstSides: 2 }, gusset: { brClip: 40 } }, /turn off one of the two/],
  'base stiffeners under the gussets': [{ foot: { width: 900, length: 900, stiffeners: 4 } }, /: Base stiffener/],
};
for (const [name, [o, re]] of Object.entries(SAID)) { const n = node(o), q = unsaid(n); ok(n.clashes.length > 0, name + ': they overlap'); ok(!q.length, name + ': none unsaid', show(q)); ok(n.b.problems.some((p) => re.test(p.text)), name + ': in plain words', n.b.problems.map((p) => p.text).join(' | ')); ok(!twice(n.b), name + ': no bolt twice'); }
{ const n = node({ conn: 'endplate', params: { cstSides: 2 }, sides: [1] }); ok(!n.b.problems.length, 'one end plate\'s stiffeners alone: nothing to say', n.b.problems.map((p) => p.text).join()); }

// ---- two beams at a web share their bolts: listed once, with the gussets there ----
for (const conn of ['endplate', 'clipangle']) { const one = node({ conn, rot: 90, sides: [1] }), two = node({ conn, rot: 90 }), own = (n) => n.b.bolts.filter((q) => n.ids.joints.includes(q.conn)), inWeb = (n) => own(n).filter((q) => Math.abs(q.axis[0]) > 0.9); ok(inWeb(two).length === inWeb(one).length && inWeb(two).length > 0, conn + ': one bolt through the web for both beams', inWeb(two).length + ' for ' + inWeb(one).length); }

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) { console.log(`joints that meet: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0); }
