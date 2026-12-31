#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/*
 * test-detailcraft-conn-nodes.mjs: the connections of each node (conn-nodes.js) and their boxes in the view (conn-boxes.js). What each selection is offered, that every offer is built without an
 * error of its kind, that the two ends of a beam are told apart, what takes the place of a connection that is there, and the box under a double click.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(HERE, 'public_html/assets/apps/detailcraft/dev'), load = (f) => import(pathToFileURL(path.join(APP, f)));
let pass = 0, fail = 0;
const ok = (v, what) => { if (v) pass++; else { fail++; console.error('FAIL ' + what); } }, same = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), what + ': ' + JSON.stringify(a) + ' is not ' + JSON.stringify(b));
const { Model } = await load('model.js'), { nodesOf, commandsFor, tellsFor, between, nearBy, NODES_MOST } = await load('conn-nodes.js'), { newOne, connectOrder } = await load('conn-kinds.js'), { build } = await load('build.js');

const make = (...list) => { const m = new Model(); m.change('m', (tx) => { for (const x of list) tx.addMember(x); }); return m; }, ids = (m) => m.state.members.map((x) => x.id);
const col = (profile, x, z0 = 0, z1 = 4000) => ({ type: 'column', profile, start: [x, 0, z0], end: [x, 0, z1], rotation: 90 }), beam = (profile, x0, x1, z = 4000) => ({ type: 'beam', profile, start: [x0, 0, z], end: [x1, 0, z] });
const offers = (n) => n.offers.map((o) => o.cmd), put = (m, row) => { let id; m.change('x', (tx) => { id = tx.addConnection(newOne(tx.s, row)); }); return id; };

// ---- one column: only what is the column's own ----
{ const m = make(col('W12x50', 0), col('W12x50', 6000), beam('W16x26', 0, 6000)), [a, b, g] = ids(m), s = m.state;
  same(nodesOf(s, [a]).map((n) => [n.at, offers(n)]), [['foot', ['baseplate']], ['head', ['hatplate']]], 'a column: a base plate at its foot, a cap plate on its free head'); same([...commandsFor(s, [a])], ['baseplate', 'hatplate'], 'a column: its two commands');
  // one beam: its two ends, each by itself
  const ALL = ['endplates', 'sheartabs', 'clipangles', 'tee', 'moments', 'weldflanges'];
  same(nodesOf(s, [g]).map((n) => [n.at, n.members.includes(a), n.members.includes(b), offers(n)]), [['start', true, false, ALL], ['end', false, true, ALL]], 'a beam: its two ends');
  same(nodesOf(s, [g, b]).map((n) => [n.key, n.at, offers(n)]), [['end:' + g + ':end', 'joint', ALL]], 'a beam and a column: the node between them only');
  same(nodesOf(s, [a, b]), [], 'two columns that do not meet: nothing'); same([...commandsFor(s, [a, b])], ['hatplate'], 'and as many at once, a cap plate on each');
  // one end connected, the other not
  const e = put(m, nodesOf(s, [g, a])[0].offers[0].row), t = put(m, nodesOf(m.state, [g, b])[0].offers[1].row);
  same(m.state.connections.map((c) => [c.id, c.type, c.end, c.column]), [[e, 'endplate', 'start', a], [t, 'sheartab', 'end', b]], 'each end has its own connection');
  same(nodesOf(m.state, [g]).map((n) => [n.at, n.conn, offers(n)]), [['start', e, ALL.filter((x) => x !== 'endplates')], ['end', t, ALL.filter((x) => x !== 'sheartabs')]], 'each end tells its connection, and what could take its place');
  same([...commandsFor(m.state, [g])], [], 'both ends taken: nothing to add'); put(m, { type: 'baseplate', column: a }); same(nodesOf(m.state, [a]).map((n) => [n.at, !!n.conn, offers(n)]), [['foot', true, []], ['head', false, ['hatplate']]], 'a column with its base plate'); }

