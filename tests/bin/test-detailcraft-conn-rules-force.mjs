#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/*
 * test-detailcraft-conn-rules-force.mjs: the forces the rules for the connections know (end-force.js, conn-rules-force.js): the engineer's reaction typed at a member's end in kN and in kip, the solved analysis, what a rule asks
 * of them, the strength check of each template (one that fails gives way to the next; with no forces it is "not checked"), what stays while the analysis is not run, and how the reaction goes along in the file, a cut and a joined
 * member, a comparison and the copy for an older version. A stand-in page for the fields.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = process.env.DETAILCRAFT_APP || path.join(HERE, 'public_html/assets/apps/detailcraft/dev'), load = (f) => import(pathToFileURL(path.join(APP, f)));
let pass = 0, fail = 0;
const ok = (v, what) => { if (v) pass++; else { fail++; console.error('FAIL ' + what); } }, say = (x) => String(JSON.stringify(x)).slice(0, 500), same = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), what + ': ' + say(a) + ' is not ' + say(b)), thrown = (fn) => { try { fn(); } catch (e) { return e.message; } return ''; };
const Md = await load('model.js'), { Model } = Md, E = await load('end-force.js'), R = await load('conn-rules.js'), F = await load('conn-rules-force.js'), P = await load('conn-rules-plan.js'), Say = await load('conn-rules-say.js'), T = await load('conn-rules-tell.js'), I = await load('i18n.js'), { t } = I, { build } = await load('build.js'), { markParts } = await load('marks.js'), An = await load('analysis.js'), { checkSolved } = await load('aisc/solved.js'), { checkCases } = await load('aisc/check.js'), { withUnits } = await load('dim-style.js'), Rep = await load('aisc/report.js'), { olderModel } = await load('older-copy.js'), Ed = await load('edit-members.js'), Cd = await load('cmp-diff.js'), Cw = await load('cmp-words.js'), Jc = await load('joint-check.js');
I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });

const KIP = 4.4482216152605, make = (...list) => { const m = new Model(); m.change('m', (tx) => { for (const x of list) tx.addMember(x); }); return m; }, set = (m, id, react) => m.change('f', (tx) => tx.updateMember(id, { react }));
const col = (x, more = {}) => ({ type: 'column', profile: 'W12x50', material: 'A992', start: [x, 0, 0], end: [x, 0, 4000], rotation: 90, ...more }), beam = (profile, a, b, more = {}) => ({ type: 'beam', profile, material: 'A992', start: a, end: b, ...more }), frame = (more) => make(col(0), col(6000), beam('W16x26', [0, 0, 3500], [6000, 0, 3500], more));
const TAB = { boltD: 20, hole: 22, weld: 8, tp: 10 }, SA = 'end:m3:start', EB = 'end:m3:end', at = (p, k = SA) => p.items.find((i) => i.key === k), plan = (m, o) => P.planRules(m.state, o), why = (w) => Say.whyText(w, (id) => id), wild = (s) => /(^|[^\w@])(rules|aisc|frame|react)\.[a-z][\w.-]*|\{\w+\}/.exec(s)?.[0];
/** Tabs of two and of four bolts, in that order, with the strength check. */
function tabs(m, more = {}, first = [2, 4]) { let ids; m.change('t', (tx) => { ids = first.map((rows) => tx.addTemplate({ name: 'ST' + rows, type: 'sheartab', params: { ...TAB, rows, ...more.params } })); tx.setConnRules({ rules: [{ name: 'Tabs', on: 'column', ...(more.when ? { when: more.when } : {}), put: { do: 'make', cmd: 'sheartabs', tpl: ids }, ...(more.strong === false ? {} : { strong: true }) }] }); }); return ids; }

