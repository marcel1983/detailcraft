#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-cover-ifc-back.mjs — surfaces of sheets read back from an IFC4 file of this program (ifc-import.js, cover/cover-ifc.js): the same sheets, trims and gutters, a deck on its slab, what stood on a form by points,
 * and records that somebody changed or broke, which are refused with a reason while the rest comes in. Invented examples only.
 *   node bin/test-detailcraft-cover-ifc-back.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js'), tr = I.t;
const MINE = { 'ifcimp.rep.covers': 'surfaces {n}, pieces {pieces}', 'ifcimp.cover.points': 'by points {n}', 'ifcimp.why.cover-version': 'newer record', 'ifcimp.why.cover-record': 'broken record', 'ifcimp.why.cover-twice': 'same surface twice' };
I.init({ strings: { ...JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')), ...MINE } });
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 500), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b)), near = (a, b, m, tol = 0.01) => ok(Math.abs(a - b) <= tol, m, `${a} vs ${b} (tol ${tol})`);
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 4).join(' | ')); } };
const Md = await load('model.js'), { build } = await load('build.js'), { putGen } = await load('gen-make.js'), { coversMade } = await load('cover/cover-build.js'), { putSheets } = await load('cover/form-sheets.js'), { markParts } = await load('marks.js'), { bendingSchedule } = await load('rebar.js'), { writeIfc } = await load('ifc.js'), { rcBuild } = await load('rc-detail.js'), De = await load('cover/deck.js'), Ci = await load('cover/cover-ifc.js'), { importIfc, reportLines } = await load('ifc-import.js'), { scopeOf } = await load('scope.js');
const W = await load('ifc/api.js'), api = new W.IfcAPI(); await api.Init();

const look = (s) => { const b = build(s); b.covers = coversMade(s, b); if (s.rc) b.rc = rcBuild(s); return b; };
const ifcOf = (s) => { const b = look(s), k = markParts(b); k.footingMark ||= new Map(); return writeIfc(s, b, k, bendingSchedule([]), { now: new Date(2026, 0, 2) }); }, back = (text) => importIfc(W, api, new TextEncoder().encode(text));
const hall = () => { const m = new Md.Model({ ...Md.starterState('Hall'), uid: '0123456789abcdef' }); m.change('b', (tx) => { const { id } = putGen(tx, { rec: { kind: 'portal', bays: '4x6000', ends: 'both' }, tr }); putSheets(tx, id, { on: { roof: true, side: true, end: true }, trims: true, gutters: true, fields: { t: 0.5 } }); }); return m; };
const flat = (m, more = {}, x = 0) => m.change('f', (tx) => tx.addCover({ kind: 'roof', plane: { o: [x, 0, 3000], u: [1, 0, 0], s: [0, 1, 0] }, outline: [[0, 0], [3000, 0], [3000, 4000], [0, 4000]], shape: 'R101', t: 0.5, ...more }));
const empty = (n) => new Md.Model({ ...Md.emptyState(n), uid: '0123456789abcdef' });
/** What of a surface can be counted and measured. */
const sums = (s) => [...look(s).covers.values()].map((m) => ({ kind: m.kind, shape: m.shape?.name, t: m.t, sheets: m.laid.pieces.length, lengths: m.laid.pieces.map((p) => Math.round(p.order)).sort((a, b) => a - b), area: m.laid.area.covered, trims: (m.trims || []).map((q) => [q.trim, q.n, Math.round(q.len)]).sort(), gutters: (m.gutters || []).map((g) => [g.form, g.parts.length, Math.round(g.metre * 1000), g.downs.map((d) => d.legs.map((l) => Math.round(l.len)))]) }));
const same = (a, b, name) => { const [x, y] = [sums(a), sums(b)]; eq(y.map(({ area, ...q }) => q), x.map(({ area, ...q }) => q), name); ok(x.every((q, i) => Math.abs(q.area / y[i].area - 1) < 1e-4), name + ': the same area', [x.map((q) => q.area), y.map((q) => q.area)]); };
const change = (text, fn) => text.replace(/'(\{"format":"detailcraft-cover"(?:[^']|'')*)'/, (_, q) => "'" + fn(q) + "'");

