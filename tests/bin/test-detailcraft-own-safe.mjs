#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-own-safe.mjs — connections of the user's that come from somebody else: bad and hostile content (app/own-def.js, own-num.js, own-library.js), in a
 * definition, a library file, a model's file, a clipboard and a shared session; and that none of the files of this part can run text as code.
 * Run: node bin/test-detailcraft-own-safe.mjs. Exit 0 = pass.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const [D, N, L, M, B, Lv] = await Promise.all(['own-def.js', 'own-num.js', 'own-library.js', 'model.js', 'build.js', 'live.js'].map(load));
await load('conn-all.js');
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra !== '' ? ': ' + extra : '')); } };
const same = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), name, JSON.stringify(a) + ' is not ' + JSON.stringify(b));
const thrown = (fn, name, has) => { let m = ''; try { fn(); } catch (e) { m = e.message; } ok(!!m && has.test(m), name, m || 'taken'); };

const good = () => ({
  name: 'Plate', place: 'column', face: 'flange', nums: [{ key: 'a', name: 'A', v: 100 }, { key: 'b', name: 'B', v: '=a/2+beam_d' }],
  pieces: [{ key: 'p1', name: 'Plate', on: 'support', steel: 'A36', thick: '+y', long: '+z', x: { lo: ['joint.x', 0], size: 100 }, y: { lo: ['beam.yw1', 0], size: 10 }, z: { mid: ['beam.zm', 0], size: '=a' } }],
  bolts: [{ key: 'b1', axis: 'y', a: { at: [['joint.x', 60]] }, b: { mid: ['p1.zm', 0], n: 1, step: 0 }, d: 20, hole: 22, grade: 'A325', over: 30, through: [{ on: 'p1' }, { on: 'beam' }] }],
  welds: [{ on: ['support', 'p1'], kind: 'fillet', size: 6, both: true, along: true }],
});
const bad = (name, change, code = null) => { const d = good(); const x = change(d) || d; let r; try { r = D.cleanOwn(x); } catch (e) { ok(false, name + ': no crash', e.message); return; } ok(!!r.error && (!code || r.error.code === code || r.error.code.startsWith(code)), name, JSON.stringify(r.error || 'it was taken')); };
ok(!!D.cleanOwn(good()).own, 'the plain one is good', JSON.stringify(D.cleanOwn(good()).error)); same(D.cleanOwn(D.cleanOwn(good()).own).own, D.cleanOwn(good()).own, 'reading it twice says the same');

// ---- not one at all ----
for (const x of [null, undefined, 1, 'x', [], [good()], {}, { name: 'x' }, { ...good(), place: 'roof' }, { ...good(), face: 'side' }, { ...good(), nums: {} }, { ...good(), pieces: 'p1' }, { ...good(), pieces: [null] }, { ...good(), bolts: [[]] }, { ...good(), welds: [7] }, { ...good(), name: '' }, { ...good(), name: 'x'.repeat(61) }, { ...good(), name: { toString: () => 'x' } }, { ...good(), slope: 45 }]) bad('refused: ' + String(JSON.stringify(x)).slice(0, 60), () => x ?? { place: null });
same([null, undefined, 5].map((x) => !!D.cleanOwn(x).error), [true, true, true], 'nothing is not one');
// ---- formulas ----
for (const f of ['=alert(1)', '=constructor', '=this', '=a.constructor', '=a["b"]', '=`x`', '=a;b', '=a=1', '=(()=>1)()', '=import("x")', '=globalThis', '=a,b', '=\u0061lert', '=/x/', '={}', '=[]', '=!a', '=a?1:2', '=', '=1/', '=((a)', '=__proto__', '=new a', '=process', '=a\\u0028', 'alert(1)', 'a', '100', '=' + '9'.repeat(200), '=' + '('.repeat(60) + '1' + ')'.repeat(60), '=other_d', '=p1', '=b1'])
  for (const [where, put] of [['a number', (d) => { d.nums[1].v = f; }], ['a size', (d) => { d.pieces[0].x.size = f; }], ['a distance', (d) => { d.pieces[0].x.lo[1] = f; }], ['a bolt', (d) => { d.bolts[0].d = f; }], ['a weld', (d) => { d.welds[0].size = f; }]]) bad('formula ' + f.slice(0, 20) + ' in ' + where, put);
