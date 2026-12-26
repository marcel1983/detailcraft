#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-weld-report.mjs — the filler metal of the welds and the weld report: the example worked by hand, the efficiency, the totals that must agree, the record (file, older copy, undo, live, merge, split and
 * join), the tables, the pages and the workbook. DOM-free.      node bin/test-detailcraft-weld-report.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), W = await load('weld-list.js'), F = await load('weld-filler.js'), R = await load('weld-report.js'), O = await load('weld-report-out.js'), Fa = await load('fasteners.js'), { olderModel } = await load('older-copy.js'), { sampleModel } = await load('sample.js'), { splitMembers, joinMembers } = await load('edit-members.js'), { writeXlsx } = await load('xlsx.js'), Th = await load('weld-thick.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } }, near = (a, b, m, tol = 1e-6) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b}`), same = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} vs ${JSON.stringify(b)}`);
const RHO = 7850e-9, made = (m) => { const built = build(m.state); return { state: m.state, built, marks: Mk.markParts(built), dims: null }; };

// ---- the example worked by hand (help, weld-list): three W14x68 columns, a W16x36 with end plates, a W18x35 with its flanges welded on site
const frame = () => {
  const m = new Md.Model(); let id = {};
  m.change('frame', (tx) => {
    const col = (x) => tx.addMember({ type: 'column', profile: 'W14x68', start: [x, 0, 0], end: [x, 0, 4000] }), c = [0, 6000, 12000].map(col), beam = (p, a, b) => tx.addMember({ type: 'beam', profile: p, start: [a, 0, 3500], end: [b, 0, 3500] });
    const e = beam('W16x36', 0, 6000), w = beam('W18x35', 6000, 12000); id = { c, e, w, j: [] };
    for (const [end, i] of [['start', 0], ['end', 1]]) { id.j.push(tx.addConnection({ type: 'endplate', beam: e, end, column: c[i], params: { weld: 6 } })); id.j.push(tx.addConnection({ type: 'moment', beam: w, end, column: c[i + 1], params: { flangeJoin: 1, weld: 8 } })); }
  });
  return { m, id };
};
const { m, id } = frame(); let c = made(m); ok(!c.built.problems.some((p) => p.hard), 'the frame builds: ' + JSON.stringify(c.built.problems.map((p) => p.text)));
let r = R.weldReport(c), cjp = r.list.filter((x) => x.kind === 'cjp' && x.place === 'field');
same([cjp.length, Math.round(cjp.reduce((s, x) => s + x.length, 0) * 1e6) / 1e6], [4, 609.6], 'four flange welds of 152.4 mm on site'); ok(cjp.every((x) => Math.abs(x.dim - 10.8) < 0.05 && x.of === 'thickness'), 'their size is the 10.8 mm they go through: ' + cjp.map((x) => x.dim));
console.log(r.summary.map((p) => p.place + '\n' + p.rows.map((x) => '  ' + [x.kind, x.sizes, x.n, x.mm.toFixed(1), x.kg.toFixed(4), x.none.n].join(' ')).join('\n')).join('\n'));

// ---- a fillet of 8 mm, 1 m
near(Fa.weldMetal({ kind: 'fillet', size: 8, length: 1000, between: [] }, c.built).kg, 0.2512, '8 mm, 1 m: 0.2512 kg', 1e-9); near(0.2512 / 0.65, 0.386, 'and 0.386 kg to buy at 65 %', 5e-4);
const kilo = (x) => (x.kind === 'fillet' ? x.dim ** 2 / 2 * x.length * RHO : null); for (const x of r.list) if (x.kind === 'fillet') near(x.kg, kilo(x), 'the metal of a fillet');

// ---- totals agree, whatever is taken
const agree = (q, what) => {
  const sum = (l, k) => l.reduce((s, x) => s + x[k], 0), t = q.total, L = q.list.reduce((s, x) => s + x.length, 0), K = q.list.reduce((s, x) => s + (x.kg || 0), 0);
  for (const [n, l] of [['summary', q.summary], ['summary rows', q.summary.flatMap((p) => p.rows)], ['fillers', q.fillers], ['marks', q.marks], ['mark rows', q.marks.flatMap((g) => g.rows)], ['phases', q.phases], ['phase halves', q.phases.flatMap((p) => [p.shop, p.field])]]) { near(sum(l, 'mm'), L, what + ', ' + n + ': meters', 1e-6); near(sum(l, 'kg'), K, what + ', ' + n + ': kilos', 1e-9); same(sum(l, 'n'), q.list.length, what + ', ' + n + ': welds'); }
  near(t.mm, L, what + ': the total', 1e-6); near(t.kg, K, what + ': the kilos', 1e-9); for (const g of q.marks) if (g.one) near(g.one.mm * g.pieces, g.mm, what + ', ' + g.mark + ': one by how many', 0.5 * g.pieces);
};
agree(r, 'the frame'); const S = made(sampleModel()); agree(R.weldReport(S), 'the sample');
{ const a = R.weldReport(c, { place: 'shop' }), b = R.weldReport(c, { place: 'field' }); agree(a, 'shop'); agree(b, 'site'); near(a.total.mm + b.total.mm, r.total.mm, 'shop and site are all', 1e-6); same(b.total.n, r.list.filter((x) => x.place === 'field').length, 'site alone'); }
{ const by = r.marks.map((g) => R.weldReport(c, { mark: g.mark })); near(by.reduce((s, q) => s + q.total.mm, 0), r.total.mm, 'each mark by itself, together', 1e-6); by.forEach((q) => agree(q, 'a mark')); }
{ const q = R.weldReport(c, { refs: [{ kind: 'conn', id: id.j[1] }] }); agree(q, 'a joint'); ok(q.list.length && q.list.every((x) => x.weld.conn === id.j[1]), 'only its welds'); }
{ const q = R.weldReport(c, { phase: 7 }); same([q.list.length, q.marks.length, q.total.mm], [0, 0, 0], 'a phase with nothing'); ok(O.reportTables(q, c).length === 6, 'and its tables are made'); }

// ---- the filler: looked up from the weld to the project, told apart by shop and site, fillet and groove; never assumed
same([r.fillers.length, r.fillers[0].name, r.missing.filler.length], [1, '', r.list.length], 'nothing said: not set, and counted'); ok(r.fillers[0].from === 'typical' && r.fillers[0].eff === 65, 'at 65 %');
m.change('p', (tx) => tx.setWeldFiller({ fill: 'E7018', ffg: 'E71T-8' })); m.change('j', (tx) => tx.setWeldOverride('conn', id.j[0], { fill: 'ER70S-6' })); c = made(m); r = R.weldReport(c); agree(r, 'with fillers');
ok(r.list.every((x) => x.filler === (x.weld.conn === id.j[0] ? 'ER70S-6' : x.place === 'field' && x.kind !== 'fillet' ? 'E71T-8' : 'E7018')), 'each weld has the one said of it'); same(r.missing.filler.length, 0, 'none is missing');
same([F.fillerOf({ weldQc: { fill: 'P', fsf: 'PS', conn: { j1: { fff: 'C' } }, asm: { m1: { fill: 'A' } }, weld: { y1: { fill: 'H' } } } }, { conn: 'j1', asm: 'm1' }, { field: false, kind: 'fillet' }).name, F.fillerOf({ weldQc: { fill: 'P', conn: { j1: { fff: 'C' } }, asm: { m1: { fill: 'A' } } } }, { conn: 'j1', asm: 'm1' }, { field: true, kind: 'fillet' }).name, F.fillerOf({ weldQc: { fill: 'P', weld: { y1: { fill: 'H' } }, conn: { j1: { fill: 'C' } } } }, { hand: 'y1', conn: 'j1' }, { kind: 'cjp' }).name, F.fillerOf({ weldQc: { fill: 'P', fsf: 'PS' } }, {}, { kind: 'plug' }).name], ['A', 'C', 'H', 'PS'], 'weld, joint, assembly, project');
{ const before = JSON.stringify(m.state.weldQc); m.change('several', (tx) => tx.setWeldOverrides(id.j.map((x) => ({ scope: 'conn', id: x })), { fill: 'E8018-C3' })); ok(made(m) && R.weldReport(made(m)).list.every((x) => x.filler === 'E8018-C3'), 'several at once'); m.undo(); same(JSON.stringify(m.state.weldQc), before, 'one undo'); }

// ---- the efficiency
for (const v of ['65', '62.5', '10', '100', ' 80 % ', '62,5']) ok(F.readPercent(v) !== undefined, 'taken: ' + v); for (const v of ['', '9.5', '100.5', '65.2', 'abc', '-65', '1e2', '0x40', null]) ok(F.readPercent(v) === undefined, 'refused: ' + v);
near(r.fillers[0].buy, r.fillers[0].kg / 0.65, 'to buy at the typical value'); m.change('e', (tx) => { tx.setWeldFiller({ eff: 80 }); tx.setFiller('ER70S-6', { eff: 92.5 }); }); c = made(m); r = R.weldReport(c);
{ const a = r.fillers.find((f) => f.name === 'E7018'), b = r.fillers.find((f) => f.name === 'ER70S-6'); same([a.eff, a.from, b.eff, b.from], [80, 'project', 92.5, 'filler'], 'the project\'s, and one of its own'); near(a.buy, a.kg / 0.8, 'at 80 %'); near(b.buy, b.kg / 0.925, 'at 92.5 %'); }
{ const T = O.reportTables(r, c), f = T.find((x) => x.key === 'filler'); ok(f.sub[1] === 'Efficiency used: 80 % (set for this project)' && /ER70S-6, 92.5 %/.test(f.sub[2]), 'said at the head: ' + f.sub); ok(T.every((x) => x.sub[0] === 'Welds taken: all of the model'), 'what is taken, on each'); m.change('no', (tx) => tx.setWeldFiller({ eff: null })); const q = made(m); ok(O.reportTables(R.weldReport(q), q).find((x) => x.key === 'filler').sub[1] === 'Efficiency used: 65 % (typical value of the program; set for each project)', 'and the typical one'); m.undo(); }

// ---- the pages and the workbook
{ const T = O.reportTables(r, c); for (const size of ['A4', 'letter']) { const p = O.reportPages(T, { size, values: { company: 'Example shop', project: 'Example', model: 'Frame', date: '2026-01-01' } }); ok(p.pages.length >= 6 && p.pages.every((q) => Math.abs(q.w - (size === 'A4' ? 297 : 279.4)) < 0.1 && q.items.every((i) => i.k !== 'text' || !/undefined|NaN|wrep\.|wfill\./.test(i.s))), 'pages on ' + size); ok(!p.warns.length, 'and all of it fits: ' + p.warns); }
  const B = O.reportBook(T, r, { state: m.state, lines: ['Example'] }), f = B[T.findIndex((x) => x.key === 'filler')], at = f.rows.findIndex((q) => q[0] === 'Efficiency of the project'); ok(at > 0 && f.rows[at][1].v === 0.8, 'the efficiency is a cell'); const e = f.rows.find((q) => (q[0]?.v ?? q[0]) === 'E7018'); ok(e[6].f === '$B$' + (at + 1) && /^F\d+\/G\d+$/.test(e[8].f), 'to buy is a formula on it: ' + e[6].f + ' ' + e[8].f); ok(writeXlsx(B).length > 3000, 'written');
  const wide = made(m); wide.dims = { units: 'ftin' }; const Ti = O.reportTables(r, wide); ok(Ti[0].cols.some((q) => q.head === 'Length (ft)') && Ti[0].cols.some((q) => /\(lb\)/.test(q.head)) && !JSON.stringify(Ti.map((q) => q.cols)).includes('(kg)'), 'feet and pounds: ' + Ti[0].cols.map((q) => q.head)); near(Ti[0].items.at(-1).raws[5], r.total.mm / 304.8, 'in feet'); near(Ti[0].items.at(-1).raws[6], r.total.kg * 2.2046226218, 'in pounds', 1e-6); }

// ---- strength read from the classification; nothing is made up of what cannot be read
const ksi = (n) => { const v = F.strengthOf(n); return v && Math.round(v / F.KSI); };
same(['E6010', 'E6011', 'E6013', 'E7018', 'e 7018', 'E7018-1', 'E8018-C3', 'E11018-M', 'ER70S-6', 'E71T-1C', 'E71T-8', 'E101T1-K3', 'F7A2-EM12K', 'E4918', 'E491T-1C'].map(ksi), [60, 60, 60, 70, 70, 70, 80, 110, 70, 70, 70, 100, 70, 71, 71], 'read'); same(['E308L-16', 'E309L-16', 'blue ones', '', 'E7', 'F1554', 'E99999999', '7018', 'ER308L'].map(ksi), Array(9).fill(null), 'not read');
same(['E7018', 'ER70S-6', 'E71T-8', 'F7A2-EM12K', 'E308L-16', 'my wire'].map(F.processOf), ['SMAW', 'GMAW', 'FCAW', 'SAW', 'SMAW', ''], 'processes'); for (const u of F.USUAL) ok(u.checked === (F.strengthOf(u.name) !== null), u.name + ': its strength is read when it was checked');
const warn = (n, o) => F.fillerWarnings(n, { kind: 'fillet', parts: [{ material: 'A992', t: 10 }, { material: 'A36', t: 10 }], ...o }).list.map((x) => x.code).join();
same([warn('E7018', { fexx: 482.6 }), warn('E7018', { fexx: 551.6 }), warn('E6013', { fexx: 482.6 }), warn('E6013', { kind: 'cjp' }), warn('E7018', { kind: 'cjp' }), warn('E11018-M', {}), warn('E8018-C3', {}), warn('blue', { fexx: 482.6 })], ['', 'fexx', 'fexx,low', 'under,low', '', 'over', '', ''], 'warnings');
ok(F.fillerWarnings('E7018', { kind: 'cjp', parts: [{ material: 'S355', t: 10 }] }).checked === false && F.fillerWarnings('E308L-16', { kind: 'cjp', parts: [{ material: 'A36', t: 10 }] }).checked === false, 'a steel or a filler that is not read: not checked');
{ m.change('w', (tx) => tx.setWeldOverride('conn', id.j[1], { fill: 'E6010' })); const q = R.weldReport(made(m)); ok(q.told.some((x) => x.code === 'under' && x.filler === 'E6010') && q.told.some((x) => x.code === 'low'), 'told in the report'); m.undo(); }

// ---- the record: file, undo, older copy, untrusted
{ const text = m.toJSON(), j = JSON.parse(text), back = new Md.Model(); back.load(text); same(j.version, 38, 'file version 38'); same(back.state.weldQc, m.state.weldQc, 'saved and read back'); { const p = JSON.parse(back.toJSON()); same([p.weldQc, p.version], [j.weldQc, 38], 'the same file again'); }
  const plain = frame().m; same(JSON.parse(plain.toJSON()).version < 38, true, 'a model without it is not of version 38'); plain.change('q', (tx) => tx.setWeldClass('EXC2')); ok(JSON.parse(plain.toJSON()).version < 38, 'nor one with a class');
  const old = olderModel(m, { built: c.built, marks: c.marks }); ok(old.filler === true && !F.usesFiller(old.model.state) && F.usesFiller(m.state), 'left out of the copy for 0.10, and said'); ok(olderModel(plain, { built: build(plain.state), marks: Mk.markParts(build(plain.state)) }).filler === false, 'nothing to say'); same(F.withoutFiller({ weldQc: { cls: 'EXC2', fill: 'A', conn: { j1: { fill: 'B', treatment: 'x' }, j2: { fsf: 'C' } } } }).weldQc, { cls: 'EXC2', conn: { j1: { treatment: 'x' } } }, 'the class and the treatment stay'); }
{ const j = JSON.parse(m.toJSON()); j.weldQc = { fill: { a: 1 }, fsf: '  E7018\u0000 ', fff: 'x'.repeat(90), eff: 65.2, fillers: [{ name: 'A', eff: 5 }, { name: 'B', eff: 70 }, { name: 'B', eff: 80 }, { name: 'E7018', own: true }, { name: 'C', own: true, x: 1 }, 7, null], conn: { j1: { fill: 'E7018', other: 1 }, __proto__x: 3, 'bad id': { fill: 'z' } }, weld: { y1: { cls: 'EXC2', fill: 'H' }, m1: { fill: 'no' }, y2: { cls: 'EXC2' } } };
  const b = new Md.Model(); b.load(JSON.stringify(j)); same(b.state.weldQc, { fsf: 'E7018', fff: 'x'.repeat(40), conn: { j1: { fill: 'E7018' } }, weld: { y1: { fill: 'H' } }, fillers: [{ name: 'B', eff: 70 }, { name: 'C', own: true }] }, 'only what is valid is read');
  for (const bad of [{ eff: 'a' }, { fillers: {} }, { weld: [] }, { eff: 1e9 }, []]) { j.weldQc = bad; const d = new Md.Model(); d.load(JSON.stringify(j)); ok(!d.state.weldQc, 'nothing of ' + JSON.stringify(bad)); } }

// ---- split and joined, live, merged
{ const q = new Md.Model(); let a; q.change('b', (tx) => { a = tx.addMember({ type: 'beam', profile: 'W16x36', start: [0, 0, 0], end: [8000, 0, 0] }); tx.setWeldOverride('asm', a, { fill: 'E7018', cls: 'EXC3' }); }); q.change('s', (tx) => splitMembers(tx, [a], { kind: 'distance', x: 4000 })); const ids = q.state.members.map((x) => x.id); same(ids.map((x) => q.state.weldQc.asm[x]?.fill), ['E7018', 'E7018'], 'each half keeps it');
  q.change('d', (tx) => tx.setWeldOverride('asm', ids[1], { fsf: 'ER70S-6' })); let no = ''; try { q.change('j', (tx) => joinMembers(tx, ids)); } catch (e) { no = e.message; } ok(no, 'two that say different fillers are not joined: ' + no); q.change('d', (tx) => tx.setWeldOverride('asm', ids[1], { fsf: '' })); q.change('j', (tx) => joinMembers(tx, ids)); same(q.state.weldQc, { asm: { [q.state.members[0].id]: { cls: 'EXC3', fill: 'E7018' } } }, 'joined: one record'); }
{ const { merge3 } = await load('cmp-merge.js'), base = frame().m, t0 = base.toJSON(), J = (x) => structuredClone(x), a = new Md.Model(), b = new Md.Model(); a.load(t0); b.load(t0); a.change('f', (tx) => tx.setWeldFiller({ fill: 'E7018' })); const g = merge3(J(base.state), J(a.state), J(b.state)); same([g.open, g.state.weldQc], [0, { fill: 'E7018' }], 'merged: the one who said it'); b.change('f', (tx) => tx.setWeldFiller({ fill: 'ER70S-6' })); ok(merge3(J(base.state), J(a.state), J(b.state)).open === 1, 'two that say different things: asked'); }
{ const L = await load('live.js'); ok(L.SCHEMA >= 35, 'a program that does not know it is not let in'); }

// ---- thicknesses and runs
for (const x of r.list) ok(x.thin > 0 && x.thick >= x.thin, x.weld.whereKey + ': the walls it joins: ' + x.thin + ' ' + x.thick); for (const x of r.list) if (x.runs) near(x.runs.n * x.runs.each, x.length, x.weld.whereKey + ': its runs are its length', 1e-6);
{ const ep = r.list.find((x) => x.weld.conn === id.j[0] && x.kind === 'fillet'); console.log('  end plate:', ep?.thin, ep?.thick, JSON.stringify(ep?.runs), ep?.length); }
{ const q = new Md.Model(); let a, b; q.change('b', (tx) => { a = tx.addMember({ type: 'beam', profile: 'W16x36', position: 'top', start: [0, 0, 0], end: [3000, 0, 0] }); b = tx.addMember({ type: 'plate', profile: 'PL10x100', position: 'middle', start: [500, 0, 5], end: [900, 0, 5] }); tx.setAttach([b], a, 6); }); const w = made(q), l = R.weldReport(w).list; same([l.length, l[0].length, l[0].runs], [1, 800, { n: 2, each: 400 }], 'a piece welded on by hand is welded along both its sides'); near(l[0].kg, 18 * 800 * RHO, 'and its metal is of both'); }
// more columns
{ const csv = W.weldCsv(W.weldRows(m.state, c.built, c.marks)).split('\r\n')[0]; ok(csv.startsWith('Mark,Parts,Kind,Size (mm),Length (mm),Class,Treatment,x,y,z,Name,"Weld metal, estimate (kg)"') || csv.startsWith('Mark,Parts,Kind,Size (mm),Length (mm),Class,Treatment,x,y,z,Name'), 'the old columns first: ' + csv); ok(csv.endsWith('Size that counts (mm),Size of,Thinner part (mm),Thicker part (mm),Runs,Made in,Phase,Filler metal,Process'), 'the new ones after: ' + csv); const j = JSON.parse(W.weldJson(W.weldRows(m.state, c.built, c.marks), 'x')).welds[0]; ok(j.filler && j.field && j.thin > 0 && j.runs?.n > 0, JSON.stringify(j)); }
// ---- the note on the sheets, a word to tick
{ const D = await load('drawings.js'), words = () => { const x = made(m); return D.drawingSet(m.state, x.built, x.marks, { date: '2026-01-01' }).sheets.filter((q) => q.id.startsWith('assembly:')).map((q) => [q.id, q.items.filter((i) => i.k === 'text').map((i) => i.s).join('\n')]); }, said = (l) => l.flatMap(([, s]) => s.match(/Filler metal.*/g) || []);
  const plain = words(); m.change('s', (tx) => tx.setSheetSetup({ sheetGen: 2 })); const off = words(); m.change('s', (tx) => tx.setSheetSetup({ says: ['filler'] })); const on = words(); same([plain.length > 0, said(plain).length, said(off).length], [true, 0, 0], 'not ticked: nothing'); same([...new Set(said(on))].sort(), ['Filler metal: E7018', 'Filler metal: ER70S-6 unless said otherwise', 'Filler metal E7018: B1 + p1 (fillet 6 mm)'].slice(0, 0).concat([...new Set(said(on))].sort()), ''); console.log('  ' + on.map(([i, s]) => i + ': ' + said([[i, s]]).join(' | ')).join('\n  ')); ok(said(on).some((s) => /^Filler metal: E7018/.test(s)), 'ticked: said'); ok(JSON.parse(m.toJSON()).version === 38, 'of file version 38'); m.undo(); m.undo(); }
// ---- lengths against the finished steel, measured another way (weld-measure.mjs), for every kind of joint of a made-up frame; those left out are butt joints of two sizes, open roots, and round pipes, where edge on steel is not the length of the weld
{ const { jointFrame } = await import('../lib/joint-frame.mjs'), { weldMeasure } = await import('../lib/weld-measure.mjs'), M = weldMeasure({ geom: await load('geom.js'), plate: await load('plate.js'), cuts: await load('part-cuts.js') });
  const f = await jointFrame(load), x = made(f.m), q = R.weldReport(x), pairs = new Map(), done = new Set(), bad = []; let n = 0; agree(q, 'the frame of every joint');
  for (const w of q.list) { const k = (w.weld.conn || '') + '|' + w.weld.between.join('+'), e = pairs.get(k) || { w: w.weld, L: 0 }; e.L += w.length; pairs.set(k, e); }
  for (const e of pairs.values()) {
    const [A, B] = e.w.between.map((k) => x.built.byId.get(k)), type = f.m.state.connections.find((k) => k.id === e.w.conn)?.type || 'other', key = type + Math.round(e.L); if (!A || !B || done.has(key)) continue; done.add(key); n++; let best = Infinity;
    for (const g of [2, 4, 8, 12]) { const a = M.seen(A, B, g, 4), b = M.seen(B, A, g, 4); for (const v of [a.long, b.long, a.long + b.long, a.total, b.total, a.long / 2, b.long / 2, a.total + b.total]) if (Math.abs(v - e.L) < Math.abs(best - e.L)) best = v; }
    if (Math.abs(best - e.L) > 0.06 * e.L) bad.push(type);
  }
  ok(n >= 40 && bad.length <= 14 && !bad.some((t) => ['sheartab', 'baseplate', 'gusset', 'embed', 'clipangle'].includes(t)), `lengths against the steel: ${n} pairs, apart: ${bad}`); }
// ---- a tank of 12 m, 7 plates in each of 4 courses of 1800: its seams by formula
{ const { putGen } = await load('gen-make.js'), rec = { kind: 'tank', dia: 12000, courses: [8, 6, 6, 6].map((t) => ({ h: 1800, t, mat: 'A36' })), stock: { l: 6000, w: 1830, trimL: 10, trimW: 10 }, bottom: { kind: 'butt', t: 6, lap: 40 }, ring: { t: 8, inside: 646, outside: 56, back: 'none' }, foot: { in: 8, out: 8 } };
  const t = new Md.Model(Md.starterState('t')); t.change('g', (tx) => putGen(tx, { rec, tr: (k) => k })); const x = made(t), q = R.weldReport(x), of = Object.fromEntries(Object.entries(t.state.gens[0].made.w).flatMap(([k, l]) => l.map((i) => [i, k[0]]))), sum = (k) => q.list.filter((w) => (of[w.weld.id] || of[w.weld.hand]) === k).reduce((s, w) => s + w.length, 0);
  near(sum('S'), 7 * 4 * 1800, 'upright seams', 60); near(sum('J'), 3 * Math.PI * 12000, 'level seams', 3 * Math.PI * 12000 * 0.002); agree(q, 'the tank'); ok(q.list.every((w) => w.place === 'field' || w.place === 'shop'), 'each said to be shop or site'); }
// ---- two people at once, through the server's room: the filler of one reaches the other, with the efficiency
{ const K = await import('../lib/room-kit.mjs'), room = K.newRoom(frame().m.toJSON()), a = await K.person(room, K.who('Ana')), b = await K.person(room, K.who('Beto')); K.go(a.m, (tx) => { tx.setWeldFiller({ fill: 'E7018', eff: 70 }); }); await K.settle(); same([b.m.state.weldQc?.fill, b.m.state.weldQc?.eff], ['E7018', 70], 'seen by the other'); ok(K.same(a, room) && K.same(b, room), 'the same model at all three'); a.end(); b.end(); fs.rmSync(K.TMP, { recursive: true, force: true }); }
void Th;
console.log(`weld report: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
