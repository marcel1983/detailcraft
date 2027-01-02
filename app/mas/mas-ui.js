/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mas/mas-ui.js — the wall of block or brick (mas-rec.js) on the screen: drawn by clicks, its doors and windows, its grips, its panel with what would avoid the cuts, and made from a generic wall.
 * The body of it is that of a generic wall, so what gwall-ui.js and gwall-edit.js have is used here on bodyOf(w). mountMasonry(ctx) is called once by start(), after mountGwall.
 *
 *   click(n)  hover(n)  options()  key(e)  endChain()  back()  how()  toolStarted(t)  started()  refreshed()  grips      as in gwall-ui.js, for the tools mwall and mtie
 *   over(l, at)             for the tool of openings: the wall of pieces under a place of the view, when it is nearer than what `at` found → { w, p, mas: true } or null. at.gw: a generic wall found it
 *   openShown(g)  openDo(g)  inHole(l)       as in gwall-ui.js
 *   props(w)                its panel                   describe(id)  what the status line says of it
 *   detail(g)               for the panel of a generic wall of masonry: the line, the list of pieces and the button that lays it by pieces
 *   problems()              for the Problems panel
 *
 * Each wall of a chain is one undo step. What needs no cut is offered, with the length it asks for, and never done by itself. Castillos and dalas: confined-ui.js, which also has the tool mtie. No strength: the panel says so.
 */
import { el } from '../ui-util.js';
import { t as tr } from '../i18n.js';
import { withUnits } from '../dim-style.js';
import { geoOf, pointAt, LIMITS as WALL } from '../gwall.js';
import { openingOn, fitOn, dragOpenOn, dragEndOn, gripsOn, wallOn } from '../gwall-edit.js';
import { strip, bodyShape, gapShape, inGap, catchEnd, sides, openingForm } from '../gwall-ui.js';
import { TO_HEIGHT, MIN_WALL, baseTop } from '../rc-place.js';
import { pointAgain, pxSize } from '../rc-place-ui.js';
import { LIMITS, bodyOf, checkMasonry, patchMasonry } from './mas-rec.js';
import { piecesIn, pieceOf, jointOf, sameSizes, toVerify } from './mas-pieces.js';
import { advise, countOf, layOf } from './mas-lay.js';
import { confinedOf, confinedCount } from './confined.js';   // with castillos and dalas
import { kept } from './confined-edit.js';
import { mountConfined, confWith } from './confined-ui.js';
import { masonryProblems } from './mas-list.js';
import { masName, pieceText, whyText } from './mas-words.js';

const REACH = 8, CATCH = 10, NEAR_T = 15, NOTES = 12;   // pixels; mm between the thickness of a generic wall and that of the piece that is offered for it
const r1 = (v) => String(Math.round(v * 10) / 10 + 0), ten = (v) => Math.round(v / 10) * 10 + 0, TYPED = 'other';

