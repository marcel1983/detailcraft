#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-frame-made.mjs — the load combinations: which ones the program made and which were typed, from which cases, what each is for, and their labels. No browser.
 *   node bin/test-detailcraft-frame-made.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href);
let bad = 0, n = 0;
const ok = (v, what) => { n++; if (!v) { bad++; console.log('FAIL ' + what); } }, eq = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), `${what}: ${JSON.stringify(a)} for ${JSON.stringify(b)}`);
const AN = await load('analysis.js'), MA = await load('frame/frame-made.js'), GC = await load('frame/frame-combos.js'), A7 = await load('frame/combos-asce7.js'), FD = await load('frame/frame-design.js'), BX = await load('frame/frame-box.js'), ST = await load('frame/frame-stop.js'), SO = await load('aisc/solved.js'), Md = await load('model.js'), OL = await load('older-copy.js'), NW = await load('analysis-newer.js'), PL = await load('frame/frame-loads-panel.js'), CP = await load('frame/frame-panel.js'), ME = await load('cmp-merge.js'), RP = await load('frame/frame-report.js');
const en = JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')), t = (k, v = {}) => { let s = en[k]; if (s === undefined) return '??' + k; if (typeof s === 'object') s = s[v.n === 1 ? 'one' : 'other']; return s.replace(/\{(\w+)\}/g, (m, q) => (v[q] ?? m)); };
const cases = (kinds) => kinds.map((k, i) => ({ id: 'C' + i, name: k + i, kind: k, selfWeight: 0, loads: [] })), all = cases(['dead', 'live', 'snow', 'wind', 'seismic']);

