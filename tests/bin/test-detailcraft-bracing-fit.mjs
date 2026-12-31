#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-bracing-fit.mjs — what the review of the bracing gussets found: parts of one connection that do not fit (the clash check and the gusset's own
 * warnings), bolts listed once, edge distances of the parts that are only bolted on, a brace drawn by its top or bottom line, the side of a flat bar when an old
 * gusset is converted, fillets along an edge, round sizes, bolts against their holes, and the list of holes of a plate.
 * Run: node bin/test-detailcraft-bracing-fit.mjs. Exit 0 = pass.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { node } from './test-detailcraft-bracing.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const [M, B, G, K, Br, Cl, Fx, Mk, Dr, Sh, O] = await Promise.all(['model.js', 'build.js', 'geom.js', 'conn-kinds.js', 'conn-bracing.js', 'clash.js', 'clash-fix.js', 'marks.js', 'drawings.js', 'shop.js', 'gusset-outline.js'].map(load));
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra !== '' ? ': ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)) : '')); } };
const inside = (n) => { const S = Cl.solids(n.m.state, n.b).filter((s) => s.conn === n.id), out = []; S.forEach((a, i) => S.slice(i + 1).forEach((b) => { const o = Cl.overlapOf(a, b, 0.6); if (o) out.push(a.id + '~' + b.id + ' ' + o.depth.toFixed(1)); })); return out; };   // straight from the solids, whatever the clash check leaves out
const near = (a, b, tol, name) => ok(Math.abs(a - b) <= tol, name, a + ' is not ' + b);
const own = (n) => Cl.clashCheck(n.m.state, n.b).clashes.filter((c) => c.own === n.id), says = (n, re) => n.say.some((s) => re.test(s));

