#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-audit3-draw.mjs — welds in assembly marks, lettered sections, revision clouds for welds, feet and inches on the sheets,
 * a slot past a bend in IFC, a channel's web in the stacked sheet and at a cut end, loose bolts in slots and in holes too small. Invented examples only.
 *   node bin/test-detailcraft-audit3-draw.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), K = await load('kept-marks.js'), Dw = await load('drawings.js'), Sh = await load('shop.js');
const Ds = await load('dim-style.js'), R = await load('dimrows.js'), Is = await load('issues.js'), Fx = await load('clash-fix.js'), { elevationOutline } = await load('end-cut.js'), { writeIfc } = await load('ifc.js'), Ss = await load('steelstair/steelstair.js');
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);

const model = (fn) => { const m = new Md.Model(Md.starterState('Draw')); m.change('set', fn); return m; };
const look = (m, opt = {}) => { const b = build(m.state), k = markParts(b, { kept: m.state.keptMarks, ...opt }); return { b, k }; };
const sheets = (m, o = {}) => { const { b, k } = look(m); return Dw.drawingSet(m.state, b, k, { date: '2026-12-21', paper: 'A1', ...o }).sheets; };
const texts = (s) => s.items.filter((i) => i.k === 'text').map((i) => i.s);
const FT = { units: 'ftin' };
/** A beam at y with plates on its top flange: [x, weld, hole's place across, turned]. Across the flange, 200 long, standing 100 up. */
const beam = (tx, y, plates, profile = 'W12x26') => {
  const id = tx.addMember({ type: 'beam', profile, start: [0, y, 0], end: [6000, y, 0] }), out = [];
  for (const [x, weld, u = 0] of plates) {
    const p = tx.addMember({ type: 'plate', profile: 'PL10x200', position: 'middle', start: [x, y - 100, 260], end: [x, y + 100, 260], rotation: 90 });
    if (u) tx.addHole(p, { face: 'plate', x: 100 + u, y: 0, d: 22 });
    if (weld) tx.setAttach([p], id, weld); out.push(p);
  }
  return { id, plates: out };
};

