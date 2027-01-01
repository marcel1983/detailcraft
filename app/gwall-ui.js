/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gwall-ui.js — the generic wall (gwall.js) on the screen: drawn by clicks, straight or curved, its doors and windows, its grips, where it is divided, its panel.
 * gwall-edit.js has what each does to the wall; this asks, shows and edits. mountGwall(ctx) is called once by start(), after mountRcPlace.
 *
 *   click(n)  hover(n)      a point for the wall in hand, and the outline of what a click there would make
 *   options()               the right-hand panel of the two tools: gwall, gwallcut
 *   key(e)                  Enter ends the chain, Backspace goes one step back → true when it was taken        endChain()  what Enter does, from the box of typed points
 *   back()                  Escape: → false when there is nothing to go back from                             how()       what the tool waits for now, or ''
 *   toolStarted(t)          a tool was chosen          refreshed()  the model changed: an edit, an undo, a colleague's edit, another file
 *   grips                   of the one selected wall, for the view's corner grips: its ends, its arc, its openings, its top
 *   over(l, at)             for the tool of openings (rc-place-ui.js): the generic wall under a place of the view, when it is nearer than what `at` found → { w, p } or null
 *   openShown(g)  openDo(g)  inHole(l)       what an opening there would be, the click, and is the place in an opening already
 *   startCut(id)            the tool that divides this wall        inHand()  its ref while it is divided, for the view's highlight
 *   props(w)                its panel                              describe(id)  what the status line says of it
 *   setShown(on)            the switch of the view                 applyShown()  the same once the setting is another already
 *   thirdPlane()            where the third point of an arc falls: anywhere on the level of its ends, as it is on no grid; null otherwise        thirdOff(p)  no arc goes through this place, so it is not caught
 *
 * Walls go in a chain: each starts where the last one ended, on the base of the first click, and each is one undo step. A curved one takes three clicks: start, end, a point on the arc;
 * with a radius typed in, the third only says the side. The shape can be changed between two walls. It is all for a wall that nothing counts: no bars, no marks, no quantities.
 *
 * For a wall laid by pieces too (mas/mas-ui.js), which has the same body: strip, bodyShape(w, plan), gapShape(w, o, plan), catchEnd(ST, p, skip), inGap(ST, walls, l), sides(), openingForm(ctx, o).
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { straightLines } from './grids.js';
import { levelPlane } from './work-plane.js';
import { topsOf } from './rc/outline.js';
import { TO_HEIGHT, MIN_WALL, OPEN_MIN, baseTop } from './rc-place.js';
import { pointAgain, pxSize } from './rc-place-ui.js';
import { TYPES, OPEN_KINDS, LIMITS, GWALL_T, geoOf, sOf, pointAt, radiusOf, topOf, stations, gwallFrom, arcRise, arcOfRadius, withRadius, nameOf } from './gwall.js';
import { openingOn, fitOn, dragOpenOn, topsOn, peakOn, dragTopOn, dragEndOn, gripsOn, wallOn, cutOn, sayWhy } from './gwall-edit.js';

