#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-anchor-out.mjs — anchors in concrete and embedded plates in all that leaves or changes the model: a made-up frame with a base plate on its footing, a beam on an embedded plate by its tab and
 * one welded to another. NC, KISS, STEP, USD, the neutral files, clash, erection, the frame, sheets and their issue; mirrored (left and right change places), copied, undone, shared, compared, merged,
 * and a copy for 0.10. DOM-free.   node bin/test-detailcraft-anchor-out.mjs
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), words = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8'));
const I18n = await load('i18n.js'), speak = (l) => I18n.init({ strings: { ...words('en'), ...(l === 'en' ? {} : words(l)) } }); speak('en');
const L = Object.assign({}, ...await Promise.all(['model.js', 'build.js', 'marks.js', 'transform.js', 'clipboard.js', 'drawings.js', 'shop.js', 'issues.js', 'nc1.js', 'clash-rules.js', 'clash-run.js', 'analysis.js', 'usd-detailcraft.js', 'kiss.js', 'xch-out.js', 'step-write.js', 'live.js', 'cmp-diff.js', 'cmp-merge.js', 'older-copy.js', 'erection.js', 'erection-app.js', 'embed-sheet.js', 'aisc/check.js'].map((f) => load(f).catch((e) => { if (f === 'erection-app.js') return {}; throw e; }))));
await load('conn-all.js');
let pass = 0, fail = 0; const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (extra !== '' ? ' — ' + String(extra).slice(0, 600) : '')); } }, shape = (v) => JSON.stringify(v) ?? 'undefined', eq = (a, b, m) => ok(shape(a) === shape(b), m, shape(a)?.slice(0, 300) + ' is not ' + shape(b)?.slice(0, 300));
const look = (m) => { const built = L.build(m.state), marks = L.markParts(built); marks.footingMark = L.markFootings(m.state.footings, {}); return { state: m.state, built, marks }; }, id = {};

const EDGES = { xp: 250, xm: 900, yp: 400, ym: 700 }, ANC = { from: 'typed', fc: 28, ha: 300, edges: EDGES };
const m = new L.Model(L.starterState('Made-up wall'));
m.change('make', (tx) => {
  const beam = (x) => tx.addMember({ type: 'beam', profile: 'W12X26', material: 'A992', start: x, end: [x[0] + 4000, x[1], x[2]] });
  id.a = beam([0, 0, 3000]); id.b = beam([0, 4000, 3000]); id.c = tx.addMember({ type: 'column', profile: 'W10X49', material: 'A992', start: [4000, 0, 0], end: [4000, 0, 4000] });
  id.f = tx.addFooting({ x: 4000, y: 0, top: -25, L: 1800, B: 1500, H: 500, concrete: '28 MPa' });
  id.ea = tx.addConnection({ type: 'embed', beam: id.a, end: 'start', params: {}, design: { anc: ANC, cases: [{ name: 'D+L', V: 60 }] } }); id.eb = tx.addConnection({ type: 'embed', beam: id.b, end: 'start', params: { emJoin: 1, emL: 420 } });
  tx.addConnection({ type: 'sheartab', beam: id.a, end: 'end', column: id.c });
  id.bp = tx.addConnection({ type: 'baseplate', column: id.c, params: { grout: 25 }, extra: { footing: id.f }, design: { anc: { shear: 'rods', from: 'typed', edges: EDGES, ha: 500, fc: 28 }, cases: [{ name: 'D+L', N: -200, V: 20 }] } });
});
{ const q = new L.Model(); q.load(m.toJSON()); m.load(q.toJSON()); }   // a file has the settings in its own order
const text = m.toJSON(), M = look(m), date = '2026-01-01', conn = (q, k) => q.state.connections.find((c) => c.id === id[k]), read = () => { const q = new L.Model(); q.load(text); return q; };
eq(M.built.problems.filter((p) => p.hard).map((p) => p.text), [], 'nothing wrong'); eq([JSON.parse(text).version, read().toJSON() === text], [16, true], 'the file, and read back the same');

