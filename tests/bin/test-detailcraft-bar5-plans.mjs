#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-bar5-plans.mjs — concrete on the general plans (rc-plan.js): only where the project says so, true size, names clear of every other word, what is hidden, the clouds,
 * the sheet numbers, and its own layer in DXF and DWG. Invented examples only.
 *   node bin/test-detailcraft-bar5-plans.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js'), words = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8'));
I.init({ strings: words('en') });
let pass = 0, fail = 0;
const ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + x)); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), D = await load('drawings.js'), Rd = await load('rc-detail.js'), { sampleModel } = await load('sample.js');
const Is = await load('issues.js'), Out = await load('dwgout.js'), Sg = await load('sheet-gen-ui.js'), Cs = await load('cad-sheet.js'), Cb = await load('cad-back.js'), Kd = await load('cad-kind.js'), Set0 = await load('cad-set.js'), { rcPrints } = await load('rc-plan.js');
const { writeDwg } = await load('dwg/write.js'), { readDwg } = await load('dwg/read.js');

const COL = (x, y, o = {}) => ({ kind: 'column', x, y, z0: 0, z1: 4000, w: 400, d: 400, ...o }), BEAM = (a, b, o = {}) => ({ kind: 'beam', a, b, w: 300, h: 600, ...o }), SLAB = (x, y, L, B, o = {}) => ({ kind: 'slab', x, y, z: 4000, L, B, t: 150, ...o });
const marksOf = (state, built) => { const k = Mk.markParts(built, {}); k.footingMark = Mk.markFootings(state.footings, {}); return k; };
const drawn = (state, opts = {}) => { const built = build(state); built.rc = Rd.rcBuild(state); const marks = marksOf(state, built); return D.drawingSet(state, built, marks, opts).sheets; };
const planOf = (l, name) => l.find((s) => s.id === 'plan:' + name);
const conc = (s) => s.items.filter((it) => it.rl === 'concrete');
const steel = () => { const m = sampleModel(); return m; };
const withRc = (m, fn, on = true) => { if (on) m.change('on', (tx) => tx.setSheetSetup({ planConcrete: true })); m.change('concrete', fn); return m; };

