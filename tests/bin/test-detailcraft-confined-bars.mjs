#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-confined-bars.mjs — the bars of confined walls (mas/confined-bars.js) in the schedule, its marks, phases, parts of a job and lists sent to the shop; concrete, forms and words of their lists. The numbers were worked out by hand. Invented examples only.
 *   node bin/test-detailcraft-confined-bars.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js');
I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 600), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b)), near = (a, b, m, d = 1e-6) => ok(Math.abs(a - b) <= d, m, a + ' vs ' + b);
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 4).join(' | ')); } };
const Md = await load('model.js'), Re = await load('mas/mas-rec.js'), Co = await load('mas/confined.js'), Li = await load('mas/mas-list.js'), Wo = await load('mas/confined-words.js'), Rd = await load('rc-detail.js'), Rb = await load('rebar.js'), Br = await load('bar-rows.js'), Ph = await load('rc-phases.js'), Bl = await load('bar-list-rec.js'), Bs = await load('bar-sent.js'), Cv = await load('concrete-volume.js'), Bu = await load('build.js'), Mk = await load('marks.js'), Ba = await load('rc/bars.js');
const P = { l: 390, h: 190, t: 120 }, WIN = { kind: 'window', at: 2000, sill: 900, w: 1200, h: 1200 }, REC = (o = {}, conf = {}) => ({ a: [0, 0], b: [6000, 0], z0: 0, z1: 2700, piece: P, way: 'confined', conf: { class: 'general', ...conf }, ...o });
const W = (o = {}, conf = {}) => { const r = Re.checkMasonry({ no: 1, ...REC(o, conf) }); if (!r.ok) throw new Error(JSON.stringify(r)); return { id: 'i' + (r.w.no || 1), phase: 1, ...r.w }; };
const rows = (...l) => Rd.rcBuild({ masonry: l }).schedule.rows, short = (r) => [r.mark, r.count, r.shape, Math.round(r.length * 10) / 10], kg = (l) => l.reduce((s, r) => s + r.totalWeight, 0);
function site(o = {}) {
  const m = new Md.Model({ ...Md.emptyState('Hall'), uid: '0123456789abcdef', ...o });
  m.change('made', (tx) => { tx.addFooting({ x: 0, y: 0, top: 0, L: 1500, B: 1500, H: 400 }); tx.addRc({ kind: 'column', name: 'C-1', x: 12000, y: 0, z0: 0, z1: 4000, w: 400, d: 400 }); tx.addRc({ kind: 'beam', name: 'B-1', a: [12000, 3000, 3000], b: [18000, 3000, 3000], w: 300, h: 500, phase: 2 }); }); return m;
}
const madeOf = (state) => { const built = Bu.build(state), marks = Mk.markParts(built); marks.footingMark = Mk.markFootings(state.footings); return { state, built, marks }; };
const schedule = (state, rb = Rd.rcBuild(state)) => Rd.mergeSchedule(Rb.bendingSchedule(state.footings), rb);

await part('the bars of the wall of the paper', () => {
  const R = rows(W()); eq(R.map(short), [['3M1', 12, 'L', 2793.6], ['3M2', 8, 'U', 6187.1], ['2M1', 130, 'T', 493.5]], 'marks, number, shape, length'); R.forEach((r, i) => near(r.totalWeight, [18.76, 27.70, 15.97][i], r.mark + ' weight', 0.006)); near(kg(R), 62.43, 'all', 0.01);
  near(R[0].dims.A, 2665, 'A'); near(R[0].dims.B, 152.4, 'B', 0.01); near(R[1].dims.A, 5930, 'of the dala'); eq(Object.values(R[2].dims).map((v) => Math.round(v * 10) / 10), [120, 90, 38.1], 'of a tie: the longer side first'); eq(R.map((r) => r.fy), [420, 420, 210], 'two steels');
  const w = W({ open: [WIN] }), o = rows(w); eq(o.map(short), [['3M1', 16, 'L', 2793.6], ['3M2', 8, 'U', 6187.1], ['3M3', 8, 'U', 1687.1], ['2M1', 170, 'T', 493.5]], 'with a window'); near(kg(o), 81.15, 'its weight', 0.01); eq(rows(W({}, { class: 'small' })).at(-1).count, 112, 'small building');
  const all = rows(W({}, { k: { lapAt: 'all' } })); eq(all.slice(0, 2).map((r) => [r.shape, Math.round(r.dims.A)]), [['S', 1645], ['L', 1610]], 'lapped'); const half = rows(W({}, { k: { lapAt: 'half' } })); eq(half.slice(0, 4).map((r) => r.count), [6, 6, 6, 6], 'half and half');
  const foot = rows(W({}, { foot: { into: 400, hook: 90 } }))[0]; eq([foot.shape, Math.round(foot.dims.A), Math.round(foot.length * 10) / 10], ['U', 3065, 3322.1], 'a hook at the foot'); eq(rows(W({}, { foot: { into: 400 } }))[0].dims.A, 3065, 'without a hook'); const turn = rows(W({}, { foot: { into: 400, hook: 180 } }))[0]; eq([turn.shape, turn.curve.pts.length], ['K', 5], 'a hook of 180°');
  const long = rows(W({ b: [14000, 0] })).filter((r) => r.length > 2500 && r.mark !== '3M1'); eq(long.map((r) => [Math.round(r.dims.A), r.count]), [[11800, 4], [2530, 4], [5900, 4], [8430, 4]], 'a long dala: each pair is 14,330'); ok(long.every((r) => r.length < 12000), 'none over 12 m');
  const two = [W(), W({ no: 2, b: [0, 4000] })]; eq(rows(...two).filter((r) => r.shape === 'U').map((r) => Math.round(r.dims.A)), [5990, 3990], 'through the corner'); eq(rows(two[0], { ...two[1], conf: undefined, way: undefined }).map(short), rows(two[0]).map(short), 'a wall of pieces has none');
});

