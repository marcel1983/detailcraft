#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-deck-concrete.mjs — the concrete of a slab on steel deck (cover/deck-volume.js, concrete-volume.js, rc/volume.js): the volumes that two public papers print, cases worked by hand, random slabs against points
 * thrown at them, a deck of which the low rib is not known, one that is as deep as its slab, and slabs without deck, which stay as they were to the last digit. And a slab without a bottom layer (rc/elements.js). Invented examples only.
 *   node bin/test-detailcraft-deck-concrete.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js'), t = I.t;
I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 500), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b)), near = (a, b, m, tol = 0.0001) => ok(Math.abs(a - b) <= tol, m, `${a} vs ${b} (tol ${tol})`);
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 4).join(' | ')); } };
const Md = await load('model.js'), { build } = await load('build.js'), V = await load('rc/volume.js'), C = await load('concrete-volume.js'), Dv = await load('cover/deck-volume.js'), Dk = await load('cover/deck.js'), Sh = await load('cover/shapes.js'), Rd = await load('rc-detail.js'), El = await load('rc/elements.js'), La = await load('cover/lay.js'), Rb = await load('rebar.js');
const IN = 25.4, BAY = { kind: 'slab', x: 0, y: 0, z: 4000, L: 9144, B: 9144, t: 165.1 };
const fresh = (fn) => { const m = new Md.Model(Md.emptyState('Deck')); m.change('new way', (tx) => tx.setSheetSetup({ sheetGen: 3 })); m.change('made', fn); return m; };
/** A slab with its deck; both: what else the slab and the deck say. */
const under = (tx, slab, deck = {}) => { const w = { kind: 'deck', on: { slab }, shape: 'C3', ...deck }, F = Dk.slabFace(tx.s.rc.elements.find((e) => e.id === slab), w); return tx.addCover({ ...w, was: { plane: F.plane, outline: w.outline || F.ring } }); };
const floor = (slab = {}, deck = {}, more = []) => fresh((tx) => { under(tx, tx.addRc({ ...BAY, ...slab }), deck); more.forEach((e) => tx.addRc(e)); });
const slabOf = (m) => m.state.rc.elements.find((e) => e.kind === 'slab'), cut = (m, el = slabOf(m)) => Dv.slabPieces(el, Dv.decksUnder(m.state, el)), net = (m, el) => V.volumeOf(cut(m, el).pieces) / 1e9, list = (m) => C.concreteVolumes(m.state, build(m.state), null), row = (m, kind = 'slab') => list(m).rows.find((r) => r.kind === kind);

await part('the printed volumes', () => {
  // cubic yards on 100 square feet, by the whole depth in inches: two public sources for each shape (shapes.js). One is the average depth in inches times 0.308642
  const T = { C15: [3.5, 0.77, 0.93, 1.08, 1.24, 1.39, 1.55], C15i: [3.5, 0.92, 1.08, 1.23, 1.39, 1.54, 1.70], C2: [4, 0.93, 1.08, 1.23, 1.39, 1.54, 1.70], C3: [5, 1.08, 1.23, 1.39, 1.54, 1.70, 1.85] }; let n = 0;
  for (const [shape, [from, ...vals]] of Object.entries(T)) vals.forEach((v, i) => { const d = from + i * 0.5, m = floor({ t: d * IN }, { shape }), is = net(m) * 1e9 / (9144 * 9144) / IN * 0.308642; n++; ok(Math.abs(is / v - 1) < 0.015, `${shape} ${d} in`, [is, v]); }); eq(n, 24, 'all of them');
  const m = floor(), c = cut(m); near(net(m), 10.6188, '6 1/2 in on 3 in deck: 83.612736 x 0.127'); near(c.ribs / 1e9, 3.1857, 'and its ribs'); near(net(m) + c.ribs / 1e9, 13.8045, 'together the slab'); near(net(floor({ t: 127 }, { shape: 'C15' })), 8.5473, '5 in on 1 1/2 in deck');
});

