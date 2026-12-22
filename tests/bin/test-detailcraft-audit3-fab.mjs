#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-audit3-fab.mjs — kept marks with any prefix a scheme allows, flat plates with angled ends, plate outlines in NC files, rolled
 * beams alike but for where their arc's middle is, bolts shared by two joints that ask for different ones, ids of stair bolts, sloped copes.
 * Invented examples only.
 *   node bin/test-detailcraft-audit3-fab.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), K = await load('kept-marks.js'), Nc = await load('nc1.js'), Sh = await load('shop.js'), { straight } = await load('curve.js');
const { writeIfc } = await load('ifc.js'), { plateDxf } = await load('cutfile.js'), { pastCope } = await load('cope.js'), { BUILTIN_TEMPLATES } = await load('project-template.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
const model = (fn) => { const m = new Md.Model(Md.starterState('Example')), id = {}; m.change('make', (tx) => fn(tx, id)); return { m, id }; };
const beam = (tx, L, y = 0, o = {}) => tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, y, 0], end: [L, y, 0], ...o });
const texts = (s) => s.items.filter((i) => i.k === 'text').map((i) => i.s);

// 186: issued marks stay with the prefixes of the Latin America template, also once saved and opened
{
  const { m, id } = model((tx, id) => { tx.setNumbering({ scheme: BUILTIN_TEMPLATES['latam-steel-building'].numbering.scheme }); id.a = beam(tx, 6000); id.b = beam(tx, 5000, 2000); });
  const marks = (x) => Mk.markParts(build(x.state), { kept: x.state.keptMarks || [], scheme: x.state.numbering.scheme }), of = (k) => [id.a, id.b].map((i) => k.partMark.get(i) + ' ' + k.asmMark.get(i)).join();
  ok(of(marks(m)) === 'v-01 V-01,v-02 V-02', 'numbered: ' + of(marks(m)));
  m.change('issue', (tx) => tx.keepMarks(K.keptFrom(marks(m), [])));
  ok(m.state.keptMarks?.length === 4, 'two part marks and two assembly marks kept: ' + m.state.keptMarks?.length);
  m.change('more', (tx) => { id.c = beam(tx, 7000, 4000); });
  ok(of(marks(m)) === 'v-01 V-01,v-02 V-02' && marks(m).partMark.get(id.c) === 'v-03', 'a longer beam takes the next number: ' + of(marks(m)));
  ok(of(marks(new Md.Model(JSON.parse(JSON.stringify(m.state))))) === 'v-01 V-01,v-02 V-02', 'and so in the opened file');
  m.change('longer', (tx) => tx.updateMember(id.b, { end: [5200, 2000, 0] }));
  ok(marks(m).partMark.get(id.b) === 'v-02', 'a changed piece is a revision of its drawing');
  const rec = (mark) => K.cleanKept({ id: 'part:' + mark, m: mark, p: 1, s: '0123456789ABCDEF', ids: [] });
  ok(['b1', '2-b1', 'v-01', '3-PL-0012', 'A.b_-c7'].every(rec) && !rec('v-') && !rec('-1') && !rec('b 1') && !rec('<b>1'), 'every prefix a scheme takes, and nothing else');
}

// 192: prefixes B and B1: the 11th beam is B11, so the first brace is not
{
  const { m, id } = model((tx, id) => { tx.setNumbering({ scheme: { part: { beam: 'B', brace: 'B1' } } }); for (let i = 0; i < 11; i++) beam(tx, 6000 - i * 100, i * 1000); id.br = tx.addMember({ type: 'brace', profile: 'L4x4x3/8', start: [0, -3000, 0], end: [2000, -3000, 0] }); });
  const k = Mk.markParts(build(m.state), { scheme: m.state.numbering.scheme }), all = k.parts.map((p) => p.mark);
  ok(all.length === 12 && new Set(all).size === 12 && all.includes('B11') && k.partMark.get(id.br) === 'B12', 'twelve pieces, twelve marks: ' + all.join());
  m.change('issue', (tx) => { tx.keepMarks(K.keptFrom(k, [])); beam(tx, 9000, 20000); });
  const k2 = Mk.markParts(build(m.state), { scheme: m.state.numbering.scheme, kept: m.state.keptMarks });
  ok(k2.partMark.get(id.br) === 'B12' && new Set(k2.parts.map((p) => p.mark)).size === 13, 'the brace keeps its mark, though its prefix ends in a digit: ' + k2.partMark.get(id.br));
}

