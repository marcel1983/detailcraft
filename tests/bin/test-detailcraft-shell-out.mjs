#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-shell-out.mjs: what leaves the program of rolled, conical and twisted plates: the part sheet with its flat pattern, the assembly sheet, the cutting file
 * and the machine file, the cut list, IFC and STEP measured by another reader, in English and Spanish.   node tests/bin/test-detailcraft-shell-out.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), words = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8'));
const I = await load('i18n.js'); I.init({ strings: words('en') });
const { Model } = await load('model.js'), { build } = await load('build.js'), { markParts, boltList } = await load('marks.js'), { shopSet } = await load('shop.js'), { drawingSet } = await load('drawings.js'), { putGen } = await load('gen-make.js');
const { ncRefusal, writeNc1, readNc1 } = await load('nc1.js'), { cutFiles } = await load('cutfile.js'), { plateCutTable } = await load('nest.js'), { writeIfc } = await load('ifc.js'), { writeStep } = await load('step-write.js'), { bomTables } = await load('schedule.js').catch(() => ({})), { layoutOf } = await load('shell-flat.js'), { loopArea } = await load('plate.js');
const { readSolids } = await import('../lib/step-check.mjs'), { SHELLS, shellModel } = await import('../lib/shell-models.mjs');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, `${m}: ${a} against ${b}`);
const NAMES = Object.keys(SHELLS), { m, ids } = shellModel(Model), b = build(m.state), mk = markParts(b), of = (k) => b.parts.find((p) => p.member === ids[k]), mark = (k) => mk.partMark.get(of(k).id);
const all = (s) => s.items.filter((i) => i.k === 'text').map((i) => i.s).join(' | '), inside = (s) => s.items.every((i) => (i.k === 'path' ? i.pts : i.k === 'text' ? [[i.x, i.y]] : [i.c || [i.x, i.y]]).every((p) => p.every(Number.isFinite) && p[0] >= 0 && p[1] >= 0 && p[0] <= s.w && p[1] <= s.h));

