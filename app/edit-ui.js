/* SPDX-License-Identifier: Apache-2.0 */
/**
 * edit-ui.js — the page's side of edit-members.js and select-filter.js: the "Trim, split, join, holes" part of the Properties panel, for one or
 * several selected members, and the Select by properties dialog (Edit › More).
 *
 * mountEdit(ctx) is called once by start() → { editBlock(refs) (the forms), focusForm('trim' | 'split' | 'holes') (from the Edit menu), join(),
 *   splitAt(ids, p) (a grid point was clicked with the split tool), openFilter(), picked(ref) → true when a click was the answer to "Click the member",
 *   cancelPick() → true when one was awaited, awaitMember(ids, fn) → fn(id) of the member clicked next,
 *   concreteBlock(refs) (Split for concrete columns, when no member is selected with them), splitMarks() → what the view draws over the members while pieces of a given length are being chosen, or null }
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
import { trimMembers, splitMembers, splitPreview, joinMembers, addHoleArray, askedGen, faceMiddle, MAX_GAP, MIN_PIECE, MAX_SPLIT } from './edit-members.js';
import { piecesSaid } from './split-lengths.js';
import { columnCuts, columnPreview, LEAST } from './rc-cut.js';   // concrete columns
import { readNum } from './numtext.js';
import { filterMembers, combine, MODES } from './select-filter.js';

/** Whether another profile can be given to a member together with others. */
export const takesProfile = (m) => !!m && m.type !== 'plate' && !m.builtup && !m.joist;

