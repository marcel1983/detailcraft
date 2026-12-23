#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-step.mjs — the solids of step-write.js, measured by a reader of their own (lib/step-check.mjs, no code of the app): closed, volumes by the
 * true surfaces, boxes, round holes, places in the tree, for pieces with every kind of cut and hole, turned, mirrored and sloping. Made-up models.
 *   node bin/test-detailcraft-step.mjs [--verbose]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev'), VERBOSE = process.argv.includes('--verbose');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { readSolids } = await import(pathToFileURL(path.join(ROOT, 'lib/step-check.mjs')).href);
const { Model } = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), { writeStep } = await load('step-write.js'), { sampleModel } = await load('sample.js'), { getProfile } = await load('profiles.js'), { toWorld } = await load('geom.js');
let pass = 0, fail = 0; const ok = (c, m, extra = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } }, near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, m, a + ' / ' + b);
const out = (m, o = {}) => { const b = build(m.state), k = markParts(b), r = writeStep(b, k, { name: 'made up', date: new Date('2026-01-01T12:00:00Z'), ...o }); return { b, k, r, S: r.data && readSolids(new TextDecoder().decode(r.data)) }; };
const one = (f) => { const m = new Model(); m.change('x', (tx) => { const id = tx.addMember({ type: 'beam', material: 'A36', start: [0, 0, 0], end: [3000, 0, 0], ...f }); for (const h of f.holes || []) tx.addHole(id, h); }); return m; };
const bad = (S) => [...new Set(S.solids.flatMap((s) => s.bad))].slice(0, 3).join('; ');

// ---- pieces whose volume anybody can work out
{
  const holes = [[50, 40], [250, 40], [50, -40], [250, -40]].map(([x, y]) => ({ face: 'plate', x, y, d: 22 })), { S, r } = out(one({ type: 'plate', profile: 'PL12x200', end: [300, 0, 0], holes: [...holes, { face: 'plate', x: 150, y: 0, d: 20, slot: { run: 30, a: 0 } }] })), s = S.solids[0];
  ok(S.solids.length === 1 && !s.bad.length, 'a plate is one closed solid', bad(S)); near(s.volume, 300 * 200 * 12 - 4 * Math.PI * 121 * 12 - (Math.PI * 100 + 20 * 30) * 12, 0.5, 'its volume, less four round holes and a slot');
  ok(s.bores.filter((b) => b.round && Math.abs(b.d - 22) < 1e-6 && Math.abs(b.hi - b.lo - 12) < 1e-6).length === 4, 'four round holes, right through'); near(s.bores.filter((b) => !b.round).length, 2, 0, 'and the two round ends of the slot');
  near(s.box[1][0] - s.box[0][0], 300, 1e-6, 'its length'); near(s.box[1][1] - s.box[0][1], 200, 1e-6, 'its width'); near(s.box[1][2] - s.box[0][2], 12, 1e-6, 'its thickness'); ok(r.report.failed.length === 0 && r.report.flat.length === 0, 'nothing left out');
}
{
  const p = getProfile('HSS6.625x0.280'), { S } = out(one({ profile: p.name })); near(S.solids[0].volume, Math.PI * ((p.D / 2) ** 2 - (p.D / 2 - p.t) ** 2) * 3000, 100, 'a round tube: true cylinders'); ok(!S.solids[0].bad.length, 'closed', bad(S));
  for (const name of ['W16x26', 'C10x20', 'L6x4x3/8', 'HSS6x4x1/4', 'WT6x25', 'IPE300', 'HEB200']) { const q = getProfile(name), { S: T, b } = out(one({ profile: name })), s = T.solids[0]; ok(!s.bad.length, name + ' closed', bad(T)); near(s.volume * 7.85e-6 / b.parts[0].weight, 1, 0.07, name + ': its weight'); near(s.box[1][2] - s.box[0][2], q.depth, 0.01, name + ': its depth'); near(s.box[1][1] - s.box[0][1], q.width, 0.01, name + ': its width'); }
}