// ---- what is kept of a reaction ----
{
  same(E.cleanReact({ start: { V: 50, N: 0, M: NaN, H: 3 }, end: { V: '7', N: Infinity }, asd: 1, __proto__: { V: 1 } }), { start: { V: 50 } }, 'numbers only, and not 0'); same([E.cleanReact(null), E.cleanReact([]), E.cleanReact({ start: { V: 2e6 } }), E.cleanReact({ asd: true }), E.cleanReact('x')], [null, null, null, null, null], 'nothing given');
  same(E.cleanReact({ end: { M: -3 }, asd: true }), { end: { M: -3 }, asd: true }, 'service loads'); const m = frame(), was = m.toJSON(); ok(JSON.parse(was).version < Md.VERSION_RULED, 'a file with no reaction is of the version it was');
  set(m, 'm3', { start: { V: 50 } }); const f = JSON.parse(m.toJSON()); same([f.version, f.members[2].react], [65, { start: { V: 50 } }], 'with one it is 65'); set(m, 'm3', null); same(m.toJSON(), was, 'without it the file is the same byte for byte'); m.undo();
  f.members[2].react = { start: { V: 50, evil: '<b>' }, end: { V: 'x' }, asd: 'yes', more: 1 }; f.members[0].type = 'column'; f.members[0].react = { start: { N: 1e9 } }; const g = new Model(); g.load(JSON.stringify(f)); same([g.member('m3').react, 'react' in g.member('m1')], [{ start: { V: 50 } }, false], 'a hostile file is cleaned');
  const pl = make({ type: 'plate', profile: 'PL20x200', material: 'A36', start: [0, 0, 0], end: [500, 0, 0], react: { start: { V: 5 } } }); set(pl, pl.state.members[0].id, { start: { V: 5 } }); ok(!('react' in pl.state.members[0]), 'a plate has none');
  const built = build(m.state), old = olderModel(m, { built, marks: markParts(built, {}) }); ok(!old.why && !JSON.stringify(old.model.toJSON()).includes('react') && JSON.parse(old.model.toJSON()).version < 65, 'the copy for an older version is without it'); ok(t('react.older') !== 'react.older', 'and it is said');
}

// ---- cut in two, made one again ----
{
  const m = frame({ react: { start: { V: 50 }, end: { V: 60, M: 7 } } }); let r; m.change('s', (tx) => { r = Ed.splitMembers(tx, ['m3'], { kind: 'equal', n: 3 }); });
  const l = m.state.members.filter((x) => x.type === 'beam').sort((a, b) => a.start[0] - b.start[0]); same(l.map((x) => x.react || null), [{ start: { V: 50 } }, null, { end: { V: 60, M: 7 } }], 'the ends stay with the pieces that have them ' + say(r));
  m.change('j', (tx) => Ed.joinMembers(tx, l.map((x) => x.id))); same(m.state.members.filter((x) => x.type === 'beam').map((x) => x.react), [{ start: { V: 50 }, end: { V: 60, M: 7 } }], 'and come together again');
  same([E.joinReact([{ start: { V: 1 } }, 'start'], [{ start: { V: 2 }, asd: true }, 'start']), E.joinReact([null, 'start'], [{ start: { V: 2 }, asd: true }, 'start'])], [undefined, { end: { V: 2 }, asd: true }], 'two methods are not mixed; a member drawn the other way gives its start to the end');
}

// ---- copied, mirrored, compared ----
{
  const w = frame({ react: { start: { V: 50, M: 9 } } }), Tf = await load('transform.js'); w.change('m', (tx) => Tf.transformRefs(tx, tx.s, [{ kind: 'member', id: 'm3' }], Tf.mirrorXf([0, 4000], [1000, 4000]))); same(w.state.members.filter((x) => x.type === 'beam').map((x) => x.react), w.state.members.filter((x) => x.type === 'beam').map(() => ({ start: { V: 50, M: 9 } })), 'a mirrored beam has them at the same end');
  const A = frame({ react: { start: { V: 50 } } }), B = new Model(); B.load(A.toJSON()); set(B, 'm3', { start: { V: 80 } }); const full = (m) => { const built = build(m.state); return { state: m.state, built, marks: markParts(built, {}), model: m }; }, c = Cd.compareModels(full(A), full(B)), q = c.rows.find((r) => r.id === 'm3' && r.list === 'members');
  same(q?.changes.map((x) => x.k), ['react'], 'a change of the forces is told by its name'); ok(t('cmp.is.react') !== 'cmp.is.react', 'in words');
}

