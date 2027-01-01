#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-cover-edges.mjs — the edges of the surfaces of sheets (cover/edges.js): what each stretch is, how long, at what angle, and that none is there twice or missing. The lengths were worked out by hand; the building is an invented one:
 * one span of 18 m, two bays of 6 m, 10 % of slope, portal frames at both ends, with all its six faces sheeted.
 *   node bin/test-detailcraft-cover-edges.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js'), t = I.t;
I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 700), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b)), near = (a, b, m, tol = 0.1) => ok([a].flat().length === [b].flat().length && [a].flat().every((v, i) => Math.abs(v - [b].flat()[i]) <= tol), m, `${a} vs ${b}`);
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 4).join(' | ')); } };
const Md = await load('model.js'), Bu = await load('build.js'), Ge = await load('gen-make.js'), Fa = await load('cover/faces.js'), Cb = await load('cover/cover-build.js'), Pl = await load('cover/place.js'), Ed = await load('cover/edges.js'), Tr = await load('cover/trims.js');

const made = (m) => Cb.coversMade(m.state, Bu.build(m.state));
/** The building, with a surface on each face: id by the name of the face. */
function hall(rec = {}, more = () => ({})) {
  const m = new Md.Model(Md.starterState('Hall')), id = {}; m.change('b', (tx) => Ge.putGen(tx, { rec: { kind: 'portal', bays: '2x6000', ends: 'both', ...rec }, tr: t }));
  m.change('c', (tx) => { for (const f of Fa.allFaces(m.state, Bu.build(m.state))) if (f.kind !== 'deck') id[f.on.face] = tx.addCover({ ...Pl.recordOf(f, { shape: 'R101', t: 0.5 }), ...more(f) }); }); return { m, id };
}
const PL = { roof: (o, p = 0) => ({ o, u: [1, 0, 0], s: [0, 100 / Math.hypot(100, p), p / Math.hypot(100, p)] }), x: (o) => ({ o, u: [1, 0, 0], s: [0, 0, 1] }), y: (o) => ({ o, u: [0, 1, 0], s: [0, 0, 1] }), back: (o) => ({ o, u: [-1, 0, 0], s: [0, 0, 1] }) }, box = (a, b, c, d) => [[a, c], [b, c], [b, d], [a, d]];
/** Surfaces by points: { name: [kind, plane, outline, more] }. */
const drawn = (q) => { const m = new Md.Model(Md.starterState('Job')), id = {}; m.change('c', (tx) => { for (const [k, [kind, plane, outline, more = {}]] of Object.entries(q)) id[k] = tx.addCover({ kind, plane, outline, shape: 'R101', t: 0.5, ...more }); }); return { m, id }; };
const look = ({ m, id }, has) => { const E = Ed.edgesOf(made(m), has), name = Object.fromEntries(Object.entries(id).map(([k, v]) => [v, k])), L = E.runs.map((r) => ({ ...r, k: (name[r.id] || r.id) + '/' + r.edge })); return { E, L, by: (k) => L.filter((r) => r.k === k), len: (k) => L.filter((r) => r.k === k).map((r) => Math.round(r.len * 10) / 10), uses: () => { const n = {}; for (const r of L) n[r.use] = (n[r.use] || 0) + 1; return n; } }; };

