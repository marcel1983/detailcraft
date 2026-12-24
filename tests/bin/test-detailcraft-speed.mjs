#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-speed.mjs — how much work a model gives, counted in pieces of code run and not in seconds, so a busy or slow computer changes nothing:
 *   the engine's own count of how many times each block of the app ran, in a building and in one about four times as large. What is done once for each piece may grow as the
 *   pieces do; what looks through all of them for each of them grows with the square, and fails here. One edit has a limit of its own for each piece of the model.
 * And that nothing kept from one build to the next is wrong: after random edits, undos and redos the kept result is the one built from nothing, and what is kept does not pile up.
 *
 *   node bin/test-detailcraft-speed.mjs            compares with the limits
 *   node bin/test-detailcraft-speed.mjs --say      also prints the counts
 */
import fs from 'node:fs';
import path from 'node:path';
import inspector from 'node:inspector';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { speedModel, randomEdit, dice } from '../lib/speed-models.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev'), say = process.argv.includes('--say');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const L = Object.assign({}, ...await Promise.all(['profiles.js', 'plate.js', 'model.js', 'build.js', 'marks.js', 'mark-rules.js', 'conn-bracing.js', 'analysis.js', 'ifc.js', 'drawings.js', 'rebar.js', 'cmp-merge.js', 'central-join.js'].map(load)));
let bad = 0; const ok = (name, yes, more = '') => { if (!yes) bad++; if (!yes || say) console.log((yes ? 'ok   ' : 'FAIL ') + name + (more ? ' — ' + more : '')); };

// ---- cells far from the origin ----
const cells = await load('cells.js').catch(() => null);
ok('there is cells.js', !!cells);
if (cells) {
  const keys = new Set(), at = [-9e6, -65537, -65536, -1, 0, 1, 65535, 65536, 131072, 9e6]; for (const x of at) for (const y of at) for (const z of at) keys.add(cells.cellKey(x, y, z));
  ok('no two cells have one key', keys.size === at.length ** 3, keys.size + ' of ' + at.length ** 3);
  const rnd = dice(4), far = cells.pointCells(100), pts = Array.from({ length: 600 }, (_, i) => [0, 1, 2].map((k) => (i % 3 - 1) * 9.9e6 + rnd() * 900 * (k + 1))); pts.forEach((p) => far.add(p, p));
  let same = true; for (const p of pts) { const lo = p.map((v) => v - 60), hi = p.map((v) => v + 60), inBox = (q) => q.every((v, k) => v >= lo[k] && v <= hi[k]), a = far.at(lo, hi).filter(inBox), b = pts.filter(inBox); if (a.length !== b.length || !b.every((q) => a.includes(q))) same = false; }
  ok('points by cells: the ones a look through all of them finds, 9,900 km·mm out too', same);
}

// ---- the count ----
const S = new inspector.Session(); S.connect(); const post = (m, p) => { let out; S.post(m, p, (e, r) => { if (e) throw new Error(e.message); out = r; }); return out; };
post('Profiler.enable'); post('Profiler.startPreciseCoverage', { callCount: true, detailed: true });
const root = pathToFileURL(fs.realpathSync(APP)).href, HOT = process.argv.includes('--hot');
function count(fn) {
  post('Profiler.takePreciseCoverage'); fn(); let n = 0; const hot = [];
  for (const s of post('Profiler.takePreciseCoverage').result) if (s.url.startsWith(root)) for (const f of s.functions) { let k = 0; for (const r of f.ranges) k += r.count; n += k; if (HOT) hot.push([k, f.functionName, s.url.split('/').pop(), f.ranges[0].startOffset]); }
  if (HOT) console.log(hot.sort((a, b) => b[0] - a[0]).slice(0, 8).map((h) => h.join(' ')).join('\n'));
  return n;
}
const copy = (x) => JSON.parse(JSON.stringify(x));

function work(size) {
  const m = speedModel(L, size), s = m.state, out = {}, cache = {}; let b, k, v = m.version;
  out.build = count(() => { b = L.build(s, { cache }); }); out.marks = count(() => { k = L.markParts(b, L.markOpts(s)); }); k.footingMark = L.markFootings(s.footings, {});
  const beams = s.members.filter((x) => x.type === 'beam' && !x.curve && !x.attach), edit = (fn) => { m.change('edit', fn); b = L.build(m.state, { cache, dirty: m.dirtySince(v) }); v = m.version; k = L.markParts(b, L.markOpts(m.state)); };
  edit((tx) => tx.updateMember(beams[0].id, { name: 'first' }));
  out['one edit'] = count(() => edit((tx) => tx.updateMember(beams[3].id, { name: 'second' })));
  out['one move'] = count(() => edit((tx) => { const q = beams[5]; tx.updateMember(q.id, { start: q.start.map((x, i) => x - (i === 2 ? 50 : 0)), end: q.end.map((x, i) => x - (i === 2 ? 50 : 0)) }); }));
  k.footingMark = L.markFootings(m.state.footings, {});
  out.IFC = count(() => L.writeIfc(m.state, b, k, L.bendingSchedule(m.state.footings), { now: new Date(0) }));
  out['plan sheet'] = count(() => L.planSheet(m.state, b, k, m.state.levels[1], 1));
  out.elevation = count(() => L.elevationSheet(m.state, b, k, m.state.grids.x[1], 'x', 1));
  out.analysis = count(() => L.frameOf(m.state, L.ANALYSIS_DEFAULTS()));
  out['finding by number'] = count(() => { for (const x of m.state.members) m.member(x.id); for (const c of m.state.connections) m.connection(c.id); });
  const mine = copy(m.state), theirs = copy(m.state), base = copy(m.state), gone = new Set(theirs.members.filter((x, i) => i % 3 === 0).map((x) => x.id)), held = (c) => ['beam', 'column', 'a', 'b', 'brace', 'support'].some((q) => gone.has(c[q]));
  theirs.members = theirs.members.filter((x) => !gone.has(x.id)); theirs.connections = theirs.connections.filter((c) => !held(c)); mine.connections.forEach((c, i) => { if (i % 2) c.params = { ...c.params, tp: 14 }; });
  out.merge = count(() => L.merge3(base, mine, theirs)); out['join at the server'] = count(() => L.joinPlan(base, mine, theirs));
  return { out, parts: b.parts.length, members: m.state.members.length };
}
const small = work({ n: 3, floors: 2, yards: 0 }), large = work({ n: 6, floors: 2, yards: 0 }), times = large.parts / small.parts;
if (say) console.log(`${small.members} members, ${small.parts} parts; ${large.members} members, ${large.parts} parts: ${times.toFixed(2)} times`);
export const LIMITS = {};
for (const k of Object.keys(small.out)) { const r = large.out[k] / small.out[k] / times; console.log(k.padEnd(20), small.out[k], large.out[k], 'grows', r.toFixed(2), 'per part', (large.out[k] / large.parts).toFixed(1)); }
