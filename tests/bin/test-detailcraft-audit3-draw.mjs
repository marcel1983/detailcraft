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
  for (const q of Object.keys(m.state.issues[0].parts)) if (/^part:(weld|as):/.test(q)) delete m.state.issues[0].parts[q];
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
// a second look. Two flanges, two holes: a bolt of 20 through the top one, whose hole is 14, is not told to be in the bottom one's 22
{
  const at = (top, bottom, z) => { const m = model((tx) => { const id = tx.addMember({ type: 'beam', profile: 'W12x26', position: 'middle', start: [0, 0, 0], end: [3000, 0, 0] }); for (const [face, d] of [['top', top], ['bottom', bottom]]) if (d) tx.addHole(id, { face, x: 1000, y: 40, d }); tx.addBolt({ d: 20, length: 60, grade: 'A325', head: [1000, 40, z], axis: [0, 0, -1] }); }); return Fx.boltClashes(m.state, look(m).b).map((c) => c.how + ' ' + c.depth).join(); };
  ok(at(14, 22, 180) === 'small 3' && at(14, 22, -130) === '', 'the hole of the flange the bolt is in: (20 - 14) / 2 = 3 at the top, room at the bottom', at(14, 22, 180) + ' / ' + at(14, 22, -130));
  ok(at(0, 22, 180).startsWith('hole') && at(22, 0, 180) === '', 'a hole in the other flange only is no hole for it', at(0, 22, 180));
}
// the same plate with its countersink, or its bevel, to the other face is another section
{
  const n = (fn) => { const s = sheets(model((tx) => fn(tx, beam(tx, 0, [[2000, 6], [4000, 6]]).plates)), { sections: true }).find((q) => q.kind === 'assembly'); return texts(s).filter((x) => /^[A-Z]–[A-Z] /.test(x)).length; };
  const sunk = (...sides) => n((tx, p) => sides.forEach((side, i) => { tx.addHole(p[i], { face: 'plate', x: 100, y: 0, d: 14 }); tx.setHoleCone(p[i], tx.s.members.find((q) => q.id === p[i]).holes[0].id, { D: 24, angle: 90, side }); }));
  ok(sunk('near', 'near') === 1 && sunk('near', 'far') === 2, 'countersinks: alike one letter, to the other face two', sunk('near', 'near') + ' ' + sunk('near', 'far'));
  const bevel = (...sides) => n((tx, p) => sides.forEach(([edge, side], i) => tx.addPrep(p[i], { edge, type: 'v', angle: 30, land: 2, gap: 2, side })));
  ok(bevel([0, 'near'], [0, 'near']) === 1 && bevel([0, 'near'], [0, 'far']) === 2 && bevel([0, 'near'], [2, 'near']) === 2, 'bevels: to the other face or at the other edge, two letters');
}
// a site detail does not draw an end plate's shop weld, so it does not cloud its change; a moment connection's it does
{
  for (const [type, key, shown] of [['endplate', 'weld', 0], ['moment', 'fpWeld', 1]]) {
    let j; const m = model((tx) => { const c = tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 5000] }), g = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 4000], end: [5000, 0, 4000] }); j = tx.addConnection({ type, beam: g, end: 'start', column: c, params: { weld: 6, ...(type === 'moment' ? { fpWeld: 6, fpWeldType: 'fillet' } : {}) } }); });
    const list = Is.planIssue(sheets(m), m.state.issues, ['field:1'], { date: '2026-12-21' }); m.change('i', (tx) => tx.addIssues(list));
    m.change('w', (tx) => tx.updateConnection(j, { [key]: 12, boltGrade: 'A490' }));
    const was = m.state.issues[0], now = sheets(m).find((s) => s.id === 'field:1'), of = (l) => Object.keys(l).filter((q) => q.startsWith('part:weld:') && was.parts[q] !== now.prints[q]);
    ok((of(now.prints).length > 0) === !!shown && (now.clouds.length > 0) === !!shown, type + ': ' + (shown ? 'its weld is on the detail, clouded' : 'its weld is not on the detail, no cloud'), now.clouds.map((c) => c.key).join());
  }
}
// the lines of welds stay clear of the title block on the smallest sheet: a shaped plate with a bevel, welded nine ways
{
  const { textWidth } = await load('pdf.js');
  const m = model((tx) => { for (let i = 0; i < 9; i++) { const p = beam(tx, i * 2000, [[1000, 5 + i, -50]], 'W12x26').plates[0]; tx.updateMember(p, { profile: 'PL20x200', outline: { pts: [[0, -100], [200, -100], [200, 60], [160, 100], [0, 100]] } }); tx.addPrep(p, { edge: 0, type: 'v', angle: 30, land: 2, gap: 2, side: 'near' }); } }), { b, k } = look(m);
  const most = (paper) => { const s = Sh.shopSet(b, k, { paper }).sheets.find((q) => q.profileName === 'PL20x200'), l = s.items.filter((i) => i.k === 'text' && !i.rot).map((i) => { const w = textWidth(i.s, i.h, i.bold), x = i.align === 'right' ? i.x - w : i.align === 'center' ? i.x - w / 2 : i.x; return { s: i.s, x0: x, x1: x + w, y0: i.y, y1: i.y + i.h * 0.7 }; }); return { n: l.filter((i) => i.s.startsWith('Welds in')).length, told: l.some((i) => i.s.startsWith('The welds are not the same')), hit: l.flatMap((p, i) => l.slice(i + 1).filter((q) => p.x0 < q.x1 - 0.3 && p.x1 > q.x0 + 0.3 && p.y0 < q.y1 - 0.2 && p.y1 > q.y0 + 0.2).map((q) => p.s + ' / ' + q.s)) }; };
  const a4 = most('A4'), a3 = most('A3');
  ok(a4.n === 1 && a4.told && !a4.hit.length && a3.n === 6 && a3.told && !a3.hit.length, 'one line on A4 beside the bevels, six on A3, and where the rest are', JSON.stringify([a4, a3]));
}