// ---- the part sheet ----
const shop = (l) => { I.init({ strings: words(l), locale: l }); const r = shopSet(b, mk, { state: m.state, model: 'made up', date: '2026-01-01' }).sheets; I.init({ strings: words('en'), locale: 'en' }); return r; };
{
  const en = shop('en'), es = shop('es-MX'), sheet = (l, k) => l.find((s) => s.id === 'shop:' + mark(k)); ok(NAMES.every((k) => sheet(en, k) && sheet(es, k)), 'every piece has its sheet');
  for (const k of NAMES) for (const [l, s] of [['en', sheet(en, k)], ['es-MX', sheet(es, k)]]) { ok(inside(s), `${k} (${l}): nothing off the paper`); ok(!/shell\.|\{[a-z]+\}|undefined|NaN/.test(all(s)), `${k} (${l}): no word is missing`); }
  for (const k of NAMES) { const w = all(sheet(en, k)); ok(/Flat pattern/.test(w) && /Formed/.test(w), k + ': the pattern and the formed shape'); ok(/Not checked/.test(w), k + ': and what was not checked'); ok(layoutOf(of(k).shell).rows.every((r) => w.includes(String(Math.round(r.len * 10) / 10))), k + ': the length of every line of the table'); }
  ok(/within 0\.0\d* mm/.test(all(sheet(en, 'whole'))) && /compass/.test(all(sheet(en, 'whole'))), 'a cone: how exact, and how to lay it out with a compass'); ok(/approximate/i.test(all(sheet(en, 'twist'))) && /stretch/.test(all(sheet(en, 'twist'))) && !/compass/.test(all(sheet(en, 'twist'))), 'a twisted strip: approximate, and by how much');
}
// ---- the cutting file: one closed outline, its area that of the pattern ----
const dxf = (data) => { const l = data.split(/\r?\n/), out = []; let q = null; for (let i = 0; i + 1 < l.length; i += 2) { const c = Number(l[i]), v = l[i + 1].trim(); if (c === 0) { if (v === 'VERTEX' && q?.poly) { q.poly.push([0, 0, 0]); q.at = 'v'; } else if (v === 'SEQEND') q = null; else { q = { type: v, ...(v === 'POLYLINE' || v === 'LWPOLYLINE' ? { poly: [] } : {}) }; out.push(q); } } else if (q) { if (c === 8 && q.at !== 'v') q.layer = v; else if (c === 1) q.text = v; else if (c === 70 && q.at !== 'v') q.closed = Number(v) & 1; else if (c === 10) { if (q.type === 'LWPOLYLINE') q.poly.push([Number(v), 0, 0]); else if (q.at === 'v') q.poly[q.poly.length - 1][0] = Number(v); else q.x = Number(v); } else if (c === 20) { if (q.poly?.length) q.poly[q.poly.length - 1][1] = Number(v); else q.y = Number(v); } else if (c === 42 && q.poly?.length) q.poly[q.poly.length - 1][2] = Number(v); else if (c === 40) q.r = Number(v); } } return out; };
{
  const files = cutFiles(b, mk); for (const k of NAMES) {
    const f = files.find((q) => q.name.startsWith(mark(k) + ' ')), E = f && dxf(f.data), cuts = E?.filter((e) => /CUT|OUTLINE|CONTOUR/i.test(e.layer || '') && e.poly?.length), v = of(k).shell; ok(cuts?.length > 0, k + ': a cutting file with an outline'); if (!cuts?.length) continue;
    const areas = cuts.map((e) => Math.abs(loopArea(e.poly.map((p) => (p[2] ? p : p.slice(0, 2)))))).sort((x, y) => y - x); near(areas[0] - v.ops.reduce((s, o) => s + Math.abs(loopArea(o.loop)), 0), v.area, v.area * 1e-5 + 1, k + ': as large as the pattern'); ok(E.some((e) => e.layer === 'FORMING' && e.type !== 'TEXT'), k + ': with the lines to form it on a layer of their own');
    ok(E.some((e) => /FORM|ROLL|TWIST/.test(e.text || '')), k + ': and a word that it is formed after'); ok((v.err === null) === E.some((e) => /APPROXIMATE/.test(e.text || '')), k + ': an approximate pattern says so');
  }
}
// ---- the machine file: a flat plate when the pattern is exact, none when it is not ----
for (const k of NAMES) {
  const p = of(k), v = p.shell, no = ncRefusal(p); ok(!!no === (v.err === null), k + ': ' + (v.err === null ? 'refused' : 'written')); if (no) { ok(/approximate/.test(no) && /DXF/.test(no), k + ': with the reason and what to do'); continue; }
  const t = writeNc1(p, { order: '1', mark: mark(k), count: 1, phase: '1' }), r = readNc1(t); near(Number(r.header.length), v.L, 0.06, k + ': its length'); ok(/AFTER CUTTING/.test(t), k + ': and a note that it is formed after cutting');
  const box = t.split(/^AK/m)[1]?.split(/^(?:[A-Z]{2})\s*$/m)[0].split('\n').map((q) => /^\s*[a-z]?\s*(-?[\d.]+)[a-z]?\s+(-?[\d.]+)/.exec(q)).filter(Boolean).map((q) => [Number(q[1]), Number(q[2])]); ok(box?.length > 3 && Math.abs(Math.max(...box.map((q) => q[0])) - v.L) < 0.1 && Math.abs(Math.max(...box.map((q) => q[1])) - v.w) < 1, k + ': an outline as long and wide as the pattern');
}
// ---- lists ----
{
  const T = plateCutTable(b, mk).map((r) => r.join(' | ')); for (const k of NAMES) { const row = T.find((r) => r.startsWith(mark(k) + ' |')); ok(row && row.includes(String(Math.round(of(k).shell.L))) && /formed/i.test(row), k + ': in the cut list by its pattern, formed after'); }
  const w = mk.parts.reduce((s, r) => s + r.unitWeight * r.count, 0); near(w, NAMES.reduce((s, k) => s + of(k).shell.area * of(k).shell.t * 7.85e-6, 0), w * 2e-3, 'the weight of the list');
}
// ---- files for other programs, measured by another reader ----
{
  const r = readSolids(new TextDecoder().decode(writeStep(b, mk).data)); ok(r.solids.length === NAMES.length && r.solids.every((s) => !s.bad.length), 'STEP: every solid closed: ' + r.solids.flatMap((s) => s.bad).slice(0, 2)); const V = r.solids.map((s) => s.volume).sort((x, y) => x - y), Q = NAMES.map((k) => of(k).shell).map((v) => v.area * v.t).sort((x, y) => x - y); V.forEach((v, i) => near(v / Q[i], 1, 0.012, 'STEP: volume of solid ' + (i + 1)));
  const ifc = writeIfc(m.state, b, mk, boltList(b.bolts)); ok(!/[(,]-?(NaN|undefined)/.test(ifc) && (ifc.match(/=IFCPLATE\(/g) || []).length >= NAMES.length && /IFCFACETEDBREP|IFCPOLYGONALFACESET|IFCTRIANGULATEDFACESET|IFCADVANCEDBREP/.test(ifc), 'IFC: every plate, with its formed shape');
}
// ---- the assembly of a whole reducer, with its welds ----
{
  const M = new Model(); M.change('g', (tx) => putGen(tx, { rec: { kind: 'shell', shape: 'cone', d0: 2400, d1: 1800, h: 1500, noz: '90 700 HSS8.625x0.322 150' }, tr: I.t })); const B = build(M.state), K = markParts(B); ok(K.assemblies.length === 1 && B.welds.some((w) => w.kind === 'cjp') && B.welds.some((w) => w.kind === 'fillet'), 'one assembly: seams with full penetration, the pipe with a fillet');
  const D = drawingSet(M.state, B, K, { date: '2026-01-01' }), a = D.sheets.find((s) => s.kind === 'assembly'), w = all(a); ok(a && inside(a), 'its sheet, within the paper'); ok(/CJP/.test(w) && a.marks.some((q) => q.kind === 'weld') && !/shell\.|undefined|NaN/.test(w), 'with its weld symbols'); ok(K.parts.every((r) => w.includes(r.mark)), 'and every piece by its mark');
  const s = shopSet(B, K, { state: M.state, model: 'x', date: '2026-01-01' }).sheets.filter((q) => K.parts.some((r) => q.id === 'shop:' + r.mark && B.byId.get(r.ids[0]).shell)); ok(s.length > 0 && s.every((q) => /60°/.test(all(q)) && /bevel 30°/i.test(all(q))), 'the seams beveled 30° each: 60° in the symbol');
}
console.log(`shell-out: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
