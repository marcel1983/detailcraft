#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-deck-lay.mjs — steel deck as it is laid (cover/deck.js, cover/deck-supports.js, cover-build.js, fix.js, cover-list.js): its supports and levels, the direction proposed, the start line, lengths and joints,
 * bearing, openings, fasteners, weight and lists. By keys and numbers, not by sentences. Invented floors only.
 *   node bin/test-detailcraft-deck-lay.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js'), t = I.t;
I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 700), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b)), near = (a, b, m, tol = 1e-6) => ok([a].flat().length === [b].flat().length && [a].flat().every((v, i) => Math.abs(v - [b].flat()[i]) <= tol), m, `${a} vs ${b}`);
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 4).join(' | ')); } };
const Md = await load('model.js'), Bu = await load('build.js'), Cb = await load('cover/cover-build.js'), De = await load('cover/deck.js'), Ds = await load('cover/deck-supports.js'), Cl = await load('cover/cover-list.js'), Mk = await load('marks.js'), Ge = await load('gen-make.js'), La = await load('cover/lay.js'), Sh = await load('cover/shapes.js'), St = await load('cover/deck-steps.js'), Fa = await load('cover/faces.js'), madeShape = (s) => Sh.shapeOf(s);

const BAY = 9144, T = 165.1, Z = 4000, W = 914.4, at = (n, d) => Array.from({ length: n + 1 }, (_, i) => i * d);
/** A floor: a slab from 0, 0, beams across its x whose tops touch it, and one along each of its sides in y. */
function floor({ L = BAY, B = BAY, t: thick = T, x = at(3, 3048), up = {}, sides = [0, B], slab = {}, askew = 0, profile = 'W16x31', open = [] } = {}) {
  const m = new Md.Model(Md.emptyState('Deck')), id = { b: [] };
  m.change('made', (tx) => {
    const line = (a, b, z, p) => tx.addMember({ type: 'beam', profile: p, position: 'top', start: [...a, z], end: [...b, z] });
    id.b = x.map((v, i) => line([v, 0], [v + Math.tan(askew * Math.PI / 180) * B, B], Z - thick + (up[i] ?? up.all ?? 0), profile)); id.g = sides.map((v) => line([0, v], [L, v], Z - thick + (up.sides ?? 0), 'W16x31'));
    id.s = tx.addRc({ kind: 'slab', name: 'S-1', x: L / 2, y: B / 2, z: Z, L, B, t: thick, open, bot: { on: false }, ...slab });
  }); return { m, id };
}
const built = (m) => { const b = Bu.build(m.state); b.covers = Cb.coversMade(m.state, b); return b; }, make = (m, slab, o = {}) => { const w = Ds.deckFor(m.state, built(m), slab, { shape: 'C3', label: '22', t: Sh.thicknessOf(Sh.shapeOf('C3'), '22'), ...o }); let id; m.change('deck', (tx) => { id = tx.addCover(w); }); return id; }, madeOf = (m, id) => built(m).covers.get(id);
const why = (M) => M.problems.map((p) => p.why).sort(), prob = (M, k) => M.problems.filter((p) => p.why === k).map((p) => p.vars), wides = (M) => M.laid.pieces.map((p) => Math.round(p.u1 * 1000 - p.u0 * 1000) / 1000), times = (n, v) => Array(n).fill(v), deckOn = (o = {}, c = {}) => { const { m, id } = floor(o), d = make(m, id.s, c); return { m, id, d, M: madeOf(m, d) }; };

await part('a bay', () => {
  const { m, id, d, M } = deckOn(); eq([M.supports.length, M.dir, M.slab, M.lost], [4, 0, id.s, null], 'four beams, the ribs along x'); near([M.plane.o[2], M.above], [Z - T, T - 76.2], 'its underside is that of the slab', 1e-3); eq(M.laid.pieces.map((p) => [p.len, p.kind]), times(10, [9144, 'whole']), 'ten whole sheets'); eq([M.laid.area.waste, M.w.start, why(M)], [0, -9144, []], 'nothing is lost, and nothing is said');
  const n = [0, 1, 2].map((i) => M.plane.u[(i + 1) % 3] * M.plane.s[(i + 2) % 3] - M.plane.u[(i + 2) % 3] * M.plane.s[(i + 1) % 3]); near(n, [0, 0, 1], 'it looks up'); near(M.metres * 0.9144, 83.6127, 'm2', 1e-3); near([M.metre / 0.9144, M.weight], [8.3001, 693.99], 'the weight of 22 gauge', 0.01);
  m.change('turn', (tx) => tx.editCover(d, { deck: { dir: 90 }, start: 0 })); eq(madeOf(m, d).supports.length, 2, 'turned, two');
  const S = De.slabFace(m.state.rc.elements[0], { deck: { dir: 0 } }); eq(S.ring.map((p) => p.map((v) => Math.round(v))), [[0, 0], [0, 9144], [-9144, 9144], [-9144, 0]], 'its edge, measured from the origin of the project'); eq([S.depthUnder, S.edges, S.holes], [T, null, []], 'and what else its slab gives'); eq([De.slabFace(null, {}), De.slabFace({ kind: 'wall' }, {})], [null, null], 'no slab');
});