// an issued sheet drawn from another equal piece: no cloud round what is as it was
{
  let q;
  const start = () => model((tx) => { q = [0, 2000, 4000].map((y) => beam(tx, y, [[1000, 6], [4000, 6]])); });
  const issue = (m) => { const { k } = look(m), s = sheets(m); m.change('issue', (tx) => { tx.addIssues(Is.planIssue(s, m.state.issues, s.map((x) => x.id), { date: '2026-12-21' })); tx.keepMarks(K.keptFrom(k, m.state.footings, s)); }); };
  const clouds = (m) => { const s = sheets(m).find((x) => x.id === 'assembly:B1'); return s.rev + ':' + [...new Set(s.clouds.map((c) => c.key.slice(5)))].sort().join(); };
  const after = (fn, again) => { const m = start(); issue(m); m.change('edit', fn); const open = clouds(m); issue(m); return [open, clouds(m)].join(' ') + (again ? ' ' + again(m) : ''); };
  ok(after((tx) => tx.addHole(q[0].id, { face: 'web', x: 2500, y: 0, d: 22 })) === 'A: B:', 'the first one drilled: the sheet of the others has no cloud', after((tx) => tx.addHole(q[0].id, { face: 'web', x: 2500, y: 0, d: 22 })));
  ok(after((tx) => tx.removeMembers([q[0].id, ...q[0].plates])) === 'A: B:', 'the first one deleted: none');
  ok(after((tx) => { for (const b of q) tx.addHole(b.id, { face: 'web', x: 2500, y: 0, d: 22 }); }) === `A:${q[0].id} B:${q[0].id}`, 'all of them drilled: a cloud round the beam only');
  ok(after((tx) => { tx.removeMembers([q[0].id, ...q[0].plates]); for (const b of q.slice(1)) tx.addHole(b.id, { face: 'web', x: 2500, y: 0, d: 22 }); }) === `A:${q[1].id} B:${q[1].id}`, 'the first one deleted and the others drilled: the beam only');
  ok(after((tx) => { tx.removeMembers([q[0].id, ...q[0].plates]); for (const b of q.slice(1)) tx.addHole(b.plates[1], { face: 'plate', x: 60, y: 0, d: 18 }); }) === `A:${q[1].plates[1]} B:${q[1].plates[1]}`, 'or one of their plates');
  ok(after((tx) => { for (const b of q) tx.setAttach([b.plates[0]], b.id, 8); }) === `A:${q[0].plates[0]} B:${q[0].plates[0]}`, 'another weld: the plate');
  const shift = (tx, id, dx) => { const p = tx.s.members.find((x) => x.id === id); tx.updateMember(id, { start: [p.start[0] + dx, p.start[1], p.start[2]], end: [p.end[0] + dx, p.end[1], p.end[2]] }); };
  ok(after((tx) => { for (const b of q) shift(tx, b.plates[0], 50); }) === `A:${q[0].plates[0]} B:${q[0].plates[0]}`, 'a plate moved along the beam: the plate');
  ok(after((tx) => { for (const b of q) shift(tx, b.id, -50); }).split(' ')[0] === `A:${[...q[0].plates].sort().join()}`, 'the beam moved under its plates: they are elsewhere on it');
  // an issue from before this was kept says what it said: only pieces by their ids
  const m = start(); issue(m); m.change('old', (tx) => { for (const x of tx.s.issues) x.parts = Object.fromEntries(Object.entries(x.parts).filter(([k]) => !k.startsWith('part:as:'))); for (const b of q) tx.addHole(b.id, { face: 'web', x: 2500, y: 0, d: 22 }); });
  ok(clouds(m) === 'A:' + q[0].id, 'an older issue: the beam');
}
// the same for the site details
{
  const Sm = (await load('sample.js')).sampleModel(), issue = (s) => Sm.change('issue', (tx) => { tx.addIssues(Is.planIssue(s, Sm.state.issues, s.map((x) => x.id), { date: '2026-12-21' })); tx.keepMarks(K.keptFrom(look(Sm).k, Sm.state.footings, s)); });
  const field = () => sheets(Sm).find((s) => s.id === 'field:1'), at = () => field().clouds.map((c) => c.key).join();
  issue(sheets(Sm)); const was = field();
  Sm.change('gone', (tx) => tx.removeMembers([Sm.state.connections.find((c) => c.type !== 'baseplate').beam]));
  ok(was.hash !== field().hash && at() === '', 'a joint gone: its detail, drawn from the next like it, has no cloud', at());
  const c = Sm.state.connections.find((x) => x.type === 'sheartab' || x.type === 'endplate'); Sm.change('bigger', (tx) => { for (const x of Sm.state.connections.filter((y) => y.type === c.type)) tx.updateConnection(x.id, { ...x.params, tp: x.params.tp + 4 }); });
  ok(at() !== '', 'thicker plates in all of them: clouded');
}

