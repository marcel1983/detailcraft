#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-speed.mjs — how much work a model gives, counted in pieces of code run and not in seconds, so a busy or slow computer changes nothing:
 *   the engine's own count of how many times each block of the app ran, in a building and in one about three times as large. What is done once for each piece may grow as the
 *   pieces do; what looks through all of them for each of them grows with the square, and fails here. One edit has a limit of its own for each piece of the model.
 *   Work too small to be seen beside the rest is counted by itself: how many times the lists of the model are gone through, and a few functions of one edit by name (ONCE).
 * And that nothing kept from one build to the next is wrong: after random edits, undos and redos the kept result is the one built from nothing, and what is kept does not pile up.
 *
 *   node bin/test-detailcraft-speed.mjs            compares with the limits
 *   node bin/test-detailcraft-speed.mjs --say      also prints the counts
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import inspector from 'node:inspector';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { speedModel, randomEdit, dice } from '../lib/speed-models.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev'), say = process.argv.includes('--say');
for (const f of ['--no-opt', '--no-maglev']) setFlagsFromString(f);   // before the app is read: the engine loses the count of a function it has made faster, now of one and now of another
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
  ok('points by cells: the ones a look through all of them finds, 9.9 km out too', same);
}

// ---- the count ----
const S = new inspector.Session(); S.connect(); const post = (m, p) => { let out; S.post(m, p, (e, r) => { if (e) throw new Error(e.message); out = r; }); return out; };
post('Profiler.enable'); post('Profiler.startPreciseCoverage', { callCount: true, detailed: true });
const root = pathToFileURL(fs.realpathSync(APP)).href, HOT = process.argv.includes('--hot');
const RAN = new Map();   // 'file.js name' → [how many times that function ran, all its blocks] in the last count(); a function that never ran is not there
function count(fn) {
  post('Profiler.takePreciseCoverage'); fn(); let n = 0; const hot = []; for (const k of RAN.keys()) RAN.set(k, [0, 0]);
  for (const s of post('Profiler.takePreciseCoverage').result) if (s.url.startsWith(root)) for (const f of s.functions) { let k = 0; for (const r of f.ranges) k += r.count; n += k; if (f.functionName) { const c = s.url.split('/').pop() + ' ' + f.functionName; const had = RAN.get(c) || [0, 0]; RAN.set(c, [had[0] + f.ranges[0].count, had[1] + k]); } if (HOT) hot.push([k, f.functionName, s.url.split('/').pop(), f.ranges[0].startOffset]); }
  if (HOT) console.log(hot.sort((a, b) => b[0] - a[0]).slice(0, 8).map((h) => h.join(' ')).join('\n'));
  return n;
}
/** The same lists, each telling how many of its items were read: going through all of a list again for each of another takes so few blocks of code that the count hides it. */
function watched(x, names, said) {
  const out = { ...x }; for (const q of names) { said[q] = 0; out[q] = new Proxy(x[q], { get(l, k) { if (typeof k === 'string' && k >= '0' && k < ':') said[q]++; return l[k]; } }); }
  return out;
}
const copy = (x) => JSON.parse(JSON.stringify(x));

