#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-codes.mjs — the codes of a project (codes/codes.js, codes-change.js): a concrete code that is not known here stays in the file and its bars are those of ACI 318-19, a steel code that is not known is said, what another code would change, one step to take it. Invented examples only.
 *   node bin/test-detailcraft-codes.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Node, tick } from './small-page.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js');
I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
process.env.HISTORY_VERIFY = '1';
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 600), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b));
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 4).join(' | ')); } };
const Md = await load('model.js'), Co = await load('codes/codes.js'), Ch = await load('codes/codes-change.js'), Rd = await load('rc-detail.js'), El = await load('rc/elements.js'), Be = await load('rc/barends.js'), Rb = await load('rebar.js'), Lv = await load('live.js'), Ol = await load('older-copy.js'), Bu = await load('build.js'), Mk = await load('marks.js'), Bc = await load('bolt-code.js');
const open = (j) => { const m = new Md.Model(), r = m.load(typeof j === 'string' ? j : JSON.stringify(j)); return Object.assign(m, { said: r.warnings }); };
const site = () => { const m = new Md.Model({ ...Md.emptyState('Hall'), uid: '0123456789abcdef' }); m.change('made', (tx) => { tx.addRc({ kind: 'wall', name: 'W1', a: [0, 0], b: [14000, 0], z0: 0, z1: 3000, t: 200 }); tx.addRc({ kind: 'column', name: 'C1', x: 20000, y: 0, z0: 0, z1: 4000, w: 400, d: 400 }); }); return m; };
const withConcrete = (m, code) => { const j = JSON.parse(m.toJSON()); j.rc.settings = { ...j.rc.settings, code }; return open(j); };
const made = (m) => Rd.rcBuild(m.state).items.map((i) => [i.res.groups.map((g) => [g.role, g.bar, g.shape, g.length, g.count, g.mark]), i.checks.map((c) => [c.key ?? c.id, c.status])]);

