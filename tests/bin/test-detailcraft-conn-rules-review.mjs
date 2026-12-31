// SPDX-License-Identifier: Apache-2.0
// test-detailcraft-conn-rules-review.mjs — what the review of the rules for the connections found: each check failed before its mend. A tick of a standard told as the same, a template with other settings under the same name,
// what the last template said of the check, the print and a later version with one more setting, two people at the rules at once, the assistant beside the rules, and a depth in inches.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const HERE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(HERE, 'public_html/assets/apps/detailcraft/dev'), load = (f) => import(pathToFileURL(path.join(APP, f)));
let pass = 0, fail = 0;
const ok = (v, what) => { if (v) pass++; else { fail++; console.error('FAIL ' + what); } }, say = (x) => String(JSON.stringify(x)).slice(0, 500), same = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), what + ': ' + say(a) + ' is not ' + say(b));
const { Model, starterState } = await load('model.js'), R = await load('conn-rules.js'), P = await load('conn-rules-plan.js'), L = await load('conn-rules-library.js'), B = await load('conn-by.js'), K = await load('conn-kinds.js'), I = await load('i18n.js'), Rep = await load('aisc/report.js');
I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });

const TAB = { rows: 3, boltD: 20, hole: 22 };
function project() { const m = new Model(starterState('F')); m.change('m', (tx) => { for (const x of [{ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 4000], rotation: 90 }, { type: 'beam', profile: 'W16x26', start: [0, 0, 3500], end: [6000, 0, 3500] }]) tx.addMember(x); }); return m; }
const tpl = (m, name, params = TAB, more = {}) => { let id; m.change('t', (tx) => { id = tx.addTemplate({ name, type: 'sheartab', params, ...more }); }); return id; }, tabs = (id, o = {}) => ({ name: 'Tabs', on: 'column', put: { do: 'make', cmd: 'sheartabs', tpl: [id] }, ...o }), rule = (m, ...rules) => m.change('r', (tx) => tx.setConnRules({ rules }));
const put = (m) => m.change('a', (tx) => P.applyPlan(tx, P.planRules(m.state)));

