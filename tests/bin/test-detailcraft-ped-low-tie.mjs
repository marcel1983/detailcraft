#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-ped-low-tie.mjs — the lowest tie of a pedestal inside its footing (app/foot-more.js, foot-rec.js ties.above): over the place where the bars bend into their hooks in a pedestal made
 * now, where it always was in one from before, with a note only where it reaches into the bends. Measured here in 3D, line against line, not by the program's own figures. Made-up footings only.
 *   Run: node bin/test-detailcraft-ped-low-tie.mjs
 */
import { connKit } from '../lib/conn-kit.mjs';
const K = await connKit('ped-low-tie'), { L, ok, same, near, load } = K;
const F = await load('foot-rec.js'), R = await load('rebar.js'), Mo = await load('foot-more.js'), Mu = await load('foot-more-ui.js'), Sh = await load('foot-sheet.js'), Mk = await load('marks.js'), Md = await load('model.js');
const PED = (o = {}, ties = {}) => ({ ...structuredClone(F.PED_DEFAULTS), ...o, ties: { ...F.PED_DEFAULTS.ties, ...ties } }), foot = (o = {}) => { const r = R.cleanFooting({ ...R.FOOTING_DEFAULTS, L: 3000, B: 3000, concrete: '28 MPa', starters: { ...R.FOOTING_DEFAULTS.starters, on: false }, ...o }); if (!r.ok) throw new Error(r.error); return r.footing; };
const texts = (f) => R.footingProblems(f).map((p) => p.text).join(' | '), INTO = /into the bends/;

// ---- the measure: how far a round of ties and the bars it goes round stand in each other
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], clamp = (v) => Math.min(1, Math.max(0, v));
function apart(p, q, r, s) {   // between two straight pieces
  const u = sub(q, p), v = sub(s, r), w = sub(p, r), a = dot(u, u), b = dot(u, v), c = dot(v, v), d = dot(u, w), e = dot(v, w), D = a * c - b * b; let best = Infinity;
  const at = (x, y) => { best = Math.min(best, Math.hypot(...w.map((k, i) => k + u[i] * x - v[i] * y))); };
  if (D > 1e-9) { const x = clamp((b * e - c * d) / D); at(x, clamp((b * x + e) / c)); }
  for (const x of [0, 1]) at(x, clamp((b * x + e) / c)); for (const y of [0, 1]) at(clamp((b * y - d) / a), y); return best;
}
/** mm the ties and crossties under the footing's top reach into the pedestal's bars, more than the first round over it does into the same bars where they are straight (a bar does not sit deeper in a tie's corner than the bend lets it, which is so in every round). */
const deepest = (f) => reach(f, (z) => z < f.top) - reach(f, (z) => z > f.top && z < f.top + 60);
function reach(f, which) {
  const gs = R.footingBars(f), bars = gs.filter((g) => g.key === 'pl'), ties = gs.filter((g) => ['pt', 'pw', 'pd'].includes(g.key)); let most = 0;
  for (const g of ties) for (const s of g.sets) { const l = R.barPolyline(g, s, 24); if (!which(l[Math.floor(l.length / 2)][2])) continue;
    for (const h of bars) for (const z of h.sets) { const m = R.barPolyline(h, z, 24), r = (R.BARS.get(g.bar).db + R.BARS.get(h.bar).db) / 2;
      for (let i = 1; i < l.length; i++) for (let k = 1; k < m.length; k++) { if (Math.min(l[i][2], l[i - 1][2]) - r > Math.max(m[k][2], m[k - 1][2]) || Math.max(l[i][2], l[i - 1][2]) + r < Math.min(m[k][2], m[k - 1][2])) continue; most = Math.max(most, r - apart(l[i - 1], l[i], m[k - 1], m[k])); } } }
  return most;
}
const lows = (f) => R.footingBars(f).find((g) => g.key === 'pt').sets.map((s) => Math.round(s.pts[1][2] * 10) / 10).filter((z) => z < f.top).sort((a, b) => a - b);

