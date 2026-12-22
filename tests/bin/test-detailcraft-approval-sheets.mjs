#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-approval-sheets.mjs — approval sheets: the plans and elevations with sections instead of marks.
 *
 *   node bin/test-detailcraft-approval-sheets.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { sampleModel } = await load('sample.js'), { build } = await load('build.js'), { markParts, markFootings } = await load('marks.js');
const { drawingSet, partPrints } = await load('drawings.js'), T = await load('project-template.js');
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); } };

const { state } = sampleModel(), built = build(state);
const marksOf = (scheme) => { const k = markParts(built, { scheme }); k.footingMark = markFootings(state.footings); return k; };
const marks = marksOf(null), set = (o, k = marks) => drawingSet(state, built, k, { date: '2026-12-21', ...o });
const was = set({}), now = set({ approval: true }), ap = now.sheets.filter((s) => s.kind === 'approval'), ga = now.sheets.filter((s) => s.kind === 'plan' || s.kind === 'elevation');
const texts = (s) => s.items.filter((i) => i.k === 'text').map((i) => i.s);

ok(!was.sheets.some((s) => s.kind === 'approval'), 'none unless asked for');
ok(ap.length > 0 && ap.length === ga.length, 'one for each plan and elevation', ap.length + ' / ' + ga.length);
ok(ap.map((s) => s.number).join() === ap.map((s, i) => 'AP-' + String(i + 1).padStart(2, '0')).join(), 'numbered AP-01 on', ap.map((s) => s.number).join());
ok(now.sheets.filter((s) => s.kind !== 'approval').map((s) => s.id + s.number + s.hash).join() === was.sheets.map((s) => s.id + s.number + s.hash).join(), 'every other sheet keeps its number and content');
ok(new Set(now.sheets.map((s) => s.id)).size === now.sheets.length && now.gaCount === was.gaCount, 'each sheet has its own id');
const members = [...new Set(built.parts.filter((p) => marks.asmOf.get(p.id) === p.id).map((p) => p.profileName))], tags = [...new Set(marks.asmMark.values())];
const bare = (s) => texts(s).filter((x) => members.includes(x)), marked = (s) => texts(s).filter((x) => tags.some((m) => x === m || members.some((p) => x === m + ' ' + p)));
ok(ap.every((s, i) => bare(s).length === marked(ga[i]).length && bare(s).length > 0), 'a section for every member marked on the other sheet');
ok(ap.every((s) => marked(s).length === 0), 'and no assembly mark', ap.flatMap(marked).join());
ok(ap.every((s) => /^Approval: /.test(s.title) && texts(s).includes('Approval')), 'the title block says approval');
ok(texts(ap[0]).some((x) => /Labels are the sections/.test(x)) && !texts(ap[0]).some((x) => /Marks are assembly/.test(x)), 'the plan\'s note says what the labels are');
{
  const other = marksOf({ asm: { beam: 'V-', column: 'C-' }, pad: 2 }), re = set({ approval: true }, other).sheets.filter((s) => s.kind === 'approval');
  ok(re.map((s) => s.hash).join() === ap.map((s) => s.hash).join(), 'new marks do not change an approval sheet');
  const a = partPrints(built, marks), b = partPrints(built, other), id = 'part:' + built.parts.find((p) => p.type === 'beam').id;
  ok(a.approval.get(id) === b.approval.get(id) && a.ga.get(id) !== b.ga.get(id), 'nor put a revision cloud on it');
}
ok(!set({}).sheets.some((s) => s.kind === 'approval') && set({}).sheets.every((s, i) => s.hash === was.sheets[i].hash), 'the choice does not stay on for the next set');
ok(T.builtinTemplate('latam-steel-building').settings.approval === true && T.builtinTemplate('default').settings.approval === false, 'a template can ask for them');
ok(!('approval' in T.cleanTemplate({ format: T.TEMPLATE_FORMAT, version: 1, settings: { approval: 'yes' } }).settings), 'only true or false is read');
console.log(`approval sheets: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
