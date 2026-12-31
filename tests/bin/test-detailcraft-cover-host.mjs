#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-cover-host.mjs — where the sheets of a surface go and what holds them, read from the real steel (cover/faces.js, cover/supports.js, cover/cover-build.js): slopes, walls and end walls of the forms,
 * valleys, canopies, doors, buildings that were turned, purlins moved or drawn by hand, picked steel, and a building that goes. Invented examples only.
 *   node bin/test-detailcraft-cover-host.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js'), t = I.t;
I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 600), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b)), near = (a, b, m, tol = 0.01) => ok([a].flat(3).length === [b].flat(3).length && [a].flat(3).every((v, i) => Math.abs(v - [b].flat(3)[i]) <= tol), m, `${JSON.stringify(a)} vs ${JSON.stringify(b)}`);
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 4).join(' | ')); } };
const Md = await load('model.js'), Ge = await load('gen-make.js'), Bu = await load('build.js'), Fa = await load('cover/faces.js'), Su = await load('cover/supports.js'), La = await load('cover/lay.js'), Cb = await load('cover/cover-build.js'), Cr = await load('cover/cover-rec.js'), Sh = await load('cover/shapes.js'), Xf = await load('transform.js');
const dot = (a, b) => a.reduce((t, v, i) => t + v * b[i], 0), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], at = ({ o, u, s }, [a, b]) => o.map((v, i) => v + u[i] * a + s[i] * b);
const hall = (rec = {}, kind = 'portal') => { const m = new Md.Model(Md.starterState('Hall')); let id; m.change('made', (tx) => { id = Ge.putGen(tx, { rec: { kind, bays: '2x6000', ...rec }, tr: t }).id; }); return { m, id }; };
const facesIn = ({ m, id }) => { const built = Bu.build(m.state), g = m.state.gens.find((q) => q.id === id), by = {}; for (const f of Fa.facesOf(m.state, g, built)) by[f.face] = { ...f, sup: Su.supportsOf(built, f.plane, f.ring) }; return by; };
const out = (f) => cross(f.plane.u, f.plane.s), R101 = Sh.SHAPES.R101, on = (id, face, was, o = {}) => ({ kind: /^S/.test(face) ? 'roof' : 'wall', on: { gen: id, face }, shape: 'R101', t: 0.49, label: '26', was, ...o });
const D = 203.2, C = 1 / Math.hypot(1, 0.1), XL = -175.26;   // the purlins and girts of the usual form are 8 in deep; the outside of its columns

await part('slopes and walls of a building', () => {
  const h = hall(), F = facesIn(h); eq(Object.keys(F), ['S1', 'S2', 'L', 'R'], 'two slopes and two walls; no end walls when the form has none');
  near(out(F.S1), [-0.1 * C, 0, C], 'the left slope looks up and out', 1e-6); near(out(F.S2), [0.1 * C, 0, C], 'so does the right one', 1e-6); near(out(F.L), [-1, 0, 0], 'the left wall looks out'); near(out(F.R), [1, 0, 0], 'the right wall looks out');
  near(F.S1.plane.o, [XL - 0.1 * C * D, 0, 6000 + C * D], 'its plane is the top of the purlins, not the rafter', 0.02);
  near(at(F.S1.plane, F.S1.ring[0]), [XL - D, 12000, 6183.893], 'it goes down to the outside of the girts', 0.05); eq(F.S1.edges, ['eave', 'right', 'ridge', 'left'], 'what each side is');
  near([F.S1.ring[2][1], F.S2.ring[2][1]], [9221.022, 9221.022], 'and up to the ridge of the steel', 0.05); near(F.S1.ring.map((p) => p[0]), [-12000, 0, 0, -12000], 'along the purlins');
  near(F.L.plane.o, [XL - D, 0, 0], 'the wall is on the outside of the girts', 0.02); near(F.L.ring[2][1], at(F.S1.plane, F.S1.ring[0])[2], 'it goes up to the underside of the roof sheets', 0.02); eq(F.L.edges, ['base', 'right', 'top', 'left'], 'the sides of a wall');
  eq([F.S1.sup.length, F.S2.sup.length, F.L.sup.length, F.R.sup.length], [7, 7, 3, 3], 'every line of purlins and girts holds the sheets');
  const row = F.S1.sup[0]; near([row.u0, row.u1], [-12000, 0], 'two purlins end to end are one line'); eq(row.ids.length, 2, 'and it knows both'); near(row.s, 464.219, 'the screws go in the middle of the flange, not at its web, which is at 500', 0.05); near(row.width, 60.26, 'the flat of the flange', 0.1);
  for (const f of [F.S1, F.S2, F.L, F.R]) { const l = La.layCover({ ring: f.ring, supports: f.sup, shape: R101, rules: { lap: 200 } }); ok(!l.problems.length && l.pieces.length === 12, f.face + ' takes 12 sheets without a problem', l.problems); }
});

