#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-stop-plate.mjs — the edge of a slab made of bent plate (cover/stop-plate.js): the flat plate and its bend, where it lies, what a change of the slab says of it, and that nothing is made or moved by itself. Numbers by hand.
 *   node bin/test-detailcraft-stop-plate.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js');
I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 700), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b)), near = (a, b, m, tol = 0.02) => ok([a].flat(9).length === [b].flat(9).length && [a].flat(9).every((v, i) => Math.abs(v - [b].flat(9)[i]) <= tol), m, `${say(a)} vs ${say(b)}`);
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 5).join(' | ')); } };
const Md = await load('model.js'), Bu = await load('build.js'), Cb = await load('cover/cover-build.js'), Ds = await load('cover/deck-supports.js'), Sp = await load('cover/stop-plate.js'), Bd = await load('bend.js'), Gm = await load('geom.js'), Xf = await load('transform.js');

const Z = 4000, T = 165.1, W = 3048, H = 6096, copy = (v) => JSON.parse(JSON.stringify(v));
function floor(stops = [{ edge: 'c1', kind: 'plate' }], slab = {}) {
  const m = new Md.Model(Md.emptyState('Plates')), id = {}; m.change('a', (tx) => { for (const [a, b] of [[[0, 0], [0, H]], [[W, 0], [W, H]], [[0, 0], [W, 0]], [[0, H], [W, H]]]) tx.addMember({ type: 'beam', profile: 'W16x31', position: 'top', start: [...a, Z], end: [...b, Z] }); id.s = tx.addRc({ kind: 'slab', x: W / 2, y: H / 2, z: Z + T, L: W + 600, B: H, t: T, rot: 0, bot: { on: false }, ...slab }); });
  const d = Ds.deckFor(m.state, Bu.build(m.state), id.s, { shape: 'C3', dir: 0 }); m.change('d', (tx) => { id.d = tx.addCover({ ...d, deck: { ...d.deck, stops } }); }); return { m, id };
}
const built = (m) => { const b = Bu.build(m.state); b.covers = Cb.coversMade(m.state, b); return b; }, made = ({ m, id }) => built(m).covers.get(id.d), said = (F) => made(F).problems.find((p) => p.why === 'stop-plate')?.vars ?? null, rec = ({ m, id }) => m.state.covers.find((w) => w.id === id.d).deck.stops, plates = (F) => F.m.state.members.filter((q) => q.type === 'plate'), make = (F, edge = null, o) => { const M = made(F); let ids; F.m.change('p', (tx) => { ids = Sp.makePlates(tx, M, edge, o); }); return ids; };

