#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-stops-join.mjs — where pour stops and studs in the ribs of a deck meet the IFC file, the clash check and the mesh of a slab: one element for each run of stop, its body and what is said of it; all of it read back,
 * and once more; the numbers of plates that are another's in the new model; a whole floor that gives no false alarm, what goes through a stop on purpose, the plates of an edge and what they close; studs, which are in no rule;
 * the same sheets in the lists, the file and the check; the rules on the screen, the words and the help. Invented floors only.
 *   node bin/test-detailcraft-stops-join.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Node } from './small-page.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js'), t = I.t;
const LANGS = ['en', 'es-MX', 'es-ES'], words = Object.fromEntries(LANGS.map((l) => [l, JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8'))])); I.init({ strings: words.en });
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 600), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b)), near = (a, b, m, tol = 0.01) => ok(Math.abs(a - b) <= tol, m, `${a} vs ${b} (tol ${tol})`), part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 5).join(' | ')); } };
const Md = await load('model.js'), { build } = await load('build.js'), { coversMade } = await load('cover/cover-build.js'), Ds = await load('cover/deck-supports.js'), Sr = await load('cover/stud-ribs.js'), Sp = await load('cover/stop-plate.js'), Sb = await load('cover/stop-body.js'), Ci = await load('cover/cover-ifc.js'), Cc = await load('cover/cover-clash.js'), { coverMarks } = await load('cover/marks.js'), Rd = await load('rc-detail.js'), Mk = await load('marks.js'), Rb = await load('rebar.js'), { writeIfc, guidFor, guidSeed } = await load('ifc.js'), { importIfc, reportLines } = await load('ifc-import.js'), Ru = await load('clash-rules.js'), { runNow } = await load('clash-run.js'), { ourPieces } = await load('clash-mesh.js'), { solid } = await load('clash-dist.js'), Bf = await load('bcf-from.js'), Cf = await load('clash-follow-ui.js'), { readRefModel } = await load('rmod-read.js'), Sc = await load('scope.js'), Ps = await load('prod-state.js');
const W = await load('ifc/api.js'), api = new W.IfcAPI(); await api.Init();

