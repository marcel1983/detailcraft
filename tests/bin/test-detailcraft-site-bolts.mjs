#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-site-bolts.mjs — the list of site bolts by place with spares (site-bolts.js): every bolt of the model in one row and once, the spares of each size on its total, the places,
 * the workbook, the pages, the ready format of own reports, and the file, live sharing and copies of a format that uses the new fields. Made-up models only. DOM-free.
 *   node bin/test-detailcraft-site-bolts.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { sheetModels } from '../lib/sheet-models.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I = await load('i18n.js'), words = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8')); I.init({ strings: words('en') }); await load('conn-all.js');
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), Sb = await load('site-bolts.js'), { listSheets } = await load('lists-xlsx.js'), Ns = await load('nest.js'), { writeXlsx } = await load('xlsx.js');
const { markOpts } = await load('mark-rules.js'), Rc = await load('orep-rec.js'), St = await load('orep-start.js'), Tb = await load('orep-table.js'), Pg = await load('orep-pages.js'), Lv = await load('live.js'), { olderModel } = await load('older-copy.js'), Lo = await load('load-list.js'), { piecesOf } = await load('prod-state.js'), { boltHomes, partOf } = await load('prod-part.js');
let pass = 0, fail = 0; const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (x !== undefined ? ': ' + JSON.stringify(x) : '')); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, { got: a, want: b });
const look = (m) => { const built = build(m.state); return { state: m.state, built, marks: Mk.markParts(built, markOpts(m.state)) }; }, model = (fn) => { const m = new Md.Model(Md.starterState('x')); m.change('made', fn); return m; };
const NO = { rows: [], bars: [], total: 0, byFooting: new Map() }, book = (X) => listSheets({ ...X, schedule: NO, nest: Ns.nestBars(Ns.piecesFromMarks(X.marks, X.built)), dims: null });
const bolts = (n, more = () => ({})) => model((tx) => { const a = tx.addMember({ type: 'beam', profile: 'W12x26', start: [0, 0, 3000], end: [30000, 0, 3000] }), b = tx.addMember({ type: 'beam', profile: 'W12x26', start: [0, 0, 3310.4], end: [30000, 0, 3310.4] }); for (let i = 0; i < n; i++) { const x = 100 + 70 * i; tx.addHole(a, { face: 'top', x, y: 40, d: 22 }); tx.addHole(b, { face: 'bottom', x, y: 40, d: 22 }); tx.addBolt({ d: 20, length: 60, grade: 'A325', head: [x, 40, 2985], axis: [0, 0, 1], ...more(i) }); } });