await part('where they are', () => {
  for (const w of [W({ open: [WIN] }), W({ a: [500, 800], b: [500, 9800], side: 'left', z0: 300, z1: 3600 }, { k: { n: 8, bar: '#4', along: 300, lapAt: 'half' }, d: { n: 6 }, foot: { into: 500, hook: 90 } }), W({ b: [25000, 0] }, { k: { lapAt: 'all' } })]) {
    const C = Co.confinedOf(w, [w]), g = Rd.rcBuild({ masonry: [w] }).masonry[0].res.groups, F = Co.frameOf(w), o = F.at(0), ux = F.at(1).map((v, i) => v - o[i]), un = F.at(0, 1).map((v, i) => v - o[i]); let out = 0;
    for (const q of g) for (const pts of q.polys) for (const p of Ba.tessellate(pts, q.rc)) { const d = p.map((v, i) => v - o[i]), x = d[0] * ux[0] + d[1] * ux[1], n = d[0] * un[0] + d[1] * un[1], lim = C.w.conf.k.cover + Rd.barOf(q.bar).db / 2 - 0.01; if (Math.abs(n) > w.piece.t / 2 - lim || x < lim - 1 || x > C.L - lim + 1 || d[2] > C.H - lim || d[2] < (w.conf.foot ? -w.conf.foot.into : 0) - 0.01) out++; }
    eq(out, 0, 'every bar in the wall with its cover'); ok(g.every((q) => q.count === q.polys.length && q.homes.length === q.count && q.homes.every((h) => C.ks.some((k) => k.id === h) || C.ds.some((d) => d.id === h))), 'each has a home'); ok(g.every((q) => q.polys.every((p) => Math.abs(Ba.centerLength(p, q.rc) - q.length) < 0.05)), 'its length is that of its line');
    eq(g.filter((q) => q.role === 'mas-kt').reduce((s, q) => s + q.count, 0), C.ks.reduce((s, k) => s + k.ties.length, 0), 'as many ties');
  }
  ok(Rd.barOf('1/4').markPre === '2' && !Rb.BARS.has('1/4'), 'the 1/4 in. bar is found by its name, and is no bar of concrete'); ok(!('masonry' in Rd.rcBuild({})), 'no list without confined walls');
});

