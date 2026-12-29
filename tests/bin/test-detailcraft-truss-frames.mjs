#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-truss-frames.mjs: trusses on the columns of a building of frames (gen-portal-truss.js): every kind of roof and chord is sound and free of clashes, purlins stand over the
 * panel points, wind posts pass outside, a file gives the same back, and what cannot be made is refused in words.   node tests/bin/test-detailcraft-truss-frames.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I = await load('i18n.js'); I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) }); const tr = I.t;
const { Model, starterState, VERSION_TRUSSES } = await load('model.js'), { build } = await load('build.js'), { putGen, dropGen, genLosses } = await load('gen-make.js'), { buildGen, cleanRec } = await load('gen-kinds.js'), { buildOpts } = await load('gen-opts.js'), { clashCheck } = await load('clash.js'), { getProfile } = await load('profiles.js'), { checkPortal } = await load('portal-check.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, `${m}: ${a}, not ${b}`);
const base = { kind: 'portal', build: 'truss', bays: '2x6000', purlin: '8CS2.5x070', girt: '8CS2.5x070' }, put = (m, rec, more = {}) => m.change('p', (tx) => putGen(tx, { rec: { ...base, ...rec }, tr, ...more })), J = (m) => JSON.stringify({ ...m.state, seq: 0 });
const said = (rec) => { const r = cleanRec({ ...base, ...rec }); return buildGen(r, buildOpts(starterState(), r, (n) => getProfile(n, []))); }, refused = (rec, code) => ok(said(rec).problems.some((q) => q.hard && q.code === code), code + ' is told: ' + said(rec).problems.map((q) => q.code)), keyed = (m, k) => m.state.members.filter((q) => k.test(q.gen || ''));
const ANG = { tjoint: 'gusset', tmat: 'A992', tdiag: '2L3x3x1/4x3/8', tvert: '2L3x3x1/4x3/8', tpost: '2L3x3x1/4x3/8' };

const CASES = { plain: {}, 'end walls and doors': { ends: 'both', over: 300, doors: 'F2 4000x4000; L2 3000x3000' }, 'one slope': { roof: 'mono', spans: '12000', slope: 5, tpan: '8' }, 'two spans': { spans: '15000 18000', tpan: '10' }, 'one ridge over two spans': { spans: '2x15000', roof: 'gable', tpan: '10' }, 'outer faces on the grid': { ref: 'outer' },
  'turned, with rods': { angle: 30, origin: [1000, 2000, 500], sag: 1, sagW: 1, sagDiag: true }, 'braced, with struts': { strut: 'W8x18', rb: '1', wb: '1' }, 'I chords and angles': { ...ANG, ttop: 'W8x31', tbot: 'W8x31', ends: 'both', over: 350, rb: '1' }, 'lapped purlins, spliced chords': { run: 'lap', tst: '6', tsb: '6' }, 'steep': { slope: 33 }, 'one steep slope': { roof: 'mono', spans: '12000', tpan: '8', slope: 25 }, 'a purlin beside a butt splice': { tst: '4', tsb: '4', tpan: '12' }, 'purlins anywhere': { tnode: false, ends: 'front', over: 300 } };
for (const [name, rec] of Object.entries(CASES)) {
  const m = new Model(starterState()); let r; try { r = put(m, rec); } catch (e) { ok(false, name + ': ' + e.message); continue; }
  const b = build(m.state), cl = clashCheck(m.state, b).clashes; ok(!r.notes.length && !b.problems.length, name + ': sound: ' + [...r.notes, ...b.problems.map((q) => q.text)].slice(0, 2)); ok(!cl.length, name + ': no clash: ' + JSON.stringify(cl[0] || '').slice(0, 160));
  const s = J(m), q = put(m, m.gen(r.id).rec, { id: r.id, keep: true }); ok(!q.added && !q.removed && J(m) === s && !genLosses(m.state, m.gen(r.id)).changed.length, name + ': made again it is the same');
  const text = m.toJSON(), back = new Model(starterState()); back.load(text); ok(JSON.parse(text).version >= VERSION_TRUSSES && JSON.stringify(back.state.gens[0].rec) === JSON.stringify(m.state.gens[0].rec) && back.state.members.length === m.state.members.length, name + ': opened with nothing lost');
  m.change('d', (tx) => dropGen(tx, r.id)); ok(!m.state.members.length, name + ': taken away');
}
{ // where the steel is
  const r = said({ ends: 'both', over: 300, tpan: '12' }), top = getProfile('HSS5x5x1/4', []), col = getProfile('W14x48', []), hyp = Math.hypot(1, 0.1), xL = -col.d / 2, by = (k) => r.members.filter((q) => k.test(q.key));
  ok(by(/^s1\.t[123]\.B1$/).length === 3 && by(/^f[123]\.C[12]$/).length === 6 && !by(/^f\d\.R/).length, 'a truss on each pair of columns, and no rafters');
  const c = by(/^s1\.t1\.T1$/)[0], z = (x) => 6000 + 0.1 * (x - xL), mid = [0, 2].map((i) => (c.start[i] + c.end[i]) / 2); near(mid[1] + top.depth / 2 * hyp, z(mid[0]), 0.5, 'the outside of the top chord is the line of the roof');
  const b = by(/^s1\.t1\.B1$/)[0]; near(b.start[2], b.end[2], 0.001, 'the bottom chord is level'); near(z(0) - top.depth / 2 * hyp - b.start[2], 1200, 0.5, 'and as far below as asked'); near(r.stats.clear, b.start[2] - top.depth / 2, 0.5, 'the clear height is under it');
  const xs = r.stats.layout.rows.filter((q) => q.q === 0).map((q) => q.x); ok(xs.length === 7 && xs.slice(1, -1).every((x) => [1, 2, 3, 4, 5].some((k) => Math.abs(x + top.depth / 2 * 0.1 / hyp - k * 1500) < 1)), 'purlins over the panel points: ' + xs);
  const post = by(/^PF1$/)[0], S = getProfile('W8x21', []); ok(post.end[2] > z(post.end[0] - S.bf / 2) - 25 && post.start[1] + S.d / 2 <= -top.width / 2 - 9.9, 'a wind post goes on past the truss to the roof'); const fin = by(/^PF1\.t$/)[0]; ok(fin.holes.length === 2 && fin.holes.every((h) => h.slot?.run === 25) && r.welds.some((w) => w.key === 'PF1.tw'), 'held in slots');
  ok(r.stats.work.truss.length > 20 && ['truss-bottom', 'end-moment', 'post-slots-truss'].every((k) => r.problems.some((q) => q.code === k)), 'what the engineer has to know is said'); ok(!r.problems.some((q) => q.code === 'truss-over') && said({ ends: 'both' }).problems.some((q) => q.code === 'truss-over'), 'and how far the purlins have to reach');
}
ok(said({ tnode: false }).problems.some((q) => q.code === 'truss-between'), 'purlins between panel points are told');
refused({ ttop: 'HSS5x0.250' }, 'section'); refused({ ttop: '2L3x3x1/4x3/8' }, 'truss-top'); refused({ spans: '15000 9000 12000', roof: 'gable' }, 'truss-ridge'); refused({ fly: '2' }, 'fly-truss'); refused({ clip: 'bolt' }, 'clip-tube'); refused({ col: 'HSS8x8x3/8' }, 'portal-i'); refused({ td: 6000 }, 'low-eave');
{ const W8 = { ...ANG, bays: '6000', ttop: 'W8x31', tbot: 'W8x31' }, tells = (rec, code) => ok(said(rec).problems.some((q) => q.code === code), code + ' is told: ' + said(rec).problems.map((q) => q.code)); tells({ ...W8, spans: '9000', tst: '6', tsb: '6' }, 'splice-purlin'); tells({ ...W8, spans: '12000', tpan: '6', tst: '5', tsb: '5', rb: '1' }, 'splice-brace'); ok(!said({ ...W8, tst: '5' , spans: '18000' }).problems.some((q) => q.code === 'splice-purlin'), 'and not where there is room');
  refused({ ...ANG, bays: '6000', tpan: '12', ttop: 'W6x20', tbot: 'W6x20', ends: 'front', over: 400 }, 'post-truss'); refused({ ttop: 'HSS6x6x3/8', slope: 16 }, 'truss-short'); refused({ ends: 'both', over: 400, boltD: 24 }, 'post-flange'); }
ok(checkPortal(cleanRec({ ...base, check: {} }), {}, { profileOf: (n) => getProfile(n, []) }).why === 'truss', 'strength is not looked at, and it says so');
{ const r = cleanRec({ ...base, build: 'rolled' }); ok(!('td' in r) && !('ttop' in r), 'other frames say nothing of trusses'); }
console.log(`truss-frames: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