// --- a new project has it, an older one the same drawings and numbers as with no concrete at all
{
  const a = steel(), before = drawn(a.state); withRc(a, (tx) => { tx.addRc(COL(18000, 0)); tx.addRc(BEAM([0, 3000, 4000], [12000, 3000, 4000])); tx.addRc(SLAB(6000, 3500, 12000, 7000)); }, false); const after = drawn(a.state);
  ok(JSON.stringify(before.map((s) => [s.id, s.number, s.hash])) === JSON.stringify(after.map((s) => [s.id, s.number, s.hash])), 'switched off: the same sheets, numbers and hashes'); ok(!after.some((s) => conc(s).length), 'and nothing of concrete');
  const gone = JSON.stringify(a.state); a.change('on', (tx) => tx.setSheetSetup({ planConcrete: true })); const on = drawn(a.state); ok(conc(planOf(on, 'Level 2')).length > 6, 'switched on: it is there');
  a.change('off', (tx) => tx.setSheetSetup({ planConcrete: null })); ok(JSON.stringify(a.state) === gone, 'switched off again: the same file as before'); ok(D.modelRef(a.state) === D.modelRef(JSON.parse(gone)), 'and the same model reference');
  const bare = steel(), was = drawn(bare.state); bare.change('on', (tx) => tx.setSheetSetup({ planConcrete: true })); ok(JSON.stringify(drawn(bare.state).map((s) => [s.number, s.hash])) === JSON.stringify(was.map((s) => [s.number, s.hash])), 'a project without concrete elements: no sheet changes with it on');
  ok(on.filter((s) => !s.id.startsWith('plan:')).every((s) => s.hash === before.find((x) => x.id === s.id)?.hash), 'elevations and shop sheets do not change');
}
// --- levels with concrete only
{
  const m = new Md.Model(Md.emptyState('Concrete')); m.change('all', (tx) => { tx.setLevels([{ name: 'Ground', z: 0 }, { name: 'Middle', z: 1800 }, { name: 'Roof', z: 4000 }]); tx.addRc(COL(0, 0)); tx.addRc(COL(6000, 0)); tx.addRc(BEAM([0, 0, 4000], [6000, 0, 4000])); });
  ok(!drawn(m.state).some((s) => s.id.startsWith('plan:')), 'off: no plan of a level with only concrete'); m.change('on', (tx) => tx.setSheetSetup({ planConcrete: true })); const l = drawn(m.state).filter((s) => s.id.startsWith('plan:'));
  ok(l.map((s) => s.id + ' ' + s.number).join() === 'plan:Ground GA-01,plan:Roof GA-02', 'on: two plans; none of a level that the columns only pass', l.map((s) => s.id + ' ' + s.number).join());
}
// --- true size: a beam of 300 at 1:50 is 6 mm wide; drawn up to the column's face
{
  const m = withRc(new Md.Model(Md.emptyState('One')), (tx) => { tx.setLevels([{ name: 'Roof', z: 4000 }]); tx.addRc(BEAM([0, 0, 4000], [6000, 0, 4000])); tx.addRc(COL(0, 0)); tx.addRc(COL(6000, 0)); }), s = drawn(m.state).find((x) => x.id === 'plan:Roof'), f = s.views[0], n = Number(String(s.scale).split(':')[1]);
  ok(n === 20 || n === 25 || n === 50, 'a usual scale', s.scale); const L = conc(s).filter((it) => it.k === 'path' && it.w === 0.35), ys = L.flatMap((it) => it.pts.map((p) => p[1])), xs = L.flatMap((it) => it.pts.map((p) => p[0]));
  near(Math.max(...ys) - Math.min(...ys), 300 / n, 1e-6, 'the width of the beam'); near(Math.max(...xs) - Math.min(...xs), 5600 / n, 1e-6, 'from face to face'); ok(!!f, 'in the view');
  ok(conc(s).some((it) => it.k === 'text' && /300 x 600/.test(it.s)), 'its size is beside its name'); ok(conc(s).filter((it) => it.k === 'path' && it.w === 0.13).length > 4, 'columns are hatched');
}
// --- under a slab: dashed, but in the opening solid
{
  const m = withRc(new Md.Model(Md.emptyState('Hidden')), (tx) => { tx.setLevels([{ name: 'Roof', z: 4000 }]); tx.addRc(BEAM([-3000, 0, 4000], [3000, 0, 4000])); tx.addRc(SLAB(0, 0, 4000, 4000, { open: [{ x: 0, y: 0, w: 1000, h: 1000 }] })); }), s = drawn(m.state).find((x) => x.id === 'plan:Roof'), n = Number(String(s.scale).split(':')[1]);
  const len = (l) => l.reduce((a, it) => a + it.pts.slice(1).reduce((q, p, i) => q + Math.hypot(p[0] - it.pts[i][0], p[1] - it.pts[i][1]), 0), 0) * n, P = conc(s).filter((it) => it.k === 'path');
  near(len(P.filter((it) => it.dash?.length)), 2 * 3000, 1, 'dashed under the slab: 4000 less the opening, two sides'); near(len(P.filter((it) => it.w === 0.35)), 2 * 3000 + 600, 1, 'solid outside it and in the opening');
}
// --- names: never over another word, at several scales, with steel; and random floors
{
  let seed = 11; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648; let words = 0, unwritten = 0, clash = 0;
  for (let k = 0; k < 14; k++) {
    const m = steel(), step = [1500, 2200, 3000, 6000][k % 4]; withRc(m, (tx) => {
      for (let i = 0; i < 14; i++) { const x = Math.round(rnd() * 12000), y = Math.round(rnd() * 7000), v = rnd() < 0.5; tx.addRc(rnd() < 0.3 ? COL(x, y, { rot: Math.round(rnd() * 90) }) : BEAM([x, y, 4000], v ? [x + step, y + Math.round(rnd() * 900), 4000] : [x, y + step, 4000])); }
      if (k % 2) tx.addRc(SLAB(6000, 3500, 12000, 7000, { z: 4150 })); });
    const s = planOf(drawn(m.state), 'Level 2'), T = s.items.filter((it) => it.k === 'text' && String(it.s).trim()).map((it) => ({ it, b: D.KIT.textBox(it.s, it.x, it.y, it.h, it) })), names = T.filter((q) => q.it.rl === 'concrete');
    words += names.length; if (/no room here/.test(names.map((q) => q.it.s).join(' '))) unwritten++;
    for (const q of names) for (const o of T) if (o !== q && (o.it.rl !== 'concrete' || o.it.s > q.it.s)) { const g = 0.45, a = q.b, b = o.b; if (a.x0 + g < b.x1 - g && b.x0 + g < a.x1 - g && a.y0 + g < b.y1 - g && b.y0 + g < a.y1 - g) { clash++; if (clash < 4) console.log('  over: ' + q.it.s + ' / ' + o.it.s); } }
  }
  ok(words > 80 && !clash, 'no name of concrete over another word', words + ' words, ' + clash + ' over, ' + unwritten + ' plans say which had no room');
}
{   // far too many for the sheet: the rest is counted, and nothing breaks
  const m = withRc(new Md.Model(Md.emptyState('Many')), (tx) => { tx.setLevels([{ name: 'Roof', z: 4000 }]); for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) { tx.addRc(COL(i * 6000, j * 6000)); if (i < 15) tx.addRc(BEAM([i * 6000, j * 6000, 4000], [i * 6000 + 6000, j * 6000, 4000])); } }), s = drawn(m.state).find((x) => x.id === 'plan:Roof'), T = conc(s).filter((it) => it.k === 'text'), all = T.map((it) => it.s).join(' '), more = Number(/and (\d+) more/.exec(all)?.[1] || 0), listed = (/no room here: ([^]*?); and/.exec(all)?.[1] || '').split('; ').length;
  ok(more > 50, 'the names without room are counted', all.slice(0, 200)); ok(T.filter((it) => /^Concrete (column|beam) \d+ +\d+ x \d+$/.test(it.s)).length + listed + more === 16 * 16 + 15 * 16, 'every element is named or counted', T.length + ' ' + listed + ' ' + more);
}
// --- issues: only what a person sees changes; one cloud for the note when an older issue meets the new choice
{
  const m = steel(); withRc(m, (tx) => { tx.addRc(COL(18000, 0)); tx.addRc(BEAM([12500, 3000, 4000], [18000, 3000, 4000])); }, false);
  const issue = (l) => { const s = planOf(l, 'Level 2'); m.change('issue', (tx) => tx.addIssues(Is.planIssue(l, m.state.issues, [s.id], { date: '2026-12-25' }))); };
  issue(drawn(m.state)); ok(Is.sheetStatus(drawn(m.state), m.state.issues).get('plan:Level 2').changed === false, 'issued'); const kept = m.state.issues.length; ok(kept === 1, 'one issue', kept);
  const draw = (kind, st, marks) => { const b = build(st); b.rc = Rd.rcBuild(st); return kind === 'dwg' ? D.drawingSet(st, b, marks, {}).sheets : []; }, b0 = build(m.state), mk = marksOf(m.state, b0), next = { ...m.state, sheetSetup: { ...m.state.sheetSetup, planConcrete: true } };
  const c = Sg.planChange(m.state, next, draw, mk); ok(c.changed.map((x) => x.number + x.rev).join() === 'GA-02A' && !c.numbers.length, 'the window names the issued plan that would change', JSON.stringify(c));
  m.change('on', (tx) => tx.setSheetSetup({ planConcrete: true })); const s = planOf(drawn(m.state), 'Level 2'); ok(Is.sheetStatus([s], m.state.issues).get(s.id).changed, 'it does');
  const mine = Object.keys(s.says || {}).filter((k) => k.startsWith('note:rc')); ok(mine.length === 3, 'the sheet keeps a print of each, and of the note', mine.join()); ok(s.clouds.length === 1, 'one cloud, on the note', s.clouds.length);
  issue(drawn(m.state)); ok(!Is.sheetStatus(drawn(m.state), m.state.issues).get(s.id).changed, 'issued again: as issued'); const again = new Md.Model(JSON.parse(JSON.stringify(m.state))); ok(JSON.stringify(again.state.issues) === JSON.stringify(m.state.issues) && Object.keys(again.state.issues[1].parts).some((k) => k.startsWith('note:rc.')), 'a file keeps the prints');
  const p0 = rcPrints(m.state), id = m.state.rc.elements[1].id; m.change('deeper', (tx) => tx.updateRc(id, { h: 700 })); const p1 = rcPrints(m.state); ok([...p0.keys()].filter((k) => p0.get(k) !== p1.get(k)).join() === 'note:rc.' + id, 'a deeper beam is another print, only its own');
  const q = planOf(drawn(m.state), 'Level 2'); ok(Is.sheetStatus([q], m.state.issues).get(s.id).changed && q.clouds.length === 1 && s.id === q.id, 'and its plan changed, with one cloud', q.clouds.length);
  { const reg = q.clouds[0], b = reg.box || reg, all = conc(q).flatMap((it) => (it.k === 'path' ? it.pts.map((p) => p[0]) : [])); ok(!b.x1 || b.x1 - b.x0 < Math.max(...all) - Math.min(...all) + 12, 'round the beam'); }
}
{   // a level with concrete only, under an issued one: the numbers after it move, and the window says so
  const m = steel(); m.change('low', (tx) => { tx.setLevels([{ name: 'Low', z: -6000 }, ...m.state.levels]); tx.addRc(COL(0, 0, { z0: -6000, z1: -3000 })); const l = tx.s; return l; });
  const l = drawn(m.state), p = planOf(l, 'Level 2'); m.change('issue', (tx) => tx.addIssues(Is.planIssue(l, [], [p.id], { date: '2026-12-25' })));
  const draw = (kind, st, marks) => (kind === 'dwg' ? D.drawingSet(st, build(st), marks, {}).sheets : []), c = Sg.planChange(m.state, { ...m.state, sheetSetup: { planConcrete: true } }, draw, marksOf(m.state, build(m.state)));
  ok(c.numbers.length === 1 && c.numbers[0].was === 'GA-02' && c.numbers[0].now === 'GA-03' && c.fresh.join() === 'GA-01 Plan at Low', 'numbers that would move', JSON.stringify(c));
}
// --- its own layer
{
  const m = withRc(steel(), (tx) => { tx.addRc(BEAM([12500, 3000, 4000], [18000, 3000, 4000])); tx.addRc(COL(18000, 3000)); tx.addRc(SLAB(15000, 3500, 4000, 4000)); }), l = drawn(m.state), s = planOf(l, 'Level 2'), el = l.find((x) => x.id.startsWith('elevation:')), count = conc(s).length;
  for (const [set, name] of [['dc', 'DC-CONCRETE'], ['ncs', 'S-CONC']]) {
    const M = Out.sheetModel(s, { title: 'x', layers: set }), E = JSON.stringify(M).split('"layer":"' + name + '"').length - 1; ok(E >= count - 2, 'DWG: ' + name, E + ' of ' + count);
    const X = Out.sheetDxf(s, { layers: set }), T = typeof X === 'string' ? X : X.text; ok(T.split('\n').filter((q) => q.trim() === name).length >= count - 2, 'DXF: ' + name); ok(!JSON.stringify(Out.sheetModel(el, { title: 'x', layers: set })).includes(name), 'a sheet without it has no such layer');
  }
  const ap = drawn(m.state, { approval: true }).find((x) => x.id === 'approval:plan:Level 2'); ok(ap && conc(ap).some((it) => it.k === 'text' && /Concrete beam/.test(it.s)), 'a sheet for approval has it too');
  const M = Out.sheetModel(s, { title: 'x' }), used = new Set(JSON.stringify(M).match(/"linetype":"[^"]*"/g).map((q) => q.slice(12, -1))), have = new Set(M.tables.linetypes.map((q) => q.name)); ok([...used].every((q) => ['ByLayer', 'ByBlock', 'Continuous', 'CONTINUOUS'].includes(q) || have.has(q)), 'every line type it uses is in the file', [...used].join());
  ok([...used].length > 2, 'dashed lines on it'); const bytes = await writeDwg(M, { version: 'AC1015' }); ok((bytes.bytes || bytes).length > 5000, 'a DWG is written'); const got = readDwg(bytes.bytes || bytes), ms = got.blocks.find((b) => b.name.toUpperCase() === '*MODEL_SPACE').entities.filter((e) => e.layer === 'DC-CONCRETE'); ok(ms.length >= count - 2 && ms.some((e) => /HIDDEN/i.test(e.linetype)) && ms.some((e) => e.type === 'TEXT' && /Concrete beam/.test(e.value)), 'and read back, with its layer and its dashes', ms.length + ' ' + [...new Set(ms.map((e) => e.linetype))]);
  const kinds = Kd.kindsOf(s), of = kinds.filter((k, i) => s.items[i].rl === 'concrete'); ok(of.every((k) => k === 'concrete'), 'the CAD layers know it', [...new Set(of)].join());
  const set = Set0.freshSet ? Set0.freshSet() : null, full = Cs.cadModel([s], set || {}, { title: 'x' }).model, none = Cs.cadModel([el], set || {}, { title: 'x' }).model; ok(JSON.stringify(full).includes('"layer":"S-CONC"') || JSON.stringify(full).includes('"layer":"DC-CONCRETE"'), 'and the CAD file has it'); ok(!/S-CONC"|DC-CONCRETE"/.test(JSON.stringify(none)), 'a file without concrete does not name the layer');
  const back = Cb.backModel([s], set || {}, { title: 'x' }).model; ok(/S-CONC"|DC-CONCRETE"/.test(JSON.stringify(back)), 'and the drawing of the whole building too');
}
// --- in another language: nothing changed, and one change has one cloud
{
  const Cmp = await load('cmp-shop.js'), say = (l) => I.init({ strings: { ...words('en'), ...words(l) }, locale: l, lang: l }), ID = 'plan:Level 2', full = (st) => { const b = build(st); b.rc = Rd.rcBuild(st); return { b, k: marksOf(st, b) }; };
  const m = withRc(steel(), (tx) => { for (const y of [1500, 3000, 4500]) tx.addRc(BEAM([12500, y, 4000], [18000, y, 4000])); tx.addRc(COL(18000, 3000)); tx.addRc(COL(18000, 0, { name: 'C-9' })); tx.addRc(BEAM([500, 800, 4000], [5500, 800, 4000], { w: 200, name: '1' })); });
  say('en'); { const { b, k } = full(m.state), d = D.drawingSet(m.state, b, k, {}); m.change('issue', (tx) => tx.addIssues(Is.planIssue(d.sheets, [], [ID], { date: '2026-12-25', plain: d.plain() }))); }
  const see = () => { const { b, k } = full(m.state), l = D.drawingSet(m.state, b, k, {}).sheets; return { changed: Is.sheetStatus(l, m.state.issues).get(ID).changed, since: Cmp.sinceIssue({ state: m.state, built: b, marks: k, schedule: null }).find((x) => x.sheet === ID).state, clouds: planOf(l, 'Level 2').clouds.length }; };
  for (const l of ['en', 'es-MX', 'es-ES']) { say(l); const q = see(); ok(!q.changed && q.since === 'same' && !q.clouds, l + ': as issued in English, with nothing changed', JSON.stringify(q)); }
  const [a, b2] = m.state.rc.elements; m.change('wide', (tx) => tx.updateRc(a.id, { w: 400 })); say('en'); const en = see(); say('es-MX'); const es = see(); ok(en.clouds === 1 && es.clouds === 1 && es.changed && es.since === 'changed', 'one beam wider: one cloud in either language', JSON.stringify([en, es])); say('en');
  const p0 = rcPrints(m.state), diff = (p1) => [...p0.keys()].filter((k) => p0.get(k) !== p1.get(k)).join(); m.change('name', (tx) => tx.updateRc(b2.id, { name: 'V-2' })); ok(diff(rcPrints(m.state)) === 'note:rc.' + b2.id, 'a name of its own is another print');
  m.undo(); m.change('gone', (tx) => tx.updateRc(b2.id, { name: '2' })); ok(diff(rcPrints(m.state)) === 'note:rc.' + b2.id, 'also one that is the number it had');
}
// --- small sheets: no name over the figure of a dimension
{
  const over = (m) => { const s = planOf(drawn(m.state, { paper: 'A4' }), 'Level 2'), T = s.items.filter((it) => it.k === 'text' && String(it.s).trim()).map((it) => ({ it, b: D.KIT.textBox(it.s, it.x, it.y, it.h, it) })), g = 0.4; return T.filter((q) => q.it.rl === 'concrete').flatMap(({ it, b: a }) => T.filter((o) => o.it.rl !== 'concrete' && a.x0 + g < o.b.x1 - g && o.b.x0 + g < a.x1 - g && a.y0 + g < o.b.y1 - g && o.b.y0 + g < a.y1 - g).map((o) => it.s + ' / ' + o.it.s)); };
  const Sy = await load('sheet-says.js'), floor = (els) => { const m = steel(); m.change('new', (tx) => tx.setSheetSetup(Sy.newSetup({}))); return withRc(m, (tx) => els.forEach((e) => tx.addRc(e))); };
  for (const els of [[COL(12000, 7300), COL(2300, 2900)], [BEAM([7400, 5000, 4000], [7400, 8000, 4000]), COL(4600, 8000)]]) { const l = over(floor(els)); ok(!l.length, 'A4: a name keeps off the figures of the grid', l.join('; ')); }
  let seed = 17; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, U = (a, b) => Math.round((a + (b - a) * rnd()) / 100) * 100, bad = [];
  for (let k = 0; k < 24; k++) bad.push(...over(floor(Array.from({ length: 8 }, () => { const x = U(0, 12000), y = U(0, 8000); return rnd() < 0.5 ? COL(x, y) : BEAM([x, y, 4000], rnd() < 0.5 ? [x + 3000, y, 4000] : [x, y + 3000, 4000]); })))); ok(!bad.length, 'nor on random floors', bad.join('; '));
}
// --- what is wholly hidden is said
{
  const roof = (els) => { const m = new Md.Model(Md.emptyState('Inside')); m.change('l', (tx) => tx.setLevels([{ name: 'Roof', z: 4000 }])); return withRc(m, (tx) => els.forEach((e) => tx.addRc(e))); }, said = (m) => conc(drawn(m.state).find((x) => x.id === 'plan:Roof')).filter((it) => it.k === 'text').map((it) => it.s).join(' ');
  const W = { kind: 'wall', a: [-500, 0], b: [6500, 0], z0: 0, z1: 4000, t: 300 }, B = BEAM([0, 0, 4000], [6000, 0, 4000], { w: 200 }), one = said(roof([W, B])), none = said(roof([W])); ok(/not seen here[^.]*Concrete beam 1 +200 x 600/.test(one), 'a beam wholly inside a wall is named in the note', one); ok(!/not seen/.test(none), 'and nothing is said where all is seen', none);
}
// --- every language
for (const lang of ['es-MX', 'es-ES']) { const e = words('en'), w = words(lang); for (const k of Object.keys(e).filter((x) => x.startsWith('bar2.plan.') || x === 'cad.kind.concrete')) ok(w[k] && [...e[k].matchAll(/\{\w+\}/g)].every((q) => w[k].includes(q[0])), lang + ' ' + k); }
console.log(`${pass} ok, ${fail} failed`); process.exit(fail ? 1 : 0);
