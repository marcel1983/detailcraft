#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-golden.mjs — what every sample model comes out as: its parts, holes, bolts, welds, marks, NC files, IFC and IFC ids, drawings, the file
 * itself, and what the tools say of it, one digest each (tools/detailcraft-test/golden/golden.json). A change of behavior shows as "model: output".
 *
 *   node bin/test-detailcraft-golden.mjs                     compares; a difference fails, naming the model and the output
 *   node bin/test-detailcraft-golden.mjs --only sample       only the models whose name has the word
 *   node bin/test-detailcraft-golden.mjs --dump <folder>     also writes every output as text: dump two checkouts and diff the folders to see what changed
 *   node bin/test-detailcraft-golden.mjs --write <file>      records the digests: only when the change is meant (then copy it over tests/tools/detailcraft-test/golden/golden.json)
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev'), HERE = path.join(ROOT, 'tools/detailcraft-test/golden');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const L = Object.assign({}, ...await Promise.all(['profiles.js', 'model.js', 'build.js', 'marks.js', 'nc1.js', 'ifc.js', 'shop.js', 'drawings.js', 'sample.js', 'rebar.js', 'weld-list.js', 'clash.js', 'erection.js', 'analysis.js', 'joint-check.js', 'autopilot.js', 'clipboard.js', 'transform.js', 'edit-members.js', 'constructability.js', 'kiss.js', 'conn-templates.js', 'recognize.js', 'clash-fix.js'].map(load)));
const { goldenModels } = await import(pathToFileURL(path.join(HERE, 'models.mjs')).href);
const arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const only = arg('--only'), dump = arg('--dump'), write = arg('--write');

/** Numbers to a thousandth, no −0; Maps as lists. */
const plain = (k, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 + 0 : v instanceof Map ? [...v] : v instanceof Set ? [...v] : v);
const text = (v) => (typeof v === 'string' ? v : Array.isArray(v) ? v.map((x) => JSON.stringify(x, plain)).join('\n') : JSON.stringify(v, plain, 1));
const digest = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 12);
const NOW = new Date(2026, 0, 1, 6), HERE_NOW = new Date(2026, 0, 1, 12);   // a file's own time is the clock of the computer (local-date.js): the same digits wherever this runs
const said = (fn) => { try { return fn(); } catch (e) { return 'error: ' + e.message; } };

const steel = (state) => { const b = L.build(state); return { b, k: L.markParts(b, { perPhase: state.numbering?.perPhase !== false, kept: state.keptMarks, scheme: state.numbering?.scheme }) }; };
const partRows = (b) => b.parts.map(({ profile, holes, frame, ...p }) => ({ ...p, box: [profile.kind, profile.width, profile.depth], axes: [frame.x, frame.u] }));
const holeRows = (b) => b.parts.filter((p) => p.holes.length).map((p) => [p.id, p.holes]);

const fixes = (s, b, k) => { const c = L.clashCheck(s, b).clashes, r = L.reviewClashes(s, b, k, c); return [c, L.fixesOf(r, r.flatMap((g) => g.places))]; };
/** The model as a file of another program would bring it: its connections taken apart into loose plates, holes and bolts, then looked for. */
function recognized(s, b) {
  const q = new L.Model(L.starterState('loose')), ids = new Map();
  q.change('apart', (tx) => {
    for (const p of b.parts.filter((x) => x.member)) ids.set(p.id, tx.addMember({ type: p.type, profile: p.profileName, material: p.material, start: p.start, end: p.end, rotation: p.rotation, position: p.position }));
    for (const p of b.parts.filter((x) => x.conn && x.type === 'plate')) { const id = tx.addMember({ type: 'plate', profile: p.profileName, material: p.material, start: p.start, end: p.end, rotation: p.rotation, position: 'middle', ...(p.outline ? { outline: p.outline } : {}) }); ids.set(p.id, id); if (ids.has(p.attachTo)) tx.setAttach([id], ids.get(p.attachTo), 6); }
    for (const p of b.parts) if (ids.has(p.id)) for (const h of p.holes) tx.addHole(ids.get(p.id), { face: h.face, x: h.x, y: h.y, d: h.d, ...(h.slot ? { slot: h.slot } : {}), ...(h.wall ? { wall: h.wall } : {}) });
    for (const x of b.bolts) if (x.kind === 'BOLT') tx.addBolt({ d: x.d, length: x.length, grade: x.grade, head: x.head, axis: x.axis });
  });
  const r = steel(q.state), f = L.recognizeJoints(q.state, r.b, r.k);
  q.change('together', (tx) => L.applyJoints(tx, f));
  return [f, q.state.connections];
}

