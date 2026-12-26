#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-bar9-crank.mjs — the bars of a column bent into the lap of a narrower column above (rc.settings.crank, crank of a column, app/rc/crank.js). Slope, overlap, cover and the distance of the
 * ties are measured here from the drawn bars, by the coordinates of their corners, and not taken from what the program says of them.
 * By hand, 400 under 300, both cover 40, ties #3 (9.525), 8 bars #8 (25.4): bars at 200 - 40 - 9.525 - 12.7 = 137.775 and 150 - 62.225 = 87.775 from the axis, 50 apart. The bar in the middle of a face goes 50 + 25.4 =
 * 75.4: 6 × 75.4 = 452.4 up, 458.6 along it. A corner bar goes 50 √2 + 25.4 = 96.1: 576.7 up and 584.6 along; over 452.4 it would be 1 in 4.7. All go over 576.7. ACI 318-19 10.7.4.1, 10.7.4.2, 10.7.6.4, 25.5.1.2.
 * Run: node tests/bin/test-detailcraft-bar9-crank.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), HERE = fs.existsSync(path.join(REPO, '..', 'server')) ? path.join(REPO, '..') : path.join(REPO, '..', '..');
const load = (f) => import(pathToFileURL(path.join(HERE, 'app', f)).href), strings = (l) => JSON.parse(fs.readFileSync(path.join(HERE, 'app/lang', l + '.json'), 'utf8'));
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) pass++; else { fail++; if (fail < 40) console.log('  FAIL ' + m + (x === undefined ? '' : ': ' + JSON.stringify(x))); } return !!c; }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, a), near = (a, b, m, e = 0.06) => ok(Math.abs(a - b) <= e, m, [a, b]);
const I = await load('i18n.js'), say = (l) => I.init({ strings: { ...strings('en'), ...strings(l) } }); say('en');
const Md = await load('model.js'), Rd = await load('rc-detail.js'), Co = await load('rc-cols.js'), B2 = await load('bars2.js'), Rb = await load('rebar.js'), Sh = await load('rc/sheets.js'), Pa = await load('paper.js'), Pdf = await load('pdf.js'), Cw = await load('central-words.js'), Bs = await load('bar-sent.js'), Br = await load('bar-list-rec.js'), { newSetup } = await load('sheet-says.js');
const DB = { '#5': 15.875, '#10': 32.26, '#11': 35.81, '#3': 9.525, '#4': 12.7, '#6': 19.05, '#8': 25.4 }, col = (o = {}) => ({ kind: 'column', x: 0, y: 0, z0: 0, z1: 3000, w: 400, d: 400, ...o }), above = (o = {}) => col({ z0: 3000, z1: 6000, w: 300, d: 300, ...o });
const model = (els, set = { crank: 50 }) => { const m = new Md.Model(Md.emptyState('t')); m.change('x', (tx) => { tx.setRcSettings(set); for (const e of els) tx.addRc(e); return true; }); return m; };
const made = (...a) => { const m = model(...a), rb = Rd.rcBuild(m.state); return { m, rb, low: rb.items[0], up: rb.items[1] }; }, code = (it, re) => it.checks.filter((c) => re.test(c.code)).map((c) => c.code);
const long = (it) => it.res.groups.filter((g) => g.role === 'long').flatMap((g) => g.polys.map((p) => ({ p, r: DB[g.bar] / 2, shape: g.shape }))), ties = (it) => it.res.groups.filter((g) => g.role === 'tie').flatMap((g) => g.polys.map((p) => ({ p: p.slice(2, -2), z: p[1][2], r: DB[g.bar] / 2 })));
const H = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), at = (p, z) => { for (let i = 1; i < p.length; i++) if (z >= p[i - 1][2] - 1e-6 && z <= p[i][2] + 1e-6) { const f = (z - p[i - 1][2]) / (p[i][2] - p[i - 1][2]); return [0, 1].map((k) => p[i - 1][k] + (p[i][k] - p[i - 1][k]) * f); } return null; };

