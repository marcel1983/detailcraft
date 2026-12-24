#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-curve-line.mjs — the center line of a rolled member (curve-line.js, curve-shape.js, curve-form.js): one arc, several runs, a helix.
 *   node bin/test-detailcraft-curve-line.mjs
 *
 * Worked by hand: a quarter helix of R 3000 and height 3000 · π / 2 climbs 45°, so it is 3000 · π / 2 · √2 long, bends on R / cos² 45° = 6000 and twists 1 / (2 R) = 1 / 6000 a millimeter.
 * Runs of 1000, a quarter of R 2000 and 500 end 3000 along and 2500 across: √(3000² + 2500²) apart, 1000 + 1000 π + 500 long.
 * Everything else is held against the line itself walked in 20 000 steps.
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const L = await load('curve-line.js'), S = await load('curve-shape.js'), F = await load('curve-form.js'), { getProfile } = await load('profiles.js');

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': ' + JSON.stringify(a) + ', not ' + JSON.stringify(b));
const near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m + ': ' + a + ', not ' + b);
const dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const runs = (...r) => ({ kind: 'runs', runs: r }), bend = (R, a, axis = 'weak', side = 1) => ({ R, a, axis, side }), helix = (R, turn, H, axis = 'weak', side = 1) => ({ kind: 'helix', R, turn, H, axis, side });

console.log('by hand');
{
  const h = L.lineOf(helix(3000, 90, 1500 * Math.PI)), q = L.at(h, 1000), g = L.radii(h)[0];
  near(h.dev, 1500 * Math.PI * Math.SQRT2, 1e-9, 'a helix\'s length'); near(g.R, 6000, 1e-9, 'its bend on the bar'); near(q.twist, 1 / 6000, 1e-12, 'its twist'); near(h.chord, Math.hypot(3000, 3000, 1500 * Math.PI), 1e-9, 'end to end');
  near(L.radii(L.lineOf(helix(3000, -90, 1500 * Math.PI)))[0].twist, -1 / 6000, 1e-12, 'the other hand twists the other way');
  const r = L.lineOf(runs({ L: 1000 }, bend(2000, 90), { L: 500 })); near(r.dev, 1500 + 1000 * Math.PI, 1e-9, 'runs: length'); near(r.chord, Math.hypot(3000, 2500), 1e-9, 'end to end');
  const o = L.lineOf({ rise: 1000, axis: 'strong' }, 6000); near(o.dev, 10000 * Math.asin(0.6), 1e-9, 'one arc'); near(L.at(o, o.dev / 2).p[2], 1000, 1e-9, 'its rise');
}