// 195: 6 and 12 mm are two assemblies; turned end for end the same welds are one
{
  let A, B, C, D;
  const m = model((tx) => { A = beam(tx, 0, [[1000, 6]]); B = beam(tx, 2000, [[1000, 12]]); C = beam(tx, 4000, [[5000, 6]]); D = beam(tx, 6000, [[1000, 6], [5000, 12]]); });
  const { b, k } = look(m), mk = (q) => k.asmMark.get(q.id);
  ok(k.assemblies.length === 3 && mk(A) !== mk(B) && mk(A) === mk(C), 'welds of 6 and 12 are two marks; the 6 one turned end for end is the first', [A, B, C, D].map(mk).join());
  ok(new Set([A, B, C, D].map((q) => k.partMark.get(q.id))).size === 1 && k.partMark.get(A.plates[0]) === k.partMark.get(B.plates[0]), 'the pieces of steel keep one part mark');
  const set = sheets(m), sizes = (q) => [...new Set(set.find((s) => s.id === 'assembly:' + mk(q)).welds.map((w) => w.size))].sort().join();
  ok(sizes(A) === '6' && sizes(B) === '12', 'and each sheet has its own size', sizes(A) + ' / ' + sizes(B));
  // the plate's own sheet, one for the five
  const p = Sh.shopSet(b, k, { weld: () => 'first only' }).sheets.find((s) => s.ids.includes(A.plates[0])), all = texts(p);
  ok(p.count === 5 && all.some((s) => s.startsWith('Welds in') && s.includes('6 mm')) && all.some((s) => s.split(':')[0].includes(mk(B)) && s.includes('12 mm') && !s.includes(' 6 mm')) && !all.some((s) => s.includes('first only')), 'the plate sheet states both sizes and where', all.filter((s) => /Weld/.test(s)).join(' | '));
  const same = model((tx) => { beam(tx, 0, [[1000, 6]]); beam(tx, 2000, [[1000, 6]]); }), sk = look(same);
  ok(sk.k.assemblies.length === 1 && texts(Sh.shopSet(sk.b, sk.k, { weld: () => 'W' }).sheets.find((s) => s.profileName === 'PL10x200')).includes('Weld: W'), 'with one size the sheets are as before');
  const longer = { ...sk.b, welds: sk.b.welds.map((w, i) => ({ ...w, length: 100 + i })) };
  ok(markParts(longer).assemblies.length === 1, 'a length no sheet shows does not split a mark');
}
// a mark kept before welds counted: it was stored by the form without them
{
  let A, B, C;
  const m = model((tx) => { beam(tx, -2000, [[2000, 6]]); A = beam(tx, 0, [[1000, 12]]); B = beam(tx, 2000, [[1000, 6]]); C = beam(tx, 4000, [[1000, 6]]); });
  const { b } = look(m), bare = markParts({ ...b, welds: [] });   // as marked then: [2000] B1, the three others one mark
  const kept = K.keptFrom(bare, []), old = bare.asmMark.get(A.id);
  ok(bare.asmMark.get(C.id) === old && kept.some((q) => q.m === old), 'then: one mark for the three');
  const now = markParts(b, { kept });
  ok(now.asmMark.get(B.id) === old && now.asmMark.get(C.id) === old && now.asmMark.get(A.id) !== old && !kept.some((q) => q.m === now.asmMark.get(A.id)), 'the two of 6 keep it, the one of 12 has a number nobody had', [A, B, C].map((q) => now.asmMark.get(q.id)).join());
  for (const [id, mark] of bare.asmMark) if (![A.id, B.id, C.id].includes(id)) ok(now.asmMark.get(id) === mark, 'the others stay');
  // one of each: the piece the sheet was drawn from keeps it. A copy with other ids still finds the mark by its form
  const pair = kept.map((q) => (q.m === old ? { ...q, ids: [A.id, B.id] } : q)), two = { ...b, parts: b.parts.filter((q) => q.id !== C.id && !C.plates.includes(q.id)) };
  ok(markParts(two, { kept: pair }).asmMark.get(A.id) === old, 'one each way: the first keeps it');
  const strange = kept.map((q) => ({ ...q, ids: [] }));
  ok([A, B].some((q) => markParts(b, { kept: strange }).asmMark.get(q.id) === old), 'the form alone finds it too');
  // kept again now, by the whole form: nothing moves when a piece is added
  const again = K.keptFrom(now, []); m.change('more', (tx) => beam(tx, 8000, [[1500, 8]]));
  const later = markParts(build(m.state), { kept: again });
  ok([A, B, C].every((q) => later.asmMark.get(q.id) === now.asmMark.get(q.id)), 'and marks kept with their welds stay');
}
// 196 and 197: what makes two places one section
{
  const letters = (plates, o = {}) => { const s = sheets(model((tx) => beam(tx, 0, plates)), { sections: true, ...o }).find((q) => q.kind === 'assembly'); return { n: texts(s).filter((x) => /^[A-Z]–[A-Z] /.test(x)).length, sizes: [...new Set(s.welds.map((w) => w.size))].sort((a, b) => a - b).join() }; };
  for (const layout of ['standard', 'stacked']) {
    ok(letters([[2000, 6, 60], [4000, 6, 60]], { layout }).n === 1, layout + ': two places alike, one letter');
    ok(letters([[2000, 6, 60], [4000, 6, -60]], { layout }).n === 2, layout + ': the hole on the other side, two letters');
    const w = letters([[2000, 6], [4000, 12]], { layout });
    ok(w.n === 2 && w.sizes === '6,12', layout + ': welds of 6 and 12, two letters and both sizes', JSON.stringify(w));
  }
  const m = model((tx) => { const id = tx.addMember({ type: 'beam', profile: 'W12x26', start: [0, 0, 0], end: [6000, 0, 0] }); for (const [x, s] of [[2000, 1], [4000, -1]]) { const p = tx.addMember({ type: 'plate', profile: 'PL10x100', position: 'middle', start: [x, -s * 30, 155], end: [x, s * 30, 255], rotation: 0 }); tx.setAttach([p], id, 6); } });
  const s = sheets(m, { sections: true }).find((q) => q.kind === 'assembly');
  ok(texts(s).filter((x) => /^[A-Z]–[A-Z] /.test(x)).length === 2, 'a plate leaning the other way within the same box is another section');
}
// 198: a weld changed after the issue is clouded, on that plate alone
{
  let A;
  const m = model((tx) => { A = beam(tx, 0, [[1000, 6], [4000, 8]]); });
  const issue = () => { const list = Is.planIssue(sheets(m), m.state.issues, ['assembly:B1'], { date: '2026-12-21' }); m.change('i', (tx) => tx.addIssues(list)); };
  issue(); const parts = m.state.issues[0].parts;
  ok(Object.keys(parts).filter((q) => q.startsWith('part:weld:')).length === 2, 'the issue keeps a print of each plate\'s welds', Object.keys(parts).join());
  ok(sheets(m).find((s) => s.id === 'assembly:B1').clouds.length === 0, 'nothing changed, no cloud');
  m.change('w', (tx) => tx.setAttach([A.plates[0]], A.id, 12));
  const cl = sheets(m).find((s) => s.id === 'assembly:B1').clouds;
  ok(cl.length > 0 && cl.every((c) => c.key === 'part:' + A.plates[0]), 'the plate whose weld went from 6 to 12 is clouded', cl.map((c) => c.key).join());
  // a sheet issued before welds had prints does not cloud what nobody changed
  for (const q of Object.keys(m.state.issues[0].parts)) if (q.startsWith('part:weld:')) delete m.state.issues[0].parts[q];
  m.change('h', (tx) => tx.addHole(A.plates[1], { face: 'plate', x: 50, y: 0, d: 22 }));
  const c2 = sheets(m).find((s) => s.id === 'assembly:B1').clouds;
  ok(c2.length > 0 && c2.every((c) => c.key === 'part:' + A.plates[1]), 'an older issue: only the new hole', c2.map((c) => c.key).join());
}
// 199: nine holes at 50 mm. 50 mm = 31.5/16 in.; 400 mm = 251.97/16 → 252/16 = 15 3/4 in. = 1'-3 3/4", and 8 x 1 15/16 is only 15 1/2
{
  const at = (l) => l.map((x) => R.spacings(l).map((s) => s.label))[0], nine = Array.from({ length: 9 }, (_, i) => i * 50);
  ok(at(nine).join() === '8 @ 50 = 400', 'in millimeters as before', at(nine).join());
  const inch = (s) => { const q = /^(?:(\d+)'-)?(?:(\d+))?(?: ?(\d+)\/(\d+))?"$/.exec(s); return (Number(q[1] || 0) * 12 + (q[4] ? Number(q[2] || 0) + q[3] / q[4] : Number(q[2] || 0))); };
  Ds.withDims(FT, () => {
    const l = at(nine);
    ok(l.length === 8 && l.every((s) => s === '1 15/16"' || s === '2"') && l.reduce((a, s) => a + inch(s), 0) === 15.75, 'in feet and inches each is written and they add up to 15 3/4', l.join(' '));
    ok(at([0, 76.2, 152.4, 228.6]).join() === '3 @ 3" = 9"', 'a multiplication that is true stays: 3 x 3 = 9', at([0, 76.2, 152.4, 228.6]).join());
    for (const each of [63.5, 75, 155.3, 100]) for (const n of [2, 3, 5]) for (const s of R.spacings(Array.from({ length: n + 1 }, (_, i) => i * each))) { const g = /^(\d+) @ (.*) = (.*)$/.exec(s.label); if (g) ok(Math.abs(g[1] * inch(g[2]) - inch(g[3])) < 1e-9, 'true: ' + s.label); }
  });
}
// 200: the part list's paint. W12x26 of 6000: its surface in m² x 10.7639 = ft²
{
  const m = model((tx) => beam(tx, 0, [[1000, 6]]));
  const G = (o) => { const l = sheets(m, o).find((s) => s.kind === 'assembly').items.filter((i) => i.k === 'text'), head = l.find((i) => /^Paint/.test(i.s)); return { head: head.s, v: l.filter((i) => i.x === head.x && i !== head && i.align === 'right').map((i) => Number(i.s)) }; };
  const mm = G(), ft = G({ dims: FT });
  ok(mm.head === 'Paint m²' && ft.head === 'Paint ft²' && mm.v.length === 3 && ft.v.every((v, i) => Math.abs(v - mm.v[i] * 10.7639) < 0.06), 'square feet under Paint ft²', JSON.stringify([mm, ft]));
}
// 201: past a bend of 90 degrees, a slot along the plate runs along the turned leg: axis (0, 0, -1), direction (0, ±1, 0)
{
  const dirs = (slot, angle = 90) => {
    const m = model((tx) => { const p = tx.addMember({ type: 'plate', profile: 'PL10x100', position: 'middle', start: [0, 0, 0], end: [400, 0, 0], bends: [{ at: 200, angle, r: 15 }] }); tx.addHole(p, { face: 'plate', x: 350, y: 0, d: 22, slot }); }), { b, k } = look(m), f = writeIfc(m.state, b, k), txt = typeof f === 'string' ? f : f.text || new TextDecoder().decode(f);
    const line = (n) => new RegExp('^#' + n + '\\s*=\\s*(.*);', 'm').exec(txt)[1], lp = /IFCOPENINGELEMENT\((.*)\)/.exec(txt)[1].match(/#(\d+)/g).map((q) => line(q.slice(1))).find((q) => q.startsWith('IFCLOCALPLACEMENT'));
    const ax = line(lp.match(/#(\d+)/g)[1].slice(1)).match(/#(\d+)/g).slice(1).map((q) => line(q.slice(1)).match(/\(\((.*)\)\)/)[1].split(',').map(Number));
    return ax;
  };
  const [axis, ref] = dirs({ run: 30, a: 0 }), d = axis.reduce((s, v, i) => s + v * ref[i], 0);
  ok(Math.abs(axis[2]) > 0.999 && Math.abs(ref[1]) > 0.999 && Math.abs(d) < 1e-9, 'a slot past the bend has a direction of its own', JSON.stringify([axis, ref]));
  const across = dirs({ run: 30, a: 90 })[1]; ok(Math.abs(across[0]) > 0.999, 'across the plate it runs along the bend', across.join());
  const [a45, r45] = dirs({ run: 30, a: 0 }, 45); ok(Math.abs(a45[1] * r45[1] + a45[2] * r45[2]) < 1e-6 && Math.abs(Math.abs(r45[1]) - Math.SQRT1_2) < 1e-6, 'at 45 degrees too', r45.join());
}
// 202: C12x20.7, bf 74.7, tw 7.2, at 1:n: the web's inner face is 7.2 from one edge of the flange, 67.5 from the other
{
  const m = model((tx) => beam(tx, 0, [[2000, 6], [4000, 6]], 'C12x20.7')), { b } = look(m), p = b.parts.find((q) => q.profile.kind === 'C').profile, s = sheets(m, { layout: 'stacked' }).find((q) => q.kind === 'assembly'), n = Number(s.scale.split(':')[1]);
  ok(texts(s).includes('BACK VIEW'), 'the stacked sheet is the one looked at');
  const long = (i) => i.k === 'path' && Math.abs(Math.max(...i.pts.map((q) => q[0])) - Math.min(...i.pts.map((q) => q[0])) - 6000 / n) < 0.01, box = s.items.filter((i) => long(i) && i.closed), lines = s.items.filter((i) => long(i) && !i.closed && i.dash && i.pts.length === 2 && i.pts[0][1] === i.pts[1][1]);
  const flanges = box.map((i) => [Math.min(...i.pts.map((q) => q[1])), Math.max(...i.pts.map((q) => q[1]))]).filter(([a, z]) => Math.abs((z - a) * n - p.width) < 0.1);
  const at = flanges.map(([a, z]) => lines.map((i) => i.pts[0][1]).filter((y) => y > a - 0.01 && y < z + 0.01 && Math.abs(y - (a + z) / 2) > 0.05).map((y) => [(y - a) * n, (z - y) * n]));
  ok(at.length === 2 && at.every((l) => l.length === 1 && Math.abs(Math.min(...l[0]) - p.tw) < 0.1), 'one dashed line, a web\'s thickness from the edge', JSON.stringify(at));
  ok(at.length === 2 && (at[0][0][0] < at[0][0][1]) !== (at[1][0][0] < at[1][0][1]), 'at the other edge seen from below');
}
// 203: 45 degrees across the flanges, square in the web: at the web the end is whole (2000); an angle's leg the same
{
  for (const profile of ['C12x20.7', 'L6x4x1/2']) {
    let id; const m = model((tx) => { id = tx.addMember({ type: 'beam', profile, start: [0, 0, 0], end: [2000, 0, 0] }); tx.addCut(id, { kind: 'skew', end: 'end', web: 0, flange: 45 }); }), p = look(m).b.byId.get(id);
    ok(!!p.endCuts?.end, profile + ' has its cut');
    const { endX } = await load('geom.js'), w = p.profile.width / 2;
    near(elevationOutline(p).x1(0), endX(p, 'end', -w, 0), 1e-6, profile + ': the end at the web\'s own plane');
    near(Math.abs(endX(p, 'end', w, 0) - endX(p, 'end', -w, 0)), 2 * w, 1e-6, profile + ': 45 degrees over its width');
    near(Math.max(...elevationOutline(p).loop.map((q) => q[0])), endX(p, 'end', -w, 0), 1e-6, profile + ': and so its outline');
  }
}
// 204, 205: loose bolts through two plates. The slot is 22 wide, run 33: the bolt may stand 16.5 to each side of its middle
{
  const two = (h1, h2, d, dx, slotA = 0) => { const m = model((tx) => { for (const [z, h] of [[0, h1], [10, h2]]) { const p = tx.addMember({ type: 'plate', profile: 'PL10x100', position: 'middle', start: [0, 0, z], end: [300, 0, z] }); tx.addHole(p, { face: 'plate', x: 150 + (h.dx || 0), y: 0, d: h.d, ...(h.slot ? { slot: { run: h.slot, a: slotA } } : {}) }); } tx.addBolt({ d, length: 60, grade: 'A325', head: [150 + dx, 0, 25], axis: [0, 0, -1] }); }); return Fx.boltClashes(m.state, look(m).b); };
  const say = (l) => l.map((c) => c.how + ' ' + c.depth).join();
  const slot = { d: 22, slot: 33 };
  ok(two(slot, { d: 22 }, 20, 0).length === 0, 'in the middle of the slot: none', say(two(slot, { d: 22 }, 20, 0)));
  ok(two(slot, { d: 22, dx: 10 }, 20, 10).length === 0, '10 mm along the slot: none', say(two(slot, { d: 22, dx: 10 }, 20, 10)));
  ok(two(slot, { d: 22, dx: 25 }, 20, 25).some((c) => c.how === 'hole'), '25 mm, past the slot\'s end: told');
  ok(two(slot, { d: 22, dx: 10 }, 20, 10, 90).some((c) => c.how === 'hole'), '10 mm off a slot that runs the other way: told');
  ok(say(two({ d: 22 }, { d: 22 }, 30, 0)) === 'small 4,small 4', 'M30 in 22: (30 - 22) / 2 = 4 of steel in its way, in both', say(two({ d: 22 }, { d: 22 }, 30, 0)));
  ok(say(two({ d: 14 }, { d: 22 }, 20, 0)) === 'small 3', 'M20 in 14: 3, in that plate only', say(two({ d: 14 }, { d: 22 }, 20, 0)));
  ok(say(two({ d: 19 }, { d: 22 }, 20, 0)) === 'small 0.5', 'and by less than the check\'s tolerance');
  ok(two({ d: 22 }, { d: 22 }, 20, 0).length === 0, 'M20 in 22 fits');
}
// 206: the site details and the stair sheet in feet and inches. 20 mm = 12.6/16 → 13/16"; 25 mm nosing → 1"
{
  const m = model((tx) => { const c = tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 5000] }), g = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 4000], end: [5000, 0, 4000] }); tx.addConnection({ type: 'endplate', beam: g, end: 'start', column: c, params: { boltD: 20 } }); });
  const f = texts(sheets(m, { dims: FT }).find((s) => s.kind === 'field')).filter((s) => /x bolt/.test(s)), g = texts(sheets(m).find((s) => s.kind === 'field')).filter((s) => /x bolt/.test(s));
  ok(f.length && f.every((s) => /Ø13\/16" x [\d /]+" A/.test(s)) && g.every((s) => /Ø20 x \d+ A/.test(s)), 'field bolts in inches, and as before in mm', f.concat(g).join(' | '));
  for (const tread of ['folded', 'grating', 'chequer']) {
    const st = model((tx) => tx.addStair({ ...Ss.defaults(), x: 0, y: 0, z: 0, treadType: tread })), stair = (o) => { const s = sheets(st, o).find((q) => q.kind === 'stair'); return s ? texts(s).filter((x) => !/^(Draft|Sheet)/.test(x)) : []; };
    const ft = stair({ dims: FT }), mm = stair({});
    ok(ft.length > 10 && !ft.some((s) => /\bmm\b/.test(s)), tread + ': no mm on the sheet', ft.filter((s) => /\bmm\b/.test(s)).join(' | ') || ft.length);
    ok(ft.some((s) => /^Nosing 1"/.test(s)) && mm.some((s) => /^Nosing 25 mm/.test(s)) && mm.some((s) => /Dimensions in mm/.test(s)), tread + ': the nosing in inches; millimeters as before', ft.filter((s) => /Nosing/.test(s)).join());
  }
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