bad('going round', (d) => { d.nums[0].v = '=b'; }, 'circle'); bad('itself', (d) => { d.nums[0].v = '=a+1'; }, 'circle');
{ // a long chain, and one that grows
  const chain = good(); chain.nums = Array.from({ length: 40 }, (_, i) => ({ key: 'n' + i, name: 'N' + i, v: i ? '=n' + (i - 1) + '*2' : 1 })); chain.pieces[0].z.size = '=n39'; const r = D.cleanOwn(chain);
  if (r.own) { const n = N.numbers(r.own.nums, {}, new Map()); ok(!!n.error || (() => { const g = n.get('=n39', 'x'); return !Number.isFinite(g); })(), 'forty numbers one on the other are stopped', JSON.stringify(n.error)); } else ok(true, '');
}
// ---- numbers, names, shapes ----
for (const v of [NaN, Infinity, -Infinity, 1e30, null, true, [], {}, '5', '=1e99']) bad('number ' + String(v), (d) => { d.pieces[0].z.size = v; });
for (const k of ['__proto__', 'constructor', 'prototype', 'A', '1a', 'a b', 'beam_d', 'mm', 'round', 'a'.repeat(30), '', 5, null, '<b>']) bad('the name ' + k, (d) => { d.nums[1].key = k; });
bad('one name twice', (d) => { d.nums[1].key = 'a'; }); bad('least over most', (d) => { d.nums[0].min = 5; d.nums[0].max = 1; });
for (const p of ['support', 'beam.y', 'beam.q0', 'p9.x0', 'joint.y', '__proto__.x0', 'beam.x0.y', 'b9.x0', 'a.x0', 7, null, ['beam.x0']]) bad('the plane ' + p, (d) => { d.pieces[0].x.lo[0] = p; });
bad('two sides and a size', (d) => { d.pieces[0].x.hi = ['joint.x', 5]; }); bad('thick and long the same way', (d) => { d.pieces[0].long = '-y'; }); bad('welded to itself', (d) => { d.pieces[0].on = 'p1'; }); bad('welded to nothing there', (d) => { d.pieces[0].on = 'p7'; });
bad('a rod at a beam', (d) => { d.bolts[0].rod = { proj: 1, embed: 1 }; }); bad('two lengths', (d) => { d.bolts[0].length = 50; }); bad('no holes', (d) => { d.bolts[0].through = []; }); bad('through the same twice', (d) => { d.bolts[0].through.push({ on: 'p1' }); });
bad('an outline of one point', (d) => { d.pieces[0].pts = [[['p1.z0', 0], ['p1.x0', 0]]]; }); bad('an empty one', () => ({ name: 'x', place: 'pair' }), 'nothing');
// ---- too much of it ----
bad('pieces', (d) => { d.pieces = Array.from({ length: 41 }, (_, i) => ({ ...d.pieces[0], key: 'p' + (i + 1) })); }, 'many'); bad('numbers', (d) => { d.nums = Array.from({ length: 61 }, (_, i) => ({ key: 'n' + i, name: 'n', v: 1 })); }, 'many');
bad('points', (d) => { d.pieces[0].pts = Array.from({ length: 201 }, () => [['p1.z0', 0], ['p1.x0', 0]]); }); bad('welds', (d) => { d.welds = Array.from({ length: 81 }, () => d.welds[0]); }, 'many');
// ---- what is not known is not kept, and nothing reaches the objects' own ground ----
{ const d = JSON.parse(JSON.stringify(good()).replace('{', '{"__proto__":{"evil":1},"run":"alert(1)",')); d.pieces[0].onload = 'x'; const own = D.cleanOwn(d).own; ok(own && !JSON.stringify(own).includes('alert') && !JSON.stringify(own).includes('onload') && ({}).evil === undefined && own.evil === undefined, 'unknown fields are dropped'); }
{ const d = good(); d.name = '<img src=x onerror=alert(1)>'; d.pieces[0].name = 'a\u202eb\u0000c'; const own = D.cleanOwn(d).own; same(own.pieces[0].name, 'abc', 'letters that turn a text round are taken out'); same(own.name, d.name, 'a name is text and stays text'); }