await part('the same, wherever it lies', () => {
  for (const [name, s, d] of [['ribs turned', {}, { deck: { dir: 90 } }], ['ribs backwards', {}, { deck: { dir: 180 } }], ['slab turned', { rot: 30, x: 31000, y: -7000 }, {}], ['by points, the same area', { outline: [[-4572, -4572], [4572, -2572], [4572, 6572], [-4572, 4572]] }, { deck: { dir: 90 } }]]) near(net(floor(s, d)), 10.6188, name);
  near(net(floor({}, { start: 4572 })), 10.6188, 'from a start line inside'); near(net(floor({}, { start: 4572 + 304.8 * 7 })), 10.6188, 'and from one that is outside');
  const L = [[-4572, -4572], [4572, -4572], [4572, 0], [0, 0], [0, 4572], [-4572, 4572]]; near(net(floor({ outline: L })) / (0.75 * 9.144 * 9.144 * 0.127), 1, 'an outline with an inner corner', 0.003);
});

await part('openings and beams', () => {
  near(net(floor({ open: [{ x: 0, y: 0, w: 1219.2, h: 1219.2 }] })), 10.4300, 'an opening four ribs wide, from the middle of a low rib');
  const m = floor({}, {}, [{ kind: 'beam', a: [0, -4572, 4000], b: [0, 4572, 4000], w: 300, h: 600 }]), v = list(m); near(row(m).net, 10.2704 + 0.0002, 'a concrete beam along the other way takes its place out of the deck too', 0.0025); near(row(m, 'beam').net, 1.6459, 'and keeps all of its own', 0.0006); near(v.total, 11.9163, 'together', 0.003);
  const T = C.volumeTables(v, [{ n: 1 }], () => 'x'), r = row(m); eq(r.ribs, 3.186, 'the row has its ribs'); near(r.gross, 10.619, 'by itself is without the ribs, so what is counted in others is the beam alone', 0.0006); ok(T.notes.length === 5 && T.list.at(-1).length === T.list[0].length, 'the notes of a deck are there', T.notes);
});

await part('a deck that does not reach all of the slab', () => {
  // the ribs run along the slab's own x: one metre short of their end is solid: 10.6188 + 9.144 x 1 x 0.0381
  near(net(floor({}, { over: { ridge: -1000 } })), 10.9672, 'the last metre is solid'); near(net(floor({}, { over: { ridge: 300, eave: 100 } })), 10.6188, 'one that goes past it takes nothing more');
  const m = floor(), el = slabOf(m), F = Dk.slabFace(el, m.state.covers[0]), u = F.ring.map((p) => p[0]), s = F.ring.map((p) => p[1]), [u0, u1, s0, s1] = [Math.min(...u), Math.max(...u), Math.min(...s), Math.max(...s)], mid = u0 + 5 * 914.4, half = (a, b) => ({ outline: [[a, s0], [b, s0], [b, s1], [a, s1]], start: u0 });
  near(net(floor({}, half(u0, mid))), (10.6188 + 13.8045) / 2, 'half of it'); const two = fresh((tx) => { const id = tx.addRc(BAY); for (const [a, b] of [[u0, mid], [mid, u1]]) under(tx, id, half(a, b)); }); near(net(two), 10.6188, 'two halves are the whole');
});

await part('when the low rib is not known', () => {
  const m = floor({}, { shape: 'L25' }), el = slabOf(m), c = cut(m); eq(c.pieces, C.elementPieces(el), 'the slab is counted as without deck'); eq([c.ribs, c.unknown, c.deep], [0, [m.state.covers[0].id], []], 'and it is said'); const r = row(m); eq([r.net, r.ribs, r.solid], [13.804, 0, true], 'also in the row');
  near(net(floor({}, { shape: 'L25', deck: { low: 152.4 } })), 11.1498, 'once it was typed: 83.612736 x 0.13335'); const q = row(floor({}, { shape: 'L25', deck: { low: 152.4 } })); ok(!q.solid && q.ribs > 2.6, 'nothing more is said', q);
});