// a part that goes to several assemblies: its drawing and its cell name each with its share of the quantity
{
  const many = (n) => model((tx) => { for (let k = 0; k < n; k++) for (let i = 0; i < (k ? 1 : 3); i++) beam(tx, 2000 * (3 * k + i), [[1000 + 100 * k, 6], [4000, 6]]); });
  const one = (m, info = {}) => { const { b, k } = look(m), row = k.parts.find((r) => r.type === 'plate'), s = Sh.shopSet(b, k, { state: m.state, paper: 'A3', ...info }).sheets.find((x) => x.mark === row.mark || x.covers?.includes(row.mark)); return { s, row, k, all: texts(s) }; };
  const named = (q) => q.all.filter((s) => /B\d/.test(s) && !/Weld/.test(s)).join(' ');
  const two = one(many(2)), share = (q, mark) => q.row.ids.filter((id) => q.k.asmMark.get(q.k.asmOf.get(id)) === mark).length;
  ok(two.row.count === 8 && named(two) === `B1 ×${share(two, 'B1')}, B2 ×${share(two, 'B2')}` && share(two, 'B1') + share(two, 'B2') === 8, 'two assemblies: both, with how many', named(two));
  ok(named(one(many(1))) === 'B1', 'one assembly: its mark alone, as before', named(one(many(1))));
  const lots = many(16), q = one(lots), said = /^((?:B\d+ ×\d, )*B\d+ ×\d) and (\d+) more$/.exec(named(q)), at = q.s.items.find((i) => i.s === named(q));
  ok(said && said[1].split(', ').length + +said[2] === 16, 'sixteen: as many as fit, and how many more there are', named(q));
  const { textWidth } = await load('pdf.js');
  ok(at && textWidth(at.s, at.h, at.bold) <= 86.1, 'inside its box');
  for (const o of [{ paper: 'A2', block: 'side' }]) { const z = one(lots, o), w = z.s.items.find((i) => i.s === named(z)); ok(/ more$/.test(named(z)) && textWidth(w.s, w.h, w.bold) <= 37.1, 'and in the block down the side', named(z)); }
  const pk = many(2); pk.change('pack', (tx) => { const r = one(pk).row; tx.setSheetRecord('partSheets', { number: 'P-01', parts: [r.ids[0], ''], paper: 'A3', cols: 2 }); });
  const cell = one(pk);
  ok(cell.s.id.startsWith('parts:') && cell.all.some((s) => /Assembly B1 ×\d, B2 ×\d/.test(s)), 'and in its cell', cell.all.filter((s) => /B\d/.test(s)).join(' | '));
}