// ---- the forces a rule asks for ----
{
  const m = frame(), src = () => F.forceSource(m.state); set(m, 'm3', { start: { V: 12 * KIP }, end: { V: 40, M: 30 } }); same(src().at('m3', 'start'), { V: E.cleanReact({ start: { V: 12 * KIP } }).start.V, N: 0, M: 0, from: 'typed' }, 'typed at that end'); same([src().at('m1', 'start'), src().at('zz', 'end'), src().waits], [null, null, false], 'and nowhere else');
  tabs(m, { strong: false, when: { force: 'simple' } }); same([at(plan(m)).state, at(plan(m), EB).state], ['new', 'none'], 'a simple end, and one with a moment'); same(at(plan(m)).strength, undefined, 'nothing is said of the strength when it is not asked');
  tabs(m, { strong: false, when: { V: [50, 60] } }); same([at(plan(m)).state, at(plan(m), EB).state], ['new', 'none'], 'shear from and to');
  const told = (o, k = SA) => { const p = plan(m, o); return T.triedLines(m.state, p, at(p, k)).map((x) => x.text).join(' '); }; set(m, 'm3', { end: { V: 40 } }); ok(told().includes('none are given here') && !wild(told()), 'no force there, and it is said: ' + told()); ok(/something else/.test(told({}, EB)), 'another force: it asks for something else');
  // in the units of the project
  same([withUnits({ units: 'mm' }, () => T.askText('V', { V: [50, 60] })), withUnits({ units: 'ftin' }, () => T.askText('V', { V: [10 * KIP, 20 * KIP] })), withUnits({ units: 'ftin' }, () => T.askText('M', { M: [null, Rep.fromShown(100, 'moment', 'us')] }))], ['shear 50 to 60 kN', 'shear 10 to 20 kip', 'moment 100 kip\u00b7in or less'], 'told in kN or in kip');
  const x = R.cleanWhen({ V: [Rep.fromShown(12, 'force', 'us'), null], M: [Rep.fromShown(100, 'moment', 'us'), null] }); same([Rep.toShown(x.V[0], 'force', 'us').toFixed(3), Rep.toShown(x.M[0], 'moment', 'us').toFixed(3)], ['12.000', '100.000'], 'typed in kip, it comes back as it was typed');
  same([R.cleanRule({ on: 'any', put: { do: 'size' }, strong: true }), R.cleanRule({ on: 'column', put: { do: 'leave' }, strong: true }).strong, R.cleanRule({ on: 'column', put: { do: 'make', cmd: 'sheartabs', tpl: [] }, strong: 'yes' }).strong], [{ on: 'any', put: { do: 'size' } }, undefined, undefined], 'only templates have the strength check, and only when it is said');
}

// ---- the strength of each template ----
{
  const m = frame(), [two, four] = tabs(m); let p = plan(m); same([at(p).tpl, at(p).strength], [two, { status: 'none' }], 'no forces: the first that is built, and not checked'); const line = T.triedLines(m.state, p, at(p)).map((x) => x.text).join(' '); ok(line.includes(t('rules.strength.none')) && !/passes/.test(line), 'and it is said: ' + line);
  const V = (rows, V, more = {}) => { let id; const q = new Model(); q.load(m.toJSON()); q.change('c', (tx) => { id = tx.addConnection({ type: 'sheartab', beam: 'm3', end: 'start', column: 'm1', params: { ...TAB, rows } }); }); return checkCases(q.state, q.connection(id), build(q.state), [{ V, ...more }]).summary; };
  let load0 = 60; while (V(2, load0).status === 'ok') load0 += 5; ok(V(4, load0).status === 'ok' && V(2, load0).status === 'fail', 'by the check itself: ' + load0 + ' kN is too much for two bolts and not for four');
  set(m, 'm3', { start: { V: load0 }, end: { V: 60 } }); p = plan(m); same([at(p).tpl, at(p).strength.status, at(p, EB).tpl], [four, 'ok', two], 'two bolts fail, so the next one; the other end needs no more'); same(Math.round(at(p).strength.ratio * 1e6), Math.round(V(4, load0).worst * 1e6), 'the figure is that of the check');
  ok(/passes by AISC 360 \(LRFD\) with the forces given at the end/.test(Say.strengthText(at(p).strength)) && !wild(Say.strengthText(at(p).strength)), 'in words: ' + Say.strengthText(at(p).strength));
  set(m, 'm3', { start: { V: 900 } }); p = plan(m); same([at(p).state, at(p).why.code, at(p).why.vars.tpl, !!at(p).row], ['wait', 'weak', 'ST2', false], 'none passes: it waits'); ok(/does not pass the strength check: .+, \d+ %/.test(why(at(p).why)) && !wild(why(at(p).why)), 'and says which limit and by how much: ' + why(at(p).why));
  set(m, 'm3', { start: { V: 60, M: 30 } }); p = plan(m); same([at(p).state, at(p).why.code], ['wait', 'unchecked'], 'a moment on a tab is not in the check: it does not pass'); ok(/could not be checked: A moment on this kind/.test(why(at(p).why)), why(at(p).why));
  // the method
  set(m, 'm3', { start: { V: 60 }, asd: true }); same(at(plan(m)).strength.method, 'ASD', 'service loads are checked by ASD'); m.change('d', (tx) => { const l = tx.s.connTemplates.map((x) => ({ ...x, design: { method: 'LRFD' } })); tx.setConnRules(null); for (const x of l) { tx.removeTemplate(x.id); } const ids = l.map(({ id, ...x }) => tx.addTemplate(x)); tx.setConnRules({ rules: [{ on: 'column', put: { do: 'make', cmd: 'sheartabs', tpl: ids }, strong: true }] }); }); p = plan(m); same([at(p).state, at(p).why.vars.code], ['wait', 'method'], 'and not by LRFD'); ok(/for ASD, and the check is by AISC 360 \(LRFD\)/.test(why(at(p).why)), why(at(p).why));
  // the next rule, and a whole flow in one step
  const n = frame(); let ids; n.change('t', (tx) => { ids = [2, 4].map((rows) => tx.addTemplate({ name: 'ST' + rows, type: 'sheartab', params: { ...TAB, rows } })); tx.setConnRules({ rules: ids.map((id) => ({ on: 'column', put: { do: 'make', cmd: 'sheartabs', tpl: [id] }, strong: true, next: true })) }); }); set(n, 'm3', { start: { V: load0 } }); p = plan(n); same([at(p).rule, at(p).tries.map((x) => x.why.code)], [n.state.connRules.rules[1].id, ['weak']], 'what fails goes to the next rule');
  n.change('a', (tx) => P.applyPlan(tx, p)); same(n.state.connections.filter((c) => c.beam === 'm3').map((c) => c.params.rows).sort(), [2, 4], 'and they go in'); same(at(plan(n)).state, 'ok', 'as asked'); set(n, 'm3', { start: { V: 60 } }); same([at(plan(n)).state, at(plan(n)).tpl], ['stale', ids[0]], 'another reaction: it is told as out of date'); set(n, 'm3', null); same(at(plan(n)).state, 'stale', 'and so it is without one: there is no analysis to wait for');
}