await part('longer, higher', () => {
  const { m, id, d } = deckOn(); const long = (L) => m.change('l', (tx) => tx.updateRc(id.s, { L, x: L / 2 })), up = (z) => m.change('z', (tx) => tx.updateRc(id.s, { z }));
  long(12000); near(madeOf(m, d).laid.area.covered / 1e6, 109.728, '12 by 9.144', 1e-3); m.undo();
  up(Z + 100); let M = madeOf(m, d); eq([M.supports.length, prob(M, 'deck-gap').map((v) => [v.d, v.n, v.ids.length])], [0, [[100, 6, 3]]], '100 higher: all its beams are under it'); eq(Ds.seatFor(M), -100, 'by how much it comes down'); eq([prob(M, 'deck-bare'), prob(M, 'bare')], [[{ n: 10 }], []], 'nothing holds its ten sheets, which is said once'); m.undo();
  up(Z + 300); M = madeOf(m, d); eq([why(M).includes('deck-bare'), prob(M, 'deck-gap'), Ds.seatFor(M)], [true, [], null], '300 higher they are another thing'); m.undo(); eq(madeOf(m, d).supports.length, 4, 'back');
});

await part('a slab past the beams at its sides', () => {   // ribs along x, over a beam at each end; the slab goes `o` past all four
  const over = (o, by = 0, B = 6096) => { const { m, d } = deckOn({ L: 3048, B, x: [0, 3048], sides: [], slab: { L: 3048 + 2 * o, B: B + 2 * o } }, { dir: 0 }); if (by) m.change('line', (tx) => tx.editCover(d, { start: m.state.covers[0].start + by })); return madeOf(m, d); }, held = (M) => M.laid.pieces.map((p) => p.spans);
  for (const o of [0, 100, 140, 150, 180, 200, 300]) { const M = over(o); eq([prob(M, 'deck-bare'), held(M).every((n) => n === 1)], [[], true], o + ' past them: each sheet lies on two beams'); }
  for (const o of [140, 150, 180, 200]) { const M = over(o, -500), p = M.laid.pieces[0]; near(p.u1 - p.u0, 414.4, o + ', the line elsewhere: a first sheet of 414', 0.1); eq([prob(M, 'deck-bare'), p.spans], [[], 1], 'and it lies on them too'); }
  eq(prob(over(300, -500), 'deck-bare'), [{ n: 1 }], '114 of 414 over the steel: that one is said'); eq(prob(over(180, 0, BAY), 'deck-bare'), [{ n: 1 }], 'and a last strip with 180 of 360 over it, less than one rib');
  const lay = (rules, holes = []) => La.layCover({ ring: [[-180, 0], [4000, 0], [4000, 3000], [-180, 3000]], holes, supports: [0, 3000].map((s) => ({ s, u0: 0, u1: 4000, width: 100 })).concat(holes.length ? [1000, 2000].flatMap((s) => [[0, 1700], [2400, 4000]].map(([u0, u1]) => ({ s, u0, u1, width: 100 }))) : []), shape: { cover: 1000, pitch: 250 }, rules });
  eq([lay({}), lay({ rims: true })].map((q) => q.problems.map((p) => p.why)), [['bare'], []], 'a roof says how far its sheets go past the purlins, and is laid as before'); const H = [[1900, 500], [2200, 500], [2200, 2500], [1900, 2500]], n = (rules) => lay({ start: 0, ...rules }, [H]).pieces.filter((p) => p.u0 < 1900 && p.u1 > 1000).map((p) => p.spans); ok(Math.max(...n({ rims: true })) > Math.max(...n({})), 'a beam that ends short of an opening holds the sheet beside it', [n({}), n({ rims: true })]);
});