await part('thin and deep', () => {
  for (const [shape, t1, above] of [['C15', 80, 41.9], ['C15', 88.9, 50.8], ['C3', 80, 3.8]]) { const m = floor({ t: t1 }, { shape }), s = Sh.SHAPES[shape]; near(net(m), 83.612736 * (above + s.depth * s.low / s.pitch) / 1000, `${shape} in ${t1}`, 0.003); }
  const m = fresh((tx) => under(tx, tx.addRc({ ...BAY, t: 80 }), { shape: tx.addCoverShape({ name: 'Deep', source: 'A paper', use: ['deck'], form: 'deck', cover: 900, pitch: 300, depth: 90, top: 120, base: 180 }) })), c = cut(m);
  eq([c.deep.length, c.ribs, c.unknown.length], [1, 0, 0], 'one as deep as its slab takes nothing off'); eq(row(m).solid, true, 'and it is counted solid, which is said');
});

await part('shapes of one’s own', () => {
  const area = (S) => S.reduce((a, Q) => a + La.areaOf(Q), 0), free = { form: 'free', cover: 600, pitch: 300, depth: 50 }, walk = (L) => L;   // by hand: one rib of the trapezoid 100 … 60, 50 deep
  eq(Dv.sectionsOf({ form: 'deck', cover: 600, pitch: 300, depth: 60, top: 100, base: 140 }, null).map((Q) => La.areaOf(Q)).map(Math.round), [7200, 7200], 'of typed widths: 60 x 120 a rib');
  near(area(Dv.sectionsOf({ form: 'rib', cover: 900, pitch: 300, depth: 30, top: 40, base: 100 }, 1)), 3 * 70 * 30, 'of a roof sheet: half a rib at each side', 0.5);
  const legs = (L) => ({ ...free, legs: walk(L) }); const S = Dv.sectionsOf(legs([[100, 0], [50, 90], [80, 0], [50, -90], [120, 0]]), 1); near(area(S), 80 * 50, 'by legs with upright sides', 0.5);
  // a rib that is wider at its top: what runs in under its sides is concrete
  const back = Math.hypot(20, 50), a = Math.atan2(50, -20) * 180 / Math.PI, D = Dv.sectionsOf(legs([[100, 0], [back, a], [90, 0], [back, -a], [200, 0]]), 1); near(area(D), (50 + 90) / 2 * 50, 'by legs that lean back: 50 wide below and 90 above', 1);
});

await part('random slabs against points', () => {
  let seed = 4711; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, U = (a, b) => a + (b - a) * rnd(), keys = ['C15', 'C15i', 'C2', 'C3']; let worst = 0;
  for (let k = 0; k < 12; k++) {
    const shape = keys[k % 4], S = Sh.SHAPES[shape], rot = k % 3 ? U(0, 360) : 0, L = U(3000, 6000), B = U(3000, 6000), t1 = U(110, 220), by = k % 2 ? { outline: [[-L / 2, -B / 2], [L / 2, -B / 2 + U(0, 600)], [L / 2, B / 2], [0, B / 2 - U(300, 900)], [-L / 2, B / 2]] } : { L, B }, open = [{ x: U(-400, 400), y: U(-900, -500), w: U(300, 900), h: U(300, 800) }];
    const m = floor({ x: U(-2e4, 2e4), y: U(-2e4, 2e4), t: t1, rot, open, L: undefined, B: undefined, ...by }, { shape, start: U(-500, 500), deck: { dir: [0, 90, 33, 210][k % 4] }, ...(k % 3 === 2 ? { over: { ridge: -500, left: -300 } } : {}) }, [{ kind: 'beam', a: [-3000, 200, 4000], b: [3000, 300, 4000], w: 250, h: 400 }]), el = slabOf(m), [D] = Dv.decksUnder(m.state, el), all = C.elementPieces(el), secs = Dv.sectionsOf(D.shape, D.low), exact = net(m);
    const lo = [0, 1, 2].map((i) => Math.min(...all.map((p) => p.lo[i]))), hi = [0, 1, 2].map((i) => Math.max(...all.map((p) => p.hi[i]))), dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2], inside = (p) => all.some((P) => P.planes.every(([n, d]) => dot(n, p) <= d)), inRing = (R, x, y) => { let c = false; R.forEach((a, i) => { const b = R[(i + 1) % R.length]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; }); return c; }, N = 46, Z = 24; let hit = 0;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (let q = 0; q < Z; q++) {
      const p = [lo[0] + (hi[0] - lo[0]) * (i + rnd()) / N, lo[1] + (hi[1] - lo[1]) * (j + rnd()) / N, lo[2] + (hi[2] - lo[2]) * (q + rnd()) / Z]; if (!inside(p)) continue;
      const r = p.map((v, x) => v - D.plane.o[x]), u = dot(r, D.plane.u), s = dot(r, D.plane.s), h = p[2] - D.plane.o[2], w = (((u - D.start) % S.cover) + S.cover) % S.cover; if (!(h < S.depth && inRing(D.ring, u, s) && secs.some((Q) => inRing(Q, w, h)))) hit++;
    }
    const is = hit / (N * N * Z) * (hi[0] - lo[0]) * (hi[1] - lo[1]) * (hi[2] - lo[2]) / 1e9; worst = Math.max(worst, Math.abs(is / exact - 1)); const r = row(m); ok(r.net <= r.gross && r.net > 0, 'and the beam takes its part', r);
  }
  ok(worst < 0.012, 'twelve slabs are as the points say, to 1.2 %', worst);
});