console.log('files');
const plate = M.built.byId.get(id.ea + '.embed'), mark = M.marks.partMark.get(plate.id), nc = L.writeNc1(plate, { order: 'X', drawing: '1', phase: '1', mark, qty: 1 }); eq([L.ncRefusal(plate) || null, (String(nc).match(/\n\s+[vou]\s+[\d.]+[a-z]?\s+[\d.]+\s+14\.00/g) || []).length], [null, 4], 'the NC file of the plate has its four holes');
const kiss = L.kissFile(m.state, M.built, M.marks, { date: new Date(date) }).text; ok(kiss.includes(',' + mark + ','), 'KISS has the plate'); ok(kiss.split('\n').some((l) => /,MI,|"?MI"?/.test(l) && /19/.test(l)), 'and its studs', kiss);
{ const r = L.writeStep(M.built, M.marks, { name: 'x' }).report; eq([r.failed, r.flat, r.studs], [[], [], 8], 'STEP: every piece is a closed solid, with the studs'); } { const usd = L.steelUsd(M.built, M.marks, { format: 'usda' }); ok(usd.data.length > 1e4 && (usd.report?.notes || []).includes('studs'), 'USD, and it says that studs are not in it', shape(usd.report)); }
{ const out = L.outItems(M.built, M.marks); ok(shape(out).includes(mark) || out.items?.length >= 6, 'SDNF and CIS/2 take the plates', shape(Object.keys(out))); }
{ const r = L.runNow({ ...M, rules: L.rulesOf(m.state) }), bad = r.items.filter((x) => /steel|twice/.test(x.rule)); eq(bad.map((x) => [x.rule, x.a.part, x.b.part]), [], 'no clash of its own'); }
ok(L.sequence(m.state, M.built, M.marks).length > 0, 'the erection order');
{ const f = L.frameOf(m.state, L.cleanAnalysis(L.ANALYSIS_DEFAULTS((k) => k))), q = f.model || f; ok((q.supports || []).length === 3, 'the frame: the column and both embedded plates hold it', shape(q.supports)); }