console.log('against the line walked in small steps');
const SHAPES = [[{ rise: -700, axis: 'weak' }, 6000], [runs({ L: 1000 }, bend(3000, 60, 'strong'), { L: 300 }, bend(2000, 80, 'strong', -1), { L: 500 })], [runs(bend(3000, 60, 'strong'), bend(2000, 200, 'weak', -1), { L: 500 })], [helix(1500, 270, 3200)], [helix(1500, -500, -3200, 'strong', -1)], [helix(800, 720, 5000, 'weak', -1)]];
for (const [c, chord] of SHAPES) {
  const l = L.lineOf(c, chord), name = JSON.stringify(c), N = 20000; let len = 0, p = L.at(l, 0), way = 0, k = 0, tw = 0, square = 0, home = 0, mid = [0, 0, 0]; const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i <= N; i++) {
    const s = l.dev * i / N, q = L.at(l, s); len += dist(q.p, p.p); mid = mid.map((v, j) => v + (q.p[j] + p.p[j]) / 2 / N * +(i > 0));
    for (const [u, v] of [[-50, -100], [50, -100], [50, 100], [-50, 100]]) L.pointOn(l, s, u, v).forEach((x, j) => { lo[j] = Math.min(lo[j], x); hi[j] = Math.max(hi[j], x); });
    p = q; if (i % 97 || i === N || !i) continue;
    const a = L.at(l, s - 0.01), b = L.at(l, s + 0.01), n = L.nearest(l, q.p.map((v, j) => v + 60 * q.u[j] - 90 * q.v[j]));
    home = Math.max(home, Math.abs(n.s - s) + Math.abs(n.u - 60) + Math.abs(n.v + 90)); square = Math.max(square, Math.abs(dot(q.t, q.u)), Math.abs(dot(q.u, q.v)), Math.abs(dot(q.t, q.v)));
    if (a.seg !== b.seg) continue;
    way = Math.max(way, dist(b.p.map((v, j) => (v - a.p[j]) / 0.02), q.t)); const dt = b.t.map((v, j) => (v - a.t[j]) / 0.02), du = b.u.map((v, j) => (v - a.u[j]) / 0.02);
    k = Math.max(k, Math.abs(Math.hypot(...dt) - q.k)); tw = Math.max(tw, Math.abs(dot(du, q.v) - q.twist)); if (q.k) ok(dot(dt, q.u) * q.out[0] + dot(dt, q.v) * q.out[1] < 0, name + ': the outside of the bend');
  }
  near(len, l.dev, 0.01, name + ' length'); near(dist(L.at(l, l.dev).p, [l.chord, 0, 0]), 0, 1e-6, name + ' ends on its chord'); ok(way < 1e-6 && k < 1e-8 && tw < 1e-8 && square < 1e-12, name + ' direction, radius, twist: ' + [way, k, tw, square]); near(home, 0, 1e-5, name + ' nearest');
  for (const j of [0, 1, 2]) { const [a, b] = L.reach(l, [0, 1, 2].map((i) => +(i === j)), 100, 200); ok(a <= lo[j] + 1e-9 && b >= hi[j] - 1e-9 && lo[j] - a < 0.01 && b - hi[j] < 0.01, name + ' box ' + j); }
  near(dist(L.centroid(l), mid), 0, 0.001, name + ' middle');
  for (const err of [0.5, 5]) { const st = L.stations(l, 0, l.dev, { err }); let sag = 0; for (let i = 1; i < st.length; i++) sag = Math.max(sag, dist(L.at(l, (st[i] + st[i - 1]) / 2).p, L.at(l, st[i]).p.map((v, j) => (v + L.at(l, st[i - 1]).p[j]) / 2))); ok(sag <= err * 1.0001 && l.segs.every((g) => st.some((s) => Math.abs(s - g.s1) < 1e-6)), name + ' stations: ' + sag); }
  // a stretch of it, put where it was
  const T = c.kind ? chord : 6000, m = { start: [100, 200, 300], end: [0.6, 0.3, 0.74].map((v, i) => [100, 200, 300][i] + v / Math.hypot(0.6, 0.3, 0.74) * l.chord), rotation: 33, curve: c }, W = S.lineOfMember(m), A = W.at(l.dev * 0.3), B = W.at(l.dev * 0.8), part = S.stretch(c, T, l.dev * 0.3, l.dev * 0.8), put = S.placeAt(part, A.p, A.x, A.v, dist(A.p, B.p)), M = S.lineOfMember({ ...put, curve: part }).at(l.dev * 0.25);
  ok(dist(put.end, B.p) < 1e-3 && dist(M.p, W.at(l.dev * 0.55).p) < 1e-2 && dist(M.v, W.at(l.dev * 0.55).v) < 1e-5, name + ' a stretch of it is where it was: ' + dist(M.p, W.at(l.dev * 0.55).p));
}