await part('beside the bars of the rest', () => {
  const m = site(), before = schedule(m.state), ids = [before.footRows, before.rcRows].map((l) => l.map((r) => [r.mark, r.count, r.length, r.roles, r.grade])); let w; m.change('w', (tx) => { w = tx.addMasonry(REC({ phase: 3, open: [WIN] })); });
  const rb = Rd.rcBuild(m.state), S = schedule(m.state, rb), mine = S.rcRows.filter((r) => r.kind === 'masonry'); eq([S.footRows, S.rcRows.filter((r) => r.kind !== 'masonry')].map((l) => l.map((r) => [r.mark, r.count, r.length, r.roles.filter((x) => !/^fy/.test(x)), r.grade])), ids, 'every other row as before'); eq(mine.map((r) => r.mark), ['3M1', '3M2', '3M3', '2M1'], 'these last');
  const pl = Br.barPlaces(m.state, S, { labels: rb.labels }); for (const r of S.rows) eq(pl.reduce((s, p) => s + p.bars.filter((b) => b.row.mark === r.mark && (b.row.kind === 'footing') === (r.kind === 'footing')).reduce((q, b) => q + b.n, 0) * 1, 0), r.count, r.mark + ': the sum of its places'); ok(pl.some((p) => p.kind === 'masonry' && p.phase === 3), 'the wall is a place');
  const f = Ph.phaseBars(m.state, S, (n) => n); near([...f.kg.values()].reduce((s, v) => s + v, 0) + f.loose, kg(S.rows), 'the phases add up', 1e-6); near(f.kg.get(3), 81.15, 'that of the wall', 0.01); ok(Br.toBuy(S.rows).rows.some((x) => x.bar === '1/4' && /210/.test(x.grade)), 'to buy');
  m.change('d', (tx) => tx.removeMasonry([w])); eq([schedule(m.state).footRows, schedule(m.state).rcRows].map((l) => l.map((r) => [r.mark, r.count, r.length, r.roles, r.grade])), ids, 'taken away again');
});

await part('a list sent to the shop', () => {
  const m = site(); m.change('w', (tx) => tx.addMasonry(REC())); m.change('l', (tx) => Bl.addBarList(tx, { at: '2026-05-04', rows: [{ m: 'x', k: '0'.repeat(16), b: '#3', s: 'S', d: { A: 100 }, L: 100, n: 1 }] }));
  const S = schedule(m.state), L = Bs.listRows(S.rcRows); m.change('l', (tx) => Bl.addBarList(tx, { at: '2026-05-05', rows: L })); const q = new Md.Model(), r = q.load(m.toJSON()); eq(r.warnings, [], 'opens without a word'); const t = q.state.barLists[1].rows.find((x) => x.m === '2M1'); eq([t?.b, t?.f, t?.n], ['1/4', 210, 130], 'the ties are in it'); eq(q.toJSON(), m.toJSON(), 'the same bytes');
  q.change('w', (tx) => tx.addMasonry(REC({ a: [0, 9000], b: [6000, 9000] }, { k: { bar: '#4' } }))); const now = schedule(q.state).rcRows; eq(now.find((x) => x.mark === '2M1')?.count, 260, 'their mark stays'); eq(Bs.since(q.state.barLists[1], now).rows.filter((x) => x.k === 'gone' || x.k === 'other'), [], 'nothing else took one');
  q.change('d', (tx) => tx.removeMasonry(q.state.masonry.map((w) => w.id))); eq(JSON.parse(q.toJSON()).version, 78, 'the list still needs this version');
});

await part('the lists of the walls', () => {
  const w = W(), X = { state: { masonry: [w, W({ no: 2, b: [0, 4000], phase: 2 })] } }, [T] = Li.masonryTables(X); eq(T.concrete.slice(1, 3).map((r) => r.slice(0, 2)), [['K-1', '5'], ['D-1', '4']], 'concrete by type'); eq(T.concrete.at(-1)[4], '0.576', 'the corner once'); eq(Li.masonryTables(X, { by: 'wall' }).map((g) => g.concrete.at(-1)[4]), ['0.348', '0.228'], 'each wall with what is its own');
  ok(T.notes.includes(I.t('mas.list.bars')) && T.notes.includes(I.t('mas.conf.dwg.code.none')), 'its notes', T.notes); ok(Li.masonryCsv(X).includes(I.t('mas.list.concrete')), 'and the file'); const { way, conf, ...plain } = w; eq(Object.keys(Li.masonryTables({ state: { masonry: [plain] } })[0]), ['key', 'title', 'walls', 'cuts', 'buy', 'notes'], 'without one the tables of before');
  const part1 = { state: { ...X.state, masonry: [X.state.masonry[1]] }, built: { whole: { state: X.state } } }; eq(Li.masonryTables(part1)[0].concrete.at(-1)[4], '0.228', 'a part of the job has the places of the whole');
  const m = site(); m.change('w', (tx) => tx.addMasonry(REC())); const M = madeOf(m.state), v = Cv.concreteVolumes(m.state, M.built, M.marks); eq(v.rows.some((r) => r.kind === 'masonry'), false, 'not among the volumes of the structure'); ok(v.left.includes(I.t('bar2.vol.left.masonry', { v: '0.346 m³', fc: 20 })), 'said there', v.left);
  const P1 = Li.masonryProblems({ masonry: [W({ open: [WIN] }, { off: [1925, 3275], class: undefined })] }); eq(P1.map((p) => p.code), ['mas-conf', 'mas-conf', 'mas-conf-note', 'mas-conf-note'], 'its problems, each kind once: taken out, too far apart, no foot, no class'); eq(new Set(P1.map((p) => p.text)).size, P1.length, 'each its own words');
});