// a small plate alone (and a short beam): its views stay on the sheet and clear of the part list and the notes
{
  const bad = [], n0 = (s) => s.items.filter((i) => i.k === 'text');
  for (const [type, profile, L] of [['plate', 'PL10x150', 300], ['plate', 'PL10x100', 100], ['plate', 'PL10x300', 300], ['plate', 'PL20x600', 600], ['beam', 'W12x26', 300]]) for (const paper of ['A4', 'A3', 'A2', 'A1']) {
    const m = model((tx) => { const id = tx.addMember({ type, profile, start: [0, 0, 0], end: [L, 0, 0] }); if (type === 'plate') tx.addHole(id, { face: 'plate', x: L / 3, y: 0, d: 22 }); });
    const s = sheets(m, { paper }).find((x) => x.kind === 'assembly'), top = (re) => Math.max(...n0(s).filter((i) => re.test(i.s)).map((i) => i.y + i.h)), list = top(/^Part list/), notes = top(/^Notes$/);
    const of = s.views.filter((v) => v.id === 'front' || v.id === 'top').map((v) => v.box);
    if (of.length !== 2 || of.some((b) => b.y0 < list || b.y0 < notes || b.y0 < 11 || b.y1 > s.h - 28)) bad.push([paper, profile, L, s.scale, list, ...of.map((b) => [b.y0, b.y1].map(Math.round))].join(' '));
    if (paper === 'A3' && profile === 'PL10x150') ok(s.scale === '1:2 / 1:1', 'where the list has room under the plate it moves down and the plate keeps its scale', s.scale);
  }
  ok(!bad.length, 'no list over a view, no view off the sheet', bad.join(' | '));
}

