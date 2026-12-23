/* SPDX-License-Identifier: Apache-2.0 */
/**
 * user-views-ui.js — asking for a section, a detail or a saved view (user-views.js), and changing one. In the sheet dialogs: its buttons go in the bar's slot 'uview'
 * (sheet-tools.js says what a tool and its host are).
 *
 *   Section: the two ends of the cut (click and click, or drag; within 5° of level or upright it runs so), then the side to look to, its depth, name, scale and
 *   sheet in the bar, with the mark in blue on the sheet. Detail: its middle and its reach, a circle or a box. Saved view: the 3D view's direction, a plan or an
 *   elevation, of the model or of the assembly or part of the sheet, cut and with a depth when asked.
 *   On the sheet: a view of these is dragged to its place (arrow keys 1 mm, with Shift 5); a cut line is dragged, by an end or whole, and a detail's circle by its
 *   edge or its middle. Delete takes away what is picked, Edit opens its words again. The ones that lost their hold are in the list of all that is unattached
 *   (sheet-tools.js), those of the sheets of views on every sheet: there may be no view left on their own to attach them to.
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { readNum } from './numtext.js';
import { straightLines } from './grids.js';
import { elevationOf } from './elevations.js';
import { cross } from './geom.js';
import { KIT } from './drawings.js';
import { drawOptions } from './sheet-state.js';
import { withUnits, lenText } from './dim-style.js';
import { recordsOf } from './sheet-context.js';
import { inBox } from './sheet-canvas.js';
import { sheetOf, onOf } from './sheet-anchor.js';
import { newSection, newDetail, newSaved, nextName, cutOn, cutItems, placeFor, findSheet, resolveView, viewSheet, sheetNumber, homeless, reachIn, ringOn, scaleFor, roomScale } from './user-views.js';

const SCALES = [1, 2, 5, 10, 15, 20, 25, 50, 75, 100, 150, 200, 250, 500];
const LOOKS = { top: { R: [1, 0, 0], U: [0, 1, 0] }, bottom: { R: [1, 0, 0], U: [0, -1, 0] }, front: { R: [1, 0, 0], U: [0, 0, 1] }, back: { R: [-1, 0, 0], U: [0, 0, 1] }, right: { R: [0, 1, 0], U: [0, 0, 1] }, left: { R: [0, -1, 0], U: [0, 0, 1] } };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const r1 = (v) => Math.round(v * 10) / 10;

export function userViewTool(host) {
  const { ctx, canvas, bar, sheet, commit, paint, sync, kind } = host, app = ctx;
  let ask = null;     // what is being made or changed: { kind, step: 'a' | 'b' | 'form', a, b, view, dir, shape, f: the form's values, id? }
  let pick = null;    // { id, part: 'view' | 'cut' }
  let drag = null, note = '', panelKey = '', cached = null;
  const dialog = () => bar.closest('dialog'), opts = () => drawOptions(app.model.state, app.settings), records = () => app.model.state.userViews || [], rec = (id) => records().find((v) => v.id === id);
  /** What user-views.js works with, for the sheet as it is shown. */
  const now = () => {
    const state = app.model.state, s = sheet();
    if (cached?.s !== s || cached.state !== state || cached.built !== app.built) cached = { s, state, built: app.built, ctx: { state, built: app.built, marks: app.marks, recs: recordsOf(state, app.marks), kit: KIT } };
    return cached.ctx;
  };
  const paper = (s = null) => { const o = opts(); return { paper: s ? s.paper : o.paper, block: o.block, office: app.office(o.block), dims: o.dims }; };
  const onIt = (fn) => { const s = sheet(); return KIT.withSheet(paper(s), () => fn(s)); };
  const len = (v) => withUnits(opts().dims, () => lenText(v));
  /** The view of the sheet under a point: the smallest. */
  const viewUnder = (p) => (sheet()?.views || []).filter((v) => inBox(p, v.box, 12)).sort((a, b) => (inBox(p, b.box) - inBox(p, a.box)) || (a.box.x1 - a.box.x0) * (a.box.y1 - a.box.y0) - (b.box.x1 - b.box.x0) * (b.box.y1 - b.box.y0))[0] || null;
  const viewBox = (id) => sheet()?.views?.find((v) => v.id === 'uv:' + id) || null;
  const cuts = () => { const s = sheet(); return s ? (now().recs.userCuts.get(s.id) || []).filter((r) => r.kind !== 'saved') : []; };
  const cutAt = (r) => { try { return cutOn(r, now(), sheet().views); } catch { return null; } };

  // ---- what is under the pointer ----
  function find(p) {
    let best = null;
    for (const r of cuts()) {
      const q = cutAt(r);
      if (!q) continue;
      if (r.kind === 'section') {
        const e = [dist(p, q.a), dist(p, q.b)], L = dist(q.a, q.b), k = Math.max(0, Math.min(L, (p[0] - q.a[0]) * q.d[0] + (p[1] - q.a[1]) * q.d[1])), off = dist(p, [q.a[0] + q.d[0] * k, q.a[1] + q.d[1] * k]);
        // the line itself is thin: a dimension on it stays the easier one to get
        if (Math.min(...e) < 5) best = { id: r.id, part: 'cut', grip: e[0] < e[1] ? 'a' : 'b', area: 20 }; else if (off < 1.2) best ||= { id: r.id, part: 'cut', grip: 'all', area: 60 };
      } else {
        const d = r.shape === 'rect' ? Math.max(Math.abs(p[0] - q.c[0]) / q.rx, Math.abs(p[1] - q.c[1]) / q.ry) : Math.hypot((p[0] - q.c[0]) / q.rx, (p[1] - q.c[1]) / q.ry);
        if (Math.abs(d - 1) * Math.min(q.rx, q.ry) < 1.5) best = { id: r.id, part: 'cut', grip: 'edge', area: 20 }; else if (dist(p, q.c) < Math.min(2.5, q.rx / 3)) best = { id: r.id, part: 'cut', grip: 'all', area: 30 };
      }
    }
    if (best) return best;
    for (const v of sheet()?.views || []) if (v.id.startsWith('uv:') && rec(v.id.slice(3)) && inBox(p, v.box, 3)) { const a = (v.box.x1 - v.box.x0) * (v.box.y1 - v.box.y0) * 0.98; if (!best || a < best.area) best = { id: v.id.slice(3), part: 'view', area: a }; }
    return best;
  }

  // ---- making the record of what was drawn ----
  const level = (a, p, e) => { if (e?.altKey) return p; const dx = Math.abs(p[0] - a[0]), dy = Math.abs(p[1] - a[1]), k = Math.tan(5 * Math.PI / 180); return dy < dx * k ? [p[0], a[1]] : dx < dy * k ? [a[0], p[1]] : p; };
  const mm = (v) => { if (!String(v ?? '').trim()) return null; const n = readNum(v); return n.ok ? n.value : null; };
  /** How far a detail was drawn, across and up the paper. */
  const reach = (x) => [x.b[0] - x.a[0], x.b[1] - x.a[1]];
  /** The mark that a cut or a detail being drawn would have. */
  function markOf(x) {
    const v = sheet().views.find((q) => q.id === x.view);
    if (x.kind === 'detail') { if (x.keep) return x.mark; return { v, c: x.a, ...ringOn(v, x.a, reachIn(v, reach(x))) }; }
    const L = dist(x.a, x.b) || 1, d = [(x.b[0] - x.a[0]) / L, (x.b[1] - x.a[1]) / L];
    // dir 1 looks to the left of a → b in the view's own millimeters; one axis of a view may run the other way on the paper
    const s = x.dir * Math.sign(v ? v.bx * v.by : 1);
    return { v, a: x.a, b: x.b, d, look: [-d[1] * s, d[0] * s] };
  }
  function recordOf(x, f) {
    const s = sheet(), o = { name: f.name || '', depth: mm(f.depth) > 0 ? mm(f.depth) : 0, scale: Number(f.scale) || 0, shape: x.shape, on: f.on === 'here' ? s.id : f.on || null, ...(f.on === 'here' && s.own ? { onOwn: s.own } : {}) };
    if (x.keep) {   // its words only: it stays where it was cut
      const w = x.was, out = { ...w, name: o.name, scale: o.scale || undefined, on: o.on, onOwn: o.onOwn || (o.on === w.on ? w.onOwn : undefined) };
      if (w.kind === 'section') Object.assign(out, { depth: o.depth || undefined, dir: x.dir === x.dir0 ? w.dir : -(w.dir || 1) }); else { out.shape = x.shape; const v = s.views.find((q) => q.id === w.src?.view); if (w.kind === 'detail' && !o.scale && !w.auto && v) out.auto = scaleFor(w.r, v, KIT); }
      return out;
    }
    if (x.kind === 'section') return newSection(s, x.view, [x.a, x.b], x.dir, o, now());
    if (x.kind === 'detail') return newDetail(s, x.view, x.a, reach(x), o, now());
    const look = lookOf(f.look), own = f.of === 'sheet' ? s : null, cut = mm(f.near);
    if (!look) return null;
    if (f.cut && cut !== null) o.near = /^(level|grid):/.test(f.look) ? nearOf(f.look, cut) : cut;
    const out = newSaved(own, look, o, now());
    return out;
  }
  /** The directions a saved view can have: as the 3D view is now, plans at a level, elevations at a grid line, the sides. */
  function lookOf(key) {
    if (key === 'eye') return app.eye?.() || null;
    if (key === 'kept') return ask?.kept || null;
    if (/^grid:[ap]\d/.test(key)) { const E = elevationOf(app.model.state, key.slice(5)); return E ? { R: E.R, U: E.U, N: E.N } : null; }
    const q = key.startsWith('level:') ? 'top' : key.startsWith('grid:x') ? 'right' : key.startsWith('grid:') ? 'front' : key, l = LOOKS[q];
    return l ? { ...l, N: cross(l.R, l.U) } : null;
  }
  /** Where along N a view at a level or a grid line is cut: `past` mm before it. */
  function nearOf(key, past) {
    const st = app.model.state, name = key.split(':').slice(1).join(':');
    if (key.startsWith('level:')) return (st.levels.find((l) => l.name === name)?.z ?? 0) + past;
    if (/^[ap]\d/.test(name)) return (elevationOf(st, name)?.at ?? 0) + past;
    const g = st.grids[name[0]]?.find((q) => q.label === name.slice(2));
    return (name[0] === 'x' ? 1 : -1) * (g?.at ?? 0) + past;
  }
  const lookChoices = (own) => {
    const st = app.model.state, out = [];
    if (app.eye?.()) out.push(['eye', tr('uview.ui.look.eye')]);
    if (!own) { for (const l of st.levels) out.push(['level:' + l.name, tr('uview.ui.look.level', { name: l.name })]); for (const a of ['x', 'y']) for (const g of st.grids[a]) out.push(['grid:' + a + ':' + g.label, tr('uview.ui.look.grid', { name: g.label })]); for (const l of straightLines(st)) if (l.grid) out.push(['grid:' + l.key, tr('uview.ui.look.grid', { name: l.say })]); for (const p of st.workPlanes || []) out.push(['grid:' + p.id, tr('wp.plane.named', { name: p.name })]); }
    for (const k of Object.keys(LOOKS)) out.push([k, tr('uview.ui.look.' + k)]);
    return out;
  };

  // ---- the steps ----
  const letGo = () => { ask = null; drag = null; note = ''; host.take(null); };
  function start(kindOf, again = null) {
    pick = null; drag = null; note = '';
    ask = { kind: kindOf, step: kindOf === 'saved' ? 'form' : 'a', dir: again?.dir || 1, shape: again?.shape || ask?.shape || 'circle', f: null, ...(again ? { id: again.id, was: again } : {}) };
    if (kindOf === 'saved') toForm();
    host.take(tool); paint(); sync();
    if (ask?.step !== 'form') canvas.focus();
  }
  /** The words that go with what was drawn, filled in; and a sheet with room for it. */
  function toForm() {
    const s = sheet(), state = app.model.state, w = ask.was;
    ask.step = 'form';
    ask.f = w ? { name: w.name, depth: w.depth ? len(w.depth) : '', scale: w.scale ? String(w.scale) : '', on: w.on && sheetOf(onOf(w), app.marks) === s.id ? 'here' : homeless(w, now()) ? 'here' : w.on || viewSheet(1) }
      : { name: nextName(ask.kind, state, s), depth: '', scale: '', on: '' };
    if (ask.kind === 'saved') Object.assign(ask.f, w ? { look: 'kept', of: w.src ? 'sheet' : 'model', cut: Number.isFinite(w.frame.near), near: Number.isFinite(w.frame.near) ? len(w.frame.near) : '', depth: Number.isFinite(w.frame.far) && Number.isFinite(w.frame.near) ? len(w.frame.near - w.frame.far) : '' } : { look: app.eye?.() ? 'eye' : 'top', of: 'model', cut: false, near: '1000', depth: '' });
    if (!ask.f.on) ask.f.on = room();
    ask.focus = true;
  }
  /** 'here' when the sheet has room, else the first sheet of views with room, or a new one. */
  function room() {
    const r = recordOf(ask, { ...ask.f, on: 'here' });
    if (!r) return 'here';
    r.id = 'v0';
    try {
      const c = now(), s = sheet();
      if (r.kind === 'detail' && !r.scale ? suited(r, s.id) : onIt(() => placeFor(r, c, s.items, s.views, s.id))) return 'here';
      return findSheet(r, c, paper());
    } catch { return viewSheet(1); }
  }
  /** A detail with a scale at which its sheet has room for it, where no one gave it one; null when it has none, or there is nothing to choose. */
  function suited(r, on = r.on) {
    const s = sheet(), v = r.kind === 'detail' && !r.scale && !r.at && r.auto && s.views.find((q) => q.id === r.src?.view), find = (here) => roomScale({ ...r, id: r.id || 'v0' }, v, on, now(), here, paper());
    const n = v && (on === s.id ? onIt(() => find(s)) : /^views:/.test(on || '') ? find(null) : null);
    return n ? { ...r, auto: n } : null;
  }
  const places = () => {
    const c = now(), nums = [...new Set([...c.recs.userViews.keys()].map((id) => (id === '' ? viewSheet(1) : id)).filter((id) => id.startsWith('views:')))].map((id) => Number(id.slice(6))).sort((a, b) => a - b);
    let free = 1;
    while (nums.includes(free)) free++;
    const s = sheet(), out = [['here', tr('uview.ui.here', { sheet: s.number || s.mark || '' })]];
    for (const n of nums) if (viewSheet(n) !== s.id) out.push([viewSheet(n), sheetNumber(viewSheet(n), c)]);
    if (viewSheet(free) !== s.id) out.push([viewSheet(free), tr('uview.ui.new', { sheet: sheetNumber(viewSheet(free), c) })]);
    if (ask?.f?.on && !out.some((o) => o[0] === ask.f.on)) out.push([ask.f.on, sheetNumber(sheetOf({ sheet: ask.f.on, own: ask.was?.onOwn }, app.marks) || ask.f.on, c) || app.dwgSet?.sheets.find((q) => q.id === ask.f.on)?.number || ask.f.on]);
    return out;
  };
  /** What is not right in the words typed, or ''. A sheet has each name of a section or detail once, where it is cut and where it is drawn. */
  function wrong({ kind: k, f, was }) {
    const name = String(f.name || '').trim(), depth = String(f.depth || '').trim(), s = sheet().id, at = (r) => (r.src ? sheetOf(r.src, app.marks) : ''), here = was ? at(was) : s, on = f.on === 'here' ? s : f.on;
    if (!name) return tr('uview.ui.noname');
    if (k === 'section' && f.on !== undefined && [...(sheet().views || []), ...(app.dwgSet?.sheets.find((q) => q.id === on)?.views || [])].some((v) => v.id.toLowerCase() === 'sec:' + name.toLowerCase())) return tr('uview.ui.taken', { name });   // the sheet letters its own sections too
    if ((k !== 'detail' && (k === 'section' || f.cut) && depth && !(mm(depth) >= 1)) || (k === 'saved' && f.cut && mm(f.near) === null)) return tr('uview.ui.depth.bad');
    const twin = k !== 'saved' && records().some((r) => r.kind === k && r.id !== was?.id && r.name.toLowerCase() === name.toLowerCase() && (at(r) === here || targetOf(r) === on));
    return twin ? tr('uview.ui.taken', { name }) : '';
  }
  function make() {
    const x = ask, bad = wrong(x), was = x.was;
    let made = !bad && recordOf(x, x.f);
    if (bad) { note = bad; sync(); return; }
    if (!made) { note = tr('uview.ui.nothing'); sync(); return; }
    if (x.kind === 'saved' && x.f.look === 'kept') made.frame = { ...made.frame, win: was.frame.win };
    if (was) { made.id = was.id; if (was.at && (was.on || '') === (made.on || '')) made.at = was.at; }
    // nothing there: said now, not as an empty place on a sheet
    const seen = resolveView({ ...made, id: made.id || 'v0' }, { ...now() });
    if (!seen.ok) { note = tr(seen.why === 'empty' ? 'uview.ui.empty' : 'uview.ui.nothing'); sync(); return; }
    if (!was || (was.on || '') !== (made.on || '') || was.auto !== made.auto) made = suited(made) || made;   // it keeps the scale it gets now
    let id = null;
    const ok = commit(tr(was ? 'uview.undo.change' : 'uview.undo.' + x.kind, { name: made.name }), (tx) => { id = tx.setSheetRecord('userViews', made); });
    if (!ok) return;
    letGo();
    pick = { id, part: viewBox(id) ? 'view' : 'cut' };
    full(id, made);
    paint(); sync(); canvas.focus();
  }
  /** The sheet chosen may be full at that scale: said at once, whichever sheet it is. */
  function full(id, r) {
    if ([sheet(), ...(app.dwgSet?.sheets || [])].some((q) => q?.orphans?.some((o) => o.list === 'userViews' && o.id === id && /^(room|full)$/.test(o.why)))) { note = tr('uview.ui.noroom', { name: words(r) }); pick = null; sync(); }
  }
  const words = (r) => ({ section: () => tr('uview.ui.a.section', { name: r.name }), detail: () => tr('uview.ui.a.detail', { name: r.name }), saved: () => r.name })[r.kind]();
  const save = (r, label) => commit(tr(label, { name: r.name }), (tx) => tx.setSheetRecord('userViews', r));
  function moveView(id, [dx, dy]) {
    const v = viewBox(id), r = rec(id);
    if (!v || !r) return;
    save({ ...r, at: [r1(v.box.x0 + v.mid[0] + dx), r1(v.box.y0 + v.mid[1] + dy)] }, 'uview.undo.move');
  }
  /** A cut or circle dragged: drawn anew where it is now, all its words kept. */
  function dragged(d) {
    const r = rec(d.id), q = d.q, [dx, dy] = d.d, s = sheet(), c = now(), o = { name: r.name, depth: r.depth, scale: r.scale, on: r.on, onOwn: r.onOwn, shape: r.shape };
    let made;
    if (r.kind === 'section') {
      const { a, b } = ends(d);
      const flip = Math.sign(q.v.bx * q.v.by) * Math.sign(-q.d[1] * q.look[0] + q.d[0] * q.look[1]);
      made = newSection(s, q.v.id, [a, b], flip, o, c);
    } else { const { c: at, rx } = ends(d); made = newDetail(s, q.v.id, at, rx, o, c); if (made) { made.r = d.grip !== 'edge' ? r.r : r.r * rx / q.rx; if (!r.scale) made.auto = d.grip !== 'edge' ? r.auto : scaleFor(made.r, q.v, c.kit); } }
    if (!made || !dx && !dy) return;
    made = { ...made, id: r.id, ...(r.at ? { at: r.at } : {}) };
    if (r.kind === 'detail' && d.grip === 'edge') made = suited(made) || made;
    if (save(made, 'uview.undo.cut') !== false) full(r.id, r);
  }
  function ends({ q, grip, d: [dx, dy], p, e }) {
    const by = (w) => [w[0] + dx, w[1] + dy];
    if (q.c) return grip === 'edge' ? { c: q.c, k: Math.max(0.1, dist([p[0] + dx, p[1] + dy], q.c) / Math.max(0.5, dist(p, q.c))), get rx() { return q.rx * this.k; }, get ry() { return q.ry * this.k; } } : { c: by(q.c), rx: q.rx, ry: q.ry };
    if (grip === 'a') return { a: level(q.b, by(q.a), e), b: q.b };
    if (grip === 'b') return { a: q.a, b: level(q.a, by(q.b), e) };
    return { a: by(q.a), b: by(q.b) };
  }
  function drop(ids) { const r = rec(ids[0]); pick = null; if (r) commit(tr('uview.undo.delete', { name: r.name }), (tx) => tx.dropSheetRecords('userViews', ids)); }
  /** Shows the sheet a view is on, or the one it was cut on, in the Drawings window. */
  function goTo(id) {
    const box = dialog()?.querySelector('[data-dwg-sheet]'), i = app.dwgSet?.sheets.findIndex((s) => s.id === id) ?? -1;
    if (!box || i < 0) return false;
    box.value = String(i); box.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }
  const targetOf = (r) => (r.on ? sheetOf(onOf(r), app.marks) : viewSheet(1)) || '';

  const tool = {
    id: 'uview',
    hit: (p) => find(p),
    down(p, e) {
      if (ask) {
        if (ask.step === 'form') {   // a click on one side of the cut: look that way
          if (ask.kind === 'section' && ask.a) { const s = (ask.b[0] - ask.a[0]) * (p[1] - ask.a[1]) - (ask.b[1] - ask.a[1]) * (p[0] - ask.a[0]), v = sheet().views.find((q) => q.id === ask.view); if (s) { ask.dir = Math.sign(s) * Math.sign(v.bx * v.by); paint(); } }
          return false;
        }
        if (ask.step === 'a') {
          const v = viewUnder(p);
          if (!v || !v.R) { note = tr('uview.ui.noview'); sync(); return false; }
          note = ''; ask.view = v.id; ask.a = p; ask.b = p; ask.step = 'b'; ask.held = true;
          paint(); sync();
          return true;
        }
        return finish(p, e), false;
      }
      const h = find(p);
      note = '';
      pick = h ? { id: h.id, part: h.part } : null;
      if (!h) return false;
      drag = { ...h, p, d: [0, 0], q: h.part === 'cut' ? cutAt(rec(h.id)) : null };
      return true;
    },
    move(p, e) {
      if (ask?.step === 'b') { ask.b = ask.kind === 'section' ? level(ask.a, p, e) : p; paint(); return; }
      if (drag) { drag.d = [p[0] - drag.p[0], p[1] - drag.p[1]]; drag.e = e; paint(); }
    },
    up(p, e) {
      if (ask?.step === 'b' && ask.held) { ask.held = false; if (p && dist(p, ask.a) > 4) finish(p, e); return; }   // dragged from end to end; else the second click
      const d = drag;
      drag = null;
      if (!d || !d.d || Math.hypot(...d.d) < 0.5) { paint(); return; }
      if (d.part === 'view') moveView(d.id, d.d); else dragged(d);
      paint();
    },
    cancel() { drag = null; if (ask?.step === 'b') ask.held = false; },
    again(p) { if (drag) drag.p = p; else if (ask?.step === 'b' && ask.held) { ask.a = p; ask.b = p; } },
    key(e) {
      if (ask) { if (e.key === 'Escape') { letGo(); paint(); sync(); return true; } return false; }
      if (!pick) return false;
      const step = e.shiftKey ? 5 : 1, by = { ArrowUp: [0, step], ArrowDown: [0, -step], ArrowLeft: [-step, 0], ArrowRight: [step, 0] }[e.key];
      if (by && pick.part === 'view') moveView(pick.id, by);
      else if (e.key === 'Delete' || e.key === 'Backspace') drop([pick.id]);
      else if (e.key === 'Escape') { pick = null; paint(); sync(); } else return false;
      return true;
    },
    leave() { if (ask) letGo(); pick = null; drag = null; note = ''; },
    changed() { cached = null; drag = null; note = ''; if (pick && (!rec(pick.id) || pick.part === 'view' && !viewBox(pick.id))) pick = null; if (ask?.was && !rec(ask.was.id)) letGo(); if (ask?.view && !sheet()?.views?.some((v) => v.id === ask.view)) letGo(); },
    paint() {
      try {
        if (ask) {
          if (ask.kind === 'saved' || !ask.a) return null;
          if (dist(ask.a, ask.b) < 0.5) return { marks: [ask.a], dots: [] };
          return { items: cutItems({ kind: ask.kind, name: ask.f?.name || nextName(ask.kind, app.model.state, sheet()), shape: ask.shape, on: !ask.f || ask.f.on === 'here' ? sheet().id : ask.f.on }, markOf(ask), sheet().id, now()) };
        }
        const r = pick && rec(pick.id);
        if (!r) return null;
        if (pick.part === 'view') { const v = viewBox(r.id); return v ? { box: v.box, dx: drag?.d[0] || 0, dy: drag?.d[1] || 0 } : null; }
        const q = drag?.q ? { ...drag.q, ...lined(ends(drag), drag.q) } : cutAt(r);
        return q ? { items: cutItems(r, q, sheet().id, now()) } : null;
      } catch { return null; }   // a highlight never keeps the sheet from being shown
    },
    panel,
  };
  /** A dragged line's direction and side go with it. */
  const lined = (x, q) => { if (!x.a) return { c: x.c, rx: x.rx, ry: x.ry }; const L = dist(x.a, x.b) || 1, d = [(x.b[0] - x.a[0]) / L, (x.b[1] - x.a[1]) / L], s = Math.sign(-q.d[1] * q.look[0] + q.d[0] * q.look[1]) || 1; return { ...x, d, look: [-d[1] * s, d[0] * s] }; };
  function finish(p, e) {
    ask.b = ask.kind === 'section' ? level(ask.a, p, e) : p;
    if (dist(ask.a, ask.b) < 1.5) { note = tr('uview.ui.short'); sync(); return; }
    note = ''; toForm(); paint(); sync();
  }

  // ---- the bar ----
  const button = (text, fn, more = {}) => { const { title, pressed, ...o } = more, b = el('button', { type: 'button', className: 'btn-line btn-sm-dc', ...o }, text); if (title) b.title = title; if (pressed !== undefined) b.setAttribute('aria-pressed', String(pressed)); b.addEventListener('click', fn); return b; };
  function field(label, input) { return el('label', { className: 'dc-uview-f' }, label + ' ', input); }
  function input(key, more = {}) { const i = el('input', { type: 'text', className: 'dc-uview-i', value: ask.f[key] || '', autocomplete: 'off', ...more }); i.dataset.uview = key; i.addEventListener('input', () => { if (ask) { ask.f[key] = i.value; paint(); } }); return i; }
  function select(key, list, after = null) { const s = el('select', { className: 'dc-uview-i' }, ...list.map(([v, text]) => el('option', { value: v }, text))); s.dataset.uview = key; s.value = ask.f[key]; s.addEventListener('change', () => { if (ask) { ask.f[key] = s.value; after?.(); paint(); sync(); } }); return s; }
  function form() {
    const box = el('span', { className: 'dc-uview', role: 'group' }), own = /^(assembly|shop):/.test(sheet().id);
    box.setAttribute('aria-label', tr('uview.ui.form'));
    box.append(field(tr('uview.ui.name'), input('name', { maxLength: 40, size: ask.kind === 'saved' ? 14 : 4 })));
    if (ask.kind === 'saved') {
      if (own || ask.f.of === 'sheet') box.append(field(tr('uview.ui.of'), select('of', [['model', tr('uview.ui.of.model')], ...(own ? [['sheet', tr('uview.ui.of.sheet', { name: sheet().title || sheet().mark || '' })]] : [])], () => { panelKey = ''; if (/^(level|grid):/.test(ask.f.look)) ask.f.look = 'top'; })));
      box.append(field(tr('uview.ui.look'), select('look', [...(ask.was ? [['kept', tr('uview.ui.look.kept')]] : []), ...lookChoices(ask.f.of === 'sheet')], () => { panelKey = ''; })));
      const c = el('input', { type: 'checkbox', checked: !!ask.f.cut }); c.dataset.uview = 'cut';
      c.addEventListener('change', () => { ask.f.cut = c.checked; panelKey = ''; sync(); });
      box.append(el('label', { className: 'dc-uview-f' }, c, ' ' + tr('uview.ui.cut')));
      if (ask.f.cut) box.append(field(tr(/^(level|grid):/.test(ask.f.look) ? 'uview.ui.near.past' : 'uview.ui.near'), input('near', { size: 7 })));
      if (ask.f.cut) box.append(field(tr('uview.ui.depth'), input('depth', { size: 7, placeholder: tr('uview.ui.depth.all') })));
    }
    if (ask.kind === 'section') box.append(field(tr('uview.ui.depth'), input('depth', { size: 7, placeholder: tr('uview.ui.depth.all') })), button(tr('uview.ui.turn'), () => { ask.dir = -ask.dir; paint(); }, { title: tr('uview.ui.turn.title') }));
    if (ask.kind === 'detail') { const s = el('select', { className: 'dc-uview-i' }, el('option', { value: 'circle' }, tr('uview.ui.circle')), el('option', { value: 'rect' }, tr('uview.ui.box'))); s.dataset.uview = 'shape'; s.value = ask.shape; s.addEventListener('change', () => { ask.shape = s.value; paint(); }); box.append(field(tr('uview.ui.shape'), s)); }
    box.append(field(tr('uview.ui.scale'), select('scale', [['', tr('uview.ui.scale.auto')], ...[...new Set([...SCALES, Number(ask.f.scale)])].filter(Boolean).sort((a, b) => a - b).map((n) => [String(n), '1:' + n])])), field(tr('uview.ui.on'), select('on', places())));
    box.append(button(tr(ask.was ? 'uview.ui.save' : 'uview.ui.make'), make, { className: 'btn-line btn-sm-dc dc-uview-go' }), button(tr('uview.ui.cancel'), () => { letGo(); paint(); sync(); canvas.focus(); }));
    // the keys stay in the bar: Escape leaves it and not the window, Enter is Add
    box.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); letGo(); paint(); sync(); canvas.focus(); } else if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') { e.preventDefault(); make(); } });
    return box;
  }
  const whyOf = (o) => tr({ on: 'uview.why.on', sheet: 'uview.why.sheet', cut: 'uview.why.cut', empty: 'uview.why.empty', room: 'uview.why.room', full: 'uview.why.full', view: 'uview.why.view' }[o.why] || 'uview.why.part');
  function panel(slot) {
    const s = sheet();
    slot.hidden = !s?.views;
    if (!s?.views) { slot.replaceChildren(); panelKey = ''; return; }
    const r = pick && rec(pick.id);
    host.say(note || (ask ? tr(ask.step === 'form' ? 'uview.say.form.' + ask.kind : 'uview.say.' + ask.kind + '.' + ask.step) : r ? tr(pick.part === 'view' ? 'uview.say.view' : 'uview.say.cut', { name: words(r) }) : ''));
    // built again only when something else is to be in it, so what is being typed stays
    const key = JSON.stringify([s.id, ask && [ask.kind, ask.step, ask.id, ask.f?.look && ask.f.of, !!ask.f?.cut], r && [r.id, r.name, pick.part, targetOf(r)], 0]);
    if (key === panelKey && slot.childElementCount) return;
    panelKey = key;
    const kids = [];
    if (ask?.step === 'form') kids.push(form());
    else if (ask) kids.push(...(ask.kind === 'detail' ? ['circle', 'rect'].map((k) => button(tr(k === 'circle' ? 'uview.ui.circle' : 'uview.ui.box'), () => { ask.shape = k; panelKey = ''; paint(); sync(); }, { pressed: ask.shape === k })) : []), button(tr('uview.ui.cancel'), () => { letGo(); paint(); sync(); canvas.focus(); }));
    else {
      for (const k of ['section', 'detail', 'saved']) kids.push(button(tr('uview.ui.add.' + k), () => start(k), { title: tr('uview.ui.add.' + k + '.title') }));
      if (r) {
        kids.push(button(tr('uview.ui.edit'), () => editIt(r)));
        const to = pick.part === 'view' ? (r.src ? sheetOf(r.src, app.marks) : '') : targetOf(r);
        if (kind === 'dwg' && to && to !== s.id && app.dwgSet?.sheets.some((q) => q.id === to)) kids.push(button(tr('uview.ui.go', { sheet: app.dwgSet.sheets.find((q) => q.id === to).number }), () => goTo(to)));
        else if (kind === 'shop' && pick.part === 'cut' && to.startsWith('views:')) kids.push(el('span', {}, tr('uview.ui.inset', { sheet: sheetNumber(to, now()) })));
        kids.push(button(tr('uview.ui.delete'), () => drop([r.id])));
      }
    }
    slot.replaceChildren(...kids);
    if (ask?.focus) { ask.focus = false; slot.querySelector('[data-uview="' + (ask.kind === 'section' ? 'depth' : 'name') + '"]')?.focus(); }
  }
  /** The ones with nothing to hold on to, those of the sheets of views on every sheet: to attach again, to put on another sheet, or to delete (sheet-tools.js). */
  tool.lost = () => {
    const s = sheet();
    if (!s?.views) return [];
    const all = [...[s, ...(kind === 'dwg' ? (app.dwgSet?.sheets || []).filter((q) => q !== s && q.id.startsWith('views:')) : [])].flatMap((q) => (q.orphans || []).map((o) => (q !== s && o.why === 'room' ? { ...o, why: 'full' } : o))).filter((o) => o.list === 'userViews' && rec(o.id)), ...records().filter((x) => homeless(x, now())).map((x) => ({ id: x.id, why: 'on' }))].filter((o, i, all) => all.findIndex((q) => q.id === o.id) === i);
    return all.map((o) => {
      const x = rec(o.id), held = /^(room|full)$/.test(o.why) || (o.why === 'on' && resolveView(x, now()).ok), again = x.kind !== 'saved' && o.why !== 'cut' && !held;   // held: it needs another sheet only
      return { title: tr('lost.views'), n: 1, words: words(x), why: whyOf(o), acts: [...(again ? [[tr('uview.ui.again'), () => start(x.kind, x), true]] : []), ...(held ? [[tr('uview.ui.other'), () => away(x)]] : []), [tr('uview.ui.delete'), () => drop([x.id])]] };
    });
  };
  /** To a sheet of views with room for it. */
  function away(x) { save({ ...x, on: findSheet(x, now(), paper()), onOwn: undefined, at: undefined }, 'uview.undo.move'); }
  /** The words of one again; where its cut is on this sheet, with its mark. */
  function editIt(r) {
    const q = r.kind !== 'saved' && cuts().includes(r) ? cutAt(r) : null;
    ask = { kind: r.kind, step: 'form', dir: 1, shape: r.shape || 'circle', was: r, id: r.id };
    if (r.kind === 'saved') ask.kept = keptLook(r); else ask.keep = true;
    if (q) { ask.view = q.v.id; ask.a = q.a || q.c; ask.b = q.b || [q.c[0] + q.rx, q.c[1]]; if (q.a) ask.dir = Math.sign(q.v.bx * q.v.by) * Math.sign(-q.d[1] * q.look[0] + q.d[0] * q.look[1]); else ask.mark = q; }
    ask.dir0 = ask.dir;
    toForm(); host.take(tool); paint(); sync();
  }
  const keptLook = (r) => { const v = resolveView(r, now()); return v.ok ? { R: v.R, U: v.U, N: v.N } : null; };
  return tool;
}
