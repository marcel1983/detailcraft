#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-bar2-sent.mjs — marks of bars after a list was sent (app/bar-sent.js): the same form keeps its mark, a changed bar gets a new one, a mark that went out never comes back for another bar;
 * the steel; bars read from a file; two people who sent one each; the table and the sheet of what changed; and that a project that never asked numbers as it did. Made-up models only.
 * Run: node tests/bin/test-detailcraft-bar2-sent.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), HERE = fs.existsSync(path.join(REPO, '..', 'server')) ? path.join(REPO, '..') : path.join(REPO, '..', '..');
const load = (f) => import(pathToFileURL(path.join(HERE, 'app', f)).href), strings = (l) => JSON.parse(fs.readFileSync(path.join(HERE, 'app/lang', l + '.json'), 'utf8'));
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (x === undefined ? '' : ': ' + JSON.stringify(x).slice(0, 500))); } return !!c; }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, [a, b]);
const I = await load('i18n.js'); I.init({ strings: strings('en') });
const Md = await load('model.js'), Rd = await load('rc-detail.js'), Rb = await load('rebar.js'), B2 = await load('bars2.js'), Bl = await load('bar-list-rec.js'), Bs = await load('bar-sent.js'), Ui = await load('bar-sent-ui.js'), P = await load('paper.js'), Pdf = await load('pdf.js'), Fr = await load('foot-rec.js');