await part('the words', () => {
  const l = [W({ open: [WIN, { ...WIN, at: 4500, w: 600, h: 1550 }] }, { class: undefined, off: [1925, 900], at: [2300], levels: [1000], k: { lapAt: 'all', bar: '#7' }, d: { lap: 200 } }), W({ no: 2, b: [700, 3940] }), W({ no: 3, a: [0, 20000], b: [14000, 20000] }), W({ no: 4, a: [0, 30000], b: [250, 30000] }), W({ no: 5, a: [0, 40000], b: [6000, 40000], z1: 250 })], said = l.flatMap((w) => Co.confinedOf(w, l).checks.map((c) => [c, Wo.checkText(c, l)]));
  ok(said.length > 60, 'many'); const key = said.filter(([, s]) => /mas\.conf\./.test(s)); if (I.t('mas.conf.meets') !== 'mas.conf.meets') eq(key.map(([c]) => c.id), [], 'a word for each check'); ok(!said.some(([, s]) => /\{[a-z]+\}|undefined|NaN|\bsafe\b|strong|\bOK\b|type I/i.test(s)), 'and no promise', said.map(([, s]) => s).find((s) => /\{[a-z]+\}|undefined|NaN|safe|strong|OK/i.test(s)));
  if (I.t('mas.conf.meets') !== 'mas.conf.meets') for (const [c, s] of said) if (c.status !== 'note') ok(s.includes(c.clause) && /NTC-M 2023/.test(s), c.id + ': with its clause', s);
});
await part('bars stay in the wall, and under 12 m', async () => {
  const { tessellate } = await load('rc/bars.js');
  const res = (w) => Rd.rcBuild({ masonry: [w] }).masonry[0].res.groups, ids = (w) => Co.confinedOf(w, [w]).checks.map((c) => c.id);
  const out = (w) => { let far = 0; for (const g of res(w)) for (const pts of g.polys) for (const p of tessellate(pts, g.rc)) { const r = Rd.barOf(g.bar).db / 2; far = Math.max(far, -(p[0] - r), p[0] + r - w.b[0], p[2] + (/^mas-(k|d)t$/.test(g.role) ? 0 : r) - w.z1, g.role === 'mas-k' ? -p[2] : -(p[2] - r)); } return far; };
  const sill = (v, bar) => W({ open: [{ ...WIN, sill: v }] }, { d: { bar } });
  for (const [n, w] of [['sill at 300, #4', sill(300, '#4')], ['sill at 400, #6', sill(400, '#6')], ['a dala at 160, #5', W({}, { levels: [160], d: { bar: '#5' } })], ['250 high', W({ z1: 250 })], ['250 long', W({ b: [250, 0] })], ['280 long', W({ b: [280, 0] })]]) ok(out(w) < 0.6, n + ': no hook stands out', out(w));
  const tight = W({ z1: 250 }, { d: { bar: '#6' } }); ok(ids(tight).includes('hook-room'), 'where neither way has room the bars are straight, and it is told', ids(tight)); ok(res(tight).filter((g) => g.role === 'mas-d').every((g) => g.shape === 'S'), 'straight');
  for (const L of [11700, 11870, 11900, 14000, 30000]) for (const bar of ['#3', '#5', '#8']) { const far = Math.max(...res(W({ b: [L, 0] }, { d: { bar } })).filter((g) => g.role === 'mas-d').map((g) => g.length)); ok(far <= 12000.5, L + ' ' + bar + ': no bar over 12 m, hooks and all', far); }
});

await part('the bars of a lap touch', () => {
  const axes = (w, role, end) => { const g = Rd.rcBuild({ masonry: [w] }).masonry[0].res.groups.filter((q) => q.role === role); return g.flatMap((q) => q.polys.map((p, i) => ({ p, q, home: q.homes[i] }))); };
  for (const n of [4, 6]) { const l = axes(W({}, { k: { n, lapAt: 'all' } }), 'mas-k').filter((x) => x.home === 'k@75'), low = l.filter((x) => x.q.shape === 'S'), high = l.filter((x) => x.q.shape === 'L'); eq([low.length, high.length], [n, n], n + ' bars'); for (const a of low) { const d = Math.min(...high.map((b) => Math.hypot(a.p[0][0] - b.p[0][0], a.p[0][1] - b.p[0][1]))); near(d, 9.525, 'one diameter between their middles', 0.01); } }
});

