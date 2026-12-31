#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-rc-move.mjs — concrete elements moved, turned, mirrored and repeated (rc-move.js), alone and together with steel: each compared with the same element drawn there by hand
 * and, bar by bar, with the image of its own bars; what goes with it (openings, corbels, dapped ends, meshes, bars placed by hand); what cannot lean; one undo step; the file; two windows at once.
 * Invented examples only.
 *   node bin/test-detailcraft-rc-move.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js'), t = I.t;
I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
let pass = 0, fail = 0;
const say = (v) => (typeof v === 'string' ? v : JSON.stringify(v)), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b)), near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
const copied = (s, refs) => Cl.copyClip(s, refs, { onThem: true });
const thrown = (f) => { try { f(); return null; } catch (e) { return e.message; } };
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 3).join(' | ')); } };
const Md = await load('model.js'), Rd = await load('rc-detail.js'), T = await load('transform.js'), Rm = await load('rc-move.js'), Cl = await load('clipboard.js'), Ar = await load('array.js'), El = await load('rc/elements.js'), Me = await load('rc/mesh.js'), Cv = await load('concrete-volume.js'), Vo = await load('rc/volume.js'), Ba = await load('rc/bars.js');

const modelOf = (...els) => { const m = new Md.Model({ ...Md.emptyState('x'), uid: '0123456789abcdef' }); m.change('made', (tx) => { for (const e of els) tx.addRc(e); }); return m; };
const el = (m, i = 0) => m.state.rc.elements[i], allRefs = (m) => m.state.rc.elements.map((e) => ({ kind: 'rc', id: e.id })), move = (m, refs, xf) => m.change('move', (tx) => T.transformRefs(tx, tx.s, refs, xf));
const items = (m) => Rd.rcBuild(m.state).items, dist = (p, q) => Math.hypot(...p.map((v, i) => v - q[i]));
/** The bars of an element as a list, without where they are: how many of what, how long. The two mats of a wall change names in a mirror. */
const list = (res) => res.groups.map((g) => [g.role.replace(/near|far/, 'mat'), g.bar, g.count, Math.round(g.length)].join(' ')).sort();
/** The mirror in a line of the plan, at so many degrees to x. */
const MIR = (p, deg) => T.mirrorXf(p, [p[0] + 1000 * Math.cos(deg * Math.PI / 180), p[1] + 1000 * Math.sin(deg * Math.PI / 180), 0]);
const volume = (e) => Vo.volumeOf(Cv.elementPieces(e));
/** How far the bars of b are from the images of those of a: the farthest, in mm. Stirrups and ties by the box round them, since a hook may close at another corner; those at the edges of a wall by the line they really run on, whose box is the same at each corner. */
function farthest(a, b, xf) {
  const flat = (r) => r.groups.flatMap((g) => g.polys.map((p) => ({ p: g.role === 'edge-tie' ? Ba.tessellate(p, g.rc, 24) : p, bar: g.bar, tie: /^(stir|tie|cross|edge-tie)/.test(g.role) }))), left = flat(b), box = (P) => [0, 1, 2].flatMap((i) => [Math.min(...P.map((p) => p[i])), Math.max(...P.map((p) => p[i]))]);
  let worst = left.length === flat(a).length ? 0 : Infinity;
  for (const q of flat(a)) {
    const P = q.p.map((p) => T.applyPt(xf, p)); let best = Infinity, at = -1;
    left.forEach((w, i) => { if (w.bar !== q.bar || w.tie !== q.tie) return; const d = q.tie ? Math.max(...box(P).map((v, j) => Math.abs(v - box(w.p)[j]))) : P.length !== w.p.length ? Infinity : Math.min(Math.max(...P.map((p, j) => dist(p, w.p[j]))), Math.max(...P.map((p, j) => dist(p, w.p[P.length - 1 - j])))); if (d < best) { best = d; at = i; } });
    if (at >= 0) left.splice(at, 1); worst = Math.max(worst, best);
  }
  return worst;
}
const ELL = [[-3000, -2000], [3000, -2000], [3000, 1000], [0, 1000], [0, 2000], [-3000, 2000]], MESH = (o) => ({ type: { dL: 8, dC: 6, pL: 200, pC: 150, length: 4800, width: 2400 }, startCorner: 1, shift: [100, 50], stagger: true, ...o });
const KINDS = {
  beam: { kind: 'beam', a: [0, 0, 3000], b: [7000, 0, 3000] },
  'a sloping beam': { kind: 'beam', a: [500, 0, 3000], b: [6500, 1000, 3600] },
  column: { kind: 'column', x: 1000, y: 500, z0: 0, z1: 4000, w: 600, d: 400, rot: 20 },
  'a column with chosen ties': { kind: 'column', x: 1000, y: 500, z0: 0, z1: 4000, w: 600, d: 700, rot: 0, long: { bar: '#8', nw: 4, nd: 5 }, ties: { inner: { k: 'list', w: [1], d: [1] } } },
  slab: { kind: 'slab', x: 3000, y: 2000, z: 3000, L: 6000, B: 4000, rot: 0, open: [{ x: 1000, y: 800, w: 600, h: 500 }] },
  'a slab by points': { kind: 'slab', x: 3000, y: 2000, z: 3000, rot: 0, outline: ELL, open: [{ x: -1000, y: 500, w: 600, h: 500 }] },
  wall: { kind: 'wall', a: [0, 0], b: [6000, 0], z0: 0, z1: 3000, open: [{ at: 800, sill: 900, w: 1000, h: 1000 }] },
  'a wall that rises': { kind: 'wall', a: [0, 0], b: [6000, 0], z0: 0, tops: [3000, 4000], open: [{ at: 800, sill: 900, w: 1000, h: 1000 }] },
  'a gable': { kind: 'wall', a: [0, 0], b: [6000, 0], z0: -200, tops: [3000, 3500, 2000, 4500] },
};

