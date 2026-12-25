#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-footing-strength.mjs — a footing whose text does not say the strength of its concrete (app/foundation.js strengthOf): nothing that goes by it is said to pass or to fail, how to
 * write it is said, and with a strength given by hand the checks are those of a footing that says it; what the file, its way back and older programs have of that strength.
 * Run: node tests/bin/test-detailcraft-footing-strength.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), HERE = fs.existsSync(path.join(REPO, '..', 'server')) ? path.join(REPO, '..') : path.join(REPO, '..', '..');
const load = (f) => import(pathToFileURL(path.join(HERE, 'app', f)).href), strings = (l) => JSON.parse(fs.readFileSync(path.join(HERE, 'app/lang', l + '.json'), 'utf8'));
const SHELL = [path.join(HERE, 'devshell/site/assets/js/problems.js'), path.join(REPO, 'public_html/assets/js/problems.js')].find((f) => fs.existsSync(f));
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (x === undefined ? '' : ': ' + JSON.stringify(x))); } return !!c; }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, a);
const I = await load('i18n.js'); I.init({ strings: strings('en') });
const F = await load('foundation.js'), Md = await load('model.js'), Ui = await load('foundation-ui.js'), B2 = await load('bars2.js'), Rd = await load('rc-detail.js'), { sharedText, cleanProblem, fingerprint } = await import(pathToFileURL(SHELL).href), SRC = { id: 'detailcraft.t', kind: 'engine' };
const foot = (concrete, o = {}) => ({ id: 'f1', x: 0, y: 0, top: 0, rotation: 0, L: 2000, B: 2000, H: 600, concrete, mat: { barX: '#6', sX: 250, barY: '#6', sY: 250, cover: 75, hooks: true }, starters: { on: false }, ...o });
const load1 = [{ x: 0, y: 0, cx: 400, cy: 400, service: { P: 700, Vx: 0, Vy: 0, Mx: 0, My: 0 }, strength: { P: 1000, Vx: 0, Vy: 0, Mx: 0, My: 0 } }], wall = [{ y: 0, wall: 'concrete', t: 200, service: { P: 150, Vy: 0, Mx: 0 }, strength: { P: 220, Vy: 0, Mx: 0 } }];
const by = (r, re) => r.checks.filter((c) => re.test(c.id)), FC = /^(flexure|shear|punching|development|hogging)/;