await part('the last strip', () => {
  let { M } = deckOn({ B: 31 * 304.8 }); eq([wides(M), why(M)], [[...times(10, W), 304.8], []], '31 ft: ten whole and one of a foot');
  const f = deckOn({ B: 9200 }); M = f.M; eq([wides(M), prob(M, 'deck-strip')], [[...times(10, W), 56], [{ w: 56 }]], '9200: a strip of 56, and it is said');
  const r = De.shareOut(M.w, La.outlineWith(M.ring, {}), M.shape); f.m.change('s', (tx) => tx.editCover(f.d, r)); M = madeOf(f.m, f.d); near(wides(M), [485.2, ...times(9, W), 485.2], 'shared out', 0.01); eq(why(M), [], 'nothing left to say');
  eq(wides(deckOn({ B: 800, x: at(3, 3048), sides: [0, 800] }, { dir: 0 }).M), [800], 'one sheet alone'); near(De.shareOut({ start: 100 }, [[0, 0], [9144, 0], [9144, 10], [0, 10]], { cover: W }).start, 0, 'whole sheets: none is cut', 1e-3);
});

await part('two in a row', () => {
  const { m, d } = deckOn({}, { max: 7620, deck: { pattern: '36/4' } }); let M = madeOf(m, d), s = new Set(M.supports.map((q) => q.s)); eq([...new Set(M.laid.pieces.map((p) => p.len))].sort((a, b) => a - b), [3048, 6096], '25 ft at most: 3048 and 6096'); ok(M.laid.joints.length === 10 && M.laid.joints.every((j) => s.has(j.s) && j.kind === 'butt'), 'butted on a beam'); eq([why(M), M.laid.pieces.every((p) => p.s0 >= 0 && p.s1 <= 9144)], [[], true], 'without a lap');
  // a joint put by hand stays with its sheet, also when the slab grows or the line goes another way
  m.change('c', (tx) => tx.editCover(d, { deck: { cuts: { 2: [6096] } } })); M = madeOf(m, d); const of = (X, mid) => X.laid.joints.filter((j) => { const p = X.laid.pieces.find((q) => q.col === j.col); return Math.abs((p.u0 + p.u1) / 2 - mid) < 1; }).map((j) => j.s), mid = -9144 + 2.5 * W; eq([of(M, mid), of(M, mid + W)], [[6096], [3048]], 'the third sheet has its own');
  m.change('grow', (tx) => tx.updateRc(M.slab, { B: 10144, y: 5072 })); const N = madeOf(m, d); near(Math.min(...N.ring.map((p) => p[0])), -10144, 'a metre more on the left', 1e-3); eq(of(N, mid), [6096], 'the same sheet'); ok(M.laid.pieces.every((p) => N.laid.pieces.some((q) => Math.abs(q.u0 - p.u0) < 0.01 && Math.abs(q.u1 - p.u1) < 0.01 && q.s0 === p.s0 && q.s1 === p.s1)), 'every sheet lies where it lay');
});

await part('two bays on one line', () => {
  const m = new Md.Model(Md.emptyState('Two')); let a, b; m.change('x', (tx) => { const s = (y, B) => tx.addRc({ kind: 'slab', name: 'S' + y, x: BAY / 2, y: y + B / 2, z: Z, L: BAY, B, t: T, bot: { on: false } }); for (const x of at(3, 3048)) tx.addMember({ type: 'beam', profile: 'W16x31', position: 'top', start: [x, -300, Z - T], end: [x, 20000, Z - T] }); a = s(0, BAY); b = s(BAY + 300, BAY); });
  const A = make(m, a), B = make(m, b); let M = madeOf(m, B); near(wides(M), [300, ...times(9, W), 614.4], 'on the line of its neighbour', 0.01); eq(why(M), [], 'and nothing is said');
  m.change('s', (tx) => tx.editCover(B, { start: M.w.start + 100 })); eq(prob(madeOf(m, B), 'deck-line'), [{ other: A, d: 100 }], '100 off: it is said'); eq(prob(madeOf(m, A), 'deck-line'), [], 'of the later one'); const p = De.lineUp(m.state, m.state.covers[1], A); m.change('s', (tx) => tx.editCover(B, p)); near(m.state.covers[1].start, M.w.start, 'put back on it', 1e-3); eq(why(madeOf(m, B)), [], 'good');
  m.change('t', (tx) => tx.editCover(B, { deck: { dir: 180 }, start: 0 })); eq(De.offLine(De.placeOfDeck(m.state, m.state.covers[0]), De.placeOfDeck(m.state, m.state.covers[1])) < W, true, 'the other way round they can be compared as well'); m.change('t', (tx) => tx.editCover(B, { deck: { dir: 90 } })); eq([prob(madeOf(m, B), 'deck-line'), De.lineUp(m.state, m.state.covers[1], A)], [[], null], 'ribs that run another way have no line in common');
});

