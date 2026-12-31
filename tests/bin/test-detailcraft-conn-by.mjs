#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/*
 * test-detailcraft-conn-by.mjs: what a connection remembers of the rule that made it (conn-by.js), and what comes of it: one changed by hand is kept, copies, mirrors, forms, locks, what was sent to production, another
 * profile and its question (conn-rules-ui.js), the way back to the rule, templates in use, and one undo step for all of it. A stand-in page.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

class Node {
  constructor(tag) { this.tagName = String(tag).toUpperCase(); this.children = []; this.dataset = {}; this.style = {}; this.attrs = {}; this.on = {}; this.own = ''; this.checked = false; }
  addEventListener(k, f) { (this.on[k] ||= []).push(f); }
  fire(k) { for (const f of this.on[k] || []) f({ type: k, target: this, preventDefault() {}, stopPropagation() {} }); }
  click() { this.fire('click'); } showModal() { this.open = true; } close() { this.open = false; this.fire('close'); } remove() { if (this.up) this.up.children = this.up.children.filter((x) => x !== this); } focus() {}
  setAttribute(k, v) { this.attrs[k] = String(v); }
  append(...c) { for (const x of c.flat(9)) if (x instanceof Node) { x.up = this; this.children.push(x); } else this.own += String(x); }
  get textContent() { return this.own + this.children.map((c) => c.textContent).join(' '); } set textContent(v) { this.children = []; this.own = String(v); }
  *walk() { for (const c of this.children) { yield c; yield* c.walk(); } }
}
globalThis.document = { createElement: (t) => new Node(t), createElementNS: (_, t) => new Node(t), addEventListener() {}, querySelector: () => null, body: new Node('body'), documentElement: new Node('html'), activeElement: null }; globalThis.Node = Node; globalThis.HTMLElement = Node; globalThis.window = { addEventListener() {}, dispatchEvent() {}, confirm: () => true, localStorage: { getItem: () => null, setItem() {} } };

const HERE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(HERE, 'public_html/assets/apps/detailcraft/dev'), load = (f) => import(pathToFileURL(path.join(APP, f)));
let pass = 0, fail = 0;
const ok = (v, what) => { if (v) pass++; else { fail++; console.error('FAIL ' + what); } }, say = (x) => String(JSON.stringify(x)).slice(0, 500), same = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), what + ': ' + say(a) + ' is not ' + say(b)), copy = (x) => structuredClone(x);
const { Model, starterState } = await load('model.js'), B = await load('conn-by.js'), P = await load('conn-rules-plan.js'), Say = await load('conn-rules-say.js'), Cl = await load('clipboard.js'), T = await load('transform.js'), I = await load('i18n.js'), { t } = I, { newOne } = await load('conn-kinds.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), { mountConnRules } = await load('conn-rules-ui.js'), { paramLabel } = await load('connections.js');
I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });

const TAB = { rows: 3, boltD: 20, hole: 22 }, frame = () => { const m = new Model(starterState('F')); let ids; m.change('m', (tx) => { ids = [...[0, 6000].map((x) => ({ type: 'column', profile: 'W12x50', start: [x, 0, 0], end: [x, 0, 4000], rotation: 90 })), { type: 'beam', profile: 'W16x26', start: [0, 0, 3500], end: [6000, 0, 3500] }].map((x) => tx.addMember(x)); }); return { m, ids }; };
const tpl = (m, name, type, params) => { let id; m.change('t', (tx) => { id = tx.addTemplate({ name, type, params }); }); return id; };
/** A frame with its rules, and everything they ask for in it: tabs with 3 rows, or with 2 where 3 do not go in, and base plates. */
function ruled(more = {}) {
  const { m, ids } = frame(), st = tpl(m, 'ST3', 'sheartab', TAB), two = tpl(m, 'ST2', 'sheartab', { ...TAB, rows: 2 }), bp = tpl(m, 'BP', 'baseplate', { length: 450, width: 400, tp: 25 });
  m.change('r', (tx) => tx.setConnRules({ rules: [{ name: 'Tabs', on: 'column', put: { do: 'make', cmd: 'sheartabs', tpl: [st, two] } }, { on: 'foot', put: { do: 'make', cmd: 'baseplate', tpl: [bp] } }], ...more })); m.change('a', (tx) => P.applyPlan(tx, P.planRules(m.state)));
  return { m, ids, st, two, bp, tab: () => m.state.connections.find((c) => c.beam === ids[2] && c.end === 'start'), counts: () => P.planRules(m.state).counts };
}

