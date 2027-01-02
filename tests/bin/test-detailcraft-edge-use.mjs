#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-edge-use.mjs — studs in the ribs of a deck and pour stops in everything around them: the file and its version, the clipboard, two windows at once, the copy for an older program, the comparison, the workbook and the reports of one's own. Invented floors only.
 *   node bin/test-detailcraft-edge-use.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js');
I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 700), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b)), near = (a, b, m, tol = 0.1) => ok(a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= tol), m, `${a} vs ${b}`);
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 5).join(' | ')); } };
const Md = await load('model.js'), Bu = await load('build.js'), Cb = await load('cover/cover-build.js'), Ds = await load('cover/deck-supports.js'), Sr = await load('cover/stud-ribs.js'), Pl = await load('cover/stop-plate.js'), Cl = await load('clipboard.js'), Lv = await load('live.js'), Ol = await load('older-copy.js'), Cw = await load('cover/cover-words.js'), Lx = await load('lists-xlsx.js'), Or = await load('orep-rows.js'), Oc = await load('orep-rec.js'), Of = await load('orep-fields.js');

const Z = 4000, T = 165.1, L = 9144, copy = (v) => JSON.parse(JSON.stringify(v)), built = (m) => { const b = Bu.build(m.state); b.covers = Cb.coversMade(m.state, b); return b; }, version = (m) => JSON.parse(m.toJSON()).version, of = (m, id) => m.state.members.find((q) => q.id === id), deck = (m) => m.state.covers[0];
function floor({ stops = null, studs = false, bot = false } = {}) {
  const m = new Md.Model(Md.emptyState('Edge')), id = { b: [] };
  m.change('steel', (tx) => { for (const x of [0, 3048, 6096]) id.b.push(tx.addMember({ type: 'beam', profile: 'W16x31', position: 'top', start: [x, 0, Z], end: [x, L, Z] })); id.s = tx.addRc({ kind: 'slab', x: 3048, y: L / 2, z: Z + T, L: 6600, B: L, t: T, bot: bot ? {} : { on: false } }); });
  const w = Ds.deckFor(m.state, built(m), id.s, { shape: 'C3', label: '22', dir: 0 }); m.change('deck', (tx) => { id.d = tx.addCover({ ...w, deck: { ...w.deck, ...(stops ? { stops } : {}) } }); });
  if (studs) { const b = built(m); m.change('studs', (tx) => Sr.putStuds(tx, id.b, b, { choices: { rows: 1, off: 0, aside: 0, ...studs } })); } return { m, id };
}
const reopen = (m) => { const n = new Md.Model(), r = n.load(m.toJSON()); return { m: n, said: r.warnings }; };

