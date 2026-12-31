#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-audit-A.mjs — connections stand where their members really are (skewed beams, columns set off their line, webs of
 * columns and channels, unequal angles, pieces apart) and say so when they do not fit; sizes at 0. DOM-free, invented models only.
 *   node bin/test-detailcraft-audit-A.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Pr = await load('profiles.js'), Md = await load('model.js'), G = await load('geom.js'), { build } = await load('build.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
const cp = Pr.getProfile('W12x50'), bp = Pr.getProfile('W12x26');

/** A column at 0,0 and what else is asked for. members: [member …]; conn(ids) → the connection. */
function make(members, conn) {
  const m = new Md.Model(Md.starterState('A'));
  const ids = members.map((x) => m.change('M', (tx) => tx.addMember({ position: 'middle', ...x })));
  const j = m.change('C', (tx) => tx.addConnection(conn(ids)));
  return { m, ids, j, get b() { return build(m.state); } };
}
const read = (s) => { const b = s.b, mine = b.problems.filter((x) => x.ref === s.j); return { b, P: (k) => b.byId.get(s.j + '.' + k), part: (i) => b.byId.get(s.ids[i]), text: mine.map((x) => x.text).join('|'), hard: mine.some((x) => x.hard) }; };
const column = (o = {}) => ({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 5000], rotation: 0, ...o });
const beam = (deg = 0, o = {}) => ({ type: 'beam', profile: 'W12x26', position: 'top', start: [0, 0, 3000], end: [4000 * Math.cos(deg * Math.PI / 180), 4000 * Math.sin(deg * Math.PI / 180), 3000], ...o });
const atColumn = (type, params = {}, col = {}, deg = 0, bm = {}) => make([column(col), beam(deg, bm)], (i) => ({ type, beam: i[1], end: 'start', column: i[0], params }));

