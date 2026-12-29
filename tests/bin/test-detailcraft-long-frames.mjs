#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-long-frames.mjs: what steadies a building of frames along its length, and its canopies (gen-portal-long.js): roof struts, bracing between them, round bars, moment frames and
 * brackets are sound and free of clashes, stand where they were asked for, a file gives the same back, and what cannot be made is refused in words.   node tests/bin/test-detailcraft-long-frames.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I = await load('i18n.js'); I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) }); const tr = I.t;
const { Model, starterState, VERSION_LONG } = await load('model.js'), { build } = await load('build.js'), { putGen, dropGen, genLosses } = await load('gen-make.js'), { buildGen, cleanRec } = await load('gen-kinds.js'), { buildOpts } = await load('gen-opts.js'), { clashCheck } = await load('clash.js'), { getProfile } = await load('profiles.js'), { checkPortal } = await load('portal-check.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, `${m}: ${a}, not ${b}`);
const base = { kind: 'portal', build: 'rolled', girts: '1500 2x1500', bays: '2x6000', purlin: '8CS2.5x070', girt: '8CS2.5x070' }, put = (m, rec, more = {}) => m.change('p', (tx) => putGen(tx, { rec: { ...base, ...rec }, tr, ...more })), J = (m) => JSON.stringify({ ...m.state, seq: 0 });
const said = (rec) => { const r = cleanRec({ ...base, ...rec }); return buildGen(r, buildOpts(starterState(), r, (n) => getProfile(n, []))); }, refused = (rec, code) => ok(said(rec).problems.some((q) => q.hard && q.code === code), code + ' is told: ' + said(rec).problems.map((q) => q.code)), keyed = (m, k) => m.state.members.filter((q) => k.test(q.gen || ''));
const T = { build: 'truss', over: 300 }, TEE = { tjoint: 'gusset', tmat: 'A992', tdiag: 'L2-1/2x2-1/2x1/4', tvert: 'L2-1/2x2-1/2x1/4', tpost: 'L2-1/2x2-1/2x1/4', ttop: 'WT6x20', tbot: 'WT6x20' };

const CASES = { thirds: { rs: 3, rb: '1' }, 'quarters, some panels, channels': { rs: 4, rb: '1', rbp: '1 4', spans: '24000', rsec: 'C8x11.5' }, 'round bars': { rs: 3, rb: '1', rbk: 'rod', wb: '1', wbk: 'rod' }, 'round bars without struts': { rb: '1', rbk: 'rod', rbn: 3 }, 'moment frame': { wm: '2', strut: 'W8x18' }, canopies: { can: 1500, rs: 3 }, 'one slope': { roof: 'mono', spans: '12000', slope: 5, can: 1200 },
  tapered: { build: 'tapered', can: 1500, rs: 3, rb: '1' }, haunches: { haunchD: 300, rs: 3, rb: '1', can: 1000 }, 'inside columns, both in one bay': { spans: '3x9000', roof: 'gable', rs: 2, can: 1000, wm: '1', wb: '1' }, 'on trusses, both chords': { ...T, rs: 3, rsb: true, rb: '1', can: 1200, ends: 'both' }, 'tee chords': { ...T, ...TEE, rs: 3, rsb: true }, 'all of it, turned': { ends: 'both', over: 400, can: 1500, rs: 3, rb: '1', wm: '2', angle: 30 }, 'steep trusses': { ...T, slope: 25, rs: 2 } };
for (const [name, rec] of Object.entries(CASES)) {
  const m = new Model(starterState()); let r; try { r = put(m, rec); } catch (e) { ok(false, name + ': ' + e.message); continue; }
  const b = build(m.state), cl = clashCheck(m.state, b).clashes; ok(!r.notes.length && !b.problems.length, name + ': sound: ' + [...r.notes, ...b.problems.map((q) => q.text)].slice(0, 2)); ok(!cl.length, name + ': no clash: ' + JSON.stringify(cl[0] || '').slice(0, 160));
  const s = J(m), q = put(m, m.gen(r.id).rec, { id: r.id, keep: true }); ok(!q.added && !q.removed && J(m) === s && !genLosses(m.state, m.gen(r.id)).changed.length, name + ': made again it is the same');
  const text = m.toJSON(), back = new Model(starterState()); back.load(text); ok(JSON.parse(text).version >= VERSION_LONG && JSON.stringify(back.state.gens[0].rec) === JSON.stringify(m.state.gens[0].rec) && back.state.members.length === m.state.members.length, name + ': opened with nothing lost');
  m.change('d', (tx) => dropGen(tx, r.id)); ok(!m.state.members.length, name + ': taken away');
}
{ // where the steel is
  const r = said({ rs: 3, rb: '1', rbp: '1 3', can: 1500, wm: '2' }), by = (k) => r.members.filter((q) => k.test(q.key)), col = getProfile('W14x48', []), xL = -col.d / 2;
  const xs = by(/^U1\.\d\.1$/).map((q) => q.start[0]); [1, 2].forEach((k) => near(xs[k - 1], xL + (9000 - xL) * k / 3, 40, 'a strut at each third of the slope')); ok(by(/^U[12]\.[12]\.[12]$/).length === 8, 'two lines on each slope, in every bay');
  const pan = (p) => by(new RegExp('^X' + p + '\\.1\\.[123]\\.1[ab]$')).map((q) => q.key.split('.')[2]).sort().join(''); ok(pan(1) === '1133' && pan(2) === '1133', 'bracing in the panels asked for: ' + pan(1) + ' ' + pan(2)); ok(said({ rs: 3, rb: '1', rbp: '1' }).members.some((q) => q.key.startsWith('X2.1.3.')), 'counted from the eave on both slopes');
  const k = by(/^f1\.K1$/)[0], tip = Math.min(k.start[0], k.end[0]); near(tip, xL - 1500, 40, 'a bracket goes out as far as asked'); ok(by(/^f\d\.K[12]$/).length === 6 && by(/^POL\.\d\.1$/).length >= 1 && k.end[2] < k.start[2] === k.end[0] < k.start[0], 'one on each column, down with the roof, with purlins'); const m = by(/^M[12]\.2$/); ok(m.length === 2 && r.conns.filter((c) => c.body.type === 'moment').length === 4, 'a beam on each wall, its flanges welded'); ok(m[0].start[2] < 6000 - 358, 'under the plates of the corner');
  ok(['wm-weak', 'can-check'].every((c) => r.problems.some((q) => q.code === c)), 'what the engineer has to know is said'); ok(said({ rs: 3, rsec: 'C6x8.2' }).problems.some((q) => q.code === 'rs-slender'), 'a slender strut is told'); ok(said({ ends: 'both', girts: '1500 1500 1500 1220' }).problems.some((q) => q.code === 'corner-stiff'), 'and an end wall girt beside a stiffener');
}
{ // inside columns are asked by their number
  const { FORMS } = await load('gen-form.js'), f = FORMS.portal.find((g) => g.group === 'frame').fields.find((q) => q[0] === 'inner')[2], r = { spans: '24000', roof: 'duo', on: '1:x' }; f.put(r, 2); ok(r.spans === '3x8000' && r.roof === 'gable' && r.on === '' && f.get(r) === 2, 'two: three equal spans under one ridge'); f.put(r, 0); ok(r.spans === '24000' && f.get(r) === 0, 'none: a clear span again'); const q = { spans: '8000 12000', roof: 'duo' }; f.put(q, 1); ok(q.spans === '8000 12000', 'the same number leaves spans that are not equal');
}
refused({ rs: 3, rsec: 'W16x26' }, 'rs-deep'); refused({ rs: 3, rsec: 'L3x3x1/4' }, 'rs-kind'); refused({ rs: 3, rb: '1', rbp: '4' }, 'rbp'); refused({ ...T, rs: 9 }, 'rs-many'); refused({ rb: '1', rbk: 'rod', rbn: 1 }, 'rod-skew'); refused({ ...T, rb: '1', rbk: 'rod' }, 'rod-tube'); refused({ wm: '5' }, 'wm-bays'); refused({ wm: '1', wmz: 5950 }, 'wm-high'); refused({ wm: '1', build: 'tapered' }, 'wm-taper'); refused({ can: 1500, girts: '1500 1500 1500 1250' }, 'can-girt'); refused({ can: 1500, cansec: 'HSS6x6x1/4' }, 'can-kind');
ok(checkPortal(cleanRec({ ...base, can: 1000, check: {} }), {}, { profileOf: (n) => getProfile(n, []) }).why === 'canopy', 'strength is not looked at with a canopy, and it says so');
{ const r = cleanRec({ ...base, rbk: 'rod', cansec: 'W8x18' }), m = new Model(starterState()); put(m, {}); ok(['rs', 'can', 'wm', 'rbk', 'wbk', 'cansec'].every((k) => !(k in r)) && JSON.parse(m.toJSON()).version < VERSION_LONG, 'a building without them says nothing of them, and its file is of the older version'); }

console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