await part('slabs without deck are as they were', () => {
  const els = [BAY, { ...BAY, x: 12000, rot: 12, open: [{ x: 500, y: 0, w: 800, h: 900 }] }, { kind: 'beam', a: [0, 0, 4000], b: [12000, 200, 4000], w: 300, h: 500 }, { kind: 'column', x: 0, y: 0, z0: 0, z1: 4000, w: 400, d: 400 }], m = fresh((tx) => els.forEach((e) => tx.addRc(e)));
  const E = m.state.rc.elements; eq(E.filter((e) => e.kind === 'slab').map((e) => Dv.slabPieces(e, Dv.decksUnder(m.state, e)).pieces), E.filter((e) => e.kind === 'slab').map((e) => C.elementPieces(e)), 'the same pieces');
  // the way it was asked before: piece after piece, whatever lies between
  const L = ['column', 'beam', 'slab'].flatMap((k) => E.filter((e) => e.kind === k)).map((e) => ({ id: e.id, pieces: C.elementPieces(e) })), done = [], old = L.map(({ id, pieces }) => { let left = pieces; for (const by of done) left = V.cutAway(left, by); done.push(...pieces); return [id, V.volumeOf(pieces), V.volumeOf(left)]; }), now = V.shares(L); eq([...now].map(([id, q]) => [id, q.gross, q.net]), old, 'and the same shares, to the last digit');
  const v = list(m); ok(v.rows.every((r) => !('ribs' in r) && !('solid' in r)), 'no row says anything of ribs'); const T = C.volumeTables(v, [{ n: 1 }], () => 'x'); eq(T.notes, [t('bar2.vol.note.once'), t('bar2.vol.note.steel'), t('bar2.vol.note.rest')], 'and no note is another');
});

await part('the answer follows the deck', () => {
  const m = floor(), b = build(m.state), a = C.concreteVolumes(m.state, b, null); ok(C.concreteVolumes(m.state, b, null) === a, 'kept while nothing changes'); m.change('c', (tx) => tx.editCover(m.state.covers[0].id, { shape: 'C15' })); near(C.concreteVolumes(m.state, b, null).total, 83.612736 * 0.140325, 'another shape is another volume', 0.001);
  const name = row(m).name, T = C.volumeTables(list(m), [{ n: 1 }], () => 'x'); ok(!T.notes.includes(t('bar2.vol.note.rest')) && T.notes.at(-1) === t('bar2.vol.note.rest.deck'), 'slabs on deck are not among what is left out', T.notes); ok(!!name, 'named');
  const say1 = C.volumeNote(m.state, build(m.state), null)(slabOf(m).id); ok(say1.startsWith('Concrete: 11.733 m³.') && say1.length > 30, 'and its own sheet says what was taken off', say1);
});