{ // a standard that differs only in "only what passes the strength check"
  const a = project(), b = project(); rule(a, tabs(tpl(a, 'A'), { strong: true })); rule(b, tabs(tpl(b, 'A'))); const { pack } = L.packOf(a.state, 'Std', 1); same(L.comparePack(b.state, pack).rules.map((x) => x.is), ['other'], 'the tick is a difference, and it is told');
  b.change('x', (tx) => L.takePack(tx, pack, { use: new Set([0]) })); same(b.state.connRules.rules[0].strong, true, 'and it can be taken');
}
{ // the same template name with other settings
  const m = project(), id = tpl(m, 'A'); rule(m, tabs(id)); m.change('s', (tx) => tx.setConnRules(R.asStandard(tx.s.connRules, tx.s, 'Std', 1))); same(R.changedHere(m.state), 0, 'as the standard has it');
  tpl(m, 'A', { ...TAB, rows: 4 }); same([m.state.connTemplates[0].id, R.changedHere(m.state)], [id, 1], 'its template has other settings: the rule is not as the standard had it'); tpl(m, 'A'); same(R.changedHere(m.state), 0, 'and with the old ones it is again');
  m.change('n', (tx) => { const x = tx.s.connTemplates[0]; tx.removeTemplate(x.id); const n = tx.addTemplate(x), q = structuredClone(tx.s.connRules); q.rules[0].put.tpl = [n]; tx.setConnRules(q); }); ok(m.state.connTemplates[0].id !== id && R.changedHere(m.state) === 0, 'another number of the same template is no change');
}
{ // what the last template said of the check
  const m = project(), a = tpl(m, 'A', TAB, { design: { method: 'ASD' } }), b = tpl(m, 'B', { ...TAB, rows: 4 }); rule(m, tabs(a)); put(m); same(m.state.connections[0].design, { method: 'ASD' }, 'made with the method of its template'); const cases = [{ name: 'D', V: 40 }];
  m.change('c', (tx) => tx.setConnFields(tx.s.connections[0].id, { design: { method: 'ASD', cases } })); const kept = m.state.connections[0].design.cases; ok(kept?.length === 1 && B.isRuled(m.state.connections[0]), 'forces typed for its check do not make it one by hand');
  m.change('r', (tx) => { const q = structuredClone(tx.s.connRules); q.rules[0].put.tpl = [b]; tx.setConnRules(q); }); put(m); same([m.state.connections[0].params.rows, m.state.connections[0].design], [4, { cases: kept }], 'made again with another: the old method is gone, the forces stay'); same(P.planRules(m.state).counts.ok, 1, 'and it is as its rule asks');
}
{ // a later version with one more setting
  const m = project(); rule(m, tabs(tpl(m, 'A'))); put(m); const c = structuredClone(m.state.connections[0]), d = K.newParams('sheartab'); ok(B.isRuled(c), 'as its rule made it');
  for (const [k, v] of Object.entries(d)) if (!(k in c.params)) same(B.printOf({ ...c, params: { ...c.params, [k]: v } }), c.by.p, k + ' said as it is anyway is the same');
  const said = Object.fromEntries(Object.entries(c.params).filter(([k, v]) => d[k] !== v)); same(B.printOf({ ...c, params: said }), c.by.p, 'a setting as a new one has it takes no part in the print'); ok(B.printOf({ ...c, params: { ...c.params, rows: 5 } }) !== c.by.p, 'any other does');
  d.fromLater = 7; ok(B.isRuled(c) && P.planRules(m.state).counts.ok === 1, 'a version with one more setting finds every connection as its rule made it'); delete d.fromLater;
}
{ // two people change the rules at once
  const { createLive } = await load('live.js'), base = project(), st = tpl(base, 'A'); rule(base, tabs(st, { name: 'One' }), { name: 'Two', on: 'foot', put: { do: 'size' } }); const text = base.toJSON(), open = () => { const m = new Model(); m.load(text); return m; };
  const M = [open(), open()], sent = [[], []], live = M.map((m) => createLive(() => m)); live.forEach((l, i) => l.bind({ c: i + 1, undoStack: [], redoStack: [], pending: [], on() {}, localChange: (s) => sent[i].push(s), undo: () => false, redo: () => false, canUndo: () => false, canRedo: () => false }));
  const turn = (i, f) => { M[i].change('e', (tx) => { const q = structuredClone(tx.s.connRules || { rules: [] }); f(q.rules); if (q.rules.length) tx.setConnRules(q); else delete tx.s.connRules; }); }, pass2 = () => { const [a, b] = sent.map((l) => l.splice(0)); for (const s of b) live[0].apply(structuredClone(s.ops), 'remote'); for (const s of a) live[1].apply(structuredClone(s.ops), 'remote'); };
  turn(0, (r) => { r[0].name = 'One here'; }); turn(1, (r) => { r[1].name = 'Two there'; }); pass2(); same(M.map((m) => m.state.connRules.rules.map((r) => r.name)), [['One here', 'Two there'], ['One here', 'Two there']], 'each another rule: both are kept, on both sides');
  turn(0, (r) => r.reverse()); pass2(); same([M[1].state.connRules.rules.map((r) => r.name), M[1].state.connRules], [['Two there', 'One here'], M[0].state.connRules], 'the order goes over too'); turn(1, (r) => r.splice(0)); pass2(); same(M.map((m) => 'connRules' in m.state), [false, false], 'the last one gone: no rules on either side, and no empty list in the file');
  turn(1, (r) => r.push({ id: 'l50', on: 'any', put: { do: 'size' } })); pass2(); same([M[0].state.connRules, M[0].toJSON().includes('"connRules"')], [{ v: 1, rules: [{ id: 'l50', on: 'any', put: { do: 'size' } }] }, true], 'and the first one again');
}
{ // the assistant's old way to put them all
  const { detailTools } = await load('agents.js'), m = project(), T = detailTools({ model: () => m, built: () => null, marks: () => new Map(), selected: () => [], busy: () => null }).find((x) => x.name === 'connection_autopilot'), msg = (f) => { try { f(); return ''; } catch (e) { return e.message; } };
  rule(m, { name: 'Others', on: 'column', put: { do: 'leave', note: 'by others' } }); const was = m.toJSON(); ok(/connection_rules_apply/.test(msg(() => T.run({}))) && /connection_rules_apply/.test(msg(() => T.preview({}))) && m.toJSON() === was, 'it does not put what a rule leaves to others'); m.undo(); same(T.preview({}).wouldAdd && Object.values(T.preview({}).wouldAdd).some((n) => n === 1), true, 'without rules it does as always');
}
same([Rep.typedName('length', 'us'), Rep.typedName('length', 'si'), Rep.fromShown(17.7, 'length', 'us'), Rep.toShown(457.2, 'length', 'us'), Rep.fromShown(300, 'length', 'si')], ['in.', 'mm', 449.58, 18, 300], 'a depth is typed in inches where the drawings are, and kept in mm');
console.log(`detailcraft conn-rules-review: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