await part('drawn there by hand', () => {
  // each one written down as a person would draw it at its new place
  const K = KINDS, at90 = T.rotateXf([0, 0, 0], 90), mir = MIR([0, 1000, 0], 0), go = T.moveXf(2000, -500, 300), flip = (l) => l.map(([x, y]) => [x, -y]);
  const hand = {
    beam: [{ ...K.beam, a: [2000, -500, 3300], b: [9000, -500, 3300] }, { ...K.beam, a: [0, 0, 3000], b: [0, 7000, 3000] }, { ...K.beam, a: [0, 2000, 3000], b: [7000, 2000, 3000] }],
    column: [{ ...K.column, x: 3000, y: 0, z0: 300, z1: 4300 }, { ...K.column, x: -500, y: 1000, rot: 110 }, { ...K.column, x: 1000, y: 1500, rot: 340 }],
    slab: [{ ...K.slab, x: 5000, y: 1500, z: 3300 }, { ...K.slab, x: -2000, y: 3000, rot: 90 }, { ...K.slab, x: 3000, y: 0, open: [{ x: 1000, y: -800, w: 600, h: 500 }] }],
    'a slab by points': [{ ...K['a slab by points'], x: 5000, y: 1500, z: 3300 }, { ...K['a slab by points'], x: -2000, y: 3000, rot: 90 }, { ...K['a slab by points'], x: 3000, y: 0, outline: flip(ELL).reverse(), open: [{ x: -1000, y: -500, w: 600, h: 500 }] }],
    wall: [{ ...K.wall, a: [2000, -500], b: [8000, -500], z0: 300, z1: 3300 }, { ...K.wall, a: [0, 0], b: [0, 6000] }, { ...K.wall, a: [0, 2000], b: [6000, 2000] }],
    'a wall that rises': [{ ...K['a wall that rises'], a: [2000, -500], b: [8000, -500], z0: 300 }, { ...K['a wall that rises'], a: [0, 0], b: [0, 6000] }, { ...K['a wall that rises'], a: [0, 2000], b: [6000, 2000] }],
  };
  for (const [name, places] of Object.entries(hand)) [go, at90, mir].forEach((xf, i) => {
    const m = modelOf(K[name]), h = modelOf(places[i]), r = move(m, allRefs(m), xf), why = name + [' moved', ' turned 90°', ' mirrored'][i]; eq(r.rc, 1, why + ': counted');
    const { id: _a, ...a } = el(m), { id: _b, ...b } = el(h); eq(a, b, why + ': the record of the one drawn by hand');
    const A = items(m)[0].res, B = items(h)[0].res; eq(list(A), list(B), why + ': the same bars and lengths'); ok(farthest(B, A, T.moveXf(0, 0, 0)) < 0.01, why + ': each bar where the drawn one has it'); near(volume(el(m)), volume(el(h)), 1, why + ': the same volume');
  });
});

await part('the image of its own bars', () => {
  const ways = { moved: T.moveXf(1234.5, -678.9, 321), 'turned 90°': T.rotateXf([1000, 2000, 0], 90), 'turned 37°': T.rotateXf([1000, 2000, 0], 37), 'turned about a plumb line': T.rotateAxisXf([1000, 2000, 0], [1000, 2000, 500], -52), 'mirrored in x': MIR([0, 500, 0], 0), 'mirrored at 30°': MIR([700, 500, 0], 30) };
  for (const [name, rec] of Object.entries(KINDS)) for (const [how, xf] of Object.entries(ways)) {
    const m = modelOf(rec), was = structuredClone(el(m)), A = items(m)[0].res; move(m, allRefs(m), xf); const B = items(m)[0].res, d = farthest(A, B, xf);
    ok(d < (xf.det < 0 ? 35 : 0.05), `${name} ${how}: its bars go with it`, d); near(volume(el(m)) / volume(was), 1, 1e-6, `${name} ${how}: its volume`);
    ok(JSON.stringify(list(A)) === JSON.stringify(list(B)), `${name} ${how}: its list`, list(A).filter((x) => !list(B).includes(x)).join('; ') + ' vs ' + list(B).filter((x) => !list(A).includes(x)).join('; '));
    if (xf.det < 0) { move(m, allRefs(m), xf); const back = el(m), flat = (o) => JSON.stringify(o, (k, v) => (typeof v === 'number' ? Math.round(v * 100) / 100 + 0 : v)); eq(flat(back), flat(was), `${name} ${how} twice: as it was`); }
  }
});