await part('the building', () => {
  const H = hall(), X = look(H), one = (k) => X.by(k)[0];
  eq(X.uses(), { eave: 2, rake: 4, ridge: 1, base: 4, corner: 4 }, 'each edge once: the ridge of the two slopes is one'); eq(X.len('S1/ridge'), [12000], 'two bays long');
  near(['S1/left', 'S1/right', 'S2/left', 'S2/right'].map((k) => one(k).len), Array(4).fill(9404.9), 'the slopes, overhang of the sheets at the eave and the ridge as the form has them'); near(['L/corner.left', 'L/corner.right', 'R/corner.left', 'R/corner.right'].map((k) => one(k).len), Array(4).fill(6204.2), 'the corners'); near(['L', 'R', 'F', 'B'].map((k) => one(k + '/base').len), [12000, 12000, 18350.5, 18350.5], 'the feet');
  near(one('S1/ridge').turn, 2 * Math.atan(0.1) * 180 / Math.PI, 'the ridge turns by both slopes: 11.4', 0.01); near([one('S1/eave').turn, one('S1/left').turn, one('L/corner.left').turn, one('L/base').turn], [90 - Math.atan(0.1) * 180 / Math.PI, 90, 90, 90], 'eave 84.3, rake, corner, foot', 0.01);
  eq([X.E.seats.get(H.id.S2 + '/ridge')[0] === one('S1/ridge') || X.E.seats.get(H.id.S2 + '/ridge')[0].id, one('S1/ridge').seats], [H.id.S1, [H.id.S1 + '/ridge', H.id.S2 + '/ridge']], 'it is an edge of both'); eq([one('S1/ridge').mate.edge, one('L/base').mate], ['ridge', null], 'what is on the other side');
  const r = one('S1/ridge'); near([Math.hypot(...r.a.map((v, i) => v - r.b[i])), r.a[2], Math.abs(r.a[0] - r.b[0])], [12000, r.b[2], 0], 'its line is level and as long', 0.01); near(r.gap, [20.3, 20.3], 'and the sheets end 20 mm from it, as the form lays them'); near(one('S1/left').gap[0], 305.2, 'at a rake they end over the last purlin end, 305 short of the wall');
  // which slope has the record does not matter: it is there once
  for (const [who, holds, twice] of [[['S1'], 'S1', []], [['S2'], 'S2', []], [['S1', 'S2'], 'S1', ['S2']]]) { const Y = look(H, (id, e) => (e === 'ridge' && who.some((k) => H.id[k] === id) ? 'trim' : null)), l = Y.L.filter((q) => q.use === 'ridge'); eq([l.map((q) => q.k), Math.round(l[0].len), l[0].twice, l[0].on], [[holds + '/ridge'], 12000, twice.map((k) => H.id[k] + '/ridge'), true], 'the record on ' + who.join(' and ')); }
  { const Y = look(H, (id, e) => (e === 'ridge' ? (id === H.id.S2 ? 'none' : null) : null)).L.find((q) => q.use === 'ridge'); eq([Y.k, Y.on], ['S2/ridge', false], 'who wants none is heard, whichever slope says it'); }
});

await part('other buildings', () => {
  const M = look(hall({ roof: 'mono' })); eq(M.uses(), { eave: 1, rake: 2, high: 1, base: 4, corner: 4 }, 'one slope: a high side and no ridge'); near([M.by('S1/high')[0].len, M.by('S1/high')[0].turn, M.len('S1/left')[0], M.len('L/corner.left')[0], M.len('R/corner.left')[0]], [12000, 95.7, 18850.5, 6204.2, 8059.6], 'its numbers');
  const T = look(hall({ spans: '2x20000' })); eq(T.uses(), { eave: 2, rake: 8, ridge: 2, valley: 1, base: 4, corner: 4 }, 'two spans: two ridges and a valley'); eq([Tr.trimsFor('valley'), Tr.proposalFor('valley')], [['valley'], null], 'for which one is offered, and none proposed without a look at its fall'); near(T.len('F/base'), [40350.5], 'its end wall');
  const K = look(hall({ can: 1500, cans: 'left', girts: '1500 1500' })); near([K.by('S1/eave')[0].turn, K.by('S1/eave')[0].mates.length, ...K.len('S1/left')], [84.3, 0, 10708.2], 'a canopy: its eave is free, turns as the other, and its rake is one piece with that of the roof'); eq(K.by('L/top'), [], 'the wall under it has no top of its own');
  near(look(hall({ slope: 2 })).by('S1/ridge')[0].turn, 2.29, 'a flat roof has a ridge too', 0.01); near(look(drawn({ A: ['roof', PL.roof([0, 0, 3000], 100), box(0, 4000, 0, 3000 * Math.SQRT2)], B: ['roof', { o: [4000, 6000, 3000], u: [-1, 0, 0], s: [0, -Math.SQRT1_2, Math.SQRT1_2] }, box(0, 4000, 0, 3000 * Math.SQRT2)] })).by('A/ridge').map((r) => [r.turn, r.len]).flat(), [90, 4000], 'and a steep one, of 100 %, one of 90', 0.01);
  const O = look(hall({}, (f) => (f.kind === 'roof' ? { over: { left: 200, right: 200, eave: 100 } } : {}))); near(['S1/ridge', 'S1/eave', 'S2/eave', 'S1/left'].map((k) => O.len(k)[0]), [12400, 12400, 12400, 9504.9], 'sheets that go past the edge: the trims are longer by them'); eq(O.uses(), look(hall()).uses(), 'and nothing is another edge for it'); near(O.by('S1/left')[0].gap[0], 105.2, 'nearer to the wall by that');
});

