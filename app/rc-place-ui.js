/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rc-place-ui.js: drawing concrete walls and slabs with clicks, putting openings in them, moving those by grips, and dividing a wall where the person
 * clicks. rc-place.js has the geometry, the limits and the refusals; this asks, shows and edits. mountRcPlace(ctx) is called once by start().
 *
 *   click(n)         a point for the wall or the slab in hand (place-ui.js)
 *   hover(n)         the outline of what a click there would make; the view draws it right after
 *   options()        the right-hand panel of the four tools: wall, slab, opening, wallcut
 *   key(e)           Enter ends the chain of walls → true when it was taken
 *   endChain()       the same from the box of typed points (snap-ui.js) → false when no chain is open
 *   back()           Escape: one step back → false when there is nothing to go back from
 *   toolStarted(t)   a tool was chosen
 *   refreshed()      the model changed: an edit, an undo, a colleague's edit, another file
 *   grips            the openings of the one selected wall or slab, for the view's corner grips
 *   signAt(ref)      where the sign of a problem of a wall or slab stands when its middle has to be free (grips, an opening or a cut to come): at a corner; null for all others
 *   signsNow()       a text that changes when signAt gives other places
 *   startCut(id)     the tool that divides this wall
 *   inHand()         [ref] of the wall being divided, for the view's highlight; null with any other tool
 *
 * Walls go in a chain: each starts where the last one ended, on the base of the first click, and each is one undo step.
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { gridTurnAt, straightLines } from './grids.js';
import { panelFrame } from './rc/elements.js';
import { slabBox } from './rc/outline.js';
import { MIN_WALL, OPEN_MIN, TO_HEIGHT, KINDS, wallFrom, baseTop, wallOutline, slabFromCorners, wallAt, openingAt, openingRect, gripsOf, dragOpening, cutAt, splitWall, placeOn, CUT_WORD } from './rc-place.js';

const CLOSE = 12, CLOSE_TOUCH = 24, REACH = 8, CATCH = 10, OFF = 40, OVER = 100;   // pixels: the first point again, beside a wall in plan, what the cut catches, how far from its wall the cut still follows; mm: the line of the cut past the faces
const ring = (pts) => pts.map((p, i) => [p, pts[(i + 1) % pts.length]]);
const flat = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const concrete = (r, mat) => r?.kind === 'rc' && mat === 'concrete';   // its bars have the same ref