await part('bars set one by one', () => {
  const lap = { kind: 'beam', a: [0, 0, 3000], b: [15000, 0, 3000], top: { bar: '#6', n: 4 }, lapPlan: { mode: 'equal', by: { top: { bars: { 0: [4000], 1: [6000] } } } } }, xf = MIR([0, 500, 0], 0);
  const m = modelOf(lap), A = items(m)[0].res; move(m, allRefs(m), xf); eq(Object.keys(el(m).lapPlan.by.top.bars), ['2', '3'], 'laps of the bars 1 and 2 of 4 are those of 4 and 3 in the mirror'); ok(farthest(A, items(m)[0].res, xf) < 35, 'and each lap is at its image');
  const rule = modelOf({ ...lap, top: { bar: '#6', n: 2, rule: { k: 'nAt', n: 5, s: 60 } } }), n = El.elementBars(el(rule), Rd.ctxOf(rule.state, rule.state.rc.settings)).info.top.ys.length; move(rule, allRefs(rule), xf);
  eq(Object.keys(el(rule).lapPlan.by.top.bars), [String(n - 2), String(n - 1)], 'under a rule the bars are counted as they are laid: ' + n);
  // a slab with something set by distance from one side keeps it on that side where it can
  const slab = (o) => ({ kind: 'slab', x: 0, y: 0, z: 3000, L: 20000, B: 8000, ...o });
  for (const [name, o, sided] of [['laps along x', { lapPlan: { mode: 'at', at: [5000] } }, 0], ['laps along y', { L: 8000, B: 20000, lapPlan: { mode: 'at', at: [5000] } }, 0], ['laps both ways', { B: 16000, lapPlan: { mode: 'at', at: [5000] } }, 1]]) for (const phi of [0, 30, 90]) {
    const s = modelOf(slab(o)), x = MIR([100, 200, 0], phi), a = items(s)[0].res, r = move(s, allRefs(s), x), q = r.notes.filter((w) => w.key === 'xf.note.slab-sides');
    eq(q.length, sided, name + ', at ' + phi + '°: told only when it cannot be kept'); if (!sided) ok(farthest(a, items(s)[0].res, x) < 35, name + ', at ' + phi + '°: every lap at its image', farthest(a, items(s)[0].res, x)); else ok(q[0].name && t(q[0].key, q[0]).startsWith(q[0].name), 'with its name');
  }
});

await part('meshes', () => {
  const els = [{ kind: 'wall', a: [0, 0], b: [7000, 2000], z0: 0, z1: 3000, mesh: { near: MESH() } }, { kind: 'slab', x: 3000, y: 2000, z: 3000, L: 9000, B: 7000, open: [{ x: 1000, y: 800, w: 600, h: 500 }], mesh: { bottom: MESH({ startCorner: 2, removed: [1], moved: { 2: [30, 40] } }) } }, { kind: 'slab', x: 3000, y: 2000, z: 3000, L: 9000, B: 13500, lapPlan: { mode: 'at', at: [5000] }, mesh: { bottom: MESH({ startCorner: 3, moved: { 2: [30, 40] } }) } }];
  const wires = (e) => Object.keys(e.mesh).flatMap((k) => { const F = El.panelFrame(e), L = Me.layMesh(F, e, k); return L.pieces.flatMap((p) => Me.meshWires(F, L, p)); });
  for (const rec of els) for (const xf of [MIR([0, 500, 0], 0), MIR([700, 500, 0], 30), T.rotateXf([0, 0, 0], 37)]) {
    const m = modelOf(rec), a = wires(el(m)); move(m, allRefs(m), xf); const left = wires(el(m)); let hit = 0; eq(left.length, a.length, rec.kind + ': as many wires');
    for (const w of a) { const [p, q] = [w[0], w[1]].map((v) => T.applyPt(xf, v)), i = left.findIndex((v) => Math.min(Math.max(dist(p, v[0]), dist(q, v[1])), Math.max(dist(p, v[1]), dist(q, v[0]))) < 1); if (i >= 0) { hit++; left.splice(i, 1); } } eq(hit, a.length, rec.kind + ' ' + (xf.det < 0 ? 'mirrored' : 'turned') + ': every wire at its image');
    if (rec.kind === 'wall') eq(Object.keys(el(m).mesh), [xf.det < 0 ? 'far' : 'near'], 'the mesh of a wall is on the face that was the other one only in a mirror');
  }
});

