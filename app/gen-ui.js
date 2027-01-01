/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-ui.js: Place > From a form. The window of the generators: trusses, portal frames with their roof, spiral stairs, rolled plates, tanks (tank-form.js, tank-out-ui.js). gen-form.js has the fields, gen-kinds.js and
 * gen-make.js decide and write, gen-view.js makes the picture on a copy. Nothing is in the model before the button is pressed; it is one undo step.
 *
 *   mountGen(ctx) -> { openGen({ id?, kind? }) }     no argument: the forms in the model, and a button for each new one
 */
import { t as tr, locale } from './i18n.js';
import { el } from './ui-util.js';
import { getProfile } from './profiles.js';
import { commitBoxes, numSaid } from './num-box.js';
import { readNum } from './numtext.js';
import { lenText } from './dim-style.js';
import { GEN_KINDS, cleanRec, buildGen } from './gen-kinds.js';
import { genLosses, putGen, dropGen } from './gen-make.js';
import { FORMS, wordKey } from './gen-form.js';
import { trial, picture } from './gen-view.js';
import { buildOpts } from './gen-opts.js';
import { lookInto } from './gen-clash.js';
import { namesOf, doorsAt } from './gen-names.js';
import { gridChoices, gridRead, gridMoved } from './gen-grid.js';
import { gridsOf } from './grids.js';
import { SPIRAL_RULES } from './gen-spiral-rules.js';
import { nodes } from './model.js';
import { openTank, closeTank, tankWrongs, TANK_LISTS } from './tank-form.js';
import { newTank } from './tank-rec.js';
import { reportButtons } from './tank-report-ui.js';
import { changed } from './gen-tank-sheet-kit.js';
import { unrollTank, unrollPicture } from './tank-unroll.js';
import { editionBox } from './tank-edition.js';
import { tankWhy, tankJoint, tankRows, tankSaid, tankSum, windButton, quakeButton, quakeWhy, chairButton } from './tank-out-ui.js';
import { offerChairs } from './tank-anchor.js';
import { openList } from './tank-open-ui.js';
import { roofButton } from './tank-roof-ui.js';
import { openPlace } from './gen-tank-open.js';
import { windPut } from './tank-wind.js';
import { quakePut } from './tank-quake-put.js';
import { portalChecker } from './portal-check-ui.js';
import { footUnderView, footPanel } from './foot-under-ui.js';
import { putFootings, tryFootings, footCols, lonely } from './foot-under.js';
import { STEPS, SHED_START, columnsOf } from './gen-steps.js';
import { sheetsPart } from './cover/form-sheets-ui.js';
import { checkPurlins, proposePurlins } from './purlins-check.js';
import { END_DEFAULTS } from './gen-portal-ends.js';
import { LONG_DEFAULTS } from './gen-portal-long.js';
import { TRUSS_FRAME } from './gen-portal-truss.js';
import { JOIST_FRAME } from './gen-portal-joist.js';
import { firstHosts, standFields } from './gen-stand-ui.js';
import { sectionPicker } from './gen-sec-ui.js';

const BOXES = 'input[type="text"], textarea', VIEWS = ['front', 'side', 'plan', 'iso'], FIRST = { truss: 'front', portal: 'iso', purlins: 'iso', spiral: 'iso', shell: 'iso', tank: 'iso' }, WAIT = 350;
/** '20\' 4x25\'' or '4x6000' as millimeters; null when a word of it is no length. Lengths with blanks in them are typed without. */
export function lengthsText(text) {
  const out = [];
  for (const w of String(text).trim().replace(/(\d)\s*[x*×]\s*(?=\d)/gi, '$1x').split(/[\s,;]+/).filter(Boolean)) {
    const m = /^(\d{1,3})[x*×](.+)$/i.exec(w), r = readNum(m ? m[2] : w); if (!r.ok || !(r.value > 0)) return null;
    out.push((m ? m[1] + 'x' : '') + Math.round(r.value * 1000) / 1000);
  }
  return out.join(' ');
}

/** A text box that shows all of a long text, on as many lines as it takes. Enter takes what is typed, as in the boxes of one line. */
function longIn(value, onSet, { max }) {
  const i = el('textarea', { className: 'dc-input dc-grow', maxLength: max, autocomplete: 'off', spellcheck: false }), fit = () => { i.rows = Math.min(12, Math.ceil(i.value.length / 40) || 1); }, go = () => { i.value = i.value.replace(/[;\s]*\n[;\s]*/g, '; '); if (i.value === was) return; was = i.value; onSet(was); }; i.value = value ?? ''; fit(); let was = i.value;
  i.addEventListener('input', fit); i.addEventListener('change', go); i.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } }); return i;
}