const model = (on = true) => { const m = new Md.Model(Md.emptyState('t')); if (on) m.change('x', (tx) => { tx.setSheetSetup({ sheetGen: 3 }); return true; }); return m; }, go = (m, fn) => { let r; m.change('x', (tx) => { r = fn(tx); return true; }); return r; };
const sch = (m) => Rd.mergeSchedule(Rb.bendingSchedule(m.state.footings, B2.barWays(m.state)), Rd.rcBuild(m.state)), rows = (m) => sch(m).rows, short = (m) => rows(m).map((r) => [r.mark, r.count, Math.round(r.length)]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
const send = (m, at = '2026-12-25') => go(m, (tx) => Bl.addBarList(tx, { at, rows: Bs.listRows(rows(m)) })), col = (x, more = {}) => ({ kind: 'column', x, y: 0, z0: 0, z1: 3000, ...more }), last = (m) => Bs.since(m.state.barLists.at(-1), rows(m));

{ // 1 to 5: three equal columns; one gets more cover, goes back, goes, and another one comes
  const m = model(), ids = [0, 5000, 10000].map((x) => go(m, (tx) => tx.addRc(col(x)))); eq(short(m), [['3C1', 45, 1426], ['8C1', 24, 3775]], 'two marks'); send(m); eq(last(m).rows, [], 'nothing changed since');
  go(m, (tx) => tx.updateRc(ids[0], { cover: 50 })); eq(short(m), [['3C1', 30, 1426], ['3C2', 15, 1346], ['8C1', 24, 3775]], 'the changed ties have a new mark, the first column though it is'); eq(last(m).n, { new: 1, gone: 0, count: 1, other: 0 }, 'and it is said');
  go(m, (tx) => tx.updateRc(ids[0], { cover: 40 })); eq(short(m)[0], ['3C1', 45, 1426], 'the same form again: the same mark');
  go(m, (tx) => tx.updateRc(ids[1], { x: 7000, rot: 30 })); eq(last(m).rows, [], 'a column moved and turned changes nothing');
  go(m, (tx) => { tx.addRc(col(0, { w: 500, d: 500 })); tx.removeRc(ids); }); eq(short(m).map((r) => r[0]), ['3C2', '8C1'], 'a mark that went out is not given to another tie'); eq(last(m).n, { new: 1, gone: 1, count: 1, other: 0 }, 'new, gone, and fewer');
  const at = m.toJSON(); send(m, '2026-12-26'); eq(m.state.barLists.map((l) => l.no), [1, 2], 'a second list'); m.undo(); eq(m.toJSON(), at, 'undone'); m.redo(); go(m, (tx) => tx.updateRc(m.state.rc.elements[0].id, { cover: 60 })); ok(rows(m).some((r) => r.mark === '3C3'), 'neither one of the second');
  const r = Md.readModel(m.toJSON()); eq(r.state.barLists.map((l) => l.rows.length), [2, 2], 'opened again, whole'); eq(short(new Md.Model(r.state)), short(m), 'with the same marks');
}
{ // how many: 40 sent, 52 now
  const m = model(); go(m, (tx) => tx.addRc(col(0))); send(m); go(m, (tx) => tx.addRc(col(5000))); const t = Ui.changeTable(last(m)); eq(t.find((r) => r[0] === '3C1').slice(0, 5), ['3C1', 'another quantity', '15', '30', '+15'], 'the difference', t);
  const s = Ui.changeSheets(last(m), { paper: P.paperOf('a3'), textWidth: Pdf.textWidth, ...Ui.changeHead(m.state.barLists.at(-1)), model: 'm', ref: 'r', date: 'd', bar: Rd.barOf, barLabel: String, shapeCode: String, scheduleDims: (a, d) => d }); ok(s.length === 1 && /before 15, now 30/.test(JSON.stringify(s)), 'and its sheet'); ok(!/\{\w+\}/.test(JSON.stringify(s)), 'whole words');
  for (const l of ['en', 'es-MX', 'es-ES']) { I.init({ strings: { ...strings('en'), ...strings(l) } }); const h = Ui.changeHead({ no: 99, at: '2026-12-25 04:21' }); ok(Pdf.textWidth(h.title, 3, true) < 86 && /2026-12-25 04:21/.test(h.sub) && Pdf.textWidth(h.sub, 3) < 230, l + ': the title stays in its half of the title block, the day is over the list', [Pdf.textWidth(h.title, 3, true), Pdf.textWidth(h.sub, 3)]); } I.init({ strings: strings('en') });
}
{ // 6. the steel
  const two = (m) => { go(m, (tx) => { tx.addFooting({ x: 0, y: 0, top: 0, L: 2400, B: 2400, H: 500, fy: 420, peds: [structuredClone(Fr.PED_DEFAULTS)] }); tx.addFooting({ x: 5000, y: 0, top: 0, L: 2400, B: 2400, H: 500, fy: 550, peds: [structuredClone(Fr.PED_DEFAULTS)] }); }); return rows(m); };
  const old = two(model(false)), now = two(model()); ok(now.length === 2 * old.length, 'one mark for both as it was; two where the lists are the newer way', [old.length, now.length]); ok(now.every((r) => /fy (420|550)/.test(r.roles.join())), 'and each row says which'); ok(old.every((r) => !/fy/.test(r.roles.join())), 'nothing said in the older way');
  const m = model(); go(m, (tx) => tx.addRc(col(0))); send(m); const a = short(m), set = (s) => go(m, (tx) => tx.setRcSettings(s));
  set({ grade: { name: 'ASTM A706 Gr 60', fy: 420 } }); eq(short(m), a, 'a name given afterwards changes no mark'); send(m, '2026-12-26'); set({ grade: { name: 'ASTM A615 Gr 60', fy: 420 } }); ok(short(m).every((r) => !a.some((q) => q[0] === r[0])), 'another name is another bar', short(m)); set({ grade: { name: 'ASTM A706 Gr 60', fy: 420 } }); eq(short(m), a, 'and back');
  set({ fy: 550 }); ok(short(m).every((r) => !a.some((q) => q[0] === r[0])), 'another fy is another bar', short(m));
}
{ // 7. two people sent one each: the older list has the mark, and it is said; no other bar ever stands under a mark that was sent for something else
  const m = model(); go(m, (tx) => tx.addRc(col(0))); const other = model(); go(other, (tx) => tx.addRc(col(0, { cover: 50 }))); send(m, '2026-12-24'); send(other, '2026-12-25');
  const s = structuredClone(m.state); s.barLists.push({ ...structuredClone(other.state.barLists[0]), id: 'bl-9' }); s.rc.elements.push({ ...structuredClone(s.rc.elements[0]), id: 'r9', x: 9000, cover: 50 }); const j = new Md.Model(s);
  eq(Bs.sentTwice(j.state.barLists), [{ m: '3C1', lists: [1] }], 'said'); eq(short(j).map((r) => [r[0], r[2]]), [['3C1', 1426], ['3C2', 1346], ['8C1', 3775]], 'the first list keeps it');
  send(j, '2026-12-26'); eq(Bs.sentTwice(j.state.barLists).length, 1, 'still said'); eq(last(j).rows, [], 'and the next list has it right');
}
{ // 8. bars read from a file: their own mark, but not one that was sent for something else
  const loose = (mark, L) => ({ bar: '#5', db: 15.875, rc: 40, pts: [[0, 0, 0], [L, 0, 0]], mark }), m = model(); go(m, (tx) => tx.addRc(col(0)));
  go(m, (tx) => tx.addLoose([loose('A1', 2000), loose('A2', 2500)])); {
    ok(['A1', 'A2'].every((k) => rows(m).some((r) => r.mark === k)), 'their own marks'); send(m); const s = structuredClone(m.state); s.rc.loose = [{ ...s.rc.loose[0], mark: 'A2' }, { ...s.rc.loose[1], mark: '3C1' }]; const n = new Md.Model(s), r = rows(n).filter((x) => x.kind === 'loose');
    eq(r.map((x) => [x.mark, Math.round(x.length), x.fileMark]), [['A1', 2000, 'A2'], ['A2', 2500, '3C1']], 'each bar has the mark it went out with');
  }
}
{ // 9. at random: whatever is changed, a mark that was sent only ever stands for the bar it was sent for, no mark stands twice, and equal bars have one mark
  const R = (() => { let s = 99; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(), pick = (l) => l[Math.floor(R() * l.length)], held = new Map(); const m = model(); let n = 0;
  for (let k = 0; k < 6; k++) go(m, (tx) => tx.addRc(col(k * 4000)));
  for (let k = 0; k < 60; k++) {
    const l = m.state.rc.elements, e = pick(l), what = R(); if (what < 0.5) go(m, (tx) => tx.updateRc(e.id, { cover: pick([40, 50, 60]), w: pick([400, 500, 550.5]), z1: pick([3000, 3500]) })); else if (what < 0.7) go(m, (tx) => tx.addRc(col(R() * 1e5, { w: pick([400, 450]), ties: { bar: pick(['#3', '#4']) } }))); else if (what < 0.85) go(m, (tx) => tx.addFooting({ x: R() * 1e5, y: 9000, top: 0, L: pick([2000, 2400.5]), B: 2000, H: 500 })); else send(m);
    const q = rows(m); if (new Set(q.map((r) => r.mark)).size !== q.length || new Set(q.map((r) => r.k)).size !== q.length) { ok(false, 'a mark or a form twice', q.map((r) => [r.mark, r.k])); break; }
    for (const x of (m.state.barLists || []).flatMap((x) => x.rows)) held.set(x.m, x.k); for (const r of q) if (held.has(r.mark)) { n++; if (held.get(r.mark) !== r.k) { ok(false, 'a sent mark on another bar', r); k = 99; break; } } else if ([...held.values()].includes(r.k)) { ok(false, 'a form that was sent has another mark', r); k = 99; break; }
  }
  ok(n > 100, 'looked at', n); eq(Bs.sentTwice(m.state.barLists), [], 'none was sent twice');
}
{ // 10. what is refused, and what never asked
  const m = model(); let e = ''; go(m, (tx) => tx.addRc(col(0))); try { go(m, (tx) => Bl.addBarList(tx, { at: '2026-12-25', rows: [] })); } catch (x) { e = x.message; } ok(e, 'an empty list'); eq(Bs.twiceNow([{ mark: 'a' }, { mark: 'b' }, { mark: 'a' }]), ['a'], 'a mark that stands twice is named');
  const row = Bs.listRows(rows(m))[0]; eq([Bl.cleanBarList({ at: '2026-12-25', rows: [{ ...row, f: 'x' }] }), Bl.cleanBarList({ at: '2026-12-25', rows: [row] })?.rec.rows.length], [null, 1], 'an fy that is no number is not read');
  const o = model(false); go(o, (tx) => tx.addRc(col(0))); eq([B2.barWays(o.state).book, 'k' in rows(o)[0]], [null, false], 'the older way: nothing of it');
  for (const l of ['es-MX', 'es-ES']) { I.init({ strings: { ...strings('en'), ...strings(l) } }); send(m); go(m, (tx) => tx.addRc(col(8000, { cover: 60 }))); ok(!/\{\w+\}|bar2\./.test(JSON.stringify(Ui.changeTable(last(m)))), l + ': whole words'); }
}
console.log('detailcraft bar2 sent: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
