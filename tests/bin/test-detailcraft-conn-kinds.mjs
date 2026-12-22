#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-conn-kinds.mjs — the registry of connection kinds (app/conn-kinds.js): what each kind answers, and that a kind defined in its own
 * file, or a method added to another kind, is enough for the model, the build, copying, splitting, joining, moving, erecting and the drawings.
 * Run: node bin/test-detailcraft-conn-kinds.mjs. Exit 0 = pass.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const [K, C, M, B, Mk, Clip, Ed, Fd, Er, Cl, Tr, Fr, Pb] = await Promise.all(['conn-kinds.js', 'connections.js', 'model.js', 'build.js', 'marks.js', 'clipboard.js', 'edit-members.js', 'field-details.js', 'erection.js', 'clash.js', 'transform.js', 'analysis.js', 'problems-detailcraft.js'].map(load));
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra ? ': ' + extra : '')); } };
const same = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), name, JSON.stringify(a) + ' is not ' + JSON.stringify(b));
const refused = (fn, name) => { let e = null; try { fn(); } catch (x) { e = x; } ok(!!e, name); return e?.message || ''; };

// ---- the present kinds ----
{
  const old = ['endplate', 'baseplate', 'sheartab', 'clipangle', 'moment', 'purlin', 'splice', 'gusset', 'mitre'];
  ok(old.every((t) => K.kindTypes().includes(t) && K.DEFAULTS_OF[t]), 'the nine kinds are defined');
  for (const t of K.kindTypes()) {
    const k = K.kindOfType(t);
    ok(typeof k.build === 'function' && k.ids.length && k.defaults && k.texts?.undo && k.texts.none && k.texts.added, t + ': has what a kind needs');
    for (const l of ['en', 'es-MX', 'es-ES']) {
      const T = JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8')), want = ['ws.br.conn.' + t, 'app.props.' + t, 'app.ref.' + t, ...Object.values(k.texts), ...(k.beamEnd ? ['frame.note.' + t] : []), ...(k.offer ? ['input.cmd.connect.' + t, 'app.btn.conn.' + t, 'app.btn.conn.' + t + '.title'] : [])];
      ok(want.every((x) => T[x]), l + ': the names of ' + t, want.filter((x) => !T[x]).join(', '));
    }
  }
  const all = (c) => [K.membersOf(c), K.mainOf(c), K.endsOf(c), K.listedMembers(c), K.isBeamEnd(c), K.connKind(c)];
  same(all({ type: 'moment', beam: 'm1', end: 'end', column: 'm2' }), [['m1', 'm2'], 'm1', [['m1', 'end']], ['m1', 'm2'], true, 'moment'], 'a beam end');
  same(all({ type: 'clipangle', beam: 'm1', end: 'end', column: 'm2', params: { seat: 1 } })[5], 'seat', 'clip angles as a seat');
  same(all({ type: 'gusset', brace: 'm1', end: 'start', support: 'm2' }), [['m2', 'm1'], 'm2', [['m1', 'start']], ['m1', 'm2'], false, 'gusset'], 'a gusset');
  same(all({ type: 'splice', a: 'm1', aEnd: 'end', b: 'm2' }), [['m1', 'm2'], 'm1', [['m1', 'end']], ['m1', 'm2'], false, 'splice'], 'a splice');
  same(all({ type: 'baseplate', column: 'm1' }), [['m1'], 'm1', [], ['m1'], false, 'baseplate'], 'a base plate');
  same([K.kindOfType('nothing'), K.isBeamEnd({ type: 'nothing' }), K.membersOf({ type: 'nothing', column: 'm1' }), K.endsOf({ type: 'nothing' }), K.kindHas({ type: 'constructor' }, 'build'), K.kindOfType('toString')], [null, false, ['m1'], [], null, null].map((x) => x ?? undefined), 'an unknown type');
  refused(() => K.defineKind('gusset', {}), 'a kind is defined once');
  refused(() => K.defineKind('other', {}), 'a kind has its name in KIND_ORDER');
}