// ---- a cap plate goes on each free column, whatever else is selected, and its command stays on to say why it cannot ----
{ const many = make(...[0, 1, 2, 3, 4, 5].map((i) => col('W12x50', i * 6000)), col('W12x50', 40000, 0, 3800), beam('W16x26', 37000, 43000)), all = ids(many); ok(commandsFor(many.state, all).has('hatplate') && commandsFor(many.state, all).has('capplate'), 'all selected, a beam over one of them');
  for (const [what, m] of [['a beam at its side', make(col('W12x50', 0), beam('W16x26', 0, 6000, 3000))], ['a column on another', make(col('W12x50', 0), col('W12x50', 0, 4000, 8000))]]) ok(commandsFor(m.state, ids(m)).has('hatplate'), what + ', both selected');
  const over = make(col('W12x50', 0, 0, 3800), beam('W16x26', -3000, 3000)), [c, b] = ids(over); same([commandsFor(over.state, [c]).has('hatplate'), [...tellsFor(over.state, [c])], [...tellsFor(over.state, [b])]], [false, ['hatplate'], []], 'under a beam: nothing to add, but the click says why; a beam alone: off');
  const post = make({ ...col('W12x50', 0), type: 'beam' }); same([...tellsFor(post.state, ids(post))], ['hatplate'], 'a post drawn as a beam: the click says what to change');
  const { mountConnNodes } = await load('conn-nodes-ui.js'), ui = mountConnNodes({ ST: { model: over }, selected: () => [{ kind: 'member', id: c }] }); same([ui.can().has('hatplate'), ui.tells().has('hatplate')], [false, true], 'what the buttons ask'); ok(/!can\.has\(cmd\) && !told\.has\(cmd\)/.test(fs.readFileSync(path.join(APP, 'detailcraft.js'), 'utf8')), 'and they do'); }

// ---- every offer is built ----
const hard = (m, row) => { const x = new Model(structuredClone(m.state)); let id; try { id = put(x, row); } catch (e) { return e.message; } return build(x.state).problems.filter((p) => p.ref === id && p.hard).map((p) => p.text).join(' / '); };
const FIT = /tube-way|flat/;   // the way round a tube is worked out where it is added (conn-add-ui.js finish); a corner too narrow is a size
for (const b of ['W16x26', 'C10x15.3', 'HSS8x4x1/4', 'L4x4x1/2', 'HSS6.625x0.280']) {
  for (const c of ['W12x50', 'HSS8x8x1/2', 'HSS8.625x0.322', 'C10x15.3']) { const m = make(col(c, 0), beam(b, 0, 6000, 3000)); for (const n of nodesOf(m.state, ids(m))) for (const o of n.offers) { const why = hard(m, o.row); ok(!why || FIT.test(why), `${b} at ${c}: ${o.cmd} ${why}`); } }
  for (const [what, m] of [['beams', make(beam(b, 0, 6000), beam(b, 6000, 12000))], ['columns', make(col(b, 0), col(b, 0, 4000, 8000))]]) { const l = nodesOf(m.state, ids(m)); same(l.map(offers), b[0] === 'L' ? [] : [['splice']], `two ${what} of ${b} in line`); for (const n of l) for (const o of n.offers) same(hard(m, o.row), '', `${what} of ${b}: ${o.cmd}`); }
}
same(nodesOf(make(col('W12x50', 0), beam('C10x15.3', 0, 6000, 3000)).state, ['m1', 'm2']).map(offers), [['sheartabs']], 'a channel takes a shear tab and nothing for an I');
{ const m = make(col('W12x50', 0), col('W12x50', 0, 4000, 8000)), [lo, hi] = ids(m); same(nodesOf(m.state, [hi]).map((n) => [n.at, offers(n)]), [['foot', ['splice']], ['head', ['hatplate']]], 'a column on another one: a splice at its foot, no base plate'); same(nodesOf(m.state, [lo]).map((n) => [n.at, offers(n)]), [['foot', ['baseplate']], ['head', ['splice']]], 'the one below'); }
{ const m = make(col('W12x50', 6000), beam('W16x26', 0, 6000), beam('W16x26', 6000, 12000)), [, p, q] = ids(m); same([nodesOf(m.state, [p, q]).length, commandsFor(m.state, [p]).has('splice')], [0, false], 'two beams in line with a column between them: each goes to the column, no splice'); }
{ const m = make(col('W12x50', 0, 0, 3800), beam('W16x26', -3000, 3000)), l = nodesOf(m.state, ids(m)); same(l.map((n) => [n.at, offers(n)]), [['head', ['capplate']]], 'a beam over a column: the cap plate'); same(hard(m, l[0].offers[0].row), '', 'and it is built'); }
{ const m = make(beam('W18x50', 0, 6000), { type: 'beam', profile: 'W12x26', start: [3000, 0, 4000], end: [3000, 5000, 4000] }); same(nodesOf(m.state, ids(m)).map(offers), [['endplates', 'sheartabs', 'clipangles', 'tee']], 'at another beam: nothing for a column'); }
{ const m = make(col('W12x50', 0), beam('W16x26', 0, 6000), { type: 'brace', profile: 'HSS4x4x1/4', start: [0, 0, 4000], end: [6000, 0, 0] }), [c, , d] = ids(m); same(nodesOf(m.state, [c, d]).map(offers), [['gusset']], 'a brace and a column'); same(nodesOf(m.state, [d]).map((n) => n.at), ['start', 'end'], 'a brace alone: its two ends'); }
// a corner of two beams of one size with their webs upright is no mitre; with the webs in the plane of the corner it is
{ const L = (r) => make({ type: 'beam', profile: 'W12x26', start: [0, 0, 0], end: [3000, 0, 0], rotation: r }, { type: 'beam', profile: 'W12x26', start: [3000, 0, 0], end: [3000, 3000, 0], rotation: r }); same([0, 90].map((r) => { const m = L(r); return nodesOf(m.state, ids(m)).some((n) => offers(n).includes('mitre')); }), [false, true], 'a mitre by the plane of the webs'); }