// ---- values that only show at a joint: refused there, in words, never a crash ----
const model = (def, set) => { const m = new M.Model(); let id; m.change('x', (tx) => { const c = tx.addMember({ type: 'column', profile: 'W10x49', material: 'A992', start: [0, 0, 0], end: [0, 0, 6000], rotation: 0, position: 'middle' }), b = tx.addMember({ type: 'beam', profile: 'W12x26', material: 'A992', start: [0, 0, 4000], end: [4000, 0, 4000], rotation: 0, position: 'top' }); id = tx.addConnection({ type: 'ownend', beam: b, end: 'start', column: c, extra: { own: tx.putOwn(def), ...(set ? { set } : {}) } }); }); return { m, id }; };
for (const [name, change, set] of [['a side that follows itself', (d) => { d.pieces[0].x.lo[0] = 'p1.x0'; }], ['division by nothing', (d) => { d.pieces[0].z.size = '=a/(a-a)'; }], ['a huge plate', (d) => { d.nums[0].v = 19999; }], ['a negative size', (d) => { d.nums[0].v = -5; }], ['a million bolts', (d) => { d.nums[0].v = 20000; d.bolts[0].b.n = '=a'; d.bolts[0].b.step = 0.001; }], ['bolts on one another', (d) => { d.bolts[0].b.n = 5; }], ['a section that is not there', (d) => { d.pieces[0] = { ...d.pieces[0], profile: 'NOT A SECTION', x: { lo: ['joint.x', 0] }, y: { lo: ['beam.yw1', 0] } }; }], ['no such steel', (d) => { d.pieces[0].steel = 'Cheese'; }, null, true]]) {
  const d = good(); change(d); const t0 = Date.now(); let r; try { const x = model(d); r = B.build(x.m.state); ok(r.parts.length < 60 && r.bolts.length < 500, name + ': no flood'); if (name !== 'no such steel') ok(r.problems.some((p) => (p.ref === x.id || name === 'a huge plate') && (p.hard || name === 'a huge plate') && p.text.length > 10), name + ': said', JSON.stringify(r.problems.map((p) => p.text))); } catch (e) { ok(false, name + ': no crash', e.stack.slice(0, 200)); } ok(Date.now() - t0 < 1500, name + ': at once');
}