await part('doors and windows', () => {
  const rec = { purlin: '8CS2.5x070', girt: '8CS2.5x070', doors: 'L1 3000x3000; F1 2500x2800' }, H = hall(rec), X = look(H); near([X.len('L/base'), X.len('F/base')].flat(), [7500, 1500, 1925.3, 13925.3], 'a foot stops at the door'); near([X.len('L/head'), X.len('F/head'), X.len('L/jamb'), X.len('F/jamb')].flat(), [3000, 2500, 3000, 3000, 2800, 2800], 'heads and jambs'); eq(X.L.filter((r) => r.edge === 'sill').length, 0, 'a door has no sill');
  const P = made(H.m).get(H.id.L), h = P.clear[0], u = h.map((p) => p[0]), s = h.map((p) => p[1]), door = { kind: 'door', u: Math.min(...u), s: Math.min(...s), w: Math.max(...u) - Math.min(...u), h: Math.max(...s) - Math.min(...s) }; H.m.change('d', (tx) => tx.editCover(H.id.L, { open: [door] })); const Y = look(H); near([Y.len('L/base'), Y.len('L/head'), Y.len('L/jamb')].flat(), [7500, 1500, 3000, 3000, 3000], 'the same door typed again is trimmed once');
  const wall = (open) => look(drawn({ A: ['wall', PL.x([0, 0, 0]), box(0, 8000, 0, 5000), { open }] })), W = wall([{ kind: 'window', u: 1000, s: 1000, w: 1200, h: 900 }, { kind: 'hole', u: 5000, s: 1000, w: 300, h: 300 }, { kind: 'skylight', u: 6000, s: 1000, w: 1000, h: 1000 }]); near([W.len('A/head'), W.len('A/sill'), W.len('A/jamb')].flat(), [1200, 1200, 900, 900], 'a window has a sill; a hole and a skylight have nothing');
  const E = wall([{ kind: 'door', u: 0, s: 0, w: 2000, h: 5000 }, { kind: 'window', u: 2500, s: 1000, w: 1000, h: 1000 }, { kind: 'window', u: 3500, s: 1500, w: 1000, h: 1000 }]); near([E.len('A/head'), E.len('A/jamb')].flat(), [1000, 1000, 5000, 1000, 500, 500, 1000], 'at the edge of the wall there is no side to trim, nor where two windows touch'); near([E.len('A/base'), E.len('A/top'), E.len('A/left')].flat(), [6000, 6000], 'and no wall left to trim there: no foot, no top and no left edge');
});

