#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-bar4-list.mjs — the list to buy and bend: every bar of a made-up building once and only once, counted here on its bars in 3D and not in the list; by element, by phase, by steel; the further
 * columns of the list after those it had; the letters of the sketches with each choice of shape codes; a shape without a name; the sheets on every paper; an own report's fields; a project that writes its
 * lists the older way as before; and what the cutting plan's window reads and keeps.   Run: node bin/test-detailcraft-bar4-list.mjs
 */
import { connKit } from '../lib/conn-kit.mjs';
const K = await connKit('bar4-list'), { L, ok, same, near, load } = K, { t } = await load('i18n.js');
const Md = await load('model.js'), Rb = await load('rebar.js'), Rd = await load('rc-detail.js'), Br = await load('bar-rows.js'), C = await load('bar-cutting.js'), Co = await load('bar-cutting-out.js'), Cu = await load('bar-cutting-ui.js'), B2 = await load('bars2.js'), Mk = await load('marks.js'), Fr = await load('foot-rec.js');
const Sh = await load('rc/sheets.js'), { paperOf } = await load('paper.js'), Pdf = await load('pdf.js'), Or = await load('orep-rows.js'), Rc = await load('rc/bars.js'), Bl = await load('bar-list-rec.js'), Bs = await load('bar-sent.js'), { parseCsv } = await load('csv.js'), Ph = await load('rc-phases.js');
const made = (m) => { const built = L.build(m.state), rcb = Rd.rcBuild(m.state); built.rc = rcb; const marks = Mk.markParts(built, {}); marks.footingMark = Mk.markFootings(m.state.footings, {}); const schedule = Rd.mergeSchedule(Rb.bendingSchedule(m.state.footings, B2.barWays(m.state)), rcb); return { state: m.state, built, marks, rcb, schedule }; };
const go = (m, fn) => m.change('x', (tx) => { fn(tx); return true; }), COL = (x, more = {}) => ({ kind: 'column', x, y: 0, z0: 0, z1: 3000, ...more }), foot = (x, more = {}) => ({ x, y: 0, top: 0, L: 2400, B: 2000, H: 600, ...more }), PED = { ...structuredClone(Fr.PED_DEFAULTS), ties: { ...Fr.PED_DEFAULTS.ties, above: true } };
const loose = (x, more = {}) => ({ bar: '#5', db: 15.875, pts: [[x, 0, 0], [x + 1000, 0, 0]], rc: 0, mark: '', ...more });
/** Everything a project can have bars in: single footings (two alike), one with a pedestal in one piece, one with starters lapped to it, a long one with laps, top mat and band, columns with crossties, beams, a slab with an opening, a wall with a door, mesh, bars from a file. */
function building(gen = 3) {
  const m = new Md.Model(Md.emptyState('Building')); go(m, (tx) => { if (gen) tx.setSheetSetup({ sheetGen: gen }); tx.addPhase('Frame'); tx.addPhase('Deck');
    tx.addFooting(foot(0)); tx.addFooting(foot(6000)); tx.addFooting(foot(12000, { phase: 2, starters: { ...Rb.FOOTING_DEFAULTS.starters, on: false }, peds: [PED] })); tx.addFooting(foot(18000, { phase: 2, starters: { ...Rb.FOOTING_DEFAULTS.starters, on: false }, peds: [{ ...PED, h: 1400, long: { ...PED.long, join: 'lap' } }] }));
    tx.addFooting(foot(30000, { L: 14000, B: 1800, fy: 550, lap: { stock: 9000, len: 0 }, upper: { barX: '#5', sX: 250, barY: '#4', sY: 250 }, band: true, more: [{ x: 4000, y: 0, bar: '#6', nx: 2, ny: 2, sx: 250, sy: 250, projection: 700, hook: true }] }));
    tx.addRc(COL(0)); tx.addRc(COL(6000, { phase: 2 })); tx.addRc(COL(12000, { phase: 2, name: 'C-3', w: 600, d: 600, long: { bar: '#8', nw: 4, nd: 4 }, ties: { inner: { k: 'each' } } }));
    tx.addRc({ kind: 'beam', a: [0, 0, 3000], b: [6000, 0, 3000], phase: 2 }); tx.addRc({ kind: 'beam', a: [6000, 0, 3000], b: [30000, 0, 3000], phase: 3, stir: { bar: 'H10', hook: 90, s: 250, ends: { len: 1200, s: 125 }, first: 50 } });
    tx.addRc({ kind: 'slab', x: 3000, y: 3000, z: 3000, L: 6000, B: 4000, t: 200, phase: 3, open: [{ x: 1000, y: 1000, w: 800, h: 800 }] }); tx.addRc({ kind: 'wall', a: [0, 6000], b: [5000, 6000], z0: 0, z1: 3000, phase: 1 });
    tx.addLoose([loose(0), loose(1, { mark: '5F1', phase: 2 }), loose(2, { host: { guid: 'g', name: 'Stair 1' } }), loose(3, { bar: 'Ø13', db: 13 }), loose(4, { pts: [[0, 0, 0], [500, 0, 0], [900, 300, 0], [1500, 300, 0], [1500, 900, 200]], rc: 40 })]); });
  return m;
}
const total = (rows, k) => rows.reduce((s, r) => s + r[k], 0);

