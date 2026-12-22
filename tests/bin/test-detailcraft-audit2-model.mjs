#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-audit2-model.mjs — a connection on an end cut at an angle by hand, results kept by model version, an assistant's preview
 * tried on a copy, framing panel ids, files over the limits. DOM-free, invented models only.
 *   node bin/test-detailcraft-audit2-model.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Pr = await load('profiles.js'), Md = await load('model.js'), G = await load('geom.js'), { build } = await load('build.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
const col = { type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 5000] }, bm = { type: 'beam', profile: 'W16x26', start: [0, 0, 4000], end: [5000, 0, 4000] };
const joint = (type, cut, params = {}) => {
  const m = new Md.Model(Md.starterState('Cut')), id = {};
  m.change('s', (tx) => { id.c = tx.addMember(col); id.b = tx.addMember(bm); if (cut) tx.addCut(id.b, { end: 'start', back: 0, ...cut }); id.j = tx.addConnection({ type, beam: id.b, end: 'start', column: id.c, params }); });
  return { m, id };
};
const skew = { kind: 'skew', web: 15, flange: 0 };

// the holes of a connection against an end cut at an angle by hand
for (const type of ['sheartab', 'clipangle']) {
  const q = joint(type, skew), b = build(q.m.state), p = b.byId.get(q.id.b), said = b.problems.filter((x) => x.ref === q.id.j);
  const off = p.holes.filter((h) => h.face === 'web').map((h) => h.x - G.endX(p, 'start', 0, h.y));
  ok(Math.min(...off) < 11 && said.some((x) => x.hard && /falls on or past that cut/.test(x.text)), type + ': a hole past the cut is an error: ' + said.map((x) => x.text).join('|'));
  ok(!build(joint(type, null).m.state).problems.length, type + ': a square end has nothing to tell');
}
{
  const far = joint('sheartab', { ...skew, web: 3 }), b = build(far.m.state);
  ok(!b.problems.some((x) => /cut at an angle/.test(x.text) && x.hard), 'a slight cut that leaves the holes in the web is no error');
  // welded to an end plate, the beam meets it whatever cut was asked for
  const e = joint('endplate', skew), be = build(e.m.state), p = be.byId.get(e.id.b), pl = be.byId.get(e.id.j + '.plate'), sq = build(joint('endplate', null).m.state).byId.get(e.id.b);
  ok(!p.endCuts && Math.abs(p.length - sq.length) < 1e-6 && Math.abs(p.start[0] - pl.start[0] - pl.profile.t / 2) < 0.01 && be.problems.some((x) => /cut to meet the plate/.test(x.text)), 'an end plate: the beam is cut to meet it, and it says the other cut is not used');
  // said again while the build is kept from one edit to the next
  const cache = {}, one = build(e.m.state, { cache }), n1 = one.problems.length; e.m.change('far', (tx) => tx.addMember({ ...bm, start: [0, 9000, 0], end: [5000, 9000, 0] }));
  ok(build(e.m.state, { cache }).problems.length === n1, 'and says it again after an edit elsewhere');
}

// a result kept by version is never another model's
{
  const a = new Md.Model(Md.starterState('A')), b = new Md.Model(Md.starterState('B')), seen = new Set([a.version, b.version]);
  for (const x of [a, b]) { ok(!x.dirty, 'a new model has nothing to save'); x.change('m', (tx) => tx.addMember(bm)); seen.add(x.version); ok(x.dirty, 'an edited one has'); }
  const c = new Md.Model(); c.load(a.toJSON()); seen.add(c.version);
  ok(seen.size === 5 && !c.dirty, 'no two models share a version: ' + [...seen].join());
}

// a preview is tried on a copy
{
  const Ag = await load('agents.js'), m = new Md.Model(Md.starterState('P')), ids = [];
  for (let i = 0; i < 205; i++) ids.push(m.change('b' + i, (tx) => tx.addMember({ ...bm, start: [0, i * 1000, 0], end: [5000, i * 1000, 0] })));
  const b = build(m.state), app = { model: () => m, built: () => b, marks: () => null, selected: () => [], select: () => { throw new Error('selected'); } }, tr = Ag.trialRun(app);
  const before = JSON.stringify(m.state), v = m.version, undo = m.undoStack.length, tool = Ag.detailTools(tr.app).find((x) => x.name === 'member_delete');
  const tok = await tr.rollback.begin(); let would; try { would = await tool.run({ ids: [ids[204]] }, { preview: true }); } finally { await tr.rollback.rollback(tok); }
  ok(would && JSON.stringify(m.state) === before && m.version === v && m.undoStack.length === undo, 'a preview leaves the model and its Undo alone, even with Undo full');
  ok(tr.app.model() === m && tr.app.built() === b, 'and the next call is on the model itself');
  await tool.run({ ids: [ids[204]] }, {});
  ok(m.state.members.length === 204, 'the change itself is made on the model');
}

// a framing panel's id is never given twice
{
  const F = await load('framing.js'), st = { framing: { panels: [{ id: 'p2w' }] }, members: [{ id: 'm1', panel: 'p3w' }] };
  const id = F.newPanelId(st, 'wall'), f = F.newPanelId({ members: [] }, 'floor');
  ok(!['p2w', 'p3w'].includes(id) && /^p\d+w$/.test(id) && f === 'p1f', 'not one a panel or a placed piece still has: ' + id + ' ' + f);
}

// a file with more than the app opens
{
  const m = new Md.Model(Md.starterState('Big')); m.change('b', (tx) => tx.addMember(bm)); const j = JSON.parse(m.toJSON()), one = j.members[0];
  j.members = Array.from({ length: 20050 }, (_, i) => ({ ...one, id: 'm' + (i + 1), start: [0, i, 0], end: [5000, i, 0] }));
  const r = new Md.Model(), got = r.load(JSON.stringify(j)), small = new Md.Model().load(m.toJSON());
  ok(got.cut === true && /50 things more/.test(got.warnings[0]) && r.state.members.length === 20000, 'it says how much was left out: ' + got.warnings[0]);
  ok(small.cut === false && !small.warnings.length, 'an ordinary file: nothing to tell');
}

// the day on a sheet is this computer's, not Greenwich's
{
  const { localDay } = await load('numtext.js'), d = new Date(2026, 11, 21, 23, 30), e = new Date(2026, 0, 5, 0, 30);
  ok(localDay(d) === '2026-12-21' && localDay(e) === '2026-01-05', 'late and early in the day: ' + localDay(d) + ' ' + localDay(e));
}

// every module of the app parses: one that does not stops the whole page, and no other test here opens the panels
{
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (['help', 'lang', 'addons', 'vendor'].includes(e.name) ? [] : walk(path.join(d, e.name))) : /\.js$/.test(e.name) ? [path.join(d, e.name)] : []));
  const { spawnSync } = await import('node:child_process'), files = walk(APP);
  const src = "const vm = require('vm'), fs = require('fs'); for (const f of process.argv.slice(1)) try { new vm.SourceTextModule(fs.readFileSync(f, 'utf8'), { identifier: f }); } catch (e) { console.log(f + ': ' + e.message); }";
  const r = spawnSync(process.execPath, ['--experimental-vm-modules', '--no-warnings', '-e', src, ...files], { encoding: 'utf8' });
  ok(files.length > 100 && r.status === 0 && !r.stdout.trim(), files.length + ' modules parse: ' + r.stdout.trim() + r.stderr.slice(0, 200));
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