// ---- parts of one connection in each other ----
{
  // W8x31: 203.2 deep, flanges 11.0: 181.1 mm between them. Two L4x4 on a 12 mm gusset take 2 x 101.6 + 12 = 215.2
  const n = node('corner', 'HSS4x4x1/4', { col: 'W8x31', params: { brTo: 1 } }), c = own(n);
  ok(c.length === 2 && c.every((x) => x.aPart === n.ids.column && /angle/.test(x.bPart)), 'two angles through the flanges of a W8x31 are two clashes', c);
  ok(says(n, /angles take 215\.2 mm .* 181\.1 mm between the flanges/), 'and the gusset says it', n.say);
  const k = Mk.markParts(n.b), g = Fx.reviewClashes(n.m.state, n.b, k, c); ok(g.length === 1 && g[0].cause === 'joint' && Fx.fixOf(g, g[0].places[0]) === null, 'a cause of its own, with no proposal to cut a member', g.map((x) => x.cause));
  const small = node('corner', 'HSS4x4x1/4', { col: 'W8x31', params: { brTo: 1, brAng: 'L2-1/2x2-1/2x1/4' } }); ok(!!small.plate && !own(small).length && !says(small, /angles take/), 'smaller angles fit and nothing is said', small.say);
  const wide = node('corner', 'HSS4x4x1/4', { col: 'W8x31', colRot: 0, params: { brTo: 1 } }); ok(!own(wide).length && !says(wide, /angles take/), 'nor on its flange, where a leg may go past the tip', wide.say);
  const two = node('corner', 'C8x11.5', { col: 'W12x65', beam: 'W21x50', theta: 35, down: true, params: { brTo: 1 } }); ok(own(two).length > 0 && says(two, /angles take/), 'a gusset off the middle, for a channel', two.say);
}
for (const [what, n] of [['an end plate in the fillet of a W10x49', node('corner', 'HSS4x4x1/4', { col: 'W10x49', params: { brTo: 3 } })], ['a gusset in the fillet of a W8x31', node('base', 'L6x4x1/2', { theta: 34, rot: [90, 270], col: 'W8x31' })]])
  ok(own(n).length === 1 && says(n, /past the flat of the column's face/), what + ' is a clash and is said', n.say);
{
  const n = node('corner', 'L6x4x1/2', { theta: 64, rot: [270, 270], col: 'W14x90', colRot: 0, params: { brTo: 3, brCols: 2 } });
  ok(says(n, /end plate, 220 mm wide, goes 8\.1 mm past/), 'an end plate off the middle says how far past the face it goes', n.say);
}
// the claw angles and web plates of a wide flange against what holds the gusset to the column
for (const [p, o] of [['W8x31', { theta: 28, params: { brTo: 2, brGage: 75, brTabCols: 2 } }], ['W10x49', { theta: 27, rot: [180, 0], beam: 'W10x26', down: true, conn: false, params: { brTo: 1, brRows: 5, brAngW: 1 } }], ['W10x49', { theta: 42, colRot: 0, beam: 'W21x50', down: true, params: { brTo: 2, brGage: 75, brRows: 2, brCols: 2, braceGap: 50 } }]]) {
  const n = node('corner', p, { col: 'W14x90', ...o }); ok(!!n.plate && !inside(n).length, p + ' stops with its claw angles clear of the fitting, way ' + o.params.brTo, inside(n));
}
{ // the claw angles are wider than the brace: a W6 goes between the flanges of a W8, its angles do not
  const n = node('column', 'W6x15', { col: 'W8x31', two: false, params: { brWebT: 0 } }); ok(!!n.plate && !own(n).length, 'claw angles wider than the room between the flanges stay outside', own(n));
}
{ // the beam's end is another connection's: with none there, the beam in the column is told though both are on the gusset
  const n = node('corner', 'HSS4x4x1/4', { col: 'W14x90', conn: false }), c = Cl.clashCheck(n.m.state, n.b).clashes; ok(c.length === 1 && [c[0].aPart, c[0].bPart].sort().join() === [n.ids.column, n.ids.beam].sort().join() && !c[0].own, 'a beam with no joint of its own in the column', c);
}
// any made-up node: what clashes is said by the gusset too, every bolt is on one list, the plate is convex and of round width
{
  let seed = 5, built = 0, clash = 0; const R = () => { seed = seed + 0x6D2B79F5 | 0; let x = Math.imul(seed ^ seed >>> 15, 1 | seed); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; }, pick = (a) => a[Math.floor(R() * a.length)];
  for (let i = 0; i < 260; i++) {
    const layout = pick(['corner', 'corner', 'corner', 'mid', 'column', 'base']), p = pick(['L4x4x3/8', 'L6x4x1/2', '2L4x4x3/8x1/2', 'WT5x15', 'C8x11.5', 'W8x31', 'W6x15', 'W10x49', 'HSS4x4x1/4', 'HSS5.563x0.258', 'PL12x120']), r = pick(/^(WT|PL)/.test(p) ? [90, 270] : p[0] === 'L' ? [0, 90, 180, 270] : [0, 180]);
    const params = { brTo: pick([0, 1, 2, 3, 4]), brRows: pick([2, 3, 4, 5]), braceGap: pick([10, 25, 50]), bolts: pick([2, 3, 4]) };
    if (params.brTo === 2) Object.assign(params, { brGage: 75, brTabCols: pick([1, 2]), brTabSide: pick([0, 1]) });
    const o = { theta: 20 + Math.floor(R() * 50), col: pick(['W8x31', 'W10x49', 'W12x65', 'W14x90']), colRot: pick([0, 90]), beam: pick(['W16x40', 'W10x26', 'W21x50']), down: R() < 0.5, rot: [r, pick([r, (r + 180) % 360])], position: pick(['middle', 'middle', 'top', 'bottom']), two: R() < 0.6, hand: pick([1, -1]), params }, at = [layout, p, JSON.stringify(o)].join(' ');
    const n = node(layout, p, o); if (!n.plate) continue;
    built++;
    const c = own(n); if (c.length) { clash++; ok(says(n, /flat of the|past its flat|off the brace|web plates are|each other|runs into a part/), 'a clash is said by the gusset', at + ' ' + c.map((x) => x.aPart + '~' + x.bPart)); }
    const k = Mk.markParts(n.b); k.footingMark = new Map(); const listed = k.assemblies.reduce((s, a) => s + a.ids.length * Dr.assemblyGeometry(n.b, k, a.ids[0]).bolts.length, 0); ok(listed === n.b.bolts.length, 'each bolt on one assembly', at + ': ' + listed + ' for ' + n.b.bolts.length);
    const pts = n.plate.outline.pts; ok(O.convex(pts).length === pts.length, 'a convex plate', at);
    const w = n.plate.profile.b / 5; ok(Math.abs(w - Math.round(w)) < 0.01, 'a round width', at + ' ' + n.plate.profile.b);
  }
  ok(built > 180 && clash > 10, 'enough of them', built + ', ' + clash);
}

// ---- bolts on the assembly sheets ----
{
  const lines = (n) => { const k = Mk.markParts(n.b); k.footingMark = new Map(); return Dr.drawingSet(n.m.state, n.b, k, { date: '2026-01-05', paper: 'A3' }).sheets.filter((s) => s.kind === 'assembly').map((s) => s.items.filter((i) => i.k === 'text' && /x bolt/.test(i.s)).map((i) => [parseInt(i.s, 10), /shop/.test(i.s)])); };
  const l = lines(node('mid', '2L4x4x3/8x1/2')), flat = l.map((x) => x.map(([n, s]) => n + (s ? 's' : '')).join('+')).sort().join(' | ');
  ok(flat === '1s | 1s | 6', 'a chevron of double angles: six bolts with the beam, one shop bolt with each brace', flat);
  // an end plate with stiffeners in the column has parts on both
  const m = new M.Model(M.starterState('x')); m.change('a', (tx) => { const c = tx.addMember({ type: 'column', profile: 'W12x65', start: [0, 0, 0], end: [0, 0, 8000] }), b = tx.addMember({ type: 'beam', profile: 'W16x40', start: [0, 0, 4000], end: [6000, 0, 4000] }); tx.addConnection({ type: 'endplate', beam: b, end: 'start', column: c, params: { cstSides: 2 } }); });
  const e = lines({ m, b: B.build(m.state) }).flat(); ok(e.length === 1 && e[0][0] === 8, 'an end plate with column stiffeners: its bolts with the beam only', e);
}

// ---- edges of the parts that are only bolted on ----
for (const [what, n, re] of [['angles at the column', node('corner', 'HSS4x4x1/4', { params: { brTo: 1, brEdge: 15 } }), /^Angle at the column: .* 15 mm from an edge/], ['small claw angles', node('corner', 'W8x31', { params: { brClaw: 'L2x2x1/4' } }), /^Claw angle: .* 22\.2 mm from an edge, under 26/], ['web plates', node('corner', 'W8x31', { params: { braceEdge: 24 } }), /^Web plate: .* 24 mm from an edge/], ['fillers of a double angle', node('corner', '2L4x4x3/8x1/2', { params: { braceGauge: 90 } }), /^Filler between the angles: .* from an edge/]]) ok(says(n, re), what, n.say);
for (const p of ['W8x31', 'W10x49', '2L4x4x3/8x1/2']) { const n = node('corner', p); ok(!says(n, /Filler|Web plate|Claw/), p + ' with its own sizes: nothing about its fillers', n.say); }
{ // to EN the generator tells the toe
  const n = node('corner', 'HSS4x4x1/4', { params: { brTo: 1, grade: '8.8', brAng: 'L2x2x1/4', boltD: 20, hole: 22 } }); ok(says(n, /from the angle's toe, under the minimum 26\.4/), 'EN: the toe of the column angles', n.say);
}

// ---- a brace drawn by its top or bottom line ----
{
  const n = node('corner', 'HSS8x8x3/8', { position: 'top' }), force = () => n.m.change('P', (tx) => tx.setConnFields(n.id, { extra: { braces: { [n.ids.braces[0]]: { P: 500 } } } })); force();
  let b = B.build(n.m.state), i = b.infos.get(n.id); const half = 203.2 / 2;
  near(Math.abs(i.braces[0].miss), half, 0.05, 'its axis is half its depth from the work point'); ok(b.problems.some((q) => /101\.6 mm .* moment of 50\.8 kN/.test(q.text)) && i.forces.why === 'brac.why.ecc', 'its moment is said and no edge forces are shown', b.problems.map((q) => q.text));
  { const k = Mk.markParts(b); k.footingMark = new Map(); const s = Dr.drawingSet(n.m.state, b, k, { date: '2026-01-05', paper: 'A3' }).sheets.flatMap((q) => q.items).filter((q) => q.k === 'text' && /passes .* from where/.test(q.s)).map((q) => q.s); ok(s.length === 1 && / passes 101\.6 from/.test(s[0]), 'the site detail says it, rounded', s); }
  n.m.change('move', (tx) => tx.updateMember(n.ids.braces[0], { start: i.braces[0].moves })); b = B.build(n.m.state); i = b.infos.get(n.id);
  near(i.braces[0].miss, 0, 0.01, 'the button brings its axis to the work point'); ok(!b.problems.length && i.forces.rows?.length === 3, 'then there are edge forces', b.problems.map((q) => q.text));
  for (const position of ['top', 'bottom']) { const v = node('mid', 'HSS8x8x3/8', { position }); near(Math.abs(v.info.braces[1].miss), half, 0.05, 'a chevron drawn by its ' + position + ' lines'); }
}

// ---- an old gusset of a flat bar converted ----
for (const rot of [90, 270]) for (const layout of ['corner', 'mid']) for (const lean of [1, -1]) {
  const m = new M.Model(M.starterState('x')), ids = m.change('a', (tx) => { const c = layout === 'corner' ? tx.addMember({ type: 'column', profile: 'W12x65', start: [0, 0, 0], end: [0, 0, 9000], rotation: 90 }) : null, b = tx.addMember({ type: 'beam', profile: 'W16x40', start: [layout === 'mid' ? -5000 : 0, 0, 4600], end: [layout === 'mid' ? 5000 : lean * 5000, 0, 4600], position: 'middle' }), br = tx.addMember({ type: 'brace', profile: 'PL12x120', rotation: rot, start: [0, 0, 4600], end: [lean * 3000, 0, layout === 'mid' ? 1600 : 7600] }); return { c, g: tx.addConnection({ type: 'gusset', brace: br, end: 'start', support: b }) }; });
  const look = () => { const b = B.build(m.state), p = b.parts.find((q) => q.conn && /gusset$/.test(q.id)); return [Math.round(p.start[1]), ...b.bolts.slice(0, 1).map((x) => Math.round(x.head[1]))].join(); }, was = look(), r = Br.convertGusset(m.state, m.state.connections.find((x) => x.id === ids.g));
  ok(!r.error, 'converts', r.error || ''); if (r.error) continue;
  m.change('c', (tx) => Br.convertOn(tx, r)); ok(look() === was, `a flat bar turned ${rot}, ${layout}, ${lean}: the plate and the heads stay on their side`, was + ' → ' + look());
}

// ---- fillets along an edge: AISC 360-22 J2.2b ----
for (const [p, w, said, rot = 0] of [['L4x4x1/4', 12, 4.7], ['L4x4x1/4', 4, 0], ['L4x4x3/8', 7, 0], ['2L4x4x3/8x1/2', 9, 7.9], ['WT5x15', 14, 11.3, 90], ['PL12x120', 12, 10.4, 90], ['C8x11.5', 9, 0]]) { const n = node('corner', p, { rot: [rot, rot], params: { brJoin: 1, brWeld: w } }); ok(!!n.plate && (said ? says(n, new RegExp('can be ' + said + ' mm at most .AISC')) : !says(n, /fillet goes/)), `${w} mm on ${p}`, n.say); }
ok(says(node('corner', 'HSS4x4x1/4', { params: { brTo: 1, brAngW: 1, brWc: 9 } }), /can be 7\.9 mm at most/), 'and on the angles welded to the gusset');
ok(says(node('corner', 'L4x4x1/4', { params: { brJoin: 1, brWeld: 8, grade: '8.8' } }), /cannot be larger than that/), 'to EN the edge itself is the limit');

// ---- round sizes, bolts and holes ----
for (const [l, p, o] of [['mid', '2L4x4x3/8x1/2', {}], ['mid', 'L4x4x3/8', { two: false }], ['mid', 'HSS4x4x1/4', {}], ['column', 'HSS4x4x1/4', { theta: 38 }], ['corner', 'HSS4x4x1/4', { theta: 38 }]]) { const n = node(l, p, o), r = [n.plate.profile.b, n.plate.length].map((v) => v / 5); ok(r.every((v) => Math.abs(v - Math.round(v)) < 0.01), `${l} ${p}: a plate of round sizes`, n.plate.profileName + ' x ' + n.plate.length); }
ok(says(node('corner', 'L4x4x3/8', { params: { boltD: 30 } }), /is 22 mm, smaller than "Bolt diameter" \(30 mm\)/), 'a bolt wider than its hole'); ok(says(node('corner', 'L4x4x3/8', { params: { boltL: 20 } }), /too short: 20 mm.*21\.5 mm of steel/), 'a bolt shorter than its grip'); ok(!node('corner', 'L4x4x3/8', { params: { boltL: 50 } }).say.length, 'and one that is long enough');

// ---- every hole of a plate is on its drawing ----
for (const [p, o] of [['W8x31', {}], ['W14x90', { params: { bolts: 8, brWebT: 10 } }]]) {
  const n = node('mid', p, o), s = Sh.shopDrawing(n.plate, { mark: 'p1', qty: 1 }), words = (s.S?.items || s.items).filter((i) => i.k === 'text'), at = words.filter((i) => /^Ø.* at X /.test(i.s)), more = words.find((i) => /more holes/.test(i.s));
  ok(n.plate.holes.length > 8 && at.length + (more ? parseInt(more.s, 10) : 0) === n.plate.holes.length, p + ': all its holes, or how many are left', at.length + ' of ' + n.plate.holes.length + (more ? ', ' + more.s : ''));
  ok(at.every((i) => i.y > 20) && !at.some((a, i) => at.some((b, j) => j > i && Math.abs(a.y - b.y) < 2 && Math.abs(a.x - b.x) < 20)), p + ': none over another');
}
console.log(`bracing, what fits: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