// ---- what is remembered ----
{
  const R = ruled(), { m } = R, c = R.tab(); same(R.counts(), { ok: 4 }, 'all as the rules ask'); same([c.by.r, B.isRuled(c), 'q' in c.by], [m.state.connRules.rules[0].id, true, false], 'its rule and its print');
  for (const [x, what] of [[null, 'nothing'], [{ r: 'm1', p: 'a' }, 'a member'], [{ r: 'l1', p: 7 }, 'a number'], [{ r: 'l1', p: 'x'.repeat(40) }, 'too long'], [{ r: 'l1', p: '<b>' }, 'spoiled']]) same(B.cleanBy(x), null, 'not kept: ' + what); same(B.cleanBy({ r: 'l1', p: 'ab', q: '<', z: 1 }), { r: 'l1', p: 'ab' }, 'and nothing else');
  m.change('h', (tx) => tx.updateConnection(c.id, { rows: 2 })); let i = P.planRules(m.state).items.find((x) => x.conn === c.id); same([i.state, i.edited, !!i.row], ['hand', true, false], 'changed by hand: it is a person\'s now'); m.change('a', (tx) => P.applyPlan(tx, P.planRules(m.state))); same(R.tab().params.rows, 2, 'and the rules leave it');
  m.change('h', (tx) => tx.updateConnection(c.id, { rows: 3 })); same(R.counts(), { ok: 4 }, 'changed back it is the rule\'s again'); m.change('w', (tx) => tx.updateConnection(c.id, { boltStd: 0, forceV: 50 })); same(R.counts(), { ok: 4 }, 'how long its bolts are, and the forces typed for its check, are no change of it');
}

// ---- the way back to the rule ----
{
  const R = ruled(), { m } = R, c = R.tab(); same(P.backToRule(m.state, c.id).same, true, 'it is as the rule asks'); m.change('h', (tx) => { tx.updateConnection(c.id, { rows: 2, tp: 12, forceV: 80 }); }); const back = P.backToRule(m.state, c.id); same([back.same, back.rule], [false, c.by.r], 'which rule there is for it'); const n = m.undoStack.length; m.change('b', (tx) => P.giveBack(tx, c.id, back)); const now = R.tab();
  same([now.id, now.params.rows, now.params.tp, now.params.forceV, m.undoStack.length], [c.id, 3, 10, 80, n + 1], 'the same connection, with the settings of the rule and its own force, in one step'); same(R.counts(), { ok: 4 }, 'and all is well');
  // a connection of another kind, put by hand
  const S = ruled(); let id; S.m.change('h', (tx) => { tx.removeConnections([S.tab().id]); id = tx.addConnection(newOne(tx.s, { type: 'clipangle', beam: S.ids[2], end: 'start', column: S.ids[0] })); }); same(Object.entries(S.counts()).sort(), [['hand', 1], ['ok', 3]], 'one of another kind by hand'); const b2 = P.backToRule(S.m.state, id); let made; S.m.change('b', (tx) => { made = P.giveBack(tx, id, b2); }); same([S.m.connection(id) ?? null, S.m.connection(made).type, S.m.connection(made).by.r], [null, 'sheartab', S.m.state.connRules.rules[0].id], 'it is taken out for the one of the rule'); S.m.undo(); same(S.m.connection(id).type, 'clipangle', 'and back in one step');
  same(P.backToRule(m.state, 'j99').why.code, 'gone', 'one that is not there'); m.change('r', (tx) => tx.setConnRules({ rules: [m.state.connRules.rules[1]] })); same(P.backToRule(m.state, c.id).why.code, 'no-rule', 'no rule takes it any more'); same(P.planRules(m.state).items.find((i) => i.conn === c.id).why.code, 'no-rule', 'and it is out of date for that');
}

