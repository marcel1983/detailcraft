#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-title-block.mjs — title block templates: fields, logo, sizes, the DXF import and what stays private. All data made up.
 *
 *   node bin/test-detailcraft-title-block.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const B = await load('title-block.js'), X = await load('title-dxf.js'), Pdf = await load('pdf.js'), Dw = await load('drawings.js'), Sh = await load('shop.js'), Out = await load('dwgout.js'), T = await load('project-template.js');
const { sampleModel } = await load('sample.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), Pa = await load('paper.js');
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); } };
const LOGO = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA0JCgsKCA0LCgsODg0PEyAVExISEyccHhcgLikxMC4pLSwzOko+MzZGNywtQFdBRkxOUlNSMj5aYVpQYEpRUk//2wBDAQ4ODhMREyYVFSZPNS01T09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT0//wAARCAAIABgDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDoNc/4TL+15/7I/wCPL5fL/wBT/dGfvc9c1Q/4uH/n7PRRWyrWVuVfcQ4X6sv6H/wmX9rwf2v/AMeXzeZ/qf7px93nriiiionLmd7WKirH/9k=';
const m = sampleModel(), b = build(m.state), k = markParts(b), logo = B.cleanLogo(LOGO);
const fields = { project: 'Example hall', client: 'Example client', location: 'Example town', drawn: 'AB', projectNo: 'P-001' };
const office = (block, o = {}) => ({ block: B.builtinBlock(block) || block, company: 'Example Steel', logo, fields, ...o });
const texts = (s) => s.items.filter((i) => i.k === 'text').map((i) => i.s), has = (s, w) => texts(s).some((x) => x.includes(w));
const setOf = (o) => Dw.drawingSet(m.state, b, k, { date: '2026-12-22', paper: 'A1', sections: true, layout: 'stacked', ...o });
const box = (i) => { const w = Pdf.textWidth(i.s, i.h, i.bold), d = i.align === 'center' ? -w / 2 : i.align === 'right' ? -w : 0; return i.rot ? [i.x - 0.75 * i.h, i.y + d, i.x, i.y + d + w] : [i.x + d, i.y, i.x + d + w, i.y + 0.72 * i.h]; };
const over = (s) => { const q = s.items.filter((i) => i.k === 'text').map((i) => [box(i), i.s]), hit = []; q.forEach(([p, a], i) => q.slice(i + 1).forEach(([r, c]) => { if (Math.min(p[2], r[2]) - Math.max(p[0], r[0]) > 0.3 && Math.min(p[3], r[3]) - Math.max(p[1], r[1]) > 0.3) hit.push(a + ' / ' + c); })); return hit; };