await part('the example of the design', () => {
  const h = hall({ spans: '30000', bays: '10x6000', walls: 'none' }), F = facesIn(h); near(F.S1.ring.map((p) => p[1]), [0, 0, 15250.948, 15250.948], 'the slope is 15,251 long', 0.05); eq(F.S1.sup.length, 11, '11 lines of purlins');
  const M = ['S1', 'S2'].map((f) => Cb.makeCover(h.m.state, Bu.build(h.m.state), on(h.id, f, null, { step: 5, over: { eave: 50 }, fix: { ends: 4, field: 4, stitch: 600 } }), F[f])), n = M.reduce((s, q) => s + q.laid.pieces.length, 0); eq(n, 240, '240 sheets on the roof');
  near(M[0].metre, 4.689, 'its weight for a metre', 0.001); ok(Math.abs(M[0].metres * 2 - 1861) < 5, 'about 1,861 m', M[0].metres * 2); near(M[0].weight, M[0].metres * M[0].metre, 'the weight is of what is ordered', 0.01); near(M[0].slope, 10, 'its slope', 0.01); near(M[0].longest, 7840, 'the longest one');
  const s = M[0].laid.joints[0].s, line = F.S1.sup.find((q) => Math.abs(q.s - s) < 0.01); ok(line, 'the laps are on a line of screws'); eq(M[0].problems, [], 'nothing is wrong with it'); eq(M[0].fix.support.rows, 60 * 11, 'a lap is one row of screws');
});

await part('turned, moved, another height', () => {
  const o = { doors: 'L2 3000x3000', purlin: '8CS2.5x070', girt: '8CS2.5x070' }, a = hall(o), A = facesIn(a), b = hall({ ...o, origin: [5000, -3000, 700], angle: 30 }), B = facesIn(b), k = Math.PI / 6, turn = ([x, y, z]) => [5000 + x * Math.cos(k) - y * Math.sin(k), -3000 + x * Math.sin(k) + y * Math.cos(k), z + 700];
  for (const f of ['S1', 'S2', 'L', 'R']) { near(B[f].ring, A[f].ring, f + ': the same sizes when the building is turned 30 degrees', 0.02); near(B[f].sup.map((q) => [q.s, q.u0, q.u1]), A[f].sup.map((q) => [q.s, q.u0, q.u1]), f + ': the same supports', 0.02); near(A[f].ring.map((p) => turn(at(A[f].plane, p))), B[f].ring.map((p) => at(B[f].plane, p)), f + ': in the place it was turned to', 0.05); }
  near(B.L.holes, A.L.holes, 'and the same door', 0.01);
});

