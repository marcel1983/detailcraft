/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rc-place-ui.js: drawing concrete walls and slabs with clicks, putting openings in them, moving those by grips, dividing a wall where the person
 * clicks, and trimming its top to a beam or a plane. rc-place.js has the geometry, the limits and the refusals; this asks, shows and edits. mountRcPlace(ctx) is called once by start().
 *
 *   click(n)         a point for the wall or the slab in hand (place-ui.js)
 *   hover(n)         the outline of what a click there would make; the view draws it right after
 *   options()        the right-hand panel of the five tools: wall, slab, opening, wallcut, walltrim
 *   key(e)           Enter ends the chain of walls or finishes a slab by points, Backspace takes the last corner of that slab off → true when it was taken
 *   endChain()       what Enter does, from the box of typed points (snap-ui.js) → false when nothing is being drawn
 *   back()           Escape: one step back → false when there is nothing to go back from
 *   how()            what the tool in hand waits for where that is not its usual text (the option bar of the ribbon), or ''
 *   toolStarted(t)   a tool was chosen
 *   refreshed()      the model changed: an edit, an undo, a colleague's edit, another file
 *   grips            the openings of the one selected wall or slab, and the top corners and the higher point of a wall (not in plan), for the view's corner grips
 *   signAt(ref)      where the sign of a problem of a wall or slab stands when its middle has to be free (grips, an opening or a cut to come): at a corner; null for all others
 *   signsNow()       a text that changes when signAt gives other places
 *   startCut(id)     the tool that divides this wall
 *   startTrim(id)    the tool that takes the top of this wall to a beam or a plane
 *   inHand()         the refs of the wall being divided or trimmed, and of the first of the two beams, for the view's highlight; null with any other tool
 *
 * Walls go in a chain: each starts where the last one ended, on the base of the first click, and each is one undo step. A slab goes from corner to corner across, or by points:
 * its corners one after the other, all at the height of the first; it is made when it is finished, in one undo step.
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { gridTurnAt, straightLines } from './grids.js';
import { panelFrame } from './rc/elements.js';
import { slabBox, topAt, topsOf, wallRing, nextCorner } from './rc/outline.js';
import { triangulate } from './ifc/geo-tri.js';
import { planeAt } from './work-plane.js';
import { shapeClash } from './rc-detail.js';
import { MIN_WALL, OPEN_MIN, TO_HEIGHT, KINDS, wallFrom, baseTop, wallOutline, slabFromCorners, slabFromPoints, wallAt, openingAt, openingRect, gripsOf, dragOpening, topGripsOf, dragTop, cutAt, splitWall, placeOn, beamUnder, trimTo, handLeft, CUT_WORD } from './rc-place.js';

const CLOSE = 12, CLOSE_TOUCH = 24, REACH = 8, CATCH = 10, OFF = 40, OVER = 100;   // pixels: the first point again, beside a wall in plan, what the cut catches, how far from its wall the cut still follows; mm: the line of the cut past the faces
const ring = (pts) => pts.map((p, i) => [p, pts[(i + 1) % pts.length]]);
const flat = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const GAP = { min: 0, max: 1000 };
const concrete = (r, mat) => r?.kind === 'rc' && mat === 'concrete';   // its bars have the same ref

/** What is said once the top of a wall was changed. */
export function topDone(e, mm) { const [a, b, at, peak] = topsOf(e); return at === undefined ? tr('rc.draw.top.done', { a: mm(a), b: mm(b) }) : tr('rc.draw.top.done-peak', { a: mm(a), b: mm(b), p: mm(peak) }); }
/** What is said of the bars placed by hand once the top or the corners of an element were changed, before all else: a narrow status line cuts off the end. '' where it has none. was: the element before; rc: the state after. */
export function handSaid(was, rc) {
  const now = rc?.elements.find((x) => x.id === was.id), { n, out } = now ? handLeft(was, now, rc.placed, rc.settings) : { n: 0 };
  return n ? tr(out ? 'rc.draw.hand.out' : 'rc.draw.hand.stay', { n, out }) + ' ' : '';
}

/** Is this click the first point of the sketch again? Told on the screen, as nothing catches a point of the sketch: it has to be nearer than what was caught by a pixel, as
 *  another place can fall on the same one. In an elevation the first point has to be in its plane; a typed point has to be that place. */
export function pointAgain(v, n, first) {
  if (flat(n.p, first) < 1) return true;
  if (!v || n.kind === 'typed') return false;
  const at = v.lastPointer || v.lastTap, P = v.mode === 'elevation' ? v.modeOpts.plane : null; if (!at) return false;
  if (P && Math.abs(P.n.reduce((s, c, i) => s + c * (first[i] - P.o[i]), 0)) > 1) return false;
  const f = v.toScreen(first), q = v.toScreen(n.p), d = Math.hypot(f.x - at.x, f.y - at.y); if (f.behind) return false;
  return d <= (v.lastPointer ? CLOSE : CLOSE_TOUCH) && (n.kind === 'free' || d + 1 < Math.hypot(q.x - at.x, q.y - at.y));   // free: nothing was caught
}
/** How many mm a pixel is at a place. */
export function pxSize(v, p) { const c = v.camera, h = v.canvas.getBoundingClientRect().height; return c.isOrthographicCamera ? (c.top - c.bottom) * 1000 / (h * c.zoom) : 2 * Math.max(1, v.depthOf(p)) * Math.tan(c.fov * Math.PI / 360) / h; }