// ---- many at once, and a large model ----
{ const list = []; for (let i = 0; i < 20; i++) list.push(col('W12x50', i * 6000), beam('W16x26', i * 6000, (i + 1) * 6000)); const m = make(...list), s = m.state;
  same(nodesOf(s, ids(m)), [], 'more than ' + NODES_MOST + ' members: no list'); same(nearBy(s, ['m2']).members.map((x) => x.id), ['m1', 'm2', 'm3', 'm4'], 'only the members near the selected one are looked at'); }
same(between([{ type: 'splice', a: 'm1', b: 'm2' }, { type: 'splice', a: 'm2', b: 'm9' }], ['m1', 'm2']).length, 1, 'between the selected ones only'); same(between([{ type: 'gusset', brace: 'm1', support: 'm8' }, { type: 'gusset', brace: 'm2', support: 'm9' }], ['m1', 'm2']).length, 2, 'none between: all of them, as many at once always did');

// ---- the boxes ----
{ const T = await load('conn-boxes.js').catch((e) => { if (/three/.test(e.message)) return null; throw e; });
  if (T) { const m = make(col('W12x50', 0), beam('W16x26', 0, 6000)); put(m, nodesOf(m.state, ids(m))[0].offers[0].row); const B = build(m.state), l = T.connectionBoxes(m.state, B, (p) => [p.frame.o.map((v) => v - 100), p.frame.o.map((v) => v + 100)]);
    same(l.map((b) => [b.id, b.members.length]), [[m.state.connections[0].id, 2]], 'a box for each connection'); ok(l[0].min.every((v, k) => v < l[0].max[k]), 'with a size');
    const boxes = [{ id: 'near', min: [0, 0, 0], max: [10, 10, 10] }, { id: 'far', min: [0, 50, 0], max: [10, 60, 10] }]; same(T.boxUnder(boxes, [5, -20, 5], [0, 1, 0]), 'near', 'the nearest box'); same(T.boxUnder(boxes, [5, 20, 5], [0, 1, 0]), 'far', 'none behind the eye'); same(T.boxUnder(boxes, [5, 20, 5], [0, 1, 0], 10), null, 'none behind the steel'); same(T.boxUnder(boxes, [50, 0, 5], [0, 1, 0]), null, 'beside them: none'); } }

// ---- the words and the buttons ----
for (const l of ['en', 'es-MX', 'es-ES']) { const w = JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8')); same(connectOrder().filter((k) => !w['input.cmd.connect.' + k]), [], l + ': a name for each connection of the list'); }
{ const used = new Set([...fs.readFileSync(path.join(APP, 'conn-nodes-ui.js'), 'utf8').matchAll(/'(conn\.nodes\.[\w.]+\w)'/g)].map((m) => m[1])), w = JSON.parse(fs.readFileSync(path.join(APP, 'lang/es-MX.json'), 'utf8')); same([...used].filter((k) => !w[k]), [], 'every word of the panel'); }

console.log(`conn-nodes: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