// ---- EN bolts and steels ----
{
  const EN = { boltClass: '8.8', grade: '8.8', plateGrade: 'S355' }, m = make(col(0, { profile: 'HEB300', material: 'S355' }), col(6000, { profile: 'HEB300', material: 'S355' }), beam('IPE400', [0, 0, 3500], [6000, 0, 3500], { material: 'S355', react: { start: { V: 60 } } })), [two, four] = tabs(m, { params: EN });
  same(why(at(plan(m)).why).includes(t('frame.joint.why.boltclass')), true, 'a template has no bolt class of its own: without the code of the project it is not checked, and does not pass'); m.change('en', (tx) => { tx.s.analysis = An.cleanAnalysis({ ...An.ANALYSIS_DEFAULTS(t), combos: [], design: { code: 'en' } }); });
  let p = plan(m); same([at(p).tpl, at(p).strength?.status, at(p).strength?.method], [two, 'ok', 'EN'], 'checked to EN 1993-1-8: ' + why(at(p).why)); let load1 = 60; const run = (rows, V) => { let id; const q = new Model(); q.load(m.toJSON()); q.change('c', (tx) => { id = tx.addConnection({ type: 'sheartab', beam: 'm3', end: 'start', column: 'm1', params: { ...TAB, ...EN, rows } }); }); return Jc.checkOne(q.state, q.connection(id), build(q.state), { VEd: V }); }; while (run(2, load1).ok) load1 += 10; ok(run(4, load1).ok, 'four take ' + load1);
  { const q = new Model(); q.load(m.toJSON()); let id; q.change('c', (tx) => { id = tx.addConnection({ type: 'sheartab', beam: 'm3', end: 'start', column: 'm1', params: { ...TAB, ...EN, rows: 2 } }); }); const w = (...l) => Jc.worstEn(q.state, q.connection(id), build(q.state), l.map((F) => ({ F: { NEd: 0, MEd: 0, ...F } }))).r; same([w({ VEd: 20 }, { VEd: 60 }).checked, w({ VEd: 60 }, { VEd: 20, NEd: 30 }).checked, w({ VEd: load1 }, { VEd: 20, NEd: 30 }).governing.ratio > 1], [true, false, true], 'one set of forces that is not checked whole: no pass, unless another one fails'); }
  set(m, 'm3', { start: { V: -load1 } }); same(at(plan(m)).tpl, four, 'two fail, whatever the sign'); set(m, 'm3', { start: { V: 60 }, asd: true }); same(at(plan(m)).why.vars.code, 'method', 'service loads are not for it'); set(m, 'm3', { start: { V: 60, M: 20 } }); same(at(plan(m)).why.code, 'unchecked', 'nor is a moment on a tab'); set(m, 'm3', { start: { V: 60, N: 20 } }); p = plan(m); ok(at(p).why.code === 'unchecked' && !wild(why(at(p).why)), 'nor an axial force: ' + why(at(p).why));
}

