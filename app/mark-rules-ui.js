/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mark-rules-ui.js — the "Numbering" window, in three steps: 1. a way of numbering (mark-styles.js), each with a sample of this model's own pieces, or all the
 * project's own mark rules (mark-rules.js); 2. the old and the new marks beside each other before anything is changed (mark-plan.js), each row to be seen in the model;
 * 3. whether the marks stay from then on (kept-marks.js).
 *
 *   mountMarkRules({ ST, root, edit, print, ask, restoreFocus, refForPart }) → { open(), askPlan(plan) → Promise(may it be done?), oneToo(plan) }
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { PREFIX_RE, PART_PREFIX, ASM_PREFIX } from './numbering.js';
import { KINDS, SEPS, ORDERS, HOLE_STEPS, MAX_ROWS, MAX_START, MAX_PAD, cleanRules, filledRows, readPhases, rulesOf } from './mark-rules.js';
import { planNumbering, applyPlan } from './mark-plan.js';
import { frozenIds } from './send-rec.js';
import { STYLES, styleOf, nextOf } from './mark-styles.js';
import { keptFrom } from './kept-marks.js';
import { isCoverMark } from './cover/marks.js';

const SHOWN = 300, WAIT = 250, SAMPLES = 2500;   // a larger model: the samples are only said, not worked out
const SAID = { usual: 'B1 · p1', simple: 'B-01 · P-01', phase: '2-B-01 · 2-P-01', place: 'B-01 · B-02', each: 'B-01/1 · B-01/2' };
const kindWord = (k) => tr(['hr', 'ld', 'angle'].includes(k) ? 'mrule.kind.' + k : 'rep.type.' + k);

