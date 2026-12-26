#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-cons-gens.mjs — the room for the wrench at the bolts no connection made (cons-gens.js): every bolt looked at or counted as left out, the nut never inside the steel, the
 * distance found against one worked out by hand, alike joints in one line, and the answers of the joints as they were. Made-up models only. DOM-free.
 *   node bin/test-detailcraft-cons-gens.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { sheetModels } from '../lib/sheet-models.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I = await load('i18n.js'), words = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8')); I.init({ strings: words('en') }); await load('conn-all.js');
const Md = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), C = await load('constructability.js'), G = await load('cons-gens.js'), { hardware } = await load('bolt-size.js'), { boltedHoles } = await load('bolt-limits.js');
let pass = 0, fail = 0; const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (x !== undefined ? ': ' + JSON.stringify(x) : '')); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, { got: a, want: b });
const look = (m) => { const built = build(m.state); return { state: m.state, built, marks: markParts(built) }; }, joints = (X) => { const g = G.looseJoints(X); for (;;) { const r = g.next(); if (r.done) return r.value; } }, check = (X, o = {}) => C.constructability(X.state, X.built, { marks: X.marks, ...o }), gen = (l, c = 'access') => l.filter((p) => p.id.startsWith('cons:' + c + ':gen:'));

const models = await sheetModels(load), counted = {};
for (const [name, m] of Object.entries(models)) {
  const X = look(m), was = JSON.stringify(X.built.bolts), { joints: J, out } = joints(X), mine = X.built.bolts.filter((b) => b.kind === 'BOLT' && !b.conn), seen = J.reduce((s, j) => s + j.bolts.length, 0); counted[name] = [X.built.bolts.filter((b) => b.kind === 'BOLT' && b.conn).length, seen, out.length, X.built.bolts.filter((b) => b.kind !== 'BOLT').length];
  eq(seen + out.length, mine.length, name + ': looked at and left out are all'); check(X); eq(JSON.stringify(X.built.bolts), was, name + ': what is built is not touched');
  // a second way: the far face of all the steel round the line of the bolt, hole by hole
  const far = new Map(); for (const h of boltedHoles(X.built, () => true)) far.set(h.bolt.head.join(), Math.max(far.get(h.bolt.head.join()) ?? 0, h.along + h.t / 2));
  ok(J.every((j) => j.bolts.every((b) => b.grip + 0.01 >= far.get(b.head.join()) || b.stair)), name + ': no nut inside the steel');
}
eq(counted.shed, [88, 208, 0, 24], 'shed: 320 = 88 of joints, 208 of the frame, 24 anchor rods'); eq(counted['shed, tapered'], [0, 128, 0, 16], 'tapered shed: 144 = 128 of the frame, 16 anchor rods');