await part('every bar is in concrete', () => {
  const DOOR = (at, w = 900, h = 2100) => ({ kind: 'door', at, sill: 0, w, h }), ids = (w) => Co.confinedOf(w, [w]).checks.filter((c) => c.status !== 'meets').map((c) => c.id), made = (w) => Rd.rcBuild({ masonry: [w] }).masonry[0].res.groups;
  /** The points of its bars over the foundation that are in no castillo and no dala, and how near a tie comes to a face. */
  const look = (w) => { const C = Co.confinedOf(w, [w]), box = [...C.ks, ...C.ds.flatMap((d) => d.spans.map((s) => ({ ...s, z0: d.z0, z1: d.z1 })))], bad = []; let face = Infinity; for (const g of made(w)) for (const pts of g.polys) for (const p of Ba.tessellate(pts, g.rc)) { const r = Rd.barOf(g.bar).db / 2; if (/t$/.test(g.role)) face = Math.min(face, C.t / 2 - Math.abs(p[1]) - r); if (p[2] > 0.01 && !box.some((b) => p[0] > b.x0 && p[0] < b.x1 && p[2] > b.z0 && p[2] < b.z1)) bad.push([g.role, ...p.map(Math.round)]); } return { bad, face }; };
  const head = W({ z1: 2250, open: [DOOR(1430)] }, { d: { h: 200 } }), K = Co.confinedOf(head, [head]).ks; eq(look(head).bad.slice(0, 3), [], 'a door up to the roof dala: the hooks beside it turn to where the dala goes on'); eq(K.map((k) => k.turn), [1, -1, 1, -1, -1], 'left of it to the left'); ok(!ids(head).includes('hook-room'), 'they have room');
  const both = W({ z1: 2250, b: [3000, 0], open: [DOOR(150), DOOR(1200)] }, { d: { h: 200 } }), B = Co.confinedOf(both, [both]); eq(look(both).bad.slice(0, 3), [], 'doors on both sides'); eq([B.ks.find((k) => k.x0 === 1050).turn, ids(both).includes('hook-room')], [0, true], 'straight, and told', B.ks.map((k) => [k.x0, k.turn])); ok(Co.confinedProblems([both]).some((p) => p.text.includes(I.t('mas.conf.do.hook-open'))), 'with what to do');
  for (const at of [200, 260]) { const w = W({ open: [DOOR(at, 1200)] }), C = Co.confinedOf(w, [w]), low = C.ds.find((d) => d.why === 'floor'); eq(look(w).bad.slice(0, 3), [], 'a door at ' + at + ': no hook of the short dala in the pieces'); eq([low.runs[0].bare, low.runs[1].bare], [[false, true], undefined], 'its end beside the door is straight'); eq(C.checks.filter((c) => c.id === 'hook-end').map((c) => [c.vars.z, c.vars.x]), [[0, at]], 'and that is told'); ok(Co.confinedProblems([w]).some((p) => p.code === 'mas-conf-note' && p.text.includes('without a hook')), 'in Problems too'); eq(made(w).filter((g) => g.role === 'mas-d' && g.polys[0].every((p) => p[0] < at)).map((g) => [g.shape, g.count]), [['L', 4]], 'one hook, in the castillo'); }
  for (const off of [[75], [5925], [3000], [75, 5925]]) { const w = W({}, { off }); eq(look(w).bad.slice(0, 3), [], 'taken out at ' + off); eq(ids(w).filter((c) => c === 'hook-end').length, off.filter((x) => x !== 3000).length * 2, 'both dalas end there, told once each'); }
  ok(!ids(W()).some((c) => /hook/.test(c)) && Co.confinedOf(W(), [W()]).ds.every((d) => d.runs.every((r) => !('bare' in r))), 'nothing of it in a wall with its castillos');
});