console.log('figures from figures');
{
  const all = { R: 5000, chord: 6000, rise: 1000, a: 2 * Math.asin(0.6) * 180 / Math.PI, dev: 10000 * Math.asin(0.6) }, keys = Object.keys(all);
  for (const a of keys) for (const b of keys) if (a < b) { const q = S.arcFrom({ [a]: all[a], [b]: all[b] }); ok(!q.error && keys.every((k) => Math.abs(q[k] - all[k]) < 1e-3), a + ' and ' + b + ': ' + JSON.stringify(q)); }
  eq([{ R: 5000 }, { R: 0, a: 9 }, { R: 1000, a: 360 }, { R: 1000, chord: 2001 }, { R: 1000, rise: 2001 }, { chord: 6000, dev: 5999 }].map((q) => S.arcFrom(q).error), ['two', 'over-zero', 'full', 'chord-long', 'rise-long', 'dev-short'], 'what cannot be is refused');
  const h = { R: 1500, turn: 270, H: 3200 }, q = S.helixFrom(h); for (const [a, b] of [['turn', 'H'], ['turn', 'climb'], ['turn', 'pitch'], ['H', 'climb'], ['H', 'pitch']]) { const r = S.helixFrom({ R: 1500, [a]: q[a], [b]: q[b] }); near(r.dev, q.dev, 1e-6, 'a helix by ' + a + ' and ' + b); }
  eq([S.helixFrom({ R: 0, turn: 1, H: 1 }).error, S.helixFrom({ R: 1500, H: 1 }).error, S.helixFrom({ R: 1500, H: 100, climb: 90 }).error], ['radius', 'helix-two', 'climb'], 'and a helix');
  const list = S.closeRuns([{ L: 1000 }, bend(3000, 60, 'strong'), { L: 300 }], 5000, 2); near(L.lineOf(runs(...list)).chord, 5000, 1e-4, 'a straight run that takes what is left'); eq(S.closeRuns([{ L: 1000 }, bend(3000, 60)], 100, 0), null, 'none does');
  eq(S.mergeRuns([{ L: 100 }, { L: 50 }, bend(2000, 10), bend(2000, 20), bend(2000, 5, 'weak', -1)]), [{ L: 150 }, bend(2000, 30), bend(2000, 5, 'weak', -1)], 'joints that are none');
}

console.log('what is refused');
{
  const no = (c) => S.cleanShape(c) === null, good = bend(3000, 45);
  for (const c of [null, 5, [], {}, { kind: 'x' }, { kind: 'runs' }, runs(), runs({ L: 100 }), runs({ L: -1 }, good), runs({ L: 1e9 }, good), runs({ L: 'NaN' }, good), runs({ ...good, axis: '<b>' }), runs({ ...good, side: 2 }), runs({ ...good, a: 360 }), runs({ ...good, R: 0.5 }), runs({ ...good, L: 5 }), runs(...Array(41).fill(good)), runs(...Array(30).fill(bend(1e6, 300))), helix(0, 90, 100), helix(1000, 0, 100), helix(1000, 1e5, 100), helix(1000, 90, 1e9), helix(1000, 90, NaN), { ...helix(1000, 90, 100), axis: 'z' }, { ...helix(1000, 90, 100), side: 0 }]) ok(no(c), 'taken: ' + JSON.stringify(c));
  eq(S.cleanShape({ ...runs({ L: '100', x: 1 }, { ...good, evil: 1 }), chordCut: 'both', more: 1 }), { ...runs({ L: 100 }, good), chordCut: 'both' }, 'only what is known is kept'); ok(!S.cleanShape({ ...runs(good), chordCut: 'x' }).chordCut, 'a cut it does not know');
  const W = getProfile('W16x26'), fault = (c, p = W) => S.shapeFault(c, L.lineOf(c).chord, p)?.key || null;
  eq([fault(runs(good)), fault(runs(bend(60, 90))), fault(runs(bend(1000, 300), bend(1000, 100))), fault(helix(1500, 720, 200)), fault(helix(1500, 720, 2000)), fault(helix(1500, 360, 0))].map((k) => k), [null, 'inner', 'crossed', 'crossed', null, fault(helix(1500, 360, 0))], 'too tight, or into itself'); ok(fault(helix(1500, 360, 0)), 'a closed ring');
  ok(S.shapeFault(runs(good), L.lineOf(runs(good)).chord + 5, W)?.key === 'chord', 'its ends are not where its line ends');
}

console.log('the radius a bender is asked about');
{
  // W16x26 about its weak axis: b = 139.7, so at R 2000 the outer fiber strains 69.85 / 2000; the yield of A992 is 344.7 / 200 000
  const W = getProfile('W16x26'), line = (R, axis = 'weak') => L.lineOf(runs(bend(R, 60, axis))), q = F.bender(line(2000), W, 'A992'); near(q.strain, W.width / 2 / 2000, 1e-9, 'strain'); near(q.alpha, q.strain / (q.fy / 199948), 0.01, 'times yield'); ok(q.known, 'its grade is known');
  eq([F.bender(line(20000), W, 'A992'), F.bender(null, W, 'A992')], [null, null], 'an easy one, a straight one'); eq([F.bender(line(1000), W, 'S355 J2').fy, F.bender(line(1000), W, '?').known], [355, false], 'by name, or assumed and said');
}

console.log(`\ndetailcraft curve line: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