console.log('sheets');
const setOf = (q, R = look(q)) => [...L.drawingSet(q.state, R.built, R.marks, { date, issues: q.state.issues, state: q.state }).sheets, ...L.shopSet(R.built, R.marks, { state: q.state, model: 'm', date, issues: q.state.issues, weld: () => '' }).sheets], said = (s) => s.items.filter((i) => i.k === 'text').map((i) => i.s).join('\n');
const sheets = setOf(m), em = sheets.find((s) => s.id === 'embeds'); ok(!!em && em.kind === 'anchor', 'the setting sheet'); ok(!sheets.some((s) => /undefined|NaN|\[object/.test(said(s))), 'no bad word on a sheet');
{ const T = said(em); ok(T.includes('900 / 250 / 400 / 700'), 'the edges as given', T); ok(T.includes('+2845'), 'its level'); ok(/x\+/.test(T), 'the way it faces'); }
{ const x = read(); x.change('no', (tx) => tx.removeConnections ? tx.removeConnections([id.ea, id.eb]) : [id.ea, id.eb].forEach((c) => tx.removeConnection(c))); ok(!setOf(x).some((s) => s.id === 'embeds'), 'no such sheet without such plates'); }
{ const q = read(); q.change('i', (tx) => tx.addIssues(L.planIssue(sheets, q.state.issues, sheets.map((s) => s.id), { date, note: 'For fabrication' }))); eq([...L.sheetStatus(setOf(q), q.state.issues)].filter(([, s]) => !s.issued || s.changed).map(([s]) => s), [], 'all issued');
  q.change('p', (tx) => tx.updateConnection(id.eb, { emLen: 125 })); const chg = [...L.sheetStatus(setOf(q), q.state.issues)].filter(([, s]) => s.changed).map(([s]) => s); ok(chg.includes('embeds'), 'shorter studs: the setting sheet shows as changed', shape(chg)); }

console.log('mirrored, copied, shared');
{ const q = read(), refs = [...q.state.members.map((x) => ({ kind: 'member', id: x.id })), { kind: 'footing', id: id.f }]; q.change('m', (tx) => L.transformRefs(tx, tx.s, refs, L.mirrorXf([0, -5000], [1000, -5000])));
  eq(conn(q, 'ea').design.anc.edges, { xp: 900, xm: 250, yp: 400, ym: 700 }, 'left and right of the wall change places'); eq(look(q).built.problems.filter((p) => p.hard).length, 0, 'and it is made');
  const w = conn(q, 'bp').design.anc.edges; ok(w.xp + w.xm === 1150 && w.yp + w.ym === 1100 && (w.xp !== 250 || w.yp !== 400), 'the edges at the column’s foot go with it', shape(w));
  q.change('m', (tx) => L.transformRefs(tx, tx.s, refs, L.mirrorXf([0, -5000], [1000, -5000]))); eq([conn(q, 'ea').design, conn(q, 'bp').design], [conn(m, 'ea').design, conn(m, 'bp').design], 'mirrored twice: as it was');
  q.undo(); q.undo(); eq(q.toJSON() === text, true, 'undone');
  const clip = L.copyClip(m.state, [{ kind: 'member', id: id.a }]), z = read(); z.change('paste', (tx) => L.pasteInto(tx, L.readClip(clip.clip || clip), [0, 9000, 0])); eq(z.state.connections.filter((c) => c.type === 'embed').length, 3, 'copied with its plate'); eq(z.state.connections.at(-1).design?.anc?.fc, 28, 'and what was said of the concrete'); }
{ const a = read(), b = read(), la = L.createLive(() => a), lb = L.createLive(() => b), wire = []; la.bind({ c: 1, on() {}, localChange: (s) => wire.push(s), undoStack: [], redoStack: [], pending: [], canUndo: () => false, canRedo: () => false });
  a.change('c', (tx) => { tx.updateConnection(id.eb, { emT: 20 }); tx.setConnFields(id.bp, { design: { ...conn(a, 'bp').design, anc: { shear: 'lug', fc: 35 } } }); }); const { ops } = wire.pop(); eq(lb.validate(ops), null, 'let through'); lb.apply(ops, 'remote'); eq(b.state.connections, a.state.connections, 'the other person has it');
  const no = (v) => lb.validate([{ o: 'put', path: ['connections', '#' + id.bp, 'design'], v }]); ok(no({ anc: { fc: '9'.repeat(9), shear: 'glue' } }) !== null, 'nothing unsound comes in', shape(no({ anc: { shear: 'glue' } }))); }
{ const x = read(), y = read(), s = read(); x.change('x', (tx) => tx.setConnFields(id.ea, { design: { ...conn(x, 'ea').design, anc: { ...ANC, fc: 35 } } })); y.change('y', (tx) => tx.updateConnection(id.eb, { emT: 20 }));
  const C = L.compareModels(look(s), look(x)); ok(C.rows.length > 0, 'compared: another concrete is told', shape(C.rows).slice(0, 300)); const r = L.merge3(s.state, x.state, y.state); eq([r.asks.length, r.state.connections.find((c) => c.id === id.ea).design.anc.fc, r.state.connections.find((c) => c.id === id.eb).params.emT], [0, 35, 20], 'merged with what both did'); }
{ const o = L.olderModel(m, M); ok(/0\.10/.test(o.why || '') && /2/.test(o.why), 'a copy for 0.10 is refused, and why', o.why); const q = read(); q.change('r', (tx) => tx.removeMembers([id.a, id.b])); const w = L.olderModel(q, look(q)); ok(!w.why, 'without the plates it can be made', w.why); if (!w.why) ok(!JSON.parse(w.model.toJSON({ refs: false })).connections.some((c) => c.design?.anc), 'without what was said of the concrete'); }

console.log('in Spanish');
for (const l of ['es-MX', 'es-ES']) { speak(l); const S = setOf(m).map(said).join('\n'); ok(!/undefined|NaN|\[object|embed\.[a-z]|anc\.[a-z]/.test(S), l + ': no bad word'); ok(/Placas embebidas/.test(S) && !/\b(headed|studs|embedded|edges)\b/i.test(S), l + ': nothing in English', (S.match(/.{0,40}\b(headed|studs|embedded|edges)\b.{0,40}/i) || [''])[0]); }
console.log(`\nanchor-out: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