/** Each output of a model: [name, () => value]. */
function outputs(m, how) {
  const s = m.state, { b, k } = steel(s), footings = L.markFootings(s.footings, {}); k.footingMark = footings;
  const out = [
    ['parts', () => partRows(b)], ['holes', () => holeRows(b)], ['bolts', () => b.bolts], ['welds', () => b.welds], ['studs', () => [...(b.studs || [])]], ['problems', () => b.problems], ['infos', () => [...b.infos]],
    ['marks', () => [...k.parts.map((r) => [r.mark, r.count, r.ids]), ...[...k.asmOf].map(([id, a]) => [id, k.partMark.get(id), k.asmMark.get(a)])]],
    ['weld list', () => L.weldRows(s, b, k)],
    ['nc', () => k.parts.map((r) => { const p = b.byId.get(r.ids[0]), why = p && L.ncRefusal(p), ko = p && !why && L.markOutlines(r.ids, b); return '== ' + r.mark + '\n' + (!p ? 'none' : why || L.writeNc1(p, { order: 'golden', mark: r.mark, count: r.count, phase: '1', outlines: ko.outlines, under: ko.under })); }).join('\n')],
    ['file', () => { const j = JSON.parse(m.toJSON()); if (!how.made) delete j.uid; return j; }],
  ];
  let ifc = null;
  const ifcText = () => (ifc ??= L.writeIfc({ ...s, uid: s.uid && how.uid ? s.uid : '' }, b, k, L.bendingSchedule(s.footings), { name: 'golden', now: HERE_NOW }));
  out.push(['ifc ids', () => [...ifcText().matchAll(/=\s*(IFC\w+)\('([0-9A-Za-z_$]{22})'/g)].map((x) => x[1] + ' ' + x[2]).join('\n')], ['ifc', ifcText]);
  if (how.big) return out;
  const sheet = (x) => [x.id, x.number, x.hash, x.prints];
  out.push(['drawings', () => L.drawingSet(s, b, k, { date: '2026-01-01' }).sheets.map(sheet)], ['part drawings', () => L.shopSet(b, k, { state: s, model: s.name, date: '2026-01-01', issues: s.issues, weld: () => '' }).sheets.map(sheet)],
    ['kiss', () => said(() => L.kissFile(s, b, k, { date: NOW }))],
    ['erection order', () => L.sequence(s, b, k).map((x) => x.id)],
    ['analysis model', () => { const f = L.frameOf(s, s.analysis || L.ANALYSIS_DEFAULTS()); return f.model || f; }], ['joint check', () => s.connections.map((c) => [c.id, L.checkOne(s, c, b, L.typedForces(c))])],
    ['autopilot', () => ({ ...L.propose({ ...s, connections: [] }), en: L.propose({ ...s, connections: [] }, { code: 'en', mitres: true }).items })], ['constructability', () => said(() => L.constructability(s, b).filter((p) => p.code !== 'cons.swing'))],   // without the rule that came later (cons-swing.js, with a test of its own): what the others say is what it was
    ['pasted', () => { const all = [...s.members.map((x) => ({ kind: 'member', id: x.id })), ...s.connections.map((x) => ({ kind: 'conn', id: x.id }))], q = new L.Model(L.starterState('p')), clip = L.readClip(JSON.stringify(L.copyClip(s, all).clip)); q.change('p', (tx) => L.pasteInto(tx, clip, [500, 0, 0])); const r = steel(q.state); return [q.state.connections, partRows(r.b), r.b.problems]; }],
    ['mirrored', () => { const q = new L.Model(structuredClone(s)); q.change('x', (tx) => L.transformRefs(tx, q.state, s.members.map((x) => ({ kind: 'member', id: x.id })), L.mirrorXf([0, 0, 0], [0, 1000, 0]))); const r = steel(q.state); return [q.state.connections, partRows(r.b), r.b.problems]; }],
    ['split and joined', () => s.members.slice(0, 80).map((x) => { const q = new L.Model(structuredClone(s)); return [x.id, said(() => { const r = q.change('s', (tx) => L.splitMembers(tx, [x.id], { kind: 'equal', n: 2 })); const mid = q.state.connections.filter((c, i) => JSON.stringify(c) !== JSON.stringify(s.connections[i])); q.change('j', (tx) => L.joinMembers(tx, r.pieces)); return [r, mid, q.state.connections]; })]; })],
    ['removed', () => s.members.slice(0, 40).map((x) => { const q = new L.Model(structuredClone(s)); q.change('r', (tx) => tx.removeMembers([x.id])); return [x.id, q.state.connections.map((c) => c.id)]; })],
    ['templates', () => { const by = new Map(s.connections.map((c) => [c.type, L.templateFromConn(c, 'T')])); return [...by.values()].map((x) => [x, L.planUse(s, x, s.connections.map((c) => c.id))]); }]);
  if (how.made) out.push(['clashes', () => fixes(s, b, k)], ['fixes with no connections', () => { const q = { ...s, connections: [] }, r = steel(q); return fixes(q, r.b, r.k); }], ['recognized', () => said(() => recognized(s, b))]);
  return out;
}

const dirs = [ROOT, path.join(ROOT, '..')], want = write ? {} : JSON.parse(fs.readFileSync(path.join(HERE, 'golden.json'), 'utf8')), got = {};
let pass = 0, fail = 0;
for (const [name, how] of Object.entries(goldenModels(L, dirs))) {
  if (only && !name.includes(only)) continue;
  const t0 = Date.now(), m = how.make();
  if (!m) { console.log('  FAIL ' + name + ': its file is not there'); fail++; continue; }
  got[name] = {};
  const slow = [];
  for (const [what, fn] of outputs(m, { ...how, uid: how.made || name === 'sample' })) {
    const t1 = Date.now(), s = text(fn()) ?? '', d = got[name][what] = digest(s);
    if (Date.now() - t1 > 300) slow.push(what + ' ' + (Date.now() - t1));
    if (dump) { fs.mkdirSync(path.join(dump, name), { recursive: true }); fs.writeFileSync(path.join(dump, name, what + '.txt'), s + '\n'); }
    if (write) continue;
    if (want[name]?.[what] === d) pass++; else { fail++; console.log('  FAIL ' + name + ': ' + what + (want[name]?.[what] ? ' is not what it was' : ' has nothing recorded')); }
  }
  if (!write) for (const what of Object.keys(want[name] || {})) if (!(what in got[name])) { fail++; console.log('  FAIL ' + name + ': ' + what + ' is no longer made'); }
  console.log('  ' + name + ': ' + Object.keys(got[name]).length + ' outputs, ' + (Date.now() - t0) + ' ms' + (slow.length ? ' (' + slow.join(', ') + ')' : ''));
}
if (write) { fs.writeFileSync(write, '{\n' + Object.entries(got).map(([k, v]) => ' ' + JSON.stringify(k) + ': ' + JSON.stringify(v, null, 1).replace(/\n\s*/g, ' ').replace(/^\{ | \}$/g, (x) => x.trim())).join(',\n') + '\n}\n'); console.log('written: ' + write); process.exit(0); }
if (fail) console.log('  To see what changed: run it with --dump <folder> here and on the checkout before the change, and compare the folders.');
console.log(`golden: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