await part('an opening right at the cover, at every angle', () => {
  const m0 = modelOf({ kind: 'wall', a: [0, 0], b: [6000, 0], z0: 0, z1: 3000 }), c = el(m0).cover, m = modelOf({ kind: 'wall', a: [0, 0], b: [6000, 0], z0: 0, z1: 3000, open: [{ at: c, sill: 900, w: 6000 - 2 * c, h: 1000 }] }), was = el(m); let bad = 0, far = 0;
  for (let d = 1; d < 360; d++) for (const xf of [T.rotateXf([1234.5, 777.7, 0], d), MIR([1234.5, 777.7, 0], d / 2)]) try { const q = Rm.movedRc(was, xf); far = Math.max(far, Math.abs(Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]) - 6000)); } catch { bad++; }
  eq(bad, 0, 'never refused'); ok(far < 0.005, 'and its length holds', far);
});

const BAR = (o = {}) => ({ bar: '#5', shape: 'S', dims: { A: 1000 }, frame: { o: [500, 0, 3100], x: [1, 0, 0], y: [0, 1, 0] }, ...o }), LOOSE = (o = {}) => ({ bar: '#5', db: 15.875, rc: 0, mark: 'P1', pts: [[0, 100, 3000], [2000, 100, 3000]], ...o });
/** A steel column and beam with their connection's place, a concrete beam with a dapped end and a bar placed on it, a column with corbels on all four faces, a footing, and bars of a file. */
function site() {
  const m = new Md.Model({ ...Md.emptyState('Site'), uid: '0123456789abcdef' }), id = {};
  m.change('made', (tx) => {
    id.s = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, -3000, 3000], end: [6000, -3000, 3000] }); id.f = tx.addFooting({ x: 0, y: 9000, top: 0, L: 1500, B: 1200, H: 400 });
    id.b = tx.addRc({ kind: 'beam', name: 'V-1', a: [0, 0, 3000], b: [6000, 0, 3000], w: 400, h: 700 }); id.c = tx.addRc({ kind: 'column', name: 'C-1', x: 0, y: 9000, z0: 0, z1: 4000, w: 500, d: 400, rot: 10 });
    tx.s.dappedEnds = [{ units: 'si', h: 700, dn: 400, id: 'de1', name: 'D1' }]; tx.placeDetail('dap', 'de1', { el: id.b, end: 'start' });
    tx.s.corbels = [0, 1, 2, 3].map((i) => ({ id: 'cb' + i, name: 'M' + i })); for (let i = 0; i < 4; i++) tx.placeDetail('corbel', 'cb' + i, { el: id.c, face: i, z: 2000 + 300 * i });
    id.h = tx.addPlaced(BAR({ host: id.b })); id.h2 = tx.addPlaced(BAR({ frame: { o: [0, 20000, 0], x: [1, 0, 0], y: [0, 1, 0] } }));
    [id.x, id.y, id.z] = tx.addLoose([LOOSE({ host: { guid: 'g1', name: 'V-1' } }), LOOSE({ mark: 'P2', host: { guid: 'g2', name: 'V-1' } }), LOOSE({ mark: 'P3' })]);
  });
  const back = new Md.Model(); back.load(m.toJSON()); return { m: back, id };
}
const corbelSpots = (m) => items(m).flatMap((i) => i.res.body.solids.filter((s) => s.part === 'corbel').map((s) => s.o.map((v, i) => v + s.v[i] * s.pts[0][1]))), hands = (m) => m.state.rc.placed.map((b) => T.handPoints(b)), ofBar = (m, id) => T.handPoints(m.state.rc.placed.find((b) => b.id === id));

await part('what belongs to them, with steel, in one undo step', () => {
  for (const xf of [T.moveXf(1000, 200, 500), T.rotateXf([0, 0, 0], 90), MIR([0, 500, 0], 20)]) {
    const { m, id } = site(), before = JSON.stringify(m.state), spots = corbelSpots(m), hand = ofBar(m, id.h), alone = ofBar(m, id.h2), n0 = m.undoStack.length;
    const refs = [{ kind: 'member', id: id.s }, { kind: 'footing', id: id.f }, { kind: 'rc', id: id.b }, { kind: 'rc', id: id.c }, { kind: 'rchand', id: id.h }], r = move(m, refs, xf);
    eq([r.members, r.footings, r.rc, r.hand, r.loose], [1, 1, 2, 1, 0], 'steel, footing, concrete and its bar, once each although it was selected too'); eq(m.undoStack.length, n0 + 1, 'one undo step');
    const got = corbelSpots(m), miss = spots.map((p) => T.applyPt(xf, p)).filter((p) => !got.some((q) => dist(p, q) < 1)); eq(miss.length, 0, 'the four corbels at their image'); ok(ofBar(m, id.h).every((p, i) => dist(p, T.applyPt(xf, hand[i])) < 0.01), 'the bar on the beam goes with it'); eq(ofBar(m, id.h2), alone, 'the other one stays');
    eq(m.state.dappedEnds[0].host, { el: id.b, end: 'start' }, 'the dapped end keeps its end'); eq(Rm.looseLeft(m.state, refs), { n: 2, name: 'V-1' }, 'bars of a file that say they are of the beam are told');
    const back = new Md.Model(); back.load(m.toJSON()); eq(back.toJSON(), m.toJSON(), 'saved, read and saved: the same'); eq(JSON.parse(m.toJSON()).version ?? 0, JSON.parse(site().m.toJSON()).version ?? 0, 'and the same file version');
    m.undo(); eq(JSON.stringify(m.state), before, 'undone in one step');
  }
  const { m, id } = site(); eq(move(m, [{ kind: 'rcbar', id: id.x }], T.moveXf(0, 0, 100)).loose, 1, 'a bar of a file moves when it is selected'); const x = m.state.rc.loose.find((b) => b.id === id.x); eq([x.pts, x.mark, x.host.name], [[[0, 100, 3100], [2000, 100, 3100]], 'P1', 'V-1'], 'with its words'); eq(m.state.rc.loose.find((b) => b.id === id.y).pts[0][2], 3000, 'and only it');
  eq(Rm.looseLeft(m.state, [{ kind: 'rc', id: id.b }, { kind: 'rcbar', id: id.x }]), { n: 1, name: 'V-1' }, 'the one selected is not told'); eq(Rm.looseLeft(m.state, [{ kind: 'rc', id: id.c }]), null, 'nor those of nobody');
});

