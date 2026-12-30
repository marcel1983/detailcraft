/* SPDX-License-Identifier: Apache-2.0 */
/**
 * edit-ui.js — the page's side of edit-members.js and select-filter.js: the "Trim, split, join, holes" part of the Properties panel, for one or
 * several selected members, and the Select by properties dialog (Edit › More).
 *
 * mountEdit(ctx) is called once by start() → { editBlock(refs) (the forms), focusForm('trim' | 'split' | 'holes') (from the Edit menu), join(),
 *   splitAt(ids, p) (a grid point was clicked with the split tool), openFilter(), picked(ref) → true when a click was the answer to "Click the member",
 *   cancelPick() → true when one was awaited, awaitMember(ids, fn) → fn(id) of the member clicked next }
 * A target "I click" waits in ST.pickMember, so a plain click in the view goes to picked() first; another tool or selection ends it (detailcraft.js).
 * What a form holds stays for the next member (forms below), as the panel is made again at every edit.
 */
import { el } from './ui-util.js';
import { lookOn, isRolled } from './curve-edit.js';
import { t as tr } from './i18n.js';
import { straightLines } from './grids.js';
import { commitBoxes } from './num-box.js';
import { askDetach } from './xf-ui.js';
import { holeFaces, getProfile } from './profiles.js';
import { MEMBER_TYPES } from './model.js';
import { trimMembers, splitMembers, joinMembers, addHoleArray, askedGen, faceMiddle, MAX_GAP } from './edit-members.js';
import { filterMembers, combine, MODES } from './select-filter.js';

/** Whether another profile can be given to a member together with others. */
export const takesProfile = (m) => !!m && m.type !== 'plate' && !m.builtup && !m.joist;