// ---- a flange on a flange, by hand: W12x26, tf 9.65; the head 15 mm under the joint, so the far face is 24.65 from it
const D = (await load('profiles.js')).getProfile('W12x26').d;
const stack = (more = () => {}, y = 45, opt = {}) => { const top = 3000 + D, m = new Md.Model(Md.starterState('x')); m.change('made', (tx) => { const a = tx.addMember({ type: 'beam', profile: 'W12x26', start: [0, 0, 3000], end: [3000, 0, 3000] }), b = opt.alone ? null : tx.addMember({ type: 'beam', profile: 'W12x26', start: [0, 0, top], end: [3000, 0, top] }); for (const x of opt.at || [500, 570]) { tx.addHole(a, { face: 'top', x, y, d: 22 }); if (b) tx.addHole(b, { face: 'bottom', x, y, d: 22 }); tx.addBolt({ d: 20, length: 60, grade: 'A325', head: [x, y, 2985], axis: [0, 0, 1] }); } more(tx); }); return look(m); };
{
  const X = stack(), J = joints(X), tf = X.built.parts[0].profile.tf, b = J.joints[0].bolts[0]; ok(Math.abs(b.grip - (15 + tf)) < 0.02, 'the grip goes from the head', b.grip); eq(gen(check(X)), [], 'nothing in the way: nothing said');
  eq(hardware(X.built.bolts[0]), null, 'a metric bolt of 20: the usual sizes'); const H = { nut: 0.8 * 20, washer: 0, corners: 1.96 * 20 }, nut = 2985 + 15 + tf + H.nut + H.washer + 2, Rs = H.corners / 2 + 4;
  for (const gap of [12, 33, 47]) {   // a plate lying over the nuts, its underside `gap` over where the socket starts
    const z = nut + gap + 5, Y = stack((tx) => tx.addMember({ type: 'plate', profile: 'PL10x60', start: [450, 45, z], end: [650, 45, z], rotation: 0 })), pl = Y.built.parts.find((p) => p.type === 'plate'), flat = Math.abs(pl.frame.v[2]) > 0.99, r = gen(check(Y));
    if (!flat) { ok(false, 'the plate lies flat', pl.frame); break; }
    eq(r.length, 1, 'plate ' + gap + ' over: one line'); const v = r[0]?.msg.vars || {}; ok(v.free >= gap && v.free <= gap + 2 && v.n === 2 && v.all === 2 && v.k === 1 && v.need === 60, 'at ' + gap + ' mm, to a millimeter or so', v); ok(/:nut:/.test(r[0]?.id) && r[0].severity === 'warning' && r[0].about[0].kind === 'bolt', 'from the nut, about the bolt'); ok(!/m\d|undefined|\{/.test(I.t(r[0].msg.key, r[0].msg.vars)), 'said by marks', I.t(r[0].msg.key, r[0].msg.vars));
  }
  { const z = nut + 61 + 5, Y = stack((tx) => tx.addMember({ type: 'plate', profile: 'PL10x60', start: [450, 45, z], end: [650, 45, z], rotation: 0 })); eq(gen(check(Y)), [], 'a millimeter past the socket: nothing'); }
  // beside a web: the socket's radius reaches it, or not
  const tw = X.built.parts[0].profile.tw, near = stack(() => {}, Math.ceil(tw / 2 + Rs) - 3), clear = stack(() => {}, Math.ceil(tw / 2 + Rs) + 3); ok(gen(check(near)).length > 0, 'beside the web, under its radius'); eq(gen(check(clear)), [], 'and over it');
  eq(gen(check(near), 'bolts'), [], '70 mm apart: room for the socket'); const tight = stack(() => {}, 45, { at: [500, 535] }), w = gen(check(tight), 'bolts'); eq([w.length, w[0]?.msg.vars.spacing], [1, 35], '35 mm apart: said once'); ok(Math.abs(w[0].msg.vars.need - Math.round((H.corners + 4) * 10) / 10) < 0.11, 'with what it needs', w[0].msg.vars);
}
// ---- steel of any thickness lying across the socket is met, wherever it is in it, and how far out it begins is exact
{
  const over = (spec, z, more = {}) => { const m = new Md.Model(Md.starterState('x')); m.change('made', (tx) => {
    for (const [p, c] of [['PL10x200', 1005], ['PL12x200', 1016]]) { const id = tx.addMember({ type: 'plate', profile: p, start: [0, 0, c], end: [400, 0, c], rotation: 0 }); tx.addHole(id, { x: 200, y: 0, d: 22, face: 'top' }); }
    tx.addBolt({ d: 20, length: 60, grade: 'A325', head: [200, 0, 1000], axis: [0, 0, 1] }); if (spec) tx.addMember({ type: 'plate', profile: spec, start: [100, 0, z], end: [300, 0, z + (more.rise || 0)], rotation: 0 }); }); return look(m); };
  const X = over(null), b = joints(X).joints[0]?.bolts[0]; ok(b && Math.abs(b.grip - 22) < 0.02, 'two plates and their bolt', b?.grip); eq(gen(check(X)), [], 'with nothing over them'); const from = 1022 + 16 + 2, bad = [], off = [];
  for (const [spec, t] of [['PL0.9x200', 0.9], ['PL1.5x200', 1.5], ['PL2x200', 2], ['PL3x200', 3], ['PL4.76x200', 4.76], ['PL6x200', 6], ['PL12x200', 12]]) for (let gap = 1.5; gap < 59; gap += 2.25) { const r = gen(check(over(spec, from + gap + t / 2))); if (r.length !== 1) bad.push([spec, gap]); else if (Math.abs(r[0].msg.vars.free - gap) > 0.1) off.push([spec, gap, r[0].msg.vars.free]); }
  eq(bad, [], 'a plate of any thickness, at any height in the socket'); eq(off, [], 'and how far it is'); eq(gen(check(over('PL3x200', from + 62))), [], 'past the socket: nothing');
  let low = 0; for (let gap = 12; gap < 50; gap += 3.7) low += gen(check(over('PL2x200', from + gap - 20, { rise: 40 }))).length; eq(low, 11, 'a thin plate that slopes');
  const one = gen(check(over('PL3x200', from + 23)))[0]; ok(/^The bolt that joins .*: a socket over its nut meets /.test(I.t(one.msg.key, one.msg.vars)), 'a bolt alone: not one of the one', I.t(one.msg.key, one.msg.vars)); eq(one.id.includes(':nut:'), true, 'its name says the side');
}
{ // the lines against looking every tenth of a millimeter, on pieces of every kind and way of lying
  const R = await load('cons-rays.js'), { solids, depthIn } = await load('clash.js'); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, span = (a, b) => a + (b - a) * rnd(), kinds = ['W12x26', 'PL3x200', 'PL1.5x120', 'L3x3x1/4', 'HSS6x6x1/4', 'C8x11.5'];
  const m = new Md.Model(Md.starterState('x')); m.change('made', (tx) => kinds.forEach((k, i) => { tx.addMember({ type: 'beam', profile: k, start: [0, i * 1000, 0], end: [600, i * 1000 + 200, i % 2 ? 0 : 150] }); })); const S = solids(m.state, build(m.state)), wrong = []; let hits = 0;
  for (const q of S) for (let k = 0; k < 150; k++) {
    const c = q.box.c.map((v) => v + span(-70, 70)), a = span(0, 6.28), z = span(-1, 1), w = Math.sqrt(1 - z * z), dir = [w * Math.cos(a), w * Math.sin(a), z], at = (s) => depthIn(q, c.map((v, i) => v + dir[i] * s)); if (at(0) > 0) continue;
    let first = null, begin = null; for (let s = 0; s < 59.4; s += 0.1) { const d = at(s); if (d <= 0) begin = null; else { begin ??= s; if (d > 0.55) { first = begin; break; } } }
    const r = R.linesMeet([q], [c], dir, 60); if (r) hits++; if (first !== null && (!r || r.s > first + 0.15)) wrong.push(['missed', q.id, first, r?.s]); if (r && ![0.02, 0.05, 0.1, 0.2, 0.4, 0.7].some((d) => at(r.s + d) > 0)) wrong.push(['not steel', q.id, r.s]);
  }
  ok(hits > 80, 'enough lines meet steel', hits); eq(wrong.slice(0, 5), [], 'the same as looking closely');
}
// ---- through one piece: left out, in one note
{ const X = stack(() => {}, 45, { alone: true }), r = gen(check(X)); eq([r.length, r[0]?.severity, r[0]?.msg.vars.n, r[0]?.id], [1, 'note', 2, 'cons:access:gen:out'], 'one note with how many'); }
// ---- alike joints in one line, with how many; each its own when they are not
{
  const m = new Md.Model(Md.starterState('x')); m.change('made', (tx) => { for (let i = 0; i < 6; i++) { const y0 = i * 4000, a = tx.addMember({ type: 'beam', profile: 'W12x26', start: [0, y0, 3000], end: [3000, y0, 3000] }), b = tx.addMember({ type: 'beam', profile: 'W12x26', start: [0, y0, 3310.4], end: [3000, y0, 3310.4] }); for (const x of [500, 570]) { tx.addHole(a, { face: 'top', x, y: 20, d: 22 }); tx.addHole(b, { face: 'bottom', x, y: 20, d: 22 }); tx.addBolt({ d: 20, length: 60, grade: 'A325', head: [x, y0 + 20, 2990], axis: [0, 0, 1] }); } } });
  const X = look(m), r = gen(check(X)); ok(r.length === 2 && r.every((p) => p.msg.vars.n === 12 && p.msg.vars.k === 6 && p.msg.vars.all === 12), 'six joints: a line for the heads and one for the nuts', r.map((p) => [p.id, p.msg.vars]));
  const ids = r.map((p) => p.id), cache = new Map(); eq(check(X, { cache }).map((p) => JSON.stringify(p)), check(X, { cache }).map((p) => JSON.stringify(p)), 'kept answers are the same'); m.change('more', (tx) => tx.addMember({ type: 'beam', profile: 'W12x26', start: [0, -9000, 0], end: [3000, -9000, 0] })); eq(gen(check(look(m), { cache })).map((p) => p.id), ids, 'another beam elsewhere: the same lines by the same names');
}
// ---- the joints of connections: what they said before is said the same, first and in the same order
for (const [name, m] of Object.entries(models)) { const X = look(m), all = check(X, { rules: ['access', 'bolts'] }), only = C.constructability(X.state, { ...X.built, bolts: X.built.bolts.filter((b) => b.conn) }, { marks: X.marks, rules: ['access', 'bolts'] }); eq(all.slice(0, only.length), only, name + ': the joints as they were'); ok(all.slice(only.length).every((p) => /:gen:/.test(p.id)) && new Set(all.map((p) => p.id)).size === all.length, name + ': then the others, each with its own name'); }
eq(gen(C.constructability(models['shed, tapered'].state, build(models['shed, tapered'].state))).map((p) => p.msg.vars.joined).length > 0, true, 'without marks given: it makes them');
for (const l of ['es-MX', 'es-ES']) { const w = words(l), en = words('en'); for (const k of Object.keys(en).filter((q) => /^cons\.prob\.(access|bolts)-gen/.test(q))) ok(w[k] && JSON.stringify(w[k]) !== JSON.stringify(en[k]), l + ': ' + k); }
console.log(`cons-gens: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
