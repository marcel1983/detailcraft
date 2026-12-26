#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-finish-words.mjs: what a finish written by hand says of zinc (finish-words.js), and what the notes on paint make of it (paint-notes.js), in the three languages.
 *   node tests/bin/test-detailcraft-finish-words.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), text = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8')), I = await load('i18n.js'), EN = text('en'), speak = (l) => I.init({ strings: l === 'en' ? EN : { ...EN, ...text(l) }, locale: l });
let bad = 0, n = 0; const ok = (c, what) => { n++; if (!c) { bad++; console.log('FAIL ' + what); } };
speak('en');
const { zincOf } = await load('finish-words.js');
// text: is it galvanized, does it say of any finish
for (const [s, zinc, coat] of [
  ['Hot-dip galvanized', true, true], ['GALV.', true, true], ['Galvanizado en caliente', true, true], ['Galvanizada', true, true], ['Galvanised to ISO 1461', true, true], ['Electrogalvanizado', true, true],
  ['Galvanized, no paint', true, true], ['Galvanized - no paint', true, true], ['No paint, galvanized', true, true], ['Sin pintura, galvanizado', true, true], ['Galvanizado sin pintar', true, true], ['Galvanizado, no pintar', true, true], ['No pintar: galvanizar', true, true], ['Paint no. 3 over galvanized', true, true], ['Not painted but galvanized', true, true], ['Galvanized no. 2', true, true],
  ['Sin pintar. Galvanizar', true, true], ['Not galvanized inside, galvanized outside', true, true], ['Galvanizado y no pintado', true, true],
  ['Not galvanized', false, false], ['not galvanized', false, false], ['No galvanizar', false, false], ['NO GALVANIZAR', false, false], ['Sin galvanizar', false, false], ['Sin galvanizado', false, false], ['Do not galvanize', false, false], ["Don't galvanize", false, false], ['Non-galvanized', false, false], ['Nongalvanized', false, false], ['Ungalvanized', false, false],
  ['Not to be galvanized', false, false], ['Not hot-dip galvanized', false, false], ['No hot dip galvanizing', false, false], ['Without galvanizing', false, false], ['Without any galvanizing', false, false], ['No se galvaniza', false, false], ['No debe galvanizarse', false, false], ['No va galvanizado', false, false], ['No lleva galvanizado', false, false], ['No requiere galvanizado en caliente', false, true], ['Galvanizado: no', false, false], ['Galvanized (no)', false, false], ['Galvanizado = NO', false, false], ['Galvanizing not required', false, false], ['Galvanizado no requerido', false, false], ['NO GALV.', false, false],
  ['Primer, not galvanized', false, true], ['Primario gris, sin galvanizar', false, true], ['No galvanizar, primario gris', false, true], ['Pintura epóxica (no galvanizar)', false, true], ['No paint or galvanizing', false, false], ['Sin pintura ni galvanizado', false, true], ['Sin pintura o galvanizado', false, false], ['Galvanizado: no, pintado', false, true],
  ['Shop primer', false, true], ['', false, false], [undefined, false, false],
]) { const z = zincOf(s); ok(z.zinc === zinc, `“${s}”: galvanized ${z.zinc}`); if (!/^No requiere|^Sin pintura ni/.test(s)) ok(z.coat === coat, `“${s}”: coated ${z.coat}`); }
// a text from outside, long and odd, is read at once
{ const t0 = Date.now(); for (const s of ['no '.repeat(20000), 'no a '.repeat(8000) + 'galv', 'no-'.repeat(20000) + 'galv', 'galv '.repeat(20000), 'a'.repeat(60000) + 'galv', 'sin '.repeat(9000) + 'x', '-'.repeat(60000), 'hot '.repeat(20000)]) zincOf(s.slice(0, 500)); ok(Date.now() - t0 < 300, 'long texts take ' + (Date.now() - t0) + ' ms'); }

// on the sheets: a slip-critical joint
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), { markOpts } = await load('mark-rules.js'), P = await load('paint-notes.js');
const m = new Md.Model(Md.starterState('f'));
m.change('made', (tx) => { const c = tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 6000] }), b = tx.addMember({ type: 'beam', profile: 'W16x36', start: [0, 0, 4000], end: [5000, 0, 4000], position: 'middle' }); tx.addConnection({ type: 'endplate', beam: b, end: 'start', column: c, params: { shTight: 3 } }); tx.setSheetSetup({ sheetGen: 2, says: ['paint'] }); });
const notes = (finish) => { m.change('f', (tx) => { for (const q of tx.s.members) q.finish = finish; }); const built = build(m.state), marks = Mk.markParts(built, markOpts(m.state)), l = marks.assemblies.flatMap((r) => P.paintNotes({ state: m.state, built, marks }, r)); m.undo(); return l.join(' '); };
for (const l of ['en', 'es-MX', 'es-ES']) {
  speak(l); const zinc = I.t('sheet.paint.slip-zinc', { finish: '#', where: '#' }).split('#')[1].slice(0, 25), bare = I.t('sheet.paint.if');
  ok(notes('Hot-dip galvanized').includes(zinc), l + ': galvanized is said');
  for (const s of ['No galvanizar', 'Sin galvanizar', 'not galvanized']) { const g = notes(s); ok(g && !g.includes(zinc) && g.includes(bare), `${l}, “${s}”: ${g}`); }
  const g = notes('Primario gris, sin galvanizar'); ok(g && !g.includes(zinc) && !g.includes(bare), l + ', primer: ' + g);
}
console.log(`${n - bad} of ${n} right`); process.exit(bad ? 1 : 0);