await part('what cannot lean', () => {
  for (const xf of [T.rotateAxisXf([0, 0, 0], [1, 0, 0], 30), T.mirrorPlaneXf([0, 0, 3000], [0, 0, 1])]) {
    const { m, id } = site(), rc = JSON.stringify([m.state.rc.elements, m.state.rc.placed.slice(0, 1), m.state.corbels]), r = move(m, [{ kind: 'member', id: id.s }, { kind: 'rc', id: id.b }, { kind: 'rchand', id: id.h }, { kind: 'rcbar', id: id.z }], xf);
    eq([r.members, r.rc, r.hand, r.loose, r.notes[0]], [1, 0, 0, 1, { key: 'xf.note.upright', n: 2 }], 'the steel and the bar of a file go, the concrete stays with its bar, and it is told'); eq(JSON.stringify([m.state.rc.elements, m.state.rc.placed.slice(0, 1), m.state.corbels]), rc, 'nothing of it touched');
    const w = T.whoGoes(m.state, [{ kind: 'rc', id: id.b }, { kind: 'footing', id: id.f }, { kind: 'rchand', id: id.h2 }], xf); eq([w.go, w.stay.length], [[{ kind: 'rchand', id: id.h2 }], 2], 'a bar on no concrete may lean');
  }
});

await part('refused', () => {
  const { m, id } = site(), before = JSON.stringify(m.state), why = thrown(() => move(m, [{ kind: 'member', id: id.s }, { kind: 'rc', id: id.b }], MIR([9e6, 0, 0], 90)));
  ok(why, 'too far away: refused'); eq(JSON.stringify(m.state), before, 'and nothing is changed, the steel neither');
  const far = thrown(() => move(m, [{ kind: 'rc', id: id.b }], MIR([9e6, 0, 0], 90))); ok(far?.startsWith('V-1 '), 'its name comes first', far); ok(thrown(() => move(m, [{ kind: 'rcbar', id: id.z }], MIR([9e6, 0, 0], 90)))?.startsWith('P3 '), 'a bar of a file by its mark');
});