// 187: PL10x100, 1000 long
{
  const plate = (cut, type = 'plate') => { const { m, id } = model((tx, id) => { id.p = tx.addMember({ type, profile: 'PL10x100', start: [0, 0, 0], end: [1000, 0, 0] }); tx.addCut(id.p, { kind: 'skew', end: 'end', web: 0, flange: 0, back: 0, ...cut }); }); return build(m.state).byId.get(id.p); };
  // the drawn outline's x at the right end in model mm (the sheet's left end is at 30)
  const ends = (part) => { const s = Sh.shopDrawing(part, { mark: 'p1' }), o = s.items.find((i) => i.k === 'path' && i.closed && i.w === 0.5 && i.pts[0][0] > 20), xs = o.pts.map((q) => (q[0] - 30) * s.scale.length); return { s, right: xs.filter((x) => x > 500).sort((a, b) => a - b), xs }; };
  for (const type of ['plate', 'brace']) {
    const a = ends(plate({ flange: 30 }, type));
    ok(a.right.length === 2, 'two corners at that end'); near(a.right[0], 942.3, 0.1, 'across the width: 1000 - 100 tan 30'); near(a.right[1], 1000, 0.1, 'and the far corner');
    ok(a.s.dims.some((d) => d.value === 1000) && a.s.dims.some((d) => d.value === 58), '1000 over all and 58 to the corner: ' + a.s.dims.map((d) => d.value));
    ok(texts(a.s).some((x) => /cut 30\.0° from square across the width, 0\.0° through the thickness/.test(x)), 'the cut in words');
  }
  const b = ends(plate({ web: 30 }));
  ok(b.right.length === 2 && b.right.every((x) => Math.abs(x - 1000) < 0.1), 'through the thickness: the face is square, no slope across it: ' + b.right);
  ok(texts(b.s).some((x) => /0\.0° from square across the width, 30\.0° through the thickness/.test(x) && /\b6\b/.test(x)), '10 tan 30 = 5.8 mm on one face, said: ' + texts(b.s).filter((x) => /thickness/.test(x)));
  ok(b.s.items.some((i) => i.k === 'path' && i.pts.length === 2 && i.pts.every((q) => Math.abs((q[0] - 30) * b.s.scale.length - 994.23) < 0.1)), 'and the edge cut back is drawn at 1000 - 5.8');
  const dxf = (part) => { const l = plateDxf(part, 'p1').split('\r\n').map((x) => x.trim()), out = []; l.forEach((x, i) => { if (x === 'VERTEX') out.push([Number(l[i + 4]), Number(l[i + 6])]); }); return { v: out, txt: l.join(' ') }; };
  const d = dxf(plate({ flange: 30 })), xs = d.v.map((q) => q[0]).sort((p, q) => p - q);
  ok(d.v.length === 4 && xs[1] === 0 && Math.abs(xs[2] - 942.265) < 0.01 && Math.abs(xs[3] - 1000) < 0.01 && !/PREP/.test(d.txt), 'the DXF has the slanted end: ' + xs);
  ok(/PREP/.test(dxf(plate({ web: 30 })).txt) && /30\.0 deg through the thickness/.test(dxf(plate({ web: 30 })).txt), 'and a note for the bevel it cannot show');
  // a stair's flat stringer: 250 wide, cut a and b from square: 250 tan a and 250 tan b between the corners
  const { m } = model((tx) => tx.addStair({ gen: 1, x: 0, y: 0, z: 0, rise: 3000, stringer: 'PL12x250', endCuts: 'floor' })), st = build(m.state).parts.find((p) => p.type === 'stringer'), e = ends(st), c = st.endCuts;
  const left = e.xs.filter((x) => x < 1000).sort((p, q) => p - q);
  ok(Math.abs(c.start.ku) > 0.5 && Math.abs(c.end.ku) > 0.5, 'its cuts are across the width'); near(left.at(-1) - left[0], 250 * Math.abs(c.start.ku), 1, 'the foot'); near(left[0], 0, 1, 'from its first corner');
  near(Math.max(...e.xs), st.length, 1, 'to its last'); ok(texts(e.s).filter((x) => /across the width/.test(x)).length === 2, 'both cuts said');
}