// ---- every kind of cut
function hard() {
  const m = new Model(); let y = 0, k = 9000;
  m.change('x', (tx) => {
    const add = ({ cuts, holes, preps, ...o }) => { y += 1500; const id = tx.addMember({ type: 'beam', material: 'A992', ...o, start: [0, y, 0], end: [3000, y, o.dz || 0] }), mm = tx.s.members.find((q) => q.id === id); for (const [f, l, c] of [['cuts', cuts, 'k'], ['holes', holes, 'h'], ['preps', preps, 'g']]) if (l) mm[f] = l.map((v) => ({ id: c + k++, ...v })); };
    add({ profile: 'W16x26', cuts: [{ kind: 'cope', end: 'start', side: 'top', length: 120, depth: 60, r: 15 }, { kind: 'cope', end: 'end', side: 'bottom', length: 100, depth: 40, depthIn: 80, r: 12 }], holes: [{ face: 'web', x: 200, y: 0, d: 22 }, { face: 'web', x: 300, y: 50, d: 22, slot: { run: 20, a: 30 } }, { face: 'top', x: 500, y: 40, d: 22 }] });
    add({ profile: 'W12x50', rotation: 33, dz: 900, cuts: [{ kind: 'skew', end: 'start', web: 20, flange: 10, back: 0 }, { kind: 'plumb', end: 'end', back: 5 }] });
    add({ profile: 'HSS6x4x1/4', holes: [{ face: 'web', x: 400, y: 0, d: 22 }, { face: 'web', x: 600, y: 0, d: 22, wall: 1 }], cuts: [{ kind: 'endslot', end: 'start', plane: 'v', offset: 0, width: 14, length: 150, round: 1 }] });
    add({ profile: 'HSS6.625x0.280', holes: [{ face: 'web', x: 700, y: 0, d: 22 }], cuts: [{ kind: 'endslot', end: 'start', plane: 'v', turn: 30, offset: 0, width: 14, length: 150, round: 1 }, { kind: 'saddle', end: 'end', d: 219, angle: 60, turn: 20, offset: 10, shift: 0, gap: 2 }] });
    add({ profile: 'W14x30', curve: { rise: 200, axis: 'strong' }, holes: [{ face: 'web', x: 200, y: 0, d: 22 }] });
    add({ type: 'plate', profile: 'PL12x300', bends: [{ at: 800, angle: 90, r: 18 }, { at: 1500, angle: -45, r: 0 }], holes: [{ face: 'plate', x: 100, y: 50, d: 20 }] });
    add({ type: 'plate', profile: 'PL20x600', outline: { pts: [[0, -300], [3000, -300, 0.3], [3000, 300], [1000, 300], [800, 100], [0, 100]], inner: [[[400, -100], [600, -100, 1], [600, 0], [400, 0, 1]]] }, holes: [{ face: 'plate', x: 1500, y: 0, d: 30, cone: { D: 50, angle: 90, side: 'near' } }] });
    add({ profile: 'W18x50', cuts: [{ kind: 'access', end: 'start', flange: 'top', h: 30, length: 90, r: 10, slope: 25 }, { kind: 'access', end: 'end', flange: 'bottom', h: 30, length: 90, r: 10, slope: 25 }] });
    add({ profile: '2L4x4x3/8x3/8', holes: [{ face: 'web', x: 100, y: 0, d: 20 }] });
  });
  return m;
}
{
  const { S, r, b } = out(hard()); ok(!bad(S), 'copes, skewed ends, slots, saddles, access holes, bends, arcs and countersinks: every solid closed and on its surfaces', bad(S));
  ok(!r.report.failed.length && r.report.solids === b.parts.length, 'all of them are there', r.report.solids + ' of ' + b.parts.length); ok(r.report.faces.torus > 0 && r.report.faces.cone > 0 && r.report.faces.cylinder > 40, 'rolled steel and countersinks by true surfaces'); ok(!/NaN|undefined|Infinity/.test(new TextDecoder().decode(r.data)), 'only numbers in it');
}

