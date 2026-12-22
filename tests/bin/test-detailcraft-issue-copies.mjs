#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-issue-copies.mjs — the sheets kept as they were issued: the copy is what was printed, in the file, undo, autosave and a live session,
 * and how much a file grows by them.
 *
 *   node bin/test-detailcraft-issue-copies.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), { markParts, markFootings } = await load('marks.js'), Dw = await load('drawings.js'), Sh = await load('shop.js'), { sampleModel } = await load('sample.js');
const Is = await load('issues.js'), Co = await load('issue-copies.js'), Pdf = await load('pdf.js'), Dx = await load('dwgout.js'), { writeDwg } = await load('dwg/write.js'), { keptFrom } = await load('kept-marks.js'), { idsHash } = await load('ids/record.js'), { createLive, ISSUE_ROOM } = await load('live.js');
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); } };
const same = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), name, (JSON.stringify(a) + ' for ' + JSON.stringify(b)).slice(0, 400));

const sample = () => { const m = new Md.Model(); const s = sampleModel(); m.reset(s.state || s); return m; };
const made = (state) => { const b = build(state), k = markParts(b, { kept: state.keptMarks }); k.footingMark = markFootings(state.footings, { kept: state.keptMarks }); return [b, k]; };
const setOf = (state, o = {}, [b, k] = made(state)) => Dw.drawingSet(state, b, k, { date: '2026-01-05', ...o }).sheets;
const shopOf = (state, o = {}, [b, k] = made(state)) => Sh.shopSet(b, k, { state, model: state.name, date: '2026-01-05', issues: state.issues, ...o }).sheets;
/** What the windows do (drawings-ui.js issueCopies). */
async function issue(m, of, ids = null, o = {}, date = '2026-01-05') {
  const mk = made(m.state), now = of(m.state, o, mk), list = Is.planIssue(now, m.state.issues, ids || now.map((s) => s.id), { date, note: 'For fabrication' }), kept = keptFrom(mk[1], m.state.footings, now);
  const set = of(Md.issuedState(m.state, list, kept), o, mk), { copies, pictures, full } = await Co.makeCopies(set, list);
  for (const p of pictures) m.issueCopies.put(p);
  for (const x of list) if (copies.has(x.sheet)) x.copy = m.issueCopies.put(copies.get(x.sheet));
  for (const some of Co.batchesOf(list, copies, m.editRoom, pictures)) m.change('issue', (tx) => { tx.addIssues(some); tx.keepMarks(kept); });
  return { list, set, full };
}
const words = (sh) => sh.items.filter((it) => it.k === 'text').map((it) => it.s);
const stream = (sh) => Pdf.contentStream(sh).text;
/** The same drawing to 0.0001 mm: the PDFs' operators, number by number. */
const alike = (a, b) => { const x = stream(a).split(/\s+/), y = stream(b).split(/\s+/); return x.length === y.length && x.every((v, i) => v === y[i] || Math.abs(+v - +y[i]) < 2.5e-4); };

