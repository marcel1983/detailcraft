#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-aisc-report.mjs — around the AISC 360-22 check of a connection: the forces of a solved frame against statics (kN, kN·m; within 1e-3), the check data through
 * save, load, undo, copy and templates, units, the words of every row in English and both kinds of Spanish, and the report as PDF and CSV.
 *   node bin/test-detailcraft-aisc-report.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const APP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), read = (f) => fs.readFileSync(path.join(APP, f), 'utf8'), lang = (l) => JSON.parse(read('lang/' + l + '.json'));
const I = await load('i18n.js'); I.init({ strings: lang('en') }); const { t } = I;
const { Model, starterState } = await load('model.js'), { build } = await load('build.js'), AN = await load('analysis.js'), J = await load('joint-check.js'); await load('conn-all.js');
const S = await load('aisc/solved.js'), X = await load('aisc/check.js'), R = await load('aisc/report.js'), { cleanDesign, designTemplate } = await load('conn-design.js'), { eqText } = await load('aisc/strength.js');
const { generateCombos } = await load('frame/frame-combos.js'), { asce7Combos } = await load('frame/combos-asce7.js'), { cleanDesign: frameDesign } = await load('frame/frame-design.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } };
const near = (a, b, m, e = 1e-3) => ok(Math.abs(a - b) <= e, m + ': ' + a + ' for ' + b);

// ---- the forces of a solved frame: a 5 m beam between two columns, 20 kN/m down and 3 kN/m sideways as the live load; the beam drawn either way and turned about the vertical
function frame(type, { flip = false, turn = 0, w = 20 } = {}) {
  const m = new Model(starterState()), c = Math.cos(turn * Math.PI / 180), s = Math.sin(turn * Math.PI / 180), at = (x, z) => [x * c + 500, x * s - 300, z];
  const col = (x) => m.change('c', (tx) => tx.addMember({ type: 'column', profile: 'W12x50', material: 'A992', rotation: turn, start: at(x, 0), end: at(x, 3000) })), A = col(0), B = col(5000);
  const beam = m.change('b', (tx) => tx.addMember({ type: 'beam', profile: 'W16x26', material: 'A992', start: at(flip ? 5000 : 0, 3000), end: at(flip ? 0 : 5000, 3000) }));
  const ends = [['start', flip ? B : A], ['end', flip ? A : B]].map(([end, column]) => m.change('j', (tx) => tx.addConnection({ type, beam, end, column }))), base = m.change('j', (tx) => tx.addConnection({ type: 'baseplate', column: A }));
  m.change('l', (tx) => {
    const a = AN.ANALYSIS_DEFAULTS(), cases = a.cases.map((q) => (q.kind === 'live' ? { ...q, loads: [{ type: 'udl', member: beam, dir: 'Z', w: -w }] } : q)), k = cases.map((q) => ({ id: q.id, name: q.name, kind: q.kind }));
    tx.s.analysis = { ...a, cases, design: frameDesign({ code: 'asce-aisc' }), combos: [...generateCombos('asce-aisc', k, {}).combos, ...asce7Combos(k, { method: 'asd' }).combos] };
  });
  const built = build(m.state), r = AN.analyse(m.state, m.state.analysis), get = (id) => m.state.connections.find((q) => q.id === id);
  return { m, built, r, beam, A, B, ends, base, get, cases: (id, method = 'LRFD') => S.solvedCases(m.state, get(id), built, r.frame, r.sol, method) };
}
const last = (q) => q.cases.at(-1);
const F0 = frame('sheartab'), l0 = last(F0.cases(F0.ends[0])), self = (l0.V - 1.6 * 20 * 5 / 2) / 1.2;
ok(self > 0.5 && self < 1.5, 'the rest of the shear is half of the beam\'s own weight, 26 lb/ft: ' + self); near(self, 38.7 * 9.80665 * 5 / 2 / 1e3, 'half of 5 m of W16x26', 0.03);
for (const o of [{}, { flip: true }, { turn: 37 }, { turn: 90 }, { flip: true, turn: 200 }]) {
  const F = frame('sheartab', o), a = last(F.cases(F.ends[0])), b = last(F.cases(F.ends[1])), n = JSON.stringify(o);
  near(a.V, l0.V, 'the shear bears down, V > 0, whichever way the beam is drawn ' + n); near(b.V, l0.V, 'and at the other end ' + n); ok(!a.M && !a.H && !a.Mz && !a.T, 'a pinned end has no moment and nothing sideways ' + n + JSON.stringify(a));
  near(-(last(F.cases(F.base)).N), l0.V + 1.2 * 74.4 * 9.80665 * 3 / 1e3, 'the base takes the shear and the column\'s weight, N < 0 ' + n, 0.03);
  const Q = frame('moment', o), p = last(Q.cases(Q.ends[0])), q = last(Q.cases(Q.ends[1])); ok(p.M > 10 && Math.abs(p.M - q.M) < 0.05, 'a fixed end under a load down has its top in tension, M > 0, at both ends ' + n + ' ' + p.M + ' ' + q.M);
}
{ const L = F0.cases(F0.ends[0]), A = F0.cases(F0.ends[0], 'ASD'); ok(L.cases.every((q) => !/^ASD/.test(q.name)) && A.cases.length && A.cases.every((q) => /^ASD/.test(q.name)), 'combinations of the method only: ' + A.cases.map((q) => q.name)); near(Math.max(...A.cases.map((q) => q.V)), self + 50, 'ASD: D + L', 0.01);
  F0.m.change('x', (tx) => { tx.s.analysis = { ...tx.s.analysis, combos: tx.s.analysis.combos.filter((q) => q.limit) }; }); const r = AN.analyse(F0.m.state, F0.m.state.analysis); ok(S.solvedCases(F0.m.state, F0.get(F0.ends[0]), F0.built, r.frame, r.sol, 'ASD').why === 'no-combos', 'without ASD combinations it says so, and takes no others');
  ok(S.solvedCases(F0.m.state, F0.get(F0.ends[0]), F0.built, { ...r.frame, parts: new Map() }, r.sol, 'LRFD').why === 'not-in-analysis', 'a member that is not in the analysis has no forces'); }
// every connection against the frame: US steels by AISC, and the same answer as with the cases typed
{ const F = frame('sheartab'), rows = J.checkAll(F.m.state, F.built, F.r.frame, F.r.sol), one = rows.find((q) => q.conn === F.ends[0]); ok(rows.length === 3 && rows.every((q) => q.aisc), 'three connections, by AISC');
  const typed = X.checkCases(F.m.state, F.get(F.ends[0]), F.built, F.cases(F.ends[0]).cases); near(one.util, typed.summary.worst, 'the same ratio', 1e-9); ok(rows.find((q) => q.type === 'baseplate').status !== 'ok', 'a base never passes: its concrete is not checked');
  const H = frame('sheartab', { w: 300 }); ok(J.checkAll(H.m.state, H.built, H.r.frame, H.r.sol).filter((q) => q.type === 'sheartab').every((q) => q.status === 'fail' && q.util > 1.2), '300 kN/m: over 1');
  const many = Array.from({ length: 70 }, (_, i) => ({ name: 'c' + i, V: i })), kept = S.worstCases(F.m.state, F.get(F.ends[0]), F.built, many); ok(kept.length === 50 && kept.some((q) => q.V === 69) && !kept.some((q) => q.V === 3), 'of 70 cases the 50 that use the joint most are kept'); }

// ---- the check data: save and load, undo, a template, nothing by itself
const D = { method: 'ASD', cases: [{ name: 'Wind', V: 12.5, N: -3, M: 1, H: 0.5, Mz: 0.25, T: 0.125 }], thread: 'X', slip: { class: 'B', ns: 1 }, fexx: 551.58, deform: false, weldMethod: 'ic', boltMethod: 'elastic', fc: 27.58, a2: 640000 };
ok(JSON.stringify(cleanDesign(D)) === JSON.stringify(cleanDesign(cleanDesign(D))) && Object.keys(D).every((k) => JSON.stringify(cleanDesign(D)[k]) === JSON.stringify(D[k])), 'the check data reads as it was written');
ok(!('cases' in designTemplate(D)) && designTemplate(D).fc === 27.58, 'a template keeps how, not the forces'); for (const bad of [{ fc: -1 }, { fc: 'x' }, { a2: {} }, { a2: -5 }, { boltMethod: 'magic' }, { fc: 1e9 }]) ok(cleanDesign(bad) === null, 'refused: ' + JSON.stringify(bad));
{ const F = frame('sheartab'), { m } = F, id = F.ends[0], before = JSON.stringify(m.state.connections), h0 = X.modelHash(m.state, F.get(id));
  ok(!before.includes('"design"'), 'a connection nobody checks has no check data'); m.change('d', (tx) => tx.setConnFields(id, { design: D }));
  const h1 = X.modelHash(m.state, m.state.connections.find((q) => q.id === id)); ok(h1 !== h0 && /^[0-9a-f]{8}$/.test(h1), 'the hash follows the check data');
  const m2 = new Model(starterState()); m2.load(m.toJSON()); const c2 = m2.state.connections.find((q) => q.id === id); ok(JSON.stringify(c2.design) === JSON.stringify(cleanDesign(D)), 'saved and opened'); ok(X.modelHash(m2.state, c2) === h1, 'and the same hash');
  m.change('p', (tx) => tx.updateMember(F.beam, { profile: 'W16x31' })); ok(X.modelHash(m.state, m.state.connections.find((q) => q.id === id)) !== h1, 'another section, another hash'); m.undo(); ok(X.modelHash(m.state, m.state.connections.find((q) => q.id === id)) === h1, 'undone: the hash of before'); m.undo(); ok(JSON.stringify(m.state.connections) === before, 'undone: no check data'); }

// ---- words: every limit state, place, reason, note and assumption the code can answer has a text in the three languages, and no fill is left open
{ const src = ['joints', 'kinds', 'kinds-more', 'kinds-welded', 'stiffeners', 'check', 'seismic', 'seismic-data', 'seismic-rows', 'seismic-beam', 'seismic-ep', 'seismic-column'].map((f) => read('aisc/' + f + '.js')).join('\n'), of = (re) => [...src.matchAll(re)].map((q) => q[1]), keys = new Set();
  for (const k of of(/R\.(?:add|limit|open)\('([A-Za-z]+)'/g)) keys.add('ls.' + k); for (const k of ['V', 'N', 'M', 'H', 'Mz', 'T']) keys.add('ls.force' + k); keys.delete('ls.force');
  for (const k of of(/R\.(?:add|limit|open)\([^,]+, '([a-z-]+)'/g)) if (!k.endsWith('-')) keys.add('pl.' + k); for (const k of of(/place: '([a-z-]+)'/g)) keys.add('pl.' + k); for (const n of ['bolts', 'plate']) for (const k of ['top', 'bottom', 'web']) keys.add('pl.' + n + '-' + k); for (const k of ['top', 'bottom']) keys.add('pl.weld-' + k);
  for (const k of of(/R\.open\([^;]*?, '[^']*', '([a-z][a-z-]*)'[,)]/g)) keys.add('why.' + k); for (const k of ['v', 'n', 'm', 'h', 'mz', 't']) keys.add('why.force-' + k); keys.delete('why.force-'); for (const k of ['number', 'hole-size', 'hole-slip', 'k-dt', 'k-steel', 'prying-shape', 'base-size', 'base-no-anchors', 'weld-lines', 'not-built']) keys.add('why.' + k);
  for (const k of of(/say\('([a-z0-9-]+)'/g)) keys.add('as.' + k); for (const k of ['ca-one', 'ca-two', 'splice-share', 'splice-web', 'st-conventional', 'st-extended']) keys.add('as.' + k); for (const k of of(/'(st-(?:lines|count|pitch|a|holes|leh|thick|axial))'/g)) keys.add('st.' + k);
  for (const k of ['worst-bolt', 'elastic', 'ductile', 'base-full', 'path-u', 'path-l', 'path-ll']) keys.add('note.' + k);
  for (const k of [...keys]) if (k.endsWith('-')) keys.delete(k);   // the start of a name
  ok(keys.size > 150, 'keys found in the code: ' + keys.size);
  for (const l of ['en', 'es-MX', 'es-ES']) { const s = lang(l), gone = [...keys].filter((k) => !s['aisc.' + k]); ok(!gone.length, l + ' lacks ' + gone.join(', ')); const own = Object.keys(lang('en')).filter((k) => k.startsWith('aisc.')); ok(own.every((k) => s[k]), l + ' has every text of the check'); }
  const uiSrc = read('aisc-check-ui.js') + read('aisc/report.js'), used = [...uiSrc.matchAll(/'(aisc\.[a-z0-9.-]*[a-z0-9])'/gi)].map((q) => q[1]), en = lang('en'); ok(used.every((k) => en[k] || Object.keys(en).some((x) => x.startsWith(k + '.'))), 'every text of the panel is there: ' + used.filter((k) => !en[k])); }

// ---- units and names of equations
ok(R.show(4448.2216, 'N', 'us') === '1.0' && R.show(25.4, 'mm', 'us') === '1.000' && R.show(344.738, 'MPa', 'us') === '50.0' && R.show(112984.83, 'Nmm', 'us') === '1.0' && R.show(12345, 'N', 'si') === '12.3', 'kip, in., ksi, kip-in. and kN');
for (const [v, k] of [[90, 'force'], [12.5, 'moment'], [482.63, 'stress'], [640000, 'area']]) for (const set of ['us', 'si']) near(R.fromShown(R.toShown(v, k, set), k, set), v, 'typed and kept ' + k + ' ' + set, 1e-5);
ok(R.unitSet({ units: 'ftin' }) === 'us' && R.unitSet({ units: 'mm' }) === 'si' && R.unitSet(undefined) === 'si', 'the units are those of the drawings'); ok(eqText('J3-1') === 'Eq. J3-1' && eqText('M 9-30') === 'Eq. 9-30' && eqText('M 10') === 'Part 10' && eqText('J2.4') === 'Sec. J2.4' && eqText('') === '', 'equations, parts and sections by their names');

// ---- the report
for (const l of ['en', 'es-MX', 'es-ES']) for (const set of ['si', 'us']) {
  I.init({ strings: lang(l), locale: l }); const F = frame('sheartab'), id = F.base; F.m.change('d', (tx) => tx.setConnFields(id, { design: { fc: 28, cases: F.cases(id).cases } }));
  const conn = F.get(id), built = build(F.m.state), res = X.checkCases(F.m.state, conn, built, conn.design.cases), o = { state: F.m.state, conn, built, res, t, set, date: '2026-01-02', name: 'Sample' }, T = R.reportTables(o), flat = T.map((q) => [q.title, ...q.head, ...q.rows.flat()].join('\n')).join('\n'), n = l + ' ' + set;
  ok(T.every((q) => q.rows.every((r) => r.length === q.head.length)), 'every row has its columns ' + n); ok(!/aisc\.|\{[a-z]+\}|undefined|NaN|null/.test(flat), 'no key, open fill or empty value ' + n + ' ' + (/.*(?:aisc\.|\{[a-z]+\}|undefined|NaN|null).*/.exec(flat) || ''));
  ok(flat.includes(X.modelHash(F.m.state, conn)) && /_{40,}/.test(flat), 'the model hash and a blank line for the reviewer ' + n); ok(res.assume.every((a) => flat.includes(R.assumeText(a, t))) && res.rows.filter((q) => q.why).every((q) => flat.includes(R.whyText(q, t))), 'every assumption and every reason ' + n);
  if (l === 'en') { ok(!/\bapproved\b/i.test(flat) && !/(?<!not )\bchecked\b/i.test(flat), 'it never says checked or approved ' + n); ok(flat.includes(set === 'us' ? 'kip' : 'kN') && !flat.includes(set === 'us' ? 'kN' : 'kip'), 'one set of units ' + n); }
  const pdf = R.strengthPdf(o), text = Buffer.from(pdf.bytes).toString('latin1'), foot = Buffer.from(t('aisc.aid'), 'latin1').toString('latin1').replace(/[^\x20-\x7e]/g, (c) => '\\' + c.charCodeAt(0).toString(8).padStart(3, '0'));
  ok(text.startsWith('%PDF-1.4') && pdf.missing === 0, 'a PDF with every character ' + n + ' ' + pdf.missing); ok(pdf.pages >= 2 && text.split(foot).length - 1 === pdf.pages, 'the notice on each of its ' + pdf.pages + ' pages ' + n + ' ' + (text.split(foot).length - 1));
  const csv = R.strengthCsv(o); ok(csv.includes(t('aisc.aid')) && csv.split('\r\n').length > 30, 'a CSV with the notice ' + n);
}
I.init({ strings: lang('en'), locale: 'en' });
// ---- a chevron: a force for each brace, of the solved frame and in the report
{ const F = frame('sheartab', { w: 60 }), up = (x) => F.m.change('b', (tx) => tx.addMember({ type: 'brace', profile: 'HSS4x4x1/4', material: 'A500 Gr C', start: [x + 500, -300, 0], end: [3000, -300, 2700] })), braces = [up(0), up(5000)];
  F.m.change('p', (tx) => tx.updateMember(F.beam, { position: 'middle' })); for (const b of braces) F.m.change('p', (tx) => { const q = tx.s.members.find((x) => x.id === b); tx.updateMember(b, { end: [q.end[0], q.end[1], 3000] }); });
  const id = F.m.change('g', (tx) => tx.addConnection({ type: 'bracing', layout: 'mid', beam: F.beam, braces: braces.map((b) => ({ id: b, end: 'end' })), params: { brLap: 150 } })), built = build(F.m.state), r = AN.analyse(F.m.state, F.m.state.analysis), c = F.m.state.connections.find((q) => q.id === id), q = S.solvedCases(F.m.state, c, built, r.frame, r.sol, 'LRFD');
  ok(q.cases.length > 0 && q.cases.every((x) => Object.keys(x.braces || {}).length === 2 && !('V' in x)), 'a chevron takes the force of each brace: ' + q.why + JSON.stringify(q.cases[0])); const w = q.cases.at(-1)?.braces || {}; ok(braces.every((b) => w[b] < -1) && Math.abs(w[braces[0]] - w[braces[1]]) < 0.5, 'the beam bears on both alike: ' + JSON.stringify(w));
  F.m.change('d', (tx) => tx.setConnFields(id, { design: { cases: q.cases } })); const conn = F.m.state.connections.find((x) => x.id === id), res = X.checkCases(F.m.state, conn, built, conn.design.cases), T = R.reportTables({ state: F.m.state, conn, built, res, t, set: 'si' }), f = T.find((x) => x.title === t('aisc.rep.forces'));
  ok(res.summary.done > 5 && !res.rows.some((x) => x.why === 'forces-old' || x.why === 'brace-force'), 'and is checked with them: ' + res.rows.filter((x) => x.why).map((x) => x.why)); ok(f?.head.length === 3 && f.rows.every((x) => x.length === 3 && Number(x[1]) !== 0), 'the report gives a column to each brace: ' + JSON.stringify(f?.head)); }
// a drawing never says that a joint is checked: the check data changes no sheet
{ const { markParts } = await load('marks.js'), { drawingSet } = await load('drawings.js'), F = frame('sheartab'), sheets = () => { const b = build(F.m.state); return JSON.stringify(drawingSet(F.m.state, b, markParts(b), { date: 'x' }).sheets).replace(/("Model ref".{0,200}?"s":)"[0-9A-F]{8}"/g, '$1"ref"').replace(/"ref":"[0-9A-F]{8}"/g, '"ref":"ref"'); }, a = sheets();
  F.m.change('d', (tx) => { for (const c of tx.s.connections) tx.setConnFields(c.id, { design: { fc: 28, cases: [{ name: 'A', V: 20 }] } }); }); const b = sheets(); ok(a === b && !/\bchecked\b/i.test(b), 'the drawings are the same with the check data, and never say checked'); }

console.log(`test-detailcraft-aisc-report: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