function work(size) {
  const m = speedModel(L, size), s = m.state, out = {}, cache = {}; let b, k, v = m.version;
  out.build = count(() => { b = L.build(s, { cache }); }); out.marks = count(() => { k = L.markParts(b, L.markOpts(s)); }); k.footingMark = L.markFootings(s.footings, {});
  const beams = s.members.filter((x) => x.type === 'beam' && !x.curve && !x.attach), edit = (fn) => { m.change('edit', fn); b = L.build(m.state, { cache, dirty: m.dirtySince(v) }); v = m.version; k = L.markParts(b, L.markOpts(m.state)); };
  edit((tx) => tx.updateMember(beams[0].id, { name: 'first' }));
  const onHand = new Set(m.state.members.filter((x) => x.attach && x.weld > 0).map((x) => x.attach + '|' + x.id)), hand = (q) => q.welds.filter((w) => w.between && onHand.has(w.between.join('|'))), welds = new Set(hand(b)), ran = {};
  out['one edit'] = count(() => edit((tx) => tx.updateMember(beams[3].id, { name: 'second' }))); for (const q of Object.keys(ONCE)) ran[q] = RAN.get(q);
  const again = hand(b).filter((w) => !welds.has(w)).length;
  out['one move'] = count(() => edit((tx) => { const q = beams[5]; tx.updateMember(q.id, { start: q.start.map((x, i) => x - (i === 2 ? 50 : 0)), end: q.end.map((x, i) => x - (i === 2 ? 50 : 0)) }); }));
  k.footingMark = L.markFootings(m.state.footings, {});
  out.IFC = count(() => L.writeIfc(m.state, b, k, L.bendingSchedule(m.state.footings), { now: new Date(0) }));
  const reads = {}, look = (name, fn) => { const p = {}, q = {}; fn(watched(m.state, ['members', 'connections'], p), watched(b, ['parts', 'welds', 'bolts'], q)); for (const [w, n] of Object.entries({ ...p, ...q })) reads[name + ', ' + w] = n / Math.max(1, (b[w] || m.state[w]).length); };
  look('IFC', (s2, b2) => L.writeIfc(s2, b2, k, L.bendingSchedule(m.state.footings), { now: new Date(0) })); look('plan sheet', (s2, b2) => L.planSheet(s2, b2, k, m.state.levels[1], 1)); look('elevation', (s2, b2) => L.elevationSheet(s2, b2, k, m.state.grids.x[1], 'x', 1)); look('analysis', (s2) => L.frameOf(s2, L.ANALYSIS_DEFAULTS()));
  out['plan sheet'] = count(() => L.planSheet(m.state, b, k, m.state.levels[1], 1));
  out.elevation = count(() => L.elevationSheet(m.state, b, k, m.state.grids.x[1], 'x', 1));
  out.analysis = count(() => L.frameOf(m.state, L.ANALYSIS_DEFAULTS()));
  out['finding by number'] = count(() => { for (const x of m.state.members) m.member(x.id); for (const c of m.state.connections) m.connection(c.id); });
  let noted = 0; for (const q of ['members', 'connections']) Object.defineProperty(m.state[q], 'map', { configurable: true, value(...a) { noted++; return Array.prototype.map.apply(this, a); } });
  const found = m.state.connections.filter((c) => m.member(c.id) || m.connection(c.id + '.pl')).length; for (const q of ['members', 'connections']) delete m.state[q].map;
  const mine = copy(m.state), theirs = copy(m.state), base = copy(m.state), gone = new Set(theirs.members.filter((x, i) => i % 3 === 0).map((x) => x.id)), held = (c) => ['beam', 'column', 'a', 'b', 'brace', 'support'].some((q) => gone.has(c[q]));
  theirs.members = theirs.members.filter((x) => !gone.has(x.id)); theirs.connections = theirs.connections.filter((c) => !held(c)); mine.connections.forEach((c, i) => { if (i % 2) c.params = { ...c.params, tp: 14 }; });
  out.merge = count(() => L.merge3(base, mine, theirs)); out['join at the server'] = count(() => L.joinPlan(base, mine, theirs));
  return { out, ran, again, hand: welds.size, reads, noted, found, parts: b.parts.length, members: m.state.members.length };
}
// what one edit does a few times whatever the model's size, too small beside the rest to be seen in its count: [times for each piece, or blocks of it, at most]
const ONCE = {
  'conn-kinds.js allParams': [0, 0.05],   // a copy of all the settings of a connection: only of those that are made again
  'connections.js segDist': [0, 0.1],   // how far a point is from a member: only of the ones whose box is near
  'build.js shareBolts': [1, 190],   // the bolts of two joints in the same holes: only where there are two joints
};
const small = work({ n: 3, floors: 2, yards: 0 }), large = work({ n: 6, floors: 2, yards: 0 }), times = large.parts / small.parts;
if (say) console.log(`${small.members} members, ${small.parts} parts; ${large.members} members, ${large.parts} parts: ${times.toFixed(2)} times`);
// [how much more than the pieces the work may grow, work for each piece of the larger building]: a sixth or so over what it is today, and the count is the same in every run. Higher only with a reason written here
const LIMITS = {
  build: [1.2, 3350], marks: [1.1, 1900], 'one edit': [1.2, 1870], 'one move': [1.2, 1870], IFC: [1.2, 4200],
  'plan sheet': [2.6, 11000],   // the more there is on a sheet, the longer a label looks for its place
  elevation: [1.2, 900], analysis: [1.1, 210], 'finding by number': [1.3, 6], merge: [1.45, 410], 'join at the server': [1.3, 215],
};
ok('the larger building is about three times the other', times > 2.8 && times < 4.2, times.toFixed(2));
for (const [k, [grow, each]] of Object.entries(LIMITS)) {
  const r = large.out[k] / small.out[k] / times, n = large.out[k] / large.parts;
  ok(k + ': grows as the model does', r <= grow, `${r.toFixed(2)} times as much as the pieces, limit ${grow}`); ok(k + ': its work for each piece', n <= each, `${n.toFixed(1)}, limit ${each}`);
}
for (const [q, [which, most]] of Object.entries(ONCE)) { const n = large.ran[q]?.[which] / large.parts; ok('one edit, ' + q, n <= most, large.ran[q] ? `${n.toFixed(2)} for each piece, limit ${most}` : 'never ran: put here the function that does it now'); }
for (const [q, n] of Object.entries(large.reads)) { const most = q === 'analysis, connections' ? 8 : 4; ok(q + ': gone through a few times and not once for each piece', n <= most, `${n.toFixed(1)} times, limit ${most}`); }   // the analysis asks one thing after another of all the joints
ok('one edit: the welds of the plates put on by hand are the ones there were', large.hand > 5 && large.again === 0, `${large.again} of ${large.hand} made again`);
ok('a number that is not in the list: the places of all are not noted again for it', large.noted === 0 && large.found === 0, `${large.noted} times, ${large.found} found`);
post('Profiler.stopPreciseCoverage'); post('Profiler.disable'); S.disconnect(); for (const f of ['--opt', '--maglev']) setFlagsFromString(f);

