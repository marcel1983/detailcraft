/* SPDX-License-Identifier: Apache-2.0 */
/**
 * notes-ui.js — placing, moving and editing notes, leaders, weld symbols and shapes on a sheet, and changing a weld symbol the sheet made (annotations.js). A tool of
 * the sheet dialogs (sheet-tools.js says what a tool and its host are); its buttons go in the bar's slot 'note', its windows are notes-dialogs.js.
 *
 *   noteTool(host)
 *     A list adds: a press puts the arrow (on a hole, a corner or an edge of the steel, else in the view or on the paper), a second one, or letting go farther on, the text;
 *     shapes go from press to release. A note picked is dragged, or moved with the arrow keys (Shift: 5 mm); the point of an arrow is dragged to other steel. Enter or a
 *     double click edits it, Delete takes it away.
 *     A symbol of a weld of the model: a double click on it, or "Change a weld symbol" and a click. Dragging one belongs to moves-ui.js.
 *     "Unattached": the notes of this sheet with nothing to hold on to (red on the sheet, where they were last), what is on no sheet of the set (sheet-lost.js), what the other
 *     tools say has lost its hold (host.lost()), and the weld symbols changed on this sheet, with those the model says otherwise now.
 *   askIssue(root, { sheets, ids, state, built, marks }) → Promise<go on?>: what an issue of these sheets leaves out or contradicts, asked first (drawings-ui.js issueCopies)
 */
import { plainTail } from './weld-typ.js';
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { toPaper } from './sheet-canvas.js';
import { anchorSays } from './grids.js';
import { withUnits } from './dim-style.js';
import { drawOptions } from './sheet-state.js';
import { sheetOf } from './sheet-anchor.js';
import { recordsOf } from './sheet-context.js';
import { weldId } from './drawings.js';
import { keyNow } from './sheet-moves.js';
import { strays, shopIds, lostOn, changedWeld, nameOf, partsOf } from './sheet-lost.js';
import { drawNote, findNote, itemsBox, autoWeld, weldEdit, WELD_H } from './annotations.js';
import { weldFrom, formOf } from './weld-symbol.js';
import { pickPoint, anchorAs, noteAt, weldAt } from './note-pick.js';
import { openDialog, askDialog, noteDialog, shapeDialog, weldDialog, libraryDialog } from './notes-dialogs.js';
import { readNotes, keepNotes } from './note-library.js';

const RED = '#d93025', SHAPES = new Set(['line', 'rect', 'cloud', 'circle']), ARROWS = new Set(['leader', 'weld']);
const ADD = ['leader', 'note', 'weld', 'cloud', 'rect', 'circle', 'line'];
const r2 = (v) => Math.round(v * 100) / 100 + 0, less = (a, b) => [r2(a[0] - b[0]), r2(a[1] - b[1])], far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const storage = () => { try { return window.localStorage; } catch { return null; } };
const library = { list: () => readNotes(storage()), keep: (l) => { const s = storage(); return !!s && keepNotes(s, l); } };
const without = (o, ...keys) => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));
/** A list to draw a preview on. */
const canvasOf = () => { const items = []; return { items, P: (pts, o = {}) => items.push({ k: 'path', pts, w: o.w, dash: o.dash || null, closed: !!o.closed, fill: !!o.fill }), C: (c, r, o = {}) => items.push({ k: 'circle', c, r, w: o.w, dash: o.dash || null }), T: (s, x, y, h, o = {}) => items.push({ k: 'text', s, x, y, h, align: o.align || 'left', bold: !!o.bold }) }; };

