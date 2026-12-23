#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-own-out.mjs — what leaves the model with joints made with connections of the user's: the joints of a small frame are made into such
 * connections, and marks, part, bolt and weld lists, NC files, clash check, KISS, erection order and IFC must say of them what they said before; the sheets
 * must draw them and carry the author's name; then a change of a definition, its plan, live sharing, and the reading language.
 * Run: node bin/test-detailcraft-own-out.mjs. Exit 0 = pass.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), lang = (c) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + c + '.json'), 'utf8'));
const I = await load('i18n.js'); I.init({ strings: lang('en') });
const L = Object.assign({}, ...await Promise.all(['model.js', 'build.js', 'marks.js', 'nc1.js', 'ifc.js', 'shop.js', 'drawings.js', 'rebar.js', 'weld-list.js', 'clash.js', 'erection.js', 'analysis.js', 'kiss.js', 'joint-check.js', 'constructability.js', 'edit-members.js', 'own-read.js', 'own-propose.js', 'own-use.js', 'conn-names.js', 'live.js', 'field-details.js'].map(load)));
await load('conn-all.js');
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra !== '' ? ': ' + String(extra).slice(0, 700) : '')); } };
const same = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), name, JSON.stringify(a) + ' is not ' + JSON.stringify(b));
const steel = (s) => { const b = L.build(s), k = L.markParts(b, { perPhase: true, kept: s.keptMarks }); k.footingMark = L.markFootings(s.footings, {}); return { b, k }; };

// ---- a small frame with one joint of each sort ----
const m = new L.Model(), id = {};
m.change('frame', (tx) => {
  const col = (k, x) => { id[k] = tx.addMember({ type: 'column', profile: 'W10x49', material: 'A992', start: [x, 0, 0], end: [x, 0, 5000], rotation: 0, position: 'middle' }); }; col('c1', 0); col('c2', 8000);
  const beam = (k, p, a, b) => { id[k] = tx.addMember({ type: 'beam', profile: p, material: 'A992', start: a, end: b, rotation: 0, position: 'top' }); };
  beam('b1', 'W16x36', [0, 0, 4000], [4000, 0, 4000]); beam('b2', 'W16x36', [4000, 0, 4000], [8000, 0, 4000]); beam('b3', 'W12x26', [2000, 0, 4000], [2000, 3000, 4000]);
});
const JOINTS = [['Foot plate', { type: 'baseplate', column: 'c1' }], ['Foot plate again', { type: 'baseplate', column: 'c2' }], ['Side plate', { type: 'sheartab', beam: 'b1', end: 'start', column: 'c1' }], ['End plate', { type: 'endplate', beam: 'b2', end: 'end', column: 'c2' }], ['Floor beam', { type: 'sheartab', beam: 'b3', end: 'start', column: 'b1' }], ['Middle joint', { type: 'splice', a: 'b1', aEnd: 'end', b: 'b2', bEnd: 'start' }]];
const conns = JOINTS.map(([, c]) => { let x; m.change('j', (tx) => { x = tx.addConnection(Object.fromEntries(Object.entries(c).map(([k, v]) => [k, id[v] || v]))); }); return x; });
const before = new L.Model(structuredClone(m.state)), A = steel(before.state); same(A.b.problems.filter((p) => p.hard).map((p) => p.text), [], 'the frame is made');
JOINTS.forEach(([name], i) => { const b = L.build(m.state), r = L.readConnection(m.state, b, conns[i]); if (r.error) return ok(false, name + ' is read', r.error); const { own } = L.proposeOwn(r, { name }), tried = L.tryOwn(m.state, b, r, own); same(tried.differs, [], name + ': the same steel'); m.change('own', (tx) => { conns[i] = L.putInPlace(tx, r, own).conn; }); });
const s = m.state, B = steel(s); same(s.connections.map((c) => c.type).sort(), ['ownend', 'ownend', 'ownend', 'ownfoot', 'ownfoot', 'ownpair'], 'every joint is one of the user\'s now'); same(B.b.problems.filter((p) => p.hard).map((p) => p.text), [], 'all are made');