await part('doors, and girts that stop at their jambs', () => {
  const h = hall({ girt: '8CS2.5x070', purlin: '8CS2.5x070', doors: 'L2 3000x3000; F1 2500x2800', ends: 'both' }), F = facesIn(h);
  near(F.L.holes, [[[-10500, 0], [-7500, 0], [-7500, 3000], [-10500, 3000]]], 'the clear opening of the door'); eq(F.R.holes, [], 'none on the other wall'); eq([F.F.holes.length, F.B.holes.length], [1, 0], 'and one in the end wall');
  const low = F.L.sup.filter((q) => q.s < 2000); eq(low.length, 2, 'a girt below the door is in two pieces'); const l = La.layCover({ ring: F.L.ring, holes: F.L.holes, supports: F.L.sup, shape: R101, rules: { lap: 200 } }); eq(l.problems, [], 'every sheet beside the door is held by the girts that stop at its jamb');
  ok(l.pieces.filter((p) => p.notches.length).every((p) => p.spans === 2), 'those with a notch are on all three girts', l.pieces.map((p) => p.spans)); ok(l.pieces.some((p) => p.notches.length) && l.pieces.some((p) => p.s0 >= 2999), 'some are cut round it, some begin over it');
});

await part('no sheet is left without a support beside an edge or a door', () => {
  const h = hall({ spans: '2x18000', bays: '5x7000', ends: 'both', doors: 'R3 5000x4000', girt: '8CS2.5x070', purlin: '8CS2.5x070' }), F = facesIn(h), built = Bu.build(h.m.state), lay = (f, o) => Cb.makeCover(h.m.state, built, on(h.id, f, null, o), F[f]);
  for (const o of [{ start: -1234, shape: 'PBR', over: { left: 100 } }, { start: 'middle', shape: 'R72', over: { left: 100 } }]) for (const f of ['S1', 'S3', 'L']) { const m = lay(f, o); eq(m.problems.filter((p) => p.why === 'bare'), [], `${f}, ${JSON.stringify(o)}: a strip over the side goes back over its neighbour`); ok(m.laid.pieces.every((p) => p.spans >= 1), 'and every sheet is on something'); }
  const m = lay('R', { over: { eave: 50 } }); eq(m.problems, [], 'under a door no strip of the overhang is left'); near(m.holes[0].map((p) => p[1]), [-50, -50, 4000, 4000], 'it is cut down to the end of the sheets'); near(m.clear[0].map((p) => p[1]), [0, 0, 4000, 4000], 'its own size stays');
});

await part('a file that asks for millions of sheets', () => {
  const m = new Md.Model(Md.starterState('S')); m.state.covers = Array.from({ length: 1000 }, (_, i) => ({ id: 'l' + (i + 10), phase: 1, no: i + 1, kind: 'roof', shape: 'R101', plane: { o: [0, 0, i * 1000], u: [1, 0, 0], s: [0, 1, 0] }, outline: [[0, 0], [5e6, 0], [5e6, 9000], [0, 9000]] })); const M = [...Cb.coversMade(m.state, Bu.build(m.state)).values()], n = M.reduce((s, q) => s + q.laid.pieces.length, 0);
  ok(n >= Cb.MOST_SHEETS && n < Cb.MOST_SHEETS + 5001, 'there is an end to them', n); eq(M.at(-1).problems.map((p) => p.why), ['what'], 'and it is said');
});

await part('the same place twice', () => {
  const h = hall({ bays: '2x6000' }), F = facesIn(h), rec = on(h.id, 'S1', { plane: F.S1.plane, outline: F.S1.ring }), made = () => [...Cb.coversMade(h.m.state, Bu.build(h.m.state)).values()].map((m) => m.problems.filter((p) => p.why === 'twice').map((p) => [p.vars.other, !!p.key])), ids = h.m.change('two', (tx) => [tx.addCover(rec), tx.addCover({ ...rec, on: { gen: h.id, face: 'S2' }, was: { plane: F.S2.plane, outline: F.S2.ring } })]);
  eq(made(), [[], []], 'two slopes are two places'); const other = h.m.change('again', (tx) => tx.addCover(rec)); eq(made(), [[], [], [[ids[0], true]]], 'a second one on the same slope is said, once');
  h.m.change('moved', (tx) => tx.editCover(other, { outline: [[-12000, 0], [-6048, 0], [-6048, 9000], [-12000, 9000]] })); h.m.change('moved', (tx) => tx.editCover(ids[0], { outline: [[-6048, 0], [0, 0], [0, 9000], [-6048, 9000]] })); eq(made(), [[], [], []], 'side by side they are not');
  h.m.change('up', (tx) => { tx.editCover(ids[0], { outline: null }); const p = F.S1.plane, n = out(F.S1); tx.editCover(other, { on: null, was: null, outline: F.S1.ring, plane: { ...p, o: p.o.map((v, i) => v + n[i] * 60) } }); }); eq(made(), [[], [], []], 'nor is an outer skin 60 mm over it');
});