export function noteTool(host) {
  const { ctx, canvas, bar, sheet, state, paint, sync } = host, root = () => bar.closest('dialog').parentElement;
  let sel = null, drag = null, mode = null, press = null, passing = '';   // mode: what the next press does, { do, … }; press: where the pointer went down, on the screen
  const world = () => ({ state: state(), built: ctx.built, marks: ctx.marks });
  const here = () => ({ sheet: sheet().id, ...(sheet().own ? { own: sheet().own } : {}) });
  const mine = () => { const id = sheet()?.id; return id ? (state().annots || []).filter((a) => sheetOf(a, ctx.marks) === id) : []; };
  const current = () => (sel ? mine().find((a) => a.id === sel) : null);
  const found = (rec) => findNote(rec, sheet().views, world());
  const units = () => { const s = state(), own = recordsOf(s, ctx.marks).sheetOpts.get(sheet()?.id); return own?.dims?.units || drawOptions(s, ctx.settings).dims?.units || 'mm'; };
  const inPaper = (p) => { const s = sheet(); return [Math.max(11, Math.min(s.w - 11, p[0])), Math.max(11, Math.min(s.h - 11, p[1]))]; };
  const picture = (rec, at, ends = []) => { const S = canvasOf(); withUnits({ units: units() }, () => drawNote(S, rec, at, ends.filter(Boolean))); return S.items; };
  /** Paper mm in a pixel of the screen. */
  const px = () => { const m = canvas._map; return m?.k ? m.dpr / m.k : 0; };
  const take = (m) => { mode = m; host.take(m ? tool : null); };

  /** The note with what it draws inside the frame, so that a long text is not cut by the edge of the paper. */
  function onPaper(rec) {
    let out = rec;
    for (let turn = 0; turn < 2; turn++) {   // twice: its text may have changed sides
      const s = sheet(), f = found(out), b = f.ok && itemsBox(picture(out, f.at)); if (!b) return out;
      const into = (lo, hi, max) => (lo < 10.5 || hi - lo > max - 21 ? 10.5 - lo : hi > max - 10.5 ? max - 10.5 - hi : 0), d = [into(b.x0, b.x1, s.w), into(b.y0, b.y1, s.h)];
      if (Math.abs(d[0]) < 0.01 && Math.abs(d[1]) < 0.01) return out;
      out = moved(out, d);
    }
    return out;
  }
  function keep(label, rec) {
    let id = null;
    if (['note.undo.add', 'note.undo.edit', 'note.undo.move'].includes(label)) rec = onPaper(rec);
    const s = sheet(), f = findNote(rec, s.views, world()), last = f.at || rec.last;
    const ok = host.commit(tr(label), (tx) => { id = tx.setSheetRecord('annots', { ...rec, ...here(), ...(last ? { last: last.map(r2) } : {}) }); });
    if (ok) { sel = id; paint(); sync(); }
    return ok;
  }
  const drop = (ids) => { if (host.commit(tr('note.undo.delete'), (tx) => tx.dropSheetRecords('annots', ids))) { sel = null; paint(); sync(); } };

  /** What a note is with an arrow (i −1: the first) put at a point picked. An arrow in another view than the note's holds on to its place in that view. */
  function withArrow(rec, i, q) {
    const others = [rec.anchor, ...(rec.ends || [])].some((a, j) => j - 1 !== i && ['part', 'grid'].includes(a?.t)), foreign = q.view && rec.view && q.view !== rec.view && others && ['part', 'grid'].includes(q.anchor.t);
    const anchor = foreign ? anchorAs('view', sheet(), q.at, world()).anchor : q.anchor, out = { ...rec };
    if (['part', 'grid'].includes(anchor.t)) out.view = q.view; else if (!out.view && q.view) out.view = q.view;
    if (i < 0) out.anchor = anchor; else { out.ends = [...(rec.ends || [])]; out.ends[i] = anchor; }
    return out;
  }
  /** A note with its text (or shape) moved by d. */
  function moved(rec, d) {
    const f = found(rec); if (!f.at) return rec;
    if (!ARROWS.has(rec.kind) && ['view', 'paper'].includes(rec.anchor.t)) {
      const o = rec.off || [0, 0], p = inPaper([f.at[0] + o[0] + d[0], f.at[1] + o[1] + d[1]]), q = pickPoint(sheet(), [p[0] - o[0], p[1] - o[1]], world(), { steel: false });
      return { ...without(rec, 'view'), anchor: q.anchor, ...(q.view ? { view: q.view } : {}) };
    }
    // on the paper still: a text dragged off it would be on no print
    const at = f.at, o = inPaper([at[0] + (rec.off?.[0] || 0) + d[0], at[1] + (rec.off?.[1] || 0) + d[1]]);
    return { ...rec, off: less(o, at) };
  }
  /** The points of a note that can be dragged on their own: its arrows, or the far corner of a shape. */
  function handles(rec) {
    const f = found(rec); if (!f.ok) return [];
    if (ARROWS.has(rec.kind)) return [f.at, ...f.ends].map((p, i) => ({ i: i - 1, p }));
    if (!SHAPES.has(rec.kind)) return [];
    const q = rec.pts.at(-1), o = [f.at[0] + (rec.off?.[0] || 0), f.at[1] + (rec.off?.[1] || 0)];
    return [{ i: 'end', p: [o[0] + q[0], o[1] + q[1]] }];
  }
  const shapeTo = (rec, at, p) => { const o = [at[0] + (rec.off?.[0] || 0), at[1] + (rec.off?.[1] || 0)], d = less(p, o); return { ...rec, pts: ['line', 'cloud'].includes(rec.kind) ? (rec.pts?.length > 2 ? [...rec.pts.slice(0, -1), d] : [[0, 0], d]) : [d] }; };
  /** The note as it would be if the drag ended here. */
  function dragged() {
    const rec = drag.rec, f = found(rec), d = less(drag.now, drag.p);
    if (drag.h === null) return moved(rec, d);
    if (drag.h.i === 'end') return shapeTo(rec, f.at, inPaper([drag.h.p[0] + d[0], drag.h.p[1] + d[1]]));
    const q = pickPoint(sheet(), drag.now, world(), { px: px() }), out = withArrow(rec, drag.h.i, q);
    if (drag.h.i < 0) { const g = findNote(out, sheet().views, world()).at || q.at; out.off = [r2((rec.off?.[0] || 0) + f.at[0] - g[0]), r2((rec.off?.[1] || 0) + f.at[1] - g[1])]; }   // the text stays where it is
    return out;
  }

  // ---- placing ----
  const sample = (kind) => (kind === 'weld' ? { weld: { arrow: { type: 'fillet', size: 6 }, other: null } } : SHAPES.has(kind) ? {} : { text: tr('note.sample') });
  function start(kind) {
    sel = null; passing = '';
    take({ do: 'place', kind, q: null, p: null });
    paint(); sync(); canvas.focus();
  }
  async function finish(rec) {
    const kind = rec.kind;
    take(null); paint(); sync();
    let full = rec;
    if (kind === 'weld') { const r = await weldDialog(root(), rec.weld, { title: tr('note.dlg.weld'), units: units() }); full = r && { ...rec, weld: r.weld, ...(r.h !== WELD_H ? { h: r.h } : {}) }; }
    else if (!SHAPES.has(kind)) full = await noteDialog(root(), without(rec, 'text'), { fresh: true, library });
    if (full && sheet()) keep('note.undo.add', full);
    canvas.focus();
  }
  function pressPlace(p) {
    const m = mode, k = m.kind;
    if (!m.q) {
      m.q = pickPoint(sheet(), p, world(), k === 'note' || SHAPES.has(k) ? { snap: k === 'line', grid: false, steel: k !== 'note', px: px() } : { px: px() });
      m.from = p; m.p = p;
      if (k === 'note') { finish({ kind: 'note', anchor: m.q.anchor, ...(m.q.view ? { view: m.q.view } : {}), text: '' }); return false; }
      return true;
    }
    m.p = p; endPlace(p);
    return false;
  }
  const draft = (m, p) => { const rec = { kind: m.kind, anchor: m.q.anchor, ...(m.q.view ? { view: m.q.view } : {}), ...sample(m.kind) }; return SHAPES.has(m.kind) ? shapeTo(rec, m.q.at, inPaper(p)) : { ...rec, off: less(inPaper(p), m.q.at) }; };
  function endPlace(p) {
    if (far(p, mode.from) < Math.max(SHAPES.has(mode.kind) ? 2 : 3, 4 * px())) { sync(); return; }   // only its first point so far: the next press gives the other
    finish(draft(mode, p));
  }

  // ---- a weld symbol of the model, changed on this sheet ----
  const editOf = (key) => (state().sheetEdits || []).find((e) => e.kind === 'weld' && sheetOf(e, ctx.marks) === sheet().id && (e.key === key || keyNow(e, sheet(), world()) === key)) || null;
  function setWeld(mark, more, label = 'note.undo.weld') {
    const was = editOf(mark.key), rec = { ...(was || {}), ...here(), old: null, kind: 'weld', key: mark.key, ...more };
    if (host.commit(tr(label), (tx) => tx.setSheetRecord('sheetEdits', rec, was?.id || null))) { paint(); sync(); }
  }
  async function changeWeld(mark) {
    take(null); paint(); sync();
    const was = editOf(mark.key), info = weldEdit(was || { key: mark.key }, sheet(), world(), weldId), w = info.welds[0], conn = w?.conn && ctx.connName(w.conn) ? w.conn : null;
    if (!w) { passing = tr('note.weld.unknown'); sync(); return; }
    const changed = was && (was.over || was.tail || was.ends || was.hide), parts = w.between.map((id) => ctx.marks.partMark.get(id) || id).join(' – ');
    const got = await askDialog(root(), { title: tr('note.dlg.change'), text: [tr('note.weld.of', { parts }), ...(info.stale ? [tr('note.weld.stale')] : []), ...(mark.stands?.length > 1 ? [mark.bare ? tr('typ.edit.bare', { n: mark.stands.length, place: mark.place }) : tr('typ.edit', { n: mark.stands.length })] : []), tr(conn ? 'note.weld.how' : 'note.weld.how-none')],
      buttons: [[null, tr('note.cancel')], ...(changed ? [['back', tr('note.weld.back')]] : []), ['hide', tr('note.weld.hide')], ...(mark.bare ? [] : [['arrow', tr('note.arrow.add')]]), ['sheet', tr('note.weld.sheet')], ...(conn ? [['model', tr('note.weld.model'), true]] : [])] });
    if (!got || !sheet()) { canvas.focus(); return; }
    if (got === 'model') {
      const params = state().connections.find((c) => c.id === conn)?.params || {}, names = Object.keys(params).filter((k) => /weld/i.test(k)), same = names.filter((k) => params[k] === w.size && w.size);
      bar.closest('dialog').close(); ctx.openConn(conn, same.length ? same : names);
      return;
    }
    if (got === 'back') setWeld(mark, { over: null, was: null, tail: null, ends: null, hide: false }, 'note.undo.weld-back');
    if (got === 'hide' && mark.stands?.length > 1) {   // one symbol for many: all of them, in one step
      const rec = (key) => { const had = editOf(key); return [{ ...(had || {}), ...here(), old: null, kind: 'weld', key, hide: true }, had?.id || null]; }, all = mark.stands.map(rec);
      if (host.commit(tr('note.undo.weld'), (tx) => { for (const r of all) tx.setSheetRecord('sheetEdits', ...r); })) { paint(); sync(); }
    } else if (got === 'hide') setWeld(mark, { hide: true });
    if (got === 'arrow') { take({ do: 'weld-arrow', mark }); passing = ''; paint(); sync(); }
    if (got === 'sheet') {
      const seen = autoWeld(sheet().items, mark.key, mark.bare), begin = !info.stale && was?.over || { ...weldFrom(w, plainTail(seen?.tail || '', mark.typ)), ...(seen?.flag ? { field: true } : {}) };
      const r = await weldDialog(root(), begin, { title: tr('note.dlg.change'), units: units(), words: [tr('note.weld.sheet.note')], fixedH: true });
      if (r && sheet()) setWeld(mark, { over: r.weld, was: formOf(info.welds), tail: null });
    }
    canvas.focus();
  }

  // ---- notes with nothing to hold on to ----
  const lostHere = () => (sheet()?.orphans || []).filter((o) => o.list === 'annots').map((o) => ({ ...o, rec: mine().find((a) => a.id === o.id) })).filter((o) => o.rec);
  /** What was put on a sheet that is not there now, of this window: { annots, dimEdits, sheetEdits, userViews }. */
  function away() {
    const shop = host.kind === 'shop', st = state(), ids = shop ? ctx.shopIds?.() || shopIds(st, ctx.marks) : new Set((ctx.dwgSet?.sheets || []).map((q) => q.id));
    return ids.size ? strays({ ...world(), ids, shop }) : { annots: [], dimEdits: [], sheetEdits: [], userViews: [] };
  }
  const noSheet = () => away().annots;
  const weldRecs = () => (state().sheetEdits || []).filter((e) => changedWeld(e) && sheetOf(e, ctx.marks) === sheet()?.id);
  const weldWhy = (e) => sheet().orphans?.find((o) => o.list === 'sheetEdits' && o.id === e.id)?.why || null;
  const saying = (rec) => (rec.text ? '“' + rec.text.replace(/\s+/g, ' ').slice(0, 40) + '”' : tr('note.k.' + rec.kind));
  function review() {
    const list = el('div', { className: 'dc-note-list' });
    let d = null;
    const act = (label, fn, stay = true, text = null) => el('button', { type: 'button', className: 'btn-line btn-sm-dc', onclick: () => { if (!stay) d.close(); fn(); if (stay) { fill(); d.dlg.querySelector('.dc-note-list button, .dlg-foot-cc button')?.focus(); } } }, text ?? tr(label));
    const item = (words, why, ...buttons) => el('div', { className: 'dc-note-item' }, el('div', {}, el('strong', {}, words), ' ', why), el('div', { className: 'dc-actions' }, buttons));
    const part = (title, rows) => (rows.length ? [el('h3', { className: 'dc-sub' }, title), ...rows] : []);
    const toPaperHere = (rec) => { const f = found(rec), at = f.at || rec.last || [sheet().w / 2, sheet().h / 2]; return { ...without(rec, 'view', 'ends'), anchor: { t: 'paper', at: at.map(r2) } }; };
    function fill() {
      const lost = lostHere(), out = away(), gone = out.annots, welds = weldRecs(), more = new Map(), byName = new Map();
      for (const x of host.lost?.() || []) more.set(x.title, [...(more.get(x.title) || []), x]);
      for (const [k, name] of [['dimEdits', 'lost.dims.n'], ['sheetEdits', 'lost.moves.n']]) for (const x of out[k]) { const at = nameOf(sheetOf(x, ctx.marks)), q = byName.get(at + k) || byName.set(at + k, { at, k, name, ids: [] }).get(at + k); q.ids.push(x); }
      list.replaceChildren(
        ...part(tr('note.rev.here'), lost.map(({ rec }) => {
          const f = found(rec), i = f.lost[0].i, rest = [rec.anchor, ...(rec.ends || [])].filter((_, j) => !f.lost.some((q) => q.i === j - 1));
          return item(saying(rec), tr('note.why.' + f.lost[0].why), act('note.rev.again', () => { sel = null; take({ do: 'attach', id: rec.id, i }); passing = ''; paint(); sync(); canvas.focus(); }, false),
            ...(rest.length ? [act('note.rev.other', () => { const at = f.at || f.ends.find(Boolean), next = { ...rec, anchor: rest[0], ends: rest.slice(1) }; if (!f.at && rec.last) next.off = [r2((rec.off?.[0] || 0) + rec.last[0] - at[0]), r2((rec.off?.[1] || 0) + rec.last[1] - at[1])]; keep('note.undo.attach', next); })] : []),
            act('note.rev.paper', () => keep('note.undo.attach', toPaperHere(rec))), act('note.delete', () => drop([rec.id])));
        })),
        ...part(tr('note.rev.nosheet'), gone.map((rec) => item(saying(rec), tr('note.rev.was', { sheet: nameOf(rec.sheet) }), act('note.rev.move', () => keep('note.undo.attach', toPaperHere(rec))), act('note.delete', () => drop([rec.id]))))),
        ...part(tr('lost.nosheet'), [...byName.values()].map((q) => item(tr(q.name, { n: q.ids.length }), tr('note.rev.was', { sheet: q.at }), act('lost.remove', () => { if (host.commit(tr('lost.undo'), (tx) => { for (const x of q.ids) if (q.k === 'dimEdits') tx.setDimEdit({ sheet: x.sheet, key: x.key }, x.id); else tx.dropSheetRecords(q.k, [x.id]); })) { paint(); sync(); } })))),
        ...[...more].flatMap(([title, rows]) => part(title, rows.map((x) => item(x.words, x.why, ...x.acts.map(([label, fn, leave]) => act(null, fn, !leave, label)))))),
        ...part(tr('note.rev.welds'), welds.map((e) => { const why = weldWhy(e), names = partsOf(e.key, ctx.marks, e);
          return item(names, tr(why === 'stale' ? 'note.weld.stale' : why === 'mark' ? 'note.weld.gone' : why === 'end' ? 'note.weld.end' : e.hide ? 'note.weld.hidden' : e.over ? 'note.weld.over' : 'note.weld.more'),
            ...(why === 'stale' ? [act('note.weld.still', () => { const m = weldEdit(e, sheet(), world(), weldId); if (m.mark) setWeld(m.mark, { was: m.now }); })] : []),
            act('note.weld.back', () => { if (host.commit(tr('note.undo.weld-back'), (tx) => tx.setSheetRecord('sheetEdits', without(e, 'over', 'was', 'tail', 'ends', 'hide'), e.id))) { paint(); sync(); } })); })));
      if (!list.childElementCount) list.append(el('p', { className: 'dc-note' }, tr('note.rev.none')));
    }
    fill();
    d = openDialog(root(), { title: tr('note.rev.title'), wide: true, body: [el('p', { className: 'dc-note' }, tr('note.rev.hint')), list], buttons: [[true, tr('note.close'), true]] });
    d.done.then(() => { host.take(mode ? tool : null); paint(); sync(); });
  }

  async function edit() {
    const rec = current(); if (!rec) return;
    let r;
    if (rec.kind === 'weld') { const q = await weldDialog(root(), rec.weld, { title: tr('note.dlg.weld'), units: units(), h: rec.h || WELD_H }); r = q && { ...without(rec, 'h'), weld: q.weld, ...(q.h !== WELD_H ? { h: q.h } : {}) }; }
    else r = SHAPES.has(rec.kind) ? await shapeDialog(root(), rec) : await noteDialog(root(), rec, { library });
    if (r && sheet() && JSON.stringify(r) !== JSON.stringify(rec)) keep('note.undo.edit', r);
    canvas.focus();
  }
  /** Holds the picked note by something else; it stays where it is on the paper. */
  function hold(kind) {
    const rec = current(), f = rec && found(rec); if (!f?.at) return;
    const q = anchorAs(kind, sheet(), f.at, world(), px());
    if (!q) { passing = tr('note.hold.none.' + kind); sync(); return; }
    const next = withArrow(rec, -1, q), at = findNote(next, sheet().views, world()).at || q.at;
    keep('note.undo.attach', { ...next, off: [r2((rec.off?.[0] || 0) + f.at[0] - at[0]), r2((rec.off?.[1] || 0) + f.at[1] - at[1])] });
  }

  /** The bar can grow by a line when something is picked, and the sheet is drawn smaller under the pointer: how far it went is measured from the same place of the screen. */
  function pressed() { const p = press && toPaper(canvas, press); if (!p) return; if (drag) drag.p = p; else if (mode?.do === 'place' && mode.q) mode.from = p; }

  const tool = {
    id: 'note',
    hit(p) { const id = noteAt(sheet(), p, px()); return id ? { area: 0 } : null; },
    down(p, e) {
      passing = ''; press = e?.clientX === undefined ? null : { clientX: e.clientX, clientY: e.clientY };
      if (mode) {
        if (mode.do === 'place') return pressPlace(p);
        if (mode.do === 'weld') { const w = weldAt(sheet(), p, px()); if (w) changeWeld(w); else passing = tr('note.weld.none-here'); return false; }
        const q = pickPoint(sheet(), p, world(), { px: px() });
        if (mode.do === 'weld-arrow') { const m = mode.mark, ends = editOf(m.key)?.ends || []; take(null); setWeld(m, { ends: [...ends, q.view === m.view || q.anchor.t === 'paper' ? q.anchor : anchorAs('view', sheet(), q.at, world()).anchor] }); return false; }
        const rec = mine().find((a) => a.id === mode.id), i = mode.i, verb = mode.do;
        take(null);
        if (rec) keep(verb === 'arrow' ? 'note.undo.arrow' : 'note.undo.attach', withArrow(rec, i ?? (rec.ends?.length || 0), q));
        const more = verb === 'attach' && current() ? found(current()).lost?.[0] : null;   // another of its arrows is lost too: that one next
        if (more) take({ do: 'attach', id: rec.id, i: more.i });
        return false;
      }
      const at = current() ? handles(current()).find((h) => far(h.p, p) < Math.max(2.2, 5 * px())) : null;
      if (!at) sel = noteAt(sheet(), p, px());
      const rec = current();
      drag = rec ? { p, now: p, rec, h: at || handles(rec).find((h) => far(h.p, p) < Math.max(1.6, 4 * px())) || null } : null;
      return !!drag;
    },
    move(p) { pressed(); if (mode) { mode.p = p; paint(); } else if (drag) { drag.now = p; paint(); } },
    up(p) {
      pressed();
      if (mode?.do === 'place') { endPlace(p || mode.p); return; }
      const d = drag; if (!d) return;
      if (p) d.now = p;
      const next = far(d.now, d.p) >= Math.max(0.5, 2 * px()) ? dragged() : null;
      drag = null;
      if (next) keep('note.undo.move', next); else paint();
    },
    cancel() { drag = null; if (mode?.do === 'place') mode.q = null; },
    key(e) {
      if (mode) { if (e.key !== 'Escape') return false; take(null); passing = ''; paint(); sync(); return true; }
      const rec = current(); if (!rec || e.ctrlKey || e.metaKey || e.altKey) return false;
      const s = e.shiftKey ? 5 : 1, by = { ArrowUp: [0, s], ArrowDown: [0, -s], ArrowRight: [s, 0], ArrowLeft: [-s, 0] }[e.key];
      if (by) keep('note.undo.move', moved(rec, by));
      else if (e.key === 'Enter') edit();
      else if (e.key === 'Delete' || e.key === 'Backspace') drop([rec.id]);
      else if (e.key === 'Escape') { sel = null; paint(); sync(); } else return false;
      return true;
    },
    paint() {
      const s = sheet(); if (!s) return null;
      const out = [];
      if (mode) {
        if (mode.do === 'place' && mode.q) out.push({ dots: [mode.q.at] }, ...(mode.p && far(mode.p, mode.from) >= 0.5 ? [{ items: picture(draft(mode, mode.p), mode.q.at) }] : []));
        else if (mode.p && mode.do !== 'weld' && !SHAPES.has(mode.kind) && mode.kind !== 'note') { const q = pickPoint(s, mode.p, world(), { px: px() }); out.push({ dots: q.on === 'view' || q.on === 'paper' ? [] : [q.at], marks: [q.at] }); }
        else if (mode.do === 'weld') for (const m of s.marks || []) if (m.kind === 'weld') { const b = itemsBox(s.items.filter((it) => it.mk === m.key)); if (b) out.push({ box: b }); }
        return out;
      }
      const rec = current(); if (!rec) return out;
      if (drag && far(drag.now, drag.p) >= 0.5) { const next = dragged(), f = found(next); if (f.at) out.push({ items: picture(next, f.at, f.ends) }); return out; }
      const b = itemsBox(s.items.filter((it) => it.note === rec.id));
      return [...out, ...(b ? [{ box: b }] : []), { dots: handles(rec).map((h) => h.p) }];
    },
    /** The ones that lost their place, in red where they were last, whatever tool is at work. */
    always: () => (sheet()?.views ? lostHere().flatMap(({ rec }) => (rec.last ? [{ items: picture(rec, found(rec).at || rec.last), color: RED }] : [])) : []),
    /** How many notes and changed weld symbols are unattached, here or without a sheet, with the other things that have none; the list of them all is review(). */
    lostCount: () => { if (!sheet()) return 0; const o = away(); return lostHere().length + weldRecs().filter(weldWhy).length + o.annots.length + o.dimEdits.length + o.sheetEdits.length; },
    review,
    leave() { sel = null; drag = null; mode = null; passing = ''; },
    changed() { drag = null; if (sel && !current()) sel = null; },
  };

  // ---- the bar ----
  const btn = (key, fn) => { const b = el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { note: key } }, tr('note.b.' + key)); b.addEventListener('click', fn); return b; };
  const choose = (key, options, fn) => { const s = el('select', { className: 'dc-select dc-note-sel', dataset: { note: key }, 'aria-label': tr('note.b.' + key) }, el('option', { value: '' }, tr('note.b.' + key)), ...options.map(([v, l]) => el('option', { value: v }, l))); s.addEventListener('change', () => { const v = s.value; s.value = ''; if (v) fn(v); }); return s; };
  const ui = {
    add: choose('add', [...ADD.map((k) => [k, tr('note.k.' + k)]), ['weld-change', tr('note.k.weld-change')], ['library', tr('note.lib.title')]], (v) => {
      if (v === 'library') { libraryDialog(root(), library, { download: ctx.download }); return; }
      if (v === 'weld-change') { sel = null; passing = ''; take({ do: 'weld' }); paint(); sync(); canvas.focus(); return; }
      start(v);
    }),
    cancel: btn('cancel', () => { take(null); passing = ''; paint(); sync(); canvas.focus(); }),
    edit: btn('edit', () => edit()),
    arrow: btn('arrow', () => { take({ do: 'arrow', id: sel }); passing = ''; paint(); sync(); canvas.focus(); }),
    hold: choose('hold', ['part', 'grid', 'view', 'paper'].map((k) => [k, tr('note.hold.' + k)]), hold),
    remove: btn('remove', () => { if (sel) drop([sel]); }),
    review: btn('review', review),
  };
  let shownIn = null;
  tool.panel = (slot) => {
    if (!slot) return;
    if (shownIn !== slot) { shownIn = slot; slot.replaceChildren(...Object.values(ui)); }
    const s = sheet(); slot.hidden = !s; if (!s) return;
    const rec = mode ? null : current(), f = rec ? found(rec) : null, welds = weldRecs().length;
    ui.add.hidden = !!mode; ui.cancel.hidden = !mode;
    ui.edit.hidden = ui.remove.hidden = ui.hold.hidden = !rec; ui.arrow.hidden = !rec || !ARROWS.has(rec.kind);
    ui.review.hidden = !welds; ui.review.textContent = tr('note.b.changed', { n: welds });
    const on = f?.ok && rec.anchor ? (rec.anchor.t === 'part' ? tr('note.on.part', { part: ctx.marks.partMark.get(rec.anchor.part) || rec.anchor.mark }) : rec.anchor.t === 'grid' ? tr('note.on.grid', { grid: anchorSays(ctx.model.state, rec.anchor) }) : tr('note.on.' + rec.anchor.t)) : '';
    host.say(passing || (mode ? tr(mode.do === 'place' ? (mode.q ? (SHAPES.has(mode.kind) ? 'note.say.end' : 'note.say.text') : mode.kind === 'note' ? 'note.say.note' : SHAPES.has(mode.kind) ? (mode.kind === 'circle' ? 'note.say.center' : 'note.say.start') : 'note.say.arrow') : mode.do === 'weld' ? 'note.say.weld' : 'note.say.arrow') : rec ? tr(rec.kind === 'note' ? 'note.say.picked.text' : SHAPES.has(rec.kind) ? 'note.say.picked.shape' : 'note.say.picked', { what: saying(rec) + (rec.text ? '' : '.'), on }) : ''));
  };
  // a double click is about what was under its first press: picking can make the bar grow, and the sheet move under the second
  let first = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (first && e.timeStamp - first.t < 600 && far([e.clientX, e.clientY], first.p) < 6) return;
    const p = mode || !sheet() ? null : toPaper(canvas, e);
    first = { t: e.timeStamp, p: [e.clientX, e.clientY], note: p && noteAt(sheet(), p, px()), weld: p && weldAt(sheet(), p, px()) };
  }, true);
  canvas.addEventListener('dblclick', () => {
    if (mode || !sheet() || !first) return;
    if (first.note) { sel = first.note; edit(); } else if (first.weld) changeWeld(first.weld);
  });
  return tool;
}

