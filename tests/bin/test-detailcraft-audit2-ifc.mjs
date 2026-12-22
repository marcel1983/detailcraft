#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-audit2-ifc.mjs — the IFC file out and in: it never hangs, nothing is lost without a word, ids that stay; the marks of
 * bars read from a file; the KISS job number; a bent plate of an own profile saved and opened. DOM-free, invented models only.
 *   node bin/test-detailcraft-audit2-ifc.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), Mk = await load('marks.js'), Rc = await load('rc-detail.js'), Ifc = await load('ifc.js'), Ki = await load('kiss.js'), { build } = await load('build.js');
const { importIfc, reportLines } = await load('ifc-import.js'), W = await load('ifc/api.js'), api = new W.IfcAPI();
await api.Init();
let pass = 0, fail = 0;
const ok = (c, m, got) => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (got === undefined ? '' : ': ' + JSON.stringify(got))); } };

function make(fn, name = 'A') {
  const m = new Md.Model(Md.starterState(name));
  m.change('M', fn);
  return m;
}
const marksOf = (s, b) => Object.assign(Mk.markParts(b), { footingMark: new Map() });
function out(m) {
  const b = Object.assign(build(m.state), { rc: Rc.rcBuild(m.state) });
  return Ifc.writeIfc(m.state, b, marksOf(m.state, b), b.rc.schedule, { now: new Date('2026-01-01T00:00:00Z') });
}
const back = async (text) => { const r = await importIfc(W, api, new TextEncoder().encode(text)); return { ...r, warn: r.report.warnings.join('|'), why: r.report.notConverted.map((x) => x.n + ' ' + x.why).join('|') }; };
const beam = (tx, o = {}) => tx.addMember({ type: 'beam', profile: 'W12x26', position: 'middle', start: [0, 0, 0], end: [3000, 0, 0], ...o });
const holes = (r, i = 0) => r.state.members[i].holes.map((h) => [h.face, h.x, h.y, h.d, h.wall || 0].join(' ')).sort().join('|');
/** The text with more lines before its end; add(line) → its #id. */
function plus(text, fn) {
  let n = Math.max(...[...text.matchAll(/^#(\d+)=/gm)].map((m) => Number(m[1])));
  const lines = [], add = (s) => { lines.push('#' + ++n + '=' + s + ';'); return '#' + n; };
  const t = fn(add, text) || text;
  return t.replace(/ENDSEC;\nEND-ISO/, lines.join('\n') + '\nENDSEC;\nEND-ISO');
}

// names that are taken end somewhere
{
  const many = make((tx) => { for (let i = 0; i < 400; i++) beam(tx, { start: [0, i * 500, 0], end: [3000, i * 500, 0] }); });
  let k = 0;
  const t0 = Date.now(), r2 = await back(out(many).replace(/'W12x26',(#\d+),[\d.]+,/g, (s, p) => "'A long profile name of thirty-six chars'," + p + ',' + (170 + ++k) + '.,'));
  ok(new Set(r2.state.profiles.map((p) => p.name.toUpperCase())).size === 400 && Date.now() - t0 < 20000, '400 sizes under one name: 400 names, at once', [r2.state.profiles.length, Date.now() - t0]);
}
// holes: sizes to the hundredth, openings with no depth, round tubes
{
  const L = make((tx) => { const id = beam(tx, { profile: 'L6x4x1/2' }); tx.addHole(id, { face: 'web', x: 400, y: 20, d: 20.6375 }); tx.addHole(id, { face: 'bottom', x: 700, y: 10, d: 22 }); });
  const text = out(L), r = await back(text);
  ok(holes(r) === 'bottom 700 10 22 0|web 400 20 20.64 0', "an angle's holes keep their place, and 13/16 in its size", holes(r));
  // the file an earlier version wrote: those openings at the part's origin with no depth
  const old = text.replace(/(IFCEXTRUDEDAREASOLID\(#\d+,#\d+,#\d+),14\.7\);/g, '$1,0.);');
  const o = await back(old);
  ok(old !== text && o.state.members.length === 1 && !o.state.members[0].holes.length && /^2 an opening with no depth/.test(o.why), 'an opening with no depth is listed, not made a hole', [holes(o), o.why]);
  let said = '';
  try { const b = build(L.state); b.parts[0].holes[0].x = NaN; Ifc.writeIfc(L.state, b, marksOf(L.state, b), null, {}); } catch (e) { said = e.message; }
  ok(/a size of b1 is not a number/.test(said), 'a size that is not a number stops the export and names the part', said);
  const through = async (profile, hole, len) => { const t = out(make((tx) => tx.addHole(beam(tx, { profile }), hole))); const s = [...t.matchAll(/=IFCEXTRUDEDAREASOLID\(#\d+,#\d+,#\d+,([\d.]+)\);/g)].pop(); return holes(await back(len ? t.replace(s[0], s[0].replace(s[1] + ')', len + '.)')) : t)); };
  const top = { face: 'top', x: 500, y: 0, d: 22 };
  // the opening starts 1 mm off one face: run on past the other
  for (const p of ['Pipe4STD']) ok(await through(p, { ...top, face: 'bottom' }, 400) === 'bottom 500 0 22 0|top 500 0 22 0', p + ': through both, both', await through(p, { ...top, face: 'bottom' }, 400));
  ok(await through('Pipe4STD', top) === 'top 500 0 22 0', 'a round tube, one wall: one hole');
  // one side wall alone: the opening of a hole across it, moved out to one wall and made short
  const across = out(make((tx) => tx.addHole(beam(tx, { profile: 'Pipe4STD' }), { face: 'web', x: 500, y: 0, d: 22 }))), side = await back(across.replace(/(IFCEXTRUDEDAREASOLID\(#\d+,#\d+,#\d+),116\.3\);/, '$1,10.);'));
  ok(!side.state.members[0].holes.length && /one side wall of a round tube/.test(side.why), 'one side wall alone is listed', [holes(side), side.why]);
  ok(await through('Pipe4STD', { face: 'web', x: 500, y: 0, d: 22 }) === 'web 500 0 22 0', 'both side walls: one hole across');
}
// a cut that is read beside one that is not: what the report says
{
  const cut = make((tx) => tx.addCut(beam(tx), { kind: 'skew', end: 'end', web: 30, flange: 0, back: 0 })), text = out(cut);
  ok(!(await back(text)).warn, 'a cut end comes back with nothing to tell', (await back(text)).warn);
  const two = plus(text, (add, t) => {
    const [, first] = t.match(/(#\d+)=IFCBOOLEANCLIPPINGRESULT/), box = add('IFCBLOCK($,1.,1.,1.)');
    return t.replace(new RegExp("('Clipping',\\()" + first + '\\)'), '$1' + add('IFCBOOLEANCLIPPINGRESULT(.DIFFERENCE.,' + first + ',' + box + ')') + ')');
  });
  const r = await back(two);
  ok(r.state.members[0].cuts.length === 1 && /only some could be read: 1\./.test(r.warn) && !/without the clipping/.test(r.warn), 'the one read is in, and the report does not say it was left out', [r.state.members[0].cuts, r.warn]);
}
// one element, several bolts or bars
{
  const text = out(make((tx) => tx.addBolt({ d: 19.05, length: 50, grade: 'A325', head: [0, 0, 0], axis: [0, 0, 1] })));
  ok((await back(text)).state.bolts[0].d === 19.05, 'a 3/4 in bolt keeps its size');
  const more = (places) => plus(text, (add, t) => {
    const [all, prof] = t.match(/#\d+=IFCCIRCLEPROFILEDEF[^;]*;\n#\d+=IFCCARTESIANPOINT[^;]*;|(#\d+)=IFCCIRCLEPROFILEDEF/), p = prof || all.match(/#\d+/)[0], solid = t.match(new RegExp('(#\\d+)=IFCEXTRUDEDAREASOLID\\(' + p + ',#\\d+,(#\\d+),50\\.\\)'));
    const extra = places.map(([x, y, z, h]) => add('IFCEXTRUDEDAREASOLID(' + p + ',' + add('IFCAXIS2PLACEMENT3D(' + add(`IFCCARTESIANPOINT((${x}.,${y}.,${z}.))`) + ',$,$)') + ',' + solid[2] + ',' + h + '.)'));
    return t.replace(",'SweptSolid',(" + solid[1] + '))', ",'SweptSolid',(" + [solid[1], ...extra].join(',') + '))');
  });
  const four = await back(more([[75, 0, 0, 50], [0, 75, 0, 50], [75, 75, 0, 50]])), one = await back(more([[0, 0, -12, 12]]));
  ok(four.state.bolts.map((b) => b.head.map(Math.abs).join()).sort().join('|') === '0,0,0|0,75,0|75,0,0|75,75,0' && reportLines(four.report).some((l) => /fasteners: 4\./.test(l)), 'four rods in one fastener: four bolts', four.state.bolts);
  ok(one.state.bolts.length === 1 && one.state.bolts[0].length === 50, 'a bolt drawn with its head is one', one.state.bolts);

  const bars = out(make((tx) => tx.addLoose([0, 100, 200].map((y) => ({ bar: 'H16', db: 16, rc: 0, mark: 'P1', pts: [[0, y, 0], [3000, y, 0]] })))));
  const disks = [...bars.matchAll(/(#\d+)=IFCSWEPTDISKSOLID/g)].map((x) => x[1]);
  const r = await back(bars.replace("'AdvancedSweptSolid',(" + disks[0] + ')', "'AdvancedSweptSolid',(" + disks.join(',') + ')'));
  ok(r.state.rc.loose.length === 5 && new Set(r.state.rc.loose.map((b) => b.pts[0][1])).size === 3, 'three bars in one element are three (and the other two)', r.state.rc.loose.length);
}
// bars with the same legs and other bends
{
  const loose = (...list) => { const m = make((tx) => tx.addLoose(list.map((pts) => ({ bar: 'H16', db: 16, rc: 0, mark: '', pts })))); return Rc.rcBuild(m.state).schedule.rows; };
  const s = Math.SQRT1_2 * 300;
  const Z = [[0, 0, 0], [300, 0, 0], [300 + s, s, 0], [600 + s, s, 0]], U = [[0, 0, 0], [300, 0, 0], [300 + s, s, 0], [300 + s, s + 300, 0]], T = [[0, 0, 0], [300, 0, 0], [300 + s, s, 0], [300 + s, s, 300]];
  const moved = Z.map((p) => [p[1] + 50, -p[0], p[2] + 700]);
  const rows = loose(Z, U, T, moved);
  ok(rows.length === 3 && rows.map((r) => r.count).join() === '2,1,1' && new Set(rows.map((r) => r.mark)).size === 3, 'one mark for each way of bending', rows.map((r) => [r.mark, r.count, r.roles]));
  ok(/: 45° \/ −45°$/.test(rows[0].roles[0]) && /: 45° \/ 45°$/.test(rows[1].roles[0]), 'and the list says the angles', rows.map((r) => r.roles));
}
// ids
{
  const part = (q) => out(q).match(/=IFCBEAM\('([^']+)'/)[1], one = make((tx) => beam(tx)), two = make((tx) => beam(tx));
  ok(part(one) !== part(two), 'two models of one name do not share ids');
  const again = new Md.Model(Md.readModel(one.toJSON()).state);
  again.change('N', (tx) => tx.setName('Another name'));
  ok(part(again) === part(one), 'saved, opened and named again: the same ids');
  const file = JSON.parse(one.toJSON());
  delete file.uid;
  const older = new Md.Model(Md.readModel(JSON.stringify(file)).state);
  ok(older.state.uid === undefined && part(older) === Ifc.guidFor('A|part' + older.state.members[0].id), 'a file from before keeps the ids its name gave', older.state.uid);
}
// grid lines
{
  const grid = (x, y) => { const m = make((tx) => { beam(tx); tx.setGrids({ x, y }); }); return m; }, line = (k) => Array.from({ length: k }, (_, i) => ({ label: String(i + 1), at: i * 1000 }));
  ok(Ifc.gridsLeftOut(grid(line(3), []).state) === 3 && Ifc.gridsLeftOut(grid(line(3), line(2)).state) === 0, 'grid lines one way only are counted as left out');
  const g = await back(out(grid(line(70), line(2))));
  ok(g.state.grids.x.length === 60 && /Grid lines left out: 10\./.test(g.warn), 'the lines over what a model holds are told', g.warn);
}
// the KISS job number
{
  const job = (name) => { const m = make((tx) => beam(tx), name), b = build(m.state); return Ki.kissFile(m.state, b, marksOf(m.state, b), {}).lines[1].split(',')[1]; };
  ok(job('Sín títu') === 'SINTITU' && job('Peña Ø') === 'PENAO', 'letters lose their accents, not themselves', [job('Sín títu'), job('Peña Ø')]);
}
// a bent plate of the model's own profile
{
  const m = make((tx) => { tx.addProfile({ name: 'FB12x150', kind: 'FLAT', b: 150, t: 12 }); tx.addMember({ type: 'plate', profile: 'FB12x150', start: [0, 0, 0], end: [600, 0, 0], bends: [{ at: 300, angle: 90 }] }); });
  ok(m.state.members[0].bends?.length === 1, 'made bent');
  ok(Md.readModel(m.toJSON()).state.members[0].bends?.length === 1, 'saved and opened bent');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