await part('end walls, valleys and peaks', () => {
  const F = facesIn(hall({ spans: '2x20000', ends: 'both' })); eq(Object.keys(F), ['S1', 'S2', 'S3', 'S4', 'L', 'R', 'F', 'B'], 'four slopes, four walls'); eq([F.S1.edges[0], F.S2.edges[0], F.S3.edges[0], F.S4.edges[0]], ['eave', 'valley', 'valley', 'eave'], 'over the inner columns it is a valley and no eave');
  near(at(F.S2.plane, F.S2.ring[0]), at(F.S3.plane, [-F.S2.ring[0][0], F.S3.ring[0][1]]), 'the two slopes meet in the valley', 0.05); near(at(F.S2.plane, F.S2.ring[0])[0], 20000, 'over the column', 0.05);
  eq(F.F.ring.length, 7, 'the end wall has two peaks and a valley'); near(out(F.F), [0, -1, 0], 'the front looks out'); near(out(F.B), [0, 1, 0], 'and so does the back'); const top = F.F.ring.slice(2).map((p) => at(F.F.plane, p)[2]); near(top.map((z) => z - Math.min(...top)), [0, 1008.763, 0, 1008.763, 0], 'they follow the roof', 0.05);
  const m = La.layCover({ ring: F.F.ring, supports: F.F.sup, shape: R101, rules: { lap: 200 } }); ok(!m.problems.length && m.pieces.filter((p) => p.site).length > 30, 'its sheets are cut on site along the slope', m.problems); ok(F.F.sup.slice(0, 3).every((q) => q.u1 - q.u0 > 40000), 'its girts are whole lines past the posts');
});
await part('one slope, inner columns, canopies', () => {
  const M = facesIn(hall({ roof: 'mono', spans: '2x9000' })); eq(Object.keys(M), ['S1', 'L', 'R'], 'a single slope over two spans is one surface'); eq(M.S1.edges, ['eave', 'right', 'high', 'left'], 'its upper side is no ridge'); near(at(M.S1.plane, M.S1.ring[2])[0], M.R.plane.o[0], 'it goes over the girts of the high wall', 0.05); ok(M.R.ring[2][1] - M.L.ring[2][1] > 1800, 'the high wall is higher');
  const G = facesIn(hall({ roof: 'gable', spans: '3x9000' })); eq(Object.keys(G), ['S1', 'S2', 'L', 'R'], 'a gable over three spans has two slopes'); ok(G.S1.ring[2][1] > 13600, 'each as long as half the building');
  const K = facesIn(hall({ can: 1500, cans: 'left', girts: '1500 1500' })), k = at(K.S1.plane, K.S1.ring[0])[0]; near(k, XL - 1500, 'over a canopy the slope goes to its end', 0.05); eq(K.S1.sup.length, 9, 'and its purlins hold the sheets'); near(at(K.S2.plane, K.S2.ring[0])[0], 18000 - XL + D, 'the side without one does not', 0.05);
  const J = facesIn(hall({ build: 'joist', bays: '2x9000' })); near(J.S1.h, 64, 'on joists the sheets lie on their top chord', 0.05); near(J.S1.sup[0].width, 120.6, 'the two angles of a chord are one line', 0.5); eq(J.S1.sup.length, 7, 'one line for each joist'); near(J.S1.sup.map((q) => q.s), J.S2.sup.map((q) => q.s), 'alike on both slopes', 0.05);
  eq(Object.keys(facesIn(hall({ purlin: '' }))), ['L', 'R'], 'a roof without purlins is no surface'); eq(facesIn(hall({ walls: 'left' })).R, undefined, 'nor a wall without girts');
  const lap = facesIn(hall({ bays: '3x6000', run: 'lap', purlin: '8CS2.5x070', girt: '8CS2.5x070', over: 200 })); eq(lap.S1.sup.length, 7, 'lapped channels, back to back, are one line'); near([lap.S1.sup[0].u0, lap.S1.sup[0].u1], [-18200, 200], 'from end to end');
});