// ---- 1. the copy is the sheet as it was printed ----
{
  let n = 0, bad = [];
  for (const o of [{}, { block: 'side', paper: 'A1', layout: 'stacked', dims: { units: 'ftin' } }]) {
    const m = sample();
    for (const of of [setOf, shopOf]) {
      const { list, set, full } = await issue(m, of, null, o), live = of(m.state, o);
      ok(list.length === set.length && !full && list.every((x) => x.rev === 'A' && x.copy), 'every sheet is issued with a copy');
      for (const s of live) {
        const x = Is.sheetLog(m.state.issues, s.id).at(-1), c = await Co.readCopy(m.issueCopies.get(x.copy)); n++;
        // what the window shows after the issue, its model ref included
        if (!c || !alike(c, s) || JSON.stringify(words(c)) !== JSON.stringify(words(s)) || c.w !== s.w || c.h !== s.h || c.number !== s.number || c.rev !== 'A') bad.push(s.id);
        const a = Dx.sheetModel(s, {}), b = Dx.sheetModel(c, {});
        if (a.blocks.length !== b.blocks.length || Dx.sheetDxf(s, {}).counts.DIMENSION !== Dx.sheetDxf(c, {}).counts.DIMENSION) bad.push(s.id + ' dims');
      }
    }
  }
  same(bad, [], 'the copies are what the PDF, the DWG and the DXF of the sheets would be (' + n + ' sheets)');

  // the model changes, the issue does not
  const m = sample(), id = (await issue(m, setOf)).list.find((x) => x.sheet.startsWith('assembly:')).sheet, was = setOf(m.state).find((s) => s.id === id);
  m.change('longer', (tx) => { const q = m.member(was.own); tx.updateMember(q.id, { end: q.end.map((v, i) => v + (q.end[i] - q.start[i]) * 0.1) }); });
  const A1 = await Co.readCopy(m.issueCopies.get(Is.sheetLog(m.state.issues, id)[0].copy)); ok(alike(A1, was), 'the first issue is still as it was printed');
  const two = (await issue(m, setOf, null, {}, '2026-02-01')).list.filter((x) => x.rev === 'B'), now = setOf(m.state); ok(two.length > 0, 'the changed sheets are issued again');
  for (const x of two) {
    const [a, c] = await Promise.all(Is.sheetLog(m.state.issues, x.sheet).map((y) => Co.readCopy(m.issueCopies.get(y.copy)))), said = (s, l) => words(s).some((w) => w.includes('rev ' + l));
    ok(alike(c, now.find((s) => s.id === x.sheet)) && c.rev === 'B' && c.date === '2026-02-01' && said(c, 'B') && said(a, 'A') && !said(a, 'B') && !alike(a, c), 'each issue has its own drawing and letter: ' + x.sheet);
  }
}

