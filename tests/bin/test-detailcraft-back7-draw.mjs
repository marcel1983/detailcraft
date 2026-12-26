#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-back7-draw.mjs — what the review of the small requests found, on drawings and lists: welds of one mark that are not all alike, treads welded on both
 * sides, rods that differ under one mark, the whole name of a grating in the KISS file, bars of a phase that is gone, and long slanting lines in the cells of a sheet.
 * Invented examples only.
 *   node bin/test-detailcraft-back7-draw.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), words = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8')), I = await load('i18n.js');
I.init({ strings: words('en') });
const Md = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), Dw = await load('drawings.js'), Sh = await load('shop.js'), { kissFile } = await load('kiss.js');
const { STAIR_DEFAULTS } = await load('stair.js'), PS = await load('plantsteel/plantsteel.js'), Rb = await load('rebar.js'), Rd = await load('rc-detail.js'), Rp = await load('report.js');
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } };
const model = (fn) => { const m = new Md.Model(Md.starterState('Review')); m.change('set', fn); return m; };
const look = (m) => { const b = build(m.state); return { m, b, k: markParts(b, { kept: m.state.keptMarks }) }; };
const texts = (s) => s.items.filter((i) => i.k === 'text').map((i) => i.s);
const beam = (tx, y, plates) => {
  const id = tx.addMember({ type: 'beam', profile: 'W12x26', start: [0, y, 3000], end: [6000, y, 3000] });
  return { id, plates: plates.map(([x, w]) => { const p = tx.addMember({ type: 'plate', profile: 'PL10x200', position: 'middle', start: [x, y - 100, 3260], end: [x, y + 100, 3260], rotation: 90 }); tx.setAttach([p], id, w); return p; }) };
};

// ---- the welds a part's own sheet says
{
  const says = (l, id) => { const by = new Map(); for (const w of l.b.welds) for (const q of w.between) if (!by.has(q)) by.set(q, w); return texts(Sh.shopSet(l.b, l.k, { weld: (p) => (by.has(p.id) ? by.get(p.id).size + ' mm' : '') }).sheets.find((s) => s.ids.includes(id))).filter((s) => /^(Weld|The weld)/.test(s)).join(' | '); };
  const unlike = 'The welds are not all alike: see the assembly drawings';
  let A;
  const two = look(model((tx) => { A = beam(tx, 0, [[1000, 6], [4000, 8]]); beam(tx, 2000, [[4000, 8], [1000, 6]]); }));
  ok(two.k.assemblies.length === 1, 'two sizes in each of two beams, put in in another order: one mark');
  ok(says(two, A.id) === unlike, 'the beam does not say the size of the first weld for all', says(two, A.id)); ok(says(two, A.plates[0]) === unlike, 'the plate does not give two sizes to one mark', says(two, A.plates[0]));
  const one = look(model((tx) => { A = beam(tx, 0, [[1000, 6]]); beam(tx, 2000, [[1000, 6]]); }));
  ok(says(one, A.id) === 'Weld: 6 mm' && says(one, A.plates[0]) === 'Weld: 6 mm', 'one size: as before', says(one, A.id));
  const marks = look(model((tx) => { A = beam(tx, 0, [[1000, 6]]); beam(tx, 2000, [[1000, 12]]); }));
  const both = says(marks, A.plates[0]); ok(both.split(' | ').length === 2 && /B1/.test(both) && /B2/.test(both) && / 6 mm/.test(both) && / 12 mm/.test(both), 'a size for each of two marks: each is said', both);
}

{
  let A; const l = look(model((tx) => { A = beam(tx, 0, [[1000, 6]]); beam(tx, 2000, [[1000, 12]]); beam(tx, 4000, [[1000, 6], [5000, 12]]); })), s = texts(Sh.shopSet(l.b, l.k, {}).sheets.find((q) => q.ids.includes(A.plates[0]))).filter((q) => /^(Welds in|The welds)/.test(q));
  ok(s.length === 3 && s[2] === 'The welds are not all alike: see the assembly drawings', 'a mark with both sizes beside marks with one: the sizes, and that they are not all alike', s.join(' | '));
}

// ---- treads welded to the stringers on both sides, as their length counts them
{
  const { b } = look(model((tx) => tx.addStair({ ...STAIR_DEFAULTS, gen: 1, x: 0, y: 0, z: 0, rise: 3000, fix: 'weld' }))), l = b.welds.filter((w) => /^treads/i.test(w.where));
  ok(l.length > 10 && l.every((w) => w.both), 'treads: the symbol of both sides', l.length + ' ' + l.filter((w) => w.both).length);
  // what a stair was sent to production or its mark kept by, before that symbol was set right: the steel is the same, and so is its print. A weld of any other piece on one side and on both are two forms
  const asIt = (b, is) => markParts({ ...b, welds: b.welds.map((w) => (is(w) ? { ...w, both: false } : w)) }, {}), now = markParts(b, {}), was = asIt(b, (w) => /^treads/i.test(w.where)), ids = now.assemblies.flatMap((a) => a.ids);
  ok(ids.length && ids.every((id) => now.print('assembly', id) === was.print('assembly', id) && now.asmMark.get(id) === was.asmMark.get(id)), 'a stair sent before does not read as another one', ids.filter((id) => now.print('assembly', id) !== was.print('assembly', id)).join());
  let A; const two = look(model((tx) => { A = beam(tx, 0, [[1000, 6]]); })); ok(two.k.print('assembly', A.id) !== asIt(two.b, () => true).print('assembly', A.id), 'of a plate on a beam it does count');
}