export function mountRcPlace(ctx) {
  const { ST, opts, print, edit } = ctx;
  let chain = null;    // { model, first, z, last }: the first point, the height it was clicked at, the id of the last wall made
  let slab = null;     // { model }: the first corner is ST.pending
  let next = null, cut = null, cutOf = null, cutAtS = null;   // the wall to divide: asked for, in hand, the model it is in (another file has the same ids), and the place last shown
  let mine = null, shown = '', planShown = null, leaves = false;

  const rec = (id) => ST.model.state.rc?.elements.find((x) => x.id === id) || null;
  /** The wall being divided, or null: ids start again in every file, and there the same one may be a column. */
  const cutWall = () => { const e = cut && cutOf === ST.model ? rec(cut) : null; return e?.kind === 'wall' ? e : null; };
  const plan = () => ST.view?.mode === 'plan';
  const levelZ = () => ST.view.modeOpts.level?.z ?? 0;
  const kindWord = (k) => tr('rc.kind.' + k);
  const why = (r) => tr(r.why === 'gone' ? 'rc.err.gone' : 'rc.draw.err.' + r.why, r.vars || {});
  const away = (key, e) => !!ST.view?.hiddenPhases?.has(e.phase || 1) || !!ST.hidden?.off?.(key);

  /** The lines of the view and the faces between them (mark: on concrete, in the colour of the grips). Others use the lines too (follow-lines-ui.js): while theirs are up nothing is drawn, and only what was put there here is taken off. → false when nothing was drawn for that reason */
  function show(lines, quads = [], mark = false) {
    const v = ST.view; if (!v) return false;
    if (v.preview?.length && v.preview !== mine) { if (mine) { v.previewFill = null; mine = null; } return false; }
    if (lines?.length) { v.preview = mine = lines; v.previewFill = { quads, mark }; }
    else { if (mine) v.previewFill = null; if (mine && v.preview === mine) v.preview = null; mine = null; }
    return true;
  }
  /** The same while the view picks parts (opening, wallcut): nothing redraws for us then, and only a change is drawn. */
  function showNow(lines, quads) {
    const k = lines?.length ? JSON.stringify(lines) : '';
    if (k === shown && (!k || ST.view.preview === mine)) return;
    if (!show(lines, quads, true)) { shown = ''; return; }
    shown = k; ST.view.drawOverlay();
  }
  const mmPerPx = (p) => { const v = ST.view, c = v.camera, h = v.canvas.getBoundingClientRect().height; return c.isOrthographicCamera ? (c.top - c.bottom) * 1000 / (h * c.zoom) : 2 * Math.max(1, v.depthOf(p)) * Math.tan(c.fov * Math.PI / 360) / h; };

  // ---------------------------------------------------------------- walls and slabs
  function begin(p) { ST.pending = { p }; if (ST.view) ST.view.rubberFrom = p; }
  function drop() {
    if (chain || slab) { ST.pending = null; if (ST.view) ST.view.rubberFrom = null; }
    chain = slab = null; show(null);
  }
  function stop(text) { drop(); ST.view?.drawOverlay(); ctx.renderProps(); print(text); }

  /** Is this click the first point again? Told on the screen, as nothing catches a point of the sketch: it has to be nearer than what was caught by a pixel, as
   *  another place can fall on the same one. In an elevation the first point has to be in its plane; a typed point has to be that place. */
  function closes(n) {
    if (!chain?.last) return false;
    if (flat(n.p, chain.first) < 1) return true;
    const v = ST.view; if (!v || n.kind === 'typed') return false;
    const at = v.lastPointer || v.lastTap, P = v.mode === 'elevation' ? v.modeOpts.plane : null; if (!at) return false;
    if (P && Math.abs(P.n.reduce((s, c, i) => s + c * (chain.first[i] - P.o[i]), 0)) > 1) return false;
    const f = v.toScreen(chain.first), q = v.toScreen(n.p), d = Math.hypot(f.x - at.x, f.y - at.y); if (f.behind) return false;
    return d <= (v.lastPointer ? CLOSE : CLOSE_TOUCH) && (n.kind === 'free' || d + 1 < Math.hypot(q.x - at.x, q.y - at.y));   // free: nothing was caught
  }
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
    if (!slab) { slab = { model: ST.model }; begin([...n.p]); ST.view?.drawOverlay(); print(tr('rc.draw.corner')); return; }
    const a = ST.pending.p, G = turnAt(a, n.p), S = slabFromCorners(a, n.p, G?.turn || 0, opts.slab.t);
    if (S.why) { print(why(S)); return; }
    const made = ctx.rcMake('slab', S.e), id = edit(tr('rc.undo.add', { kind: kindWord('slab') }), (tx) => tx.addRc(made));
    if (id) stop(tr('rc.add.done', { kind: kindWord('slab') }) + (G ? ' ' + tr('grids.turned', { name: G.name, a: String(+G.turn.toFixed(2)) }) : ''));
  }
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
    const at = l && under(l), r = at && openingOf(at), q = r?.ok ? openingRect(at.e, r.open, { plan: plan() }) : null;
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
    const at = under(l), r = at ? openingOf(at) : { why: inHole(l) ? 'overlap' : 'what' };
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
      if (!p) { p = v.rayPlane(l, F.en, F.O.map((c, i) => c + F.en[i] * F.t / 2)); if (p && Math.abs(on(p, 'ev', F.V / 2)) > F.V / 2 + OFF * mmPerPx(p)) p = null; }   // through an opening, or just over it
    }
    if (p && Math.abs(on(p, 'eu', F.U / 2)) > F.U / 2 + OFF * mmPerPx(p)) p = null;
    return p && { e, F, ...cutAt(e, p, { lines: straightLines(ST.model.state), reach: CATCH * mmPerPx(p) }) };
  }
  function cutMove(l) {
    const c = l && cutPlace(l);
    if (!c) { cutAtS = null; showNow(null); return; }
    const { F, s } = c, at = (v, n, d = 0) => [0, 1, 2].map((i) => F.O[i] + F.eu[i] * (s + d) + F.ev[i] * v + F.en[i] * n), q = [at(0, -OVER), at(0, F.t + OVER), at(F.V, F.t + OVER), at(F.V, -OVER)];
    const w = 1.5 * mmPerPx(at(F.V / 2, F.t / 2)), band = (a, b) => [at(...a, -w), at(...b, -w), at(...b, w), at(...a, w)];   // seen edge on, in plan and in an elevation, the face is a line: 3 pixels wide
    showNow(ring(q), [q, plan() ? band([F.V, -OVER], [F.V, F.t + OVER]) : band([0, F.t / 2], [F.V, F.t / 2])]);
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
    return [over > 0 && tr('rc.draw.cut.over', { n: over }), hand > 0 && tr('rc.draw.cut.hand', { n: hand }), sets > 0 && tr('rc.draw.cut.sets', { n: sets }), lost.filled && tr('rc.draw.cut.filled'), lost.laps && tr('rc.draw.cut.laps'), lost.mesh && tr('rc.draw.cut.mesh'),
      tr(over > 0 || hand > 0 ? 'rc.draw.cut.done-some' : 'rc.draw.cut.done')].filter(Boolean).join(' ');
  }
  function startCut(id) {
    const e = rec(id); if (!e) { print(tr('rc.err.gone')); return; }
    const r = ST.view ? splitWall(e, panelFrame(e).U / 2) : { ok: true };   // a wall that can be divided nowhere says so now
    if (r.why && r.why !== 'opening' && r.why !== 'peak') { print(tr('rc.draw.err.' + CUT_WORD[r.why], r.vars || {})); return; }
    next = id; ctx.setTool('wallcut');
  }

  // ---------------------------------------------------------------- the tools
  const PICKS = { opening: { click: (hit, l) => openClick(l), move: (l) => { if (ST.tool === 'opening') openMove(l); } }, wallcut: { click: (hit, l) => cutClick(l), move: (l) => { if (ST.tool === 'wallcut') cutMove(l); } } };
  /** A level of another project, or one renamed or taken out since, is let go. */
  function knownLevels() { const has = (n) => ST.model.state.levels.some((l) => l.name === n), o = opts.wall; if (!has(o.base)) o.base = ''; if (o.to !== TO_HEIGHT && !has(o.to)) o.to = ''; }
  function toolStarted(t) {
    drop(); cut = t === 'wallcut' ? next : null; cutOf = cut ? ST.model : null; next = null; cutAtS = null; shown = ''; planShown = plan();
    if (t === 'wall') knownLevels();
    const v = ST.view; if (!v) return;
    if (PICKS[t]) v.partPick = PICKS[t];
    if (cut) v.setSelection([{ kind: 'rc', id: cut }]);
    if (!leaves) { leaves = true; v.canvas.addEventListener('pointerleave', () => { if (PICKS[ST.tool]) PICKS[ST.tool].move(null); }); }
  }
  function key(e) {
    if (e.key !== 'Enter' || ST.tool !== 'wall' || !chain || e.target?.closest?.('button, summary, a, input, select, textarea')) return false;
    e.preventDefault(); return endChain();
  }
  function endChain() { if (ST.tool !== 'wall' || !chain) return false; stop(tr('rc.draw.chain-end')); return true; }
  function back() {
    if (ST.tool === 'wall' && chain) { stop(tr(chain.n ? 'rc.draw.chain-end' : 'app.place.cancelled')); return true; }
    if (ST.tool === 'slab' && slab) { stop(tr('app.place.cancelled')); return true; }
    if (ST.tool !== 'wallcut') return false;
    const id = cut; ctx.setTool('select'); if (rec(id)) ctx.setSelection([{ kind: 'rc', id }]); print(tr('edit.pick.cancel'));
    return true;
  }
  /** The model is another one: a chain whose last wall is gone ends, a wall to divide that is gone is let go, and what was shown is shown anew. */
  function refreshed() {
    if (chain && (chain.model !== ST.model || (chain.last && !rec(chain.last)))) { drop(); print(tr('rc.draw.chain-end')); } else if (slab && slab.model !== ST.model) drop();
    if (ST.tool === 'wall') knownLevels();
    if (ST.tool === 'wallcut' && !cutWall()) { ctx.setTool('select'); print(tr('rc.err.gone')); return; }
    shown = ''; show(null);
    if (chain || slab) hover(ST.view?.hoverNode || null);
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
      const o = opts.slab;
      p.append(...field(tr('rc.f.t'), numIn(o.t, (v) => { o.t = v; }, { id: 'dc-rcp-t', min: 80, max: 3000 })), ...ctx.gridTurn());
      return [p, note('rc.draw.by-grid')];
    }
    if (ST.tool === 'opening') {
      const o = opts.opening, num = (k, label, min) => field(tr(label), numIn(o[k], (v) => { o[k] = v; }, { id: 'dc-rcp-' + k, min }));
      planShown = plan();
      p.append(...field(tr('rc.draw.kind'), selectIn(Object.keys(KINDS).map((k) => [k, tr('rc.draw.' + k)]), o.kind, (v) => { Object.assign(o, KINDS[v], { kind: v }); ctx.renderProps(); }, { id: 'dc-rcp-kind' })),
        ...num('w', 'rc.open.wall.w', OPEN_MIN), ...num('h', 'rc.open.wall.h', OPEN_MIN), ...(o.kind !== 'hole' || planShown ? num('sill', 'rc.draw.sill', 0) : []));
      return [p, note('app.tool.how.opening')];
    }
    return [note('app.tool.how.wallcut')];
  }

  // ---------------------------------------------------------------- grips
  let held = null;   // { was, p }: the opening as it was when it was taken hold of, and where the pointer is
  const sizes = (e, o) => (e.kind === 'wall' ? ['at', 'sill', 'w', 'h'] : ['x', 'y', 'w', 'h']).map((k) => tr('rc.open.' + (e.kind === 'wall' ? 'wall.' : '') + k) + ': ' + Math.round(o[k] * 10) / 10).join(' · ');
  /** The opening held, on its element as it is now; null when somebody changed it or took it out meanwhile. */
  const heldOf = (g) => { const e = rec(g.id); return e && held && JSON.stringify(e.open?.[g.i]) === held.was ? e : null; };
  const grips = {
    list() {
      if (ST.tool !== 'select' || ST.multi.length || ST.sel?.kind !== 'rc') return [];
      const e = rec(ST.sel.id);
      if (!e?.open?.length || away('rc:' + e.id, e) || (plan() && e.kind === 'wall' && e.z0 >= levelZ() + 1500)) return [];
      return gripsOf(e, { plan: plan() });
    },
    begin(g) { const o = rec(g.id)?.open?.[g.i]; held = o ? { was: JSON.stringify(o), p: null } : null; },
    move(g, p) {
      const e = heldOf(g); if (!e) return null;
      held.p = p; const r = dragOpening(e, g.i, g.part, p);
      print(r.why ? why(r) : sizes(e, r.open));
      return r.ok ? openingRect(e, r.open, { plan: plan() }) : null;
    },
    end(g) {
      const e = heldOf(g), p = held?.p; held = null;
      if (!e) { print(tr('rc.err.gone')); return; }
      if (!p) return;
      const r = dragOpening(e, g.i, g.part, p); if (r.why) { print(why(r)); return; }
      const open = e.open.map((o, i) => (i === g.i ? r.open : o)); if (JSON.stringify(open) === JSON.stringify(e.open)) return;
      if (edit(tr('rc.undo.opening'), (tx) => tx.updateRc(g.id, { open })) !== null) print(tr('rc.draw.open.moved') + (r.pushed ? ' ' + tr('rc.draw.pushed') : ''));
    },
    cancel() { if (held?.p) print(tr('drag.cancel')); held = null; },
  };

  /** The signs of problems stand in the middle of a wall, over the grip of an opening there and over the outline of what a click would make. */
  function signAt(r) {
    const e = r?.kind === 'rc' ? rec(r.id) : null; if (e?.kind !== 'wall' && e?.kind !== 'slab') return null;
    if (ST.tool !== 'opening' && !(ST.tool === 'wallcut' ? cutWall() === e : ST.sel?.id === e.id && grips.list().length)) return null;
    const F = panelFrame(e); return F.O.map((v, i) => v + F.ev[i] * F.V + F.en[i] * F.t);
  }

  const signsNow = () => (ST.tool === 'opening' ? 'opening' : ST.tool === 'wallcut' ? 'cut ' + cut : signAt(ST.sel)?.join() || '');
  const inHand = () => (ST.tool === 'wallcut' && cutWall() ? [{ kind: 'rc', id: cut }] : null);

  return { click, hover, options, key, endChain, back, toolStarted, refreshed, grips, signAt, signsNow, startCut, inHand };
}