// an end plate at an angle is centered where the beam lands on it, and so are its bolts
{
  const deg = 15, y = (cp.d / 2 + 20) * Math.tan(deg * Math.PI / 180), q = read(atColumn('endplate', {}, {}, deg));
  near(q.P('plate').start[1], y, 1e-6, 'the plate is centered on the beam');
  const ys = q.b.bolts.map((x) => x.head[1]);
  near((Math.min(...ys) + Math.max(...ys)) / 2, y, 1e-6, 'its bolts too');
  ok(/run into the column web/.test(q.text) && /past the edge of the column flange/.test(q.text), 'and the bolts at the web and the plate off the flange are told: ' + q.text);
  const none = read(atColumn('endplate', { width: 100, gauge: 60 }, {}, 44));
  ok(none.hard && /outside the support/.test(none.text), 'a plate that would touch nothing is not built: ' + none.text);
  ok(!read(atColumn('endplate')).text, 'square: nothing to tell');
}
// a shear tab that misses the flange
{
  ok(/outside the support/.test(read(atColumn('sheartab', { eh: 130, width: 180 }, {}, 40)).text), 'a tab beside the flange is not built');
  ok(!/edge of the column|outside/.test(read(atColumn('sheartab', {}, {}, 20)).text), 'one on the flange is');
}
// a column that stands beside its line: every connection bears on its real face
for (const [position, face] of [['middle', cp.d / 2], ['top', 0], ['bottom', cp.d]]) {
  near(read(atColumn('endplate', {}, { position })).P('plate').start[0], face + 10, 1e-6, position + ': end plate');
  const x0 = (p) => p.start[0] - p.profile.b / 2;
  near(x0(read(atColumn('sheartab', {}, { position })).P('plate')), face, 1e-6, position + ': shear tab');
  near(read(atColumn('clipangle', {}, { position })).P('angle1').start[0], face + Pr.getProfile('L4x4x3/8').b / 2, 1e-6, position + ': clip angle');
  near(read(atColumn('clipangle', { seat: 1 }, { position })).P('seat').start[0], face + Pr.getProfile('L6x4x3/8').b / 2, 1e-6, position + ': seat');
  near(read(atColumn('moment', {}, { position })).P('top').start[0], face, 1e-6, position + ': flange plate');
  const st = read(atColumn('endplate', { cstSides: 2 }, { position })).P('cs1');
  near((st.start[0] + st.end[0]) / 2, face - cp.d / 2, 1e-6, position + ': column stiffener');
  const base = read(make([column({ position })], (i) => ({ type: 'baseplate', column: i[0], params: { stiffeners: 2, lugD: 100 } })));
  for (const k of ['plate', 'lug']) near((base.P(k).start[0] + base.P(k).end[0]) / 2, face - cp.d / 2, 1e-6, position + ': base ' + k);
  near(base.P('st1').start[0], face, 1e-6, position + ': base stiffener');
  near(base.b.bolts.reduce((s, x) => s + x.head[0], 0) / 4, face - cp.d / 2, 1e-6, position + ': anchor rods');
}
{ // at the web: the flange plate fills the column where it is, not where its line is
  const q = read(atColumn('moment', {}, { position: 'top', rotation: 270 })), pl = q.P('top'), ys = pl.outline.pts.slice(1, 3).concat(pl.outline.pts.slice(5, 7)).map(([x, y]) => G.toWorld(pl.frame, x, y, 0, 0)[1]);
  near(Math.min(...ys), cp.tf, 0.01, 'flange plate from the inside of one flange'); near(Math.max(...ys), cp.d - cp.tf, 0.01, 'to the other');
  ok(/middle of the web/.test(q.text), 'and the beam off the middle of the web is told');
}
// gussets: unequal angles, and a column's web
const brace = (o) => ({ type: 'brace', profile: 'L6x4x3/8', start: [0, 0, 1000], end: [3000, 0, 3000], ...o });
const gusset = (o, params = {}, col = {}) => read(make([column(col), brace(o)], (i) => ({ type: 'gusset', brace: i[1], end: 'start', support: i[0], params })));
{
  const L = Pr.getProfile('L6x4x3/8');
  for (const [rotation, back, heel] of [[0, 'u', L.depth], [90, 'v', L.width]]) {
    const q = gusset({ rotation }, { braceGauge: 60 }), g = q.P('gusset'), br = q.part(1), l = G.toLocal(br.frame, g.start, br.voff);
    near(l[back], -(back === 'u' ? L.width : L.depth) / 2 - 6, 1e-6, `rotation ${rotation}: the gusset lies on the back of the leg`);
    near(br.holes[0].y + heel / 2, 60, 1e-6, `rotation ${rotation}: the gauge is from the heel`);
  }
  const w = gusset({ profile: 'HSS4x4x1/4', end: [0, 3000, 3000] }), g = w.P('gusset');
  near(g.start[1] - g.profile.b / 2, cp.tw / 2, 0.51, 'at a column web the gusset reaches the web'); ok(!w.text, 'and fits: ' + w.text);
  ok(/between the support's flanges/.test(gusset({ profile: 'HSS4x4x1/4', end: [0, 3000, 3000] }, {}, { position: 'top' }).text), 'one in line with a flange is told');
}
// splices
{
  const pieces = (gap, params = {}) => read(make([beam(0, { profile: 'W16x26' }), beam(0, { profile: 'W16x26', start: [4000 + gap, 0, 3000], end: [8000, 0, 3000] })], (i) => ({ type: 'splice', a: i[0], aEnd: 'end', b: i[1], params })));
  const far = pieces(45), a = far.part(0);
  near(a.length - Math.max(...a.holes.map((h) => h.x)), 40, 1e-6, 'pieces 45 mm apart keep the 40 mm edge distance'); ok(/45 mm apart/.test(far.text), 'and it is told');
  ok(![pieces(0), pieces(10)].some((q) => /apart in the model|under/.test(q.text)), 'within the gap: nothing to tell: ' + pieces(0).text);
  ok(/bolts 20 mm apart, center to center, under 2 2\/3 d/.test(pieces(0, { webPitchX: 20 }).text), 'web bolts too close along the piece');
}
// base plate stiffeners at a channel and an angle; washers
{
  const base = (profile, params) => read(make([column({ profile })], (i) => ({ type: 'baseplate', column: i[0], params })));
  const q = base('C12x20.7', { stiffeners: 4 }), C = Pr.getProfile('C12x20.7'), at = (k, e = 'start') => G.toLocal(q.part(0).frame, q.P(k)[e], 0).u;
  near(at('st1'), (C.tw - C.bf) / 2, 1e-6, 'in line with the channel web');
  near(at('st3'), C.tw - C.bf / 2, 1e-6, 'from the inside of the web'); near(at('st4'), -C.bf / 2, 1e-6, 'and from its back');
  const l = base('L6x6x1/2', { stiffeners: 2 }); ok(!l.P('st1') && /angle column/.test(l.text), 'none on an angle');
  ok(/washer is not bigger/.test(base('W12x50', { washers: 1, washerSize: 30, washerT: 8 }).text), 'a typed washer smaller than the hole');
  ok(base('W12x50', { tp: 22.225 }).P('plate').profileName === 'PL22.23x400' && base('W12x50', { tp: 22.2 }).P('plate').profileName === 'PL22.2x400', 'the plate name keeps the thickness');
}
// end plate rows against the beam's flanges, seen from both sides, and the haunch; the column's end
{
  const rows = (pitch, more = {}) => read(atColumn('endplate', { extTop: 100, extBottom: 100, rows: 4, pitch, ...more })).text;
  ok(/Bolt row 1 is too close/.test(rows(104)), 'a row on the flange face, from outside'); ok(!/too close/.test(rows(130)), 'one farther out is fine');
  ok(/haunch flange/.test(read(atColumn('endplate', { haunchD: 250, rows: 2, pitch: 500 })).text), 'a row at the haunch flange');
  const end = (z) => read(make([column({ end: [0, 0, 3000] }), beam(0, { position: 'middle', start: [0, 0, z], end: [4000, 0, z] })], (i) => ({ type: 'clipangle', beam: i[1], end: 'start', column: i[0], params: {} }))).text;
  ok(/Column: a bolt hole's center is 10 mm from an edge/.test(end(2915)), 'a hole near the column end: ' + end(2915)); ok(!end(2890), 'one far enough: ' + end(2890));
}
// sizes at 0
{
  const s = atColumn('endplate'), set = (p) => { try { s.m.change('P', (tx) => tx.updateConnection(s.j, p)); return ''; } catch (e) { return e.message; } };
  ok(/Plate thickness must be 1–500 mm/.test(set({ tp: 0 })) && s.m.connection(s.j).params.tp === 20, 'a plate of no thickness is refused');
  ok(!set({ weld: 0, mid: 0, haunchD: 0, cstT: 0 }) && /Column stiffener thickness/.test(set({ cstSides: 2 })), '0 where it means none or is not used is taken; it is refused once it counts');
  const file = JSON.parse(JSON.stringify(s.m.state)); file.connections[0].params.tp = 0;
  const m = new Md.Model(Md.readModel(JSON.stringify(file)).state), b = build(m.state);
  ok(b.byId.has(s.ids[1]) && b.problems.some((x) => x.hard && /Plate thickness.*is 0/.test(x.text)) && !b.bolts.length, 'a file with one is still worked out, and says so');
  ok((() => { try { m.change('N', (tx) => tx.updateConnection(s.j, { rows: 3 })); m.change('T', (tx) => tx.updateConnection(s.j, { tp: 16 })); return !build(m.state).problems.some((x) => x.hard); } catch { return false; } })(), 'and can be changed and put right');
}
// a flat bar stringer of a stair
{
  const m = new Md.Model(Md.starterState('S')); m.change('S', (tx) => tx.addStair({ gen: 1, x: 0, y: 0, z: 0, rise: 3000, stringer: 'PL12x250', endCuts: 'floor' }));
  const st = build(m.state).parts.filter((p) => p.type === 'stringer');
  ok(st.length >= 2, 'its stringers: ' + st.length); near(st[0].length, 6162.8, 0.1, 'a PL12x250 stringer, 3000 up');
  for (const p of st) { const xs = [-1, 1].flatMap((u) => [-1, 1].map((v) => [u * p.profile.width / 2, v * p.profile.depth / 2])), s = Math.min(...xs.map(([u, v]) => G.endX(p, 'start', u, v))), e = Math.max(...xs.map(([u, v]) => G.endX(p, 'end', u, v))); near(e - s, p.length, 0.01, 'the bar is as long as its ends reach'); near(s, 0, 0.01, 'from its first point'); }
}
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