// ---- copies, mirrors, other projects ----
{
  const sorted = (o) => Object.entries(o).sort(), R = ruled(), { m, ids } = R, refs = ids.map((id) => ({ kind: 'member', id })), clip = Cl.readClip(copy(Cl.copyClip(m.state, refs).clip)); m.change('p', (tx) => Cl.pasteInto(tx, clip, [0, 9000, 0])); same(R.counts(), { ok: 8 }, 'a copy in the same project is as its rules ask');
  const other = ruled(); other.m.change('p', (tx) => Cl.pasteInto(tx, clip, [0, 9000, 0])); same([other.counts().ok, other.counts().hand], [4, 4], 'in another project they are put by hand, whatever number its rules have'); const bare = frame(); bare.m.change('p', (tx) => Cl.pasteInto(tx, clip, [0, 9000, 0])); ok(!bare.m.state.connections.some((c) => c.by) && JSON.parse(bare.m.toJSON()).version < 65, 'and in one without rules nothing is remembered');
  const hand = R.tab().id; m.change('h', (tx) => tx.updateConnection(hand, { rows: 2 })); const c2 = Cl.readClip(copy(Cl.copyClip(m.state, refs).clip)); m.change('p', (tx) => Cl.pasteInto(tx, c2, [0, 18000, 0])); same(sorted(R.counts()), [['hand', 2], ['ok', 10]], 'the copy of one changed by hand is one changed by hand');
  // welded flanges, with a plate on one side of the web of the column: in a mirror it is on the other side
  const M = {}, DBL = { flangeJoin: 1, weld: 8, cstSides: 2, dblT: 10, dblWeld: 6, dblSides: 1, dblExt: 60 }; M.m = new Model(starterState('M')); M.m.change('m', (tx) => { M.ids = [{ type: 'column', profile: 'W12x65', start: [0, 0, 0], end: [0, 0, 6000], rotation: 0 }, { type: 'beam', profile: 'W16x26', start: [0, 0, 3000], end: [6000, 0, 3000] }].map((x) => tx.addMember(x)); }); M.tab = () => M.m.state.connections[0]; M.counts = () => { const { free, ...c } = P.planRules(M.m.state).counts; return c; };
  const wf = tpl(M.m, 'WF', 'moment', DBL); M.m.change('r', (tx) => tx.setConnRules({ rules: [{ on: 'column', put: { do: 'make', cmd: 'weldflanges', tpl: [wf] } }, { on: 'foot', put: { do: 'leave' } }] })); { const p = P.planRules(M.m.state); same(p.items.filter((i) => i.type === 'column').map((i) => [i.state, Say.whyText(i.why)]), [['new', '']], 'welded flanges go in'); M.m.change('a', (tx) => P.applyPlan(tx, p)); }
  const r2 = M.ids.map((id) => ({ kind: 'member', id })), side = M.tab()?.params.dblSides; M.m.change('mirror', (tx) => T.transformRefs(tx, M.m.state, r2, T.mirrorXf([0, 3000, 0], [1000, 3000, 0]))); same(M.counts(), { ok: 1, left: 1 }, 'mirrored, it is as the rule asks still'); const f = M.tab().params.dblSides; same([side ?? 1, f], [1, 3], 'on its other side'); ok(!!M.tab().by.q, 'and it knows what was asked');
  M.m.change('t', (tx) => tx.addTemplate({ name: 'WF', type: 'moment', params: { ...DBL, dblT: 12 } })); const p = P.planRules(M.m.state); same(p.counts.stale, 1, 'the template is changed: what it made is out of date'); M.m.change('a', (tx) => P.applyPlan(tx, p)); same([M.tab().params.dblT, M.tab().params.dblSides], [12, f], 'made again on the side where it is'); same(M.counts(), { ok: 1, left: 1 }, 'and as asked'); M.m.change('h', (tx) => tx.updateConnection(M.tab().id, { dblSides: 1 })); same(M.counts().hand, 1, 'put on the other side by hand it is a person\'s');
}

