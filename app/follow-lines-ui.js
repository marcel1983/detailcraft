/* SPDX-License-Identifier: Apache-2.0 */
/**
 * follow-lines-ui.js: the question that is asked when a level or a grid line with steel on it is moved: does the steel go with it? What would move and what would stay is said first, and can be
 * seen in the model (follow-lines.js works it out). Line and steel are one undo step.
 *
 *   mountFollow({ ST, root, edit, refForPart, restoreFocus }) → {
 *       run({ undo, what: 'grid' | 'levels', make }) → Promise of { r: what the change gave } or null: cancelled, or refused (it was said)
 *            make() → { change(tx), shifts, unknown, turned }, from what was typed; called again when the model changed meanwhile
 *       opened() another project is open }
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { planFollow, tryFollow, applyFollow, newLines } from './follow-lines.js';
import { sayBroken } from './send-guard.js';
import { tried } from './model.js';

const SHOWN = 300, LINES = 12, FAR = 2000;

export function mountFollow({ ST, root, edit, refForPart, restoreFocus }) {
  let dlg = null, F = null, timer = 0;
  const icon = (name) => el('i', { className: 'bi ' + name, 'aria-hidden': 'true' }), mm = (v) => String(Math.round(v * 10) / 10 + 0), opts = () => ({ marks: ST.marks, built: ST.built, tol: F.near, made: F.made });

  const now = () => ({ m: ST.model, v: ST.model.version });
  async function run(o) {
    if (dlg) { if (!F.peek) return null; F.peek = null; end(null); }   // asked anew from the panel while the model is looked at
    const alone = (d) => { const r = edit(o.undo, d.change); return r === null ? null : { r, said: d.turned ? tr('follow.turned') : '' }; }, d = o.make(), s = ST.model.state, at = now();
    try { tried(s, d.change); } catch { return alone(d); }   // it cannot be done at all: the edit says why
    const first = planFollow(s, d.shifts, { marks: ST.marks }); if (!first.n && !first.stays.length) return alone(d);
    return new Promise((done) => { F = { o, d, at, done, near: 0, made: false, back: document.activeElement }; open(); });
  }

  function open() {
    const button = (key, word, onclick, main = false) => el('button', { type: 'button', className: (main ? 'btn-plot' : 'btn-line') + ' btn-sm-dc', dataset: { follow: key }, onclick }, tr(word));
    F.form = el('div', {}); F.view = el('div', { className: 'dc-mrule-view', 'aria-live': 'polite' }); F.say = el('span', { className: 'dc-note', role: 'status' });
    F.no = button('cancel', 'app.ask.cancel', () => dlg.close()); F.only = button('only', 'follow.only.' + F.o.what, () => apply(false)); F.go = button('go', 'follow.go', () => apply(true), true);
    dlg = el('dialog', { className: 'dc-dialog dc-mrule dc-follow', 'aria-labelledby': 'dc-follow-h' }, el('div', { className: 'dc-dlg' },
      el('div', { className: 'dc-dlg-head dlg-head-cc' }, el('h2', { className: 'dc-h', id: 'dc-follow-h' }, tr('follow.title.' + F.o.what)), el('button', { type: 'button', className: 'dc-x', 'aria-label': tr('page.dlg.close'), onclick: () => dlg.close() }, icon('bi-x-lg'))),
      el('div', { className: 'dc-mrule-body' }, F.form, F.view), el('div', { className: 'dc-dlg-foot dlg-foot-cc' }, F.say, F.no, F.only, F.go)));
    dlg.addEventListener('close', () => { if (!dlg || dlg.open || F.peek) return; end(null); });
    form(); root.append(dlg); dlg.showModal(); F.no.focus(); later(0);
  }
  function end(res) { const { done, back } = F; clearTimeout(timer); unpeek(); dlg.remove(); dlg = null; F = null; ST.lastFocus = back; restoreFocus(); done(res); }

  // ---- what was moved, and how far from it steel is taken ----
  function form() {
    const l = F.d.shifts, near = el('input', { type: 'number', className: 'dc-input', min: '0', max: String(FAR), step: '10', value: String(F.near), dataset: { follow: 'near' } });
    near.addEventListener('input', () => { const v = Number(near.value); if (!(v >= 0 && v <= FAR)) { near.setAttribute('aria-invalid', 'true'); return; } near.removeAttribute('aria-invalid'); F.near = v; later(); });
    F.madeBox = el('div', {});
    F.form.replaceChildren(el('fieldset', { className: 'dc-mrule-sec' }, el('legend', {}, tr('follow.lines')), el('ul', { className: 'dc-tout-sums' }, ...l.slice(0, LINES).map((s) => el('li', {}, s.kind === 'level' ? tr('follow.level', { name: s.now, from: mm(s.z), to: mm(s.z + s.d) }) : tr(s.c ? 'follow.center' : 'follow.line', { name: s.key, d: (s.d > 0 && !s.c ? '+' : '') + mm(s.d) }))), ...(l.length > LINES ? [el('li', {}, tr('follow.more', { n: l.length - LINES }))] : [])),
      ...(F.d.unknown?.length ? [el('p', { className: 'dc-note' }, tr('follow.unknown', { list: F.d.unknown.join(', ') }))] : [])),
    el('fieldset', { className: 'dc-mrule-sec' }, el('legend', {}, tr('follow.which')), el('p', { className: 'dc-note' }, tr('follow.rule')), el('label', { className: 'dc-mrule-f' }, el('span', {}, tr('follow.near')), near), F.madeBox));
  }
  function later(ms = 200) { clearTimeout(timer); F.go.disabled = F.only.disabled = true; F.say.textContent = tr('follow.busy'); timer = setTimeout(() => { if (!dlg || F.peek) return; if (moved()) again(); else show(); }, ms); }

  function show() {
    const s = ST.model.state;
    try { F.res = tryFollow(s, F.d.change, F.d.shifts, opts()); } catch (e) { F.res = null; F.only.disabled = false; F.say.textContent = String(e.message || e); F.view.replaceChildren(); return; }
    const { plan, problems, sent } = F.res, by = new Map(s.members.map((m) => [m.id, m])), foot = new Map(s.footings.map((f) => [f.id, f])), M = ST.marks, name = (r) => (r.kind === 'footing' ? [M.footingMark?.get(r.id) || r.id, tr('tout.w.foot')] : [M.partMark.get(r.id) || r.id, by.get(r.id)?.profile || '']);
    const len = new Map(plan.stretch.map((q) => [q.id, q.len])), holes = plan.stretch.filter((q) => q.holes).length, madeN = plan.stays.filter((x) => x.why === 'made').length, whole = plan.moves.length - plan.stretch.length;
    F.say.textContent = sent.length ? sayBroken(sent) : ''; F.go.disabled = !plan.n || sent.length > 0; F.only.disabled = false;
    if (madeN || F.made) { const i = el('input', { type: 'checkbox', checked: F.made, dataset: { follow: 'made' } }); i.addEventListener('change', () => { F.made = i.checked; later(0); }); const had = F.madeBox.contains(document.activeElement); F.madeBox.replaceChildren(el('label', { className: 'dc-mrule-check' }, i, el('span', {}, tr('follow.made'), el('small', {}, tr('follow.made.hint'))))); if (had) i.focus(); } else F.madeBox.replaceChildren();
    const warn = (text, key) => el('p', { className: 'dc-mrule-warn', dataset: { followWarn: key } }, text), table = (key, rows, head) => (rows.length ? [el('h3', {}, tr('follow.' + key, { n: rows.length })), el('div', { className: 'dc-mrule-scroll', tabIndex: 0, role: 'region', 'aria-label': tr('follow.' + key, { n: rows.length }) }, el('table', { className: 'dc-table', dataset: { followOf: key } }, el('thead', {}, el('tr', {}, ...[tr('prod.col.mark'), tr('prod.col.what'), head].map((x) => el('th', { scope: 'col' }, x)))), el('tbody', {}, ...rows.slice(0, SHOWN).map((r) => el('tr', {}, ...r.map((x) => el('td', {}, x))))))), ...(rows.length > SHOWN ? [el('p', { className: 'dc-note' }, tr('follow.more', { n: rows.length - SHOWN }))] : [])] : []);
    const mark = (a, b) => String(a[0]).localeCompare(String(b[0]), undefined, { numeric: true });
    F.view.replaceChildren(el('ul', { className: 'dc-tout-sums' }, ...[['whole', whole], ['stretch', plan.stretch.length], ['feet', plan.feet.length]].filter(([, n]) => n).map(([k, n]) => el('li', { dataset: { followN: k } }, tr('follow.' + k, { n }))), ...(plan.n ? [] : [el('li', {}, tr('follow.none'))])),
      ...(plan.n ? [el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { follow: 'see' }, onclick: peek }, icon('bi-eye'), ' ', tr('follow.see'))] : []),
      ...(problems.length ? [warn(tr('follow.joints', { n: problems.length }), 'joints')] : []), ...(holes ? [warn(tr('follow.holes', { n: holes }), 'holes')] : []),
      ...(plan.left.rc || plan.left.stairs ? [warn(tr('follow.left', plan.left), 'left')] : []), ...(plan.n && s.issues?.length ? [el('p', { className: 'dc-note' }, tr('follow.issued'))] : []),
      ...table('moves', [...plan.moves.map((id) => [...name({ kind: 'member', id }), len.has(id) && Math.abs(len.get(id)[1] - len.get(id)[0]) >= 0.05 ? tr('follow.how.len', { from: mm(len.get(id)[0]), to: mm(len.get(id)[1]) }) : tr(len.has(id) ? 'follow.how.slope' : 'follow.how.whole')]).sort(mark), ...plan.feet.filter((f) => foot.has(f.id)).map((f) => [...name({ kind: 'footing', id: f.id }), tr('follow.how.whole')]).sort(mark)], tr('follow.how')),
      ...table('stays', plan.stays.map((x) => [...name(x.ref), x.said || tr('follow.why.' + x.why)]).sort(mark), tr('follow.why')));
  }

  // ---- in the model: the pieces that go are selected, and dashed lines show where to ----
  const escape = (e) => { if (e.key !== 'Escape' || e.target?.closest?.('input, textarea, select, dialog')) return; e.preventDefault(); e.stopImmediatePropagation(); back(); };
  function unpeek() { if (!F.bar) return; F.bar.remove(); F.bar = null; root.ownerDocument.defaultView.removeEventListener('keydown', escape, true); if (ST.view) { ST.view.preview = null; ST.view.setSelection(ST.pickedRefs?.() || []); ST.view.drawOverlay(); } }
  function peek() {
    const { plan } = F.res; F.peek = true; dlg.close(); const b = el('button', { type: 'button', className: 'btn-plot btn-sm-dc', dataset: { followBack: '' }, onclick: back }, tr('follow.back'));
    F.bar = el('div', { className: 'dc-mrule-bar', role: 'region', 'aria-label': tr('follow.title.' + F.o.what) }, el('span', {}, tr('follow.peek', { n: plan.n })), b); root.append(F.bar); root.ownerDocument.defaultView.addEventListener('keydown', escape, true); b.focus();
    if (ST.view) { ST.view.preview = newLines(ST.model.state, plan); ST.view.setSelection([...plan.moves.map((id) => refForPart(id)), ...plan.feet.map((f) => ({ kind: 'footing', id: f.id }))].filter(Boolean)); ST.view.drawOverlay(); }
  }
  function back() { F.peek = null; unpeek(); dlg.showModal(); if (moved()) again(); F.view.querySelector('[data-follow="see"]')?.focus(); }
  const moved = () => F.at.m !== ST.model || F.at.v !== ST.model.version;
  /** What was typed, put to the model as it is now. */
  function again() {
    const at = now(); try { F.d = F.o.make(); } catch (e) { F.res = null; F.go.disabled = F.only.disabled = true; F.view.replaceChildren(); F.say.textContent = String(e.message || e); return; }
    F.at = at; form(); show(); if (!F.say.textContent) F.say.textContent = tr('follow.changed');
  }

  function apply(steel) {
    if (moved()) { again(); return; }   // a colleague's edit came in
    const { change } = F.d, plan = F.res?.plan; if (steel && (!plan?.n || F.res.sent.length)) return;
    let r; const ok = edit(F.o.undo, (tx) => { r = change(tx); if (steel) applyFollow(tx, plan); return true; }); if (ok === null) { F.say.textContent = tr('follow.refused'); return; }
    const said = steel ? tr('follow.done', { whole: plan.moves.length - plan.stretch.length, stretch: plan.stretch.length, feet: plan.feet.length, stays: plan.stays.length }) + ' ' + tr('xf.undo.hint') : '';
    end({ r: r === undefined ? true : r, said });
  }
  return { run, opened() { if (dlg) { F.peek = null; end(null); } } };
}