export function mountRcPlace(ctx) {
  const { ST, opts, print, edit } = ctx;
  let chain = null;    // { model, first, z, last }: the first point, the height it was clicked at, the id of the last wall made
  let slab = null;     // { model, pts }: the first corner is ST.pending; by points pts are its corners so far, and ST.pending the last of them
  let next = null, cut = null, cutOf = null, cutAtS = null;   // the wall to divide or to trim: asked for, in hand, the model it is in (another file has the same ids), and the place last shown
  let first = null, armed = '', said = '', known = {}, gapBox = null;   // trimming: what the first of two slopes goes to, what a finger has touched once, what was said last, the last beam looked at
  let mine = null, shown = '', planShown = null, leaves = false;

  const rec = (id) => ST.model.state.rc?.elements.find((x) => x.id === id) || null;
  /** The wall being divided or trimmed, or null: ids start again in every file, and there the same one may be a column. */
  const cutWall = () => { const e = cut && cutOf === ST.model ? rec(cut) : null; return e?.kind === 'wall' ? e : null; };
  const plan = () => ST.view?.mode === 'plan';
  const levelZ = () => ST.view.modeOpts.level?.z ?? 0;
  const kindWord = (k) => tr('rc.kind.' + k);
  const why = (r) => r.why === 'gap' ? tr('app.num.range', GAP) : tr((/^(gone|tops|outline|size)$/.test(r.why) ? 'rc.err.' : 'rc.draw.err.') + r.why, r.vars || {});
  const away = (key, e) => !!ST.view?.hiddenPhases?.has(e.phase || 1) || !!ST.hidden?.off?.(key);

  /** The lines of the view and the faces between them (mark: on concrete, in the colour of the grips; path: a line with its corners, whole and not dashed). Others use the lines too (follow-lines-ui.js): while theirs are up nothing is drawn, and only what was put there here is taken off. → false when nothing was drawn for that reason */
  function show(lines, quads = [], mark = false, path = null) {
    const v = ST.view; if (!v) return false;
    if (v.preview?.length && v.preview !== mine) { if (mine) { v.previewFill = null; mine = null; } return false; }
    if (lines?.length || path?.length) { v.preview = mine = lines; v.previewFill = { quads, mark, path }; }
    else { if (mine) v.previewFill = null; if (mine && v.preview === mine) v.preview = null; mine = null; }
    return true;
  }
  /** The same while the view picks parts (opening, wallcut, walltrim): nothing redraws for us then, and only a change is drawn. */
  function showNow(lines, quads) {
    const k = lines?.length ? JSON.stringify(lines) : '';
    if (k === shown && (!k || ST.view.preview === mine)) return;
    if (!show(lines, quads, true)) { shown = ''; return; }
    shown = k; ST.view.drawOverlay();
  }
  const mmPerPx = (p) => pxSize(ST.view, p);

  // ---------------------------------------------------------------- walls and slabs
  function begin(p) { ST.pending = { p }; if (ST.view) ST.view.rubberFrom = p; }
  function drop() {
    if (chain || slab) { ST.pending = null; if (ST.view) ST.view.rubberFrom = null; }
    chain = slab = null; show(null);
  }
  function stop(text) { drop(); ST.view?.drawOverlay(); ctx.renderProps(); print(text); }

  const again = (n, first) => pointAgain(ST.view, n, first);
  const closes = (n) => !!chain?.last && again(n, chain.first);
  function wallClick(n) {
    const o = opts.wall, levels = ST.model.state.levels;
    if (!chain) {
      const Z = baseTop(levels, n.p[2], o); if (Z.why) { print(why(Z)); return; }
      chain = { model: ST.model, first: [...n.p], z: n.p[2], last: null, n: 0 }; begin([...n.p]);
      ST.view?.drawOverlay(); ctx.renderProps(); print(tr('rc.draw.first')); return;
    }
    const end = closes(n), a = ST.pending.p, b = end ? chain.first : n.p;
    if (end && chain.n === 1) { stop(tr('rc.draw.chain-end')); return; }   // back over the only wall there is
    const Z = baseTop(levels, chain.z, o), W = Z.why ? Z : wallFrom(a, b, { t: o.t, ...Z });
    if (W.why) { print(why(W)); return; }
    const made = ctx.rcMake('wall', W.e), id = edit(tr('rc.undo.add', { kind: kindWord('wall') }), (tx) => tx.addRc(made));
    if (!id || !chain) return;
    if (end) { stop(tr('rc.add.done', { kind: kindWord('wall') }) + ' ' + tr('rc.draw.chain-end')); return; }
    chain.last = id; chain.n++; begin([b[0], b[1], chain.z]);
    show(null); ST.view?.drawOverlay(); print(tr('rc.draw.next'));
  }
  const turnAt = (a, b) => (ST.gridTurn === false ? null : gridTurnAt(ST.model.state, a) || gridTurnAt(ST.model.state, b));
  function slabClick(n) {
    if (ST.view?.mode === 'elevation') { print(tr('rc.draw.err.elev')); return; }
    if (byPoints()) { cornerClick(n); return; }
    if (!slab) { slab = { model: ST.model }; begin([...n.p]); ST.view?.drawOverlay(); print(tr('rc.draw.corner')); return; }
    const a = ST.pending.p, G = turnAt(a, n.p), S = slabFromCorners(a, n.p, G?.turn || 0, opts.slab.t);
    if (S.why) { print(why(S)); return; }
    const made = ctx.rcMake('slab', S.e), id = edit(tr('rc.undo.add', { kind: kindWord('slab') }), (tx) => tx.addRc(made));
    if (id) stop(slabSaid(G));
  }

  // ---- a slab by points ----
  const byPoints = () => opts.slab.shape === 'points';
  const sketch = () => (ST.tool === 'slab' && slab?.pts) || null;
  const turnOf = (pts) => (ST.gridTurn === false ? null : pts.reduce((G, p) => G || gridTurnAt(ST.model.state, p), null));   // the first corner on a crossing of a turned grid says it
  /** The first of them again, with a side to come back from. */
  const last = (n) => slab.pts.length > 1 && again(n, slab.pts[0]);
  /** What is there of the outline, with a side to the pointer (n) when it is in the view, the side that closes it, and the slab when it is one. */
  function cornersShow(n) {
    const pts = slab.pts, end = !!n && last(n), p = n && !end ? [n.p[0], n.p[1], pts[0][2]] : null, now = p ? [...pts, p] : pts;
    const S = now.length > 2 && slabFromPoints(now, turnOf(now)?.turn || 0, opts.slab.t), T = S.ok ? triangulate(now) : [];
    show(now.length > 2 && !end ? [[now[now.length - 1], now[0]]] : [], T.flatMap((q, i) => (i % 3 ? [] : [[now[q], now[T[i + 1]], now[T[i + 2]]]])), false, end ? [...pts, pts[0]] : now);
  }
  function cornersSaid() { const { pts } = slab, p = pts[pts.length - 1], r = (v) => String(Math.round(v * 10) / 10 + 0); print(pts.length < 3 ? tr('shape.how.more', { n: pts.length, a: r(p[0]), b: r(p[1]) }) : tr('rc.draw.how.points')); }
  /** After a corner more or less. ST.pending is what typed points are measured from; the view draws no line of its own from it. */
  function cornersNow() { ST.pending = { p: slab.pts[slab.pts.length - 1] }; cornersShow(null); ST.view?.drawOverlay(); ctx.renderProps(); cornersSaid(); }
  function cornerClick(n) {
    if (!slab) { slab = { model: ST.model, pts: [[...n.p]] }; cornersNow(); return; }
    if (last(n)) { finish(); return; }
    const p = [n.p[0], n.p[1], slab.pts[0][2]], no = nextCorner(slab.pts, p);
    if (no) { print(why(no)); return; }
    slab.pts.push(p); cornersNow();
  }
  function dropCorner() {
    if (slab.pts.length < 2) { stop(tr('rc.draw.how.points')); return; }
    slab.pts.pop(); cornersNow();
  }
  /** Makes the slab; when it cannot be one its corners stay, to be put right. */
  function finish() {
    const G = turnOf(slab.pts), S = slabFromPoints(slab.pts, G?.turn || 0, opts.slab.t);
    if (S.why) { print(why(S)); return; }
    const made = ctx.rcMake('slab', S.e), id = edit(tr('rc.undo.add', { kind: kindWord('slab') }), (tx) => tx.addRc(made));
    if (id) stop(slabSaid(G));
  }
  const slabSaid = (G) => tr('rc.add.done', { kind: kindWord('slab') }) + (G ? ' ' + tr('grids.turned', { name: G.name, a: String(+G.turn.toFixed(2)) }) : '');
  function click(n) { if (ST.tool === 'wall') wallClick(n); else if (ST.tool === 'slab') slabClick(n); }

  function wallLines(n) {
    const o = opts.wall, a = ST.pending.p, b = closes(n) ? chain.first : n.p, Z = baseTop(ST.model.state.levels, chain.z, o), foot = wallOutline(a, b, o.t, Z.why ? chain.z : Z.z0);
    if (Z.why || plan()) return foot;
    const top = wallOutline(a, b, o.t, Z.z1);
    return [...foot, ...top, ...foot.map(([p], i) => [p, top[i][0]])];
  }
  /** Halfway through the wall of these lines (foot, top, uprights), from its foot to its top. */
  function wallFace(l) { const mid = (p, q) => p.map((v, i) => (v + q[i]) / 2), end = (i) => [mid(l[i][0], l[3 - i][0]), mid(l[4 + i][0], l[7 - i][0])], [a, A] = end(0), [b, B] = end(1); return [a, b, B, A]; }
  function slabLines(n) {
    const a = ST.pending.p, S = slabFromCorners(a, n.p, turnAt(a, n.p)?.turn || 0, opts.slab.t); if (S.why) return null;
    const { x, y, z, L, B, rot = 0 } = S.e, c = Math.cos(rot * Math.PI / 180), s = Math.sin(rot * Math.PI / 180);
    return ring([[-L, -B], [L, -B], [L, B], [-L, B]].map(([u, v]) => [x + (u * c - v * s) / 2, y + (u * s + v * c) / 2, z]));
  }
  function hover(n) {
    if (ST.tool === 'wall') { const l = n && chain && ST.pending ? wallLines(n) : null; show(l, !l?.length ? [] : [l.length > 4 ? wallFace(l) : l.slice(0, 4).map(([p]) => p)]); }
    else if (sketch()) cornersShow(ST.view?.mode === 'elevation' ? null : n);
    else if (ST.tool === 'slab') { const l = n && slab && ST.pending && ST.view.mode !== 'elevation' ? slabLines(n) : null; show(l, l ? [l.map(([p]) => p)] : []); }
  }

  // ---------------------------------------------------------------- openings
  /** The wall or slab under a place of the view, and the point on it. In plan a wall is found by where it stands: the one below may have its top at the same height. */
  function under(l) {
    const v = ST.view;
    if (plan()) {
      const z = levelZ(), p = v.rayPlane(l, [0, 0, 1], [0, 0, z]), e = p && wallAt(ST.model.state.rc?.elements, p, { level: z, reach: REACH * mmPerPx(p), hidden: away });
      if (e) return { e, p };
    }
    if (!ST.model.state.rc?.elements.length) return null;
    const hit = v.pickRef(l, plan() ? (r, mat) => concrete(r, mat) && rec(r.id)?.kind === 'slab' : concrete, 'concrete'), e = hit.ref && rec(hit.ref.id);   // in plan the walls were asked for above: one met here is of the storey below
    return e ? { e, p: hit.point } : null;
  }
  const openingOf = (at) => openingAt(at.e, at.p, { ...opts.opening, inPlan: plan() });
  function openMove(l) {
    if (planShown !== plan()) ctx.renderProps();   // the sill of a plain opening is asked for in plan only
    const at = l && under(l), g = l && ctx.generic?.over(l, at); if (g) { const s = ctx.generic.openShown(g); showNow(s?.lines, s?.quads); return; }   // a generic wall is nearer (gwall-ui.js)
    const r = at && openingOf(at), q = r?.ok ? openingRect(at.e, r.open, { plan: plan() }) : null;
    showNow(q && ring(q), q && [q]);
  }
  /** Through an opening there is already, with nothing behind it. */
  const inHole = (l) => (ST.model.state.rc?.elements || []).some((e) => {
    if (!e.open?.length || plan() && e.kind === 'wall' || away('rc:' + e.id, e)) return false;
    const F = panelFrame(e), p = ST.view.rayPlane(l, F.en, F.O), q = p && placeOn(e, p);
    const B = e.kind === 'slab' && slabBox(e);
    return !!q && e.open.some((o) => { const at = B ? [o.x - o.w / 2 - B.u0, o.y - o.h / 2 - B.v0] : [o.at, o.sill]; return q.u > at[0] && q.u < at[0] + o.w && q.v > at[1] && q.v < at[1] + o.h; });
  });
  function openClick(l) {
    const at = under(l), g = ctx.generic?.over(l, at); if (g) { ctx.generic.openDo(g); return; }
    const r = at ? openingOf(at) : { why: inHole(l) || ctx.generic?.inHole(l) ? 'overlap' : 'what' };
    if (r.why) { print(why(r)); return; }
    if (edit(tr('rc.undo.opening'), (tx) => tx.updateRc(at.e.id, { open: [...(at.e.open || []), r.open] })) === null) return;
    print((r.pushed ? tr('rc.draw.pushed') + ' ' : '') + tr('rc.draw.open.done'));   // the advice comes last: a narrow status line cuts off the end
  }

  // ---------------------------------------------------------------- dividing a wall
  /** Where along the wall the pointer is, or null when it is away from it. Only this wall counts, whatever stands before it. */
  function cutPlace(l) {
    const e = cutWall(); if (!e) return null;
    const v = ST.view, F = panelFrame(e), on = (p, i, k) => (p[0] - F.O[0]) * F[i][0] + (p[1] - F.O[1]) * F[i][1] + (p[2] - F.O[2]) * F[i][2] - k;
    let p = null;
    if (plan()) { p = v.rayPlane(l, [0, 0, 1], [0, 0, levelZ()]); if (p && Math.abs(on(p, 'en', F.t / 2)) > F.t / 2 + OFF * mmPerPx(p)) p = null; }
    else {
      p = v.pickRef(l, (r, mat) => concrete(r, mat) && r.id === cut, 'concrete').point;
      if (!p) { p = v.rayPlane(l, F.en, F.O.map((c, i) => c + F.en[i] * F.t / 2)); const h = p && topAt(e, on(p, 'eu', 0)); if (p && Math.abs(on(p, 'ev', h / 2)) > h / 2 + OFF * mmPerPx(p)) p = null; }   // through an opening, or just over it
    }
    if (p && Math.abs(on(p, 'eu', F.U / 2)) > F.U / 2 + OFF * mmPerPx(p)) p = null;
    return p && { e, F, ...cutAt(e, p, { lines: straightLines(ST.model.state), reach: CATCH * mmPerPx(p) }) };
  }
  function cutMove(l) {
    const c = l && cutPlace(l);
    if (!c) { cutAtS = null; showNow(null); return; }
    const { e, F, s } = c, H = topAt(e, s), at = (v, n, d = 0) => [0, 1, 2].map((i) => F.O[i] + F.eu[i] * (s + d) + F.ev[i] * v + F.en[i] * n), q = [at(0, -OVER), at(0, F.t + OVER), at(H, F.t + OVER), at(H, -OVER)];
    const w = 1.5 * mmPerPx(at(H / 2, F.t / 2)), band = (a, b) => [at(...a, -w), at(...b, -w), at(...b, w), at(...a, w)];   // seen edge on, in plan and in an elevation, the face is a line: 3 pixels wide
    showNow(ring(q), [q, plan() ? band([H, -OVER], [H, F.t + OVER]) : band([0, F.t / 2], [H, F.t / 2])]);
    if (s !== cutAtS) { cutAtS = s; print(tr('rc.draw.cut.at', { a: ctx.mm(s), b: ctx.mm(F.U - s) })); }
  }
  function cutClick(l) {
    const c = cutPlace(l), id = cut;
    if (!c) { print(tr(cutWall() ? 'app.tool.how.wallcut' : 'rc.err.gone')); return; }
    const r = edit(tr('rc.draw.cut.undo'), (tx) => tx.splitRc(id, c.s)); if (!r) return;
    ctx.setTool('select'); ctx.setSelection(r.ids.map((x) => ({ kind: 'rc', id: x })));
    print(cutSaid(r.lost));
  }
  /** What a cut leaves to be looked at. It comes first: a narrow status line cuts off the end. */
  function cutSaid(lost) {
    const { over = 0, hand = 0, sets = 0 } = lost;
    return [over > 0 && tr('rc.draw.cut.over', { n: over }), hand > 0 && tr('rc.draw.cut.hand', { n: hand }), sets > 0 && tr('rc.draw.cut.sets', { n: sets }), lost.filled && tr('rc.draw.cut.filled'), lost.levels && tr('rc.draw.cut.levels'), lost.laps && tr('rc.draw.cut.laps'), lost.mesh && tr('rc.draw.cut.mesh'),
      tr(over > 0 || hand > 0 ? 'rc.draw.cut.done-some' : 'rc.draw.cut.done')].filter(Boolean).join(' ');
  }
  function startCut(id) {
    const e = rec(id); if (!e) { print(tr('rc.err.gone')); return; }
    const r = ST.view ? splitWall(e, panelFrame(e).U / 2) : { ok: true };   // a wall that can be divided nowhere says so now
    if (r.why && r.why !== 'opening' && r.why !== 'peak') { print(tr('rc.draw.err.' + CUT_WORD[r.why], r.vars || {})); return; }
    next = id; ctx.setTool('wallcut');
  }

  // ---------------------------------------------------------------- trimming a wall to a beam or a plane
  // what it goes to: { ref } a beam, or { plane }: 'l:<name of a level>', 'p<n>' a named plane, 'use' the work plane in use
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  function planeIn(o) {   // how the list has the plane in use
    const W = ST.workPlane; if (!W) return '';
    const l = /^z:/.test(W.key) && ST.model.state.levels[Number(W.key.slice(2))]; return l ? 'l:' + l.name : /^p\d+$/.test(W.key) ? W.key : 'use';
  }
  function planeOf(k) {
    const s = ST.model.state, l = k.startsWith('l:') && s.levels.find((q) => q.name === k.slice(2)), P = l ? { o: [0, 0, l.z], n: [0, 0, 1] } : k === 'use' ? ST.workPlane?.P : /^p/.test(k) ? planeAt(s, k) : null;
    return P ? { P } : { why: 'gone' };
  }
  function sideOf(T) {
    if (T.plane) return planeOf(T.plane);
    const k = JSON.stringify(T.ref); if (known.built !== ST.built || known.k !== k) known = { built: ST.built, k, r: beamUnder(ST.model.state, ST.built, T.ref) };
    return known.r;
  }
  /** The top the wall would have, or why it cannot. */
  function trimTry(e, T) {
    if (gapBox?.getAttribute('aria-invalid') === 'true') return { why: 'gap' };   // not with a gap that is not the one on the screen
    const r = trimTo(e, (first ? [first, T] : [T]).map(sideOf), opts.walltrim.gap), no = r.ok && clash(e, r.tops);
    return no ? { why: no } : r;
  }
  /** With the other side still to come only what is wrong with this beam or plane itself counts. */
  const half = () => opts.walltrim.slopes === '2' && !first;
  const itself = (r) => /^(gone|gap|trim-(what|bent|cross|away|plumb)|steep)$/.test(r.why || '');
  /** The beam under a place of the view: seen through all that is no beam. A column is told why it will not do. */
  function beamAt(l) {
    const isBeam = (r, mat) => { if (r?.kind === 'rc') return mat === 'concrete' && rec(r.id)?.kind === 'beam'; const m = r?.kind === 'member' && ST.model.member(r.id); return !!m && (m.type !== 'plate' || !!m.role || !!m.builtup); };
    const ref = ST.view.pickRef(l, isBeam, (mat) => mat !== 'bar' && mat !== 'bolt' && mat !== 'picture').ref; return ref ? { ref: { kind: ref.kind, id: ref.id } } : null;
  }
  function setFirst(T) { if (first === T) return; first = T; ST.workspace?.refresh(); }
  function how() { return ST.tool === 'slab' && byPoints() ? tr('rc.draw.how.points') : ST.tool === 'walltrim' && first ? tr('rc.draw.trim.second') : ''; }
  const chosen = () => (opts.walltrim.plane ? { plane: opts.walltrim.plane } : null);
  function trimShow(T) {
    const e = cutWall(); if (!ST.view || !e) return null;
    if (T && first && same(T, first)) T = null;
    const r = T && trimTry(e, T), tops = r?.ok && r.tops; if (!tops) { showNow(null); return r; }
    if (!plan()) { const l = topLoop(e, tops); showNow(ring(l), [l]); return r; }
    const foot = wallOutline(e.a, e.b, e.t, e.z0 + Math.max(tops[0], tops[1], tops[3] ?? 0)), k = tops[2] / flat(e.a, e.b), on = ([p, q]) => p.map((v, i) => v + (q[i] - v) * k);
    showNow([...foot, ...(tops.length === 4 ? [[on(foot[0]), on([foot[2][1], foot[2][0]])]] : [])], [foot.map(([p]) => p)]);   // from above: the wall, and across it the higher point
    return r;
  }
  function trimMove(l) {
    if (!l && armed) return;   // a finger that was lifted: what it touched stays shown
    armed = ''; const T = (l && beamAt(l)) || chosen(), r = trimShow(T), k = r ? JSON.stringify([T, r.why || r.tops]) : '';
    if (k === said) return;
    said = k; if (r && (r.ok || !half() || itself(r))) print(r.ok ? topSaid(r.tops) : why(r));
  }
  function trimClick(l) {
    const T = beamAt(l), v = ST.view; if (!cutWall()) { print(tr('rc.err.gone')); return; }
    if (!T) { armed = ''; print(why({ why: 'trim-what' })); return; }
    if (!v.lastPointer && v.lastTap && armed !== JSON.stringify(T)) {   // by touch: once to see it, once more to do it
      armed = ''; const r = trimShow(T); if (r?.why && (!half() || itself(r))) { print(why(r)); return; }
      armed = JSON.stringify(T); print((r?.ok ? topSaid(r.tops) + '. ' : '') + tr('rc.draw.trim.again')); return;
    }
    armed = ''; trimDo(T);
  }
  function trimDo(T) {
    const e = cutWall(); if (!e) { print(tr('rc.err.gone')); return; }
    if (first && same(T, first)) { print(tr('rc.draw.trim.second')); return; }
    const r = trimTry(e, T);
    if (r.why && (!half() || itself(r))) { print(why(r)); return; }
    if (half()) { setFirst(T); said = ''; ST.view?.setSelection(inHand()); ST.view?.drawOverlay(); print(tr('rc.draw.trim.second')); return; }
    const all = [first, T].filter(Boolean), id = cut, still = same(r.tops, topsOf(e));
    if (!still && edit(tr('rc.draw.trim.undo'), (tx) => tx.updateRc(id, r.patch)) === null) return;
    ctx.setTool('select'); ctx.setSelection([{ kind: 'rc', id }]);
    // what is to be looked at comes first: a narrow status line cuts off the end
    print((still ? '' : handSaid(e, ST.model.state.rc)) + [...r.reach.filter((q) => !q.whole).map((q) => tr('rc.draw.trim.past', { from: ctx.mm(q.from), to: ctx.mm(q.to) })), still ? topSaid(r.tops) + '.' : topDone(rec(id), ctx.mm), all.some((q) => q.ref) && tr('rc.draw.trim.fixed')].filter(Boolean).join(' '));
  }
  /** Without a keyboard there is no Escape: leaves the tool, also with the first of two beams in hand. */
  function trimStop() { setFirst(null); back(); }
  function startTrim(id) { if (rec(id)?.kind !== 'wall') { print(tr('rc.err.gone')); return; } next = id; ctx.setTool('walltrim'); }

  // ---------------------------------------------------------------- the tools
  const PICKS = { opening: { click: (hit, l) => openClick(l), move: (l) => { if (ST.tool === 'opening') openMove(l); } }, wallcut: { click: (hit, l) => cutClick(l), move: (l) => { if (ST.tool === 'wallcut') cutMove(l); } },
    walltrim: { click: (hit, l) => trimClick(l), move: (l) => { if (ST.tool === 'walltrim') trimMove(l); } } };
  /** A level of another project, or one renamed or taken out since, is let go. */
  function knownLevels() { const has = (n) => ST.model.state.levels.some((l) => l.name === n), o = opts.wall; if (!has(o.base)) o.base = ''; if (o.to !== TO_HEIGHT && !has(o.to)) o.to = ''; }
  function toolStarted(t) {
    drop(); cut = t === 'wallcut' || t === 'walltrim' ? next : null; cutOf = cut ? ST.model : null; next = null; cutAtS = null; shown = ''; planShown = plan(); first = null; armed = said = ''; known = {}; gapBox = null;
    if (t === 'walltrim') opts.walltrim.plane = planeIn();
    if (t === 'wall') knownLevels();
    const v = ST.view; if (!v) return;
    if (PICKS[t]) v.partPick = PICKS[t];
    if (cut) v.setSelection([{ kind: 'rc', id: cut }]);
    if (t === 'walltrim') trimShow(chosen());
    if (!leaves) { leaves = true; v.canvas.addEventListener('pointerleave', () => { if (PICKS[ST.tool]) PICKS[ST.tool].move(null); }); }
  }
  function key(e) {
    if (e.key === 'Backspace' && sketch()) { e.preventDefault(); dropCorner(); return true; }
    if (e.key !== 'Enter' || e.target?.closest?.('button, summary, a, input, select, textarea') || !(sketch() || (ST.tool === 'wall' && chain))) return false;
    e.preventDefault(); return endChain();
  }
  function endChain() { if (sketch()) { finish(); return true; } if (ST.tool !== 'wall' || !chain) return false; stop(tr('rc.draw.chain-end')); return true; }
  function back() {
    if (ST.tool === 'wall' && chain) { stop(tr(chain.n ? 'rc.draw.chain-end' : 'app.place.cancelled')); return true; }
    if (ST.tool === 'slab' && slab) { stop(tr(slab.pts ? 'edit.pick.cancel' : 'app.place.cancelled')); return true; }
    if (ST.tool === 'walltrim' && first) { setFirst(null); armed = said = ''; ST.view?.setSelection(inHand()); trimShow(chosen()); ST.view?.drawOverlay(); print(tr('app.tool.how.walltrim')); return true; }   // the first of the two beams is let go
    if (ST.tool !== 'wallcut' && ST.tool !== 'walltrim') return false;
    const id = cut; ctx.setTool('select'); if (rec(id)) ctx.setSelection([{ kind: 'rc', id }]); print(tr('edit.pick.cancel'));
    return true;
  }
  /** The model is another one: a chain whose last wall is gone ends, a wall to divide that is gone is let go, and what was shown is shown anew. */
  function refreshed() {
    if (chain && (chain.model !== ST.model || (chain.last && !rec(chain.last)))) { drop(); print(tr('rc.draw.chain-end')); } else if (slab && slab.model !== ST.model) drop();
    if (ST.tool === 'wall') knownLevels();
    if ((ST.tool === 'wallcut' || ST.tool === 'walltrim') && !cutWall()) { ctx.setTool('select'); print(tr('rc.err.gone')); return; }
    if (held && !heldOf(held.g)) print(lostSaid(held.g));   // said at once, also to a hand that does not move
    shown = ''; show(null);
    if (chain || slab) hover(ST.view?.hoverNode || null);
    if (ST.tool === 'walltrim') {
      armed = said = ''; if (first && sideOf(first).why) { setFirst(null); ST.view?.setSelection(inHand()); print(tr('app.tool.how.walltrim')); }
      if (opts.walltrim.plane && planeOf(opts.walltrim.plane).why) opts.walltrim.plane = '';   // renamed or taken out
      trimShow(chosen());
    }
  }

  // ---------------------------------------------------------------- the panel
  function options() {
    const p = el('div', { className: 'dc-props' }), note = (key) => el('p', { className: 'dc-note' }, tr(key)), field = (...a) => ctx.field(...a), numIn = (...a) => ctx.numIn(...a), selectIn = (...a) => ctx.selectIn(...a);
    if (ST.tool === 'wall') {
      const o = opts.wall, lv = ST.model.state.levels.map((l) => [l.name, l.name]);
      p.append(...field(tr('rc.f.t'), numIn(o.t, (v) => { o.t = v; }, { id: 'dc-rcp-t', min: 100, max: 3000 })),
        ...field(tr('rc.draw.base'), selectIn([['', tr('rc.draw.base.click')], ...lv], o.base, (v) => { o.base = v; }, { id: 'dc-rcp-base' })),
        ...field(tr('app.f.up-to'), selectIn([['', tr('app.f.up-to.next')], ...lv, [TO_HEIGHT, tr('rc.draw.to.height')]], o.to, (v) => { o.to = v; ctx.renderProps(); }, { id: 'dc-rcp-to' })),
        ...(o.to === TO_HEIGHT ? field(tr('rc.draw.height'), numIn(o.height, (v) => { o.height = v; }, { id: 'dc-rcp-height', min: MIN_WALL })) : []));
      const end = chain ? [el('div', { className: 'dc-actions' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { rcEndChain: '' }, onclick: () => stop(tr('rc.draw.chain-end')) }, tr('rc.draw.end-chain')))] : [];
      return [el('div', {}, p, ...end), note('rc.draw.by-grid')];
    }
    if (ST.tool === 'slab') {
      const o = opts.slab, button = (key, data, onclick) => el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { [data]: '' }, onclick }, tr(key));
      p.append(...field(tr('rc.draw.shape'), selectIn([['rect', tr('rc.draw.rect')], ['points', tr('rc.draw.points')]], o.shape, (v) => { o.shape = v; stop(tr(v === 'points' ? 'rc.draw.how.points' : 'app.tool.how.slab')); ST.workspace?.refresh(); }, { id: 'dc-rcp-shape' })),
        ...field(tr('rc.f.t'), numIn(o.t, (v) => { o.t = v; }, { id: 'dc-rcp-t', min: 80, max: 3000 })), ...ctx.gridTurn());
      const acts = sketch() ? [el('div', { className: 'dc-actions' }, button('rc.draw.finish', 'rcFinish', finish), button('rc.draw.drop-last', 'rcDropLast', dropCorner))] : [];
      return [el('div', {}, p, ...acts), ...(byPoints() ? [note('rc.draw.how.points')] : []), note('rc.draw.by-grid')];
    }
    if (ST.tool === 'opening') {
      const o = opts.opening, num = (k, label, min) => field(tr(label), numIn(o[k], (v) => { o[k] = v; }, { id: 'dc-rcp-' + k, min }));
      planShown = plan();
      p.append(...field(tr('rc.draw.kind'), selectIn(Object.keys(KINDS).map((k) => [k, tr('rc.draw.' + k)]), o.kind, (v) => { Object.assign(o, KINDS[v], { kind: v }); ctx.renderProps(); }, { id: 'dc-rcp-kind' })),
        ...num('w', 'rc.open.wall.w', OPEN_MIN), ...num('h', 'rc.open.wall.h', OPEN_MIN), ...(o.kind !== 'hole' || planShown ? num('sill', 'rc.draw.sill', 0) : []));
      return [p, note('app.tool.how.opening')];
    }
    if (ST.tool === 'walltrim') {
      const o = opts.walltrim, s = ST.model.state, now = planeIn(), again = () => { armed = said = ''; trimMove(null); }; if (o.plane === 'use' && now !== 'use') o.plane = now;
      const go = el('button', { type: 'button', className: 'btn-line btn-sm-dc', disabled: !o.plane, dataset: { rcTrimUse: '' }, onclick: () => { if (chosen()) trimDo(chosen()); } }, tr('rc.draw.trim.use'));
      const stopIt = el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { rcTrimCancel: '' }, onclick: trimStop }, tr('app.ask.cancel'));
      gapBox = numIn(o.gap, (v) => { o.gap = v; again(); }, { id: 'dc-rcp-gap', ...GAP });
      p.append(...field(tr('rc.draw.trim.gap'), gapBox),
        ...field(tr('rc.draw.trim.slopes'), selectIn([['1', tr('rc.draw.trim.one')], ['2', tr('rc.draw.trim.two')]], o.slopes, (v) => { o.slopes = v; setFirst(null); ST.view?.setSelection(inHand()); again(); }, { id: 'dc-rcp-slopes' })),
        ...field(tr('rc.draw.trim.plane'), selectIn([['', '—'], ...s.levels.map((l) => ['l:' + l.name, tr('edit.to.level', { name: l.name, z: ctx.mm(l.z) })]), ...(s.workPlanes || []).map((q) => [q.id, tr('wp.plane.named', { name: q.name })]), ...(now === 'use' ? [['use', ST.workPlane.name]] : [])], o.plane, (v) => { o.plane = v; go.disabled = !v; again(); }, { id: 'dc-rcp-plane' })));
      return [el('div', {}, p, el('div', { className: 'dc-actions' }, go, stopIt)), note('app.tool.how.walltrim')];
    }
    return [note('app.tool.how.wallcut')];
  }

  // ---------------------------------------------------------------- grips
  let held = null;   // { model, was, p }: the model, the opening or the top as it was when it was taken hold of, and where the pointer is
  const sizes = (e, o) => (e.kind === 'wall' ? ['at', 'sill', 'w', 'h'] : ['x', 'y', 'w', 'h']).map((k) => tr('rc.open.' + (e.kind === 'wall' ? 'wall.' : '') + k) + ': ' + Math.round(o[k] * 10) / 10).join(' · ');
  const isTop = (g) => g.part[0] === 't';
  /** What must not change while it is held: the opening, or the wall's place and top. undefined when it is not there. */
  const asIs = (g, e) => JSON.stringify(isTop(g) ? (e?.kind === 'wall' ? [e.a, e.b, e.z0, e.z1, e.tops ?? null] : undefined) : e?.open?.[g.i]);
  const lostSaid = (g) => tr(isTop(g) && rec(g.id) ? 'drag.cancel' : 'rc.err.gone');   // the wall is there, but somebody changed it
  /** The element of what is held as it is now; null when somebody changed it or took it out meanwhile, or another file is open. */
  const heldOf = (g) => { const e = rec(g.id); return e && held && held.model === ST.model && asIs(g, e) === held.was ? e : null; };
  /** Why the wall cannot have this top for what else it has; null when it can. */
  const clash = (e, tops) => shapeClash(e, { ...e, tops: tops[0] === tops[1] && tops.length === 2 ? undefined : tops });
  /** The top a grip dragged to p gives, or why the wall cannot have it. */
  function topTo(g, e, p) {
    const r = dragTop(e, g.part, p, { levels: ST.model.state.levels.map((l) => l.z), reach: CATCH * mmPerPx(g.p) }), no = r.ok && clash(e, r.tops);
    return no ? { why: no } : r;
  }
  const topSaid = ([a, b, at, peak]) => tr('rc.draw.top.start') + ': ' + ctx.mm(a) + ' · ' + tr('rc.draw.top.end') + ': ' + ctx.mm(b) + (at === undefined ? '' : ' · ' + tr('rc.draw.top.at') + ': ' + ctx.mm(at) + ' · ' + tr('rc.draw.top.peak') + ': ' + ctx.mm(peak));
  /** The outline of a wall with this top, halfway through it. */
  function topLoop(e, tops) { const F = panelFrame(e); return wallRing(tops, F.U).map(([u, v]) => F.O.map((c, i) => c + F.eu[i] * u + F.ev[i] * v + F.en[i] * F.t / 2)); }
  const grips = {
    list() {
      if (ST.tool !== 'select' || ST.multi.length || ST.sel?.kind !== 'rc') return [];
      const e = rec(ST.sel.id);
      if (!e || away('rc:' + e.id, e) || (plan() && e.kind === 'wall' && e.z0 >= levelZ() + 1500)) return [];
      return [...gripsOf(e, { plan: plan() }), ...(plan() || e.bars === 'imported' ? [] : topGripsOf(e))];
    },
    begin(g) { const was = asIs(g, rec(g.id)); held = was ? { model: ST.model, g, was, p: null } : null; },
    move(g, p) {
      const e = heldOf(g); if (!e) { print(lostSaid(g)); return null; }
      held.p = p;
      if (isTop(g)) { const r = topTo(g, e, p); print(r.why ? why(r) : topSaid(r.tops)); return r.ok ? topLoop(e, r.tops) : null; }
      const r = dragOpening(e, g.i, g.part, p);
      print(r.why ? why(r) : sizes(e, r.open));
      return r.ok ? openingRect(e, r.open, { plan: plan() }) : null;
    },
    end(g) {
      const e = heldOf(g), p = held?.p; held = null;
      if (!e) { print(lostSaid(g)); return; }
      if (!p) return;
      if (isTop(g)) {
        const r = topTo(g, e, p); if (r.why) { print(why(r)); return; }
        if (JSON.stringify(r.tops) === JSON.stringify(topsOf(e))) return;
        if (edit(tr('rc.draw.top.undo'), (tx) => tx.updateRc(g.id, r.patch)) !== null) print(handSaid(e, ST.model.state.rc) + topDone(rec(g.id), ctx.mm));
        return;
      }
      const r = dragOpening(e, g.i, g.part, p); if (r.why) { print(why(r)); return; }
      const open = e.open.map((o, i) => (i === g.i ? r.open : o)); if (JSON.stringify(open) === JSON.stringify(e.open)) return;
      if (edit(tr('rc.undo.opening'), (tx) => tx.updateRc(g.id, { open })) !== null) print(tr('rc.draw.open.moved') + (r.pushed ? ' ' + tr('rc.draw.pushed') : ''));
    },
    cancel() { if (held?.p) print(tr('drag.cancel')); held = null; },
  };

  /** The signs of problems stand in the middle of a wall, over the grip of an opening there and over the outline of what a click would make. Then: at the foot of a wall, as the top corners have grips, and at a real corner of a slab. */
  function signAt(r) {
    const e = r?.kind === 'rc' ? rec(r.id) : null; if (e?.kind !== 'wall' && e?.kind !== 'slab') return null;
    if (ST.tool !== 'opening' && !(ST.tool === 'wallcut' || ST.tool === 'walltrim' ? cutWall() === e : ST.sel?.id === e.id && e.open?.length && grips.list().length)) return null;
    const F = panelFrame(e), far = ([u, v]) => Math.hypot(u, v - F.V), [u, v] = e.kind === 'wall' ? [0, 0] : F.ring ? F.ring.reduce((p, q) => (far(q) < far(p) ? q : p)) : [0, F.V];
    return F.O.map((c, i) => c + F.eu[i] * u + F.ev[i] * v + F.en[i] * F.t);
  }

  const signsNow = () => (ST.tool === 'opening' ? 'opening' : ST.tool === 'wallcut' || ST.tool === 'walltrim' ? 'cut ' + cut : signAt(ST.sel)?.join() || '');
  function inHand() { return (ST.tool === 'wallcut' || ST.tool === 'walltrim') && cutWall() ? [{ kind: 'rc', id: cut }, ...(first?.ref ? [first.ref] : [])] : null; }

  return { click, hover, options, how, key, endChain, back, toolStarted, refreshed, grips, signAt, signsNow, startCut, startTrim, inHand };
}
