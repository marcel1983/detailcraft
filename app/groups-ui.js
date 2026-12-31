/* SPDX-License-Identifier: Apache-2.0 */
/**
 * groups-ui.js — the named groups (groups.js) on the page: what a click takes, the block in the properties panel, the list in the left panel, the commands.
 *
 *   mountGroups(ctx) → { click, toggle, whole, block, list, act, bar, pick, rows }
 *     click(ref, alt)   → the refs a click on a piece selects: all of its group; one piece of it when the group is selected already, when a piece of it is, or with Alt
 *     toggle(ref, alt)  → the selection with that piece's group added or taken away (Shift + click, a long press); inside a group, or with Alt, only the piece
 *     whole(refs)       → the refs with the rest of their groups (a selection window)
 *     block(refs)       → what the properties panel says on top of what is selected          list()  draws the list in the left panel
 *     act(a)            → 'group', 'ungroup', 'group-add', 'group-take'                         bar(set) which of them can be used now (detailcraft.js renderBar)
 *     told(refs)        what the status line says of a selection made in a list                 pick(id)  selects a group by its id (the lists)                                    rows()  → [{ id, name, n, on }] for the Explorer
 * What is hidden is never selected: it is said how many pieces are, with a button that shows them. Only a click in the view takes a whole group; a piece picked in a list is that piece.
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { refPhases } from './model.js';
import { PIECES, groupsOf, createGroup, renameGroup, addToGroup, takeFromGroup, dissolveGroup, GROUP_NAME } from './groups.js';

const keyOf = (r) => r.kind + ':' + r.id, icon = (n) => el('i', { className: 'bi bi-' + n, 'aria-hidden': 'true' });

export function mountGroups({ ST, root, box, print, edit, act: run, selected, setSelection, setTool, hiddenPhases, showPieces, field, describe }) {
  let seen = null, wide = null;   // the groups of the model as it is now, and the group a person went into
  function now() {
    if (seen?.model !== ST.model || seen.state !== ST.model.state || seen.v !== ST.model.version) { const list = groupsOf(ST.model.state), by = new Map(); for (const g of list) for (const r of g.refs) by.set(keyOf(r), g); seen = { model: ST.model, state: ST.model.state, v: ST.model.version, list, by }; }
    return seen;
  }
  /** Is a piece in sight? Asked for many at once: the phases are looked up one time. */
  function sight() { const phase = hiddenPhases.size ? refPhases(ST.model.state) : null; return (r) => !ST.hidden.has(keyOf(r)) && !(phase && hiddenPhases.has(phase(r))); }
  const shownOf = (g) => g.refs.filter(sight()), pieces = (refs) => refs.filter((r) => PIECES.includes(r.kind)), groupOf = (r) => (r ? now().by.get(keyOf(r)) : null) || null;
  const isSet = (a, b) => a.length === b.length && (() => { const k = new Set(b.map(keyOf)); return a.every((r) => k.has(keyOf(r))); })();
  /** What the selection is, as groups see it: whole (the group that is selected, as far as it is in sight), of (the groups its pieces are of), loose (its pieces of no group), in (its pieces of one).
   *  A bar placed by hand that is in no group and comes selected with its element, as after a copy, does not keep that element's group from being whole. */
  function read(refs) {
    const own = pieces(refs), of = [...new Set(own.map(groupOf).filter(Boolean))], loose = own.filter((r) => !groupOf(r)), inside = own.filter(groupOf), hosts = loose.length && of.length === 1 && loose.every((r) => r.kind === 'rchand') ? new Set(inside.filter((r) => r.kind === 'rc').map((r) => r.id)) : null;
    const follow = !loose.length || (hosts?.size && loose.every((r) => hosts.has(ST.model.state.rc?.placed?.find((b) => b.id === r.id)?.host))), whole = of.length === 1 && follow && isSet(inside, shownOf(of[0])) ? of[0] : null;
    return { own, of, loose, whole, in: inside };
  }

  function click(ref, alt = false) {
    const g = groupOf(ref); if (!g || alt) { wide = null; return ref ? [ref] : []; }
    const shown = shownOf(g), cur = pieces(selected());
    if (shown.length < 2 || read(cur).whole === g || (cur.length === 1 && groupOf(cur[0]) === g)) { wide = g.id; return [ref]; }
    wide = null; return shown;
  }
  function toggle(ref, alt = false) {
    const cur = selected(), g = groupOf(ref), has = new Set(cur.map(keyOf)), one = [ref];
    const inside = g && wide === g.id && cur.length && pieces(cur).every((r) => groupOf(r) === g), what = !g || alt || inside ? one : shownOf(g), key = new Set(what.map(keyOf));
    return what.every((r) => has.has(keyOf(r))) ? cur.filter((r) => !key.has(keyOf(r))) : [...cur, ...what.filter((r) => !has.has(keyOf(r)))];
  }
  function whole(refs) {
    const q = now(); if (!q.list.length) return refs; const show = sight(), out = new Map(refs.map((r) => [keyOf(r), r]));
    for (const g of new Set(refs.map(groupOf).filter(Boolean))) for (const r of g.refs) if (!out.has(keyOf(r)) && show(r)) out.set(keyOf(r), r);
    return [...out.values()];
  }
  /** What the status bar says of a selection that is a group, or null. */
  function say(refs) { const q = read(refs), g = q.whole; if (!g) return null; const n = q.in.length, off = g.refs.length - n; return tr('grp.made', { name: g.name, n }) + (off > 0 ? ' ' + tr('grp.hidden', { n: off }) : ''); }

  const told = (refs) => say(refs) || (refs.length === 1 ? describe(refs[0]) : refs.length ? tr('app.sel.many', { n: refs.length }) : '');

  function pick(id) {
    const g = now().list.find((x) => x.id === id); if (!g) return false;
    if (ST.tool !== 'select') setTool('select');
    wide = null; let shown = shownOf(g), said = '';
    if (!shown.length) { showPieces(g.refs, true); shown = shownOf(g); said = tr('grp.unhidden', { name: g.name }) + ' '; }
    setSelection(shown); print(said + (say(selected()) || tr('grp.made', { name: g.name, n: shown.length }))); return true;
  }
  function showAll(g) { showPieces(g.refs, true); wide = null; setSelection(g.refs); print(say(g.refs)); }

  /** A field of the block, brought into sight. On a phone the properties are a sheet: open: it is opened, else a field in a closed one is left alone. */
  function reach(id, open) {
    const f = root.querySelector('#' + id) || document.getElementById(id); if (!f) return null;
    if (window.ccShellPhone?.on?.()) { const side = f.closest('[data-sheet-side]')?.getAttribute('data-sheet-side'); if (open && side) window.ccShellPhone.open(side); else if (!open) { const r = f.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return null; } }
    for (let d = f.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true;
    f.scrollIntoView?.({ block: 'nearest' }); f.focus(); return f;
  }

  // ---- the commands ----
  const movedText = (r) => (r.moved ? ' ' + tr('grp.moved', { n: r.moved, name: r.name }) : '');
  function create() {
    if (ST.tool !== 'select') { const had = selected(); setTool('select'); if (had.length) setSelection(had); }
    const q = read(selected());
    if (q.whole && q.whole.refs.length === q.in.length) { print(tr('grp.err.same', { name: q.whole.name })); return; }
    if (q.own.length < 2) { print(tr('grp.err.empty')); return; }
    const r = edit(tr('grp.undo.create'), (tx) => createGroup(tx, q.own)); if (!r) return;
    wide = null; setSelection(q.own); print(tr('grp.made', { name: r.name, n: r.n }) + movedText(r));
    const name = reach('dc-grp-name', false); if (name) name.select();   // it has a name already; typing gives it another
  }
  function dissolve(groups = read(selected()).of) {
    if (!groups.length) { print(tr('app.bar.why', { title: tr('grp.dissolve'), why: tr('grp.why.in') })); return; }
    const names = groups.map((g) => g.name), had = selected();
    if (edit(tr('grp.undo.dissolve'), (tx) => { for (const g of groups) dissolveGroup(tx, g.id); return true; })) { wide = null; setSelection(had); print(tr('grp.dissolved', { name: names.join(', ') })); }
  }
  function add(id, refs) {
    const r = edit(tr('grp.undo.change'), (tx) => addToGroup(tx, id, refs)); if (!r) return;
    const g = now().list.find((x) => x.id === id); wide = null; if (g) setSelection(shownOf(g)); print(tr('grp.added', { n: r.n, name: r.name }) + movedText(r));
  }
  function take(refs = read(selected()).in) {
    if (!refs.length) { print(tr('app.bar.why', { title: tr('grp.take'), why: tr('grp.why.in') })); return; }
    const had = selected(), n = edit(tr('grp.undo.change'), (tx) => takeFromGroup(tx, refs)); if (n === null) return;
    wide = null; setSelection(had); print(tr('grp.taken', { n: refs.length }));
  }
  function act(a) {
    if (a === 'group') return create();
    if (a === 'ungroup') return dissolve();
    if (a === 'group-take') return take();
    if (a === 'group-add') { const q = read(selected()); if (q.of.length === 1 && q.loose.length) return add(q.of[0].id, q.loose);   // the group is among what is selected
      if (!q.loose.length || !now().list.length) { print(tr('app.bar.why', { title: tr('grp.add'), why: tr('grp.why.add') })); return; }
      reach('dc-grp-to', true); print(tr('grp.add.which')); }
  }
  function bar(set) {
    const q = read(selected()), some = now().list.length > 0, all = q.whole && q.whole.refs.length === q.in.length;
    set('group', q.own.length > 1 && !all, tr('grp.create.title'), tr(all ? 'grp.why.same' : 'grp.why.two'));
    set('ungroup', q.of.length > 0, tr('grp.dissolve.title'), tr('grp.why.in'));
    set('group-add', some && q.loose.length > 0, tr('grp.add.title'), tr('grp.why.add'));
    set('group-take', q.in.length > 0, tr('grp.take.title'), tr('grp.why.in'));
  }

  // ---- the block in the properties panel ----
  const button = (a, text, title, fn) => el('button', { type: 'button', className: 'btn-line btn-sm-dc', title, dataset: { grp: a }, onclick: fn }, text);
  function nameBox(g) {
    const i = el('input', { type: 'text', className: 'dc-input', id: 'dc-grp-name', value: g.name, maxLength: GROUP_NAME, autocomplete: 'off', dataset: { grpName: g.id } });
    i.addEventListener('change', () => { if (i.value.trim() === g.name) { i.value = g.name; return; } const r = edit(tr('grp.undo.rename'), (tx) => renameGroup(tx, g.id, i.value)); if (r) print(tr('grp.renamed', { name: r })); else i.value = g.name; });
    i.addEventListener('keydown', (e) => { if (e.key === 'Enter') i.blur(); if (e.key === 'Escape') { i.value = g.name; i.blur(); e.stopPropagation(); } });
    return i;
  }
  function choice(q) {
    const s = el('select', { className: 'dc-select', id: 'dc-grp-to', dataset: { grpTo: '' } }, el('option', { value: '' }, tr('grp.add.which')), ...now().list.map((g) => el('option', { value: g.id }, g.name)));
    s.addEventListener('change', () => { if (s.value) add(s.value, q.loose); }); return s;
  }
  function block(refs) {
    const q = read(refs), any = now().list.length > 0; if (!q.own.length || (!q.of.length && !any && q.own.length < 2)) return [];
    const row = (...x) => el('div', { className: 'dc-row start' }, ...x), out = el('section', { className: 'dc-grp', dataset: { groupBlock: '' }, 'aria-label': tr('grp.title') });
    if (q.whole) {
      const g = q.whole, off = g.refs.length - q.in.length;
      out.append(el('div', { className: 'dc-props' }, ...field(tr('grp.name'), nameBox(g))), el('p', { className: 'dc-note' }, tr('grp.count', { n: g.refs.length }) + '. ' + (q.in.length > 1 ? tr('grp.one.hint') : '')));
      if (off) out.append(el('p', { className: 'dc-note', dataset: { grpHidden: String(off) } }, tr('grp.hidden', { n: off })), row(button('show', tr('grp.show'), tr('grp.show'), () => showAll(g))));
      out.append(row(...(off ? [button('take', tr('grp.take'), tr('grp.take.title'), () => take(q.in))] : []), button('dissolve', tr('grp.dissolve'), tr('grp.dissolve.title'), () => dissolve([g]))));
    } else {
      if (q.of.length) out.append(el('p', { className: 'dc-note', dataset: { grpIn: '' } }, q.of.slice(0, 6).map((g) => tr('grp.in', { name: g.name })).join(' · ') + (q.of.length > 6 ? ' …' : '')));
      const b = []; if (q.of.length === 1 && !q.loose.length) b.push(button('whole', tr('grp.whole'), tr('grp.whole'), () => pick(q.of[0].id)));
      if (q.of.length === 1 && q.loose.length) b.push(button('add', tr('grp.add'), tr('grp.add.title'), () => add(q.of[0].id, q.loose)));
      if (q.own.length > 1) b.push(button('create', tr('grp.create'), tr('grp.create.title'), create));
      if (q.in.length) b.push(button('take', tr('grp.take'), tr('grp.take.title'), () => take(q.in)));
      if (b.length) out.append(row(...b));
      if (any && q.loose.length && q.of.length !== 1) out.append(el('div', { className: 'dc-props' }, ...field(tr('grp.add'), choice(q))));
    }
    return [out];
  }

  // ---- the list in the left panel ----
  function rows() { const q = read(selected()); return now().list.map((g) => ({ id: g.id, name: g.name, n: g.refs.length, on: q.whole === g })); }
  function list() {
    if (!box) return; const L = now().list, held = box.ownerDocument.activeElement, at = box.contains(held) ? held.dataset : null, back = at && [at.grpRow, at.grpId], show = L.length ? sight() : null, on = read(selected()).whole;
    const small = (kind, g, i, fn) => el('button', { type: 'button', className: 'shell-x', title: tr('grp.row.' + kind, { name: g.name }), 'aria-label': tr('grp.row.' + kind, { name: g.name }), dataset: { grpRow: kind, grpId: g.id }, onclick: fn }, icon(i));
    box.replaceChildren(...(L.length ? [el('ul', { className: 'dc-groups' }, ...L.map((g) => {
      const n = g.refs.filter(show).length, tick = el('input', { type: 'checkbox', checked: n > 0, 'aria-label': tr('grp.row.show', { name: g.name }), title: tr('grp.row.show', { name: g.name }), dataset: { grpRow: 'show', grpId: g.id } }); tick.indeterminate = n > 0 && n < g.refs.length;
      tick.addEventListener('change', () => { const to = n < g.refs.length && (n === 0 || tick.checked); showPieces(g.refs, to); print(tr(to ? 'grp.row.shown' : 'grp.row.hid', { name: g.name })); });
      return el('li', { className: n ? '' : 'is-hidden' }, tick, el('button', { type: 'button', className: 'dc-linkbtn', 'aria-current': String(on === g), title: tr('grp.row.select', { name: g.name }), dataset: { grpRow: 'select', grpId: g.id }, onclick: () => pick(g.id) }, g.name), el('span', { className: 'dc-muted', role: 'img', title: tr('grp.count', { n: g.refs.length }), 'aria-label': tr('grp.count', { n: g.refs.length }) }, String(g.refs.length)), small('zoom', g, 'zoom-in', () => { if (pick(g.id)) run('show-selection'); }), small('dissolve', g, 'x-lg', () => dissolve([g])));
    }))] : [el('p', { className: 'dc-note' }, tr('grp.none'))]), el('p', { className: 'dc-note' }, tr('grp.what')));
    if (back?.[0]) [...box.querySelectorAll('[data-grp-row]')].find((e) => e.dataset.grpRow === back[0] && e.dataset.grpId === back[1])?.focus({ preventScroll: true });
  }
  return { click, toggle, whole, say, told, block, list, act, bar, pick, rows };
}
