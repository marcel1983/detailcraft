/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-rules-form.js: the window where a rule for the connections is written: for which nodes, and which connection, with the count of the nodes of the model it would take, made again as it is written.
 *
 *   openRuleForm(app, { rule, templates, at, fresh, save(d) → was it saved, see(d), remove() })
 *     rule        a copy, with its id        templates   those it names that are not in the project yet, each with an id of its own        at   its place in the list
 *     d           { rule, templates, id, state, plan, count, model, version }: what is written, and what it would do        see: to be shown in the model; its window is closed then
 *   draftState(state, { rule, templates, at }) → the state with that rule in its place        sizeRule() → "the program's starting values" for every node that is left
 */
import { el } from './ui-util.js';
import { t } from './i18n.js';
import { openDialog } from './notes-dialogs.js';
import { numBox, commitBoxes } from './num-box.js';
import { getProfile } from './profiles.js';
import { NODE_TYPES, TYPE_KINDS } from './conn-types.js';
import { DEFAULTS_OF, newOne } from './conn-kinds.js';
import { madeBy, commandOf } from './conn-nodes.js';
import { readLocal, cleanTemplate, sameTemplate, freeTemplate } from './conn-templates.js';
import { cleanRule, FACES, FORCES, TPL_MAX, RULE_NAME, NOTE_MAX, WORDS_MAX } from './conn-rules.js';
import { planSteps, OWN_AT } from './conn-rules-plan.js';
import { needForces } from './conn-rules-force.js';
import { whyText } from './conn-rules-say.js';
import { unitSet, typedName, toShown, fromShown } from './aisc/report.js';
import { dimStyle } from './dim-style.js';
import { ruleTitle, typeText, kindText, isSquare, newTemplate } from './conn-rules-tell.js';

export const sizeRule = () => ({ on: 'any', put: { do: 'size' } });
export function draftState(state, { rule, templates = [], at = 0 }) {
  const rules = structuredClone(state.connRules?.rules || [{ id: 'l' + (9e15 - 1), ...sizeRule() }]), i = rules.findIndex((r) => r.id === rule.id); if (i >= 0) rules[i] = rule; else rules.splice(Math.min(at, rules.length), 0, rule);
  return { ...state, connTemplates: [...(state.connTemplates || []), ...templates], connRules: { ...(state.connRules || { v: 1 }), rules } };
}

/** What is asked for each type of node; what a rule has already is shown whatever its type. */
const ASKS = { foot: ['material'], head: ['material'], column: ['support', 'at', 'angle', 'material'], girder: ['support', 'at', 'angle', 'material'], line: ['material'], corner: ['support', 'plan', 'material'], brace: ['support', 'slope', 'material'], over: ['support', 'angle', 'material'], concrete: ['support', 'material'], any: ['support', 'material'] };
const DEG = { plan: 180, slope: 90 }, PAUSE = 300, SLICE = 30;
let serial = 0;