// a shaped plate's note of a cut its outline does not show stays inside the sheet's border (410 of 420), in feet and inches too
{
  const { withUnits } = await load('dim-style.js'), { textWidth } = await load('pdf.js');
  const { m, id } = model((tx, id) => { id.p = tx.addMember({ type: 'plate', profile: 'PL20x400', start: [0, 0, 0], end: [1000, 0, 0] }); for (const end of ['start', 'end']) tx.addCut(id.p, { kind: 'skew', end, web: 25, flange: 40, back: 0 }); });
  const p = { ...build(m.state).byId.get(id.p), outline: { pts: [[0, -200, 0], [1000, -200, 0], [900, 200, 0], [0, 200, 0]], inner: [] } };
  const notes = withUnits({ units: 'ftin' }, () => Sh.shopDrawing(p, { mark: 'p1' })).items.filter((i) => i.k === 'text' && /across the width/.test(i.s));
  ok(notes.length === 2 && notes.every((i) => i.x + textWidth(i.s, i.h) <= 410), 'both notes on the sheet: ' + notes.map((i) => Math.round(i.x + textWidth(i.s, i.h))));
}

// 188: two columns alike as parts, their shear tabs 600 mm apart
{
  const cols = (z1, z2, flip = false) => model((tx, id) => {
    id.c = [0, 1].map((i) => tx.addMember({ type: 'column', profile: 'W12x50', start: [0, i * 4000, flip && i ? 5000 : 0], end: [0, i * 4000, flip && i ? 0 : 5000] }));
    [z1, z2].forEach((z, i) => { const b = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, i * 4000, z], end: [4000, i * 4000, z] }); tx.addConnection({ type: 'sheartab', beam: b, end: 'start', column: id.c[i] }); });
  });
  const run = async (x) => {
    const built = build(x.m.state), marks = Mk.markParts(built), said = [], files = [];
    const { mountExports } = await load('export-ui.js');
    globalThis.window = { ccSendToMachine: async (o) => { files.push(...o.files); return { ok: true }; }, cadcraftDesktop: { machines: {} } };
    await mountExports({ built, marks, model: x.m, settings: { nest: {} }, print: (s) => said.push(s), safeName: () => 'x', nestResult: () => null }).sendNc();
    return { built, marks, said: said.join(' '), txt: new TextDecoder().decode(files.find((f) => f.name === 'c1.nc1').bytes) };
  };
  const a = await run(cols(3000, 3600)), c1 = a.marks.parts.find((p) => p.mark === 'c1');
  ok(c1.count === 2, 'one part mark for both'); ok(!/^KO/m.test(a.txt) && /^SI/m.test(a.txt), 'no outline that is right for one of them only');
  ok(/different places: c1\./.test(a.said), 'and it is said: ' + a.said);
  const b = await run(cols(3000, 3000)); ok((b.txt.match(/^KO/gm) || []).length === 1 && !/different places/.test(b.said), 'at one height: marked, and nothing to say');
  // drawn from the top down, its tab 2000 from its start: the same piece end for end
  const f = await run(cols(3000, 3000, true)); ok(f.marks.parts.find((p) => p.mark === 'c1').count === 2 && (f.txt.match(/^KO/gm) || []).length === 1, 'one of them drawn the other way round: still one place');
}

// 189: rolled beams with the end plate at opposite ends, a hole at 1000 from the start of each
{
  const pair = (rise) => {
    const { m, id } = model((tx, id) => ['start', 'end'].forEach((end, i) => {
      const y = i * 5000, b = tx.addMember({ type: 'beam', profile: 'W12x26', start: [0, y, 3000], end: [6000, y, 3000], curve: { rise, axis: 'weak' } }), c = tx.addMember({ type: 'column', profile: 'W12x65', start: [i ? 6000 : 0, y, 0], end: [i ? 6000 : 0, y, 6000] });
      tx.addConnection({ type: 'endplate', beam: b, end, column: c }); tx.addHole(b, { face: 'web', x: 1000, y: 0, d: 22 }); id[end] = b;
    }));
    const b = build(m.state), k = Mk.markParts(b), hole = (i) => straight(b.byId.get(i)).holes.find((h) => !h.conn).x;
    return { back: 6000 - b.byId.get(id.start).length, apart: Math.abs(hole(id.start) - hole(id.end)), same: k.partMark.get(id.start) === k.partMark.get(id.end), dev: Math.abs(b.byId.get(id.start).curve.dev - b.byId.get(id.end).curve.dev) };
  };
  // R = (3000² + 1200²) / 2400 = 4350; along the arc from the start: R (asin((1000 - x0) / R) + asin(x0 / R)), x0 = 3000 and 3000 less the setback
  const a = pair(1200), at = (x0) => 4350 * (Math.asin((1000 - x0) / 4350) + Math.asin(x0 / 4350));
  near(at(3000), 1232.25, 0.01, 'by hand'); near(a.apart, at(3000) - at(3000 - a.back), 0.01, 'on the straight bar the holes are apart'); ok(a.apart > 40, 'by 40 mm: ' + a.apart); near(a.dev, 0, 0.01, 'of bars as long as each other');
  ok(!a.same, 'two marks'); ok(!pair(600).same, 'and for a rise of 600, 8.1 mm apart');
}