await part('a concrete code that is not known here', () => {
  const m = site(), x = withConcrete(m, 'xyz'); eq(x.said, [], 'opens'); eq(Co.codeFor(x.state, 'concrete'), { id: 'xyz', known: false, used: 'aci' }, 'known by its name, worked out with another'); eq(Co.codeText('xyz'), 'xyz, worked out with ' + I.t('rc.code.aci'), 'in words');
  const j = JSON.parse(x.toJSON()); eq([j.version, j.rc.settings.code], [76, 'xyz'], 'the file keeps it, version 76'); eq(open(x.toJSON()).toJSON(), x.toJSON(), 'again and again'); ok(JSON.parse(m.toJSON()).version < 76, 'a known one leaves the version as it was');
  eq(made(x), made(m), 'bars, marks and checks as with ACI 318-19'); eq(['xyz', 'aci', 'ec2'].map((c) => { const v = Be.tableTail(Rb.BARS.get('#4'), 90, c); return v && Math.round(v * 10) / 10; }), [152.4, 152.4, null], 'the tail of a hook of a No. 4: 12 x 12.7');
  eq(['', 5, {}, null].map((c) => El.cleanSettings({ code: c }).code), ['aci', 'aci', 'aci', 'aci'], 'no name is ACI 318-19'); eq(El.cleanSettings({ code: 'k'.repeat(60) }).code.length, 40, 'a long name is cut'); eq(Co.cleanCode(' a\u202eb\u0007 '), 'ab', 'without signs that are not seen');
  const o = (() => { const c = withConcrete(m, 'xyz'), built = Bu.build(c.state), marks = Mk.markParts(built); marks.footingMark = Mk.markFootings(c.state.footings); return Ol.olderModel(c, { built, marks }); })(); ok(!o.model || o.model.state.rc.settings.code !== 'xyz', 'a copy for an older version says the code that the bars were made with', o.why);
  const bare = (code) => { const q = JSON.parse(new Md.Model({ ...Md.emptyState('Hall'), uid: '0123456789abcdef' }).toJSON()); q.rc = { settings: { code }, elements: [], loose: [] }; return open(q); }, old = (c) => { const built = Bu.build(c.state), marks = Mk.markParts(built); marks.footingMark = Mk.markFootings(c.state.footings); return Ol.olderModel(c, { built, marks }); }; eq([old(bare('xyz')).code, old(bare('ec2')).code], ['xyz', undefined], 'and which name it leaves out, to be said'); ok(/old\.code \? ' ' \+ tr\('codes\.older'/.test(fs.readFileSync(path.join(APP, 'detailcraft.js'), 'utf8')) && I.t('codes.older', { code: 'xyz', used: 'U' }).includes('xyz'), 'in words, after the copy is saved');
});

await part('chosen, in one step', () => {
  const m = site(), was = m.toJSON(), steps = m.undoStack?.length; let did; m.change('c', (tx) => { did = Ch.setCode(tx, 'concrete', 'aci'); }); eq([did, m.toJSON() === was, m.undoStack?.length], [false, true, steps], 'the one that is there: nothing is written and no step');
  eq(Ch.setCode({ ...m.state }, 'concrete', 'xyz'), false, 'only one of the list can be chosen'); const d = Ch.differ(m.state, 'concrete', 'ec2'); eq([d.bars.map((b) => b.name).includes('W1'), d.same], [true, false], 'what would change', d); eq(m.toJSON(), was, 'looking at it changes nothing');
  const cuts = () => Rd.rcBuild(m.state).items.find((i) => i.el.name === 'W1').res.groups.map((g) => Math.round(g.length)); const a = cuts(); ok(a.includes(7388) && a.includes(1736), 'W1 with ACI 318-19', a); m.change('c', (tx) => { Ch.setCode(tx, 'concrete', 'ec2'); }); const b = cuts(); ok(b.includes(7350) && b.includes(1586), 'and with EN 1992-1-1', b); m.undo(); eq([cuts(), m.toJSON() === was], [a, true], 'undone in one step');
});

await part('bars placed by hand, whose hook or lap is that of the code', () => {
  const m = new Md.Model({ ...Md.emptyState('Hall'), uid: '0123456789abcdef' }), put = (o) => m.change('x', (tx) => { tx.addPlaced({ bar: '#5', shape: 'S', dims: { A: 1000 }, frame: { o: [0, 0, 5000], x: [1, 0, 0], y: [0, 1, 0] }, ...o }); }); put({}); const d0 = Ch.differ(m.state, 'concrete', 'ec2'); eq([d0.hand, d0.same, d0.kept], [0, true, 0], 'a straight one is the same', d0);
  put({ ends: [{ kind: 'hook', angle: 90 }, { kind: 'plain' }] }); const len = (s) => Rd.rcBuild(s).hand.map((g) => Math.round(g.length)), d = Ch.differ(m.state, 'concrete', 'ec2'); ok(JSON.stringify(len(m.state)) !== JSON.stringify(len(Ch.withCode(m.state, 'concrete', 'ec2'))), 'the hook gives another length'); eq([d.hand, d.same, d.bars], [1, false, []], 'and that is said', d);
});

await part('steel', () => {
  const m = site(), j = JSON.parse(m.toJSON()); m.change('s', (tx) => { Ch.setCode(tx, 'steel', 'en'); }); eq([Co.codeFor(m.state, 'steel').id, m.state.analysis.design.grade], ['en', Ch.gradeWith('en')], 'chosen, with its usual grade'); ok(JSON.parse(m.toJSON()).version < 76, 'no new version for it');
  const k = JSON.parse(m.toJSON()); k.analysis.design.code = 'xyz'; const x = open(k); eq([Co.codeFor(x.state, 'steel').id, x.said.length, x.said[0]?.includes('xyz')], ['none', 1, true], 'one that is not known: none, and it is said', x.said); eq(open(m.toJSON()).said, [], 'a known one without a word'); ok(!j.analysis, 'the analysis is there only when somebody uses it');
  const d = Ch.differ(site().state, 'steel', 'en'); eq([d.conns, d.same], [0, true], 'nothing bolted: nothing differs', d); m.undo(); eq(JSON.parse(m.toJSON()).analysis, undefined, 'undone');
  const b = { ...site().state, bolts: [{ id: 'b1', grade: 'A325' }, { id: 'b2', grade: '8.8' }] }, then = Ch.withCode(b, 'steel', 'en'), code = (s, g) => (({ boltCode }) => boltCode(s, g))(Bc); eq([code(b, 'A325'), code(then, 'A325'), code(b, '8.8'), code(then, '8.8')], ['aisc', 'en', 'en', 'en'], 'A325 bolts are judged by the code that is chosen, 8.8 bolts as before'); eq([Ch.differ(b, 'steel', 'en').conns, Ch.differ(b, 'steel', 'en').same], [1, false], 'and only the first are said');
});

await part('two windows, and the list', () => {
  ok(Lv.SCHEMA >= 73, 'a window before it is not let in'); eq(Co.codesOf('steel').map((c) => c.id), ['none', 'asce-aisc', 'en'], 'steel'); eq(Co.codesOf('concrete').map((c) => c.id), ['aci', 'ec2'], 'concrete'); ok(Co.CODES.every((c) => I.t(c.name) !== c.name), 'each has a name');
  const m = site(); eq(Ch.bigJob(m.state, 'concrete'), false, 'a small job is not asked about'); eq(Co.usesUnknownCode(m.state), false, 'and its code is known');
});
await part('the window', async () => {
  const P = Node.prototype, at = (q) => q.parentNode.kids.indexOf(q); P.remove ??= function () { this.parentNode.kids.splice(at(this), 1); this.parentNode = null; }; P.prepend ??= function (x) { this.kids.unshift(x); x.parentNode = this; }; P.replaceWith ??= function (x) { const p = this.parentNode; p.kids[at(this)] = x; x.parentNode = p; this.parentNode = null; }; P.showModal = () => {}; P.close = function () { this.dispatchEvent({ type: 'close', target: this }); };
  const Ui = await load('codes/codes-ui.js'), m = withConcrete(site(), 'xyz'), was = m.toJSON(), ST = { model: m }, root = new Node('div'), asked = [], printed = []; let may = true; document.body.append(root);
  const edit = (name, fn) => m.change(name, fn), W = Ui.mountCodes({ ST, root, edit, print: (x) => printed.push(x), ask: async (q) => { asked.push(q); return 'go'; }, restoreFocus: () => {}, mayEdit: () => may }), q = (x) => root.querySelector(x), pick = (k, v) => { const e = q('[data-codes-pick="' + k + '"]'); e.value = v; e.dispatchEvent({ type: 'change', target: e }); };
  W.open(); ok(q('[data-codes-kept]')?.textContent.includes('xyz'), 'it says what the file says'); q('[data-codes="close"]').click(); eq([root.children.length, m.toJSON() === was], [0, true], 'opened and closed: nothing is written');
  W.open(); pick('concrete', 'ec2'); ok(q('[data-codes-diff="concrete"]').textContent.includes('W1'), 'it names the wall before', q('[data-codes-diff="concrete"]').textContent); eq(m.toJSON(), was, 'and has written nothing'); q('[data-codes-use="concrete"]').click(); await tick(); eq([asked.length, Co.codeFor(m.state, 'concrete').id, printed.length], [1, 'ec2', 1], 'asked before a code that cannot be chosen again is left'); eq(q('[data-codes-kept]'), null, 'and no more said of it');
  ok(!I.t('codes.diff.kept').includes('hand'), 'of bars placed by hand it is not said that they keep their lengths'); pick('steel', 'en'); q('[data-codes-use="steel"]').click(); await tick(); eq([asked.length, Co.codeFor(m.state, 'steel').id], [1, 'en'], 'steel, without a question'); pick('concrete', 'aci'); m.change('by somebody', (tx) => tx.setRcSettings({ fc: 35 })); q('[data-codes-use="concrete"]').click(); await tick(); eq(Co.codeFor(m.state, 'concrete').id, 'ec2', 'not written over what somebody changed meanwhile');
  q('[data-codes="close"]').click(); m.undo(); m.undo(); m.undo(); eq(m.toJSON(), was, 'a step for each'); may = false; W.open(); eq([q('[data-codes-pick="concrete"]'), q('[data-codes-is="concrete"]')?.textContent], [null, 'xyz'], 'who may not change the model only reads it');
});
await part('masonry, which can be none chosen', () => {
  const m = site(), was = m.toJSON(); eq([Co.codeFor(m.state, 'masonry').id, Ch.setCode({ ...m.state }, 'masonry', '')], [null, false], 'none at first, and none again is nothing'); m.change('c', (tx) => Ch.setCode(tx, 'masonry', 'ntcm-2023')); eq(m.state.codes, { masonry: 'ntcm-2023' }, 'chosen'); m.change('c', (tx) => Ch.setCode(tx, 'masonry', '')); eq([m.state.codes, m.toJSON() === was], [undefined, true], 'and none again: the file is the one of before');
});
await part('its row in the window', async () => {
  const Ui = await load('codes/codes-ui.js'), m = site(), was = m.toJSON(), ST = { model: m }, root = new Node('div'), printed = []; document.body.append(root); const W = Ui.mountCodes({ ST, root, edit: (n, fn) => m.change(n, fn), print: (x) => printed.push(x), ask: async () => 'go', restoreFocus: () => {} }), q = (x) => root.querySelector(x), pick = (v) => { const e = q('[data-codes-pick="masonry"]'); e.value = v; e.dispatchEvent({ type: 'change', target: e }); };
  W.open(); ok(q('[data-codes-row="masonry"]').textContent.includes(I.t('codes.masonry.none')) && !q('[data-codes-use]'), 'none is chosen, and that is said'); ok(q('[data-codes-row="masonry"]').textContent.includes(I.t('codes.more.masonry')), 'the text that was read is not the official copy'); pick('ntcm-2023'); eq(q('[data-codes-diff="masonry"]').textContent, I.t('codes.diff.masonry'), 'what changes'); eq(m.toJSON(), was, 'nothing is written by looking'); q('[data-codes-use="masonry"]').click(); await tick(); eq([m.state.codes?.masonry, printed.at(-1)], ['ntcm-2023', I.t('codes.done', { material: I.t('codes.masonry'), code: I.t('codes.ntcm-2023') })], 'chosen'); pick(''); q('[data-codes-use="masonry"]').click(); await tick(); eq([m.toJSON() === was, printed.at(-1).includes(I.t('codes.masonry.none'))], [true, true], 'and none again');
});
console.log(`codes: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