{ // the usual pedestal in a footing 600 deep, by hand: mat #5 on 75 of cover, the bars on it at −493.25, their bend 3 db inside: they turn under −493.25 + 4 · 19.05 = −417.05
  const old = foot({ peds: [PED()] }), now = foot({ peds: [PED({}, { above: true })] });
  same(lows(old), [-450, -200], 'one from before: 50 over the footing, then 250 and 500 lower'); same(Object.keys(old.peds[0].ties).includes('above'), false, 'and nothing new in its record');
  // three lie over each other: the tie and its crossties each way under it: 2.5 · 12.7 = 31.75 over the bends
  same(lows(now), [Math.round((-417.05 + 31.75) * 10) / 10, -200], 'one made now: the lowest over the bends with its crossties'); const a = deepest(old), b = deepest(now); ok(a > 5, 'measured: the old one stands in the bars, mm: ' + a.toFixed(1)); ok(b < 0.6, 'the new one does not, mm: ' + b.toFixed(2));
  ok(INTO.test(texts(old)) && !INTO.test(texts(now)), 'the note, only at the old one: ' + texts(old));
  const alone = foot({ peds: [PED({}, { above: true, cross: false })] }); near(lows(alone)[0], -417.05 + 6.35, 0.06, 'with no crossties the tie itself'); near(Mo.lowInBends(foot({ peds: [PED({}, { cross: false })] }).peds[0], Mo.pedestal(old, foot({ peds: [PED({}, { cross: false })] }).peds[0])), 450 + 6.35 - 417.05, 0.06, 'how far it reached in');
}
{ // many of them: what the program says agrees with the measure, and one made now is never in the bends
  let n = 0, said = 0, wrong = 0, still = 0, few = 0;
  for (const H of [350, 600, 900]) for (const s of [100, 250]) for (const bar of ['#5', '#6', '#8', '#9']) for (const tie of ['#3', '#4']) for (const join of ['one', 'lap']) for (const inner of [null, { k: 'each' }]) {
    const p = (above) => PED({ h: 1200, w: 600, d: 600, long: { bar, nw: 4, nd: 4, join, lap: 0 } }, { bar: tie, s, low: 3, ...(inner ? { inner } : {}), ...(above ? { above } : {}) }), a = foot({ H, peds: [p(false)] }), b = foot({ H, peds: [p(true)] }), base = 0.6, da = deepest(a), db = deepest(b); n++;
    const speaks = INTO.test(texts(a)); if (speaks) said++; if (!speaks && da > base) wrong++; if (db > base || INTO.test(texts(b))) still++;
    const l = lows(b); if (l.length < lows(a).length) few++; const round = Mo.roundOf(b.peds[0], Mo.pedestal(b, b.peds[0])) * R.BARS.get(tie).db, all = [...l, 50]; for (let i = 1; i < all.length; i++) if (all[i] - all[i - 1] < round + 25 || all[i] - all[i - 1] > s + 0.1) wrong++;
  }
  ok(said > 20 && said < n, 'the note where it happens: ' + said + ' of ' + n); same([wrong, still], [0, 0], 'no tie in the bends that nobody speaks of, none in one made now, rounds clear of each other and no further apart than asked'); ok(few < n / 4, 'seldom a tie less: ' + few);
}
{ // H bars and turned footings
  for (const o of [{ rotation: 30 }, { mat: { ...R.FOOTING_DEFAULTS.mat, barX: 'H16', barY: 'H16' } }]) { const long = { bar: o.mat ? 'H20' : '#7', nw: 3, nd: 3, join: 'one', lap: 0 }, bar = o.mat ? 'H12' : '#4', f = foot({ H: 600, ...o, peds: [PED({ long }, { bar, above: true })] }); ok(deepest(f) < 0.6 && lows(f).length > 0, 'clear: ' + JSON.stringify(o).slice(0, 30)); }
}
{ // the record: a new one has it, one that copies an older one stands as that one; versions, reading, undo, mirror
  const { m } = K.model((tx) => tx.addFooting({ x: 0, y: 0, top: 0, L: 3000, B: 3000 })), f = () => m.state.footings[0], p = Mu.newPed(m.state, f()); same(p.ties.above, true, 'a new pedestal'); same(F.PED_DEFAULTS.ties.above, undefined, 'the values of before are as they were');
  m.change('add', (tx) => tx.updateFooting(f().id, { peds: [p] })); same([JSON.parse(m.toJSON()).version, f().peds[0].ties.above], [Md.VERSION_ABOVE, true], 'the file says so'); const back = Md.readModel(m.toJSON()).state; same(back.footings[0].peds, f().peds, 'and is read back');
  m.change('old', (tx) => tx.updateFooting(f().id, { peds: [PED()] })); same(JSON.parse(m.toJSON()).version, 19, 'one from before: the file it always had'); ok(!('above' in Mu.newPed(m.state, f()).ties), 'a second one like it stands as it does'); m.undo(); same(f().peds[0].ties.above, true, 'undone');
  same(R.cleanFooting({ ...foot(), peds: [PED({}, { above: 'yes' })] }).ok, false, 'anything else is not read'); same('above' in foot({ peds: [PED({}, { above: false })] }).peds[0].ties, false, 'false is as if it were not there'); same(F.mirrored(foot({ peds: [PED({ y: 100 }, { above: true })] })).peds[0].ties.above, true, 'in a mirror');
  for (const v of [24, 25, Md.VERSION_LAST + 1]) { let no = ''; try { Md.readModel({ ...JSON.parse(m.toJSON()), version: v }); } catch (e) { no = e.message; } ok(no || !Md.NOT_HERE?.includes?.(v), 'a file of version ' + v); }
}
{ // the drawing of an older footing is as it was: the note is on the screen, not on the sheet
  const { m } = K.model((tx) => tx.addFooting({ x: 0, y: 0, top: 0, L: 3000, B: 3000, starters: { ...R.FOOTING_DEFAULTS.starters, on: false }, peds: [PED({ long: { ...F.PED_DEFAULTS.long, nw: 4, nd: 4 } })] })), built = L.build(m.state), marks = Mk.markParts(built); marks.footingMark = Mk.markFootings(m.state.footings);
  const mine = built.problems.filter((q) => INTO.test(q.text)); same([mine.length, mine[0]?.aside], [1, true], 'said once, apart'); const k = Sh.footingKinds({ state: m.state, built, marks, schedule: R.bendingSchedule(m.state.footings) })[0]; same(k.problems, built.problems.length - 1, 'the sheet counts the others');
}
K.done?.();
