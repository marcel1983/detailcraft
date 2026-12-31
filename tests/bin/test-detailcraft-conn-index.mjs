#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/*
 * test-detailcraft-conn-index.mjs: every node of the model in one go (conn-index.js). The same places, connections and kinds as nodesOf gives for each member alone, on small models of every sort;
 * the type of each place; the places with no connection and why; and 1,000 members in little time.
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(HERE, 'public_html/assets/apps/detailcraft/dev'), load = (f) => import(pathToFileURL(path.join(APP, f)));
let pass = 0, fail = 0;
const ok = (v, what) => { if (v) pass++; else { fail++; console.error('FAIL ' + what); } }, same = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), what + ': ' + JSON.stringify(a) + ' is not ' + JSON.stringify(b));
const { Model } = await load('model.js'), { nodesOf } = await load('conn-nodes.js'), { indexOf, bareOf, NODE_TYPES, TYPE_KINDS } = await load('conn-index.js'), { newOne, connectOrder } = await load('conn-kinds.js'), Bar = await load('rod-section.js');

const make = (...list) => { const m = new Model(); m.change('m', (tx) => { for (const x of list) tx.addMember(x); }); return m; }, ids = (m) => m.state.members.map((x) => x.id);
const col = (profile, x, z0 = 0, z1 = 4000) => ({ type: 'column', profile, start: [x, 0, z0], end: [x, 0, z1], rotation: 90 }), beam = (profile, x0, x1, z = 4000) => ({ type: 'beam', profile, start: [x0, 0, z], end: [x1, 0, z] }), bar = (type, profile, start, end, more = {}) => ({ type, profile, start, end, ...more });
const put = (m, row) => { let id; m.change('x', (tx) => { id = tx.addConnection(newOne(tx.s, row)); }); return id; };

/** What nodesOf tells of member m, and what the index has at the same place. */
function alike(m, what) {
  const s = m.state, X = indexOf(s), by = new Map(s.members.map((q) => [q.id, q]));
  for (const id of ids(m)) {
    const M = by.get(id), own = nodesOf(s, [id]).filter((n) => !n.key.startsWith('none:')), foot = M.start[2] <= M.end[2] ? 'start' : 'end';
    // of a node that several share, nodesOf says what is this member's: a mitre is not the column's
    const list = (X.at.get(id) || []).map((n) => ({ ...n, offers: n.offers.filter((o) => !(M.type === 'column' && o.cmd === 'mitre')) })).filter((n) => (n.key === 'foot:' + id || n.key === 'head:' + id || [...n.ends].some((e) => e.startsWith(id + ':'))) && (n.conn || n.offers.length));
    const say = (n, end) => [end, n.conn, n.offers.map((o) => o.cmd).sort()], sort = (l) => l.map((x) => JSON.stringify(x)).sort();
    same(sort(own.map((n) => say(n, n.end))), sort(list.map((n) => say(n, n.key.startsWith('foot:') ? foot : n.key.startsWith('head:') ? (foot === 'start' ? 'end' : 'start') : [...n.ends].find((e) => e.startsWith(id + ':')).slice(id.length + 1)))), what + ', ' + id);
  }
  return X;
}
const kinds = (X) => X.nodes.filter((n) => !n.quiet).map((n) => n.type).sort(), bare = (m, X = indexOf(m.state)) => bareOf(m.state, X).map((b) => [b.id, b.end, b.on, b.code]);

