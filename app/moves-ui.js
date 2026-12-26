/* SPDX-License-Identifier: Apache-2.0 */
/**
 * moves-ui.js — moving and hiding marks, weld symbols and views by hand (sheet-moves.js), kept in the model as state.sheetEdits. In the sheet dialogs: its buttons go in
 * the bar's slot 'move' (sheet-tools.js says what a tool and its host are).
 *
 * A mark or weld symbol is picked with a click and dragged, or moved with the arrow keys (1 mm, with Shift 5); Delete hides it, Esc lets it go. Views the same way, but only
 * while "Move views" is pressed: a view is as large as the sheet, and a click meant for a mark must not take it along. The views that share their lengths go sideways
 * together while "Keep views in line" is on. What was moved over something else is ringed in red; that never stops anybody.
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { inBox, toPaper } from './sheet-canvas.js';
import { changedWeld, partsOf } from './sheet-lost.js';
import { alignedIn, canHide, clampTo, itemsOf, roomOf, landing, markBox, markOffset, overlaps, placeMark, viewBoxes, viewLabel, wordsOf } from './sheet-moves.js';

const half = (v) => Math.round(v * 2) / 2 + 0;
const size = (b) => (b.x1 - b.x0 + 1) * (b.y1 - b.y0 + 1);

export function moveTool(host) {
  const { bar, canvas, sheet, commit, paint, sync } = host;
  let pick = null, drag = null, views = false, inLine = true, note = '';   // pick: { view } or { mark }, a key each
  let known = { sheet: null, marks: [], views: new Map(), over: null };   // before the first sheet is drawn there is nothing on it; what is worked out of the sheet shown, once: it is a new object whenever it is made again

  const seen = () => {
    const s = sheet();
    if (known.sheet !== s) {
      const marks = (s?.marks || []).map((m) => ({ ...m, items: itemsOf(s, m.key) })).filter((m) => m.items.length).map((m) => ({ ...m, box: markBox(m.items) }));
      known = { sheet: s, marks, views: s ? viewBoxes(s) : new Map(), over: null };
    }
    return known;
  };
  const moves = () => sheet()?.adjust?.moves || { marks: {}, views: {}, hidden: [] };
  /** What was moved or hidden and is not on the sheet now; a weld symbol changed here is with the notes. */
  const lost = () => (sheet()?.orphans || []).filter((o) => o.list === 'sheetEdits' && record(o.id) && !changedWeld(record(o.id)));
  const record = (id) => (host.state().sheetEdits || []).find((r) => r.id === id);
  const mark = () => (pick?.mark ? seen().marks.find((m) => m.key === pick.mark) : null);
  const recId = () => (pick?.view ? moves().views[pick.view]?.rec : pick ? moves().marks[pick.mark] : null);
  const at = () => ({ sheet: sheet().id, ...(sheet().own ? { own: sheet().own } : {}), old: null });   // old: its key is as this sheet has it now
  /** The record of a view asked for (user-views.js): its place is its own, not a move of the sheet's. */
  const asked = (id) => (id?.startsWith('uv:') ? (host.state().userViews || []).find((v) => 'uv:' + v.id === id) || null : null);
  const wasMoved = () => (pick?.view && asked(pick.view) ? !!asked(pick.view).at : !!recId());
  const nameOfView = (id) => viewLabel(id, sheet(), host.state());
  /** Writes how far something is, or that it is hidden, over what its record already says. */
  const write = (tx, kind, key, id, x) => tx.setSheetRecord('sheetEdits', { ...(id && record(id)), ...at(), kind, key, d: null, hide: false, ...x }, id || null);
  /** Takes the place, or the hiding, out of records; what else they say stays. */
  const free = (ids) => (tx) => { for (const id of ids) { const r = record(id); if (r) tx.setSheetRecord('sheetEdits', { ...r, d: null, hide: false }, id); } };
  const name = () => (pick.view ? nameOfView(pick.view) : tr(mark().kind === 'weld' ? 'move.weld' : 'move.mark', { text: wordsOf(mark().items) }).trim());

  const groups = () => alignedIn([...seen().views.keys()]);
  const together = (id) => (inLine && groups().find((l) => l.includes(id))) || [id];
  /** Where the views go when `id` is taken [dx, dy] along: Map id → [dx, dy], none out of the frame. */
  function viewsTo(id, [dx, dy]) {
    const all = together(id), to = all.map((v) => clampTo(seen().views.get(v), [dx, v === id ? dy : 0], roomOf(sheet(), v))), x = to.reduce((a, d) => (Math.abs(d[0]) < Math.abs(a) ? d[0] : a), dx);
    return new Map(all.map((v, i) => [v, [x, to[i][1]]]));
  }
  const markTo = (m, [dx, dy]) => { const d = markOffset(m.items, m.tip, m.kind); return d && placeMark(m.items, m.tip, m.kind, [d[0] + dx, d[1] + dy], roomOf(sheet(), m.view), landing(sheet(), m)); };
  function move(by) {
    note = '';
    if (pick.view) {
      const to = [...viewsTo(pick.view, by)].filter(([, d]) => d[0] || d[1]);
      const own = to.length && asked(pick.view), v = own && sheet().views.find((q) => q.id === pick.view);
      if (own) { if (v?.mid) commit(tr('move.undo.view'), (tx) => tx.setSheetRecord('userViews', { ...own, at: [v.box.x0 + v.mid[0] + to[0][1][0], v.box.y0 + v.mid[1] + to[0][1][1]].map((x) => Math.round(x * 10) / 10) })); return; }
      if (to.length) commit(tr('move.undo.view'), (tx) => { for (const [v, d] of to) { const was = moves().views[v]; write(tx, 'view', v, was?.rec, { d: [(was?.d[0] || 0) + d[0], (was?.d[1] || 0) + d[1]] }); } });
      return;
    }
    const m = mark(), put = markTo(m, by), d = put && markOffset(put, m.tip, m.kind);
    if (d) commit(tr('move.undo.mark'), (tx) => write(tx, m.kind === 'weld' ? 'weld' : 'mark', m.key, recId(), { d }));
  }
  function hide() {
    if (!pick) return;
    if (pick.view && !canHide(pick.view)) { note = tr('move.keep', { name: name() }); sync(); return; }
    const m = mark(), id = recId();
    if (m?.stands?.length > 1) {   // one symbol for many (weld-typ.js) is hidden with all that it stands for, in one step
      const had = (key) => (host.state().sheetEdits || []).find((r) => r.kind === 'weld' && r.key === key && r.sheet === sheet().id)?.id;
      commit(tr('move.undo.hide', { name: name() }), (tx) => { for (const key of m.stands) { const own = key === m.key ? id : had(key); write(tx, 'weld', key, own, { hide: true, d: record(own)?.d }); } });
      return;
    }
    commit(tr('move.undo.hide', { name: name() }), (tx) => (pick.view ? write(tx, 'view', pick.view, id, { hide: true, d: record(id)?.d }) : write(tx, m.kind === 'weld' ? 'weld' : 'mark', m.key, id, { hide: true, d: record(id)?.d })));
  }
  /** What was moved on this sheet and now runs over something: [{ pick, at }]. */
  const over = () => (seen().over ||= sheet()?.items ? [...Object.keys(moves().marks).map((k) => ({ pick: { mark: k }, at: overlaps(sheet(), { mark: k }) })), ...Object.keys(moves().views).map((k) => ({ pick: { view: k }, at: overlaps(sheet(), { view: k }) }))].filter((o) => o.at.length) : []);
  /** The views of a group that no longer share their lengths, when they are to: how far each goes, sideways. */
  const crooked = () => groups().flatMap((g) => { const dx = (v) => moves().views[v]?.d[0] || 0, main = g.find((v) => !canHide(v)) || g[0]; return g.filter((v) => Math.abs(dx(v) - dx(main)) > 0.01).map((v) => [v, dx(main)]); });

  const tool = {
    id: 'move',
    hit(p) {
      let best = null;
      for (const m of seen().marks) if (inBox(p, m.box, 0.8) && (!best || size(m.box) < size(best.box))) best = m;
      return best ? { area: size(best.box), key: best.key } : null;
    },
    down(p, e) {
      note = '';
      if (views) { let best = null; for (const [id, b] of seen().views) if (inBox(p, b) && (!best || size(b) < size(best[1]))) best = [id, b]; pick = best ? { view: best[0] } : null; } else { const h = tool.hit(p); pick = h ? { mark: h.key } : null; }
      drag = pick ? { p, by: [0, 0], e, r: canvas.getBoundingClientRect?.() } : null;
      return !!pick;
    },
    move(p, e) {
      if (!drag) return;
      const r = canvas.getBoundingClientRect?.();
      if (r && (r.top !== drag.r.top || r.height !== drag.r.height)) { paint(); drag.r = r; drag.p = toPaper(canvas, drag.e); p = toPaper(canvas, e); }   // the bar took another line: the sheet is drawn smaller under the pointer
      drag.by = [half(p[0] - drag.p[0]), half(p[1] - drag.p[1])]; paint();
    },
    up() { const d = drag; drag = null; if (d && (d.by[0] || d.by[1])) move(d.by); paint(); sync(); },
    cancel() { drag = null; sync(); },
    lost() {
      return lost().map((o) => { const r = record(o.id); return { title: tr('lost.moves'), n: 1, words: r.kind === 'view' ? nameOfView(r.key) : tr(r.kind === 'weld' ? 'move.weld' : 'move.mark', { text: partsOf(r.key, host.ctx.marks, r) }).trim(), why: tr(r.hide ? 'lost.moves.hidden' : 'lost.moves.moved'), acts: [[tr('lost.remove'), () => commit(tr('move.undo.lost'), free([r.id]))]] }; });
    },
    key(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return false;
      if (e.key === 'Escape' && (pick || views)) { if (drag) drag = null; else if (pick) pick = null; else { views = false; host.take(null); } note = ''; paint(); sync(); return true; }
      if (!pick) return false;
      const n = e.shiftKey ? 5 : 1, by = { ArrowUp: [0, n], ArrowDown: [0, -n], ArrowLeft: [-n, 0], ArrowRight: [n, 0] }[e.key];
      if (by) move(by); else if (e.key === 'Delete' || e.key === 'Backspace') hide(); else return false;
      return true;
    },
    paint() {
      const out = [], by = drag?.by, going = by && (by[0] || by[1]);
      if (views) for (const [id, box] of seen().views) if (id !== pick?.view) out.push({ items: [{ k: 'path', w: 0.18, dash: [2, 1.5], closed: true, pts: [[box.x0, box.y0], [box.x1, box.y0], [box.x1, box.y1], [box.x0, box.y1]] }] });
      if (pick?.view) {
        const to = viewsTo(pick.view, by || [0, 0]), d = to.get(pick.view);
        out.push({ box: seen().views.get(pick.view), dx: d[0], dy: d[1] });
        if (going) for (const [v, k] of to) out.push({ items: sheet().items.filter((it) => it.vw === v), dx: k[0], dy: k[1] });
      } else if (mark()) {
        const m = mark(), put = going && markTo(m, by);
        out.push({ box: put ? markBox(put) : m.box });
        if (put) out.push({ items: put });
      }
      if (!going) { const rings = over().flatMap((o) => o.at); if (rings.length) out.push({ dots: [], marks: rings }); }
      return out;
    },
    leave() { pick = null; drag = null; views = false; note = ''; },
    changed() { drag = null; if (pick && !(pick.view ? seen().views.has(pick.view) : mark())) pick = null; },
    panel(slot) {
      if (!slot.contains(ui.views)) slot.append(ui.views, ui.lineBox, ui.hide, ui.back, ui.over, ui.show, ui.all);
      if (drag) return;   // its buttons wait for the end of the drag: another line of the bar would move the sheet under the pointer
      const { marks, views: boxes } = seen(), m = moves(), done = Object.keys(m.marks).length + Object.keys(m.views).length, runs = over();
      slot.hidden = !marks.length && !boxes.size && !m.hidden.length;
      ui.views.setAttribute('aria-pressed', String(views)); ui.views.disabled = !boxes.size;
      ui.lineBox.hidden = !views || !groups().length; ui.line.checked = inLine;
      ui.hide.hidden = ui.back.hidden = !pick; ui.hide.disabled = !!pick?.view && !canHide(pick.view); ui.back.disabled = !wasMoved();
      ui.hide.textContent = tr(pick?.view ? 'move.hide.view' : mark()?.kind === 'weld' ? 'move.hide.weld' : 'move.hide');
      ui.over.hidden = !runs.length; ui.over.textContent = tr('move.over', { n: runs.length });
      ui.show.hidden = !m.hidden.length; ui.show.textContent = tr('move.show', { n: m.hidden.length }); ui.show.title = m.hidden.map((h) => h.label).join(' · ').slice(0, 300);
      ui.all.hidden = done + m.hidden.length < 2;
      host.say(note || (pick ? tr('move.sel', { name: name() }) + (wasMoved() ? ' ' + tr('move.moved') : '') : views ? tr('move.views.hint') : ''));
    },
  };

  const button = (key, fn) => { const b = el('button', { type: 'button', className: 'btn-line btn-sm-dc' }, tr(key)); b.title = tr(key + '.title'); b.addEventListener('click', () => { fn(); canvas.focus(); }); return b; };
  const ui = {
    views: button('move.views', () => { const on = !views; host.take(on ? tool : null); pick = null; note = ''; views = on; paint(); sync(); }),
    hide: button('move.hide', hide),
    back: button('move.back', () => { const id = recId(), own = pick?.view && asked(pick.view); if (own?.at) commit(tr('move.undo.back'), (tx) => tx.setSheetRecord('userViews', { ...own, at: undefined })); else if (id) commit(tr('move.undo.back'), free([id])); }),
    over: button('move.over', () => { const l = over(), i = l.findIndex((o) => (o.pick.view ? o.pick.view === pick?.view : o.pick.mark === pick?.mark)), next = l[(i + 1) % l.length]; const v = !!next.pick.view; host.take(tool); if (!v) host.take(null); views = v; pick = next.pick; note = tr('move.over.at', { name: name() }); paint(); sync(); }),
    show: button('move.show', () => { const m = moves(); commit(tr('move.undo.show'), (tx) => { for (const h of m.hidden) { const r = record(h.rec); if (r) tx.setSheetRecord('sheetEdits', { ...r, hide: false }, r.id); } }); }),
    all: button('move.all', () => { const m = moves(); pick = null; commit(tr('move.undo.all'), free([...Object.values(m.marks), ...Object.values(m.views).map((v) => v.rec), ...m.hidden.map((h) => h.rec)])); }),
    line: el('input', { type: 'checkbox' }),
  };
  ui.lineBox = el('label', {}, ui.line, ' ' + tr('move.line')); ui.lineBox.title = tr('move.line.title');
  ui.line.addEventListener('change', () => {
    inLine = ui.line.checked;
    const off = inLine ? crooked() : [];
    if (off.length) commit(tr('move.undo.line'), (tx) => { for (const [v, x] of off) { const was = moves().views[v]; write(tx, 'view', v, was?.rec, { d: [x, was?.d[1] || 0] }); } });
    canvas.focus(); sync();
  });
  return tool;
}
