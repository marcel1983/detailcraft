#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-steel-sheets.mjs: what a steel sheet must not say wrong: every bolt on one sheet and only one, in many models; pieces with other shop bolts have another mark, and an
 * issued mark waits to be told; a piece that lies turned over says so; no false figure beside a leaning end plate; hole sizes as a shop reads them, and the machine's files exact; old
 * projects as they were until told; the file, live sharing, merge, copy for 0.10.   node tests/bin/test-detailcraft-steel-sheets.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { sheetModels } from '../lib/sheet-models.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), text = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8')), I = await load('i18n.js'), EN = text('en'), speak = (l) => I.init({ strings: l === 'en' ? EN : { ...EN, ...text(l) }, locale: l });
speak('en');
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), { markOpts } = await load('mark-rules.js'), B = await load('sheet-bolts.js'), D = await load('drawings.js'), Sh = await load('shop.js'), G = await load('sheet-gen.js'), Ui = await load('sheet-gen-ui.js'), W = await load('bolt-warn.js');
const { textWidth } = await load('pdf.js'), { olderModel } = await load('older-copy.js'), Nc = await load('nc1.js'), { cleanSetup } = await load('sheet-state.js'), { sheetStatus } = await load('issues.js'), { turnedOver } = await load('turned-over.js'), { keptFrom } = await load('kept-marks.js'), Me = await load('cmp-merge.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': ' + JSON.stringify(a) + ' not ' + JSON.stringify(b));
const GEN = { sheetGen: 2 }, on = (m) => { m.change('on', (tx) => tx.setSheetSetup(GEN)); return m; }, look = (m) => { const built = build(m.state), marks = Mk.markParts(built, markOpts(m.state)); return { state: m.state, built, marks, gen: G.sheetGenOn(m.state) }; };
const sheets = (m, x = look(m)) => D.drawingSet(m.state, x.built, x.marks, { date: '2026-12-24', places: true, sections: true }).sheets, shop = (m, x = look(m)) => Sh.shopSet(x.built, x.marks, { state: m.state, date: '2026-12-24', model: 'm' }).sheets;
const words = (s) => s.items.filter((q) => q.k === 'text').map((q) => q.s), asm = (l, mark) => l.filter((s) => s.id === 'assembly:' + mark || s.id.startsWith('assembly:' + mark + ':'));
const fresh = (fn, name = 'x') => { const m = new Md.Model(Md.starterState(name)); if (fn) m.change('made', fn); return m; };

// ---- 1. every bolt on one sheet and only one ----
const golden = await import(pathToFileURL([path.join(ROOT, 'tools/detailcraft-test/golden/models.mjs'), path.join(HERE, '../tools/detailcraft-test/golden/models.mjs')].find((f) => fs.existsSync(f))).href);
const L = Object.assign({}, ...await Promise.all(['profiles.js', 'model.js', 'build.js', 'marks.js', 'sample.js'].map(load))), models = await sheetModels(load);
for (const [name, how] of Object.entries(golden.goldenModels(L, [ROOT, path.join(ROOT, '..')]))) { const m = how.big ? null : how.make(); if (m) models['golden: ' + name] = m; }
ok(Object.keys(models).length > 18, 'many models: ' + Object.keys(models).length);
const LINE = /^\s*(\d+) x (bolt|anchor rod) Ø/; let printed = 0, withBolts = 0, oldWrong = 0;
for (const [name, m] of Object.entries(models)) {
  const x = look(on(m)), of = B.boltsOf(x), e = B.elsewhere(x), seen = new Map(), put = (b) => seen.set(b, (seen.get(b) || 0) + 1);
  for (const r of x.marks.assemblies) for (const id of r.ids) of(id).forEach(put);
  e.stair.forEach(put); e.none.forEach(put);
  ok(seen.size === x.built.bolts.length && [...seen.values()].every((n) => n === 1), name + ': assembly sheets and stair sheets add up to the ' + x.built.bolts.length + ' bolts of the list');
  eq(e.none.length, 0, name + ': no bolt goes through nothing'); if (x.built.bolts.length) withBolts++;
  const c = B.boltCount({ state: m.state, built: x.built, marks: x.marks }); if (c.none || c.twice) oldWrong++;
  // the same from what is printed on them
  const l = sheets(m, x); let sum = 0;
  for (const r of x.marks.assemblies) {
    const g = B.boltGroups(x, r), n = asm(l, r.mark).flatMap(words).map((s) => LINE.exec(s)).filter(Boolean).reduce((a, q) => a + +q[1], 0), want = g.reduce((a, q) => a + q.bolts.length, 0);
    ok(n === want, name + ' ' + r.mark + ': ' + n + ' printed, ' + want + ' it has'); sum += g.reduce((a, q) => a + q.bolts.length * q.ids.length, 0);
  }
  const stair = l.filter((s) => s.kind === 'stair').flatMap(words).map((s) => /^(\d+) bolts and r/.exec(s)).filter(Boolean).reduce((a, q) => a + +q[1], 0); if (e.stair.length) eq(stair, e.stair.length, name + ': the stair\'s own sheet counts its bolts');
  eq(sum + e.stair.length, x.built.bolts.length, name + ': printed in all'); printed += sum;
}
ok(printed > 700 && withBolts > 12, 'bolts counted: ' + printed + ' in ' + withBolts + ' models'); ok(oldWrong >= 4, 'the older way left some out or had them twice in ' + oldWrong + ' models');
{ // the way it was: a shed's on none, two beams on one web twice; the line says so
  const a = Ui.sheetFacts(look((() => { const m = fresh(); m.load(JSON.stringify(G.withoutSheetGen(models.shed.state) ? { ...JSON.parse(models.shed.toJSON()), sheetSetup: undefined } : {})); return m; })())); ok(!a.on && a.none > 100, 'a shed the older way: ' + a.none + ' on no sheet');
  const b = Ui.sheetFacts(look(models['girders, clipangle'])); eq([b.on, b.none, b.twice, b.lost], [true, 0, 0, 0], 'the newer way has nothing to say');
  const c = Ui.sheetFacts(look(on(fresh((tx) => { tx.addMember({ type: 'beam', profile: 'W8x18', start: [0, 0, 0], end: [2000, 0, 0] }); tx.addBolt({ d: 20, length: 50, grade: 'A325', head: [9000, 9000, 0], axis: [0, 0, 1] }); })))); eq(c.lost, 1, 'a bolt that goes through nothing is told, for it is on no sheet');
}

// ---- 2. pieces alike in steel, other bolts ----
const pair = (one, two) => fresh((tx) => [one, two].forEach((q, k) => { const y = 8000 * k, g = tx.addMember({ type: 'beam', profile: 'W21x50', start: [0, y - 2500, 4000], end: [0, y + 2500, 4000], position: 'top' }), b = tx.addMember({ type: 'beam', profile: 'W14x22', start: [0, y, 4000], end: [4000, y, 4000], position: 'top' }); tx.addConnection({ type: 'clipangle', beam: b, end: 'start', column: g, params: q }); }));
const conns = (m) => m.state.connections.map((c) => c.id), beamMarks = (x) => x.state.members.filter((q) => q.profile === 'W14x22').map((q) => x.marks.asmMark.get(q.id));
{
  const same = look(pair({}, {})), other = look(pair({}, { grade: 'A490' })); eq(new Set(beamMarks(same)).size, 1, 'equal beams share a mark'); eq(new Set(beamMarks(other)).size, 2, 'shop bolts of another grade: two marks');
  const parts = other.state.members.filter((q) => q.profile === 'W14x22').map((q) => other.marks.partMark.get(q.id)); eq(new Set(parts).size, 1, 'the steel itself is still one part'); ok(!other.marks.unlike, 'and nothing to warn of');
  const [a, b] = [conns(pair({}, {}))]; ok(a && !b, 'made');
  // issued before the program knew: one mark for both, only a warning, until it is told
  const m = pair({}, { grade: 'A490' }), ids = m.state.members.filter((q) => q.profile === 'W14x22').map((q) => q.id);
  const one = pair({}, {}), kept0 = keptFrom(look(one).marks, []); ok(kept0.some((k) => k.id === 'asm:B1' && k.ids.join() === ids.join()), 'kept as an older program would');
  m.change('i', (tx) => { tx.addIssues([{ sheet: 'assembly:B1', number: 'A-B1', rev: 'A', date: '2026-12-01', hash: '00000000', note: '' }]); tx.keepMarks(kept0); });
  const kept = m.state.keptMarks?.length, x = look(m);
  ok(kept, 'the mark is kept'); eq(new Set(beamMarks(x)).size, 1, 'an issued mark stays on both'); eq(x.marks.unlike?.map((u) => [u.mark, u.classes.length]), [['B1', 2]], 'and it is told');
  const w = W.boltWarnings(x); ok(w.some((q) => q.code === 'bolts.mark' && q.severity === 'warning' && /B1/.test(q.text)), 'as a warning'); ok(w.some((q) => q.code === 'bolts.grades' && /A325/.test(q.text) && /A490/.test(q.text)), 'with the two grades of one diameter');
  const before = m.toJSON(); m.change('own', (tx) => tx.setNumbering({ shopBolts: true })); const y = look(m), now = beamMarks(y); eq(new Set(now).size, 2, 'told: a mark for each'); ok(now[0] === 'B1' && !y.marks.unlike, 'the piece the sheet was drawn from keeps the mark');
  eq(JSON.parse(m.toJSON()).version, 20, 'the file says version 20'); eq(beamMarks(look(new Md.Model(Md.readModel(m.toJSON()).state))), now, 'and keeps it');
  m.undo(); eq(m.toJSON(), before, 'one step back'); eq(m.state.numbering?.shopBolts, undefined, 'and nothing stays');
  // on the sheet, when the marks are one: which bolts go where
  on(m); const s = asm(sheets(m), 'B1').flatMap(words); ok(s.some((q) => /A490/.test(q)) && s.some((q) => /A325/.test(q)), 'the sheet lists both, by place: ' + s.filter((q) => LINE.test(q)));
  ok(W.boltWarnings(same).length === 0, 'one grade: nothing to warn of');
}
const pairOf = (gen) => { const m = new Md.Model(structuredClone(models['girders, clipangle'].state)); m.change('g', (tx) => tx.setSheetSetup({ sheetGen: gen })); return m; };
{ // field bolts never split a mark; the sheet lists them by place
  const x = look(models['girders, clipangle']), r = x.marks.assemblies.find((q) => q.ids.length === 5), s = asm(sheets(models['girders, clipangle'], x), r.mark).flatMap(words);
  ok(s.filter((q) => q.trim() === EN['sheet.loose.others']).length === 1, 'and the group whose site bolts go with the beam across the web says so');
  for (const gen of [2, null]) {   // a small sheet, the newer way and the older: a list without room there goes to a sheet of its own, whole, and the first one says where
    const m = pairOf(gen), y = look(m), l = D.drawingSet(m.state, y.built, y.marks, { date: 'x', places: true, paper: 'A4' }).sheets, own = asm(l, r.mark), all = own.flatMap(words), low = own.flatMap((z) => z.items.filter((i) => i.k === 'text' && i.y < 6));
    ok(!low.length, 'A4, ' + gen + ': nothing under the frame ' + low.map((i) => i.s)); if (gen) eq(own.map((z) => z.number), ['A-' + r.mark, 'A-' + r.mark + ' T'], 'A4, ' + gen + ': a sheet for the bolts'); if (gen) ok(words(own[0]).some((q) => q === 'Loose bolts and rods: see sheet A-' + r.mark + ' T'), 'A4, ' + gen + ': and the assembly\'s sheet says where');
    eq(all.map((q) => LINE.exec(q)).filter(Boolean).reduce((n, q) => n + +q[1], 0), B.boltGroups(y, r).reduce((n, g) => n + g.bolts.length, 0), 'A4, ' + gen + ': every bolt is there');
  }
  ok(r, 'five beams, one mark'); ok(s.includes(EN['sheet.loose.differ']) || s.some((q) => EN['sheet.loose.differ'].startsWith(q.slice(0, 20))), 'it says that they differ'); ok(s.some((q) => /x 50 A325/.test(q)) && s.some((q) => /x 60 A325/.test(q)), 'with both lengths');
}
// ---- 3. turned over ----
{
  const m = models['truss of tees'], x = look(m), l = sheets(m, x), has = (s) => words(s).some((q) => /marked TOP/.test(q)), top = (s) => words(s).some((q) => /^TOP/.test(q)), a = asm(l, x.marks.assemblies[0].mark)[0];
  ok(has(a) && top(a), 'a truss of tees says that it lies the other way up, and where its top is'); ok(!shop(m, x).some((s) => top(s)), 'the drawing of a chord by itself does not: it is welded into the truss');
  { const q = look(models.shed), s = sheets(models.shed, q).find((z) => z.id === 'assembly:BR1'); ok(words(s).some((z) => /^4 of the 8 pieces/.test(z)) && words(s).some((z) => /TOP in 4 of 8/.test(z)), 'crossed braces: in half of them the angle has its other leg up, and it is told'); }
  for (const n of ['girders, sheartab', 'sloped beams', 'sample', 'brace']) { const q = look(models[n]); ok(!sheets(models[n], q).some((s) => s.kind === 'assembly' && has(s)) && !shop(models[n], q).some(has), n + ': nothing is turned over'); }
  const beam = (rotation, camber) => fresh((tx) => tx.addMember({ type: 'beam', profile: 'WT6x20', start: [0, 0, 3000], end: [6000, 0, 3000], rotation, ...(camber ? { camber } : {}) })), over = (q) => { const z = look(q); return turnedOver(z, z.marks.parts[0].ids, { alone: true }); };
  ok(!over(beam(0)) && over(beam(180))?.n === 1, 'a tee turned half round'); const tube = fresh((tx) => tx.addMember({ type: 'beam', profile: 'HSS6x4x1/4', start: [0, 0, 0], end: [3000, 0, 0], rotation: 180 })); ok(!over(tube), 'a tube is the same either way up');
}
// ---- 4. a leaning end plate ----
{
  const m = models['sloped beams'], x = look(m), l = sheets(m, x);
  for (const r of x.marks.assemblies.filter((q) => q.kind === 'beam' || /^B/.test(q.mark))) {
    const s = asm(l, r.mark), dims = s.flatMap((q) => q.items.filter((i) => i.k === 'text').map((i) => i.s)), plate = x.built.parts.find((p) => x.marks.asmOf.get(p.id) === r.ids[0] && p.profile.kind === 'PL');
    ok(dims.includes('75'), r.mark + ': the true spacing is there'); ok(!dims.some((q) => /^(72|73|74|71|70)$/.test(q)), r.mark + ': no spacing shorter than it is (' + dims.filter((q) => /^7\d$/.test(q)) + ')');
    ok(dims.some((q) => /leans/.test(q)), r.mark + ': it says where to take them'); ok(plate && dims.includes(String(Math.round(plate.length))), r.mark + ': the plate has its true height');
  }
  const joints = models['joint frame'], y = look(joints); ok(sheets(joints, y).length > 20, 'the frame of all joints is drawn');
}
// ---- 5. sizes as a shop reads them, exact for the machine; nothing out of the frame in the three languages ----
{
  const m = models['bolts by hand'], x = look(m), part = x.built.parts.find((p) => p.holes?.length), all = [...sheets(m, x), ...shop(m, x)].flatMap(words);
  ok(all.some((q) => /Ø20\.6(?!\d)/.test(q)) && !all.some((q) => /20\.63/.test(q)), 'a hole of 20.6375 is Ø20.6 on the sheets'); ok(part.holes.every((h) => h.d === 20.6375), 'the model has it as it was typed');
  if (Nc.writeNc1) { const r = Nc.writeNc1(part, { project: 'x', drawing: '', phase: '1', mark: 'b1', quantity: 1 }); ok(/20\.64/.test(r.text || r), 'the machine\'s file has the hundredth'); }
  for (const lang of ['en', 'es-MX', 'es-ES']) { speak(lang); for (const [name, q] of Object.entries(models)) { if (/^golden: (fixture|example)/.test(name) || (lang === 'es-ES' && /^golden/.test(name))) continue; const z = look(q), out = [...sheets(q, z).filter((s) => s.kind === 'assembly'), ...shop(q, z)].flatMap((s) => { const W0 = s.w || s.width; return s.items.filter((i) => i.k === 'text' && !i.rot).filter((i) => { const w = textWidth(i.s, i.h, i.bold), x0 = i.align === 'center' ? i.x - w / 2 : i.align === 'right' ? i.x - w : i.x; return x0 < 0 || x0 + w > W0 - 9; }).map((i) => s.number + ' "' + i.s.slice(0, 60) + '"'); }); ok(!out.length, lang + ' ' + name + ': text out of the frame ' + out.slice(0, 3)); } }
  speak('en');
}
// ---- 6. old projects as they were; the file, sharing, copy ----
{
  const m = pair({}, {}), plain = m.toJSON(), v = JSON.parse(plain).version; ok(v < 20, 'a model without it is written as before (' + v + ')'); const x = look(m), hash = (l) => l.map((s) => s.id + s.hash).join();
  const was = sheets(m, x); m.change('i', (tx) => tx.addIssues([{ sheet: 'assembly:' + beamMarks(x)[0], number: 'A-' + beamMarks(x)[0], rev: 'A', date: '2026-12-01', hash: was.find((s) => s.id === 'assembly:' + beamMarks(x)[0]).hash, note: '' }]));
  ok(!sheetStatus(sheets(m), m.state.issues).get('assembly:' + beamMarks(x)[0]).changed, 'an issued sheet stays as it was');
  const t = models['truss of tees']; eq(JSON.parse(t.toJSON()).version, 20, 'with it the file is version 20'); const back = new Md.Model(Md.readModel(t.toJSON()).state); eq(back.state.sheetSetup, t.state.sheetSetup, 'read back'); eq(hash(sheets(back)), hash(sheets(t)), 'the same sheets');
  const old = olderModel(t, look(t)); ok(old.written && !G.usesSheetGen(old.model.state), 'the copy for 0.10 has none of it'); ok(JSON.parse(old.model.toJSON()).version < 20, 'nor its version');
  t.undo(); ok(!G.usesSheetGen(t.state), 'one step back'); t.redo();
  for (const bad of [4, '2', '3', true, null, -1, {}, 1]) ok(!cleanSetup({ sheetGen: bad })?.sheetGen, 'sheetGen ' + JSON.stringify(bad) + ' is not taken'); const bad = JSON.parse(t.toJSON()); bad.numbering = { ...bad.numbering, shopBolts: 'yes' }; ok(!Md.readModel(JSON.stringify(bad)).state.numbering.shopBolts, 'nor a word for yes');
  const draw = (kind, state, marks) => (kind === 'shop' ? Sh.shopSet(x.built, marks, { state, date: '2026-12-24', model: 'm' }) : D.drawingSet(state, x.built, marks, { date: '2026-12-24', places: true, sections: true })).sheets;
  const next = { ...m.state, sheetSetup: cleanSetup(GEN) }; eq(Ui.wouldChange(m.state, m.state, draw, x.marks), [], 'nothing changes by itself'); ok(Array.isArray(Ui.wouldChange(m.state, next, draw, x.marks)), 'what would change is told');
}
{ // live sharing
  const Lv = await load('live.js'), a = pair({}, {}), b = new Md.Model(structuredClone(a.state)), was = structuredClone(a.state); ok(Lv.SCHEMA >= 17, 'a program that does not know it is not let in'); a.change('two', (tx) => { tx.setSheetSetup(GEN); tx.setNumbering({ shopBolts: true }); });
  Lv.putSteps(b.state, Lv.stepsBetween(was, a.state)); eq([b.state.sheetSetup, b.state.numbering], [a.state.sheetSetup, a.state.numbering], 'the other window has it');
}
ok(Me?.merge3, 'the merge is looked at');
if (Me?.merge3) { const base = pair({}, {}), a = structuredClone(base.state), b = structuredClone(base.state); a.sheetSetup = cleanSetup(GEN); b.numbering = { ...b.numbering, shopBolts: true }; const r = Me.merge3(base.state, a, b); ok(G.sheetGenOn(r.state || r.model?.state) && (r.state || r.model?.state).numbering?.shopBolts === true, 'two people\'s choices are merged'); }

console.log('detailcraft steel sheets: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