await part('a purlin moved by hand', () => {
  const h = hall(), was = facesIn(h).S1.sup, m = h.m.state.members.find((x) => x.gen === h.id + ':P1.3.1'), d = [300 * C, 0, 30 * C]; h.m.change('moved', (tx) => tx.updateMember(m.id, { start: m.start.map((v, i) => v + d[i]), end: m.end.map((v, i) => v + d[i]) }));
  const F = facesIn(h), now = F.S1.sup, mine = now.find((q) => q.ids.includes(m.id)), old = was.find((q) => q.ids.includes(m.id)); near(mine.s, old.s + 300, 'the screws follow it', 0.05); eq(mine.ids, [m.id], 'it is a line of its own now'); eq(now.length, was.length + 1, 'its neighbour in the next bay stays');
  h.m.change('up', (tx) => tx.updateMember(m.id, { start: m.start.map((v, i) => v + (i === 2 ? 60 : 0)), end: m.end.map((v, i) => v + (i === 2 ? 60 : 0)) })); const G = facesIn(h); near(G.S1.plane.o, F.S1.plane.o, 'one that sticks out does not lift the roof'); ok(!G.S1.sup.some((q) => q.ids.includes(m.id)), 'and holds nothing');
});

await part('purlins drawn by hand', () => {
  const h = hall({ walls: 'none' }), F = facesIn(h), m = new Md.Model(Md.starterState('Hand')), ids = []; m.change('drawn', (tx) => { for (const x of h.m.state.members.filter((q) => /:P\d/.test(q.gen || ''))) ids.push(tx.addMember({ type: 'beam', profile: x.profile, start: x.start, end: x.end, rotation: x.rotation, position: x.position })); });
  const built = Bu.build(m.state), all = Fa.allFaces(m.state, built).filter((f) => f.kind === 'roof'); eq(all.length, 2, 'two planes of purlins'); const L = all.find((f) => f.plane.s[0] > 0); near(L.plane.s, F.S1.plane.s, 'uphill is the same as in the form', 1e-6); near(L.plane.u, F.S1.plane.u, 'and so is what is left and right', 1e-6);
  const mine = Su.supportsOf(built, L.plane, L.ring), d = mine[0].s - F.S1.sup[0].s; near(mine.map((q) => q.s - d), F.S1.sup.map((q) => q.s), 'and the supports are the same', 0.02); eq(L.edges[2], 'ridge', 'two planes that nearly meet have a ridge'); eq(L.on.steel.length, 14, 'it stands on those purlins');
  const R = all.find((f) => f !== L), p = at(L.plane, L.ring[2]), q = at(R.plane, R.ring[2]); ok(Math.abs(p[0] - q[0]) < 45 && p[0] < q[0], 'they stop short of each other there', [p, q]);
  const w = { kind: 'roof', on: L.on, shape: 'R101', was: { plane: L.plane, outline: L.ring } }; let id; m.change('sheets', (tx) => { id = tx.addCover(w); }); const a = Cb.coversMade(m.state, Bu.build(m.state)).get(id); eq([a.lost, a.laid.pieces.length, a.problems], [null, 12, []], 'sheets on picked steel'); near(a.ring, L.ring, 'where the plane is', 0.02);
  m.change('longer', (tx) => { for (const x of m.state.members) if (x.start[1] > 11000 || x.end[1] > 11000) { const k = x.start[1] > x.end[1] ? 'start' : 'end'; tx.updateMember(x.id, { [k]: x[k].map((v, i) => (i === 1 ? v + 1000 : v)) }); } }); const b = Cb.coversMade(m.state, Bu.build(m.state)).get(id); near([...b.plane.o, b.ring[1][0], b.ring[0][0]], [...a.plane.o, a.ring[1][0], a.ring[0][0] - 1000], 'longer purlins move no coordinate', 0.02); near(Math.max(...b.ring.map((q) => q[0])) - Math.min(...b.ring.map((q) => q[0])), 13000, 'and the sheets go along them', 0.05); eq(b.laid.pieces.length, 13, 'one more of them');
  m.change('lifted', (tx) => { for (const x of m.state.members) tx.updateMember(x.id, { start: [x.start[0], x.start[1], x.start[2] + 250], end: [x.end[0], x.end[1], x.end[2] + 250] }); }); const c = Cb.coversMade(m.state, Bu.build(m.state)).get(id); near(dot(c.plane.o.map((v, i) => v - b.plane.o[i]), out(c)), 250 * C, 'lifted steel lifts the sheets', 0.05); eq(c.supports.length, 7, 'they are still on it');
  m.change('gone', (tx) => tx.removeMembers(m.state.members.filter((x) => x.id !== L.on.steel[0]).map((x) => x.id))); const e = Cb.coversMade(m.state, Bu.build(m.state)).get(id); eq([e.lost, e.laid.pieces.length, e.problems.map((q) => q.why)], ['face', 0, ['lost']], 'one purlin is no surface: it is shown where it was, and said');
  const flat = new Md.Model(Md.starterState('Floor')); flat.change('beams', (tx) => { for (const y of [0, 2500, 5000]) tx.addMember({ type: 'beam', profile: 'W12x50', start: [0, y, 4000], end: [6000, y, 4000] }); tx.addMember({ type: 'beam', profile: 'W12x50', start: [0, 0, 4000], end: [0, 5000, 4000] }); tx.addMember({ type: 'beam', profile: 'W12x50', start: [0, 20000, 4000], end: [6000, 20000, 4000] }); });
  const P = Fa.steelFaces(Bu.build(flat.state)).filter((f) => f.kind === 'roof'); eq(P.length, 1, 'floor beams are a plane too, by their top flanges; one far off is not of it'); eq(P[0].steel.length, 3, 'three of them'); near(P[0].plane.o[2], 4000, 'on top of them', 0.05);
});