// ---- where they stand: random pieces, turned, mirrored (run from the other end) and sloping, with holes
{
  let seed = 41; const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; }, names = ['W16x26', 'C10x20', 'L6x4x3/8', 'HSS6x4x1/4', 'HSS6.625x0.280', 'WT6x25', 'PL12x200'], m = new Model(), want = new Map();
  m.change('x', (tx) => { for (let i = 0; i < 42; i++) { const a = [rnd(-9e3, 9e3), rnd(-9e3, 9e3), rnd(0, 9e3)], L = rnd(900, 2500), d = [rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)], n = Math.hypot(...d), e = a.map((v, j) => v + d[j] / n * L), name = names[i % names.length], back = i % 3 === 0, id = tx.addMember({ type: name[0] === 'P' ? 'plate' : 'beam', profile: name, start: back ? e : a, end: back ? a : e, rotation: rnd(-180, 180), position: name[0] === 'P' ? 'middle' : ['top', 'middle', 'bottom'][i % 3] }); const H = i % 5; for (let h = 0; h < H; h++) tx.addHole(id, { face: name[0] === 'P' ? 'plate' : 'web', x: 150 + h * 120, y: name === 'WT6x25' ? -30 : name[0] === 'L' ? 20 : 0, d: 18 }); want.set(id, H); } });
  const { S, b, k } = out(m); ok(!bad(S), 'turned and sloping: closed', bad(S)); ok(S.placed.length === b.parts.length, 'one place for each piece', S.placed.length);
  const left = [...S.placed]; let lost = 0, holes = 0;
  for (const p of b.parts) {   // the corners of its true section, at both ends, are corners of a solid of its mark
    const hollow = p.profile.kind === 'CHS';
    const ends = [0, p.length].map((x) => toWorld(p.frame, x, 0, 0, p.voff)), x = p.frame.x, dots = (q) => q[0] * x[0] + q[1] * x[1] + q[2] * x[2], i = left.findIndex((s) => { if (s.name !== k.partMark.get(p.id)) return false; const t = s.pts.map(dots), mid = [0, 1, 2].map((j) => (Math.min(...s.pts.map((q) => q[j])) + Math.max(...s.pts.map((q) => q[j]))) / 2), c = ends[0].map((v, j) => (v + ends[1][j]) / 2); return Math.abs(Math.min(...t) - dots(ends[0])) < 0.01 && Math.abs(Math.max(...t) - dots(ends[1])) < 0.01 && Math.hypot(...mid.map((v, j) => v - c[j])) < p.profile.depth; });
    if (i < 0) lost++; else { const s = left.splice(i, 1)[0], f = p.frame, u = (q) => (q[0] - f.o[0]) * f.u[0] + (q[1] - f.o[1]) * f.u[1] + (q[2] - f.o[2]) * f.u[2], v = (q) => (q[0] - f.o[0]) * f.v[0] + (q[1] - f.o[1]) * f.v[1] + (q[2] - f.o[2]) * f.v[2] - (p.voff || 0); if (!hollow && (Math.abs(Math.max(...s.pts.map(u)) - Math.max(...p.profile.loops[0].map((q) => q[0]))) > 0.05 || Math.abs(Math.max(...s.pts.map(v)) - Math.max(...p.profile.loops[0].map((q) => q[1]))) > 0.05 || Math.abs(Math.min(...s.pts.map(v)) - Math.min(...p.profile.loops[0].map((q) => q[1]))) > 0.05)) lost++; }
  }
  ok(lost === 0, 'each stands where the model has it, turned the same way', lost + ' do not');
  const byName = new Map(S.solids.map((s) => [s.name, s])); for (const p of b.parts) {   // both walls of a tube are one bore
    const s = byName.get(k.partMark.get(p.id)), n = s.bores.filter((q) => Math.abs(q.d - 18) < 1e-6).length;
    if (n !== want.get(p.member)) holes++;
  }
  ok(holes === 0, 'and has its holes', holes + ' do not');
}

// ---- the whole sample: the tree, the choices
{
  const m = sampleModel(), { S, b, k, r } = out(m, { bolts: true }); ok(!bad(S) && !r.report.failed.length, 'the sample frame', bad(S)); near(r.report.bolts, b.bolts.length, 0, 'its bolts');
  const plain = out(m), marks = new Set(k.asmMark.values()); ok(!plain.r.report.bolts && plain.S.solids.length < S.solids.length, 'without bolts when not asked'); ok([...marks].every((a) => plain.S.products.some((p) => p === a || p.startsWith(a + ' '))), 'assemblies under their marks'); ok(b.parts.every((p) => plain.S.products.some((q) => q === k.partMark.get(p.id) || q.startsWith(k.partMark.get(p.id) + ' '))), 'pieces under theirs'); near(plain.S.placed.length, b.parts.length, 0, 'every piece in the tree once'); ok(plain.S.placed.every((s) => s.up.length === 2), 'model, assembly, piece');
  const ids = new Set(b.parts.slice(0, 3).map((p) => p.id)), few = out(m, { ids }); near(few.S.placed.length, 3, 0, 'the picked pieces alone'); const none = out(m, { ids: new Set() }); ok(none.r.data === null, 'nothing picked: no file');
  const odd = one({ profile: 'W16x26', name: 'Viga ñ \'A\' (1)' }); odd.change('n', (tx) => tx.setName('Nave "ó" \\ ½')); const o = out(odd); ok(o.S.solids.length === 1 && /^[\x20-\x7e\r\n]*$/.test(new TextDecoder().decode(o.r.data)), 'names with accents and quotes: a file of plain letters');
  ok(JSON.stringify(out(m).r.report) === JSON.stringify(plain.r.report) && Buffer.compare(out(m).r.data, plain.r.data) === 0, 'the same model gives the same file');
}
console.log(`\ntest-detailcraft-step: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