await part('by points', () => {
  const A = ['wall', PL.x([0, 0, 0]), box(0, 8000, 0, 6000)], clock = [[0, 0], [0, 6000], [5000, 6000], [5000, 0]]; let X = look(drawn({ A, B: ['wall', PL.y([8000, 0, 0]), clock] })); eq([X.len('A/corner.right'), X.len('B/corner.left')], [[6000], []], 'two walls, one drawn the other way round: one corner'); eq([X.len('A/left'), X.len('A/top'), X.len('B/right')], [[6000], [8000], [6000]], 'the rest is free');
  X = look(drawn({ A, C: ['roof', PL.roof([2000, -4000, 2600], 10), box(0, 4000, 0, 4000)] })); near(X.by('C/wall.high').map((r) => [r.len, r.turn]).flat(), [4000, 84.3], 'a low roof against a wall: that side has a trim of its own'); eq(X.by('C/high').length, 0, 'and is no high side');
  X = look(drawn({ A, N: ['wall', { o: [3000, -4000, 0], u: [0, 1, 0], s: [0, 0, 1] }, box(0, 4000, 0, 6000)] })); eq(X.by('N/right').length + X.by('N/inside.right').length, 0, 'a wall that ends at the middle of another is closed by it');
  // inside corner: two walls that look at each other. A looks to −y; the other stands before its right end and looks to −x
  X = look(drawn({ A, D: ['wall', { o: [8000, 0, 0], u: [0, -1, 0], s: [0, 0, 1] }, box(0, 5000, 0, 6000)] })); eq(X.L.filter((r) => r.use === 'inside').map((r) => [r.k, r.len]), [['A/inside.right', 6000]], 'an inside corner is one too'); near(X.by('A/inside.right')[0].turn, 90, 'square');
  // the two skins of an insulated wall, 150 apart, round a corner
  X = look(drawn({ A, a: ['wall', PL.x([0, 150, 0]), box(150, 7850, 0, 6000)], B: ['wall', PL.y([8000, 0, 0]), box(0, 5000, 0, 6000)], b: ['wall', PL.y([7850, 0, 0]), box(150, 5000, 0, 6000)] })); eq(X.L.filter((r) => r.use === 'corner').map((r) => [r.k, r.seats.length]), [['A/corner.right', 2], ['a/corner.right', 2]], 'two corners'); { const c = X.L.filter((r) => r.use === 'corner'), pairs = c.map((r) => r.mates[0]); eq(new Set(pairs).size, 2, 'outer with outer, inner with inner'); }
  X = look(drawn({ L: ['wall', PL.x([0, 0, 0]), [[0, 0], [8000, 0], [8000, 3000], [5000, 3000], [5000, 6000], [0, 6000]]] })); eq([X.len('L/right').sort(), X.len('L/top').sort(), X.by('L/right').map((r) => r.n)], [[3000, 3000], [3000, 5000], [1, 2]], 'a wall with a step: one name, two runs');
  // a hip: two slopes that meet on a line that is neither level nor along their ribs
  const up = 1 / Math.hypot(1, 0.3); X = look(drawn({ A: ['roof', { o: [0, 0, 4000], u: [1, 0, 0], s: [0, up, 0.3 * up] }, [[0, 0], [10000, 0], [5000, 5000 / up]]], B: ['roof', { o: [10000, 0, 4000], u: [0, 1, 0], s: [-up, 0, 0.3 * up] }, [[0, 0], [10000, 0], [5000, 5000 / up]]] })); near(X.L.filter((r) => r.use === 'ridge').map((r) => r.len), [Math.hypot(5000, 5000, 1500)], 'a hip is a ridge', 1);
  // one surface laid over another
  X = look(drawn({ A, Z: A })); eq([X.L.filter((r) => r.k.startsWith('Z')).length, X.E.over.size], [0, 1], 'the second of two in one place has no edges'); eq(look({ m: drawn({ K: ['deck', PL.roof([0, 0, 3000]), box(0, 4000, 0, 4000)] }).m, id: {} }).L.length, 0, 'a deck has none here');
});

