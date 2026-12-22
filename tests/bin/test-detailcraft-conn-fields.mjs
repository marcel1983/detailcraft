#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-conn-fields.mjs — what a connection has beside its settings (conn-kinds.js: `extra`, the check data `design`, settings added later):
 * read as strictly as a file, in templates too, kept by undo, copy, split, join and live sharing, and file version 8 only when there is any.
 * Run: node bin/test-detailcraft-conn-fields.mjs. Exit 0 = pass.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const [K, C, M, Clip, Ed, T, D, Live] = await Promise.all(['conn-kinds.js', 'connections.js', 'model.js', 'clipboard.js', 'edit-members.js', 'conn-templates.js', 'conn-design.js', 'live.js'].map(load));
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra ? ': ' + extra : '')); } };
const same = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), name, JSON.stringify(a) + ' is not ' + JSON.stringify(b));
const version = (m) => JSON.parse(m.toJSON()).version, reload = (m) => { const q = new M.Model(); q.load(m.toJSON()); return q; };

// a made-up kind: per-member data by member id, a list of points, and another connection named
K.defineKind('x-braces', {
  defaults: { tp: 12 }, ids: ['column'], texts: {}, scans: true,
  members: (c) => [c.column, ...(c.braces || []).map((b) => b.id)],
  place: (raw) => ({ column: raw.column, braces: (raw.braces || []).map((b) => ({ id: b.id, end: b.end === 'start' ? 'start' : 'end' })) }),
  ends: (c) => c.braces.map((b) => [b.id, b.end]), setEnd: (c, id, end) => { for (const b of c.braces) if (b.id === id) b.end = end; },
  mapMembers: (c, fn) => { c.column = fn(c.column); for (const b of c.braces) b.id = fn(b.id); }, takes: (c) => c.braces.map((b) => 'brace:' + b.id + ':' + b.end),
  build: () => ({ setbacks: [], plates: [], holes: [], bolts: [], welds: [], problems: [] }),
  extra: {
    clean: (raw, c) => {
      const out = {}, braces = Object.fromEntries(Object.entries(raw.braces || {}).filter(([id, v]) => K.membersOf(c).includes(id) && v > 0));
      if (Object.keys(braces).length) out.braces = braces;
      const pts = (raw.pts || []).filter((p) => Number.isFinite(p?.x)).map((p) => ({ x: p.x })); if (pts.length) out.pts = pts;
      if (typeof raw.with === 'string') out.with = raw.with;
      return out;
    },
    mapIds: (x, { member, conn }) => { if (x.braces) x.braces = Object.fromEntries(Object.entries(x.braces).map(([id, v]) => [member(id), v]).filter(([id]) => id)); if (x.with && !(x.with = conn(x.with))) delete x.with; if (x.braces && !Object.keys(x.braces).length) delete x.braces; return x; },
    template: (x) => (x.pts ? { pts: x.pts } : null),
    like: (x, c, to) => ({ ...(x.pts ? { pts: x.pts } : {}), ...(x.braces ? { braces: Object.fromEntries((to.braces || []).map((b, i) => [b.id, x.braces[c.braces[i]?.id]])) } : {}) }),
  },
});
K.extendKind('baseplate', { params: { xLevel: 0 }, extra: { clean: (raw) => ({ ...(Array.isArray(raw.rods) ? { rods: raw.rods.filter((r) => Number.isFinite(r?.x) && Number.isFinite(r?.y)).map(({ x, y }) => ({ x, y })) } : {}) }) } });

const frame = (dx = 0) => (tx) => {
  const col = tx.addMember({ type: 'column', profile: 'W14x68', start: [dx, 0, 0], end: [dx, 0, 6000] });
  return { col, up: tx.addMember({ type: 'brace', profile: 'HSS4x4x1/4', start: [dx, 0, 3000], end: [dx + 3000, 0, 6000] }), down: tx.addMember({ type: 'brace', profile: 'HSS4x4x1/4', start: [dx + 3000, 0, 0], end: [dx, 0, 3000] }) };
};
const start = (name = 'Fields') => new M.Model(M.starterState(name));
const joined = ({ col, up, down }, more = {}) => ({ type: 'x-braces', column: col, braces: [{ id: up, end: 'start' }, { id: down, end: 'end' }], ...more });

