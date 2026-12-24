#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-shell-form.mjs: the form that makes rolled, conical and twisted plates, and the rolled stringer of spiral stairs: every shape made whole, welded and
 * without clashes, divided by the stock sheet, one step back, and what cannot be made refused in plain words.   node tests/bin/test-detailcraft-shell-form.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I = await load('i18n.js'); I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Model, VERSION_SCOPE } = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), { putGen, genLosses } = await load('gen-make.js'), { cleanRec } = await load('gen-kinds.js'), { clashCheck } = await load('clash.js'), T = await load('transform.js'), { SHELL_SHAPES } = await load('gen-shell.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } }, J = (m) => JSON.stringify(m.state), shells = (b) => b.parts.filter((p) => p.shell);
const put = (m, rec, more = {}) => m.change('g', (tx) => putGen(tx, { rec, tr: I.t, ...more })), throws = (f) => { try { f(); return ''; } catch (e) { return e.message || 'x'; } };

for (const [name, rec, n] of [['cylinder', { shape: 'cylinder', d0: 2400, h: 5000 }], ['cone', { shape: 'cone' }], ['cone cut by a plane', { shape: 'cone', c1: 20, c1d: 30 }], ['eccentric cone with a nozzle', { shape: 'ecc', noz: '90 500 HSS8.625x0.322 150' }], ['rectangle to round', { shape: 'rect', plates: 2 }], ['rectangle to round in two courses of four', { shape: 'rect', plates: 4, courses: 2, a: 3000, b: 2400, d1: 1800, h: 2500, ex: 0 }, 8],
  ['twisted', { shape: 'twist', w: 200, h: 3000 }, 1], ['helical, upright', { shape: 'helix', w: 300, h: 3000, turn: 270 }], ['helical, the other hand', { shape: 'helix', w: 300, h: 3000, turn: -270 }], ['helical, lying', { shape: 'ramp', w: 300, h: 3000, turn: 180 }], ['warped', { shape: 'warp', w: 600, w1: 600, turn: 10, h: 3000 }, 1], ['a tapered column of tube', { shape: 'cone', d0: 900, d1: 500, h: 9000, t: 8, plates: 1 }], ['loose plates', { shape: 'cylinder', d0: 2400, h: 1500, one: 'plates' }]]) {
  const m = new Model(), was = J(m), r = put(m, { kind: 'shell', ...rec }), made = J(m), b = build(m.state), s = shells(b); ok(s.length && !b.problems.length, `${name}: made, nothing against it ` + b.problems.map((p) => p.text)); ok(!r.notes.length, name + ': nothing left undone ' + JSON.stringify(r.notes)); if (n) ok(s.length === n, `${name}: ${n} plates, ${s.length}`);
  ok(!clashCheck(m.state, b).clashes.length, name + ': nothing clashes'); const C = cleanRec({ kind: 'shell', ...rec }); ok(s.every((p) => (p.shell.L + 20 <= C.sl && p.shell.w + 20 <= C.sw) || (p.shell.w + 20 <= C.sl && p.shell.L + 20 <= C.sw)), name + ': every pattern goes in the stock sheet');
  const K = markParts(b); if (rec.one !== 'plates') ok(K.assemblies.length === 1, name + ': one assembly, ' + K.assemblies.length); else ok(K.assemblies.reduce((q, a) => q + a.count, 0) === s.length, name + ': each its own');
  m.undo(); ok(J(m) === was, name + ': one step back'); m.redo(); ok(J(m) === made, name + ': and forward'); const g = m.state.gens[0], again = put(m, g.rec, { id: g.id, keep: true }); ok(again.added === 0 && again.removed === 0, name + ': made again it is the same'); ok(JSON.parse(m.toJSON()).version === VERSION_SCOPE, name + ': the version of the file');
}
// ---- by the stock sheet: the volume does not depend on how it is divided ----
{
  const kg = (rec) => { const m = new Model(); put(m, { kind: 'shell', gap: 0, joint: 'none', ...rec }); const s = shells(build(m.state)); return [s.length, s.reduce((q, p) => q + p.weight, 0)]; }, R = { shape: 'cone', d0: 3000, d1: 2000, h: 4000 }, big = kg({ ...R, sl: 12000, sw: 3000 }), small = kg({ ...R, sl: 3000, sw: 1500 });
  ok(small[0] > big[0] && Math.abs(small[1] / big[1] - 1) < 1e-3, `smaller sheets, more plates, the same steel: ${big} / ${small}`); const f = Math.PI * (1505 + 1005) * Math.hypot(4000, 500) * 10 * 7.85e-6; ok(Math.abs(big[1] / f - 1) < 2e-3, `${big[1]} kg against ${f}`);
}
// ---- what cannot be made ----
for (const [name, rec, words] of [['a cone almost flat', { shape: 'cone', d0: 3000, d1: 200, h: 5 }, /flat ring|height/i], ['a pipe through the edge', { shape: 'cylinder', d0: 2400, h: 1000, noz: '90 40 HSS8.625x0.322 150' }, /edge|nozzle|pipe/i], ['a list of pipes that cannot be read', { shape: 'cylinder', noz: 'here and there' }, /nozzle|pipe/i], ['a pipe that is no section', { shape: 'cylinder', noz: '90 500 NOPE 150' }, /NOPE/], ['a strip twisted past the limit', { shape: 'twist', w: 900, h: 1500, turn: 180 }, /stretch/i], ['a strip that is not twisted', { shape: 'twist', turn: 0 }, /./], ['a sheet too small for the plates asked', { shape: 'cylinder', d0: 3000, h: 6000, plates: 1, courses: 1 }, /sheet/i], ['a corner sharper than the plate is thick', { shape: 'rect', rc: 1, t: 25, side: 'out' }, /corner|radius/i]]) {
  const m = new Model(), was = J(m); let r = null; const e = throws(() => { r = put(m, { kind: 'shell', ...rec }); }), said = e || JSON.stringify(r); ok((e || !r.added) && words.test(said) && !/shell\.err|gen\./.test(e), `${name}: refused (${said.slice(0, 160)})`); ok(J(m) === was, name + ': nothing made');
}
for (const bad of [{}, { shape: 'x', t: 'NaN', d0: -1, courses: 1e9, noz: { a: 1 } }, { shape: ['cone'], h: Infinity, noz: 'x'.repeat(1e5) }]) { const c = cleanRec({ kind: 'shell', ...bad }); ok(c && SHELL_SHAPES.includes(c.shape) && Object.values(c).every((v) => typeof v !== 'number' || Number.isFinite(v)) && c.courses <= 40 && c.noz.length <= 400, 'a form not to be trusted is made safe'); }
// ---- copied, turned, mirrored ----
{
  const m = new Model(), g = put(m, { kind: 'shell', shape: 'ecc', noz: '90 500 HSS8.625x0.322 150' }), refs = m.state.members.map((x) => ({ kind: 'member', id: x.id })); m.change('t', (tx) => T.transformRefs(tx, tx.s, refs, T.rotateXf([0, 0, 0], 40))); ok(genLosses(m.state, m.gen(g.id)).changed.length === 0 && !build(m.state).problems.length && Math.abs(m.gen(g.id).rec.angle - 40) < 1e-6, 'turned, its form goes along');
  const w = build(m.state).welds.length; m.change('m', (tx) => T.transformRefs(tx, tx.s, refs, T.mirrorXf([5000, 0], [5000, 1000]))); const b = build(m.state); ok(!m.gen(g.id) && b.welds.length === w && !b.problems.length && !clashCheck(m.state, b).clashes.length, 'mirrored, it is steel without a form, welds and all: ' + b.welds.length + ' of ' + w);
}
// ---- the rolled stringer of a spiral stair ----
for (const hand of [1, -1]) {
  const say = hand > 0 ? 'right hand' : 'left hand', flat = new Model(), roll = new Model(), base = { kind: 'spiral', stringer: true, hand, rise: 4200 }; put(flat, base); const r = put(roll, { ...base, sroll: true }), b = build(roll.state), s = shells(b); ok(!r.notes.length && !b.problems.length, `stair, ${say}: made`);
  ok(s.length > 0 && s.length < 5 && s.every((p) => p.shell.rec.kind === 'helix' && p.shell.err < 0.1), `stair, ${say}: ${s.length} rolled plates with an exact pattern`); ok(!clashCheck(roll.state, b).clashes.length, `stair, ${say}: nothing clashes`);
  const joints = b.welds.filter((w) => w.kind === 'cjp' && w.between.every((id) => s.some((p) => p.id === id))); ok(joints.length === s.length - 1, `stair, ${say}: every joint of the stringer welded: ${joints.length} of ${s.length - 1}`);
  const treads = new Set(b.welds.filter((w) => w.between.some((id) => s.some((p) => p.id === id))).flatMap((w) => w.between).filter((id) => !s.some((p) => p.id === id))); ok(treads.size >= 10, `stair, ${say}: the treads are welded to it: ${treads.size}`);
  for (const q of [flat, roll]) q.change('old', (tx) => { for (const c of tx.s.connections) delete c.params.boltStd; for (const g of tx.s.gens) delete g.boltStd; });   // the bolts of a new form ask for a newer file
  ok(!/sroll|"shell"/.test(flat.toJSON()) && JSON.parse(flat.toJSON()).version < VERSION_SCOPE && JSON.parse(roll.toJSON()).version === VERSION_SCOPE, `stair, ${say}: a stair that does not ask for it is as before`);
}
{ const m = new Model(), e = throws(() => { const r = put(m, { kind: 'spiral', stringer: true, sroll: true, tread: 'pan' }); if (!r.added) throw new Error(JSON.stringify(r)); }); ok(e, 'with pans it is refused'); }
console.log(`shell-form: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