export function openRuleForm(app, { rule, templates: given = [], at = 0, fresh = true, save, see, remove }) {
  const model = app.getModel(), S = () => model.state, templates = [...given], w = { ...(rule.when || {}) }, label = (id) => app.label(id); let on = rule.on, put = structuredClone(rule.put), next = !!rule.next, strong = !!rule.strong, D = null, timer = null, job = 0, last = null, more = false, angle = isSquare(w) ? 'square' : w.plan || w.slope ? 'range' : 'any';
  const units = (fn) => (app.withUnits ? app.withUnits(fn) : fn()), set = units(() => unitSet(dimStyle())), kindOf = (k) => (k === 'M' ? 'moment' : 'force');   // a force and a depth are typed in the units of the project, and kept in kN and mm
  const wrong = (s) => D?.tell(s), id = (k) => 'dc-rf-' + k, row = (k, name, ...f) => el('div', { className: 'dc-tb-row', dataset: { ruleRow: k } }, el('label', { for: f[0].id ||= id(k) }, name), ...f);
  const pick = (k, list, value, set) => { const s = el('select', { className: 'dc-select', id: id(k), dataset: { ruleField: k } }, ...list.map((o) => (o.group ? el('optgroup', { label: o.group }, ...o.items.map(([v, x]) => el('option', { value: v }, x))) : el('option', { value: o[0] }, o[1])))); s.value = value; s.addEventListener('change', () => { set(s.value); changed(); }); return s; };
  const words = (k, more = {}) => { const i = el('input', { type: 'text', className: 'dc-input', id: id(k), maxLength: WORDS_MAX, value: w[k] || '', autocomplete: 'off', spellcheck: false, dataset: { ruleField: k }, placeholder: t('rules.f.any'), ...more }); i.addEventListener('input', () => { const v = i.value.trim(); if (v) w[k] = v; else delete w[k]; changed(); }); return i; };
  const range = (k, max, kind = null) => [0, 1].map((n) => { const u = kind ? { u: typedName(kind, set) } : {}, has = w[k]?.[n] ?? null, i = numBox(wrong, has === null ? NaN : kind ? toShown(has, kind, set) : has, (v) => { const r = [...(w[k] || [null, null])]; r[n] = Number.isFinite(v) ? (kind ? fromShown(v, kind, set) : v) : null; if (r[0] === null && r[1] === null) delete w[k]; else w[k] = r; D?.tell(''); changed(); }, { empty: true, min: 0, max: kind ? toShown(max, kind, set) : max }); i.id = id(k + n); i.dataset.ruleField = k + n; i.placeholder = t('rules.f.' + (n ? 'to' : 'from')); i.setAttribute('aria-label', t('rules.f.' + k.toLowerCase(), u) + ', ' + t('rules.f.' + (n ? 'to' : 'from'))); return i; });
  const name = el('input', { type: 'text', className: 'dc-input', id: id('name'), maxLength: RULE_NAME, value: rule.name || '', autocomplete: 'off', dataset: { ruleField: 'name' } }); name.addEventListener('input', () => { heading(); });
  const body = el('div', { className: 'dc-rule-form' }), count = el('div', { className: 'dc-rule-live', role: 'status', dataset: { ruleLive: '' } }), inModel = el('p', { className: 'dc-note', dataset: { ruleProfiles: '' } });

  const read = () => ({ id: rule.id, ...(name.value.trim() ? { name: name.value.trim() } : {}), ...(rule.off ? { off: true } : {}), on, ...(Object.keys(w).length ? { when: structuredClone(w) } : {}), put: structuredClone(put), ...(strong && put.do === 'make' ? { strong: true } : {}), ...(next && put.do !== 'leave' ? { next: true } : {}) });
  const heading = () => { name.placeholder = ruleTitle({ ...read(), name: '' }); };
  const kinds = () => (on === 'any' ? [] : TYPE_KINDS[on]);
  /** The templates for the kind that is chosen: those of the project (and those written here), then those on this computer that the project does not have. */
  function offered() { const here = [...(S().connTemplates || []), ...templates].filter((x) => commandOf(x) === put.cmd), store = app.storage?.(), mine = (store ? readLocal(store) : []).filter((x) => commandOf(x) === put.cmd && !sameTemplate(here, x)); return { here, mine }; }
  function bring(x) { const all = [...(S().connTemplates || []), ...templates], same = sameTemplate(all, x); if (same) return same.id; const c = { ...structuredClone(x), name: freeTemplate(all, x), id: newTemplate(++serial + 100) }; templates.push(c); return c.id; }
  const starting = () => { const m = madeBy(put.cmd); return cleanTemplate({ type: m.type, name: t('rules.f.tpl.name'), params: { ...DEFAULTS_OF[m.type], ...m.params, ...(m.type === 'sheartab' ? newOne({ members: [] }, { type: m.type, params: { ...m.params } }).params : {}) } }); };   // a tab with the weld its plate asks for, as a new one has it

  function forWhich() {
    const has = (k) => ASKS[on].includes(k) || w[k] !== undefined, out = [el('h3', { className: 'dc-sub' }, t('rules.f.which')), row('on', t('rules.f.on'), pick('on', [...NODE_TYPES.map((k) => [k, typeText(k)]), ['any', typeText('any')]], on, (v) => { on = v; if (put.do === 'make' && !kinds().includes(put.cmd)) put = kinds().length ? { do: 'make', cmd: kinds()[0], tpl: [] } : { do: 'size' }; if (put.do === 'own' && !ownHere().some((d) => d.id === put.own)) put = kinds().length ? { do: 'make', cmd: kinds()[0], tpl: [] } : { do: 'size' }; for (const k of ['at', 'plan', 'slope', 'support']) if (!ASKS[on].includes(k) && !(ASKS[on].includes('angle') && k in DEG)) delete w[k]; if (!w.plan && !w.slope) angle = 'any'; draw('on'); }))];
    out.push(row('profile', t('rules.f.profile'), words('profile', { placeholder: 'W12*, W14*' })), row('depth', t('rules.f.depth', { u: typedName('length', set) }), ...range('depth', 10000, 'length')), inModel);
    if (has('support')) out.push(row('support', t('rules.f.support'), words('support')));
    if (has('at')) out.push(row('at', t('rules.f.at'), pick('at', [['', t('rules.f.at.any')], ...FACES.map((k) => [k, t('rules.ask.at-' + k)]), ...((w.at || []).length > 1 ? [[w.at.join(), w.at.map((k) => t('rules.face.' + k)).join(', ')]] : [])], (w.at || []).join(), (v) => { if (v) w.at = v.split(','); else delete w.at; })));
    if (ASKS[on].includes('angle')) { out.push(row('angle', t('rules.f.angle'), pick('angle', [['any', t('rules.f.any')], ['square', t('rules.angle.square')], ['range', t('rules.f.angle.range')]], angle, (v) => { angle = v; delete w.plan; delete w.slope; if (v === 'square') { w.plan = [null, 1]; w.slope = [null, 1]; } draw('angle'); }))); if (angle === 'range') for (const k of ['plan', 'slope']) out.push(row(k, t('rules.f.' + k), ...range(k, DEG[k]))); }
    else for (const k of ['plan', 'slope']) if (has(k)) out.push(row(k, t('rules.f.' + k), ...range(k, DEG[k])));
    if (has('material')) out.push(row('material', t('rules.f.material'), words('material')));
    for (const k of ['fam', 'sfam']) if (w[k]) out.push(row(k, t('rules.f.' + k), pick(k, [[w[k].join(), w[k].join(', ')], ['', t('rules.f.any')]], w[k].join(), (v) => { if (!v) delete w[k]; })));   // from a file: kept, or taken away
    out.push(row('force', t('rules.f.force'), pick('force', [['', t('rules.f.any')], ...FORCES.map((k) => [k, t('rules.force.' + k)])], w.force || '', (v) => { if (v) w.force = v; else delete w.force; if (!v || v === 'none') for (const k of ['V', 'N', 'M']) delete w[k]; draw('force'); })));
    for (const k of ['V', 'N', 'M']) if (w[k] || (w.force && w.force !== 'none')) out.push(row(k, t('rules.f.' + k.toLowerCase(), { u: typedName(kindOf(k), set) }), ...range(k, 1e6, kindOf(k))));
    const st = S(); out.push(el('details', { className: 'dc-rule-more', open: more || ['phases', 'level', 'group'].some((k) => w[k]) }, el('summary', {}, t('rules.f.where')), row('phases', t('rules.f.phases'), words('phases', { placeholder: '2, 4-6' })), row('level', t('rules.f.level'), words('level', { placeholder: st.levels?.[0]?.name || t('rules.f.any') })), row('group', t('rules.f.group'), words('group'))));
    return out;
  }
  const ownHere = () => (S().ownConns || []).filter((d) => OWN_AT[d.place] === on && !d.adds);
  function whichConn() {
    const own = ownHere(), now = put.do === 'make' ? 'make:' + put.cmd : put.do === 'own' ? 'own:' + put.own : put.do, l = [...kinds().map((k) => ['make:' + k, kindText(k)]), ...(own.length || put.do === 'own' ? [{ group: t('rules.f.own'), items: [...own.map((d) => ['own:' + d.id, d.name]), ...(put.do === 'own' && !own.some((d) => d.id === put.own) ? [['own:' + put.own, t('rules.put.gone')]] : [])] }] : []), ['size', t('rules.put.size')], ['leave', t('rules.put.leave')]];
    const out = [el('h3', { className: 'dc-sub' }, t('rules.f.what')), row('put', t('rules.f.conn'), pick('put', l, now, (v) => { const [a, b] = v.split(':'); put = a === 'make' ? { do: 'make', cmd: b, tpl: [] } : a === 'own' ? { do: 'own', own: b } : { do: a }; draw('put'); }))];
    if (put.do === 'make') {
      const { here, mine } = offered(), all = new Map(here.map((x) => [x.id, x])), tpl = put.tpl, btn = (s, title, fn, off, data) => el('button', { type: 'button', className: 'btn-line btn-sm-dc', title, 'aria-label': title, disabled: off, dataset: data, onclick: () => { fn(); draw('tpl'); changed(); } }, s);
      const items = tpl.map((q, i) => { const nm = all.get(q)?.name || t('rules.put.gone'); return el('li', { dataset: { ruleTpl: q } }, el('span', {}, (i + 1) + '. ' + nm), btn('\u2191', t('rules.f.tpl.up', { name: nm }), () => tpl.splice(i - 1, 0, ...tpl.splice(i, 1)), !i, { tplUp: i }), btn('\u2193', t('rules.f.tpl.down', { name: nm }), () => tpl.splice(i + 1, 0, ...tpl.splice(i, 1)), i === tpl.length - 1, { tplDown: i }), btn('\u00d7', t('rules.f.tpl.out', { name: nm }), () => tpl.splice(i, 1), false, { tplOut: i })); });
      const free = here.filter((x) => !tpl.includes(x.id)), add = pick('tpl', [['', t('rules.f.tpl.add')], ...(free.length ? [{ group: t('rules.f.tpl.project'), items: free.map((x) => [x.id, x.name]) }] : []), ...(mine.length ? [{ group: t('rules.f.tpl.computer'), items: mine.map((x, i) => ['c' + i, x.name]) }] : []), ['new', t('rules.f.tpl.start')]], '', (v) => { if (!v || tpl.length >= TPL_MAX) return; const q = v === 'new' ? bring(starting()) : v[0] === 'c' ? bring(mine[Number(v.slice(1))]) : v; if (!tpl.includes(q)) tpl.push(q); draw('tpl'); });
      out.push(el('div', { className: 'dc-tb-row', dataset: { ruleRow: 'tpl' } }, el('label', { for: id('tpl') }, t('rules.f.tpl')), el('div', { className: 'dc-rule-tpls' }, el('ol', {}, ...items), add)), el('p', { className: 'dc-note' }, t(tpl.length ? 'rules.f.tpl.how' : 'rules.f.tpl.none')));
      const s = el('input', { type: 'checkbox', dataset: { ruleField: 'strong' } }); s.checked = strong; s.addEventListener('change', () => { strong = s.checked; changed(); }); out.push(el('label', { className: 'dc-note-check' }, s, ' ' + t('rules.f.strong')));
    }
    if (put.do === 'leave') { const n = el('input', { type: 'text', className: 'dc-input', id: id('note'), maxLength: NOTE_MAX, value: put.note || '', dataset: { ruleField: 'note' } }); n.addEventListener('input', () => { put = { do: 'leave', ...(n.value.trim() ? { note: n.value.trim() } : {}) }; }); out.push(row('note', t('rules.f.note'), n)); }
    else { const c = el('input', { type: 'checkbox', dataset: { ruleField: 'next' } }); c.checked = next; c.addEventListener('change', () => { next = c.checked; changed(); }); out.push(el('label', { className: 'dc-note-check' }, c, ' ' + t('rules.f.next'))); }
    return out;
  }
  function draw(focus = '') { more = !!body.querySelector?.('details')?.open; body.replaceChildren(row('name', t('rules.f.name'), name), ...forWhich(), ...whichConn()); heading(); if (focus) body.querySelector?.('#' + id(focus))?.focus(); }

  // ---- what it would do, while it is written ----
  function changed() { heading(); last = null; const n = ++job; clearTimeout(timer); timer = setTimeout(() => work(n), PAUSE); }
  function work(n) {
    if (n !== job) return; const raw = read(), ok = cleanRule(raw); inModel.textContent = ''; if (!ok) { count.replaceChildren(el('p', {}, t('rules.f.bad'))); return; } const r = { id: rule.id, ...ok };
    if (w.depth) { const seen = new Map(); for (const m of S().members) if (!seen.has(m.profile)) { const p = getProfile(m.profile, S().profiles), d = p?.d ?? p?.depth; seen.set(m.profile, typeof d === 'number' && (w.depth[0] === null || d >= w.depth[0] - 0.05) && (w.depth[1] === null || d <= w.depth[1] + 0.05)); } const l = [...seen].filter(([, v]) => v).map(([k]) => k); inModel.textContent = l.length ? t('rules.f.depth.has', { list: l.slice(0, 12).join(', ') + (l.length > 12 ? '\u2026' : '') }) : t('rules.f.depth.none'); }
    count.replaceChildren(el('p', { className: 'dc-note' }, t('rules.wait'))); const version = model.version, state = draftState(S(), { rule: r, templates, at }), run = planSteps(state, { solved: needForces(state.connRules.rules) ? app.solved?.() || null : null });
    const go = () => { if (n !== job) return; const t0 = Date.now(); let q; do q = run.next(); while (!q.done && Date.now() - t0 < SLICE); if (!q.done) { setTimeout(go, 0); return; } tell(r, state, q.value, version); }; go();
  }
  function tell(r, state, plan, version) {
    const mine = plan.items.filter((i) => i.rule === r.id), no = plan.items.filter((i) => i.tries?.some((x) => x.rule === r.id)), hand = mine.filter((i) => i.state === 'hand' || i.state === 'gen').length, can = mine.filter((i) => i.row || i.state === 'ok').length, use = plan.rules.find((u) => u.id === r.id), n = use?.takes || 0;
    const said = r.off ? t('rules.f.count.off') : !n ? t(use?.warn === 'covered' ? 'rules.warn.covered' : 'rules.f.count.none') : r.put.do === 'leave' ? t('rules.f.count.leave', { n }) : [t('rules.f.count', { n }), t('rules.f.count.can', { n: can }), no.length ? t('rules.f.count.no', { n: no.length }) : '', hand ? t('rules.f.count.hand', { n: hand }) : '', r.strong && can ? t('rules.f.count.strong', { n: mine.filter((i) => i.strength?.status === 'ok').length, m: mine.filter((i) => i.strength?.status === 'none').length }) : ''].filter(Boolean).join(' ');
    last = { rule: r, templates, id: r.id, state, plan, count: said, model, version }; const why = no.slice(0, 3).map((i) => el('li', {}, label(i.member) + ': ' + units(() => whyText(i.tries.find((x) => x.rule === r.id).why, label))));
    count.replaceChildren(el('p', {}, el('strong', {}, said)), ...(why.length ? [el('ul', { className: 'dc-msgs' }, ...why)] : []));
  }

  draw();
  const stop = () => { job++; clearTimeout(timer); };
  D = openDialog(app.root, { title: t(fresh ? 'rules.f.title.new' : 'rules.f.title'), wide: true, body: [body, count], buttons: [...(fresh ? [] : [[() => { if (remove()) { stop(); D.close(); } }, t('rules.f.remove')]]), [() => { if (!last) { D.tell(t('rules.wait')); return; } const d = last; stop(); D.close(); see(d); }, t('rules.f.see')], ['cancel', t('app.ask.cancel')], [() => {
    if (D.dlg.querySelectorAll && !commitBoxes(D.dlg, 'input.dc-num')) return; const r = cleanRule(read()); if (!r) { D.tell(t('rules.f.bad')); return; } if (r.put.do === 'make' && !r.put.tpl.length) { D.tell(t('rules.f.tpl.need')); return; } if (app.getModel() !== model) { D.close(); return; } if (save({ rule: { id: rule.id, ...r }, templates })) { stop(); D.close(); }
  }, t('rules.f.save'), true]] });
  D.dlg.dataset.ruleForm = ''; body.querySelector?.('#' + id('on'))?.focus(); D.done.then(stop); changed(); return D;
}