await part('joists, levels', () => {
  const J = deckOn({ x: at(15, 9144 / 15), profile: 'W8x10', up: { sides: -63.5 } }); eq([J.M.supports.length, J.M.supports[3].width > 90, why(J.M)], [16, true, []], 'sixteen, and the girders under them are not told of');
  const w = (o) => { const { M, id } = deckOn(o); return [M.supports.length, M.problems.filter((p) => /^deck-(in|gap)/.test(p.why)).map((p) => [p.why, p.vars.d, p.vars.n]), id, M]; };
  eq(w({ up: { all: 4, sides: 4 } }).slice(0, 2), [4, []], '4 off: they hold it'); eq(w({ up: { all: 6, sides: 6 } }).slice(0, 2), [0, [['deck-in', 6, 6]]], '6 up: into the slab'); eq(w({ up: { all: -12, sides: -12 } }).slice(0, 2), [0, [['deck-gap', 12, 6]]], '12 down: it does not rest'); const [n, l, id, M] = w({ up: { 1: 60 } }); eq([n, l, M.levels[0].ids], [3, [['deck-in', 60, 1]], [id.b[1]]], 'one of four: named'); eq(w({ up: { all: 400, sides: 400 } })[1], [], 'what is over the slab is nothing of it');
});

await part('askew', () => {
  const { m, id } = floor({ askew: 1, sides: [] }), d = make(m, id.s, { dir: 0 }); let M = madeOf(m, d); eq([M.supports.length, prob(M, 'deck-skew').map((v) => v.n), M.skew.length], [0, [4], 4], 'a degree off: said once, for four'); const q = Ds.proposeDir(built(m), m.state.rc.elements[0]); near(q.dir, 179 + 0, 'proposed square to them', 0.01);
  m.change('t', (tx) => tx.editCover(d, { deck: { dir: q.dir } })); M = madeOf(m, d); eq([M.supports.length, prob(M, 'deck-skew')], [4, []], 'then all four');
  eq(Ds.proposeDir(built(floor({ x: [], sides: [] }).m), { kind: 'slab', x: 0, y: 0, z: Z, L: 9000, B: 4000, t: T, rot: 0, open: [] }), { dir: 90, lines: 0, bare: true }, 'without steel: along the shorter side'); eq(Ds.proposeDir(built(floor({ x: at(1, 9144) }).m), m.state.rc.elements[0]).lines, 2, 'square, two and two');
});

await part('bearing, ends', () => {
  const half = 139.7 / 2, e = (x0) => deckOn({ L: BAY, x: [x0, 3048, 6096, 9144], sides: [] }).M; const a = e(20 - half - 0.36); ok(prob(a, 'deck-bear').length === 1 && Math.abs(prob(a, 'deck-bear')[0].is - 20) < 1 && prob(a, 'deck-bear')[0].min === 38, '20 on the flange, of 38', prob(a, 'deck-bear'));
  const h = e(400); eq([prob(h, 'deck-hang'), prob(h, 'deck-bear')], [[{ len: 400 }], []], '400 past its last beam'); eq(why(e(60)), [], 'no more than the flange and a little: nothing');
  const B = deckOn({}, { max: 7620, bearing: 80 }).M; eq(prob(B, 'narrow').length, 10, 'two bearings of 80 do not go on a flange of 140');
});