await part('a slab without a bottom layer', () => {
  const of = (o) => { const m = fresh((tx) => tx.addRc({ ...BAY, ...o })), r = Rd.rcBuild(m.state); return { m, r, el: slabOf(m), roles: [...new Set((r.items || r.elements || []).flatMap((i) => (i.res?.groups || i.groups || []).map((g) => g.role)))] }; };
  const A = of({}), B = of({ bot: { on: false } }); eq(B.el.bot.on, false, 'it is kept'); eq(JSON.stringify(A.el).includes('"on":false,"u"'), false, 'and only when it is so'); ok(!('on' in A.el.bot), 'not in a usual slab'); eq(of({ bot: { on: true } }).el, A.el, 'one that says it has one is a usual slab');
  const bars = Rb.BARS, ctx = (m) => ({ bars, settings: El.cleanSettings({}), elements: m.state.rc.elements, footings: [] }), look = (q) => { const c = ctx(q.m), res = El.elementBars(q.el, c); return { roles: [...new Set(res.groups.map((g) => g.role))], checks: El.checkElement(q.el, res, c), groups: res.groups }; }, a = look(A), b = look(B);
  ok(a.roles.some((r) => r.startsWith('bot')) && !b.roles.some((r) => r.startsWith('bot')), 'no bottom bar is made', b.roles); eq(b.groups.filter((g) => g.role.startsWith('top')), a.groups.filter((g) => g.role.startsWith('top')), 'the top ones are as before'); eq(b.checks.filter((c) => c.status === 'fail').map((c) => c.id), a.checks.filter((c) => c.status === 'fail' && !/bot/.test(c.id)).map((c) => c.id), 'nothing more is complained of'); ok(!b.checks.some((c) => /bot-/.test(c.id)), 'and nothing is said of bars that are not there');
  const H = look(of({ bot: { on: false }, open: [{ x: 0, y: 0, w: 1200, h: 1200 }] })), G = look(of({ open: [{ x: 0, y: 0, w: 1200, h: 1200 }] })); const trims = (q) => q.groups.filter((g) => g.role.startsWith('trim')).reduce((n, g) => n + g.polys.length, 0); ok(trims(H) > 0 && trims(H) < trims(G), 'the bars round an opening are those of the top alone', [trims(H), trims(G)]);
  const e = { ...ctx(B.m), settings: El.cleanSettings({ code: 'ec2' }) }, res = El.elementBars(B.el, e); ok(!El.checkElement(B.el, res, e).some((c) => c.code === 'as-min'), 'nor is a least steel asked of it in the European code');
});

await part('in good time', () => {
  const open = Array.from({ length: 40 }, (_, i) => ({ x: -13000 + (i % 8) * 3600, y: -10000 + Math.floor(i / 8) * 4800, w: 300, h: 300 })), m = floor({ L: 30480, B: 30480, t: 127, rot: 37, open }, { shape: 'C15' }); let t0 = performance.now(); const c = cut(m); let ms = performance.now() - t0; ok(ms < 1500, '30 x 30 m with 40 openings', Math.round(ms)); ok(c.pieces.length > 400, 'all of its ribs');
  const el = slabOf(floor({ L: 30480, B: 30480, t: 127 }, { shape: 'C15' })), F = fresh((tx) => { for (let i = 0; i < 20; i++) { under(tx, tx.addRc({ ...el, id: undefined, z: 4000 * (i + 1) }), { shape: 'C15' }); for (let k = 0; k < 5; k++) tx.addRc({ kind: 'beam', a: [-15000 + k * 7000, -15240, 4000 * (i + 1)], b: [-15000 + k * 7000, 15240, 4000 * (i + 1)], w: 300, h: 600 }); } }), b = build(F.state); t0 = performance.now(); const v = C.concreteVolumes(F.state, b, null); ms = performance.now() - t0; ok(ms < 3000, '20 floors of 30 x 30 m', Math.round(ms)); eq(v.rows.filter((r) => r.kind === 'slab').length, 20, 'all of them');
});

console.log(`test-detailcraft-deck-concrete: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