await part('copies', () => {
  const { m, id } = site(), refs = [{ kind: 'member', id: id.s }, { kind: 'rc', id: id.b }, { kind: 'rc', id: id.c }, { kind: 'rcbar', id: id.x }], c = copied(m.state, refs), clip = Cl.readClip(JSON.parse(JSON.stringify(c.clip))), n0 = m.undoStack.length;
  eq([c.counts.rc, c.counts.hand, c.counts.rcbars], [2, 1, 1], 'copied: the bar on the beam with it, not asked');
  const xfs = Ar.arrayXfs(3, { d: [0, 20000, 0] }), r = m.change('array', (tx) => Ar.arrayInto(tx, clip, xfs)); eq([r.members, r.rc, r.hand, r.loose, m.undoStack.length - n0], [3, 6, 3, 3, 1], 'three copies of all of it, one undo step');
  eq([m.state.rc.elements.length, m.state.rc.placed.length, m.state.rc.loose.length, m.state.corbels.length, m.state.dappedEnds.length], [8, 5, 6, 16, 4], 'with their corbels and dapped ends');
  const beams = m.state.rc.elements.filter((e) => e.kind === 'beam'); eq(beams.map((b) => [b.name, b.a[1]]), [['V-1', 0], ['V-1', 20000], ['V-1', 40000], ['V-1', 60000]], 'each at its step, with its name');
  for (const b of beams.slice(1)) { const h = m.state.rc.placed.find((q) => q.host === b.id); near(T.handPoints(h)[0][1], ofBar(m, id.h)[0][1] + b.a[1], 0.01, 'its bar on it'); ok(m.state.dappedEnds.some((d) => d.host.el === b.id), 'its dapped end on it'); }
  ok(m.state.rc.loose.slice(3).every((b) => !b.host && b.mark === 'P1'), 'a copy of a bar of a file is of no element of the file'); eq(Cl.copiesOver(m.state, r.refs), { members: 0, footings: 0, rc: 0 }, 'no copy on another');
  const a = items(m), of = (e) => list(a.find((i) => i.id === e.id || i.el?.id === e.id || i.element?.id === e.id)?.res || a[m.state.rc.elements.indexOf(e)].res); eq(of(beams[1]), of(beams[0]), 'the same bars in the copy');
  const at = m.change('paste', (tx) => Cl.pasteInto(tx, clip, [0, 0, 0])); eq(Cl.copiesOver(m.state, at.refs), { members: 1, footings: 0, rc: 2 }, 'copies left on themselves are found');
  const turned = m.change('paste', (tx) => { const p = Cl.pasteInto(tx, Cl.readClip(copied(m.state, [{ kind: 'rc', id: id.b }]).clip), [0, 0, 0]); T.transformRefs(tx, tx.s, p.refs, T.rotateXf([3000, 0, 0], 180)); return p; }); eq(Cl.copiesOver(m.state, turned.refs).rc, 1, 'a beam turned half round on itself too');
  // no more corbels than the file takes
  const before = JSON.stringify(m.state), why = thrown(() => m.change('array', (tx) => Ar.arrayInto(tx, clip, Ar.arrayXfs(12, { d: [0, 50000, 0] })))); eq([why, JSON.stringify(m.state) === before], [t('xf.err.fifty', { n: 50 }), true], 'over 50 corbels: refused in words, nothing copied');
  const only = copied(m.state, [{ kind: 'rcbar', id: id.z }]); eq(Cl.readClip(only.clip).loose.length, 1, 'bars of a file alone can be copied');
  const plain = copied(m.state, [{ kind: 'member', id: id.s }]); ok(!('loose' in plain.clip) && !('rc' in plain.clip) && !('hand' in plain.clip), 'steel alone is copied as it was');
  const slab = modelOf({ kind: 'slab', name: 'L-1', x: 0, y: 0, z: 0, L: 20000, B: 16000, lapPlan: { mode: 'at', at: [5000] } }), k = Cl.readClip(copied(slab.state, allRefs(slab)).clip), two = slab.change('a', (tx) => Ar.arrayInto(tx, k, [MIR([0, 9000, 0], 0), MIR([0, 30000, 0], 0)])); eq(two.notes, [{ key: 'xf.note.slab-sides', n: 1, name: 'L-1' }], 'a note of several copies is said once');
});

await part('what is drawn while it is dragged', () => {
  const { m, id } = site(), mid = T.selectionCenter(m.state, [{ kind: 'rc', id: id.b }]); eq(mid.slice(0, 2), [3000, 0], 'the middle of a beam');
  for (const [name, rec] of Object.entries(KINDS)) { const q = modelOf(rec), L = Rm.rcLines(el(q)), P = Rm.rcPoints(el(q)); ok(L.length && L.flat().every((p) => p.length === 3 && p.every(Number.isFinite)) && P.length > 1 && P.every((p) => p.length === 3 && p.every(Number.isFinite)), name + ': lines and points'); }
  eq(Rm.rcPoints(el(modelOf(KINDS['a gable']))).map((p) => p[2]), [-200, -200, 3300, 4300, 2800], 'a gable follows its top'); eq(T.ghostLines(m.state, [{ kind: 'rc', id: id.b }, { kind: 'rcbar', id: id.z }], mid).length, 2, 'the outline has them');
});

await part('two windows at once', async () => {
  const Lv = await load('live.js'), copy = (x) => JSON.parse(JSON.stringify(x)), S = site(), open = () => { const m = new Md.Model(); m.load(S.m.toJSON()); return m; };
  S.m.change('mesh', (tx) => { S.id.w = tx.addRc({ kind: 'wall', a: [0, 30000], b: [7000, 30000], z0: 0, tops: [3000, 4000], mesh: { near: MESH({ moved: { 1: [30, 40] } }) } }); S.id.p = tx.addRc({ kind: 'slab', x: 0, y: 40000, z: 3000, outline: ELL, mesh: { bottom: MESH({ moved: { 0: [30, 40] } }) } }); });
  const A = open(), B = open(), sent = [[], []], L = [A, B].map((m) => Lv.createLive(() => m)); L.forEach((l, i) => l.bind({ c: i + 1, undoStack: [], redoStack: [], pending: [], on() {}, localChange: (s) => sent[i].push(s), undo: () => false, redo: () => false, canUndo: () => false, canRedo: () => false }));
  const plain = (s) => { const { seq, ...o } = copy(s); return JSON.stringify(o, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([p], [q]) => (p < q ? -1 : 1))) : v)); };
  const swap = (why, n = null) => { const [a, b] = sent.map((l) => l.splice(0)); if (n) eq([a.length, b.length], n, why + ': one edit is sent'); for (const [to, l] of [[1, a], [0, b]]) for (const s of l) { const no = L[to].validate(s.ops); ok(!no, why + ': let in', no); L[to].apply(copy(s.ops), 'remote'); } eq(plain(A.state), plain(B.state), why + ': both have the same'); return [a, b]; };
  const { id } = S, all = (m) => [{ kind: 'member', id: id.s }, ...allRefs(m), { kind: 'rcbar', id: id.x }];
  const start = plain(B.state); move(A, all(A), MIR([0, 500, 0], 20)); const [[step]] = swap('all of it mirrored', [1, 0]); eq([Object.keys(B.state.rc.elements.find((e) => e.id === id.w).mesh), B.state.rc.elements.find((e) => e.id === id.w).tops], [['far'], [3000, 4000]], 'the mesh is on its other face there too, and the top is as it was');
  L[1].apply(copy(step.inverse), 'remote'); eq(plain(B.state), start, 'and undone it is as before');
  L[1].apply(copy(step.ops), 'remote'); move(A, [{ kind: 'rc', id: id.b }], T.moveXf(1000, 0, 0)); move(B, [{ kind: 'rc', id: id.c }], T.moveXf(0, 1000, 0)); swap('each moves another one', [1, 1]);
  const clip = Cl.readClip(copied(A.state, all(A)).clip); A.change('a', (tx) => Ar.arrayInto(tx, clip, Ar.arrayXfs(2, { d: [50000, 0, 0] }))); swap('an array', [1, 0]); eq(new Set(B.state.rc.elements.map((e) => e.id)).size, 12, 'every copy with a number of its own');
});