await part('a slanted side, openings', () => {
  const P = [[0, 0], [9144, 0], [7144, 9144], [0, 9144]], f = floor({ slab: { outline: P, x: 0, y: 0 } }), d = make(f.m, f.id.s, { dir: 0 }), M = madeOf(f.m, d), A = (9144 + 7144) / 2 * 9144; near(M.laid.area.covered, A, 'what is covered is the slab', A / 1e6); ok(M.laid.pieces.every((p) => p.site), 'each is cut on site'); eq(prob(M, 'check'), [], 'the program agrees with itself');
  const hole = (w, o = {}) => deckOn({ open: [{ x: 0, y: 0, w, h: w }] }, o); let H = hole(200).M; eq([H.laid.pieces.length, H.laid.pieces.filter((p) => p.notches.length).every((p) => p.notches[0].site), prob(H, 'deck-open')], [10, true, [{ n: 1 }]], '200: no sheet is divided');
  const big = hole(1200); H = big.M; eq([H.laid.pieces.length, new Set(H.laid.pieces.map((p) => p.col)).size], [10, 10], 'as it lies, 1200 notches'); const big2 = deckOn({ open: [{ x: 0, y: W / 2, w: 1200, h: 1200 }] }).M; eq([big2.laid.pieces.length, big2.laid.pieces.filter((p) => p.notches.length).length], [11, 2], '1200 over the middle of one: that is divided, two are notched');
  eq(H.treats, [{ hole: 0, treat: '', note: '', x: 0, y: 0, w: 1200, h: 1200 }], 'nobody said what is done there'); big.m.change('t', (tx) => tx.editCover(big.d, { deck: { treats: [{ x: 100, y: 100, treat: 'framed', note: 'L 3x3' }] } })); H = madeOf(big.m, big.d); eq([H.treats[0].treat, H.treats[0].note, prob(H, 'deck-open')], ['framed', 'L 3x3', []], 'said');
  big.m.change('o', (tx) => tx.updateRc(big.id.s, { open: [{ x: 300, y: 300, w: 1200, h: 1200 }] })); eq(madeOf(big.m, big.d).treats[0].treat, 'framed', 'moved a little, it is the same opening'); big.m.change('o', (tx) => tx.updateRc(big.id.s, { open: [{ x: 3000, y: 300, w: 900, h: 900 }] })); eq([madeOf(big.m, big.d).treats[0].treat, big.m.state.covers[0].deck.treats.length], ['', 1], 'another opening has none, and it is not thrown away by that'); big.m.change('n', (tx) => tx.editCover(big.d, { name: 'x' })); eq(big.m.state.covers[0].deck.treats, undefined, 'but when the deck is changed');
});

await part('on a roof', () => {
  const m = new Md.Model({ ...Md.starterState('Hall'), uid: '0123456789abcdef' }); let d; m.change('r', (tx) => { const g = Ge.putGen(tx, { rec: { kind: 'portal', bays: '2x6000', purlin: '8CS2.5x070', girt: '8CS2.5x070' }, tr: t }).id; d = tx.addCover({ kind: 'deck', on: { gen: g, face: 'S1' }, was: { plane: { o: [0, 12000, 6222], u: [0, -1, 0], s: [1, 0, 0] }, outline: [[0, 0], [12000, 0], [12000, 9000], [0, 9000]] }, shape: 'B', label: '22' }); });
  const M = madeOf(m, d); eq([new Set(M.laid.pieces.map((p) => p.col)).size, M.supports.length, M.rules.lap, M.rules.ends, M.slab, M.above, M.fix.support], [14, 7, 50, 'lap', null, null, null], 'deck of a roof: 14 sheets over 7 purlins, lapped 50, no concrete'); eq(why(M).filter((q) => /^deck-(in|gap|skew|low|thin|deep|bars|loose)/.test(q)), [], 'and nothing of a slab');
});