/**
 * What an issue of these sheets leaves out or contradicts: how many of each kind, and on: the numbers of the sheets. lost: notes · stale: changed weld symbols the
 * model says otherwise now · dims, moves, views: dimensions, moved or hidden things and sections with nothing to hold on to · away: anything whose sheet is not there.
 */
export function issueWarnings({ sheets, ids, state, marks, built = null }) {
  const out = { lost: 0, stale: 0, over: 0, gone: 0, dims: 0, moves: 0, views: 0, away: 0, on: new Set() }, views = new Set(), recs = recordsOf(state, marks);
  for (const s of sheets) {
    if (!ids.includes(s.id)) continue;
    const l = lostOn(s, state), here = recs.sheetEdits.get(s.id) || [], over = here.filter((e) => e.kind === 'weld' && (e.over || e.hide) && !(s.orphans || []).some((o) => o.id === e.id)).length;
    const last = (state.issues || []).filter((x) => x.sheet === s.id).at(-1), notes = new Set((recs.annots.get(s.id) || []).map((a) => 'note:' + a.id)), gone = Object.keys(last?.parts || {}).filter((k) => /^note:n\d+$/.test(k) && !notes.has(k)).length;
    out.lost += l.notes; out.stale += l.welds; out.over += over; out.gone += gone; out.dims += l.dims; out.moves += l.moves; for (const o of s.orphans || []) if (o.list === 'userViews') views.add(o.id);
    if (Object.values(l).some(Boolean) || over || gone) out.on.add(s.number || s.mark || s.id);
  }
  out.views = views.size;   // one left out is missed on the sheet that has it and on the one it is cut on
  if (built && sheets.length) { const w = strays({ state, marks, built, ids: new Set(sheets.map((s) => s.id)), shop: /^(shop|parts):/.test(sheets[0].id) }); out.away = Object.values(w).reduce((n, l) => n + l.length, 0); }
  return out;
}
export async function askIssue(root, o) {
  const w = issueWarnings(o);
  if (!w.on.size && !w.away) return true;
  const names = [...w.on];
  return await askDialog(root, { title: tr('note.issue.title'), text: [...['lost', 'stale', 'over', 'gone', 'dims', 'moves', 'views'].filter((k) => w[k]).map((k) => tr('note.issue.' + k, { n: w[k] })), ...(names.length ? [tr('note.issue.on', { list: names.slice(0, 12).join(', ') + (names.length > 12 ? ' …' : '') })] : []), ...(w.away ? [tr('note.issue.away', { n: w.away })] : [])], buttons: [[null, tr('note.cancel')], [true, tr('note.issue.go'), true]] }) === true;
}