// ---- the example, by its drawn bars
{
  const { low, up } = made([col(), above()]), L = long(low), U = long(up); eq([L.length, L.every((b) => b.shape === 'Z' && b.p.length === 4)], [8, true], 'all eight bend');
  const moved = L.map(({ p }) => H(p[1], p[2])), rise = L.map(({ p }) => p[2][2] - p[1][2]), along = L.map(({ p }) => Math.hypot(...p[2].map((v, k) => v - p[1][k])));
  eq(moved.map((v) => v.toFixed(1)).sort(), ['75.4', '75.4', '75.4', '75.4', '96.1', '96.1', '96.1', '96.1'], 'four go 75.4 and the corners 96.1'); rise.forEach((v) => near(v, 576.7, 'over 576.7')); near(Math.max(...along), 584.6, 'along the slope 584.6'); near(75.4 * Math.sqrt(37), 458.6, 'the middle bar alone would take 458.6', 0.05); near(452.4 / 96.1, 4.7, 'and the corner over that length 1 in 4.7', 0.02);
  ok(L.every((b, i) => rise[i] / moved[i] >= 6 - 1e-9), 'none steeper than 1 in 6'); ok(L.every(({ p }) => H(p[0], p[1]) < 1e-9 && H(p[2], p[3]) < 1e-9), 'upright below and above'); L.forEach(({ p }) => near(p[2][2], 2950, 'the upper bend 50 under the top'));
  // in the lap: each against one bar above, touching it, toward the middle; and 25.4 at least to every other
  for (const { p, r } of L) { const end = p[3], d = U.map((u) => H(u.p[0], end)).sort((a, b) => a - b); near(d[0], 25.4, 'it touches its own bar'); ok(d[1] - 2 * r >= 25.4 - 0.01, 'free to the next', d[1] - 2 * r); ok(p[3][2] - 3000 >= 770, 'the lap is over the top', p[3][2]); ok(L.every((q) => q.p === p || H(q.p[3], end) - 2 * r >= 25.4), 'and to the other lapped bars'); const own = U.reduce((a, b) => (H(b.p[0], end) < H(a.p[0], end) ? b : a)); ok(Math.hypot(...end.slice(0, 2)) < Math.hypot(...own.p[0].slice(0, 2)), 'on the inner side'); }
  // the ties: at the bars at their own height, none through a bar, inside the cover, one within 150 of each bend
  const T = ties(low), zs = T.map((q) => q.z); for (const q of T) {
    const xs = q.p.map((v) => v[0]), ys = q.p.map((v) => v[1]), box = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], bars = L.map((b) => ({ c: at(b.p, q.z), r: b.r })); ok(box.every((v) => Math.abs(v) + q.r <= 160 + 0.01), 'under 40 of cover', box);
    const gaps = bars.map(({ c, r }) => Math.min(c[0] - box[0], box[1] - c[0], c[1] - box[2], box[3] - c[1]) - r - q.r); const corner = gaps.filter((v, i) => H(L[i].p[1], L[i].p[2]) > 90); ok(Math.min(...gaps) > -0.8 && corner.length === 4 && Math.max(...corner) < 1, 'it lies against the corner bars at ' + q.z.toFixed(0), [Math.min(...gaps), ...corner]);
  }
  for (const z of [L[0].p[1][2], 2950]) ok(Math.min(...zs.map((v) => Math.abs(v - z))) <= 150, 'a tie by the bend at ' + z);
  eq(low.checks.filter((c) => c.status === 'fail').map((c) => c.code), [], 'nothing fails'); eq(code(low, /^crank/), ['crank', 'crank-clear', 'crank-ties', 'crank-force'], 'and what is said'); ok(/is not checked|not checked/.test(Rd.checkText(low.checks.find((c) => c.code === 'crank-force'))), 'the force is not');
  // the list: Z with its D, and the length cut
  const row = Rb.scheduleTable(made([col(), above()]).rb.schedule.rows.map((r) => ({ ...r, roles: [...r.roles] }))); eq([row[0].at(-1), row[1].slice(1, 6), row[1].at(-1), row[1][7]], ['D (mm)', ['#8', 'Z', '2373', '585', '825'], '96', '3783'], 'the row of the corner bar'); eq(new Set(row.map((r) => r.length)).size, 1, 'every row as wide'); eq([row.at(-2).at(-1), row.find((r) => r[2] === 'T').at(-1)], ['', ''], 'D only for it');
  eq(['dc', 'aci', 'bs8666'].map((k) => Rb.shapeCode('Z', k)), ['Z', 'Z', 'Z'], 'one name in every code'); near(3000 + 775 + 584.6 - 576.7, 3782.9, 'cut by hand');
}
// ---- what has no answer: bars as they were, the figures, and the column above told
{
  const was = (els) => JSON.stringify(long(made(els, {}).low)), no = (els, want, re, own = {}) => { const { low, up } = made(els, { crank: 50, ...own }); eq(code(low, /^crank/), [want], want); eq(JSON.stringify(long(low)), was(els), want + ': the bars stay'); ok(low.checks.find((c) => c.code === want).status === 'fail' && re.test(Rd.checkText(low.checks.find((c) => c.code === want))), want + ' with its figures', Rd.checkText(low.checks.find((c) => c.code === want))); eq(code(up, /^crank/).filter((c) => c === 'crank-below'), ['crank-below'], want + ': said above too'); };
  no([col(), above({ w: 240, d: 240 })], 'crank-face', /80 mm.*75 mm.*dowels/i); no([col(), above({ w: 250, d: 250 })], 'crank-face', /75 mm.*from 75/); no([col(), above({ d: 250 })], 'crank-face', /75 mm/); no([col(), above({ x: 26 })], 'crank-face', /76 mm/);
  no([col(), above({ x: 60 })], 'crank-past', /10 mm/); no([col(), above({ long: { bar: '#8', nw: 2, nd: 2 } })], 'crank-count', /8 \(3 .*3 .*4 \(2/); no([col(), above({ rot: 30 })], 'crank-turned', /30°/); no([col(), above({ w: 251, d: 251 })], 'crank-near', /20\.5 mm.*25\.4 mm/);
  no([col({ z1: 600 }), above({ z0: 600 })], 'crank-room', /63[45] mm.*600 mm/); no([col({ w: 800 }), above({ x: -120, w: 240, d: 399 }), above({ x: 120, w: 240, d: 399 })], 'crank-two', /2 columns/);
  const stay = made([col(), above({ w: 400, d: 400 })]).low; eq([code(stay, /^crank/), JSON.stringify(long(stay))], [['crank-same'], was([col(), above({ w: 400, d: 400 })])], 'as wide: as before, and said'); eq(code(made([col(), above()], {}).low, /^crank/), [], 'a project that does not ask'); eq(code(made([col()]).low, /^crank/), [], 'nothing above');
  eq(long(made([col({ top: 'hook' }), above()]).low)[0].shape, 'L', 'hooked bars do not go up');
  const own = made([col({ crank: true }), above({ w: 400, d: 400 })], {}).low; ok(long(own).every((b) => b.shape === 'Z' && Math.abs(H(b.p[1], b.p[2]) - 25.4) < 0.01 && Math.abs(b.p[2][2] - b.p[1][2] - 152.4) < 0.01), 'told to: one diameter in, over 152.4'); eq([long(made([col({ crank: false }), above()]).low)[0].shape, code(made([col({ crank: false }), above()]).low, /^crank/)], ['S', ['crank-no']], 'told not to');
}
// ---- every case that is not refused, measured: sizes, places, turned by 90°, stock, crossties, laps in the height
{
  let bent = 0, not = 0;
  for (const [w, d] of [[400, 400], [400, 600], [500, 350]]) for (const [dw, dd] of [[100, 100], [60, 0], [0, 80], [140, 140]]) for (const [bl, bu] of [['#8', '#8'], ['#8', '#6'], ['#6', '#8']]) for (const n of [[3, 3], [4, 3], [2, 2]]) for (const more of [{}, { inner: 1 }, { stock: 1 }, { rot: 90 }, { x: 10 }]) {
    const rot = more.rot || 0, t = { bar: '#3', ...(more.inner ? { inner: { k: 'rule' } } : {}) }, uw = w - dw, ud = d - dd, { low, up } = made([col({ w, d, rot: 20, z1: 4000, ties: t, long: { bar: bl, nw: n[0], nd: n[1] } }), above({ z0: 4000, z1: 7000, rot: 20 + rot, x: (more.x || 0) * Math.cos(Math.PI / 9), y: (more.x || 0) * Math.sin(Math.PI / 9), w: rot ? ud : uw, d: rot ? uw : ud, ties: t, long: { bar: bu, nw: rot ? n[1] : n[0], nd: rot ? n[0] : n[1] } })], { crank: 60, ...(more.stock ? { stock: 4000 } : {}) });
    const of = JSON.stringify([w, d, dw, dd, bl, bu, n, more]), L = long(low), Z = L.filter((b) => b.shape === 'Z'); if (!Z.length) { not++; ok(code(low, /^crank/).length === 1 && low.checks.some((c) => /^crank/.test(c.code) && c.status === 'fail'), of + ': why not', code(low, /^crank/)); continue; } bent++;
    const U = long(up).filter((u) => u.p[0][2] < 4001), touch = (DB[bl] + DB[bu]) / 2; ok(Z.every(({ p }) => (p[2][2] - p[1][2]) / H(p[1], p[2]) >= 6 - 1e-6), of + ': the slope'); eq(new Set(Z.map(({ p }) => p[1][2].toFixed(3) + p[2][2].toFixed(3))).size, 1, of + ': two levels');
    for (const { p, r } of L.filter((b) => b.p.at(-1)[2] > 4001)) { const e = p.at(-1), ds = U.map((u) => H(u.p[0], e)).sort((a, b) => a - b); near(ds[0], touch, of + ': touches'); ok(ds[1] - touch >= Math.max(25, DB[bl], DB[bu]) - 0.01, of + ': free', ds[1] - touch); }
    for (const q of ties(low)) { const c = Math.cos(-Math.PI / 9), s = Math.sin(-Math.PI / 9), loc = (v) => [v[0] * c - v[1] * s, v[0] * s + v[1] * c], V = q.p.map(loc), box = [0, 1].flatMap((k) => [Math.min(...V.map((v) => v[k])), Math.max(...V.map((v) => v[k]))]); ok(Math.max(-box[0], box[1]) + q.r <= w / 2 - 40 + 0.01 && Math.max(-box[2], box[3]) + q.r <= d / 2 - 40 + 0.01, of + ': cover'); const g = L.map((b) => { const a = at(b.p, q.z); if (!a) return 9; const l = loc(a); return Math.min(l[0] - box[0], box[1] - l[0], l[1] - box[2], box[3] - l[1]) - b.r - q.r; }); ok(Math.min(...g) > -0.8, of + ': no bar through the tie', Math.min(...g)); }
    const longest = Math.max(...low.res.groups.filter((g) => g.role === 'long').map((g) => g.length)); if (more.stock) ok(longest <= 4000.5, of + ': cut from the stock bar', longest);
  }
  ok(bent > 250 && not > 60, 'both kinds were met', [bent, not]);
}
// ---- the record: file, undo, what is not valid, sharing, the older copy, what would change
{
  const { m } = made([col({ crank: true }), above()]), J = JSON.parse(m.toJSON()); eq([J.version, J.version === Md.VERSION_BARS6, J.rc.settings.crank, J.rc.elements[0].crank], [45, true, 50, true], 'version 45'); const o = new Md.Model(); o.load(m.toJSON()); eq(JSON.stringify(o.state.rc), JSON.stringify(m.state.rc), 'read as written');
  ok([43, 44].every((v) => Md.NOT_HERE.includes(v)) && !Md.NOT_HERE.includes(42), 'versions of other work'); const plain = JSON.parse(made([col(), above()], {}).m.toJSON()); ok(plain.version < 21 && !('crank' in plain.rc.settings) && plain.rc.elements.every((e) => !('crank' in e)), 'a project without it writes what it did', plain.version);
  for (const v of [-1, 0, 2001, 1e9, '50', NaN, {}, [50], true, '<b>']) { const k = structuredClone(J); k.rc.settings.crank = v; const p = new Md.Model(), r = p.load(JSON.stringify(k)); ok(p.state.rc.settings.crank === undefined, 'not taken: ' + String(v), p.state.rc.settings.crank); let no = ''; try { m.change('x', (tx) => tx.setRcSettings({ crank: v })); } catch (e) { no = e.message; } ok(no || Number.isNaN(v), 'nor by hand: ' + String(v)); }
  for (const v of ['yes', 1, {}, []]) { const k = structuredClone(J); k.rc.elements[0].crank = v; const r = Rd.cleanRc(k.rc); ok(r.elements[0].crank === undefined && r.warnings.some((w) => /bend into the lap/.test(w)), 'a column that says ' + JSON.stringify(v) + ' is told of', r.warnings); }
  const u = made([col(), above()]).m, id = u.state.rc.elements[0].id, before = JSON.stringify(u.state.rc); u.change('x', (tx) => { tx.updateRc(id, { crank: false }); return true; }); eq(u.state.rc.elements[0].crank, false, 'set'); u.undo(); eq(JSON.stringify(u.state.rc), before, 'and undone'); u.change('x', (tx) => { tx.updateRc(id, { crank: true }); return true; }); u.change('x', (tx) => { tx.updateRc(id, { crank: null }); return true; }); eq('crank' in u.state.rc.elements[0], false, 'back to the rule');
  const fresh = new Md.Model(Md.emptyState('n')); fresh.change('x', (tx) => { tx.setSheetSetup?.(newSetup()); return true; }); if (B2.barWays(fresh.state).on) { fresh.change('x', (tx) => { tx.addRc(col()); return true; }); eq(fresh.state.rc.settings.crank, 50, 'projects made from now on have it'); } else ok(false, 'a new project');
  ok(/another way/.test(B2.withoutBars2(m.state).why), 'no copy for 0.10 of other columns'); const eq2 = B2.withoutBars2(made([col(), above({ w: 400, d: 400 })]).m.state); eq([eq2.left, 'crank' in eq2.state.rc.settings], [['how column bars go into a narrower column'], false], 'where nothing would change it is left out, and said'); ok(B2.withoutBars2(made([col({ crank: false }), above()], {}).m.state).left.some((s) => /bars bent/.test(s)), 'a column told not to, too');
  const list = Bs.listRows(made([col(), above()]).rb.schedule.rows.map((r) => ({ ...r, k: 'ABCDEF0123456789' }))); ok(list.some((r) => r.s === 'Z' && r.d.D), 'a list that is sent has the D', list[0]); ok(B2.usesBars6({ barLists: [{ rows: [{ s: 'Z' }] }] }) && !B2.usesBars6({ barLists: [{ rows: [{ s: 'S' }] }] }), 'and asks for the version');
  const s0 = made([col(), above(), col({ x: 5000 }), above({ x: 5000, w: 240, d: 240 })], {}).m.state, ch = Co.colsChange(s0, Co.colsNext(s0, { crank: 50 })); eq([ch.list.map((q) => q.id), ch.told.length], [[s0.rc.elements[0].id], 2], 'what would change'); const w = Co.colsWords(ch, new Map()); ok(/Columns whose bars change: 1/.test(w) && /576\.7 mm/.test(w) && /cannot be bent/.test(w), 'in words', w); eq(Co.colsWords(Co.colsChange(s0, Co.colsNext(s0, { crank: null })), new Map()), '', 'no question where nothing changes'); eq([Co.colsMakes(s0), Co.colsMakes(m.state)], [0, 1], 'how many');
  for (const l of ['en', 'es-MX', 'es-ES']) { say(l); ok(Cw.plainly(true, 'crank') !== Cw.plainly(false, 'crank') && !/^rc\./.test(Cw.FIELD('crank', 'rc') + Cw.FIELD('settings.crank', 'rc')), l + ': words for who shares it', [Cw.FIELD('crank', 'rc'), Cw.FIELD('settings.crank', 'rc')]); } say('en');
}
// ---- the sheets, in three languages: D, the note, the bends dimensioned, and no word over another
{
  const box = (o) => { const w = Pdf.textWidth(o.s, o.h, o.bold), a = o.rot ? null : o.align === 'center' ? o.x - w / 2 : o.align === 'right' ? o.x - w : o.x; return a === null ? [o.x - o.h, o.y - w / 2, o.x, o.y + w / 2] : [a, o.y, a + w, o.y + o.h * 0.75]; };
  for (const l of ['en', 'es-MX', 'es-ES']) { say(l); for (const paper of ['A4', 'A3', 'A1']) for (const h of [2600, 3500, 6000]) {
    const { rb, low } = made([col({ z1: h }), above({ z0: h, z1: h + 3000 })], { crank: 50, sheet: 3 }), base = { paper: Pa.paperOf(paper), textWidth: Pdf.textWidth, w: (k, v) => I.t(k, v), model: 'M', ref: 'r', date: 'd', bar: Rd.barOf, barLabel: String, shapeCode: String, scheduleDims: (a, d) => d, codeName: 'c', apart: true, clear: true };
    const s = Sh.elementSheet({ el: low.el, res: low.res, marks: rb.schedule.byElement.get(low.el.id), notes: Rd.sheetNotes(low), n: 1, total: 1 }, base), of = [l, paper, h].join(' '); eq(s.dims.filter((d) => d.dir === 'v').some((d) => d.value === 577), true, of + ': the slope has its dimension');
    const T = s.items.filter((o) => o.s && (o.k === 'text' || o.t === 'text' || o.s)), B = T.map(box), hit = []; for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) if (Math.min(B[i][2], B[j][2]) - Math.max(B[i][0], B[j][0]) > 0.3 && Math.min(B[i][3], B[j][3]) - Math.max(B[i][1], B[j][1]) > 0.3) hit.push([T[i].s, T[j].s]); ok(T.length > 10, of + ': words'); eq(hit, [], of + ': no word over another');
    const [p] = Sh.bendingSheets(rb.schedule.rows.map((r) => ({ ...r, roles: [...r.roles] })), { ...base, letters: false }), W = p.items.filter((o) => o.s).map((o) => o.s); ok(W.filter((q) => q === 'D').length >= 3 && W.includes('96') && W.includes('75'), of + ': the column D and its letters');
  } } say('en');
}
// ---- two versions compared, and the work of two people put together
{
  const Di = await load('cmp-diff.js'), Me = await load('cmp-merge.js'), Bu = await load('build.js'), Mk = await load('marks.js'), look = (s) => { const built = Bu.build(s); return { state: s, built, marks: Mk.markParts(built, {}) }; };
  const m = model([col(), above()], {}), was = structuredClone(m.state), id = was.rc.elements[0].id, change = (f) => { const k = new Md.Model(structuredClone(was)); k.change('x', (tx) => { f(tx); return true; }); return k.state; };
  const a = change((tx) => tx.updateRc(id, { crank: true })), b = change((tx) => { tx.setRcSettings({ crank: 80, jointTies: 'put' }); tx.updateRc(was.rc.elements[1].id, { name: 'C-9' }); });
  for (const [x, y] of [[a, b], [b, a]]) { const r = Me.merge3(structuredClone(was), structuredClone(x), structuredClone(y)), q = r.state.rc; eq([r.asks.length, q.settings.crank, q.settings.jointTies, q.elements[0].crank, q.elements[1].name], [0, 80, 'put', true, 'C-9'], 'merged, nothing lost'); }
  const c = Di.compareModels(look(was), look(a)); ok(c.rows.some((r) => r.id === id), 'the change of one column is seen', c.rows.map((r) => r.id)); ok(Di.compareModels(look(was), look(b)).rows.length > 0, 'and that of the settings');
}
// ---- bars that go out toward a face: the cover over their ties, measured on the drawn ties
{
  const least = (it) => Math.min(...ties(it).flatMap((q) => q.p.map((v) => Math.min(it.el.w / 2 - Math.abs(v[0]), it.el.d / 2 - Math.abs(v[1])) - q.r))), said = (it) => it.checks.find((c) => c.code === 'crank-cover');
  const a = made([col({ w: 300, d: 600, long: { bar: '#11', nw: 2, nd: 2 }, ties: { bar: '#4' } }), above({ w: 250, d: 600, x: 25, long: { bar: '#6', nw: 2, nd: 2 }, ties: { bar: '#3' } })]).low; near(least(a), 35.8, 'one face flush: 35.8', 0.1); eq(said(a)?.status, 'fail', 'said'); near(said(a)?.found.value ?? 0, least(a), 'as measured', 0.1); ok(/35\.8 mm.*40 mm/.test(Rd.checkText(said(a))), 'its figures', Rd.checkText(said(a)));
  const b = made([col({ w: 300, d: 600, cover: 50, long: { bar: '#10', nw: 2, nd: 2 }, ties: { bar: '#4' } }), above({ w: 250, d: 600, x: 25, cover: 40, long: { bar: '#6', nw: 2, nd: 2 }, ties: { bar: '#3' } })]).low; ok(least(b) < 50 && Math.abs((said(b)?.found.value ?? 0) - least(b)) < 0.1, 'less cover above', [least(b), said(b)?.found]); eq(said(made([col(), above()]).low), undefined, 'inward: nothing to say');
}
// ---- the crossties hang under their tie, where the bars have gone in less: none in a bar
{
  const { tessellate } = await load('rc/bars.js'), C = { w: 500, d: 300, cover: 50, long: { bar: '#5', nw: 4, nd: 4 }, ties: { bar: '#4', s: 250, ends: { len: 600, s: 75 }, inner: { k: 'each' } } }; let most = 0, n = 0;
  for (const inner of [{ k: 'each' }, { k: 'hoops', w: [1, 2], d: [1, 2] }]) for (const w of [360, 400, 450]) { const { low } = made([col({ ...C, w: inner.w ? 600 : 500, d: inner.w ? 600 : 300, ties: { ...C.ties, inner } }), above({ w: inner.w ? w + 120 : w, d: inner.w ? 500 : 300, long: { bar: '#6', nw: 4, nd: 4 }, ties: { bar: '#4' } })]), L = long(low); if (L[0].shape !== 'Z' && !L.some((b) => b.shape === 'Z')) continue; n++;
    for (const g of low.res.groups.filter((q) => q.role === 'cross' || q.role === 'hoop')) for (const p of g.polys) for (const v of tessellate(p, g.rc, 8)) for (const b of L) { const c = at(b.p, v[2]); if (c) most = Math.max(most, b.r + DB[g.bar] / 2 - H(c, v)); } }
  ok(n >= 4 && most < 1.5, 'no crosstie in a bar', [n, most]);
}
console.log(`bar9-crank: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