const MODELS = {
  'a frame': () => make(col('W12x50', 0), col('W12x50', 6000), beam('W16x26', 0, 6000)),
  'a tube frame': () => make(col('HSS8x8x1/2', 0), col('HSS8.625x0.322', 6000), beam('W16x26', 0, 6000), beam('HSS8x4x1/4', 0, 6000, 2000)),
  'columns in line': () => make(col('W12x50', 0), col('W12x50', 0, 4000, 8000)),
  'beams in line': () => make(beam('W16x26', 0, 6000), beam('W16x26', 6000, 12000)),
  'beams in line over a column': () => make(col('W12x50', 6000), beam('W16x26', 0, 6000), beam('W16x26', 6000, 12000)),
  'a beam over a column': () => make(col('W12x50', 0, 0, 3800), beam('W16x26', -3000, 3000)),
  'a beam at a girder': () => make(beam('W18x50', 0, 6000), bar('beam', 'W12x26', [3000, 0, 4000], [3000, 5000, 4000])),
  'two beams at one web': () => make(beam('W18x50', 0, 6000), bar('beam', 'W12x26', [3000, 0, 4000], [3000, 5000, 4000]), bar('beam', 'W12x26', [3000, -5000, 4000], [3000, 0, 4000])),
  'a brace': () => make(col('W12x50', 0), beam('W16x26', 0, 6000), bar('brace', 'HSS4x4x1/4', [0, 0, 4000], [6000, 0, 0])),
  'a corner': () => make(bar('beam', 'W12x26', [0, 0, 0], [3000, 0, 0], { rotation: 90 }), bar('beam', 'W12x26', [3000, 0, 0], [3000, 3000, 0], { rotation: 90 })),
  'a purlin': () => make(beam('W12x26', 0, 6000, 4000), bar('beam', 'C8x11.5', [3000, -2000, 4000], [3000, 2000, 4000], { position: 'bottom' })),
  'a skew beam': () => make(col('W12x50', 0), bar('beam', 'W12x26', [0, 0, 3000], [4000, 2500, 3000])),
  'rods in line': () => { const m = make(), q = Bar.rodSection(Bar.rodName(19.05).name); m.change('r', (tx) => { tx.addProfile(q); tx.addMember(bar('brace', q.name, [0, 0, 0], [2000, 0, 0])); tx.addMember(bar('brace', q.name, [2000, 0, 0], [4000, 0, 0])); }); return m; },
};
const TYPES = { 'a frame': ['column', 'column', 'foot', 'foot'], 'columns in line': ['foot', 'line'], 'beams in line': ['line'], 'a beam at a girder': ['girder'], 'two beams at one web': ['girder', 'girder'], 'a brace': ['brace', 'column', 'foot'], 'a skew beam': ['column', 'foot'] };
for (const [what, f] of Object.entries(MODELS)) {
  const m = f(), X = alike(m, what);
  if (TYPES[what]) same(kinds(X), TYPES[what], what + ': the type of each place');
  // each connection the places take, one after another: the same again with it there
  for (const n of X.nodes) for (const o of n.offers) { const q = new Model(structuredClone(m.state)); try { put(q, o.row); } catch { continue; } const Y = alike(q, what + ' with ' + o.cmd); ok(Y.nodes.some((z) => z.conn), what + ' with ' + o.cmd + ': its connection is at a place'); }
}
{ const m = MODELS['two beams at one web'](), X = indexOf(m.state), pick = (id) => X.nodes.find((n) => n.key.startsWith('end:' + id)); put(m, pick('m2').offers.find((o) => o.cmd === 'sheartabs').row); put(m, pick('m3').offers.find((o) => o.cmd === 'clipangles').row); const Y = alike(m, 'two beams, both joined'); ok(Y.nodes.some((n) => n.key.startsWith('over:') && n.quiet), 'and plates over the girder wait for nobody'); }

// ---- every command is of one type of place, and every type has one ----
same(NODE_TYPES.filter((t) => !TYPE_KINDS[t]?.length), [], 'each type has its kinds'); { const all = new Set(Object.values(TYPE_KINDS).flat()); same(connectOrder().filter((c) => !all.has(c) && !['thruplates', 'beamplate', 'tierod', 'slots', 'tiefootings'].includes(c)), [], 'each command that joins one place has a type'); }
ok(indexOf(MODELS['a corner']().state).nodes.some((n) => n.kinds.includes('corner')), 'a corner'); { const X = indexOf(MODELS['a purlin']().state); same(X.nodes.filter((n) => n.type === 'over').length, 1, 'a purlin over a beam'); }
{ const X = indexOf(make(beam('W16x26', 0, 6000)).state); same(X.nodes.map((n) => [n.type, n.quiet]), [['concrete', true], ['concrete', true]], 'a free end can go to concrete, and does not wait for it'); }