// ---- forms, locks, what was sent ----
{
  const { putGen } = await load('gen-make.js'), KINDS = ['portal', 'truss', 'platform', 'stairtower', 'rack', 'handrail', 'ladder', 'spiral']; let seen = 0;
  for (const kind of KINDS) { const m = new Model(starterState('G')); try { m.change('g', (tx) => putGen(tx, { rec: { kind }, tr: t })); } catch { continue; } const own = new Set((m.state.gens || []).flatMap((g) => Object.values(g.made?.c || {}).map((v) => v[0]))); if (!own.size) continue; seen++;
    m.change('r', (tx) => tx.setConnRules({ rules: [{ on: 'any', put: { do: 'size' } }] })); const l = P.planRules(m.state).items.filter((i) => own.has(i.conn)); ok(l.length && l.every((i) => i.state === 'gen' && !i.row), kind + ': the connections of a form are its own'); same(P.backToRule(m.state, [...own][0]).why.code, 'form', kind + ': there is no way to a rule for them'); }
  ok(seen > 0, 'a form that makes connections was tried');
  const thick = (S) => S.m.change('t', (tx) => tx.addTemplate({ name: 'ST3', type: 'sheartab', params: { ...TAB, tp: 12 } })), L = ruled(); L.m.change('l', (tx) => tx.setLocked([L.ids[0]], true)); thick(L); const p = P.planRules(L.m.state), i = p.items.find((x) => x.conn === L.tab().id); same([i.state, i.why.code, i.why.vars.id, p.counts.stale], ['shut', 'locked', L.ids[0], 1], 'at a locked column: told, not touched'); L.m.change('a', (tx) => P.applyPlan(tx, p)); same(L.tab().params.tp, 10, 'and it stays'); ok(P.backToRule(L.m.state, i.conn).why, 'nor is there a way back while it is locked');
  const K = await import(pathToFileURL(path.join(HERE, 'tools/detailcraft-test/send-kit.mjs'))), S = ruled(); await K.send(S.m, { ids: [S.ids[0]] }); ok(S.m.state.sendings?.length, 'the column was sent'); thick(S); const q = P.planRules(S.m.state).items.find((x) => x.conn === S.tab().id); same([q.state, q.why?.code], ['shut', 'sent'], 'at a column that was sent to production'); ok(!/rules\.|\{/.test(Say.whyText(q.why, (id) => id)), 'in words: ' + Say.whyText(q.why, (id) => id));
}

// ---- another profile, and the question ----
const tick = () => new Promise((r) => setTimeout(r, 0));
function page(R, { refuse = false } = {}) {
  const root = new Node('main'), said = [], sel = [], ST = { model: R.m, marks: markParts(build(R.m.state)) }, edit = (label, fn) => { if (refuse) { said.push('refused'); return null; } try { const r = R.m.change(label, fn); return r === undefined ? true : r; } catch (e) { said.push(e.message); return null; } };
  const pg = { root, said, sel, ST, drawn: 0 }, ui = mountConnRules({ ST, print: (s) => said.push(s), edit, root, renderProps() { pg.drawn++; }, setSelection: (l) => sel.push(l) }), all = () => [...root.walk()], press = async (key) => { const b = all().find((n) => n.tagName === 'BUTTON' && n.textContent.trim() === t(key)); if (!b) throw new Error('no button ' + key); b.click(); await tick(); };
  return Object.assign(pg, ui, { all, press, dialog: () => all().find((n) => n.tagName === 'DIALOG') ?? null, change: (ids, to, done) => ui.newProfile({ label: 'Profile', ids, to, done, change: (tx) => { for (const id of ids) tx.updateMember(id, { profile: to }); return ids.length; } }) });
}
{
  let R = ruled(), pg = page(R), n = R.m.undoStack.length, before = R.m.toJSON(), res; const beam = () => R.m.member(R.ids[2]).profile;
  const w = P.withProfile(R.m.state, [R.ids[2]], 'W10x22'); same([w.again.map((i) => [i.tpl, i.row.params.rows]), w.stay], [[[R.two, 2], [R.two, 2]], []], 'a shallow beam: the second template at both ends'); same(R.m.toJSON(), before, 'looking changes nothing'); same(P.withProfile(R.m.state, [R.ids[2]], 'W16x31').again, [], 'one as deep: the same');
  pg.change([R.ids[2]], 'W16x31'); same([pg.dialog(), beam(), pg.said], [null, 'W16x31', []], 'nothing to ask, nothing said'); R.m.undo();
  pg.change([R.ids[2]], 'W10x22', (r) => { res = r; }); ok(pg.dialog()?.open && beam() === 'W16x26', 'it is asked before anything is changed'); const words = pg.dialog().textContent; ok(words.includes('W10x22') && words.includes('ST2') && !/rules\.|\{\w/.test(words), 'with the connections and what they would be: ' + words.slice(0, 300)); same(pg.all().filter((x) => x.tagName === 'LI').length, 2, 'both');
  await pg.press('app.ask.cancel'); same([beam(), R.m.undoStack.length, pg.dialog(), res, pg.drawn], ['W16x26', n, null, null, 1], 'cancelled: nothing');
  pg.change([R.ids[2]], 'W10x22', (r) => { res = r; }); await pg.press('rules.change.leave'); same([beam(), R.tab().params.rows, R.m.undoStack.length, res], ['W10x22', 3, n + 1, 1], 'left as they are'); same([R.counts().stale, R.counts().ok], [2, 2], 'and they are out of date'); ok(pg.said.at(-1) === t('rules.change.told', { n: 2 }), 'which is said'); const pr = Say.rulesProblems(P.planRules(R.m.state), R.m.state, (id) => id); same(pr.map((x) => [x.code, x.about[0].kind]), [['rules.stale', 'conn'], ['rules.stale', 'conn']], 'here and in Problems'); ok(pr.every((x) => !/rules\.|\{/.test(x.text)), 'in words: ' + pr[0]?.text);
  same(P.withProfile(R.m.state, [R.ids[2]], 'W10x26').again.length, 0, 'what was out of date before is no matter of the next change'); R.m.undo(); same([beam(), R.tab().params.rows], ['W16x26', 3], 'one step back');
  pg.change([R.ids[2]], 'W10x22'); await pg.press('rules.change.apply'); same([beam(), R.tab().params.rows, R.m.undoStack.length], ['W10x22', 2, n + 1], 'applied, in the same step'); same(R.counts(), { ok: 4 }, 'all as the rules ask'); R.m.undo(); same(R.m.toJSON(), before, 'one undo for the beam and its connections'); R.m.redo(); same(R.tab().params.rows, 2, 'and one redo'); R.m.undo();
  pg.change([R.ids[2]], 'W10x22'); pg.all().find((x) => 'rulesAlways' in x.dataset).checked = true; await pg.press('rules.change.apply'); same(R.m.state.connRules.after, 'always', 'not to be asked again in this project'); pg.change([R.ids[2]], 'W16x26'); same([pg.dialog(), beam(), R.tab().params.rows], [null, 'W16x26', 3], 'and it is not');
  R = ruled({ after: 'tell' }); pg = page(R); pg.change([R.ids[2]], 'W10x22'); same([pg.dialog(), R.tab().params.rows, pg.said], [null, 3, [t('rules.change.told', { n: 2 })]], 'a project that only tells');
  // by hand, and what no rule can make
  R = ruled(); R.m.change('h', (tx) => tx.updateConnection(R.tab().id, { tp: 12 })); same(P.withProfile(R.m.state, [R.ids[2]], 'W10x22').again.length, 1, 'the one changed by hand is not asked about'); const hand = JSON.stringify(R.tab()); pg = page(R); pg.change([R.ids[2]], 'W10x22'); const asked = pg.dialog().textContent; ok(asked.includes(t('rules.change.hand', { n: 1 })), 'it is said that one was changed by hand and stays: ' + asked); ok(asked.includes(t('rules.card.diff', { label: paramLabel('sheartab', 'rows'), from: '3', to: '2' })) && !/rules\.|\{/.test(asked), 'and of the other what would change'); await pg.press('rules.change.apply'); same(JSON.stringify(R.tab()), hand, 'and not touched');
  R = ruled({ after: 'always' }); const small = P.withProfile(R.m.state, [R.ids[2]], 'W4x13'); same([small.again.length, small.stay.length, !!small.stay[0]?.why], [0, 2, true], 'a beam that takes none of its templates'); pg = page(R); pg.change([R.ids[2]], 'W4x13'); same([R.tab().params.rows, pg.said.at(-1)], [3, t('rules.change.told', { n: 2 })], 'its connections stay, and it is said');
  R = ruled(); pg = page(R, { refuse: true }); pg.change([R.ids[2]], 'W10x22', (r) => { res = r; }); await pg.press('rules.change.apply'); same([res, pg.said], [null, ['refused']], 'an edit that is refused says no more');
  const N = frame(); pg = page({ m: N.m }); pg.change([N.ids[2]], 'W10x22'); same([N.m.member(N.ids[2]).profile, pg.said, pg.block({ id: 'j1' })], ['W10x22', [], []], 'a project without rules: as ever');
}

// ---- the panel of a connection ----
{
  const R = ruled(), pg = page(R), at = () => pg.block(R.tab())[0], back = (n) => [...n.walk()].find((x) => 'rulesBack' in x.dataset) ?? null, named = { rule: t('rules.rule.named', { n: 1, name: 'Tabs' }) }; same([at().dataset.connRule, at().textContent.trim(), back(at())], ['ok', t('rules.by.rule', named), null], 'made by a rule: which, and nothing to press');
  R.m.change('h', (tx) => tx.updateConnection(R.tab().id, { rows: 2 })); ok(at().dataset.connRule === 'hand' && back(at()), 'by hand: the way back'); back(at()).click(); same([R.tab().params.rows, at().dataset.connRule, pg.said.at(-1)], [3, 'ok', t('rules.back.done', named)], 'pressed');
  R.m.change('p', (tx) => tx.updateMember(R.ids[2], { profile: 'W10x22' })); same([at().dataset.connRule, !!back(at())], ['stale', true], 'out of date: it can be made again'); R.m.change('p', (tx) => tx.updateMember(R.ids[2], { profile: 'W4x13' })); same([at().dataset.connRule, back(at())], ['stale', null], 'and when nothing can be made, why'); ok(at().textContent.includes('ST3'), at().textContent);
  let id; R.m.change('x', (tx) => { tx.updateMember(R.ids[2], { profile: 'W16x26' }); tx.removeConnections([R.tab().id]); id = tx.addConnection(newOne(tx.s, { type: 'clipangle', beam: R.ids[2], end: 'start', column: R.ids[0] })); }); back(pg.block(R.m.connection(id))[0]).click(); same([R.tab().type, pg.sel], ['sheartab', [[{ kind: 'conn', id: R.tab().id }]]], 'another in its place is the one selected');
}

// ---- the assistant ----
{
  const Ag = await load('agents.js'), tool = (R) => { const app = { model: () => R.m, built: () => build(R.m.state), marks: () => markParts(build(R.m.state)), busy: () => null, selected: () => [] }; return Ag.detailTools(app).find((x) => x.name === 'member_set'); };
  let R = ruled(), n = R.m.undoStack.length, r = tool(R).run({ id: R.ids[2], profile: 'W10x22' }, {}); same([R.tab().params.rows, r.connectionsMadeAgain, r.outOfDate?.length], [3, 0, 2], 'set to ask: left, and told'); R.m.undo(); r = tool(R).run({ id: R.ids[2], profile: 'W10x22', applyRules: true }, {}); same([R.tab().params.rows, r.connectionsMadeAgain, r.outOfDate, R.m.undoStack.length], [2, 2, [], n + 1], 'asked to apply them, in one step');
  R = ruled({ after: 'always' }); r = tool(R).run({ id: R.ids[2], profile: 'W10x22' }, {}); same(R.tab().params.rows, 2, 'as the project is set'); r = tool(R).run({ id: R.ids[2], profile: 'W16x26', applyRules: false }, {}); same(R.tab().params.rows, 2, 'or as it is told'); R = ruled(); same('connectionsMadeAgain' in tool(R).run({ id: R.ids[2], name: 'B' }, {}), false, 'no word of it otherwise');
}
console.log('detailcraft conn-by: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