// ---- the solved analysis ----
{
  const m = frame(), A = (w) => ({ ...An.ANALYSIS_DEFAULTS(t), beamEnds: 'pinned', cases: [{ id: 'c1', name: 'Dead', kind: 'dead', selfWeight: false, loads: [{ type: 'udl', member: 'm3', dir: 'Z', w: -w }] }], combos: [{ id: 'k1', name: '1.4D', limit: 'strength', factors: [{ case: 'c1', f: 1.4 }] }] }), setA = (w) => m.change('an', (tx) => { tx.s.analysis = An.cleanAnalysis(A(w)); }), solve = () => ({ ...An.analyse(m.state, m.state.analysis), version: m.version });
  setA(20); let r = solve(); ok(r.sol.ok, 'the frame is solved ' + say(r.sol.error)); const [two, four] = tabs(m), src = F.forceSource(m.state, r), f = src.at('m3', 'start'); ok(f?.from === 'solved' && Math.abs(f?.V - 1.4 * 20 * 6 / 2) < 1 && Math.abs(f.M) < 0.05, 'the greatest of the combinations, V down on the support: ' + say(f));
  same([F.solvedNow(r, m) !== null, F.solvedNow({ ...r, error: 'x' }, m), F.solvedNow(null, m)], [true, null, null], 'the rules do not change the frame, so the result is still that of the model'); let p = plan(m, { solved: r }); same([at(p).tpl, at(p).strength.from, at(p).strength.status, p.waits], [two, 'solved', 'ok', false], 'checked with them: ' + why(at(p).why));
  m.change('a', (tx) => P.applyPlan(tx, p)); { const c = m.state.connections.find((x) => x.beam === 'm3' && x.end === 'start'), r2 = solve(), q = checkSolved(m.state, c, build(m.state), r2.frame, r2.sol); same(Math.round(q.summary.worst * 1e3), Math.round(at(plan(m, { solved: r2 })).strength.ratio * 1e3), 'the figure is that of the analysis panel'); } m.undo();
  set(m, 'm3', { start: { V: 900 } }); same(at(plan(m, { solved: r })).why.code, 'weak', 'what the engineer gave comes before the analysis'); m.undo();
  // stronger loads: four bolts; the analysis is not run when the file is opened again
  setA(45); ok(F.solvedNow(r, m) === null, 'with other loads the result is not of the model'); r = solve(); p = plan(m, { solved: r }); same(at(p).tpl, four, 'two fail: ' + say(at(p).strength)); m.change('a', (tx) => P.applyPlan(tx, p)); p = plan(m); same([at(p).state, at(p).held, p.waits], ['ok', true, true], 'not run: what was made with its forces stays, and is not called out of date'); const l = T.triedLines(m.state, p, at(p)).map((x) => x.text).join(' '); ok(l.includes(t('rules.told.held')) && l.includes(t('rules.strength.waits')) && !wild(l), 'and it is said: ' + l);
  same(P.backToRule(m.state, m.state.connections[0].id).same, true, 'in its panel too'); m.change('p', (tx) => tx.updateConnection(m.state.connections[0].id, { rows: 3 })); same(P.backToRule(m.state, m.state.connections[0].id).same, false, 'one changed by hand is'); m.undo();
  const k = frame(); k.change('an', (tx) => { tx.s.analysis = An.cleanAnalysis(A(45)); }); tabs(k, { when: { force: 'simple' } }); p = plan(k); same([at(p).state, p.waits], ['none', true], 'a rule that asks for forces takes nothing yet'); ok(T.triedLines(k.state, p, at(p)).some((x) => /analysis has not been run/.test(x.text)), 'and says why'); const s = { ...An.analyse(k.state, k.state.analysis), version: k.version }; p = plan(k, { solved: s }); k.change('a', (tx) => P.applyPlan(tx, p)); same([at(plan(k)).state, at(plan(k)).held], ['ok', true], 'what it made then stays the same when the forces are gone');
}

// ---- a change of profile, with the reaction ----
{
  const m = frame({ react: { start: { V: 60 }, end: { V: 60 } } }), [two] = tabs(m); m.change('a', (tx) => P.applyPlan(tx, plan(m))); same(P.withProfile(m.state, ['m3'], 'W16x31').again.length, 0, 'as strong: nothing to make again'); const thin = P.withProfile(m.state, ['m3'], 'W16x26'); same([thin.again.length, thin.stay.length], [0, 0], 'the same');
  set(m, 'm3', { start: { V: 130 }, end: { V: 60 } }); const p = plan(m); ok(at(p).tpl !== two || at(p).state !== 'ok', 'a greater force is told: ' + say([at(p).state, at(p).tpl]));
}

console.log(`test-detailcraft-conn-rules-force: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