export function mountEdit(ctx) {
  const { ST, print, edit, setTool, setSelection, selected, field, numIn, selectIn, ROW_START, mm, root, restoreFocus, hiddenPhases, typeName, phaseName, profileOptions } = ctx;
  const forms = {
    trim: { conn: 'stop', to: 'click:face', end: 'near', gap: 0, fit: false },
    split: { how: 'start', x: 1000, n: 2, gap: 0, p: [0, 0, 0], len: 6000, rest: 'end' },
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

  // ---- pieces of a given length: members and concrete columns ----
  const SHOWN = 12, MARKED = 20, LOOKED = 200;   // lines in the panel · with Start and End in the view · looked at before the click: past these the panel says so
  const tenth = (v) => String(Math.round(v * 10) / 10);
  const rcOf = (id) => ST.model.state.rc?.elements.find((x) => x.id === id);
  const concrete = (list) => list.filter((r) => r.kind === 'rc' && ['column', 'beam'].includes(rcOf(r.id)?.kind)).map((r) => r.id);
  const sayName = (id) => (rcOf(id) ? ST.rcb?.labels.get(id) || id : nameOf(id));
  /** Those that were left, each by its name and with its reason: never "the first one" alone. */
  function leftSaid(skipped, name) {
    if (!skipped.length) return '';
    return tr('edit.done.split.left', { list: skipped.slice(0, 3).map((q) => name(q.id) + ': ' + q.why.replace(/\.$/, '')).join('; ') }) + (skipped.length > 3 ? ' ' + tr('edit.split.every.more', { n: skipped.length - 3 }) : '');
  }
  const lapSaid = (lap, need) => (lap ? tr(need ? 'edit.split.rc.lap-short' : 'edit.split.rc.lap', { mm: tenth(lap), need: tenth(need || 0) }) : '');
  function splitEvery(ids, cols, how, gap) {
    // the numbering changes with the split: each is said by the name it had in the form, with the one it has now
    const names = new Map([...ST.model.state.members.map((m) => m.id), ...cols].map((id) => [id, sayName(id)])), named = (id) => { const was = names.get(id), now = sayName(id); return was && was !== now ? tr('edit.split.every.renamed', { name: was, now }) : now; };
    const r = run(tr('edit.undo.split'), ids, (tx) => {
      const out = { done: [], pieces: [], skipped: [], studs: 0, camber: [], made: [], lap: 0, need: 0 };
      if (ids.length) try { Object.assign(out, splitMembers(tx, ids, how, { gap })); } catch (e) { if (!e.skipped) throw e; out.skipped = e.skipped; }   // none of the members: a column may still be
      for (const id of cols) {
        let c; try { c = columnCuts(tx.s, id, { ...how, gap }); } catch (e) { out.skipped.push({ id, why: e.message }); continue; }
        out.made.push(...tx.splitColumn(id, c.zs).ids); out.done.push(id); if (c.need > out.need || (!out.need && c.lap > out.lap)) { out.lap = c.lap; out.need = c.need; }   // the one that is most too short, if any is
      }
      if (!out.done.length) throw new Error(out.skipped.length > 1 ? leftSaid(out.skipped, named) : out.skipped[0]?.why || tr('edit.err.none'));
      return out;
    });
    if (!r) return;
    setSelection([...refs(r.pieces), ...r.made.map((id) => ({ kind: 'rc', id }))]);
    const said = tr('edit.done.split', { n: r.done.length, pieces: r.pieces.length + r.made.length }) + beams(r, 'split'), lap = lapSaid(r.lap, r.need);
    touched = ''; result = { key: selKey(), said: [said, lap].filter(Boolean).join(' '), left: r.skipped.map((q) => tr('edit.split.every.no', { name: named(q.id), why: q.why })) }; live?.look?.();
    print([said, leftSaid(r.skipped, named), lap, tr('xf.undo.hint')].filter(Boolean).join(' '));
  }
  let live = null, touched = '', result = null;   // the form on the page, and the selection it was used with: selecting something is not yet asking for marks. result: what the last split made, said in the form until it is used again (on a phone the panel covers the status line)
  const selKey = () => selected().map((r) => r.kind + ':' + r.id).join(' ');
  const redraw = () => ST.view?.drawOverlay();
  /** For the view, each time it draws: Start and End at the two ends of each member, and a mark at each cut. */
  function splitMarks() {
    if (result && result.key !== selKey()) result = null;
    if (!live?.rows || !live.form.isConnected || !live.every() || ST.tool !== 'select' || touched !== selKey()) return null;
    const rows = live.rows.filter((q) => q.start), out = (p, q) => { const d = p.map((v, i) => v - q[i]), l = Math.hypot(...d) || 1; return d.map((v) => v / l); };   // out: away from the member, where its name stands
    return { at: rows.flatMap((q) => [{ text: tr('app.member.start'), p: q.start, out: out(q.start, q.end) }, { text: tr('app.member.end'), p: q.end, out: out(q.end, q.start) }]), lines: rows.flatMap((q) => q.rings.flat(2)) };
  }
  if (ST.view) ST.view.splitMarks = splitMarks;
  /** The boxes of "every given length", and under them what each member would become: { els, later(), bind(form, button, every) }. */
  function everyPart(ids, cols) {
    const o = forms.split, box = el('div', { className: 'dc-note span', dataset: { splitPreview: '' }, 'aria-live': 'polite' }), count = ids.length + cols.length;
    const lenIn = num(o, 'len', 'len', { min: ids.length ? MIN_PIECE : LEAST }), notes = [tr(ids.length ? 'edit.split.every.note' : 'edit.split.rc.note'), ...(ids.length && cols.length ? [tr('edit.split.rc.note')] : []), ...(ids.some((id) => ST.model.member(id)?.builtup) ? [tr('edit.split.every.taper')] : []), ...(count > MARKED && count <= LOOKED ? [tr('edit.split.every.marks', { max: MARKED })] : [])];
    const els = [...field(tr('edit.split.every.len'), lenIn), ...field(tr('edit.split.every.rest'), selectIn(['end', 'start', 'both'].map((v) => [v, tr((ids.length ? 'edit.split.every.rest.' : 'edit.split.rc.rest.') + v)]), o.rest, (v) => { o.rest = v; later(); }, { id: 'dc-ed-rest' }))];
    let mine = null, go_ = null, gapIn = null, timer = 0;
    /** What stands in a box while it is typed in; null when it is not a number it takes. It is kept only by the box's own change. */
    const typedIn = (i, lo, hi = Infinity) => { const r = i.value.trim() ? readNum(i.value) : null; return r?.ok && r.value >= lo && r.value <= hi ? r.value : null; };
    function look() {
      if (!mine.form.isConnected || !mine.every()) return;
      const row = (text, id = '', cls = '') => { const n = el('div', { className: cls, dataset: id ? { splitLine: id } : {} }, text); n.style.marginTop = '.35rem'; return n; };
      mine.plain = [];
      if (result?.key === selKey()) { mine.rows = null; box.replaceChildren(row(result.said), ...result.left.slice(0, SHOWN).map((s) => row(s, '', 'dc-warn')), ...(result.left.length > SHOWN ? [row(tr('edit.split.every.more', { n: result.left.length - SHOWN }))] : [])); go_.disabled = true; redraw(); return; }   // the pieces it made cannot be cut again with the same length
      const len = typedIn(lenIn, ids.length ? MIN_PIECE : LEAST), gap = gapIn ? typedIn(gapIn, 0, MAX_GAP) : 0; mine.rows = null;
      if (len === null || gap === null) { box.replaceChildren(); redraw(); return; }
      if (count > LOOKED) { box.replaceChildren(tr('edit.split.every.lots', { n: count })); return; }
      const how = { kind: 'every', len, rest: o.rest }; let rows;
      try { rows = [...(ids.length ? splitPreview(ST.model.state, ids, how, { gap }) : []), ...cols.map((id) => columnPreview(ST.model.state, id, { ...how, gap }))]; } catch (e) { box.replaceChildren(e.message); redraw(); return; }
      const good = rows.filter((q) => !q.why), left = rows.filter((q) => q.why), show_ = rows.length > SHOWN ? [...left, ...good].slice(0, SHOWN) : rows;   // when not all have a line, those that would be left come first
      const asked = rows.reduce((n, q) => n + (q.count || 0), 0), over = asked > MAX_SPLIT;   // as the click counts them
      const line = (q) => (q.why ? tr('edit.split.every.no', { name: sayName(q.id), why: q.why }) : [tr('edit.split.every.line', { name: sayName(q.id), total: tenth(q.total), pieces: piecesSaid(q.lengths, tenth) }), q.short && tr(q.rc ? 'edit.split.rc.short' : 'edit.split.every.short', { len: tenth(q.short) }), lapSaid(q.lap, q.need)].filter(Boolean).join(' '));
      const lineOf = (q) => { const calm = q.long && touched !== selKey(), n = row(line(q), q.id, q.why && !calm ? 'dc-warn' : ''); if (calm) mine.plain.push(n); return n; };   // one that is only short enough already is no trouble while the form is not in use
      box.replaceChildren(...(over ? [row(tr('edit.err.split-total', { n: asked, max: MAX_SPLIT }), '', 'dc-warn')] : good.length ? [row(tr('edit.split.every.total', { n: good.reduce((n, q) => n + q.lengths.length, 0) }))] : []), ...show_.map(lineOf), ...(rows.length > show_.length ? [row(tr('edit.split.every.more', { n: rows.length - show_.length }))] : []));
      go_.disabled = !good.length || over;
      if (count <= MARKED) mine.rows = rows;
      redraw();
    }
    /** A moment after the last key: with a gusset near, looking at a member makes the whole model once. */
    function later() { clearTimeout(timer); if (go_) go_.disabled = false; timer = setTimeout(look, 200); }
    lenIn.addEventListener('input', later);
    return { els, later, below: [...notes.map((s) => el('p', { className: 'dc-note span' }, s)), box],
      bind(form_, every, gap = null) {
        mine = live = { form: form_, every, rows: null, plain: [], look }; go_ = form_.querySelector('button[type="submit"]'); gapIn = gap; gap?.addEventListener('input', later);
        for (const k of ['focusin', 'change']) form_.addEventListener(k, () => { const now = selKey(); if (touched !== now) { touched = now; for (const n of mine.plain) n.className = 'dc-warn'; redraw(); } });
        const anew = (e) => { if (result && e.target.matches?.('input, select')) { result = null; if (every()) later(); } }; for (const k of ['pointerdown', 'input', 'change']) form_.addEventListener(k, anew);   // used again: what it would make now
        if (every()) later();
        return form_;
      } };
  }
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
  function splitForm(ids, cols = []) {
    const o = forms.split, last = ids.length > 1 ? ids[ids.length - 1] : null;
    const list = [['start', tr('edit.split.start')], ['end', tr('edit.split.end')], ['equal', tr('edit.split.equal')], ['every', tr('edit.split.every')], ['click', tr('edit.split.click')], ...(last ? [['last', tr('edit.split.last', { name: nameOf(last) })]] : []),
      ['node', tr('edit.split.node')], ['point', tr('edit.split.point')], ...planes()];
    if (!list.some(([v]) => v === o.how)) o.how = 'start';
    const xEls = field(tr('edit.split.x'), num(o, 'x', 'x')), nEls = field(tr('edit.split.n'), num(o, 'n', 'n'));
    const pEls = [el('span', { className: 'k' }, tr('edit.split.point')), el('div', { className: 'dc-xyz' }, ...[0, 1, 2].map((k) => { const i = numIn(o.p[k], (v) => { o.p[k] = v; }, { id: 'dc-ed-p' + k }); i.setAttribute('aria-label', tr('edit.split.point.axis', { axis: 'xyz'[k] })); return i; }))];
    const fit = () => { show(xEls, o.how === 'start' || o.how === 'end'); show(nEls, o.how === 'equal'); show(pEls, o.how === 'point'); show([...E.els, ...E.below], o.how === 'every'); if (go_) { go_.disabled = false; if (o.how === 'every') E.later(); redraw(); } };
    const E = everyPart(ids, cols), gapIn = num(o, 'gap', 'sgap', { min: 0, max: MAX_GAP }); let go_ = null;
    fit();
    const f = form('editSplit', tr('edit.split.sub'), [
      ...wide(tr('edit.split.how'), selectIn(list, o.how, (v) => { o.how = v; fit(); }, { id: 'dc-ed-how' })), ...xEls, ...nEls, ...pEls, ...E.els,
      ...field(tr('edit.split.gap'), gapIn), ...E.below, go(tr('edit.split.go'))], () => {
      if (o.how === 'every') return splitEvery(ids, cols, { kind: 'every', len: o.len, rest: o.rest }, o.gap);
      if (o.how === 'click') return awaitMember(ids, (id) => split(ids, { kind: 'member', id }));
      if (o.how === 'node') return setTool('split');
      return split(ids, o.how === 'start' || o.how === 'end' ? { kind: 'distance', x: o.x, from: o.how } : o.how === 'equal' ? { kind: 'equal', n: o.n } : o.how === 'point' ? { kind: 'point', p: [...o.p] } : o.how === 'last' ? { kind: 'member', id: last } : planeTarget(o.how));
    });
    go_ = f.querySelector('button[type="submit"]');
    return E.bind(f, () => o.how === 'every', gapIn);
  }
  /** Concrete columns, with no steel member among what is selected: pieces of a given length are the one way to divide them. Beams selected with them are named with the reason. */
  function concreteBlock(list) {
    const cols = concrete(list), o = forms.split; if (list.some((r) => r.kind === 'member') || !cols.some((id) => rcOf(id).kind === 'column')) return [];
    const E = everyPart([], cols), f = form('editSplit', tr('edit.split.rc.sub'), [...E.els, ...E.below, go(tr('edit.split.go'))], () => splitEvery([], cols, { kind: 'every', len: o.len, rest: o.rest }, 0));
    return [el('div', { className: 'dc-block', dataset: { editConcrete: '' } }, E.bind(f, () => true))];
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
    const said = (n) => { if (n !== null) print(tr('edit.profile.done', { n, profile: to }) + ' ' + tr('xf.undo.hint')); };
    return [form('editProfile', tr('page.edit.profile'), [...wide(tr('app.f.profile'), selectIn(profileOptions(), to, (v) => { to = v; }, { id: 'dc-ed-profile' })), go(tr('edit.profile.go', { n: list.length }))], () => {
      if (!askDetach(askedGen(ST.model.state, list.map((m) => m.id)))) return;
      ctx.connRules.newProfile({ label: tr('app.undo.profile'), ids: list.filter((m) => m.profile !== to).map((m) => m.id), to, done: said, change: (tx) => { const change = list.filter((m) => m.profile !== to); for (const m of change) { if (m.gen) tx.detachMember(m.id); tx.updateMember(m.id, { profile: to }); } return change.length; } });
    })];
  }
  function editBlock(list) {
    const ids = list.filter((r) => r.kind === 'member').map((r) => r.id);
    if (!ids.length || (ids.length === 1 && ST.model.state.members.find((m) => m.id === ids[0])?.shell)) return [];   // a plate rolled, conical or twisted: its form has its sizes
    return [el('div', { className: 'dc-block', dataset: { editMembers: '' } }, el('p', { className: 'dc-sub' }, tr('edit.title')), ...profileForm(ids), trimForm(ids), splitForm(ids, concrete(list)),
      ...(ids.length > 1 ? [form('editJoin', tr('edit.join.sub'), [el('p', { className: 'dc-note span' }, tr('edit.join.how')), go(tr('edit.join.go'))], join)] : []),
      holesForm(ids), el('p', { className: 'dc-note' }, tr('edit.note')))];
  }
  /** Edit › More: the form for it in the Properties panel, ready to type in. `which`: trim, split, holes, profile, or one of xf-ui.js: rotate, mirror, array. */
  function focusForm(which) {
    if (ST.tool !== 'select') setTool('select');
    if (which === 'profile') { const own = root.querySelector('#dc-member-profile'); if (own) { for (let d = own.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true; own.scrollIntoView?.({ block: 'center' }); own.focus(); return undefined; } }
    const f = root.querySelector('[data-edit-' + which + '], [data-xf-' + which + ']');
    if (!f) return print(tr('edit.err.none'));
    const side = which === 'split' && window.ccShellPhone?.on?.() ? f.closest('[data-sheet-side]')?.getAttribute('data-sheet-side') : null; if (side) window.ccShellPhone.open(side);   // on a phone the properties are a sheet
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

  return { editBlock, concreteBlock, splitMarks, focusForm, join, splitAt, openFilter, picked, cancelPick, awaitMember };
}