// ---- a kind of its own: braces on a column, a list of members (what a branch's file does) ----
const made = [];
K.defineKind('x-braces', {
  defaults: { tp: 12, bolts: 2 }, ids: ['column'], texts: {},
  members: (c) => [c.column, ...(c.braces || []).map((b) => b.id)],
  place: (raw) => ({ column: raw.column, braces: (raw.braces || []).map((b) => ({ id: b.id, end: b.end === 'start' ? 'start' : 'end' })) }),
  ends: (c) => c.braces.map((b) => [b.id, b.end]),
  setEnd: (c, id, end) => { for (const b of c.braces) if (b.id === id) b.end = end; },
  mapMembers: (c, fn) => { c.column = fn(c.column); for (const b of c.braces) b.id = fn(b.id); },
  takes: (c) => c.braces.map((b) => 'brace:' + b.id + ':' + b.end), carried: (state, c) => c.braces.map((b) => [b.id, c.column]), turns: true, drawnAs: 'gusset', offer: { icon: 'bi-x', words: ['XB'], help: 'x' },
  build: (c, { parts }) => {
    made.push(c.id);
    const D = parts.get(c.braces[0].id), p0 = c.braces[0].end === 'start' ? D.m.start : D.m.end, at = [p0[0] + 300, p0[1], p0[2]];
    return { setbacks: c.braces.map((b) => ({ member: b.id, end: b.end, by: 200 })), plates: [{ key: c.id + '.plate', role: 'Gusset', profileName: 'PL12x200', material: 'A36', start: at, end: [at[0] + 200, at[1], at[2]], rotation: 90, position: 'middle', attachTo: c.column }],
      holes: [], bolts: [], welds: [{ conn: c.id, kind: 'fillet', size: 6, between: [c.column, c.id + '.plate'], length: 200, where: 'x', both: true }], problems: [] };
  },
});
const frame = () => {
  const m = new M.Model(M.starterState('Kinds'));
  let ids;
  m.change('make', (tx) => {
    const col = tx.addMember({ type: 'column', profile: 'W14x68', start: [0, 0, 0], end: [0, 0, 6000] });
    const up = tx.addMember({ type: 'brace', profile: 'HSS4x4x1/4', start: [0, 0, 3000], end: [3000, 0, 6000] }), down = tx.addMember({ type: 'brace', profile: 'HSS4x4x1/4', start: [3000, 0, 0], end: [0, 0, 3000] });
    ids = { col, up, down };
  });
  return { m, ...ids };
};
{
  const { m, col, up, down } = frame(), row = { type: 'x-braces', column: col, braces: [{ id: up, end: 'start', junk: 1 }, { id: down, end: 'end' }] };
  const j = m.change('join', (tx) => tx.addConnection(row));
  same(m.state.connections[0], { id: j, type: 'x-braces', column: col, braces: [{ id: up, end: 'start' }, { id: down, end: 'end' }], params: { tp: 12, bolts: 2 } }, 'it is added with what its kind stores');
  refused(() => m.change('again', (tx) => tx.addConnection({ type: 'gusset', brace: up, end: 'start', support: col })), 'its brace ends are taken for a gusset too');
  ok(m.state.connections.length === 1, 'a refused one leaves nothing');
  refused(() => m.change('x', (tx) => tx.addConnection({ type: 'x-braces', column: col, braces: [{ id: 'm999', end: 'start' }] })), 'a member that is not there is refused');
  const back = new M.Model(); back.load(m.toJSON());
  same(back.state.connections, m.state.connections, 'it comes back from the file');
  const b = B.build(m.state), k = Mk.markParts(b, {});
  ok(b.byId.get(j + '.plate')?.attachTo === col && !b.problems.some((p) => p.hard), 'it is built, its plate on the column', b.problems.map((p) => p.text).join());
  ok(Math.abs(b.byId.get(up).frame.o[0] - 200 / Math.SQRT2) < 1, 'and its braces cut back');
  const pairs = Cl.intended(m.state, b);
  ok(pairs.has(up + '|' + down) && pairs.has(col + '|' + up) && pairs.has(j + '.plate|' + down), 'all its members are meant to meet');
  const seq = Er.sequence(m.state, b, k).map((x) => x.id);
  ok(seq.indexOf(col) < seq.indexOf(up) && seq.indexOf(col) < seq.indexOf(down), 'the column is erected first');
  same(Pb.anchorOf(m.state, { kind: 'conn', id: j }), [0, 0, 3000], 'where a problem of it is shown');
  const clip = Clip.copyClip(m.state, [col, up, down].map((id) => ({ kind: 'member', id }))).clip, q = new M.Model(M.starterState('p'));
  q.change('gap', (tx) => tx.addMember({ type: 'beam', profile: 'W12x26', start: [0, 9000, 0], end: [3000, 9000, 0] }));
  q.change('paste', (tx) => Clip.pasteInto(tx, Clip.readClip(JSON.stringify(clip)), [0, 0, 0]));
  const c = q.state.connections[0], names = new Set(q.state.members.map((x) => x.id));
  ok(c && K.membersOf(c).every((id) => names.has(id)) && c.braces[0].id !== c.braces[1].id && !b.problems.length, 'a copy names the new members');
  const half = m.change('split', (tx) => Ed.splitMembers(tx, [up], { kind: 'equal', n: 2 }));
  same(m.state.connections[0].braces[0], { id: up, end: 'start' }, 'a split leaves it on the piece at the joint');
  m.change('joined', (tx) => Ed.joinMembers(tx, half.pieces));
  ok(m.state.connections[0].braces[0].end === 'start' && m.state.members.length === 3, 'and joining keeps it');
  const s2 = m.change('split the column', (tx) => Ed.splitMembers(tx, [col], { kind: 'distance', x: 2000 }));
  same(K.membersOf(m.state.connections[0]), [s2.pieces[1], up, down], 'the piece of the column with the joint on it has it');
  m.undo();
  m.change('turn', (tx) => Tr.transformRefs(tx, m.state, m.state.members.map((x) => ({ kind: 'member', id: x.id })), Tr.mirrorXf([0, 0, 0], [0, 1000, 0])));
  ok(m.state.connections[0].braces.every((e) => Math.hypot(...m.state.members.find((x) => x.id === e.id)[e.end].map((v, i) => v - [0, 0, 3000][i])) < 0.01), 'mirrored, it is still at the same ends of the braces');
  m.change('gone', (tx) => tx.removeMembers([down]));
  ok(!m.state.connections.length, 'it goes with any of its members');
  ok(K.offeredKinds().map((x) => x.type).includes('x-braces') && K.kindTypes().at(-1) === 'x-braces', 'a kind with an offer is offered');
}