await part('a surface of a form in the model', () => {
  const h = hall({ doors: 'L2 3000x3000', girt: '8CS2.5x070', purlin: '8CS2.5x070' }), F = facesIn(h), ids = {}; h.m.change('sheets', (tx) => { for (const f of ['S1', 'L']) ids[f] = tx.addCover(on(h.id, f, Cb.wasOf(F[f]))); }); const cache = new Map(), made = () => Cb.coversMade(h.m.state, Bu.build(h.m.state), { cache }); let M = made(); eq([M.get(ids.S1).laid.pieces.length, M.get(ids.L).laid.pieces.length, M.get(ids.L).holes.length], [12, 12, 1], 'the slope and the wall with its door');
  const laid = M.get(ids.S1).laid; h.m.change('colour', (tx) => tx.editCover(ids.S1, { colour: 'white' })); M = made(); ok(M.get(ids.S1).laid === laid && M.get(ids.S1).w.colour === 'white', 'a colour lays nothing again'); h.m.change('lap', (tx) => tx.editCover(ids.S1, { max: 6000 })); M = made(); ok(M.get(ids.S1).laid !== laid && M.get(ids.S1).laid.pieces.length === 24, 'a shorter sheet does');
  const g = h.m.state.gens[0]; h.m.change('longer', (tx) => Ge.putGen(tx, { id: g.id, rec: { ...g.rec, bays: '3x6000' }, tr: t })); M = made(); eq(M.get(ids.S1).laid.columns, 18, 'the building grows and its sheets with it'); near(h.m.state.covers[0].was.outline, M.get(ids.S1).ring, 'where it was is where it is now', 0.05);
  h.m.change('typed', (tx) => tx.editCover(ids.S1, { open: [{ kind: 'skylight', u: -4000, s: 2000, w: 1000, h: 1200 }] })); M = made(); near(M.get(ids.S1).holes[0][0], [-4000, 2000], 'an opening stays where it was typed');
  h.m.change('deleted', (tx) => Ge.dropGen(tx, g.id)); const [a, b] = h.m.state.covers; ok(!a.on && !b.on, 'the building goes: its surfaces stay by points'); M = made(); near(M.get(ids.S1).ring, [[-18000, F.S1.ring[0][1]], [0, F.S1.ring[0][1]], [0, F.S1.ring[2][1]], [-18000, F.S1.ring[2][1]]], 'where they were', 0.05); ok(M.get(ids.S1).problems.some((p) => p.why === 'bare'), 'and nothing holds them, which is said');
  eq(b.open, [{ kind: 'door', u: -10500, s: 0, w: 3000, h: 3000 }], 'the door stays open'); h.m.undo(); ok(h.m.state.covers.every((w) => w.on) && !h.m.state.covers[1].open, 'one step back brings all of it back');
  h.m.change('let go', (tx) => Ge.dropGen(tx, g.id, { steel: false })); const c = h.m.state.covers; ok(c.every((w) => w.on?.steel?.length) && c[1].open?.length === 1, 'a form that lets go: they stand on the purlins and girts it left', c.map((w) => w.on)); M = made(); eq([M.get(ids.S1).lost, M.get(ids.S1).supports.length, M.get(ids.L).supports.length > 2], [null, 7, true], 'which hold them as before');
});

