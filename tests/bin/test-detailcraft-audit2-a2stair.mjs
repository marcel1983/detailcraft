#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-audit2-a2stair.mjs — stairs, ladders, guards and platforms: the stair sheet shows the finished stringer, uprights stand square to a turned
 * stair or platform, every part is in an assembly, no beam ends in the air, one post at a landing's corner, balusters clear of posts, a grating's
 * walking surface. DOM-free, invented models only.
 *   node bin/test-detailcraft-audit2-a2stair.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { getProfile } = await load('profiles.js'), Md = await load('model.js'), G = await load('geom.js'), { build } = await load('build.js'), { markParts } = await load('marks.js');
const S = await load('steelstair/steelstair.js'), P = await load('plantsteel/plantsteel.js'), { stairSheet } = await load('drawings.js'), { keptFrom } = await load('kept-marks.js'), { connectItems } = await load('plant-ui.js');
const A = await load('autopilot.js'), C = await load('connections.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
const profileOf = (n) => getProfile(n, []);

function stair(o = {}) {
  const m = new Md.Model(Md.starterState('S')), id = m.change('S', (tx) => tx.addStair({ ...S.defaults(), x: 0, y: 0, z: 0, ...o })), b = build(m.state);
  return { m, id, b, P: (k) => b.byId.get(id + '.' + k), all: (re) => b.parts.filter((p) => re.test(p.id.slice(id.length + 1))) };
}
const totals = (k) => [k.parts.reduce((s, r) => s + r.unitWeight * r.count, 0), k.assemblies.reduce((s, r) => s + r.weight * r.count, 0)];

// the stair sheet draws the stringer that is made: its holes, its length, its cut ends
for (const stringer of ['C10x15.3', 'PL12x250']) for (const endCuts of ['floor', 'square']) {
  const s = stair({ stringer, endCuts }), k = markParts(s.b), p = s.P('f1stringerL'), items = stairSheet(s.m.state, s.b, k, s.m.stair(s.id), 1).S.items;
  const said = items.filter((i) => i.k === 'text').map((i) => i.s), line = said.find((x) => /^Hole stations/.test(x)), at = line.split(': ')[1].trim().split(/\s+/).map(Number), who = stringer + ' ' + endCuts;
  ok(at.length > 5 && at.every((x, i) => Math.abs(x - p.holes[i].x) <= 0.5), who + ': the stations are the part\'s: ' + at.slice(0, 4));
  ok(said.some((x) => x.startsWith('f1stringerL') && x.endsWith(' ' + Math.round(p.length))), who + ': and its length');
  const loop = items.find((i) => i.pts?.length === 4 && i.closed !== false && Math.abs(Math.min(...i.pts.map((q) => q[0])) - 28) < 0.01)?.pts;
  ok(loop, who + ': an outline from the lower end');
  if (loop) { const h = Math.max(...loop.map((q) => q[1])) - Math.min(...loop.map((q) => q[1])), w = Math.max(...loop.map((q) => q[0])) - 28;
    near(h / w, (stringer[0] === 'P' ? p.profile.width : p.profile.depth) / p.length, 1e-3, who + ': as deep as the section');
    ok((new Set(loop.map((q) => q[0].toFixed(3))).size === 2) === (endCuts === 'square'), who + ': the ends as they are cut'); }
}

// uprights turn with their stair, platform and ladder
const square = (p, a) => { const d = [Math.cos(a * Math.PI / 180), Math.sin(a * Math.PI / 180), 0], k = Math.abs(G.dot(p.frame.v, d)); return Math.min(k, Math.abs(1 - k)) < 1e-4; };
for (const dir of [0, 30, 90, 135]) {
  const s = stair({ rise: 4500, dir }), up = s.all(/(post[LR]?\d*|bal\d+)$/);
  ok(up.length > 40 && up.every((p) => square(p, dir)), dir + '°: posts and balusters are square to the stair');
  const base = s.P('l1postLbase'), post = s.P('l1postL');
  ok(Math.min(...[post.frame.u, post.frame.v].map((v) => 1 - Math.abs(G.dot(v, base.frame.x)))) < 1e-6, dir + '°: a landing post is square to its base plate');
}
const plant = (over = {}, more = {}) => {
  const m = new Md.Model(Md.starterState('P')), rec = P.clean({ ...P.defaults('platform'), ...over }), res = P.build(rec, { profileOf });
  const id = m.change('P', (tx) => tx.addPlant({ rec, phase: 1 }, res.members)).id;
  const extra = Object.fromEntries(Object.entries(more).map(([kind, o]) => [kind, m.change(kind, (tx) => tx.addPlant({ rec: P.clean({ ...P.defaults(kind), ...o, host: { ...o.host, plant: id } }), phase: 1 }, [])).id]));
  return { m, id, rec, res, extra, key: (k) => m.state.members.find((x) => x.gen === id + ':' + k), get b() { return build(m.state); } };
};
for (const angle of [0, 30, 90, 135]) for (let edge = 0; edge < 4; edge++) {
  const q = plant({ angle }, { ladder: { host: { edge, at: 1500 } }, guard: { host: { edges: [edge] } } }), b = q.b, L = b.byId.get(q.extra.ladder + '.stileL'), R = b.byId.get(q.extra.ladder + '.stileR'), rung = b.byId.get(q.extra.ladder + '.rung1');
  const side = (p) => [-1, 1].flatMap((u) => [-1, 1].map((v) => G.dot(G.sub(G.toWorld(p.frame, 0, u * p.profile.width / 2, v * p.profile.depth / 2), rung.start), rung.frame.x)));
  const l = side(L), r = side(R), clear = Math.max(Math.min(...r) - Math.max(...l), Math.min(...l) - Math.max(...r));
  near(clear, 450, 0.05, `platform at ${angle}°, edge ${edge + 1}: the clear width between the stiles`);
  const rail = b.byId.get(q.extra.guard + `.g${edge + 1}s1rail`), posts = b.parts.filter((p) => p.plant === q.extra.guard && p.role === 'Rail post');
  ok(posts.length > 1 && posts.every((p) => { const k = Math.abs(G.dot(p.frame.v, rail.frame.x)); return Math.min(k, 1 - k) < 1e-4; }), `platform at ${angle}°, edge ${edge + 1}: guard posts are square to their rail`);
}

// every part is in one assembly, down the chain of what is welded to what
{
  const s = stair({ rise: 4500 }), k = markParts(s.b), [parts, asm] = totals(k);
  near(asm, parts, 1e-6, 'the assemblies weigh what the parts weigh');
  ok(k.asmOf.get(s.id + '.f1tread1n') === s.id + '.f1stringerL' && k.asmOf.get(s.id + '.l1postLbase') === s.id + '.l1beamL', 'a nosing and a base plate are in the assembly of the main piece');
  // marks kept when the assemblies had fewer parts in them stay with their pieces
  const kept = keptFrom(k, []).map((r) => (r.id.startsWith('asm:') ? { ...r, s: '0123456789ABCDEF' } : r)), again = markParts(s.b, { kept });
  ok([...k.asmMark].every(([id, mk]) => again.asmMark.get(id) === mk), 'kept marks stay');
  const byId = new Map(s.b.byId), ring = ['f1tread1', 'f1tread2', 'f1tread3'].map((x) => s.id + '.' + x);
  ring.forEach((id, i) => byId.set(id, { ...byId.get(id), attachTo: ring[(i + 1) % 3] }));
  const kr = markParts({ ...s.b, byId, parts: s.b.parts.map((p) => byId.get(p.id)) }), t = totals(kr);
  near(t[1], t[0], 1e-6, 'parts attached in a ring do not hang it, nor get lost');
  ok(new Set(ring.map((id) => kr.asmOf.get(id))).size === 1, 'and are one assembly');
}

// a platform on corner columns: beams run from support to support, or say where they are spliced
const airy = (q) => {   // ends of the platform's beams that nothing holds
  const s = q.m.state, held = new Set(C.findBeamEnds(s).map((j) => j.beam + ':' + j.end)), spliced = new Set(s.connections.filter((c) => c.type === 'splice').flatMap((c) => [c.a, c.b]));
  return s.members.filter((x) => x.type === 'beam').flatMap((x) => ['start', 'end'].filter((e) => !held.has(x.id + ':' + e) && !spliced.has(x.id)).map((e) => x.gen + ' ' + e));
};
const connect = (q) => { const items = connectItems(q.m.state, q.id, q.rec, q.res.splices); q.m.change('C', (tx) => A.apply(tx, { items })); return items; };
for (const [over, splices] of [[{}, 0], [{ joist: 'x' }, 0], [{ angle: 30 }, 0], [{ spansY: [3000, 3000] }, 0], [{ spansX: [6000, 6000, 6000] }, 2], [{ spansX: [3000, 3000], maxPiece: 5000 }, 2], [{ columns: 'grid', spansY: [3000, 3000] }, 0]]) {
  const q = plant(over), items = connect(q), who = JSON.stringify(over), n = items.filter((i) => i.conn.type === 'splice').length;
  ok(n === splices, `${who}: ${splices} splices, got ${n}`);
  ok(!airy(q).length, who + ': no beam ends in the air: ' + airy(q));
  ok(q.res.problems.some((x) => x.code === 'spliced') === splices > 0, who + ': the splices are said');
  ok(q.res.members.filter((x) => x.type === 'beam').every((x) => Math.hypot(...x.end.map((v, i) => v - x.start[i])) <= q.rec.maxPiece + 1e-6), who + ': no piece longer than can be had');
}
{
  const q = plant(); connect(q);
  const j = C.findGirderJoints(q.m.state), id = (k) => q.key(k).id;
  ok(j.length === 2 && j.every((x) => x.beam === id('PJ-2-1')), 'the middle joist frames into both main beams');
  q.m.change('J', (tx) => { for (const x of j) tx.addConnection({ type: 'sheartab', beam: x.beam, end: x.end, column: x.column, params: A.sizeShearTab(q.m.member(x.beam), {}, []).params }); });
  ok(!q.b.problems.length, 'and connects to them: ' + q.b.problems.map((x) => x.text));
  ok(P.clean({ ...P.defaults('platform'), maxPiece: undefined }).maxPiece === 12000 && P.clean({ ...P.defaults('platform'), maxPiece: 5 }) === null, 'a stored platform without the length takes 12 m');
}

// one post at a landing's corner; balusters stand clear of the posts and no further apart than asked
for (const rise of [2000, 2700, 3300, 4500, 8000]) {
  const s = stair({ rise }), posts = s.all(/^rl?\d+[LR]post\d+$/), bars = s.all(/^rl?\d+[LR]bal\d+$/);
  const plan = (p) => p.start.slice(0, 2).map((v) => Math.round(v)).join();
  ok(new Set(posts.map(plan)).size === posts.length, rise + ': no two posts in one place');
  for (const side of [1, -1]) {
    const row = [...posts, ...bars].filter((p) => p.start[1] * side > 0).sort((a, b) => a.start[0] - b.start[0]), clear = row.slice(1).map((p, i) => p.start[0] - row[i].start[0] - (p.profile.depth + row[i].profile.depth) / 2);
    ok(Math.min(...clear) > 0 && Math.max(...clear) <= 100 + 1e-6, `${rise}: openings from ${Math.min(...clear)} to ${Math.max(...clear)}`);
  }
}
{
  const s = stair({ rise: 4500 }), top = s.P('rl1Lpost2').end[2], next = s.P('r2Lrail');
  near(top, next.start[2] - next.profile.depth / 2, 1e-6, 'the landing\'s last post reaches the next flight\'s rail');
}

// a grating's walking surface is the top of its bars
for (const [deck, up] of [[{ kind: 'grating', barDepth: 30 }, 30], [{ kind: 'grating', barDepth: 40 }, 40], [{ kind: 'chequer', t: 6 }, 6]]) {
  const q = plant({ deck }, { guard: { rule: 'iso-14122', host: {} }, ladder: { host: { edge: 0, at: 1500 } } }), b = q.b, who = deck.kind + ' ' + up;
  const panel = b.byId.get(q.id + '.D-1-1'), rail = b.byId.get(q.extra.guard + '.g1s1rail'), rungs = b.parts.filter((p) => /\.rung\d+$/.test(p.id));
  near(panel.start[2] + panel.profile.t / 2, 3000 + up, 1e-6, who + ': the deck\'s top');
  near(rail.start[2] + rail.profile.depth / 2, 3000 + up + 1100, 1e-6, who + ': the guard is measured from it');
  near(Math.max(...rungs.map((p) => p.start[2])), 3000 + up, 1e-6, who + ': the last rung is level with it');
}
// a flat bar stringer's holes go through its face, at the height the channel's have: on its drawing and in the IFC file too
{
  const f = stair({ stringer: 'PL12x250' }), c = stair({ stringer: 'C10x15.3' }), at = (p, h, a) => p.frame.o[2] + p.frame.x[2] * h.x + a[2] * h.y;
  const pf = f.P('f1stringerL'), pc = c.P('f1stringerL');
  ok(pf.holes.length === pc.holes.length && pf.holes.every((h) => h.face === 'plate'), 'they are plate holes');
  for (let i = 0; i < 4; i++) near(at(pf, pf.holes[i], pf.frame.u), at(pc, pc.holes[i], pc.frame.v), 0.2, 'hole ' + i + ' as high as in a channel');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