// ---- rods that are not the same under one mark
{
  const said = (l) => { I.init({ strings: { ...words('en'), ...words(l) } });
     const { m, b, k } = look(model((tx) => { for (const [x, params] of [[0, {}], [5000, { embed: 600 }]]) tx.addConnection({ type: 'baseplate', column: tx.addMember({ type: 'column', profile: 'W12x65', start: [x, 0, 0], end: [x, 0, 6000] }), params }); }));
    return texts(Dw.drawingSet(m.state, b, k, { date: '2026-12-26', paper: 'A3' }).sheets.find((s) => s.id === 'assembly:C1')).join(' '); };
  for (const [l, w] of [['en', 'do not all have the same bolts or rods:'], ['es-MX', 'los mismos pernos o anclas:'], ['es-ES', 'los mismos tornillos o barras:']]) { const s = said(l); ok(s.includes(w), l + ': the sheet speaks of rods', s.slice(0, 300)); }
  I.init({ strings: words('en') });
}

// ---- KISS: 24 places for a size, and a grating's name with its width whole
{
  const { m, b, k } = look(model((tx) => { const rec = PS.defaults('platform'); rec.deck.kind = 'grating'; tx.addPlant({ kind: 'platform', rec }); })), g = b.parts.filter((p) => p.bought);
  g.forEach((p) => { p.profileName = 'Grating 100x10/41.3 x 298.5'; });
  const f = kissFile(m.state, b, k).text.split(/\r?\n/).filter((l) => l.startsWith('D,')).map((l) => l.split(',')).filter((q) => q[6] === 'MI');
  ok(g.length && f.length && f.every((q) => q[7] === 'GRATING 100X10/41.3X298.' || q[7] === 'GRATING 100X10/41.3X298.5'), 'the width is not cut to its first figures', f.map((q) => q[7]).join());
}

// ---- bars of a footing or element whose phase is gone, in a project whose first phase is not 1
{
  const m = model((tx) => { tx.addPhase('Two'); tx.addRc({ kind: 'column', x: 0, y: 0, z0: 0, z1: 3000, phase: 2 }); }); m.change('x', (tx) => { tx.s.phases = [{ n: 2, name: '' }, { n: 3, name: '' }]; tx.s.rc.elements = tx.s.rc.elements.map((e) => ({ ...e, phase: 1 })); });
  const b = build(m.state), rcb = Rd.rcBuild(m.state); b.rc = rcb;
  const schedule = Rd.mergeSchedule(Rb.bendingSchedule(m.state.footings), rcb), total = schedule.rows.reduce((s, r) => s + r.totalWeight, 0), rep = Rp.phaseReport(m.state, b, markParts(b, {}), schedule);
  ok(total > 100 && Math.abs(rep.phases[0].totals.rebar - total) < 1e-6, 'they are in the first one, as its steel is', rep.phases.map((p) => p.totals.rebar).join() + ' of ' + total);
}

// ---- long slanting lines: each in the cells it goes through, and still found
{
  const S = Dw.sheetBuilder(); for (let i = 0; i < 100; i++) S.P([[20 + i / 2, 60], [320 + i / 2, 260]]);
  S.labelFree('B1', [[350, 80, {}]], 2.2, [[350, 80]]);
  let n = 0; for (const l of S.index.cells.values()) n += l.length;
  ok(n / 100 < 90, 'about the cells along it, not all those of its box', n / 100);   // 38 + 25 cells along it; its box has 975
  let bad = 0; for (let i = 0; i < 60; i++) {   // a label right on one of them has to move, one well off stays
    const Q = Dw.sheetBuilder(), u = (i + 0.5) / 60, back = i % 2, a = [30, back ? 250 : 70], b = [330, back ? 70 : 250]; Q.P([a, b]);
    const p = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - 0.8], at = Q.items.length; Q.labelFree('B1', [[p[0], p[1], { align: 'center' }], [p[0], p[1] - 14, { align: 'center' }]], 2.2, [p]);
    const w = Q.items.slice(at).find((q) => q.k === 'text'); if (Math.abs(w.y - p[1]) < 1e-9 && Math.abs(w.x - p[0]) < 1e-9) bad++;
  }
  ok(bad === 0, 'no label is put on a slanting line', bad);
}
console.log(`back7, drawings: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