export function mountGen(ctx) {
  const { ST, print, edit, field, numIn, textIn, selectIn, profileOptions, materialOptions, root, restoreFocus, download, safeName, selected } = ctx;
  const profileOf = (q) => getProfile(q, ST.model.state.profiles), gens = () => ST.model.state.gens || [], kindWord = (k) => tr('gen.kind.' + k);
  const svg = (tag, at = {}) => { const q = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(at)) q.setAttribute(k, String(v)); return q; };
  const btn = (key, data, onclick, cls = 'btn-line') => el('button', { type: 'button', className: cls + ' btn-sm-dc', dataset: data, onclick }, tr(key));
  const say = (p) => tr('gen.prob.' + p.code, { ...p.fills, ...(p.fills.wall ? { wall: tr('gen.wall.' + p.fills.wall) } : {}) });

  function openGen({ id = null, kind = null } = {}) {
    ST.lastFocus = document.activeElement;
    const body = el('div', { className: 'dc-plant-body dlg-body-cc' });
    const dlg = el('dialog', { className: 'dc-dialog dc-plant dc-gen', 'aria-labelledby': 'dc-gen-h', dataset: { gen: '' } },
      el('div', { className: 'dc-dlg' }, el('div', { className: 'dc-dlg-head dlg-head-cc' }, el('h2', { className: 'dc-h', id: 'dc-gen-h' }, tr('gen.dlg.title')),
        el('button', { type: 'button', className: 'dc-x', 'aria-label': tr('gen.dlg.close'), onclick: () => dlg.close() }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))), body));
    let timer = 0;
    dlg.addEventListener('close', () => { clearTimeout(timer); dlg.remove(); restoreFocus(); });
    root.append(dlg);
    const secs = sectionPicker({ el, tr, selectIn, groups: profileOptions, profileOf, host: dlg });
    if (id && ST.model.gen(id)) form(id, ST.model.gen(id).kind); else if (kind) form(null, kind); else list();
    dlg.showModal();
    return dlg;

    function list() {
      clearTimeout(timer);
      const sum = (g) => (g.kind === 'truss' ? tr('gen.sum.truss', { l: lenText(g.rec.span) }) : g.kind === 'portal' ? tr('gen.sum.portal', { spans: g.rec.spans, bays: g.rec.bays }) : g.kind === 'purlins' ? tr('gen.sum.purlins', { n: g.rec.hosts.length }) : g.kind === 'shell' ? tr('gen.sum.shell', { shape: tr('gen.c.shell.shape.' + g.rec.shape), h: lenText(g.rec.h), t: lenText(g.rec.t) }) : g.kind === 'tank' ? tankSum(g.rec) : tr('gen.sum.spiral', { h: lenText(g.rec.rise), d: lenText(2 * g.rec.R) }));
      const act = (label, fn, done) => { if (edit(tr(label), fn) !== null) { print(done); list(); } };
      const rows = gens().map((g) => el('li', { dataset: { genRow: g.id } }, el('span', {}, `${g.id} ${kindWord(g.kind)}: ${sum(g)}`),
        btn('gen.btn.edit', { genOpen: g.id }, () => form(g.id, g.kind)),
        btn('gen.btn.letgo', { genLetgo: g.id }, () => { if (window.confirm(tr('gen.letgo.ask'))) act('gen.undo.letgo', (tx) => { ST.coverUi?.loosen(tx, ST.coverUi.onGen(g.id)); return dropGen(tx, g.id, { steel: false }); }, tr('gen.letgo.done')); }),
        btn('gen.btn.delete', { genDelete: g.id }, async () => { const l = genLosses(ST.model.state, g), n = l.changed.length, m = ST.model, on = ST.coverUi?.onGen(g.id) || []; if (n && !window.confirm(tr('gen.delete.ask', { n }))) return; const say = on.length ? await ST.coverUi.askGone(on) : 'keep'; if (say === 'cancel' || ST.model !== m || !m.gen(g.id)) return; act('gen.undo.delete', (tx) => { if (say === 'delete') tx.removeCovers(on); return dropGen(tx, g.id); }, tr('gen.delete.done', { id: g.id })); }, 'btn-line btn-danger')));
      body.replaceChildren(el('p', { className: 'dc-note' }, tr('gen.dlg.lede')), el('ul', { className: 'dc-list', dataset: { genList: '' } }, ...(rows.length ? rows : [el('li', { className: 'dc-muted' }, tr('gen.none'))])),
        el('div', { className: 'dc-actions' }, btn('shed.open', { genShed: '' }, () => form(null, 'portal', { steps: true }), 'btn-plot')), el('div', { className: 'dc-actions' }, ...Object.keys(GEN_KINDS).map((k) => btn('gen.new.' + k, { genNew: k }, () => form(null, k))), btn('fu.open', { genFootings: '' }, () => { clearTimeout(timer); footUnderView({ ST, print, edit, field, numIn, selectIn, textIn, selected, body, back: list, close: () => dlg.close() }); })), el('p', { className: 'dc-note' }, tr('gen.dlg.note')));
    }

    function form(gid, kind, { steps = false, from = null, had0 = null } = {}) {
      const had = gid ? ST.model.gen(gid) : null, s = ST.model.state, tank = kind === 'tank', draft = tank ? openTank(had?.rec || newTank()) : had ? { ...(kind === 'portal' ? { ...END_DEFAULTS, ...TRUSS_FRAME, ...JOIST_FRAME, ...LONG_DEFAULTS } : {}), ...structuredClone(had.rec) } : { ...GEN_KINDS[kind].defaults, ...(steps ? SHED_START : {}) };
      const o = draft.origin; draft.ox = o[0]; draft.oy = o[1]; draft.oz = had ? o[2] : s.levels[0]?.z ?? 0;
      if (!had && kind !== 'truss') { const g = gridsOf(s)[0]; draft.ox = g.x?.[0]?.at ?? 0; draft.oy = g.y?.[0]?.at ?? 0; }
      if (kind === 'spiral') draft.hand = String(draft.hand);
      if (from) Object.assign(draft, structuredClone(from));
      let at = 0; const own = new Set(steps && had ? columnsOf(s, gid) : []), footing = { on: !had || s.connections.some((c) => c.extra?.footing && own.has(c.column)), q: null, skip: steps && had ? new Set(footCols(s, [...own]).cols.filter((c) => own.size && c.conn && !c.f).map((c) => c.m.gen)) : null, was: new Set(s.connections.filter((c) => c.extra?.footing && own.has(c.column)).map((c) => c.extra.footing)) }, step = () => (steps ? STEPS[at] : null);   // a whole building, step by step
      const chosen = kind === 'purlins' ? (selected?.() || []).filter((r) => r.kind === 'member').map((r) => r.id) : []; if (kind === 'purlins' && !had) draft.hosts = firstHosts(s, chosen);
      const rec = () => cleanRec({ ...(tank ? closeTank(draft) : draft), origin: [draft.ox, draft.oy, draft.oz], ...(kind === 'spiral' ? { hand: Number(draft.hand) } : {}) });
      const bad = new Map();   // what was typed that is no section or no list, by its field: [text, what to say]. Nothing is made while there is one
      let view = FIRST[kind], last = null, choice = null; const opened = new Map();
      const fields = el('div', { className: 'dc-plant-fields' }), msgs = el('ul', { className: 'dc-msgs', dataset: { genMsgs: '' }, 'aria-live': 'polite' }), out = el('div', { className: 'dc-plant-out' }), asking = el('div', { dataset: { genAsk: '' } });
      const fig = svg('svg', { class: 'dc-plant-svg dc-gen-svg', role: 'img', 'aria-label': tr('gen.preview') }), cap = el('figcaption', { className: 'dc-note', dataset: { genCap: '' } });
      const views = el('div', { className: 'dc-actions', role: 'group', 'aria-label': tr('gen.view') }, ...[...VIEWS, ...(tank ? ['unroll'] : [])].map((v) => el('button', { type: 'button', className: 'btn-line btn-sm-dc', 'aria-pressed': String(v === view), dataset: { genView: v }, onclick: () => { view = v; for (const q of views.children) q.setAttribute('aria-pressed', String(q.dataset.genView === v)); draw(); } }, tr('gen.view.' + v))));
      const checking = { print, field, selectIn, download, safeName, profileOf, dims: ST.inForce?.dims }, strength = kind === 'portal' ? portalChecker(checking) : kind === 'purlins' ? portalChecker({ ...checking, rows: { check: (r) => checkPurlins(r, r.check, buildOpts(s, r, profileOf)), propose: (r, q) => proposePurlins(r, r.check, { ...buildOpts(s, r, profileOf), ...q }) } }) : null;
      const foot = el('span', { className: 'dc-note', dataset: { genFoot: '' } });
      const btnOk = btn(had ? 'gen.btn.apply' : 'gen.btn.make', { genApply: '' }, () => commit(), 'btn-plot');

      const set = (k, v) => { const same = draft[k] === v; draft[k] = v; if (!same && draft.on && ['ox', 'oy', 'angle', 'spans', 'bays'].includes(k)) draft.on = ''; };
      const wrong = (k, i, text, why) => { bad.set(k, [text, why]); i.setAttribute('aria-invalid', 'true'); print(why); soon(); };
      function input(k, type, opt) {
        const redraw = () => { fill(); soon(); };
        if (type === 'n') return numSaid((_, i, text, why) => wrong(k, i, text, why), k, tr(wordKey(`gen.f.${kind}.${k}`, draft)), opt.get ? opt.get(draft) : draft[k], (v) => { bad.delete(k); if (opt.put) opt.put(draft, v); else set(k, v); redraw(); }, { min: opt.min, max: opt.max, ...(opt.empty ? { empty: true } : {}) });
        if (type === 's') { const i = textIn(draft[k], (v) => { const was = String(v).trim(), p = was && profileOf(was); if (was ? !p : !opt.blank) { wrong(k, i, was, was ? tr('gen.prob.section', { name: was }) : tr('gen.bad.blank')); return; } bad.delete(k); set(k, p ? p.name : ''); i.value = draft[k]; redraw(); }, { max: 40 }); if (opt.blank) i.placeholder = tr('gen.nothing'); return i; }
        if (type === 'm') return selectIn(materialOptions(), draft[k], (v) => { set(k, v); soon(); });
        if (type === 'c') return selectIn((opt.offer?.(draft) || opt.list).map((v) => [v, SPIRAL_RULES[v]?.name || tr(`gen.c.${kind}.${k}.${v}`)]), String(draft[k]), (v) => { set(k, v); opt.then?.(draft); redraw(); });
        const i = (opt.long ? longIn : textIn)(draft[k], (v) => { const was = String(v).trim(), q = type === 'l' && was ? lengthsText(was) : was; if (q === null) { wrong(k, i, was, tr('gen.bad.list', { text: was })); return; } bad.delete(k); set(k, q); if (q !== was) i.value = q; redraw(); }, { max: opt.max || (type === 'l' ? 200 : 400) });
        return i;
      }
      function fill() {   // the fields again; the one being left keeps the focus going
        const was = document.activeElement?.dataset?.genField, r = draft; foot.textContent = tr(tank ? 'gen.tank.dlg.check' : draft.check ? 'gen.chk.foot' : 'gen.dlg.check');
        if (step()?.foot) { fields.replaceChildren(...footStep()); return; }
        if (step()?.sheets) { fields.replaceChildren(el('p', { className: 'dc-note' }, tr('shed.s.sheets.lede')), sheets.box); return; }
        for (const g of FORMS[kind]) if (g.when && !g.when(r)) for (const [k] of g.fields) bad.delete(k);
        fields.replaceChildren(...(steps ? [el('p', { className: 'dc-note' }, tr('shed.s.' + step().key + '.lede'))] : []), ...(strength && (!steps || step().last) ? [strength.mode(draft, () => { for (const k of [...bad.keys()]) if (k.startsWith('chk.')) bad.delete(k); fill(); soon(); })] : []), ...(!steps || step().place ? placing() : []), ...(strength && (!steps || step().last) ? strength.groups(draft, { opened, bad, refuse: wrong, again: () => { fill(); soon(); } }) : []), ...FORMS[kind].map((g, gi) => [g, gi]).filter(([g]) => (!g.when || g.when(r)) && (!steps || step().groups.includes(g.group))).sort(([a], [b]) => (steps ? step().groups.indexOf(a.group) - step().groups.indexOf(b.group) : 0)).map(([g, gi]) => {
          const p = el('div', { className: 'dc-props' });
          for (const [k, type, opt] of g.fields) {
            if (opt.when && !opt.when(r)) { bad.delete(k); continue; }
            const label = tr(wordKey(`gen.f.${kind}.${k}`, draft));
            if (type === 'b') { const q = el('input', { type: 'checkbox', checked: !!draft[k], dataset: { genField: k } }); q.addEventListener('change', () => { set(k, q.checked); fill(); soon(); }); p.append(el('label', { className: 'dc-tick dc-gen-tick' }, q, ' ' + label)); continue; }
            const i = input(k, type, opt); i.dataset.genField = k; if (bad.has(k)) { i.value = bad.get(k)[0]; i.setAttribute('aria-invalid', 'true'); } const [name, ...rest] = field(label, i);
            p.append(name, ...(type === 's' ? [secs.row(k, i, { kinds: opt.kinds, blank: opt.blank, value: draft[k], label, pick: (v) => { bad.delete(k); set(k, v); fill(); soon(); fields.querySelector(`[data-sec-size="${k}"]`)?.focus(); } })] : rest));
          }
          const d = el('details', { className: 'dc-fold', open: opened.get(gi) ?? (steps ? step().open.includes(g.group) : !!g.open), dataset: { genGroup: g.group } }, el('summary', {}, tr('gen.g.' + g.group)), p, ...(tank && g.group === 'tank-bottom' ? tankWhy(draft) : []), ...(tank && ['tank-vj', 'tank-hj'].includes(g.group) ? tankJoint(draft, g.group.slice(5)) : []), ...(tank && g.group === 'tank-quake' ? quakeWhy(draft) : []), ...(tank && g.group === 'tank-open' ? openings() : []), ...(tank && g.group === 'tank-roof' ? roofButton(draft, (v) => { Object.assign(draft, v); fill(); soon(); print(tr('gen.tank.roof.put.done')); fields.querySelector('[data-gen-field="roof.run"]')?.focus(); }) : []), ...(tank && g.group === 'tank-calc' ? editionBox(draft, { profileOf, records: (code) => cleanRec({ ...closeTank({ ...draft, code }), origin: [0, 0, 0] }), change: (code) => { draft.code = code; fill(); soon(); fields.querySelector('[data-tank-edition]')?.focus(); } }) : []), ...(HINTS.has(kind + '.' + g.group) ? [el('p', { className: 'dc-note' }, tr(wordKey(`gen.hint.${kind}.${g.group}`, draft)))] : []));
          d.addEventListener('toggle', () => opened.set(gi, d.open)); return d;
        }), ...(sheets && !steps ? [sheetFold()] : []));
        if (was) fields.querySelector(`[data-gen-field="${was}"]`)?.focus();
      }
      /** The openings of the tank, as a list. */
      function openings() {
        return openList(draft, { selectIn, textIn, field, materialOptions, print, change: (at) => { fill(); soon(); if (at) fields.querySelector(at === 'add' ? '[data-open-add] button' : `[data-gen-field="${at}"]`)?.focus(); },
          bad, refuse: wrong,
          plate: () => { const r = rec(); return (r && buildGen(r, buildOpts(s, r, profileOf)).stats?.courses?.[0]?.t) || null; },
          spot: (k, size) => { const r = rec(); return !!r && openPlace(k, size, r, (q) => buildGen(q, buildOpts(s, q, profileOf)), profileOf); } });
      }
      /** The place from the model's own lines: two crossings for a truss, a grid for frames. */
      function placing() {
        if (kind === 'portal') {
          const list = gridChoices(s), word = (on) => { const [id, axis] = on.split(':'), g = gridsOf(s).find((q) => (q.id || '') === id); return tr('gen.on.' + axis, { grid: g?.name || tr('gen.on.main') }); };
          if (!list.length) return [];
          const sel = selectIn([['', tr('gen.on.none')], ...list.map((q) => [q, word(q)])], draft.on || '', (v) => take(v)); sel.dataset.genOn = '';
          const take = (v) => { const g = gridRead(s, v); draft.on = v; if (g) Object.assign(draft, { ox: g.origin[0], oy: g.origin[1], angle: g.angle, spans: g.spans, bays: g.bays, grid: false }); fill(); soon(); };
          const moved = draft.on && gridMoved(s, rec() || draft);
          return [el('div', { className: 'dc-props' }, ...field(tr('gen.on.label'), sel)), ...(moved ? [el('p', { className: 'dc-note is-warn', dataset: { genMoved: '' } }, tr('gen.on.moved') + ' ', btn('gen.on.again', { genAgain: '' }, () => take(draft.on)))] : [])];
        }
        if (kind === 'purlins') return standFields({ state: s, draft, chosen, selectIn, field, again: () => { fill(); soon(); } });
        if (kind !== 'truss') return [];
        const all = new Map(); for (const q of nodes(s)) { const name = [q.gy, q.gx].filter(Boolean).join('/') + (q.grid ? ' (' + (gridsOf(s).find((g) => g.id === q.grid)?.name || '') + ')' : ''); if (!all.has(name) && all.size < 2000) all.set(name, q.p); }
        if (all.size < 2) return [];
        const opts = [['', tr('gen.between.pick')], ...[...all.keys()].map((k) => [k, k])], go = () => { const p = all.get(from.value), q = all.get(to.value); if (!p || !q || p === q) return; const L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 500) return; Object.assign(draft, { ox: p[0], oy: p[1], angle: ((Math.atan2(q[1] - p[1], q[0] - p[0]) * 180 / Math.PI) % 360 + 360) % 360, span: Math.round(L * 1000) / 1000 }); draft.panels = /^\s*\d{1,2}\s*$/.test(draft.panels) ? draft.panels : String(Math.max(2, 2 * Math.round(L / 3000))); keepAt = [from.value, to.value]; fill(); soon(); };
        const from = selectIn(opts, keepAt[0], go), to = selectIn(opts, keepAt[1], go); from.dataset.genFrom = ''; to.dataset.genTo = '';
        return [el('div', { className: 'dc-props' }, ...field(tr('gen.between.from'), from), ...field(tr('gen.between.to'), to))];
      }
      let keepAt = ['', ''];

      const line = (cls, text) => el('li', { className: cls }, text);
      /** Do its pieces run into each other? Asked in small bites, so that the window stays alive; what changes in the form ends the asking. */
      function clashing(T) {
        const it = lookInto(T), end = Date.now() + 15000, say1 = (cls, text) => { const q = line(cls, text); q.dataset.genClash = ''; msgs.querySelector('[data-gen-clash]')?.remove(); if (cls === 'is-warn') msgs.querySelector('.is-ok')?.remove(); msgs.append(q); };
        say1('', tr('gen.clash.wait'));
        const go = () => {
          if (last !== T || !dlg.isConnected) return; let r;
          try { const stop = Date.now() + 40; do r = it.next(); while (!r.done && Date.now() < stop); } catch { msgs.querySelector('[data-gen-clash]')?.remove(); return; }
          if (!r.done) { if (Date.now() > end) say1('is-warn', tr('gen.clash.long')); else setTimeout(go, 0); return; }
          if (r.value.n) say1('is-warn', tr('gen.clash.some', { n: r.value.n, a: r.value.first[0], b: r.value.first[1] })); else msgs.querySelector('[data-gen-clash]')?.remove();
        };
        setTimeout(go, 0);
      }
      function soon() {   // what the form says at once, the steel a moment later
        clearTimeout(timer); strength?.stop(); sheets?.show(); asking.replaceChildren(); choice = null;
        const r = rec(), res = r && buildGen(r, buildOpts(s, r, profileOf)), hard = !r || res.problems.some((p) => p.hard); btnOk.disabled = true; last = null;
        const wrongs = tank ? tankWrongs(draft) : [], said = [...[...bad.values()].map((b) => b[1]), ...wrongs.map((w) => w[1])];
        if (tank) for (const k of TANK_LISTS) { const i = fields.querySelector(`[data-gen-field="${k}"]`); if (!i) continue; if (bad.has(k) || wrongs.some((w) => w[0] === k)) i.setAttribute('aria-invalid', 'true'); else i.removeAttribute('aria-invalid'); }
        if (said.length) { msgs.replaceChildren(...said.map((b) => line('is-hard', b))); out.replaceChildren(); cap.textContent = tr('gen.preview.none'); fig.replaceChildren(); return; }
        tell(res ? res.problems : [], []);
        if (hard) { if (!r) msgs.replaceChildren(line('is-hard', tr('gen.err.record'))); out.replaceChildren(); cap.textContent = tr('gen.preview.none'); fig.replaceChildren(); return; }
        cap.textContent = tr('gen.preview.wait'); timer = setTimeout(look, WAIT);
      }
      function tell(probs, more, notes = []) {
        const all = [...probs.filter((p) => p.hard).map((p) => line('is-hard', say(p))), ...more.map((p) => line(p.hard ? 'is-hard' : 'is-warn', p.text + (p.n > 1 ? ' ' + tr('gen.places', { n: p.n }) : ''))), ...notes.map((q) => line('is-warn', q)), ...probs.filter((p) => !p.hard).map((p) => line('', say(p)))];
        msgs.replaceChildren(...(all.length ? all : [line('is-ok', tr('gen.ok'))]));
      }
      function look() {
        const r = rec(); if (!r || !dlg.isConnected) return;
        const T = trial(s, { id: gid, rec: r, phase: had?.phase || ST.curPhase, keep: choice !== 'again', tr, profileOf }); last = T;
        if (!T.ok) { msgs.replaceChildren(line('is-hard', T.error)); cap.textContent = tr('gen.preview.none'); return; }
        const m = T.made, st = m.stats; btnOk.disabled = false; if (step()?.foot) showFeet(); if (sheets && (step()?.sheets || !steps)) sheets.show(T); tell(m.problems, T.problems.slice(0, 12), m.notes);
        const rows = [['gen.out.members', String(T.model.state.members.filter((q) => q.gen?.startsWith(m.id + ':')).length)], ['gen.out.conns', String(T.conns)], ['gen.out.welds', String((T.model.state.welds || []).length)], ['gen.out.kg', tr('plant.out.kg.v', { kg: Math.round(T.parts.reduce((a, p) => a + p.weight, 0)).toLocaleString(locale()) })]];
        if (kind === 'truss') { rows.push(['gen.out.height', lenText(st.height)]); if (st.ordinates.length) rows.push(['gen.out.camber', st.ordinates.map(([x, h]) => `${lenText(x)}: ${lenText(h)}`).join('; ')]); }
        if (kind === 'portal') rows.push(['gen.out.ridge', lenText(st.ridge)], ['gen.out.clear', lenText(st.clear)]);
        if (kind === 'spiral') { rows.push(['gen.out.risers', tr('gen.out.risers.v', { n: st.n, r: lenText(st.riser) })], ['gen.out.turn', tr('gen.out.deg', { a: String(st.turn) })], ['gen.out.going', tr('gen.out.going.v', { g: lenText(st.going), r: lenText(st.walk) })], ['gen.out.width', lenText(st.width)]); if (st.band) rows.push(['gen.out.largest', `${lenText(st.band.L)} x ${lenText(st.band.w)} (${st.band.n})`]); if (st.head) rows.push(['gen.out.head', lenText(st.head)]); if (st.railRoll) rows.push(['gen.out.roll', tr('gen.out.roll.v', { r: lenText(st.railRoll.R), p: lenText(st.railRoll.plan), a: String(Math.round(st.railRoll.pitch * 10) / 10), l: lenText(st.railRoll.length) })]); if (st.stringer) rows.push(['gen.out.unfold', tr('gen.out.unfold.v', { l: lenText(st.stringer.length), h: lenText(st.stringer.rise), d: lenText(st.stringer.depth) })]); }
        if (kind === 'shell') {   // shell.js: how it is divided, and what its flat pattern is worth
          if (st.courses * st.plates > 1) rows.push(['gen.out.division', tr('gen.out.division.v', { c: st.courses, p: st.plates })]);
          rows.push(['gen.out.largest', `${lenText(st.L)} x ${lenText(st.w)}`], st.err === null ? ['gen.out.stretch', `${Math.round(st.max * 1e4) / 100} %, ${Math.round(st.mm * 10) / 10} mm`] : ['gen.out.err', `${Math.max(0.001, Math.round(st.err * 1000) / 1000)} mm`]);
          if (st.R) rows.push(['gen.out.radius', `${lenText(st.R)} (${Math.round(st.eps * 1e4) / 100} %)`]);
        }
        if (tank) rows.push(...tankRows(st));
        if (step()?.last) { const F = footing.on && feetTrial(); if (F && F.ids.length) { const q = tryFootings(F.T.model.state, { ...asked(F.T.model.state, F.ids), ids: F.ids }); rows.push(['shed.out.feet', String(q.ok ? q.res.made + q.res.changed : 0)]); for (const text of [...(q.ok ? [] : [q.error]), ...(q.over.size ? [tr('fu.over', { n: q.over.size })] : []), ...q.problems.map((p) => p.text + (p.n > 1 ? ' ' + tr('gen.places', { n: p.n }) : ''))]) { msgs.querySelector('.is-ok')?.remove(); msgs.append(line(q.ok ? 'is-warn' : 'is-hard', tr('shed.s.feet') + ': ' + text)); } if (!q.ok) btnOk.disabled = true; } else rows.push(['shed.out.feet', '0']); if (footing.on && bareFeet().length) { msgs.querySelector('.is-ok')?.remove(); msgs.append(line('is-warn', tr('shed.s.feet') + ': ' + tr('shed.feet.taper'))); } }
        if (sheets && (!steps || step().last)) { const q = sheets.says(T); rows.push(...q.rows); for (const n of q.notes) { msgs.querySelector('.is-ok')?.remove(); msgs.append(line(n.hard ? 'is-hard' : 'is-warn', tr('shed.s.sheets') + ': ' + n.text)); } if (q.stop) btnOk.disabled = true; }
        const dl = el('dl', { className: 'dc-props dc-block' }); for (const [k, v] of rows) dl.append(el('dt', { className: 'k' }, tr(k)), el('dd', { className: 'v', dataset: { genOut: k.slice(8) } }, v));
        const q = kind === 'spiral' && SPIRAL_RULES[r.rule], c = q?.cite; out.replaceChildren(dl, ...(c ? [el('p', { className: 'dc-note' }, tr('gen.cite.spiral', { ref: c.ref, w: lenText(q.width), r: lenText(q.riser), h: lenText(q.head), g: lenText(q.going), at: lenText(q.at) }) + ` (${tr('plant.checked.' + c.checked)})`)] : []), ...(tank ? [el('div', { className: 'dc-actions', dataset: { tankReps: '' } }, ...reportButtons({ root, download, print, safeName }, () => ({ rec: r, r: m, id: gid, made: !!had && JSON.stringify(cleanRec(had.rec)) === JSON.stringify(r), hand: had ? changed(ST.model.state, had) : 0 }))), ...windButton(st.calc, windPut(draft, st.calc, profileOf), (v) => { Object.assign(draft, v); fill(); soon(); print(tr('gen.tank.wind.put.done')); }), ...chairButton(st.calc, offerChairs(st.calc, r), (v) => { Object.assign(draft, v); fill(); soon(); print(tr('gen.tank.chair.put.done')); }), ...quakeButton(st.calc, quakePut(draft, st.calc, profileOf), (v) => { Object.assign(draft, v); fill(); soon(); print(tr('gen.tank.quake.put.done')); }), ...tankSaid(st, r)] : []));
        for (const d of doorsAt(T.model.state, r, m)) msgs.append(line('', d.a !== undefined ? tr('gen.win.end', { wall: tr('gen.wall.' + d.wall), bay: d.bay, a: lenText(d.a), b: lenText(d.b) }) : tr((d.sill === undefined ? 'gen.door.' : 'gen.win.') + (d.from && d.to ? 'at' : 'bay'), { wall: tr('gen.wall.' + d.wall), bay: d.bay, from: d.from, to: d.to })));
        if (strength) out.append(strength.show(r, { name: gid || '', fits: (q) => !buildGen(q, buildOpts(s, q, profileOf)).problems.some((p) => p.hard), take: (to) => { Object.assign(draft, to); fill(); soon(); } }));
        draw(); clashing(T);
      }
      function draw() {
        if (!last?.ok) return; if (view === 'unroll') { unrolled(); return; }
        const P = picture([...last.parts, ...last.under], view, last.made.at?.angle ?? rec().angle), [x0, y0, x1, y1] = P.box, big = Math.max(x1 - x0, (y1 - y0) * 4 / 3), pad = big * 0.09, f = big / 34; fig.replaceChildren();
        let box = [x0 - pad, y0 - pad * 0.5, x1 + pad, y1 + 1.1 * pad];
        for (const q of P.shapes) fig.append(svg('polygon', { points: q.pts.map((p) => p.map((v) => Math.round(v * 10) / 10).join(',')).join(' '), class: 'dc-gen-' + q.kind, 'vector-effect': 'non-scaling-stroke' }));
        if (view !== 'front') for (const q of namesOf(last.model.state, rec(), last.made)) {   // bays, walls and grid lines, for the doors and the bracing
          if (view === 'side' && q.kind === 'wall') continue; const [x, y] = P.at(q.at), g = svg('text', { x, y: y + (view === 'side' ? f * (q.kind === 'grid' ? 2.6 : 1.3) : f * 0.35), 'font-size': f * (q.kind === 'bay' ? 1.1 : 0.9), 'text-anchor': 'middle', class: 'dc-gen-' + q.kind, 'data-gen-name': q.kind }); g.textContent = q.text; fig.append(g);
          const pad2 = f * 2; box = [Math.min(box[0], x - pad2), Math.min(box[1], y - pad2), Math.max(box[2], x + pad2), Math.max(box[3], y + (view === 'side' ? f * 3 : pad2))];
        }
        fig.setAttribute('viewBox', [box[0], box[1], box[2] - box[0], box[3] - box[1]].map((v) => Math.round(v * 10) / 10).join(' '));
        if (view !== 'iso') { const t = (x, y, text, turn) => { const q = svg('text', { x, y, 'font-size': f, 'text-anchor': 'middle', ...(turn ? { transform: `rotate(-90 ${x} ${y})` } : {}) }); q.textContent = text; fig.append(q); }; t((x0 + x1) / 2, y1 + f * 1.5, lenText(Math.round(x1 - x0))); t(x0 - f * 0.7, (y0 + y1) / 2, lenText(Math.round(y1 - y0)), true); }
        cap.textContent = tr('gen.preview.' + (view === 'iso' ? 'iso' : 'flat'));
      }

      /** The shell of the tank laid flat, as from outside: on each plate its course and its number. */
      function unrolled() {
        const r = rec(), P = unrollPicture(unrollTank(buildGen(r, buildOpts(s, r, profileOf)), r, profileOf), { mark: (key) => key.slice(1) }), [x0, y0, x1, y1] = P.box, pad = (x1 - x0) * 0.03; fig.replaceChildren();
        for (const q of P.shapes) fig.append(svg('polygon', { points: q.pts.map((p) => p.map((v) => Math.round(v * 10) / 10).join(',')).join(' '), class: 'dc-gen-' + q.kind, 'vector-effect': 'non-scaling-stroke' }));
        for (const q of P.texts) { const i = svg('text', { x: q.x, y: q.y, 'font-size': q.size, 'text-anchor': 'middle' }); i.textContent = q.text; fig.append(i); }
        fig.setAttribute('viewBox', [x0 - pad, y0 - pad, x1 - x0 + 2 * pad, y1 - y0 + 2 * pad + P.foot].map((v) => Math.round(v * 10) / 10).join(' ')); cap.textContent = tr('gen.preview.unroll');
      }

      function commit() {
        if (!commitBoxes(fields, BOXES)) return;
        const r = rec(); if (!r || bad.size || (tank && tankWrongs(draft).length)) return;
        const res = buildGen(r, buildOpts(ST.model.state, r, profileOf)); if (res.problems.some((p) => p.hard)) { tell(res.problems, []); return; }
        if (had) {
          const now = ST.model.gen(gid); if (!now) { print(tr('gen.err.gone')); return; }
          const l = genLosses(ST.model.state, now, res), rows = [...l.changed.map((x) => tr('gen.loss.changed', { what: tr('gen.what.' + x.what), name: x.name })), ...l.gone.map((x) => tr('gen.loss.gone', { what: tr('gen.what.' + x.what), name: x.name })), ...l.behind.map((x) => tr('gen.loss.behind', { name: x.name }))];
          if ((rows.length || l.more) && !choice) { ask(rows, l.more); return; }
        }
        make(r);
      }
      function ask(rows, more) {
        const go = (c) => { choice = c; make(rec()); };
        asking.replaceChildren(el('div', { className: 'dc-block dc-gen-ask', role: 'alertdialog', 'aria-label': tr('gen.ask.title') }, el('p', { className: 'dc-sub' }, tr(rows.length ? 'gen.ask.title' : 'gen.ask.more-only')),
          ...(rows.length ? [el('ul', { className: 'dc-msgs' }, ...rows.slice(0, 12).map((q) => line('is-warn', q)), ...(rows.length > 12 ? [line('', tr('gen.ask.rest', { n: rows.length - 12 }))] : []))] : []),
          ...(more ? [el('p', { className: 'dc-note is-warn' }, tr('gen.ask.more', { n: more }))] : []),
          el('div', { className: 'dc-actions' }, ...(rows.length ? [btn('gen.ask.keep', { genKeep: '' }, () => go('keep'), 'btn-plot'), btn('gen.ask.again', { genRedo: '' }, () => go('again'))] : [btn('gen.ask.go', { genGo: '' }, () => go('keep'), 'btn-plot')]), btn('gen.ask.cancel', { genCancel: '' }, () => asking.replaceChildren())),
          ...(rows.length ? [el('p', { className: 'dc-note' }, tr('gen.ask.note'))] : [])));
        asking.querySelector('button')?.focus();
      }
      function make(r, asked1 = false) {
        if (!asked1 && sheets?.hand().length) { const M = ST.model, v = M.version, was = ST.lastFocus; void sheets.ask().then((k) => { ST.lastFocus = was; if (k === 'cancel' || !dlg.isConnected) return; if (ST.model !== M || M.version !== v) { print(tr('shed.sheets.again')); soon(); return; } make(r, true); }); return; }   // some of those that are to go were changed by hand
        let put = null, left = [], laid = null;
        const q = edit(tr(steps ? 'shed.undo' : had ? 'gen.undo.edit' : 'gen.undo.make', { kind: kindWord(kind) }), (tx) => {
          const g = putGen(tx, { id: gid, rec: r, phase: had?.phase || ST.curPhase, keep: choice !== 'again', back: choice === 'again', profileOf, tr });
          if (steps && footing.on) { const ids = based(tx.s, g.id); if (ids.length) put = putFootings(tx, { ...asked(tx.s, ids), ids }); }
          if (steps && footing.on && footing.was.size) { left = lonely(tx.s, footing.was); if (left.length) tx.removeFootings(left); }
          if (sheets) laid = sheets.put(tx, g.id);
          return g;
        });
        if (q === null) return;
        print(tr(had ? 'gen.edited' : 'gen.made', { kind: kindWord(kind), id: q.id, n: q.added + q.updated }) + (q.removed ? ' ' + tr('gen.removed', { n: q.removed }) : '') + [...(put ? [tr(put.changed ? 'fu.done.both' : 'fu.done', { n: put.made, m: put.changed })] : []), ...(left.length ? [tr('shed.feet.gone', { n: left.length })] : []), ...(sheets?.done(laid) || []), ...q.told, ...q.notes].map((x) => ' ' + x).join(''));
        dlg.close();
      }

      // ---- step by step ----
      const sheetFold = () => { const d = el('details', { className: 'dc-fold', open: !!opened.get('sheets'), dataset: { genGroup: 'sheets' } }, el('summary', {}, tr('shed.s.sheets')), el('p', { className: 'dc-note' }, tr('shed.s.sheets.lede')), sheets.box); d.addEventListener('toggle', () => opened.set('sheets', d.open)); return d; };
      /** The footings as they were asked for; when that step was never opened, as it would begin. */
      function asked(state, ids) { return footPanel(ctx, { state: () => state, some: ids, q: footing.q || { skip: footing.skip }, always: true }).wanted(); }
      function footStep() {
        const c = el('input', { type: 'checkbox', checked: footing.on, dataset: { shedFeet: '' } }); c.addEventListener('change', () => { footing.on = c.checked; fill(); if (last?.ok) showFeet(); });
        return [el('p', { className: 'dc-note' }, tr('shed.s.feet.lede')), el('label', { className: 'dc-tick' }, c, ' ' + tr('shed.feet.on')), ...bareFeet(), feetBox];
      }
      const feetBox = el('div'), steel = el('div', {}, views, el('figure', { className: 'dc-plant-fig' }, fig, cap), msgs, out), plan = el('div', { hidden: true }), nav = el('ol', { className: 'dc-steps', dataset: { shedSteps: '' } });
      const feetTrial = () => { const T = trial(s, { id: gid, rec: rec(), phase: had?.phase || ST.curPhase, tr, profileOf, feet: true }); return { T, ids: T.ok ? based(T.model.state, T.made.id) : [] }; }, bareFeet = () => draft.build === 'tapered' && draft.base ? [el('p', { className: 'dc-note is-warn', dataset: { shedTaper: '' } }, tr('shed.feet.taper'))] : [], based = (state, id) => columnsOf(state, id).filter((k) => state.connections.some((c) => c.type === 'baseplate' && c.column === k));
      function showFeet() {
        const { T, ids } = feetTrial();
        const none = !footing.on || !ids.length; plan.hidden = none; steel.hidden = !none; if (none) { feetBox.replaceChildren(...(footing.on && !bareFeet().length ? [el('p', { className: 'dc-note is-warn' }, tr('shed.feet.none'))] : [])); return; }
        const feet = footPanel(ctx, { state: () => T.model.state, some: ids, q: footing.q || { skip: footing.skip }, always: true }); footing.q = feet.q; feetBox.replaceChildren(feet.fields); plan.replaceChildren(...feet.right); feet.show();
      }
      const back = btn('shed.back', { shedBack: '' }, () => go(at - 1)), next = btn('shed.next', { shedNext: '' }, () => go(at + 1), 'btn-plot');
      function go(to) {
        if (to < 0 || to >= STEPS.length || to === at || !commitBoxes(fields, BOXES)) return;
        at = to; steps_(); fill(); soon(); body.scrollTop = 0; nav.querySelector('[aria-current]')?.focus();
      }
      function steps_() {
        nav.replaceChildren(...STEPS.map((q, i) => el('li', {}, el('button', { type: 'button', className: 'dc-step', dataset: { shedStep: q.key }, ...(i === at ? { 'aria-current': 'step' } : {}), onclick: () => go(i) }, el('b', {}, String(i + 1)), ' ' + tr('shed.s.' + q.key)))));
        back.disabled = !at; next.hidden = !!step().last; btnOk.hidden = !step().last; plan.hidden = true; steel.hidden = false;
      }
      body.replaceChildren(...(steps ? [nav] : []), el('div', { className: 'dc-plant-cols' }, el('div', { className: 'dc-plant-left' }, el('h3', { className: 'dc-sub' }, (steps ? tr('shed.title') : kindWord(kind)) + (gid ? ' ' + gid : '')), fields), el('div', { className: 'dc-plant-right' }, steel, plan)),
        el('div', { className: 'dc-gen-foot' }, asking, el('div', { className: 'dc-dlg-foot dlg-foot-cc' }, foot, btn('gen.btn.back', { genBack: '' }, list), ...(steps ? [back, next] : kind === 'portal' ? [btn('shed.open.this', { genSteps: '' }, () => { if (commitBoxes(fields, BOXES) && !bad.size) form(gid, kind, { steps: true, from: draft, had0: first }); })] : []), btnOk)));
      const typed = () => JSON.stringify(rec()), first = had0 ?? typed(), feet0 = footing.on, sheets = steps || kind === 'purlins' ? sheetsPart(ctx, { id: gid, print, bad, refuse: wrong, again: () => soon(), leave: (then) => { if ((bad.size || typed() !== first || footing.on !== feet0 || sheets.changed()) && !window.confirm(tr('shed.sheets.leave'))) return; dlg.close(); then(); } }) : null;   // sheets and trims of the building: the whole building and the purlins ask for them
      if (steps) steps_(); fill(); soon();
    }
  }
  return { openGen };
}
const HINTS = new Set(['purlins.purlins', 'purlins.rods', 'purlins.doors', 'truss.shape', 'truss.joints', 'truss.splices', 'truss.ends', 'portal.frame', 'portal.truss', 'portal.joist', 'portal.knees', 'portal.purlins', 'portal.doors', 'portal.endwalls', 'portal.steady', 'portal.along', 'portal.canopy', 'spiral.steps', 'spiral.treads', 'spiral.rail', 'spiral.stringer', 'shell.form', 'shell.divide', 'shell.nozzles', 'tank.tank-calc', 'tank.tank-roof', 'tank.tank-shell', 'tank.tank-stock', 'tank.tank-bottom', 'tank.tank-top', 'tank.tank-wind', 'tank.tank-chairs', 'tank.tank-quake', 'tank.tank-open']);