{ // 1. which texts say it
  for (const [text, fc] of [['28 MPa', 28], ['C30/37', 30], ['35 MPa, exposure C1', 35]]) eq(F.strengthOf({ concrete: text }), { fc, from: 'text' }, text);
  for (const text of ['as the structural notes', '', '210', 'f’c 28', '0 MPa', 'kg/cm2']) eq(F.strengthOf({ concrete: text }), { fc: null, from: null }, 'not said: ' + text);
  eq(F.strengthOf({ concrete: 'see notes' }, { fc: 21 }), { fc: 21, from: 'typed' }, 'given by hand'); eq(F.strengthOf({ concrete: '35 MPa' }, { fc: 21 }).fc, 35, 'the text goes first');
}
{ // 2. not known: nothing passes, what does not go by it stays
  for (const [name, loads] of [['a column', load1], ['a wall', wall]]) {
    const r = F.checkFooting(foot('see notes'), loads, { qa: 400 }), s = F.checkFooting(foot('28 MPa'), loads, { qa: 400 });
    ok(by(s, FC).filter((c) => c.status === 'ok').length >= 3, name + ': there are such checks'); ok(by(r, FC).every((c) => c.status === 'note'), name + ': none of them passes or fails', by(r, FC).map((c) => [c.id, c.status]));
    eq(by(r, /^concrete$/).map((c) => [c.status, c.vars.why]), [['note', 'fc']], 'and it is said once'); const other = (q) => q.checks.filter((c) => !FC.test(c.id) && c.id !== 'concrete'); eq(other(r), other(s), 'bearing, depth and the rest are as before'); ok(!/28/.test(JSON.stringify(by(r, FC))), 'no number made with 28');
  }
  const thin = F.checkFooting(foot('see notes', { mat: { barX: '#5', sX: 250, barY: '#6', sY: 250, cover: 75, hooks: true } }), load1, {}); eq(by(thin, /^flexure/).map((c) => [c.id, c.status, c.vars.why]), [['flexure-x', 'fail', 'least'], ['flexure-y', 'note', 'fc']], 'under the least steel (800 against 1080 mm2/m) is a fault with any concrete');
  eq(F.checkFooting(foot('see notes'), [{ ...load1[0], strength: undefined }], { qa: 400 }).checks.some((c) => c.id === 'concrete'), false, 'without factored loads nothing goes by it, and nothing is said of it');
  const mat = F.flexibleMat(foot('see notes'), load1, { ks: 20000 }); eq([mat.ok, mat.checks.map((c) => c.id)], [false, ['mat-fc']], 'the mat on springs is not worked out');
  const sets = [load1, [{ ...load1[0], strength: { P: 1500, Vx: 0, Vy: 0, Mx: 0, My: 0 } }]]; eq(F.worstSet(foot('see notes'), sets, {}).i, 1, 'the worst of several loads is still found');
}
{ // 3. given by hand: the checks of a footing that says it, and one line more
  const a = F.checkFooting(foot('see notes'), load1, { qa: 400, fc: 21 }), b = F.checkFooting(foot('21 MPa'), load1, { qa: 400 }); eq(a.checks.filter((c) => c.id !== 'concrete'), b.checks, 'the same numbers'); eq(by(a, /^concrete$/).map((c) => [c.status, c.vars.fc]), [['note', 21]], 'and which strength it was');
}
{ // 4. the file: nothing new in one that has none; back and forth; junk; a program before it
  const m = new Md.Model(Md.emptyState('t')); m.change('x', (tx) => { tx.addFooting({ x: 0, y: 0, top: 0, L: 2000, B: 2000, H: 600, concrete: 'see notes' }); return true; }); const id = m.state.footings[0].id;
  m.change('x', (tx) => { tx.s.foundation = { soil: { ...F.SOIL_DEFAULTS, qa: 200 }, loads: { [id]: load1 } }; return true; }); const was = m.toJSON(); ok(!/"fc"/.test(was) && JSON.parse(was).version < Md.VERSION_BARS3, 'none given: nothing of it, and the version it had');
  m.change('x', (tx) => { tx.s.foundation = { ...tx.s.foundation, soil: { ...tx.s.foundation.soil, fc: 21 } }; return true; }); const j = m.toJSON(); eq(JSON.parse(j).version, Md.VERSION_BARS3, 'given: a version of its own'); const q = new Md.Model(); q.load(j); eq([q.state.foundation.soil.fc, q.toJSON() === j], [21, true], 'read as it was saved');
  m.undo(); eq(m.toJSON(), was, 'undone'); for (const v of [5, 900, 'x', -1, null, {}]) { const o = JSON.parse(j); o.foundation.soil.fc = v; const z = new Md.Model(); z.load(JSON.stringify(o)); ok(z.state.foundation.soil.fc === undefined, 'junk is not kept', v); }
  const old = B2.withoutBars2(q.state); eq([old.state.foundation.soil.fc, q.state.foundation.soil.fc, old.left.filter((x) => /21 MPa/.test(x)).length], [undefined, 21, 1], 'the copy for an older version goes without it, and says so'); ok(Md.NOT_HERE.every((v) => v !== Md.VERSION_BARS3), 'this one reads it');
}
{ // 5. the words, in the three languages; the tab's problems
  for (const l of ['en', 'es-MX', 'es-ES']) {
    I.init({ strings: { ...strings('en'), ...strings(l) } }); const st = { footings: [foot('see notes'), foot('28 MPa', { id: 'f2' })], foundation: { soil: { ...F.SOIL_DEFAULTS, ks: 20000 }, loads: { f1: load1, f2: load1 }, mats: { f1: true } } }, ui = Ui.mountFoundation({ getModel: () => ({ state: st, version: l }), label: (x) => x, edit() {}, print() {}, rerender() {} }), p = ui.problems();
    const said = p.filter((x) => x.id === 'fnd:concrete:f1'); ok(said.length === 1 && said[0].severity === 'warning' && /see notes/.test(said[0].text) && /4000 psi/.test(said[0].text), l + ': in Problems, with how to write it', p.map((x) => x.text)); ok(!p.some((x) => /f2/.test(x.id)), 'nothing for the one that says it');
    ok(said[0].text.includes(I.t('fnd.tab')), l + ': and the tab where one is accepted, by its name', said[0].text);
    const thin = foot('see notes', { mat: { barX: '#5', sX: 250, barY: '#5', sY: 250, cover: 75, hooks: true } }), s2 = { footings: [thin, { ...thin, id: 'f2' }], foundation: { soil: F.SOIL_DEFAULTS, loads: { f1: load1, f2: load1 } } }, all = Ui.mountFoundation({ getModel: () => ({ state: s2, version: l }), label: (x) => x, edit() {}, print() {}, rerender() {} }).problems().filter((x) => x.code === 'fnd.flexure'), title = sharedText(all.map((x) => cleanProblem(x, SRC)), I.t);
    ok(all.length === 4 && title.includes(I.t('fnd.status.fail')) && !/\{\w+\}/.test(title), l + ': the title of the group is whole', title); eq(all[0].msg.vars.status, undefined, 'and the numbers an acceptance goes by are the same');
    const m2 = new Md.Model(Md.emptyState('t')); m2.change('x', (tx) => { for (const y of [0, 9000]) { for (const x of [0, 6000]) tx.addRc({ kind: 'column', x, y, z0: 0, z1: 4000, w: 300, d: 300 }); tx.addRc({ kind: 'beam', a: [0, y, 4000], b: [6000, y, 4000], w: 300, h: 600 }); } return true; });
    const rc = Rd.rcProblems(Rd.rcBuild(m2.state)).filter((x) => /^rc\.anchor/.test(x.code)); ok(rc.length > 1 && [...new Set(rc.map((x) => x.code))].every((c) => { const g = rc.filter((x) => x.code === c).map((x) => cleanProblem(x, SRC)), w = sharedText(g, I.t); return w && !/\{\w+\}|\b(bot|top)\b/.test(w); }), l + ': anchorage of beams too', rc.map((x) => sharedText([cleanProblem(x, SRC)], I.t))); const g1 = cleanProblem(rc[0], SRC), bare1 = structuredClone(g1); delete bare1.msg.words; eq(fingerprint(g1), fingerprint(bare1), 'what was accepted stays accepted');
    ok(!/fnd\.|\{\w+\}|undefined|NaN/.test(JSON.stringify(p.map((x) => x.text))), l + ': whole words');
  }
}
console.log('detailcraft footing strength: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