/** A flat roof: level upright beams every 1500, each higher than the last by the slope; rise: what else one of them is up. */
function stepped(slope, { profile = 'W16x31', n = 6, rise = {}, at: up = (i) => i, bays = [0] } = {}) { const m = new Md.Model(Md.emptyState('Flat roof')), ids = []; m.change('b', (tx) => { for (const x of bays) for (let i = 0; i < n; i++) ids.push(tx.addMember({ type: 'beam', profile, position: 'top', start: [x, i * 1500, 4000 + up(i) * 1500 * slope + (rise[i] || 0)], end: [x + 9000, i * 1500, 4000 + up(i) * 1500 * slope + (rise[i] || 0)] })); }); return { m, ids }; }
const roofDeck = (m, o) => { let id; m.change('d', (tx) => { id = tx.addCover({ kind: 'deck', shape: 'B', label: '22', t: 0.749, deck: { pattern: '36/7', support: 'weld' }, ...o }); }); return madeOf(m, id); }, sloping = (slope) => { const q = Math.hypot(1, slope); return { plane: { o: [0, 0, 4000], u: [1, 0, 0], s: [0, 1 / q, slope / q] }, outline: [[0, 0], [9000, 0], [9000, 7500 * q], [0, 7500 * q]] }; };
await part('a roof whose level beams step up', () => {
  for (const slope of [0, 0.005, 0.0085, 0.01, 0.02, 0.0208, 0.05]) { const { m, ids } = stepped(slope), M = roofDeck(m, sloping(slope)); eq([M.supports.length, M.fix.support.n, why(M)], [6, 366, []], slope * 100 + ' % by points: six beams with 61 each, and nothing said');
    const b = built(m), f = St.deckOnSteel(b, ids), F = [...St.deckFaces(b), ...Fa.steelFaces(b)]; eq(F.filter((q) => q.steel.length === 6).length, 1, 'there is one roof on them to click'); const N = roofDeck(m, { on: { steel: ids }, was: { plane: f.plane, outline: f.ring } }); eq([N.supports.length, N.lost, N.supports.every((q) => q.width > 139), Math.abs(N.slope - slope * 100) < 0.02], [6, null, true, true], 'and a deck on it lies on all of them'); }
  const w = roofDeck(stepped(0.05, { profile: 'W10x49' }).m, sloping(0.05)); eq([w.supports.length, prob(w, 'deck-tilt'), prob(w, 'deck-bare')], [0, [{ n: 6, ids: w.tilted.slice(0, 3) }], []], 'a flange of 254 at 5 % is 6 off at its edges: it is said so, and not that nothing is there'); eq(roofDeck(stepped(0.12).m, sloping(0.12)).tilted.length, 6, 'nor at 12 %'); eq(roofDeck(stepped(0.02, { profile: 'W10x49' }).m, sloping(0.02)).supports.length, 6, 'at 2 % it holds');
  const one = roofDeck(stepped(0.02, { rise: { 2: -40 } }).m, sloping(0.02)); eq([one.supports.length, prob(one, 'deck-gap').map((v) => [Math.round(v.d), v.n])], [5, [[40, 1]]], 'one that lies 40 lower is named');
  // sheets of a roof lie on purlins that are turned to it: for them nothing is otherwise
  const r = stepped(0.02); let k; r.m.change('r', (tx) => { k = tx.addCover({ kind: 'roof', shape: 'R101', ...sloping(0.02) }); }); eq([madeOf(r.m, k).supports.length, Fa.faceOnSteel(built(r.m), r.ids)], [0, null], 'a roof of sheets is as it was');
});
await part('the faces of stepped beams', () => {
  const faces = (o, slope = 0.02) => St.deckFaces(built(stepped(slope, o).m)).map((f) => [f.steel.length, f.edges[0], f.edges[2]]); eq(faces({}), [[6, 'eave', 'high']], 'one slope'); eq(faces({ n: 9, at: (i) => 4 - Math.abs(4 - i) }), [[5, 'eave', 'ridge'], [5, 'eave', 'ridge']], 'two that share the beam of the ridge'); eq(faces({ n: 9, at: (i) => Math.abs(4 - i) }), [[5, 'valley', 'high'], [5, 'valley', 'high']], 'a valley'); eq(faces({ bays: [0, 9010] }), [[12, 'eave', 'high']], 'beams end to end go on');
  eq([faces({ n: 2 }), faces({}, 0), faces({}, 0.15), faces({ profile: 'W10x49' }, 0.05)], [[], [], [], []], 'not with two, not level, not steep, not where the flange does not lie');
  const { m, ids } = stepped(0.02, { n: 9, at: (i) => 4 - Math.abs(4 - i) }), b = built(m), [p, q] = St.deckFaces(b), A = roofDeck(m, { on: { steel: p.steel }, was: { plane: p.plane, outline: p.ring } }), B = roofDeck(m, { on: { steel: q.steel }, was: { plane: q.plane, outline: q.ring } }); eq([A.supports.length, B.supports.length, why(A), why(B)], [5, 5, [], []], 'a deck on each side of the ridge'); near(A.plane.s[2], B.plane.s[2], 'both go up to it', 1e-9);
  m.change('up', (tx) => p.steel.forEach((id) => { const g = tx.s.members.find((x) => x.id === id); tx.updateMember(id, { start: [g.start[0], g.start[1], g.start[2] + 100], end: [g.end[0], g.end[1], g.end[2] + 100] }); })); const C = built(m).covers.get(A.id); eq([C.lost, C.supports.length], [null, 5], 'it goes with its beams'); near(C.plane.o[2] - A.plane.o[2], 100, 'up by as much', 0.05); eq(ids.length, 9, 'nine beams');
});
await part('what holds it and is not counted', () => {
  const a = deckOn({}, { deck: { pattern: '36/4' } }).M; eq([a.along.length, a.fix.support.n, why(a)], [2, 124, []], 'two beams go along the ribs: they are known, and it is no problem'); eq([deckOn({ sides: [] }).M.along, deckOn({ up: { sides: -63.5 } }).M.along], [[], []], 'only those that touch it');
  const notes = (o, c) => { const { m } = deckOn(o, c); return Cl.coverTables({ state: m.state, built: built(m) })[0].notes.filter((n) => n.startsWith(t('clist.note.deck-along', { list: '§' }).split('§')[0])).length; }; eq([notes({}, { deck: { pattern: '36/4' } }), notes({}, {}), notes({ sides: [] }, { deck: { pattern: '36/4' } })], [1, 0, 0], 'the list says so, where something is counted');
  const m = new Md.Model(Md.emptyState('Concrete')); let s; m.change('c', (tx) => { s = tx.addRc({ kind: 'slab', x: 4500, y: 4500, z: Z, L: 9000, B: 9000, t: T, bot: { on: false } }); for (let i = 0; i < 4; i++) tx.addRc({ kind: 'beam', a: [i * 3000, 0, Z], b: [i * 3000, 9000, Z], w: 300, h: 600 }); }); const M = madeOf(m, make(m, s)); eq([M.problems.map((p) => [p.why, p.vars]), M.problems[0].key], [[['deck-bare', { n: 10 }]], M.laid.pieces[0].key], 'on beams of concrete: once, with how many, at the first sheet');
});