{ // once and only once: the bars counted one by one where they stand
  const m = building(), x = made(m), geo = new Map(), add = (bar, line) => { const c = geo.get(bar) || { n: 0, mm: 0 }; c.n++; for (let i = 1; i < line.length; i++) c.mm += Math.hypot(...line[i].map((v, k) => v - line[i - 1][k])); geo.set(bar, c); };
  for (const f of m.state.footings) for (const g of Rb.footingBars(f)) { same(g.sets.length, g.count, 'a group says how many it has'); for (const s of g.sets) add(g.bar, Rb.barPolyline(g, s, 40)); }
  for (const it of x.rcb.items) for (const g of it.res.groups) { ok(g.polys.length === g.count, 'and so does one of an element: ' + it.el.kind + ' ' + g.role); for (const p of g.polys) add(g.bar, Rc.tessellate(p, g.rc, 40)); }
  for (const b of m.state.rc.loose) add(b.bar, Rc.tessellate(b.pts, b.rc, 40));
  const buy = Br.toBuy(x.schedule.rows), by = new Map(); for (const r of buy.rows) { const c = by.get(r.bar) || { n: 0, m: 0 }; c.n += r.bars; c.m += r.m; by.set(r.bar, c); }
  same([...by].map(([b, c]) => [b, c.n]).sort(), [...geo].map(([b, c]) => [b, c.n]).sort(), 'the list has as many of each size as stand in the model'); ok([...by].every(([b, c]) => Math.abs(c.m - geo.get(b).mm / 1000) < 0.02 * c.m / 10 + 0.5 * c.n / 1000 + (b[0] === 'H' ? 0.05 * c.m : 0)), 'and as many metres');
  const P = Br.barPlaces(m.state, x.schedule, { footingMark: x.marks.footingMark, labels: x.rcb.labels }), n = new Map(); for (const p of P) for (const b of p.bars) { ok(b.row, 'every bar has its row'); n.set(b.row, (n.get(b.row) || 0) + b.n); }
  const all = [...x.schedule.footRows, ...x.schedule.rcRows]; same(all.map((r) => n.get(r)), all.map((r) => r.count), 'by element: each mark as many as in the list'); same(new Set([...n.keys()]).size, all.length, 'none beside'); near(buy.kg, total(x.schedule.rows, 'totalWeight'), 1e-6, 'to buy: the weight of the list');
  same(P.filter((p) => p.kind === 'footing').map((p) => [p.pieces, p.phase]), [[2, 1], [1, 2], [1, 2], [1, 1]], 'two alike together'); same(P.filter((p) => p.kind === 'loose').map((p) => [p.label, p.phase, p.bars.reduce((s, b) => s + b.n, 0)]), [['Bars read from a file', null, 3], ['Bars read from a file', 2, 1], ['Stair 1', null, 1]], 'those from a file by their element and phase');
  // by phase: they add up, and weigh what the report by phase says
  const rep = Ph.phaseBars(m.state, x.schedule, (v) => (v >= 1 && v <= 3 ? v : null)); let sum = 0; for (const ph of [1, 2, 3, null]) { const rows = Br.placeRows(P.filter((p) => p.phase === ph)), kg = total(rows, 'totalWeight'); sum += total(rows, 'count'); near(kg, ph === null ? rep.loose : rep.kg.get(ph), 1e-6, 'phase ' + ph); } same(sum, total(all, 'count'), 'the phases are the whole');
  // steel: 420 and 550 apart, nothing said of a bar from a file
  ok(buy.rows.some((r) => r.grade === 'fy 550') && buy.rows.some((r) => r.grade === '') && buy.rows.every((r) => !/,/.test(r.grade)), 'each steel by itself: ' + buy.rows.map((r) => r.bar + ' ' + r.grade).join('; '));
  // the cutting plan has every one of them too
  const plan = C.barCutting(x.schedule.rows, C.cutSettings({ ...m.state.rc.settings, barStock: { '*': [6000, 9000, 12000] } })); same(plan.totals.pieces + total(plan.groups.flatMap((g) => g.tooLong.map((k) => all.find((r) => r.mark === k))), 'count'), total(all, 'count'), 'cut or named: all of them'); ok(plan.totals.bought >= plan.totals.used, 'enough is bought');
  // the tables
  const T = Br.elementTable(P), S = Br.buyTable(x.schedule.rows); same([T.at(-1)[8], S.at(-1)[2]], [String(total(all, 'count')), String(total(all, 'count'))], 'both say the same number'); ok(T.every((r) => r.length === 10) && S.every((r) => r.length === 5), 'whole rows');
}
{ // the list and its file: 14 columns as before, three more after them; older projects have none of it
  const x = made(building()), old = Rb.scheduleTable(x.schedule.rows), of = Br.barNames({ ...x }, x.schedule), now = Rb.scheduleTable(x.schedule.rows, { names: (r) => of(r).join(', ') }); same(now.map((r) => r.slice(0, 14)), old, 'the first 14 as they were'); ok(now.every((r) => r.length === 17) && old.every((r) => r.length === 14), 'then element, steel, note');
  same(now[0].slice(14), ['Element', 'Steel', 'Note'], 'their heads'); const c = now.find((r) => /C-3/.test(r[14])); ok(c && c[15] === 'fy 420', 'the column by its name'); ok(now.some((r) => /^F\d × 2/.test(r[14])), 'a footing that stands twice: ' + now.map((r) => r[14]).slice(0, 3)); const k = now.find((r) => r[2] === 'K'); ok(/ore sides than A, B and C/.test(k[16]) && k[15] === 'steel not said', 'a shape without a name, and a steel nobody said'); same(now.filter((r) => r[16] && r[0] !== 'Bar mark').length, 1, 'only that one');
  same([Br.fewNames(['a', 'b', 'c', 'd']), Br.fewNames(['a', 'b', 'c', 'd', 'e'])], ['a, b, c, d', 'a, b, c and 2 more'], 'a few of them on the screen');
  const rep = Or.rowsOf('rebar', { ...x, codes: 'dc' }).rows; ok(rep.length === x.schedule.rows.length && rep.every((r) => typeof r.element === 'string' && typeof r.grade === 'string') && rep.some((r) => /C-3/.test(r.element)), 'an own report has both');
  const m = building(0), o = made(m), before = m.toJSON(); Br.barPlaces(m.state, o.schedule, {}); C.barCutting(o.schedule.rows, C.cutSettings(m.state.rc.settings)); same(m.toJSON(), before, 'looking at a plan changes nothing'); ok(o.schedule.rows.some((r) => r.kind === 'footing'), 'an older project has its list');
}
{ // bars placed by hand: in a place of their own by phase, each once, and in the report by phase
  const m = building(), rec = (x, more) => ({ bar: '#5', shape: 'S', dims: { A: 1000 }, frame: { o: [x, 0, 5000], x: [1, 0, 0], y: [0, 1, 0] }, ...more }); go(m, (tx) => { tx.addPlaced(rec(0, { phase: 1 })); tx.addPlaced(rec(2000, { phase: 2 })); tx.addPlaced(rec(4000, { phase: 2, dims: { A: 1500 } })); });
  const x = made(m), P = Br.barPlaces(m.state, x.schedule, { footingMark: x.marks.footingMark, labels: x.rcb.labels }), all = [...x.schedule.footRows, ...x.schedule.rcRows];
  same(P.filter((p) => p.kind === 'placed').map((p) => [p.label, p.phase, p.bars.reduce((s, b) => s + b.n, 0)]), [['Placed by hand', 1, 1], ['Placed by hand', 2, 2]], 'by phase'); same(P.flatMap((p) => p.bars).reduce((s, b) => s + b.n, 0), total(all, 'count'), 'with them the places are the whole list');
  ok(all.some((r) => Br.barNames(x, x.schedule)(r).join() === 'Placed by hand'), 'and the list names them');
  const rep = Ph.phaseBars(m.state, x.schedule, (v) => (v >= 1 && v <= 3 ? v : null)); near([...rep.kg.values()].reduce((s, v) => s + v, rep.loose), total(all, 'totalWeight'), 1e-6, 'the report by phase weighs them too');
}
const base = (paper, codes, more = {}) => ({ paper: paperOf(paper), textWidth: Pdf.textWidth, w: (k, v) => t(k, v), model: 'M', ref: 'r', date: 'd', bar: Rd.barOf, barLabel: String, shapeCode: (s) => Rb.shapeCode(s, codes) || s, scheduleDims: (s, d) => Rb.scheduleDims(s, d, codes), codesName: '', ...more });
{ // the letters: the figure in the list beside a letter is the length of the side the letter stands at
  const dims = { S: { A: 1 }, L: { A: 1, B: 2 }, U: { A: 1, B: 2, C: 3 }, X: { A: 1, B: 2, C: 3 }, X135: { A: 1, B: 2, C: 3 }, T: { A: 1, B: 2, C: 3 }, T90: { A: 1, B: 2, C: 3 } }, at = { S: ['mid'], L: ['mid', 'right'], U: ['mid', 'left', 'right'], X: ['mid', 'left', 'right'], X135: ['mid', 'left', 'right'], T: ['mid', 'right', 'left'], T90: ['mid', 'right', 'left'] }, one = (shape) => ({ mark: 'm', bar: '#4', shape, dims: dims[shape], length: 100, count: 1, mass: 1, totalLength: 100, unitWeight: 1, totalWeight: 1, roles: ['x'], grade: '' });
  for (const codes of ['dc', 'aci', 'bs8666']) for (const shape of Object.keys(dims)) {
    const s = Sh.bendingSheets([one(shape)], base('A3', codes, { letters: true }))[0], box = s.items.filter((i) => i.k === 'text' && i.h === 1.9 && /^[ABC]$/.test(i.s) && i.y < s.h - 42 && i.y > 60), d = Rb.scheduleDims(shape, dims[shape], codes), mid = 20 + 36 + 2 + 12, side = (i) => (Math.abs(i.x - mid) < 3 ? 'mid' : i.x < mid ? 'left' : 'right');
    same(box.map((i) => [side(i), d[i.s]]).sort(), Object.keys(dims[shape]).map((k, n) => [at[shape][n], dims[shape][k]]).sort(), codes + ' ' + shape);
  }
  const k = { ...one('S'), shape: 'K', dims: { A: 1, B: 2, C: 3, D: 4 } }, paths = (o) => Sh.bendingSheets([k], base('A3', 'dc', o))[0].items.filter((i) => i.k === 'path' && i.w === 0.35 && i.pts.length === 3).length; same([paths({}), paths({ letters: true })], [1, 0], 'no figure for a shape without a name'); { const s = Sh.bendingSheets([{ ...k, roles: ['loose: 37° / 90° ∠-161.5°'] }], base('A3', 'dc', { letters: true, names: () => 'E' }))[0].items.map((i) => i.s || '').join(' '); ok(/No sketch: angles in/.test(s), 'but where to look'); ok(/90° turned -161.5°/.test(s) && !/∠/.test(s), 'and the turn in a word every font has'); }
}
{ // the sheets on every paper: inside the frame, no text over another in the table; without the newer lists as they were
  const m = building(), x = made(m), of = Br.barNames(x, x.schedule), names = (r, most) => Br.fewNames(of(r), most), rows = x.schedule.rows.map((r) => ({ ...r, grade: r.grade && 'ASTM A706 Grade 60 with a long name' }));
  for (const lang of ['en', 'es-MX', 'es-ES']) { K.lang(lang); for (const paper of ['A3', 'A4', 'A1', 'ANSI-B', 'A3-P']) {
    const pages = Sh.bendingSheets(rows, base(paper, 'dc', { letters: true, names })); same(pages.flatMap((p) => p.rows), rows.map((r) => r.mark), 'every mark ' + paper); let out = 0, over = [];
    for (const p of pages) { const tx = p.items.filter((i) => i.k === 'text' && i.y > 62).map((i) => { const w = Pdf.textWidth(i.s, i.h, i.bold); return { s: i.s, x0: i.align === 'right' ? i.x - w : i.align === 'center' ? i.x - w / 2 : i.x, w, y: i.y, h: i.h }; }); for (const a of tx) if (a.x0 + a.w > p.w - 10 || a.x0 < 10) out++;
      tx.forEach((a, i) => tx.slice(i + 1).forEach((b) => { if (a.x0 < b.x0 + b.w - 0.2 && b.x0 < a.x0 + a.w - 0.2 && a.y < b.y + b.h * 0.72 && b.y < a.y + a.h * 0.72) over.push(a.s + ' / ' + b.s); })); }
    same([out, over.slice(0, 3)], [0, []], lang + ' ' + paper); } } K.lang('en');
  for (const lang of ['en', 'es-MX', 'es-ES']) { K.lang(lang); const inElement = rows.map((r) => ({ ...r, roles: r.roles.map((q) => q + ' (' + t('rc.kind.wall') + ')') })); for (const paper of ['A4', 'A3-P', 'A3']) {   // the older way has no second line: what a bar is for stays in its column
    const far = Sh.bendingSheets(inElement, base(paper, 'dc')).flatMap((p) => p.items.filter((i) => i.k === 'text' && (i.align || 'left') === 'left' && i.y > 62 && i.x + Pdf.textWidth(i.s, i.h, i.bold) > p.w - 20).map((i) => i.s)); same(far, [], 'older way, ' + lang + ' ' + paper + ': inside the table'); } } K.lang('en');
  const plain = Sh.bendingSheets(rows, base('A3', 'dc')); ok(!plain.some((p) => p.items.some((i) => /ASTM/.test(i.s || '') || i.h === 1.9 && /^[ABC]$/.test(i.s))), 'the older way: nothing of it');
}
{ // the plan as tables, file and pages; a list that was sent
  const m = building(), x = made(m), S = C.cutSettings({ ...m.state.rc.settings, barStock: { '*': [6000, 9000] } }), plan = C.barCutting(x.schedule.rows, S), T = Co.cutTables(plan); same(T.sum.at(-1)[4], (plan.totals.bought / 1000).toFixed(2), 'the metres to buy'); same(T.buy.slice(1, -1).reduce((s, r) => s + Number(r[2]) * Number(r[3]), 0), plan.totals.bought, 'length by length the same'); near(Number(T.buy.at(-1)[5]), plan.totals.kg, 0.06, 'and their weight');
  const csv = parseCsv(Co.cutCsv(plan, { title: 'Plan' }, ['a', '=b'])); ok(csv[0][0] === 'Plan' && csv.length > 20 && csv.some((r) => r[0] === "'=b"), 'the file'); for (const lang of ['en', 'es-MX']) { K.lang(lang); const pages = Co.cutPages(plan, { title: 'Plan', heads: ['one'], model: 'M', date: 'd', paper: 'A3' }); ok(pages.length >= 3 && pages.every((p) => p.items.filter((i) => i.k === 'text').every((i) => { const w = Pdf.textWidth(i.s, i.h, i.bold), a = i.align === 'right' ? i.x - w : i.x; return a > 5 && a + w < p.w - 5; })), lang + ': ' + pages.length + ' pages, all inside'); } K.lang('en');
  const once = x.schedule.rows.filter((r) => r.kind !== 'loose' || r.mark !== '5F1');   // a list with one mark on two bars is not taken as sent
  go(m, (tx) => Bl.addBarList(tx, { at: '2026-01-02', by: '', note: '', rows: Bs.listRows(once) })); const sent = Br.listedRows(m.state.barLists[0]); near(total(sent, 'totalWeight'), total(once, 'totalWeight'), 1, 'a list that was sent weighs the same'); same(C.barCutting(sent, S).totals.pieces, C.barCutting(once, S).totals.pieces, 'and is cut the same');
}
{ // what is typed in the window
  same(Cu.readLengths('6000 9000, 12000', '#8: 12000; #11 H32: 9000 12000'), { v: { '*': [6000, 9000, 12000], '#8': [12000], '#11': [9000, 12000], H32: [9000, 12000] } }, 'read'); same(Cu.readLengths(' ', ''), { v: null }, 'empty says nothing'); same([Cu.readLengths('6 m', '').bad, Cu.readLengths('500', '').bad, Cu.readLengths('6000', '#12: 6000'), Cu.readLengths('6000', '#8 6000').by, Cu.readLengths('', '*: 6000').by], ['6', '500', { bad: '#12: 6000', by: true }, true, true], 'refused in the words typed');
  same(Cu.writeBy({ '*': [6000], '#8': [12000], H20: [9000, 12000] }), '#8: 12000; H20: 9000 12000', 'and written back'); const m = building(), was = m.toJSON(); go(m, (tx) => tx.setRcSettings({ barStock: { '*': [12000, 6000] }, barCut: { kerf: 3 } })); same([m.state.rc.settings.barStock, m.state.rc.settings.barCut], [{ '*': [6000, 12000] }, { kerf: 3, extra: 0, keep: 500 }], 'kept'); go(m, (tx) => tx.setRcSettings({ barStock: null, barCut: { kerf: undefined } })); ok(!('barStock' in m.state.rc.settings) && !('barCut' in m.state.rc.settings), 'and taken back'); m.undo(); m.undo(); same(m.toJSON(), was, 'undone');
}
K.done();