// the same for a rolled round tube's holes, and for what is welded to a rolled beam (forms compared directly: one part cut 175 short at its start, one at its end)
{
  const Pr = await load('profiles.js'), { partCurve } = await load('curve.js'), { frame } = await load('geom.js');
  const part = (id, profile, back, y, x) => ({ id, type: 'beam', profile: Pr.getProfile(profile), profileName: profile, material: 'A992', frame: { ...frame([0, y, 0], [5825, y, 0], 0), len: 5825 }, voff: 0, length: 5825, weight: 100, holes: x ? [{ face: 'web', x, y: 0, d: 22 }] : [], cuts: [], endCuts: null, curve: partCurve({ rise: 1200, axis: 'weak' }, 6000, back, 5825), start: [0, y, 0], end: [5825, y, 0] });
  const mark = (parts) => Mk.markParts({ parts, byId: new Map(parts.map((p) => [p.id, p])) });
  const tubes = (x2) => mark([part('a', 'HSS4.000x0.250', 175, 0, 1000), part('b', 'HSS4.000x0.250', 0, 5000, x2)]).parts.length;
  ok(tubes(1000) === 2 && tubes(4825) === 1, 'a tube with its hole at 1000 from the other end is the same piece, at 1000 from this one it is not');
  const rib = (id, main, x, y) => ({ id, type: 'plate', profile: Pr.getProfile('PL10x100'), profileName: 'PL10x100', material: 'A36', frame: { ...frame([x, y, -50], [x, y, 50], 0), len: 100 }, voff: 0, length: 100, weight: 1, holes: [], cuts: [], endCuts: null, start: [x, y, -50], end: [x, y, 50], attachTo: main });
  const asm = (x2) => { const k = mark([part('a', 'W12x26', 175, 0), part('b', 'W12x26', 0, 5000), rib('r1', 'a', 1000, 0), rib('r2', 'b', x2, 5000)]); return [k.partMark.get('a') === k.partMark.get('b'), k.asmMark.get('a') === k.asmMark.get('b')].join(); };
  ok(asm(4825) === 'true,true', 'the plate at the mirrored place: one assembly: ' + asm(4825));
  ok(asm(1000) === 'true,false', 'one bar, but its plate 41 mm further along: two assemblies: ' + asm(1000));
  // nearly a half circle (rise 2999 of 3000): 5 and 60 past the end there is no arc to measure on, and the plates are still 55 apart
  const round = (id, y) => ({ ...part(id, 'W12x26', 0, y), length: 6000, curve: partCurve({ rise: 2999, axis: 'weak' }, 6000, 0, 6000) });
  ok(mark([round('a', 0), round('b', 5000), rib('r1', 'a', -5, 0), rib('r2', 'b', -60, 5000)]).assemblies.length === 2, 'plates past the end of the arc: two assemblies');
}

// 190, 191: two beams on one girder web, 3 rows of clip angle bolts: 6 through the web
{
  const two = (p1, p2) => { const { m, id } = model((tx, id) => { id.g = tx.addMember({ type: 'beam', profile: 'W21x44', start: [0, 0, 4000], end: [6000, 0, 4000], position: 'top' }); id.j = [1, -1].map((s, i) => { const b = tx.addMember({ type: 'beam', profile: 'W16x26', start: [3000, 0, 4000], end: [3000, 4000 * s, 4000], position: 'top' }); return tx.addConnection({ type: 'clipangle', beam: b, end: 'start', column: id.g, params: { rows: 3, ...(i ? p2 : p1) } }); }); }); return { m, id, b: build(m.state) }; };
  const about = (x, re) => x.b.problems.filter((p) => re.test(p.text));
  for (const [g1, g2] of [['A325', 'A490'], ['A490', 'A325']]) {
    const x = two({ grade: g1 }, { grade: g2 }), said = about(x, /two grades/);
    ok(x.b.bolts.filter((q) => q.also).length === 6 && said.length === 1 && said[0].ref === x.id.j[0] && said[0].text.includes(g1 + ' here and ' + g2 + ' there'), 'told once: ' + said.map((p) => p.text));
  }
  for (const [h1, h2] of [[22, 26], [26, 22]]) {
    const x = two({ hole: h1 }, { hole: h2 }), web = x.b.byId.get(x.id.g).holes, said = about(x, /two sizes/);
    ok(web.length === 6 && web.every((h) => h.d === 22), 'six holes, not twelve, the smaller either way: ' + web.map((h) => h.d));
    ok(said.length === 1 && said[0].text.includes(h1 + ' mm here and ' + h2 + ' mm there'), 'told once: ' + said.map((p) => p.text));
    const cache = {}; build(x.m.state, { cache }); ok(JSON.stringify(build(x.m.state, { cache }).problems) === JSON.stringify(x.b.problems), 'and again while the girder is kept');
  }
  ok(!about(two({}, {}), /two (sizes|grades)/).length, 'alike: nothing');
}