// ---- the places without a connection, and why ----
same(bare(MODELS['a frame']()), [['m3', 'start', 'm1', 'open'], ['m3', 'end', 'm2', 'open'], ['m1', 'start', null, 'open'], ['m2', 'start', null, 'open']], 'a frame: four places');
{ const m = MODELS['a frame'](); for (const n of indexOf(m.state).nodes) if (!n.quiet) put(m, n.offers[0].row); same(bare(m), [], 'and none when each has its own'); }
same(bare(make(beam('W16x26', 0, 6000))), [['m1', 'start', null, 'free'], ['m1', 'end', null, 'free']], 'a beam that meets nothing');
same(bare(make(col('W12x50', 0), beam('L4x4x1/2', 0, 6000, 2000))), [['m1', 'start', null, 'open'], ['m2', 'start', 'm1', 'no-kind'], ['m2', 'end', null, 'free']], 'an angle at a column: no connection for the two');
same(bare(make(beam('W16x26', 0, 6000), beam('W14x22', 6000, 12000))).filter((b) => b[3] !== 'free'), [['m1', 'end', 'm2', 'sizes']], 'two sizes in line');
{ const m = MODELS['two beams at one web'](); same(bare(m).filter((b) => b[3] === 'open').length, 2, 'both sides of a web'); put(m, { type: 'sheartab', beam: 'm2', end: 'start', column: 'm1' }); same(bare(m).filter((b) => b[3] === 'open'), [['m3', 'end', 'm1', 'open']], 'one of them joined: the other'); }
{ const m = MODELS['a purlin'](); same(bare(m).filter((b) => b[0] === 'm2'), [['m2', null, 'm1', 'open']], 'a purlin is told where it crosses, not at its ends'); }

// ---- 1,000 members ----
{ const list = [], N = 11; for (let f = 0; f < 3; f++) for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = i * 6000, y = j * 6000, z = f * 4000; list.push(bar('column', 'W12x50', [x, y, z], [x, y, z + 4000])); if (i < N - 1) list.push(bar('beam', 'W16x26', [x, y, z + 4000], [x + 6000, y, z + 4000])); if (j < N - 1) list.push(bar('beam', 'W16x26', [x, y, z + 4000], [x, y + 6000, z + 4000]));
  }
  const m = make(...list), s = m.state, t0 = performance.now(), X = indexOf(s), t1 = performance.now(), B = bareOf(s, X), t2 = performance.now();
  console.log(`conn-index: ${s.members.length} members, ${X.nodes.length} places in ${(t1 - t0).toFixed(0)} ms, ${B.length} without a connection in ${(t2 - t1).toFixed(0)} ms`);
  ok(s.members.length > 1000 && B.filter((b) => b.code === 'open').length >= 1320 + 121, 'every joint of the frame is told: ' + B.length); ok(t1 - t0 < 3000, 'the index of 1,000 members in less than 3 s: ' + (t1 - t0).toFixed(0) + ' ms'); ok(t2 - t1 < 2000, 'and the list');
  const again = nodesOf(s, ['m500']).filter((n) => !n.key.startsWith('none:')); same(again.map((n) => [n.key, n.offers.map((o) => o.cmd)]), X.at.get('m500').filter((n) => [...n.ends].some((e) => e.startsWith('m500:')) || n.key.endsWith(':m500')).map((n) => [n.key, n.offers.map((o) => o.cmd)]), 'one member of the large model');
}
console.log(`detailcraft conn-index: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