await part('under a slab, not tied to it', () => {
  const { m, id } = floor(), P = { o: [0, 0, Z - T], u: [0, -1, 0], s: [1, 0, 0] }; let d; m.change('p', (tx) => { d = tx.addCover({ kind: 'deck', plane: P, outline: [[-9144, 0], [0, 0], [0, 9144], [-9144, 9144]], shape: 'C3' }); }); eq(prob(madeOf(m, d), 'deck-loose'), [{ slab: id.s }], 'said'); m.change('u', (tx) => tx.editCover(d, { plane: { ...P, o: [0, 0, Z + 1000] } })); eq(prob(madeOf(m, d), 'deck-loose'), [], 'a metre higher it is not');
});

await part('the concrete over it', () => {
  const of = (thick, shape, o = {}) => deckOn({ t: thick }, { shape, ...o }).M; eq([prob(of(80, 'C15'), 'deck-thin'), prob(of(88.9, 'C15'), 'deck-thin')], [[{ is: 41.9, min: 50 }], []], '80 over 38.1'); eq(prob(of(80, 'C3'), 'deck-thin'), [{ is: 3.8, min: 50 }], '80 over 76.2');
  const { m, id } = floor({ t: 80 }); let k; m.change('k', (tx) => { k = tx.addCoverShape({ name: 'Deep', source: 'Leaflet of a supplier, 2024', cover: 900, pitch: 300, depth: 90, use: ['deck'], coil: 1200 }); }); eq(why(madeOf(m, make(m, id.s, { shape: k }))).filter((q) => /deep|thin/.test(q)), ['deck-deep'], 'deeper than the slab');
  eq([{ bot: 20, top: 20 }, { bot: 96.2, top: 20 }].map((cover) => prob(deckOn({ slab: { bot: {}, cover } }).M, 'deck-bars').length), [1, 0], 'bars 20 up are in the ribs; over the deck they are not');
});

await part('fasteners', () => {
  const n = (shape, deck, o = {}) => { const { M } = deckOn({}, { shape, deck, ...o }); return [M.fix?.support?.n ?? null, M.fix?.side?.n ?? null]; };
  eq(n('C15', { pattern: '36/7' }), [244, null], '61 on each of four'); eq(n('C15', { pattern: '36/7' }, { max: 7620 }), [305, null], 'a butted joint is two rows'); eq(n('C3', { pattern: '36/4' }), [124, null], '31 on each'); eq(n('C3', { places: [0, 304.8, 609.6, 914.4] }), [124, null], 'the same, by its places');
  eq(n('C15', { pattern: '36/7', sideEvery: 914.4 }), [244, 81], 'the side laps between the beams: 3 x 3 x 9'); eq(n('C15', { pattern: '36/7', sideEvery: 300 }), [244, 270], '10 in each span'); eq(n('C3', {}), [null, null], 'nothing given is no number');
  const { M } = deckOn({}, { shape: 'C3', deck: { pattern: '36/7' } }); eq([prob(M, 'deck-pattern'), M.fix.support], [[{ p: '36/7', n: 4 }], null], 'seven do not fit in four ribs, and are not counted');
  eq([['36/7', 'B'], ['36/5', 'C15'], ['36/4', 'C2'], ['24/4', 'N'], ['914/4', 'C3'], ['36/7', 'C2'], ['30/4', 'C3'], ['x', 'C3']].map(([p, s]) => De.patternOk(p, madeShape(s))), [true, true, true, true, true, false, false, false], 'what fits what'); ok(Object.entries(De.PATTERNS).every(([s, l]) => l.every((p) => De.patternOk(p, madeShape(s)))), 'all that are offered fit');
});