await part('sets of bars placed by hand', () => {
  // each bar against the image of its own: straight, bent, in space, with hooks and cranks, ties, both sides, round a corner, by every rule
  const WALL = { kind: 'wall', a: [0, 0], b: [6000, 0], z0: 0, z1: 3000 }, up = { o: [0, 0, 0], x: [0, 0, 1], y: [0, 1, 0] }, row = { path: [[200, 0, 3000], [5800, 0, 3000]], rule: { kind: 'max', s: 400 }, startOff: 0, endOff: 0, side: 1 };
  const SHAPES = {
    straight: { shape: 'S', dims: { A: 900 } }, L: { shape: 'L', dims: { A: 900, B: 300 } }, U: { shape: 'U', dims: { A: 900, B: 300, C: 400 } }, 'a tie': { shape: 'T', bar: '#3', dims: { A: 200, B: 400, C: 75 } },
    'by points': { shape: 'K', dims: {}, pts: [[0, 0], [700, 0], [1000, 300], [1600, 300]] }, 'in space': { shape: 'K', dims: {}, pts: [[0, 0, 0], [800, 0, 0], [800, 300, 0], [800, 300, 400]] },
    'with hooks': { shape: 'S', dims: { A: 1500 }, ends: [{ kind: 'hook', angle: 90 }, { kind: 'hook', angle: 180 }] }, 'cranked in its plane': { shape: 'S', dims: { A: 2000 }, cranks: [{ at: 600, offset: 40, length: 400, side: 1 }] }, 'cranked square to it': { shape: 'S', dims: { A: 2000 }, cranks: [{ at: 600, offset: 40, length: 400, side: 2 }] },
    'flipped and turned over': { shape: 'L', dims: { A: 900, B: 300 }, flip: true, turned: true },
  };
  const SETS = { 'at most 400': {}, 'the other side': { side: -1 }, 'round a corner': { path: [[200, 0, 3000], [5800, 0, 3000], [5800, 2500, 3000]], startOff: 50, endOff: 125 }, 'four from the start': { rule: { kind: 'nAt', n: 4, s: 250 }, startOff: 100, endOff: 40 }, 'by hand': { rule: { kind: 'at', stations: [0, 300, 1000, 5600] } }, 'a clear gap': { rule: { kind: 'clear', g: 120 }, startOff: 30 } };
  const hands = (m) => Rd.rcBuild(m.state).hand, polys = (m) => hands(m).flatMap((g) => g.polys), sum = (m) => hands(m).map((g) => [g.bar, g.count, Math.round(g.length)]);
  const make = (rec, set) => { const m = modelOf(WALL); m.change('h', (tx) => tx.addPlaced({ bar: '#5', frame: up, ...rec, host: el(m).id, set: { ...row, ...set } })); return m; };
  const far = (A, B, xf) => (A.length !== B.length ? Infinity : Math.max(...A.map((p) => { const q = p.map((v) => T.applyPt(xf, v)); return Math.min(...B.map((r) => (r.length !== q.length ? Infinity : Math.min(Math.max(...q.map((v, j) => dist(v, r[j]))), Math.max(...q.map((v, j) => dist(v, r[r.length - 1 - j]))))))); })));
  for (const [name, rec] of Object.entries(SHAPES)) for (const [how, set] of Object.entries(SETS)) for (const [way, xf] of Object.entries({ mirrored: MIR([0, 5000, 0], 0), 'mirrored at 33°': MIR([700, 500, 0], 33), turned: T.rotateXf([0, 5000, 0], 41) })) {
    const m = make(rec, set), A = JSON.parse(JSON.stringify(polys(m))), was = sum(m), why = `a set: ${name}, ${how}, ${way}`; move(m, allRefs(m), xf); const B = JSON.parse(JSON.stringify(polys(m)));
    eq(sum(m), was, why + ': as many, as long'); const off = far(A, B, xf); ok(off < (rec.shape === 'T' && xf.det < 0 ? 25 : 0.05), why + ': each where its image is', off);   // the ends of a tie lie one behind the other along the set: they change places
    if (xf.det < 0) { move(m, allRefs(m), xf); ok(far(A, JSON.parse(JSON.stringify(polys(m))), T.moveXf(0, 0, 0)) < 0.05, why + ', and back again'); }
  }
  // a length of just so many spacings: no bar more or less, at whatever angle
  const n = (m) => hands(m).reduce((s, g) => s + g.count, 0), changed = []; for (let a = 1; a < 180; a++) { const m = make(SHAPES.straight, {}); move(m, allRefs(m), T.rotateXf([0, 5000, 0], a)); if (n(m) !== 15) changed.push(a); } eq(changed, [], 'fifteen bars at every angle');
  { const full = []; for (let a = 1; a < 180; a += 7) { const m = make(SHAPES.straight, { rule: { kind: 'nAt', n: 15, s: 400 } }); const no = thrown(() => move(m, allRefs(m), T.rotateXf([0, 5000, 0], a))); if (no || n(m) !== 15) full.push([a, no]); } eq(full, [], 'fifteen at 400 that fill the length are never refused'); }
  // laps typed for one bar of the set stay with that bar
  { const m = make({ shape: 'S', dims: { A: 9000 }, lapPlan: { mode: 'at', at: [4000], bars: { 2: [6000] } } }, {}), xf = MIR([0, 5000, 0], 0), third = () => m.state.rc.placed[0].lapPlan.bars, A = Rd.rcBuild(m.state).hand.map((g) => [g.count, Math.round(g.length)]); move(m, allRefs(m), xf); eq(third(), { 2: [6000] }, 'the third bar keeps its lap'); eq(Rd.rcBuild(m.state).hand.map((g) => [g.count, Math.round(g.length)]), A, 'and the pieces are the same'); }
  // copied, as an array does it
  { const m = make(SHAPES.L, {}), A = JSON.parse(JSON.stringify(polys(m))), xf = MIR([0, 5000, 0], 0), clip = Cl.readClip(copied(m.state, allRefs(m)).clip); m.change('c', (tx) => { const p = Cl.pasteInto(tx, clip, [0, 0, 0]); T.transformRefs(tx, tx.s, p.refs, xf); }); ok(far(A, JSON.parse(JSON.stringify(polys(m))).slice(A.length), xf) < 0.05, 'a mirrored copy of the wall has them too'); }
});