// an issued project opened in another language: nothing changed, and what did change is still seen
{
  const I = await load('i18n.js'), read = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8')), lang = (l) => I.init({ locale: l, strings: { ...read('en'), ...read(l) } });
  const Sl = await load('sheet-lang.js'), m = (await load('sample.js')).sampleModel(), o = { places: true, sections: true };
  m.change('views', (tx) => {
    tx.setSheetRecord('userViews', { kind: 'section', name: 'S1', src: { sheet: 'assembly:C1', own: 'm2', view: 'front' }, on: null, line: [{ t: 'view', view: 'front', m: [0, 0] }, { t: 'view', view: 'front', m: [0, 100] }], dir: -1, depth: 200, scale: 5 });
    tx.setSheetRecord('partSheets', { number: 'P-01', parts: [look(m).k.parts.filter((r) => r.type === 'plate')[0].ids[0], ''], paper: 'A3', cols: 2 });
  });
  const both = () => { const { b, k } = look(m), weld = (p) => { const w = b.welds.find((x) => x.between.includes(p.id)); return w ? I.t('app.shop.weld', { size: w.size, where: Sl.whereOf(w), length: 100 }) : ''; }; return [Dw.drawingSet(m.state, b, k, { date: '2026-12-21', paper: 'A3', ...o }), Sh.shopSet(b, k, { state: m.state, issues: m.state.issues, paper: 'A3', weld })]; };
  const issue = (bare) => { for (const set of both()) { const list = Is.planIssue(set.sheets, m.state.issues, set.sheets.map((s) => s.id), { date: '2026-12-21', ...(bare ? {} : { plain: set.plain() }) }); m.change('issue', (tx) => tx.addIssues(list)); } };
  const changed = () => both().flatMap((set) => [...Is.sheetStatus(set.sheets, m.state.issues)].filter(([, x]) => x.changed).map(([id]) => id)).sort(), clouds = () => both()[0].sheets.concat(both()[1].sheets).filter((s) => s.clouds?.length).map((s) => s.id + ' ' + [...new Set(s.clouds.map((c) => c.key))].join('+'));
  issue(); const text = m.toJSON(), all = both().flatMap((s) => s.sheets), first = m.state.issues[0];
  ok(first.lang === 'en' && /^[0-9A-F]{8}$/.test(first.plain) && !changed().length, 'an issue says its language, and the sheets stand as issued');
  for (const l of ['es-MX', 'de', 'ja', 'is', 'ar']) { lang(l); m.load(text); ok(!changed().length && !clouds().length, 'opened in ' + l + ': as issued', changed().join()); }
  ok(all.length > 15 && both()[0].sheets.find((s) => s.kind === 'assembly').items.some((i) => /[\u0600-\u06ff]/.test(i.s || '')) && I.locale() === 'ar', 'though each is drawn in the language of the page');
  const drill = (tx) => tx.addHole('m7', { face: 'web', x: 1500, y: 0, d: 22 });
  m.change('hole', drill); const there = [changed(), clouds()];
  lang('en'); m.load(text); m.change('hole', drill); const here = [changed(), clouds()];
  ok(there[0].includes('assembly:B1') && there[0].length < all.length && there.join('|') === here.join('|'), 'a hole more: the same sheets and the same clouds as in its own language', there.join('|') + ' / ' + here.join('|'));
  lang('es-MX'); issue(); ok(m.state.issues.at(-1).lang === 'es-MX' && !changed().length, 'issued again from there'); lang('en'); m.load(m.toJSON()); ok(!changed().length, 'and opened at home', changed().join());
  // two places of a weld said with the same words: Icelandic says an end plate's and a mitre's alike
  lang('is'); ok(I.t('conn.weld.beam-end') === I.t('conn.weld.mitre') && Sl.inNoLanguage(() => Sl.whereOf({ where: 'x', whereKey: 'conn.weld.beam-end' }) !== Sl.whereOf({ where: 'x', whereKey: 'conn.weld.mitre' })), 'two places with the same words stay two');
  ok(look(m).b.welds.every((w) => w.whereKey && w.where === I.t(w.whereKey)), 'every weld of the model knows the text that says where it is');
  // a sheet that waits for a new issue though its drawing is as issued (a part of it came back later from its own sheet), issued from another language
  lang('en'); m.load(text);
  { const p = m.state.partSheets[0].parts[0], k = look(m).k.parts.find((r) => r.ids.includes(p)); m.change('later', (tx) => { tx.addIssues([{ sheet: 'shop:' + k.mark, number: k.mark, rev: 'B', date: '2026-12-21', hash: '0000000A' }]); tx.setSheetRecord('partSheets', { ...m.state.partSheets[0], moved: [p], movedRev: { [p]: 'B' } }); }); }
  const pid = both()[1].sheets.find((s) => s.id.startsWith('parts:')).id, was = m.state.issues.findLast((x) => x.sheet === pid);
  lang('es-MX'); m.load(m.toJSON()); ok(changed().join() === pid, 'one packed sheet waits for its next issue', changed().join()); issue();
  const now = m.state.issues.findLast((x) => x.sheet === pid);
  ok(now.rev === 'C' && now.lang === 'es-MX' && now.hash !== was.hash && now.plain === was.plain && !changed().length, 'issued once from there it stands as issued, with its hash in that language', [now.rev, now.lang, changed().join()].join(' '));
  lang('en'); m.load(m.toJSON()); ok(!changed().length, 'and at home', changed().join());
  // issues without a language: compared as they were
  const old = (await load('sample.js')).sampleModel(); m.load(old.toJSON()); issue(true);
  ok(!m.state.issues[0].lang && !changed().length, 'an issue from before, in the language it was issued in: as issued'); m.change('hole', drill); ok(changed().includes('assembly:B1'), 'and changed when it is');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