// ---- what is kept is what would be made ----
const J = (k, v) => (v instanceof Map ? ['M', ...v] : v instanceof Set ? ['S', ...v] : ArrayBuffer.isView(v) ? [...v] : Object.is(v, -0) ? '-0' : v), sha = (x) => crypto.createHash('sha1').update(JSON.stringify(x, J) || '').digest('hex');
const LISTS = ['parts', 'bolts', 'welds', 'footings', 'problems', 'infos', 'studs', 'handWelds', 'forms', 'stairRooms'], MARKS = ['partMark', 'asmMark', 'asmOf', 'parts', 'assemblies', 'forms', 'byRule'];
const print = (b, k) => ({ ...Object.fromEntries(LISTS.map((q) => [q, sha(b[q])])), ...Object.fromEntries(MARKS.map((q) => ['marks.' + q, sha(k[q])])) });
{
  const m = speedModel(L, { n: 2, floors: 1, yards: 1 }), cache = {}, rnd = dice(20), said = new Map(), numbers = new Set(['', 'none']); let v = null, wrong = '', lost = '';
  const kept = () => { const b = L.build(m.state, { cache, dirty: v === null ? null : m.dirtySince(v) }); v = m.version; return [b, L.markParts(b, L.markOpts(m.state))]; };
  kept();
  for (let i = 1; i <= 120 && !wrong; i++) {
    const what = randomEdit(L, m, rnd).split(' refused')[0]; said.set(what, (said.get(what) || 0) + 1);
    for (const [l, find] of [['members', 'member'], ['connections', 'connection']]) { for (const x of m.state[l]) numbers.add(x.id); for (const id of numbers) if (m[find](id) !== (m.state[l].find((x) => x.id === id) || null)) lost ||= `${id} after ${i} steps, the last one "${what}"`; }
    const [b, k] = kept();
    if (i % 5 && i < 118) continue;
    const a = print(b, k), b2 = L.build(m.state), c = print(b2, L.markParts(b2, L.markOpts(m.state))), off = Object.keys(a).filter((q) => a[q] !== c[q]);
    if (off.length) wrong = `after ${i} steps, the last one "${what}": ${off.join(', ')}`;
  }
  ok('every number there is, was or never was finds what a look through the list finds, after each step', !lost && numbers.size > 200, lost || numbers.size + ' numbers');
  ok('after random edits, undos and redos the kept model is the one made from nothing', !wrong, wrong || [...said].map((q) => q.join(' ')).join(', '));
}
{ // a joint changed over and over: the pieces it had go, nothing keeps them
  setFlagsFromString('--expose_gc'); const gc = runInNewContext('gc'), m = speedModel(L, { n: 1, floors: 1, yards: 0 }), cache = {}, c = m.state.connections.find((q) => q.type === 'endplate'), had = [], rest = () => new Promise((done) => { setImmediate(done); }); let v = null;
  for (let i = 0; i < 40; i++) {
    m.change('thick', (tx) => tx.updateConnection(c.id, { tp: 10 + i % 7 * 2 })); let b = L.build(m.state, { cache, dirty: v === null ? null : m.dirtySince(v) }); v = m.version; L.markParts(b, L.markOpts(m.state));
    had.push(new WeakRef(b.parts.find((q) => q.conn === c.id && q.type === 'plate'))); b = null; await rest();
  }
  gc(); await rest(); gc(); const alive = had.filter((r) => r.deref()).length; ok('pieces of 40 earlier changes are let go', alive <= 4, alive + ' still kept');
}
if (bad) { console.log(bad + ' failed'); process.exit(1); }
console.log('test-detailcraft-speed: ok');