await part('what is said', () => {
  const m = modelOf({ kind: 'beam', a: [0, 0, 3000], b: [6000, 0, 3000] }), note = (xf) => move(m, allRefs(m), xf).notes.filter((q) => q.key === 'xf.note.fit').map((q) => q.n); eq(note(T.rotateXf([0, 0, 0], 90)), [], 'without the rule of beams at the columns nothing is said'); m.change('s', (tx) => tx.setRcSettings({ fit: 'x' }));
  eq([note(T.rotateXf([0, 0, 0], 90)), note(T.rotateXf([0, 0, 0], 180)), note(MIR([0, 0, 0], 0)), note(MIR([0, 0, 0], 45)), note(T.moveXf(10, 0, 0))], [[1], [], [], [1], []], 'with it, only of a beam that runs the other way now');
  const f = new Md.Model({ ...Md.emptyState('x'), uid: '0123456789abcdef' }); f.change('f', (tx) => tx.addFooting({ x: 0, y: 0, top: 0, L: 1500, B: 1500, H: 400 })); const c = Cl.readClip(copied(f.state, [{ kind: 'footing', id: f.state.footings[0].id }]).clip); let r; f.change('p', (tx) => { r = Cl.pasteInto(tx, c, [0, 0, 0]); }); eq(Cl.copiesOver(f.state, r.refs), { members: 0, footings: 1, rc: 0 }, 'a footing copied onto itself is counted'); f.undo(); f.change('p', (tx) => { r = Cl.pasteInto(tx, c, [3000, 0, 0]); }); eq(Cl.copiesOver(f.state, r.refs).footings, 0, 'beside it, not');
  const v = f.version, steps = f.undoStack.length; for (const xf of [T.moveXf(0, 0, 0), T.rotateXf([10, 20, 0], 0), T.rotateXf([10, 20, 0], 360)]) f.change('none', (tx) => T.transformRefs(tx, tx.s, [{ kind: 'footing', id: f.state.footings[0].id }], xf)); eq([f.version, f.undoStack.length], [v, steps], 'by 0 or a full turn: no undo step, by which the page knows'); eq(Rm.listed(['L-1', 'L-1', 'L-2']), 'L-1, L-2', 'a name is said once');
  for (const lang of ['en', 'es-MX', 'es-ES']) { const j = JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + lang + '.json'), 'utf8')); ok(typeof j['app.count.hand'] === 'object' && !/one:|other:/.test(JSON.stringify(Object.values(j['app.count.hand']))), lang + ': how many bars were copied is said in words'); }
});
console.log(`test-detailcraft-rc-move: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