export function mountEdit(ctx) {
  const { ST, print, edit, setTool, setSelection, selected, field, numIn, selectIn, ROW_START, mm, root, restoreFocus, hiddenPhases, typeName, phaseName, profileOptions } = ctx;
  const forms = {
    trim: { conn: 'stop', to: 'click:face', end: 'near', gap: 0, fit: false },
    split: { how: 'start', x: 1000, n: 2, gap: 0, p: [0, 0, 0] },
    holes: { face: 'auto', from: 'start', x: 100, y: null, cols: 2, rows: 2, pitch: 80, gauge: 80, d: 22, l: 0, a: 0 },
    filter: { match: 'all', types: [], profile: '', material: '', phase: '', mark: '', min: '', max: '', locked: '', connected: '', camber: '', studs: '', mode: 'replace' },
  };
  const nameOf = (id) => { const m = ST.model.member(id); return m ? [ST.marks?.partMark.get(id) || m.name || id, m.profile].join(' ') : id; };
  const more = (r) => (r.skipped.length ? ' ' + tr('edit.done.skipped', { n: r.skipped.length, why: r.skipped[0].why }) : '') + ' ' + tr('xf.undo.hint');
  /** What became of camber and shear studs: never without a word. `kind`: the edit. */
  const beams = (r, kind) => {
    const c = r.camber || [], list = c.slice(0, 3).map((q) => (kind === 'trim' ? mm(q.was) : mm(q.was) + ' → ' + q.now.map(mm).join(' + '))).join('; ') + (c.length > 3 ? '; …' : '');
    return (c.length ? ' ' + tr('edit.done.camber.' + kind, { list, now: mm(c[0].now[0]) }) : '') + (r.studs ? ' ' + tr('edit.done.studs.lost', { n: r.studs }) : '') + (r.bare ? ' ' + tr('edit.done.studs.bare') : '');
  };
  const refs = (ids) => ids.map((id) => ({ kind: 'member', id }));
  /** One undo step on members; what a rack or platform made is asked about first. */
  function run(label, ids, fn) { return askDetach(askedGen(ST.model.state, ids)) ? edit(label, fn) : null; }

  // ---- "click the member" ----
  function awaitMember(ids, fn) {
    if (ST.tool !== 'select') setTool('select');
    ST.pickMember = { ids, fn };
    print(tr('edit.pick.member'));
  }
  function picked(ref) {
    const w = ST.pickMember;
    if (!w) return false;
    if (ref?.kind !== 'member') { print(tr('edit.pick.not-member')); return true; }
    if (w.ids.length === 1 && w.ids[0] === ref.id) { print(tr('edit.err.itself') + ' ' + tr('edit.pick.member')); return true; }
    ST.pickMember = null;
    w.fn(ref.id);
    return true;
  }
  function cancelPick() { if (!ST.pickMember) return false; ST.pickMember = null; print(tr('edit.pick.cancel')); return true; }

  // ---- what the forms do ----
  function trim(ids, target) {
    const f = forms.trim;
    const r = run(tr('edit.undo.trim'), ids, (tx) => trimMembers(tx, ids, target, { end: f.end, gap: f.gap, fit: f.fit, conn: f.conn }));
    if (!r) return;
    setSelection(refs(ids));
    print(tr('edit.done.trim', { n: r.done.length }) + (r.holes ? ' ' + tr('edit.done.trim.holes', { n: r.holes }) : '') + (r.loads ? ' ' + tr('edit.done.trim.loads', { n: r.loads }) : '') + (r.held ? ' ' + tr('edit.done.trim.held', { n: r.held }) : '') + (r.kept.length ? ' ' + tr('edit.done.trim.kept', { n: r.kept.length, id: r.kept[0] }) : '') + (r.dropped.length ? ' ' + tr('edit.done.trim.dropped', { n: r.dropped.length, list: r.dropped.join(', ') }) : '') + (r.preps ? ' ' + tr('edit.done.trim.preps', { n: r.preps }) : '') + beams(r, 'trim') + more(r));
  }
  function split(ids, how) {
    const r = run(tr('edit.undo.split'), ids, (tx) => splitMembers(tx, ids, how, { gap: forms.split.gap }));
    if (!r) return;
    setSelection(refs(r.pieces));
    print(tr('edit.done.split', { n: r.done.length, pieces: r.pieces.length }) + beams(r, 'split') + more(r));
  }
  const splitAt = (ids, p) => split(ids, { kind: 'point', p });
  function join() {
    const ids = selected().filter((r) => r.kind === 'member').map((r) => r.id);
    const r = run(tr('edit.undo.join'), ids, (tx) => joinMembers(tx, ids));
    if (!r) return;
    setSelection(refs([r.id]));
    const m = ST.model.member(r.id);
    print(tr('edit.done.join', { n: r.joined, len: mm(isRolled(m) ? lookOn(m).L : Math.hypot(...[0, 1, 2].map((i) => m.end[i] - m.start[i]))) }) + (r.splices ? ' ' + tr('edit.done.join.splices', { n: r.splices }) : '') + (r.back ? ' ' + tr('edit.done.join.back', { n: r.back }) : '') + beams(r, 'join') + ' ' + tr('xf.undo.hint'));
  }
  function holes(ids) {
    const f = forms.holes;
    const r = run(tr('edit.undo.holes'), ids, (tx) => addHoleArray(tx, ids, { ...f, slot: f.l > f.d ? { run: f.l - f.d, a: f.a } : null }));
    if (r) print(tr('edit.done.holes', { n: r.holes, members: r.done.length }) + (r.there ? ' ' + tr('edit.done.holes.there', { n: r.there }) : '') + more(r));
  }

  // ---- the forms ----
  const show = (els, on) => { for (const e of els) e.style.display = on ? '' : 'none'; };
  const num = (o, k, id, opt = {}) => numIn(o[k], (v) => { o[k] = v; }, { id: 'dc-ed-' + id, ...opt });
  /** A list with long choices, on a line of its own under its name. */
  const wide = (label, input) => { const els = field(label, input); for (const e of els) e.className = [e.className, 'span'].filter(Boolean).join(' '); return els; };
  const go = (text) => el('div', { className: ROW_START }, el('button', { type: 'submit', className: 'btn-line btn-sm-dc' }, text));
  const form = (name, title, kids, fn) => {
    const f = el('form', { className: 'dc-props', dataset: { [name]: '' } }, el('span', { className: 'span dc-sub2' }, title), ...kids);
    f.addEventListener('submit', (e) => { e.preventDefault(); if (commitBoxes(f, 'input[type="text"]')) fn(); });
    return f;
  };
  /** The levels and grid lines as targets, as the list's [value, text]. */
  const planes = () => { const s = ST.model.state; return [...s.levels.map((l) => ['level:' + l.name, tr('edit.to.level', { name: l.name, z: mm(l.z) })]), ...['x', 'y'].flatMap((a) => s.grids[a].map((g) => [a + ':' + g.label, tr('edit.to.grid', { label: g.label })])), ...straightLines(s).filter((l) => l.grid).map((l) => ['key:' + l.key, tr('edit.to.grid', { label: l.say })]), ...(s.workPlanes || []).map((p) => ['key:' + p.id, tr('wp.plane.named', { name: p.name })])]; };
  const planeTarget = (v) => { const k = v.slice(0, v.indexOf(':')), name = v.slice(k.length + 1); return k === 'level' ? { kind: 'level', name } : k === 'key' ? { kind: 'grid', key: name } : { kind: 'grid', axis: k, label: name }; };

  function trimForm(ids) {
    const o = forms.trim, last = ids.length > 1 ? ids[ids.length - 1] : null;
    const list = [['click:face', tr('edit.to.click-face')], ['click:line', tr('edit.to.click-line')],
      ...(last ? [['last:face', tr('edit.to.last-face', { name: nameOf(last) })], ['last:line', tr('edit.to.last-line', { name: nameOf(last) })]] : []), ...planes()];
    if (!list.some(([v]) => v === o.to)) o.to = 'click:face';
    const fit = el('input', { type: 'checkbox', id: 'dc-ed-fit', checked: o.fit }), fitEls = field(tr('edit.trim.fit'), fit);
    fit.addEventListener('change', () => { o.fit = fit.checked; });
    show(fitEls, !o.to.endsWith(':line'));   // a centerline has no slope to cut to
    return form('editTrim', tr('edit.trim.sub'), [
      ...wide(tr('edit.trim.to'), selectIn(list, o.to, (v) => { o.to = v; show(fitEls, !v.endsWith(':line')); }, { id: 'dc-ed-to' })),
      ...field(tr('edit.trim.end'), selectIn([['near', tr('edit.trim.end.near')], ['start', tr('edit.trim.end.start')], ['end', tr('edit.trim.end.end')]], o.end, (v) => { o.end = v; }, { id: 'dc-ed-end' })),
      ...field(tr('edit.trim.gap'), num(o, 'gap', 'gap', { min: 0, max: MAX_GAP })), ...fitEls, ...field(tr('edit.trim.with'), selectIn(['stop', 'keep', 'take'].map((v) => [v, tr('edit.trim.with.' + v)]), o.conn, (v) => { o.conn = v; }, { id: 'dc-ed-conn' })), el('p', { className: 'dc-note span' }, tr('edit.trim.conn')), go(tr('edit.trim.go'))], () => {
      const at = o.to.endsWith(':line') ? 'line' : 'face';
      if (o.to.startsWith('click:')) return awaitMember(ids, (id) => trim(ids, { kind: 'member', id, at }));
      return trim(ids, o.to.startsWith('last:') ? { kind: 'member', id: last, at } : planeTarget(o.to));
    });
  }
  function splitForm(ids) {
    const o = forms.split, last = ids.length > 1 ? ids[ids.length - 1] : null;
    const list = [['start', tr('edit.split.start')], ['end', tr('edit.split.end')], ['equal', tr('edit.split.equal')], ['click', tr('edit.split.click')], ...(last ? [['last', tr('edit.split.last', { name: nameOf(last) })]] : []),
      ['node', tr('edit.split.node')], ['point', tr('edit.split.point')], ...planes()];
    if (!list.some(([v]) => v === o.how)) o.how = 'start';
    const xEls = field(tr('edit.split.x'), num(o, 'x', 'x')), nEls = field(tr('edit.split.n'), num(o, 'n', 'n'));
    const pEls = [el('span', { className: 'k' }, tr('edit.split.point')), el('div', { className: 'dc-xyz' }, ...[0, 1, 2].map((k) => { const i = numIn(o.p[k], (v) => { o.p[k] = v; }, { id: 'dc-ed-p' + k }); i.setAttribute('aria-label', tr('edit.split.point.axis', { axis: 'xyz'[k] })); return i; }))];
    const fit = () => { show(xEls, o.how === 'start' || o.how === 'end'); show(nEls, o.how === 'equal'); show(pEls, o.how === 'point'); };
    fit();
    return form('editSplit', tr('edit.split.sub'), [
      ...wide(tr('edit.split.how'), selectIn(list, o.how, (v) => { o.how = v; fit(); }, { id: 'dc-ed-how' })), ...xEls, ...nEls, ...pEls,
      ...field(tr('edit.split.gap'), num(o, 'gap', 'sgap', { min: 0, max: MAX_GAP })), go(tr('edit.split.go'))], () => {
      if (o.how === 'click') return awaitMember(ids, (id) => split(ids, { kind: 'member', id }));
      if (o.how === 'node') return setTool('split');
      return split(ids, o.how === 'start' || o.how === 'end' ? { kind: 'distance', x: o.x, from: o.how } : o.how === 'equal' ? { kind: 'equal', n: o.n } : o.how === 'point' ? { kind: 'point', p: [...o.p] } : o.how === 'last' ? { kind: 'member', id: last } : planeTarget(o.how));
    });
  }
  function holesForm(ids) {
    const o = forms.holes, has = new Set(ids.flatMap((id) => holeFaces(getProfile(ST.model.member(id)?.profile, ST.model.state.profiles)) || []));
    const list = ['auto', ...['web', 'top', 'bottom', 'plate'].filter((f) => has.has(f))];
    if (!list.includes(o.face)) o.face = 'auto';
    // y null: the middle of the face, wherever that is on each member
    const prof = getProfile(ST.model.member(ids[0])?.profile, ST.model.state.profiles), mid = () => faceMiddle(prof, o.face);
    const yIn = numIn(o.y ?? mid(), (v) => { o.y = v === mid() ? null : v; }, { id: 'dc-ed-hy' }), yNote = el('p', { className: 'dc-note span', id: 'dc-ed-hy-z' });
    const yShow = () => { const z = prof?.kind === 'Z' && (o.face === 'top' || o.face === 'bottom'); yIn.value = String(o.y ?? mid()); yNote.textContent = z ? tr('edit.holes.y.z', { y: mid() }) : ''; show([yNote], z); };
    yShow();
    const xl = field(tr('edit.holes.x'), num(o, 'x', 'hx')), xName = () => { const l = xl[0]; l.textContent = tr(o.from === 'middle' ? 'edit.holes.x.mid' : 'edit.holes.x'); };
    xName();
    return form('editHoles', tr('edit.holes.sub'), [
      ...wide(tr('edit.holes.face'), selectIn(list.map((f) => [f, tr('edit.holes.face.' + f)]), o.face, (v) => { o.face = v; o.y = null; yIn.removeAttribute('aria-invalid'); yShow(); }, { id: 'dc-ed-face' })),
      ...field(tr('edit.holes.from'), selectIn(['start', 'end', 'middle'].map((f) => [f, tr('edit.holes.from.' + f)]), o.from, (v) => { o.from = v; xName(); }, { id: 'dc-ed-from' })), ...xl,
      ...field(tr('edit.holes.cols'), num(o, 'cols', 'cols', { min: 1 })), ...field(tr('edit.holes.pitch'), num(o, 'pitch', 'pitch', { min: 0 })),
      ...field(tr('edit.holes.rows'), num(o, 'rows', 'rows', { min: 1 })), ...field(tr('edit.holes.gauge'), num(o, 'gauge', 'gauge', { min: 0 })), ...field(tr('edit.holes.y'), yIn), yNote,
      ...field(tr('app.holes.d'), num(o, 'd', 'd', { min: 1, max: 200 })), ...field(tr('app.holes.l'), num(o, 'l', 'len', { min: 0 })),
      ...field(tr('app.holes.a'), selectIn([['0', tr('app.holes.a.along')], ['90', tr('app.holes.a.across')]], String(o.a), (v) => { o.a = Number(v); }, { id: 'dc-ed-a' })),
      go(tr('edit.holes.go'))], () => holes(ids));
  }
  /** Another profile for several members at once; one member has it in its own properties. */
  function profileForm(ids) {
    const list = ids.map((id) => ST.model.member(id)).filter(takesProfile); if (list.length < (selected().length > 1 ? 1 : 2)) return [];
    let to = list[0].profile;
    return [form('editProfile', tr('page.edit.profile'), [...wide(tr('app.f.profile'), selectIn(profileOptions(), to, (v) => { to = v; }, { id: 'dc-ed-profile' })), go(tr('edit.profile.go', { n: list.length }))], () => {
      const n = run(tr('app.undo.profile'), list.map((m) => m.id), (tx) => { const change = list.filter((m) => m.profile !== to); for (const m of change) { if (m.gen) tx.detachMember(m.id); tx.updateMember(m.id, { profile: to }); } return change.length; });
      if (n !== null) print(tr('edit.profile.done', { n, profile: to }) + ' ' + tr('xf.undo.hint'));
    })];
  }
  function editBlock(list) {
    const ids = list.filter((r) => r.kind === 'member').map((r) => r.id);
    if (!ids.length || (ids.length === 1 && ST.model.state.members.find((m) => m.id === ids[0])?.shell)) return [];   // a plate rolled, conical or twisted: its form has its sizes
    return [el('div', { className: 'dc-block', dataset: { editMembers: '' } }, el('p', { className: 'dc-sub' }, tr('edit.title')), ...profileForm(ids), trimForm(ids), splitForm(ids),
      ...(ids.length > 1 ? [form('editJoin', tr('edit.join.sub'), [el('p', { className: 'dc-note span' }, tr('edit.join.how')), go(tr('edit.join.go'))], join)] : []),
      holesForm(ids), el('p', { className: 'dc-note' }, tr('edit.note')))];
  }
  /** Edit › More: the form for it in the Properties panel, ready to type in. `which`: trim, split, holes, profile, or one of xf-ui.js: rotate, mirror, array. */
  function focusForm(which) {
    if (ST.tool !== 'select') setTool('select');
    if (which === 'profile') { const own = root.querySelector('#dc-member-profile'); if (own) { for (let d = own.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true; own.scrollIntoView?.({ block: 'center' }); own.focus(); return undefined; } }
    const f = root.querySelector('[data-edit-' + which + '], [data-xf-' + which + ']');
    if (!f) return print(tr('edit.err.none'));
    for (let d = f.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true;
    f.scrollIntoView?.({ block: 'nearest' });
    f.querySelector('select, input')?.focus();
  }

  // ---- Select by properties ----
  function openFilter() {
    if (ST.tool !== 'select') setTool('select');
    ST.lastFocus = document.activeElement;
    const o = forms.filter, s = ST.model.state, count = el('p', { className: 'dc-note', dataset: { filterCount: '' }, 'aria-live': 'polite' });
    if (o.phase && !s.phases.some((p) => String(p.n) === o.phase)) o.phase = '';
    const text = (k, names) => {
      const i = el('input', { type: 'text', className: 'dc-input', id: 'dc-fl-' + k, value: o[k], maxLength: 400, autocomplete: 'off', spellcheck: false, dataset: { filter: k } });
      const lst = names && el('datalist', { id: 'dc-fl-' + k + '-l' }, ...names.map((n) => el('option', { value: n })));
      if (lst) i.setAttribute('list', lst.id);
      i.addEventListener('input', () => { o[k] = i.value; update(); });
      return el('span', {}, i, ...(lst ? [lst] : []));
    };
    const lengthBox = (k) => { const i = numIn(0, (v) => { o[k] = v; update(); }, { id: 'dc-fl-' + k, min: 0 }); i.value = o[k]; i.dataset.filter = k; i.addEventListener('change', (e) => { if (!i.value.trim()) { e.stopImmediatePropagation(); i.removeAttribute('aria-invalid'); o[k] = ''; update(); } }, true); return i; };
    const pick = (k, list) => { const x = selectIn(list, o[k], (v) => { o[k] = v; update(); }, { id: 'dc-fl-' + k }); x.dataset.filter = k; return x; };
    const either = [['', tr('filter.either')], ['yes', tr('filter.yes')], ['no', tr('filter.no')]];
    const types = el('span', { className: ROW_START }, ...MEMBER_TYPES.map((k) => {
      const c = el('input', { type: 'checkbox', checked: o.types.includes(k), dataset: { filterType: k } });
      c.addEventListener('change', () => { o.types = c.checked ? [...o.types, k] : o.types.filter((x) => x !== k); update(); });
      return el('label', {}, c, ' ', typeName(k));
    }));
    const used = (k) => [...new Set(s.members.map((m) => m[k]))].sort();
    const body = el('form', { className: 'dc-props dlg-body-cc', id: 'dc-fl-form' },
      ...field(tr('filter.match'), pick('match', [['all', tr('filter.match.all')], ['any', tr('filter.match.any')]])),
      el('span', { className: 'k' }, tr('filter.type')), types,
      ...field(tr('filter.profile'), text('profile', used('profile'))), ...field(tr('filter.material'), text('material', used('material'))),
      ...field(tr('filter.phase'), pick('phase', [['', tr('filter.either')], ...s.phases.map((p) => [String(p.n), phaseName(p.n)])])),
      ...field(tr('filter.mark'), text('mark')), ...field(tr('filter.min'), lengthBox('min')), ...field(tr('filter.max'), lengthBox('max')),
      ...field(tr('filter.locked'), pick('locked', either)), ...field(tr('filter.connected'), pick('connected', either)),
      ...field(tr('filter.camber'), pick('camber', either)), ...field(tr('filter.studs'), pick('studs', either)),
      ...field(tr('filter.mode'), pick('mode', MODES.map((k) => [k, tr('filter.mode.' + k)]))),
      el('p', { className: 'dc-note span' }, tr('filter.note')), count);
    const yes = el('button', { type: 'submit', className: 'btn-plot btn-sm-dc', dataset: { filterGo: '' } }, tr('filter.go'));
    yes.setAttribute('form', 'dc-fl-form');
    const dlg = el('dialog', { className: 'dc-dialog dc-ask', 'aria-labelledby': 'dc-fl-h', dataset: { filterDlg: '' } }, el('div', { className: 'dc-dlg' },
      el('div', { className: 'dc-dlg-head dlg-head-cc' }, el('h2', { className: 'dc-h', id: 'dc-fl-h' }, tr('filter.title')),
        el('button', { type: 'button', className: 'dc-x', 'aria-label': tr('mitre.dlg.close'), onclick: () => dlg.close() }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))),
      body, el('div', { className: 'dc-dlg-foot dlg-foot-cc' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', onclick: () => dlg.close() }, tr('mitre.dlg.cancel')), yes)));
    const yn = (v) => (v === '' ? undefined : v === 'yes');
    const find = () => (o.min !== '' && o.max !== '' && o.max < o.min ? 'range' : filterMembers(ST.model.state, { match: o.match, types: o.types, profile: o.profile, material: o.material, phases: o.phase ? [Number(o.phase)] : [], mark: o.mark, min: o.min, max: o.max, locked: yn(o.locked), connected: yn(o.connected), camber: yn(o.camber), studs: yn(o.studs) },
      { built: ST.built, marks: ST.marks, hidden: hiddenPhases, off: ST.hidden.off }));
    function update() { const got = find(); count.textContent = got === 'range' ? tr('filter.range') : got ? tr('filter.count', { n: got.length }) + (hiddenPhases.size && !o.phase ? ' ' + tr('phase.all.note') : '') + (ST.hidden.size ? ' ' + tr('app.hide.leftout') : '') : tr('filter.empty'); yes.disabled = !got || got === 'range'; }
    body.addEventListener('submit', (e) => {
      e.preventDefault();
      for (const k of ['min', 'max']) { const i = body.querySelector('#dc-fl-' + k); i.dispatchEvent(new Event('change')); if (i.getAttribute('aria-invalid') === 'true') { i.focus(); return; } }
      const got = find();
      if (!got || got === 'range') return;
      dlg.close();
      if (!got.length) { print(tr('filter.none')); return; }
      setSelection(combine(selected(), got, o.mode));
      print(tr('filter.done', { n: got.length, total: selected().length }));
    });
    dlg.addEventListener('close', () => { dlg.remove(); restoreFocus(); });
    root.append(dlg);
    update();
    dlg.showModal();
    body.querySelector('select')?.focus();
  }

  return { editBlock, focusForm, join, splitAt, openFilter, picked, cancelPick, awaitMember };
}