export function mountMarkRules({ ST, root, edit, print, ask, restoreFocus, refForPart = () => null }) {
  let dlg = null, F = null, plan = null, timer = 0, at = null;

  const check = (label, on, set, hint = '', again = true) => { const i = el('input', { type: 'checkbox', className: 'dc-check', checked: on }); i.addEventListener('change', () => { set(i.checked); if (again) later(); }); return el('label', { className: 'dc-mrule-check' }, i, el('span', {}, label, hint ? el('small', {}, hint) : null)); };
  const choice = (label, name, options, value, set) => { const s = el('select', { className: 'dc-select', dataset: { mrule: name } }, ...options.map(([v, l]) => el('option', { value: String(v) }, l))); s.value = String(value); s.addEventListener('change', () => { set(s.value); later(); }); return el('label', { className: 'dc-mrule-f' }, el('span', {}, label), s); };
  /** A box that says at once when it cannot be read; ok(text) → the value, or undefined. */
  function box(value, label, name, ok, set, why, o = {}) {
    const i = el('input', { type: 'text', className: 'dc-input', value: String(value ?? ''), autocomplete: 'off', spellcheck: 'false', 'aria-label': label, title: label, maxLength: o.max || 120, placeholder: o.placeholder || '', dataset: { mrule: name } });
    i.addEventListener('input', () => { const v = ok(i.value.trim()); if (v === undefined) { i.setAttribute('aria-invalid', 'true'); F.bad.set(i, why); } else { i.removeAttribute('aria-invalid'); F.bad.delete(i); set(v); } later(); });
    return i;
  }
  const preBox = (value, label, name, set) => box(value, label, name, (v) => (v === '' || PREFIX_RE.test(v) ? v : undefined), set, tr('mrule.bad.prefix'), { max: 6 });
  const startBox = (value, label, name, set) => { const i = box(value, label, name, (v) => (/^\d{1,5}$/.test(v) && Number(v) >= 1 && Number(v) <= MAX_START ? Number(v) : undefined), set, tr('mrule.bad.start', { max: MAX_START }), { max: 5 }); i.inputMode = 'numeric'; return i; };

  function draftOf(numbering) {
    const r = rulesOf(numbering), own = (of, k) => ({ ...(r.base?.[of]?.[k] || { pre: (of === 'part' ? PART_PREFIX : ASM_PREFIX)[k], start: 1 }) });
    return { base: { part: Object.fromEntries(KINDS.map((k) => [k, own('part', k)])), asm: Object.fromEntries(KINDS.map((k) => [k, own('asm', k)])), foot: { ...(r.base?.foot || { pre: 'F', start: 1 }) } }, rows: (r.rows || []).map((q) => ({ ...q })), sep: r.sep || '', pad: r.pad || 0, main: r.main || '', grade: r.grade !== false, finish: r.finish !== false, camber: r.camber !== false, holes: r.holes || 1, order: r.order || 'size', pos: !!r.pos, loc: !!r.loc };
  }
  const said = (d) => cleanRules({ v: 1, ...d, rows: filledRows(d.rows).rows.map((q) => ({ ...q, kinds: q.kinds?.length ? q.kinds : undefined })) });

  function open() {
    if (dlg) { if (F.peek) back(); return; }
    const now = styleOf(ST.model.state.numbering);
    F = { m: ST.model, d: draftOf(ST.model.state.numbering), per: ST.model.state.numbering?.perPhase !== false, style: now, now, keep: false, release: false, bad: new Map() }; plan = null;
    const button = (key, onclick, main = false) => el('button', { type: 'button', className: (main ? 'btn-plot' : 'btn-line') + ' btn-sm-dc', dataset: { mrule: key }, onclick }, tr('mrule.' + key));
    F.pick = el('fieldset', { className: 'dc-mrule-sec dc-mstyles' }); F.form = el('div', { className: 'dc-mrule-form' }); F.view = el('div', { className: 'dc-mrule-view', 'aria-live': 'polite' }); F.say = el('span', { className: 'dc-note', role: 'status' }); F.go = button('apply', apply, true);
    dlg = el('dialog', { className: 'dc-dialog dc-mrule', 'aria-labelledby': 'dc-mrule-h' }, el('div', { className: 'dc-dlg' },
      el('div', { className: 'dc-dlg-head dlg-head-cc' }, el('h2', { className: 'dc-h', id: 'dc-mrule-h' }, tr('mrule.title')), el('button', { type: 'button', className: 'dc-x', 'aria-label': tr('page.dlg.close'), onclick: () => dlg.close() }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))),
      el('div', { className: 'dc-mrule-body' }, el('div', {}, F.pick, F.form), F.view), 
      el('div', { className: 'dc-dlg-foot dlg-foot-cc' }, F.say, button('reset', () => choose('usual')), button('cancel', () => dlg.close()), F.go)));
    dlg.addEventListener('close', () => { if (!dlg || dlg.open || F.peek) return; end(); restoreFocus(); });   // while a row is shown the window is only put away
    cards(); fill(); samples(); root.append(dlg); ST.lastFocus = document.activeElement; dlg.showModal(); later(0);
  }

  function end() { clearTimeout(timer); clearTimeout(F.samples); unpeek(); dlg.remove(); dlg = null; F = null; plan = null; }
  /** Another project is open: what the window says is of the one before. */
  function opened() { if (dlg) { F.peek = null; end(); } }

  // ---- 1. the way of numbering ----
  function cards() {
    const s = ST.model.state, phases = new Set((s.members || []).map((m) => m.phase || 1)).size, list = ['usual', ...STYLES.map((x) => x.id), 'own'], fresh = F.now === 'usual' && !s.keptMarks?.length && !s.issues?.length;
    F.pick.replaceChildren(el('legend', {}, tr('mstyle.step1')), ...list.map((id) => {
      const i = el('input', { type: 'radio', name: 'dc-mstyle', value: id, checked: F.style === id, dataset: { mstyle: id } }); i.addEventListener('change', () => choose(id));
      const tags = [...(F.now === id ? [tr('mstyle.now')] : []), ...(id === 'simple' && fresh ? [tr('mstyle.good')] : [])];
      return el('label', { className: 'dc-mstyle' }, i, el('span', {}, el('b', {}, tr('mstyle.' + id)), ...tags.map((x) => el('em', {}, x)), el('small', {}, tr('mstyle.' + id + '.hint' + (id === 'own' && F.now === 'own' ? '.now' : '')) + (id === 'phase' && phases < 2 ? ' ' + tr('mstyle.phase.one') : ''))), el('code', { dataset: { sample: id } }, id === 'own' ? '' : F.said?.[id] || SAID[id]));
    }));
  }
  function choose(id) {
    if (F.now === 'own' && F.style === 'own' && id !== 'own') F.mine = { d: F.d, per: F.per };   // the project's own way is there again when it is chosen again
    if (id !== 'own') { const n = nextOf(id); F.d = draftOf({ rules: n.rules }); F.per = n.perPhase ?? (ST.model.state.numbering?.perPhase !== false); } else if (F.mine && F.style !== 'own') { F.d = F.mine.d; F.per = F.mine.per; }
    F.style = id; F.bad.clear(); F.pick.querySelector('[data-mstyle="' + id + '"]').checked = true; fill(); later(0);
  }
  /** What each way would call a piece of this model and one that is welded to it: one after the other, so that the window opens at once. */
  function samples() {
    const m = ST.model, B = ST.built, M = ST.marks; if (!B.parts.length || B.parts.length > SAMPLES) return;
    const row = M.assemblies.find((a) => a.count > 1 && a.members.length > 1 && M.kindOf('asm', a.ids[0]) === 'beam') || M.assemblies.find((a) => a.members.length > 1) || M.assemblies[0]; if (!row) return;
    const [id, second] = row.ids, sub = B.parts.find((p) => !p.within && p.id !== id && M.asmOf.get(p.id) === id)?.id, todo = ['usual', ...STYLES.map((x) => x.id)]; F.said = {};
    const one = () => {
      if (!F || ST.model !== m) return; const k = todo.shift(), q = planNumbering(m.state, B, M, nextOf(k), { release: true }).marks, asm = (x) => q.byRule?.posOf?.(x) || q.asmMark.get(x);
      F.said[k] = k === 'each' || k === 'place' ? [asm(id), second && asm(second)].filter(Boolean).filter((v, i, l) => l.indexOf(v) === i).join(' · ') : [asm(id), sub && q.partMark.get(sub)].filter(Boolean).join(' · ');
      const at = F.pick.querySelector('[data-sample="' + k + '"]'); if (at) at.textContent = F.said[k]; if (todo.length) F.samples = setTimeout(one, 0);
    };
    F.samples = setTimeout(one, 60);
  }

  function fill() {
    F.form.hidden = F.style !== 'own'; if (F.form.hidden) { F.form.replaceChildren(); return; }
    const d = F.d, sec = (key, ...body) => el('fieldset', { className: 'dc-mrule-sec' }, el('legend', {}, tr('mrule.sec.' + key)), ...body), hint = (key) => el('p', { className: 'dc-note' }, tr('mrule.' + key)), th = (key) => el('th', { scope: 'col' }, tr('mrule.col.' + key));
    const two = (x, of, k, word) => ['pre', 'start'].map((q) => el('td', {}, (q === 'pre' ? preBox : startBox)(x[q], word + ': ' + tr('mrule.col.' + of + '-' + q), of + '-' + k + '-' + q, (v) => { x[q] = v; })));
    F.form.replaceChildren(
      sec('numbers', el('div', { className: 'dc-mrule-row' },
        choice(tr('mrule.sep'), 'sep', SEPS.map((s) => [s, s || tr('mrule.sep.none')]), d.sep, (v) => { d.sep = v; }),
        choice(tr('mrule.pad'), 'pad', Array.from({ length: MAX_PAD }, (_, i) => [i ? i + 1 : 0, '1'.padStart(i + 1, '0')]), d.pad === 1 ? 0 : d.pad, (v) => { d.pad = Number(v); }),
        choice(tr('mrule.order'), 'order', ORDERS.map((o) => [o, tr('mrule.order.' + o)]), d.order, (v) => { d.order = v; })),
      check(tr('mrule.main'), d.main === 'asm', (v) => { d.main = v ? 'asm' : ''; }, tr('mrule.main.hint')), check(tr('mrule.pos'), d.pos, (v) => { d.pos = v; }, tr('mrule.pos.hint')), check(tr('mrule.loc'), d.loc, (v) => { d.loc = v; }, tr('mrule.loc.hint')), check(tr('phase.per'), F.per, (v) => { F.per = v; })),
      sec('equal', hint('equal.hint'), ...['grade', 'finish', 'camber'].map((k) => check(tr('mrule.' + k), d[k], (v) => { d[k] = v; })), choice(tr('mrule.holes'), 'holes', HOLE_STEPS.map((v) => [v, v + ' mm']), d.holes, (v) => { d.holes = Number(v); })),
      sec('series', hint('series.hint'), el('table', { className: 'dc-table dc-mrule-series' }, el('thead', {}, el('tr', {}, th('kind'), th('part-pre'), th('part-start'), th('asm-pre'), th('asm-start'))),
        el('tbody', {}, ...KINDS.map((k) => el('tr', {}, el('th', { scope: 'row' }, kindWord(k)), ...two(d.base.part[k], 'part', k, kindWord(k)), ...two(d.base.asm[k], 'asm', k, kindWord(k)))),
          el('tr', {}, el('th', { scope: 'row' }, tr('mrule.foot')), ...two(d.base.foot, 'part', 'foot', tr('mrule.foot')), el('td', { colSpan: 2, className: 'dc-note' }, tr('mrule.foot.hint')))))),
      sec('rows', hint('rows.hint'), ...d.rows.map(rowForm), el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { mrule: 'row-add' }, disabled: d.rows.length >= MAX_ROWS, onclick: () => { d.rows.push({ of: 'part', pre: '', start: 1, added: true }); fill(); later(); F.form.querySelector('.dc-mrule-special:last-of-type select')?.focus(); } }, tr('mrule.row.add'))));
  }
  function rowForm(r, i) {
    const d = F.d, n = i + 1, label = (key) => tr('mrule.row.n', { n }) + ': ' + tr('mrule.row.' + key), move = (by) => () => { const [x] = d.rows.splice(i, 1); d.rows.splice(i + by, 0, x); F.bad.clear(); fill(); later(); };
    const f = (key, input) => el('label', { className: 'dc-mrule-f' }, el('span', {}, tr('mrule.row.' + key)), input), text = (key, ok = (v) => v, why = '') => f(key, box(r[key], label(key), 'row-' + i + '-' + key, ok, (v) => { if (v) r[key] = v; else delete r[key]; }, why, { placeholder: key === 'name' ? '' : tr('mrule.row.' + key + '.eg') }));
    const icon = (key, name, on, act) => el('button', { type: 'button', className: 'shell-x', 'aria-label': label(key), title: tr('mrule.row.' + key), disabled: !on, onclick: act }, el('i', { className: 'bi ' + name, 'aria-hidden': 'true' }));
    return el('div', { className: 'dc-mrule-special', role: 'group', 'aria-label': tr('mrule.row.n', { n }) }, el('div', { className: 'dc-mrule-row' }, el('b', {}, String(n)),
      choice(tr('mrule.row.of'), 'row-' + i + '-of', [['part', tr('mrule.of.part')], ['asm', tr('mrule.of.asm')]], r.of, (v) => { r.of = v; }),
      choice(tr('mrule.row.kinds'), 'row-' + i + '-kinds', [['', tr('mrule.row.any')], ...(r.kinds?.length > 1 ? [[r.kinds.join(), r.kinds.map(kindWord).join(', ')]] : []), ...KINDS.map((k) => [k, kindWord(k)])], (r.kinds || []).join(), (v) => { r.kinds = v ? v.split(',') : undefined; }),
      text('phases', (v) => (v === '' || readPhases(v)?.length ? v : undefined), tr('mrule.bad.phases')), text('profile'), text('material'), text('name'),
      f('pre', preBox(r.pre, label('pre'), 'row-' + i + '-pre', (v) => { r.pre = v; })), f('start', startBox(r.start, label('start'), 'row-' + i + '-start', (v) => { r.start = v; })),
      el('span', { className: 'dc-mrule-acts' }, icon('up', 'bi-arrow-up', i > 0, move(-1)), icon('down', 'bi-arrow-down', i < d.rows.length - 1, move(1)), icon('del', 'bi-trash', true, () => { d.rows.splice(i, 1); F.bad.clear(); fill(); later(); }))));
  }

  function later(ms = WAIT) { clearTimeout(timer); F.go.disabled = true; timer = setTimeout(show, ms); }
  const count = () => (ST.model.state.keptMarks || []).filter((k) => !isCoverMark(k)).length;
  function show() {
    if (!F) return;
    if (F.bad.size) { F.say.textContent = [...F.bad.values()][0]; F.view.classList.add('is-old'); return; }
    at = { m: ST.model, v: ST.model.version }; plan = planNumbering(ST.model.state, ST.built, ST.marks, { rules: said(F.d), perPhase: F.per }, { release: F.release });
    F.view.classList.remove('is-old'); F.say.textContent = ''; F.go.disabled = false;
    const frozen = frozenIds(ST.model.state).asm.size, rows = filledRows(F.d.rows), c = plan.changes, n = c.reduce((s, q) => s + q.n, 0), kept = count(), old = document.activeElement?.dataset?.mrule === 'release';
    const rel = check(tr('mrule.release', { n: kept }), F.release, (v) => { F.release = v; }, tr('mrule.release.hint')); rel.querySelector('input').dataset.mrule = 'release';
    const fix = check(tr('mstyle.fix'), F.keep, (v) => { F.keep = v; }, tr('mstyle.fix.hint'), false); fix.querySelector('input').dataset.mrule = 'keep';
    const held = old ? 'release' : document.activeElement?.dataset?.mrule === 'keep' ? 'keep' : '';
    F.view.replaceChildren(el('h3', {}, tr('mstyle.step2')), ...(kept ? [rel] : []),
      ...(plan.stay && !F.release ? [el('p', { className: 'dc-note' }, tr('mrule.stay', { n: plan.stay }))] : []),
      ...(frozen ? [el('p', { className: 'dc-note', dataset: { mruleSent: '' } }, tr('send.stay', { n: frozen }))] : []),
      ...plan.issued.length ? [el('p', { className: 'dc-mrule-warn' }, issuedText(plan))] : [],
      ...rows.blank.map((k) => el('p', { className: 'dc-mrule-warn' }, tr('mrule.note.blank', { n: k }))),
      ...plan.notes.map((q) => el('p', { className: 'dc-mrule-warn' }, tr('mrule.note.' + q.key, q.key === 'unused' ? { n: rows.at[q.n - 1] } : q))),
      el('p', { dataset: { mruleCount: String(c.length) } }, c.length ? tr('mrule.changes', { n: c.length, pieces: n }) : tr('mrule.nochange')),
      ...(c.length ? [el('div', { className: 'dc-mrule-scroll', tabIndex: 0, role: 'region', 'aria-label': tr('mrule.view') }, el('table', { className: 'dc-table' }, el('thead', {}, el('tr', {}, ...['of', 'old', 'new', 'n', 'what'].map((k) => el('th', { scope: 'col' }, tr('mrule.vcol.' + k))), el('td', {}))),
        el('tbody', {}, ...c.slice(0, SHOWN).map((q) => el('tr', {}, el('td', {}, tr('mrule.of.' + q.of)), el('td', {}, q.from), el('td', {}, el('b', {}, q.to)), el('td', { className: 'n' }, String(q.n)), el('td', {}, q.what), el('td', {}, el('button', { type: 'button', className: 'dc-linkbtn', 'aria-label': tr('mstyle.see') + ' ' + q.from, dataset: { mruleSee: q.from, mruleRow: rowKey(q) }, onclick: () => peek(q) }, tr('mstyle.see')))))))),
        ...(c.length > SHOWN ? [el('p', { className: 'dc-note' }, tr('mrule.more', { n: c.length - SHOWN }))] : [])] : []),
      el('h3', {}, tr('mstyle.step3')), el('p', { className: 'dc-note', dataset: { markStates: '' } }, tr('mstyle.states', { list: ST.markState?.summary() || '' })), fix);
    if (held) F.view.querySelector('[data-mrule="' + held + '"]')?.focus();
  }
  // ---- one row in the model: the window makes room, and comes back as it was ----
  const rowKey = (q) => [q.of, q.from, q.to].join('|'), escape = (e) => { if (e.key !== 'Escape' || e.target?.closest?.('input, textarea, select, dialog')) return; e.preventDefault(); e.stopImmediatePropagation(); back(); };
  function unpeek() { if (!F.bar) return; F.bar.remove(); F.bar = null; root.ownerDocument.defaultView.removeEventListener('keydown', escape, true); ST.view?.setSelection(ST.pickedRefs?.() || []); }
  function peek(q) {
    const part = (id) => { const stair = ST.built.byId.get(id)?.stair; return refForPart(id) || (stair ? { kind: 'stair', id: stair } : null); }, refs = [...new Map(q.ids.map((id) => (q.of === 'foot' ? { kind: 'footing', id } : part(id))).filter(Boolean).map((r) => [r.kind + ':' + r.id, r])).values()], lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], feet = new Map((ST.model.state.footings || []).map((f) => [f.id, [f.x, f.y, f.top || 0]]));
    for (const id of q.ids) for (const p of q.of === 'foot' ? [feet.get(id)] : [ST.built.byId.get(id)?.start, ST.built.byId.get(id)?.end]) if (p) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); }
    F.peek = q; F.top = F.view.querySelector('.dc-mrule-scroll')?.scrollTop || 0; dlg.close();
    const b = el('button', { type: 'button', className: 'btn-plot btn-sm-dc', dataset: { mruleBack: '' }, onclick: back }, tr('mstyle.back'));
    F.bar = el('div', { className: 'dc-mrule-bar', role: 'region', 'aria-label': tr('mrule.title') }, el('span', {}, el('b', {}, q.from + ' → ' + q.to), ' · ' + tr(q.n === 1 ? 'find.n.one' : 'find.n', { n: q.n }) + (q.what ? ' · ' + q.what : '')), b); root.append(F.bar); root.ownerDocument.defaultView.addEventListener('keydown', escape, true); b.focus();
    ST.view?.setSelection(refs); if (Number.isFinite(lo[0])) ST.view?.focusPoint(lo.map((v, k) => (v + hi[k]) / 2), Math.max(3500, 1.6 * Math.hypot(...lo.map((v, k) => hi[k] - v))));
  }
  function back() {
    if (ST.model !== F.m) { opened(); return; }
    const q = F.peek; F.peek = null; unpeek(); dlg.showModal();
    if (at.m !== ST.model || at.v !== ST.model.version) show();
    const box = F.view.querySelector('.dc-mrule-scroll'); if (box) box.scrollTop = F.top; [...F.view.querySelectorAll('[data-mrule-see]')].find((x) => x.dataset.mruleRow === rowKey(q))?.focus({ preventScroll: true });
  }
  const issuedText = (p) => tr('mrule.issued', { n: p.issued.length, list: p.issued.slice(0, 12).map((x) => x.number + ' → ' + x.to).join('; ') + (p.issued.length > 12 ? ' …' : '') });

  async function apply() {
    if (F.bad.size || !plan) return;
    if (at.m !== ST.model || at.v !== ST.model.version) { show(); F.say.textContent = tr('mrule.moved'); return; }   // a colleague's edit came in
    const p = plan, keep = F.keep;
    if (p.issued.length) {
      const yes = await ask({ title: tr('mrule.title'), text: issuedText(p) + ' ' + tr('mrule.issued.ask'), buttons: [['cancel', tr('app.ask.cancel'), 'btn-plot'], ['yes', tr('mrule.issued.yes'), 'btn-line']] });
      if (yes !== 'yes' || !F) return;
      if (at.m !== ST.model || at.v !== ST.model.version) { show(); F.say.textContent = tr('mrule.moved'); return; }
    }
    if (edit(tr('mrule.undo'), (tx) => { applyPlan(tx, p); if (keep) tx.keepMarks(keptFrom(p.marks, ST.model.state.footings)); return true; }) === null) return;
    dlg.close();
    print(p.changes.length ? tr('mrule.done', { n: p.changes.length }) + (p.stay && !p.issued.length ? ' ' + tr('mrule.stay', { n: p.stay }) : '') : tr('mrule.done.none'));
    if (keep) print(tr('marks.kept.done.keep'));
  }
  return { open, opened };
}