await part('the low rib', () => {
  const low = (s, w = {}, own) => De.lowOf(w, own ? { ...own, key: 'l1' } : Sh.shapeOf(s)); eq([low('L25'), low('L25', { deck: { low: 152.4 } }), low('L25', { deck: { low: 5 } })], [null, 152.4, null], 'of this one nobody prints it: it is typed'); ok(low('C3') > 100 && low('C3', { deck: { low: 50 } }) === low('C3'), 'where it is printed that counts');
  eq(low('', {}, { form: 'deck', cover: 900, pitch: 300, depth: 60, top: 100, base: 140 }), 180, 'of a typed one, from its sizes'); eq(low('', {}, { form: 'deck', cover: 900, pitch: 300, depth: 60 }), null, 'without them, not known');
});

await part('lists', () => {
  const X = (o, c) => { const { m, d } = deckOn(o, c), b = built(m), marks = Mk.markParts(b); marks.footingMark = new Map(); return { m, d, X: { state: m.state, built: b, marks } }; }, none = t('cover.none'), tables = (q) => Cl.coverTables(q.X)[0];
  const a = X({}, {}), A = tables(a); eq([A.sheets.length, A.screws.slice(1).map((r) => r.slice(2)), A.notes.includes(t('deck.nofix'))], [3, [times(3, none), times(3, none)], true], 'nothing given: said for the supports and for the side laps, without a number'); ok(!/(^|,)0(,|$)/m.test(Cl.coverCsv(a.X).split('\n').filter((l) => l.startsWith(none)).join('\n')) && Cl.coverCsv(a.X).includes(none), 'in the file too, and never zero'); near(Cl.countCovers(a.X).sum.kg, 693.99, 'its weight', 0.01);
  const b = Cl.countCovers(X({}, { deck: { pattern: '36/4', support: 'Weld' } }).X); eq([b.nofix.length, b.noside.length, b.nosup.length, b.uncounted.length, b.screws.map((q) => [q.size, q.use, q.n])], [0, 1, 0, 0, [['Weld', 'support', 124]]], 'only the supports'); const c = Cl.countCovers(X({}, { deck: { pattern: '36/4', support: 'Weld', side: 'Button punch', sideEvery: 300 } }).X); eq([c.nofix.length + c.noside.length + c.nosup.length, c.screws.map((q) => [q.size, q.use, q.n])], [0, [['Weld', 'support', 124], ['Button punch', 'side', 270]]], 'both');
  for (const s of ['N', 'L25']) eq([Cl.countCovers(X({}, { shape: s }).X).sum.kg, tables(X({}, { shape: s })).sheets.at(-1).at(-2)], [null, none], s + ': its weight is not given');
  const o = X({ open: [{ x: 0, y: 0, w: 1200, h: 900 }, { x: 3000, y: 3000, w: 200, h: 200 }, { x: -3000, y: 3000, w: 200, h: 200 }] }, { deck: { treats: [{ x: 0, y: 0, treat: 'sheet' }] } }), O = Cl.countOpens(o.X); eq(O.map((q) => [q.w, q.h, q.treat, q.n]), [[1200, 900, 'sheet', 1], [200, 200, '', 2]], 'its openings, alike ones together'); eq([tables(o).opens.length, tables(o).opens[2][4], tables(a).opens], [3, none, undefined], 'a table only where there are some'); eq(tables(o).opens[0].slice(1, 3), [t('clist.c.side1', { u: 'mm' }), t('clist.c.side2', { u: 'mm' })], 'its two sides, and not what a sheet covers'); eq(Cl.countCovers(X({ askew: 1 }, { deck: { pattern: '36/4', dir: 0 }, dir: 0 }).X).skew.length, 1, 'and what is not counted over beams that are askew');
});

await part('kept from one edit to the next', () => {
  const { m, id, d } = deckOn(), cache = new Map(), go = () => { const b = Bu.build(m.state); return Cb.coversMade(m.state, b, { cache }).get(d); }, a = go(), b = go(); ok(a.laid === b.laid, 'nothing changed: nothing is laid again'); m.change('t', (tx) => tx.updateRc(id.s, { t: 120, z: Z - T + 120 })); const c = go(); eq([c.above, prob(c, 'deck-thin').length], [43.8, 1], 'a thinner slab at the same height is seen'); m.change('u', (tx) => tx.addMember({ type: 'beam', profile: 'W8x10', position: 'top', start: [1500, 0, Z - T + 30], end: [1500, 9144, Z - T + 30] })); eq(prob(go(), 'deck-in').length, 1, 'and a new beam in it');
});

console.log(`deck-lay: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
