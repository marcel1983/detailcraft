#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-end-walls.mjs: the end walls of the portal frames form (gen-portal-ends.js): wind posts, girts up to the roof and doors, on every kind of frame; read back from a file the
 * same, made again the same, and what cannot be made is refused in words.   node tests/bin/test-detailcraft-end-walls.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I = await load('i18n.js'); I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) }); const tr = I.t;
const { Model, starterState, VERSION_ENDWALLS } = await load('model.js'), { build } = await load('build.js'), { putGen, dropGen, genLosses } = await load('gen-make.js'), { buildGen, cleanRec } = await load('gen-kinds.js'), { buildOpts } = await load('gen-opts.js'), { clashCheck } = await load('clash.js'), { getProfile } = await load('profiles.js'), { doorsAt, namesOf } = await load('gen-names.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, `${m}: ${a}, not ${b}`);
const base = { kind: 'portal', bays: '2x6000', ends: 'both' }, CS = { purlin: '8CS2.5x070', girt: '8CS2.5x070' }, put = (m, rec, more = {}) => m.change('p', (tx) => putGen(tx, { rec: { ...base, ...rec }, tr, ...more })), J = (m) => JSON.stringify({ ...m.state, seq: 0 });
const said = (rec) => { const r = cleanRec({ ...base, ...rec }); return buildGen(r, buildOpts(starterState(), r, (n) => getProfile(n, []))); }, refused = (rec, code) => ok(said(rec).problems.some((q) => q.hard && q.code === code), code + ' is told: ' + said(rec).problems.map((q) => q.code)), named = (m, n) => m.state.members.filter((q) => q.name === n), keyed = (m, k) => m.state.members.filter((q) => k.test(q.gen || ''));

const CASES = { plain: [{}, 4], 'doors at the side and at both ends': [{ ...CS, doors: 'L1 2500x2600; F2 4000x4000; B1 1000x2100 1500' }, 4], haunched: [{ haunchD: 400 }, 4], tapered: [{ build: 'tapered' }, 4], 'two spans': [{ spans: '15000 18000' }, 8], 'one ridge over two spans': [{ spans: '2x15000', roof: 'gable' }, 8], 'one slope': [{ roof: 'mono', spans: '12000', slope: 5 }, 2], 'bolted supports': [{ clip: 'bolt' }, 4], lapped: [{ run: 'lap' }, 4], 'turned, with rods': [{ angle: 30, origin: [1000, 2000, 500], sag: 1, sagW: 1, sagDiag: true }, 4],
  'a list of posts': [{ epos: '5000 2x4000 5000' }, 6], 'braced, struts, fly braces': [{ strut: 'W8x18', rb: '1', wb: '1', fly: '2' }, 4], 'the front only, no side girts': [{ ends: 'front', walls: 'none' }, 2], 'no girts': [{ girt: '' }, 4], 'outer faces on the grid': [{ ref: 'outer', post: 'W12x26' }, 4], 'tube girts': [{ girt: 'HSS6x4x1/4' }, 4] };
for (const [name, [rec, posts]] of Object.entries(CASES)) {
  const m = new Model(starterState()), was = J(m); let r; try { r = put(m, rec); } catch (e) { ok(false, name + ': ' + e.message); continue; }
  const b = build(m.state), cl = clashCheck(m.state, b).clashes; ok(!r.notes.length && !b.problems.length, name + ': sound: ' + [...r.notes, ...b.problems.map((q) => q.text)].slice(0, 2)); ok(!cl.length, name + ': no clash: ' + JSON.stringify(cl[0] || '').slice(0, 160)); ok(named(m, 'Wind post').length === posts, name + ': ' + posts + ' posts');
  const s = J(m), q = put(m, m.gen(r.id).rec, { id: r.id, keep: true }); ok(!q.added && !q.removed && J(m) === s && !genLosses(m.state, m.gen(r.id)).changed.length, name + ': made again it is the same');
  const text = m.toJSON(), back = new Model(starterState()); back.load(text); const again = back.toJSON(), third = new Model(starterState()); third.load(again); ok(JSON.parse(text).version >= VERSION_ENDWALLS && third.toJSON() === again && JSON.stringify(back.state.gens[0].rec) === JSON.stringify(m.state.gens[0].rec) && back.state.members.length === m.state.members.length, name + ': opened with nothing lost');
  m.change('d', (tx) => dropGen(tx, r.id)); ok(!m.state.members.length, name + ': taken away'); void was;
}
{ // where the steel is
  const m = new Model(starterState()), r = put(m, { ...CS, doors: 'F1 2000x2500 1000' }), col = getProfile('W14x48', []), post = getProfile('W8x21', []), F = keyed(m, /:PF\d+$/), Bk = keyed(m, /:PB\d+$/);
  ok(F.length === 2 && Bk.length === 2, 'two posts at each end'); near(F[0].start[1], -col.bf / 2 + post.depth / 2, 0.01, 'their outer face on the tips of the columns'); near(Bk[0].start[1], 12000 + col.bf / 2 - post.depth / 2, 0.01, 'and at the other end'); near(F[0].start[0], 6000, 0.01, 'a third of the width'); near(F[1].start[0], 12000, 0.01, 'and two');
  const g = keyed(m, /:GF\d+\.\d+$/), top = Math.max(...g.map((q) => q.start[2])); ok(g.every((q) => Math.abs(q.start[2] - q.end[2]) < 0.01 && Math.abs(q.start[1] - q.end[1]) < 0.01 && q.start[1] < -col.bf / 2), 'level rows, outside'); ok(top > 5900, 'they go on over the last height of the side walls: ' + top);
  const jambs = keyed(m, /:DF1\.[12]$/).map((q) => q.start[0]).sort((a, b) => a - b), w = getProfile('C8x11.5', []).width; near(jambs[0] + w / 2, 1000, 1, 'the door starts 1000 from the left column'); near(jambs[1] - w / 2, 3000, 1, 'and is 2000 wide');
  const fin = keyed(m, /:PF1\.t$/)[0]; ok(fin.holes.length === 2 && fin.holes.every((h) => h.slot?.run === 25), 'slots under the rafter'); ok(!doorsAt(m.state, cleanRec({ ...base, doors: 'F1 2000x2500' }), r).length, 'a door of an end wall is no door of the side walls'); ok(['F', 'B'].every((t) => namesOf(m.state, cleanRec(base), r).some((q) => q.text.startsWith(t + ': '))), 'F and B are in the picture');
}
ok(said({ epos: '9000' }).problems.some((q) => q.code === 'post-ridge' && !q.hard), 'a post at the ridge stands beside it, and it is said');
ok(said({ check: {} }).problems.some((q) => q.code === 'post-unchecked'), 'where strength is asked for, what is not checked is said');
refused({ epos: 'x' }, 'posts'); refused({ epos: '300 17700' }, 'post-near'); refused({ epos: '1500 16500', haunchD: 400 }, 'post-haunch'); refused({ post: 'HSS6x6x1/4' }, 'post-i'); refused({ girt: '', doors: 'F1 1000x2100' }, 'door-wall'); refused({ ...CS, doors: 'F4 1000x2100' }, 'doors'); refused({ ...CS, doors: 'F1 5900x2100' }, 'door-room'); refused({ ...CS, doors: 'F1 3000x6000' }, 'door-high'); refused({ ends: 'none', doors: 'F1 1000x2100' }, 'doors'); refused({ h: 1500, slope: 3, girt: '', raf: 'W18x35', epos: '3000', pbt: 120 }, 'low-eave');
{ // without them the form and the file are as before
  const m = new Model(starterState()); put(m, { ends: 'none' }); ok(!('ends' in m.state.gens[0].rec) && JSON.parse(m.toJSON()).version < VERSION_ENDWALLS, 'no end walls: the older version of the file');
}
console.log(`end-walls: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