// ---- 2. in the file, undo and autosave; what nobody names goes ----
{
  const m = sample(), plain = JSON.parse(m.toJSON());
  ok(!('issueCopies' in plain), 'a model without issues is written as before');
  await issue(m, setOf); const n = m.state.issues.length, file = m.toJSON(), j = JSON.parse(file);
  ok(j.version === plain.version && j.issueCopies.length === n && !('id' in j.issues[0]), 'the file has the copies, and no new version', [j.version, j.issueCopies?.length, n].join());
  const back = new Md.Model(); same(back.load(file).warnings, [], 'read without a word'); ok(back.state.issues.every((x) => back.issueCopies.has(x.copy)) && JSON.stringify(JSON.parse(back.toJSON()).issueCopies) === JSON.stringify(j.issueCopies), 'and written again as they are');
  same(back.state.issues.map((x) => x.id), m.state.issues.map((x) => x.id), 'with the same ids');
  // from outside: only copies some issue names, and only copies
  const evil = new Md.Model(), one = j.issueCopies[0]; evil.load(JSON.stringify({ ...j, issueCopies: [7, 'DCS1.z..AAAA', '<b>', one, one + 'x'.repeat(10), null] }));
  ok(evil.issueCopies.size === 1 && evil.issueCopies.has(idsHash(one)), 'a file brings only what its issues name');
  for (const bad of ['', 'DCS1.z..', 'DCS1.z..AAAA', 'DCS1.p..' + btoa('[]'), 'DCS1.p..' + btoa('[{"w":210,"h":297},[["p",0.2,0,0,0,1e9,0,0]],[],[0,1,1]]'), 'DCS1.p..' + btoa('[{"w":210,"h":297},[["t",3,"left",0,0,0,0]],[],[0,5,1,1]]'), null]) same(await Co.readCopy(bad), null, 'a damaged copy is not shown: ' + String(bad).slice(0, 30));
  const bomb = 'DCS1.z..' + Buffer.from(await new Response(new Blob([new Uint8Array(60e6)]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()).toString('base64'); same(await Co.readCopy(bomb), null, 'nor one that would fill the memory');
  // undo and redo
  m.undo(); ok(!m.state.issues.length && !('issueCopies' in JSON.parse(m.toJSON())), 'undo takes them from the file'); m.redo(); ok(m.toJSON() === file, 'redo brings them back');
  // autosave
  m.syncExtras(); ok([...m.h.extraKeys()].filter((k) => k.startsWith('x:cop:')).length === n, 'autosave has them');
  // older copies let go, one step; then what nothing names is dropped
  const id = m.state.issues[0].sheet, first = m.state.issues[0].copy, other = await Co.packSheet(setOf(m.state)[0], { rev: 'B' });
  m.change('more', (tx) => tx.addIssues([{ ...m.state.issues[0], rev: 'B', copy: m.issueCopies.put(other) }]));
  same(Co.olderCopies(m.state.issues), [id + '|A'], 'which copies are older');
  m.change('drop', (tx) => tx.dropIssueCopies(Co.olderCopies(m.state.issues)));
  ok(!m.state.issues[0].copy && m.state.issues.length === n + 1 && !JSON.parse(m.toJSON()).issueCopies.includes(m.issueCopies.get(first)), 'the issue stays, its copy leaves the file');
  m.pruneCopies(); ok(m.issueCopies.has(first), 'undo can still bring it back');
  m.undoStack = []; m.redoStack = []; m.issueCopies.put('DCS1.p..QUJD'); m.pruneCopies(); ok(!m.issueCopies.has(first) && m.issueCopies.size === n, 'after that it is let go', String(m.issueCopies.size));
  same(Co.copiesOf([{ copy: 'cc53-00000000000000' }], m.issueCopies), { n: 0, chars: 0, lost: 1 }, 'a copy that is not here is counted');
  // no room: the sheet is issued, and it is said
  const r = await Co.makeCopies(setOf(m.state), Is.planIssue(setOf(m.state), [], setOf(m.state).map((s) => s.id), { date: '2026-01-05' }), 9000); ok(r.copies.size > 0 && r.full > 0 && [...r.copies.values()].join('').length <= 9000, 'the copies stay within their room');
  // a new version is not needed, and an issue from before has no copy
  const old = new Md.Model(); old.load(JSON.stringify({ ...j, issueCopies: undefined, issues: j.issues.map(({ copy, ...x }) => x) })); ok(old.state.issues.length === n && !old.state.issues.some((x) => x.copy), 'issues made before are read without one');
  ok(Dw.modelRef(old.state) === Dw.modelRef({ ...old.state, issues: old.state.issues.map(({ id: _, ...x }) => x) }), 'the model ref is as before');
}

// ---- 3. pictures on a sheet ----
{
  const hash = 'cc53-0123456789abcd', sh = { id: 'x', w: 210, h: 297, items: [{ k: 'image', x: 10, y: 20, w: 30, h: 12, hash }, { k: 'image', x: 1, y: 2, w: 3, h: 4, hash: 'odd, name' }], number: 'X' }, text = await Co.packSheet(sh);
  same(Co.copyPictures(text), [hash], 'a copy says which pictures it needs'); same((await Co.readCopy(text)).items, sh.items.map(({ k, x, y, w, h, hash: q }) => ({ k, x, y, w, h, hash: q })), 'and has their places');
}

// ---- 4. a live session: the copies go along, in as many edits as it takes ----
{
  const m = sample(), other = new Md.Model(JSON.parse(JSON.stringify(m.state))), A = createLive(() => m), B = createLive(() => other), wire = [];
  A.bind({ c: 1, on() {}, localChange: (s) => wire.push(s), undoStack: [], redoStack: [], pending: [], canUndo: () => false, canRedo: () => false });
  ok(m.editRoom === ISSUE_ROOM, 'in a session an edit has a size');
  m.editRoom = 25000;
  const { list } = await issue(m, setOf);
  ok(wire.length > 1 && wire.every((s) => JSON.stringify(s.ops).length < 60000), 'many sheets go in several edits', wire.map((s) => JSON.stringify(s.ops).length).join());
  for (const s of wire) { same(B.validate(s.ops), null, 'which are let through'); B.apply(s.ops, 'remote'); }
  same(other.state.issues, m.state.issues, 'the issues arrive'); ok(list.every((x) => other.issueCopies.has(m.state.issues.find((y) => y.sheet === x.sheet).copy)), 'and every copy with them');
  // two people issue different sheets at the same time: both stay
  const x = { sheet: 'plan:Roof', number: 'GA-90', rev: 'A', date: '2026-01-06', hash: '12345678', covers: ['m3'] }; wire.length = 0;
  m.change('mine', (tx) => tx.addIssues([x])); other.change('theirs', (tx) => tx.addIssues([{ ...x, sheet: 'plan:Base' }]));
  same(B.validate(wire[0].ops), null, 'a mark that looks like a member\'s name is no member'); B.apply(wire[0].ops, 'remote');
  ok(other.state.issues.some((y) => y.sheet === 'plan:Roof') && other.state.issues.some((y) => y.sheet === 'plan:Base'), 'the issues of both');
  // who joins later has them from the snapshot; a class room's lean one has none
  const late = new Md.Model(), L = createLive(() => late); L.load(A.snapshot()); ok(late.issueCopies.size === list.length && late.toJSON().includes('DCS1.'), 'who joins later has them');
  const lean = new Md.Model(); createLive(() => lean).load(A.snapshot({ lean: true })); ok(Co.copiesOf(lean.state.issues, lean.issueCopies).lost === list.length, 'or knows they are missing');
  A.unbind(); ok(m.editRoom === undefined, 'after it, edits have no limit');
}

// ---- 5. how much a file grows ----
{
  const f = [path.join(ROOT, 'fixtures/showcase'), path.join(ROOT, '../fixtures/showcase')].map((d) => path.join(d, 'detailcraft-arena-roof.detailcraft.json')).find((p) => fs.existsSync(p));
  const m = new Md.Model(); m.load(fs.readFileSync(f, 'utf8'));
  const n = (await issue(m, setOf)).list.length + (await issue(m, shopOf)).list.length, c = Co.copiesOf(m.state.issues, m.issueCopies);
  console.log('  arena-roof: ' + n + ' sheets, ' + Math.round(c.chars / 1e3) + ' kB of copies, ' + Math.round(c.chars / n) + ' characters a sheet');
  ok(c.n === n && c.chars / n < 3500, 'a copy is small', String(c.chars / n));
}
// ---- 6. an office's title block and logo: the copy has them, whatever becomes of them ----
{
  const B = await load('title-block.js'), LOGO = fs.readFileSync(path.join(ROOT, 'bin/test-detailcraft-title-block.mjs'), 'utf8').match(/const LOGO = '([^']+)'/)[1];
  const logo = B.cleanLogo(LOGO), other = B.cleanLogo(LOGO.replace(/(.{6})(==?)?$/, (q) => 'A' + q.slice(1))), of = (l, client) => ({ office: { block: B.builtinBlock('generic'), company: 'Example Steel', logo: l, fields: { client } }, paper: 'A2' });
  ok(other && other.data !== logo.data, 'two logos to try');
  const files = (sh) => [stream(sh), Dx.sheetDxf(sh, {}).text, sh.items.filter((it) => it.k === 'image').map((it) => [it.data, it.pw, it.ph, it.alt])];
  const m = sample(), { set } = await issue(m, setOf, null, of(logo, 'Example client')), one = set.find((s) => s.kind === 'assembly'), own = one.own, was = files(one), n = set.length;
  const read = async (q, id = one.id, rev = 'A') => Co.readCopy(q.issueCopies.get(q.state.issues.find((x) => x.sheet === id && x.rev === rev).copy), (h) => q.issueCopies.get(h));
  const kept = async (q, name, one = set.find((s) => s.kind === 'assembly')) => { const c = await read(q), f = c && files(c); ok(c && alike(c, one) && JSON.stringify(words(c)) === JSON.stringify(words(one)) && JSON.stringify(f[2]) === JSON.stringify(was[2]) && f[2].length === 1, name); };
  await kept(m, 'the copy has the logo and the project\'s data');
  same([m.issueCopies.size, JSON.parse(m.toJSON()).issueCopies.filter((x) => x === logo.data).length], [n + 1, 1], 'the logo is kept once for all sheets');
  // the model, the title block, the logo, the paper, the settings: all another
  const file = m.toJSON();
  m.change('longer', (tx) => { const q = m.member(own); tx.updateMember(q.id, { end: q.end.map((v, i) => v + (q.end[i] - q.start[i]) * 0.1) }); tx.setSheetSetup({ paper: 'A1', block: 'side', dims: { units: 'ftin' }, values: { client: 'Someone else' } }); });
  const r = await issue(m, setOf, null, { ...of(other, 'Other client'), paper: 'A1', dims: { units: 'ftin' } }, '2026-02-01'), B2 = r.list.find((x) => x.rev === 'B' && x.sheet === one.id);
  ok(B2, 'the sheet is issued again'); await kept(m, 'rev A is what was issued after the model, the title block, the logo and the settings changed');
  const b = await read(m, one.id, 'B'); ok(words(b).some((w) => w.includes('Other client')) && b.items.find((it) => it.k === 'image').data === other.data, 'rev B has the new ones');
  same([...Dx.logoFiles([await read(m), b]).values()].map((x) => x.name), ['logo.jpg', 'logo-2.jpg'], 'both logos go beside the DWGs of the two');
  // file, undo, autosave, pruning
  const back = new Md.Model(); same(back.load(file).warnings, [], 'the file opens without a word'); await kept(back, 'and has the sheet as issued');
  same(JSON.parse(back.toJSON()).issueCopies, JSON.parse(file).issueCopies, 'saved again it has the same copies');
  m.change('gone', (tx) => tx.removeMembers([own])); await kept(m, 'the piece deleted, the sheet is there'); m.undo();
  m.undo(); m.undo(); ok(!JSON.parse(m.toJSON()).issueCopies.includes(other.data), 'undo takes the second logo from the file'); m.redo(); m.redo(); await kept(m, 'and redo keeps the first');
  m.syncExtras(); const keys = [...m.h.extraKeys()]; ok([logo, other].every((l) => keys.includes('x:cop:' + idsHash(l.data))), 'autosave has the logos');
  m.undoStack = []; m.redoStack = []; m.pruneCopies(); await kept(m, 'what an issue needs is not let go');
  m.change('drop', (tx) => tx.dropIssueCopies(m.state.issues.filter((x) => x.rev === 'A').map((x) => x.id))); m.undoStack = []; m.pruneCopies();
  same([m.issueCopies.has(idsHash(logo.data)), m.issueCopies.has(idsHash(other.data))], [m.state.issues.some((x) => x.copy && Co.copyPictures(m.issueCopies.get(x.copy)).includes(idsHash(logo.data))), true], 'a logo goes with its last copy');
  // from outside: a picture only when a copy names it, and only a picture
  const j = JSON.parse(file), evil = new Md.Model(); evil.load(JSON.stringify({ ...j, issueCopies: [...j.issueCopies, other.data, 'data:image/svg+xml;base64,PHN2Zz4=', LOGO.replace('jpeg', 'png')] }));
  same([evil.issueCopies.size, evil.issueCopies.has(idsHash(other.data))], [n + 1, false], 'a file brings only the pictures its copies name');
  // a colleague: with the edits, and from the snapshot
  const p = sample(), q = new Md.Model(JSON.parse(JSON.stringify(p.state))), P = createLive(() => p), Q = createLive(() => q), wire = [];
  P.bind({ c: 1, on() {}, localChange: (s) => wire.push(s), undoStack: [], redoStack: [], pending: [], canUndo: () => false, canRedo: () => false });
  p.editRoom = 25000; const sent = (await issue(p, setOf, null, of(logo, 'Example client'))).set.find((s) => s.id === one.id);
  ok(wire.length > 1 && wire.filter((s) => JSON.stringify(s.ops).includes(logo.data)).length >= 1, 'the logo goes with the edits');
  for (const s of wire) { same(Q.validate(s.ops), null, 'let through'); Q.apply(s.ops, 'remote'); } await kept(q, 'a colleague has the sheet with its logo', sent);
  const late = new Md.Model(); createLive(() => late).load(P.snapshot()); await kept(late, 'and who joins later', sent); P.unbind();
  // the picture lost: its outline, in every format
  const bare = await Co.readCopy(back.issueCopies.get(back.state.issues.find((x) => x.sheet === one.id).copy)), img = bare.items.find((it) => it.k === 'image');
  ok(!img.data && img.w > 0 && stream(bare) && Dx.logoFiles([bare]).size === 0 && Dx.sheetDxf(bare, {}).text.length > 1000 && writeDwg(Dx.sheetModel(bare, {}), { version: 'AC1015' }).bytes.length > 1000, 'a copy without its picture is still drawn');
}

console.log(`detailcraft issue copies: ${pass} ok, ${fail} failed`);
process.exit(fail ? 1 : 0);