// 193: a stair's bolts keep their ids when another stair goes
{
  const { m, id } = model((tx, id) => { id.s = [0, 9000].map((y) => tx.addStair({ gen: 1, x: 0, y, z: 0, rise: 3000 })); });
  const ids = (stair) => { const b = build(m.state), g = [...writeIfc(m.state, b, Mk.markParts(b), null, {}).matchAll(/IFCMECHANICALFASTENER\('([^']+)'/g)].map((x) => x[1]); return b.bolts.map((q, i) => (q.stair === stair ? g[i] : null)).filter(Boolean); };
  const was = ids(id.s[1]); m.change('out', (tx) => tx.removeStairs([id.s[0]])); const now = ids(id.s[1]);
  ok(was.length > 0 && now.length === was.length && now.every((g, i) => g === was[i]), 'the same ' + was.length + ' ids');
}

// 194: W16x26, flange 8.76 thick, a top cope 200 long
{
  const span = (depth, depthIn) => { const { m, id } = model((tx, id) => { id.b = beam(tx, 6000); tx.addCut(id.b, { kind: 'cope', end: 'start', side: 'top', length: 200, depth, depthIn }); }); const r = Nc.readNc1(Nc.writeNc1(build(m.state).byId.get(id.b), { order: 'o', mark: 'b1', count: 1 })); return Math.min(...r.blocks.find((x) => x.type === 'AK' && x.rows[0].face === 'o').rows.map((q) => q.nums[0])); };
  near(span(5, 40), 200, 0.01, '5 deep at the end, 40 at the corner: gone up to the corner');
  near(span(40, 5), 178.5, 0.1, '40 at the end, 5 at the corner: under the flange until 200 (40 - 8.76) / 35');
  near(span(40), 200, 0.01, 'level'); near(span(5, 8), 0, 0.01, 'within the flange all the way: it stays');
  near(pastCope({ end: 'end', side: 'top', length: 200, depth: 40, depthIn: 5 }, 6000, 6000, 8.76), 5821.5, 0.1, 'the other end the same');
  // 80 long, 40 deep at the end, 5 at the corner, the end also cut 30° across the flanges: the flange starts at 80 (40 - 8.76) / 35 = 71.4, or at the
  // slanted face where that is farther in, up to 139.7 tan 30 = 80.66; the corner between the two is on both: 139.7 (1 - 71.4 / 80.66) = 16.0 from the edge
  const { m, id } = model((tx, id) => { id.b = beam(tx, 6000); tx.addCut(id.b, { kind: 'cope', end: 'start', side: 'top', length: 80, depth: 40, depthIn: 5 }); tx.addCut(id.b, { kind: 'skew', end: 'start', web: 0, flange: 30, back: 0 }); });
  const o = Nc.readNc1(Nc.writeNc1(build(m.state).byId.get(id.b), { order: 'o', mark: 'b1', count: 1 })).blocks.find((x) => x.type === 'AK' && x.rows[0].face === 'o').rows.map((q) => q.nums).filter((q) => q[0] < 1000).sort((p, q) => p[1] - q[1]);
  near(o[1][0], 80.66, 0.05, 'the slanted face at one edge'); near(o.at(-1)[0], 71.4, 0.05, 'the cope at the other'); near(o.at(-2)[0], 71.4, 0.05, 'and the corner between them on the cope'); near(o.at(-2)[1], 16, 0.1, 'where the face crosses it');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
