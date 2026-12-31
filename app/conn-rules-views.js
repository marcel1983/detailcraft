/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-rules-views.js: the three views of the "Connect all" tab: the nodes, the rules, and the nodes without a connection; the marks of the nodes in the model, the card of the one that is chosen, and the window
 * before the connections go in. What the rules say: conn-rules-plan.js; in words: conn-rules-tell.js; the form of a rule: conn-rules-form.js. A project without rules keeps the tab it had (autopilot-ui.js) in the first view.
 *
 *   mountRuleViews(app, { propose() → the program's proposal (autopilot.js), today() → [nodes] }) → { panel(), card(), away(), plan(), planSteps(), fromConn(id), edit(rule id) }
 *   app: that of autopilot-ui.js, and, each when the page has it: root, view(), setSelection(refs), renderProps(), openConn(id), connect(), download(name, text, type), solved() (the result of the analysis while it is the model's, conn-rules-force.js solvedNow), author(), withUnits(fn), storage(), props(), report(), fileHost()
 *     card()        → [nodes] over the properties while the tab is open: the chosen node, or that of the selected connection           away()   another tab is open: no marks
 *     plan()        → what the rules say of the model as it is, or null while it is being worked out in a large one (the tab is drawn again then)        planSteps()   the same, stopping between its searches
 *     forcesSeen()  has the analysis been run, or its result gone, since the rules were worked out: they are to be worked out again
 *     fromConn(id)  the form of a rule with what that connection has
 */
import { el } from './ui-util.js';
import { t } from './i18n.js';
import { openDialog } from './notes-dialogs.js';
import { longList } from './long-list.js';
import { toCsv } from './csv.js';
import { endAt, membersOf } from './conn-kinds.js';
import { build } from './build.js';
import { leftKey, leftVars } from './autopilot.js';
import { AFTER } from './conn-rules.js';
import { planSteps, applyPlan, checkPlan, backToRule, giveBack, jointOf } from './conn-rules-plan.js';
import { needForces } from './conn-rules-force.js';
import { printOf } from './conn-by.js';
import { whyText } from './conn-rules-say.js';
import { signOf, placeAt, whereText, ruleTitle, forText, putText, rowText, connText, triedLines, changesOf, ruleFrom, placeRule, leftTable, typeText, numberOf, STATE_ORDER, BARE } from './conn-rules-tell.js';
import { openRuleForm, draftState, sizeRule } from './conn-rules-form.js';

const AT_ONCE = 300, SLICE = 30, SHOWN = 12, VIEWS = ['nodes', 'rules', 'left'];   // members that are looked at without a wait; ms of work between two breaks; lines of a list in a window
export const reviewIds = (state, key) => { const id = 'rules:' + state + ':' + key; return [id, 'detailcraft.autopilot:' + id]; };   // as it is told here, and as the Problems list names it
const btn = (label, onclick, { main = false, off = false, title, data = {}, pressed } = {}) => el('button', { type: 'button', className: (main ? 'btn-plot' : 'btn-line') + ' btn-sm-dc', disabled: off, title, dataset: data, ...(pressed === undefined ? {} : { 'aria-pressed': String(pressed) }), onclick }, label);
const link = (label, onclick, data = {}, more = {}) => el('button', { type: 'button', className: 'dc-linkbtn', dataset: data, ...more, onclick }, label);

export function mountRuleViews(app, { propose, today }) {
  let view = 'nodes', chosen = null, only = null, marksOn = true, draft = null, kept = null, busy = null, of = null, bareKept = null;
  const model = () => app.getModel(), S = () => model().state, units = (fn) => (app.withUnits ? app.withUnits(fn) : fn()), V = () => app.view?.() || null, label = (id) => app.label(id);
  const fresh = () => { if (of !== model()) { of = model(); chosen = null; only = null; draft = null; } };   // what was chosen says nothing of another model

  // ---- what the rules say, worked out once for each state of the model ----
  const solved = () => (needForces(S().connRules?.rules) && app.solved?.()) || null;
  const had = () => (kept && kept.m === model() && kept.v === model().version && kept.f === solved() ? kept.plan : null);
  function* steps() { const now = had(); if (now) return now; const m = model(), v = m.version, f = solved(), plan = yield* planSteps(m.state, { solved: f }); kept = { m, v, f, plan }; return plan; }
  const forcesSeen = () => !!kept && kept.m === model() && kept.v === model().version && kept.f !== solved();
  function plan() {
    const now = had(); if (now || !S().connRules) return now; const run = steps(); if (S().members.length <= AT_ONCE) { for (;;) { const r = run.next(); if (r.done) return r.value; } }
    const m = model(), v = m.version, f = solved(); if (busy?.m === m && busy.v === v && busy.f === f) return null; const job = busy = { m, v, f };
    const go = () => { if (busy !== job || model() !== m || m.version !== v) { if (busy === job) busy = null; return; } const t0 = Date.now(); for (;;) { const r = run.next(); if (r.done) { busy = null; app.rerender(); app.renderProps?.(); return; } if (Date.now() - t0 > SLICE) break; } setTimeout(go, 0); }; setTimeout(go, 0); return null;
  }
  /** The nodes of a project without rules, from the program's proposal. */
  function bare() {
    const m = model(), pr = propose(); if (bareKept?.pr === pr && bareKept.v === m.version) return bareKept.items; const st = m.state, by = new Map(st.members.map((x) => [x.id, x])), out = [], near = (a, b) => { const A = by.get(a), B = by.get(b); if (!A || !B || A.type === 'column') return 'start'; const far = (p) => { const d = B.end.map((q, k) => q - B.start[k]), L = d.reduce((s, q) => s + q * q, 0) || 1, u = Math.max(0, Math.min(1, p.reduce((s, q, k) => s + (q - B.start[k]) * d[k], 0) / L)); return Math.hypot(...p.map((q, k) => q - B.start[k] - d[k] * u)); }; return far(A.start) <= far(A.end) ? 'start' : 'end'; };
    for (const i of pr.items) out.push({ key: 'add:' + out.length, member: i.about, members: membersOf(i.conn).filter(Boolean), end: endAt(st, i.conn, i.about) || null, conn: null, rule: null, state: 'add' });
    for (const x of pr.tight) out.push({ key: 'check:' + x.conn, member: x.beam, members: [x.beam], end: endAt(st, m.connection(x.conn), x.beam) || 'start', conn: x.conn, rule: null, state: 'check', text: t('auto.prob.web-rows', { ...x.vars, mark: label(x.beam) }) });
    for (const l of pr.left) { const ids = l.about.map((a) => a.id); out.push({ key: [l.code, ...ids].join(':'), member: ids[0], members: ids, end: near(...ids), conn: null, rule: null, state: 'wait', text: t(leftKey(l), leftVars(l, label)) }); }
    for (const f of pr.free) out.push({ key: 'bare:' + f.id + ':' + f.end, member: f.id, members: [f.id], end: f.end, conn: null, rule: null, state: 'free', text: t('auto.free.' + f.end) });
    bareKept = { pr, v: m.version, items: out }; return out;
  }
  const items = () => (S().connRules ? plan()?.items || null : bare());
  const reviewed = () => new Map((S().problems?.accepted || []).map((a) => [a.id, a])), reviewOf = (R, i) => reviewIds(i.state, i.key).map((id) => R.get(id)).find(Boolean) || null;
  const whyOf = (i) => i.text || (i.state === 'free' || i.state === 'no-kind' || i.state === 'sizes' ? t('rules.told.' + i.state) : i.state === 'none' ? t('rules.told.none') : whyText(i.why, label));

  // ---- the marks in the model ----
  function marks() {
    const v = V()?.nodeMarks; if (!v) return; if (!marksOn) { v.show(null); return; }
    const st = draft ? draft.state : S(), list = draft ? draft.plan.items.filter((i) => i.rule === draft.id || i.tries?.some((x) => x.rule === draft.id)) : items(); if (!list) return; const by = new Map(st.members.map((m) => [m.id, m])), get = (id) => by.get(id), told = [];
    for (const i of list) { const at = placeAt(st, i, get); if (at) told.push({ key: i.key, member: i.member, at, ...signOf(st.connRules, i) }); }
    v.onPick = (key) => choose(key, true); v.key = chosen; v.joint = null; v.show(told); picture();
  }
  /** The connection of the chosen node as it would be, where it would be. */
  function picture() { const v = V()?.nodeMarks; if (!v || !marksOn) return; const st = draft ? draft.state : S(), i = chosen && (draft ? draft.plan.items : items() || []).find((x) => x.key === chosen); let joint = null; if (i?.row && i.state !== 'ok') try { joint = jointOf(st, i); } catch { /* it is told in the list why it cannot be made */ } v.picture(joint); }
  const away = () => { V()?.nodeMarks?.show(null); };
  const focusOn = (q) => app.report?.()?.querySelector?.(q)?.focus?.({ preventScroll: true });
  let last = null;   // what was pressed: the tab is drawn again once more when the edit has been checked
  const redraw = (q) => { last = q ? { q, at: Date.now() } : null; app.rerender(); if (q) focusOn(q); };
  /** The tab is drawn anew while something in it has the focus: it goes to the same thing of the new one. */
  function keepFocus() {
    const box = app.report?.(), a = box?.ownerDocument?.activeElement; let q = null; if (last && Date.now() - last.at < 50) q = last.q; else if (a && box.contains?.(a)) { const k = a.getAttributeNames().find((n) => /^data-(rule|node|draft)/.test(n)); if (k) q = '[' + k + '="' + CSS.escape(a.getAttribute(k)) + '"]'; } else if (last && Date.now() - last.at < 3000 && a === box?.ownerDocument?.body) q = last.q;
    if (q) queueMicrotask(() => focusOn(q));
  }

  function choose(key, fromView = false) {
    const i = (draft ? draft.plan.items : items() || []).find((x) => x.key === key); if (!i) return; chosen = key; V()?.nodeMarks?.mark(key); picture();
    app.setSelection?.([i.conn ? { kind: 'conn', id: i.conn } : { kind: 'member', id: i.member }]);
    const box = app.report?.(); for (const r of box?.querySelectorAll?.('[data-rule-node]') || []) { const on = r.dataset.ruleNode === key; if (on) r.setAttribute('aria-current', 'true'); else r.removeAttribute('aria-current'); if (on && fromView) r.scrollIntoView?.({ block: 'nearest' }); }
    if (!fromView) { const v = V(), at = placeAt(S(), i); if (at && v?.nodeMarks && !v.nodeMarks.under({ ...sizeOf(v), ...v.toScreen(at) })) v.focusPoint(at, 5000); }   // chosen in the list, and not in sight
    app.print([label(i.member), t('rules.state.' + i.state)].join(': '));
  }
  const sizeOf = (v) => { const r = v.canvas.getBoundingClientRect(); return { w: r.width, h: r.height }; };

  // ---- changes: each one undo step ----
  /** fn(the rules) → the rules. The first rule of a project brings the program's starting values after it, as what is done with the rest. */
  const setRules = (what, fn) => app.edit(what, (tx) => { const rec = tx.s.connRules || { rules: [sizeRule()] }, rules = fn(structuredClone(rec.rules), tx); tx.setConnRules({ ...rec, rules }); return true; });
  const still = (m, v) => model() === m && m.version === v;
  function accept(keys, p = plan()) {
    let r = null; const ok = app.edit(t('rules.accept.undo'), (tx) => { r = applyPlan(tx, p, keys); return true; }); if (ok === null || !r) return null;
    app.print([t('rules.accept.done', { n: r.added + r.changed + r.replaced }), r.failed.length ? t('rules.accept.failed', { n: r.failed.length, why: r.failed[0].why }) : ''].filter(Boolean).join(' ')); app.rerender(); return r;
  }
  function openForm(rule, { templates = [], at = null, source = null } = {}) {
    const st = S(), rules = st.connRules?.rules || [], fresh1 = !rules.some((r) => r.id === rule.id), where = at ?? (fresh1 ? placeRule(rules) : rules.findIndex((r) => r.id === rule.id));
    openRuleForm(app, { rule, templates, at: where, fresh: fresh1,
      see(d) { draft = { ...d, back: () => openForm(d.rule, { templates: d.templates, at: where, source }) }; chosen = null; redraw('[data-draft-back]'); },
      save(d) {
        let made = null; const f = app.solved?.() || null, ok = app.edit(t(fresh1 ? 'rules.undo.new' : 'rules.undo.change'), (tx) => {
          const now = new Map(); for (const x of d.templates) if (d.rule.put.tpl?.includes(x.id)) { const { id, ...c } = x; now.set(id, tx.addTemplate(c)); }
          const r = structuredClone(d.rule); if (r.put.tpl) r.put.tpl = r.put.tpl.map((id) => now.get(id) || id); const rec = tx.s.connRules || { rules: [sizeRule()] }, list = structuredClone(rec.rules), i = list.findIndex((x) => x.id === r.id); let n = i;
          if (i >= 0) list[i] = r; else { const { id, ...x } = r; n = Math.min(where, list.length); list.splice(n, 0, x); } tx.setConnRules({ ...rec, rules: list }); made = tx.s.connRules.rules[n].id;
          if (source) { const c = tx.s.connections.find((x) => x.id === source), b = c && backToRule(tx.s, source, { solved: f }); if (b?.row && b.rule === made && printOf(c) === printOf(b.row)) giveBack(tx, source, b); }   // the one it was taken from is as the rule asks: from now on it is one of its own
          return true;
        }); if (ok === null) return false; draft = null; if (view === 'left') view = 'nodes'; app.print(t('rules.saved', { n: numberOf(S().connRules, made) })); app.rerender(); app.renderProps?.(); return true;
      },
      remove() { if (setRules(t('rules.undo.remove'), (l) => l.filter((r) => r.id !== rule.id)) === null) return false; draft = null; app.print(t('rules.removed')); app.rerender(); return true; } });
  }
  const newRule = () => openForm({ id: 'l' + 9e15, on: 'column', put: { do: 'make', cmd: 'sheartabs', tpl: [] } });
  function fromPlace(o) { const r = units(() => ruleFrom(S(), o)); if (!r) { app.print(t('rules.from.no')); return; } const p = S().connRules ? plan() : null, key = o.item?.key || p?.items.find((x) => x.conn === o.conn)?.key || null; openForm(r.rule, { templates: r.template ? [r.template] : [], at: placeRule(S().connRules?.rules || [], p, key), source: o.conn || null }); }
  const editRule = (id) => { const r = S().connRules?.rules.find((x) => x.id === id); if (r) openForm(structuredClone(r)); };

  // ---- before they go in ----
  function review(keys = null) {
    const p = plan(), m = model(), v = m.version; if (!p) return; const list = p.items.filter((i) => i.row && (i.state === 'new' || i.state === 'stale') && (!keys || keys.has(i.key))), n = (...s) => p.items.filter((i) => s.includes(i.state) && (!only || inOnly(i))).length; if (!list.length) return;
    const strong = list.filter((i) => i.strength?.status === 'ok').length; let bad = null, out = null; const all = new Set(list.map((i) => i.key)), word = el('span', {}, t('rules.accept', { n: list.length })), said = el('div', { dataset: { ruleTrial: '' }, role: 'status' }, el('p', { className: 'dc-note' }, t('rules.trial.wait')));
    const nowKeys = () => (out?.checked ? new Set([...all].filter((k) => !bad.has(k))) : all), row = (k, q) => (q ? [el('tr', {}, el('td', {}, t('rules.review.' + k)), el('td', { className: 'n' }, String(q)))] : []);
    const table = el('table', { className: 'dc-table', dataset: { ruleReview: '' } }, el('thead', {}, el('tr', {}, el('th', {}, t('rules.review.what')), el('th', { className: 'n' }, t('rules.col.nodes')))), el('tbody', {}, ...row('new', list.filter((i) => i.state === 'new').length), ...row('again', list.filter((i) => i.state === 'stale').length), ...row('hand', n('hand')), ...row('gen', n('gen')), ...row('shut', n('shut')), ...row('left', n(...BARE))));
    const D = openDialog(app.root, { title: t('rules.review.title'), body: [table, said, el('p', { className: 'dc-note', dataset: { ruleStrength: '' } }, strong ? t('rules.review.strong', { n: strong, m: list.length - strong }) : t('rules.review.strength'))], buttons: [['cancel', t('app.ask.cancel')], [() => {
      if (!bad) { D.tell(t('rules.trial.wait')); return; } if (!still(m, v)) { D.close(); app.print(t('rules.review.changed')); return; } const k = nowKeys(); if (!k.size) { D.tell(t('rules.review.none')); return; } D.close(); accept(k, p);
    }, word, true]] });
    setTimeout(() => {
      if (!still(m, v)) return; let r; try { r = checkPlan(m.state, p, { keys: all, built: app.built?.() || build(m.state) }); } catch (e) { bad = new Set(); said.replaceChildren(el('p', { className: 'dc-note' }, t('rules.trial.failed', { why: e.message || String(e) }))); return; } bad = new Set(r.clashes.flatMap((c) => c.keys)); const at = new Map(list.map((i) => [i.key, i]));
      if (!r.clashes.length) { said.replaceChildren(el('p', { className: 'dc-note' }, t('rules.trial.fine'))); return; }
      out = el('input', { type: 'checkbox', dataset: { ruleSkip: '' } }); out.checked = r.clashes.some((c) => c.hard); const count = () => { word.textContent = t('rules.accept', { n: nowKeys().size }); }; out.addEventListener('change', count); count();
      const names = (s) => s.replace(/\bm\d+\b/g, (id) => label(id));
      said.replaceChildren(el('p', {}, t('rules.trial.found', { n: r.clashes.length })), el('ul', { className: 'dc-msgs' }, ...r.clashes.slice(0, SHOWN).map((c) => el('li', { className: c.hard ? 'is-hard' : '' }, c.keys.map((k) => label(at.get(k).member)).join(', ') + ': ' + names(c.text), link(t('rules.see'), () => { D.close(); view = 'nodes'; app.rerender(); choose(c.keys[0]); }, { ruleSee: c.keys[0] }))), ...(r.clashes.length > SHOWN ? [el('li', {}, t('rules.change.more', { n: r.clashes.length - SHOWN }))] : [])), el('label', { className: 'dc-note-check' }, out, ' ' + t('rules.trial.skip', { n: bad.size })));
    }, 30);
  }
  function markReviewed(list) {
    const note = el('input', { type: 'text', className: 'dc-input', maxLength: 500, id: 'dc-rule-note', dataset: { ruleNote: '' } }), D = openDialog(app.root, { title: t('rules.review.mark'), body: [el('p', { className: 'dc-ask-text' }, t('rules.mark.text', { n: list.length })), el('div', { className: 'dc-tb-row' }, el('label', { for: 'dc-rule-note' }, t('rules.mark.note')), note)], buttons: [['cancel', t('app.ask.cancel')], [() => {
      const ids = new Set(list.flatMap((i) => reviewIds(i.state, i.key))), one = { by: app.author?.() || '', reason: note.value.trim(), date: new Date().toISOString(), fp: '' }; D.close(); if (app.edit(t('rules.mark.undo'), (tx) => { tx.setAcceptedProblems([...(tx.s.problems?.accepted || []).filter((a) => !ids.has(a.id)), ...[...ids].map((id) => ({ id, ...one }))]); return true; }) === null) return; app.print(t('rules.mark.done', { n: list.length })); app.rerender(); app.renderProps?.();
    }, t('rules.review.mark'), true]] });
  }
  const unmark = (i) => { const ids = new Set(reviewIds(i.state, i.key)); if (app.edit(t('rules.mark.back-undo'), (tx) => { tx.setAcceptedProblems((tx.s.problems?.accepted || []).filter((a) => !ids.has(a.id))); return true; }) !== null) { app.rerender(); app.renderProps?.(); } };

  // ---- the card of a node ----
  const badge = (i, rec = S().connRules) => { const s = signOf(rec, i); return el('span', { className: 'dc-sign', dataset: { tone: s.tone, shape: s.shape }, 'aria-hidden': 'true' }, s.sign); };
  function card() {
    fresh(); const p = S().connRules && plan(); if (!p || draft) return []; const sel = app.selected(), one = sel.length === 1 ? sel[0] : null; if (!one) return [];
    const i = p.items.find((x) => x.key === chosen && (one.kind === 'conn' ? x.conn === one.id : one.kind === 'member' && !x.conn && x.member === one.id)) || (one.kind === 'conn' ? p.items.find((x) => x.conn === one.id) : null); if (!i) return [];
    return units(() => {
      const st = S(), rec = st.connRules, m = model().member(i.member), c = i.conn && model().connection(i.conn), acc = reviewOf(reviewed(), i), at = whereText(st, i, label), diff = c && i.row && i.state === 'stale' ? changesOf(c, i.row) : [], acts = [];
      const b = (key, fn, o = {}) => acts.push(btn(t(key), fn, { ...o, data: { nodeAct: key.slice(6) } })), rule = i.rule && rec.rules.find((r) => r.id === i.rule);
      if (i.row && (i.state === 'new' || i.state === 'stale')) b('rules.do.accept', () => accept(new Set([i.key])), { main: true });
      if (i.state === 'new') b('rules.do.here', () => { const r = accept(new Set([i.key])); if (r?.ids[0]) app.openConn?.(r.ids[0]); }, { title: t('rules.do.here.title') });
      if (i.state === 'stale') b('rules.do.keep', () => { if (app.edit(t('rules.do.keep'), (tx) => { tx.stampConnection(i.conn, null); return true; }) !== null) { app.print(t('rules.do.kept')); app.rerender(); app.renderProps?.(); } }, { title: t('rules.do.keep.title') });
      if (['wait', 'none', 'left', 'no-kind', 'sizes'].includes(i.state)) b('rules.do.connect', () => app.connect?.());
      if (rule && !c) b('rules.do.edit', () => editRule(rule.id));
      if (i.type && ['wait', 'none', 'left'].includes(i.state)) b('rules.do.make', () => fromPlace({ item: i }));
      if (BARE.has(i.state) && !acc) b(i.state === 'free' ? 'rules.do.free' : 'rules.do.reviewed', () => markReviewed([i]));
      return [el('section', { className: 'dc-rule-card', dataset: { nodeCard: i.key } }, el('p', { className: 'dc-sub' }, t('rules.card')),
        el('p', {}, el('strong', {}, [label(i.member), m?.profile].filter(Boolean).join(', ')), el('br'), [i.type && typeText(i.type), at].filter(Boolean).join(', ')),
        el('p', { className: 'dc-node-row' }, badge(i), el('span', {}, [t('rules.state.' + i.state), rule && i.state !== 'hand' ? t('rules.told.rule', { n: numberOf(rec, rule.id), name: ruleTitle(rule) }) : '', acc ? t('rules.state.reviewed') : ''].filter(Boolean).join('. '))),
        el('p', {}, c && i.row && i.state === 'stale' ? t('rules.card.change', { from: connText(st, c), to: rowText(st, i) }) : c ? connText(st, c) : i.row ? rowText(st, i) : t('rules.card.none')),
        ...(diff.length ? [el('ul', { className: 'dc-msgs', dataset: { nodeDiff: '' } }, ...diff.slice(0, SHOWN).map((d) => el('li', {}, t('rules.card.diff', d))), ...(diff.length > SHOWN ? [el('li', {}, t('rules.change.more', { n: diff.length - SHOWN }))] : []))] : []),
        el('p', { className: 'dc-sub' }, t('rules.card.why')), el('ul', { className: 'dc-rule-why' }, ...triedLines(st, p, i, label).map((l) => el('li', { dataset: { is: l.is } }, el('span', { 'aria-hidden': 'true' }, l.is === 'yes' ? '\u2713' : l.is === 'no' ? '\u2715' : '\u00b7'), ' ' + l.text)), ...(acc?.reason ? [el('li', {}, t('rules.card.note', { note: acc.reason }))] : [])),
        ...(acts.length ? [el('div', { className: 'dc-actions' }, ...acts)] : []))];
    });
  }

  // ---- the views ----
  const inOnly = (i) => i.members.some((id) => only.has('member:' + id)) || (i.conn && only.has('conn:' + i.conn));
  function nav(n) {
    const go = (v) => { view = v; redraw('[data-rule-view=' + v + ']'); };
    return el('div', { className: 'dc-rule-tabs', role: 'tablist', 'aria-label': t('auto.tab'), onkeydown: (e) => { const d = { ArrowRight: 1, ArrowLeft: VIEWS.length - 1 }[e.key]; if (d) { e.preventDefault(); go(VIEWS[(VIEWS.indexOf(view) + d) % VIEWS.length]); } } },
      ...VIEWS.map((v) => el('button', { type: 'button', role: 'tab', className: 'dc-rule-tab', dataset: { ruleView: v }, 'aria-selected': String(v === view), tabIndex: v === view ? 0 : -1, onclick: () => go(v) }, v === 'left' && n !== null ? t('rules.view.left', { n }) : t('rules.view.' + v))));
  }
  const col = (k, n) => el('th', n ? { className: 'n' } : {}, t('rules.col.' + k));
  function line(i, last) {
    const m = by.get(i.member), rec = S().connRules, n = numberOf(rec, i.rule);
    return el('tr', { dataset: { ruleNode: i.key }, 'aria-current': i.key === chosen ? 'true' : undefined }, el('td', {}, link(label(i.member), () => choose(i.key), { nodePick: i.key })), el('td', {}, m?.profile || ''), el('td', {}, i.type ? typeText(i.type) : ''), el('td', {}, whereText(S(), i, label, (id) => by.get(id))), el('td', {}, badge(i), ' ' + t('rules.state.' + i.state)), ...(rec ? [el('td', {}, n && i.state !== 'hand' ? n + '. ' + ruleTitle(rec.rules[n - 1]) : '\u2013')] : []), el('td', { className: last ? 'dc-wrap' : '' }, last ? last(i) : i.conn ? connText(S(), model().connection(i.conn)) : i.row ? rowText(S(), i) : '\u2013'));
  }
  let by = new Map();
  /** The page of the table and, when it is long, the button for the rest beside it: a button may not stand inside a table. */
  function longTable(list, last) { by = new Map(S().members.map((m) => [m.id, m])); const [body, more] = longList(el('tbody', {}), list, (i) => units(() => line(i, last))); return [el('table', { className: 'dc-table', dataset: { ruleTable: view } }, el('thead', {}, el('tr', {}, ...['piece', 'profile', 'node', 'where', 'state', ...(S().connRules ? ['rule'] : []), last ? 'why' : 'conn'].map((k) => col(k)))), body), ...(more ? [more] : [])]; }
  function legend(list) {
    const seen = new Map(); for (const i of list) if (!seen.has(i.state)) seen.set(i.state, i); const L = STATE_ORDER.filter((s) => seen.has(s)); if (!L.length || !V()) return [];
    return [el('p', { className: 'dc-rule-key', dataset: { ruleKey: '' } }, btn(t('rules.marks'), () => { marksOn = !marksOn; redraw('[data-rule-marks]'); }, { pressed: marksOn, data: { ruleMarks: '' } }), ...(marksOn ? L.map((s) => el('span', {}, badge(seen.get(s)), ' ' + t('rules.key.' + s))) : []))];
  }
  const onlyBtn = () => btn(t('rules.only'), () => { if (only) only = null; else { const l = app.selected(); if (!l.length) { app.print(t('rules.only.none')); return; } only = new Set(l.map((r) => r.kind + ':' + r.id)); } redraw('[data-rule-only]'); }, { pressed: !!only, data: { ruleOnly: '' } });
  const waiting = () => el('p', { className: 'dc-note', role: 'status', dataset: { ruleWait: '' } }, t('rules.wait'));
  function nodesView() {
    const p = plan(); if (!p) return [waiting()]; const list = p.items.filter((i) => !only || inOnly(i)), n = (...s) => list.filter((i) => s.includes(i.state)).length, can = list.filter((i) => i.row && (i.state === 'new' || i.state === 'stale'));
    const count = t('rules.count', { n: list.length, ready: can.length, ok: n('ok'), hand: n('hand', 'gen'), left: n(...BARE) }), order = new Map(STATE_ORDER.map((s, i) => [s, i]));
    return [el('div', { className: 'dc-rep-head' }, el('h3', { dataset: { ruleCount: '' } }, count), btn(t('rules.review', { n: can.length }), () => review(only ? new Set(can.map((i) => i.key)) : null), { main: true, off: !can.length, data: { ruleAccept: '' } }), onlyBtn()), ...(p.waits ? [el('p', { className: 'dc-note', dataset: { ruleForces: '' } }, t('rules.forces.wait'))] : []), ...legend(list), ...longTable([...list].sort((a, b) => order.get(a.state) - order.get(b.state)))];
  }
  function leftView() {
    const all = items(); if (!all) return [waiting()]; const R = reviewed(), list = all.filter((i) => (BARE.has(i.state) || (i.state === 'shut' && !i.conn)) && (!only || inOnly(i))), open = list.filter((i) => !reviewOf(R, i)), told = (i) => ({ why: whyOf(i), note: reviewOf(R, i) ? [t('rules.state.reviewed'), reviewOf(R, i).reason].filter(Boolean).join(': ') : '' });
    const csv = async () => { if (await app.download(t('rules.left.file') + '.csv', '\ufeff' + toCsv(units(() => leftTable(S(), list, label, told))), 'text/csv')) app.print(t('rules.left.saved', { n: list.length })); };
    const last = (i) => { const a = reviewOf(R, i); return [whyOf(i), ...(a ? [el('span', { className: 'dc-note' }, ' ' + told(i).note + ' '), link(t('rules.mark.back'), () => unmark(i), { ruleUnmark: i.key })] : [])]; };
    const h = [el('h3', { dataset: { ruleLeft: '' } }, t('rules.left.count', { n: open.length })), ...(app.download ? [btn(t('rules.left.save'), () => void csv(), { off: !list.length, data: { ruleCsv: '' } })] : []), btn(t('rules.left.mark'), () => markReviewed(open), { off: !open.length, data: { ruleMark: '' } }), onlyBtn()];
    return [el('div', { className: 'dc-rep-head' }, ...h), ...(list.length ? longTable([...open, ...list.filter((i) => reviewOf(R, i))], last) : [el('p', { className: 'dc-note' }, t('rules.left.none'))])];
  }
  function rulesView() {
    const rec = S().connRules, p = rec ? plan() : null, rules = rec?.rules || [sizeRule()], use = new Map((p?.rules || []).map((u) => [u.id, u])), out = [];
    out.push(el('div', { className: 'dc-rep-head' }, btn(t('rules.new'), newRule, { main: true, data: { ruleNew: '' } }), ...(app.openSets ? [btn(t('rules.sets'), () => app.openSets(), { data: { ruleSets: '' } })] : [])), el('p', { className: 'dc-note' }, t('rules.order')));
    const move = (i, d) => { if (setRules(t('rules.undo.order'), (l) => { [l[i], l[i + d]] = [l[i + d], l[i]]; return l; }) !== null) { const at = i + d; redraw((d < 0 && at === 0) || (d > 0 && at < rules.length - 1) ? '[data-rule-down="' + at + '"]' : '[data-rule-up="' + at + '"]'); } };
    const rows = rules.map((r, i) => { const u = use.get(r.id), on = el('input', { type: 'checkbox', dataset: { ruleOn: i }, 'aria-label': t('rules.use', { n: i + 1 }) }); on.checked = !r.off; on.addEventListener('change', () => { if (setRules(t(on.checked ? 'rules.undo.on' : 'rules.undo.off'), (l) => { if (on.checked) delete l[i].off; else l[i].off = true; return l; }) !== null) redraw('[data-rule-on="' + i + '"]'); else on.checked = !on.checked; });
      const arrow = (d, s, key) => btn(s, () => move(i, d), { off: i + d < 0 || i + d >= rules.length, title: t('rules.' + key, { n: i + 1 }), data: { ['rule' + (d < 0 ? 'Up' : 'Down')]: i } });
      return el('tr', { dataset: { ruleRow: r.id || '' }, className: r.off ? 'is-off' : '' }, el('td', {}, on), el('td', {}, el('span', { className: 'dc-rule-order' }, String(i + 1), arrow(-1, '\u2191', 'up'), arrow(1, '\u2193', 'down'))), el('td', {}, rec ? link(ruleTitle(r), () => editRule(r.id), { ruleEdit: r.id }) : ruleTitle(r)), el('td', { className: 'dc-wrap' }, forText(r), ...(u?.warn ? [el('p', { className: 'dc-note', dataset: { ruleWarn: u.warn } }, t('rules.warn.' + u.warn))] : [])), el('td', { className: 'dc-wrap' }, putText(S(), r)), el('td', { className: 'n' }, u ? String(u.takes) : '\u2013')); });
    out.push(el('table', { className: 'dc-table', dataset: { rulesTable: '' } }, el('thead', {}, el('tr', {}, col('use'), col('order'), col('name'), col('for'), col('conn'), col('nodes', true))), el('tbody', {}, ...rows)));
    if (!rec) out.push(el('p', { className: 'dc-note' }, t('rules.none')));
    else { if (!p) out.push(waiting()); const s = el('select', { className: 'dc-select', id: 'dc-rule-after', dataset: { ruleAfter: '' } }, ...['ask', ...AFTER].map((k) => el('option', { value: k }, t('rules.after.' + k)))); s.value = rec.after || 'ask'; s.addEventListener('change', () => { app.edit(t('rules.undo.after'), (tx) => { const { after, ...x } = tx.s.connRules; tx.setConnRules({ ...x, ...(s.value === 'ask' ? {} : { after: s.value }) }); return true; }); redraw('[data-rule-after]'); }); out.push(el('div', { className: 'dc-tb-row' }, el('label', { for: 'dc-rule-after' }, t('rules.after')), s)); }
    return out;
  }
  function panel() {
    keepFocus(); fresh(); if (draft && (draft.model !== model() || draft.version !== model().version)) draft = null; const rec = S().connRules;
    if (draft) { marks(); const d = draft, n = d.count; return [el('div', { className: 'dc-rep-head', dataset: { ruleDraft: '' } }, el('h3', {}, t('rules.draft')), btn(t('rules.draft.back'), () => { const { back } = draft; draft = null; app.rerender(); back(); }, { main: true, data: { draftBack: '' } }), btn(t('rules.draft.drop'), () => { draft = null; chosen = null; redraw('[data-rule-view=' + view + ']'); }, { data: { draftDrop: '' } })), el('p', { className: 'dc-note' }, n), ...draftRows(d)]; }
    const R = reviewed(), all = items(), n = all ? all.filter((i) => (BARE.has(i.state) || (i.state === 'shut' && !i.conn)) && !reviewOf(R, i)).length : null;
    const body = units(() => (view === 'rules' ? rulesView() : view === 'left' ? leftView() : rec ? nodesView() : [...legend(all), ...today()])); marks(); return [nav(n), ...body];
  }
  const draftRows = (d) => [el('ul', { className: 'dc-msgs', dataset: { ruleDraftList: '' } }, ...d.plan.items.flatMap((i) => { const no = i.tries?.find((x) => x.rule === d.id); return no ? [el('li', {}, label(i.member) + ': ' + units(() => whyText(no.why, label)), link(t('rules.see'), () => choose(i.key), { ruleSee: i.key }))] : []; }).slice(0, SHOWN))];
  return { panel, card, away, plan, planSteps: steps, forcesSeen, fromConn: (id) => fromPlace({ conn: id }), editRule, setView: (v) => { view = v; }, redraw, setRules };
}