// ---- the spares, by hand: 100 at 2% = 102; 7 = 8; 0% = none; 25 joints of 4 = 102, not 125
{
  const sent = (n, spare) => Sb.siteBolts(look(bolts(n)), { spare }).total.map((q) => [q.item, q.n, q.more]);
  eq(sent(100, 2), [['bolt', 102, 2]], '100 at 2%'); eq(sent(7, 2), [['bolt', 8, 1]], '7 at 2%'); eq(sent(100, 0), [['bolt', 100, 0]], '0%'); eq(sent(50, 2), [['bolt', 51, 1]], '50 at 2%: one and not two'); eq(sent(51, 2), [['bolt', 53, 2]], '51: two');
  // 25 pairs of beams, four bolts each
  const m = model((tx) => { for (let j = 0; j < 25; j++) { const y = 3000 * j, a = tx.addMember({ type: 'beam', profile: 'W12x26', start: [0, y, 3000], end: [3000, y, 3000] }), b = tx.addMember({ type: 'beam', profile: 'W12x26', start: [0, y, 3310.4], end: [3000, y, 3310.4] }); for (const x of [500, 570]) for (const v of [-40, 40]) { tx.addHole(a, { face: 'top', x, y: v, d: 22 }); tx.addHole(b, { face: 'bottom', x, y: v, d: 22 }); tx.addBolt({ d: 20, length: 60, grade: 'A325', head: [x, y + v, 2985], axis: [0, 0, 1] }); } } }), R = Sb.siteBolts(look(m));
  eq([R.rows.length, R.rows.reduce((s, r) => s + r.n, 0), R.total.map((q) => q.n)], [25, 100, [102]], '25 joints of 4'); ok(new Set(R.rows.map((r) => r.place)).size === 25, 'each at its place', R.rows.map((r) => r.place).slice(0, 4));
}
// ---- every model: each bolt in one row and once, counted a second way
const models = await sheetModels(load);
for (const [name, m] of Object.entries(models)) {
  const X = look(m), R = Sb.siteBolts(X), all = X.built.bolts, size = (b) => [b.kind === 'ANCHORBOLT' ? 'rod' : 'bolt', b.d, b.length, b.grade].join('|'), count = (l, k, n = () => 1) => { const o = {}; for (const q of l) o[k(q)] = (o[k(q)] || 0) + n(q); return Object.entries(o).sort(); };
  eq(R.count.site + R.count.shop, all.length, name + ': site and shop are all'); const site = all.filter((b) => !b.shop);
  eq(count(R.rows, (r) => [r.item, r.d, r.length, r.grade].join('|'), (r) => r.n), count(site, size), name + ': by size, the rows are the bolts of the model');
  eq(R.total.filter((q) => q.item === 'bolt' || q.item === 'rod').map((q) => [[q.item, q.d, q.l, q.g].join('|'), q.n - q.more]).sort(), count(site, size), name + ': and so is the total'); ok(R.total.every((q) => q.more === Math.ceil((q.n - q.more) * 2 / 100 - 1e-9)), name + ': its spares');
  const seen = Sb.jointPlaces(X).list.flatMap((g) => g.bolts); ok(seen.length === all.length && new Set(seen).size === all.length, name + ': each in one joint');
  ok(R.rows.every((r) => r.place && r.joined), name + ': a place and marks in every row', R.rows.filter((r) => !r.place || !r.joined).slice(0, 2).map((r) => [r.place, r.joined]));
  // the printed list: the workbook and the page
  const B = book(X), T = B.find((q) => q.name === 'Site bolts by place'), S = B.find((q) => q.name === 'Site bolts to send'), names = B.map((q) => q.name);
  if (site.length) { eq(T.rows.slice(1).reduce((s, r) => s + r[8], 0), site.length, name + ': the sheet of the workbook'); eq(names.slice(-3), ['Site bolts by place', 'Site bolts to send', 'Notes'], name + ': after those there were'); ok(S.rows.slice(1, R.total.length + 1).every((r) => r[4] + r[5] === r[6]), name + ': model and spares are what to send'); ok(writeXlsx(B).length > 1000, name + ': written'); }
  const P = Sb.sitePages(R).map((q) => Pg.pagesOf(q, { page: { up: true } }, { paper: 'A4', values: {} })), texts = P[1].pages.flatMap((p) => p.items.filter((i) => i.k === 'text')); ok(P.every((p) => !p.warns.length), name + ': it fits the page', P.flatMap((p) => p.warns));
  if (site.length) { const right = Math.max(...texts.filter((i) => i.align === 'right' && /^\d+$/.test(i.s)).map((i) => i.x)), col = texts.filter((i) => i.align === 'right' && Math.abs(i.x - right) < 0.01 && /^\d+$/.test(i.s)); eq([col.filter((i) => !i.bold).reduce((s, i) => s + Number(i.s), 0), Number(col.find((i) => i.bold)?.s)], [site.length, site.length], name + ': the last column of the page adds up'); }
  // the ready format: the same count, only what goes in on site
  const F = St.starts().find((f) => f.id === 'rf-14'), M = Tb.makeTable(F, { ...X, schedule: NO, nest: null, dims: null, cmp: null }), at = M.cols.findIndex((c) => c.f === 'count'); eq(M.items.filter((i) => i.k === 'row').reduce((s, i) => s + i.raws[at], 0), site.length, name + ': own report');
}
{ const n = (k) => Sb.siteBolts(look(models[k])).count.site; eq([n('shed'), n('shed, tapered')], [320, 144], 'the sheds'); }
// ---- a load with every bolt says the same as this list, with the same spares
{ const X = look(models.sample), pieces = piecesOf(X.state, X.built, X.marks), ctx = { ...X, pieces, prog: { by: new Map() }, revs: new Map(), homes: boltHomes(X.state, X.built, pieces) }, f = Lo.freeze(ctx, { id: 'l', name: 'x', bed: { l: 12000, w: 2400, h: 2600, max: 20000 }, items: [], bolts: 'all', spare: 2 }); eq(f.bolts, Sb.siteBolts(X).total, 'the list of a truck'); }
// ---- a beam at each side of a girder: one bolt, one row, three marks
{ const X = look(models['girders, clipangle']), R = Sb.siteBolts(X), l = R.rows.filter((r) => r.joined.split(' / ').length === 3); ok(R.count.shared > 0 && l.length === 2 && l.reduce((s, r) => s + r.n, 0) >= R.count.shared, 'shared bolts', [R.count, l.map((r) => [r.joined, r.n])]); eq(Sb.siteTables(R).notes.filter((s) => /two beams/.test(s)).length, 1, 'and it is said'); }
// ---- order: level, place, what is joined; the rods after all; levels by name
{ const X = look(models.sample), R = Sb.siteBolts(X), z = R.rows.filter((r) => r.item === 'bolt').map((r) => r.joint.z), k = R.rows.map((r) => r.item === 'rod'); ok(z.every((v, i) => !i || v >= z[i - 1]), 'upward'); ok(k.indexOf(true) > 0 && !k.slice(k.indexOf(true)).includes(false), 'anchor rods in a block of their own'); ok(R.rows.some((r) => X.state.levels.some((l) => l.name === r.level)), 'levels by their name', R.rows.map((r) => r.level).slice(0, 5)); }
// joints that read the same height are in order of place, though they are a fraction of a millimeter apart, in millimeters and in feet
{
  const { withUnits } = await load('dim-style.js'), m = model((tx) => { [[6000, 8000], [0, 8000.4], [3000, 8000.2], [9000, 8000.1]].forEach(([y, z]) => { const a = tx.addMember({ type: 'beam', profile: 'W12x26', start: [0, y, z], end: [3000, y, z] }), b = tx.addMember({ type: 'beam', profile: 'W12x26', start: [0, y, z + 310.4], end: [3000, y, z + 310.4] }); tx.addHole(a, { face: 'top', x: 500, y: 40, d: 22 }); tx.addHole(b, { face: 'bottom', x: 500, y: 40, d: 22 }); tx.addBolt({ d: 20, length: 60, grade: 'A325', head: [500, y + 40, z - 15], axis: [0, 0, 1] }); }); }), X = look(m), byWord = new Intl.Collator('en', { numeric: true }).compare;
  for (const units of ['mm', 'ftin']) withUnits({ units }, () => { const R = Sb.siteBolts(X), p = R.rows.map((r) => r.place); eq([R.rows.length, new Set(R.rows.map((r) => Sb.levelText(r.joint))).size], [4, 1], units + ': four joints, one height'); eq(p, [...p].sort(byWord), units + ': by place'); });
}
// the ready format goes up by height too, whatever the levels are called; and the first page says what it is
for (const name of ['shed', 'sloped beams', 'sample']) {
  const X = look(models[name]), F = St.starts().find((f) => f.id === 'rf-14'), high = Sb.heights(Sb.jointPlaces(X).list), seen = (f) => Tb.makeTable(f, { ...X, schedule: NO, nest: null, dims: null, cmp: null }).items.filter((i) => i.k === 'group' && i.level === 0).map((i) => high.get(i.text.replace(/^[^:]*: /, ''))), up = seen(F), down = seen({ ...F, group: [{ f: 'level', desc: true }, F.group[1]] });
  ok(up.length > 1 && up.every((z, i) => z !== undefined && (!i || z > up[i - 1])), name + ': the groups go up', up); eq(down, [...up].reverse(), name + ': or down');
  const M = Tb.makeTable({ ...F, group: undefined, cols: Rc.colsOf(['level', 'count']), sort: [{ c: Rc.colsOf(['level', 'count'])[0].id }] }, { ...X, schedule: NO, nest: null, dims: null, cmp: null }), z = M.items.filter((i) => i.k === 'row').map((i) => high.get(i.cells[0])); ok(z.length > 1 && z.every((v, i) => !i || v >= z[i - 1]), name + ': sorted by the column', z);
}
eq(Sb.sitePages(Sb.siteBolts(look(models.sample))).every((p) => /^Site bolts/.test(p.title)), true, 'each page says it is about site bolts');
// ---- bolts put in at the shop stay out and are counted
{ const m = models['joint frame'], X = look(m), R = Sb.siteBolts(X), shop = X.built.bolts.filter((b) => b.shop).length; eq(R.count.shop, shop, 'as many as the model has'); eq(Sb.siteTables(R).notes.filter((s) => /at the shop/.test(s)).length, shop ? 1 : 0, 'said when there are'); }
{ const X = look(bolts(3, (i) => (i === 2 ? { head: [90000, 9000, 0] } : {}))), R = Sb.siteBolts(X); eq(R.count.none, 1, 'one through nothing'); ok(Sb.siteTables(R).notes.some((s) => /no piece of the model/.test(s)), 'said'); eq(R.rows.reduce((s, r) => s + r.n, 0), 3, 'and still in the list'); }
// ---- what the project says of spares: kept, undone, cleaned; the usual figure is not written
{ const m = bolts(7), was = m.toJSON(), v = JSON.parse(was).version; m.change('s', (tx) => tx.setSheetSetup({ siteSpare: 5 })); eq(Sb.sparePercent(new Md.Model(Md.readModel(m.toJSON()).state).state), 5, 'there and back'); m.change('s', (tx) => tx.setSheetSetup({ siteSpare: null })); eq([JSON.parse(m.toJSON()).version, m.state.sheetSetup], [v, undefined], 'the usual one: the same file as before'); }
// ---- of a lot or a load the workbook is as it was: what its pieces are bolted to is not in it
{ const X = look(models.sample), pieces = piecesOf(X.state, X.built, X.marks), part = partOf(X, pieces.slice(0, 3).map((p) => p.id), boltHomes(X.state, X.built, pieces)); ok(!book(part).some((q) => /Site bolts/.test(q.name)), 'a lot'); }
// ---- a format that uses the new fields
{
  const put = (m, ...l) => m.change('f', (tx) => { tx.state; const s = tx._s || tx; s.reportFormats = Rc.cleanFormats(l).list; }), old = { id: 'rf-5000', name: 'Old', list: 'bolts', cols: Rc.colsOf(['item', 'dia', 'count']) }, now = { ...St.starts().find((f) => f.id === 'rf-14'), id: 'rf-5001', name: 'Site' };
  const m = bolts(4); put(m, old); eq(JSON.parse(m.toJSON()).version, Md.VERSION_REPORTS, 'one without them: the version it had'); const n = bolts(4); put(n, now); const j = JSON.parse(n.toJSON()); eq(j.version, Md.VERSION_SITE, 'one with them: the new version'); eq(new Md.Model(Md.readModel(n.toJSON()).state).state.reportFormats, [now], 'there and back');
  for (const [k, f] of [['a filter', { ...old, where: [{ f: 'site', op: 'is', v: 'y' }] }], ['a group', { ...old, group: [{ f: 'level' }] }]]) { const q = bolts(2); put(q, f); eq(JSON.parse(q.toJSON()).version, Md.VERSION_SITE, k + ' alone too'); }
  eq([Rc.toFile([old]).version, Rc.toFile([old, now]).version], [1, 2], 'a file of formats'); eq(Rc.fromFile(JSON.stringify(Rc.toFile([now]))).list, [now], 'and it is read'); eq(Rc.fromFile(JSON.stringify({ ...Rc.toFile([now]), version: Rc.FILE_VERSION + 1 })).error, 'orep.file.newer', 'a later one is refused');
  for (const v of [44]) { let no = ''; try { Md.readModel(JSON.stringify({ ...j, version: v })); } catch (e) { no = e.message; } ok(!!no, 'version ' + v + ' of other work is refused'); }
  const o = olderModel(n, look(n)); ok(!o.model.state.reportFormats && JSON.parse(o.model.toJSON()).version < Md.VERSION_REPORTS, 'the copy for older programs has none');
  const A = new Md.Model(Md.readModel(m.toJSON()).state), B = new Md.Model(Md.readModel(m.toJSON()).state), la = Lv.createLive(() => A), lb = Lv.createLive(() => B), wire = []; la.bind({ c: 1, on() {}, localChange: (x) => wire.push(x), undoStack: [], redoStack: [], pending: [], canUndo: () => false, canRedo: () => false }); put(A, old, now); let bad = null; for (const w of wire) { bad ||= lb.validate(w.ops); if (!bad) lb.apply(w.ops, 'remote'); } eq([bad, B.state.reportFormats], [null, [old, now]], 'live, to another'); ok(Lv.SCHEMA >= 44, 'an older program is not let in');
  // what the usual formats show of bolts did not change: a generator's joint is still empty in the old field
  const X = look(models.shed), F = St.starts()[4], M = Tb.makeTable(F, { ...X, schedule: NO, nest: null, dims: null, cmp: null }); ok(M.items.filter((i) => i.k === 'group').some((g) => /not said|none|—|empty|\(/i.test(g.text)), 'the list by joint as it was', M.items.filter((i) => i.k === 'group').map((g) => g.text).slice(-2));
}
for (const l of ['es-MX', 'es-ES']) { const w = words(l), en = words('en'); for (const k of Object.keys(en).filter((q) => /^(sbolt\.|xlsx\.site-bolts|orep\.(start\.site|f\.(site|joined|grid|level|tight)))/.test(q))) ok(w[k] && JSON.stringify(w[k]) !== JSON.stringify(en[k]), l + ': ' + k); }
console.log(`site-bolts: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