await part('the plate', () => {
  const F = floor(), before = JSON.stringify(F.m.state), M = made(F); eq(said(F), { n: 1, edges: ['c1'] }, 'asked for and not made'); eq([M.stops.length, M.stops[0].kind, M.stops[0].n, plates(F).length], [1, 'plate', 0, 0], 'the build makes none'); const ids = make(F); eq(ids.length, 2, '6096: two of 3048'); eq([rec(F), said(F)], [[{ edge: 'c1', kind: 'plate', ids }], null], 'its edge knows them, and all is right'); const P = plates(F), p = P[0];
  near([Math.hypot(...p.end.map((v, i) => v - p.start[i])), p.bends[0].at, p.bends[0].r], [435.262 - 280.6 + 280.569, 275.381 - 280.6 + 280.569, 6.35], 'the flat plate and its bend: 280.569 on the flange, 165.1 up', 0.01); eq([p.profile, p.bends[0].angle, Bd.check(p.bends, 435.23, 6.35)], ['PL6.35x3048', 90, null], 'it can be bent');
  const part1 = built(F.m).parts.find((q) => q.member === p.id), L = part1.bends, tip = (x, v) => { const [q, a] = Bd.formed(L, v, x); return Gm.toWorld(part1.frame, a, 0, q, part1.voff); }; near(tip(part1.length, -3.175)[0], W + 300, 'its outer face is the edge of the slab'); near(tip(part1.length, 0)[2], Z + T, 'it goes up to the top'); near(tip(0, -3.175)[2], Z, 'it lies on the flange'); near(tip(0, 0)[0], W + 300 - 280.569, 'with 50.8 on it'); near(part1.weight ?? 0.00635 * 0.435231 * 3.048 * 7850, 66.13, 'and weighs', 0.05);
  const edge = F.m.state.members.find((q) => q.type === 'beam' && q.start[0] === W && q.end[0] === W).id; eq(P.map((q) => [q.attach, q.weld]), [[edge, undefined], [edge, undefined]], 'on its beam, without a size of weld'); F.m.undo(); eq(JSON.stringify(F.m.state.covers), JSON.stringify(JSON.parse(before).covers), 'one undo takes the record'); eq(plates(F).length, 0, 'and the plates');
});
await part('the slab changes', () => {
  const F = floor(); make(F); const was = copy(plates(F)); F.m.change('t', (tx) => tx.updateRc(F.id.s, { t: 180, z: Z + 180 })); eq([said(F), plates(F)], [{ n: 1, edges: ['c1'] }, was], 'it is said, and they have not changed'); const ids = make(F, 'c1'); eq([said(F), plates(F).map((m) => m.id), ids.length], [null, ids, 2], 'made again: the old ones are gone'); F.m.change('e', (tx) => tx.updateRc(F.id.s, { L: W + 700 })); eq(said(F)?.n, 1, 'farther out'); F.m.undo(); eq(said(F), null, 'and back');
  F.m.change('w', (tx) => tx.updateMember(ids[0], { profile: 'PL6.35x2900' })); eq(said(F)?.n, 1, 'one that was made narrower'); F.m.undo(); F.m.change('x', (tx) => tx.removeMembers([ids[0]])); eq([rec(F)[0].ids, said(F)?.n], [[ids[1]], 1], 'one that was deleted is not named any more');
});
await part('the floor goes as a whole', () => {
  const all = (m, id) => [{ kind: 'rc', id: id.s }, ...m.state.members.map((q) => ({ kind: 'member', id: q.id }))]; for (const [name, xf] of [['moved', Xf.moveXf(100, 200, 0)], ['turned', Xf.rotateXf([0, 0], 33)], ['mirrored', Xf.mirrorXf([0, 0], [0, 1000])], ['mirrored the other way', Xf.mirrorXf([0, 0], [1000, 0])]]) {
    const F = floor([{ edge: 'all', kind: 'plate' }], { B: 6700 }); make(F); eq(said(F), null, 'made'); F.m.change('go', (tx) => Xf.transformRefs(tx, F.m.state, all(F.m, F.id), xf)); eq(said(F), null, name + ': the odd piece may be at the other end, and they close the edge as before'); const id = plates(F).find((p) => +p.profile.split('x')[1] > 3000).id; F.m.change('cut', (tx) => tx.removeMembers([id])); eq(said(F)?.n, 1, name + ': one that is gone is still told'); }
});
await part('others', () => {
  const F = floor([{ edge: 'all', kind: 'plate' }]); const ids = make(F, null, { t: 9.525, max: 4000 }); eq([rec(F).map((q) => q.edge), ids.length, said(F)], [['all', 'c0', 'c1', 'c2', 'c3'], 6, null], 'every edge has its own record; 4000 and 2096, and one of 3648'); eq(new Set(plates(F).map((p) => p.profile)).size, 3, 'of 9.525'); const G = made(F); let n; F.m.change('d', (tx) => { n = Sp.dropPlates(tx, G, 'c1'); }); eq([n, plates(F).length, said(F)?.edges], [2, 4, ['c1']], 'taken away');
  const s = floor([{ edge: 'c1', kind: 'plate' }], { B: 6146 }); make(s); near(plates(s).map((p) => +p.profile.split('x')[1]), [3048, 1549, 1549], 'no sliver of 50'); const one = floor([{ edge: 'c0', kind: 'sheet' }]); eq(make(one, 'c0'), [], 'where no plate was asked for none is made'); eq(JSON.parse(one.m.toJSON()).covers[0].deck.stops, [{ edge: 'c0', kind: 'sheet' }], 'and nothing changes');
  const H2 = floor([{ x: 0, y: 0, side: 1, kind: 'plate', over: 20 }], { open: [{ x: 0, y: 0, w: 900, h: 600 }] }); const q = make(H2); eq([q.length, rec(H2)], [1, [{ x: 0, y: 0, side: 1, kind: 'plate', over: 20, ids: q }]], 'a side of an opening'); const a = plates(H2)[0]; ok(a.start[0] > a.end[0], 'which looks into the opening', a);
});
await part('a copy has none', () => {
  const F = floor(), ids = make(F), w = copy(F.m.state.covers[0]); F.m.change('c', (tx) => { const s = tx.addRc({ ...copy(tx.s.rc.elements[0]), id: undefined, x: 20000 }); const { id, phase, ...r } = w; F.id.e = tx.addCover({ ...r, on: { slab: s } }); }); const L = F.m.state.covers.map((c) => c.deck.stops[0].ids); eq(L, [ids, undefined], 'the plates are of the first one'); const beam = F.m.state.members[0].id, G = floor([{ edge: 'c1', kind: 'plate', ids: [beam] }]); eq(rec(G), [{ edge: 'c1', kind: 'plate' }], 'and a beam is no edge plate: it is never taken away');
});

console.log(fail ? `${fail} failed, ${pass} passed` : `ok: ${pass} checks`); process.exit(fail ? 1 : 0);