const REACH = 8, CATCH = 10, OFF = 40, OVER = 100;   // pixels: beside a wall in plan, what an end or a cut catches, how far from its wall the cut still follows; mm: the line of the cut past the faces
const ring = (pts) => pts.map((p, i) => [p, pts[(i + 1) % pts.length]]);
const r1 = (v) => String(Math.round(v * 10) / 10 + 0), ten = (v) => Math.round(v / 10) * 10 + 0;
/** A band between two rows of points: its outline, the outline as lines, and faces of four corners. */
export function strip(lo, hi) { const loop = [...lo, ...[...hi].reverse()]; loop.quads = lo.slice(1).map((_, i) => [lo[i], lo[i + 1], hi[i + 1], hi[i]]); return { loop, lines: ring(loop), quads: loop.quads }; }
/** What a wall looks like: on the floor in plan, else its foot, its top and a face halfway through it. */
export function bodyShape(w, plan) {
  const S = stations(w, 5), h = w.t / 2, row = (off, z) => S.map((s) => pointAt(w, s, off, typeof z === 'function' ? z(s) : z)), top = (s) => topOf(w, s), foot = strip(row(-h, w.z0), row(h, w.z0)); if (plan) return foot;
  const head = strip(row(-h, top), row(h, top)), n = S.length - 1, at = (s, off) => [pointAt(w, s, off, w.z0), pointAt(w, s, off, top(s))];
  return { loop: foot.loop, lines: [...foot.lines, ...head.lines, at(S[0], -h), at(S[0], h), at(S[n], -h), at(S[n], h)], quads: strip(row(0, w.z0), row(0, top)).quads };
}
/** An opening as it shows: from above across the wall, else halfway through it. */
export function gapShape(w, o, plan) {
  const n = w.rise ? Math.max(2, Math.ceil(o.w / (geoOf(w).R * 0.1))) : 1, S = Array.from({ length: n + 1 }, (_, i) => o.at + o.w * i / n), row = (off, z) => S.map((s) => pointAt(w, s, off, z)), z = w.z0 + o.sill;
  return plan ? strip(row(-w.t / 2, z + o.h / 2), row(w.t / 2, z + o.h / 2)) : strip(row(0, z), row(0, z + o.h));
}
/** Is a place of the screen in an opening of one of these walls? There is nothing of the wall to hit. */
export function inGap(ST, walls, l) {
  if (!ST.view || ST.view.mode === 'plan') return false;
  const inside = (P) => { let c = false; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; if ((a.y > l.y) !== (b.y > l.y) && l.x < (b.x - a.x) * (l.y - a.y) / (b.y - a.y) + a.x) c = !c; }); return c; };
  return walls.some((w) => (w.open || []).some((o) => { const P = gapShape(w, o, false).loop.map((p) => ST.view.toScreen(p)); return !P.some((q) => q.behind) && inside(P); }));
}
/** The points an end is drawn to: the crossings of the grids and the ends of the other walls, of concrete and of pieces too. skip: this one not. */
export function catchEnd(ST, p, skip) {
  const v = ST.view, S = v.toScreen(p), s0 = ST.model.state, seen = (kind) => (x) => x.id !== skip && !v.hiddenPhases?.has(x.phase || 1) && !ST.hidden?.off?.(kind + ':' + x.id); let best = null, bd = CATCH;
  for (const q of [...v.activeNodes().map((n) => n.p), ...(ST.settings.genericWalls ? s0.genericWalls || [] : []).filter(seen('gwall')).flatMap((x) => [x.a, x.b]), ...(s0.masonry || []).filter(seen('masonry')).flatMap((x) => [x.a, x.b]), ...(s0.rc?.elements || []).filter((e) => e.kind === 'wall').flatMap((e) => [e.a, e.b])]) { const s = v.toScreen([q[0], q[1], p[2]]), d = Math.hypot(s.x - S.x, s.y - S.y); if (!s.behind && d <= bd) { bd = d; best = [q[0], q[1]]; } }
  return best || [ten(p[0]), ten(p[1])];
}
export const sides = () => [['left', tr('gwall.line.left')], ['', tr('gwall.line.center')], ['right', tr('gwall.line.right')]];
/** One opening in the panel of its wall. id: of its boxes; data: its data attributes; to(patch): what was typed; off(): take it out; more: under the boxes; isOpen, fold(on). */
export function openingForm(ctx, { o, i, id, data, to, off, more = [], isOpen, fold }) {
  const N = (q) => ctx.field(tr('rc.open.wall.' + q), ctx.numIn(o[q], (v) => to({ [q]: v }), { id: id + i + '-' + q, min: q === 'w' || q === 'h' ? OPEN_MIN : 0 }));
  return el('details', { className: 'dc-bg-more', open: isOpen, ontoggle: (e) => fold(e.target.open), dataset: { [data]: String(i) } }, el('summary', {}, tr('gwall.open.row', { n: i + 1, kind: tr('rc.draw.' + o.kind), w: r1(o.w), h: r1(o.h) })),
    el('div', { className: 'dc-props' }, ...ctx.field(tr('rc.draw.kind'), ctx.selectIn(OPEN_KINDS.map((q) => [q, tr('rc.draw.' + q)]), o.kind, (v) => to({ kind: v }), { id: id + i + '-kind' })), ...N('at'), ...N('sill'), ...N('w'), ...N('h')), ...more,
    el('div', { className: 'dc-actions' }, el('button', { type: 'button', className: 'dc-linkbtn', dataset: { [data + 'Off']: String(i) }, onclick: off }, tr('rc.open.remove'))));
}