// ---- another way to make a present kind, with a setting of its own ----
{
  C.defineParams({ xWay: { label: 'conn.param.tp', help: 'conn.help.hole', choices: [0, 1], place: true } });
  refused(() => C.defineParams({ xWay: { label: 'conn.param.tp' } }), 'a setting is defined once');
  const usual = K.kindHas({ type: 'splice', params: {} }, 'build');
  K.extendKind('splice', { params: { xWay: 0, xName: '' }, hides: (p, k) => p.xWay === 1 && k === 'webT', methods: [{ when: (c) => K.allParams(c).xWay === 1, build: () => ({ problems: ['another way'] }), scans: true }] });
  refused(() => K.extendKind('splice', { params: { xWay: 0 } }), 'a setting is added to a kind once');
  const m = new M.Model(M.starterState('Ways'));
  const j = m.change('make', (tx) => { const a = tx.addMember({ type: 'beam', profile: 'W14x68', start: [0, 0, 0], end: [3000, 0, 0] }), b = tx.addMember({ type: 'beam', profile: 'W14x68', start: [3000, 0, 0], end: [6000, 0, 0] }); return tx.addConnection({ type: 'splice', a, aEnd: 'end', b }); });
  const c = () => m.connection(j), before = JSON.stringify(c());
  ok(K.kindHas(c(), 'build') === usual && B.build(m.state).byId.has(j + '.plate') === B.build(m.state).parts.some((p) => p.id === j + '.plate') && !('xWay' in c().params), 'a splice is made as ever, and says nothing of the new setting');
  m.change('way', (tx) => tx.updateConnection(j, { xWay: 1 }));
  ok(c().params.xWay === 1 && B.build(m.state).problems.some((p) => p.text === 'another way') && K.kindHas(c(), 'scans') === true, 'set, the other way makes it');
  const x = { c: c(), girder: false, profile: () => null };
  ok(K.hidden(c(), c().params, 'webT', x) && !K.hidden(c(), c().params, 'flangeT', x), 'and hides what says nothing then');
  const back = new M.Model(); back.load(m.toJSON());
  same(back.connection(j), c(), 'the setting is in the file');
  m.change('back', (tx) => tx.updateConnection(j, { xWay: 0 }));
  same(JSON.stringify(c()), before, 'put back, it leaves the file');
}
console.log(`conn-kinds: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