const Z = 4000, T = 165.1, PAST = 300, LX = 6096, LY = 9144;
const look = (m) => { const b = build(m.state); b.covers = coversMade(m.state, b); b.rc = Rd.rcBuild(m.state); return b; }, deck = (m, b = look(m)) => b.covers.get(m.state.covers[0].id), change = (m, fn) => { m.change('x', fn); return m; };
/** Three beams along y between two girders, their ends cut back from the webs, and a slab on deck that goes `past` them all round. */
function floor({ stops = [{ edge: 'all' }], studs = true, past = PAST, open = [], dir = 0, mesh = false, columns = 0, plates = false, x0 = 0 } = {}) {
  const m = new Md.Model({ ...Md.emptyState('Floor'), uid: '0123456789abcdef' }), id = { b: [] };
  m.change('a', (tx) => {
    for (const x of [0, 3048, 6096]) id.b.push(tx.addMember({ type: 'beam', profile: 'W16x31', position: 'top', start: [x0 + x, 100, Z], end: [x0 + x, LY - 100, Z] })); id.g = [0, LY].map((y) => tx.addMember({ type: 'beam', profile: 'W21x44', position: 'top', start: [x0, y, Z], end: [x0 + LX, y, Z] }));
    if (columns) id.c = [0, LX].flatMap((x) => [0, LY].map((y) => tx.addMember({ type: 'column', profile: 'W10x49', position: 'middle', start: [x0 + x, y, 0], end: [x0 + x, y, columns] })));
    id.s = tx.addRc({ kind: 'slab', x: x0 + LX / 2, y: LY / 2, z: Z + T, L: LX + 2 * past, B: LY + 2 * past, t: T, bot: { on: false }, open, ...(mesh ? { mesh: { top: { type: { dL: 6, dC: 6, pL: 150, pC: 150, length: 4800, width: 2400 } } } } : {}) });
  });
  const d = Ds.deckFor(m.state, look(m), id.s, { shape: 'C3', dir, t: 0.749, label: '22' }); m.change('d', (tx) => { id.d = tx.addCover({ ...d, deck: { ...d.deck, ...(stops ? { stops } : {}) } }); });
  if (plates) { const M = deck(m); m.change('p', (tx) => { Sp.makePlates(tx, M, null, {}); }); } if (studs) { const b = look(m); m.change('s', (tx) => { Sr.putStuds(tx, id.b, b, { choices: { rows: 1 } }); }); } return { m, id };
}
const ifcOf = (m, b = look(m)) => writeIfc(m.state, b, Object.assign(Mk.markParts(b), { footingMark: new Map() }), Rd.mergeSchedule(Rb.bendingSchedule([]), b.rc), { now: new Date(0) }), back = async (text) => { const r = await importIfc(W, api, new TextEncoder().encode(text)); return { m: new Md.Model(r.state), r }; };
const stopsOf = (M) => (M.stops || []).map((q) => [q.key, q.kind, q.gauge, q.over, q.legs, q.len, q.n, q.weight, q.miter, q.ends, q.weld && [q.weld.n, q.weld.every], q.a, q.b, q.finish, q.beams.length]), laidOf = (M) => M.laid.pieces.map((p) => [p.key, p.order, p.wide, p.u0, p.s0, p.s1].map((v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v)));
const studsOf = (m) => { const b = look(m); return m.state.members.filter((q) => q.studs).map((q) => [q.studs.mode, b.studs.get(q.id).at.map((x) => Math.round((x.x + (q.start[1] > 50 && q.start[1] < 300 ? q.start[1] : 0)) * 10) / 10)]); };
const run = (m, more = {}, rules = Ru.firstRules(m.state)) => { const b = look(m); return runNow({ state: m.state, built: b, rules, ...more }); }, told = (q) => q.items.map((x) => x.rule + ': ' + x.a.key + '~' + x.b.key), R = (a, b, gap = 5, kind = 'touch') => ({ id: 'r', kind, a, b, gap }), OPEN = [{ x: 1300, y: 700, w: 900, h: 900 }];
/** The property sets of an element of the file, by its description: [{ name: value }]. */
function saidOf(text, type) {
  const line = new Map([...text.matchAll(/^#(\d+)=(.*);\r?$/gm)].map((x) => [x[1], x[2]])), ids = [...line].filter(([, v]) => v.startsWith('IFCPLATE(') && v.includes(`'${type}'`)).map(([k]) => k), rel = [...line.values()].filter((v) => v.startsWith('IFCRELDEFINESBYPROPERTIES('));
  return ids.map((id) => ({ line: line.get(id), ...Object.assign({}, ...rel.filter((v) => new RegExp('[(,]#' + id + '[,)]').test(v.slice(0, v.lastIndexOf(',')))).map((v) => Object.fromEntries([...line.get(/,#(\d+)\)$/.exec(v)[1]).matchAll(/#(\d+)/g)].map((x) => /^IFCPROPERTYSINGLEVALUE\('([^']*)',\$,\w+\((.*)\),\$\)$/.exec(line.get(x[1]))).filter(Boolean).map((x) => [x[1], x[2].startsWith("'") ? x[2].slice(1, -1) : Number(x[2])])))) }));
}
const A = floor({ open: OPEN, stops: [{ edge: 'all', finish: 'G60' }, { edge: 'holes', over: 50 }] });

await part('a run of stop is one element of the file', () => {
  const b = look(A.m), M = deck(A.m, b), text = ifcOf(A.m, b), P = saidOf(text, 'POUR STOP'), marks = coverMarks(A.m.state, b).of; eq([M.stops.length, P.length], [8, 8], 'four edges and the four sides of an opening'); ok(P.every((p) => /,\.SHEET\.\)$/.test(p.line)), 'IfcPlate of sheet', P[0].line);
  P.forEach((p, i) => { const q = M.stops[i], n = q.key + ': '; eq([p.Mark, p.Reference, p.Gauge, p.Finish, p.Pieces], [marks.get(M.id + '.' + q.key + '.1'), marks.get(M.id + '.' + q.key + '.1'), q.gauge, q.finish || undefined, q.n], n + 'mark, gauge, finish, pieces'); near(p.Length, q.len, n + 'length'); near(p.Thickness, q.t, n + 'thickness'); near(p.Weight, q.weight, n + 'weight'); near(p.Overhang, q.over[1], n + 'overhang'); near(p.Height, T, n + 'height'); });
  near(P.reduce((v, p) => v + p.Weight, 0), M.stops.reduce((v, q) => v + q.weight, 0), 'the weights add up to the list', 0.1); eq(Ci.coverParts({ state: A.m.state, built: b }), M.laid.pieces.length + 8, 'counted in what is said after the export');
  const base = guidSeed(A.m.state), ids = P.map((p) => /^IFCPLATE\('([^']{22})'/.exec(p.line)[1]), mine = ourPieces(A.m.state, b).list.filter((p) => p.group === 'stops'), keys = Ci.coverKeys(A.m.state, b).filter(([k]) => /\.t\./.test(k)); eq(ids, mine.map((p) => p.guid), 'the clash check knows each by the same GlobalId'); eq(ids, keys.map(([k]) => guidFor(base + k)), 'and the list of keys'); const I2 = Bf.idsOf(A.m, b); ok(ids.every((g) => I2.refOf(g)?.id === M.id), 'an issue about one finds its deck');
  const unknown = floor({ open: OPEN, stops: [{ edge: 'holes' }] }), U = saidOf(ifcOf(unknown.m), 'POUR STOP'); eq([U.length, U.some((p) => 'Overhang' in p || 'Thickness' in p || 'Gauge' in p || 'Weight' in p)], [4, false], 'where nobody knows the overhang nothing is made up'); const E = floor({ stops: [{ edge: 'all', kind: 'plate' }], plates: true }); eq(saidOf(ifcOf(E.m), 'POUR STOP').length, 0, 'an edge of bent plate is steel, and not there twice');
});

await part('its body', () => {
  const M = deck(A.m); for (const q of [...M.stops, { ...M.stops[0], gauge: null, t: null }, { ...M.stops[1], lip: 0, legs: M.stops[1].legs.slice(0, 2) }]) {
    const L = Ci.stopBodies(q); ok(L.length && L.every((b) => Ci.closed(b.tris) && Ci.volumeOf(b.pts, b.tris) > 0), q.key + ': closed, its faces outward'); const d = q.b.map((v, i) => (v - q.a[i]) / q.len), all = L.flatMap((b) => b.pts), along = all.map((p) => p[0] * d[0] + p[1] * d[1]), into = all.map((p) => p[0] * q.in[0] + p[1] * q.in[1]), up = all.map((p) => p[2]);
    near(Math.min(...along), 0, q.key + ': from its corner'); near(Math.max(...along), q.len, q.key + ': to the other'); near(Math.min(...into), 0, q.key + ': its outer face at the edge of the concrete'); near(Math.max(...into), q.legs ? q.legs[0][0] : q.leg, q.key + ': on to the flange'); near(Math.min(...up), 0, q.key + ': on the flange'); near(Math.max(...up), q.high, q.key + ': as high as the slab');
  }
  const q = M.stops[4], v = Ci.stopBodies(q).reduce((s, b) => s + Ci.volumeOf(b.pts, b.tris), 0), full = q.flat * q.t * q.len; ok(v < full && v > 0.93 * full, 'what it holds is its flat width by its thickness, less the bends', [v, full]);
});

await part('and back', async () => {
  for (const [k, F, n] of [['a floor', A, 8], ['ends on the flange', floor({ past: 0 }), 4], ['ribs the other way', floor({ dir: 90, studs: false }), 4], ['one edge with nothing', floor({ stops: [{ edge: 'all', gauge: '10', lip: 0, weld: { every: 200 } }, { edge: 'c1', kind: 'none' }] }), 3]]) {
    const text = ifcOf(F.m), one = await back(text), two = await back(ifcOf(one.m)), M = deck(F.m), N = deck(one.m); eq(M.stops.length, n, k + ': so many'); eq(stopsOf(N), stopsOf(M), k + ': the same stops'); eq(stopsOf(deck(two.m)), stopsOf(M), k + ': and once more'); eq(laidOf(N), laidOf(M), k + ': the same sheets'); eq(N.problems.map((p) => p.why), M.problems.map((p) => p.why), k + ': nothing new is said of it');
    eq([one.r.report.covers, one.r.report.notConverted], [{ n: 1, pieces: M.laid.pieces.length + n, points: 0 }, []], k + ': what the report says'); eq(one.m.state.members.length, F.m.state.members.length, k + ': no stop comes in as a plate');
  }
  const gone = await back(ifcOf(A.m).replace(/"slab":"[^"]{22}"/, '"slab":"0000000000000000000000"')); eq([gone.m.state.covers.length, gone.r.report.covers.points, gone.r.report.covers.lost, !!deck(gone.m).stops], [1, 1, 8, false], 'without its slab it has no edges: the stops are counted as not made again'); ok(reportLines(gone.r.report).includes(t('ifcimp.cover.lost', { n: 8 })), 'and the person is told', reportLines(gone.r.report));
});

await part('a part of the job without the beam of an edge', async () => {
  const some = async (m, what) => { const b = look(m), marks = Object.assign(Mk.markParts(b), { footingMark: new Map() }), P = Sc.scopeOf({ state: m.state, built: b, marks, pieces: Ps.piecesOf(m.state, b, marks), homes: { of: new Map() }, schedule: null, rcb: b.rc, index: { pieces: [], levelAt: () => '' } }, what); return back(writeIfc(P.state, P.built, Object.assign(P.marks, { footingMark: new Map() }), Rb.bendingSchedule([]), { now: new Date(0) })); }, line = (q, n) => reportLines(q.r.report).includes(t('ifcimp.cover.stops', { n })), pick = (F, steel) => ({ k: 'picked', refs: [{ kind: 'cover', id: F.id.d }, { kind: 'rc', id: F.id.s }, ...steel.map((q) => ({ kind: 'member', id: q.id }))] });
  const F = floor({ studs: false }), steel = F.m.state.members, bare = await some(F.m, pick(F, [])), all = await some(F.m, pick(F, steel)), one = await some(F.m, pick(F, steel.filter((q) => q.id !== F.id.b[0]))); eq([deck(bare.m).stops.map((q) => q.gauge), bare.r.report.covers.stops], [[null, null, null, null], 4], 'no beams: no overhang and no gauge, at four edges'); ok(line(bare, 4), 'and the report says so', reportLines(bare.r.report));
  eq([stopsOf(deck(all.m)), 'stops' in all.r.report.covers], [stopsOf(deck(F.m)), false], 'with all of them nothing is said'); eq(one.r.report.covers.stops, 1, 'one beam, one edge'); ok(line(one, 1), 'in words of its own', reportLines(one.r.report));
  for (const [k, past, more] of [['a slab that ends on the flange', 0, {}], ['the same, its gauge typed', 0, { gauge: '18' }], ['one that goes past it', 200, {}], ['the same, its gauge typed', 200, { gauge: '10' }]]) {   // the edge beam is of phase 2, and another stands 350 inside it
    const m = new Md.Model({ ...Md.emptyState('Phases'), uid: '0123456789abcdef' }); let s; m.change('a', (tx) => { for (const [x, phase] of [[0, 2], [350, 1], [3048, 1], [6096, 1]]) tx.addMember({ type: 'beam', profile: 'W16x31', position: 'top', start: [x, 0, Z], end: [x, LY, Z], phase }); s = tx.addRc({ kind: 'slab', x: LX / 2, y: LY / 2, z: Z + T, L: LX + 2 * past, B: LY, t: T, bot: { on: false } }); });
    const d = Ds.deckFor(m.state, look(m), s, { shape: 'C3', dir: 0, t: 0.749, label: '22' }); m.change('d', (tx) => tx.addCover({ ...d, deck: { ...d.deck, stops: [{ edge: 'c3', ...more }] } })); const q = await some(m, { k: 'phase', n: 1 }), was = deck(m).stops[0], is = deck(q.m).stops[0]; near(is.over[1] - was.over[1], 350, k + ': measured to the other beam'); eq(q.r.report.covers.stops, 1, k + ': said'); ok(line(q, 1), k + ': in the report'); eq('stops' in (await back(ifcOf(m))).r.report.covers, false, k + ': the whole job says nothing');
  }
});

await part('an edge of bent plate', async () => {
  const F = floor({ stops: [{ edge: 'all' }, { edge: 'c1', kind: 'plate' }], plates: true }), held = F.m.state.covers[0].deck.stops.find((q) => q.edge === 'c1').ids; ok(held.length === 4, 'four plates', held); const text = ifcOf(F.m);
  const evil = await back(text.replace(/"ids":\[[^\]]*\]/, '"ids":["m1","m2","m3","m4","m5","m6","m7","m8"]')), one = await back(text); for (const [k, q] of [['as it was written', one], ['with numbers that somebody changed', evil]]) { ok(q.m.state.covers[0].deck.stops.every((x) => !x.ids), k + ': it does not take the numbers of the other model', q.m.state.covers[0].deck.stops); ok(deck(q.m).problems.some((p) => p.why === 'stop-plate'), k + ': it says that the plates are missing'); }
  const M = deck(one.m), n = one.m.state.members.length; let made = []; one.m.change('p', (tx) => { made = Sp.makePlates(tx, M, null, {}); }); eq([made.length, one.m.state.members.length], [4, n + 4], 'made again with the button, and nothing else went'); ok(!deck(one.m).problems.some((p) => p.why === 'stop-plate'), 'then they fit'); eq(stopsOf(deck(one.m)).filter((q) => q[1] === 'sheet'), stopsOf(deck(F.m)).filter((q) => q[1] === 'sheet'), 'the other edges have their stops');
});

await part('studs in the ribs', async () => {
  const at = studsOf(A.m), one = await back(ifcOf(A.m)), two = await back(ifcOf(one.m)); eq(at.length, 3, 'on three beams'); ok(at.every(([k, l]) => k === 'ribs' && l.length > 10), 'in the ribs', at); eq(one.m.state.members.filter((q) => q.studs).map((q) => q.studs), A.m.state.members.filter((q) => q.studs).map((q) => q.studs), 'they come back with what was said of them'); eq(studsOf(one.m), at, 'each where it was'); eq(studsOf(two.m), at, 'and once more');
  eq([Sr.misfits(A.m.state, look(A.m)), Sr.misfits(one.m.state, look(one.m))], [[], []], 'in the ribs of the deck that came with them');
  const list = ourPieces(A.m.state, look(A.m)).list; ok(!list.some((p) => /stud/i.test(p.key)), 'they are no piece of the clash check'); const q = run(A.m); ok(q.notes.some((n) => n.key === 'studs'), 'which says so', q.notes); ok(!run(floor({ studs: false }).m).notes.some((n) => n.key === 'studs'), 'and only where there are some');
});

await part('a floor gives no false alarm', () => {
  const rules = (m) => [...Ru.firstRules(m.state).map((r) => ({ ...r, off: undefined }))].filter((r) => !/^wrench|^twice/.test(r.kind));
  for (const [k, F] of [['stops and an opening', A], ['ends on the flange', floor({ past: 0 })], ['ribs the other way', floor({ dir: 90 })], ['mesh over the deck', floor({ mesh: true })], ['edges of bent plate', floor({ stops: [{ edge: 'all', kind: 'plate' }], plates: true })], ['plate on one edge', floor({ stops: [{ edge: 'all' }, { edge: 'c1', kind: 'plate' }], plates: true })], ['far from zero', floor({ x0: 84000 })], ['a short way past', floor({ past: 60, mesh: true })]]) {
    const q = run(F.m, {}, rules(F.m)), M = deck(F.m), edge = new Set((M.w.deck.stops || []).flatMap((x) => x.ids || [])), met = q.items.filter((x) => edge.has(x.a.member) && edge.has(x.b.member)); eq(told({ items: q.items.filter((x) => !met.includes(x)) }), [], k); eq(met.length, k === 'edges of bent plate' ? 4 : 0, k + ': at a corner two plates are in each other until a person cuts them, and that is told'); const s = M.stops.filter((x) => x.kind === 'sheet').length; if (s) { const c = q.checked.find((x) => x.rule === 'stops-steel'); eq(c.a, s, k + ': each stop was looked at'); ok(c.near >= s, k + ': near its beams', c); }
  }
  const up = run(floor({ columns: 8000 }).m); eq(up.items.filter((x) => [x.a, x.b].some((p) => p.ref.kind === 'cover')), [], 'columns of steel that go on up are not told against deck and stops');
  const mesh = floor({ mesh: true }), rc = look(mesh.m).rc.items[0].res.info; ok(rc.mesh?.length && look(mesh.m).studs.size === 3 && deck(mesh.m).stops.length === 4, 'mesh, studs and stops are all there', Object.keys(rc));
});

await part('what goes through a stop', () => {
  const pipe = (lo, hi) => { const c = [[lo[0], lo[1], lo[2]], [hi[0], lo[1], lo[2]], [hi[0], hi[1], lo[2]], [lo[0], hi[1], lo[2]], [lo[0], lo[1], hi[2]], [hi[0], lo[1], hi[2]], [hi[0], hi[1], hi[2]], [lo[0], hi[1], hi[2]]], f = [[0, 1, 2], [0, 2, 3], [4, 6, 5], [4, 7, 6], [0, 4, 5], [0, 5, 1], [1, 5, 6], [1, 6, 2], [2, 6, 7], [2, 7, 3], [3, 7, 4], [3, 4, 0]]; return { r: { id: 'rm-1', name: 'pipe.obj', kind: 'obj', mark: 'x', hash: '', k: 1, up: 'z', b: [0, 0, 0], p: [0, 0, 0], q: [0, 0, 0, 1], opacity: 1 }, flat: readRefModel(new TextEncoder().encode('o Pipe\n' + c.map((p) => 'v ' + p.join(' ') + '\n').join('') + f.map((x) => 'f ' + x.map((i) => i + 1).join(' ') + '\n').join(''))) }; };
  const F = floor({ studs: false }), hit = (lo, hi) => run(F.m, { models: [pipe(lo, hi)] }, Ru.COVER_RULES.filter((r) => r.id === 'sheeting-ref')).items.filter((x) => [x.a, x.b].some((p) => p.group === 'stops')), x = LX + PAST;
  const a = hit([x - 200, 2000, Z + 100], [x + 200, 2040, Z + 140]); eq([a.length, a[0]?.through], [1, true], 'a tube out through the edge'); near(a[0].at[0], x, 'where', 5); near(a[0].at[2], Z + 120, 'at its height', 25);
  eq(hit([x, 2000, Z + 20], [x + 200, 2040, Z + 60]).length, 0, 'one that only lies against it from outside'); eq(hit([x - 4, 2000, Z + 20], [x + 200, 2040, Z + 60]).length, 0, '4 in'); eq(hit([x - 8, 2000, Z + 20], [x + 200, 2040, Z + 60]).length, 1, '8 in'); eq(hit([x - 200, 2000, Z - 300], [x - 160, 2040, Z]).length, 0, 'one that ends under its leg'); eq(hit([x - 200, 2000, Z - 300], [x - 160, 2040, Z + 300]).length, 1, 'one up through its leg');
  const col = run(change(floor({ studs: false }).m, (tx) => tx.addRc({ kind: 'column', x: LX + PAST, y: 3000, z0: 0, z1: 8000, w: 300, d: 300 }))); ok(col.items.some((q) => q.rule === 'stops-concrete' && q.through), 'a concrete column at the edge', told(col)); const post = run(change(floor({ studs: false }).m, (tx) => tx.addMember({ type: 'brace', profile: 'HSS4x4x1/4', position: 'middle', start: [LX + PAST, 3000, 3000], end: [LX + PAST, 3000, 5000] }))); ok(post.items.some((q) => q.rule === 'stops-steel'), 'steel that is no column', told(post));
  const b = look(F.m), s = ourPieces(F.m.state, b).list.find((p) => p.group === 'stops'), other = (key) => ({ key, group: 'concrete', host: key }); eq([Cc.meantToMeet(s, other('rc' + F.id.s), b), Cc.meantToMeet(s, other('rcr999'), b)], [true, false], 'its own slab and another');
});

await part('the plates of an edge and what they close', () => {
  const F = floor({ stops: [{ edge: 'all', kind: 'plate' }], plates: true }), b = look(F.m), E = Cc.edgePlates(b), id = F.m.state.covers[0].deck.stops.find((q) => q.edge === 'c0').ids[0], p = ourPieces(F.m.state, b).list.find((x) => x.member === id), at = (host) => ({ host }); eq([Cc.ownEdge(E, p, at('rc' + F.id.s)), Cc.ownEdge(E, at('cover' + F.id.d), p), Cc.ownEdge(E, p, at('rcr999')), Cc.ownEdge(E, { member: F.id.b[0] }, at('rc' + F.id.s))], [true, true, false, false], 'its slab, its deck, another slab, another piece of steel');
  const q = run(change(floor({ stops: [{ edge: 'all', kind: 'plate' }], plates: true }).m, (tx) => { const s = tx.addRc({ kind: 'slab', x: LX + 1000, y: 3000, z: Z + 100, L: 2000, B: 2000, t: 80 }); return s; })); ok(q.items.some((x) => x.rule === 'steel-concrete'), 'another slab against them is told', told(q)); eq(Cc.edgePlates(look(A.m)).size, 0, 'none where no edge is of plate');
});

await part('the same sheets everywhere', () => {
  for (const [k, F] of [['a floor', A], ['ribs the other way', floor({ dir: 90 })], ['ends on the flange', floor({ past: 0 })]]) { const b = look(F.m), M = deck(F.m, b), L = M.laid.pieces, D = saidOf(ifcOf(F.m, b), 'STEEL DECK'), C = ourPieces(F.m.state, b).list.filter((p) => p.group === 'sheets'); eq([D.length, C.length], [L.length, L.length], k + ': so many in the file and in the check'); eq(D.map((p) => Math.round(p.Length)), L.map((p) => Math.round(p.order)), k + ': as long'); eq(C.map((p) => p.key), L.map((p) => 'cover' + M.id + '.' + p.key), k + ': with the same keys'); ok(M.supports.length >= 2 && C.every((p) => M.supports.every((s) => (s.ids || [s.id]).every((id) => p.on.has(id)))), k + ': on the same steel', M.supports.length); }
});

await part('without stops nothing changes', () => {
  const F = floor({ stops: null, studs: false }), b = look(F.m), text = ifcOf(F.m, b); ok(!/POUR STOP/.test(text), 'no such element'); ok(!Ru.firstRules(F.m.state).some((r) => [r.a, r.b].includes('stops')), 'no such rule'); eq(Ru.firstRules(F.m.state).length, Ru.DEFAULT_RULES.length + Ru.COVER_RULES.length, 'the rules of the sheets as they were'); eq([{}, { covers: [{ kind: 'deck', on: { slab: 'r1' }, deck: { stops: [{ edge: 'all', kind: 'plate' }] } }] }, { covers: [{ kind: 'deck', on: { slab: 'r1' }, deck: { stops: [{ edge: 'all' }] } }] }].map(Ru.hasStops), [false, false, true], 'who has some');
  eq(Ru.cleanRules(Ru.STOP_RULES).list.length, Ru.STOP_RULES.length, 'each is a good rule'); const v = (m) => JSON.parse(m.toJSON()).version; eq(v(A.m), 74, 'stops and studs: 74'); const G = floor(); change(G.m, (tx) => Ru.setRules(tx, [...Ru.firstRules(tx.s)].slice(1))); eq(v(G.m), 75, 'with a written rule about them: 75'); eq(Md.readModel(G.m.toJSON()).state.clashRules.filter((r) => r.a === 'stops').length, 4, 'and it comes back');
});

await part('the rules on the screen', () => {
  const show = (m) => { const ST = { model: m, built: look(m), reportTab: 'clashes' }, ctx = { ST, root: document.body, print() {}, renderReport() {}, hiddenPhases: new Set(), author: () => '', numIn: () => new Node('input'), edit: (l, fn) => { m.change(l, fn); return true; } }, ui = Cf.mountClashFollow(ctx), root = new Node('div'); root.append(...ui.panel()); return { root, again: () => root.replaceChildren(...ui.panel()), list: () => [...root.querySelector('[data-rule-b]').querySelectorAll('option')].map((o) => o.value), button: () => root.querySelector('[data-rule-cover]') }; };
  const bare = show(floor({ stops: null }).m); ok(bare.list().includes('sheets') && !bare.list().includes('stops'), 'a deck without stops is not asked about them', bare.list()); const F = floor(), q = show(F.m); ok(q.list().includes('stops') && q.root.textContent.includes(t('clash.group.stops')), 'one with some is'); eq(q.button(), null, 'the first rules have them');
  change(F.m, (tx) => Ru.setRules(tx, [...Ru.DEFAULT_RULES.slice(0, 2), ...Ru.COVER_RULES])); q.again(); ok(q.button(), 'rules that are older than the stops'); q.button().click(); eq(F.m.state.clashRules.length, 2 + Ru.COVER_RULES.length + Ru.STOP_RULES.length, 'get those of the stops'); q.again(); eq(q.button(), null, 'once');
  change(F.m, (tx) => Ru.setRules(tx, Ru.DEFAULT_RULES.slice(0, 2))); q.again(); q.button().click(); eq(F.m.state.clashRules.length, 2 + Ru.COVER_RULES.length + Ru.STOP_RULES.length, 'or both');
  for (const [k, had] of [['all of the stops', Ru.STOP_RULES], ['one of the stops', Ru.STOP_RULES.slice(0, 1)]]) { change(F.m, (tx) => Ru.setRules(tx, [...Ru.DEFAULT_RULES.slice(0, 2), ...had])); q.again(); ok(q.button(), k + ' and none of the sheets: it is offered'); q.button()?.click(); eq(F.m.state.clashRules.map((r) => r.id), [...Ru.DEFAULT_RULES.slice(0, 2), ...had, ...Ru.COVER_RULES].map((r) => r.id), k + ': those of the sheets come, and none of the stops that was taken out'); q.again(); eq(q.button(), null, k + ': once'); }
});

await part('words and help', () => {
  for (const l of LANGS) { ok(words[l]['clash.group.stops'], l + ': the group has a name'); const h = (f) => fs.readFileSync(path.join(APP, 'help', l === 'en' ? '' : l, f + '.md'), 'utf8'); ok(h('ifc-export').includes('POUR STOP') && h('ifc-export').includes('topic:deck#pour-stops'), l + ': the page of the IFC file has the stops'); ok(h('clash-check').includes('topic:deck#pour-stops'), l + ': and that of the clash check'); ok(!/nor its pour stops|ni sus fronteras|ni sus remates de borde/.test(h('deck')), l + ': none says that they are missing'); }
  const s = ourPieces(A.m.state, look(A.m)).list.find((p) => p.group === 'stops'); ok(s.name.startsWith(t('stop.kind.sheet')) && / ga$/.test(s.name), 'a stop is called by its gauge', s.name); ok(Sb.stopSkin(deck(A.m).stops[0], 5, 5).length === 3 && Sb.stopSkin({ ...deck(A.m).stops[0], kind: 'plate' }, 5, 5).length === 0, 'three legs'); ok(words.en['@context']['clash.group.stops'], 'with its context');
});

console.log(`stops join: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