await part('the ends of a tie stay in the concrete', () => {
  const most = (w) => { let y = 0; for (const g of Rd.rcBuild({ masonry: [w] }).masonry[0].res.groups) if (/t$/.test(g.role)) for (const p of g.polys.flatMap((q) => Ba.tessellate(q, g.rc))) y = Math.max(y, Math.abs(p[1]) + Rd.barOf(g.bar).db / 2); return y; }; let drawn = 0, none = 0;
  for (const t of [100, 110, 120, 143, 150, 194]) for (const tie of ['1/4', '#3', '#4', 'H8', 'H10', 'H12']) for (const cover of [10, 15, 20]) { const w = W({ piece: { ...P, t } }, { k: { tie, cover }, d: { tie } }), C = Co.confinedOf(w, [w]), says = C.checks.some((c) => c.id === 'tie-fit' && c.status === 'not'), y = most(w); if (y) drawn++; else none++; ok(says === !y && y <= t / 2 - 10 + 0.05, [t, tie, cover].join(', ') + ': inside with 10 of cover, or none and told', [y, says]); }
  ok(drawn > 50 && none > 10, 'some of both', [drawn, none]); const fits = (t, tie) => Co.confinedOf(W({ piece: { ...P, t } }, { k: { tie } }), []).checks.every((c) => c.id !== 'tie-fit'); eq([fits(120, '1/4'), fits(120, '#3'), fits(120, '#4'), fits(110, '#4'), fits(100, '#3'), fits(194, '#4')], [true, true, false, false, false, true], 'by hand: No. 4 reaches 120.8 and 10 in 105');
});

await part('a hook at the foot needs depth', () => {
  const of = (foot) => { const w = W({ open: [{ kind: 'door', at: 1430, sill: 0, w: 900, h: 2100 }] }, { foot }), C = Co.confinedOf(w, [w]), g = Rd.rcBuild({ masonry: [w] }).masonry[0].res.groups.filter((q) => q.role === 'mas-k'); return { C, note: C.checks.filter((c) => /^foot/.test(c.id)).map((c) => c.id), turned: g.some((q) => q.shape !== 'L'), high: Math.max(...g.flatMap((q) => q.polys.flatMap((p) => Ba.tessellate(p, q.rc).filter((v) => v[0] > 1431 && v[0] < 2329 && v[2] < 2100).map((v) => v[2]))), -1e9) }; };
  const none = of({ into: 0, hook: 90 }); eq([none.note, none.turned, none.C.foot], [['foot', 'foot-hook'], false, null], '0 deep: no hook, and the engineer is still asked'); eq(of({ into: 0 }).note, ['foot'], '0 without one'); eq(none.C.checks.find((c) => c.id === 'foot-hook').vars, { into: 0, need: 25 }, 'what it needs: 15 of cover and the bar'); ok(none.high < -1e8, 'nothing in the doorway');
  for (const [hook, need] of [[90, 25], [180, 95]]) { const low = of({ into: need - 5, hook }), ok1 = of({ into: need, hook }); eq([low.note, low.turned, low.C.ks[0].foot], [['foot-hook'], false, { into: need - 5, hook: null }], hook + '°, not deep enough'); eq([ok1.note, ok1.turned], [[], true], hook + '°, deep enough'); ok(ok1.high <= -15 - (hook === 90 ? 4.76 : 0) + 0.01, hook + '°: all of it under the wall', ok1.high); }
});

await part('what is printed adds up', () => {
  const add = (T, k) => [T.slice(1, -1).reduce((s, r) => s + Math.round(Number(r[k]) * 1000), 0), Math.round(Number(T.at(-1)[k]) * 1000)];
  for (const units of ['mm', 'ftin']) for (const L of [3000, 4000, 5000, 7000, 8000]) for (const H of [2400, 2500, 2600, 2800, 3000]) { const w = W({ b: [L, 0], z1: H }), [T] = Li.masonryTables({ state: { masonry: [w] } }, { dims: { units } }); for (const k of [4, 6]) { const [a, b] = add(T.concrete, k); eq(a, b, [units, L, H, T.concrete[0][k]].join(', ')); } }
  const w = W({ b: [3000, 0], z1: 2400 }); eq(Li.masonryTables({ state: { masonry: [w] } })[0].concrete.slice(1).map((r) => r[4]), ['0.086', '0.097', '0.183'], 'by hand'); const m = site(); m.change('w', (tx) => tx.addMasonry(REC({ b: [3000, 0], z1: 2400 }))); const M = madeOf(m.state); ok(Cv.concreteVolumes(m.state, M.built, M.marks).left.includes(I.t('bar2.vol.left.masonry', { v: '0.183 m³', fc: 20 })), 'the volumes of the structure say the same one');
});
console.log(`confined bars: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