// ---- the lists and files say what they said ----
const tally = (l) => { const t = new Map(); for (const x of l) t.set(x, (t.get(x) || 0) + 1); return [...t].sort((a, b) => (a[0] < b[0] ? -1 : 1)); }, r1 = (v) => Math.round(v * 10) / 10;
const parts = ({ b }) => tally(b.parts.map((p) => [p.profile.kind, p.profile.kind === 'PL' ? [p.profile.t, ...[p.length, p.profile.b].map(r1).sort()].join() : p.profileName + r1(p.length), p.material, r1(p.weight), p.holes.length].join('|')));
same(parts(B), parts(A), 'the parts and their weights'); same(B.k.parts.map((r) => r.count).sort(), A.k.parts.map((r) => r.count).sort(), 'as many marks, each as many times'); same(new Set(B.k.asmOf.values()).size, new Set(A.k.asmOf.values()).size, 'as many assemblies');
same(L.boltList(B.b.bolts).map((x) => JSON.stringify(x)).sort(), L.boltList(A.b.bolts).map((x) => JSON.stringify(x)).sort(), 'the bolt list');
same(tally(B.b.welds.map((w) => [w.kind, w.size, r1(w.length), !!w.both].join())), tally(A.b.welds.map((w) => [w.kind, w.size, r1(w.length), !!w.both].join())), 'the welds'); same(L.weldRows(s, B.b, B.k).length > 0, true, 'and their list');
const nc = ({ b, k }) => tally(k.parts.map((r) => { const p = b.byId.get(r.ids[0]), why = L.ncRefusal(p); return p.profile.kind === 'PL' ? 'PL' + p.profile.t + (why ? '!' : '') + '|' + p.holes.length : why || L.writeNc1(p, { order: 'o', mark: 'M', count: r.count }).split('\n').filter((l) => !/^\*\*/.test(l)).join('\n'); }));
same(nc(B), nc(A), 'the NC files of the members'); for (const r of B.k.parts) { const p = B.b.byId.get(r.ids[0]); if (p.conn) ok(!!L.ncRefusal(p) || /BO/.test(L.writeNc1(p, { order: 'o', mark: r.mark, count: r.count })) || !p.holes.length, 'an NC file of ' + r.mark); }
same(L.clashCheck(s, B.b).clashes.length, L.clashCheck(before.state, A.b).clashes.length, 'the clash check finds no more'); same(L.sequence(s, B.b, B.k).length, L.sequence(before.state, A.b, A.k).length, 'the erection order');
{ let t = ''; try { t = L.kissFile(s, B.b, B.k, { date: new Date('2026-01-01') }); } catch (e) { t = 'error ' + e.message; } ok(typeof t === 'string' ? !t.startsWith('error') : !!t, 'KISS', t); L.constructability(s, B.b); ok(true, ''); }
{ const text = (x, y) => L.writeIfc({ ...x, uid: '' }, y.b, y.k, L.bendingSchedule(x.footings), { name: 'n', now: new Date('2026-01-01') }), n = (t, k) => (t.match(new RegExp('=\\s*' + k + '\\(', 'g')) || []).length, a = text(before.state, A), b = text(s, B); for (const k of ['IFCPLATE', 'IFCMEMBER', 'IFCBEAM', 'IFCCOLUMN', 'IFCMECHANICALFASTENER', 'IFCRELCONNECTSWITHREALIZINGELEMENTS']) same(n(b, k), n(a, k), 'IFC: as many ' + k); const ids = [...b.matchAll(/=\s*IFC\w+\('([0-9A-Za-z_$]{22})'/g)].map((x) => x[1]); same(new Set(ids).size, ids.length, 'IFC: every id once'); same(text(s, B), b, 'IFC: the same twice'); }
{ const f = (x) => { const q = L.frameOf(x, x.analysis || L.ANALYSIS_DEFAULTS()), y = q.model || q; return [y.nodes?.length, y.members?.length, (y.supports || []).length]; }; same(f(s), f(before.state), 'the frame that is calculated'); }
for (const c of s.connections) { let r; try { r = L.checkOne(s, c, B.b, L.typedForces(c)); } catch (e) { ok(false, 'the check of ' + c.type, e.message); continue; } ok(!r || !JSON.stringify(r).includes('undefined'), 'the check of ' + c.type + ' says so or nothing', JSON.stringify(r)); }

// ---- the sheets ----
const words = (sh) => (sh.items || []).filter((x) => typeof (x.s ?? x.text ?? x.t) === 'string').map((x) => x.s ?? x.text ?? x.t).join('\n');
const set = L.drawingSet(s, B.b, B.k, { date: '2026-01-01' }), was = L.drawingSet(before.state, A.b, A.k, { date: '2026-01-01' }); same(set.sheets.map((x) => x.kind), was.sheets.map((x) => x.kind), 'the same sheets');
{ const all = set.sheets.map(words).join('\n'), field = set.sheets.filter((x) => x.kind === 'field').map(words).join('\n'), foot = set.sheets.find((x) => x.kind === 'anchor'); for (const [name] of JOINTS.slice(2)) ok(field.includes(name), 'the field detail is called ' + name, field.slice(0, 400)); ok(!!foot && /typ/i.test(words(foot)), 'the feet are on the anchor bolt plan'); ok(!/undefined|NaN|ownend|ownfoot|ownpair|own\./.test(all), 'no raw word on a sheet', (all.match(/.*(undefined|NaN|ownend|ownfoot|ownpair|own\.).*/) || [''])[0]);
  const n = (l) => l.filter((x) => x.kind === 'anchor').flatMap((x) => (x.dims || []).map((d) => d.text ?? '')).length; ok(n(set.sheets) >= 1, 'with its dimensions', n(set.sheets) + ' / ' + n(was.sheets)); }
{ const q = L.shopSet(B.b, B.k, { state: s, model: 'm', date: '2026-01-01', issues: s.issues, weld: () => '' }), p = L.shopSet(A.b, A.k, { state: before.state, model: 'm', date: '2026-01-01', issues: [], weld: () => '' }); same(q.sheets.length, p.sheets.length, 'as many part and assembly drawings'); ok(!/undefined|NaN/.test(q.sheets.map(words).join('\n')), 'they say nothing raw'); }
// the language somebody reads in changes no sheet that was issued: nothing translated is in what a sheet's print is made of
{ const say = () => { const { b, k } = steel(s); return [b.welds.map((w) => [w.whereKey, w.length]), b.bolts, k.parts.map((r) => r.mark)]; }, en = JSON.stringify(say()); I.init({ strings: { ...lang('en'), ...lang('es-MX') } }); same(JSON.stringify(say()) === en, true, 'the steel is the same in Spanish'); const b = L.build(s); ok(b.problems.every((p) => !/^own\.|\{\w+\}/.test(p.text)), 'and what it says is in words'); I.init({ strings: lang('en') }); }
ok(s.connections.every((c) => JOINTS.some(([n]) => L.connTitle(s, B.k, c).includes(n))), 'a joint is called what its author called it', s.connections.map((c) => L.connTitle(s, B.k, c)).join(' / '));

// ---- the definition changes: the plan first, then all its joints ----
{
  const own = s.ownConns.find((d) => d.name === 'Side plate'), num = own.nums.find((n) => /thick/i.test(n.name)) || own.nums[0], two = structuredClone(own); let extra; m.change('one more', (tx) => { extra = tx.addMember({ type: 'beam', profile: 'W16x36', material: 'A992', start: [8000, 0, 2500], end: [11000, 0, 2500], rotation: 0, position: 'top' }); }); let j2; m.change('j', (tx) => { j2 = tx.addConnection({ type: 'ownend', beam: extra, end: 'start', column: id.c2, extra: { own: own.id, set: { [num.key]: num.v + 6 } } }); });
  two.nums.find((n) => n.key === num.key).v += 3; const text = m.toJSON(), plan = L.changePlan(m.state, own.id, two); same(m.toJSON(), text, 'planning changes nothing'); same([plan.change, plan.same, plan.cannot, plan.keeps], [[conns[2]], [j2], [], [{ id: j2, keys: [num.key] }]], 'which joints change, and which keep their own value');
  const steep = structuredClone(own); steep.nums.find((n) => n.key === num.key).v = 0; const p2 = L.changePlan(m.state, own.id, steep); same(p2.cannot.map((x) => x.id), [conns[2]], 'one that could not be made is told before'); ok(p2.cannot[0]?.why.length > 10, 'and why'); ok(!!L.changePlan(m.state, own.id, { ...own, nums: 'x' }).error, 'a definition that cannot be read is said');
  same([L.useCount(m.state, own.id), L.tryOwn ? 1 : 0], [2, 1], 'used twice');
}
// ---- members split and removed ----
{ const q = new L.Model(structuredClone(m.state)); let e = ''; try { q.change('s', (tx) => L.splitMembers(tx, [id.b3], { kind: 'equal', n: 2 })); } catch (x) { e = x.message; } same(q.state.connections.filter((c) => c.type === 'ownend').length, m.state.connections.filter((c) => c.type === 'ownend').length, 'a split beam keeps its joint ' + e); same(L.build(q.state).problems.filter((p) => p.hard).map((p) => p.text), [], 'and it is made'); q.change('r', (tx) => tx.removeMembers([id.c1])); same(q.state.connections.filter((c) => [c.column].includes(id.c1)).length, 0, 'a joint goes with its member'); same(q.state.ownConns.length, m.state.ownConns.length, 'the definition stays'); }

// ---- live: what one does the other gets, and nothing unsound gets in ----
{
  const a = new L.Model(structuredClone(m.state)), b = new L.Model(structuredClone(m.state)), wire = [], LA = L.createLive(() => a), LB = L.createLive(() => b), client = (q) => ({ c: 1, on() {}, localChange: (x) => q.push(x), undoStack: [], redoStack: [], pending: [], canUndo: () => false, canRedo: () => false });
  LA.bind(client(wire)); const own = a.state.ownConns[2], next = { ...own, nums: own.nums.map((n, i) => (i ? n : { ...n, v: n.v + 1 })) }; let made, jj;
  a.change('def', (tx) => tx.putOwn(next, own.id)); a.change('new', (tx) => { made = tx.putOwn({ ...own, uid: undefined, name: 'From one' }); }); a.change('use', (tx) => { const q = tx.addMember({ type: 'beam', profile: 'W16x36', material: 'A992', start: [0, 0, 2000], end: [3000, 0, 2000], rotation: 0, position: 'top' }); jj = tx.addConnection({ type: 'ownend', beam: q, end: 'start', column: id.c1, extra: { own: made } }); });
  const ops = wire.map((x) => x.ops || x).flat(); ok(ops.length >= 3, 'the edits are sent', JSON.stringify(wire).slice(0, 200)); same(LB.validate(ops), null, 'they are taken'); LB.apply(ops, 'remote'); same([b.state.ownConns, b.state.connections], [a.state.ownConns, a.state.connections], 'both have the same'); same(L.build(b.state).problems.filter((p) => p.hard).length, 0, 'and it is made there');
  const put = (p, v) => LB.validate([{ o: 'put', path: p, v }]); same([put(['ownConns', '#' + made, 'place'], 'roof'), put(['ownConns', '#' + made, 'nums'], [{ key: 'constructor', name: 'x', v: 1 }]), put(['connections', '#' + jj, 'extra'], { own: 'd999' }), LB.validate([{ o: 'del', path: ['ownConns'], id: made }]), put(['ownConns', '#' + made, 'pieces'], '=alert(1)')], Array(5).fill('invalid'), 'what is unsound is not taken');
}
console.log('own-out: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