// ---- in a model's file ----
{
  const { m, id } = model(good()), j = JSON.parse(m.toJSON()), open = (x) => { const n = new M.Model(); const w = n.load(JSON.stringify(x)).warnings; B.build(n.state); return { n, w }; };
  for (const [name, owns] of [['a string', 'x'], ['an object', { length: 5 }], ['numbers', [1, 2]], ['bad ones', [{ id: 'd1' }, null, { ...j.ownConns[0], nums: 'x' }]], ['a name twice', [j.ownConns[0], { ...j.ownConns[0], id: 'd9' }]], ['an id that is a member\'s', [{ ...j.ownConns[0], id: j.members[0].id }]], ['an id of another kind', [{ ...j.ownConns[0], id: '__proto__' }]]]) { let r; try { r = open({ ...j, ownConns: owns }); } catch (e) { ok(false, name + ' in the file: no crash', e.message); continue; } const list = r.n.state.ownConns || []; ok(list.every((d) => /^d\d+$/.test(d.id)) && new Set(list.map((d) => d.id)).size === list.length, name + ' in the file: only sound ones', JSON.stringify(list.map((d) => d.id))); ok(r.n.state.connections.length <= 1, name + ': the joint'); }
  ok(open({ ...j, ownConns: [null, { name: 'x' }] }).w.length > 0, 'what was left out is said');
  for (const extra of [{}, { own: 5 }, { own: '__proto__' }, { own: 'd3', set: 'x' }, { own: 'd3', set: { __proto__: 1, a: 'x', b: Infinity, 'c d': 1 } }, { own: 'd3', side: 9 }, { own: 'd3', side: 'x', adds: {} }]) { try { const r = open({ ...j, connections: [{ ...j.connections[0], extra }] }), c = r.n.state.connections[0]; ok(!c || !c.extra?.set || Object.values(c.extra.set).every(Number.isFinite), 'extra ' + JSON.stringify(extra)); } catch (e) { ok(false, 'extra ' + JSON.stringify(extra), e.message); } }
}
// ---- the library's file ----
{
  const { m } = model(good()), id = m.state.ownConns[0].id, text = L.libraryText(L.fromModel(m.state, [id])), lib = L.readLibrary(text); same([lib.list.length, lib.dropped, lib.list[0].uid], [1, 0, m.state.ownConns[0].uid], 'the file holds it');
  thrown(() => L.readLibrary('{'), 'not a file', /not a file of/); thrown(() => L.readLibrary('null'), 'null', /not a file of/); thrown(() => L.readLibrary('{"format":"other"}'), 'another file', /not a file of/); thrown(() => L.readLibrary(text.replace('"version": 1', '"version": 2')), 'a newer one', /newer/); thrown(() => L.readLibrary('x'.repeat(3e6)), 'too big', /too big/);
  const j = JSON.parse(text); same(L.readLibrary(JSON.stringify({ ...j, connections: [null, { ...j.connections[0], uid: 'x' }, j.connections[0], { ...j.connections[0], name: 'Other' }], profiles: [null, { name: 'x' }, 5] })), { ...lib, dropped: 3 }, 'the bad ones are counted and left out');
  // the computer's list
  const mem = new Map(), store = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) }; same([L.keep(store, m.state, id), L.keep(store, m.state, id), L.readKept(store).list.length], ['added', 'same', 1], 'kept once');
  m.change('c', (tx) => tx.putOwn({ ...good(), slope: 10 }, id)); same([L.compareOwn(L.readKept(store).list[0], m.state), L.keep(store, m.state, id), L.readKept(store).list[0].slope], ['other', 'changed', 10], 'changed there when it changed here');
  const to = new M.Model(); let r; to.change('t', (tx) => { r = L.takeIn(tx, L.readKept(store)); }); same([to.state.ownConns.length, r.left, L.compareOwn(L.readKept(store).list[0], to.state)], [1, [], 'same'], 'taken into another model'); to.change('t', (tx) => { L.takeIn(tx, L.readKept(store)); }); same(to.state.ownConns.length, 1, 'once');
  to.change('c', (tx) => tx.putOwn({ ...good(), slope: 3 }, to.state.ownConns[0].id)); to.change('t', (tx) => { L.takeIn(tx, L.readKept(store)); }); same(to.state.ownConns.map((d) => [d.name, d.slope]), [['Plate', 3], ['Plate (2)', 10]], 'one that was changed in the model is not written over');
  L.forget(store, L.readKept(store).list[0].uid); same(L.readKept(store).list.length, 0, 'forgotten');
  mem.set(L.KEPT_KEY, JSON.stringify({ format: L.OWN_FORMAT, version: 9, connections: [] })); thrown(() => L.keep(store, m.state, id), 'a list of a newer version is not written over', /newer/); same(JSON.parse(mem.get(L.KEPT_KEY)).version, 9, 'it stays');
  const none = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); } }; same(L.readKept(none).list, [], 'a browser that keeps nothing');
  // a section with the same name and other sizes
  const P = { name: 'MY-RHS', kind: 'RHS', h: 60, b: 60, t: 5 }, d = good(); d.pieces[0] = { ...d.pieces[0], profile: 'MY-RHS', x: { lo: ['joint.x', 0] }, y: { lo: ['beam.yw1', 0] } };
  const a = new M.Model(), b = new M.Model(); let oid; a.change('p', (tx) => { tx.addProfile(P); oid = tx.putOwn(d); }); b.change('p', (tx) => tx.addProfile({ ...P, t: 6 })); const file = L.readLibrary(L.libraryText(L.fromModel(a.state, [oid]))); same(file.profiles.length, 1, 'its section goes with it');
  b.change('t', (tx) => { r = L.takeIn(tx, file); }); ok(!b.state.ownConns?.length && /MY-RHS/.test(r.left[0]), 'a section of that name with other sizes: left out and said', JSON.stringify(r.left)); const c = new M.Model(); c.change('t', (tx) => L.takeIn(tx, file)); same([c.state.profiles.length, c.state.ownConns.length], [1, 1], 'brought with its section');
}
// ---- the files themselves ----
{
  const files = fs.readdirSync(APP).filter((f) => /^(own-.*|conn-own)\.js$/.test(f)); ok(files.length >= 14, 'the files of this part', String(files.length));
  for (const f of files) { const s = fs.readFileSync(path.join(APP, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, ''); ok(!/\beval\b|\bFunction\s*\(|new\s+Function|setInterval|import\s*\(|innerHTML|outerHTML|insertAdjacentHTML|document\.write|setTimeout\((?!render, 0\))/.test(s), f + ' runs no text'); if (!/-ui\.js$/.test(f)) ok(!/setTimeout|document\.|window\.|localStorage/.test(s), f + ' touches no page'); }
}
console.log('own-safe: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
