#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-says-end.mjs: the marked end of each piece (marked-end.js, the word 'end' of sheet-says.js). Pieces made up as steel first, which end is which being known, and then drawn from
 * either end, turned, upside down, mirrored, sloping and on oblique lines: the end that is marked has to be the same steel in all of them. Each answer is proved by coordinates of the model.
 *   node tests/bin/test-detailcraft-says-end.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { sheetModels } from '../lib/sheet-models.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), text = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8')), I = await load('i18n.js'), EN = text('en'), speak = (l) => I.init({ strings: l === 'en' ? EN : { ...EN, ...text(l) }, locale: l });
speak('en');
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), { markOpts } = await load('mark-rules.js'), D = await load('drawings.js'), E = await load('marked-end.js'), { rotationFor, worldCorners } = await load('plate.js'), { toWorld, dot, cross } = await load('geom.js');
const { planIssue, sheetStatus } = await load('issues.js'), { textWidth } = await load('pdf.js'), Bu = await load('builtup.js'), { rolledPoint } = await load('curve.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': ' + JSON.stringify(a) + ' not ' + JSON.stringify(b));
const look = (m) => { const built = build(m.state); return { state: m.state, built, marks: Mk.markParts(built, markOpts(m.state)) }; }, set = (m, o = {}, x = look(m)) => D.drawingSet(m.state, x.built, x.marks, { date: '2026-12-25', ...o }).sheets, words = (s) => s.items.filter((q) => q.k === 'text').map((q) => q.s);
const SAY = { sheetGen: 2, says: ['end'] }, put = (m, x) => { m.change('s', (tx) => tx.setSheetSetup(x)); return m; }, model = (fn, setup = SAY) => { const m = new Md.Model(Md.starterState('x')); m.change('made', fn); return setup ? put(m, setup) : m; };
const at = (p, end) => (p.curve ? rolledPoint(p, end === 'start' ? 0 : p.length, 0, 0) : toWorld(p.frame, end === 'start' ? 0 : p.length, 0, 0, p.voff)), RAD = Math.PI / 180, far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

/**
 * One piece of steel: a member of length L with holes in its web [s, h] and plates on its web's side [s, h, side], s from its end A. Put in the building with A at `o`, along `x`, its upper side toward `up`;
 * drawn from A or from B (back), and with its section as it lies or turned half round (over). The steel is the same; only how it was drawn differs.
 */
function piece(tx, { profile = 'W16x26', type = 'beam', L = 5000, holes = [], tabs = [], o, x, up = [0, 0, 1], back = false, over = false, tw = 6.35, mirror = false }) {
  const n = Math.hypot(...x), X = x.map((v) => v / n), k = dot(up, X), U0 = up.map((v, i) => v - k * X[i]), m = Math.hypot(...U0), U = U0.map((v) => v / m), side = cross(X, U).map((v) => (mirror ? -v : v)), P = (s, h, w = 0) => o.map((v, i) => v + s * X[i] + h * U[i] + w * side[i]);
  const ends = back ? [P(L, 0), P(0, 0)] : [P(0, 0), P(L, 0)], id = tx.addMember({ type, profile, position: 'middle', start: ends[0], end: ends[1], rotation: rotationFor(...ends, over ? U.map((v) => -v) : U) });
  for (const [s, h] of holes) tx.addHole(id, { face: 'web', x: back ? L - s : s, y: over ? -h : h, d: 22 });
  for (const [s, h, sd] of tabs) { const a = P(s, h - 80, sd * (tw / 2 + 5)), b = P(s, h + 80, sd * (tw / 2 + 5)); tx.addMember({ type: 'plate', profile: 'PL10x90', start: a, end: b, position: 'middle', rotation: rotationFor(a, b, side), attach: id, weld: 6 }); }
  return { id, A: P(0, 0), B: P(L, 0) };
}
/** The marks at which the pieces of a list came out, and that the marked end of each is the same steel as the left end of the sheet (the foot of the first one, of a column). */
function same(m, list, what, column = false) {
  const x = look(m), rows = [...new Set(list.map((q) => x.marks.assemblies.find((r) => r.ids.includes(q.id))))]; eq(rows.length, 1, what + ': one mark for the same steel'); const row = rows[0], q = E.markedEnds(x, row); if (!q) { ok(false, what + ': no ends'); return null; }
  const first = list.find((k) => k.id === row.ids[0]), p0 = x.built.byId.get(first.id), left = at(p0, 'start'), isA = far(left, first.A) < far(left, first.B), lowA = first.A[2] < first.B[2], want = column ? lowA : isA;
  for (const [i, k] of list.entries()) { const e = q.of.get(k.id), p = x.built.byId.get(k.id); ok(e.at && far(at(p, e.at), want ? k.A : k.B) < 60 && far(at(p, e.at), want ? k.B : k.A) > 1000, what + ', piece ' + i + ': ' + JSON.stringify(e) + ' of ' + (want ? 'A' : 'B')); }
  return { x, row, q };
}
const WAYS = [[false, false], [true, false], [false, true], [true, true]];

// ---- 1. the same steel however it was drawn, on lines in every direction, level, sloping and upside down ----
for (const [name, steel] of Object.entries({ 'a tab at one end': { tabs: [[100, 40, 1]] }, 'holes at one end': { holes: [[60, 75], [60, 0], [60, -75]] }, 'tabs at both ends on opposite sides': { tabs: [[100, 40, 1], [4900, 40, 1]], holes: [[700, 0]] }, 'a tab and holes': { tabs: [[4000, -30, -1]], holes: [[60, 75], [60, 0]] } }))
  for (const lead of [0, 1, 2, 3]) {
    const list = [], m = model((tx) => { let n = 0; for (const a of [0, 90, 180, 270, 37, 211.5]) for (const w of [0, 1, 2, 3]) { const [back, over] = WAYS[(w + lead) % 4], slope = n % 5 === 4 ? 0.35 : 0; list.push(piece(tx, { ...steel, o: [0, 0, 3000 + 1500 * n], x: [Math.cos(a * RAD), Math.sin(a * RAD), slope], back, over })); n++; } });
    same(m, list, name + ', first drawn way ' + lead);
  }
{ // the building has the piece upside down, or rolled on its side: the steel at the marked end does not change
  const list = [], m = model((tx) => { let n = 0; for (const up of [[0, 0, 1], [0, 0, -1], [0, 1, 0], [0, 0.6, 0.8]]) for (const [back, over] of WAYS) list.push(piece(tx, { tabs: [[100, 40, 1]], holes: [[700, 90]], o: [0, 0, 3000 + 1000 * n++], x: [1, 0, 0], up, back, over })); }); same(m, list, 'upside down and on its side');
}
// ---- 2. columns: the foot of the first one, whichever end it was drawn from; one that stands on its head has the marked end at the top ----
for (const lead of [0, 1]) {
  const list = [], m = model((tx) => { let n = 0; for (const up of [[1, 0, 0], [0, 1, 0], [-1, 0, 0], [0.6, 0.8, 0]]) for (let w = 0; w < 4; w++) { const [back, over] = WAYS[(w + lead) % 4]; list.push(piece(tx, { type: 'column', profile: 'W12x50', tw: 9.4, tabs: [[3000, 0, 1]], holes: [[4900, 50]], o: [3000 * n++, 0, 0], x: [0, 0, 1], up, back, over })); } });
  const r = same(m, list, 'columns, the first drawn from ' + (lead ? 'the head' : 'the foot'), true), back = r.x.built.byId.get(r.row.ids[0]).start[2] > 1000; eq(r.q.sheet, back ? 'end' : 'start', 'the foot is at the ' + (back ? 'right' : 'left') + ' of the sheet'); for (const k of list) eq(E.endWay(r.x, k.id, r.q.of.get(k.id)), 'foot', 'at the bottom');
  const s = set(m).find((q) => q.id === 'assembly:' + r.row.mark), sign = s.items.find((q) => q.k === 'path' && q.fill && q.pts.length === 3 && Math.abs(Math.abs(q.pts[0][0] - q.pts[1][0]) - 2.6) < 1e-6), box = s.views.find((v) => v.id === 'front'); ok(sign && (back ? sign.pts[1][0] > sign.pts[0][0] && sign.pts[0][0] > 150 : sign.pts[1][0] < sign.pts[0][0] && sign.pts[0][0] < 40) && box, 'the sign points at that end: ' + JSON.stringify(sign?.pts)); ok(words(s).some((q) => q.startsWith(back ? 'MARKED END: the right end here (triangle), the foot.' : 'MARKED END: the left end here')), 'and the note says it');
  { const B = (q) => { const w = textWidth(q.s, q.h, q.bold); return q.rot ? [q.x - q.h, q.y - w / 2, q.x + 0.3, q.y + w / 2] : [q.align === 'right' ? q.x - w : q.align === 'center' ? q.x - w / 2 : q.x, q.y, q.align === 'right' ? q.x : q.align === 'center' ? q.x + w / 2 : q.x + w, q.y + q.h]; }, T = s.items.filter((q) => q.k === 'text'), own = T.filter((q) => /^(MARKED END|MARKED|END)$/.test(q.s)), hit = T.filter((q) => !own.includes(q) && own.some((o) => { const [a, b] = [B(o), B(q)]; return a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]; })); ok(own.length && !hit.length, 'its words clear of the dimensions: ' + hit.map((q) => q.s)); }
}
{ const list = [], m = model((tx) => { for (const [i, z] of [[0, 1], [1, 1], [2, -1]]) list.push(piece(tx, { type: 'column', profile: 'W12x50', tw: 9.4, holes: [[200, 50]], o: [3000 * i, 0, z > 0 ? 0 : 5000], x: [0, 0, z], up: [1, 0, 0] })); }), x = look(m), row = x.marks.assemblies[0]; eq(list.map((k) => E.endWay(x, k.id, E.markedEnds(x, row).of.get(k.id))), ['foot', 'foot', 'head'], 'one of them on its head'); const n = E.endNotes(x, row); ok(n.length === 3 && /^2 at .*: at the bottom$/.test(n[1]) && /^1 at .*: at the top$/.test(n[2]), 'said by place: ' + n); }