await part('a hall', async () => {
  const m = hall(), r = await back(ifcOf(m.state)), n = Ci.coverParts({ state: m.state, built: look(m.state) }); same(m.state, r.state, 'the same sheets, trims and gutters');
  eq(r.report.covers, { n: m.state.covers.length, pieces: n, points: m.state.covers.length }, 'what the report says'); ok(r.state.covers.every((w) => !w.on && w.plane && w.outline), 'they stand by points'); eq(r.report.notConverted.filter((q) => /Covering|Pipe|Group/.test(q.cls)), [], 'nothing of them is left out');
  eq((r.report.converted.IfcCovering || 0) + (r.report.converted.IfcPipeSegment || 0), n, 'every piece is counted once'); const L = reportLines(r.report).join('|'); ok(/surfaces|sheets/i.test(L) && L.includes(tr('ifcimp.cover.points', { n: r.report.covers.points })), 'and the person is told', L);
  const two = await back(ifcOf(r.state)); same(r.state, two.state, 'and once more'); eq(two.report.covers.points, 0, 'now they stand by points from the start');
});
await part('downspouts end where they did', async () => {
  const ends = (s) => [...look(s).covers.values()].flatMap((m) => (m.gutters || []).flatMap((g) => g.downs.map((d) => [g.edge, ...d.legs.at(-1).b.map((v) => Math.round(v * 2) / 2)].join()))).sort();
  const two = (drain, want = {}) => { const m = new Md.Model({ ...Md.starterState('Hall'), uid: '0123456789abcdef' }); m.change('b', (tx) => { const { id } = putGen(tx, { rec: { kind: 'portal', bays: '4x6000', ends: 'both', spans: '2x15000' }, tr }); putSheets(tx, id, { on: { roof: true, side: true, end: true }, trims: true, gutters: true, fields: { t: 0.5 }, ...want }); }); if (drain) m.change('d', (tx) => { for (const c of m.state.covers) { const l = c.drains?.map((r) => (r.edge === 'valley' ? drain(r) : r)); if (l) tx.editCover(c.id, { drains: l }); } }); return m; };
  for (const [k, m] of [['proposed', two()], ['300 over the floor', two((r) => ({ ...r, pipe: { ...r.pipe, up: 300 } }))], ['each at its own height', two((r) => ({ ...r, downs: [{ u: 3000, up: 400 }, { u: 15000 }] }))], ['no walls', two(null, { on: { roof: true } })]]) {
    const before = JSON.stringify(m.state.covers), text = ifcOf(m.state), r = await back(text), t2 = await back(ifcOf(r.state)), was = ends(m.state); ok(was.some((e) => /^valley/.test(e)), k + ': there are some in the valley', was); eq(ends(r.state), was, k + ': each where it was'); eq(ends(t2.state), was, k + ': and once more'); eq(JSON.stringify(m.state.covers), before, k + ': the model itself is not touched');
  }
});
await part('one of two surfaces that share an edge', async () => {
  const m = hall(), id = m.state.covers.find((w) => w.kind === 'roof').id; m.change('p', (tx) => tx.editCover(id, { phase: 2 })); const b = look(m.state), marks = markParts(b); marks.footingMark = new Map(); const P = scopeOf({ state: m.state, built: b, marks, pieces: [], homes: { of: new Map() }, schedule: null, rcb: null, index: { pieces: [], levelAt: () => '' } }, { k: 'phase', n: 2 });
  const text = writeIfc(P.state, P.built, P.marks, bendingSchedule([]), { now: new Date(2026, 0, 2) }), r = await back(text), had = (b.covers.get(id).trims || []).filter((q) => q.n).length + (b.covers.get(id).gutters || []).length, made = look(r.state).covers.get(r.state.covers[0].id), now = (made.trims || []).filter((q) => q.n).length + (made.gutters || []).length;
  ok(had - now === 1, 'its ridge trim needs the other slope', [had, now]); eq(r.report.covers.lost, 1, 'so many are counted'); ok(reportLines(r.report).includes(tr('ifcimp.cover.lost', { n: 1 })), 'and the person is told', reportLines(r.report)); ok(!ifcOf(m.state).includes('"lost"'), 'nothing of it where both are in the file');
});
await part('a deck on its slab', async () => {
  const m = empty('Deck'), Z = 4000, T = 165.1; let s; m.change('a', (tx) => { tx.addRc({ kind: 'slab', name: 'S-0', x: 30000, y: 0, z: Z, L: 3000, B: 3000, t: 150, bot: { on: false } }); for (const x of [0, 3048, 6096, 9144]) tx.addMember({ type: 'beam', profile: 'W16x31', position: 'top', start: [x, 0, Z - T], end: [x, 9144, Z - T] }); s = tx.addRc({ kind: 'slab', name: 'S-1', x: 4572, y: 4572, z: Z, L: 9144, B: 9144, t: T, bot: { on: false } }); });
  m.change('d', (tx) => { const F = De.slabFace(m.state.rc.elements.find((e) => e.id === s), { deck: { dir: 0 } }); tx.addCover({ kind: 'deck', on: { slab: s }, was: { plane: F.plane, outline: F.ring }, shape: 'C3', t: 0.749, label: '22', phase: 3, deck: { dir: 0 } }); });
  const text = ifcOf(m.state), r = await back(text), slab = r.state.rc.elements.find((e) => e.name === 'S-1'); same(m.state, r.state, 'ten sheets'); eq([r.state.covers[0].on, r.state.covers[0].phase, r.report.covers.points], [{ slab: slab.id }, 3, 0], 'it lies under the slab that came with it'); eq(r.state.members.length, 4, 'its sheets do not come as plates, nor as members');
  const alone = await back(change(text, (q) => q.replace(/"slab":"[^"]{22}"/, '"slab":"0000000000000000000000"'))); eq([alone.state.covers.length, !!alone.state.covers[0].on, alone.report.covers.points], [1, false, 1], 'with its slab gone it stands by points');
});
await part('shapes of its own', async () => {
  const m = empty('Own'); m.change('s', (tx) => { const shape = tx.addCoverShape({ name: 'Folded', source: 'A paper', use: ['roof'], form: 'free', lapped: 1, legs: [[40, 0], [30, 90], [60, 0], [30, -90], [170, 0], [30, 90], [60, 0], [30, -90], [170, 0], [30, 90], [60, 0], [30, -90], [40, 0]] }); for (const x of [0, 9000]) tx.addCover({ kind: 'roof', plane: { o: [x, 0, 3000], u: [1, 0, 0], s: [0, 1, 0] }, outline: [[0, 0], [3000, 0], [3000, 4000], [0, 4000]], shape, t: 0.6, open: [{ kind: 'hole', u: 700, s: 1000, w: 900, h: 800 }] }); });
  const text = ifcOf(m.state), r = await back(text); same(m.state, r.state, 'with its opening'); eq(r.state.coverShapes.length, 1, 'the shape comes in once'); eq(r.state.covers[0].open, m.state.covers[0].open, 'and the opening is its own again');
  const lost = await back(change(text, (q) => { const d = JSON.parse(q); delete d.shapes; return JSON.stringify(d); })); eq([lost.state.covers.length, lost.report.notConverted.some((q) => q.cls === 'IfcCovering' && q.why === tr('cover.err.shape'))], [1, true], 'one whose shape is not in the file is refused');
});
await part('records that are not right', async () => {
  const m = empty('Bad'); flat(m); flat(m, {}, 9000); m.change('b', (tx) => tx.addMember({ type: 'beam', profile: 'W16x31', start: [0, 0, 0], end: [5000, 0, 0] })); const text = ifcOf(m.state), N = look(m.state).covers.get(m.state.covers[0].id).laid.pieces.length, J = (fn) => (q) => { const d = JSON.parse(q); fn(d); return JSON.stringify(d); };
  for (const [name, fn, why] of [['a newer version', J((d) => { d.version = 2; }), MINE['ifcimp.why.cover-version']], ['cut short', (q) => q.slice(0, q.length >> 1), MINE['ifcimp.why.cover-record']], ['no version', J((d) => { delete d.version; }), MINE['ifcimp.why.cover-record']], ['a version in words', J((d) => { d.version = '9'; }), MINE['ifcimp.why.cover-record']], ['a thousand million corners', J((d) => { d.cover.outline = { length: 1e9 }; }), null], ['very many corners', J((d) => { d.cover.outline = Array.from({ length: 60000 }, (_, i) => [i, i % 7]); }), null], ['numbers that are none', J((d) => { d.cover.plane.o = ['x', null, {}]; }), null], ['no surface', J((d) => { d.cover = null; }), null]]) {
    const at = Date.now(), r = await back(change(text, fn)), no = r.report.notConverted.filter((q) => q.cls === 'IfcCovering'); ok(r.state.covers?.length === 1 && r.state.members.length === 1 && r.report.covers.n === 1, name + ': the rest comes in', [r.state.covers?.length, r.state.members.length]);
    ok(no.length === 1 && no[0].n === N && (why ? no[0].why === why || tr(no[0].why) === why : no[0].why.length > 5 && !/^[a-z.]+$/.test(no[0].why)), name + ': its pieces are listed with the reason', no); ok(Date.now() - at < 4000, name + ': soon', Date.now() - at);
  }
  const odd = await back(change(text, (q) => q.replace('"cover":{', '"cover":{"__proto__":{"t":9,"name":"Odd"},'))); eq([odd.state.covers.length, odd.state.covers.some((w) => w.name === 'Odd'), {}.t], [2, false, undefined], 'what hides in a prototype is not read');
  const line = text.split('\n').find((l) => /=IFCGROUP\(/.test(l)), id = /^#\d+/.exec(line)[0], rel = text.split('\n').find((l) => /=IFCRELDEFINESBYPROPERTIES\(/.test(l) && l.includes('(' + id + ')')); const two = await back(text.replace(rel, () => rel + '\n' + line.replace(/^#\d+/, '#9000001') + '\n' + rel.replace(/^#\d+/, '#9000002').replace('(' + id + ')', '(#9000001)'))); eq([two.state.covers.length, two.report.notConverted.some((q) => q.why === tr('ifcimp.why.cover-twice'))], [2, true], 'a surface that is there twice is made once');
  const long = Ci.definitionOf('{"format":"detailcraft-cover","version":1,"cover":"' + 'x'.repeat(5.1e6) + '"}'); eq(Ci.readCover(long), { why: 'record' }, 'one that is far too long is not looked into'); eq([Ci.readCover(Ci.definitionOf('{"a":1}')), Ci.readCover(Ci.definitionOf('')), Ci.readCover(null)], [null, null, null], 'and what is not ours is not');
});
await part('another program took things out', async () => {
  const m = empty('Cut'); flat(m, { name: "Ana's roof" }); const text = ifcOf(m.state), N = look(m.state).covers.get(m.state.covers[0].id).laid.pieces.length; const bare = text.split('\n').filter((l) => !/=IFCRELASSIGNSTOGROUP\(/.test(l)).join('\n'), r = await back(bare); eq([r.state.covers.length, r.report.covers.pieces], [1, 0], 'without its list of pieces the surface still comes'); eq(r.state.covers[0].name, "Ana's roof", 'with its name');
  ok(r.report.notConverted.some((q) => q.cls === 'IfcCovering' && q.n === N), 'the pieces are listed', r.report.notConverted); const none = await back(text.replace('detailcraft-cover', 'somebody-else')); eq([none.state.covers?.length || 0, none.report.covers, none.report.notConverted.some((q) => q.cls === 'IfcCovering' && q.n === N)], [0, undefined, true], 'sheets of nobody are listed and not read');
});

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