{ // the numbers of the combinations
  const g = GC.generateCombos('asce-aisc', all, { SDS: 1 }).combos.filter((c) => c.limit === 'strength'), byClause = (re) => g.filter((c) => re.test(c.clause)), f = (c, id) => c.factors.find((q) => q.case === id)?.f;
  ok(byClause(/2\.3\.1 \(5\)/).length && byClause(/2\.3\.1 \(5\)/).every((c) => f(c, 'C0') === 0.9 && Math.abs(f(c, 'C3')) === 1), '0.9D + W is 2.3.1 (5)'); ok(byClause(/2\.3\.6 \(6\)/).every((c) => f(c, 'C0') === 1.4 && f(c, 'C4')) && byClause(/2\.3\.6 \(6\)/).length, '1.2D + Ev + E is 2.3.6 (6)'); ok(byClause(/2\.3\.6 \(7\)/).every((c) => f(c, 'C0') === 0.7 && f(c, 'C4')) && byClause(/2\.3\.6 \(7\)/).length, '0.9D − Ev + E is 2.3.6 (7)');
  ok(g.every((c) => !c.factors.some((q) => q.case === 'C4') === !/2\.3\.6/.test(c.clause)), 'earthquake only in 2.3.6');
  const l = A7.asce7Combos(all, { SDS: 1, Omega0: 3 }).combos, a = A7.asce7Combos(all, { method: 'asd', SDS: 1 }).combos; ok(l.some((c) => c.clause === 'ASCE 7 2.3.1 (5)' && f(c, 'C0') === 0.9) && l.some((c) => /2\.3\.6 \(6\) 1\.2D/.test(c.clause)) && l.some((c) => /2\.3\.6 \(7\)/.test(c.clause)) && !l.some((c) => /2\.3\.6 \(5\)|2\.3\.1 \(6\)/.test(c.clause)), 'the same in the other maker');
  eq([...new Set(a.filter((c) => f(c, 'C4')).map((c) => /\((\w+)\)/.exec(c.clause)[1]))], ['8', '9', '10'], 'allowable stress with earthquake'); ok(a.filter((c) => /\(10\)/.test(c.clause)).every((c) => Math.abs(f(c, 'C0') - 0.46) < 1e-9 && Math.abs(f(c, 'C4')) === 0.7), 'their factors as before');
}
{ // whose they are
  const g = GC.generateCombos('asce-aisc', all).combos, typed = { id: 'K1', name: 'mine', factors: [{ case: 'C0', f: 1.1 }], use: 'strength' };
  ok(!MA.isMade(typed) && MA.isMade(g[0]) && MA.isMade({ id: 'A7-3', name: 'ASD (1)', factors: [] }) && !MA.isMade({ id: 'x', limit: 'strength', clause: '', factors: [] }), 'made or typed, also in an old file');
  const one = MA.putMade([typed], g, 'asce7-16', { cases: all }), two = MA.putMade(one, g, 'asce7-16', { cases: all }); eq(one, two, 'made twice is made once'); eq(one[0], typed, 'the typed one stays'); ok(one.slice(1).every((c) => c.made === 'asce7-16' && /^[0-9a-f]{16}$/.test(c.of)), 'marked');
  const clash = MA.putMade([{ ...typed, id: 'k1' }], g, 'asce7-16', { cases: all }); ok(new Set(clash.map((c) => c.id)).size === clash.length && clash.length === g.length + 1, 'none lost by its name');
  const kind = (k, v) => all.map((c, i) => (i === k ? { ...c, kind: v } : c)); ok(MA.stampOf({ cases: all }) === MA.stampOf({ cases: [...all].reverse().map((c) => ({ ...c, name: 'x' })) }) && MA.stampOf({ cases: all }) === MA.stampOf({ cases: [...all, { id: 'Z', kind: 'other' }] }), 'names, order and an Other case change nothing'); ok(MA.stampOf({ cases: all }) !== MA.stampOf({ cases: kind(1, 'roof') }) && MA.stampOf({ cases: all }) !== MA.stampOf({ cases: all.slice(1) }) && MA.stampOf({ cases: all }) !== MA.stampOf({ cases: kind(1, 'other') }), 'a type or a case does');
  eq([MA.useOf(typed), MA.useOf({ ...typed, use: undefined }), MA.useOf({ id: 'A7-1', name: 'ASD (1)' }), MA.useOf({ id: 'K', name: 'ASD mine', use: 'none' })], ['strength', 'none', 'asd', 'none'], 'what each is for');
}
// ---- the buttons, with a panel that is only its functions ----
const node = () => { const e = { children: [], dataset: {}, style: {}, classList: { add() {}, remove() {} }, append(...x) { this.children.push(...x); }, setAttribute() {}, addEventListener() {} }; return e; };
const buttons = {}; const el = (tag, attrs = {}, ...kids) => { const e = Object.assign(node(), { tag, attrs }); e.children = kids; for (const k of Object.keys(attrs)) if (k.startsWith('data-fa-') && attrs.onclick) buttons[k] = attrs.onclick; return e; };
function lrfd(A, method = 'lrfd') {
  let cur = structuredClone(A); cur.loads = { ...PL.DEFAULT_LOADS, combos: { method } };
  const ui = { el, t, C: {}, host: { print() {}, state: () => ({}) }, sel: () => null, btn: (label, fn, at = {}) => { for (const k of Object.keys(at)) buttons[k] = fn; return null; }, link: () => null, head: () => null, field: () => null, note: () => null, table: () => null, td: () => null, current: () => cur, change: (_l, fn) => { fn(cur); return true; }, rerender() {}, result: () => null, stale: () => false, run() {} };
  const p = PL.loadsPanel(ui); p.blocks(); buttons['data-fa-ld-combos'](); return AN.cleanAnalysis(cur);
}
const base = () => AN.cleanAnalysis({ ...AN.ANALYSIS_DEFAULTS((k) => k), cases: all, combos: [{ id: 'K1', name: 'mine', factors: [{ case: 'C0', f: 1 }], use: 'service' }], design: { code: 'asce-aisc' } });
{
  const A = base(); A.combos = MA.putMade(A.combos, GC.generateCombos('asce-aisc', all).combos, 'asce7-16', A); const serv = (a) => a.combos.filter((c) => c.limit === 'service'), had = serv(A);
  const B = lrfd(A); ok(had.length > 2, 'there are some'); eq(serv(B), had, 'making the LRFD ones leaves the service ones'); ok(B.combos.some((c) => /^A7-/.test(c.id)) && B.combos.filter((c) => c.limit === 'strength').every((c) => /^A7-/.test(c.id)) && B.combos[0].id === 'K1', 'the strength ones are the new ones, the typed one stays'); ok(!ST.stopOf(B), 'nothing stops');
  A.cases[1].kind = 'roof'; ok(ST.stopOf(A)?.code === 'cases-changed', 'a type was changed'); const C = lrfd(A); ok(!ST.stopOf(C) && serv(C).length && serv(C).every((c) => !MA.staleOf(c, C)), 'made again, the service ones with them');
  const D = lrfd(C, 'asd'); ok(D.combos.some((c) => MA.useOf(c) === 'asd') && D.combos.filter((c) => MA.useOf(c) === 'asd').every((c) => c.made && c.of), 'ASD ones are marked too'); D.cases[0].kind = 'live'; ok(ST.stopOf(D, 'ASD')?.code === 'cases-changed', 'and stop only the connections in ASD');
}
{ // the checks
  const mem = [{ id: 'B', name: 'B', type: 'beam', profile: 'W16x26', start: [0, 0, 0], end: [6000, 0, 0], rotation: 0, material: 'A992' }], state = { name: 't', members: mem, connections: [], profiles: [], plates: [] }, udl = (w) => ({ type: 'udl', member: 'B', dir: 'Z', w });
  const an = (kind, more) => AN.cleanAnalysis({ ...AN.ANALYSIS_DEFAULTS((k) => k), beamEnds: 'rigid', supports: [{ at: [0, 0, 0], fix: [1, 1, 1, 1, 1, 1].map(Boolean) }, { at: [6000, 0, 0], fix: [1, 1, 1, 1, 1, 1].map(Boolean) }], cases: [{ id: 'D', name: 'Dead', kind: 'dead', selfWeight: 0, loads: [udl(-3)] }, { id: 'F', name: 'Floor', kind, selfWeight: 0, loads: [udl(-20)] }], ...more });
  const run = (a) => { const r = AN.analyse(state, a), res = FD.checkFrame(r.frame.model, r.sol, { code: 'asce-aisc' }); return { r, res, box: BX.boxTexts(BX.boxOf({ frame: r.frame, sol: r.sol, steel: res.ok ? res : null, cases: a.cases, combos: a.combos }), t) }; }, made = (a) => ({ ...a, combos: MA.putMade([], GC.generateCombos('asce-aisc', a.cases).combos, 'asce7-16', a) });
  const o = run(made(an('other'))), l = run(made(an('live'))); ok(o.res.ok && l.res.ok && o.res.members[0].util < 0.3 * l.res.members[0].util, 'an Other case is in no combination'); ok(o.box.some((s) => /Floor/.test(s)), 'and the box names it: ' + o.box.join(' | ')); ok(!l.box.some((s) => /Floor/.test(s)), 'only then');
  const later = made(an('other')); later.cases[1].kind = 'live'; ok(run(later).res.error === 'cases-changed', 'its type changed after: refused'); ok(run({ ...later, combos: later.combos.map(({ of: _o, made: _m, ...c }) => c) }).res.ok, 'an old project does not say from which cases: no refusal');
  const T = (use) => run(an('live', { combos: [{ id: 'K1', name: '1.2D+1.6L', factors: [{ case: 'D', f: 1.2 }, { case: 'F', f: 1.6 }], ...(use ? { use } : {}) }] })); ok(T().res.error === 'no-combos' && T('none').res.error === 'no-combos' && T('service').res.error === 'no-combos', 'a typed one that is not for strength is not used'); eq(T('strength').res.members[0].util, l.res.members[0].util, 'one that is gives what the made one gives'); ok(T('strength').res.members[0].status !== undefined && !T('strength').res.clauses.includes(''), 'without a clause');
  const asd = an('live', { combos: MA.putMade([], A7.asce7Combos(all.slice(0, 2).map((c, i) => ({ ...c, id: ['D', 'F'][i] })), { method: 'asd' }).combos, 'asce7-16', an('live')) }), q = run(asd); ok(q.res.error === 'no-combos', 'ASD ones are not compared with LRFD strengths'); ok(SO.combosFor(q.r.frame, q.r.sol, 'ASD').length && !SO.combosFor(q.r.frame, q.r.sol, 'LRFD').length, 'the connections take them in ASD'); asd.cases[1].kind = 'roof'; const w = run(asd); ok(!SO.combosFor(w.r.frame, w.r.sol, 'ASD').length && !w.r.frame.model.stop, 'not when they are of other cases');
  const text = JSON.stringify(RP.reportTables(RP.reportData(q.r.frame.model, q.r.sol), t, { model: q.r.frame.model })); ok(text.includes('ASD: not checked') && !text.includes('??'), 'the report says it');
}
{ // stored
  const put = (a) => { const m = new Md.Model(); m.change('a', (tx) => { tx.s.analysis = AN.cleanAnalysis(a); return true; }); return m; }, plain = { ...AN.ANALYSIS_DEFAULTS((k) => k), cases: all, combos: GC.generateCombos('asce-aisc', all).combos }, m0 = put(plain), v = (m) => JSON.parse(m.toJSON()).version;
  ok(v(m0) < 39 && !/"made"|"use"|"of"/.test(m0.toJSON()), 'an old project is saved as before: version ' + v(m0)); const A = base(); A.combos = MA.putMade(A.combos, plain.combos, 'asce7-16', { cases: all }); const m = put(A); ok(v(m) === 42, 'file version 42'); const back = new Md.Model(); back.load(m.toJSON()); ok(back.toJSON() === m.toJSON(), 'opened and saved again the same');
  m.undo(); ok(v(m) < 39, 'undone'); m.redo(); ok(v(m) === 42, 'and done again'); for (const k of [36, 37, 39]) { let no = ''; try { Md.readModel({ ...JSON.parse(m0.toJSON()), version: k }); } catch (e) { no = e.message; } ok(no, 'a file of other work is refused: ' + k); }
  ok(v(put({ ...plain, fem: { modes: 6, pieces: 4 } })) === 42 && v(put({ ...plain, design: { code: 'asce-aisc', a500New: true } })) === 42 && v(put({ ...plain, fem: { modes: 6 } })) < 39, 'also the frequencies and the round tubes');
  const old = NW.withoutNewerAnalysis(m.state); ok(!NW.usesNewerAnalysis(old) && old.analysis.combos.length === m.state.analysis.combos.length && MA.isMade(old.analysis.combos[1]) && NW.withoutNewerAnalysis(m0.state) === null && NW.usesNewerAnalysis(m.state), 'the copy for 0.10');
  const dirt = AN.cleanAnalysis({ ...plain, combos: [{ id: 'a', name: 'a', factors: [], made: 'me', use: 'all' }, { id: 'b', name: 'b', factors: [], made: 'asce7-16', of: '<b>', use: 'strength' }, { id: 'c', name: 'c', factors: [], use: { x: 1 } }, { id: 'd', name: 'd', factors: [], limit: 'strength', clause: 'x', use: 'service' }] }).combos; eq(dirt.map((c) => [c.made, c.of, c.use]), [[null, null, null], ['asce7-16', null, null], [null, null, null], [null, null, null]].map((r) => r.map((x) => x ?? undefined)), 'a file of a stranger');
  // two people: one makes the combinations while the other changes the type of a case
  const X = structuredClone(m0.state), Y = structuredClone(m0.state); X.analysis.combos = A.combos; Y.analysis.cases[1].kind = 'roof'; const r = ME.merge3(m0.state, X, Y); if (!r.open) ok(ST.stopOf(r.state.analysis)?.code === 'cases-changed', 'joined, the checks stop and say it'); else ok(r.open > 0, 'or it is asked');
}
{ // the piping case of a rack is put into the combinations where it is made
  const a = base(); a.combos = MA.putMade([], GC.generateCombos('asce-aisc', all).combos, 'asce7-16', { cases: all }); const f = MA.freshOf(a); a.cases.push({ id: 'Piping', name: 'P', kind: 'dead', selfWeight: 0, loads: [] }); ok(ST.stopOf(a)); MA.restamp(a, f); ok(!ST.stopOf(a), 'they still are of these cases');
}
for (const k of ['frame.stop.cases-changed', 'aisc.solved.cases-changed', 'frame.case.other-note', 'frame.combo.use.asd']) ok(en[k], k);
console.log(`${n - bad} of ${n} checks pass`); if (bad) process.exit(1);