await part('a surface divided', () => {
  const H = hall(); let b; H.m.change('d', (tx) => { const M = made(H.m).get(H.id.S1), a = Math.min(...M.ring.map((p) => p[0])), r = Pl.divide(M, a + 5000); tx.editCover(H.id.S1, r.patch); b = tx.addCover(r.more); }); H.id.S1b = b; const X = look(H), cut = X.by('S1/ridge')[0].len; near([cut + X.len('S2/ridge')[0], X.L.filter((r) => r.use === 'ridge').length], [12000, 2], 'its ridge in two, as long as before: the new half comes after the other slope, which is the first there'); eq([X.by('S1/right').length + X.by('S1b/left').length, X.L.filter((r) => r.use === 'rake').length], [0, 4], 'nothing at the cut');
  const Y = look(H, (id, e) => (e === 'ridge' && id !== H.id.S2 ? 'trim' : null)); near([Y.len('S1/ridge')[0], Y.len('S1b/ridge')[0], Y.by('S2/ridge').length], [cut, 12000 - cut, 0], 'both halves have a record: each holds its part'); eq(Y.L.flatMap((r) => r.twice), [], 'and nothing is there twice');
  const Z = look(H, (id, e) => (e === 'ridge' && id !== H.id.S1 ? 'trim' : null)); eq([Z.len('S2/ridge'), Z.by('S2/ridge')[0].twice], [[12000], [b + '/ridge']], 'the other slope and one half: the slope is before it and has all of it');
});

await part('each side once', () => {   // every bit of every side of every ring is in one stretch, or in a place where nothing goes: what the runs of all surfaces add up to, by both sides
  for (const [name, H] of Object.entries({ plain: hall(), mono: hall({ roof: 'mono' }), two: hall({ spans: '2x20000' }), canopy: hall({ can: 1500, cans: 'left', girts: '1500 1500' }) })) {
    const C = made(H.m), E = Ed.edgesOf(C), round = (m) => m.ring.reduce((n, p, i) => { const q = m.ring[(i + 1) % m.ring.length]; return n + Math.hypot(q[0] - p[0], q[1] - p[1]); }, 0), roof = (k) => C.get(k.split('/')[0]).kind === 'roof', want = [...C.values()].filter((m) => m.kind === 'roof').reduce((n, m) => n + round(m), 0);
    near(E.runs.reduce((n, r) => n + r.len * r.seats.filter(roof).length, 0), want, name + ': the sides of its roofs', 1); const at = E.runs.map((r) => r.a.concat(r.b).map(Math.round).join()); eq(new Set(at).size, at.length, name + ': no line twice');
  }
});

await part('names, and many', () => {
  eq(Ed.EDGE_KEYS.map(Ed.mirrorEdge).map(Ed.mirrorEdge), [...Ed.EDGE_KEYS], 'mirrored twice is as it was'); eq(['left', 'corner.left', 'inside.right', 'wall.left', 'wall.eave', 'ridge'].map(Ed.mirrorEdge), ['right', 'corner.right', 'inside.left', 'wall.right', 'wall.eave', 'ridge'], 'left is right'); eq(['ridge', 'valley', '__proto__', null, 'c0'].map(Ed.edgeOk), [true, true, false, false, false], 'a name or none');
  const one = made(drawn({ A: ['roof', PL.roof([0, 0, 3000]), box(0, 4000, 0, 4000)] }).m).values().next().value, many = new Map(Array.from({ length: 1000 }, (_, i) => ['l' + (i + 1), { ...one, id: 'l' + (i + 1), w: { ...one.w, id: 'l' + (i + 1) }, plane: { ...one.plane, o: [(i % 40) * 4000, Math.floor(i / 40) * 4000, 3000] } }])), from = performance.now(), E = Ed.edgesOf(many), ms = performance.now() - from; eq(E.runs.length, 130, 'a roof of a thousand pieces has edges only round it'); ok(ms < 4000, 'in a moment', ms);
  const full = Ed.edgesOf(new Map([...many].map(([k, m]) => [k, { ...m, ring: Array.from({ length: 200 }, (_, i) => [2000 + 1900 * Math.cos(i * Math.PI / 100), 2000 + 1900 * Math.sin(i * Math.PI / 100)]) }]))); ok(full.full.size > 900, 'a file that asks for far too many is told so', full.full.size);
});
console.log(`test-detailcraft-cover-edges: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
