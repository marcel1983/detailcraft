#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-project-template.mjs — project templates and the mark numbering scheme, DOM-free.
 *
 *   node bin/test-detailcraft-project-template.mjs
 *
 * On the sample frame: a scheme changes only the text of the marks (same parts under each mark, PL-01, C-01 …);
 * templates read from a file keep only known keys and plain values; a saved template reads back the same; the model
 * reads and writes numbering.scheme.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { sampleModel } = await load('sample.js'), { build } = await load('build.js'), { markParts } = await load('marks.js');
const { Model } = await load('model.js'), T = await load('project-template.js');
let ok = 0, bad = 0; const t = (c, n) => { if (c) ok++; else { bad++; console.log('  FAIL ' + n); } };
const m0 = sampleModel(); const state = m0.state || m0; const built = build(state);
const a = markParts(built), lt = T.builtinTemplate('latam-steel-building'), b = markParts(built, { scheme: lt.numbering.scheme });
const pa = [...new Set(a.partMark.values())], pb = [...new Set(b.partMark.values())];
t(pa.length === pb.length, 'same number of part marks');
t([...a.partMark.keys()].every((id) => { const x = [...a.partMark].filter(([, m]) => m === a.partMark.get(id)).map(([k]) => k).sort().join(), y = [...b.partMark].filter(([, m]) => m === b.partMark.get(id)).map(([k]) => k).sort().join(); return x === y; }), 'same parts grouped under each mark');
t(pb.filter((m) => /^p/i.test(pa[pb.indexOf(m)] || '')).length === 0 || pb.some((m) => /^PL-\d\d$/.test(m)), 'plates numbered PL-nn');
t([...new Set(b.asmMark.values())].every((m) => /^(C|V|AR|ZE|PS|A|BA|ES)-\d{2}$/.test(m)), 'assemblies with prefix and two digits');
// templates read from a file
{
  const D = T.builtinTemplate('default').settings, Mo = await load('model.js');
  t(lt.settings.hss === 'B' && D.hss === 'C' && ['A500 Gr B', 'A500 Gr C'].every((x) => Mo.MATERIALS.includes(x)), 'the HSS grade of new members, from the list of materials');
}
t(T.cleanTemplate({ format: 'x' }) === null, 'a file of another format is refused');
t(T.cleanTemplate({ format: T.TEMPLATE_FORMAT, version: 9 }) === null, 'a newer version is refused');
const c = T.cleanTemplate({ format: T.TEMPLATE_FORMAT, version: 1, name: 'My\noffice', settings: { paper: 'A1', evil: 'x', dims: { style: 'both', h: 2.5, raro: 1, units: { a: 1 } }, nest: { stock: [6000, 'x'] } }, numbering: { scheme: { part: { plate: 'PL-', beam: '<b>' }, pad: 9 } } });
t(c && c.settings.paper === 'A1' && !('evil' in c.settings) && !('raro' in c.settings.dims) && !('units' in c.settings.dims) && !c.settings.nest?.stock, 'only known keys with plain values are read');
t(c.numbering.scheme.part.plate === 'PL-' && !c.numbering.scheme.part.beam && c.numbering.scheme.pad === 0, 'the numbering scheme is cleaned');
t(c.name === 'My office', 'the name is cleaned');
const back = T.cleanTemplate(JSON.parse(JSON.stringify(T.templateOf({ ...lt.settings, offset: [1, 2, 3] }, lt.numbering, 'x'))));
t(back && !('offset' in back.settings) && JSON.stringify(back.numbering) === JSON.stringify(lt.numbering), 'a saved template reads back the same');
const w = T.settingsWith({ paper: 'A3', dims: { h: 2.2, holes: false }, nest: { kerf: 3 } }, lt);
t(w.paper === 'A1' && w.dims.h === 2.5 && w.nest.kerf === 5 && w.nest.stockBy === 'W*: 12000', 'template settings go on top of the user settings');
// the model keeps the scheme
const M = new Model(); M.load(JSON.stringify({ ...state, numbering: { perPhase: false, scheme: lt.numbering.scheme } }));
t(M.state.numbering.perPhase === false && M.state.numbering.scheme?.part?.plate === 'PL-', 'the model reads the scheme');
const j = JSON.parse(M.toJSON ? M.toJSON() : JSON.stringify(M.state)); t(j.numbering?.scheme?.pad === 2, 'the model writes the scheme');
console.log(`project templates: ${ok} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
