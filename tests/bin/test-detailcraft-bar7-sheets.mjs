#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-bar7-sheets.mjs — the sheet of a concrete column with its names and figures clear of the bars (rc.settings.sheet 2, app/rc/sheets.js): nothing crosses the name of the elevation,
 * the small figures keep off the ticks, elevation and section stand side by side, on every paper; a project that does not say so keeps its sheet; the record of the choice.
 * Run: node tests/bin/test-detailcraft-bar7-sheets.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), HERE = fs.existsSync(path.join(REPO, '..', 'server')) ? path.join(REPO, '..') : path.join(REPO, '..', '..');
const load = (f) => import(pathToFileURL(path.join(HERE, 'app', f)).href), strings = (l) => JSON.parse(fs.readFileSync(path.join(HERE, 'app/lang', l + '.json'), 'utf8'));
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (x === undefined ? '' : ': ' + JSON.stringify(x))); } return !!c; }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, a);
const I = await load('i18n.js'); I.init({ strings: strings('en') });
const Md = await load('model.js'), Rd = await load('rc-detail.js'), Rb = await load('rebar.js'), Sh = await load('rc/sheets.js'), P = await load('paper.js'), Pdf = await load('pdf.js'), B2 = await load('bars2.js'), Cw = await load('central-words.js'), { newSetup } = await load('sheet-says.js');
const model = (e, set) => { const m = new Md.Model(Md.emptyState('t')); m.change('x', (tx) => { if (set) tx.setRcSettings(set); tx.addRc({ kind: 'column', x: 0, y: 0, z0: 0, z1: 3000, w: 400, d: 400, ...e }); return true; }); return m; };
const sheet = (m, paper) => { const rb = Rd.rcBuild(m.state), it = rb.items[0]; return Sh.elementSheet({ el: it.el, res: it.res, marks: rb.schedule.byElement.get(it.el.id), notes: ['Cover 40 mm'], n: 1, total: 1 }, { paper: P.paperOf(paper), textWidth: Pdf.textWidth, w: (k, v) => I.t(k, v), model: 'm', ref: 'r', date: 'd', bar: Rd.barOf, barLabel: String, shapeCode: String, scheduleDims: (a, d) => d, codeName: 'c', apart: m.state.rc.settings.sheet === 2 }); };
/** The box of a text: letters a little under its height, turned or not. */
const box = (t) => { const w = Pdf.textWidth(t.s, t.h, t.bold), u = t.align === 'center' ? -w / 2 : t.align === 'right' ? -w : 0, q = [[u, 0], [u + w, 0], [u + w, t.h * 0.72], [u, t.h * 0.72]].map(([a, b]) => [t.x + a * Math.cos(t.rot) - b * Math.sin(t.rot), t.y + a * Math.sin(t.rot) + b * Math.cos(t.rot)]); return [Math.min(...q.map((p) => p[0])), Math.min(...q.map((p) => p[1])), Math.max(...q.map((p) => p[0])), Math.max(...q.map((p) => p[1]))]; };
const cuts = (b, s) => { let t0 = 0, t1 = 1; for (const k of [0, 1]) { const d = s[1][k] - s[0][k]; if (Math.abs(d) < 1e-9) { if (s[0][k] < b[k] || s[0][k] > b[k + 2]) return false; continue; } const a = (b[k] - s[0][k]) / d, c = (b[k + 2] - s[0][k]) / d; t0 = Math.max(t0, Math.min(a, c)); t1 = Math.min(t1, Math.max(a, c)); } return t0 < t1; };
const segs = (s) => s.items.filter((i) => i.k === 'path').flatMap((i) => i.pts.slice(1).map((p, n) => [i.pts[n], p]).concat(i.closed ? [[i.pts.at(-1), i.pts[0]]] : []));
const crossed = (s, pick = () => true) => s.items.filter((i) => i.k === 'text' && pick(i)).filter((t) => { const b = box(t); return segs(s).some((g) => cuts(b, g)); }).map((t) => t.s), over = (s) => { const l = s.items.filter((i) => i.k === 'text').map((t) => [t.s, box(t)]), out = []; l.forEach(([a, x], i) => l.slice(i + 1).forEach(([b, y]) => { if (x[0] < y[2] && y[0] < x[2] && x[1] < y[3] && y[1] < x[3]) out.push(a + ' / ' + b); })); return out; };
const elevation = (s) => s.items.find((i) => i.k === 'text' && /^Elevation/.test(i.s)), section = (s) => s.items.find((i) => i.k === 'text' && /^Section/.test(i.s));
{ // 1. the column to start with, on A3: the older way the words that stood on the bars or on each other move out of the way (rc/sheet-clear.js) and the views stay apart; where more was asked for they stand together
  const was = sheet(model({}), 'A3'), now = sheet(model({}, { sheet: 2 }), 'A3');
  ok(!crossed(was, (t) => t === elevation(was)).length && elevation(was).x === 30 && section(was).x === 350, 'the older way: where they were, and the bars not through the name', [elevation(was).x, section(was).x]); eq(crossed(was, (t) => t.s === '50').length, 2, 'and both 50 on a tick');
  eq(crossed(now), [], 'now nothing is crossed'); eq(over(now), [], 'nor one word over another'); ok(section(now).x - elevation(now).x < 100, 'the two views together', [elevation(now).x, section(now).x]);
  const dims = (s) => s.dims.map((d) => d.value).sort(); eq(dims(now), dims(was), 'the same dimensions'); eq(now.labels, was.labels, 'and marks');
}
{ // 2. every kind of column, every paper
  const some = { slender: { z1: 6000, w: 250, d: 250, long: { bar: '#6', nw: 2, nd: 2 } }, held: { w: 600, d: 600, long: { nw: 4, nd: 4 }, ties: { inner: { k: 'each' } } }, wide: { w: 1500, long: { nw: 8 }, z1: 2500 }, hooked: { top: 'hook' }, short: { z1: 700 }, tall: { z1: 14000, w: 700, d: 700, long: { bar: '#11', nw: 5, nd: 5 } } };
  for (const [n, e] of Object.entries(some)) for (const paper of ['A4', 'A3', 'A3-P', 'A1', 'ANSI-B']) {
    const s = sheet(model(e, { sheet: 2 }), paper), T = elevation(s), b = box(T); eq(crossed(s, (t) => t === T || t.s === '50'), [], n + ' ' + paper + ': the name and the 50 are free'); eq(over(s), [], n + ' ' + paper + ': no word over another');
    const L = s.items.filter((i) => i.k === 'text').map(box); ok(L.every((q) => q[0] > 10 && q[2] < s.w - 10 && q[3] < s.h - 10), n + ' ' + paper + ': all of it on the sheet'); ok(b[3] < s.h - 30, n + ' ' + paper + ': under the name of the sheet', b);
  }
}
{ // 3. the record
  const m = model({}, { sheet: 2 }), j = m.toJSON(); eq([JSON.parse(j).version, m.state.rc.settings.sheet], [Md.VERSION_BARS4, 2], 'a version of its own'); const q = new Md.Model(); q.load(j); eq(q.toJSON(), j, 'read as it was saved'); ok(JSON.parse(model({}).toJSON()).version < Md.VERSION_BARS4, 'not where nobody chose it');
  let no = ''; try { m.change('b', (tx) => { tx.setRcSettings({ sheet: 'x' }); return true; }); } catch (e) { no = e.message; } ok(/Sheets of the concrete/.test(no), 'junk is refused by its name', no); const k = JSON.parse(j); k.rc.settings.sheet = 7; const r = new Md.Model(), said = r.load(JSON.stringify(k)); ok(r.state.rc.settings.sheet === undefined, 'and dropped from a file', said);
  m.change('back', (tx) => { tx.setRcSettings({ sheet: null }); return true; }); eq(m.state.rc.settings.sheet, undefined, 'the way back'); m.undo(); eq(m.toJSON(), j, 'undone'); const o = B2.withoutBars2(m.state); eq([o.left, o.state.rc.settings.sheet], [['how the sheets of the concrete are laid out'], undefined], 'left out of the copy for 0.10, and said'); eq(Cw.plainly(2, 'settings.sheet'), 'names clear of the bars in the columns only', 'in words for the others');
  const e = Md.emptyState('t'), n = new Md.Model({ ...e, sheetSetup: newSetup(e.sheetSetup) }), v = JSON.parse(n.toJSON()).rc?.settings?.sheet; n.change('c', (tx) => { tx.addRc({ kind: 'column', x: 0, y: 0, z0: 0, z1: 3000 }); return true; }); eq([n.state.rc.settings.sheet, v === undefined], [3, true], 'a new project has it, from its first concrete on');
}
{ // 4. a beam over many columns: no figure of the stirrups or the spans over another, nor so near that two read as one ('50' and '50' as '5050'), on every paper
  const flat = (s) => s.items.filter((i) => i.k === 'text' && !i.rot && !/#/.test(i.s)).map((t) => ({ s: t.s, b: box(t) })), tight = (s) => { const l = flat(s), out = []; l.forEach((a, i) => l.slice(i + 1).forEach((b) => { if (a.b[0] < b.b[2] + 1.2 && b.b[0] < a.b[2] + 1.2 && a.b[1] < b.b[3] && b.b[1] < a.b[3]) out.push(a.s + ' | ' + b.s); })); return out; };
  for (const [n, p] of [[2, 6000], [3, 5000], [5, 6000], [5, 5000], [7, 5000], [9, 4000]]) for (const paper of ['A4', 'A3', 'A3-P', 'A1', 'ANSI-B']) {
    const m = new Md.Model(Md.emptyState('t')); m.change('x', (tx) => { tx.setRcSettings({ fit: 'x' }); for (let i = 0; i <= n; i++) tx.addRc({ kind: 'column', x: i * p, y: 0, z0: 0, z1: 3000, w: 400, d: 400 }); tx.addRc({ kind: 'beam', a: [0, 0, 3000], b: [n * p, 0, 3000], w: 300, h: 600 }); return true; });
    const rb = Rd.rcBuild(m.state), b = rb.items.at(-1), s = Sh.elementSheet({ el: b.el, res: b.res, marks: rb.schedule.byElement.get(b.el.id), notes: Rd.sheetNotes(b), n: 1, total: 1 }, { paper: P.paperOf(paper), textWidth: Pdf.textWidth, w: (k, v) => I.t(k, v), model: 'm', ref: 'r', date: 'd', bar: Rd.barOf, barLabel: String, shapeCode: String, scheduleDims: (a, d) => d, codeName: 'c' });
    eq(tight(s), [], n + ' spans of ' + p + ' on ' + paper); ok(s.dims.filter((d) => d.value === n * p).length === 1 && s.dims.filter((d) => d.value === 50).length === 2 * n, n + ' spans on ' + paper + ': every dimension is there');
  }
}
console.log('detailcraft bar7 sheets: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