{   // templates
  for (const id of B.BUILTIN_BLOCKS) { const t = B.builtinBlock(id); ok(t && JSON.stringify(B.cleanBlock(JSON.parse(JSON.stringify(t)))) === JSON.stringify(t), id + ' reads back as saved'); ok(['drawing', 'scale', 'sheet', 'date', 'rev', 'project', 'client'].every((f) => B.fieldsOf(t).includes(f)), id + ' has the usual fields'); }
  const base = { format: B.BLOCK_FORMAT, version: 1, id: 'x', name: 'X', w: 100, h: 30 };
  ok(B.cleanBlock({ ...base, items: [], version: 9 }) === null && B.cleanBlock({ ...base, w: 5, items: [] }) === null && B.cleanBlock({}) === null, 'other files, newer versions and bad sizes are refused');
  const t = B.cleanBlock({ ...base, evil: 1, items: [{ k: 'text', x: 1, y: 1, h: 3, s: 'A {client} {contract}', was: 'Private name', tag: 'q' }, { k: 'image', data: LOGO }, { k: 'line', pts: [[0, 0], ['x', 1]] }], labels: { contract: 'Contract', '<b>': 'x' } });
  ok(!JSON.stringify(t).includes('Private') && !('evil' in t) && t.items.length === 1 && Object.keys(t.labels).join() === 'contract', 'only the known keys stay: not what a DXF said, nor pictures');
  ok(B.typedFields(t).join() === 'client,contract' && B.fieldLabel('contract', t) === 'Contract', 'a field of the user\'s own');
  ok(B.fillText('{client}: {none}!', { client: 'C {project}' }) === 'C {project}: !', 'a value is not read as fields');
  const f = B.fitText('A rather long name of a project that has to fit', 3, 30); ok(Pdf.textWidth(f.lines[0], f.h) <= 30 && f.lines[0].endsWith('…'), 'a long value stays in its room');
}
{   // the logo and the data
  ok(logo && logo.w === 24 && logo.h === 8, 'the size of the logo'); ok(!B.cleanLogo('data:image/svg+xml;base64,AAAA') && !B.cleanLogo('https://example.com/x.jpg') && !B.cleanLogo('data:image/jpeg;base64,AAAA'), 'only a JPEG held in the data');
  const o = B.cleanOffice({ format: B.OFFICE_FORMAT, version: 1, company: 'Example', logo: { data: LOGO }, projects: { Job: { client: 'C', scale: '1:1', bad: 5 } }, more: 1 });
  ok(o.logo.w === 24 && JSON.stringify(o.projects) === '{"Job":{"client":"C"}}' && !('more' in o), 'the office file: known keys, and no field the program fills in');
  const tpl = T.templateOf({ ...T.builtinTemplate('latam-steel-building').settings, office: o, company: 'Example', logo: LOGO }, null, 'x');
  ok(tpl.settings.block === 'tpl:generic' && !/base64|Example/.test(JSON.stringify(tpl)), 'a project template names the block and carries no logo or data');
}
{   // on the drawings
  const plain = setOf({}), was = setOf({ office: null }); ok(JSON.stringify(plain) === JSON.stringify(was), 'without a template nothing changes');
  for (const id of B.BUILTIN_BLOCKS) for (const paper of ['A1', 'A3']) {
    const set = setOf({ office: office(id), paper }), n = id + ' ' + paper;
    ok(set.sheets.every((s) => s.w === Pa.paperOf(paper).w && has(s, 'Example hall') && has(s, 'Example client') && has(s, s.number.replace(/ .*/, ''))), n + ': the project and the number on every sheet');
    ok(set.sheets.every((s) => s.items.filter((i) => i.k === 'image').length === 1), n + ': one logo per sheet');
    ok(new Set(set.sheets.map((s) => s.items.find((i) => i.k === 'image').w.toFixed(3))).size === 1, n + ': the same size on the whole set');
    ok(set.sheets.every((s) => s.items.every((i) => (i.k === 'text' ? box(i)[2] <= s.w + 0.1 && box(i)[0] >= -0.1 : i.k !== 'path' || i.pts.every((p) => p[0] <= s.w && p[0] >= 0)))), n + ': nothing off the paper');
    const bad = set.sheets.map((s) => { const own = new Set(over(plain.sheets.find((q) => q.id === s.id) || s)); return over(s).filter((x) => paper === 'A1' && !own.has(x)); }).flat(); ok(!bad.length, n + ': no text over another', bad.slice(0, 3).join('; '));
  }
  const a = setOf({ office: office('generic') }), c = setOf({ office: office('generic', { company: 'Other', logo: null, fields: {} }) });
  ok(a.sheets.every((s, i) => s.hash === c.sheets[i].hash), 'another logo or client is not a change of the drawing'); ok(c.sheets.every((s) => has(s, 'YOUR LOGO') && has(s, m.state.name)), 'without data: the generic logo and the model\'s name');
  const small = B.cleanBlock({ format: B.BLOCK_FORMAT, version: 1, id: 's', name: 's', w: 100, h: 30, items: [{ k: 'text', x: 2, y: 2, h: 3, s: '{client}' }] }), d = setOf({ office: office(small) }).sheets[0];
  ok(texts(d).some((x) => x.includes('GA-01') && x.includes('Scale: ') && x.includes('Model ref: ')), 'what the block leaves out goes under the frame');
  const wide = setOf({ office: office(B.cleanBlock({ ...small, w: 600, h: 100, items: [{ k: 'line', pts: [[0, 0], [600, 0], [600, 100], [0, 100]], closed: true }] })) });
  ok(wide.sheets.every((s) => { const q = s.items.filter((i) => i.k === 'path' && i.closed && i.pts.length === 4 && i.pts[0][1] === 10 && Math.abs(i.pts[1][0] - s.w + 10) < 0.01 && i.pts[0][0] > 11).pop(); return q && q.pts[1][0] - q.pts[0][0] < 420; }), 'a block too large is drawn smaller');
  const st = structuredClone(m.state); st.issues = [{ sheet: a.sheets[0].id, rev: 'A', date: '2026-12-01', note: 'For approval', hash: a.sheets[0].hash }];
  const iss = (id) => Dw.drawingSet(st, b, k, { date: '2026-12-22', paper: 'A1', layout: 'stacked', sections: true, office: office(id) }).sheets[0];
  ok(texts(iss('generic')).filter((x) => x === 'For approval').length >= 2 && texts(iss('generic-side')).includes('For approval'), 'the revisions: a table beside the block, or in it');
}
{   // part drawings
  for (const id of B.BUILTIN_BLOCKS) for (const paper of ['A1', 'A3']) {
    const set = Sh.shopSet(b, k, { model: 'Job', date: '2026-12-22', paper, office: office(id) }).sheets, s = set[0], bad = set.flatMap((q) => over(q));
    ok(set.length > 5 && set.every((q) => has(q, 'Example client') && q.items.some((i) => i.k === 'image') && has(q, 'Material') && q.w === Pa.paperOf(paper).w), id + ' ' + paper + ': part drawings carry the block and the part\'s figures', s && texts(s).slice(-12).join('|'));
    const ref = new Set(Sh.shopSet(b, k, { model: 'Job', date: '2026-12-22', paper }).sheets.flatMap((q) => over(q))), more = bad.filter((x) => !ref.has(x)); ok(!more.length, id + ' ' + paper + ': no text over another on them', more.slice(0, 3).join('; '));
  }
}
{   // files
  const set = setOf({ office: office('generic') }), { bytes } = await Pdf.toPdf(set.sheets.slice(0, 3), { compress: false }), s = new TextDecoder('latin1').decode(bytes);
  ok(s.split('/Subtype /Image').length === 2 && s.split('/Im1 Do').length === 4 && s.includes('/DCTDecode'), 'PDF: the logo once, shown on each page');
  const xr = Number(/startxref\n(\d+)/.exec(s)[1]), n = Number(/\/Size (\d+)/.exec(s)[1]), offs = s.slice(xr).match(/\d{10} 00000 n/g).map((q) => parseInt(q, 10)); ok(offs.length === n - 1 && offs.every((o, i) => s.startsWith((i + 1) + ' 0 obj', o)), 'PDF: its cross references');
  const sh = set.sheets[0], model = Out.sheetModel(sh), { writeDwg } = await load('dwg/write.js'), r = writeDwg(model, { version: 'AC1015' });
  ok(model.objects.length === 1 && model.blocks[0].entities.filter((e) => e.type === 'IMAGE').length === 1 && r.bytes.length > 1000 && !r.report.notes.some((q) => /IMAGE/.test(q)), 'DWG: a link to the logo', r.report.notes.join('; '));
  ok(Out.logoFile(set.sheets).name === 'logo.jpg' && Out.logoFile(setOf({}).sheets) === null, 'and its file');
  const dxf = Out.sheetDxf(sh).text; ok(dxf.includes('Example Steel') && !dxf.includes('undefined') && !dxf.includes('NaN'), 'DXF R12: the company in the logo\'s place');
}
const pairs = (...a) => { const o = []; for (let i = 0; i < a.length; i += 2) o.push(String(a[i]), String(a[i + 1])); return o.join('\n') + '\n'; };
const line = (x0, y0, x1, y1) => pairs(0, 'LINE', 8, '0', 10, x0, 20, y0, 11, x1, 21, y1), text = (x, y, h, s, ...more) => pairs(0, 'TEXT', 8, '0', 10, x, 20, y, 40, h, 1, s, ...more);
const dxf = (ents, { units = 4, blocks = '' } = {}) => new TextEncoder().encode(pairs(0, 'SECTION', 2, 'HEADER', 9, '$INSUNITS', 70, units, 0, 'ENDSEC') + pairs(0, 'SECTION', 2, 'BLOCKS') + blocks + pairs(0, 'ENDSEC') + pairs(0, 'SECTION', 2, 'ENTITIES') + ents + pairs(0, 'ENDSEC', 0, 'EOF'));
const frame = line(0, 0, 180, 0) + line(180, 0, 180, 40) + line(180, 40, 0, 40) + line(0, 40, 0, 0) + line(0, 20, 180, 20) + line(90, 0, 90, 40);
{   // importing a DXF
  const r = X.readTitleDxf(dxf(frame + text(2, 32, 2, 'PROYECTO:') + text(25, 32, 2, 'Nave de ejemplo') + text(2, 12, 2, 'CLIENTE') + text(4, 5, 3, 'Cliente de ejemplo') + text(92, 32, 2, 'ESCALA: 1:50') + text(92, 12, 2, 'REVIS\\U+00D3') + text(92, 25, 2, 'Taller Uno')), 'mine');
  const by = (s) => r.block.items.find((q) => q.k === 'text' && r.was.get(q) === s), all = r.block.items.filter((q) => q.k === 'text').map((q) => q.s);
  ok(Math.abs(r.block.w - 180) < 0.1 && Math.abs(r.block.h - 40) < 0.1 && r.size === 'ok', 'DXF: its size', r.block.w + ' × ' + r.block.h);
  ok(by('Nave de ejemplo')?.s === '{project}' && by('Cliente de ejemplo')?.s === '{client}' && by('ESCALA: 1:50')?.s === 'ESCALA: {scale}', 'DXF: values beside, under and after their labels', all.join(' | '));
  ok(all.includes('{checked}') && all.includes('Taller Uno') && all.includes('PROYECTO:'), 'DXF: a label with no value gets its field; other texts stay', all.join(' | '));
  ok(!/Nave|Cliente de/.test(JSON.stringify(B.cleanBlock(r.block))), 'DXF: the project it was made for is not kept');
  const own = X.readTitleDxf(dxf(frame + text(2, 32, 2, 'CONTRATO:') + text(25, 32, 2, '778') + text(2, 12, 2, 'NOTA:'))).block, ot = own.items.filter((q) => q.k === 'text').map((q) => q.s); ok(ot.join() === 'CONTRATO:,{CONTRATO},NOTA:' && B.fieldLabel('CONTRATO', own) === 'CONTRATO' && B.typedFields(own).join() === 'CONTRATO', 'DXF: an unknown label makes a field of its own', ot.join());
  ok(JSON.stringify(X.snapBox(r.block, { x0: 88, y0: 1.5, x1: 178, y1: 21 })) === '{"x0":90,"x1":180,"y0":0,"y1":20}', 'the area marked goes to the lines beside it');
  const inch = X.readTitleDxf(dxf(line(0, 0, 7, 0) + line(7, 0, 7, 2) + text(0.2, 1, 0.1, 'CLIENT:'), { units: 1 })); ok(Math.abs(inch.block.w - 177.8) < 0.1, 'DXF: inches', String(inch.block.w));
  const blk = pairs(0, 'BLOCK', 2, 'TB', 10, 0, 20, 0) + frame + pairs(0, 'ATTDEF', 10, 5, 20, 5, 40, 2, 1, 'x', 2, 'CLIENTE') + pairs(0, 'ENDBLK'), att = (tag, v, x, y) => pairs(0, 'ATTRIB', 10, x, 20, y, 40, 2, 1, v, 2, tag);
  const ins = X.readTitleDxf(dxf(line(-500, 0, 300, 0) + pairs(0, 'INSERT', 2, 'TB', 66, 1, 10, 100, 20, 50) + att('CLIENTE', 'C1', 105, 55) + att('ESCALA', '1:5', 195, 55) + att('CONTRATO_X', '77', 195, 75) + pairs(0, 'SEQEND'), { blocks: blk }));
  const it = ins.block.items.filter((q) => q.k === 'text').map((q) => q.s).sort().join(); ok(Math.abs(ins.block.w - 180) < 0.1 && it === '{client},{contrato_x},{scale}', 'DXF: an inserted block, by its attributes', ins.block.w + ' ' + it);
  const mt = X.readTitleDxf(dxf(frame + pairs(0, 'MTEXT', 10, 2, 20, 38, 40, 2, 71, 1, 1, '{\\fArial|b1;DRAWN BY:}\\PJD'))).block.items.filter((q) => q.k === 'text').map((q) => q.s); ok(mt.includes('DRAWN BY:') && mt.includes('{drawn}'), 'DXF: text of several lines', mt.join(' | '));
  const code = (u) => { try { X.readTitleDxf(u); return ''; } catch (e) { return e.message; } };
  ok(code(new TextEncoder().encode('hello')) === 'not-dxf' && code(new TextEncoder().encode('AutoCAD Binary DXF\r\n\u001a')) === 'binary' && code(dxf('')) === 'empty', 'DXF: what cannot be read says why');
  const cut = X.cropBlock(r.block, { x0: 90, y0: 0, x1: 180, y1: 20 }); ok(cut.w === 90 && cut.items.every((q) => q.k !== 'line' || q.pts.every(([x, y]) => x >= -0.01 && x <= 90.01 && y >= -0.01 && y <= 20.01)) && cut.items.some((q) => q.s === '{checked}') && !cut.items.some((q) => q.s === '{project}'), 'cutting the block out of a sheet');
  const big = X.resizeBlock(r.block, 360); ok(Math.abs(big.h - 80) < 0.1 && big.items[0].h === r.block.items[0].h * 2, 'another width keeps the proportions');
}
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