await part('the file', () => {
  eq([version(floor().m), version(floor({ studs: {} }).m), version(floor({ stops: [{ edge: 'all' }] }).m), Md.VERSION_EDGE, Md.VERSION_LAST >= 74], [73, 74, 74, 74, true], 'only with one of the two');
  const F = floor({ studs: { rows: 2, gage: 76, want: 40 }, stops: [{ edge: 'all', gauge: '12', lip: 0, weld: { every: 200 } }, { edge: 'c1', kind: 'none' }] }), n = reopen(F.m); eq(n.said, [], 'it opens'); eq([n.m.state.members, n.m.state.covers], [F.m.state.members, F.m.state.covers], 'as it was'); eq(n.m.toJSON(), F.m.toJSON(), 'and is written the same'); F.m.undo(); F.m.change('x', (tx) => tx.editCover(F.id.d, { deck: { stops: null } })); eq(version(F.m), 73, 'without them it is 73 again');
});
await part('the clipboard', () => {
  const F = floor({ studs: {} }), all = [{ kind: 'rc', id: F.id.s }, { kind: 'cover', id: F.id.d }], beams = F.id.b.map((id) => ({ kind: 'member', id })), v = (r) => Cl.copyClip(F.m.state, r).clip.version; eq([v(beams), v(all)], [11, 10], 'what is not copied does not count'); const clip = Cl.copyClip(F.m.state, [...all, ...beams]).clip, other = new Md.Model(Md.emptyState('B')); other.change('p', (tx) => Cl.pasteInto(tx, Cl.readClip(copy(clip)), [500, 0, 0]));
  eq(other.state.members.map((q) => q.studs), F.m.state.members.map((q) => q.studs), 'the studs come along as they were'); const b = built(other); eq(Sr.misfits(other.state, b), [], 'and stand in the ribs of the copy'); let why = ''; try { Cl.readClip({ ...copy(clip), version: Cl.CLIP_CONFINED + 1 }); } catch (e) { why = e.message; } ok(why, 'a newer one is refused');
  const P = floor(); P.m.change('s', (tx) => tx.editCover(P.id.d, { deck: { stops: [{ edge: 'c1', kind: 'plate' }] } })); P.m.change('p', (tx) => Pl.makePlates(tx, built(P.m).covers.get(P.id.d), 'c1', { t: 8 })); const ids = deck(P.m).deck.stops[0].ids; ok(ids?.length > 0, 'plates', deck(P.m).deck.stops);
  const refs = [{ kind: 'rc', id: P.id.s }, { kind: 'cover', id: P.id.d }], paste = (r) => { let q; P.m.change('p', (tx) => { q = Cl.pasteInto(tx, Cl.readClip(copy(Cl.copyClip(P.m.state, r).clip)), [0, 20000, 0]); }); return P.m.state.covers.find((w) => w.id === q.refs.find((x) => x.kind === 'cover').id).deck.stops[0]; };
  eq(paste(refs), { edge: 'c1', kind: 'plate' }, 'a copy without its plates has none, and not those of the first'); const s = paste([...refs, ...P.m.state.members.map((q) => ({ kind: 'member', id: q.id }))]); ok(s.ids?.length === ids.length && !s.ids.some((i) => ids.includes(i)) && s.ids.every((i) => of(P.m, i)), 'with them it has its own', s);
});
await part('written to IFC and read back', async () => {
  const { writeIfc } = await load('ifc.js'), Mk = await load('marks.js'), Rb = await load('rebar.js'), St = await load('studs.js'), W = await load('ifc/api.js'), { importIfc } = await load('ifc-import.js'), api = new W.IfcAPI(); await api.Init();
  const feet = (s, b) => { const id = s.members.find((q) => q.studs).id; return b.studs.get(id).at.map((q) => St.studPoint(b.byId.get(id), b.studs.get(id), q).foot[1]); }; for (const mode of ['ribs', 'uniform']) { const F = floor(), [, mid] = F.id.b; let g; F.m.change('g', (tx) => { g = tx.addMember({ type: 'beam', profile: 'W21x44', position: 'top', start: [0, 0, Z], end: [6096, 0, Z] }); }); F.m.change('c', (tx) => tx.addConnection({ type: 'sheartab', beam: mid, end: 'start', support: g, girder: g, column: g }));
    if (mode === 'ribs') { const b = built(F.m); F.m.change('s', (tx) => Sr.putStuds(tx, [mid], b, { choices: { off: 0, aside: 0, rows: 2 } })); } else F.m.change('s', (tx) => tx.updateMember(mid, { studs: { mode: 'uniform', spacing: 304.8, e1: 100, e2: 75, rows: 1 } })); const b = built(F.m), { state } = await importIfc(W, api, new TextEncoder().encode(writeIfc(F.m.state, b, Object.assign(Mk.markParts(b), { footingMark: new Map() }), Rb.bendingSchedule([]), { now: new Date(0) }))); ok(b.byId.get(mid).frame.o[1] > 20, 'the steel is set back'); near(feet(state, Bu.build(state)), feet(F.m.state, b), mode + ': each stud where it was'); }
  const s = { ...St.cleanStuds({ mode: 'ribs', at: [{ x: 300 }, { x: 600 }, { x: 900 }] }) }; eq([St.seatStuds(s, [200, 500, 800]).at, St.seatStuds(s, [500, 800]).at[0], St.seatStuds(s, []), St.seatStuds(s, [1, 2])], [[{ x: 200 }, { x: 500 }, { x: 800 }], { x: 200 }, s, s], 'the places from some of the studs; as they were when these say nothing');
});
await part('two windows at once', () => {
  ok(Lv.SCHEMA >= 70, 'a build that does not know them is not let in'); const F = floor({ studs: {} }), A = reopen(F.m).m, B = reopen(F.m).m, was = copy(A.state); A.change('a', (tx) => { tx.editCover(F.id.d, { deck: { stops: [{ edge: 'all' }] } }); tx.updateMember(F.id.b[0], { studs: null }); }); const steps = Lv.stepsBetween(was, A.state); Lv.putSteps(B.state, steps); eq([B.state.covers, of(B, F.id.b[0]).studs], [A.state.covers, undefined], 'the same in both');
});
await part('the copy for an older program', () => {
  const go = (o) => { const F = floor({ bot: true, ...o }), b = built(F.m); return [F, Ol.olderModel(F.m, { built: b, marks: null }), b]; };
  const [F, r, b] = go({ studs: {}, stops: [{ edge: 'all' }] }); eq([r.why, r.ribs, r.edged, r.decks, r.model?.state.covers], [undefined, 3, 1, 1, undefined], 'the studs go along, the stops do not'); eq(r.model.state.members[0].studs.mode, 'count', 'at equal spaces: as a number'); const q = Bu.build(r.model.state); near(q.studs.get(F.id.b[1]).at.map((x) => x.x), b.studs.get(F.id.b[1]).at.map((x) => x.x), 'where they stand'); ok(version(r.model) < 66, 'a version it reads', version(r.model)); eq(F.m.state.members[0].studs.mode, 'ribs', 'the job itself is not touched');
  ok(/ribs/.test(go({ studs: { rows: 2, gage: 76, want: 40 } })[1].why), 'not as many in each rib: it says that it cannot'); ok(go({ studs: { aside: 38 } })[1].why, 'to both sides of the middle: neither');
});
await part('the comparison', () => {
  const s = Cw.deckSays('deck.stops', [{ edge: 'all' }, { edge: 'c1', kind: 'none' }, { edge: 'holes', gauge: '12', over: 100 }, { x: 0, y: 0, side: 2, kind: 'plate' }, { x: 0, y: 0, weld: { every: 200, size: 5 } }]); eq(s, 'Edge of the slab, Pour stop; edge 2, Nothing; Edges of the openings, Pour stop, 12 ga, Overhang 100 mm; side 3 of one opening, Bent plate; one opening, Pour stop, weld 25.4 mm in every 200 mm, Weld size 5 mm', 'in words'); eq(Cw.deckSays('deck.stops', null), I.t('cover.none'), 'none');
});
await part('the workbook and the reports', async () => {
  const F = floor({ stops: [{ edge: 'all' }] }), b = built(F.m), R = Or.rowsOf('stops', { state: F.m.state, built: b, marks: { parts: [] } }), M = b.covers.get(F.id.d); eq(R.rows.length, M.stops.reduce((n, q) => n + q.n, 0), 'one line for each piece'); eq([...new Set(R.rows.flatMap((r) => Object.keys(r)))].filter((k) => !Of.fieldsOf('stops').has(k)), [], 'every value has its field'); near([R.rows.reduce((n, r) => n + r.weight, 0)], [M.stops.reduce((n, q) => n + q.weight, 0)], 'the weight is that of the list', 0.01); eq(R.rows.map((r) => [r.gauge !== '', r.basis]).filter(([g, s]) => s !== I.t(g ? 'stop.table' : 'stop.engineer')), [], 'a table value, or by an engineer where no beam is'); ok(new Set(R.rows.map((r) => r.basis)).size === 2 && R.notes.length, 'both are there');
  ok([...Of.fieldsOf('stops').keys()].every((k) => Of.fieldName('stops', k) !== 'orep.f.' + k), 'each field has a name'); const f = Oc.newFormat('stops', 'Stops', 'rf-1'), m = floor().m; eq([Oc.toFile([f]).version, Oc.toFile([Oc.newFormat('gutters', 'G', 'rf-2')]).version, Oc.fromFile(JSON.stringify(Oc.toFile([f]))).list.length], [5, 4, 1], 'a file of formats with that list');
  const Mr = await load('marks.js'), Nm = await load('numbering.js'), Ne = await load('nest.js'), book = (q) => { const bb = built(q), marks = (Nm.markParts || Mr.markParts)(bb, Nm.numberOpts?.(q.state)); return Lx.listSheets({ state: q.state, built: bb, marks, nest: Ne.nestBars(Ne.piecesFromMarks(marks, bb)), schedule: { rows: [] }, dims: null, plates: {} }); }, name = I.t('xlsx.stops'), S = book(F.m).find((x) => x.name === name); ok(S && S.rows.length > 2, 'a sheet of the workbook'); eq(book(m).some((x) => x.name === name), false, 'and none without them'); m.state.reportFormats = [f]; eq(version(m), 74, 'and a job with it');
});
console.log(`edge use: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