// ---- the version of the file ----
{
  const m = start(), { col } = m.change('a', frame()), j = m.change('b', (tx) => tx.addConnection({ type: 'baseplate', column: col }));
  const plain = m.toJSON();
  ok(version(m) === 2 && !('extra' in m.connection(j)) && !('design' in m.connection(j)), 'a model without them is written as before');
  m.change('c', (tx) => tx.setConnFields(j, { extra: { rods: [{ x: 1, y: 2, junk: 3 }, { x: 'a' }] } }));
  same(m.connection(j).extra, { rods: [{ x: 1, y: 2 }] }, 'extra goes through its kind\'s cleaner');
  ok(version(m) === M.VERSION_CONN && M.VERSION_CONN === 8, 'and the file is version 8');
  same(reload(m).connection(j), m.connection(j), 'it comes back');
  m.undo(); ok(m.toJSON() === plain, 'undone, the file is what it was'); m.redo(); same(m.connection(j).extra, { rods: [{ x: 1, y: 2 }] }, 'and redone');
  m.change('d', (tx) => tx.setConnFields(j, { design: { method: 'LRFD' } })); same([m.connection(j).extra, m.connection(j).design], [{ rods: [{ x: 1, y: 2 }] }, { method: 'LRFD' }], 'one is set without the other');
  m.change('e', (tx) => tx.setConnFields(j, { extra: null, design: null })); ok(version(m) === 2 && !('extra' in m.connection(j)), 'taken away, an older build can read it again');
  m.change('f', (tx) => tx.updateConnection(j, { xLevel: 5 })); ok(version(m) === 8 && reload(m).connection(j).params.xLevel === 5, 'a setting that is not the usual one makes it version 8');
  m.change('g', (tx) => tx.updateConnection(j, { xLevel: 0 })); ok(version(m) === 2, 'and put back, no');
  m.change('h', (tx) => tx.updateConnection(j, { forceV: 5 })); ok(version(m) === 2, 'a setting of the EN check never did');
  m.change('i', (tx) => tx.addTemplate({ name: 'T', type: 'baseplate', params: {}, design: { thread: 'X' } })); ok(version(m) === 8, 'nor does a template go unsaid');
  const kind = start(), r = kind.change('a', frame()); kind.change('b', (tx) => tx.addConnection(joined(r))); ok(version(kind) === 8, 'nor a kind an older build does not know');
  const g = start(), q = g.change('a', (tx) => { const c = frame()(tx); return tx.addConnection({ type: 'gusset', brace: c.up, end: 'start', support: c.col, extra: { a: 1 } }); });
  ok(!('extra' in g.connection(q)), 'a kind that has no lists keeps none');
}
// ---- the check data ----
{
  const all = { method: 'ASD', cases: [{ name: 'Wind', V: 10, N: -20.5, M: 0, H: 3 }], thread: 'X', slip: { class: 'B', ns: 2 }, fexx: 490, deform: false, weldMethod: 'ic' };
  same(D.cleanDesign(all), all, 'kept as it is');
  same(D.cleanDesign({ method: 'x', cases: [{ name: 'a' }, 4, { name: 'b\u0007', V: '7', N: 1e9, evil: 1 }], thread: 1, slip: { class: 'C' }, fexx: -1, deform: 'yes', weldMethod: '', more: 1 }), { cases: [{ name: 'b', V: 7 }] }, 'what is not valid is left out');
  for (const x of [null, [], 'a', {}, { cases: [] }, { cases: [{}] }]) same(D.cleanDesign(x), null, 'nothing is nothing');
  const m = start(), { col } = m.change('a', frame()), j = m.change('b', (tx) => tx.addConnection({ type: 'baseplate', column: col, design: all }));
  same(reload(m).connection(j).design, all, 'in the file, for any kind');
}
// ---- templates ----
{
  const m = start(), a = m.change('a', frame()), b = m.change('b', frame(9000));
  const [j, k] = m.change('c', (tx) => [tx.addConnection(joined(a, { params: { tp: 20 }, extra: { braces: { [a.up]: 5 }, pts: [{ x: 1 }] }, design: { method: 'ASD', cases: [{ name: 'c', V: 1 }] } })), tx.addConnection(joined(b, { extra: { braces: { [b.up]: 7 } }, design: { cases: [{ name: 'own', V: 9 }] } }))]);
  const tpl = T.templateFromConn(m.connection(j), 'T');
  same(tpl, { name: 'T', type: 'x-braces', params: { tp: 20 }, extra: { pts: [{ x: 1 }] }, design: { method: 'ASD' } }, 'a template has no ids and no forces');
  same(T.cleanTemplate({ ...tpl, extra: { ...tpl.extra, braces: { [a.up]: 5 } } }), tpl, 'nor when a file says so');
  m.change('t', (tx) => tx.addTemplate(tpl)); same(reload(m).state.connTemplates.map(({ id, ...x }) => x), [tpl], 'it is in the model\'s file');
  const text = T.templateFileText([tpl]); same([JSON.parse(text).version, T.readTemplateFile(text)], [2, { list: [tpl], dropped: 0 }], 'and in a file of templates, version 2');
  ok(JSON.parse(T.templateFileText([T.cleanTemplate({ name: 'S', type: 'splice' })])).version === 1, 'which is version 1 when it has nothing new');
  const store = { v: {}, setItem(x, v) { this.v[x] = v; }, getItem(x) { return this.v[x]; } }; T.writeLocal(store, [tpl]); same(T.readLocal(store), [tpl], 'and in the person\'s own list');
  const plan = T.planUse(m.state, tpl, [k]);
  m.change('use', (tx) => { for (const s of plan.set) { tx.updateConnection(s.id, s.params); if (s.fields) tx.setConnFields(s.id, s.fields); } });
  same([m.connection(k).params, m.connection(k).extra, m.connection(k).design], [{ tp: 20 }, { pts: [{ x: 1 }] }, { method: 'ASD', cases: [{ name: 'own', V: 9 }] }], 'used on a joint, the joint keeps its own forces');
  same(K.likeOf(m.connection(j), joined(b)).extra, { pts: [{ x: 1 }], braces: { [b.up]: 5 } }, 'a joint made like another has the same for its own members');
  const w = T.cleanTemplate({ name: 'W', type: 'baseplate', params: { xLevel: 3 } }), old = T.cleanTemplate({ name: 'O', type: 'baseplate', params: { xLevel: 0 } }); ok(w.params.xLevel === 3 && !('xLevel' in old.params), 'a later setting is in a template only when it says something');
}
// ---- copy, delete, split, join ----
{
  const m = start(), a = m.change('a', frame()), b = m.change('b', frame(9000));
  const j = m.change('c', (tx) => tx.addConnection(joined(a, { extra: { braces: { [a.up]: 5, [a.down]: 6 } } }))), k = m.change('d', (tx) => tx.addConnection(joined(b, { extra: { braces: { [b.up]: 7 }, with: j } })));
  m.change('e', (tx) => tx.setConnFields(j, { extra: { ...m.connection(j).extra, with: k } }));
  const clip = (refs) => Clip.readClip(JSON.stringify(Clip.copyClip(m.state, refs.map((id) => ({ kind: 'member', id }))).clip)), all = [...Object.values(a), ...Object.values(b)];
  const q = start('p'); q.change('gap', frame(-9000)); q.change('paste', (tx) => Clip.pasteInto(tx, clip(all), [0, 0, 0]));
  const [x, y] = q.state.connections;
  same([x.extra, y.extra], [{ braces: { [x.braces[0].id]: 5, [x.braces[1].id]: 6 }, with: y.id }, { braces: { [y.braces[0].id]: 7 }, with: x.id }], 'copies name the new members and each other');
  ok(x.braces[0].id !== a.up, 'which are others');
  const one = start('q'); one.change('paste', (tx) => Clip.pasteInto(tx, clip(Object.values(b)), [0, 0, 0]));
  same(one.state.connections[0].extra, { braces: { [one.state.connections[0].braces[0].id]: 7 } }, 'copied alone, it does not name the one that stayed');
  const s = m.change('split', (tx) => Ed.splitMembers(tx, [a.down], { kind: 'equal', n: 2 })), piece = m.connection(j).braces[1].id;
  ok(piece === s.pieces[1] && piece !== a.down, 'split, the piece at the joint is in the connection'); same(m.connection(j).extra, { braces: { [a.up]: 5, [piece]: 6 }, with: k }, 'with what it had');
  m.change('join', (tx) => Ed.joinMembers(tx, s.pieces)); same([m.connection(j).braces[1], m.connection(j).extra], [{ id: a.down, end: 'end' }, { braces: { [a.up]: 5, [a.down]: 6 }, with: k }], 'and joined again');
  const before = m.toJSON();
  m.change('gone', (tx) => tx.removeConnections([k])); same(m.connection(j).extra, { braces: { [a.up]: 5, [a.down]: 6 } }, 'a connection that is gone is named no more');
  m.undo(); ok(m.toJSON() === before, 'and is again when that is undone');
  m.change('gone2', (tx) => tx.removeMembers([b.up])); same(m.connection(j).extra.with, undefined, 'also when it goes with its member');
  m.undo(); ok(m.toJSON() === before, 'undone too');
  const raw = JSON.parse(before); raw.connections[0].extra.with = 'j999'; raw.connections[0].extra.junk = 1; raw.connections[1].extra = 'x';
  const r = M.readModel(raw).state; same([r.connections[0].extra, 'extra' in r.connections[1]], [{ braces: { [a.up]: 5, [a.down]: 6 } }, false], 'a file from outside is cleaned');
}
// ---- live ----
{
  const m = start(), a = m.change('a', frame()), j = m.change('c', (tx) => tx.addConnection(joined(a))), other = new M.Model(JSON.parse(JSON.stringify(m.state)));
  const A = Live.createLive(() => m), B = Live.createLive(() => other), wire = [];
  ok(Live.SCHEMA >= 4, 'a build that does not know them is not let in');
  A.bind({ c: 1, on() {}, localChange: (s) => wire.push(s), undoStack: [], redoStack: [], pending: [], canUndo: () => false, canRedo: () => false });
  m.change('x', (tx) => tx.setConnFields(j, { extra: { braces: { [a.up]: 5 }, pts: [{ x: 1 }] }, design: { method: 'LRFD', cases: [{ name: 'm9', V: 2 }] } }));
  same(B.validate(wire[0].ops), null, 'they are let through'); B.apply(wire[0].ops, 'remote'); same(other.connection(j), m.connection(j), 'and arrive as they are');
  const put = wire[0].ops.find((o) => o.path?.includes('extra')) || wire[0].ops.find((o) => o.v?.braces);
  ok(put && B.validate([{ ...put, v: { braces: { m999: 5 } } }]) === 'invalid', 'a member that is not there, named as a key, is refused');
  ok(put && B.validate([{ ...put, v: { junk: 1 } }]) === 'invalid', 'and so is what the cleaner would not keep');
  m.change('y', (tx) => tx.setConnFields(j, { extra: null })); same(B.validate(wire[1].ops), null, 'taken away'); B.apply(wire[1].ops, 'remote'); ok(!('extra' in other.connection(j)) && other.connection(j).design, 'it is gone there too');
}
console.log(`conn-fields: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