export function mountMasonry(ctx) {
  const { ST, opts, print, edit } = ctx;
  const o = opts.mwall = { piece: '', l: 390, h: 190, t: 120, from: '', height: 3000, side: '', base: '', joint: 10, head: 10, bond: 'running', start: 'a', at: 0, waste: { pieces: NaN, mortar: NaN }, mortar: NaN, name: '', conf: null };   // conf: null, or what a wall drawn now says of its castillos and dalas
  const chosen = new Map(), unfolded = new Set();   // the piece picked in the panel of a generic wall, by its id; the openings open in the panel
  let chain = null, mine = null, more = false, held = null, was = null;   // chain: { model, first, z, walls: [{ id, from }] }

  const list = () => ST.model.state.masonry || [], rec = (id) => list().find((w) => w.id === id) || null, plan = () => ST.view?.mode === 'plan', levelZ = () => ST.view.modeOpts.level?.z ?? 0;
  const away = (w) => !!ST.view?.hiddenPhases?.has(w.phase || 1) || !!ST.hidden?.off?.('masonry:' + w.id), px = (p) => pxSize(ST.view, p), seen = () => list().filter((w) => !away(w)).map((w) => ({ ...bodyOf(w), id: w.id, phase: w.phase }));
  const tell = (text) => { print(text); ST.workspace?.refresh(); }, inUnits = (fn) => withUnits(ST.inForce?.dims, fn), nameOf = (p) => inUnits(() => pieceText(p)), lenOf = (w) => geoOf(bodyOf(w)).L;
  const offered = () => piecesIn(ST.inForce?.dims?.units);

  /** As in gwall-ui.js: only what was put in the lines of the view here is taken off. */
  function show(lines, quads = []) {
    const v = ST.view; if (!v) return;
    if (v.preview?.length && v.preview !== mine) { if (mine) { v.previewFill = null; mine = null; } return; }
    if (lines?.length) { v.preview = mine = lines; v.previewFill = { quads, mark: false }; } else { if (mine) v.previewFill = null; if (mine && v.preview === mine) v.preview = null; mine = null; }
  }

  // ---------------------------------------------------------------- drawn by clicks
  const pieceNow = () => (o.piece === TYPED ? { l: o.l, h: o.h, t: o.t, ...(o.from ? { from: o.from } : {}) } : pieceOf(o.piece));
  function takePiece(key) {
    const was = o.piece && o.piece !== TYPED ? pieceOf(o.piece) : null; o.piece = key;
    if (key === TYPED) { if (was) Object.assign(o, { l: was.l, h: was.h, t: was.t }); return; }
    const j = jointOf(pieceOf(key)), old = was ? jointOf(was) : 10; if (o.joint === old) o.joint = j; if (o.head === old) o.head = j;   // a joint that was typed stays
  }
  function known() { if (!o.piece) { const p = offered()[0]; o.piece = p.key; o.joint = o.head = p.joint; } if (!ST.model.state.levels.some((l) => l.name === o.base)) o.base = ''; }
  function heights(z) { const r = baseTop(ST.model.state.levels, z, { base: o.base, to: TO_HEIGHT, height: Math.max(MIN_WALL, o.height) }); return r.why ? r : { z0: r.z0, z1: r.z0 + o.height }; }
  function wallTo(b) {
    const Z = heights(chain.z), a = ST.pending?.p || chain.first, W = o.waste, n = (v) => (v > 0 ? v : undefined); if (Z.why) return Z;
    return checkMasonry({ a: [a[0], a[1]], b: [b[0], b[1]], side: o.side || undefined, ...Z, piece: pieceNow(), joint: o.joint, head: o.head, bond: o.bond, start: o.start === 'at' ? o.at : o.start, name: o.name || undefined, waste: n(W.pieces) || n(W.mortar) ? { pieces: n(W.pieces), mortar: n(W.mortar) } : undefined, mortar: n(o.mortar), ...(o.conf ? { way: 'confined', conf: o.conf } : {}) });
  }
  const waits = () => tr(!chain ? 'app.tool.how.mwall' : chain.walls.length ? 'gwall.next' : 'gwall.first'), how = () => (ST.tool === 'mwall' ? waits() : ties.how());
  function begin(p) { ST.pending = { p }; if (ST.view) ST.view.rubberFrom = p; }
  function drop() { if (chain) { ST.pending = null; if (ST.view) ST.view.rubberFrom = null; } chain = null; show(null); }
  function stop(text) { drop(); ST.view?.drawOverlay(); ctx.renderProps(); tell(text); }
  function redraw() { show(null); if (chain) hover(ST.view?.hoverNode || null); ST.view?.drawOverlay(); }
  const closes = (n) => !!chain?.walls.length && pointAgain(ST.view, n, chain.first);

  function click(n) {
    if (!chain) {
      known(); const Z = heights(n.p[2]); if (Z.why) { print(whyText(Z)); return; }
      chain = { model: ST.model, first: [...n.p], z: n.p[2], walls: [] }; begin([...n.p]); ST.view?.drawOverlay(); ctx.renderProps(); tell(waits()); return;
    }
    const closed = closes(n); if (closed && chain.walls.length === 1) { stop(tr('rc.draw.chain-end')); return; }   // back over the only wall there is
    const b = closed ? chain.first : n.p, W = wallTo(b), from = ST.pending?.p || chain.first; if (W.why) { print(whyText(W)); return; }
    const id = edit(tr('mas.undo.add'), (tx) => tx.addMasonry({ ...W.w, phase: ST.curPhase })); if (!id || !chain) return;
    o.name = ''; if (o.piece !== TYPED) o.last = o.piece;   // the name was of this one
    if (closed) { stop(tr('mas.done') + ' ' + tr('mas.corners') + ' ' + tr('rc.draw.chain-end')); return; }
    chain.walls.push({ id, from }); begin([b[0], b[1], chain.z]); show(null); ST.view?.drawOverlay(); ctx.renderProps(); tell(tr('mas.done') + ' ' + waits());
  }
  /** One step back: the last wall, the first point. */
  function stepBack() {
    const last = chain?.walls.at(-1); if (!chain) return; if (!last) { stop(tr('app.place.cancelled')); return; }
    if (ST.model.undoStack.at(-1)?.label === tr('mas.undo.add')) ctx.act('undo');   // refreshed() takes it off the chain
    if (chain && !rec(last.id)) { tell(waits()); return; } if (chain) stop(tr('rc.draw.chain-end'));   // something else was done since: that is not taken back here
  }
  function hover(n) {
    if (ST.tool !== 'mwall') return; if (!n || !chain || !ST.pending) { show(null); return; }
    const W = wallTo(closes(n) ? chain.first : n.p), s = W.ok && bodyShape(bodyOf(W.w), plan()); show(s && s.lines, s ? s.quads : []);
  }
  function endChain() { if (ST.tool !== 'mwall' || !chain) return false; stop(tr('rc.draw.chain-end')); return true; }
  function key(e) {
    if (ST.tool !== 'mwall' || !chain) return false;
    if (e.key === 'Backspace') { e.preventDefault(); stepBack(); return true; }
    if (e.key !== 'Enter' || e.target?.closest?.('button, summary, a, input, select, textarea')) return false;
    e.preventDefault(); return endChain();
  }
  function back() { if (ST.tool !== 'mwall' || !chain) return false; stop(tr(chain.walls.length ? 'rc.draw.chain-end' : 'app.place.cancelled')); return true; }
  function toolStarted(t) { drop(); if (t === 'mwall') known(); ties.toolStarted(t); }
  const started = () => tell(how());
  function refreshed() {
    if (chain && chain.model !== ST.model) drop();
    if (chain) { let last = null; while (chain.walls.length && !rec(chain.walls.at(-1).id)) last = chain.walls.pop(); if (last) begin(last.from); }   // undone: the next one starts where it did
    if (ST.tool === 'mwall') known();
    if (held && !heldOf(held.g)) print(lostSaid(held.g));
    show(null); if (chain) hover(ST.view?.hoverNode || null);
  }

  // ---------------------------------------------------------------- its boxes, in the tool and in the panel
  const note = (text, data = {}) => el('p', { className: 'dc-note', dataset: data }, text), button = (text, data, onclick, cls = 'btn-line btn-sm-dc', title = '') => el('button', { type: 'button', className: cls, dataset: data, onclick, ...(title ? { title } : {}) }, text);
  const inMm = (k) => tr('mas.mm', { what: tr(k) }), inPercent = (k) => tr('mas.percent', { what: tr(k) });
  /** The list of pieces, and the sizes of a typed one. v: { key, l, h, t, from }; pick(key), size(k, v). */
  function pieceRows(id, v, pick, size) {
    return [...ctx.field(tr('mas.f.piece.key'), ctx.selectIn([...offered().map((p) => [p.key, nameOf(p)]), [TYPED, tr('mas.piece.other')]], v.key, pick, { id: id + 'piece' })),
      ...(v.key !== TYPED ? [] : [['l', LIMITS.l0, LIMITS.l1], ['h', LIMITS.h0, LIMITS.h1], ['t', LIMITS.t0, LIMITS.t1]].flatMap(([k, min, max]) => ctx.field(inMm('mas.f.piece.' + k), ctx.numIn(v[k], (x) => size(k, x), { id: id + k, min, max })))),
      ...(v.key !== TYPED ? [] : ctx.field(tr('mas.f.piece.from'), ctx.textIn(v.from || '', (x) => size('from', x), { id: id + 'from', max: LIMITS.from })))];
  }
  /** Joints, bond, where course 1 begins, waste and mortar. v: the record's fields, start as 'a', 'b' or 'at'; set(field, value). */
  function layRows(id, v, set) {
    const N = (label, value, fn, k, x = {}) => ctx.field(label, ctx.numIn(value, fn, { id: id + k, ...x })), J = { min: LIMITS.joint0, max: LIMITS.joint1 }, W = { min: 0, max: LIMITS.waste, empty: true, plain: true };
    return [...N(inMm('mas.f.joint'), v.joint, (x) => set('joint', x), 'joint', J), ...N(inMm('mas.f.head'), v.head, (x) => set('head', x), 'head', J),
      ...ctx.field(tr('mas.f.bond'), ctx.selectIn([['running', tr('mas.v.bond.running')], ['stack', tr('mas.v.bond.stack')]], v.bond, (x) => set('bond', x), { id: id + 'bond' })),
      ...ctx.field(tr('mas.f.start'), ctx.selectIn([['a', tr('mas.v.start.a')], ['b', tr('mas.v.start.b')], ['at', tr('mas.start.at')]], v.start, (x) => set('start', x), { id: id + 'start' })),
      ...(v.start === 'at' ? N(inMm('mas.start.from'), v.at, (x) => set('at', x), 'at', { min: 0 }) : []),
      ...N(inPercent('mas.f.waste.pieces'), v.waste?.pieces, (x) => set('waste', { ...v.waste, pieces: x }), 'waste', W), ...N(inPercent('mas.f.waste.mortar'), v.waste?.mortar, (x) => set('waste', { ...v.waste, mortar: x }), 'waste-mortar', W), ...N(tr('mas.mortar.l'), v.mortar, (x) => set('mortar', x), 'mortar', { min: 0, max: LIMITS.mortar, empty: true, plain: true })];
  }
  const fold = (rows) => el('details', { className: 'dc-bg-more', open: more, dataset: { masMore: '' }, ontoggle: (e) => { more = e.target.open; } }, el('summary', {}, tr('mas.more')), el('div', { className: 'dc-props' }, ...rows));
  const says = (piece, bare = true) => [...(toVerify(piece) ? [note(tr('mas.proposal'), { masProposal: '' })] : []), ...(bare ? [note(tr('mas.nobars') + ' ' + tr('mas.cast', { tool: tr('rc.kind.wall') }))] : [note(tr('mas.limits'))])];

  /** The choice "with castillos and dalas" and what is asked first of them; the rest of it is folded. */
  const confRows = (id, conf, set, turn) => el('div', { className: 'dc-block', dataset: { masWay: '' } }, ...ties.rows(id, conf, set, turn), ...(conf ? [ties.more(id, conf, set)] : []));

  function options() {
    if (ST.tool === 'mtie') return ties.options(); known(); const set = (k, again) => (v) => { o[k] = v; if (again) ctx.renderProps(); redraw(); }, levels = ST.model.state.levels.map((l) => [l.name, l.name]), typed = o.piece === TYPED;
    const p = el('div', { className: 'dc-props' }, ...pieceRows('dc-mw-', typed ? { key: TYPED, l: o.l, h: o.h, t: o.t, from: o.from } : { key: o.piece }, (k) => { takePiece(k); ctx.renderProps(); redraw(); }, (k, v) => set(k)(v)),
      ...ctx.field(tr('rc.draw.height'), ctx.numIn(o.height, set('height'), { id: 'dc-mw-height', min: WALL.high, max: WALL.tall })));
    const conf = confRows('dc-mw-', o.conf, (k, v) => { o.conf = confWith(o.conf, k, v); if (k === 'class' || k === 'k.lapAt' || k === 'foot') ctx.renderProps(); redraw(); }, (on) => { if (!on) was = o.conf; o.conf = on ? was || {} : null; ctx.renderProps(); redraw(); });
    const rest = fold([...ctx.field(tr('gwall.own'), ctx.textIn(o.name, set('name'), { id: 'dc-mw-name', max: WALL.name })), ...ctx.field(tr('gwall.line'), ctx.selectIn(sides(), o.side, set('side'), { id: 'dc-mw-side' })),
      ...ctx.field(tr('rc.draw.base'), ctx.selectIn([['', tr('rc.draw.base.click')], ...levels], o.base, set('base'), { id: 'dc-mw-base' })), ...layRows('dc-mw-', o, (k, v) => set(k, k === 'start')(v))]);
    return [el('div', {}, p, ...(chain ? [el('div', { className: 'dc-actions' }, button(tr('gwall.finish'), { masEnd: '' }, endChain), button(tr('gwall.back'), { masBack: '' }, stepBack))] : []), conf, rest), ...says(pieceNow(), !o.conf)];
  }

  // ---------------------------------------------------------------- its panel
  const withLength = (w, L) => { const u = geoOf(bodyOf(w)).T(0); return { a: w.a, b: [w.a[0] + u[0] * L, w.a[1] + u[1] * L] }; };
  /** A confined wall is laid between its castillos and dalas: its courses are those of the bay that has most. */
  const isConf = (w) => w.way === 'confined', coursesOf = (w) => { if (!isConf(w)) return layOf(w).N; const C = confinedOf(w, list()); return Math.max(0, ...C.bays.map((b) => C.panels.filter((p) => p.bay === b.i).reduce((n, p) => n + p.lay.N, 0))); };
  function counted(w) { const C = isConf(w) ? confinedCount(w, list()) : countOf(w), cut = C.cuts.reduce((s, q) => s + q.n, 0); return tr('mas.said', { courses: tr('mas.count', { n: coursesOf(w) }), whole: C.whole, half: C.half, cut: cut ? tr('mas.count.cut', { n: cut }) : tr('mas.fit.no') }); }
  /** The button that was pressed is gone with the panel that was drawn: the box of what it changed has the focus. */
  const then = (fn, k) => (e) => { const d = e?.target?.ownerDocument || document; const back = () => { const a = d.activeElement; if (!a || a === d.body) d.getElementById?.('dc-mwp-' + k)?.focus(); }; fn(); back(); setTimeout(back, 0); };   // again a moment later: while the focus is in the panel, it is drawn then (refresh, detailcraft.js)
  /** Where the cuts come from, and the lengths and the joint that avoid them. Each length is tried on the wall first. */
  function advice(w, A, set) {
    if (!A.cut) return []; const now = r1(lenOf(w)) + ' mm', out = [];
    const ways = [A.lower, A.upper].filter((v) => v !== null).map((v) => ({ v, r: patchMasonry(w, withLength(w, v)) })).filter((q) => q.r.ok).map((q) => ({ v: q.v, clean: !(isConf(w) ? confinedCount({ ...q.r.w, id: w.id }, list()) : countOf(q.r.w)).cuts.length })), at = ways.map((q) => r1(q.v) + ' mm');
    if (ways.length) {
      out.push(note(!ways.every((q) => q.clean) ? tr('mas.fit.rest', { l: now, at: at.length > 1 ? tr('mas.fit.or', { a: at[0], b: at[1] }) : at[0] }) : at.length > 1 ? tr('mas.fit.cut', { l: now, lower: at[0], upper: at[1] }) : tr('mas.fit.cut.one', { l: now, at: at[0] }), { masFit: '' }),
        el('div', { className: 'dc-actions' }, ...ways.map((q, i) => button(at[i], { masLen: r1(q.v) }, then(() => set(withLength(w, q.v), () => tr('mas.fit.done', { l: r1(q.v) })), 'len'), undefined, tr('mas.fit.take', { l: r1(q.v) })))));
    } else if (A.line) out.push(note(tr('mas.fit.other'), { masFit: '' })); else if (A.head === null) out.push(note(tr(typeof w.start === 'number' ? 'mas.fit.start' : 'mas.fit.none'), { masFit: '' }));
    if (A.head !== null) out.push(el('div', { className: 'dc-actions' }, el('span', { className: 'dc-note' }, tr('mas.fit.head', { j: r1(A.head) })), button(tr('mas.use'), { masHead: r1(A.head) }, then(() => set({ head: A.head }), 'len'))));
    return out;
  }
  function props(w) {
    const body = bodyOf(w), way = isConf(w) && confinedOf(w, list()).advice, A = isConf(w) ? { cut: !!way, lower: way?.lower ?? null, upper: way?.upper ?? null, line: true, head: null, opens: (w.open || []).map(() => ({ at: null, sill: [], head: [] })) } : advise(w), id = 'dc-mwp-', N = (label, v, fn, k, x = {}) => ctx.field(label, ctx.numIn(v, fn, { id: id + k, ...x })), key = sameSizes(w.piece) ? w.piece.key : TYPED, some = (v) => (v > 0 ? v : undefined);
    const set = (patch, said = () => tr('mas.changed'), label = 'mas.undo.edit') => { const r = edit(tr(label), (tx) => tx.updateMasonry(w.id, kept(w, patch))); if (r !== null) print(said()); else ctx.renderProps(); return r; };
    const fit = (i, patch) => { const r = fitOn(body, { ...w.open[i], ...patch }, i); if (r.why) { print(whyText(r)); ctx.renderProps(); } else set(r.patch, () => (r.pushed ? tr('gwall.pushed') + ' ' : '') + tr('mas.changed'), 'rc.undo.opening'); };
    const pick = (k) => {
      if (k === TYPED) { const { key: _, ...p } = w.piece; set({ piece: p }); return; }
      const p = pieceOf(k), j = jointOf(p), old = jointOf(w.piece); o.last = k; set({ piece: p, ...(w.joint === old ? { joint: j } : {}), ...(w.head === old ? { head: j } : {}) });
    };
    const size = (k, v) => { const { key: _, ...p } = w.piece; set({ piece: { ...p, [k]: v || undefined } }); };
    const begins = typeof w.start === 'number' ? { start: 'at', at: w.start } : { start: w.start, at: 0 };
    const again = (v) => () => { const s = rec(w.id)?.start; return Math.abs(s - v) > 0.05 ? tr('mas.start.same', { m: r1(w.piece.l + w.head), a: r1(v), b: r1(s) }) : tr('mas.changed'); };
    const lay = (k, v) => set(k === 'start' ? { start: v === 'at' ? 0 : v } : k === 'at' ? { start: v } : k === 'waste' ? { waste: some(v.pieces) || some(v.mortar) ? { pieces: some(v.pieces), mortar: some(v.mortar) } : null } : k === 'mortar' ? { mortar: some(v) ?? null } : { [k]: v }, k === 'at' ? again(v) : undefined);
    const conf = confRows(id, isConf(w) ? w.conf : null, (k, v) => set({ conf: confWith(w.conf, k, v) }), (on) => set(ties.turned(w), () => tr(on ? 'mas.conf.on' : 'mas.conf.off'), 'mas.conf.undo.way')), parts = isConf(w) ? ties.panel(w, set) : [];
    const notes = inUnits(() => masonryProblems(ST.model.state)).filter((p) => p.ids.includes(w.id)), refs = [{ kind: 'masonry', id: w.id }];
    return [note(counted(w), { masSaid: '' }), ...advice(w, A, set), ...(notes.length ? [el('ul', { className: 'dc-msgs', dataset: { masNotes: '' } }, ...notes.slice(0, NOTES).map((p) => el('li', {}, p.text)))] : []),
      el('div', { className: 'dc-props', dataset: { masProps: w.id } }, ...pieceRows(id, { ...w.piece, key }, pick, size), ...N(tr('gwall.len'), lenOf(w), (v) => set(withLength(w, v)), 'len', { min: WALL.len }), ...N(tr('rc.draw.height'), w.z1 - w.z0, (v) => set({ z1: w.z0 + v }), 'height', { min: WALL.high, max: WALL.tall })),
      conf, ...parts, el('h4', { className: 'dc-sub' }, tr('rc.open.title', { n: (w.open || []).length })), ...(w.open || []).map((q, i) => opening(w, q, i, A.opens[i], fit, set)), el('div', { className: 'dc-actions' }, button(tr('rc.open.add'), { masOpen: '' }, () => ctx.setTool('opening'))),
      fold([...ctx.field(tr('gwall.own'), ctx.textIn(w.name || '', (v) => set({ name: v }), { id: id + 'name', max: WALL.name })), ...ctx.field(tr('gwall.line'), ctx.selectIn(sides(), w.side || '', (v) => set({ side: v || null }), { id: id + 'side' })), ...N(tr('gwall.z0'), w.z0, (v) => set({ z0: v, z1: w.z1 + v - w.z0 }), 'z0'), ...layRows(id, { ...w, ...begins }, lay)]),
      ...says(w.piece, !isConf(w)), el('div', { className: 'dc-props dc-block' }, ...ctx.phaseField(refs, w.phase || 1)), el('div', { className: 'dc-actions' }, button(tr('app.btn.delete'), { masDelete: '' }, () => ctx.deleteSelection(), 'btn-line btn-sm-dc btn-danger')), ...ctx.xfBlock(refs)];
  }
  /** An opening: its boxes, and where it would meet the joints and the courses. */
  function opening(w, q, i, A, fit, set) {
    const k = w.id + ':' + i, line = (word, values, act, data) => (values.length ? [el('div', { className: 'dc-actions' }, el('span', { className: 'dc-note' }, tr(word)), ...values.map((v) => button(r1(v), { [data]: r1(v) }, then(() => act(v), 'op' + i + '-' + (data === 'masSill' ? 'sill' : 'h')))))] : []);
    const at = A.at === null ? [] : [el('div', { className: 'dc-actions' }, el('span', { className: 'dc-note' }, tr('mas.open.at', { at: r1(A.at) })), button(tr('mas.open.move'), { masOpenAt: r1(A.at) }, then(() => fit(i, { at: A.at }), 'op' + i + '-at')))];
    return openingForm(ctx, { o: q, i, id: 'dc-mwp-op', data: 'masOpening', isOpen: unfolded.has(k), fold: (to) => { if (to) unfolded.add(k); else unfolded.delete(k); }, to: (patch) => fit(i, patch), off: () => { unfolded.clear(); set({ open: w.open.filter((_, j) => j !== i) }, undefined, 'rc.undo.opening'); },
      more: [...at, ...line('mas.open.sill', A.sill, (v) => fit(i, { sill: v }), 'masSill'), ...line('mas.open.head', A.head, (v) => fit(i, { h: v - q.sill }), 'masTop')] });
  }
  const describe = (id) => { const w = rec(id); return w ? tr('mas.ref', { name: masName(w, list()), l: r1(lenOf(w)), h: r1(w.z1 - w.z0), piece: nameOf(w.piece) }) : ''; };

  // ---------------------------------------------------------------- made from a generic wall
  function detail(g) {
    const why = g.rise ? 'curved' : g.tops ? 'sloped' : '', near = (k) => { const p = k && pieceOf(k); return !!p && Math.abs(p.t - g.t) <= NEAR_T; }, first = chosen.get(g.id) || (near(o.last) ? o.last : offered().find((p) => near(p.key))?.key) || '';
    const go = button(tr('mas.detail'), { masDetail: g.id }, () => {
      const p = pieceOf(first), id = p && edit(tr('mas.undo.detail'), (tx) => tx.detailGeneric(g.id, p)); if (!id) return;
      o.last = p.key; chosen.delete(g.id); ctx.setSelection([{ kind: 'masonry', id }]); tell(tr('mas.detail.done') + (Math.abs(p.t - g.t) > 0.5 ? ' ' + tr('mas.detail.thick', { a: r1(g.t), b: r1(p.t) }) : ''));
    }); go.disabled = !!why || !first;
    const pick = ctx.selectIn([...(first ? [] : [['', tr('mas.detail.which')]]), ...offered().map((p) => [p.key, nameOf(p)])], first, (v) => { if (v) chosen.set(g.id, v); ctx.renderProps(); }, { id: 'dc-gwp-piece' }); pick.disabled = !!why;
    return [note(tr('mas.detail.note')), el('div', { className: 'dc-props' }, ...ctx.field(tr('mas.f.piece.key'), pick)), ...(why ? [note(tr('mas.err.' + why), { masWhy: why })] : []), el('div', { className: 'dc-actions' }, go)];
  }

  // ---------------------------------------------------------------- openings by clicks
  function over(l, at) {
    const v = ST.view, walls = v ? seen() : []; if (!walls.length) return null;
    if (plan()) { const z = levelZ(), p = v.rayPlane(l, [0, 0, 1], [0, 0, z]), w = p && wallOn(walls, p, { level: z, reach: at?.gw ? 0 : REACH * px(p), beside: at?.e?.kind === 'wall' ? at.e : null }); return w ? { w, p, mas: true } : null; }
    const under = (mat) => v.pickRef(l, (r) => r?.kind === 'masonry', (m) => m === mat), pieces = under('masonry'), cast = list().some((x) => x.way === 'confined') ? under('concrete') : pieces;   // asked one by one: together the concrete would be taken also behind the pieces
    const hit = !pieces.ref || (cast.ref && v.depthOf(cast.point) < v.depthOf(pieces.point)) ? cast : pieces, w = hit.ref && walls.find((x) => x.id === hit.ref.id); return !w || (at && v.depthOf(at.p) <= v.depthOf(hit.point) + 0.5) ? null : { w, p: hit.point, mas: true };
  }
  const openAt = (g) => openingOn(g.w, g.p, { ...opts.opening, inPlan: plan() }), openShown = (g) => { const r = openAt(g); return r.ok ? gapShape(g.w, r.open, plan()) : null; };
  function openDo(g) { const r = openAt(g); if (r.why) { print(whyText(r)); return; } if (edit(tr('rc.undo.opening'), (tx) => tx.updateMasonry(g.w.id, kept(rec(g.w.id), r.patch))) !== null) print((r.pushed ? tr('gwall.pushed') + ' ' : '') + tr('mas.open.done')); }
  const inHole = (l) => inGap(ST, seen(), l);

  // ---------------------------------------------------------------- grips: the ends, the openings, the top
  const lostSaid = (g) => tr(rec(g.id) ? 'drag.cancel' : 'gwall.err.gone'), heldOf = (g) => { const w = rec(g.id); return w && held?.model === ST.model && JSON.stringify(w) === held.was ? w : null; };
  function dragged(g, w, p) {
    if (g.key) return ties.dragged(g, w, p); const b = bodyOf(w); if (g.i !== undefined) return dragOpenOn(b, g.i, g.part, p);
    if (g.part !== 't') { const r = dragEndOn(b, g.part, catchEnd(ST, p, w.id)); return r.ok ? { ok: true, patch: { a: r.patch.a, b: r.patch.b } } : r; }
    const C = w.piece.h + w.joint, k = Math.round((p[2] - w.z0) / C), near = [...ST.model.state.levels.map((l) => l.z), w.z0 + k * C].filter((z) => Math.abs(z - p[2]) <= CATCH * px(g.p)).sort((x, y) => Math.abs(x - p[2]) - Math.abs(y - p[2]));
    const z1 = Math.abs(p[2] - w.z1) < 0.5 ? w.z1 : near[0] ?? w.z0 + ten(p[2] - w.z0), r = patchMasonry(w, { z1 }); return r.ok ? { ok: true, patch: { z1 } } : r;
  }
  const said = (g, n, r) => (g.key ? ties.said(g, r.v) : g.i !== undefined ? ['at', 'sill', 'w', 'h'].map((k) => tr('rc.open.wall.' + k) + ': ' + r1(r.open[k])).join(' · ') : g.part === 't' ? tr('rc.draw.height') + ': ' + r1(n.z1 - n.z0) : tr('gwall.len') + ': ' + r1(lenOf(n)));
  const grips = {
    list() {
      if (ST.tool !== 'select' || ST.multi.length || ST.sel?.kind !== 'masonry') return []; const w = rec(ST.sel.id); if (!w || away(w) || (plan() && w.z0 >= levelZ() + 1500)) return [];
      const b = bodyOf(w), G = geoOf(b), own = [...gripsOn({ ...b, id: w.id }, { plan: plan() }).filter((g) => !['t0', 't1', 'tp'].includes(g.part)).map(({ gw: _, ...g }) => ({ ...g, mw: true })), ...(isConf(w) ? ties.grips(w) : [])];
      return plan() ? own : [...own, { mw: true, id: w.id, part: 't', p: pointAt(b, G.L / 2, 0, w.z1), n: [...G.N(0), 0] }];
    },
    begin(g) { const w = rec(g.id); held = w ? { model: ST.model, g, was: JSON.stringify(w), p: null } : null; },
    move(g, p) {
      const w = heldOf(g); if (!w) { print(lostSaid(g)); return null; } held.p = p; const r = dragged(g, w, p); if (r.why) { print(r.text || whyText(r)); return null; }
      const n = { ...w, ...r.patch }, b = bodyOf(n); print(said(g, n, r)); if (g.key) return ties.loop(g, w, r.v); if (g.i !== undefined) return gapShape(b, r.open, plan()).loop; if (g.part !== 't') return bodyShape(b, plan()).loop;
      const L = geoOf(b).L, row = (z) => [pointAt(b, 0, 0, z), pointAt(b, L, 0, z)]; return strip(row(n.z0), row(n.z1)).loop;
    },
    end(g) {
      const w = heldOf(g), p = held?.p; held = null; if (!w) { print(lostSaid(g)); return; } if (!p) return; const r = dragged(g, w, p); if (r.why) { print(r.text || whyText(r)); return; }
      if (Object.entries(r.patch).every(([k, v]) => JSON.stringify(w[k] ?? null) === JSON.stringify(v ?? null))) return;
      if (edit(tr(g.key ? 'mas.conf.undo.move' : g.i === undefined ? 'mas.undo.edit' : 'rc.undo.opening'), (tx) => tx.updateMasonry(g.id, kept(w, r.patch))) !== null) { const n = rec(g.id); print((r.pushed ? tr('gwall.pushed') + ' ' : '') + tr('mas.changed') + (n ? ' ' + said(g, n, r) : '')); }
    },
    cancel() { if (held?.p) print(tr('drag.cancel')); held = null; },
  };

  const problems = () => inUnits(() => masonryProblems(ST.model.state)).map((p, i, all) => ({ id: 'masonry:' + p.code + ':' + p.ids.join(':') + ':' + all.slice(0, i).filter((q) => q.code === p.code && q.ids.join() === p.ids.join()).length, code: 'masonry.' + p.code, severity: 'warning', text: p.text, about: p.ids.map((id) => ({ kind: 'masonry', id, label: masName(rec(id), list()) })), source: { kind: 'check', name: 'detailcraft.masonry' } }));
  const ties = mountConfined(ctx, { rec, list, plan, px, over, show, tell, note, button, then, inUnits });   // castillos and dalas
  return { click, hover, options, how, key, endChain, back, toolStarted, started, refreshed, grips, over, openShown, openDo, inHole, props, describe, detail, problems };
}