await part('what is said', () => {
  const h = hall({ slope: 5 }), F = facesIn(h), b = Bu.build(h.m.state), mk = (o, f = 'S1') => Cb.makeCover(h.m.state, b, on(h.id, f, Cb.wasOf(F[f]), o), F[f]), why = (o, f) => mk(o, f).problems.map((p) => p.why); eq(why({}), ['slope'], 'flatter than its makers say'); eq(why({}, 'L'), [], 'of a wall it is not said'); eq(why({ max: 6000, lap: 100 }), ['slope', 'lap'], 'a short end lap'); ok(why({ max: 1000 }).includes('reach'), 'supports too far apart for the longest sheet'); const r = mk({ max: 1000 }).problems.find((p) => p.why === 'reach'); ok(/^\d+\.\d+$/.test(r.key), 'and which sheet', r);
  eq(why({ shape: 'C78' }), ['wide'], 'a shape whose cover has to be typed'); eq(why({ shape: 'l99' }), ['shape'], 'a shape that is gone'); const n = mk({ t: undefined, label: '24' }); eq([n.metre, n.weight], [null, null], 'a gauge is no thickness: the weight is not given, and not zero'); eq(n.fix.support, null, 'nor are screws that nobody gave');
  near(mk({ outline: [[-6000, 0], [0, 0], [0, 3000], [-6000, 3000]] }).laid.area.covered, 18e6, 'an edge that a person changed is the edge', 1); eq(Fa.facesOf(h.m.state, { id: 'z9', kind: 'truss', rec: {} }, b), [], 'a truss has no surfaces'); eq(Cb.coversMade(new Md.Model(Md.starterState('x')).state, null).size, 0, 'a model without any');
});

console.log(`test-detailcraft-cover-host: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