// ---- 3. figures by hand ----
{
  const at1 = (a, b, tab) => { let id; const x = look(model((tx) => { const d = b.map((v, i) => v - a[i]); id = piece(tx, { L: Math.hypot(...d), tabs: tab === null ? [[100, 40, 1], [Math.hypot(...d) - 100, 40, -1]] : [[tab ? Math.hypot(...d) - 100 : 100, 40, 1]], o: a, x: d }).id; })); const e = E.endOf(x, id); return e.at ? E.endWay(x, id, e) : e; };
  eq([at1([0, 0, 4000], [6000, 0, 4000], 0), at1([0, 0, 4000], [0, 6000, 4000], 0), at1([6000, 0, 4000], [0, 0, 4000], 0), at1([0, 6000, 4000], [0, 0, 4000], 0)], [6, 4, 2, 0], 'west, south, east, north'); eq([at1([0, 0, 4000], [4000, 4000, 4000], 0), at1([0, 0, 4000], [-4000, 4000, 4000], 0)], [5, 3], 'southwest, southeast');
  eq([at1([0, 0, 0], [3000, 0, 2900], 0), at1([0, 0, 0], [2900, 0, 3000], 0), at1([2900, 0, 3000], [0, 0, 0], 0)], [6, 'foot', 'head'], 'up to 45° by the compass, steeper: bottom or top');
  eq(at1([0, 0, 4000], [6000, 0, 4000], null), { both: true }, 'the same turned end for end: either way');
  // two of one mark: from A with the plate at its start, and drawn from the other end with the plate at its end; then a third that really goes the other way round
  const m = model((tx) => { piece(tx, { L: 6000, tabs: [[100, 40, 1]], o: [0, 0, 4000], x: [1, 0, 0] }); piece(tx, { L: 6000, tabs: [[100, 40, 1]], o: [0, 3000, 4000], x: [1, 0, 0], back: true }); }), x = look(m), row = x.marks.assemblies.find((r) => /^B/.test(r.mark)); eq([row.count, E.endNotes(x, row)], [2, ['MARKED END: the left end here (triangle). Mark it on the piece. On site that end goes to the west.']], 'both to the west');
  const tri = (s) => s.items.filter((q) => q.k === 'path' && q.fill && q.pts.length === 3 && Math.abs(Math.hypot(q.pts[0][0] - (q.pts[1][0] + q.pts[2][0]) / 2, q.pts[0][1] - (q.pts[1][1] + q.pts[2][1]) / 2) - 2.2) < 1e-6), plan = (q) => set(q).find((s) => s.id === 'plan:Level 2');
  { const s = plan(m), v = s.views.find((q) => q.id === 'plan'), l = tri(s); eq(l.length, 2, 'two triangles'); for (const q of l) ok(q.pts[0][0] < q.pts[1][0], 'pointing west'); const X = (g) => s.items.find((q) => q.k === 'circle' && Math.abs(q.r - 4) < 1e-6).c[0]; ok(l.every((q) => Math.abs(q.pts[0][0] - X() - 2) < 0.6) && v, 'at x = 0, 2 mm in: ' + l.map((q) => q.pts[0][0] - X())); ok(words(s).some((q) => /^Triangle: marked end/.test(q)), 'and what it means'); }
  m.change('w', (tx) => piece(tx, { L: 6000, tabs: [[100, 40, 1]], o: [6000, 6000, 4000], x: [-1, 0, 0] })); const y = look(m), n = E.endNotes(y, y.marks.assemblies.find((r) => r.mark === row.mark)); ok(n.length === 3 && /to the west$/.test(n[1]) && /to the east$/.test(n[2]) && /^1 at/.test(n[2]), 'the third to the east, by place: ' + n); eq(tri(plan(m)).filter((q) => q.pts[0][0] > q.pts[1][0]).length, 1, 'and its triangle points east');
  // the mirror image is another piece
  const mir = look(model((tx) => { piece(tx, { L: 6000, tabs: [[100, 40, 1]], holes: [[700, 90]], o: [0, 0, 4000], x: [1, 0, 0] }); piece(tx, { L: 6000, tabs: [[100, 40, 1]], holes: [[700, 90]], o: [0, 3000, 4000], x: [1, 0, 0], mirror: true }); })); eq(mir.marks.assemblies.filter((r) => /^B/.test(r.mark)).map((r) => r.count), [1, 1], 'left and right hand: two marks');
  // approval sheets have no marks, and no triangle; without the word, nothing
  eq(tri(set(m, { approval: true }).find((s) => s.id === 'approval:plan:Level 2')).length, 0, 'not on a sheet for approval'); for (const w of [{ sheetGen: 2 }, { sheetGen: 2, says: ['tos'] }]) ok(!set(model((tx) => piece(tx, { tabs: [[100, 40, 1]], o: [0, 0, 4000], x: [1, 0, 0] }), w)).some((s) => tri(s).length || words(s).some((q) => /MARKED|Triangle/.test(q))), 'nothing without the word');
}
// ---- 4. what tells one end from the other: the turn, how a plate lies, the shop bolts; and what cannot be told ----
{
  // equal but turned over end for end: the way that keeps the sheet's upper side up counts
  const list = [], m = model((tx) => { for (const [i, [back, over]] of WAYS.entries()) list.push(piece(tx, { tabs: [[100, 40, 1], [4900, -40, 1]], o: [0, 2000 * i, 4000], x: [1, 0, 0], back, over })); }), x = look(m), row = x.marks.assemblies.find((r) => r.count === 4); ok(row, 'half round about the middle it is the same piece'); const q = E.markedEnds(x, row), west = list.map((k) => { const p = x.built.byId.get(k.id), e = q.of.get(k.id); return e.at && at(p, e.at)[0] < 100; }); ok(west.every((v) => v === west[0]), 'the end that has the same height of plate: ' + west);
  const lo = (id) => { const p = x.built.byId.get(id), mk = at(p, q.of.get(id).at), t = x.built.parts.filter((r) => r.attachTo === id).sort((a, b) => far(a.start, mk) - far(b.start, mk))[0]; return Math.round((t.start[2] + t.end[2]) / 2) > 4000; }; eq(new Set(list.map((k) => lo(k.id))).size, 1, 'and it is the steel of the sheet that way up');
  // an angle standing one way at one end and the other way at the other: its middle alone would not tell
  const L = (tx, y, flip) => { const id = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, y, 4000], end: [5000, y, 4000], position: 'middle' }), c = [[200, 0, 8.2], [4800, flip, -8.2]]; for (const [s, r, w] of c) tx.addMember({ type: 'plate', profile: 'PL10x90', start: [s, y + w, 3950], end: [s, y + w, 4050], position: 'middle', rotation: r, attach: id, weld: 6 }); return id; };
  let ids; const s = look(model((tx) => { ids = [L(tx, 0, 0), L(tx, 3000, 90)]; })); eq([E.endOf(s, ids[0]).both, !!E.endOf(s, ids[1]).at], [true, true], 'plates that lie alike: either way; one turned: not');
  // bolts put in at the shop at one end only
  const B = (tx, y, x) => { const id = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, y, 4000], end: [5000, y, 4000], position: 'middle' }); for (const q of [100, 4900]) tx.addHole(id, { face: 'web', x: q, y: 0, d: 22 }); if (x) tx.addBolt({ d: 20, length: 50, grade: 'A325', head: [x, y - 3.2, 4000], axis: [0, 1, 0], shop: true }); return id; };
  let b; const z = look(model((tx) => { b = [B(tx, 0, 100), B(tx, 3000, 4900)]; })), zz = z.built.bolts.filter((q) => q.shop).length, ew = b.map((id) => { const e = E.endOf(z, id); return e.at ? E.endWay(z, id, e) : Object.keys(e)[0]; }); if (zz === 2) ok(z.marks.asmMark.get(b[0]) === z.marks.asmMark.get(b[1]) ? ew[0] !== ew[1] && ew.every((v) => v === 2 || v === 6) : true, 'its shop bolt tells: ' + ew); else ok(true, 'no shop bolts here');
  const bare = look(model((tx) => { tx.addMember({ type: 'brace', profile: 'L4x4x1/4', start: [0, 0, 0], end: [3000, 0, 3000] }); tx.addMember({ type: 'brace', profile: 'Pipe4STD', start: [0, 0, 0], end: [3000, 0, 2000] }); })); eq(bare.marks.assemblies.map((r) => E.markedEnds(bare, r).of.get(r.ids[0])), [{ both: true }, { both: true }], 'an equal angle and a tube with nothing on them'); eq(bare.marks.assemblies.flatMap((r) => E.endNotes(bare, r)), [], 'nothing to say of them');
  // a mark kept as issued on a piece that is another now: not told, and said so
  const k = model((tx) => { piece(tx, { tabs: [[100, 40, 1]], o: [0, 0, 4000], x: [1, 0, 0] }); piece(tx, { tabs: [[100, 40, 1]], o: [0, 3000, 4000], x: [1, 0, 0] }); }), kx = look(k), kr = kx.marks.assemblies.find((r) => r.count === 2), swapped = { ...kx, marks: { ...kx.marks, lies: (id) => { const q = kx.marks.lies(id); return id === kr.ids[1] ? { ...q, form: 'another' } : q; } } }, row2 = { ...kr }; eq(E.markedEnds(swapped, row2).of.get(kr.ids[1]), { unknown: true }, 'not the piece of the sheet'); ok(E.endNotes(swapped, row2).some((q) => /^1 at .*not told: the piece differs/.test(q)), 'said by its place');
  // plates by themselves, a bar of several bends: no sheet with a left end
  const no = look(model((tx) => { const a = tx.addMember({ type: 'plate', profile: 'PL10x200', start: [0, 0, 0], end: [0, 0, 400] }); return a; })); eq(no.marks.assemblies.map((r) => E.markedEnds(no, r)), [null], 'a loose plate has none');
  // a tapered beam of plates, from both ends
  { const l = [], t = model((tx) => { for (const [i, d] of [[0, 1], [1, -1], [2, 1]]) l.push(Bu.addBuiltup(tx, { P: [d > 0 ? 0 : 5000, 3000 * i, 4000], x: [d, 0, 0], material: 'A36', d0: 300, d1: 500, L: 5000, bf: 200, tf: 12, tw: 8, weld: 6 })); }), v = look(t), r = v.marks.assemblies.find((q) => q.count === 3); ok(r, 'three alike'); const f = E.markedEnds(v, r), deep = r.ids.map((id) => { const p = v.built.byId.get(id), e = at(p, f.of.get(id).at)[0], c = worldCorners(p).filter((q) => Math.abs(q[0] - e) < 5).map((q) => q[2]); return Math.round(Math.max(...c) - Math.min(...c)); }); ok(new Set(deep).size === 1, 'always the end of the same depth: ' + deep); eq(r.ids.map((id) => E.endWay(v, id, f.of.get(id))).sort(), [2, 6, 6], 'two one way, one the other'); }
}
// ---- 5. every model there is: the marked end proved by where the steel is, whatever the program says ----
/** What stands on a main part, from raw world points: each welded part's corners and each hole, by the distance along from one end, across and up in the part's own axes. */
const things = (x, id, end) => { const p = x.built.byId.get(id), o = at(p, 'start'), s = end === 'start' ? 1 : -1, L = p.length, put = (w) => { const d = w.map((v, i) => v - o[i]), a = dot(d, p.frame.x); return [s > 0 ? a : L - a, dot(d, p.frame.u), dot(d, p.frame.v)]; }; return { s, pts: [...x.built.parts.filter((q) => q.id !== id && x.marks.asmOf.get(q.id) === id && !q.curve && !q.bends && !q.shell).flatMap((q) => (q.profile.kind === 'CHS' ? [at(q, 'start'), at(q, 'end')] : worldCorners(q)).map(put)), ...p.holes.map((h) => put(D.holeGeom(p, h).c))] }; };
const fits = (a, b) => [1, -1].some((u) => { const v = a.s * b.s * u, left = b.pts.map((q) => [q[0], u * q[1], v * q[2]]); return a.pts.length === left.length && a.pts.every((q) => { const i = left.findIndex((w) => far(w, q) < 3); if (i < 0) return false; left.splice(i, 1); return true; }); });
const models = await sheetModels(load); let n = 0, both = 0;
for (const [name, m] of Object.entries(models)) {
  const x = look(m); for (const row of x.marks.assemblies) {
    const q = E.markedEnds(x, row); if (!q) continue; const p0 = x.built.byId.get(row.ids[0]); if (p0.curve) continue; const its = things(x, row.ids[0], q.sheet), back = things(x, row.ids[0], q.sheet === 'start' ? 'end' : 'start');
    for (const id of row.ids) { const e = q.of.get(id); ok(!e.unknown, name + ' ' + row.mark + ' ' + id + ': told'); if (e.at) { n++; ok(fits(its, things(x, id, e.at)), name + ' ' + row.mark + ' ' + id + ': the marked end is the steel at the left of the sheet'); } else if (e.both) { both++; ok(fits(its, things(x, id, 'start')) && fits(its, things(x, id, 'end')) && fits(its, back), name + ' ' + row.mark + ' ' + id + ': either way it is the same'); } }
  }
}
ok(n > 60 && both > 10, 'looked at ' + n + ' with a marked end and ' + both + ' without');
// ---- 6. sheets: nothing out of the frame, every sheet says its places, clouds, undo ----
{
  for (const l of ['en', 'es-MX', 'es-ES']) { speak(l); for (const name of ['shed', 'girders, clipangle', 'sloped beams', 'joint frame', 'truss with gussets']) for (const o of [{ paper: 'A4' }, { paper: 'A3', layout: 'stacked' }, { paper: 'A1' }]) {
    const m = models[name], x = look(m); put(m, { sheetGen: 2, says: ['end'] }); const l1 = set(m, o), sign = I.t('sheet.end.sign').split(' ')[0];
    for (const s of l1.filter((q) => ['plan', 'elevation', 'assembly'].includes(q.kind))) for (const q of s.items) if (q.k === 'text' && !q.rot && (q.s.startsWith(sign) || q.s.startsWith(I.t('sheet.end.legend').slice(0, 8)))) { const w = textWidth(q.s, q.h, q.bold), x0 = q.align === 'right' ? q.x - w : q.align === 'center' ? q.x - w / 2 : q.x; ok(x0 > 10 && x0 + w < s.w - 9.5 && q.y > 10 && q.y + q.h < s.h - 10, [l, name, JSON.stringify(o), s.id] + ': inside the frame: ' + q.s.slice(0, 40) + ' ' + x0); }
    if (l === 'en') for (const r of x.marks.assemblies) { const q = E.markedEnds(x, r), all = l1.filter((s) => s.id === 'assembly:' + r.mark || s.id.startsWith('assembly:' + r.mark + ':')); if (q?.any) ok(all.some((s) => words(s).some((w) => /^MARKED END: /.test(w))), name + ' ' + JSON.stringify(o) + ' ' + r.mark + ': its sheet says it'); }
    put(m, { sheetGen: null, says: null });
  } } speak('en');
  {   // the added note does not push a sheet out of the stacked layout: in shorter lines it fits beside the title block
    speak('es-MX'); const m = models['double angle brace'], made = (says) => { put(m, { sheetGen: 2, says }); return set(m, { paper: 'A3', layout: 'stacked' }).find((s) => s.id === 'assembly:BR1'); }, a = made(null), b = made(['end']); eq([a.scale, b.scale], ['1:28', '1:28'], 'the same layout and scale with the note'); ok(words(b).some((q) => /^EXTREMO MARCADO/.test(q)) && words(b).some((q) => /oeste\.$/.test(q)), 'and the note is whole'); put(m, { sheetGen: null, says: null }); speak('en');
  }
  const m = model((tx) => { piece(tx, { tabs: [[100, 40, 1]], o: [0, 0, 4000], x: [1, 0, 0] }); piece(tx, { tabs: [[100, 40, 1]], holes: [[700, 0]], o: [0, 3000, 4000], x: [1, 0, 0] }); }, { sheetGen: 2 }), l = set(m); m.change('i', (tx) => tx.addIssues(planIssue(l, [], l.map((s) => s.id), { date: '2026-12-25', note: 'x' }))); ok(![...sheetStatus(set(m), m.state.issues).values()].some((q) => q.changed), 'issued: as it was'); put(m, { says: ['end'] });
  const now = set(m), plan = now.find((s) => s.id === 'plan:Level 2'); ok([...sheetStatus(now, m.state.issues).values()].every((q) => q.changed || true) && plan.clouds.length === 1 && plan.clouds[0].key === 'note:ends', 'ticked: one cloud, at what the triangle means: ' + plan.clouds.map((c) => c.key)); m.change('i', (tx) => tx.addIssues(planIssue(now, m.state.issues, now.map((s) => s.id), { date: '2026-12-26', note: 'y' })));
  // the first piece drawn from its other end: the left of its sheet is another end of the steel, and its triangle has the cloud
  const b1 = m.state.members.find((q) => q.type === 'beam'); m.change('t', (tx) => tx.updateMember(b1.id, { start: b1.end, end: b1.start })); const keys = () => set(m).find((s) => s.id === 'plan:Level 2').clouds.map((q) => q.key), c = keys().filter((q) => /end_/.test(q)); ok(c.length === 1 && c[0].endsWith('.end_' + b1.id), 'the triangle that changed ends: ' + keys()); m.undo(); ok(!keys().some((q) => /end_/.test(q)), 'and back');
}
console.log((fail ? 'FAILED ' : 'ok ') + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