export function mountGwall(ctx) {
  const { ST, opts, print, edit } = ctx;
  opts.gwall = { type: 'existing', t: GWALL_T, side: '', shape: 'line', R: NaN, base: '', to: TO_HEIGHT, height: 3000 };
  let chain = null;    // { model, first, z, walls: [{ id, from, curved }], end }: the first point, its height, the walls made, and the end of an arc whose third point is to come
  let next = null, cut = null, cutOf = null, cutAtS = null;   // as in rc-place-ui.js: asked for, in hand, the model it is in, the place last shown
  let mine = null, shown = '', leaves = false, slope = null, unfolded = new Set();   // slope: the wall whose level top is asked for by its two ends; unfolded: the openings open in the panel

  const list = () => ST.model.state.genericWalls || [], rec = (id) => list().find((w) => w.id === id) || null;
  const plan = () => ST.view?.mode === 'plan', flatView = () => ST.view?.mode === 'elevation', levelZ = () => ST.view.modeOpts.level?.z ?? 0;
  const on = () => ST.settings.genericWalls, away = (key, w) => !on() || !!ST.view?.hiddenPhases?.has(w.phase || 1) || !!ST.hidden?.off?.(key);
  const why = (r, dividing) => tr(...sayWhy(r, dividing)), px = (p) => pxSize(ST.view, p);
  /** Said, and shown in the option bar of the ribbon too. */
  const tell = (text) => { print(text); ST.workspace?.refresh(); };

  /** The same two as in rc-place-ui.js: the lines of the view are used by others too, and only what was put there here is taken off. */
  function show(lines, quads = [], mark = false) {
    const v = ST.view; if (!v) return false;
    if (v.preview?.length && v.preview !== mine) { if (mine) { v.previewFill = null; mine = null; } return false; }
    if (lines?.length) { v.preview = mine = lines; v.previewFill = { quads, mark }; }
    else { if (mine) v.previewFill = null; if (mine && v.preview === mine) v.preview = null; mine = null; }
    return true;
  }
  function showNow(s) {
    const k = s?.lines.length ? JSON.stringify(s.lines) : ''; if (k === shown && (!k || ST.view.preview === mine)) return;
    if (!show(s?.lines, s?.quads, true)) { shown = ''; return; }
    shown = k; ST.view.drawOverlay();
  }

  // ---------------------------------------------------------------- drawn by clicks
  const curved = () => opts.gwall.shape === 'arc', byRadius = () => opts.gwall.R > 0;
  function heights(z) {
    const o = opts.gwall, levels = ST.model.state.levels; if (o.to !== TO_HEIGHT) return baseTop(levels, z, o);
    const r = baseTop(levels, z, { ...o, height: Math.max(MIN_WALL, o.height) }); return r.why ? r : { z0: r.z0, z1: r.z0 + o.height };   // a generic wall may be lower than one of concrete
  }
  function waits() {
    if (!chain) return tr(curved() ? 'gwall.how.arc' : 'app.tool.how.gwall');
    return tr(chain.end ? (byRadius() ? 'gwall.which' : 'gwall.third') : chain.walls.length ? 'gwall.next' : 'gwall.first');
  }
  const how = () => (ST.tool === 'gwall' ? waits() : '');
  function begin(p) { ST.pending = { p }; chain.end = null; if (ST.view) ST.view.rubberFrom = p; }
  function drop() { if (chain) { ST.pending = null; if (ST.view) ST.view.rubberFrom = null; } chain = null; show(null); }
  function stop(text) { drop(); ST.view?.drawOverlay(); ctx.renderProps(); tell(text); }
  function redraw() { show(null); if (chain) hover(ST.view?.hoverNode || null); ST.view?.drawOverlay(); }
  const closes = (n) => !!chain?.walls.length && pointAgain(ST.view, n, chain.first);
  const from = () => ST.pending?.p || chain.first;
  const wallTo = (b, rise) => { const o = opts.gwall, Z = heights(chain.z); return Z.why ? Z : gwallFrom(from(), b, { t: o.t, side: o.side || undefined, type: o.type, rise, ...Z }); };
  const arcTo = (n) => (byRadius() ? arcOfRadius(from(), chain.end.p, opts.gwall.R, n.p) : arcRise(from(), chain.end.p, n.p));

  function click(n) {
    if (curved() && flatView()) { print(tr('gwall.err.elev')); return; }
    if (!chain) {
      const Z = heights(n.p[2]); if (Z.why) { print(why(Z)); return; }
      chain = { model: ST.model, first: [...n.p], z: n.p[2], walls: [], end: null }; begin([...n.p]);
      ST.view?.drawOverlay(); ctx.renderProps(); tell(waits()); return;
    }
    if (chain.end) { const A = arcTo(n); if (A.why) { print(why(A)); return; } make(chain.end.p, A.rise, chain.end.closed); return; }
    const closed = closes(n), b = closed ? chain.first : n.p, one = chain.walls.length === 1 && chain.walls[0];
    if (closed && !curved() && one && !one.curved) { stop(tr('rc.draw.chain-end')); return; }   // back over the only wall there is
    if (!curved()) { make(b, 0, closed); return; }
    const W = wallTo(b, 0); if (W.why) { print(why(W)); return; }   // too short, or no level: before the third click
    chain.end = { p: [b[0], b[1], chain.z], closed }; if (ST.view) ST.view.rubberFrom = null;
    redraw(); ctx.renderProps(); tell(waits());
  }
  function make(b, rise, closed) {
    const W = wallTo(b, rise); if (W.why) { print(why(W)); return; }
    const a = from(), id = edit(tr('gwall.undo.add'), (tx) => tx.addGeneric({ ...W.w, phase: ST.curPhase })); if (!id || !chain) return;
    if (closed) { stop(tr('gwall.done') + ' ' + tr('rc.draw.chain-end')); return; }
    chain.walls.push({ id, from: a, curved: !!rise }); begin([b[0], b[1], chain.z]);
    show(null); ST.view?.drawOverlay(); ctx.renderProps(); tell(tr('gwall.done') + ' ' + waits());
  }
  /** One step back: the end of the arc, the last wall, the first point. */
  function stepBack() {
    if (!chain) return;
    if (chain.end) { begin(from()); redraw(); ctx.renderProps(); tell(waits()); return; }
    const last = chain.walls.at(-1); if (!last) { stop(tr('app.place.cancelled')); return; }
    if (ST.model.undoStack.at(-1)?.label === tr('gwall.undo.add')) ctx.act('undo');   // refreshed() takes it off the chain
    if (chain && !rec(last.id)) { tell(waits()); return; }
    if (chain && rec(last.id)) stop(tr('rc.draw.chain-end'));   // something else was done since: that is not taken back here
  }

  const body = (w) => bodyShape(w, plan());
  function hover(n) {
    if (ST.tool !== 'gwall') return;
    if (!n || !chain || !ST.pending) { show(null); return; }
    if (chain.end) {
      const A = flatView() ? { why: 'line' } : arcTo(n), W = A.why ? A : wallTo(chain.end.p, A.rise), s = W.ok && body(W.w); show(s ? s.lines : [[from(), chain.end.p]], s ? s.quads : []); return;
    }
    const W = curved() ? null : wallTo(closes(n) ? chain.first : n.p, 0), s = W?.ok && body(W.w); show(s && s.lines, s && s.quads);   // of an arc only the line to its end is known yet
  }

  // ---------------------------------------------------------------- openings
  const gap = (w, o) => gapShape(w, o, plan());
  function over(l, at) {
    const v = ST.view; if (!v || !list().length || !on()) return null;
    if (plan()) {
      const z = levelZ(), p = v.rayPlane(l, [0, 0, 1], [0, 0, z]), w = p && wallOn(list(), p, { level: z, reach: REACH * px(p), hidden: away, beside: at?.e.kind === 'wall' ? at.e : null }); return w ? { w, p } : null;
    }
    const hit = v.pickRef(l, (r) => r?.kind === 'gwall', (m) => String(m).startsWith('gwall-')), w = hit.ref && rec(hit.ref.id);
    return !w || (at && v.depthOf(at.p) <= v.depthOf(hit.point) + 0.5) ? null : { w, p: hit.point };
  }
  const openAt = (g) => openingOn(g.w, g.p, { ...opts.opening, inPlan: plan() });
  function openShown(g) { const r = openAt(g); return r.ok ? gap(g.w, r.open) : null; }
  function openDo(g) {
    const r = openAt(g); if (r.why) { print(why(r)); return; }
    if (edit(tr('rc.undo.opening'), (tx) => tx.updateGeneric(g.w.id, r.patch)) !== null) print((r.pushed ? tr('gwall.pushed') + ' ' : '') + tr('gwall.open.done'));
  }
  /** Through an opening there is already: told on the screen, as there is nothing of the wall to hit. */
  const inHole = (l) => inGap(ST, list().filter((w) => w.open && !away('gwall:' + w.id, w)), l);

  // ---------------------------------------------------------------- dividing it
  const cutWall = () => (cut && cutOf === ST.model ? rec(cut) : null);
  function cutPlace(l) {
    const w = cutWall(); if (!w) return null;
    const v = ST.view, near = (p, more = 0) => { const { s, off } = sOf(w, p), L = geoOf(w).L; return Math.hypot(Math.max(0, -s, s - L), Math.max(0, Math.abs(off) - w.t / 2)) <= OFF * px(p) + more; }; let p = null;
    if (plan()) { p = v.rayPlane(l, [0, 0, 1], [0, 0, levelZ()]); if (p && !near(p)) p = null; }
    else {
      p = v.pickRef(l, (r) => r?.kind === 'gwall' && r.id === cut, (m) => String(m).startsWith('gwall-')).point;
      if (!p && !w.rise) { p = v.rayPlane(l, [...geoOf(w).N(0), 0], pointAt(w, 0)); if (p && !(near(p) && p[2] > w.z0 - OFF * px(p) && p[2] < w.z1 + OFF * px(p))) p = null; }   // through an opening, or just over it
    }
    return p && { w, ...cutOn(w, p, { lines: straightLines(ST.model.state), reach: CATCH * px(p) }) };
  }
  function cutMove(l) {
    const c = l && cutPlace(l); if (!c) { cutAtS = null; showNow(null); return; }
    const { w, s } = c, h = w.t / 2 + OVER, z = topOf(w, s), a = pointAt(w, s, -h), b = pointAt(w, s, h), A = [a[0], a[1], z], B = [b[0], b[1], z], T = geoOf(w).T(s), k = 1.5 * px(A), side = (p, d) => [p[0] + T[0] * d, p[1] + T[1] * d, p[2]];
    const m = pointAt(w, s, 0), M = [m[0], m[1], z];
    showNow({ lines: ring([a, b, B, A]), quads: [[a, b, B, A], plan() ? [side(A, -k), side(B, -k), side(B, k), side(A, k)] : [side(m, -k), side(M, -k), side(M, k), side(m, k)]] });   // seen edge on the face is a line: 3 pixels wide
    if (s !== cutAtS) { cutAtS = s; print(tr('rc.draw.cut.at', { a: ctx.mm(s), b: ctx.mm(geoOf(w).L - s) })); }
  }
  function cutClick(l) {
    const c = cutPlace(l), id = cut; if (!c) { print(tr(cutWall() ? 'app.tool.how.gwallcut' : 'gwall.err.gone')); return; }
    const r = edit(tr('gwall.undo.split'), (tx) => tx.splitGeneric(id, c.s)); if (!r) return;
    ctx.setTool('select'); ctx.setSelection(r.ids.map((x) => ({ kind: 'gwall', id: x }))); print(tr('gwall.cut.done'));
  }
  function startCut(id) {
    const w = rec(id); if (!w) { print(tr('gwall.err.gone')); return; }
    if (geoOf(w).L < 2 * LIMITS.len) { print(why({ why: 'short', vars: { min: LIMITS.len } }, true)); return; }
    if (!on()) setShown(true);
    next = id; ctx.setTool('gwallcut');
  }
  const inHand = () => (ST.tool === 'gwallcut' && cutWall() ? [{ kind: 'gwall', id: cut }] : null);

  // ---------------------------------------------------------------- the tools
  /** The switch of the view. Off: what is selected of them is let go, as it is not seen any more. */
  function setShown(to) { ctx.setSetting('genericWalls', to); applyShown(); ctx.renderBar(); }
  function applyShown() {
    const to = on(), v = ST.view;
    if (v && ST.built) { v.genericOn = to; v.setModel(ST.model.state, ST.built, ST.marks); v.setSelection(inHand() || ctx.selected()); }
    if (!to) { if (ST.tool === 'gwall' || ST.tool === 'gwallcut') ctx.setTool('select'); const keep = ctx.selected().filter((r) => r.kind !== 'gwall'); if (keep.length !== ctx.selected().length) ctx.setSelection(keep); }
  }
  const thirdPlane = () => (ST.tool === 'gwall' && chain?.end && !flatView() ? levelPlane({ z: chain.z }) : null), thirdOff = (p) => ST.tool === 'gwall' && !!chain?.end && !!arcTo({ p }).why;
  function knownLevels() { const has = (n) => ST.model.state.levels.some((l) => l.name === n), o = opts.gwall; if (!has(o.base)) o.base = ''; if (o.to !== TO_HEIGHT && !has(o.to)) o.to = ''; }
  function toolStarted(t) {
    drop(); cut = t === 'gwallcut' ? next : null; cutOf = cut ? ST.model : null; next = null; cutAtS = null; shown = '';
    if (t === 'gwall') knownLevels();
    const v = ST.view; if (!v || t !== 'gwallcut') return;
    v.partPick = { click: (hit, l) => cutClick(l), move: (l) => { if (ST.tool === 'gwallcut') cutMove(l); } }; v.setSelection([{ kind: 'gwall', id: cut }]);
    if (!leaves) { leaves = true; v.canvas.addEventListener('pointerleave', () => { if (ST.tool === 'gwallcut') cutMove(null); }); }
  }
  /** What is said when the tool is chosen; the walls are shown again when they were not, or one would draw what is not seen. */
  function started() { const was = on(); if (!was) setShown(true); tell((was ? '' : tr('gwall.shown') + ' ') + waits()); }
  function enter() {
    if (chain.end && byRadius()) { const n = ST.view?.hoverNode; if (n) { click(n); return; } }   // the side the pointer is on
    if (chain.end) { stepBack(); return; }   // the arc is not known yet
    stop(tr('rc.draw.chain-end'));
  }
  function endChain() { if (ST.tool !== 'gwall' || !chain) return false; enter(); return true; }
  function key(e) {
    if (ST.tool !== 'gwall' || !chain) return false;
    if (e.key === 'Backspace') { e.preventDefault(); stepBack(); return true; }
    if (e.key !== 'Enter' || e.target?.closest?.('button, summary, a, input, select, textarea')) return false;
    e.preventDefault(); return endChain();
  }
  function back() {
    if (ST.tool === 'gwall' && chain) { stop(tr(chain.walls.length ? 'rc.draw.chain-end' : 'app.place.cancelled')); return true; }
    if (ST.tool !== 'gwallcut') return false;
    const id = cut; ctx.setTool('select'); if (rec(id)) ctx.setSelection([{ kind: 'gwall', id }]); print(tr('edit.pick.cancel')); return true;
  }
  function refreshed() {
    if (chain && chain.model !== ST.model) drop();
    if (chain) { let last = null; while (chain.walls.length && !rec(chain.walls.at(-1).id)) last = chain.walls.pop(); if (last) begin(last.from); }   // undone: the next one starts where it did
    if (ST.tool === 'gwall') knownLevels();
    if (ST.tool === 'gwallcut' && !cutWall()) { ctx.setTool('select'); print(tr('gwall.err.gone')); return; }
    if (held && !heldOf(held.g)) print(lostSaid(held.g));
    shown = ''; show(null); if (chain) hover(ST.view?.hoverNode || null);
  }

  function options() {
    const p = el('div', { className: 'dc-props' }), note = (k) => el('p', { className: 'dc-note' }, tr(k)), field = (...a) => ctx.field(...a), numIn = (...a) => ctx.numIn(...a), selectIn = (...a) => ctx.selectIn(...a); if (ST.tool === 'gwallcut') return [note('app.tool.how.gwallcut')];
    const o = opts.gwall, lv = ST.model.state.levels.map((l) => [l.name, l.name]), set = (k, again) => (v) => { o[k] = v; if (again) ctx.renderProps(); redraw(); };
    p.append(...field(tr('gwall.type'), selectIn(TYPES.map((k) => [k, tr('gwall.type.' + k)]), o.type, set('type'), { id: 'dc-gw-type' })),
      ...field(tr('gwall.t'), numIn(o.t, set('t'), { id: 'dc-gw-t', min: LIMITS.tMin, max: LIMITS.tMax })), ...field(tr('gwall.line'), selectIn(sides(), o.side, set('side'), { id: 'dc-gw-side' })),
      ...field(tr('gwall.shape'), selectIn([['line', tr('gwall.shape.line')], ['arc', tr('gwall.shape.arc')]], o.shape, (v) => { o.shape = v; if (chain?.end) begin(from()); ctx.renderProps(); redraw(); tell(waits()); }, { id: 'dc-gw-shape' })),
      ...(curved() ? field(tr('gwall.radius.if'), numIn(o.R, (v) => { o.R = v; redraw(); tell(waits()); }, { id: 'dc-gw-R', min: 1, max: LIMITS.radius, empty: true })) : []),
      ...field(tr('rc.draw.base'), selectIn([['', tr('rc.draw.base.click')], ...lv], o.base, set('base'), { id: 'dc-gw-base' })),
      ...field(tr('app.f.up-to'), selectIn([[TO_HEIGHT, tr('rc.draw.to.height')], ['', tr('app.f.up-to.next')], ...lv], o.to, set('to', true), { id: 'dc-gw-to' })),
      ...(o.to === TO_HEIGHT ? field(tr('rc.draw.height'), numIn(o.height, set('height'), { id: 'dc-gw-height', min: LIMITS.high, max: LIMITS.tall })) : []));
    const go = (k, data, onclick) => el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { [data]: '' }, onclick }, tr(k));
    return [el('div', {}, p, ...(chain ? [el('div', { className: 'dc-actions' }, ...(chain.end ? [] : [go('gwall.finish', 'gwEnd', () => stop(tr('rc.draw.chain-end')))]), go('gwall.back', 'gwBack', stepBack))] : [])), note('gwall.note')];
  }

  // ---------------------------------------------------------------- its panel
  function props(w) {
    const field = (...a) => ctx.field(...a), numIn = (...a) => ctx.numIn(...a), selectIn = (...a) => ctx.selectIn(...a), G = geoOf(w), R = radiusOf(w), [a, b, ...peak] = topsOf(w), id = (k) => ({ id: 'dc-gwp-' + k });
    const set = (patch, label = 'gwall.undo.edit') => { const r = edit(tr(label), (tx) => tx.updateGeneric(w.id, patch)); if (r !== null) print(tr('gwall.changed')); return r; }, put = (r) => { if (r.why) { print(why(r)); ctx.renderProps(); } else set(r.patch); };
    const bend = (to, r) => { const q = withRadius(w, to === 'line' ? 0 : r, to); put(q.why ? q : { patch: { rise: q.w.rise ?? null } }); }, N = (k, v, fn, i, o = {}) => field(tr(k), numIn(v, fn, { ...id(i), ...o })), tops = (l) => put(topsOn(w, l));
    const sloped = !!w.tops || slope === w.id, act = (k, data, onclick, more = '') => el('button', { type: 'button', className: 'btn-line btn-sm-dc' + more, dataset: { [data]: '' }, onclick }, tr(k)), chord = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
    const rows = [...field(tr('gwall.type'), selectIn(TYPES.map((k) => [k, tr('gwall.type.' + k)]), w.type, (v) => set({ type: v }), id('type'))), ...field(tr('gwall.own'), ctx.textIn(w.name || '', (v) => set({ name: v }), { ...id('name'), max: LIMITS.name })),
      ...N('gwall.t', w.t, (v) => set({ t: v }), 't', { min: LIMITS.tMin, max: LIMITS.tMax }), ...field(tr('gwall.line'), selectIn(sides(), w.side || '', (v) => set({ side: v || null }), id('side'))),
      ...field(tr('gwall.len'), el('span', id('len'), r1(G.L))),
      ...field(tr('gwall.shape'), selectIn([['line', tr('gwall.shape.line')], ['left', tr('gwall.bend.left')], ['right', tr('gwall.bend.right')]], !w.rise ? 'line' : w.rise > 0 ? 'left' : 'right', (v) => bend(v, R || Math.max(ten(chord), Math.ceil(chord / 2) + w.t + LIMITS.inner)), id('shape'))),
      ...(R ? N('gwall.radius', R, (v) => bend(w.rise > 0 ? 'left' : 'right', v), 'R', { min: 1 }) : []),
      ...N('gwall.z0', w.z0, (v) => set({ z0: v, z1: w.z1 + v - w.z0 }), 'z0'),
      ...(sloped ? [...N('rc.draw.top.start', a, (v) => tops([v, b, ...peak]), 'top0'), ...N('rc.draw.top.end', b, (v) => tops([a, v, ...peak]), 'top1')] : N('rc.draw.height', a, (v) => set({ z1: w.z0 + v, tops: null }), 'height')),
      ...(peak.length ? [...N('rc.draw.top.at', peak[0], (v) => tops([a, b, v, peak[1]]), 'peakat'), ...N('rc.draw.top.peak', peak[1], (v) => tops([a, b, peak[0], v]), 'peak')] : [])];
    const out = [el('p', { className: 'dc-note' }, tr('gwall.note')), ...(w.type === 'masonry' ? ctx.detail(w) : []), el('div', { className: 'dc-props', dataset: { gwProps: w.id } }, ...rows), ...(w.rise && w.tops ? [el('p', { className: 'dc-note' }, tr('gwall.top.arc'))] : []),
      el('div', { className: 'dc-actions' }, sloped ? act('gwall.top.level', 'gwLevel', () => { slope = null; if (w.tops) set({ z1: w.z1, tops: null }); else ctx.renderProps(); }) : act('gwall.top.slope', 'gwSlope', () => { slope = w.id; ctx.renderProps(); ui('top1')?.focus(); }),
        peak.length ? act('rc.draw.top.remove', 'gwPeak', () => tops([a, b])) : act('rc.draw.top.add', 'gwPeak', () => put(peakOn(w))), act('rc.draw.cut.go', 'gwCut', () => startCut(w.id)))];
    out.push(el('h4', { className: 'dc-sub' }, tr('rc.open.title', { n: (w.open || []).length })), ...(w.open || []).map((o, i) => opening(w, o, i, { put, set })), el('div', { className: 'dc-actions' }, act('rc.open.add', 'gwOpen', () => ctx.setTool('opening'))),
      el('div', { className: 'dc-props dc-block' }, ...ctx.phaseField([{ kind: 'gwall', id: w.id }], w.phase || 1)), el('div', { className: 'dc-actions' }, act('app.btn.delete', 'gwDelete', () => ctx.deleteSelection(), ' btn-danger')), ...ctx.xfBlock([{ kind: 'gwall', id: w.id }]));
    return out;
  }
  const ui = (k) => ctx.box()?.querySelector('#dc-gwp-' + k);
  function opening(w, o, i, { put, set }) {
    const k = w.id + ':' + i; return openingForm(ctx, { o, i, id: 'dc-gwp-op', data: 'gwOpening', isOpen: unfolded.has(k), fold: (to) => { if (to) unfolded.add(k); else unfolded.delete(k); }, to: (patch) => put(fitOn(w, { ...o, ...patch }, i)), off: () => { unfolded.clear(); set({ open: w.open.filter((_, j) => j !== i) }, 'rc.undo.opening'); } });
  }
  function describe(id) { const w = rec(id); return w ? tr('gwall.ref', { name: w.name ? w.name + ' (' + tr('gwall.type.' + w.type) + ')' : nameOf(w, tr, list()), l: r1(geoOf(w).L), h: r1(w.z1 - w.z0), t: r1(w.t) }) : ''; }

  // ---------------------------------------------------------------- grips
  let held = null;   // { model, g, was, p }: the wall as it was when it was taken hold of, and where the pointer is
  const lostSaid = (g) => tr(rec(g.id) ? 'drag.cancel' : 'gwall.err.gone'), heldOf = (g) => { const w = rec(g.id); return w && held?.model === ST.model && JSON.stringify(w) === held.was ? w : null; };
  const isEnd = (g) => g.part === 'a' || g.part === 'b' || g.part === 'arc';
  function dragged(g, w, p) {
    if (g.i !== undefined) return dragOpenOn(w, g.i, g.part, p);
    if (!isEnd(g)) return dragTopOn(w, g.part, p, { levels: ST.model.state.levels.map((l) => l.z), reach: CATCH * px(g.p) });
    if (g.part !== 'arc') return dragEndOn(w, g.part, catchEnd(ST, p, w.id));
    const r = dragEndOn(w, 'arc', p); if (r.why) return r;
    const R = ten(radiusOf({ ...w, ...r.patch })), q = withRadius(w, R, r.patch.rise < 0 ? 'right' : 'left'); return q.ok ? { ok: true, patch: { rise: q.w.rise } } : r;   // on whole centimeters of radius
  }
  const topSaid = ([a, b, at, high]) => tr('rc.draw.top.start') + ': ' + r1(a) + ' · ' + tr('rc.draw.top.end') + ': ' + r1(b) + (at === undefined ? '' : ' · ' + tr('rc.draw.top.at') + ': ' + r1(at) + ' · ' + tr('rc.draw.top.peak') + ': ' + r1(high));
  function said(g, n, r) {
    if (g.i !== undefined) return ['at', 'sill', 'w', 'h'].map((k) => tr('rc.open.wall.' + k) + ': ' + r1(r.open[k])).join(' · ');
    return isEnd(g) ? tr('gwall.len') + ': ' + r1(geoOf(n).L) + (n.rise ? ' · ' + tr('gwall.radius') + ': ' + r1(radiusOf(n)) : '') : topSaid(topsOf(n));
  }
  const after = (w, patch) => { const n = { ...w, ...patch }; for (const k of Object.keys(n)) if (n[k] === null) delete n[k]; if (patch.tops) n.z1 = n.z0 + Math.max(...patch.tops.filter((_, i) => i !== 2)); return n; };
  const grips = {
    list() {
      if (ST.tool !== 'select' || ST.multi.length || ST.sel?.kind !== 'gwall') return [];
      const w = rec(ST.sel.id); return !w || away('gwall:' + w.id, w) || (plan() && w.z0 >= levelZ() + 1500) ? [] : gripsOn(w, { plan: plan() });
    },
    begin(g) { const w = rec(g.id); held = w ? { model: ST.model, g, was: JSON.stringify(w), p: null } : null; },
    move(g, p) {
      const w = heldOf(g); if (!w) { print(lostSaid(g)); return null; }
      held.p = p; const r = dragged(g, w, p); if (r.why) { print(why(r)); return null; }
      const n = after(w, r.patch); print(said(g, n, r)); if (g.i !== undefined) return gap(n, r.open).loop; if (isEnd(g)) return body(n).loop;
      const S = stations(n, 5), row = (z) => S.map((s) => pointAt(n, s, 0, z(s))); return strip(row(() => n.z0), row((s) => topOf(n, s))).loop;
    },
    end(g) {
      const w = heldOf(g), p = held?.p; held = null; if (!w) { print(lostSaid(g)); return; } if (!p) return;
      const r = dragged(g, w, p); if (r.why) { print(why(r)); return; }
      if (Object.entries(r.patch).every(([k, v]) => JSON.stringify(w[k] ?? null) === JSON.stringify(v ?? null))) return;
      if (edit(tr(g.i === undefined ? 'gwall.undo.edit' : 'rc.undo.opening'), (tx) => tx.updateGeneric(g.id, r.patch)) !== null) { const n = rec(g.id); print((r.pushed ? tr('gwall.pushed') + ' ' : '') + tr('gwall.changed') + (n ? ' ' + said(g, n, r) : '')); }
    },
    cancel() { if (held?.p) print(tr('drag.cancel')); held = null; },
  };

  return { click, hover, options, how, key, endChain, back, toolStarted, started, refreshed, grips, over, openShown, openDo, inHole, startCut, inHand, props, describe, setShown, applyShown, thirdPlane, thirdOff };
}
