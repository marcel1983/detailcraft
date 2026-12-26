#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-tank-open-sheet.mjs — the sheets of the openings of a tank, TK-n.7 (gen-tank-sheet-openings.js): one drawing for those alike with how many there are, a schedule with every one of them, no word over another or off the
 * paper on A3 and A4 in three languages and in inches, what fails told there, the sheet again when a mark or a weld of an opening is another, and no such sheet for a tank without openings. DOM-free.
 *   node bin/test-detailcraft-tank-open-sheet.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = process.env.TANK_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev'), app = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I = await app('i18n.js'), say = (l) => I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, `lang/${l}.json`), 'utf8')), locale: l }); say('en');
const { Model } = await app('model.js'), { build } = await app('build.js'), { markParts } = await app('marks.js'), { putGen } = await app('gen-make.js'), { cleanRec } = await app('gen-kinds.js'), { drawingSet } = await app('drawings.js'), { tankOfSample } = await app('sample-tank.js'), { wordBox } = await app('gen-tank-sheet-kit.js'), { tankPrints, tankAgain } = await app('tank-prints.js'), { winAnsi } = await app('pdf.js'), { cleanDims } = await app('dim-style.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} against ${JSON.stringify(b)}`);
const S0 = tankOfSample(), { chairs, quake, open, ...BARE } = S0, op = (tag, kind, size, z, at, o = {}) => ({ tag, kind, size, z, at, proj: null, pad: 'auto', ...o });
const MANY = { ...BARE, dia: 20000, courses: [8, 7, 6, 6, 6].map((t) => ({ h: 2400, t, mat: 'A36' })), bottom: { ...BARE.bottom, beyond: 120 }, open: { list: [op('M1', 'man', '600', 900, 70, { own: { pt: 4 } }), op('M2', 'man', '600', 900, 205, { own: { pt: 4 } }), op('N1', 'noz', '8', 500, 19, { pad: 'no' }), op('N2', 'noz', '8', 500, 35, { pad: 'no' }), op('N3', 'noz', '2', 300, 100), op('C1', 'cpl', '1', 300, 125), op('C2', 'cpl', '3', 400, 140), op('N4', 'noz', '24', 900, 170), op('M3', 'man', '900', 1200, 250)] } };
const make = (o, more) => { const m = new Model(), rec = cleanRec(o); m.change('x', (tx) => putGen(tx, { rec, tr: I.t })); if (more) more(m); const b = build(m.state); return { m, b, k: markParts(b), rec }; }, sheets = (q, paper = 'A3', dims) => drawingSet(q.m.state, q.b, q.k, { date: '2026-12-26', paper, ...(dims ? { dims } : {}) }).sheets.filter((s) => /^gen:z1:openings/.test(s.id)), words = (s) => s.items.filter((i) => i.k === 'text').map((i) => i.s);
const meet = (a, b) => a.x0 < b.x1 - 0.05 && b.x0 < a.x1 - 0.05 && a.y0 < b.y1 - 0.05 && b.y0 < a.y1 - 0.05;
/** Words over words, and words off the paper. */
function clear(list, name) { for (const s of list) { const T = s.items.filter((i) => i.k === 'text' && i.s).map((i) => ({ s: i.s, b: wordBox(i, -0.1) })); const bad = []; for (const [i, a] of T.entries()) { if (a.b.x0 < 10 || a.b.x1 > s.w - 10 || a.b.y0 < 8 || a.b.y1 > s.h - 8) bad.push(a.s + ' off'); for (const c of T.slice(i + 1)) if (meet(a.b, c.b)) bad.push(a.s + ' / ' + c.s); } eq(bad, [], `${name} ${s.number}: nothing over anything`); } }

console.log('the sample');
{
  const q = make(S0), l = sheets(q), w = l.flatMap(words).join(' | '); eq(l.map((s) => [s.id, s.number]), [['gen:z1:openings', 'TK-1.7']], 'one sheet'); for (const s of ['M1: manhole 600 mm', 'Ø1255', 'Ø623', 'Ø768', 'Ø832', '145', 'telltale Ø6', '28 x Ø23 / Ø768', '28 x Ø19.05 A307', 'Comply']) ok(w.includes(s), 'it has ' + s); clear(l, 'sample');
  const bare = make({ ...S0, open: undefined }); eq(sheets(bare), [], 'no openings, no sheet'); eq(Object.keys(tankPrints({ state: bare.m.state, built: bare.b, marks: bare.k }, bare.m.state.gens[0])), ['general', 'shell', 'bottom', 'anchor'], 'and nothing more to compare');
}
console.log('many of them');
for (const l of ['en', 'es-MX', 'es-ES']) {
  say(l); const q = make(MANY), a3 = sheets(q), a4 = sheets(q, 'A4'), all = a3.flatMap(words); eq(a3.length, 3, l + ': three drawings on each'); clear(a3, l + ' A3'); clear(a4, l + ' A4'); ok(!/gen\.tank|\{\w+\}|undefined|NaN/.test(all.join(' ') + a4.flatMap(words).join(' ')), l + ': every word is there'); eq(all.filter((s) => s.startsWith('M1, M2: ')).length, 1, l + ': two alike are drawn once'); ok(all.includes('M1, M2') && all.some((s) => s.includes(I.t('sheet.gen.tank.nozzles.many', { n: 2 }))), l + ': with how many'); ok(all.some((s) => /1032 mm²/.test(s)), l + ': what is missing is told');
  for (const t of ['N1, N2', 'N3', 'C1', 'C2', 'N4', 'M3']) ok(all.includes(t), l + ': the schedule has ' + t); eq(all.map((s) => winAnsi(s).missing).filter(Boolean), [], l + ': every letter is in the font');
}
say('en');
console.log('inches, and what changes it');
{
  const q = make({ ...MANY, units: 'us' }), l = sheets(q); clear(l, 'US figures');
  const f = sheets(make(MANY), 'ANSI-B', cleanDims({ units: 'ftin' })); ok(f.flatMap(words).some((s) => /24 1\/2|\d\/\d+"/.test(s)), 'in inches: ' + f.flatMap(words).slice(4, 12)); clear(f, 'feet and inches'); clear(sheets(make(MANY), 'A2', cleanDims({ h: 3.5 })), 'large figures');
  const a = make(MANY), b = make(MANY, (m) => m.change('w', (tx) => { tx.updateWeld(m.state.gens[0].made.w['O.M1.wn'][0], { size: 9 }); })), S = (x) => ({ state: x.m.state, built: x.b, marks: x.k }); const again = tankAgain(S(a), S(b), a.m.state.gens[0], b.m.state.gens[0]).map((x) => x[0]); ok(again.includes('openings') && !again.includes('bottom'), 'a weld of an opening that is another: its sheet again: ' + again);
}
console.log(`tank-open-sheet: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
